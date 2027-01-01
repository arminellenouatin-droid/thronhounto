import crypto from "crypto";

/**
 * Feature flags de la messagerie Atinsa (permet d'activer/désactiver chaque module sans refonte)
 */
export const MESSAGING_FEATURE_FLAGS = {
  calls: true,
  screenShare: true,
  statuses: true,
  communities: true,
  ephemeralMessages: true,
  voiceWaveform: true,
} as const;

const ENC_PREFIX = "enc:v1:";

function getEncryptionKey(): Buffer {
  const secret =
    process.env.SESSION_SECRET ||
    process.env.DATABASE_URL ||
    "thron-hounto-fallback-dev-key-change-in-prod";
  return crypto.createHash("sha256").update(`atinsa-msg-v1:${secret}`).digest();
}

/**
 * Chiffre un message texte au repos avec AES-256-GCM (authentifié).
 */
export function encryptMessageText(plain: string): string {
  if (!plain) return "";
  try {
    const key = getEncryptionKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${ENC_PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
  } catch {
    return plain;
  }
}

/**
 * Déchiffre un message texte (compatible avec les anciens messages stockés en clair).
 */
export function decryptMessageText(stored: string | null | undefined): string {
  if (!stored) return "";
  if (!stored.startsWith(ENC_PREFIX)) return stored;
  try {
    const parts = stored.slice(ENC_PREFIX.length).split(":");
    if (parts.length !== 3) return stored;
    const [ivB64, tagB64, dataB64] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64"));
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "[Message chiffré]";
  }
}
