import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, hashPassword, verifyPassword, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  ADMIN_2FA_TTL_SECONDS,
  buildOtpAuthUri,
  clearAdmin2faCookie,
  decryptTotpSecret,
  encryptTotpSecret,
  formatManualKey,
  generateRecoveryCodes,
  generateTotpSecret,
  hasValidAdmin2faSession,
  setAdmin2faCookie,
  verifyTotpCode,
} from "@/lib/totp";
import { generateQrCodeSvgDataUri } from "@/lib/qrcodeSvg";

export const dynamic = "force-dynamic";

let totpColsEnsured = false;

async function ensureTotpColumns() {
  if (!isDatabaseConfigured || totpColsEnsured) return;
  try {
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS admin_totp_enabled BOOLEAN DEFAULT FALSE`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS admin_totp_secret_enc TEXT`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS admin_totp_pending_enc TEXT`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS admin_totp_last_step BIGINT`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS admin_totp_recovery_hashes JSONB DEFAULT '[]'::jsonb`);
    totpColsEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureTotpColumns:", err?.message || err);
  }
}

export async function GET() {
  const session = await getServerSession().catch(() => null);
  if (!session || session.role !== "master_admin") {
    return NextResponse.json({ success: false, error: "Accès réservé au Master Admin." }, { status: 403 });
  }

  const verified = await hasValidAdmin2faSession(String(session.id));
  if (!isDatabaseConfigured) {
    return NextResponse.json({
      success: true,
      enabled: false,
      verified,
      email: session.email,
      ttlMinutes: Math.round(ADMIN_2FA_TTL_SECONDS / 60),
    });
  }

  try {
    await ensureTotpColumns();
    const res = await queryNeon(
      `SELECT admin_totp_enabled FROM utilisateurs WHERE id::text = $1 LIMIT 1`,
      [String(session.id)]
    );
    const enabled = Boolean(res.rows?.[0]?.admin_totp_enabled);

    return NextResponse.json(
      {
        success: true,
        enabled,
        verified: enabled && verified,
        email: session.email,
        ttlMinutes: Math.round(ADMIN_2FA_TTL_SECONDS / 60),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/admin/2fa:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur lecture statut 2FA." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }

    const session = await getServerSession();
    if (!session || session.role !== "master_admin") {
      return NextResponse.json({ success: false, error: "Accès réservé au Master Admin." }, { status: 403 });
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "admin_2fa", 10, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de tentatives 2FA. Veuillez patienter 5 minutes." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureTotpColumns();
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || "");

    // 1. VERROUILLAGE IMMÉDIAT DE LA CONSOLE SAAS (reste connecté à Hounnon Sèmèvo)
    if (action === "lock") {
      const response = NextResponse.json({ success: true, verified: false });
      clearAdmin2faCookie(response);
      return response;
    }

    // 2. INITIALISATION GOOGLE AUTHENTICATOR (Première activation uniquement)
    if (action === "setup") {
      const cur = await queryNeon(
        `SELECT admin_totp_enabled FROM utilisateurs WHERE id::text = $1 LIMIT 1`,
        [String(session.id)]
      );
      if (cur.rows?.[0]?.admin_totp_enabled) {
        return NextResponse.json(
          { success: false, error: "Google Authenticator est déjà activé sur ce compte." },
          { status: 409 }
        );
      }

      const secret = generateTotpSecret();
      const encrypted = encryptTotpSecret(secret);
      await queryNeon(
        `UPDATE utilisateurs SET admin_totp_pending_enc = $1 WHERE id::text = $2`,
        [encrypted, String(session.id)]
      );

      const accountName = session.email || "admin@thron.site";
      const otpauthUri = buildOtpAuthUri(secret, accountName, "THRON HOUNTO SaaS");
      const qrCodeDataUri = generateQrCodeSvgDataUri(otpauthUri);

      return NextResponse.json({
        success: true,
        manualKey: formatManualKey(secret),
        otpauthUri,
        qrCodeDataUri,
        accountName,
        issuer: "THRON HOUNTO SaaS",
      });
    }

    // 3. CONFIRMATION DE L'ACTIVATION AVEC LE PREMIER CODE À 6 CHIFFRES
    if (action === "confirm_setup") {
      const code = String(body.code || "").trim();
      const cur = await queryNeon(
        `SELECT admin_totp_pending_enc FROM utilisateurs WHERE id::text = $1 LIMIT 1`,
        [String(session.id)]
      );
      const pendingEnc = cur.rows?.[0]?.admin_totp_pending_enc;
      if (!pendingEnc) {
        return NextResponse.json(
          { success: false, error: "Aucune configuration 2FA en attente. Relancez l'activation." },
          { status: 400 }
        );
      }

      const secret = decryptTotpSecret(String(pendingEnc));
      if (!secret) {
        return NextResponse.json({ success: false, error: "Clé en attente invalide." }, { status: 400 });
      }

      const matchedStep = verifyTotpCode(secret, code);
      if (matchedStep === null) {
        return NextResponse.json(
          { success: false, error: "Code à 6 chiffres invalide ou expiré. Vérifiez l'heure de votre téléphone." },
          { status: 401 }
        );
      }

      const recoveryCodes = generateRecoveryCodes();
      const recoveryHashes = recoveryCodes.map((c) => hashPassword(c));

      await queryNeon(
        `UPDATE utilisateurs
         SET admin_totp_enabled = TRUE,
             admin_totp_secret_enc = $1,
             admin_totp_pending_enc = NULL,
             admin_totp_last_step = $2,
             admin_totp_recovery_hashes = $3::jsonb
         WHERE id::text = $4`,
        [pendingEnc, matchedStep, JSON.stringify(recoveryHashes), String(session.id)]
      );

      const response = NextResponse.json({
        success: true,
        enabled: true,
        verified: true,
        recoveryCodes,
        message: "Google Authenticator (2FA) activé avec succès ! Conservez vos 8 codes de secours en lieu sûr.",
      });
      setAdmin2faCookie(response, String(session.id));
      return response;
    }

    // 4. VÉRIFICATION STEP-UP (Code TOTP 6 chiffres OU code de secours)
    if (action === "verify") {
      const code = String(body.code || "").trim().toUpperCase();
      const cur = await queryNeon(
        `SELECT admin_totp_enabled, admin_totp_secret_enc, admin_totp_last_step, admin_totp_recovery_hashes
         FROM utilisateurs WHERE id::text = $1 LIMIT 1`,
        [String(session.id)]
      );
      const row = cur.rows?.[0];
      if (!row?.admin_totp_enabled || !row?.admin_totp_secret_enc) {
        return NextResponse.json(
          { success: false, error: "Google Authenticator n'est pas encore activé." },
          { status: 400 }
        );
      }

      const secret = decryptTotpSecret(String(row.admin_totp_secret_enc));
      if (!secret) {
        return NextResponse.json({ success: false, error: "Configuration 2FA corrompue." }, { status: 500 });
      }

      const lastStep = row.admin_totp_last_step ? Number(row.admin_totp_last_step) : null;
      const matchedStep = verifyTotpCode(secret, code, lastStep);

      if (matchedStep !== null) {
        await queryNeon(
          `UPDATE utilisateurs SET admin_totp_last_step = $1 WHERE id::text = $2`,
          [matchedStep, String(session.id)]
        );
        const response = NextResponse.json({
          success: true,
          verified: true,
          message: "Console Master SaaS déverrouillée pour 30 minutes.",
        });
        setAdmin2faCookie(response, String(session.id));
        return response;
      }

      // Vérifier si c'est un code de secours à usage unique (XXXX-XXXX)
      if (/^[A-F0-9]{4}-[A-F0-9]{4}$/.test(code)) {
        const hashes: string[] = Array.isArray(row.admin_totp_recovery_hashes)
          ? row.admin_totp_recovery_hashes
          : [];
        const matchIdx = hashes.findIndex((h) => verifyPassword(code, h));
        if (matchIdx !== -1) {
          const remaining = hashes.filter((_, idx) => idx !== matchIdx);
          await queryNeon(
            `UPDATE utilisateurs SET admin_totp_recovery_hashes = $1::jsonb WHERE id::text = $2`,
            [JSON.stringify(remaining), String(session.id)]
          );
          const response = NextResponse.json({
            success: true,
            verified: true,
            usedRecoveryCode: true,
            remainingRecoveryCodes: remaining.length,
            message: `Code de secours validé (${remaining.length} restant(s)). Console déverrouillée pour 30 minutes.`,
          });
          setAdmin2faCookie(response, String(session.id));
          return response;
        }
      }

      return NextResponse.json(
        { success: false, error: "Code Google Authenticator invalide ou déjà utilisé." },
        { status: 401 }
      );
    }

    return NextResponse.json({ success: false, error: "Action 2FA non reconnue." }, { status: 400 });
  } catch (error: any) {
    console.error("Erreur POST /api/admin/2fa:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur serveur 2FA." }, { status: 500 });
  }
}
