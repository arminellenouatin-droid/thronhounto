import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";

export const dynamic = "force-dynamic";

export interface SaasPricingConfig {
  togounkpevi_month: number;
  togounkpevi_year: number;
  togoundaho_month: number;
  togoundaho_year: number;
  assiata_month: number;
  assiata_year: number;
  private_api_fee: number;
  marketplace_commission_pct: number;
  affiliate_commission_pct: number;
  boost_per_1k_day: number;
  nouyin_audio_min: number;
  nouyin_video_min: number;
  nouyin_audio_download: number;
  nouyin_video_download: number;
  consultation_default_fee: number;
  visitor_free_posts_limit: number;
  visitor_month: number;
  visitor_year: number;
  visitor_video_year: number;
  temple_grace_days: number;
}

export const DEFAULT_SAAS_PRICING: SaasPricingConfig = {
  togounkpevi_month: 5000,
  togounkpevi_year: 50000,
  togoundaho_month: 10000,
  togoundaho_year: 80000,
  assiata_month: 20000,
  assiata_year: 150000,
  private_api_fee: 100000,
  marketplace_commission_pct: 8,
  affiliate_commission_pct: 25,
  boost_per_1k_day: 100,
  nouyin_audio_min: 15,
  nouyin_video_min: 35,
  nouyin_audio_download: 1000,
  nouyin_video_download: 2000,
  consultation_default_fee: 10000,
  visitor_free_posts_limit: 100,
  visitor_month: 500,
  visitor_year: 4000,
  visitor_video_year: 10000,
  temple_grace_days: 50,
};

const VALID_EXEMPT_FEES = new Set([
  "subscription",
  "marketplace_commission",
  "private_api",
  "nouyin_fees",
  "boost_fees",
  "consultation_fees",
]);

let adminSchemaEnsured = false;

async function ensureAdminSchema() {
  if (!isDatabaseConfigured || adminSchemaEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS saas_pricing_config (
        id VARCHAR(32) PRIMARY KEY DEFAULT 'global',
        config JSONB NOT NULL,
        updated_by VARCHAR(100),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS subscription_plan VARCHAR(40) DEFAULT 'free'`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS subscription_status VARCHAR(30) DEFAULT 'inactive'`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS subscription_exempt BOOLEAN DEFAULT FALSE`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS subscription_expires_at TIMESTAMP WITH TIME ZONE`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS banned_reason TEXT`);
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS exempt_fees JSONB DEFAULT '[]'::jsonb`);
    adminSchemaEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureAdminSchema:", err?.message || err);
  }
}

export async function getLiveSaasPricing(): Promise<SaasPricingConfig> {
  if (!isDatabaseConfigured) return DEFAULT_SAAS_PRICING;
  try {
    await ensureAdminSchema();
    const res = await queryNeon(`SELECT config FROM saas_pricing_config WHERE id = 'global' LIMIT 1`);
    if (res.rows?.[0]?.config) {
      return { ...DEFAULT_SAAS_PRICING, ...res.rows[0].config };
    }
  } catch {
    // fallback defaults
  }
  return DEFAULT_SAAS_PRICING;
}

export async function GET() {
  const session = await getServerSession().catch(() => null);
  if (!session || session.role !== "master_admin") {
    return NextResponse.json(
      { success: false, error: "Accès réservé exclusivement à l'administrateur Master du SaaS." },
      { status: 403 }
    );
  }

  if (!isDatabaseConfigured) {
    return NextResponse.json({
      success: true,
      pricing: DEFAULT_SAAS_PRICING,
      users: [],
      stats: { totalUsers: 0, exemptUsers: 0, bannedUsers: 0, totalPosts: 0, totalTemples: 0 },
    });
  }

  try {
    await ensureAdminSchema();
    const [pricing, usersRes, postsCountRes, templesCountRes] = await Promise.all([
      getLiveSaasPricing(),
      queryNeon(
        `SELECT u.id::text AS id, u.prenom, u.nom, u.email, u.telephone, u.role, u.sexe,
                u.photo_url, u.wallet_solde_fcfa, u.subscription_plan, u.subscription_status,
                u.subscription_exempt, u.subscription_expires_at, u.is_banned, u.banned_reason,
                u.exempt_fees, u.created_at,
                t.nom AS temple_nom
         FROM utilisateurs u
         LEFT JOIN temples t ON t.id = u.temple_id
         ORDER BY u.created_at ASC
         LIMIT 200`
      ),
      queryNeon(`SELECT COUNT(*)::int AS c FROM togoun_posts`).catch(() => ({ rows: [{ c: 0 }] })),
      queryNeon(`SELECT COUNT(*)::int AS c FROM temples`).catch(() => ({ rows: [{ c: 0 }] })),
    ]);

    const users = (usersRes.rows || []).map((u: any) => {
      const rawFees = Array.isArray(u.exempt_fees) ? u.exempt_fees : [];
      const mergedFees = u.subscription_exempt && !rawFees.includes("subscription")
        ? ["subscription", ...rawFees]
        : rawFees;
      return {
        id: u.id,
        prenom: u.prenom,
        nom: u.nom,
        email: u.email,
        telephone: u.telephone,
        role: u.role,
        photoUrl: resolveUserPhoto(u.photo_url, u.sexe || "homme"),
        templeNom: u.temple_nom || "Aucun temple",
        walletBalance: Number(u.wallet_solde_fcfa || 0),
        subscriptionPlan: u.subscription_plan || "free",
        subscriptionStatus: u.subscription_status || "inactive",
        subscriptionExempt: Boolean(u.subscription_exempt),
        exemptFees: mergedFees,
        subscriptionExpiresAt: u.subscription_expires_at,
        isBanned: Boolean(u.is_banned),
        bannedReason: u.banned_reason || "",
        createdAt: u.created_at,
      };
    });

    const stats = {
      totalUsers: users.length,
      exemptUsers: users.filter((u: any) => u.subscriptionExempt || u.exemptFees.length > 0).length,
      bannedUsers: users.filter((u: any) => u.isBanned).length,
      activeSubscribers: users.filter((u: any) => u.subscriptionStatus === "active").length,
      totalPosts: Number(postsCountRes.rows?.[0]?.c || 0),
      totalTemples: Number(templesCountRes.rows?.[0]?.c || 0),
    };

    return NextResponse.json(
      { success: true, pricing, users, stats },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/admin/saas:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur de chargement admin SaaS." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const session = await getServerSession();
    if (!session || session.role !== "master_admin") {
      return NextResponse.json(
        { success: false, error: "Action réservée exclusivement au Master Admin du SaaS." },
        { status: 403 }
      );
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }
    await ensureAdminSchema();

    const body = await request.json();
    const action = String(body.action || "");

    // 1. Mise à jour globale de tous les prix, abonnements et frais du SaaS
    if (action === "update_pricing") {
      const incoming = body.pricing || {};
      const sanitized: SaasPricingConfig = { ...DEFAULT_SAAS_PRICING };
      (Object.keys(DEFAULT_SAAS_PRICING) as (keyof SaasPricingConfig)[]).forEach((key) => {
        const val = Number(incoming[key]);
        if (Number.isFinite(val) && val >= 0) {
          sanitized[key] = key.endsWith("_pct") ? Math.min(100, val) : Math.round(val);
        }
      });

      await queryNeon(
        `INSERT INTO saas_pricing_config (id, config, updated_by, updated_at)
         VALUES ('global', $1::jsonb, $2, NOW())
         ON CONFLICT (id) DO UPDATE SET config = EXCLUDED.config, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
        [JSON.stringify(sanitized), String(session.id)]
      );

      return NextResponse.json({
        success: true,
        pricing: sanitized,
        message: "Tous les tarifs et frais du SaaS ont été mis à jour.",
      });
    }

    // 2. Exonérer un compte (abonnement et/ou frais spécifiques) ou retirer ses exonérations
    if (action === "update_exemptions") {
      const targetUserId = String(body.userId || "").trim();
      if (!targetUserId) {
        return NextResponse.json({ success: false, error: "Utilisateur requis." }, { status: 400 });
      }
      const rawFees: string[] = Array.isArray(body.exemptFees) ? body.exemptFees : [];
      const cleanFees = Array.from(new Set(rawFees.filter((f) => VALID_EXEMPT_FEES.has(String(f)))));
      const subExempt = cleanFees.includes("subscription");

      await queryNeon(
        `UPDATE utilisateurs
         SET subscription_exempt = $1,
             exempt_fees = $2::jsonb,
             subscription_plan = CASE WHEN $1 THEN 'Assiata' ELSE CASE WHEN subscription_status = 'lifetime_exempt' THEN 'free' ELSE subscription_plan END END,
             subscription_status = CASE WHEN $1 THEN 'lifetime_exempt' ELSE CASE WHEN subscription_status = 'lifetime_exempt' THEN 'inactive' ELSE subscription_status END END
         WHERE id::text = $3`,
        [subExempt, JSON.stringify(cleanFees), targetUserId]
      );

      return NextResponse.json({
        success: true,
        exemptFees: cleanFees,
        subscriptionExempt: subExempt,
        message: subExempt
          ? "Exonérations appliquées (dont abonnement à vie)."
          : cleanFees.length > 0
          ? "Exonérations de frais spécifiques enregistrées."
          : "Toutes les exonérations ont été retirées pour ce compte.",
      });
    }

    // 3. Bannir ou débannir un compte (avec protection anti-auto-bannissement)
    if (action === "toggle_ban") {
      const targetUserId = String(body.userId || "").trim();
      const ban = Boolean(body.ban);
      const reason = String(body.reason || "Violation des règles de la communauté").trim().slice(0, 300);

      if (!targetUserId) {
        return NextResponse.json({ success: false, error: "Utilisateur requis." }, { status: 400 });
      }
      if (targetUserId === String(session.id)) {
        return NextResponse.json(
          { success: false, error: "Vous ne pouvez pas bannir votre propre compte Master Admin." },
          { status: 400 }
        );
      }

      await queryNeon(
        `UPDATE utilisateurs SET is_banned = $1, banned_reason = $2 WHERE id::text = $3`,
        [ban, ban ? reason : null, targetUserId]
      );

      return NextResponse.json({
        success: true,
        isBanned: ban,
        message: ban ? "Compte banni et accès révoqué immédiatement." : "Compte réactivé avec succès.",
      });
    }

    // 4. Modifier le rôle d'un compte
    if (action === "update_role") {
      const targetUserId = String(body.userId || "").trim();
      const nextRole = String(body.role || "");
      if (!targetUserId || !["visitor", "member", "lineage_admin", "master_admin"].includes(nextRole)) {
        return NextResponse.json({ success: false, error: "Paramètres invalides." }, { status: 400 });
      }
      if (targetUserId === String(session.id) && nextRole !== "master_admin") {
        return NextResponse.json(
          { success: false, error: "Impossible de retirer votre propre statut Master Admin." },
          { status: 400 }
        );
      }
      await queryNeon(`UPDATE utilisateurs SET role = $1 WHERE id::text = $2`, [nextRole, targetUserId]);
      return NextResponse.json({ success: true, message: "Rôle mis à jour." });
    }

    // 5. Diffusion d'une annonce globale (Notification à toute la communauté)
    if (action === "broadcast_notification") {
      const title = String(body.title || "").trim().slice(0, 160);
      const text = String(body.body || "").trim().slice(0, 500);
      if (!title || !text) {
        return NextResponse.json({ success: false, error: "Titre et message requis." }, { status: 400 });
      }
      await queryNeon(
        `INSERT INTO user_notifications (user_id, type, title, body, target_tab)
         VALUES ('all', 'admin', $1, $2, 'togoun')`,
        [title, text]
      );
      return NextResponse.json({ success: true, message: "Annonce envoyée à tous les comptes du SaaS !" });
    }

    return NextResponse.json({ success: false, error: "Action inconnue." }, { status: 400 });
  } catch (error: any) {
    console.error("Erreur POST /api/admin/saas:", error?.message || error);
    return NextResponse.json({ success: false, error: "Erreur serveur Master Admin." }, { status: 500 });
  }
}
