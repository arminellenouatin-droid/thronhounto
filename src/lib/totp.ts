import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const ADMIN_2FA_COOKIE_NAME = "thron_admin_2fa";
export const ADMIN_2FA_TTL_SECONDS = 30 * 60; // 30 minutes d'élévation de privilèges

let ephemeralKey: Buffer | null = null;

function getMasterKey(): Buffer {
  const seed =
    process.env.SESSION_SECRET ||
    process.env.DATABASE_URL ||
    process.env.R2_SECRET_ACCESS_KEY;
  if (seed && seed.length >= 16) {
    return crypto.createHash("sha256").update(`thron-totp-aes-key:${seed}`).digest();
  }
  if (!ephemeralKey) {
    ephemeralKey = crypto.randomBytes(32);
  }
  return ephemeralKey;
}

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(encoded: string): Buffer {
  const clean = encoded.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/**
 * Génère un secret TOTP 160 bits (32 caractères Base32) conforme RFC 6238 / Google Authenticator
 */
export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function formatManualKey(secret: string): string {
  return secret.replace(/(.{4})/g, "$1 ").trim();
}

export function buildOtpAuthUri(secret: string, accountName: string, issuer = "THRON HOUNTO SaaS"): string {
  const label = encodeURIComponent(`${issuer}:${accountName}`);
  const iss = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}&issuer=${iss}&algorithm=SHA1&digits=6&period=30`;
}

function generateHotp(secretBuffer: Buffer, counter: number): string {
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac("sha1", secretBuffer).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binary % 1_000_000).padStart(6, "0");
}

/**
 * Vérifie un code Google Authenticator à 6 chiffres (fenêtre ±30s, comparaison temps constant).
 * Retourne le step temporel correspondant si valide (pour empêcher le rejeu), sinon null.
 */
export function verifyTotpCode(
  secretBase32: string,
  inputCode: string,
  lastUsedStep?: number | null
): number | null {
  const cleanCode = inputCode.replace(/\s+/g, "").trim();
  if (!/^\d{6}$/.test(cleanCode)) return null;

  const secretBuf = base32Decode(secretBase32);
  if (secretBuf.length < 10) return null;

  const currentStep = Math.floor(Date.now() / 1000 / 30);
  const inputBuf = Buffer.from(cleanCode, "utf8");

  for (const offset of [-1, 0, 1]) {
    const step = currentStep + offset;
    if (typeof lastUsedStep === "number" && step <= lastUsedStep) {
      continue;
    }
    const expected = generateHotp(secretBuf, step);
    const expectedBuf = Buffer.from(expected, "utf8");
    if (crypto.timingSafeEqual(inputBuf, expectedBuf)) {
      return step;
    }
  }
  return null;
}

/**
 * Chiffre le secret TOTP avec AES-256-GCM avant stockage en base Neon
 */
export function encryptTotpSecret(secretBase32: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getMasterKey(), iv);
  const encrypted = Buffer.concat([cipher.update(secretBase32, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptTotpSecret(payload: string): string | null {
  try {
    const parts = payload.split(".");
    if (parts.length !== 3) return null;
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const enc = Buffer.from(parts[2], "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", getMasterKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/**
 * Génère 8 codes de secours à usage unique (format XXXX-XXXX)
 */
export function generateRecoveryCodes(): string[] {
  const codes: string[] = [];
  for (let i = 0; i < 8; i++) {
    const hex = crypto.randomBytes(4).toString("hex").toUpperCase();
    codes.push(`${hex.slice(0, 4)}-${hex.slice(4, 8)}`);
  }
  return codes;
}

/**
 * Cookie signé HttpOnly dédié à l'élévation 2FA Master Admin (30 min)
 */
export function signAdmin2faToken(userId: string): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, iat: now, exp: now + ADMIN_2FA_TTL_SECONDS }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getMasterKey())
    .update(`admin2fa:${payload}`)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdmin2faToken(token: string, expectedUserId: string): boolean {
  if (!token || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getMasterKey())
      .update(`admin2fa:${payload}`)
      .digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;

    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1000);
    return (
      String(decoded?.uid) === String(expectedUserId) &&
      typeof decoded?.exp === "number" &&
      decoded.exp > now
    );
  } catch {
    return false;
  }
}

export async function hasValidAdmin2faSession(userId: string): Promise<boolean> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ADMIN_2FA_COOKIE_NAME)?.value;
    if (!token) return false;
    return verifyAdmin2faToken(token, userId);
  } catch {
    return false;
  }
}

export function setAdmin2faCookie(response: NextResponse, userId: string): void {
  const token = signAdmin2faToken(userId);
  response.cookies.set(ADMIN_2FA_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN_2FA_TTL_SECONDS,
  });
}

export function clearAdmin2faCookie(response: NextResponse): void {
  response.cookies.set(ADMIN_2FA_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
