import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";

export const dynamic = "force-dynamic";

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
        views_count INTEGER DEFAULT 1,
        is_boosted BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`ALTER TABLE togoun_posts ADD COLUMN IF NOT EXISTS views_count INTEGER DEFAULT 1`).catch(() => {});
    await queryNeon(`ALTER TABLE togoun_posts ADD COLUMN IF NOT EXISTS is_boosted BOOLEAN DEFAULT FALSE`).catch(() => {});
    postsTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensurePostsTable:", err?.message || err);
  }
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, posts: [], hasMore: false });
  }
  try {
    await ensurePostsTable();
    const { searchParams } = new URL(request.url);
    const limit = Math.min(50, Math.max(1, Number(searchParams.get("limit") || 15)));
    const offset = Math.max(0, Number(searchParams.get("offset") || 0));
    const type = searchParams.get("type") === "video" ? "video" : "all";

    const session = await getServerSession().catch(() => null);
    const viewerId = session?.id ? String(session.id) : null;
    const requestedRegion = String(searchParams.get("region") || searchParams.get("country") || "").trim().slice(0, 80);

    // Résoudre le profil géographique & relationnel de l'utilisateur pour l'algorithme de priorité :
    // 1. Boostées -> 2. Proches (même temple, parrain/filleul, même lignée) -> 3. Région/Ville/Pays -> 4. Communauté
    let viewerTempleId: string | null = null;
    let viewerLigneeId: string | null = null;
    let viewerMaitreId: string | null = null;
    let viewerCommune: string | null = null;
    let viewerPays: string | null = requestedRegion || null;

    if (viewerId && /^[0-9a-f-]{36}$/i.test(viewerId)) {
      const vRes = await queryNeon(
        `SELECT u.temple_id, u.lignee_id, u.maitre_id::text AS maitre_id,
                t.commune, t.pays
         FROM utilisateurs u
         LEFT JOIN temples t ON t.id = u.temple_id
         WHERE u.id = $1
         LIMIT 1`,
        [viewerId]
      ).catch(() => ({ rows: [] as any[] }));
      const v = vRes.rows?.[0];
      if (v) {
        viewerTempleId = v.temple_id || null;
        viewerLigneeId = v.lignee_id || null;
        viewerMaitreId = v.maitre_id || null;
        viewerCommune = v.commune || null;
        viewerPays = v.pays || viewerPays;
      }
    }

    const conditions: string[] = [];
    const params: any[] = [];

    if (viewerId) {
      params.push(viewerId);
      conditions.push(`(p.audience = 'public' OR p.author_id = $${params.length})`);
    } else {
      conditions.push(`p.audience = 'public'`);
    }

    if (type === "video") {
      conditions.push(`p.video_url IS NOT NULL AND p.video_url <> ''`);
    }

    // Paramètres pour le calcul SQL sécurisé du score de priorité
    params.push(viewerId || "");
    const pViewerIdIdx = params.length;
    params.push(viewerTempleId || "");
    const pTempleIdx = params.length;
    params.push(viewerLigneeId || "");
    const pLigneeIdx = params.length;
    params.push(viewerMaitreId || "");
    const pMaitreIdx = params.length;
    params.push((viewerCommune || "").toLowerCase());
    const pCommuneIdx = params.length;
    params.push((viewerPays || "").toLowerCase());
    const pPaysIdx = params.length;

    params.push(limit + 1);
    const limitIdx = params.length;
    params.push(offset);
    const offsetIdx = params.length;

    const priorityExpr = `
      CASE
        WHEN COALESCE(p.is_boosted, FALSE) = TRUE
          OR p.author_id = 'a18e6be7-231f-4f8e-839f-2de29e5d9817'
          THEN 4
        WHEN $${pViewerIdIdx} <> '' AND (
          p.author_id = $${pViewerIdIdx}
          OR ($${pTempleIdx} <> '' AND u.temple_id = $${pTempleIdx})
          OR ($${pMaitreIdx} <> '' AND u.id::text = $${pMaitreIdx})
          OR (u.maitre_id::text = $${pViewerIdIdx})
          OR ($${pLigneeIdx} <> '' AND u.lignee_id = $${pLigneeIdx})
        ) THEN 3
        WHEN ($${pCommuneIdx} <> '' AND (
          LOWER(COALESCE(p.location, '')) LIKE '%' || $${pCommuneIdx} || '%'
          OR LOWER(COALESCE(t.commune, '')) LIKE '%' || $${pCommuneIdx} || '%'
        )) OR ($${pPaysIdx} <> '' AND (
          LOWER(COALESCE(p.location, '')) LIKE '%' || $${pPaysIdx} || '%'
          OR LOWER(COALESCE(t.pays, '')) LIKE '%' || $${pPaysIdx} || '%'
        )) THEN 2
        ELSE 1
      END
    `;

    const res = await queryNeon(
      `SELECT p.id, p.author_id, p.author_nom, p.author_grade,
              COALESCE(NULLIF(u.photo_url, ''), p.author_photo) AS author_photo,
              u.sexe AS author_sexe,
              p.lignee, p.audience,
              p.content, p.location, p.bg_gradient, p.image_url, p.video_url,
              COALESCE(p.views_count, 1) AS views_count,
              COALESCE(p.is_boosted, FALSE) AS is_boosted,
              (${priorityExpr}) AS priority_tier,
              p.created_at
       FROM togoun_posts p
       LEFT JOIN utilisateurs u ON u.id::text = p.author_id
       LEFT JOIN temples t ON t.id = u.temple_id
       WHERE ${conditions.join(" AND ")}
       ORDER BY priority_tier DESC, p.created_at DESC
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      params
    );

    const rows = res.rows || [];
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const posts = sliced.map((row: any) => ({
      ...row,
      author_photo: resolveUserPhoto(row.author_photo, row.author_sexe),
      priority_reason:
        Number(row.priority_tier) === 4
          ? "boosted"
          : Number(row.priority_tier) === 3
          ? "proche"
          : Number(row.priority_tier) === 2
          ? "region"
          : "communaute",
    }));

    return NextResponse.json(
      { success: true, posts, hasMore, nextOffset: offset + posts.length },
      {
        headers: {
          "Cache-Control": viewerId
            ? "private, no-store, max-age=0"
            : "public, s-maxage=20, stale-while-revalidate=60",
        },
      }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/posts:", error?.message || error);
    return NextResponse.json({ success: true, posts: [], hasMore: false });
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
    const asPageName = body.asPageName ? String(body.asPageName).trim().slice(0, 160) : null;
    const asPagePhoto =
      typeof body.asPagePhoto === "string" && (body.asPagePhoto.startsWith("https://") || body.asPagePhoto.startsWith("/"))
        ? body.asPagePhoto
        : null;
    const audience = ["public", "abonnes", "lignee", "grade_hounnon", "moi"].includes(body.audience)
      ? body.audience
      : "public";
    const location = body.location ? String(body.location).trim().slice(0, 120) : null;
    const bgGradient = body.bgGradient ? String(body.bgGradient).trim().slice(0, 120) : null;
    // Neon ne stocke que les URLs distantes (Cloudflare R2), jamais de blobs base64
    const imageUrl =
      typeof body.imageUrl === "string" && body.imageUrl.startsWith("https://")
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

      // Règles métier strictes pour les Visiteurs (quotas gratuits & interdiction vidéo sans abonnement)
      if (session.role === "visitor") {
        const uRes = await queryNeon(
          `SELECT subscription_plan, subscription_status, subscription_exempt, exempt_fees, subscription_expires_at
           FROM utilisateurs WHERE id::text = $1 LIMIT 1`,
          [String(session.id)]
        ).catch(() => ({ rows: [] as any[] }));
        const u = uRes.rows?.[0];
        const exemptFees: string[] = Array.isArray(u?.exempt_fees) ? u.exempt_fees : [];
        const isExempt = Boolean(u?.subscription_exempt) || exemptFees.includes("subscription");
        const exp = u?.subscription_expires_at ? new Date(u.subscription_expires_at) : null;
        const hasActiveSub = u?.subscription_status === "active" && (!exp || exp.getTime() > Date.now());
        const activePlan = hasActiveSub ? String(u?.subscription_plan || "") : "";

        if (!isExempt) {
          // 1. Vidéo interdite aux visiteurs sauf formule visitor_video_annual (10 000 F CFA / an)
          if (videoUrl && activePlan !== "visitor_video_annual") {
            return NextResponse.json(
              {
                success: false,
                code: "VISITOR_VIDEO_SUBSCRIPTION_REQUIRED",
                error:
                  "Les comptes Visiteurs ne peuvent pas publier de vidéo gratuitement. Passez à la formule Visiteur Vidéo (10 000 F CFA / an) ou rejoignez une communauté.",
              },
              { status: 403 }
            );
          }

          // 2. Texte / Image : 100 publications gratuites puis 500 F CFA / mois ou 4 000 F CFA / an (ou 10 000 F CFA / an avec vidéo)
          const hasAnyVisitorPlan =
            activePlan === "visitor_monthly" ||
            activePlan === "visitor_annual" ||
            activePlan === "visitor_video_annual";
          if (!hasAnyVisitorPlan) {
            const cntRes = await queryNeon(
              `SELECT COUNT(*)::int AS cnt FROM togoun_posts WHERE author_id = $1`,
              [String(session.id)]
            );
            const postCount = Number(cntRes.rows?.[0]?.cnt || 0);
            if (postCount >= 100) {
              return NextResponse.json(
                {
                  success: false,
                  code: "VISITOR_FREE_QUOTA_EXCEEDED",
                  error:
                    "Vous avez atteint votre quota de 100 publications gratuites en tant que Visiteur. Activez la formule 500 F CFA/mois, 4 000 F CFA/an (texte & images) ou 10 000 F CFA/an (avec vidéos) pour continuer.",
                },
                { status: 402 }
              );
            }
          }
        }
      }

      const isAutoBoosted =
        session.role === "master_admin" ||
        String(session.id) === "a18e6be7-231f-4f8e-839f-2de29e5d9817";

      const inserted = await queryNeon(
        `INSERT INTO togoun_posts
          (author_id, author_nom, author_grade, author_photo, lignee, audience, content, location, bg_gradient, image_url, video_url, is_boosted)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         RETURNING id, created_at`,
        [
          session.id,
          asPageName || `${session.prenom} ${session.nom}`,
          asPageName ? "Page Officielle de Temple" : session.grade || "Membre",
          asPagePhoto || session.photoUrl || null,
          session.lignee || "Communauté Thron",
          audience,
          content,
          location,
          bgGradient,
          imageUrl,
          videoUrl,
          isAutoBoosted,
        ]
      );

      // Notifier toute la communauté (barre de notification téléphone/ordinateur + FCM)
      const authorLabel = asPageName || `${session.prenom} ${session.nom}`;
      const isVideoPost = Boolean(videoUrl);
      await dispatchSiteNotification({
        targetUserId: "all",
        excludeUserId: String(session.id),
        type: isVideoPost ? "video" : "post",
        title: isVideoPost
          ? `Nouvelle vidéo Tognon de ${authorLabel}`
          : `Nouvelle publication Togoun de ${authorLabel}`,
        body: content
          ? content.slice(0, 140)
          : isVideoPost
          ? "Regardez la nouvelle vidéo sur Tognon."
          : "Découvrez la nouvelle publication sur Togoun thronton.",
        targetTab: isVideoPost ? "tognon" : "togoun",
        url: isVideoPost ? "/?tab=tognon" : "/?tab=togoun",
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

    return NextResponse.json({ success: true, id: `post-${Date.now()}` }, { status: 201 });
  } catch (error: any) {
    console.error("Erreur POST /api/posts:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible d'enregistrer la publication." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!isDatabaseConfigured) return NextResponse.json({ success: true });
  try {
    await ensurePostsTable();
    const body = await request.json().catch(() => ({}));

    // Mode 1 : Modification de publication par son auteur (vérifié côté serveur)
    if (body.action === "edit_post") {
      if (!verifySameOrigin(request)) {
        return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
      }
      const session = await getServerSession();
      if (!session) {
        return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
      }
      const postId = String(body.postId || "").trim();
      const content = String(body.content || "").trim().slice(0, 4000);
      if (!postId || !content) {
        return NextResponse.json({ success: false, error: "Publication et contenu requis." }, { status: 400 });
      }
      const ownerRes = await queryNeon(`SELECT author_id FROM togoun_posts WHERE id::text = $1 LIMIT 1`, [postId]);
      const row = ownerRes.rows?.[0];
      if (!row) {
        return NextResponse.json({ success: false, error: "Publication introuvable." }, { status: 404 });
      }
      if (String(row.author_id) !== String(session.id) && session.role !== "master_admin") {
        return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });
      }
      await queryNeon(`UPDATE togoun_posts SET content = $1 WHERE id::text = $2`, [content, postId]);
      return NextResponse.json({ success: true, content });
    }

    // Mode 2 : Incrémentation du compteur de vues
    const postId = String(body.postId || "").trim();
    if (!postId) return NextResponse.json({ success: false }, { status: 400 });
    const res = await queryNeon(
      `UPDATE togoun_posts SET views_count = COALESCE(views_count, 1) + 1 WHERE id::text = $1 RETURNING views_count`,
      [postId]
    );
    return NextResponse.json({
      success: true,
      viewsCount: Number(res.rows?.[0]?.views_count || 1),
    });
  } catch {
    return NextResponse.json({ success: true });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensurePostsTable();
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ success: false, error: "Identifiant de publication manquant." }, { status: 400 });
    }

    const ownerRes = await queryNeon(
      `SELECT author_id FROM togoun_posts WHERE id::text = $1 LIMIT 1`,
      [id]
    );
    const row = ownerRes.rows?.[0];
    if (!row) {
      return NextResponse.json({ success: false, error: "Publication introuvable." }, { status: 404 });
    }

    if (String(row.author_id) !== String(session.id) && session.role !== "master_admin") {
      return NextResponse.json(
        { success: false, error: "Vous ne pouvez supprimer que vos propres publications." },
        { status: 403 }
      );
    }

    await queryNeon(`DELETE FROM togoun_posts WHERE id::text = $1`, [id]);
    return NextResponse.json({ success: true, deletedId: id });
  } catch (error: any) {
    console.error("Erreur DELETE /api/posts:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de supprimer cette publication." }, { status: 500 });
  }
}
