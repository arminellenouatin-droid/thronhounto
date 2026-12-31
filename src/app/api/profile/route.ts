import { NextResponse } from "next/server";
import {
  getServerSession,
  hashPassword,
  isValidUuid,
  setSessionCookie,
  SessionUser,
  verifySameOrigin,
} from "@/lib/auth";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function PATCH(request: Request) {
  try {
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: "Origine de requête non autorisée." },
        { status: 403 }
      );
    }

    const clientIp = getClientIp(request);
    const rate = checkRateLimit(clientIp, "profile_update", 20, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, error: "Trop de requêtes. Veuillez patienter." },
        { status: 429, headers: { "Retry-After": String(rate.retryAfterSeconds) } }
      );
    }

    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Authentification requise." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const nom = String(body.nom ?? session.nom).trim().slice(0, 100);
    const prenom = String(body.prenom ?? session.prenom).trim().slice(0, 100);
    const telephone = String(body.telephone ?? session.telephone).trim().slice(0, 50);
    const rawEmail = body.email !== undefined ? String(body.email).trim().toLowerCase().slice(0, 150) : (session.email || "");
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const titreSpirituel = String(body.titreSpirituel ?? session.titreSpirituel).trim().slice(0, 120);
    const rawPhoto = typeof body.photoUrl === "string" ? body.photoUrl.trim() : session.photoUrl;

    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (rawEmail && !EMAIL_REGEX.test(rawEmail)) {
      return NextResponse.json(
        { success: false, error: "Adresse email invalide." },
        { status: 400 }
      );
    }

    if (newPassword.length > 0 && (newPassword.length < 8 || newPassword.length > 128)) {
      return NextResponse.json(
        { success: false, error: "Le nouveau mot de passe doit contenir entre 8 et 128 caractères." },
        { status: 400 }
      );
    }

    // Neon ne stocke que les URLs Cloudflare R2 (https://) ou avatars statiques (/images/avatars/)
    const safePhoto =
      rawPhoto.startsWith("https://") || rawPhoto.startsWith("/images/avatars/")
        ? rawPhoto
        : session.photoUrl;

    if (!nom || !prenom) {
      return NextResponse.json(
        { success: false, error: "Nom et prénom obligatoires." },
        { status: 400 }
      );
    }

    if (isDatabaseConfigured && isValidUuid(session.id)) {
      // Vérifier l'unicité de l'email si modifié
      if (rawEmail && rawEmail !== (session.email || "").toLowerCase()) {
        const emailCheck = await queryNeon(
          `SELECT id FROM utilisateurs WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1`,
          [rawEmail, session.id]
        );
        if (emailCheck.rows.length > 0) {
          return NextResponse.json(
            { success: false, error: "Cette adresse email est déjà utilisée par un autre compte." },
            { status: 409 }
          );
        }
      }

      const nextPasswordHash = newPassword.length >= 8 ? hashPassword(newPassword) : null;
      await queryNeon(
        `UPDATE utilisateurs
         SET nom = $1,
             prenom = $2,
             telephone = $3,
             email = COALESCE(NULLIF($4, ''), email),
             photo_url = $5,
             password_hash = COALESCE($6, password_hash)
         WHERE id = $7`,
        [nom, prenom, telephone || null, rawEmail, safePhoto, nextPasswordHash, session.id]
      );
    }

    const updatedUser: SessionUser = {
      ...session,
      nom,
      prenom,
      telephone,
      email: rawEmail || session.email,
      titreSpirituel,
      photoUrl: safePhoto,
    };

    const response = NextResponse.json({
      success: true,
      user: updatedUser,
    });
    setSessionCookie(response, updatedUser);
    return response;
  } catch (error: any) {
    console.error("Erreur PATCH /api/profile:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Impossible de mettre à jour le profil." },
      { status: 500 }
    );
  }
}
