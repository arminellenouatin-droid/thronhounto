import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { ensureAuthColumns, getServerSession, isValidUuid, verifySameOrigin } from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";
import {
  ensureDelegationColumns,
  TEMPLE_RESPONSIBILITIES,
  VALID_DELEGATED_PERMISSION_IDS,
} from "@/lib/delegation";
import { FEMALE_GRADES_ORDERED, MALE_GRADES_ORDERED } from "@/lib/gradesHierarchy";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";

export const dynamic = "force-dynamic";

const VALID_GRADE_IDS = new Set([
  "aucun",
  ...MALE_GRADES_ORDERED.map((g) => g.id),
  ...FEMALE_GRADES_ORDERED.map((g) => g.id),
  "f_hounonsi",
]);

const VALID_RESPONSIBILITIES = new Set<string>(TEMPLE_RESPONSIBILITIES);

export async function GET(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "admin_temple_get", 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session || !isValidUuid(session.id)) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    if (session.role !== "lineage_admin" && session.role !== "master_admin") {
      return NextResponse.json(
        { success: false, error: "Accès réservé aux responsables de temple ou de lignée." },
        { status: 403 }
      );
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: true, members: [], heads: [] });
    }

    await ensureAuthColumns();
    await ensureDelegationColumns();

    // Liste des membres sous l'autorité de cette tête (descendance récursive + membres du même temple)
    // Pour master_admin : accès à toute la lignée/plateforme
    const membersRes =
      session.role === "master_admin"
        ? await queryNeon(
            `SELECT u.id::text AS id, u.nom, u.prenom, u.sexe, u.email, u.telephone, u.role,
                    u.affiliation, u.grade_id, COALESCE(g.nom, u.grade_id, 'Aucun') AS grade_nom,
                    u.lignee_id, l.nom AS lignee_nom,
                    u.temple_id, t.nom AS temple_nom,
                    u.maitre_id::text AS maitre_id, u.statut_validation, u.photo_url,
                    u.temple_responsibilities, u.delegated_permissions, u.delegated_by_head_id::text AS delegated_by_head_id,
                    u.created_at
             FROM utilisateurs u
             LEFT JOIN grades g ON g.id = u.grade_id
             LEFT JOIN lignees l ON l.id = u.lignee_id
             LEFT JOIN temples t ON t.id = u.temple_id
             WHERE u.lignee_id IS NOT NULL AND u.id <> $1
             ORDER BY u.created_at DESC
             LIMIT 300`,
            [session.id]
          )
        : await queryNeon(
            `WITH RECURSIVE sub AS (
               SELECT id FROM utilisateurs WHERE maitre_id = $1 OR pere_direct_id = $1
               UNION
               SELECT u.id FROM utilisateurs u INNER JOIN sub s ON u.maitre_id = s.id OR u.pere_direct_id = s.id
             )
             SELECT u.id::text AS id, u.nom, u.prenom, u.sexe, u.email, u.telephone, u.role,
                    u.affiliation, u.grade_id, COALESCE(g.nom, u.grade_id, 'Aucun') AS grade_nom,
                    u.lignee_id, l.nom AS lignee_nom,
                    u.temple_id, t.nom AS temple_nom,
                    u.maitre_id::text AS maitre_id, u.statut_validation, u.photo_url,
                    u.temple_responsibilities, u.delegated_permissions, u.delegated_by_head_id::text AS delegated_by_head_id,
                    u.created_at
             FROM utilisateurs u
             LEFT JOIN grades g ON g.id = u.grade_id
             LEFT JOIN lignees l ON l.id = u.lignee_id
             LEFT JOIN temples t ON t.id = u.temple_id
             WHERE (
               u.id IN (SELECT id FROM sub)
               OR (u.temple_id IS NOT NULL AND u.temple_id = (SELECT temple_id FROM utilisateurs WHERE id = $1 LIMIT 1))
             )
             AND u.id <> $1
             ORDER BY u.created_at DESC
             LIMIT 300`,
            [session.id]
          );

    // Liste des têtes disponibles dans la lignée pour corriger la position dans l'arbre généalogique
    const headsRes = await queryNeon(
      `SELECT u.id::text AS id, u.prenom, u.nom, COALESCE(g.nom, u.grade_id, 'Hounnon') AS grade_nom
       FROM utilisateurs u
       LEFT JOIN grades g ON g.id = u.grade_id
       WHERE u.role IN ('lineage_admin', 'master_admin')
       ORDER BY u.prenom ASC, u.nom ASC
       LIMIT 150`
    );

    const members = (membersRes.rows || []).map((r: any) => ({
      id: String(r.id),
      nom: r.nom || "",
      prenom: r.prenom || "",
      nomComplet: `${r.prenom || ""} ${r.nom || ""}`.trim(),
      sexe: r.sexe === "femme" ? "femme" : "homme",
      email: r.email || "",
      telephone: r.telephone || "",
      role: r.role || "member",
      affiliation: r.affiliation || "Hounvi",
      gradeId: r.grade_id || "aucun",
      gradeNom: r.grade_nom || "Aucun",
      ligneeNom: r.lignee_nom || "Lignée Mantinkpon ò",
      templeNom: r.temple_nom || "Temple rattaché",
      maitreId: r.maitre_id || null,
      statutValidation: r.statut_validation || "valide",
      photoUrl: resolveUserPhoto(r.photo_url, r.sexe || "homme"),
      responsibilities: Array.isArray(r.temple_responsibilities) ? r.temple_responsibilities : [],
      delegatedPermissions: Array.isArray(r.delegated_permissions) ? r.delegated_permissions : [],
      delegatedByHeadId: r.delegated_by_head_id || null,
      createdAt: r.created_at,
    }));

    const heads = (headsRes.rows || []).map((h: any) => ({
      id: String(h.id),
      nomComplet: `${h.prenom || ""} ${h.nom || ""}`.trim(),
      grade: h.grade_nom || "Hounnon",
    }));

    return NextResponse.json(
      { success: true, members, heads },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } }
    );
  } catch (error: any) {
    console.error("Erreur GET /api/administration:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de charger les membres." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json({ success: false, error: "Origine non autorisée." }, { status: 403 });
    }
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "admin_temple_patch", 30, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session || !isValidUuid(session.id)) {
      return NextResponse.json({ success: false, error: "Connexion requise." }, { status: 401 });
    }
    if (session.role !== "lineage_admin" && session.role !== "master_admin") {
      return NextResponse.json({ success: false, error: "Accès réservé aux responsables de temple ou lignée." }, { status: 403 });
    }
    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: false, error: "Base de données indisponible." }, { status: 503 });
    }

    await ensureAuthColumns();
    await ensureDelegationColumns();

    const body = await request.json();
    const memberId = String(body.memberId || "");
    if (!isValidUuid(memberId) || memberId === session.id) {
      return NextResponse.json({ success: false, error: "Membre invalide." }, { status: 400 });
    }

    // Vérifier que ce membre appartient bien à la communauté de cette tête (sauf master_admin)
    if (session.role !== "master_admin") {
      const checkRes = await queryNeon(
        `WITH RECURSIVE sub AS (
           SELECT id FROM utilisateurs WHERE maitre_id = $1 OR pere_direct_id = $1
           UNION
           SELECT u.id FROM utilisateurs u INNER JOIN sub s ON u.maitre_id = s.id OR u.pere_direct_id = s.id
         )
         SELECT id FROM utilisateurs
         WHERE id = $2 AND (
           id IN (SELECT id FROM sub)
           OR (temple_id IS NOT NULL AND temple_id = (SELECT temple_id FROM utilisateurs WHERE id = $1 LIMIT 1))
         )
         LIMIT 1`,
        [session.id, memberId]
      );
      if (checkRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: "Ce membre n'appartient pas à votre communauté." }, { status: 403 });
      }
    }

    const action = String(body.action || "update_member");

    // Retirer un membre de la communauté
    if (action === "remove_from_community") {
      await queryNeon(
        `UPDATE utilisateurs
         SET lignee_id = NULL,
             temple_id = NULL,
             maitre_id = NULL,
             pere_direct_id = NULL,
             affiliation = NULL,
             temple_responsibilities = '[]'::jsonb,
             delegated_permissions = '[]'::jsonb,
             delegated_by_head_id = NULL,
             role = CASE WHEN role = 'master_admin' THEN 'master_admin' ELSE 'visitor' END,
             type_compte = CASE WHEN role = 'master_admin' THEN type_compte ELSE 'visiteur' END
         WHERE id = $1`,
        [memberId]
      );
      return NextResponse.json({
        success: true,
        message: "Le membre a été retiré de votre communauté et ses droits délégués ont été révoqués.",
      });
    }

    const gradeId = body.gradeId && VALID_GRADE_IDS.has(String(body.gradeId)) ? String(body.gradeId) : null;
    const affiliation = ["Hounvi", "Assi", "Vidjidji", "Tete", "Fondateur"].includes(String(body.affiliation || ""))
      ? String(body.affiliation)
      : null;
    const newMaitreId =
      body.maitreId && isValidUuid(String(body.maitreId)) && String(body.maitreId) !== memberId
        ? String(body.maitreId)
        : null;
    const statutValidation = ["valide", "en_attente"].includes(String(body.statutValidation || ""))
      ? String(body.statutValidation)
      : null;

    const responsibilities: string[] = Array.isArray(body.responsibilities)
      ? body.responsibilities
          .map((r: any) => String(r).trim())
          .filter((r: string) => VALID_RESPONSIBILITIES.has(r))
      : [];

    const delegatedPermissions: string[] = Array.isArray(body.delegatedPermissions)
      ? body.delegatedPermissions
          .map((p: any) => String(p).trim())
          .filter((p: string) => VALID_DELEGATED_PERMISSION_IDS.has(p))
      : [];

    await queryNeon(
      `UPDATE utilisateurs
       SET grade_id = CASE WHEN $1 = 'aucun' THEN NULL WHEN $1 IS NOT NULL THEN $1 ELSE grade_id END,
           affiliation = COALESCE($2, affiliation),
           maitre_id = COALESCE($3, maitre_id),
           pere_direct_id = COALESCE($3, pere_direct_id),
           statut_validation = COALESCE($4, statut_validation),
           temple_responsibilities = $5::jsonb,
           delegated_permissions = $6::jsonb,
           delegated_by_head_id = CASE WHEN jsonb_array_length($6::jsonb) > 0 THEN $7 ELSE NULL END
       WHERE id = $8`,
      [
        gradeId,
        affiliation,
        newMaitreId,
        statutValidation,
        JSON.stringify(responsibilities),
        JSON.stringify(delegatedPermissions),
        session.id,
        memberId,
      ]
    );

    if (delegatedPermissions.length > 0 || responsibilities.length > 0) {
      await dispatchSiteNotification({
        targetUserId: memberId,
        type: "delegation",
        title: "Mise à jour de vos responsabilités & droits",
        body: `${session.prenom} ${session.nom} a mis à jour vos responsabilités (${responsibilities.join(", ") || "Membre"}) et droits de gestion.`,
        targetTab: "outils",
        url: "/?tab=outils",
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      message: "Fiche membre, responsabilités et droits délégués enregistrés avec succès.",
    });
  } catch (error: any) {
    console.error("Erreur PATCH /api/administration:", error?.message || error);
    return NextResponse.json({ success: false, error: "Impossible de mettre à jour ce membre." }, { status: 500 });
  }
}
