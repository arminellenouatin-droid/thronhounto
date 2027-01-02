import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { resolveUserPhoto } from "@/lib/avatar";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";

export const dynamic = "force-dynamic";

let reviewsTableEnsured = false;

async function ensureReviewsTable() {
  if (!isDatabaseConfigured || reviewsTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS content_reviews (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        target_type VARCHAR(20) NOT NULL,
        target_id VARCHAR(120) NOT NULL,
        user_id VARCHAR(100) NOT NULL,
        user_nom VARCHAR(180) NOT NULL,
        user_photo TEXT,
        rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
        is_favorable BOOLEAN NOT NULL DEFAULT TRUE,
        comment TEXT NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(target_type, target_id, user_id)
      );
    `);
    await queryNeon(`CREATE INDEX IF NOT EXISTS idx_reviews_target ON content_reviews(target_type, target_id);`).catch(() => {});
    await queryNeon(`ALTER TABLE thronhi_products ADD COLUMN IF NOT EXISTS red_list BOOLEAN DEFAULT FALSE`).catch(() => {});
    await queryNeon(`ALTER TABLE thronhi_products ADD COLUMN IF NOT EXISTS hcvt_flagged BOOLEAN DEFAULT FALSE`).catch(() => {});
    await queryNeon(`ALTER TABLE thronhi_products ADD COLUMN IF NOT EXISTS unfavorable_rate INTEGER DEFAULT 0`).catch(() => {});
    await queryNeon(`ALTER TABLE thronhi_products ADD COLUMN IF NOT EXISTS reviews_count INTEGER DEFAULT 0`).catch(() => {});
    reviewsTableEnsured = true;
  } catch (err: any) {
    console.error("ensureReviewsTable:", err?.message || err);
  }
}

export async function GET(request: Request) {
  if (!isDatabaseConfigured) {
    return NextResponse.json({
      success: true,
      reviews: [],
      summary: { total: 0, avgRating: 5, unfavorableCount: 0, unfavorablePercent: 0, redList: false, hcvtFlagged: false },
    });
  }
  try {
    await ensureReviewsTable();
    const { searchParams } = new URL(request.url);
    const targetType = searchParams.get("targetType") === "nouyin" ? "nouyin" : "thronhi";
    const targetId = String(searchParams.get("targetId") || "").trim();
    if (!targetId) {
      return NextResponse.json({ success: false, error: "targetId manquant." }, { status: 400 });
    }

    const res = await queryNeon(
      `SELECT id, user_id, user_nom, user_photo, rating, is_favorable, comment, created_at
       FROM content_reviews
       WHERE target_type = $1 AND target_id = $2
       ORDER BY created_at DESC
       LIMIT 100`,
      [targetType, targetId]
    );
    const rows = res.rows || [];
    const total = rows.length;
    const unfavorableCount = rows.filter((r: any) => !r.is_favorable || Number(r.rating) <= 2).length;
    const unfavorablePercent = total > 0 ? Math.round((unfavorableCount / total) * 100) : 0;
    const avgRating =
      total > 0
        ? Math.round((rows.reduce((s: number, r: any) => s + Number(r.rating || 5), 0) / total) * 10) / 10
        : 5;

    return NextResponse.json(
      {
        success: true,
        reviews: rows.map((r: any) => ({
          id: String(r.id),
          userId: String(r.user_id),
          userNom: r.user_nom,
          userPhoto: resolveUserPhoto(r.user_photo, "homme"),
          rating: Number(r.rating || 5),
          isFavorable: Boolean(r.is_favorable),
          comment: r.comment,
          createdAt: r.created_at,
        })),
        summary: {
          total,
          avgRating,
          unfavorableCount,
          unfavorablePercent,
          redList: targetType === "thronhi" && total >= 2 && unfavorablePercent > 50,
          hcvtFlagged: targetType === "thronhi" && total >= 2 && unfavorablePercent >= 50,
          removedAuto: targetType === "thronhi" && total >= 3 && unfavorablePercent >= 70,
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err: any) {
    console.error("GET /api/reviews:", err?.message || err);
    return NextResponse.json({ success: false, error: "Erreur lecture des avis." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "reviews_post", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session || !isValidUuid(session.id)) {
      return NextResponse.json({ success: false, error: "Connexion requise pour laisser un avis." }, { status: 401 });
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base indisponible." }, { status: 503 });
    }

    await ensureReviewsTable();
    const body = await request.json();
    const targetType = body.targetType === "nouyin" ? "nouyin" : "thronhi";
    const targetId = String(body.targetId || "").trim().slice(0, 120);
    const rating = Math.max(1, Math.min(5, Math.round(Number(body.rating || 5))));
    const isFavorable = typeof body.isFavorable === "boolean" ? body.isFavorable : rating >= 3;
    const comment = String(body.comment || "").trim().slice(0, 1000);

    if (!targetId || !comment) {
      return NextResponse.json({ success: false, error: "Commentaire et cible requis." }, { status: 400 });
    }

    const userNom = `${session.prenom} ${session.nom}`.trim();
    await queryNeon(
      `INSERT INTO content_reviews (target_type, target_id, user_id, user_nom, user_photo, rating, is_favorable, comment)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (target_type, target_id, user_id)
       DO UPDATE SET rating = EXCLUDED.rating, is_favorable = EXCLUDED.is_favorable, comment = EXCLUDED.comment, created_at = CURRENT_TIMESTAMP`,
      [targetType, targetId, String(session.id), userNom, session.photoUrl || null, rating, isFavorable, comment]
    );

    // RÈGLES AUTOMATIQUES DE MODÉRATION THRONHI (1/3 -> propriétaire + master_admin ; 50% -> HCVT ; >50% -> liste rouge ; >=70% -> retrait auto)
    let moderationAction = "none";
    if (targetType === "thronhi") {
      const statsRes = await queryNeon(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE NOT is_favorable OR rating <= 2)::int AS unfav
         FROM content_reviews
         WHERE target_type = 'thronhi' AND target_id = $1`,
        [targetId]
      );
      const total = Number(statsRes.rows?.[0]?.total || 0);
      const unfav = Number(statsRes.rows?.[0]?.unfav || 0);
      const unfavPct = total > 0 ? Math.round((unfav / total) * 100) : 0;

      const prodRes = await queryNeon(
        `SELECT id, titre, seller_id, seller_nom FROM thronhi_products WHERE id::text = $1 LIMIT 1`,
        [targetId]
      ).catch(() => ({ rows: [] as any[] }));
      const prod = prodRes.rows?.[0];

      const hcvtFlagged = total >= 2 && unfavPct >= 50;
      const redList = total >= 2 && unfavPct > 50;
      const autoRemove = total >= 3 && unfavPct >= 70;

      if (prod) {
        await queryNeon(
          `UPDATE thronhi_products
           SET reviews_count = $1,
               unfavorable_rate = $2,
               hcvt_flagged = $3,
               red_list = $4,
               status = CASE WHEN $5 THEN 'removed_auto' ELSE status END
           WHERE id::text = $6`,
          [total, unfavPct, hcvtFlagged, redList, autoRemove, targetId]
        ).catch(() => {});

        const notifyAdmins = async (title: string, msg: string) => {
          const admins = await queryNeon(`SELECT id FROM utilisateurs WHERE role = 'master_admin'`).catch(() => ({ rows: [] as any[] }));
          for (const adm of admins.rows || []) {
            await dispatchSiteNotification({
              targetUserId: String(adm.id),
              type: "moderation_alert",
              title,
              body: msg,
              targetTab: "thronhi",
              url: "/?tab=thronhi",
            }).catch(() => {});
          }
          if (prod.seller_id) {
            await dispatchSiteNotification({
              targetUserId: String(prod.seller_id),
              type: "moderation_alert",
              title,
              body: msg,
              targetTab: "thronhi",
              url: "/?tab=thronhi",
            }).catch(() => {});
          }
        };

        if (autoRemove) {
          moderationAction = "removed_auto_70";
          await notifyAdmins(
            `Retrait automatique (≥70% défavorables) : ${prod.titre}`,
            `Le produit « ${prod.titre} » a atteint ${unfavPct}% d'avis défavorables (${unfav}/${total}) et a été retiré automatiquement de Thronhi.`
          );
        } else if (redList) {
          moderationAction = "red_list_gt50";
          await notifyAdmins(
            `Liste Rouge (>50% défavorables) & Signalement HCVT : ${prod.titre}`,
            `Le produit « ${prod.titre} » (${unfavPct}% défavorables) est placé en Liste Rouge et signalé au HCVT de la commune et de l'arrondissement.`
          );
        } else if (hcvtFlagged) {
          moderationAction = "hcvt_flagged_50";
          await notifyAdmins(
            `Signalement HCVT (50% défavorables) : ${prod.titre}`,
            `Le produit « ${prod.titre} » a atteint 50% d'avis défavorables (${unfav}/${total}) et est signalé au HCVT de la commune et de l'arrondissement.`
          );
        } else if (total >= 3 && unfav * 3 >= total) {
          moderationAction = "warned_owner_and_admin_1_of_3";
          await notifyAdmins(
            `Alerte qualité (1 avis défavorable sur 3) : ${prod.titre}`,
            `Le produit « ${prod.titre} » cumule ${unfav} avis défavorable(s) sur ${total} (${unfavPct}%). Merci de vérifier rapidement.`
          );
        }
      }
    }

    return NextResponse.json({ success: true, moderationAction }, { status: 201 });
  } catch (err: any) {
    console.error("POST /api/reviews:", err?.message || err);
    return NextResponse.json({ success: false, error: "Impossible d'enregistrer votre avis." }, { status: 500 });
  }
}
