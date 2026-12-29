import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getServerSession, verifySameOrigin } from "@/lib/auth";

let postsTableEnsured = false;

async function ensurePostsTable() {
  if (!isDatabaseConfigured || postsTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS togoun_posts (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        author_id VARCHAR(100) NOT NULL,
        author_nom VARCHAR(180) NOT NULL,
        author_grade VARCHAR(100) DEFAULT 'Membre',
        author_photo TEXT,
        lignee VARCHAR(150) DEFAULT 'Communauté Thron',
        audience VARCHAR(40) DEFAULT 'public',
        content TEXT NOT NULL,
        location VARCHAR(150),
        bg_gradient VARCHAR(120),
        image_url TEXT,
        video_url TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    postsTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensurePostsTable:", err?.message || err);
  }
}

export async function GET() {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, posts: [] });
  }
  try {
    await ensurePostsTable();
    const res = await queryNeon(
      `SELECT id, author_nom, author_grade, author_photo, lignee, audience,
              content, location, bg_gradient, image_url, video_url, created_at
       FROM togoun_posts
       WHERE audience = 'public'
       ORDER BY created_at DESC
       LIMIT 30`
    );
    return NextResponse.json({ success: true, posts: res.rows || [] });
  } catch (error: any) {
    console.error("Erreur GET /api/posts:", error?.message || error);
    return NextResponse.json({ success: true, posts: [] });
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
    const rate = checkRateLimit(clientIp, "togoun_post", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de publications rapprochées. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Connexion requise pour publier." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const content = String(body.content || "").trim().slice(0, 3000);
    const audience = ["public", "abonnes", "lignee", "grade_hounnon", "moi"].includes(body.audience)
      ? body.audience
      : "public";
    const location = body.location ? String(body.location).trim().slice(0, 120) : null;
    const bgGradient = body.bgGradient ? String(body.bgGradient).trim().slice(0, 120) : null;
    const imageUrl =
      typeof body.imageUrl === "string" &&
      (body.imageUrl.startsWith("https://") || (body.imageUrl.startsWith("data:image/") && body.imageUrl.length < 1_500_000))
        ? body.imageUrl
        : null;
    const videoUrl =
      typeof body.videoUrl === "string" && body.videoUrl.startsWith("https://")
        ? body.videoUrl
        : null;

    if (!content && !imageUrl && !videoUrl) {
      return NextResponse.json(
        { success: false, error: "Le contenu de la publication ne peut pas être vide." },
        { status: 400 }
      );
    }

    if (isDatabaseConfigured) {
      await ensurePostsTable();
      const inserted = await queryNeon(
        `INSERT INTO togoun_posts
          (author_id, author_nom, author_grade, author_photo, lignee, audience, content, location, bg_gradient, image_url, video_url)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, created_at`,
        [
          session.id,
          `${session.prenom} ${session.nom}`,
          session.grade || "Membre",
          session.photoUrl || null,
          session.lignee || "Communauté Thron",
          audience,
          content,
          location,
          bgGradient,
          imageUrl,
          videoUrl,
        ]
      );
      return NextResponse.json(
        {
          success: true,
          id: inserted.rows[0]?.id,
          createdAt: inserted.rows[0]?.created_at,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ success: true, id: `post-${Date.now()}` }, { status: 201 });
  } catch (error: any) {
    console.error("Erreur POST /api/posts:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible d'enregistrer la publication." },
      { status: 500 }
    );
  }
}
