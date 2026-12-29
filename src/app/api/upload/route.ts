import { NextResponse } from "next/server";
import { isR2Configured, getPresignedUploadUrl, uploadBufferToR2 } from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getServerSession, verifySameOrigin } from "@/lib/auth";

export const dynamic = "force-dynamic";

// Dossiers de destination autorisés dans le bucket
const ALLOWED_FOLDERS = new Set([
  "uploads",
  "stories",
  "medias",
  "avatars",
  "ceremonies",
  "documents",
]);

// Types MIME autorisés et taille maximale en octets
const MIME_SIZE_LIMITS: Record<string, number> = {
  // Images (max 10 Mo)
  "image/jpeg": 10 * 1024 * 1024,
  "image/png": 10 * 1024 * 1024,
  "image/webp": 10 * 1024 * 1024,
  "image/gif": 10 * 1024 * 1024,
  // Vidéos (max 500 Mo via envoi direct présigné Cloudflare R2)
  "video/mp4": 500 * 1024 * 1024,
  "video/webm": 500 * 1024 * 1024,
  "video/quicktime": 500 * 1024 * 1024,
  "video/x-m4v": 500 * 1024 * 1024,
  "video/3gpp": 500 * 1024 * 1024,
  "video/x-matroska": 500 * 1024 * 1024,
  "video/ogg": 500 * 1024 * 1024,
  // Audios (max 25 Mo)
  "audio/mpeg": 25 * 1024 * 1024,
  "audio/mp3": 25 * 1024 * 1024,
  "audio/mp4": 25 * 1024 * 1024,
  "audio/x-m4a": 25 * 1024 * 1024,
  "audio/aac": 25 * 1024 * 1024,
  "audio/wav": 25 * 1024 * 1024,
  "audio/x-wav": 25 * 1024 * 1024,
  "audio/ogg": 25 * 1024 * 1024,
  "audio/m4a": 25 * 1024 * 1024,
  "audio/webm": 25 * 1024 * 1024,
  // Documents (max 15 Mo)
  "application/pdf": 15 * 1024 * 1024,
};

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  m4v: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
  mkv: "video/x-matroska",
  "3gp": "video/3gpp",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  wav: "audio/wav",
  ogg: "audio/ogg",
  pdf: "application/pdf",
};

function resolveAllowedMime(rawMime: string | undefined, filename: string): string {
  const clean = String(rawMime || "").toLowerCase().split(";")[0].trim();
  if (clean === "image/jpg") return "image/jpeg";
  if (MIME_SIZE_LIMITS[clean]) return clean;
  const ext = String(filename || "").split(".").pop()?.toLowerCase() || "";
  if (ext && EXT_TO_MIME[ext]) return EXT_TO_MIME[ext];
  return clean || "application/octet-stream";
}

export async function POST(request: Request) {
  try {
    // 0. Protection CSRF (vérification Same-Origin)
    if (!verifySameOrigin(request)) {
      return NextResponse.json(
        { success: false, error: "Origine de requête non autorisée." },
        { status: 403 }
      );
    }

    // 1. Contrôle du débit (Rate Limiting : max 20 requêtes par minute par IP)
    const clientIp = getClientIp(request);
    const rateCheck = checkRateLimit(clientIp, "upload", 20, 60 * 1000);
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: `Limite de requêtes atteinte. Veuillez patienter ${rateCheck.retryAfterSeconds} seconde(s).`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    // 2. R-SEC-01 & R-SEC-03 : Authentification obligatoire pour téléverser sur R2
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json(
        { success: false, error: "Vous devez être connecté pour téléverser un fichier." },
        { status: 401 }
      );
    }

    if (!isR2Configured) {
      return NextResponse.json(
        {
          success: false,
          error: "Le stockage Cloudflare R2 n'est pas configuré sur le serveur.",
        },
        { status: 503 }
      );
    }

    const safeOwner = session.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const reqContentType = request.headers.get("content-type") || "";

    // MODE A : Téléversement direct multipart/form-data vers Cloudflare R2 côté serveur
    if (reqContentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const rawFolder = String(formData.get("folder") || "uploads").toLowerCase().trim();

      if (!(file instanceof File)) {
        return NextResponse.json(
          { success: false, error: "Aucun fichier reçu." },
          { status: 400 }
        );
      }

      if (!ALLOWED_FOLDERS.has(rawFolder)) {
        return NextResponse.json(
          { success: false, error: "Dossier de destination non autorisé." },
          { status: 400 }
        );
      }

      const mime = resolveAllowedMime(file.type, file.name);
      const maxBytes = MIME_SIZE_LIMITS[mime];
      if (!maxBytes) {
        return NextResponse.json(
          { success: false, error: "Type de fichier non autorisé." },
          { status: 400 }
        );
      }

      if (file.size <= 0 || file.size > maxBytes) {
        return NextResponse.json(
          {
            success: false,
            error: `Taille de fichier invalide (max ${Math.round(maxBytes / (1024 * 1024))} Mo).`,
          },
          { status: 400 }
        );
      }

      const sanitizedFilename = file.name.slice(0, 100).replace(/[^a-zA-Z0-9.-]/g, "_");
      const uniqueKey = `${rawFolder}/${safeOwner}/${Date.now()}_${sanitizedFilename}`;
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const uploaded = await uploadBufferToR2(uniqueKey, buffer, mime);
      return NextResponse.json({
        success: true,
        storage: "r2",
        key: uploaded.key,
        fileUrl: uploaded.fileUrl,
      });
    }

    // MODE B : Génération d'une URL présignée JSON (PUT direct vers R2)
    const body = await request.json();
    const { filename, contentType, folder = "uploads", fileSize } = body;

    if (!filename || !contentType) {
      return NextResponse.json(
        { success: false, error: "Nom de fichier et type MIME requis." },
        { status: 400 }
      );
    }

    const safeFolder = String(folder).toLowerCase().trim();
    if (!ALLOWED_FOLDERS.has(safeFolder)) {
      return NextResponse.json(
        { success: false, error: "Dossier de destination non autorisé." },
        { status: 400 }
      );
    }

    const resolvedMime = resolveAllowedMime(String(contentType), String(filename));
    const maxBytes = MIME_SIZE_LIMITS[resolvedMime];
    if (!maxBytes) {
      return NextResponse.json(
        { success: false, error: "Type de fichier non autorisé." },
        { status: 400 }
      );
    }

    let validatedSize: number | undefined;
    if (fileSize !== undefined) {
      const parsedSize = Number(fileSize);
      if (!Number.isFinite(parsedSize) || parsedSize <= 0 || parsedSize > maxBytes) {
        return NextResponse.json(
          {
            success: false,
            error: `Taille de fichier invalide (max ${Math.round(maxBytes / (1024 * 1024))} Mo).`,
          },
          { status: 400 }
        );
      }
      validatedSize = Math.floor(parsedSize);
    }

    const sanitizedFilename = String(filename)
      .slice(0, 100)
      .replace(/[^a-zA-Z0-9.-]/g, "_");

    const uniqueKey = `${safeFolder}/${safeOwner}/${Date.now()}_${sanitizedFilename}`;

    const { uploadUrl, fileUrl } = await getPresignedUploadUrl(
      uniqueKey,
      resolvedMime,
      900,
      validatedSize
    );

    return NextResponse.json({
      success: true,
      storage: "r2",
      key: uniqueKey,
      contentType: resolvedMime,
      uploadUrl,
      fileUrl,
    });
  } catch (error: any) {
    console.error("Erreur API Upload R2:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Erreur lors du téléversement vers Cloudflare R2." },
      { status: 500 }
    );
  }
}
