import crypto from "crypto";
import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";

let adsTableEnsured = false;

async function ensureAdsTable() {
  if (!isDatabaseConfigured || adsTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS envol_africa_ads (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        external_campaign_id VARCHAR(120),
        advertiser_name VARCHAR(160) NOT NULL,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        cta_label VARCHAR(60) DEFAULT 'En savoir plus',
        target_url TEXT NOT NULL,
        image_url TEXT,
        video_url TEXT,
        placement VARCHAR(30) DEFAULT 'both',
        status VARCHAR(20) DEFAULT 'active',
        priority INTEGER DEFAULT 10,
        impressions_count INTEGER DEFAULT 0,
        clicks_count INTEGER DEFAULT 0,
        starts_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        ends_at TIMESTAMP WITH TIME ZONE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    adsTableEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureAdsTable:", err?.message || err);
  }
}

function verifyEnvolAdsApiKey(request: Request): boolean {
  const expectedKey = (process.env.ENVOL_AFRICA_ADS_API_KEY || "").trim();
  if (!expectedKey) return false;

  const authHeader = request.headers.get("authorization") || "";
  const bearer = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const xApiKey = (request.headers.get("x-api-key") || "").trim();
  const provided = bearer || xApiKey;
  if (!provided) return false;

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expectedKey, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function isSafeHttpsUrl(url: unknown): string | null {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith("https://")) return null;
  return trimmed.slice(0, 1000);
}

/**
 * GET /api/ads/envol?placement=togoun|tognon
 * Retourne les campagnes actives diffusées par la régie Envol Africa Ads.
 */
export async function GET(request: Request) {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, ads: [] });
  }
  try {
    await ensureAdsTable();
    const { searchParams } = new URL(request.url);
    const placement = searchParams.get("placement") === "tognon" ? "tognon" : "togoun";

    const res = await queryNeon(
      `SELECT id, external_campaign_id, advertiser_name, title, description,
              cta_label, target_url, image_url, video_url, placement, priority,
              impressions_count, clicks_count
       FROM envol_africa_ads
       WHERE status = 'active'
         AND (placement = $1 OR placement = 'both')
         AND (starts_at IS NULL OR starts_at <= NOW())
         AND (ends_at IS NULL OR ends_at >= NOW())
       ORDER BY priority DESC, created_at DESC
       LIMIT 20`,
      [placement]
    );

    return NextResponse.json(
      { success: true, network: "Envol Africa Ads", ads: res.rows || [] },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/ads/envol:", error?.message || error);
    return NextResponse.json({ success: true, ads: [] });
  }
}

/**
 * POST /api/ads/envol
 * Endpoint sécurisé par clé API (ENVOL_AFRICA_ADS_API_KEY) pour que la régie Envol Africa Ads
 * publie ou mette à jour des campagnes publicitaires diffusées sur Togoun et Tognon.
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "envol_ads_post", 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Rate limit exceeded." }, { status: 429 });
    }

    if (!verifyEnvolAdsApiKey(request)) {
      return NextResponse.json(
        { success: false, error: "Clé API Envol Africa Ads manquante ou invalide." },
        { status: 401 }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureAdsTable();
    const body = await request.json();

    const advertiserName = String(body.advertiser_name || body.advertiserName || "Annonceur Envol Africa").trim().slice(0, 160);
    const title = String(body.title || "").trim().slice(0, 200);
    const description = String(body.description || "").trim().slice(0, 600);
    const ctaLabel = String(body.cta_label || body.ctaLabel || "En savoir plus").trim().slice(0, 60);
    const targetUrl = isSafeHttpsUrl(body.target_url || body.targetUrl);
    const imageUrl = isSafeHttpsUrl(body.image_url || body.imageUrl);
    const videoUrl = isSafeHttpsUrl(body.video_url || body.videoUrl);
    const placement = ["togoun", "tognon", "both"].includes(body.placement) ? body.placement : "both";
    const status = ["active", "paused"].includes(body.status) ? body.status : "active";
    const priority = Math.min(100, Math.max(1, Number(body.priority || 10)));
    const externalCampaignId = body.external_campaign_id
      ? String(body.external_campaign_id).trim().slice(0, 120)
      : null;
    const endsAt = body.ends_at ? new Date(body.ends_at).toISOString() : null;

    if (!title || !targetUrl) {
      return NextResponse.json(
        { success: false, error: "Les champs 'title' et 'target_url' (https://) sont obligatoires." },
        { status: 400 }
      );
    }

    const inserted = await queryNeon(
      `INSERT INTO envol_africa_ads
        (external_campaign_id, advertiser_name, title, description, cta_label, target_url, image_url, video_url, placement, status, priority, ends_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id, external_campaign_id, placement, status, created_at`,
      [
        externalCampaignId,
        advertiserName,
        title,
        description,
        ctaLabel,
        targetUrl,
        imageUrl,
        videoUrl,
        placement,
        status,
        priority,
        endsAt,
      ]
    );

    return NextResponse.json(
      { success: true, ad: inserted.rows?.[0] },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erreur POST /api/ads/envol:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur lors de la création de l'annonce." }, { status: 500 });
  }
}

/**
 * PATCH /api/ads/envol
 * Comptabilise une impression ou un clic publicitaire (côté client)
 */
export async function PATCH(request: Request) {
  if (!isDatabaseConfigured) return NextResponse.json({ success: true });
  try {
    await ensureAdsTable();
    const body = await request.json();
    const id = String(body.id || "").trim();
    const event = body.event === "click" ? "click" : "impression";
    if (!id) return NextResponse.json({ success: false }, { status: 400 });

    if (event === "click") {
      await queryNeon(`UPDATE envol_africa_ads SET clicks_count = clicks_count + 1 WHERE id::text = $1`, [id]);
    } else {
      await queryNeon(`UPDATE envol_africa_ads SET impressions_count = impressions_count + 1 WHERE id::text = $1`, [id]);
    }
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ success: true });
  }
}

/**
 * DELETE /api/ads/envol?id=...
 * Met en pause / supprime une campagne depuis Envol Africa Ads (protégé par clé API)
 */
export async function DELETE(request: Request) {
  if (!verifyEnvolAdsApiKey(request)) {
    return NextResponse.json({ success: false, error: "Clé API invalide." }, { status: 401 });
  }
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
  }
  try {
    await ensureAdsTable();
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    const campaignId = (searchParams.get("external_campaign_id") || "").trim();
    if (!id && !campaignId) {
      return NextResponse.json({ success: false, error: "Paramètre id ou external_campaign_id requis." }, { status: 400 });
    }
    if (id) {
      await queryNeon(`DELETE FROM envol_africa_ads WHERE id::text = $1`, [id]);
    } else {
      await queryNeon(`DELETE FROM envol_africa_ads WHERE external_campaign_id = $1`, [campaignId]);
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Erreur DELETE /api/ads/envol:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur suppression annonce." }, { status: 500 });
  }
}
