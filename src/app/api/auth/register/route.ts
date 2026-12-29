import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  ensureAuthColumns,
  hashPassword,
  setSessionCookie,
  SessionUser,
  UserRole,
  verifySameOrigin,
} from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";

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
    const nom = String(body.nom || "").trim().slice(0, 100);
    const prenom = String(body.prenom || "").trim().slice(0, 100);
    const email = String(body.email || "").trim().toLowerCase().slice(0, 150);
    const telephone = String(body.phone || body.telephone || "").trim().slice(0, 50);
    const password = String(body.password || "");
    const sexe = body.sexe === "femme" ? "femme" : "homme";
    const accountType = String(body.accountType || "visiteur");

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
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { success: false, error: "Le mot de passe doit contenir entre 8 et 128 caractères." },
        { status: 400 }
      );
    }

    // 3. Le serveur décide strictement du rôle et du type de compte (jamais master_admin)
    let serverRole: UserRole = "visitor";
    let dbTypeCompte: "visiteur" | "membre_lignee" | "hounto" = "visiteur";
    let statutValidation: "valide" | "en_attente" = "valide";

    if (accountType === "membre_lignee" || accountType === "hounvi") {
      serverRole = "member";
      dbTypeCompte = "membre_lignee";
      statutValidation = "en_attente";
    } else if (accountType === "chef_lignee") {
      serverRole = "lineage_admin";
      dbTypeCompte = "hounto";
      statutValidation = "en_attente";
    }

    const passwordHash = hashPassword(password);
    const gradeLabel = String(body.grade || (serverRole === "visitor" ? "Agbilinon" : "Atinkindouvi")).slice(0, 80);
    const affiliationLabel = String(body.affiliation || (serverRole === "visitor" ? "Non-affilié" : "Hounvi")).slice(0, 50);
    const ligneeLabel = String(body.lignee || (serverRole === "visitor" ? "Aucune" : "Mantinkpon ò")).slice(0, 120);
    const courantLabel = String(body.courant || "Thron Kpéto Déka Alafia").slice(0, 120);
    const templeId = body.templeId ? String(body.templeId).trim().slice(0, 100) : null;
    const templeNom = String(body.templeNom || (serverRole === "visitor" ? "Aucun" : "Temple Alafia")).slice(0, 200);

    let createdUserId = `usr-${Date.now()}`;

    if (isDatabaseConfigured) {
      await ensureAuthColumns();

      // Vérifier l'unicité email / téléphone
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

      const dbAffiliation = ["Hounvi", "Assi", "Vidjidji", "Fondateur", "Tete"].includes(affiliationLabel)
        ? affiliationLabel
        : null;

      const dbLigneeId = serverRole === "visitor" ? null : "mantinkpon-o";

      // Résoudre le maitre_id (tête de branche) du temple sélectionné pour le flux de validation
      let resolvedMaitreId: string | null = null;
      if (templeId && serverRole !== "visitor") {
        const masterRes = await queryNeon(
          `SELECT id FROM utilisateurs
           WHERE temple_id = $1 AND role IN ('lineage_admin', 'master_admin')
           LIMIT 1`,
          [templeId]
        );
        if (masterRes.rows[0]?.id) {
          resolvedMaitreId = masterRes.rows[0].id;
        }
      }

      const inserted = await queryNeon(
        `INSERT INTO utilisateurs
          (nom, prenom, telephone, email, password_hash, role, type_compte, lignee_id, temple_id, affiliation, sexe, maitre_id, pere_direct_id, statut_validation, wallet_solde_fcfa)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12, $13, 0)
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
          templeId,
          dbAffiliation,
          sexe,
          resolvedMaitreId,
          statutValidation,
        ]
      );

      if (inserted.rows[0]?.id) {
        createdUserId = inserted.rows[0].id;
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
      walletBalance: 0,
      isMemberOfLignee: serverRole !== "visitor",
      photoUrl: resolveUserPhoto(null, sexe),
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
