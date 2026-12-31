"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "thron_pwa_dismissed_at";
const INSTALLED_KEY = "thron_pwa_installed_v1";
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000; // 24h

export const PwaInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Enregistrer le Service Worker pour activer la PWA
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Ignorer silencieusement si bloqué par le navigateur
      });
    }

    // 2. Vérifier si déjà installée en mode standalone ou mémorisée comme installée
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    let alreadyInstalled = standalone;
    try {
      if (localStorage.getItem(INSTALLED_KEY) === "1") {
        alreadyInstalled = true;
      }
    } catch {
      // ignore
    }
    setIsStandalone(alreadyInstalled);
    if (alreadyInstalled) return;

    // Vérifier aussi via getInstalledRelatedApps (Chrome Android / Desktop)
    if (typeof (navigator as any).getInstalledRelatedApps === "function") {
      (navigator as any)
        .getInstalledRelatedApps()
        .then((apps: any[]) => {
          if (Array.isArray(apps) && apps.length > 0) {
            try {
              localStorage.setItem(INSTALLED_KEY, "1");
            } catch {}
            setIsStandalone(true);
            setShowBanner(false);
          }
        })
        .catch(() => {});
    }

    // Vérifier le délai de masquage (24h)
    try {
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || "0");
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_TTL_MS) {
        return;
      }
    } catch {
      // ignore storage errors
    }

    // 3. Détection iOS Safari
    const ua = window.navigator.userAgent;
    const iosDevice = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    setIsIos(iosDevice);
    if (iosDevice) {
      const timer = setTimeout(() => setShowBanner(true), 1200);
      return () => clearTimeout(timer);
    }

    // 4. Capture de l'événement natif d'installation (Android / Chrome / Edge)
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowBanner(true);
    };

    const handleAppInstalled = () => {
      try {
        localStorage.setItem(INSTALLED_KEY, "1");
      } catch {}
      setShowBanner(false);
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      try {
        localStorage.setItem(INSTALLED_KEY, "1");
      } catch {}
      setIsStandalone(true);
      setShowBanner(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowBanner(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  if (isStandalone || !showBanner) return null;

  return (
    <aside
      role="dialog"
      aria-label="Installer l'application THRON HOUNTO"
      className="fixed bottom-20 md:bottom-5 left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-50 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="bg-[#0A1628] text-white rounded-2xl p-4 shadow-2xl border border-blue-500/35 flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-blue-600 flex items-center justify-center flex-shrink-0 shadow-md">
          <Smartphone className="w-5 h-5 text-white" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-blue-300">
                Application Mobile
              </p>
              <h2 className="text-sm font-bold text-white leading-tight">
                Installer THRON HOUNTO
              </h2>
            </div>
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Fermer la proposition d'installation"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isIos ? (
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Sur iPhone/iPad : appuyez sur{" "}
              <span className="inline-flex items-center gap-0.5 font-bold text-white">
                <Share className="w-3.5 h-3.5 text-blue-400" /> Partager
              </span>{" "}
              puis choisissez <strong className="text-white">Sur l&apos;écran d&apos;accueil</strong>.
            </p>
          ) : (
            <>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Accédez en un clic à vos temples, Togoun thronton, Tognon et directs depuis votre écran d&apos;accueil.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleInstallClick}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Installer maintenant
                </button>
                <button
                  type="button"
                  onClick={handleDismiss}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  Plus tard
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
};
