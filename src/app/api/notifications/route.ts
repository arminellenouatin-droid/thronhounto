import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

let notifTableEnsured = false;

async function ensureNotificationsTable() {
  if (!isDatabaseConfigured || notifTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS user_notifications (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id VARCHAR(100) NOT NULL,
        type VARCHAR(40) DEFAULT 'info',
        title VARCHAR(180) NOT NULL,
        body TEXT NOT NULL,
        target_tab VARCHAR(40),
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    notifTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureNotificationsTable:", err?.message || err);
  }
}

export async function GET() {
  const session = await getServerSession().catch(() => null);
  if (!session) {
    return NextResponse.json(
      { success: true, notifications: [], unreadCount: 0 },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, notifications: [], unreadCount: 0 });
  }
  try {
    await ensureNotificationsTable();
    const res = await queryNeon(
      `SELECT id, type, title, body, target_tab, is_read, created_at
       FROM user_notifications
       WHERE user_id = $1 OR user_id = 'all'
       ORDER BY created_at DESC
       LIMIT 30`,
      [String(session.id)]
    );
    const rows = res.rows || [];
    const unreadCount = rows.filter((r: any) => !r.is_read).length;
    return NextResponse.json(
      { success: true, notifications: rows, unreadCount },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/notifications:", error?.message || error);
    return NextResponse.json({ success: true, notifications: [], unreadCount: 0 });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "notif_post", 30, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    const body = await request.json();
    const targetUserId = body.userId ? String(body.userId).slice(0, 100) : String(session.id);
    const type = String(body.type || "info").slice(0, 40);
    const title = String(body.title || "").trim().slice(0, 180);
    const text = String(body.body || "").trim().slice(0, 500);
    const targetTab = body.targetTab ? String(body.targetTab).slice(0, 40) : null;

    if (!title || !text) {
      return NextResponse.json({ success: false, error: "Titre et contenu requis." }, { status: 400 });
    }

    if (isDatabaseConfigured) {
      await ensureNotificationsTable();
      const inserted = await queryNeon(
        `INSERT INTO user_notifications (user_id, type, title, body, target_tab)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, created_at`,
        [targetUserId, type, title, text, targetTab]
      );
      return NextResponse.json({ success: true, id: inserted.rows?.[0]?.id }, { status: 201 });
    }
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error: any) {
    console.error("Erreur POST /api/notifications:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur serveur." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    if (isDatabaseConfigured) {
      await ensureNotificationsTable();
      if (body.id) {
        await queryNeon(
          `UPDATE user_notifications SET is_read = TRUE WHERE id = $1 AND (user_id = $2 OR user_id = 'all')`,
          [String(body.id), String(session.id)]
        );
      } else {
        await queryNeon(
          `UPDATE user_notifications SET is_read = TRUE WHERE user_id = $1 OR user_id = 'all'`,
          [String(session.id)]
        );
      }
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erreur PATCH /api/notifications:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur serveur." }, { status: 500 });
  }
}
