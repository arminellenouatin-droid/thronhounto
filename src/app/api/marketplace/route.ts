import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { resolveUserPhoto } from "@/lib/avatar";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";
import { checkPermissionAndWalletOwner } from "@/lib/delegation";

export const dynamic = "force-dynamic";

const ALLOWED_TYPES = new Set([
  "physique",
  "service",
  "telechargeable",
  "document",
  "video",
  "audio",
  "formation",
]);

let marketTableEnsured = false;

async function ensureMarketplaceTable() {
  if (!isDatabaseConfigured || marketTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS thronhi_products (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        seller_id VARCHAR(100) NOT NULL,
        seller_nom VARCHAR(180) NOT NULL,
        seller_grade VARCHAR(100) DEFAULT 'Membre',
        seller_photo TEXT,
        lignee VARCHAR(150) DEFAULT 'Communauté Thron',
        titre VARCHAR(200) NOT NULL,
        type VARCHAR(40) DEFAULT 'physique',
        categorie VARCHAR(100) DEFAULT 'Objets Rituels',
        prix_fcfa INTEGER NOT NULL,
        stock INTEGER DEFAULT 10,
        image_url TEXT,
        description TEXT,
        status VARCHAR(20) DEFAULT 'active',
        is_boosted BOOLEAN DEFAULT FALSE,
        nb_vendus INTEGER DEFAULT 0,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`ALTER TABLE thronhi_products ADD COLUMN IF NOT EXISTS revenue_wallet_owner_id VARCHAR(100)`).catch(() => {});
    marketTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureMarketplaceTable:", err?.message || err);
  }
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, products: [] });
  }
  try {
    await ensureMarketplaceTable();
    const { searchParams } = new URL(request.url);
    const mine = searchParams.get("mine") === "1";
    const session = await getServerSession().catch(() => null);

    let res;
    if (mine && session) {
      const perm = await checkPermissionAndWalletOwner(session, "manage_shop");
      const headId = perm.isDelegated ? perm.revenueWalletOwnerId : String(session.id);
      res = await queryNeon(
        `SELECT p.*, COALESCE(NULLIF(u.photo_url, ''), p.seller_photo) AS resolved_photo, u.sexe AS seller_sexe
         FROM thronhi_products p
         LEFT JOIN utilisateurs u ON u.id::text = p.seller_id
         WHERE p.seller_id = $1 OR p.revenue_wallet_owner_id = $1 OR p.seller_id = $2 OR p.revenue_wallet_owner_id = $2
         ORDER BY p.created_at DESC
         LIMIT 100`,
        [String(session.id), headId]
      );
    } else {
      res = await queryNeon(
        `SELECT p.*, COALESCE(NULLIF(u.photo_url, ''), p.seller_photo) AS resolved_photo, u.sexe AS seller_sexe, u.role AS seller_role
         FROM thronhi_products p
         LEFT JOIN utilisateurs u ON u.id::text = p.seller_id
         WHERE p.status = 'active'
         ORDER BY (COALESCE(p.is_boosted, FALSE) OR u.role = 'master_admin' OR p.seller_id = 'a18e6be7-231f-4f8e-839f-2de29e5d9817') DESC, p.created_at DESC
         LIMIT 100`
      );
    }

    const products = (res.rows || []).map((r: any) => ({
      id: String(r.id),
      sellerId: String(r.seller_id),
      revenueWalletOwnerId: String(r.revenue_wallet_owner_id || r.seller_id),
      titre: r.titre,
      type: ALLOWED_TYPES.has(r.type) ? r.type : "physique",
      categorie: r.categorie || "Objets Rituels",
      prixFCFA: Number(r.prix_fcfa || 0),
      stock: Number(r.stock ?? 10),
      imageUrl: r.image_url || "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&auto=format&fit=crop&q=80",
      description: r.description || "",
      vendeurNom: r.seller_nom || "Vendeur Thronhi",
      vendeurGrade: r.seller_grade || "Membre",
      vendeurPhoto: resolveUserPhoto(r.resolved_photo, r.seller_sexe || "homme"),
      lignee: r.lignee || "Communauté Thron",
      estCertifie: true,
      nbProduitsVendus: Number(r.nb_vendus || 0),
      nbClients: Number(r.nb_vendus || 0),
      tauxAvisPositifs: 100,
      isBoosted:
        Boolean(r.is_boosted) ||
        r.seller_role === "master_admin" ||
        String(r.seller_id) === "a18e6be7-231f-4f8e-839f-2de29e5d9817",
      status: r.status || "active",
      createdAt: r.created_at,
    }));

    return NextResponse.json(
      { success: true, products },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/marketplace:", error?.message || error);
    return NextResponse.json({ success: true, products: [] });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "market_post", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Connexion requise pour publier un produit." }, { status: 401 });
    }
    const perm = await checkPermissionAndWalletOwner(session, "manage_shop");
    if (session.role === "visitor" && !perm.allowed) {
      return NextResponse.json(
        {
          success: false,
          code: "VISITOR_SELLER_FORBIDDEN",
          error:
            "Les comptes Visiteurs ne sont pas autorisés à publier de produits sur Thronhi. Rejoignez un temple ou obtenez une délégation Boutique.",
        },
        { status: 403 }
      );
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureMarketplaceTable();
    const body = await request.json();
    const titre = String(body.titre || "").trim().slice(0, 200);
    const type = ALLOWED_TYPES.has(String(body.type || "")) ? String(body.type) : "physique";
    const categorie = String(body.categorie || "Objets Rituels").trim().slice(0, 100);
    const prixFCFA = Math.round(Number(body.prixFCFA || 0));
    const stock = Math.max(0, Math.min(100000, Math.round(Number(body.stock ?? 10))));
    const description = String(body.description || "").trim().slice(0, 2000);
    const imageUrl =
      typeof body.imageUrl === "string" && body.imageUrl.startsWith("https://")
        ? body.imageUrl
        : "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=800&auto=format&fit=crop&q=80";

    if (!titre || !Number.isInteger(prixFCFA) || prixFCFA < 100 || prixFCFA > 50_000_000) {
      return NextResponse.json(
        { success: false, error: "Titre valide et prix entre 100 et 50 000 000 F CFA requis." },
        { status: 400 }
      );
    }

    // RÈGLE FINANCIÈRE STRICTE : si délégué, les ventes créditent le Wallet du responsable de la tête
    const revenueWalletOwnerId = perm.isDelegated ? perm.revenueWalletOwnerId : String(session.id);
    const sellerNom = `${session.prenom} ${session.nom}${perm.isDelegated ? " (Boutique Temple)" : ""}`;
    const autoBoosted =
      session.role === "master_admin" ||
      String(session.id) === "a18e6be7-231f-4f8e-839f-2de29e5d9817" ||
      revenueWalletOwnerId === "a18e6be7-231f-4f8e-839f-2de29e5d9817";
    const inserted = await queryNeon(
      `INSERT INTO thronhi_products
        (seller_id, revenue_wallet_owner_id, seller_nom, seller_grade, seller_photo, lignee, titre, type, categorie, prix_fcfa, stock, image_url, description, status, is_boosted)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'active', $14)
       RETURNING id, created_at`,
      [
        String(session.id),
        revenueWalletOwnerId,
        sellerNom,
        session.grade || "Membre",
        session.photoUrl || null,
        session.lignee || "Communauté Thron",
        titre,
        type,
        categorie,
        prixFCFA,
        stock,
        imageUrl,
        description,
        autoBoosted,
      ]
    );

    await dispatchSiteNotification({
      targetUserId: "all",
      excludeUserId: String(session.id),
      type: "marketplace",
      title: `Nouveau produit sur Thronhi : ${titre}`,
      body: `${sellerNom} propose « ${titre} » à ${prixFCFA.toLocaleString("fr-FR")} F CFA.`,
      targetTab: "thronhi",
      url: "/?tab=thronhi",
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
    console.error("Erreur POST /api/marketplace:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de publier le produit." }, { status: 500 });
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
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureMarketplaceTable();
    const body = await request.json();
    const id = String(body.id || "").trim();
    if (!id) return NextResponse.json({ success: false, error: "ID produit manquant." }, { status: 400 });

    const ownerCheck = await queryNeon(
      `SELECT seller_id, revenue_wallet_owner_id FROM thronhi_products WHERE id::text = $1 LIMIT 1`,
      [id]
    );
    const row = ownerCheck.rows?.[0];
    if (!row) return NextResponse.json({ success: false, error: "Produit introuvable." }, { status: 404 });
    const perm = await checkPermissionAndWalletOwner(session, "manage_shop");
    const canManage =
      String(row.seller_id) === String(session.id) ||
      String(row.revenue_wallet_owner_id || "") === String(session.id) ||
      (perm.isDelegated &&
        (String(row.seller_id) === perm.revenueWalletOwnerId ||
          String(row.revenue_wallet_owner_id || "") === perm.revenueWalletOwnerId)) ||
      session.role === "master_admin";
    if (!canManage) {
      return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });
    }

    const updates: string[] = [];
    const params: any[] = [];
    if (typeof body.titre === "string" && body.titre.trim()) {
      params.push(body.titre.trim().slice(0, 200));
      updates.push(`titre = $${params.length}`);
    }
    if (body.prixFCFA !== undefined) {
      const p = Math.round(Number(body.prixFCFA));
      if (Number.isInteger(p) && p >= 100) {
        params.push(p);
        updates.push(`prix_fcfa = $${params.length}`);
      }
    }
    if (body.stock !== undefined) {
      const s = Math.max(0, Math.round(Number(body.stock)));
      params.push(s);
      updates.push(`stock = $${params.length}`);
    }
    if (body.status === "active" || body.status === "paused") {
      params.push(body.status);
      updates.push(`status = $${params.length}`);
    }
    if (typeof body.isBoosted === "boolean") {
      params.push(body.isBoosted);
      updates.push(`is_boosted = $${params.length}`);
    }

    if (updates.length > 0) {
      params.push(id);
      await queryNeon(`UPDATE thronhi_products SET ${updates.join(", ")} WHERE id::text = $${params.length}`, params);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erreur PATCH /api/marketplace:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur mise à jour produit." }, { status: 500 });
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

    await ensureMarketplaceTable();
    const { searchParams } = new URL(request.url);
    const id = String(searchParams.get("id") || "").trim();
    if (!id) return NextResponse.json({ success: false, error: "ID manquant." }, { status: 400 });

    const ownerCheck = await queryNeon(
      `SELECT seller_id, revenue_wallet_owner_id FROM thronhi_products WHERE id::text = $1 LIMIT 1`,
      [id]
    );
    const row = ownerCheck.rows?.[0];
    if (!row) return NextResponse.json({ success: false, error: "Produit introuvable." }, { status: 404 });
    const perm = await checkPermissionAndWalletOwner(session, "manage_shop");
    const canManage =
      String(row.seller_id) === String(session.id) ||
      String(row.revenue_wallet_owner_id || "") === String(session.id) ||
      (perm.isDelegated &&
        (String(row.seller_id) === perm.revenueWalletOwnerId ||
          String(row.revenue_wallet_owner_id || "") === perm.revenueWalletOwnerId)) ||
      session.role === "master_admin";
    if (!canManage) {
      return NextResponse.json({ success: false, error: "Accès refusé." }, { status: 403 });
    }

    await queryNeon(`DELETE FROM thronhi_products WHERE id::text = $1`, [id]);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erreur DELETE /api/marketplace:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur suppression produit." }, { status: 500 });
  }
}
