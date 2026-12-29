/**
 * Module de limitation de débit (Rate Limiting) in-memory sans dépendance externe
 * Conforme à la règle permanente R-SEC-03 du projet THRON HOUNTO.
 */

interface RateLimitRecord {
  timestamps: number[];
}

const rateLimitStore = new Map<string, RateLimitRecord>();

// Nettoyage périodique toutes les 5 minutes pour éviter l'engorgement mémoire
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
      // Conserver uniquement les horodatages de moins de 15 minutes
      record.timestamps = record.timestamps.filter((ts) => now - ts < 15 * 60 * 1000);
      if (record.timestamps.length === 0) {
        rateLimitStore.delete(key);
      }
    }
  }, 5 * 60 * 1000);
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Vérifie si une requête respecte la limitation de débit
 * @param identifier Identifiant client (IP ou ID utilisateur)
 * @param action Nom de l'action ou endpoint (ex: 'upload', 'wallet_read', 'wallet_tx')
 * @param limit Nombre maximal de requêtes autorisées sur la fenêtre
 * @param windowMs Durée de la fenêtre en millisecondes (défaut : 60 000 ms = 1 min)
 */
export function checkRateLimit(
  identifier: string,
  action: string,
  limit: number = 30,
  windowMs: number = 60 * 1000
): RateLimitResult {
  const now = Date.now();
  const key = `${action}:${identifier || "anonymous"}`;

  const record = rateLimitStore.get(key) || { timestamps: [] };

  // Filtrer les horodatages dans la fenêtre active
  record.timestamps = record.timestamps.filter((ts) => now - ts < windowMs);

  if (record.timestamps.length >= limit) {
    const oldestTimestamp = record.timestamps[0];
    const retryAfterMs = Math.max(0, oldestTimestamp + windowMs - now);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  record.timestamps.push(now);
  rateLimitStore.set(key, record);

  return {
    allowed: true,
    remaining: Math.max(0, limit - record.timestamps.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Extrait l'adresse IP cliente depuis les en-têtes d'une requête Next.js / Vercel
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  return "127.0.0.1";
}
