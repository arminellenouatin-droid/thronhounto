import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isDatabaseConfigured) {
    return NextResponse.json({ success: true, count: 0 });
  }
  try {
    const res = await queryNeon(`SELECT COUNT(*)::int AS total FROM utilisateurs`);
    const count = Number(res.rows?.[0]?.total || 0);
    return NextResponse.json(
      { success: true, count },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/stats/members:", error?.message || error);
    return NextResponse.json({ success: true, count: 0 });
  }
}
