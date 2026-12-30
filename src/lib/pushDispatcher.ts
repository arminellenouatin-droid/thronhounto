import crypto from "crypto";
import { isDatabaseConfigured, queryNeon } from "@/lib/db";

interface PushPayload {
  targetUserId: string; // 'all' ou UUID utilisateur
  excludeUserId?: string;
  type: string;
  title: string;
  body: string;
  targetTab?: string;
  url?: string;
}

let cachedAccessToken: { token: string; exp: number } | null = null;

async function getFcmAccessToken(): Promise<{ accessToken: string; projectId: string } | null> {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (!raw) return null;

  try {
    const sa = JSON.parse(raw);
    const clientEmail = sa.client_email;
    const privateKey = sa.private_key;
    const projectId = sa.project_id || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "thronhounto-bb88f";
    if (!clientEmail || !privateKey) return null;

    const now = Math.floor(Date.now() / 1000);
    if (cachedAccessToken && cachedAccessToken.exp > now + 60) {
      return { accessToken: cachedAccessToken.token, projectId };
    }

    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const claim = Buffer.from(
      JSON.stringify({
        iss: clientEmail,
        scope: "https://www.googleapis.com/auth/firebase.messaging",
        aud: "https://oauth2.googleapis.com/token",
        iat: now,
        exp: now + 3600,
      })
    ).toString("base64url");

    const signer = crypto.createSign("RSA-SHA256");
    signer.update(`${header}.${claim}`);
    const signature = signer.sign(privateKey).toString("base64url");
    const jwt = `${header}.${claim}.${signature}`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${encodeURIComponent(jwt)}`,
    });
    if (!tokenRes.ok) return null;
    const tokenData = await tokenRes.json();
    if (!tokenData?.access_token) return null;

    cachedAccessToken = { token: tokenData.access_token, exp: now + Number(tokenData.expires_in || 3500) };
    return { accessToken: tokenData.access_token, projectId };
  } catch (err: any) {
    console.error("Erreur génération token FCM:", err?.message || err);
    return null;
  }
}

/**
 * Enregistre la notification en base (user_notifications) ET pousse vers tous les appareils
 * inscrits dans push_tokens via Firebase Cloud Messaging HTTP v1 (si configuré).
 */
export async function dispatchSiteNotification(payload: PushPayload): Promise<void> {
  if (!isDatabaseConfigured) return;

  const targetTab = payload.targetTab || "togoun";
  const targetUrl = payload.url || `/?tab=${targetTab}`;

  try {
    await queryNeon(`
      CREATE TABLE IF NOT EXISTS user_notifications (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        user_id VARCHAR(100) NOT NULL,
        type VARCHAR(40) DEFAULT 'info',
        title VARCHAR(200) NOT NULL,
        body TEXT,
        target_tab VARCHAR(40) DEFAULT 'togoun',
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `).catch(() => {});

    await queryNeon(
      `INSERT INTO user_notifications (user_id, type, title, body, target_tab)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        payload.targetUserId,
        payload.type.slice(0, 40),
        payload.title.slice(0, 195),
        payload.body.slice(0, 500),
        targetTab.slice(0, 40),
      ]
    ).catch(() => {});

    // Envoi FCM natif en arrière-plan (mobile & desktop même navigateur fermé)
    const fcmAuth = await getFcmAccessToken();
    if (!fcmAuth) return;

    const tokensRes =
      payload.targetUserId === "all"
        ? await queryNeon(
            `SELECT token FROM push_tokens WHERE ($1::text IS NULL OR user_id <> $1) ORDER BY updated_at DESC LIMIT 200`,
            [payload.excludeUserId || null]
          ).catch(() => ({ rows: [] as any[] }))
        : await queryNeon(
            `SELECT token FROM push_tokens WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 20`,
            [payload.targetUserId]
          ).catch(() => ({ rows: [] as any[] }));

    const tokens: string[] = (tokensRes.rows || []).map((r: any) => String(r.token)).filter(Boolean);
    if (tokens.length === 0) return;

    const endpoint = `https://fcm.googleapis.com/v1/projects/${fcmAuth.projectId}/messages:send`;
    await Promise.allSettled(
      tokens.map((token) =>
        fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${fcmAuth.accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: {
              token,
              notification: {
                title: payload.title.slice(0, 120),
                body: payload.body.slice(0, 240),
              },
              webpush: {
                fcm_options: { link: `https://www.thron.site${targetUrl}` },
                notification: {
                  icon: "https://www.thron.site/icons/icon-192x192.png",
                  badge: "https://www.thron.site/icons/icon-192x192.png",
                },
              },
              data: { url: targetUrl, type: payload.type },
            },
          }),
        })
      )
    );
  } catch (err: any) {
    console.error("Erreur dispatchSiteNotification:", err?.message || err);
  }
}
