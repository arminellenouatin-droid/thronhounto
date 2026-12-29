import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon, withTransaction } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";

// Types autorisés depuis le client (les recharges passent EXCLUSIVEMENT par webhook signé)
const CLIENT_DEBIT_TYPES = new Set([
  "abonnement_lignee",
  "cotisation",
  "tontine",
  "vente_marketplace",
  "retrait",
]);

export async function GET(request: Request) {
  // 1. Contrôle du débit (Rate Limiting)
  const clientIp = getClientIp(request);
  const rateCheck = checkRateLimit(clientIp, "wallet_read", 40, 60 * 1000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { success: false, error: "Trop de requêtes. Veuillez patienter." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfterSeconds) } }
    );
  }

  // 2. R-SEC-01 : Refus par défaut — l'identité vient uniquement de la session serveur
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Authentification requise." },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const requestedUserId = searchParams.get("userId");

  // Un utilisateur normal ne peut consulter QUE son propre portefeuille (anti-IDOR)
  const targetUserId =
    session.role === "master_admin" && requestedUserId && isValidUuid(requestedUserId)
      ? requestedUserId
      : session.id;

  if (isDatabaseConfigured && isValidUuid(targetUserId)) {
    try {
      const balanceRes = await queryNeon(
        "SELECT wallet_solde_fcfa FROM utilisateurs WHERE id = $1 LIMIT 1",
        [targetUserId]
      );
      const ledgerRes = await queryNeon(
        `SELECT id, type_operation, montant_brut_fcfa, commission_plateforme_fcfa,
                montant_net_fcfa, solde_avant_fcfa, solde_apres_fcfa,
                reference_externe, statut, description, created_at
         FROM wallet_transactions
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 50`,
        [targetUserId]
      );

      return NextResponse.json({
        success: true,
        soldeFCFA: Number(balanceRes.rows[0]?.wallet_solde_fcfa) || 0,
        devise: "FCFA (XOF)",
        commissionPlateformeTaux: 0.08,
        transactions: ledgerRes.rows || [],
      });
    } catch (e: any) {
      console.error("Erreur lecture Neon DB wallet:", e?.message || e);
      return NextResponse.json(
        { success: false, error: "Impossible de charger le portefeuille." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({
    success: true,
    soldeFCFA: session.walletBalance || 0,
    devise: "FCFA (XOF)",
    commissionPlateformeTaux: 0.08,
    transactions: [],
  });
}

export async function POST(request: Request) {
  // 0. Protection CSRF (vérification Same-Origin)
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { success: false, error: "Origine de requête non autorisée." },
      { status: 403 }
    );
  }

  // 1. Contrôle du débit (Rate Limiting)
  const clientIp = getClientIp(request);
  const rateCheck = checkRateLimit(clientIp, "wallet_tx", 20, 60 * 1000);
  if (!rateCheck.allowed) {
    return NextResponse.json(
      { success: false, error: "Trop de transactions rapprochées. Veuillez patienter." },
      { status: 429, headers: { "Retry-After": String(rateCheck.retryAfterSeconds) } }
    );
  }

  // 2. R-SEC-01 : Authentification obligatoire côté serveur
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { success: false, error: "Authentification requise pour effectuer une transaction." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const { type, montant, reference, ligneeId, description } = body;

    // 3. Interdire l'auto-crédit (recharge) depuis le client — seul le webhook Kkiapay peut créditer
    if (type === "recharge") {
      return NextResponse.json(
        {
          success: false,
          error: "Les recharges sont créditées uniquement après confirmation vérifiée du prestataire de paiement.",
        },
        { status: 403 }
      );
    }

    if (!type || !CLIENT_DEBIT_TYPES.has(type)) {
      return NextResponse.json(
        { success: false, error: "Type d'opération financière invalide." },
        { status: 400 }
      );
    }

    // 4. Validation stricte du montant (entier strictement positif, max 50 millions FCFA)
    const amountNum = Number(montant);
    if (
      !Number.isFinite(amountNum) ||
      amountNum <= 0 ||
      amountNum > 50_000_000 ||
      !Number.isInteger(amountNum)
    ) {
      return NextResponse.json(
        { success: false, error: "Montant invalide (entier positif inférieur à 50 000 000 FCFA)." },
        { status: 400 }
      );
    }

    if (type === "retrait" && amountNum < 2000) {
      return NextResponse.json(
        { success: false, error: "Le montant minimum de retrait est de 2 000 F CFA." },
        { status: 400 }
      );
    }

    // Clé d'idempotence obligatoire et assainie
    const cleanRef = String(reference || `TX-${session.id.slice(0, 8)}-${Date.now()}`)
      .slice(0, 120)
      .replace(/[^a-zA-Z0-9_-]/g, "");

    const cleanDesc = String(description || `Opération ${type}`).slice(0, 240);

    // Le serveur calcule la commission (8% pour ventes, cotisations et tontines)
    let commission = 0;
    if (["vente_marketplace", "cotisation", "tontine"].includes(type)) {
      commission = Math.round(amountNum * 0.08);
    }
    const net = type === "vente_marketplace" ? amountNum - commission : amountNum;

    // 5. R-SEC-02 : Exécution dans une transaction PostgreSQL atomique (SELECT FOR UPDATE + ledger)
    if (isDatabaseConfigured && isValidUuid(session.id)) {
      const txResult = await withTransaction(async (txQuery) => {
        // Vérification idempotence avant tout débit
        const existingTx = await txQuery(
          `SELECT reference_externe, montant_brut_fcfa, commission_plateforme_fcfa,
                  montant_net_fcfa, solde_apres_fcfa, statut, created_at
           FROM wallet_transactions
           WHERE reference_externe = $1
           LIMIT 1`,
          [cleanRef]
        );
        if (existingTx.rows.length > 0) {
          return { duplicate: true, row: existingTx.rows[0] };
        }

        // Verrouillage pessimiste de la ligne utilisateur pour éviter les courses (race conditions)
        const userLock = await txQuery(
          "SELECT wallet_solde_fcfa FROM utilisateurs WHERE id = $1 FOR UPDATE",
          [session.id]
        );

        if (userLock.rows.length === 0) {
          throw new Error("USER_NOT_FOUND");
        }

        const soldeAvant = Number(userLock.rows[0].wallet_solde_fcfa) || 0;
        if (soldeAvant < amountNum) {
          throw new Error("INSUFFICIENT_FUNDS");
        }

        const soldeApres = soldeAvant - amountNum;

        await txQuery(
          "UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id = $2",
          [soldeApres, session.id]
        );

        await txQuery(
          `INSERT INTO wallet_transactions
            (user_id, lignee_id, type_operation, montant_brut_fcfa, commission_plateforme_fcfa,
             montant_net_fcfa, solde_avant_fcfa, solde_apres_fcfa, reference_externe, statut, description)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'succes', $10)`,
          [
            session.id,
            ligneeId ? String(ligneeId).slice(0, 100) : null,
            type,
            amountNum,
            commission,
            net,
            soldeAvant,
            soldeApres,
            cleanRef,
            cleanDesc,
          ]
        );

        return { duplicate: false, soldeApres };
      });

      if (txResult.duplicate) {
        return NextResponse.json({
          success: true,
          idempotentReplay: true,
          reference: cleanRef,
          soldeApresFCFA: Number(txResult.row.solde_apres_fcfa) || 0,
          message: "Transaction déjà enregistrée (idempotence garantie).",
        });
      }

      return NextResponse.json({
        success: true,
        reference: cleanRef,
        type,
        montantBrut: amountNum,
        commission8pct: commission,
        montantNet: net,
        soldeApresFCFA: txResult.soldeApres,
        statut: "succes",
        message: "Transaction enregistrée avec succès dans le grand livre.",
        timestamp: new Date().toISOString(),
      });
    }

    return NextResponse.json(
      { success: false, error: "Base de données non configurée pour persister la transaction." },
      { status: 503 }
    );
  } catch (err: any) {
    if (err?.message === "INSUFFICIENT_FUNDS") {
      return NextResponse.json(
        { success: false, error: "Solde insuffisant dans votre portefeuille." },
        { status: 400 }
      );
    }
    if (err?.message === "USER_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "Compte utilisateur introuvable." },
        { status: 404 }
      );
    }
    console.error("Erreur API Wallet POST:", err?.message || err);
    return NextResponse.json(
      { success: false, error: "Erreur interne lors du traitement de la transaction financière." },
      { status: 500 }
    );
  }
}
