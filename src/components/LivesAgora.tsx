"use client";

import React, { useState, useEffect, useRef } from "react";
import { openPaywallModal } from "./SubscriptionPaywallModal";
import {
  Heart,
  Share2,
  Users,
  Radio,
  X,
  Send,
  Mic,
  MicOff,
  Video,
  VideoOff,
  Gift,
  Camera,
  UserPlus,
  Check,
  Sparkles,
  Crown,
  Flame,
  ShieldCheck,
  SwitchCamera,
  SplitSquareHorizontal,
} from "lucide-react";
import { getAgoraRTC } from "@/lib/agora";
import { resolveUserPhoto } from "@/lib/avatar";
import { useLocaleCurrency } from "@/lib/localeCurrency";

interface LiveComment {
  id: string;
  user: string;
  grade: string;
  avatar: string;
  text: string;
  isGift?: boolean;
}

interface GuestRequest {
  id: string;
  userNom: string;
  userPhoto: string;
  grade: string;
  status: "pending" | "on_stage";
}

export interface LiveSessionInfo {
  id?: string;
  hostNom: string;
  hostGrade?: string;
  hostPhoto?: string;
  lignee?: string;
  temple?: string;
  title?: string;
  channelName?: string;
}

interface LivesAgoraProps {
  onClose?: () => void;
  currentUser?: {
    id?: string;
    nom: string;
    prenom: string;
    grade?: string;
    lignee?: string;
    temple?: string;
    photoUrl?: string;
    walletBalance?: number;
  } | null;
  mode?: "host" | "viewer";
  initialLive?: LiveSessionInfo | null;
  onBalanceUpdate?: (newBal: number) => void;
}

const TIKTOK_GIFTS = [
  { id: "cola", name: "Colas Sacrés", price: 500, icon: "🌰" },
  { id: "bougie", name: "Lumière Alafia", price: 1000, icon: "🕯️" },
  { id: "tambour", name: "Tambour Sacré", price: 2500, icon: "🥁" },
  { id: "pagne", name: "Pagne Royal", price: 5000, icon: "👑" },
  { id: "couronne", name: "Couronne du Trône", price: 15000, icon: "🏆" },
];

const LIVE_CATEGORIES = [
  "Cérémonie & Prière",
  "Enseignement",
  "Échange communautaire",
  "Chants & Louanges",
];

export const LivesAgora: React.FC<LivesAgoraProps> = ({
  onClose,
  currentUser,
  mode,
  initialLive,
  onBalanceUpdate,
}) => {
  const { formatPrice } = useLocaleCurrency();
  const isHostMode = mode ? mode === "host" : !initialLive;
  const hostDisplayName = isHostMode
    ? currentUser
      ? `${currentUser.prenom} ${currentUser.nom}`.trim()
      : "Créateur Thron"
    : initialLive?.hostNom || "Créateur Thron";
  const hostDisplayGrade = isHostMode
    ? currentUser?.grade || "Membre"
    : initialLive?.hostGrade || "Dignitaire";
  const hostDisplayPhoto = resolveUserPhoto(
    isHostMode ? currentUser?.photoUrl : initialLive?.hostPhoto,
    "homme"
  );
  const hostDisplayLignee = isHostMode
    ? currentUser?.lignee || "Communauté Thron"
    : initialLive?.lignee || "Communauté Thron";

  // Étape pré-live (exactement comme TikTok LIVE avant d'appuyer sur "Passer en LIVE")
  const [phase, setPhase] = useState<"setup" | "live">(isHostMode ? "setup" : "live");
  const [liveTitle, setLiveTitle] = useState(
    initialLive?.title || (currentUser ? `Direct de ${currentUser.prenom} ${currentUser.nom}` : "Direct communautaire")
  );
  const [liveCategory, setLiveCategory] = useState(LIVE_CATEGORIES[0]);
  const [activeLiveId, setActiveLiveId] = useState<string | null>(initialLive?.id || null);
  const [channelName, setChannelName] = useState<string>(
    initialLive?.channelName || `thron-live-${Date.now().toString(36)}`
  );

  // États Live TikTok
  const [viewerCount, setViewerCount] = useState(1);
  const [tapsCount, setTapsCount] = useState(0);
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; left: number }[]>([]);
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [inputComment, setInputComment] = useState("");
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isFollowingHost, setIsFollowingHost] = useState(false);

  // Co-Live / Division d'écran (Multi-Guest style TikTok)
  const [guestRequests, setGuestRequests] = useState<GuestRequest[]>([]);
  const [showGuestsDrawer, setShowGuestsDrawer] = useState(false);
  const [viewerRequestedStage, setViewerRequestedStage] = useState(false);

  // Dons / Cadeaux TikTok
  const [showGiftDrawer, setShowGiftDrawer] = useState(false);
  const [activeGiftBanner, setActiveGiftBanner] = useState<{
    sender: string;
    giftName: string;
    icon: string;
    price: number;
  } | null>(null);
  const [totalGiftsFCFA, setTotalGiftsFCFA] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Caméra / Agora RTC réel
  const [agoraStatus, setAgoraStatus] = useState<"idle" | "connecting" | "live" | "camera_only">("idle");
  const [hasCameraStream, setHasCameraStream] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");

  const agoraClientRef = useRef<any>(null);
  const localTracksRef = useRef<{ audioTrack: any; videoTrack: any } | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const hostContainerRef = useRef<HTMLDivElement | null>(null);
  const remoteContainerRef = useRef<HTMLDivElement | null>(null);
  const pendingTapsRef = useRef<number>(0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  // Prévisualisation caméra réelle sur l'écran de lancement (Pre-Live Setup)
  useEffect(() => {
    if (phase !== "setup") return;
    let active = true;

    async function startPreview() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        previewStreamRef.current = stream;
        setHasCameraStream(true);
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
          previewVideoRef.current.play().catch(() => {});
        }
      } catch {
        setHasCameraStream(false);
      }
    }

    startPreview();
    return () => {
      active = false;
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
    };
  }, [phase, facingMode]);

  // Synchronisation périodique des tapotages vers /api/lives
  useEffect(() => {
    if (phase !== "live" || !activeLiveId) return;
    const interval = setInterval(() => {
      if (pendingTapsRef.current > 0) {
        const count = pendingTapsRef.current;
        pendingTapsRef.current = 0;
        fetch("/api/lives", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "tap", liveId: activeLiveId, count }),
        }).catch(() => {});
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [phase, activeLiveId]);

  // Nettoyage complet à la fermeture
  useEffect(() => {
    return () => {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (localTracksRef.current) {
        localTracksRef.current.audioTrack?.close();
        localTracksRef.current.videoTrack?.close();
      }
      if (agoraClientRef.current) {
        agoraClientRef.current.leave().catch(() => {});
      }
    };
  }, []);

  // Démarrer le LIVE (Host) : enregistrement Neon + connexion Agora RTC + caméra réelle
  const handleGoLive = async () => {
    setAgoraStatus("connecting");
    let ch = channelName;
    let createdLiveId = activeLiveId;

    // 1. Créer la session LIVE dans Neon (/api/lives) avec la VRAIE identité du compte
    try {
      const res = await fetch("/api/lives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          title: liveTitle.trim() || `LIVE de ${hostDisplayName}`,
          category: liveCategory,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok && (res.status === 402 || res.status === 403)) {
        setAgoraStatus("idle");
        openPaywallModal({
          code: data?.code,
          message:
            data?.error ||
            "Un droit ou un abonnement actif est requis pour lancer un Live.",
        });
        return;
      }
      if (res.ok && data?.success) {
        createdLiveId = data.id || createdLiveId;
        ch = data.channelName || ch;
        setActiveLiveId(createdLiveId);
        setChannelName(ch);
      }
    } catch {
      // Poursuit avec la caméra locale
    }

    // Stopper la prévisualisation pour libérer la caméra vers Agora
    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach((t) => t.stop());
      previewStreamRef.current = null;
    }

    setPhase("live");

    // 2. Connexion Agora RTC réelle en mode Host
    try {
      const tokenRes = await fetch(`/api/agora/token?channel=${encodeURIComponent(ch)}&role=host`);
      const tokenData = await tokenRes.json().catch(() => ({}));
      const AgoraRTC = await getAgoraRTC();

      if (AgoraRTC && tokenData?.success && tokenData?.appId && tokenData?.token) {
        if (typeof AgoraRTC.setLogLevel === "function") AgoraRTC.setLogLevel(4);
        const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
        agoraClientRef.current = client;
        await client.setClientRole("host");

        client.on("user-joined", () => setViewerCount((v) => v + 1));
        client.on("user-left", () => setViewerCount((v) => Math.max(1, v - 1)));
        client.on("user-published", async (user: any, mediaType: "audio" | "video") => {
          await client.subscribe(user, mediaType);
          if (mediaType === "video" && remoteContainerRef.current) {
            user.videoTrack?.play(remoteContainerRef.current);
          }
          if (mediaType === "audio") {
            user.audioTrack?.play();
          }
        });

        await client.join(tokenData.appId, tokenData.channelName, tokenData.token, null);
        const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
        localTracksRef.current = { audioTrack, videoTrack };
        await client.publish([audioTrack, videoTrack]);
        setHasCameraStream(true);
        setAgoraStatus("live");
        setTimeout(() => {
          if (hostContainerRef.current) videoTrack.play(hostContainerRef.current);
        }, 120);
        return;
      }
    } catch {
      // Fallback caméra native navigateur ci-dessous
    }

    // Fallback caméra navigateur directe si Agora n'est pas joignable
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode },
        audio: true,
      });
      previewStreamRef.current = stream;
      setHasCameraStream(true);
      setAgoraStatus("camera_only");
      setTimeout(() => {
        if (previewVideoRef.current) {
          previewVideoRef.current.srcObject = stream;
          previewVideoRef.current.play().catch(() => {});
        }
      }, 120);
    } catch {
      setHasCameraStream(false);
      setAgoraStatus("camera_only");
    }
  };

  // Connexion Spectateur si ouvert en mode viewer
  useEffect(() => {
    if (isHostMode || phase !== "live") return;
    let active = true;

    async function joinAsViewer() {
      try {
        setAgoraStatus("connecting");
        const tokenRes = await fetch(`/api/agora/token?channel=${encodeURIComponent(channelName)}&role=audience`);
        const tokenData = await tokenRes.json().catch(() => ({}));
        const AgoraRTC = await getAgoraRTC();
        if (!active || !AgoraRTC || !tokenData?.success || !tokenData?.token) {
          if (active) setAgoraStatus("camera_only");
          return;
        }
        if (typeof AgoraRTC.setLogLevel === "function") AgoraRTC.setLogLevel(4);
        const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
        agoraClientRef.current = client;
        await client.setClientRole("audience");
        client.on("user-published", async (user: any, mediaType: "audio" | "video") => {
          await client.subscribe(user, mediaType);
          if (mediaType === "video" && hostContainerRef.current) {
            setHasCameraStream(true);
            user.videoTrack?.play(hostContainerRef.current);
          }
          if (mediaType === "audio") user.audioTrack?.play();
        });
        await client.join(tokenData.appId, tokenData.channelName, tokenData.token, null);
        if (active) setAgoraStatus("live");
      } catch {
        if (active) setAgoraStatus("camera_only");
      }
    }

    joinAsViewer();
    return () => {
      active = false;
    };
  }, [isHostMode, phase, channelName]);

  const handleEndLive = async () => {
    if (isHostMode && activeLiveId) {
      await fetch("/api/lives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "end", liveId: activeLiveId }),
      }).catch(() => {});
    }
    onClose?.();
  };

  const toggleMic = () => {
    const next = !isMicMuted;
    setIsMicMuted(next);
    if (localTracksRef.current?.audioTrack) {
      localTracksRef.current.audioTrack.setEnabled(!next);
    }
    if (previewStreamRef.current) {
      previewStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = !next));
    }
  };

  const toggleCamera = () => {
    const next = !isVideoMuted;
    setIsVideoMuted(next);
    if (localTracksRef.current?.videoTrack) {
      localTracksRef.current.videoTrack.setEnabled(!next);
    }
    if (previewStreamRef.current) {
      previewStreamRef.current.getVideoTracks().forEach((t) => (t.enabled = !next));
    }
  };

  // Tapotage écran TikTok
  const handleTapScreen = () => {
    setTapsCount((c) => c + 1);
    pendingTapsRef.current += 1;
    const id = Date.now() + Math.random();
    const left = 18 + Math.random() * 64;
    setFloatingHearts((prev) => [...prev.slice(-12), { id, left }]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1100);
  };

  const handleSendComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputComment.trim()) return;
    const senderName = currentUser ? `${currentUser.prenom} ${currentUser.nom}` : "Visiteur";
    setComments((prev) => [
      ...prev.slice(-40),
      {
        id: `lc-${Date.now()}`,
        user: senderName,
        grade: currentUser?.grade || "Membre",
        avatar: resolveUserPhoto(currentUser?.photoUrl, "homme"),
        text: inputComment.trim(),
      },
    ]);
    setInputComment("");
  };

  // Demande de montée (Spectateur ou démo invité)
  const handleRequestStage = () => {
    if (!currentUser) {
      showToast("Connectez-vous pour demander à monter en co-live.");
      return;
    }
    const myName = `${currentUser.prenom} ${currentUser.nom}`;
    setViewerRequestedStage(true);
    setGuestRequests((prev) => {
      if (prev.some((g) => g.userNom === myName)) return prev;
      return [
        ...prev,
        {
          id: `g-${Date.now()}`,
          userNom: myName,
          userPhoto: resolveUserPhoto(currentUser.photoUrl, "homme"),
          grade: currentUser.grade || "Membre",
          status: "pending",
        },
      ];
    });
    showToast("Demande de montée envoyée au créateur du LIVE !");
  };

  const acceptGuest = (guestId: string) => {
    setGuestRequests((prev) =>
      prev.map((g) => (g.id === guestId ? { ...g, status: "on_stage" } : g))
    );
    showToast("Invité monté sur scène — écran divisé activé !");
  };

  const removeGuest = (guestId: string) => {
    setGuestRequests((prev) => prev.filter((g) => g.id !== guestId));
    showToast("Invité retiré de la scène.");
  };

  // Envoi d'un don / cadeau TikTok avec débit Wallet réel
  const handleSendGift = async (gift: (typeof TIKTOK_GIFTS)[number]) => {
    if (!currentUser) {
      showToast("Connectez-vous pour envoyer un don pendant le LIVE.");
      return;
    }
    const bal = currentUser.walletBalance ?? 0;
    if (bal < gift.price) {
      showToast(`Solde insuffisant (${bal.toLocaleString("fr-FR")} F disponibles).`);
      return;
    }
    const senderName = `${currentUser.prenom} ${currentUser.nom}`;
    try {
      await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "don_live",
          montant: gift.price,
          reference: `LIVEGIFT-${Date.now()}`,
          description: `Don LIVE (${gift.name}) à ${hostDisplayName}`,
        }),
      });
      onBalanceUpdate?.(bal - gift.price);
    } catch {
      // ignore fallback
    }

    setTotalGiftsFCFA((t) => t + gift.price);
    setActiveGiftBanner({ sender: senderName, giftName: gift.name, icon: gift.icon, price: gift.price });
    setTimeout(() => setActiveGiftBanner(null), 3500);
    setComments((prev) => [
      ...prev.slice(-40),
      {
        id: `gift-${Date.now()}`,
        user: senderName,
        grade: currentUser.grade || "Membre",
        avatar: resolveUserPhoto(currentUser.photoUrl, "homme"),
        text: `a offert ${gift.icon} ${gift.name} (${gift.price.toLocaleString("fr-FR")} F)`,
        isGift: true,
      },
    ]);
    setShowGiftDrawer(false);
  };

  const onStageGuests = guestRequests.filter((g) => g.status === "on_stage");
  const pendingGuests = guestRequests.filter((g) => g.status === "pending");
  const isSplitScreen = onStageGuests.length > 0;

  // ============================================================================
  // ÉCRAN 1 : PRÉ-LIVE TIKTOK (LANCEMENT PAR LE CRÉATEUR)
  // ============================================================================
  if (phase === "setup") {
    return (
      <div className="fixed inset-0 z-[70] bg-[#090A0F] text-white flex flex-col items-center justify-between overflow-hidden font-sans">
        {/* Aperçu caméra en plein écran */}
        <div className="absolute inset-0 bg-[#0A1628]">
          <video
            ref={previewVideoRef}
            muted
            playsInline
            autoPlay
            className={`w-full h-full object-cover ${hasCameraStream && !isVideoMuted ? "opacity-100" : "opacity-0"}`}
          />
          {(!hasCameraStream || isVideoMuted) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#0A1628] via-[#090A0F] to-black">
              <img
                src={hostDisplayPhoto}
                alt={hostDisplayName}
                className="w-28 h-28 rounded-full object-cover border-4 border-blue-500 shadow-2xl mb-3"
              />
              <p className="text-sm font-bold text-white">{hostDisplayName}</p>
              <p className="text-xs text-slate-400 mt-0.5">{hostDisplayGrade} • {hostDisplayLignee}</p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/85 pointer-events-none" />
        </div>

        {/* Barre supérieure Pre-Live */}
        <div className="relative z-10 w-full max-w-md px-4 pt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-black/50 hover:bg-black/80 text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="px-3 py-1 rounded-full bg-blue-600/90 text-white text-xs font-extrabold tracking-wider flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" /> PRÉPARER MON LIVE
          </span>
          <button
            type="button"
            onClick={() => setFacingMode((f) => (f === "user" ? "environment" : "user"))}
            className="p-2 rounded-full bg-black/50 hover:bg-black/80 text-white cursor-pointer"
            aria-label="Retourner la caméra"
          >
            <SwitchCamera className="w-5 h-5" />
          </button>
        </div>

        {/* Carte centrale titre + photo réelle du créateur */}
        <div className="relative z-10 w-full max-w-md px-4 space-y-4">
          <div className="bg-black/60 backdrop-blur-md rounded-2xl p-4 border border-white/15 space-y-3">
            <div className="flex items-center gap-3">
              <img
                src={hostDisplayPhoto}
                alt={hostDisplayName}
                className="w-14 h-14 rounded-xl object-cover border-2 border-blue-500 flex-shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-blue-400 truncate">{hostDisplayName}</p>
                <input
                  type="text"
                  value={liveTitle}
                  onChange={(e) => setLiveTitle(e.target.value)}
                  placeholder="Ajoutez un titre à votre LIVE..."
                  className="w-full bg-transparent text-sm font-bold text-white placeholder-slate-400 focus:outline-none mt-0.5"
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {LIVE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLiveCategory(cat)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                    liveCategory === cat
                      ? "bg-blue-600 text-white"
                      : "bg-white/10 text-slate-300 hover:bg-white/20"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Contrôles caméra / micro avant lancement */}
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={toggleMic}
              className={`flex flex-col items-center gap-1 px-4 py-2 rounded-2xl text-xs font-bold cursor-pointer ${
                isMicMuted ? "bg-slate-800 text-slate-400" : "bg-black/60 text-white border border-white/15"
              }`}
            >
              {isMicMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              <span>{isMicMuted ? "Micro coupé" : "Micro actif"}</span>
            </button>
            <button
              type="button"
              onClick={toggleCamera}
              className={`flex flex-col items-center gap-1 px-4 py-2 rounded-2xl text-xs font-bold cursor-pointer ${
                isVideoMuted ? "bg-slate-800 text-slate-400" : "bg-black/60 text-white border border-white/15"
              }`}
            >
              {isVideoMuted ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
              <span>{isVideoMuted ? "Caméra coupée" : "Caméra active"}</span>
            </button>
          </div>
        </div>

        {/* Bouton Passer en LIVE */}
        <div className="relative z-10 w-full max-w-md px-6 pb-8 space-y-2 text-center">
          <button
            type="button"
            onClick={handleGoLive}
            disabled={agoraStatus === "connecting"}
            className="w-full py-3.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-sm shadow-2xl shadow-blue-600/40 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
          >
            <Radio className="w-4 h-4 animate-pulse" />
            <span>{agoraStatus === "connecting" ? "Connexion au studio LIVE..." : "Passer en LIVE"}</span>
          </button>
          <p className="text-[11px] text-slate-300">
            Diffusion en direct sous votre compte <strong>{hostDisplayName}</strong> • Agora HD
          </p>
        </div>
      </div>
    );
  }

  // ============================================================================
  // ÉCRAN 2 : STUDIO LIVE TIKTOK (CRÉATEUR & SPECTATEUR + SPLIT-SCREEN + DONS)
  // ============================================================================
  return (
    <div className="fixed inset-0 z-[70] bg-[#090A0F] text-white flex items-center justify-center font-sans overflow-hidden">
      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[80] bg-blue-600 text-white text-xs font-bold px-4 py-2 rounded-full shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* Conteneur principal vertical 9:16 sur PC / plein écran sur mobile */}
      <div
        onClick={handleTapScreen}
        className="relative w-full h-full lg:max-w-[460px] lg:h-[94vh] lg:rounded-3xl overflow-hidden bg-black lg:border lg:border-slate-800 shadow-2xl select-none"
      >
        {/* ZONE VIDÉO : PLEIN ÉCRAN OU ÉCRAN DIVISÉ (CO-LIVE MULTI-GUEST) */}
        <div className={`absolute inset-0 ${isSplitScreen ? "grid grid-cols-2 gap-0.5 bg-slate-900" : ""}`}>
          {/* Panneau Hôte principal */}
          <div className="relative w-full h-full bg-[#0A1628] overflow-hidden">
            <div ref={hostContainerRef} className="w-full h-full object-cover" />
            {agoraStatus === "camera_only" && (
              <video
                ref={previewVideoRef}
                muted
                playsInline
                autoPlay
                className={`absolute inset-0 w-full h-full object-cover ${hasCameraStream && !isVideoMuted ? "opacity-100" : "opacity-0"}`}
              />
            )}
            {(!hasCameraStream || isVideoMuted) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#0A1628] to-[#090A0F] p-4 text-center">
                <img
                  src={hostDisplayPhoto}
                  alt={hostDisplayName}
                  className="w-24 h-24 rounded-full object-cover border-4 border-blue-500 shadow-xl mb-2"
                />
                <p className="text-sm font-bold text-white">{hostDisplayName}</p>
                <span className="mt-1 px-2.5 py-0.5 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-300 text-[10px] font-bold">
                  EN DIRECT • AUDIO ACTIF
                </span>
              </div>
            )}
            {isSplitScreen && (
              <div className="absolute bottom-36 left-2 z-20 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-bold text-white flex items-center gap-1">
                <Crown className="w-3 h-3 text-blue-400" /> {hostDisplayName}
              </div>
            )}
          </div>

          {/* Panneau Invité(s) monté(s) sur scène (Division d'écran 50/50) */}
          {isSplitScreen && (
            <div className="relative w-full h-full bg-slate-950 overflow-hidden flex flex-col items-center justify-center">
              <div ref={remoteContainerRef} className="absolute inset-0 w-full h-full" />
              <div className="relative z-10 flex flex-col items-center text-center p-3">
                <img
                  src={onStageGuests[0].userPhoto}
                  alt={onStageGuests[0].userNom}
                  className="w-20 h-20 rounded-full object-cover border-2 border-blue-400 shadow-lg mb-2"
                />
                <p className="text-xs font-bold text-white">{onStageGuests[0].userNom}</p>
                <span className="text-[10px] text-blue-300 font-semibold">Co-hôte en direct</span>
                {isHostMode && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeGuest(onStageGuests[0].id);
                    }}
                    className="mt-2 px-2.5 py-1 rounded-full bg-black/75 border border-white/20 text-[10px] font-bold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    Descendre
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Gradients de lisibilité */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/80 to-transparent pointer-events-none z-10" />
        <div className="absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/90 via-black/45 to-transparent pointer-events-none z-10" />

        {/* CŒURS ANIMÉS AU TAPOTAGE */}
        <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
          {floatingHearts.map((h) => (
            <div
              key={h.id}
              style={{ left: `${h.left}%` }}
              className="absolute bottom-24 animate-bounce text-blue-400 drop-shadow-lg"
            >
              <Heart className="w-8 h-8 fill-blue-500 text-white" />
            </div>
          ))}
        </div>

        {/* BANNIÈRE ANIMÉE DE DON / CADEAU */}
        {activeGiftBanner && (
          <div className="absolute top-24 left-3 right-3 z-30 bg-gradient-to-r from-blue-600 to-[#0A1628] border border-blue-400/50 rounded-2xl p-3 shadow-2xl flex items-center gap-3 animate-fade-in">
            <span className="text-3xl">{activeGiftBanner.icon}</span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate">{activeGiftBanner.sender}</p>
              <p className="text-[11px] text-blue-200">
                a envoyé <strong>{activeGiftBanner.giftName}</strong> ({activeGiftBanner.price.toLocaleString("fr-FR")} F)
              </p>
            </div>
          </div>
        )}

        {/* BARRE SUPÉRIEURE STYLE TIKTOK LIVE */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3 inset-x-3 z-30 flex items-center justify-between gap-2"
        >
          {/* Pilule Créateur */}
          <div className="flex items-center gap-2 bg-black/55 backdrop-blur-md rounded-full pl-1 pr-2.5 py-1 border border-white/15 max-w-[65%]">
            <img
              src={hostDisplayPhoto}
              alt={hostDisplayName}
              className="w-9 h-9 rounded-full object-cover border-2 border-blue-500 flex-shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate">{hostDisplayName}</p>
              <p className="text-[10px] text-blue-300 flex items-center gap-1">
                <Heart className="w-2.5 h-2.5 fill-current" />
                <span>{tapsCount.toLocaleString("fr-FR")}</span>
                {totalGiftsFCFA > 0 && <span>• {totalGiftsFCFA.toLocaleString("fr-FR")} F</span>}
              </p>
            </div>
            {!isHostMode && (
              <button
                type="button"
                onClick={() => setIsFollowingHost((f) => !f)}
                className={`ml-1 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                  isFollowingHost ? "bg-slate-700 text-white" : "bg-blue-600 text-white"
                }`}
              >
                {isFollowingHost ? "Suivi" : "Suivre"}
              </button>
            )}
          </div>

          {/* Compteur spectateurs + Fermer */}
          <div className="flex items-center gap-1.5">
            <div className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <Users className="w-3.5 h-3.5 text-slate-300" />
              <span>{viewerCount}</span>
            </div>
            <button
              type="button"
              onClick={handleEndLive}
              className="p-2 rounded-full bg-black/60 hover:bg-black text-white border border-white/15 cursor-pointer"
              title={isHostMode ? "Terminer le LIVE" : "Quitter le LIVE"}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* BADGE TITRE DU LIVE + ÉTAT CO-LIVE */}
        <div className="absolute top-16 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
          <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-sm text-[10px] font-semibold text-slate-200 truncate">
            {liveTitle}
          </span>
          {isSplitScreen && (
            <span className="px-2.5 py-1 rounded-full bg-blue-600/80 text-[10px] font-bold text-white flex items-center gap-1">
              <SplitSquareHorizontal className="w-3 h-3" /> Co-LIVE
            </span>
          )}
        </div>

        {/* FLUX DE CHAT EN DIRECT (BAS GAUCHE) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-20 left-3 right-16 z-20 max-h-48 overflow-y-auto space-y-1.5 pr-2 no-scrollbar"
        >
          {comments.length === 0 ? (
            <p className="inline-block px-3 py-1.5 rounded-2xl bg-black/45 text-[11px] text-slate-300">
              Bienvenue dans le LIVE de <strong>{hostDisplayName}</strong>. Tapotez l&apos;écran pour soutenir !
            </p>
          ) : (
            comments.map((cm) => (
              <div
                key={cm.id}
                className={`inline-flex items-start gap-2 px-3 py-1.5 rounded-2xl text-xs max-w-full ${
                  cm.isGift
                    ? "bg-blue-600/80 border border-blue-400/50 text-white"
                    : "bg-black/50 backdrop-blur-sm text-white"
                }`}
              >
                <img src={cm.avatar} alt="" className="w-5 h-5 rounded-full object-cover flex-shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-bold text-blue-300 mr-1.5">{cm.user}</span>
                  <span className="text-white/95 break-words">{cm.text}</span>
                </div>
              </div>
            ))
          )}
        </div>

        {/* BARRE BASSE TIKTOK : COMMENTAIRE + CO-LIVE (MONTÉE) + CADEAU/DON + CONTRÔLES */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-3 inset-x-3 z-30 flex items-center gap-2"
        >
          <form onSubmit={handleSendComment} className="flex-1 flex items-center bg-black/60 backdrop-blur-md border border-white/20 rounded-full px-3 py-1.5">
            <input
              type="text"
              value={inputComment}
              onChange={(e) => setInputComment(e.target.value)}
              placeholder="Ajouter un commentaire..."
              className="flex-1 bg-transparent text-xs text-white placeholder-slate-300 focus:outline-none"
            />
            <button type="submit" className="text-blue-400 hover:text-blue-300 p-1 cursor-pointer" aria-label="Envoyer">
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Bouton Multi-Guest / Demande de montée (Split-Screen) */}
          {isHostMode ? (
            <button
              type="button"
              onClick={() => setShowGuestsDrawer(true)}
              className="relative p-2.5 rounded-full bg-black/65 border border-white/20 text-white hover:bg-blue-600 transition-colors cursor-pointer"
              title="Gérer les montées / Co-LIVE"
            >
              <UserPlus className="w-5 h-5" />
              {pendingGuests.length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-[10px] font-bold flex items-center justify-center">
                  {pendingGuests.length}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleRequestStage}
              className={`p-2.5 rounded-full border text-white transition-colors cursor-pointer ${
                viewerRequestedStage
                  ? "bg-blue-600 border-blue-400"
                  : "bg-black/65 border-white/20 hover:bg-blue-600"
              }`}
              title="Demander à monter en écran divisé"
            >
              <UserPlus className="w-5 h-5" />
            </button>
          )}

          {/* Micro / Caméra (Hôte) */}
          {isHostMode && (
            <>
              <button
                type="button"
                onClick={toggleMic}
                className="p-2.5 rounded-full bg-black/65 border border-white/20 text-white cursor-pointer"
                title={isMicMuted ? "Activer le micro" : "Couper le micro"}
              >
                {isMicMuted ? <MicOff className="w-5 h-5 text-slate-400" /> : <Mic className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={toggleCamera}
                className="p-2.5 rounded-full bg-black/65 border border-white/20 text-white cursor-pointer"
                title={isVideoMuted ? "Activer la caméra" : "Couper la caméra"}
              >
                {isVideoMuted ? <VideoOff className="w-5 h-5 text-slate-400" /> : <Video className="w-5 h-5" />}
              </button>
            </>
          )}

          {/* Cadeaux / Dons */}
          <button
            type="button"
            onClick={() => setShowGiftDrawer(true)}
            className="p-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white shadow-lg cursor-pointer"
            title="Envoyer un don / cadeau"
          >
            <Gift className="w-5 h-5" />
          </button>

          {/* Tapoter / Cœur rapide */}
          <button
            type="button"
            onClick={handleTapScreen}
            className="p-2.5 rounded-full bg-black/65 border border-white/20 text-blue-400 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
            title="Tapoter pour soutenir"
          >
            <Heart className="w-5 h-5 fill-current" />
          </button>
        </div>

        {/* TIROIR DES DONS & CADEAUX TIKTOK */}
        {showGiftDrawer && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 z-40 bg-[#0A1628]/98 backdrop-blur-xl border-t border-slate-700 rounded-t-3xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-blue-400" /> Envoyer un don à {hostDisplayName}
              </h4>
              <button type="button" onClick={() => setShowGiftDrawer(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {TIKTOK_GIFTS.map((gift) => (
                <button
                  key={gift.id}
                  type="button"
                  onClick={() => handleSendGift(gift)}
                  className="p-2 rounded-2xl bg-slate-900 hover:bg-blue-600/25 border border-slate-800 hover:border-blue-500 flex flex-col items-center gap-1 cursor-pointer transition-colors"
                >
                  <span className="text-2xl">{gift.icon}</span>
                  <span className="text-[10px] font-bold text-white line-clamp-1">{gift.name}</span>
                  <span className="text-[10px] font-mono font-bold text-blue-400">{formatPrice(gift.price)}</span>
                </button>
              ))}
            </div>
            <p className="text-[10px] text-slate-400 text-center">
              Solde Wallet : <strong className="text-white">{formatPrice(currentUser?.walletBalance ?? 0)}</strong>
            </p>
          </div>
        )}

        {/* TIROIR CO-LIVE / DEMANDES DE MONTÉE (CRÉATEUR) */}
        {showGuestsDrawer && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 z-40 bg-[#0A1628]/98 backdrop-blur-xl border-t border-slate-700 rounded-t-3xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
                <SplitSquareHorizontal className="w-4 h-4 text-blue-400" /> Co-LIVE &amp; Demandes de montée
              </h4>
              <button type="button" onClick={() => setShowGuestsDrawer(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {guestRequests.length === 0 ? (
              <div className="py-4 text-center space-y-2">
                <p className="text-xs text-slate-400">Aucune demande de montée en attente pour le moment.</p>
                <button
                  type="button"
                  onClick={() => {
                    const demoGuest: GuestRequest = {
                      id: `g-${Date.now()}`,
                      userNom: "Invité Co-LIVE",
                      userPhoto: "/images/avatars/avatar-homme.svg",
                      grade: "Membre",
                      status: "on_stage",
                    };
                    setGuestRequests([demoGuest]);
                    setShowGuestsDrawer(false);
                    showToast("Mode écran divisé Co-LIVE activé !");
                  }}
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                >
                  Activer l&apos;écran divisé (Co-LIVE)
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {guestRequests.map((g) => (
                  <div key={g.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <img src={g.userPhoto} alt="" className="w-9 h-9 rounded-full object-cover" />
                      <div>
                        <p className="text-xs font-bold text-white">{g.userNom}</p>
                        <p className="text-[10px] text-slate-400">{g.status === "on_stage" ? "Sur scène" : "Demande à monter"}</p>
                      </div>
                    </div>
                    {g.status === "pending" ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => acceptGuest(g.id)}
                          className="px-3 py-1 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" /> Accepter
                        </button>
                        <button
                          type="button"
                          onClick={() => removeGuest(g.id)}
                          className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 text-[11px] font-bold cursor-pointer"
                        >
                          Refuser
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => removeGuest(g.id)}
                        className="px-3 py-1 rounded-full bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
