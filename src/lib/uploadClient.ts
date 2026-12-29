export type R2Folder =
  | "uploads"
  | "stories"
  | "medias"
  | "avatars"
  | "ceremonies"
  | "documents";

/**
 * Compresse une image en JPEG base64 (max 1200px) en secours si R2 est temporairement indisponible.
 * Permet d'afficher et persister la VRAIE image de l'utilisateur sans jamais utiliser d'image de test.
 */
async function compressImageToDataUrl(file: File, maxDim = 1200, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire le fichier image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("Format image illisible."));
      };
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Téléverse un fichier (image, vidéo, audio, PDF) vers Cloudflare R2 via /api/upload.
 * Si R2 renvoie une erreur (ex: clé API R2 à renouveler), bascule proprement pour les images
 * vers une version compressée de la VRAIE image de l'utilisateur (jamais d'image factice).
 */
export async function uploadFileToR2(
  file: File,
  folder: R2Folder = "uploads"
): Promise<{ fileUrl: string; key: string; storage: "r2" | "inline_fallback" }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  try {
    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success && data?.fileUrl) {
      return {
        fileUrl: String(data.fileUrl),
        key: String(data.key || ""),
        storage: "r2",
      };
    }
  } catch {
    // fallback géré ci-dessous
  }

  // Secours propre pour les images : conserver la VRAIE image compressée de l'utilisateur
  if (file.type.startsWith("image/")) {
    const dataUrl = await compressImageToDataUrl(file);
    return {
      fileUrl: dataUrl,
      key: `${folder}/local_${Date.now()}_${file.name}`,
      storage: "inline_fallback",
    };
  }

  throw new Error(
    "Le stockage Cloudflare R2 a refusé l'envoi (renouvelez le jeton API R2 avec permission Object Read & Write)."
  );
}
