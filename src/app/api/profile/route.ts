import { NextResponse } from "next/server";
import {
  getServerSession,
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
    const titreSpirituel = String(body.titreSpirituel ?? session.titreSpirituel).trim().slice(0, 120);
    const rawPhoto = typeof body.photoUrl === "string" ? body.photoUrl.trim() : session.photoUrl;

    // Autoriser uniquement les URL https:// ou data:image/ raisonnables
    const safePhoto =
      rawPhoto.startsWith("https://") ||
      rawPhoto.startsWith("/images/") ||
      (rawPhoto.startsWith("data:image/") && rawPhoto.length < 1_500_000)
        ? rawPhoto
        : session.photoUrl;

    if (!nom || !prenom) {
      return NextResponse.json(
        { success: false, error: "Nom et prénom obligatoires." },
        { status: 400 }
      );
    }

    if (isDatabaseConfigured && isValidUuid(session.id)) {
      await queryNeon(
        `UPDATE utilisateurs
         SET nom = $1, prenom = $2, telephone = $3, photo_url = $4
         WHERE id = $5`,
        [nom, prenom, telephone || null, safePhoto, session.id]
      );
    }

    const updatedUser: SessionUser = {
      ...session,
      nom,
      prenom,
      telephone,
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
