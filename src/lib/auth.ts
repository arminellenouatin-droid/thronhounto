import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isDatabaseConfigured, queryNeon } from "./db";

export type UserRole = "master_admin" | "lineage_admin" | "seller" | "visitor" | "member";

export interface SessionUser {
  id: string;
  role: UserRole;
  nom: string;
  prenom: string;
  titreSpirituel: string;
  grade: string;
  affiliation: string;
  lignee: string;
  courant: string;
  temple: string;
  walletBalance: number;
  isMemberOfLignee: boolean;
  photoUrl: string;
  email: string;
  telephone: string;
}

interface SessionPayload {
  user: SessionUser;
  iat: number;
  exp: number;
}

export const SESSION_COOKIE_NAME = "thron_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 jours

// Secret HMAC dérivé de l'environnement serveur (jamais en dur dans le code)
let ephemeralFallbackSecret: Buffer | null = null;

function getSessionSecret(): Buffer {
  const envSecret = process.env.SESSION_SECRET;
  if (envSecret && envSecret.length >= 16) {
    return crypto.createHash("sha256").update(envSecret).digest();
  }
  const derivedSeed = process.env.DATABASE_URL || process.env.R2_SECRET_ACCESS_KEY;
  if (derivedSeed) {
    return crypto.createHash("sha256").update(`thron-session-key:${derivedSeed}`).digest();
  }
  if (!ephemeralFallbackSecret) {
    ephemeralFallbackSecret = crypto.randomBytes(32);
  }
  return ephemeralFallbackSecret;
}

/**
 * Hache un mot de passe avec scrypt + sel aléatoire de 16 octets
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derivedKey}`;
}

/**
 * Vérifie un mot de passe en temps constant (résistant aux attaques temporelles)
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, "hex");
    const derivedBuf = crypto.scryptSync(password, salt, 64);
    if (keyBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(keyBuf, derivedBuf);
  } catch {
    return false;
  }
}

/**
 * Signe un jeton de session (base64url.hmac-sha256)
 */
export function signSessionToken(user: SessionUser): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    user,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encodedPayload)
    .digest("base64url");
  return `${encodedPayload}.${signature}`;
}

/**
 * Vérifie et décode un jeton de session signé
 */
export function verifySessionToken(token: string): SessionUser | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encodedPayload, receivedSig] = parts;
  if (!encodedPayload || !receivedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac("sha256", getSessionSecret())
      .update(encodedPayload)
      .digest("base64url");

    const receivedBuf = Buffer.from(receivedSig, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    if (receivedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(receivedBuf, expectedBuf)) return null;

    const decoded = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8")
    ) as SessionPayload;

    const now = Math.floor(Date.now() / 1000);
    if (!decoded || !decoded.user || typeof decoded.exp !== "number" || decoded.exp < now) {
      return null;
    }

    return decoded.user;
  } catch {
    return null;
  }
}

/**
 * Lit et vérifie la session courante depuis le cookie HttpOnly côté serveur
 */
export async function getServerSession(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

/**
 * Attache le cookie de session sécurisé HttpOnly à une réponse NextResponse
 */
export function setSessionCookie(response: NextResponse, user: SessionUser): void {
  const token = signSessionToken(user);
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/**
 * Supprime le cookie de session à la déconnexion
 */
export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

let schemaEnsured = false;

/**
 * Migration rétro-compatible (expand-only) ajoutant password_hash et role si absents
 */
export async function ensureAuthColumns(): Promise<void> {
  if (!isDatabaseConfigured || schemaEnsured) return;
  try {
    await queryNeon("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS password_hash TEXT;");
    await queryNeon("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS role VARCHAR(50) DEFAULT 'visitor';");
    await queryNeon("ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS temple_id VARCHAR(100);");
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS temples (
        id VARCHAR(100) PRIMARY KEY,
        nom VARCHAR(200) NOT NULL,
        lignee_id VARCHAR(100),
        responsable_nom VARCHAR(200) NOT NULL,
        grade_responsable VARCHAR(100),
        branche_parente_nom VARCHAR(200),
        pays VARCHAR(100) NOT NULL DEFAULT 'Bénin',
        departement VARCHAR(100),
        commune VARCHAR(100),
        arrondissement VARCHAR(100),
        quartier VARCHAR(150),
        lien_localisation TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    schemaEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureAuthColumns:", err?.message || err);
  }
}

/**
 * Vérifie si un identifiant est un UUID v4 valide
 */
export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}

/**
 * Protection CSRF : vérifie que l'en-tête Origin / Referer correspond à l'hôte de la requête
 */
export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");

  // Requêtes serveur-à-serveur ou même origine sans Origin explicite
  if (!origin && !referer) return true;
  if (!host) return false;

  const allowedHosts = new Set<string>([host.toLowerCase()]);
  if (process.env.NEXT_PUBLIC_APP_URL) {
    try {
      allowedHosts.add(new URL(process.env.NEXT_PUBLIC_APP_URL).host.toLowerCase());
    } catch {
      // ignore invalid URL
    }
  }

  try {
    if (origin) {
      return allowedHosts.has(new URL(origin).host.toLowerCase());
    }
    if (referer) {
      return allowedHosts.has(new URL(referer).host.toLowerCase());
    }
  } catch {
    return false;
  }
  return false;
}
