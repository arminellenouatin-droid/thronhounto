import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import {
  ensureAuthColumns,
  setSessionCookie,
  SessionUser,
  UserRole,
  verifyPassword,
  verifySameOrigin,
} from "@/lib/auth";
import { resolveUserPhoto } from "@/lib/avatar";

const ALLOWED_ROLES: Set<string> = new Set([
  "master_admin",
  "lineage_admin",
  "seller",
  "visitor",
  "member",
]);

export async function POST(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: "Origine de requête non autorisée." },
        { status: 403 }
      );
    }

    // 1. Protection anti force-brute (10 tentatives / 15 min par IP)
    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "auth_login", 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Trop de tentatives de connexion. Patientez ${rate.retryAfterSeconds} seconde(s).`,
        },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const body = await request.json();
    const rawIdentifier = String(body.identifier || body.email || body.phone || "").trim();
    const password = String(body.password || "");

    if (!rawIdentifier || !password) {
      return NextResponse.json(
        { success: false, error: "Identifiant et mot de passe requis." },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured) {
      return NextResponse.json(
        {
          success: false,
          error: "Le service d'authentification base de données n'est pas configuré.",
        },
        { status: 503 }
      );
    }

    await ensureAuthColumns();

    const normalizedEmail = rawIdentifier.toLowerCase();
    const normalizedPhone = rawIdentifier.replace(/\s+/g, "");

    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE`).catch(() => {});
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS banned_reason TEXT`).catch(() => {});

    const res = await queryNeon(
      `SELECT u.id, u.nom, u.prenom, u.sexe, u.email, u.telephone, u.password_hash, u.role, u.type_compte,
              u.affiliation, u.grade_id, u.lignee_id, u.temple_id, u.wallet_solde_fcfa, u.photo_url, u.statut_validation,
              u.is_banned, u.banned_reason,
              g.nom AS grade_nom,
              l.nom AS lignee_nom,
              t.nom AS temple_nom
       FROM utilisateurs u
       LEFT JOIN grades g ON g.id = u.grade_id
       LEFT JOIN lignees l ON l.id = u.lignee_id
       LEFT JOIN temples t ON t.id = u.temple_id
       WHERE LOWER(u.email) = $1 OR REPLACE(u.telephone, ' ', '') = $2
       LIMIT 1`,
      [normalizedEmail, normalizedPhone]
    );

    const dbUser = res.rows[0];

    // Message générique unique pour empêcher l'énumération de comptes
    if (!dbUser || !dbUser.password_hash || !verifyPassword(password, dbUser.password_hash)) {
      return NextResponse.json(
        { success: false, error: "Identifiants invalides." },
        { status: 401 }
      );
    }

    if (dbUser.is_banned) {
      return NextResponse.json(
        {
          success: false,
          error: dbUser.banned_reason
            ? `Ce compte est suspendu : ${dbUser.banned_reason}`
            : "Ce compte a été suspendu par l'administration du SaaS.",
        },
        { status: 403 }
      );
    }

    const resolvedRole: UserRole = ALLOWED_ROLES.has(dbUser.role)
      ? (dbUser.role as UserRole)
      : dbUser.type_compte === "hounto"
        ? "lineage_admin"
        : dbUser.type_compte === "membre_lignee"
          ? "member"
          : "visitor";

    const resolvedGrade =
      dbUser.grade_nom || dbUser.grade_id || (resolvedRole === "visitor" ? "Agbilinon" : "Hounvi");
    const resolvedLignee =
      dbUser.lignee_nom || (resolvedRole === "visitor" ? "Aucune" : "Mantinkpon ò");
    const resolvedTemple =
      dbUser.temple_nom || (resolvedRole === "visitor" ? "Aucun" : "Temple Alafia");

    const sessionUser: SessionUser = {
      id: String(dbUser.id),
      role: resolvedRole,
      nom: dbUser.nom || "Utilisateur",
      prenom: dbUser.prenom || "",
      titreSpirituel:
        resolvedRole === "master_admin"
          ? dbUser.temple_id
            ? `${resolvedGrade} • Super-Admin SaaS & Responsable de Temple`
            : "Super-Admin Suprême"
          : resolvedRole === "lineage_admin"
            ? `${resolvedGrade} • Responsable de Branche`
            : resolvedRole === "seller"
              ? "Dignitaire Vendeur"
              : resolvedRole === "member"
                ? "Fidèle Initié"
                : "Visiteur / Curieux",
      grade: resolvedGrade,
      affiliation: dbUser.affiliation || (resolvedRole === "visitor" ? "Non-affilié" : "Membre"),
      lignee: resolvedLignee,
      courant: "Thron Kpéto Déka Alafia",
      temple: resolvedTemple,
      walletBalance: Number(dbUser.wallet_solde_fcfa) || 0,
      isMemberOfLignee: resolvedRole !== "visitor",
      photoUrl: resolveUserPhoto(dbUser.photo_url, dbUser.sexe),
      email: dbUser.email || "",
      telephone: dbUser.telephone || "",
    };

    const response = NextResponse.json({
      success: true,
      user: sessionUser,
    });

    setSessionCookie(response, sessionUser);
    return response;
  } catch (error: any) {
    console.error("Erreur /api/auth/login:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Erreur lors de la connexion." },
      { status: 500 }
    );
  }
}
