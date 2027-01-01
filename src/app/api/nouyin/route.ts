import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";
import { checkPermissionAndWalletOwner } from "@/lib/delegation";

export const dynamic = "force-dynamic";

let nouyinTableEnsured = false;

async function ensureNouyinTable() {
  if (!isDatabaseConfigured || nouyinTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS nouyin_media (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        creator_id VARCHAR(100) NOT NULL,
        creator_nom VARCHAR(180) NOT NULL,
        lignee VARCHAR(150) DEFAULT 'Communauté Thron',
        titre VARCHAR(200) NOT NULL,
        type VARCHAR(20) DEFAULT 'audio',
        categorie VARCHAR(120) DEFAULT 'Enseignements des Fondateurs',
        duree_minutes INTEGER DEFAULT 10,
        intervenant VARCHAR(180),
        image_url TEXT,
        media_url TEXT NOT NULL,
        description TEXT,
        prix_minute_fcfa INTEGER DEFAULT 15,
        prix_telechargement_fcfa INTEGER DEFAULT 1000,
        nb_ecoutes_vues INTEGER DEFAULT 1,
        nb_telechargements INTEGER DEFAULT 0,
        likes_count INTEGER DEFAULT 0,
        is_boosted BOOLEAN DEFAULT FALSE,
        status VARCHAR(20) DEFAULT 'active',
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`ALTER TABLE nouyin_media ADD COLUMN IF NOT EXISTS is_boosted BOOLEAN DEFAULT FALSE`).catch(() => {});
    await queryNeon(`ALTER TABLE nouyin_media ADD COLUMN IF NOT EXISTS revenue_wallet_owner_id VARCHAR(100)`).catch(() => {});
    nouyinTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureNouyinTable:", err?.message || err);
  }
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, medias: [] });
  }
  try {
    await ensureNouyinTable();
    const { searchParams } = new URL(request.url);
    const mine = searchParams.get("mine") === "1";
    const session = await getServerSession().catch(() => null);

    let res;
    if (mine && session) {
      const perm = await checkPermissionAndWalletOwner(session, "manage_nouyin");
      const headId = perm.isDelegated ? perm.revenueWalletOwnerId : String(session.id);
      res = await queryNeon(
        `SELECT m.*, u.role AS creator_role FROM nouyin_media m
         LEFT JOIN utilisateurs u ON u.id::text = m.creator_id
         WHERE m.creator_id = $1 OR m.revenue_wallet_owner_id = $1 OR m.creator_id = $2 OR m.revenue_wallet_owner_id = $2
         ORDER BY m.created_at DESC LIMIT 100`,
        [String(session.id), headId]
      );
    } else {
      res = await queryNeon(
        `SELECT m.*, u.role AS creator_role FROM nouyin_media m
         LEFT JOIN utilisateurs u ON u.id::text = m.creator_id
         WHERE m.status = 'active'
         ORDER BY (COALESCE(m.is_boosted, FALSE) OR u.role = 'master_admin' OR m.creator_id = 'a18e6be7-231f-4f8e-839f-2de29e5d9817') DESC, m.created_at DESC
         LIMIT 100`
      );
    }

    const medias = (res.rows || []).map((r: any) => ({
      id: String(r.id),
      creatorId: String(r.creator_id),
      revenueWalletOwnerId: String(r.revenue_wallet_owner_id || r.creator_id),
      titre: r.titre,
      type: r.type === "video" ? "video" : "audio",
      categorie: r.categorie || "Enseignements des Fondateurs",
      dureeMinutes: Number(r.duree_minutes || 10),
      intervenant: r.intervenant || r.creator_nom || "Éditeur Thron",
      editeurLignee: r.lignee || "Communauté Thron",
      imageUrl:
        r.image_url && !String(r.image_url).includes("images.unsplash.com")
          ? r.image_url
          : r.type === "video"
          ? ""
          : "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80",
      mediaUrl: r.media_url,
      nbEcoutesVues: Number(r.nb_ecoutes_vues || 1),
      nbTelechargements: Number(r.nb_telechargements || 0),
      likesCount: Number(r.likes_count || 0),
      commentsCount: 0,
      sharesCount: 0,
      userLiked: false,
      description: r.description || "",
      prixMinuteFCFA: Number(r.prix_minute_fcfa || (r.type === "video" ? 35 : 15)),
      prixTelechargementFCFA: Number(r.prix_telechargement_fcfa || (r.type === "video" ? 2000 : 1000)),
      isBoosted:
        Boolean(r.is_boosted) ||
        r.creator_role === "master_admin" ||
        String(r.creator_id) === "a18e6be7-231f-4f8e-839f-2de29e5d9817",
      status: r.status || "active",
      createdAt: r.created_at,
    }));

    return NextResponse.json(
      { success: true, medias },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/nouyin:", error?.message || error);
    return NextResponse.json({ success: true, medias: [] });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "nouyin_post", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise pour publier un média." }, { status: 401 });
    }
    const perm = await checkPermissionAndWalletOwner(session, "manage_nouyin");
    if (session.role === "visitor" && !perm.allowed) {
      return NextResponse.json(
        {
          success: false,
          code: "VISITOR_CREATOR_FORBIDDEN",
          error:
            "Les comptes Visiteurs ne sont pas autorisés à publier de médias sur Nouyin thronton. Affiliez-vous à un temple ou obtenez une délégation Nouyin.",
        },
        { status: 403 }
      );
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureNouyinTable();
    const body = await request.json();
    const titre = String(body.titre || "").trim().slice(0, 200);
    const type = body.type === "video" ? "video" : "audio";
    const categorie = String(body.categorie || "Enseignements des Fondateurs").trim().slice(0, 120);
    const dureeMinutes = Math.max(1, Math.min(600, Math.round(Number(body.dureeMinutes || 10))));
    const intervenant = String(body.intervenant || `${session.prenom} ${session.nom}`).trim().slice(0, 180);
    const description = String(body.description || "Diffusion publiée sur Nouyin thronton.").trim().slice(0, 1500);
    const mediaUrl =
      typeof body.mediaUrl === "string" && body.mediaUrl.startsWith("https://")
        ? body.mediaUrl.trim()
        : "";
    const imageUrl =
      typeof body.imageUrl === "string" && body.imageUrl.startsWith("https://")
        ? body.imageUrl.trim()
        : type === "video"
        ? "https://images.unsplash.com/photo-1544427920-c49ccfb85579?w=800&auto=format&fit=crop&q=80"
        : "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=800&auto=format&fit=crop&q=80";

    if (!titre || !mediaUrl) {
      return NextResponse.json(
        { success: false, error: "Veuillez renseigner un titre et téléverser votre fichier MP3 ou MP4." },
        { status: 400 }
      );
    }

    // RÈGLE FINANCIÈRE STRICTE : si délégué, les revenus Nouyin créditent le Wallet du responsable de la tête
    const revenueWalletOwnerId = perm.isDelegated ? perm.revenueWalletOwnerId : String(session.id);
    const prixMinute = type === "video" ? 35 : 15;
    const prixDownload = type === "video" ? 2000 : 1000;
    const autoBoosted =
      session.role === "master_admin" ||
      String(session.id) === "a18e6be7-231f-4f8e-839f-2de29e5d9817" ||
      revenueWalletOwnerId === "a18e6be7-231f-4f8e-839f-2de29e5d9817";

    const inserted = await queryNeon(
      `INSERT INTO nouyin_media
        (creator_id, revenue_wallet_owner_id, creator_nom, lignee, titre, type, categorie, duree_minutes, intervenant, image_url, media_url, description, prix_minute_fcfa, prix_telechargement_fcfa, status, is_boosted)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, 'active', $15)
       RETURNING id, created_at`,
      [
        String(session.id),
        revenueWalletOwnerId,
        `${session.prenom} ${session.nom}`,
        session.lignee || "Communauté Thron",
        titre,
        type,
        categorie,
        dureeMinutes,
        intervenant,
        imageUrl,
        mediaUrl,
        description,
        prixMinute,
        prixDownload,
        autoBoosted,
      ]
    );

    await dispatchSiteNotification({
      targetUserId: "all",
      excludeUserId: String(session.id),
      type: "nouyin",
      title: `Nouveau ${type === "video" ? "MP4" : "MP3"} sur Nouyin thronton`,
      body: `${intervenant} a publié « ${titre} ».`,
      targetTab: "nouyin",
      url: "/?tab=nouyin",
    }).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        id: inserted.rows?.[0]?.id,
        createdAt: inserted.rows?.[0]?.created_at,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erreur POST /api/nouyin:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de publier ce média." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    if (!isDatabaseConfigured) return NextResponse.json({ success: true });
    await ensureNouyinTable();

    const body = await request.json();
    const id = String(body.id || "").trim();
    if (!id) return NextResponse.json({ success: false, error: "ID manquant." }, { status: 400 });

    // Incrément de lecture public (play)
    if (body.action === "play") {
      await queryNeon(`UPDATE nouyin_media SET nb_ecoutes_vues = nb_ecoutes_vues + 1 WHERE id::text = $1`, [id]);
      return NextResponse.json({ success: true });
    }

    const session = await getServerSession();
    if (!session) return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });

    const ownerCheck = await queryNeon(
      `SELECT creator_id, revenue_wallet_owner_id FROM nouyin_media WHERE id::text = $1 LIMIT 1`,
      [id]
    );
    const row = ownerCheck.rows?.[0];
    if (!row) return NextResponse.json({ success: false, error: "Média introuvable." }, { status: 404 });
    const perm = await checkPermissionAndWalletOwner(session, "manage_nouyin");
    const canManage =
      String(row.creator_id) === String(session.id) ||
      String(row.revenue_wallet_owner_id || "") === String(session.id) ||
      (perm.isDelegated &&
        (String(row.creator_id) === perm.revenueWalletOwnerId ||
          String(row.revenue_wallet_owner_id || "") === perm.revenueWalletOwnerId)) ||
      session.role === "master_admin";
    if (!canManage) {
      return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });
    }

    if (body.status === "active" || body.status === "paused") {
      await queryNeon(`UPDATE nouyin_media SET status = $1 WHERE id::text = $2`, [body.status, id]);
    }
    if (typeof body.titre === "string" && body.titre.trim()) {
      await queryNeon(`UPDATE nouyin_media SET titre = $1 WHERE id::text = $2`, [body.titre.trim().slice(0, 200), id]);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erreur PATCH /api/nouyin:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur mise à jour média." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const session = await getServerSession();
    if (!session) return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    if (!isDatabaseConfigured) return NextResponse.json({ success: false }, { status: 503 });

    await ensureNouyinTable();
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) return NextResponse.json({ success: false, error: "ID manquant." }, { status: 400 });

    const ownerCheck = await queryNeon(
      `SELECT creator_id, revenue_wallet_owner_id FROM nouyin_media WHERE id::text = $1 LIMIT 1`,
      [id]
    );
    const row = ownerCheck.rows?.[0];
    if (!row) return NextResponse.json({ success: false, error: "Média introuvable." }, { status: 404 });
    const perm = await checkPermissionAndWalletOwner(session, "manage_nouyin");
    const canManage =
      String(row.creator_id) === String(session.id) ||
      String(row.revenue_wallet_owner_id || "") === String(session.id) ||
      (perm.isDelegated &&
        (String(row.creator_id) === perm.revenueWalletOwnerId ||
          String(row.revenue_wallet_owner_id || "") === perm.revenueWalletOwnerId)) ||
      session.role === "master_admin";
    if (!canManage) {
      return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });
    }

    await queryNeon(`DELETE FROM nouyin_media WHERE id::text = $1`, [id]);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erreur DELETE /api/nouyin:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur suppression média." }, { status: 500 });
  }
}
