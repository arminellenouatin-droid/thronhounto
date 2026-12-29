import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  ensureAuthColumns,
  getServerSession,
  hashPassword,
  isValidUuid,
  verifySameOrigin,
} from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ALLOWED_BRANCH_GRADES = new Set([
  "h_atinkindouvi",
  "h_kpindjigan",
  "h_hounnon_do_alidji",
  "h_hounnon",
  "h_hounnongan",
  "h_hounnongangan",
  "h_hounnongan_daho",
  "h_togbe",
  "h_togbegan",
  "h_togbegagangan",
  "h_togbegan_daho",
  "f_atinkindouvi",
  "f_kpezinvi",
  "f_tassinon",
  "f_hounonsi",
  "f_konfonon",
]);

const HEAD_ELIGIBLE_GRADES = new Set([
  "h_hounnon",
  "h_hounnongan",
  "h_hounnongangan",
  "h_hounnongan_daho",
  "h_togbe",
  "h_togbegan",
  "h_togbegagangan",
  "h_togbegan_daho",
  "f_hounonsi",
  "f_konfonon",
]);

export async function GET(request: Request) {
  try {
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "genealogy_get", 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json({ success: true, nodes: [], pendingRequests: [] });
    }

    await ensureAuthColumns();
    const session = await getServerSession();

    const res = await queryNeon(
      `SELECT u.id, u.nom, u.prenom, u.sexe, u.role, u.affiliation,
              u.grade_id, g.nom AS grade_nom,
              u.lignee_id, l.nom AS lignee_nom,
              u.temple_id, t.nom AS temple_nom,
              u.maitre_id, u.pere_direct_id,
              u.photo_url, u.statut_validation, u.geolocalisation_adresse,
              u.email, u.telephone, u.created_at
       FROM utilisateurs u
       LEFT JOIN grades g ON g.id = u.grade_id
       LEFT JOIN lignees l ON l.id = u.lignee_id
       LEFT JOIN temples t ON t.id = u.temple_id
       WHERE u.lignee_id IS NOT NULL
       ORDER BY u.created_at ASC`
    );

    const rows = res.rows || [];
    const validatedNodes = rows
      .filter((r: any) => r.statut_validation === "valide")
      .map((r: any) => {
        const gradeLabel = r.grade_nom || r.grade_id || "Membre";
        const fullName =
          r.nom?.toUpperCase() === "MONSIA" && r.prenom?.toLowerCase().includes("serge")
            ? "Togbé Mintoniu bo tozé (Serge MONSIA)"
            : r.nom?.toUpperCase() === "DAVAKAN" && r.prenom?.toLowerCase().includes("quentin")
              ? "Hounnon Sèmèvo (Quentin DAVAKAN)"
              : `${r.prenom || ""} ${r.nom || ""}`.trim();

        return {
          id: String(r.id),
          nom: r.nom || "",
          prenom: r.prenom || "",
          nomComplet: fullName,
          sexe: r.sexe === "femme" ? "femme" : "homme",
          grade: gradeLabel,
          gradeId: r.grade_id || "",
          role: r.role || "member",
          affiliation: r.affiliation || "Hounvi",
          lignee: r.lignee_nom || "Lignée Mantinkpon ò",
          temple: r.temple_nom || "Temple rattaché",
          templeId: r.temple_id || null,
          localisation: r.geolocalisation_adresse || "Bénin",
          photoUrl: resolveUserPhoto(r.photo_url, r.sexe),
          maitreId: r.maitre_id ? String(r.maitre_id) : null,
          pereDirectId: r.pere_direct_id ? String(r.pere_direct_id) : null,
        };
      });

    // Demandes en attente de validation : visibles uniquement par la tête concernée (ou master_admin)
    let pendingRequests: any[] = [];
    if (session && (session.role === "lineage_admin" || session.role === "master_admin")) {
      pendingRequests = rows
        .filter((r: any) => {
          if (r.statut_validation !== "en_attente") return false;
          if (session.role === "master_admin") return true;
          return String(r.maitre_id || "") === session.id || String(r.pere_direct_id || "") === session.id;
        })
        .map((r: any) => ({
          id: String(r.id),
          nom: r.nom || "",
          prenom: r.prenom || "",
          sexe: r.sexe === "femme" ? "femme" : "homme",
          grade: r.grade_nom || r.grade_id || "Atinkindouvi",
          affiliation: r.affiliation || "Hounvi",
          temple: r.temple_nom || "Non précisé",
          photoUrl: resolveUserPhoto(r.photo_url, r.sexe),
          maitreId: r.maitre_id ? String(r.maitre_id) : null,
          createdAt: r.created_at,
        }));
    }

    return NextResponse.json({
      success: true,
      nodes: validatedNodes,
      pendingRequests,
    });
  } catch (error: any) {
    console.error("Erreur GET /api/genealogy:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de charger l'arbre généalogique." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/genealogy
 * Permet à une Tête de branche / Temple (lineage_admin / master_admin) de créer une sous-branche directement en dessous d'elle.
 */
export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: "Origine de requête non autorisée." },
        { status: 403 }
      );
    }

    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "genealogy_post", 15, 10 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de créations rapprochées. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session || !isValidUuid(session.id)) {
      return NextResponse.json(
        { success: false, error: "Connexion requise pour créer une sous-branche." },
        { status: 401 }
      );
    }

    if (session.role !== "lineage_admin" && session.role !== "master_admin") {
      return NextResponse.json(
        {
          success: false,
          error: "Seule une tête de branche ou un responsable de temple peut créer une sous-branche directement.",
        },
        { status: 403 }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json(
        { success: false, error: "Base de données non configurée." },
        { status: 503 }
      );
    }

    await ensureAuthColumns();

    const body = await request.json();
    const nom = String(body.nom || "").trim().slice(0, 100);
    const prenom = String(body.prenom || "").trim().slice(0, 100);
    const email = String(body.email || "").trim().toLowerCase().slice(0, 150);
    const telephone = String(body.telephone || "").trim().slice(0, 50);
    const password = String(body.password || "");
    const sexe = body.sexe === "femme" ? "femme" : "homme";
    const gradeId = ALLOWED_BRANCH_GRADES.has(String(body.gradeId || ""))
      ? String(body.gradeId)
      : "h_hounnon";

    const templeNom = String(body.templeNom || "").trim().slice(0, 180);
    const pays = String(body.pays || "Bénin").trim().slice(0, 100);
    const departement = String(body.departement || "").trim().slice(0, 100);
    const commune = String(body.commune || "").trim().slice(0, 100);
    const arrondissement = String(body.arrondissement || "").trim().slice(0, 100);
    const quartier = String(body.quartier || "").trim().slice(0, 150);
    const lienLocalisation = String(body.lienLocalisation || "").trim().slice(0, 300);

    if (!nom || !prenom) {
      return NextResponse.json({ success: false, error: "Nom et prénom obligatoires." }, { status: 400 });
    }
    if (!email || !EMAIL_REGEX.test(email)) {
      return NextResponse.json({ success: false, error: "Adresse email invalide." }, { status: 400 });
    }
    if (!telephone || telephone.length < 6) {
      return NextResponse.json({ success: false, error: "Numéro de téléphone invalide." }, { status: 400 });
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json(
        { success: false, error: "Le mot de passe doit contenir au moins 8 caractères." },
        { status: 400 }
      );
    }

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

    // Créer le temple associé s'il est renseigné
    let createdTempleId: string | null = null;
    const adresseComplete = [quartier, arrondissement, commune, departement, pays]
      .filter(Boolean)
      .join(", ");

    if (templeNom) {
      createdTempleId = `temple-${Date.now()}-${nom.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16)}`;
      await queryNeon(
        `INSERT INTO temples (id, nom, lignee_id, responsable_nom, grade_responsable, branche_parente_nom, pays, departement, commune, arrondissement, quartier, lien_localisation)
         VALUES ($1, $2, 'mantinkpon-o', $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          createdTempleId,
          templeNom,
          `${prenom} ${nom}`,
          gradeId,
          `${session.prenom} ${session.nom}`,
          pays,
          departement || null,
          commune || null,
          arrondissement || null,
          quartier || null,
          lienLocalisation || null,
        ]
      );
    }

    const isHead = HEAD_ELIGIBLE_GRADES.has(gradeId);
    const assignedRole = isHead ? "lineage_admin" : "member";
    const assignedTypeCompte = isHead ? "hounto" : "membre_lignee";
    const assignedAffiliation = isHead ? "Tete" : "Hounvi";
    const passwordHash = hashPassword(password);

    const inserted = await queryNeon(
      `INSERT INTO utilisateurs
        (nom, prenom, telephone, email, password_hash, role, type_compte, lignee_id, temple_id, affiliation, grade_id, sexe, maitre_id, pere_direct_id, statut_validation, geolocalisation_adresse, wallet_solde_fcfa)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'mantinkpon-o', $8, $9, $10, $11, $12, $12, 'valide', $13, 0)
       RETURNING id`,
      [
        nom,
        prenom,
        telephone,
        email,
        passwordHash,
        assignedRole,
        assignedTypeCompte,
        createdTempleId,
        assignedAffiliation,
        gradeId,
        sexe,
        session.id,
        adresseComplete || "Bénin",
      ]
    );

    return NextResponse.json(
      {
        success: true,
        id: inserted.rows[0]?.id,
        templeId: createdTempleId,
        message: `La sous-branche « ${prenom} ${nom} » a été créée et validée sous votre autorité.`,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error("Erreur POST /api/genealogy:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de créer cette sous-branche." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/genealogy
 * Permet à la tête de branche / lignée de valider ou refuser une demande d'inscription en attente sous son autorité.
 */
export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: "Origine de requête non autorisée." },
        { status: 403 }
      );
    }

    const session = await getServerSession();
    if (!session || !isValidUuid(session.id)) {
      return NextResponse.json(
        { success: false, error: "Connexion requise." },
        { status: 401 }
      );
    }

    if (session.role !== "lineage_admin" && session.role !== "master_admin") {
      return NextResponse.json(
        { success: false, error: "Seule la tête de branche ou le responsable de lignée peut valider une inscription." },
        { status: 403 }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json(
        { success: false, error: "Base de données non configurée." },
        { status: 503 }
      );
    }

    const body = await request.json();
    const targetUserId = String(body.userId || "").trim();
    const action = body.action === "reject" ? "rejete" : "valide";

    if (!isValidUuid(targetUserId)) {
      return NextResponse.json({ success: false, error: "Identifiant membre invalide." }, { status: 400 });
    }

    const targetRes = await queryNeon(
      "SELECT id, nom, prenom, maitre_id, pere_direct_id FROM utilisateurs WHERE id = $1 LIMIT 1",
      [targetUserId]
    );
    const target = targetRes.rows[0];
    if (!target) {
      return NextResponse.json({ success: false, error: "Demande introuvable." }, { status: 404 });
    }

    // Vérification stricte de propriété hiérarchique (R-SEC-01)
    const isDirectMaster =
      String(target.maitre_id || "") === session.id || String(target.pere_direct_id || "") === session.id;
    if (!isDirectMaster && session.role !== "master_admin") {
      return NextResponse.json(
        { success: false, error: "Vous ne pouvez valider que les demandes rattachées à votre propre branche." },
        { status: 403 }
      );
    }

    await queryNeon(
      "UPDATE utilisateurs SET statut_validation = $1 WHERE id = $2",
      [action, targetUserId]
    );

    return NextResponse.json({
      success: true,
      statutValidation: action,
      message:
        action === "valide"
          ? `L'inscription de ${target.prenom} ${target.nom} a été validée dans votre arbre.`
          : `La demande de ${target.prenom} ${target.nom} a été refusée.`,
    });
  } catch (error: any) {
    console.error("Erreur PATCH /api/genealogy:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de traiter cette validation." },
      { status: 500 }
    );
  }
}
