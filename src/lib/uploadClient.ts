export type R2Folder =
  | "uploads"
  | "stories"
  | "medias"
  | "avatars"
  | "ceremonies"
  | "documents";

/**
 * Téléverse un fichier (image, vidéo, audio, PDF) vers Cloudflare R2 via /api/upload.
 * Retourne l'URL publique R2 stockée.
 */
export async function uploadFileToR2(
  file: File,
  folder: R2Folder = "uploads"
): Promise<{ fileUrl: string; key: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("folder", folder);

  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success || !data?.fileUrl) {
    throw new Error(data?.error || "Impossible de téléverser le fichier vers Cloudflare R2.");
  }

  return {
    fileUrl: String(data.fileUrl),
    key: String(data.key || ""),
  };
}
