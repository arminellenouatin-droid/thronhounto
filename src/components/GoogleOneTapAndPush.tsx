"use client";

import React, { useEffect, useRef, useState } from "react";
import { Bell, X, CheckCircle2 } from "lucide-react";

declare global {
  interface Window {
    google?: any;
    firebase?: any;
  }
}

const GOOGLE_CLIENT_ID = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
const FB_CONFIG = {
  apiKey: (process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "").trim(),
  authDomain: (process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "").trim(),
  projectId: (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "").trim(),
  storageBucket: (process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "").trim(),
  messagingSenderId: (process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "").trim(),
  appId: (process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "").trim(),
};
const FB_VAPID_KEY = (process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY || "").trim();

function loadExternalScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (typeof document === "undefined") return resolve();
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      if ((existing as any).dataset.loaded === "true") return resolve();
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)));
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.defer = true;
    s.onload = () => {
      s.dataset.loaded = "true";
      resolve();
    };
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

async function exchangeGoogleCredential(credential: string) {
  const res = await fetch("/api/auth/google", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success || !data?.user) {
    throw new Error(data?.error || "Échec de la connexion Google.");
  }
  return data.user;
}

/**
 * Bouton officiel « Continuer avec Google » (Google Identity Services)
 */
export const GoogleLoginButton: React.FC<{
  onSuccess: (user: any) => void;
  onError?: (msg: string) => void;
  text?: "signin_with" | "signup_with" | "continue_with";
}> = ({ onSuccess, onError, text = "continue_with" }) => {
  const btnContainerRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    let active = true;

    loadExternalScript("https://accounts.google.com/gsi/client")
      .then(() => {
        if (!active || !window.google?.accounts?.id || !btnContainerRef.current) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: async (response: any) => {
            if (!response?.credential) return;
            try {
              const user = await exchangeGoogleCredential(response.credential);
              onSuccess(user);
            } catch (err: any) {
              onError?.(err?.message || "Impossible de se connecter avec Google.");
            }
          },
        });
        btnContainerRef.current.innerHTML = "";
        window.google.accounts.id.renderButton(btnContainerRef.current, {
          theme: "outline",
          size: "large",
          shape: "pill",
          text,
          locale: "fr",
          width: 320,
        });
        setReady(true);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [onSuccess, onError, text]);

  if (!GOOGLE_CLIENT_ID) return null;

  return (
    <div className="w-full flex flex-col items-center gap-2">
      <div ref={btnContainerRef} className="w-full flex justify-center min-h-[44px]" />
      {ready && (
        <div className="w-full flex items-center gap-2 text-[11px] text-slate-400">
          <div className="h-px bg-slate-200 flex-1" />
          <span>ou avec votre compte THRON HOUNTO</span>
          <div className="h-px bg-slate-200 flex-1" />
        </div>
      )}
    </div>
  );
};

/**
 * Google One Tap (visiteurs non connectés) + Firebase Cloud Messaging Web Push (utilisateurs connectés)
 */
export const GoogleOneTapAndPush: React.FC<{
  currentUser: any | null;
  onGoogleLoginSuccess: (user: any) => void;
}> = ({ currentUser, onGoogleLoginSuccess }) => {
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [pushSubscribedMsg, setPushSubscribedMsg] = useState<string | null>(null);
  const oneTapTriggeredRef = useRef(false);

  // 1. GOOGLE ONE TAP : déclenché automatiquement pour les visiteurs non connectés
  useEffect(() => {
    if (currentUser || !GOOGLE_CLIENT_ID || oneTapTriggeredRef.current) return;
    let active = true;

    const timer = setTimeout(() => {
      loadExternalScript("https://accounts.google.com/gsi/client")
        .then(() => {
          if (!active || !window.google?.accounts?.id || oneTapTriggeredRef.current) return;
          oneTapTriggeredRef.current = true;
          window.google.accounts.id.initialize({
            client_id: GOOGLE_CLIENT_ID,
            auto_select: false,
            cancel_on_tap_outside: true,
            itp_support: true,
            callback: async (response: any) => {
              if (!response?.credential) return;
              try {
                const user = await exchangeGoogleCredential(response.credential);
                onGoogleLoginSuccess(user);
              } catch {
                // ignore
              }
            },
          });
          window.google.accounts.id.prompt();
        })
        .catch(() => {});
    }, 1400);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [currentUser, onGoogleLoginSuccess]);

  // 2. FIREBASE CLOUD MESSAGING (FCM) WEB PUSH
  const registerFcmToken = async (silent = false) => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      !("serviceWorker" in navigator) ||
      !FB_CONFIG.apiKey ||
      !FB_CONFIG.projectId ||
      !FB_VAPID_KEY
    ) {
      return;
    }

    try {
      const perm =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (perm !== "granted") {
        setShowPushPrompt(false);
        return;
      }

      try {
        localStorage.setItem("thron_push_accepted_v1", "1");
      } catch {}
      setShowPushPrompt(false);

      const qs = new URLSearchParams(FB_CONFIG).toString();
      const swReg = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${qs}`);

      await loadExternalScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
      await loadExternalScript("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

      if (!window.firebase) return;
      if (!window.firebase.apps?.length) {
        window.firebase.initializeApp(FB_CONFIG);
      }
      const messaging = window.firebase.messaging();
      const fcmToken = await messaging.getToken({
        vapidKey: FB_VAPID_KEY,
        serviceWorkerRegistration: swReg,
      });

      if (fcmToken) {
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: fcmToken }),
        });
        if (!silent) {
          setPushSubscribedMsg("Notifications activées !");
          setTimeout(() => setPushSubscribedMsg(null), 3000);
        }
      }
    } catch {
      setShowPushPrompt(false);
    }
  };

  useEffect(() => {
    if (!currentUser || !FB_CONFIG.apiKey || !FB_VAPID_KEY) {
      setShowPushPrompt(false);
      return;
    }
    if (typeof window === "undefined" || !("Notification" in window)) return;

    if (Notification.permission === "granted") {
      setShowPushPrompt(false);
      registerFcmToken(true);
      return;
    }

    if (Notification.permission === "default") {
      const alreadyAccepted = localStorage.getItem("thron_push_accepted_v1") === "1";
      const dismissed = sessionStorage.getItem("thron_push_prompt_dismissed") === "1";
      if (!alreadyAccepted && !dismissed) {
        const t = setTimeout(() => setShowPushPrompt(true), 2500);
        return () => clearTimeout(t);
      }
    }
  }, [currentUser]);

  // Pont temps réel vers la barre de notification du téléphone / ordinateur pour toute nouvelle activité
  useEffect(() => {
    if (!currentUser || typeof window === "undefined" || !("Notification" in window)) return;
    if (Notification.permission !== "granted") return;

    const SEEN_KEY = "thron_os_notified_ids_v1";
    const loadSeen = (): Set<string> => {
      try {
        const raw = localStorage.getItem(SEEN_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(arr) ? arr.slice(-100) : []);
      } catch {
        return new Set();
      }
    };
    const saveSeen = (set: Set<string>) => {
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(set).slice(-100)));
      } catch {
        // ignore
      }
    };

    let initialPass = true;
    const pollAndNotifyOs = async () => {
      if (Notification.permission !== "granted") return;
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const items: any[] = Array.isArray(data?.notifications) ? data.notifications : [];
        const seen = loadSeen();

        if (initialPass) {
          // Ne pas re-spamer les anciennes notifications au premier chargement ; mémoriser les IDs existants
          items.forEach((n) => {
            if (n?.id) seen.add(String(n.id));
          });
          saveSeen(seen);
          initialPass = false;
          return;
        }

        const fresh = items.filter((n) => n?.id && !seen.has(String(n.id)) && !n.is_read);
        if (fresh.length === 0) return;

        const swReg =
          "serviceWorker" in navigator
            ? await navigator.serviceWorker.getRegistration().catch(() => null)
            : null;

        for (const n of fresh.slice(0, 3)) {
          seen.add(String(n.id));
          const title = String(n.title || "THRON HOUNTO");
          const body = String(n.body || "Nouvelle activité sur THRON HOUNTO");
          const targetUrl = n.target_tab ? `/?tab=${n.target_tab}` : "/";

          if (swReg && typeof swReg.showNotification === "function") {
            await swReg
              .showNotification(title, {
                body,
                icon: "/icons/icon-192x192.png",
                badge: "/icons/icon-192x192.png",
                tag: `thron-${n.id}`,
                data: { url: targetUrl },
              })
              .catch(() => {});
          } else {
            try {
              const notif = new Notification(title, {
                body,
                icon: "/icons/icon-192x192.png",
                tag: `thron-${n.id}`,
              });
              notif.onclick = () => {
                window.focus();
                window.location.href = targetUrl;
              };
            } catch {
              // ignore on browsers requiring SW
            }
          }
        }
        saveSeen(seen);
      } catch {
        // ignore network hiccups
      }
    };

    pollAndNotifyOs();
    const interval = setInterval(pollAndNotifyOs, 15000);
    return () => clearInterval(interval);
  }, [currentUser]);

  return (
    <>
      {pushSubscribedMsg && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-[70] bg-[#0A1628] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-2xl border border-blue-500/40 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{pushSubscribedMsg}</span>
        </div>
      )}

      {showPushPrompt && (
        <div className="fixed bottom-20 md:bottom-6 right-3 left-3 sm:left-auto sm:w-80 z-[65] bg-[#0A1628] text-white rounded-2xl p-4 shadow-2xl border border-blue-500/35 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-blue-600/25 border border-blue-400/30 flex items-center justify-center flex-shrink-0">
                <Bell className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">Notifications Push en direct</p>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Recevez les alertes de LIVE, messages Atinsa et annonces de votre temple.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem("thron_push_prompt_dismissed", "1");
                setShowPushPrompt(false);
              }}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => registerFcmToken(false)}
              className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
            >
              Activer les notifications
            </button>
            <button
              type="button"
              onClick={() => {
                sessionStorage.setItem("thron_push_prompt_dismissed", "1");
                setShowPushPrompt(false);
              }}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Plus tard
            </button>
          </div>
        </div>
      )}
    </>
  );
};
