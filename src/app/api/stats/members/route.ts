import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured) {
    return NextResponse.json({
      success: true,
      count: 0,
      fidelesCount: 0,
      ligneesCount: 0,
      templesCount: 0,
      hounnonsCount: 0,
      postsCount: 0,
      paysCount: 1,
    });
  }
  try {
    const [uRes, lRes, tRes, hRes, pRes, cRes] = await Promise.all([
      queryNeon(`SELECT COUNT(*)::int AS total FROM utilisateurs`),
      queryNeon(`SELECT COUNT(*)::int AS total FROM lignees`).catch(() => ({ rows: [{ total: 1 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM temples`).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(
        `SELECT COUNT(*)::int AS total FROM utilisateurs
         WHERE grade_id IN ('h_hounnon','h_hounnongan','h_hounnongangan','h_hounnongan_daho','h_togbe','h_togbegan','h_togbegagangan','h_togbegan_daho')`
      ).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(`SELECT COUNT(*)::int AS total FROM togoun_posts`).catch(() => ({ rows: [{ total: 0 }] })),
      queryNeon(`SELECT COUNT(DISTINCT COALESCE(NULLIF(TRIM(pays), ''), 'Bénin'))::int AS total FROM temples`).catch(() => ({ rows: [{ total: 1 }] })),
    ]);

    const count = Number(uRes.rows?.[0]?.total || 0);
    const ligneesCount = Number(lRes.rows?.[0]?.total || 0);
    const templesCount = Number(tRes.rows?.[0]?.total || 0);
    const hounnonsCount = Number(hRes.rows?.[0]?.total || 0);
    const postsCount = Number(pRes.rows?.[0]?.total || 0);
    const paysCount = Math.max(1, Number(cRes.rows?.[0]?.total || 1));

    return NextResponse.json(
      {
        success: true,
        count,
        fidelesCount: count,
        ligneesCount,
        templesCount,
        hounnonsCount,
        postsCount,
        paysCount,
      },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/stats/members:", error?.message || error);
    return NextResponse.json({
      success: true,
      count: 0,
      fidelesCount: 0,
      ligneesCount: 0,
      templesCount: 0,
      hounnonsCount: 0,
      postsCount: 0,
      paysCount: 1,
    });
  }
}
