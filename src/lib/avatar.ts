export const AVATAR_HOMME = "/images/avatars/avatar-homme.svg";
export const AVATAR_FEMME = "/images/avatars/avatar-femme.svg";

export function getDefaultAvatar(sexe?: string | null): string {
  return sexe === "femme" ? AVATAR_FEMME : AVATAR_HOMME;
}

/**
 * Retourne la vraie photo de profil si l'utilisateur en a chargé une,
 * sinon un avatar sobre Homme ou Femme selon le sexe (jamais de photo Unsplash factice).
 */
export function resolveUserPhoto(photoUrl?: string | null, sexe?: string | null): string {
  const clean = (photoUrl || "").trim();
  if (!clean || clean.includes("images.unsplash.com")) {
    return getDefaultAvatar(sexe);
  }
  return clean;
}
