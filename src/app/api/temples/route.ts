import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { ensureAuthColumns } from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "temples_get", 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: true, temples: [] });
    }

    await ensureAuthColumns();

    const res = await queryNeon(
      `SELECT t.id, t.nom, t.lignee_id, t.responsable_nom, t.grade_responsable,
              t.branche_parente_nom, t.pays, t.departement, t.commune,
              t.arrondissement, t.quartier, t.lien_localisation,
              l.nom AS lignee_nom,
              l.courant_id AS courant_id,
              c.nom AS courant_nom,
              u.id::text AS responsable_user_id,
              u.photo_url AS responsable_photo,
              u.sexe AS responsable_sexe
       FROM temples t
       LEFT JOIN lignees l ON l.id = t.lignee_id
       LEFT JOIN courants c ON c.id = l.courant_id
       LEFT JOIN LATERAL (
         SELECT u2.id, u2.photo_url, u2.sexe
         FROM utilisateurs u2
         WHERE u2.temple_id = t.id
            OR (
              u2.role IN ('lineage_admin', 'master_admin')
              AND LENGTH(TRIM(u2.nom)) >= 4
              AND LOWER(t.responsable_nom) LIKE '%' || LOWER(TRIM(u2.nom)) || '%'
            )
         ORDER BY (u2.temple_id = t.id) DESC, u2.created_at ASC
         LIMIT 1
       ) u ON true
       ORDER BY t.created_at ASC`
    );

    const temples = (res.rows || []).map((row: any) => ({
      ...row,
      responsable_photo: resolveUserPhoto(row.responsable_photo, row.responsable_sexe),
    }));

    return NextResponse.json(
      {
        success: true,
        temples,
      },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } }
    );
  } catch (error: any) {
    console.error("Erreur /api/temples:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de charger la liste des temples." },
      { status: 500 }
    );
  }
}
