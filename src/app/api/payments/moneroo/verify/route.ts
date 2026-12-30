import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { isMonerooConfigured, settleVerifiedMonerooPayment } from "@/lib/moneroo";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "moneroo_verify", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }

    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }

    if (!isMonerooConfigured()) {
      return NextResponse.json({ success: false, error: "Moneroo non configuré." }, { status: 503 });
    }

    const { searchParams } = new URL(request.url);
    const paymentId = String(searchParams.get("paymentId") || "").trim();
    if (!paymentId) {
      return NextResponse.json({ success: false, error: "paymentId manquant." }, { status: 400 });
    }

    const result = await settleVerifiedMonerooPayment(paymentId);
    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (error: any) {
    console.error("Erreur GET /api/payments/moneroo/verify:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de vérifier le paiement Moneroo." },
      { status: 500 }
    );
  }
}
