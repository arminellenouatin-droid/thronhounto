import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";

export const dynamic = "force-dynamic";

let storiesTableEnsured = false;

async function ensureStoriesTable() {
  if (!isDatabaseConfigured || storiesTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS togoun_stories (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        author_id VARCHAR(100) NOT NULL,
        author_nom VARCHAR(180) NOT NULL,
        author_photo TEXT,
        media_url TEXT NOT NULL,
        media_type VARCHAR(20) DEFAULT 'image',
        caption TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    storiesTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureStoriesTable:", err?.message || err);
  }
}

export async function GET() {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, stories: [] });
  }
  try {
    await ensureStoriesTable();
    const res = await queryNeon(
      `SELECT s.id, s.author_nom,
              COALESCE(NULLIF(u.photo_url, ''), s.author_photo) AS author_photo,
              u.sexe AS author_sexe,
              s.media_url, s.media_type, s.caption, s.created_at
       FROM togoun_stories s
       LEFT JOIN utilisateurs u ON u.id::text = s.author_id
       WHERE s.created_at >= NOW() - INTERVAL '48 hours'
       ORDER BY s.created_at DESC
       LIMIT 30`
    );
    const stories = (res.rows || []).map((row: any) => ({
      ...row,
      author_photo: resolveUserPhoto(row.author_photo, row.author_sexe),
    }));
    return NextResponse.json(
      { success: true, stories },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/stories:", error?.message || error);
    return NextResponse.json({ success: true, stories: [] });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: "Origine de requête non autorisée." },
        { status: 403 }
      );
    }

    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "togoun_story", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de stories rapprochées. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Connexion requise pour publier une Story." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const caption = String(body.caption || "").trim().slice(0, 300);
    const mediaType = body.mediaType === "video" ? "video" : "image";
    const rawMediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl.trim() : "";

    // Neon ne stocke que les URLs Cloudflare R2 (https://...), jamais de blobs base64
    const isValidUrl = rawMediaUrl.startsWith("https://");

    if (!isValidUrl) {
      return NextResponse.json(
        { success: false, error: "Veuillez sélectionner une image ou une vidéo valide pour votre Story." },
        { status: 400 }
      );
    }

    if (isDatabaseConfigured) {
      await ensureStoriesTable();
      // Protection anti-doublon : si le même média a déjà été publié par cet auteur dans les 2 dernières minutes
      const existing = await queryNeon(
        `SELECT id, created_at FROM togoun_stories
         WHERE author_id = $1 AND media_url = $2 AND created_at >= NOW() - INTERVAL '2 minutes'
         ORDER BY created_at DESC LIMIT 1`,
        [session.id, rawMediaUrl]
      );
      if (existing.rows && existing.rows.length > 0) {
        return NextResponse.json(
          {
            success: true,
            id: existing.rows[0].id,
            createdAt: existing.rows[0].created_at,
            deduplicated: true,
          },
          { status: 200 }
        );
      }

      const inserted = await queryNeon(
        `INSERT INTO togoun_stories
          (author_id, author_nom, author_photo, media_url, media_type, caption)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, created_at`,
        [
          session.id,
          `${session.prenom} ${session.nom}`,
          session.photoUrl || null,
          rawMediaUrl,
          mediaType,
          caption || "Moment partagé sur Togoun thronton",
        ]
      );

      await dispatchSiteNotification({
        targetUserId: "all",
        excludeUserId: String(session.id),
        type: "story",
        title: `Nouveau statut de ${session.prenom} ${session.nom}`,
        body: caption || "Votre proche vient de publier un nouveau statut 24h.",
        targetTab: "togoun",
        url: "/?tab=togoun",
      }).catch(() => {});

      return NextResponse.json(
        {
          success: true,
          id: inserted.rows[0]?.id,
          createdAt: inserted.rows[0]?.created_at,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ success: true, id: `st-${Date.now()}` }, { status: 201 });
  } catch (error: any) {
    console.error("Erreur POST /api/stories:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible d'enregistrer votre Story." },
      { status: 500 }
    );
  }
}
