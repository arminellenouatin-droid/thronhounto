import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  ensureAuthColumns,
  getServerSession,
  hashPassword,
  isValidUuid,
  setSessionCookie,
  SessionUser,
  UserRole,
  verifySameOrigin,
} from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";
import { dispatchSiteNotification } from "@/lib/pushDispatcher";
import { FEMALE_GRADES_ORDERED, MALE_GRADES_ORDERED } from "@/lib/gradesHierarchy";

const VALID_GRADE_IDS = new Set([
  "aucun",
  ...MALE_GRADES_ORDERED.map((g) => g.id),
  ...FEMALE_GRADES_ORDERED.map((g) => g.id),
  "f_hounonsi",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: "Origine de requête non autorisée." },
        { status: 403 }
      );
    }

    // 1. Rate limiting strict sur l'inscription (10 req / 15 min par IP)
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "auth_register", 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Trop de tentatives d'inscription. Veuillez réessayer dans ${rate.retryAfterSeconds} seconde(s).`,
        },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const existingSession = await getServerSession().catch(() => null);
    const nom = String(body.nom || existingSession?.nom || "").trim().slice(0, 100);
    const prenom = String(body.prenom || existingSession?.prenom || "").trim().slice(0, 100);
    const email = String(body.email || existingSession?.email || "").trim().toLowerCase().slice(0, 150);
    const telephone = String(body.phone || body.telephone || existingSession?.telephone || "").trim().slice(0, 50);
    const password = String(body.password || "");
    const sexe = body.sexe === "femme" ? "femme" : "homme";
    const accountType = String(body.accountType || "visiteur");

    const isSelfUpgrade = Boolean(
      existingSession &&
        existingSession.email &&
        existingSession.email.trim().toLowerCase() === email
    );

    // 2. Validation des entrées à la frontière
    if (!nom || !prenom) {
      return NextResponse.json(
        { success: false, error: "Le nom et le prénom sont obligatoires." },
        { status: 400 }
      );
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json(
        { success: false, error: "Adresse email invalide." },
        { status: 400 }
      );
    }
    if (!telephone || telephone.length < 6) {
      return NextResponse.json(
        { success: false, error: "Numéro de téléphone invalide." },
        { status: 400 }
      );
    }
    if (!isSelfUpgrade && (password.length < 8 || password.length > 128)) {
      return NextResponse.json(
        { success: false, error: "Le mot de passe doit contenir entre 8 et 128 caractères." },
        { status: 400 }
      );
    }
    if (isSelfUpgrade && password.length > 0 && (password.length < 8 || password.length > 128)) {
      return NextResponse.json(
        { success: false, error: "Le mot de passe doit contenir entre 8 et 128 caractères." },
        { status: 400 }
      );
    }

    // 3. Le serveur décide strictement du rôle et du type de compte (jamais master_admin)
    let serverRole: UserRole = existingSession?.role === "master_admin" ? "master_admin" : "visitor";
    let dbTypeCompte: "visiteur" | "membre_lignee" | "hounto" = "visiteur";
    let statutValidation: "valide" | "en_attente" = "valide";

    if (accountType === "membre_lignee" || accountType === "hounvi") {
      if (serverRole !== "master_admin") serverRole = "member";
      dbTypeCompte = "membre_lignee";
      statutValidation = "en_attente";
    } else if (accountType === "chef_lignee") {
      if (serverRole !== "master_admin") serverRole = "lineage_admin";
      dbTypeCompte = "hounto";
      statutValidation = "en_attente";
    }

    const passwordHash = password.length >= 8 ? hashPassword(password) : null;
    const gradeLabel = String(body.grade || (serverRole === "visitor" ? "Agbilinon" : "Atinkindouvi")).slice(0, 80);
    const affiliationLabel = String(body.affiliation || (serverRole === "visitor" ? "Non-affilié" : "Hounvi")).slice(0, 50);
    const ligneeLabel = String(body.lignee || (serverRole === "visitor" ? "Aucune" : "Mantinkpon ò")).slice(0, 120);
    const courantLabel = String(body.courant || "Thron Kpéto Déka Alafia").slice(0, 120);
    const templeId = body.templeId ? String(body.templeId).trim().slice(0, 100) : null;
    const templeNom = String(body.templeNom || (serverRole === "visitor" ? "Aucun" : "Temple Alafia")).slice(0, 200);

    let createdUserId = `usr-${Date.now()}`;

    if (isDatabaseConfigured) {
      await ensureAuthColumns();
      await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS family_links JSONB DEFAULT '[]'::jsonb`).catch(() => {});

      // Vérifier l'unicité email / téléphone (sauf si l'utilisateur déjà connecté via Google finalise son rattachement)
      if (isSelfUpgrade && existingSession && isValidUuid(existingSession.id)) {
        const conflictPhone = await queryNeon(
          "SELECT id FROM utilisateurs WHERE telephone = $1 AND id <> $2 LIMIT 1",
          [telephone, existingSession.id]
        );
        if (conflictPhone.rows.length > 0) {
          return NextResponse.json(
            { success: false, error: "Ce numéro de téléphone est déjà associé à un autre compte." },
            { status: 409 }
          );
        }
      } else {
        const existing = await queryNeon(
          "SELECT id FROM utilisateurs WHERE LOWER(email) = $1 OR telephone = $2 LIMIT 1",
          [email, telephone]
        );
        if (existing.rows.length > 0) {
          return NextResponse.json(
            { success: false, error: "Un compte existe déjà avec cet email ou ce numéro de téléphone." },
            { status: 409 }
          );
        }
      }

      const rawFamilyLinks: string[] = Array.isArray(body.familyLinks)
        ? body.familyLinks.map((x: any) => String(x).slice(0, 40)).slice(0, 10)
        : [];
      const hasAssiLink = rawFamilyLinks.includes("Assi");
      const hasViLink = rawFamilyLinks.includes("Vi");

      const dbAffiliation = hasAssiLink
        ? "Assi"
        : hasViLink
        ? "Vidjidji"
        : ["Hounvi", "Assi", "Vidjidji", "Fondateur", "Tete"].includes(affiliationLabel)
        ? affiliationLabel
        : serverRole === "visitor"
        ? null
        : "Hounvi";

      const requestedGradeId = VALID_GRADE_IDS.has(String(body.gradeId || ""))
        ? String(body.gradeId)
        : hasAssiLink
        ? "f_hounonsi"
        : sexe === "femme"
        ? "f_hounvi"
        : "h_hounvi";

      const dbLigneeId = serverRole === "visitor" ? null : "mantinkpon-o";

      // Résoudre le maitre_id (tête de branche) : soit targetHeadId explicite, soit responsable du temple sélectionné
      let resolvedMaitreId: string | null = null;
      if (body.targetHeadId && typeof body.targetHeadId === "string" && /^[0-9a-f-]{36}$/i.test(body.targetHeadId)) {
        resolvedMaitreId = body.targetHeadId;
      } else if (templeId && serverRole !== "visitor") {
        const masterRes = await queryNeon(
          `SELECT u.id
           FROM utilisateurs u
           LEFT JOIN temples t ON t.id = $1
           WHERE (u.temple_id = $1 AND u.role IN ('lineage_admin', 'master_admin'))
              OR (
                t.responsable_nom IS NOT NULL
                AND u.role IN ('lineage_admin', 'master_admin')
                AND LENGTH(TRIM(u.nom)) >= 4
                AND LOWER(t.responsable_nom) LIKE '%' || LOWER(TRIM(u.nom)) || '%'
              )
           ORDER BY (u.temple_id = $1) DESC, u.created_at ASC
           LIMIT 1`,
          [templeId]
        );
        if (masterRes.rows[0]?.id) {
          resolvedMaitreId = masterRes.rows[0].id;
        }
      }

      // Si Chef de Lignée / Temple crée un nouveau temple
      let finalTempleId: string | null = templeId;
      if (serverRole === "lineage_admin" && body.nomTemplePrincipal) {
        const newTId = `temple-${Date.now()}-${nom.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14)}`;
        await queryNeon(
          `INSERT INTO temples (id, nom, lignee_id, responsable_nom, grade_responsable, branche_parente_nom, pays, departement, commune, arrondissement, quartier, lien_localisation)
           VALUES ($1, $2, 'mantinkpon-o', $3, $4, $5, $6, $7, $8, $9, $10, $11)
           ON CONFLICT (id) DO NOTHING`,
          [
            newTId,
            String(body.nomTemplePrincipal).trim().slice(0, 180),
            `${prenom} ${nom}`,
            requestedGradeId,
            String(body.targetHeadNom || ligneeLabel).slice(0, 150),
            String(body.templePays || "Bénin").slice(0, 100),
            String(body.templeDepartement || "").slice(0, 100) || null,
            String(body.templeCommune || "").slice(0, 100) || null,
            String(body.templeArrondissement || "").slice(0, 100) || null,
            String(body.templeQuartier || "").slice(0, 150) || null,
            String(body.templeLienLocalisation || "").slice(0, 300) || null,
          ]
        ).catch(() => {});
        finalTempleId = newTId;
      }

      if (isSelfUpgrade && existingSession && isValidUuid(existingSession.id)) {
        // Mise à jour du compte Google/existant pour le rattacher au temple / à la lignée
        const updated = await queryNeon(
          `UPDATE utilisateurs
           SET nom = $1,
               prenom = $2,
               telephone = $3,
               password_hash = COALESCE($4, password_hash),
               role = $5,
               type_compte = $6,
               lignee_id = $7,
               temple_id = $8,
               affiliation = $9,
               grade_id = $10,
               family_links = $11::jsonb,
               sexe = $12,
               maitre_id = $13,
               pere_direct_id = $13,
               statut_validation = $14
           WHERE id = $15
           RETURNING id`,
          [
            nom,
            prenom,
            telephone,
            passwordHash,
            serverRole,
            dbTypeCompte,
            dbLigneeId,
            finalTempleId,
            dbAffiliation,
            serverRole === "visitor" || requestedGradeId === "aucun" ? null : requestedGradeId,
            JSON.stringify(rawFamilyLinks),
            sexe,
            resolvedMaitreId,
            statutValidation,
            existingSession.id,
          ]
        );
        createdUserId = updated.rows[0]?.id || existingSession.id;
        if (finalTempleId && serverRole === "lineage_admin") {
          await queryNeon(`UPDATE temples SET responsable_user_id = $1 WHERE id = $2`, [createdUserId, finalTempleId]).catch(() => {});
        }
        if (resolvedMaitreId) {
          await dispatchSiteNotification({
            targetUserId: resolvedMaitreId,
            type: "affiliation_request",
            title: "Nouvelle inscription en attente de validation",
            body: `${prenom} ${nom} (${gradeLabel}) s'est inscrit(e) sous votre autorité. Ouvrez l'Arbre pour valider.`,
            targetTab: "lignee",
            url: "/?tab=lignee&view=tree",
          }).catch(() => {});
        }
      } else {
        const inserted = await queryNeon(
          `INSERT INTO utilisateurs
            (nom, prenom, telephone, email, password_hash, role, type_compte, lignee_id, temple_id, affiliation, grade_id, family_links, sexe, maitre_id, pere_direct_id, statut_validation, wallet_solde_fcfa)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, $14, $14, $15, 0)
           RETURNING id`,
          [
            nom,
            prenom,
            telephone,
            email,
            passwordHash,
            serverRole,
            dbTypeCompte,
            dbLigneeId,
            finalTempleId,
            dbAffiliation,
            serverRole === "visitor" || requestedGradeId === "aucun" ? null : requestedGradeId,
            JSON.stringify(rawFamilyLinks),
            sexe,
            resolvedMaitreId,
            statutValidation,
          ]
        );

        if (inserted.rows[0]?.id) {
          createdUserId = inserted.rows[0].id;
          if (finalTempleId && serverRole === "lineage_admin") {
            await queryNeon(`UPDATE temples SET responsable_user_id = $1 WHERE id = $2`, [createdUserId, finalTempleId]).catch(() => {});
          }
          if (resolvedMaitreId) {
            await dispatchSiteNotification({
              targetUserId: resolvedMaitreId,
              type: "affiliation_request",
              title: "Nouvelle inscription en attente de validation",
              body: `${prenom} ${nom} (${gradeLabel}) s'est inscrit(e) sous votre autorité. Ouvrez l'Arbre pour valider.`,
              targetTab: "lignee",
              url: "/?tab=lignee&view=tree",
            }).catch(() => {});
          }
        }
      }
    }

    const sessionUser: SessionUser = {
      id: createdUserId,
      role: serverRole,
      nom,
      prenom,
      titreSpirituel:
        serverRole === "lineage_admin"
          ? "Chef de Lignée"
          : serverRole === "member"
            ? "Fidèle Initié"
            : "Visiteur / Curieux",
      grade: gradeLabel,
      affiliation: affiliationLabel,
      lignee: ligneeLabel,
      courant: courantLabel,
      temple: templeNom,
      walletBalance: existingSession?.walletBalance ?? 0,
      isMemberOfLignee: serverRole !== "visitor",
      photoUrl: existingSession?.photoUrl || resolveUserPhoto(null, sexe),
      email,
      telephone,
    };

    const response = NextResponse.json(
      {
        success: true,
        user: sessionUser,
        statutValidation,
      },
      { status: 201 }
    );

    setSessionCookie(response, sessionUser);
    return response;
  } catch (error: any) {
    console.error("Erreur /api/auth/register:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de finaliser l'inscription pour le moment." },
      { status: 500 }
    );
  }
}
