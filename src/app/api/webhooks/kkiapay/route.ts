import crypto from "crypto";
import { NextResponse } from "next/server";
import { isDatabaseConfigured, withTransaction } from "@/lib/db";
import { isValidUuid } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

/**
 * Webhook de paiement Kkiapay / Mobile Money
 * Conforme à la règle 4 de AGENTS.md et R-SEC-02 :
 * - Signature vérifiée en temps constant (timingSafeEqual)
 * - Événement dédupliqué via reference_externe UNIQUE
 * - Montant et devise vérifiés côté serveur
 * - Crédit atomique via transaction PostgreSQL (SELECT FOR UPDATE)
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "webhook_kkiapay", 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const webhookSecret = process.env.KKIAPAY_WEBHOOK_SECRET || "";
    if (!webhookSecret) {
      console.error("KKIAPAY_WEBHOOK_SECRET non configuré.");
      return NextResponse.json(
        { success: false, error: "Webhook non configuré." },
        { status: 503 }
      );
    }

    const rawBody = await request.text();
    const receivedSignature =
      request.headers.get("x-kkiapay-secret") ||
      request.headers.get("x-kkiapay-signature") ||
      "";

    if (!receivedSignature) {
      return NextResponse.json(
        { success: false, error: "Signature manquante." },
        { status: 401 }
      );
    }

    // Vérification HMAC-SHA256 ou secret partagé en temps constant
    const expectedHmac = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody, "utf8")
      .digest("hex");

    const sigBuf = Buffer.from(receivedSignature.trim(), "utf8");
    const hmacBuf = Buffer.from(expectedHmac, "utf8");
    const directBuf = Buffer.from(webhookSecret, "utf8");

    const hmacMatch = sigBuf.length === hmacBuf.length && crypto.timingSafeEqual(sigBuf, hmacBuf);
    const secretMatch = sigBuf.length === directBuf.length && crypto.timingSafeEqual(sigBuf, directBuf);

    if (!hmacMatch && !secretMatch) {
      return NextResponse.json(
        { success: false, error: "Signature invalide." },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody);
    const transactionId = String(payload.transactionId || payload.reference || "")
      .trim()
      .slice(0, 120)
      .replace(/[^a-zA-Z0-9_-]/g, "");
    const eventStatus = String(payload.event || payload.status || "").toUpperCase();
    const amount = Number(payload.amount || 0);
    const currency = String(payload.currency || "XOF").toUpperCase();
    const userId = String(payload.data?.userId || payload.userId || "").trim();

    if (!transactionId || !isValidUuid(userId)) {
      return NextResponse.json(
        { success: false, error: "Données de transaction invalides." },
        { status: 400 }
      );
    }

    if (currency !== "XOF" && currency !== "FCFA") {
      return NextResponse.json(
        { success: false, error: "Devise non supportée." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(amount) || amount <= 0 || amount > 50_000_000) {
      return NextResponse.json(
        { success: false, error: "Montant invalide." },
        { status: 400 }
      );
    }

    // Seuls les événements de succès avérés déclenchent un crédit
    if (!["TRANSACTION.SUCCESS", "SUCCESS"].includes(eventStatus)) {
      return NextResponse.json({ success: true, ignored: true });
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json(
        { success: false, error: "Base de données indisponible." },
        { status: 503 }
      );
    }

    const refKey = `KKIAPAY-${transactionId}`;

    const result = await withTransaction(async (txQuery) => {
      // Déduplication idempotente
      const existing = await txQuery(
        "SELECT id FROM wallet_transactions WHERE reference_externe = $1 LIMIT 1",
        [refKey]
      );
      if (existing.rows.length > 0) {
        return { duplicate: true };
      }

      const userRow = await txQuery(
        "SELECT wallet_solde_fcfa FROM utilisateurs WHERE id = $1 FOR UPDATE",
        [userId]
      );
      if (userRow.rows.length === 0) {
        throw new Error("USER_NOT_FOUND");
      }

      const soldeAvant = Number(userRow.rows[0].wallet_solde_fcfa) || 0;
      const soldeApres = soldeAvant + amount;

      await txQuery(
        "UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2",
        [soldeApres, userId]
      );

      await txQuery(
        `INSERT INTO wallet_transactions
          (user_id, type_operation, montant_brut_fcfa, commission_plateforme_fcfa,
           montant_net_fcfa, solde_avant_fcfa, solde_apres_fcfa, reference_externe,
           methode_paiement, statut, description)
         VALUES ($1, 'recharge', $2, 0, $2, $3, $4, $5, 'kkiapay_mobile_money', 'succes', $6)`,
        [
          userId,
          amount,
          soldeAvant,
          soldeApres,
          refKey,
          `Recharge Kkiapay vérifiée (${transactionId})`,
        ]
      );

      return { duplicate: false, soldeApres };
    });

    return NextResponse.json({
      success: true,
      duplicate: result.duplicate,
      reference: refKey,
    });
  } catch (error: any) {
    if (error?.message === "USER_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "Utilisateur bénéficiaire introuvable." },
        { status: 404 }
      );
    }
    console.error("Erreur webhook Kkiapay:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Erreur de traitement du webhook." },
      { status: 500 }
    );
  }
}
