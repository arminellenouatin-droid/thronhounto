import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { ensureAuthColumns } from "@/lib/auth";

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
              c.nom AS courant_nom,
              u.photo_url AS responsable_photo
       FROM temples t
       LEFT JOIN lignees l ON l.id = t.lignee_id
       LEFT JOIN courants c ON c.id = l.courant_id
       LEFT JOIN utilisateurs u ON u.temple_id = t.id AND u.role IN ('lineage_admin', 'master_admin')
       ORDER BY t.created_at ASC`
    );

    return NextResponse.json({
      success: true,
      temples: res.rows || [],
    });
  } catch (error: any) {
    console.error("Erreur /api/temples:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de charger la liste des temples." },
      { status: 500 }
    );
  }
}
