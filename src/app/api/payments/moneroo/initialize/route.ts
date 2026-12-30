import { NextResponse } from "next/server";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { initializeMonerooPayment, isMonerooConfigured } from "@/lib/moneroo";
import { getLiveSaasPricing } from "@/lib/saasPricing";

export const dynamic = "force-dynamic";

const ALLOWED_PURPOSES = new Set([
  "wallet_recharge",
  "donation",
  "subscription",
  "tontine",
  "marketplace",
]);

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: "Origine de requête non autorisée." },
        { status: 403 }
      );
    }

    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "moneroo_init", 15, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de tentatives de paiement. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Veuillez vous connecter pour initier un paiement Moneroo." },
        { status: 401 }
      );
    }

    if (!isMonerooConfigured()) {
      return NextResponse.json(
        {
          success: false,
          error: "La clé API Moneroo (MONEROO_SECRET_KEY) n'est pas encore configurée sur le serveur.",
        },
        { status: 503 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const purpose = ALLOWED_PURPOSES.has(String(body.purpose || ""))
      ? String(body.purpose)
      : "wallet_recharge";
    const planId = body.planId ? String(body.planId).trim().slice(0, 50) : "";
    const cycle = body.cycle === "annuel" ? "annuel" : "mensuel";

    // R-SEC-01 : Pour un abonnement, le serveur décide STRICTEMENT du prix (jamais pris du client)
    let amount = Math.round(Number(body.amount || 0));
    if (purpose === "subscription" && planId) {
      const pricing = await getLiveSaasPricing();
      const serverPlans: Record<string, number> = {
        Togounkpevi: cycle === "annuel" ? pricing.togounkpevi_year : pricing.togounkpevi_month,
        Togoundaho: cycle === "annuel" ? pricing.togoundaho_year : pricing.togoundaho_month,
        Assiata: cycle === "annuel" ? pricing.assiata_year : pricing.assiata_month,
        visitor_monthly: pricing.visitor_month,
        visitor_annual: pricing.visitor_year,
        visitor_video_annual: pricing.visitor_video_year,
      };
      if (!serverPlans[planId]) {
        return NextResponse.json({ success: false, error: "Formule d'abonnement invalide." }, { status: 400 });
      }
      amount = serverPlans[planId];
    }

    const description =
      String(body.description || "").trim().slice(0, 180) ||
      (purpose === "subscription" && planId
        ? `Abonnement THRON HOUNTO — ${planId} (${cycle})`
        : purpose === "donation"
        ? "Don / Offrande THRON HOUNTO"
        : "Recharge Portefeuille THRON HOUNTO");

    if (!Number.isInteger(amount) || amount < 100 || amount > 10_000_000) {
      return NextResponse.json(
        { success: false, error: "Le montant doit être compris entre 100 F CFA et 10 000 000 F CFA." },
        { status: 400 }
      );
    }

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.thron.site").replace(/\/$/, "");
    const returnUrl = `${appUrl}/?tab=outils&tool=wallet&moneroo_return=1`;

    const customerEmail =
      session.email && session.email.includes("@")
        ? session.email
        : `membre-${String(session.id).slice(0, 8)}@thron.site`;

    const init = await initializeMonerooPayment({
      amount,
      currency: "XOF",
      description,
      returnUrl,
      customer: {
        email: customerEmail,
        first_name: session.prenom || "Membre",
        last_name: session.nom || "Thron",
        phone: session.telephone || undefined,
      },
      metadata: {
        user_id: String(session.id),
        purpose,
        description,
        ...(planId ? { plan_id: planId, cycle } : {}),
      },
    });

    return NextResponse.json(
      {
        success: true,
        paymentId: init.paymentId,
        checkoutUrl: init.checkoutUrl,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Erreur POST /api/payments/moneroo/initialize:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible d'initialiser le paiement Moneroo pour le moment." },
      { status: 500 }
    );
  }
}
