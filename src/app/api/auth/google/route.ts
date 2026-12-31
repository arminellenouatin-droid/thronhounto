import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import {
  ensureAuthColumns,
  setSessionCookie,
  verifySameOrigin,
  SessionUser,
  UserRole,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { resolveUserPhoto } from "@/lib/avatar";

export const dynamic = "force-dynamic";

const ALLOWED_ROLES = new Set(["visitor", "member", "seller", "lineage_admin", "master_admin"]);

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }

    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "auth_google", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de tentatives. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const expectedClientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
    if (!expectedClientId) {
      return NextResponse.json(
        { success: false, error: "Google Login n'est pas encore configuré sur le serveur." },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const credential = typeof body.credential === "string" ? body.credential.trim() : "";
    if (!credential || credential.length > 5000) {
      return NextResponse.json({ success: false, error: "Jeton Google manquant ou invalide." }, { status: 400 });
    }

    // Vérification cryptographique côté serveur auprès de Google Identity Services
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { cache: "no-store" }
    );
    if (!verifyRes.ok) {
      return NextResponse.json({ success: false, error: "Jeton Google invalide ou expiré." }, { status: 401 });
    }

    const payload = await verifyRes.json();
    const aud = String(payload.aud || "");
    const emailVerified = payload.email_verified === true || payload.email_verified === "true";
    const email = String(payload.email || "").trim().toLowerCase();

    if (aud !== expectedClientId || !emailVerified || !email) {
      return NextResponse.json(
        { success: false, error: "Validation du compte Google refusée." },
        { status: 401 }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureAuthColumns();
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE`).catch(() => {});
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS banned_reason TEXT`).catch(() => {});

    const givenName = String(payload.given_name || payload.name || "Membre").trim().slice(0, 80);
    const familyName = String(payload.family_name || "").trim().slice(0, 80) || "Thron";
    const googlePicture =
      typeof payload.picture === "string" && payload.picture.startsWith("https://")
        ? payload.picture
        : null;

    // Recherche du compte existant par email
    let res = await queryNeon(
      `SELECT u.id, u.nom, u.prenom, u.sexe, u.email, u.telephone, u.role, u.type_compte,
              u.affiliation, u.grade_id, u.lignee_id, u.temple_id, u.wallet_solde_fcfa, u.photo_url,
              u.is_banned, u.banned_reason,
              g.nom AS grade_nom, l.nom AS lignee_nom, t.nom AS temple_nom
       FROM utilisateurs u
       LEFT JOIN grades g ON g.id = u.grade_id
       LEFT JOIN lignees l ON l.id = u.lignee_id
       LEFT JOIN temples t ON t.id = u.temple_id
       WHERE LOWER(u.email) = $1
       LIMIT 1`,
      [email]
    );

    let dbUser = res.rows?.[0];

    if (dbUser?.is_banned) {
      return NextResponse.json(
        {
          success: false,
          error: dbUser.banned_reason
            ? `Ce compte est suspendu : ${dbUser.banned_reason}`
            : "Ce compte a été suspendu par l'administration.",
        },
        { status: 403 }
      );
    }

    // Création automatique du compte si premier login Google / One Tap
    if (!dbUser) {
      const inserted = await queryNeon(
        `INSERT INTO utilisateurs
          (nom, prenom, sexe, email, telephone, role, type_compte, affiliation, photo_url, wallet_solde_fcfa, statut_validation)
         VALUES ($1, $2, 'homme', $3, NULL, 'visitor', 'visiteur', NULL, $4, 0, 'valide')
         RETURNING id, nom, prenom, sexe, email, telephone, role, type_compte, affiliation, grade_id, lignee_id, temple_id, wallet_solde_fcfa, photo_url`,
        [familyName, givenName, email, googlePicture]
      );
      dbUser = inserted.rows?.[0];
    } else if (!dbUser.photo_url && googlePicture) {
      await queryNeon(`UPDATE utilisateurs SET photo_url = $1 WHERE id = $2`, [googlePicture, dbUser.id]).catch(() => {});
      dbUser.photo_url = googlePicture;
    }

    const resolvedRole: UserRole = ALLOWED_ROLES.has(dbUser.role)
      ? (dbUser.role as UserRole)
      : "visitor";
    const resolvedGrade =
      dbUser.grade_nom || dbUser.grade_id || (resolvedRole === "visitor" ? "Visiteur" : "Hounvi");
    const resolvedLignee =
      dbUser.lignee_nom || (resolvedRole === "visitor" ? "Aucune" : "Mantinkpon ò");
    const resolvedTemple =
      dbUser.temple_nom || (resolvedRole === "visitor" ? "Aucun" : "Temple Alafia");

    const sessionUser: SessionUser = {
      id: String(dbUser.id),
      role: resolvedRole,
      nom: dbUser.nom || familyName,
      prenom: dbUser.prenom || givenName,
      titreSpirituel:
        resolvedRole === "master_admin"
          ? `${resolvedGrade} • Super-Admin SaaS & Responsable de Temple`
          : resolvedRole === "lineage_admin"
          ? `${resolvedGrade} • Responsable de Temple`
          : resolvedRole === "visitor"
          ? "Visiteur / Curieux"
          : `${resolvedGrade} • Lignée ${resolvedLignee}`,
      grade: resolvedGrade,
      affiliation: dbUser.affiliation || "Non-affilié",
      lignee: resolvedLignee,
      courant: "Thron Kpéto Déka Alafia",
      temple: resolvedTemple,
      email: dbUser.email || email,
      telephone: dbUser.telephone || "",
      walletBalance: Number(dbUser.wallet_solde_fcfa || 0),
      photoUrl: resolveUserPhoto(dbUser.photo_url, dbUser.sexe || "homme"),
      isMemberOfLignee: resolvedRole !== "visitor" || Boolean(dbUser.temple_id || dbUser.lignee_id),
    };

    const response = NextResponse.json({ success: true, user: sessionUser }, { status: 200 });
    setSessionCookie(response, sessionUser);
    return response;
  } catch (error: any) {
    console.error("Erreur POST /api/auth/google:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de finaliser la connexion Google." },
      { status: 500 }
    );
  }
}
