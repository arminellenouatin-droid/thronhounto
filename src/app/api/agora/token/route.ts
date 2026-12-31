import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getServerSession } from "@/lib/auth";
import {
  AGORA_ROLE_PUBLISHER,
  AGORA_ROLE_SUBSCRIBER,
  buildAgoraRtcToken,
} from "@/lib/agoraRtcSigner";

export async function GET(request: Request) {
  try {
    // 1. Rate limiting (30 req / min par IP)
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "agora_token", 30, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const { searchParams } = new URL(request.url);
    const rawChannel = searchParams.get("channel") || "thron-live-general";
    const rawUid = searchParams.get("uid") || "0";
    const requestedRole = searchParams.get("role") === "host" ? "host" : "audience";

    // 2. Assainissement et liste blanche de préfixe de canal
    const channelName =
      rawChannel.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "thron-live-general";
    if (!channelName.startsWith("thron-live-")) {
      return NextResponse.json(
        { success: false, error: "Canal de diffusion non autorisé." },
        { status: 403 }
      );
    }

    // 3. Diffuser en direct (host) exige une session authentifiée NON-visiteur côté serveur (AUD-04)
    if (requestedRole === "host") {
      const session = await getServerSession();
      if (!session) {
        return NextResponse.json(
          { success: false, error: "Connexion requise pour démarrer un direct." },
          { status: 401 }
        );
      }
      if (session.role === "visitor") {
        return NextResponse.json(
          {
            success: false,
            error: "Les comptes Visiteurs ne sont pas autorisés à diffuser en direct.",
          },
          { status: 403 }
        );
      }
    }

    const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32) || "0";

    const appId = process.env.NEXT_PUBLIC_AGORA_APP_ID || "";
    const tempToken = process.env.AGORA_TEMP_TOKEN || "";
    const appCertificate = process.env.AGORA_APP_CERTIFICATE || "";

    if (!appId) {
      return NextResponse.json(
        { success: false, error: "Service Agora non disponible." },
        { status: 503 }
      );
    }

    // Génération dynamique d'un jeton Agora RTC signé avec AGORA_APP_CERTIFICATE (valide 1h, n'expire jamais au bout de 24h)
    let dynamicToken: string | null = null;
    if (appId && appCertificate) {
      dynamicToken = buildAgoraRtcToken({
        appId,
        appCertificate,
        channelName,
        uid,
        role: requestedRole === "host" ? AGORA_ROLE_PUBLISHER : AGORA_ROLE_SUBSCRIBER,
        expireSeconds: 1800,
      });
    } else if (tempToken) {
      dynamicToken = tempToken;
    }

    return NextResponse.json({
      success: true,
      appId,
      channelName,
      uid,
      role: requestedRole,
      token: dynamicToken,
      tokenMode: appCertificate ? "dynamic_certificate" : tempToken ? "temp_token" : "none",
      configured: Boolean(appId && (appCertificate || tempToken)),
    });
  } catch (error: any) {
    console.error("Erreur génération token Agora:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Erreur interne lors de la configuration du flux." },
      { status: 500 }
    );
  }
}
