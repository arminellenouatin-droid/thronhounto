import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

let pushTableEnsured = false;

async function ensurePushTable() {
  if (!isDatabaseConfigured || pushTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS push_tokens (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id VARCHAR(100) NOT NULL,
        fcm_token TEXT NOT NULL UNIQUE,
        platform VARCHAR(40) DEFAULT 'web',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    pushTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensurePushTable:", err?.message || err);
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "push_sub", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const token = typeof body.token === "string" ? body.token.trim() : "";
    if (!token || token.length < 20 || token.length > 1000) {
      return NextResponse.json({ success: false, error: "Jeton FCM invalide." }, { status: 400 });
    }

    if (isDatabaseConfigured) {
      await ensurePushTable();
      await queryNeon(
        `INSERT INTO push_tokens (user_id, fcm_token, platform, updated_at)
         VALUES ($1, $2, 'web', NOW())
         ON CONFLICT (fcm_token) DO UPDATE SET user_id = EXCLUDED.user_id, updated_at = NOW()`,
        [String(session.id), token]
      );
    }

    return NextResponse.json({ success: true, message: "Notifications Push Firebase activées !" });
  } catch (error: any) {
    console.error("Erreur POST /api/push/subscribe:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur serveur." }, { status: 500 });
  }
}
