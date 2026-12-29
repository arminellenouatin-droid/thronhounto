export type R2Folder =
  | "uploads"
  | "stories"
  | "medias"
  | "avatars"
  | "ceremonies"
  | "documents";

/**
 * Téléverse 100 % des fichiers (images, vidéos jusqu'à 100 Mo, audios, PDF)
 * directement vers Cloudflare R2 :
 * 1) Demande une URL présignée PUT à /api/upload (requête JSON < 1 Ko -> jamais bloquée par la limite 4.5 Mo de Vercel)
 * 2) Envoie le fichier directement du navigateur vers le bucket Cloudflare R2 via PUT
 * 3) En secours pour les petits fichiers (<= 4 Mo), passe par /api/upload multipart côté serveur -> R2.
 * Aucun fichier n'est stocké en base64 dans Neon : Neon ne garde que l'URL R2.
 */
export async function uploadFileToR2(
  file: File,
  folder: R2Folder = "uploads"
): Promise<{ fileUrl: string; key: string; storage: "r2" }> {
  const contentType = file.type || "application/octet-stream";

  // Étape 1 : Obtenir une URL présignée PUT Cloudflare R2
  const presignRes = await fetch("/api/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name,
      contentType,
      folder,
      fileSize: file.size,
    }),
  });

  const presignData = await presignRes.json().catch(() => ({}));
  if (!presignRes.ok || !presignData?.success || !presignData?.uploadUrl || !presignData?.fileUrl) {
    throw new Error(presignData?.error || "Impossible de préparer le téléversement vers Cloudflare R2.");
  }

  // Étape 2 : Envoi direct PUT vers Cloudflare R2 (gère les vidéos jusqu'à 100 Mo)
  try {
    const putRes = await fetch(presignData.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": contentType },
      body: file,
    });
    if (putRes.ok) {
      return {
        fileUrl: String(presignData.fileUrl),
        key: String(presignData.key || ""),
        storage: "r2",
      };
    }
  } catch {
    // Si PUT direct échoue sur un petit fichier (<= 4 Mo), tenter le relais serveur -> R2
  }

  // Étape 3 : Relais serveur -> R2 uniquement pour les fichiers <= 4 Mo (limite body Vercel)
  if (file.size <= 4 * 1024 * 1024) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const serverRes = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const serverData = await serverRes.json().catch(() => ({}));
    if (serverRes.ok && serverData?.success && serverData?.fileUrl) {
      return {
        fileUrl: String(serverData.fileUrl),
        key: String(serverData.key || ""),
        storage: "r2",
      };
    }
    throw new Error(serverData?.error || "Échec du téléversement vers Cloudflare R2.");
  }

  throw new Error(
    "L'envoi direct de ce fichier volumineux vers Cloudflare R2 a échoué. Vérifiez votre connexion et réessayez."
  );
}
