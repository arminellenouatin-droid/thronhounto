import { NextResponse } from "next/server";
import { isR2Configured, getPresignedUploadUrl } from "@/lib/storage";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { getServerSession, verifySameOrigin } from "@/lib/auth";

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
  // Vidéos (max 100 Mo)
  "video/mp4": 100 * 1024 * 1024,
  "video/webm": 100 * 1024 * 1024,
  "video/quicktime": 100 * 1024 * 1024,
  // Audios (max 25 Mo)
  "audio/mpeg": 25 * 1024 * 1024,
  "audio/mp3": 25 * 1024 * 1024,
  "audio/wav": 25 * 1024 * 1024,
  "audio/ogg": 25 * 1024 * 1024,
  "audio/m4a": 25 * 1024 * 1024,
  // Documents (max 15 Mo)
  "application/pdf": 15 * 1024 * 1024,
};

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

    const body = await request.json();
    const { filename, contentType, folder = "uploads", fileSize } = body;

    if (!filename || !contentType) {
      return NextResponse.json(
        { success: false, error: "Nom de fichier et type MIME requis." },
        { status: 400 }
      );
    }

    // Validation du dossier
    const safeFolder = String(folder).toLowerCase().trim();
    if (!ALLOWED_FOLDERS.has(safeFolder)) {
      return NextResponse.json(
        { success: false, error: "Dossier de destination non autorisé." },
        { status: 400 }
      );
    }

    // Validation du type MIME et de la taille maximale
    const maxBytes = MIME_SIZE_LIMITS[String(contentType)];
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

    // Clé cloisonnée par propriétaire et assainie contre toute traversée de chemin
    const safeOwner = session.id.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
    const sanitizedFilename = String(filename)
      .slice(0, 100)
      .replace(/[^a-zA-Z0-9.-]/g, "_");

    const uniqueKey = `${safeFolder}/${safeOwner}/${Date.now()}_${sanitizedFilename}`;

    if (!isR2Configured) {
      return NextResponse.json({
        success: true,
        mockMode: true,
        key: uniqueKey,
        uploadUrl: null,
        fileUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=1000&auto=format&fit=crop&q=80",
        message: "Mode simulation actif : renseignez les variables R2 pour le stockage direct.",
      });
    }

    // Génération de l'URL présignée Cloudflare R2 (expiration courte : 15 min)
    const { uploadUrl, fileUrl } = await getPresignedUploadUrl(
      uniqueKey,
      String(contentType),
      900,
      validatedSize
    );

    return NextResponse.json({
      success: true,
      key: uniqueKey,
      uploadUrl,
      fileUrl,
    });
  } catch (error: any) {
    console.error("Erreur API Upload R2:", error?.message || error);
    return NextResponse.json(
      { success: false, error: "Erreur interne lors de la préparation du téléversement." },
      { status: 500 }
    );
  }
}
