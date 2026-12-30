import crypto from "crypto";
import { isDatabaseConfigured, queryNeon, withTransaction } from "@/lib/db";
import { isValidUuid } from "@/lib/auth";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";

const MONEROO_API_BASE = (process.env.MONEROO_API_URL || "https://api.moneroo.io/v1").replace(/\/$/, "");

export function getMonerooSecretKey(): string {
  return (process.env.MONEROO_SECRET_KEY || "").trim();
}

export function getMonerooWebhookSecret(): string {
  return (process.env.MONEROO_WEBHOOK_SECRET || "").trim();
}

export function isMonerooConfigured(): boolean {
  return getMonerooSecretKey().length > 10;
}

/**
 * Vérification cryptographique HMAC-SHA256 en temps constant du header X-Moneroo-Signature
 */
export function verifyMonerooWebhookSignature(rawBody: string, signatureHeader: string): boolean {
  const secret = getMonerooWebhookSecret();
  if (!secret || !signatureHeader) return false;

  const expectedHex = crypto
    .createHmac("sha256", secret)
    .update(rawBody, "utf8")
    .digest("hex");

  const received = signatureHeader.trim();
  const a = Buffer.from(received, "utf8");
  const b = Buffer.from(expectedHex, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export interface MonerooInitInput {
  amount: number;
  currency?: string;
  description: string;
  returnUrl: string;
  customer: {
    email: string;
    first_name: string;
    last_name: string;
    phone?: string;
  };
  metadata: Record<string, string>;
}

/**
 * Initialise un paiement Moneroo côté serveur et retourne l'URL de checkout sécurisée
 */
export async function initializeMonerooPayment(input: MonerooInitInput): Promise<{
  paymentId: string;
  checkoutUrl: string;
}> {
  const secretKey = getMonerooSecretKey();
  if (!secretKey) {
    throw new Error("MONEROO_NOT_CONFIGURED");
  }

  const res = await fetch(`${MONEROO_API_BASE}/payments/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      amount: Math.round(input.amount),
      currency: (input.currency || "XOF").toUpperCase(),
      description: input.description.slice(0, 200),
      return_url: input.returnUrl,
      customer: {
        email: input.customer.email,
        first_name: input.customer.first_name.slice(0, 80) || "Membre",
        last_name: input.customer.last_name.slice(0, 80) || "Thron",
        ...(input.customer.phone ? { phone: input.customer.phone.slice(0, 30) } : {}),
      },
      metadata: input.metadata,
    }),
    cache: "no-store",
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.data?.checkout_url || !json?.data?.id) {
    const msg = json?.message || json?.error || `Erreur Moneroo (${res.status})`;
    throw new Error(String(msg));
  }

  return {
    paymentId: String(json.data.id),
    checkoutUrl: String(json.data.checkout_url),
  };
}

/**
 * Re-vérifie un paiement directement auprès des serveurs Moneroo (Règle 4 AGENTS.md)
 */
export async function verifyMonerooPayment(paymentId: string): Promise<{
  id: string;
  status: string;
  amount: number;
  currency: string;
  metadata: Record<string, any>;
}> {
  const secretKey = getMonerooSecretKey();
  if (!secretKey) {
    throw new Error("MONEROO_NOT_CONFIGURED");
  }

  const safeId = paymentId.trim().replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) {
    throw new Error("INVALID_PAYMENT_ID");
  }

  const res = await fetch(`${MONEROO_API_BASE}/payments/${encodeURIComponent(safeId)}/verify`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    cache: "no-store",
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json?.data) {
    throw new Error(String(json?.message || `Vérification Moneroo échouée (${res.status})`));
  }

  const d = json.data;
  const currencyCode =
    typeof d.currency === "string"
      ? d.currency.toUpperCase()
      : String(d.currency?.code || "XOF").toUpperCase();

  return {
    id: String(d.id || safeId),
    status: String(d.status || "").toLowerCase(),
    amount: Number(d.amount || 0),
    currency: currencyCode,
    metadata: typeof d.metadata === "object" && d.metadata ? d.metadata : {},
  };
}

/**
 * Règle un paiement Moneroo après re-vérification serveur-à-serveur.
 * Transaction PostgreSQL atomique + déduplication idempotente par reference_externe.
 */
export async function settleVerifiedMonerooPayment(paymentId: string): Promise<{
  settled: boolean;
  duplicate?: boolean;
  status: string;
  amount?: number;
  soldeApresFCFA?: number;
  purpose?: string;
}> {
  const verified = await verifyMonerooPayment(paymentId);

  if (verified.status !== "success") {
    return { settled: false, status: verified.status };
  }

  if (verified.currency !== "XOF" && verified.currency !== "XAF") {
    throw new Error(`DEVISE_NON_SUPPORTEE:${verified.currency}`);
  }

  const amount = Math.round(verified.amount);
  if (!Number.isInteger(amount) || amount <= 0 || amount > 50_000_000) {
    throw new Error("MONTANT_INVALIDE");
  }

  const userId = String(verified.metadata?.user_id || "").trim();
  const purpose = String(verified.metadata?.purpose || "wallet_recharge").trim();
  const planId = String(verified.metadata?.plan_id || "").trim();
  const cycle = String(verified.metadata?.cycle || "mensuel").trim();
  const description = String(
    verified.metadata?.description || "Recharge Wallet THRON HOUNTO via Moneroo"
  ).slice(0, 250);

  if (!isDatabaseConfigured) {
    return { settled: true, status: "success", amount, purpose };
  }

  if (!isValidUuid(userId)) {
    // Paiement sans utilisateur UUID valide (ex: don visiteur anonyme) — on journalise uniquement
    return { settled: true, status: "success", amount, purpose };
  }

  const refKey = `MONEROO-${verified.id}`;

  const txResult = await withTransaction(async (txQuery) => {
    // Déduplication idempotente stricte
    const existing = await txQuery(
      `SELECT id, solde_apres_fcfa FROM wallet_transactions WHERE reference_externe = $1 LIMIT 1`,
      [refKey]
    );
    if (existing.rows.length > 0) {
      return {
        duplicate: true,
        soldeApresFCFA: Number(existing.rows[0].solde_apres_fcfa || 0),
      };
    }

    const userRow = await txQuery(
      `SELECT wallet_solde_fcfa FROM utilisateurs WHERE id = $1 FOR UPDATE`,
      [userId]
    );
    if (userRow.rows.length === 0) {
      throw new Error("USER_NOT_FOUND");
    }

    const soldeAvant = Number(userRow.rows[0].wallet_solde_fcfa || 0);
    const isDirectDonation = purpose === "donation";
    const isDirectSubscription = purpose === "subscription" && Boolean(planId);
    const soldeApres = isDirectDonation || isDirectSubscription ? soldeAvant : soldeAvant + amount;

    if (isDirectSubscription) {
      const durationDays =
        planId === "visitor_monthly" || (cycle !== "annuel" && !planId.endsWith("_annual"))
          ? 30
          : 365;
      const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
      await txQuery(
        `UPDATE utilisateurs
         SET subscription_plan = $1,
             subscription_status = 'active',
             subscription_expires_at = $2
         WHERE id = $3`,
        [planId, expiresAt, userId]
      );
    } else if (!isDirectDonation) {
      await txQuery(
        `UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2`,
        [soldeApres, userId]
      );
    }

    await txQuery(
      `INSERT INTO wallet_transactions
        (user_id, type_operation, montant_brut_fcfa, commission_plateforme_fcfa, montant_net_fcfa,
         solde_avant_fcfa, solde_apres_fcfa, reference_externe, statut, description)
       VALUES ($1, $2, $3, 0, $3, $4, $5, $6, 'reussi', $7)`,
      [
        userId,
        isDirectSubscription ? "abonnement_moneroo" : isDirectDonation ? "don_moneroo" : "recharge",
        amount,
        soldeAvant,
        soldeApres,
        refKey,
        description,
      ]
    );

    return { duplicate: false, soldeApresFCFA: soldeApres };
  });

  if (!txResult.duplicate) {
    await dispatchSiteNotification({
      targetUserId: userId,
      type: "payment",
      title:
        purpose === "donation"
          ? "Don Moneroo confirmé"
          : "Recharge Wallet Moneroo réussie",
      body:
        purpose === "donation"
          ? `Votre offrande de ${amount.toLocaleString("fr-FR")} F CFA via Moneroo a été validée.`
          : `+${amount.toLocaleString("fr-FR")} F CFA crédités sur votre Portefeuille THRON HOUNTO.`,
      targetTab: "outils",
      url: "/?tab=outils&tool=wallet",
    }).catch(() => {});
  }

  return {
    settled: true,
    duplicate: txResult.duplicate,
    status: "success",
    amount,
    soldeApresFCFA: txResult.soldeApresFCFA,
    purpose,
  };
}
