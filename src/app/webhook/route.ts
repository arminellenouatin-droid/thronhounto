import { NextResponse } from "next/server";
import {
  getMonerooWebhookSecret,
  settleVerifiedMonerooPayment,
  verifyMonerooWebhookSignature,
} from "@/lib/moneroo";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ok: true, provider: "moneroo", status: "ready" });
}

/**
 * Webhook officiel Moneroo configuré sur https://thron.site/webhook
 * - Vérifie la signature HMAC-SHA256 (X-Moneroo-Signature) sur le corps brut
 * - Re-vérifie la transaction côté serveur auprès de api.moneroo.io/v1/payments/{id}/verify
 * - Crédite le portefeuille dans une transaction PostgreSQL atomique idempotente
 */
export async function POST(request: Request) {
  try {
    if (!getMonerooWebhookSecret()) {
      console.error("MONEROO_WEBHOOK_SECRET non configuré.");
      return NextResponse.json({ success: false, error: "Webhook non configuré." }, { status: 503 });
    }

    const rawBody = await request.text();
    const signature =
      request.headers.get("x-moneroo-signature") ||
      request.headers.get("X-Moneroo-Signature") ||
      "";

    if (!verifyMonerooWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ success: false, error: "Signature Moneroo invalide." }, { status: 403 });
    }

    const payload = JSON.parse(rawBody);
    const event = String(payload?.event || "").toLowerCase();
    const paymentId = String(payload?.data?.id || payload?.id || "").trim();

    if (!paymentId) {
      return NextResponse.json({ success: true, ignored: true });
    }

    if (event !== "payment.success" && String(payload?.data?.status || "").toLowerCase() !== "success") {
      return NextResponse.json({ success: true, ignored: true, event });
    }

    const result = await settleVerifiedMonerooPayment(paymentId);
    return NextResponse.json({ success: true, ...result }, { status: 200 });
  } catch (error: any) {
    console.error("Erreur POST /webhook (Moneroo):", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur traitement webhook." }, { status: 500 });
  }
}
