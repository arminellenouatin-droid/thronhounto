import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { getServerSession, verifySameOrigin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { DEFAULT_FEATURE_FLAGS, buildDefaultFlagsMap } from "@/lib/featureFlags";

export const dynamic = "force-dynamic";

let flagsTableEnsured = false;

async function ensureFlagsTable() {
  if (!isDatabaseConfigured || flagsTableEnsured) return;
  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS feature_flags (
        key VARCHAR(80) PRIMARY KEY,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    flagsTableEnsured = true;
  } catch (err: any) {
    console.error("ensureFlagsTable:", err?.message || err);
  }
}

export async function GET() {
  const flags = buildDefaultFlagsMap();
  if (isDatabaseConfigured) {
    try {
      await ensureFlagsTable();
      const res = await queryNeon(`SELECT key, enabled FROM feature_flags`);
      for (const r of res.rows || []) {
        if (r.key in flags) flags[r.key] = Boolean(r.enabled);
      }
    } catch {
      // fallback defaults
    }
  }
  return NextResponse.json(
    {
      success: true,
      flags,
      definitions: DEFAULT_FEATURE_FLAGS.map((d) => ({ ...d, enabled: flags[d.key] })),
    },
    { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" } }
  );
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const ip = getClientIp(request);
    const rate = checkRateLimit(ip, "admin_flags_patch", 30, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json({ success: false, error: "Trop de requêtes." }, { status: 429 });
    }
    const session = await getServerSession();
    if (!session || session.role !== "master_admin") {
      return NextResponse.json({ success: false, error: "Réservé au Master Admin." }, { status: 403 });
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base indisponible." }, { status: 503 });
    }

    await ensureFlagsTable();
    const body = await request.json();
    const key = String(body.key || "").trim();
    const enabled = Boolean(body.enabled);
    const valid = DEFAULT_FEATURE_FLAGS.some((f) => f.key === key);
    if (!valid) {
      return NextResponse.json({ success: false, error: "Feature flag inconnu." }, { status: 400 });
    }

    await queryNeon(
      `INSERT INTO feature_flags (key, enabled, updated_at)
       VALUES ($1, $2, CURRENT_TIMESTAMP)
       ON CONFLICT (key) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = CURRENT_TIMESTAMP`,
      [key, enabled]
    );

    return NextResponse.json({ success: true, key, enabled });
  } catch (err: any) {
    console.error("PATCH /api/admin/flags:", err?.message || err);
    return NextResponse.json({ success: false, error: "Erreur mise à jour feature flag." }, { status: 500 });
  }
}
