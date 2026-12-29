import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { resolveUserPhoto } from "@/lib/avatar";

export const dynamic = "force-dynamic";

let livesTableEnsured = false;

async function ensureLivesTable() {
  if (!isDatabaseConfigured || livesTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS active_lives (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        host_id VARCHAR(100) NOT NULL,
        host_nom VARCHAR(180) NOT NULL,
        host_grade VARCHAR(100) DEFAULT 'Membre',
        host_photo TEXT,
        lignee VARCHAR(150) DEFAULT 'Communauté Thron',
        temple VARCHAR(180),
        title VARCHAR(200) NOT NULL,
        category VARCHAR(80) DEFAULT 'Direct',
        channel_name VARCHAR(120) NOT NULL,
        status VARCHAR(20) DEFAULT 'live',
        viewers_count INTEGER DEFAULT 1,
        taps_count INTEGER DEFAULT 0,
        gifts_total_fcfa INTEGER DEFAULT 0,
        started_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        ended_at TIMESTAMP WITH TIME ZONE
      );
    `);
    livesTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureLivesTable:", err?.message || err);
  }
}

export async function GET() {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, lives: [] });
  }
  try {
    await ensureLivesTable();
    const res = await queryNeon(
      `SELECT l.id, l.host_id, l.host_nom, l.host_grade,
              COALESCE(NULLIF(u.photo_url, ''), l.host_photo) AS host_photo,
              u.sexe AS host_sexe,
              l.lignee, l.temple, l.title, l.category, l.channel_name,
              l.status, l.viewers_count, l.taps_count, l.gifts_total_fcfa, l.started_at
       FROM active_lives l
       LEFT JOIN utilisateurs u ON u.id::text = l.host_id
       WHERE l.status = 'live' AND l.started_at >= NOW() - INTERVAL '6 hours'
       ORDER BY l.started_at DESC
       LIMIT 20`
    );
    const lives = (res.rows || []).map((row: any) => ({
      ...row,
      host_photo: resolveUserPhoto(row.host_photo, row.host_sexe || "homme"),
    }));
    return NextResponse.json(
      { success: true, lives },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/lives:", error?.message || error);
    return NextResponse.json({ success: true, lives: [] });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "lives_post", 30, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise pour lancer un LIVE." }, { status: 401 });
    }

    const body = await request.json();
    const action = String(body.action || "start");

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: true, id: `live-${Date.now()}` });
    }
    await ensureLivesTable();

    if (action === "start") {
      const title = String(body.title || `LIVE de ${session.prenom} ${session.nom}`).trim().slice(0, 180);
      const category = String(body.category || "Cérémonie & Échange").trim().slice(0, 80);
      const safeHostSlug = String(session.id).replace(/[^a-zA-Z0-9]/g, "").slice(0, 16);
      const channelName = `thron-live-${safeHostSlug}-${Date.now().toString(36)}`;

      // Terminer tout live précédent de cet hôte
      await queryNeon(
        `UPDATE active_lives SET status = 'ended', ended_at = NOW() WHERE host_id = $1 AND status = 'live'`,
        [String(session.id)]
      );

      const inserted = await queryNeon(
        `INSERT INTO active_lives
          (host_id, host_nom, host_grade, host_photo, lignee, temple, title, category, channel_name, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'live')
         RETURNING id, channel_name, started_at`,
        [
          String(session.id),
          `${session.prenom} ${session.nom}`,
          session.grade || "Membre",
          session.photoUrl || null,
          session.lignee || "Communauté Thron",
          session.temple || null,
          title,
          category,
          channelName,
        ]
      );

      // Notifier la communauté qu'un live démarre
      await queryNeon(
        `INSERT INTO user_notifications (user_id, type, title, body, target_tab)
         VALUES ('all', 'live', $1, $2, 'tognon')`,
        [
          `🔴 ${session.prenom} ${session.nom} est en LIVE`,
          title,
        ]
      ).catch(() => {});

      return NextResponse.json(
        {
          success: true,
          id: inserted.rows?.[0]?.id,
          channelName: inserted.rows?.[0]?.channel_name || channelName,
          startedAt: inserted.rows?.[0]?.started_at,
        },
        { status: 201 }
      );
    }

    if (action === "end" && body.liveId) {
      await queryNeon(
        `UPDATE active_lives SET status = 'ended', ended_at = NOW() WHERE id = $1 AND host_id = $2`,
        [String(body.liveId), String(session.id)]
      );
      return NextResponse.json({ success: true });
    }

    if (action === "tap" && body.liveId) {
      const inc = Math.min(50, Math.max(1, Number(body.count || 1)));
      await queryNeon(
        `UPDATE active_lives SET taps_count = taps_count + $1 WHERE id = $2`,
        [inc, String(body.liveId)]
      );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erreur POST /api/lives:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur serveur LIVE." }, { status: 500 });
  }
}
