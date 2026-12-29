export type R2Folder =
  | "uploads"
  | "stories"
  | "medias"
  | "avatars"
  | "ceremonies"
  | "documents";

export type UploadProgressCallback = (percent: number) => void;

function xhrUpload(
  url: string,
  method: "PUT" | "POST",
  body: File | FormData,
  headers: Record<string, string>,
  onProgress?: UploadProgressCallback
): Promise<{ status: number; responseText: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(method, url, true);

    for (const [k, v] of Object.entries(headers)) {
      xhr.setRequestHeader(k, v);
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(99, Math.max(1, Math.round((event.loaded / event.total) * 100)));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
      }
      resolve({ status: xhr.status, responseText: xhr.responseText || "" });
    };

    xhr.onerror = () => reject(new Error("Erreur réseau pendant le téléversement."));
    xhr.onabort = () => reject(new Error("Téléversement annulé."));
    xhr.send(body);
  });
}

/**
 * Téléverse 100 % des fichiers (images, vidéos jusqu'à 100 Mo, audios, PDF)
 * directement vers Cloudflare R2 avec suivi de progression réel (0 % -> 100 %).
 */
export async function uploadFileToR2(
  file: File,
  folder: R2Folder = "uploads",
  onProgress?: UploadProgressCallback
): Promise<{ fileUrl: string; key: string; storage: "r2" }> {
  const contentType = file.type || "application/octet-stream";
  onProgress?.(2);

  // Étape 1 : Obtenir une URL présignée PUT Cloudflare R2 (< 1 Ko)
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

  onProgress?.(5);

  // Étape 2 : Envoi direct PUT vers Cloudflare R2 avec progression réelle 5 % -> 100 %
  const uploadContentType = String(presignData.contentType || contentType);
  try {
    const putResult = await xhrUpload(
      presignData.uploadUrl,
      "PUT",
      file,
      { "Content-Type": uploadContentType },
      (pct) => onProgress?.(Math.max(5, pct))
    );
    if (putResult.status >= 200 && putResult.status < 300) {
      onProgress?.(100);
      return {
        fileUrl: String(presignData.fileUrl),
        key: String(presignData.key || ""),
        storage: "r2",
      };
    }
  } catch {
    // Fallback serveur ci-dessous pour les fichiers <= 4 Mo
  }

  // Étape 3 : Relais serveur -> R2 pour fichiers <= 4 Mo
  if (file.size <= 4 * 1024 * 1024) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", folder);

    const serverResult = await xhrUpload("/api/upload", "POST", formData, {}, onProgress);
    let serverData: any = {};
    try {
      serverData = JSON.parse(serverResult.responseText || "{}");
    } catch {
      serverData = {};
    }
    if (serverResult.status >= 200 && serverResult.status < 300 && serverData?.success && serverData?.fileUrl) {
      onProgress?.(100);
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
