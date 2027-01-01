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
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS family_links JSONB DEFAULT '[]'::jsonb`).catch(() => {});

    // RÈGLE HIÉRARCHIQUE STRICTE (y compris pour master_admin dans son espace Temple) :
    // Seuls les membres situés STRICTEMENT EN DESSOUS de cette tête dans l'arbre généalogique sont listés.
    // Aucun supérieur ni branche parallèle ne peut apparaître ici.
    const membersRes = await queryNeon(
      `WITH RECURSIVE sub AS (
         SELECT u.id, 1 AS niveau, ARRAY[$1::uuid, u.id] AS path
         FROM utilisateurs u
         WHERE (u.maitre_id = $1::uuid OR u.pere_direct_id = $1::uuid)
           AND u.id <> $1::uuid
         UNION ALL
         SELECT u.id, s.niveau + 1, s.path || u.id
         FROM utilisateurs u
         INNER JOIN sub s ON (u.maitre_id = s.id OR u.pere_direct_id = s.id)
         WHERE NOT (u.id = ANY(s.path))
           AND s.niveau < 15
       ),
       descendants AS (
         SELECT id, MIN(niveau) AS niveau
         FROM sub
         GROUP BY id
       )
       SELECT u.id::text AS id, d.niveau, u.nom, u.prenom, u.sexe, u.email, u.telephone, u.role,
              u.affiliation, u.family_links, u.grade_id, COALESCE(g.nom, u.grade_id, 'Aucun') AS grade_nom,
              u.lignee_id, l.nom AS lignee_nom,
              u.temple_id, t.nom AS temple_nom,
              u.maitre_id::text AS maitre_id, u.statut_validation, u.photo_url,
              u.temple_responsibilities, u.delegated_permissions, u.delegated_by_head_id::text AS delegated_by_head_id,
              u.created_at
       FROM descendants d
       INNER JOIN utilisateurs u ON u.id = d.id
       LEFT JOIN grades g ON g.id = u.grade_id
       LEFT JOIN lignees l ON l.id = u.lignee_id
       LEFT JOIN temples t ON t.id = u.temple_id
       ORDER BY d.niveau ASC, u.created_at DESC
       LIMIT 500`,
      [session.id]
    );

    // Têtes disponibles pour repositionner un membre : uniquement la tête active + ses sous-têtes descendantes
    const headsRes = await queryNeon(
      `WITH RECURSIVE sub AS (
         SELECT u.id, ARRAY[$1::uuid, u.id] AS path
         FROM utilisateurs u
         WHERE (u.maitre_id = $1::uuid OR u.pere_direct_id = $1::uuid)
           AND u.id <> $1::uuid
         UNION ALL
         SELECT u.id, s.path || u.id
         FROM utilisateurs u
         INNER JOIN sub s ON (u.maitre_id = s.id OR u.pere_direct_id = s.id)
         WHERE NOT (u.id = ANY(s.path))
       )
       SELECT u.id::text AS id, u.prenom, u.nom, COALESCE(g.nom, u.grade_id, 'Hounnon') AS grade_nom
       FROM utilisateurs u
       LEFT JOIN grades g ON g.id = u.grade_id
       WHERE u.id = $1::uuid
          OR (u.id IN (SELECT id FROM sub) AND u.role IN ('lineage_admin', 'master_admin'))
       ORDER BY (u.id = $1::uuid) DESC, u.prenom ASC, u.nom ASC
       LIMIT 150`,
      [session.id]
    );

    const members = (membersRes.rows || []).map((r: any) => ({
      id: String(r.id),
      niveau: Number(r.niveau || 1),
      nom: r.nom || "",
      prenom: r.prenom || "",
      nomComplet: `${r.prenom || ""} ${r.nom || ""}`.trim(),
      sexe: r.sexe === "femme" ? "femme" : "homme",
      email: r.email || "",
      telephone: r.telephone || "",
      role: r.role || "member",
      affiliation: r.affiliation || "Hounvi",
      familyLinks: Array.isArray(r.family_links) ? r.family_links : [],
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
      {
        success: true,
        members,
        heads,
        isMasterAdmin: session.role === "master_admin",
      },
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

    // Vérifier STRICTEMENT que ce membre est en dessous de la tête active dans l'arbre (y compris pour master_admin dans son espace Temple)
    const checkRes = await queryNeon(
      `WITH RECURSIVE sub AS (
         SELECT u.id, ARRAY[$1::uuid, u.id] AS path
         FROM utilisateurs u
         WHERE (u.maitre_id = $1::uuid OR u.pere_direct_id = $1::uuid)
           AND u.id <> $1::uuid
         UNION ALL
         SELECT u.id, s.path || u.id
         FROM utilisateurs u
         INNER JOIN sub s ON (u.maitre_id = s.id OR u.pere_direct_id = s.id)
         WHERE NOT (u.id = ANY(s.path))
       )
       SELECT id FROM sub WHERE id = $2::uuid LIMIT 1`,
      [session.id, memberId]
    );
    if (checkRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Ce membre n'est pas situé en dessous de votre tête dans l'arbre généalogique." },
        { status: 403 }
      );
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

    // Vérifier que le nouveau parrain est bien la tête active ou une sous-tête en dessous d'elle
    if (newMaitreId && newMaitreId !== session.id) {
      const headCheck = await queryNeon(
        `WITH RECURSIVE sub AS (
           SELECT u.id, ARRAY[$1::uuid, u.id] AS path
           FROM utilisateurs u
           WHERE (u.maitre_id = $1::uuid OR u.pere_direct_id = $1::uuid)
             AND u.id <> $1::uuid
           UNION ALL
           SELECT u.id, s.path || u.id
           FROM utilisateurs u
           INNER JOIN sub s ON (u.maitre_id = s.id OR u.pere_direct_id = s.id)
           WHERE NOT (u.id = ANY(s.path))
         )
         SELECT id FROM sub WHERE id = $2::uuid LIMIT 1`,
        [session.id, newMaitreId]
      );
      if (headCheck.rows.length === 0) {
        return NextResponse.json(
          { success: false, error: "Impossible de rattacher un membre à une tête en dehors de votre descendance." },
          { status: 403 }
        );
      }
    }

    const familyLinks: string[] | null = Array.isArray(body.familyLinks)
      ? body.familyLinks
          .map((f: any) => String(f).trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 10)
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
           delegated_by_head_id = CASE WHEN jsonb_array_length($6::jsonb) > 0 THEN $7 ELSE NULL END,
           family_links = COALESCE($8::jsonb, family_links)
       WHERE id = $9`,
      [
        gradeId,
        affiliation,
        newMaitreId,
        statutValidation,
        JSON.stringify(responsibilities),
        JSON.stringify(delegatedPermissions),
        session.id,
        familyLinks ? JSON.stringify(familyLinks) : null,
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
