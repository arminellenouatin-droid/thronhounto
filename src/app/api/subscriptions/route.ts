import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getLiveSaasPricing } from "@/app/api/admin/saas/route";

export const dynamic = "force-dynamic";

// Identifiants des 4 comptes fondateurs exonérés d'abonnement à vie (serveur fait foi)
const LIFETIME_EXEMPT_USER_IDS = new Set([
  "f9881d01-3fef-4ce3-9383-959b6a699583", // Lignée Mantinkpon ò (Serge MONSIA)
  "efb650d2-bfa1-4b92-ae68-f59e7ddb5ccc", // Temples Hounnongangan Atchèdédji (Abomey & Savalou)
  "baff5013-37e1-430d-81dd-d3e8ea66592e", // Temple Hounnongan Gbédossou
  "a18e6be7-231f-4f8e-839f-2de29e5d9817", // Temple Hounnon Sèmèvo (Quentin DAVAKAN)
]);

// Tarifs officiels SaaS côté serveur uniquement (R-SEC-01 : jamais pris du client)
const PLAN_PRICES_XOF: Record<
  "Togounkpevi" | "Togoundaho" | "Assiata",
  { mensuel: number; annuel: number }
> = {
  Togounkpevi: { mensuel: 5000, annuel: 50000 },
  Togoundaho: { mensuel: 10000, annuel: 80000 },
  Assiata: { mensuel: 20000, annuel: 150000 },
};

const PRIVATE_API_OPTION_PRICE_XOF = 100000;

let subColsEnsured = false;

async function ensureSubscriptionColumns() {
  if (!isDatabaseConfigured || subColsEnsured) return;
  try {
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS subscription_plan VARCHAR(40) DEFAULT 'free'`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(30) DEFAULT 'inactive'`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS subscription_exempt BOOLEAN DEFAULT FALSE`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMP WITH TIME ZONE`);
    subColsEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureSubscriptionColumns:", err?.message || err);
  }
}

export async function GET() {
  const session = await getServerSession().catch(() => null);
  if (!session) {
    return NextResponse.json(
      {
        success: true,
        authenticated: false,
        plan: "free",
        status: "inactive",
        isLifetimeExempt: false,
        expiresAt: null,
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  const isHardExempt = LIFETIME_EXEMPT_USER_IDS.has(String(session.id));

  if (!isDatabaseConfigured) {
    return NextResponse.json({
      success: true,
      authenticated: true,
      plan: isHardExempt ? "Assiata" : "free",
      status: isHardExempt ? "lifetime_exempt" : "inactive",
      isLifetimeExempt: isHardExempt,
      expiresAt: null,
    });
  }

  try {
    await ensureSubscriptionColumns();
    const res = await queryNeon(
      `SELECT subscription_plan, subscription_status, subscription_exempt, exempt_fees, subscription_expires_at, wallet_solde_fcfa, created_at, role
       FROM utilisateurs
       WHERE id::text = $1
       LIMIT 1`,
      [String(session.id)]
    );
    const row = res.rows?.[0];
    const pricing = await getLiveSaasPricing();
    const exemptFees: string[] = Array.isArray(row?.exempt_fees) ? row.exempt_fees : [];
    const isExempt = isHardExempt || Boolean(row?.subscription_exempt) || exemptFees.includes("subscription");

    // Compter les publications pour le quota visiteur (100 publications gratuites)
    let visitorPostsCount = 0;
    if (session.role === "visitor") {
      const countRes = await queryNeon(
        `SELECT COUNT(*)::int AS cnt FROM togoun_posts WHERE author_id = $1`,
        [String(session.id)]
      ).catch(() => ({ rows: [{ cnt: 0 }] }));
      visitorPostsCount = Number(countRes.rows?.[0]?.cnt || 0);
    }

    // Calcul de la période de grâce de 50 jours pour les temples / lignées
    const graceDays = Number(pricing.temple_grace_days || 50);
    const createdAtDate = row?.created_at ? new Date(row.created_at) : new Date();
    const graceEndsAt = new Date(createdAtDate.getTime() + graceDays * 24 * 60 * 60 * 1000);
    const graceMsLeft = graceEndsAt.getTime() - Date.now();
    const graceDaysRemaining = Math.max(0, Math.ceil(graceMsLeft / (24 * 60 * 60 * 1000)));
    const isInGracePeriod = session.role === "lineage_admin" && graceDaysRemaining > 0;

    if (isExempt) {
      return NextResponse.json(
        {
          success: true,
          authenticated: true,
          plan: "Assiata",
          status: "lifetime_exempt",
          isLifetimeExempt: true,
          exemptFees,
          pricing,
          expiresAt: null,
          graceDaysRemaining: null,
          graceEndsAt: null,
          visitorPostsCount,
          visitorFreePostsLimit: pricing.visitor_free_posts_limit,
          canPublishVideo: true,
          canStartLive: true,
          walletBalance: Number(row?.wallet_solde_fcfa || 0),
        },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const expiresAt = row?.subscription_expires_at ? new Date(row.subscription_expires_at) : null;
    const isActive =
      row?.subscription_status === "active" && (!expiresAt || expiresAt.getTime() > Date.now());
    const activePlan = isActive ? String(row.subscription_plan || "free") : "free";

    const canPublishVideo =
      session.role !== "visitor"
        ? session.role !== "lineage_admin" || isActive || isInGracePeriod
        : activePlan === "visitor_video_annual";
    const canStartLive =
      session.role !== "visitor" &&
      (session.role !== "lineage_admin" || isActive || isInGracePeriod);

    return NextResponse.json(
      {
        success: true,
        authenticated: true,
        plan: activePlan,
        status: isActive ? "active" : isInGracePeriod ? "grace_period" : session.role === "lineage_admin" ? "grace_expired" : "inactive",
        isLifetimeExempt: false,
        exemptFees,
        pricing,
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        graceDaysRemaining: session.role === "lineage_admin" ? graceDaysRemaining : null,
        graceEndsAt: session.role === "lineage_admin" ? graceEndsAt.toISOString() : null,
        visitorPostsCount,
        visitorFreePostsLimit: pricing.visitor_free_posts_limit,
        canPublishVideo,
        canStartLive,
        walletBalance: Number(row?.wallet_solde_fcfa || 0),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/subscriptions:", error?.message || error);
    return NextResponse.json({
      success: true,
      authenticated: true,
      plan: isHardExempt ? "Assiata" : "free",
      status: isHardExempt ? "lifetime_exempt" : "inactive",
      isLifetimeExempt: isHardExempt,
      expiresAt: null,
    });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "subscriptions_post", 15, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }

    if (LIFETIME_EXEMPT_USER_IDS.has(String(session.id))) {
      return NextResponse.json({
        success: true,
        plan: "Assiata",
        status: "lifetime_exempt",
        isLifetimeExempt: true,
        message: "Ce compte fondateur est exonéré d'abonnement à vie (Formule Assiata illimitée).",
      });
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureSubscriptionColumns();
    const livePricing = await getLiveSaasPricing();
    const body = await request.json();
    const action = String(body.action || "subscribe");

    if (action === "private_api_option") {
      const userRes = await queryNeon(
        `SELECT wallet_solde_fcfa, exempt_fees FROM utilisateurs WHERE id::text = $1 LIMIT 1`,
        [String(session.id)]
      );
      const uRow = userRes.rows?.[0];
      const fees: string[] = Array.isArray(uRow?.exempt_fees) ? uRow.exempt_fees : [];
      const currentBal = Number(uRow?.wallet_solde_fcfa || 0);
      const apiPrice = fees.includes("private_api") ? 0 : livePricing.private_api_fee;
      if (currentBal < apiPrice) {
        return NextResponse.json(
          {
            success: false,
            error: `Solde Wallet insuffisant (${currentBal.toLocaleString("fr-FR")} F CFA disponibles sur ${apiPrice.toLocaleString("fr-FR")} F CFA requis).`,
          },
          { status: 400 }
        );
      }

      const nextBal = currentBal - apiPrice;
      await queryNeon(`UPDATE utilisateurs SET wallet_solde_fcfa = $1 WHERE id::text = $2`, [
        nextBal,
        String(session.id),
      ]);
      return NextResponse.json({
        success: true,
        soldeApresFCFA: nextBal,
        message: apiPrice === 0 ? "Option API privée activée gratuitement (exonération) !" : "Option API de paiement privée activée !",
      });
    }

    const planId = String(body.planId || "");
    const cycle = body.cycle === "annuel" ? "annuel" : "mensuel";

    const dynamicPrices: Record<string, { mensuel?: number; annuel?: number; fixed?: number; durationDays?: number }> = {
      Togounkpevi: { mensuel: livePricing.togounkpevi_month, annuel: livePricing.togounkpevi_year },
      Togoundaho: { mensuel: livePricing.togoundaho_month, annuel: livePricing.togoundaho_year },
      Assiata: { mensuel: livePricing.assiata_month, annuel: livePricing.assiata_year },
      visitor_monthly: { fixed: livePricing.visitor_month, durationDays: 30 },
      visitor_annual: { fixed: livePricing.visitor_year, durationDays: 365 },
      visitor_video_annual: { fixed: livePricing.visitor_video_year, durationDays: 365 },
    };

    const planConfig = dynamicPrices[planId];
    if (!planConfig) {
      return NextResponse.json({ success: false, error: "Formule d'abonnement invalide." }, { status: 400 });
    }

    const priceXof =
      typeof planConfig.fixed === "number"
        ? planConfig.fixed
        : Number(planConfig[cycle] || 0);
    const durationDays =
      typeof planConfig.durationDays === "number"
        ? planConfig.durationDays
        : cycle === "annuel"
        ? 365
        : 30;
    const userRes = await queryNeon(
      `SELECT wallet_solde_fcfa, subscription_exempt, exempt_fees FROM utilisateurs WHERE id::text = $1 LIMIT 1`,
      [String(session.id)]
    );
    const row = userRes.rows?.[0];
    const userExemptFees: string[] = Array.isArray(row?.exempt_fees) ? row.exempt_fees : [];
    if (row?.subscription_exempt || userExemptFees.includes("subscription")) {
      return NextResponse.json({
        success: true,
        plan: "Assiata",
        status: "lifetime_exempt",
        isLifetimeExempt: true,
      });
    }

    const currentBal = Number(row?.wallet_solde_fcfa || 0);
    if (currentBal < priceXof) {
      return NextResponse.json(
        {
          success: false,
          error: `Solde Wallet insuffisant : ${currentBal.toLocaleString("fr-FR")} F CFA disponibles pour ${priceXof.toLocaleString("fr-FR")} F CFA requis. Veuillez recharger votre Wallet.`,
        },
        { status: 400 }
      );
    }

    const nextBal = currentBal - priceXof;
    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);

    await queryNeon(
      `UPDATE utilisateurs
       SET wallet_solde_fcfa = $1,
           subscription_plan = $2,
           subscription_status = 'active',
           subscription_expires_at = $3
       WHERE id::text = $4`,
      [nextBal, planId, expiresAt.toISOString(), String(session.id)]
    );

    return NextResponse.json({
      success: true,
      plan: planId,
      status: "active",
      isLifetimeExempt: false,
      expiresAt: expiresAt.toISOString(),
      soldeApresFCFA: nextBal,
      message: `Formule ${planId} (${cycle}) activée jusqu'au ${expiresAt.toLocaleDateString("fr-FR")} !`,
    });
  } catch (error: any) {
    console.error("Erreur POST /api/subscriptions:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur lors de la souscription." }, { status: 500 });
  }
}
