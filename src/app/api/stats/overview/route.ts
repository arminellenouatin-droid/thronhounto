import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { ensureAuthColumns, getServerSession, isValidUuid } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getServerSession().catch(() => null);
  const isLoggedIn = Boolean(session && isValidUuid(session.id));

  if (!isDatabaseConfigured) {
    return NextResponse.json({
      success: true,
      global: {
        onlineCount: 1,
        totalUsers: 0,
        courantsCount: 3,
        ligneesCount: 1,
        templesCount: 0,
        paysCount: 1,
        postsCount: 0,
        videosCount: 0,
        productsCount: 0,
        nouyinCount: 0,
        tontinesCount: 0,
      },
      community: null,
      personal: null,
    });
  }

  try {
    await ensureAuthColumns();
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMP WITH TIME ZONE`).catch(() => {});

    if (isLoggedIn && session) {
      await queryNeon(`UPDATE utilisateurs SET last_seen_at = CURRENT_TIMESTAMP WHERE id = $1`, [session.id]).catch(() => {});
    }

    // 1. Statistiques globales THRON HOUNTO
    const [uRes, onlineRes, cRes, lRes, tRes, paysRes, pRes, vRes, prodRes, nouyinRes, tontRes] = await Promise.all([
      queryNeon(`SELECT COUNT(*)::int AS total FROM utilisateurs`).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM utilisateurs WHERE last_seen_at >= NOW() - INTERVAL '15 minutes'`).catch(() => ({ rows: [{ total: 1 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM courants`).catch(() => ({ rows: [{ total: 3 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM lignees`).catch(() => ({ rows: [{ total: 1 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM temples`).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(`SELECT COUNT(DISTINCT COALESCE(NULLIF(TRIM(pays), ''), 'Bénin'))::int AS total FROM temples`).catch(() => ({ rows: [{ total: 1 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM togoun_posts`).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM togoun_posts WHERE video_url IS NOT NULL AND video_url <> ''`).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM thronhi_products WHERE status = 'active'`).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM nouyin_medias`).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM tontines`).catch(() => ({ rows: [{ total: 0 }] })),
    ]);

    const globalStats = {
      onlineCount: Math.max(1, Number(onlineRes.rows?.[0]?.total || 1)),
      totalUsers: Number(uRes.rows?.[0]?.total || 0),
      courantsCount: Math.max(3, Number(cRes.rows?.[0]?.total || 3)),
      ligneesCount: Math.max(1, Number(lRes.rows?.[0]?.total || 1)),
      templesCount: Number(tRes.rows?.[0]?.total || 0),
      paysCount: Math.max(1, Number(paysRes.rows?.[0]?.total || 1)),
      postsCount: Number(pRes.rows?.[0]?.total || 0),
      videosCount: Number(vRes.rows?.[0]?.total || 0),
      productsCount: Number(prodRes.rows?.[0]?.total || 0),
      nouyinCount: Number(nouyinRes.rows?.[0]?.total || 0),
      tontinesCount: Number(tontRes.rows?.[0]?.total || 0),
    };

    let communityStats: {
      scopeLabel: string;
      ligneeName: string;
      templeName: string;
      fidelesCount: number;
      hounnonsCount: number;
      hounnongansCount: number;
      templesCount: number;
      tontinesCount: number;
    } | null = null;

    let personalStats: {
      postsCount: number;
      videosCount: number;
      viewsTotal: number;
      productsCount: number;
      nouyinCount: number;
      tontinesCount: number;
      walletBalanceFCFA: number;
    } | null = null;

    if (isLoggedIn && session) {
      const meRes = await queryNeon(
        `SELECT u.id, u.lignee_id, u.temple_id, u.wallet_solde_fcfa,
                l.nom AS lignee_nom, t.nom AS temple_nom
         FROM utilisateurs u
         LEFT JOIN lignees l ON l.id = u.lignee_id
         LEFT JOIN temples t ON t.id = u.temple_id
         WHERE u.id = $1
         LIMIT 1`,
        [session.id]
      ).catch(() => ({ rows: [] as any[] }));
      const me = meRes.rows?.[0];

      // 2. Statistiques Lignée & Temple (si rattaché à une lignée ou un temple)
      if (me?.lignee_id || me?.temple_id || session.isMemberOfLignee) {
        const ligneeId = me?.lignee_id || "mantinkpon-o";
        const [descRes, ligTemplesRes, ligTontRes] = await Promise.all([
          // Compte récursif sans doublon (DISTINCT id) de tous les descendants sous cette tête
          session.role === "lineage_admin" || session.role === "master_admin"
            ? queryNeon(
                `WITH RECURSIVE sub AS (
                   SELECT id, grade_id, sexe, affiliation, temple_id, nom
                   FROM utilisateurs
                   WHERE maitre_id = $1 OR pere_direct_id = $1
                   UNION
                   SELECT u.id, u.grade_id, u.sexe, u.affiliation, u.temple_id, u.nom
                   FROM utilisateurs u
                   INNER JOIN sub s ON u.maitre_id = s.id OR u.pere_direct_id = s.id
                 )
                 SELECT
                   COUNT(DISTINCT id)::int AS fideles,
                   COUNT(DISTINCT id) FILTER (WHERE grade_id IN ('h_hounnon','h_hounnongan','h_hounnongangan','h_hounnongan_daho','h_togbe','h_togbegan','h_togbegagangan','h_togbegan_daho'))::int AS hounnons,
                   COUNT(DISTINCT id) FILTER (WHERE grade_id IN ('h_hounnongan','h_hounnongangan','h_hounnongan_daho','h_togbe','h_togbegan','h_togbegagangan','h_togbegan_daho'))::int AS hounnongans
                 FROM sub`,
                [session.id]
              ).catch(() => ({ rows: [{ fideles: 0, hounnons: 0, hounnongans: 0 }] }))
            : queryNeon(
                `SELECT
                   COUNT(DISTINCT id)::int AS fideles,
                   COUNT(DISTINCT id) FILTER (WHERE grade_id IN ('h_hounnon','h_hounnongan','h_hounnongangan','h_hounnongan_daho','h_togbe','h_togbegan','h_togbegagangan','h_togbegan_daho'))::int AS hounnons,
                   COUNT(DISTINCT id) FILTER (WHERE grade_id IN ('h_hounnongan','h_hounnongangan','h_hounnongan_daho','h_togbe','h_togbegan','h_togbegagangan','h_togbegan_daho'))::int AS hounnongans
                 FROM utilisateurs
                 WHERE ($1::text IS NOT NULL AND temple_id = $1) OR lignee_id = $2`,
                [me?.temple_id || null, ligneeId]
              ).catch(() => ({ rows: [{ fideles: 0, hounnons: 0, hounnongans: 0 }] })),
          // Nombre exact de temples affiliés à cette tête = tous les temples sous elle + son/ses propre(s) temple(s) (sans doublon)
          session.role === "lineage_admin" || session.role === "master_admin"
            ? queryNeon(
                `WITH RECURSIVE tree_members AS (
                   SELECT id, temple_id, nom, prenom
                   FROM utilisateurs
                   WHERE id = $1
                   UNION
                   SELECT u.id, u.temple_id, u.nom, u.prenom
                   FROM utilisateurs u
                   INNER JOIN tree_members tm ON u.maitre_id = tm.id OR u.pere_direct_id = tm.id
                 )
                 SELECT COUNT(DISTINCT t.id)::int AS total
                 FROM temples t
                 WHERE t.id IN (SELECT temple_id FROM tree_members WHERE temple_id IS NOT NULL)
                    OR EXISTS (
                      SELECT 1 FROM tree_members tm
                      WHERE t.responsable_nom IS NOT NULL
                        AND LENGTH(TRIM(tm.nom)) >= 4
                        AND LOWER(t.responsable_nom) LIKE '%' || LOWER(TRIM(tm.nom)) || '%'
                    )`,
                [session.id]
              ).catch(() => ({ rows: [{ total: 0 }] }))
            : queryNeon(`SELECT COUNT(*)::int AS total FROM temples WHERE lignee_id = $1`, [ligneeId]).catch(() => ({ rows: [{ total: 0 }] })),
          queryNeon(`SELECT COUNT(*)::int AS total FROM tontines`).catch(() => ({ rows: [{ total: 0 }] })),
        ]);

        const d = descRes.rows?.[0] || {};
        communityStats = {
          scopeLabel: me?.temple_nom || me?.lignee_nom || session.temple || session.lignee || "Votre communauté",
          ligneeName: me?.lignee_nom || session.lignee || "Lignée Mantinkpon ò",
          templeName: me?.temple_nom || session.temple || "Temple rattaché",
          fidelesCount: Number(d.fideles || 0),
          hounnonsCount: Number(d.hounnons || 0),
          hounnongansCount: Number(d.hounnongans || 0),
          templesCount: Number(ligTemplesRes.rows?.[0]?.total || 0),
          tontinesCount: Number(ligTontRes.rows?.[0]?.total || 0),
        };
      }

      // 3. Statistiques personnelles du compte connecté
      const [myPostsRes, myProdsRes, myNouyinRes, myTontRes] = await Promise.all([
        queryNeon(
          `SELECT COUNT(*)::int AS posts,
                  COUNT(*) FILTER (WHERE video_url IS NOT NULL AND video_url <> '')::int AS videos,
                  COALESCE(SUM(COALESCE(views_count, 1)), 0)::int AS views
           FROM togoun_posts
           WHERE author_id = $1`,
          [session.id]
        ).catch(() => ({ rows: [{ posts: 0, videos: 0, views: 0 }] })),
        queryNeon(`SELECT COUNT(*)::int AS total FROM marketplace_products WHERE seller_id = $1`, [session.id]).catch(() => ({ rows: [{ total: 0 }] })),
        queryNeon(`SELECT COUNT(*)::int AS total FROM nouyin_medias WHERE uploader_id = $1`, [session.id]).catch(() => ({ rows: [{ total: 0 }] })),
        queryNeon(`SELECT COUNT(*)::int AS total FROM tontine_participants WHERE user_id = $1`, [session.id]).catch(() => ({ rows: [{ total: 0 }] })),
      ]);

      const mp = myPostsRes.rows?.[0] || {};
      personalStats = {
        postsCount: Number(mp.posts || 0),
        videosCount: Number(mp.videos || 0),
        viewsTotal: Number(mp.views || 0),
        productsCount: Number(myProdsRes.rows?.[0]?.total || 0),
        nouyinCount: Number(myNouyinRes.rows?.[0]?.total || 0),
        tontinesCount: Number(myTontRes.rows?.[0]?.total || 0),
        walletBalanceFCFA: Number(me?.wallet_solde_fcfa ?? session.walletBalance ?? 0),
      };
    }

    return NextResponse.json(
      {
        success: true,
        global: globalStats,
        community: communityStats,
        personal: personalStats,
      },
      {
        headers: {
          "Cache-Control": isLoggedIn
            ? "private, no-store, max-age=0"
            : "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/stats/overview:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de charger les statistiques." },
      { status: 500 }
    );
  }
}
