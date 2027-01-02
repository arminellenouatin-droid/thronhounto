"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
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
  UserPlus,
  Check,
  Crown,
  ShieldCheck,
  SwitchCamera,
  SplitSquareHorizontal,
  Settings,
  Pin,
  Trash2,
  Ban,
  Flag,
  Lock,
  Unlock,
  LayoutGrid,
  Wifi,
  VolumeX,
  FlipHorizontal2,
  Trophy,
  Clock,
  ShoppingBag,
  Minus,
  Plus,
  CreditCard,
  Wallet,
} from "lucide-react";
import { getAgoraRTC } from "@/lib/agora";
import { resolveUserPhoto } from "@/lib/avatar";
import { useLocaleCurrency } from "@/lib/localeCurrency";

interface LiveEventItem {
  id: string;
  eventType:
    | "comment"
    | "join"
    | "guest_request"
    | "guest_accepted"
    | "guest_rejected"
    | "gift"
    | "purchase"
    | "mod_action";
  userId: string | null;
  userNom: string;
  userGrade: string;
  userPhoto: string;
  content: string;
  giftIcon?: string | null;
  giftName?: string | null;
  giftAmountFCFA?: number;
  createdAt: string;
}

interface LiveGuestItem {
  id: string;
  userId: string;
  userNom: string;
  userGrade: string;
  userPhoto: string;
  followersCount: number;
  status: "pending" | "accepted" | "on_stage" | "rejected";
  mediaMode: "audio" | "video";
  agoraUid: string | null;
  hostMutedAudio: boolean;
  hostMutedVideo: boolean;
  createdAt: string;
}

interface LiveModeratorItem {
  userId: string;
  userNom: string;
  canManageComments: boolean;
  canManageGuests: boolean;
}

interface TopDonorItem {
  userId: string;
  userNom: string;
  userPhoto: string;
  totalFCFA: number;
}

interface LiveShopProduct {
  id: string;
  titre: string;
  categorie: string;
  type: string;
  prixFCFA: number;
  stock: number;
  nbVendus?: number;
  imageUrl: string;
  description?: string;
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
    role?: string;
    email?: string;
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

const LIVE_GIFTS = [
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

// Composant dédié au rendu vidéo d'un flux distant Agora (permet jusqu'à 9 participants simultanés)
const RemoteVideoTile: React.FC<{ videoTrack: any; className?: string }> = ({
  videoTrack,
  className = "w-full h-full object-cover",
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!ref.current || !videoTrack) return;
    try {
      videoTrack.play(ref.current);
    } catch {
      // ignore
    }
    return () => {
      try {
        videoTrack.stop();
      } catch {
        // ignore
      }
    };
  }, [videoTrack]);
  return <div ref={ref} className={className} />;
};

// Bip discret WebAudio pour alerter le créateur d'une nouvelle demande de montée
function playNotificationBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(780, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } catch {
    // ignore
  }
}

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

  // Phases : setup (pré-live créateur) -> live (salle active) -> ended (résumé fin de live)
  const [phase, setPhase] = useState<"setup" | "live" | "ended">(isHostMode ? "setup" : "live");
  const [liveTitle, setLiveTitle] = useState(
    initialLive?.title ||
      (currentUser ? `Direct de ${currentUser.prenom} ${currentUser.nom}` : "Direct communautaire")
  );

  // Cagnotte / Allodo ou Zindo lié à ce LIVE (évolution automatique en temps réel sur écrans Créateur & Spectateur)
  const [liveCampaign, setLiveCampaign] = useState<{
    id: string;
    kind: "cagnotte" | "zindo";
    title: string;
    beneficiaryTempleNom: string;
    targetFCFA: number;
    collectedFCFA: number;
    contributorsCount: number;
  } | null>(null);
  const [availableCampaigns, setAvailableCampaigns] = useState<any[]>([]);
  const [showCampaignContribModal, setShowCampaignContribModal] = useState(false);
  const [liveContribAmount, setLiveContribAmount] = useState("2000");
  const [liveContribMethod, setLiveContribMethod] = useState<"wallet" | "moneroo">("moneroo");
  const [isSendingLiveContrib, setIsSendingLiveContrib] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem("thron_active_live_campaign");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.id) {
          setLiveCampaign(parsed);
          if (isHostMode) {
            setLiveTitle(`${parsed.kind === "zindo" ? "LIVE Zindo" : "LIVE Cagnotte"} : ${parsed.title}`);
          }
        }
      }
    } catch {
      // ignore
    }
    fetch("/api/campaigns", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.campaigns)) {
          setAvailableCampaigns(d.campaigns);
        }
      })
      .catch(() => {});
  }, [isHostMode]);

  // Mise à jour automatique en direct des souscriptions toutes les 5s pendant le LIVE
  useEffect(() => {
    if (phase !== "live" || !liveCampaign?.id) return;
    const poll = async () => {
      try {
        const res = await fetch(`/api/campaigns?id=${encodeURIComponent(liveCampaign.id)}`, { cache: "no-store" });
        if (res.ok) {
          const d = await res.json();
          if (d?.success && d.campaign) {
            setLiveCampaign((prev) =>
              prev
                ? {
                    ...prev,
                    collectedFCFA: Number(d.campaign.collectedFCFA || 0),
                    contributorsCount: Number(d.campaign.contributorsCount || 0),
                    targetFCFA: Number(d.campaign.targetFCFA || 0),
                  }
                : prev
            );
          }
        }
      } catch {
        // ignore
      }
    };
    const t = setInterval(poll, 5000);
    return () => clearInterval(t);
  }, [phase, liveCampaign?.id]);

  const handleLiveCampaignContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveCampaign) return;
    const amt = Math.round(Number(liveContribAmount || 0));
    if (amt < 100) return;
    setIsSendingLiveContrib(true);
    try {
      if (liveContribMethod === "moneroo") {
        const res = await fetch("/api/payments/moneroo/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: amt,
            purpose: liveCampaign.kind,
            description: `LIVE ${liveCampaign.kind.toUpperCase()} : ${liveCampaign.title} (${liveCampaign.beneficiaryTempleNom})`,
          }),
        });
        const d = await res.json().catch(() => ({}));
        if (res.ok && d?.checkoutUrl) {
          window.location.href = d.checkoutUrl;
          return;
        }
        return;
      }
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "contribute",
          campaignId: liveCampaign.id,
          amountFCFA: amt,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d?.success) {
        if (typeof d.newBalance === "number") onBalanceUpdate?.(d.newBalance);
        setLiveCampaign((prev) =>
          prev
            ? {
                ...prev,
                collectedFCFA: Number(d.collectedFCFA ?? prev.collectedFCFA + amt),
                contributorsCount: prev.contributorsCount + 1,
              }
            : prev
        );
        setShowCampaignContribModal(false);
      } else if (d?.code === "INSUFFICIENT_WALLET") {
        setLiveContribMethod("moneroo");
      }
    } finally {
      setIsSendingLiveContrib(false);
    }
  };
  const [liveCategory, setLiveCategory] = useState(LIVE_CATEGORIES[0]);
  const [activeLiveId, setActiveLiveId] = useState<string | null>(initialLive?.id || null);
  const [channelName, setChannelName] = useState<string>(
    initialLive?.channelName || `thron-live-${Date.now().toString(36)}`
  );

  // Options Pré-live & Salle
  const [visibility, setVisibility] = useState<"public" | "followers" | "private">("public");
  const [allowComments, setAllowComments] = useState(true);
  const [allowGifts, setAllowGifts] = useState(true);
  const [guestPolicy, setGuestPolicy] = useState<"all" | "followers" | "off">("all");
  const [audioOnlyStart, setAudioOnlyStart] = useState(false);
  const [maxGuests, setMaxGuests] = useState(8);
  const [hideJoinEvents, setHideJoinEvents] = useState(false);
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [showPreLiveOptions, setShowPreLiveOptions] = useState(false);

  // Live Shopping (Vente en ligne Thronhi intégrée au Live)
  const canHostLiveShop =
    currentUser?.role === "lineage_admin" || currentUser?.role === "master_admin";
  const [enableLiveShopping, setEnableLiveShopping] = useState(false);
  const [myShopProducts, setMyShopProducts] = useState<LiveShopProduct[]>([]);
  const [selectedShopIds, setSelectedShopIds] = useState<string[]>([]);
  const [roomIsLiveShopping, setRoomIsLiveShopping] = useState(false);
  const [shoppingProducts, setShoppingProducts] = useState<LiveShopProduct[]>([]);
  const [pinnedProductId, setPinnedProductId] = useState<string | null>(null);
  const [shoppingSalesCount, setShoppingSalesCount] = useState(0);
  const [shoppingRevenueFCFA, setShoppingRevenueFCFA] = useState(0);
  const [pinnedCardMinimized, setPinnedCardMinimized] = useState(false);
  const [showShopDrawer, setShowShopDrawer] = useState(false);
  const [checkoutProduct, setCheckoutProduct] = useState<LiveShopProduct | null>(null);
  const [checkoutQty, setCheckoutQty] = useState(1);
  const [checkoutPayMethod, setCheckoutPayMethod] = useState<"wallet" | "moneroo">("wallet");
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  // Disposition multi-invités (auto = 1, 2, 3, 2x2, 2x3, 3x3)
  const [layoutMode, setLayoutMode] = useState<"auto" | "grid" | "spotlight">("auto");
  const [lockHostPosition, setLockHostPosition] = useState(true);

  // État synchronisé de la salle (Neon /api/lives/room)
  const [viewerCount, setViewerCount] = useState(1);
  const [peakViewers, setPeakViewers] = useState(1);
  const [tapsCount, setTapsCount] = useState(0);
  const [totalGiftsFCFA, setTotalGiftsFCFA] = useState(0);
  const [liveStartedAt, setLiveStartedAt] = useState<number>(Date.now());
  const [events, setEvents] = useState<LiveEventItem[]>([]);
  const [pinnedEvent, setPinnedEvent] = useState<LiveEventItem | null>(null);
  const [guests, setGuests] = useState<LiveGuestItem[]>([]);
  const [myGuestRequest, setMyGuestRequest] = useState<LiveGuestItem | null>(null);
  const [moderators, setModerators] = useState<LiveModeratorItem[]>([]);
  const [topDonors, setTopDonors] = useState<TopDonorItem[]>([]);
  const [myModRights, setMyModRights] = useState({
    isHost: isHostMode,
    isModerator: false,
    canManageComments: isHostMode,
    canManageGuests: isHostMode,
    isMuted: false,
  });

  // UI Salle
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; left: number }[]>([]);
  const [inputComment, setInputComment] = useState("");
  const [chatPaused, setChatPaused] = useState(false);
  const [selectedCommentForMod, setSelectedCommentForMod] = useState<LiveEventItem | null>(null);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [isFollowingHost, setIsFollowingHost] = useState(false);
  const [lowDataMode, setLowDataMode] = useState(false);

  // Tiroirs & modales
  const [showGuestsDrawer, setShowGuestsDrawer] = useState(false);
  const [showGiftDrawer, setShowGiftDrawer] = useState(false);
  const [showSettingsDrawer, setShowSettingsDrawer] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState("Contenu inapproprié");

  // Parcours invité accepté (test caméra/micro puis « Rejoindre le live »)
  const [guestPrepModalOpen, setGuestPrepModalOpen] = useState(false);
  const [guestPrepMediaMode, setGuestPrepMediaMode] = useState<"video" | "audio">("video");
  const [isOnStageLocally, setIsOnStageLocally] = useState(false);
  const [joiningStageBusy, setJoiningStageBusy] = useState(false);

  // Bannière cadeau & toasts
  const [activeGiftBanner, setActiveGiftBanner] = useState<{
    id: string;
    sender: string;
    giftName: string;
    icon: string;
    price: number;
  } | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // WebRTC / Agora RTC réel (support multi-participants)
  const [agoraStatus, setAgoraStatus] = useState<"idle" | "connecting" | "live" | "camera_only">("idle");
  const [hasCameraStream, setHasCameraStream] = useState(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [remoteVideoTracks, setRemoteVideoTracks] = useState<Record<string, any>>({});

  const agoraClientRef = useRef<any>(null);
  const localTracksRef = useRef<{ audioTrack: any; videoTrack: any } | null>(null);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const guestPrepVideoRef = useRef<HTMLVideoElement | null>(null);
  const previewStreamRef = useRef<MediaStream | null>(null);
  const hostContainerRef = useRef<HTMLDivElement | null>(null);
  const localGuestContainerRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const pendingTapsRef = useRef<number>(0);
  const prevPendingCountRef = useRef<number>(0);
  const lastGiftIdRef = useRef<string | null>(null);
  const viewerKeyRef = useRef<string>(`vk_${Math.random().toString(36).slice(2, 10)}`);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  }, []);

  // Charger les produits Thronhi du créateur (Pré-live et gestion Boutique Live)
  useEffect(() => {
    if (!isHostMode || !canHostLiveShop) return;
    fetch("/api/marketplace?mine=1", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.products)) {
          const activeProds: LiveShopProduct[] = data.products
            .filter((p: any) => p.status !== "paused")
            .map((p: any) => ({
              id: String(p.id),
              titre: p.titre,
              categorie: p.categorie || "Thronhi",
              type: p.type || "physique",
              prixFCFA: Number(p.prixFCFA || 0),
              stock: Number(p.stock ?? 0),
              nbVendus: Number(p.nbProduitsVendus || 0),
              imageUrl: p.imageUrl,
              description: p.description || "",
            }));
          setMyShopProducts(activeProds);
          setSelectedShopIds((prev) =>
            prev.length > 0 ? prev : activeProds.slice(0, 10).map((p) => p.id)
          );
        }
      })
      .catch(() => {});
  }, [isHostMode, canHostLiveShop]);

  // 1. Prévisualisation caméra réelle sur l'écran pré-live créateur OU préparation invité
  useEffect(() => {
    const needPreview =
      (phase === "setup" && !audioOnlyStart && !isVideoMuted) ||
      (guestPrepModalOpen && guestPrepMediaMode === "video");
    if (!needPreview) {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }
      return;
    }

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
        const el = guestPrepModalOpen ? guestPrepVideoRef.current : previewVideoRef.current;
        if (el) {
          el.srcObject = stream;
          el.play().catch(() => {});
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
  }, [phase, facingMode, audioOnlyStart, isVideoMuted, guestPrepModalOpen, guestPrepMediaMode]);

  // 2. Notification d'entrée dans la salle (/api/lives/room action=join)
  useEffect(() => {
    if (phase !== "live") return;
    if (!activeLiveId && !channelName) return;
    fetch("/api/lives/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "join",
        liveId: activeLiveId,
        channelName,
      }),
    }).catch(() => {});

    return () => {
      fetch("/api/lives/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "leave",
          liveId: activeLiveId,
          channelName,
          viewerKey: viewerKeyRef.current,
        }),
      }).catch(() => {});
    };
  }, [phase, activeLiveId, channelName]);

  // 3. Synchronisation temps réel de la salle (/api/lives/room toutes les 2,5 s)
  const syncRoom = useCallback(async () => {
    if (phase !== "live") return;
    if (!activeLiveId && !channelName) return;
    try {
      const qs = new URLSearchParams();
      if (activeLiveId) qs.set("liveId", activeLiveId);
      if (channelName) qs.set("channel", channelName);
      qs.set("viewerKey", viewerKeyRef.current);

      const res = await fetch(`/api/lives/room?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.success || !data.room) return;

      const r = data.room;
      if (!activeLiveId && r.id) setActiveLiveId(r.id);

      if (r.status === "ended" && !isHostMode) {
        showToast("Le créateur a terminé ce LIVE.");
        setPhase("ended");
        return;
      }

      if (data.myStatus?.isBanned && !isHostMode) {
        showToast("Vous avez été retiré de ce LIVE par la modération.");
        onClose?.();
        return;
      }

      setViewerCount(Number(r.viewersCount || 1));
      setPeakViewers(Number(r.peakViewers || 1));
      setTapsCount((prev) => Math.max(prev, Number(r.tapsCount || 0)));
      setTotalGiftsFCFA(Number(r.giftsTotalFCFA || 0));
      setAllowComments(Boolean(r.allowComments));
      setAllowGifts(Boolean(r.allowGifts));
      setGuestPolicy(r.guestPolicy || "all");
      setHideJoinEvents(Boolean(r.hideJoinEvents));
      setMaxGuests(Number(r.maxGuests || 8));
      setPinnedEvent(r.pinnedEvent || null);
      setRoomIsLiveShopping(Boolean(r.isLiveShopping));
      setPinnedProductId(r.pinnedProductId || null);
      setShoppingSalesCount(Number(r.shoppingSalesCount || 0));
      setShoppingRevenueFCFA(Number(r.shoppingRevenueFCFA || 0));
      if (Array.isArray(data.shoppingProducts)) {
        setShoppingProducts(data.shoppingProducts);
      }

      const nextGuests: LiveGuestItem[] = Array.isArray(data.guests) ? data.guests : [];
      setGuests(nextGuests);
      setMyGuestRequest(data.myGuestRequest || null);
      setModerators(Array.isArray(data.moderators) ? data.moderators : []);
      setTopDonors(Array.isArray(data.topDonors) ? data.topDonors : []);

      if (data.myStatus) {
        setMyModRights({
          isHost: Boolean(data.myStatus.isHost) || isHostMode,
          isModerator: Boolean(data.myStatus.isModerator),
          canManageComments: Boolean(data.myStatus.isHost || data.myStatus.canManageComments || isHostMode),
          canManageGuests: Boolean(data.myStatus.isHost || data.myStatus.canManageGuests || isHostMode),
          isMuted: Boolean(data.myStatus.isMuted),
        });
      }

      // Alerte visuelle & sonore côté créateur/modérateur lorsqu'une nouvelle demande arrive
      const pendingCnt = nextGuests.filter((g) => g.status === "pending").length;
      if ((isHostMode || data.myStatus?.canManageGuests) && pendingCnt > prevPendingCountRef.current) {
        playNotificationBeep();
        showToast(`Nouvelle demande de montée en co-live (${pendingCnt} en attente) !`);
      }
      prevPendingCountRef.current = pendingCnt;

      // Événements & bannière cadeau partagée pour toute la salle
      const nextEvents: LiveEventItem[] = Array.isArray(data.events) ? data.events : [];
      setEvents(nextEvents);
      const latestGift = [...nextEvents].reverse().find((ev) => ev.eventType === "gift");
      if (latestGift && latestGift.id !== lastGiftIdRef.current) {
        lastGiftIdRef.current = latestGift.id;
        setActiveGiftBanner({
          id: latestGift.id,
          sender: latestGift.userNom,
          giftName: latestGift.giftName || "Cadeau",
          icon: latestGift.giftIcon || "🎁",
          price: Number(latestGift.giftAmountFCFA || 0),
        });
        setTimeout(() => {
          setActiveGiftBanner((cur) => (cur?.id === latestGift.id ? null : cur));
        }, 4000);
      }
    } catch {
      // ignore transient network error
    }
  }, [phase, activeLiveId, channelName, isHostMode, onClose, showToast]);

  useEffect(() => {
    if (phase !== "live") return;
    syncRoom();
    const timer = setInterval(syncRoom, 2500);
    return () => clearInterval(timer);
  }, [phase, syncRoom]);

  // Auto-scroll chat sauf si l'utilisateur a touché le chat (pause au toucher)
  useEffect(() => {
    if (!chatPaused && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [events, chatPaused]);

  // 4. Synchronisation périodique des tapotages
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

  // 5. Réaction côté invité aux changements de statut (Accepté -> Modale Préparation ; Retiré -> Descente ; Mute distant)
  useEffect(() => {
    if (isHostMode || phase !== "live") return;
    if (myGuestRequest?.status === "accepted" && !isOnStageLocally && !guestPrepModalOpen) {
      setGuestPrepModalOpen(true);
      showToast("Le créateur a accepté votre demande ! Réglez votre micro/caméra pour monter.");
    }
    if (isOnStageLocally) {
      // Respecter mute micro/caméra imposé par le créateur
      if (myGuestRequest?.hostMutedAudio && localTracksRef.current?.audioTrack) {
        localTracksRef.current.audioTrack.setEnabled(false);
        setIsMicMuted(true);
      }
      if (myGuestRequest?.hostMutedVideo && localTracksRef.current?.videoTrack) {
        localTracksRef.current.videoTrack.setEnabled(false);
        setIsVideoMuted(true);
      }
      // Si retiré de la scène par le créateur
      if (!myGuestRequest || (myGuestRequest.status !== "on_stage" && myGuestRequest.status !== "accepted")) {
        handleLeaveStageLocal();
        showToast("Vous êtes descendu de la scène.");
      }
    }
  }, [myGuestRequest, isHostMode, phase, isOnStageLocally, guestPrepModalOpen, showToast]);

  // Nettoyage complet à la fermeture du composant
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

  // Attacher listeners Agora communs (flux distants multi-invités + renouvellement auto token C-02)
  const attachAgoraClientListeners = useCallback(
    (client: any, channel: string, roleGetter: () => "host" | "audience") => {
      client.on("user-published", async (user: any, mediaType: "audio" | "video") => {
        try {
          if (mediaType === "video" && lowDataMode) return;
          await client.subscribe(user, mediaType);
          const uidKey = String(user.uid);
          if (mediaType === "video" && user.videoTrack) {
            setRemoteVideoTracks((prev) => ({ ...prev, [uidKey]: user.videoTrack }));
            setHasCameraStream(true);
          }
          if (mediaType === "audio" && user.audioTrack) {
            user.audioTrack.play();
          }
        } catch {
          // ignore
        }
      });

      client.on("user-unpublished", (user: any, mediaType: "audio" | "video") => {
        if (mediaType === "video") {
          const uidKey = String(user.uid);
          setRemoteVideoTracks((prev) => {
            const copy = { ...prev };
            delete copy[uidKey];
            return copy;
          });
        }
      });

      client.on("user-left", (user: any) => {
        const uidKey = String(user.uid);
        setRemoteVideoTracks((prev) => {
          const copy = { ...prev };
          delete copy[uidKey];
          return copy;
        });
      });

      // Renouvellement automatique du token avant expiration (empêche coupure à 30 min — C-02)
      client.on("token-privilege-will-expire", async () => {
        try {
          const role = roleGetter();
          const res = await fetch(
            `/api/agora/token?channel=${encodeURIComponent(channel)}&role=${role}`
          );
          const data = await res.json().catch(() => ({}));
          if (data?.success && data?.token) {
            await client.renewToken(data.token);
          }
        } catch {
          // ignore
        }
      });
    },
    [lowDataMode]
  );

  // 6. Démarrer le LIVE (Créateur)
  const handleGoLive = async () => {
    setAgoraStatus("connecting");
    let ch = channelName;
    let createdLiveId = activeLiveId;

    try {
      const res = await fetch("/api/lives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start",
          title: liveTitle.trim() || `LIVE de ${hostDisplayName}`,
          category: liveCategory,
          visibility,
          allowComments,
          allowGifts,
          guestPolicy,
          audioOnly: audioOnlyStart,
          maxGuests,
          isLiveShopping: enableLiveShopping && selectedShopIds.length > 0,
          shoppingProductIds: enableLiveShopping ? selectedShopIds : [],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok && (res.status === 402 || res.status === 403)) {
        setAgoraStatus("idle");
        openPaywallModal({
          code: data?.code,
          message:
            data?.error || "Un droit ou un abonnement actif est requis pour lancer un Live.",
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
      // poursuit fallback
    }

    if (previewStreamRef.current) {
      previewStreamRef.current.getTracks().forEach((t) => t.stop());
      previewStreamRef.current = null;
    }

    setLiveStartedAt(Date.now());
    setPhase("live");

    try {
      const tokenRes = await fetch(`/api/agora/token?channel=${encodeURIComponent(ch)}&role=host`);
      const tokenData = await tokenRes.json().catch(() => ({}));
      const AgoraRTC = await getAgoraRTC();

      if (AgoraRTC && tokenData?.success && tokenData?.appId && tokenData?.token) {
        if (typeof AgoraRTC.setLogLevel === "function") AgoraRTC.setLogLevel(4);
        const client = AgoraRTC.createClient({ mode: "live", codec: "vp8" });
        agoraClientRef.current = client;
        await client.setClientRole("host");
        attachAgoraClientListeners(client, ch, () => "host");

        await client.join(tokenData.appId, tokenData.channelName, tokenData.token, null);

        if (audioOnlyStart || isVideoMuted) {
          const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
          if (isMicMuted) audioTrack.setEnabled(false);
          localTracksRef.current = { audioTrack, videoTrack: null };
          await client.publish([audioTrack]);
          setHasCameraStream(false);
        } else {
          const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
          if (isMicMuted) audioTrack.setEnabled(false);
          localTracksRef.current = { audioTrack, videoTrack };
          await client.publish([audioTrack, videoTrack]);
          setHasCameraStream(true);
          setTimeout(() => {
            if (hostContainerRef.current) videoTrack.play(hostContainerRef.current);
          }, 120);
        }
        setAgoraStatus("live");
        return;
      }
    } catch {
      // Fallback caméra native
    }

    try {
      if (!audioOnlyStart) {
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
      } else {
        setAgoraStatus("camera_only");
      }
    } catch {
      setHasCameraStream(false);
      setAgoraStatus("camera_only");
    }
  };

  // 7. Connexion Spectateur (Audience)
  useEffect(() => {
    if (isHostMode || phase !== "live") return;
    let active = true;

    async function joinAsViewer() {
      try {
        setAgoraStatus("connecting");
        const tokenRes = await fetch(
          `/api/agora/token?channel=${encodeURIComponent(channelName)}&role=audience`
        );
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
        attachAgoraClientListeners(client, channelName, () =>
          isOnStageLocally ? "host" : "audience"
        );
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
  }, [isHostMode, phase, channelName, attachAgoraClientListeners]);

  // 8. Invité accepté -> « Rejoindre le live » (promotion réelle en Publisher Agora !)
  const handleConfirmJoinStage = async () => {
    setJoiningStageBusy(true);
    try {
      if (previewStreamRef.current) {
        previewStreamRef.current.getTracks().forEach((t) => t.stop());
        previewStreamRef.current = null;
      }

      const tokenRes = await fetch(
        `/api/agora/token?channel=${encodeURIComponent(channelName)}&role=host`
      );
      const tokenData = await tokenRes.json().catch(() => ({}));
      if (!tokenRes.ok || !tokenData?.success) {
        showToast(tokenData?.error || "Impossible d'obtenir l'autorisation de montée.");
        setJoiningStageBusy(false);
        return;
      }

      let joinedUid = String(currentUser?.id || Date.now());
      const AgoraRTC = await getAgoraRTC();
      const client = agoraClientRef.current;

      if (AgoraRTC && client && tokenData.token) {
        await client.renewToken(tokenData.token).catch(() => {});
        await client.setClientRole("host");
        if (guestPrepMediaMode === "audio") {
          const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
          localTracksRef.current = { audioTrack, videoTrack: null };
          await client.publish([audioTrack]);
          setIsVideoMuted(true);
        } else {
          const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
          localTracksRef.current = { audioTrack, videoTrack };
          await client.publish([audioTrack, videoTrack]);
          setIsVideoMuted(false);
          setTimeout(() => {
            if (localGuestContainerRef.current) {
              videoTrack.play(localGuestContainerRef.current);
            }
          }, 150);
        }
        joinedUid = String(client.uid || joinedUid);
      }

      await fetch("/api/lives/room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_join_stage",
          liveId: activeLiveId,
          channelName,
          mediaMode: guestPrepMediaMode,
          agoraUid: joinedUid,
        }),
      });

      setIsOnStageLocally(true);
      setGuestPrepModalOpen(false);
      showToast("Vous êtes monté en direct sur la scène !");
      syncRoom();
    } catch {
      showToast("Impossible d'activer votre caméra/micro pour monter.");
    } finally {
      setJoiningStageBusy(false);
    }
  };

  // Descendre de scène (pour un invité) sans quitter le live
  const handleLeaveStageLocal = async () => {
    try {
      if (localTracksRef.current) {
        const tracks = [localTracksRef.current.audioTrack, localTracksRef.current.videoTrack].filter(Boolean);
        if (agoraClientRef.current && tracks.length > 0) {
          await agoraClientRef.current.unpublish(tracks).catch(() => {});
        }
        localTracksRef.current.audioTrack?.close();
        localTracksRef.current.videoTrack?.close();
        localTracksRef.current = null;
      }
      if (agoraClientRef.current && !isHostMode) {
        await agoraClientRef.current.setClientRole("audience").catch(() => {});
      }
    } catch {
      // ignore
    }
    setIsOnStageLocally(false);
  };

  const handleGuestLeaveStage = async () => {
    await handleLeaveStageLocal();
    await fetch("/api/lives/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "leave_stage", liveId: activeLiveId, channelName }),
    }).catch(() => {});
    syncRoom();
  };

  // Terminer le live (Créateur -> écran résumé fin de live) ou Quitter (Spectateur)
  const handleEndLive = async () => {
    if (localTracksRef.current) {
      localTracksRef.current.audioTrack?.close();
      localTracksRef.current.videoTrack?.close();
      localTracksRef.current = null;
    }
    if (agoraClientRef.current) {
      await agoraClientRef.current.leave().catch(() => {});
      agoraClientRef.current = null;
    }
    if (isHostMode && activeLiveId) {
      await fetch("/api/lives", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "end", liveId: activeLiveId }),
      }).catch(() => {});
      setPhase("ended");
      return;
    }
    onClose?.();
  };

  // Contrôles micro / caméra
  const toggleMic = () => {
    const next = !isMicMuted;
    setIsMicMuted(next);
    if (localTracksRef.current?.audioTrack) {
      localTracksRef.current.audioTrack.setEnabled(!next);
    }
  };

  const toggleCamera = () => {
    const next = !isVideoMuted;
    setIsVideoMuted(next);
    if (localTracksRef.current?.videoTrack) {
      localTracksRef.current.videoTrack.setEnabled(!next);
    }
  };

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

  // Actions API de la salle
  const postRoomAction = async (payload: Record<string, any>) => {
    const res = await fetch("/api/lives/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ liveId: activeLiveId, channelName, ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      showToast(data?.error || "Action impossible.");
      return null;
    }
    return data;
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputComment.trim()) return;
    if (!currentUser) {
      showToast("Connectez-vous pour commenter pendant le LIVE.");
      return;
    }
    const text = inputComment.trim();
    setInputComment("");
    const res = await postRoomAction({ action: "comment", text });
    if (res) syncRoom();
  };

  const handleRequestStage = async () => {
    if (!currentUser) {
      showToast("Connectez-vous pour demander à monter en co-live.");
      return;
    }
    if (myGuestRequest?.status === "pending") {
      await postRoomAction({ action: "cancel_stage" });
      showToast("Demande de montée annulée.");
      syncRoom();
      return;
    }
    const res = await postRoomAction({ action: "request_stage" });
    if (res) {
      showToast("Demande de montée envoyée au créateur !");
      syncRoom();
    }
  };

  const handleSendGift = async (gift: (typeof LIVE_GIFTS)[number]) => {
    if (!currentUser) {
      showToast("Connectez-vous pour envoyer un cadeau pendant le LIVE.");
      return;
    }
    const res = await postRoomAction({
      action: "send_gift",
      giftName: gift.name,
      giftIcon: gift.icon,
      amountFCFA: gift.price,
    });
    if (res?.success) {
      if (typeof res.soldeApresFCFA === "number") {
        onBalanceUpdate?.(res.soldeApresFCFA);
      }
      setShowGiftDrawer(false);
      syncRoom();
    }
  };

  const handleShareLive = () => {
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/?tab=tognon&live=${activeLiveId || channelName}`
        : "";
    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({ title: liveTitle, text: `Rejoignez le LIVE de ${hostDisplayName}`, url: shareUrl }).catch(() => {});
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
      showToast("Lien du LIVE copié !");
    }
  };

  const handleOpenCheckout = (prod: LiveShopProduct) => {
    const bal = currentUser?.walletBalance ?? 0;
    setCheckoutProduct(prod);
    setCheckoutQty(1);
    setCheckoutPayMethod(bal >= prod.prixFCFA ? "wallet" : "moneroo");
    setShowShopDrawer(true);
  };

  const handleConfirmLivePurchase = async () => {
    if (!checkoutProduct) return;
    if (!currentUser) {
      showToast("Connectez-vous pour commander ce produit.");
      return;
    }
    const totalFCFA = checkoutProduct.prixFCFA * checkoutQty;
    setCheckoutBusy(true);
    try {
      if (checkoutPayMethod === "wallet") {
        const res = await postRoomAction({
          action: "buy_product_wallet",
          productId: checkoutProduct.id,
          quantity: checkoutQty,
        });
        if (res?.success) {
          if (typeof res.soldeApresFCFA === "number") {
            onBalanceUpdate?.(res.soldeApresFCFA);
          }
          showToast(res.message || "Commande validée !");
          setCheckoutProduct(null);
          setShowShopDrawer(false);
          syncRoom();
        }
      } else {
        // Paiement Moneroo (Mobile Money / Carte) — ouvre le guichet sécurisé
        const mRes = await fetch("/api/payments/moneroo/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amountFCFA: totalFCFA,
            description: `Live Shopping Thronhi : ${checkoutProduct.titre} x${checkoutQty}`,
            customerEmail: currentUser.email || "client@thron.site",
            customerFirstName: currentUser.prenom || "Client",
            customerLastName: currentUser.nom || "Thron",
            metadata: {
              source: "live_shopping",
              liveId: activeLiveId,
              productId: checkoutProduct.id,
              quantity: checkoutQty,
            },
          }),
        });
        const mData = await mRes.json().catch(() => ({}));
        if (mRes.ok && mData?.checkoutUrl) {
          window.open(mData.checkoutUrl, "_blank", "noopener,noreferrer");
          showToast("Page de paiement Moneroo ouverte dans un nouvel onglet.");
          setCheckoutProduct(null);
          setShowShopDrawer(false);
        } else {
          showToast(mData?.error || "Impossible d'initialiser Moneroo.");
        }
      }
    } catch {
      showToast("Erreur réseau lors de la commande.");
    } finally {
      setCheckoutBusy(false);
    }
  };

  const pinnedProduct =
    shoppingProducts.find((p) => p.id === pinnedProductId) ||
    (roomIsLiveShopping && shoppingProducts.length > 0 ? shoppingProducts[0] : null);

  const onStageGuests = guests.filter((g) => g.status === "on_stage");
  const pendingGuests = guests.filter((g) => g.status === "pending");
  const acceptedGuests = guests.filter((g) => g.status === "accepted");
  const totalParticipants = 1 + onStageGuests.length;
  const remoteTrackEntries = Object.entries(remoteVideoTracks);

  // Calcul automatique de la classe de grille (1 à 9 participants)
  const getGridClass = () => {
    if (layoutMode === "spotlight" && totalParticipants >= 2) {
      return "grid grid-cols-2 grid-rows-2 gap-0.5 bg-slate-900";
    }
    if (layoutMode === "grid" && totalParticipants >= 2) {
      return totalParticipants <= 4
        ? "grid grid-cols-2 gap-0.5 bg-slate-900"
        : "grid grid-cols-3 gap-0.5 bg-slate-900";
    }
    if (totalParticipants === 1) return "";
    if (totalParticipants === 2) return "grid grid-cols-2 gap-0.5 bg-slate-900";
    if (totalParticipants === 3) return "grid grid-cols-2 grid-rows-2 gap-0.5 bg-slate-900";
    if (totalParticipants === 4) return "grid grid-cols-2 grid-rows-2 gap-0.5 bg-slate-900";
    if (totalParticipants <= 6) return "grid grid-cols-2 grid-rows-3 gap-0.5 bg-slate-900";
    return "grid grid-cols-3 grid-rows-3 gap-0.5 bg-slate-900";
  };

  const hostSpanClass =
    (layoutMode === "auto" && totalParticipants === 3) ||
    (layoutMode === "spotlight" && totalParticipants >= 3)
      ? "row-span-2"
      : "";

  // ============================================================================
  // ÉCRAN 3 : RÉSUMÉ DE FIN DE LIVE (STATISTIQUES RÉELLES)
  // ============================================================================
  if (phase === "ended") {
    const durationMin = Math.max(1, Math.round((Date.now() - liveStartedAt) / 60000));
    const commentsCount = events.filter((e) => e.eventType === "comment").length;
    return (
      <div className="fixed inset-0 z-[75] bg-[#090A0F] text-white flex items-center justify-center p-4 font-sans">
        <div className="w-full max-w-md bg-[#0A1628] border border-slate-800 rounded-3xl p-6 space-y-5 shadow-2xl text-center">
          <div className="w-16 h-16 rounded-full mx-auto overflow-hidden border-2 border-blue-500">
            <img src={hostDisplayPhoto} alt={hostDisplayName} className="w-full h-full object-cover" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-blue-400">
              LIVE Terminé
            </span>
            <h3 className="font-serif text-xl font-bold mt-1">{liveTitle}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{hostDisplayName}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-left">
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3 text-blue-400" /> Durée
              </span>
              <strong className="text-lg font-black">{durationMin} min</strong>
            </div>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3 text-blue-400" /> Pic spectateurs
              </span>
              <strong className="text-lg font-black">{peakViewers}</strong>
            </div>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Heart className="w-3 h-3 text-blue-400" /> Tapotages / Chat
              </span>
              <strong className="text-lg font-black">
                {tapsCount} / {commentsCount}
              </strong>
            </div>
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Gift className="w-3 h-3 text-blue-400" /> Cadeaux reçus
              </span>
              <strong className="text-lg font-black text-blue-300">
                {formatPrice(totalGiftsFCFA)}
              </strong>
            </div>
          </div>

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleShareLive}
              className="flex-1 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-4 h-4" /> Partager
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // ÉCRAN 1 : PRÉ-LIVE CRÉATEUR ENRICHI
  // ============================================================================
  if (phase === "setup") {
    return (
      <div className="fixed inset-0 z-[70] bg-[#090A0F] text-white flex flex-col items-center justify-between overflow-y-auto font-sans">
        <div className="absolute inset-0 bg-[#0A1628]">
          <video
            ref={previewVideoRef}
            muted
            playsInline
            autoPlay
            className={`w-full h-full object-cover ${
              mirrorCamera && facingMode === "user" ? "-scale-x-100" : ""
            } ${hasCameraStream && !isVideoMuted && !audioOnlyStart ? "opacity-100" : "opacity-0"}`}
          />
          {(!hasCameraStream || isVideoMuted || audioOnlyStart) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#0A1628] via-[#090A0F] to-black">
              <img
                src={hostDisplayPhoto}
                alt={hostDisplayName}
                className="w-28 h-28 rounded-full object-cover border-4 border-blue-500 shadow-2xl mb-3"
              />
              <p className="text-sm font-bold text-white">{hostDisplayName}</p>
              <p className="text-xs text-slate-400 mt-0.5">
                {audioOnlyStart ? "Mode Audio seul activé" : `${hostDisplayGrade} • ${hostDisplayLignee}`}
              </p>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/75 via-transparent to-black/90 pointer-events-none" />
        </div>

        {/* Barre supérieure Pre-Live */}
        <div className="relative z-10 w-full max-w-md px-4 pt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-black/55 hover:bg-black/80 text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="px-3 py-1 rounded-full bg-blue-600/90 text-white text-xs font-extrabold tracking-wider flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5" /> PRÉPARER MON LIVE
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMirrorCamera((m) => !m)}
              className={`p-2 rounded-full text-white cursor-pointer ${
                mirrorCamera ? "bg-blue-600/80" : "bg-black/55"
              }`}
              title="Effet miroir caméra"
            >
              <FlipHorizontal2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setFacingMode((f) => (f === "user" ? "environment" : "user"))}
              className="p-2 rounded-full bg-black/55 hover:bg-black/80 text-white cursor-pointer"
              title="Retourner la caméra"
            >
              <SwitchCamera className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Carte centrale titre + visibilité + options */}
        <div className="relative z-10 w-full max-w-md px-4 space-y-3 my-auto py-4">
          <div className="bg-black/65 backdrop-blur-md rounded-2xl p-4 border border-white/15 space-y-3">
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

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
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

            {/* Visibilité & Audio seul */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              {[
                { id: "public" as const, label: "Public" },
                { id: "followers" as const, label: "Followers" },
                { id: "private" as const, label: "Privé" },
              ].map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVisibility(v.id)}
                  className={`py-1.5 rounded-xl text-[11px] font-bold cursor-pointer border ${
                    visibility === v.id
                      ? "bg-blue-600 text-white border-blue-400"
                      : "bg-white/5 text-slate-300 border-white/10"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShowPreLiveOptions((o) => !o)}
              className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Settings className="w-3.5 h-3.5 text-blue-400" /> Options du Live (Multi-invités, Chat, Cadeaux)
              </span>
              <span className="text-blue-300">{showPreLiveOptions ? "Masquer" : "Configurer"}</span>
            </button>

            {showPreLiveOptions && (
              <div className="space-y-2.5 pt-2 border-t border-white/10 text-xs">
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Autoriser les commentaires</span>
                  <input
                    type="checkbox"
                    checked={allowComments}
                    onChange={(e) => setAllowComments(e.target.checked)}
                    className="accent-blue-600 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between cursor-pointer">
                  <span>Autoriser les cadeaux / dons</span>
                  <input
                    type="checkbox"
                    checked={allowGifts}
                    onChange={(e) => setAllowGifts(e.target.checked)}
                    className="accent-blue-600 w-4 h-4"
                  />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <span>Demandes de montée</span>
                  <select
                    value={guestPolicy}
                    onChange={(e) => setGuestPolicy(e.target.value as any)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white"
                  >
                    <option value="all">Tous les spectateurs</option>
                    <option value="followers">Followers uniquement</option>
                    <option value="off">Désactivées</option>
                  </select>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Invités max sur scène (2 à 9 au total)</span>
                  <select
                    value={maxGuests}
                    onChange={(e) => setMaxGuests(Number(e.target.value))}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white"
                  >
                    {[1, 2, 3, 5, 8].map((n) => (
                      <option key={n} value={n}>
                        Jusqu&apos;à {n} invité(s) ({n + 1} à l&apos;écran)
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Option relayer une Cagnotte / Allodo ou un Zindo (5 000 F CFA — 100% crédité au Wallet du temple bénéficiaire) */}
            {availableCampaigns.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1.5 text-xs">
                <label className="block font-bold text-blue-300 text-[11px]">
                  Relayer une Cagnotte / Allodo ou un Zindo (optionnel)
                </label>
                <select
                  value={liveCampaign?.id || ""}
                  onChange={(e) => {
                    const found = availableCampaigns.find((c) => c.id === e.target.value) || null;
                    setLiveCampaign(found);
                    if (found) {
                      setLiveTitle(`${found.kind === "zindo" ? "LIVE Zindo" : "LIVE Cagnotte"} : ${found.title}`);
                    }
                  }}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-[11px] text-white"
                >
                  <option value="">Aucune collecte associée</option>
                  {availableCampaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      [{c.kind === "zindo" ? "Zindo" : "Cagnotte"}] {c.title} — {c.beneficiaryTempleNom}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Option Live Shopping (Vente Thronhi) pour propriétaires de Temple / Lignée */}
            {canHostLiveShop && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                    <ShoppingBag className="w-3.5 h-3.5 text-blue-400" />
                    Mode Live Shopping (Vente Thronhi)
                  </span>
                  <input
                    type="checkbox"
                    checked={enableLiveShopping}
                    onChange={(e) => setEnableLiveShopping(e.target.checked)}
                    className="accent-blue-600 w-4 h-4"
                  />
                </label>
                {enableLiveShopping && (
                  myShopProducts.length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      Aucun produit actif trouvé dans votre boutique Thronhi. Créez d&apos;abord vos articles dans Thronhi.
                    </p>
                  ) : (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {myShopProducts.map((p) => {
                        const checked = selectedShopIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              setSelectedShopIds((prev) =>
                                prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                              )
                            }
                            className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border text-[10px] font-bold whitespace-nowrap cursor-pointer transition-transform active:scale-[0.97] ${
                              checked
                                ? "bg-blue-600/30 border-blue-400 text-white"
                                : "bg-white/5 border-white/10 text-slate-300"
                            }`}
                          >
                            <img src={p.imageUrl} alt="" className="w-5 h-5 rounded-md object-cover" />
                            <span className="max-w-[90px] truncate">{p.titre}</span>
                            <span className="text-blue-300">{formatPrice(p.prixFCFA)}</span>
                          </button>
                        );
                      })}
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          {/* Contrôles caméra / micro / audio seul */}
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={toggleMic}
              className={`flex flex-col items-center gap-1 px-3.5 py-2 rounded-2xl text-[11px] font-bold cursor-pointer ${
                isMicMuted ? "bg-slate-800 text-slate-400" : "bg-black/60 text-white border border-white/15"
              }`}
            >
              {isMicMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{isMicMuted ? "Micro off" : "Micro on"}</span>
            </button>
            <button
              type="button"
              onClick={toggleCamera}
              className={`flex flex-col items-center gap-1 px-3.5 py-2 rounded-2xl text-[11px] font-bold cursor-pointer ${
                isVideoMuted || audioOnlyStart
                  ? "bg-slate-800 text-slate-400"
                  : "bg-black/60 text-white border border-white/15"
              }`}
            >
              {isVideoMuted || audioOnlyStart ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
              <span>{isVideoMuted || audioOnlyStart ? "Caméra off" : "Caméra on"}</span>
            </button>
            <button
              type="button"
              onClick={() => setAudioOnlyStart((a) => !a)}
              className={`flex flex-col items-center gap-1 px-3.5 py-2 rounded-2xl text-[11px] font-bold cursor-pointer ${
                audioOnlyStart
                  ? "bg-blue-600 text-white border border-blue-400"
                  : "bg-black/60 text-white border border-white/15"
              }`}
            >
              <Radio className="w-4 h-4" />
              <span>Audio seul</span>
            </button>
          </div>
        </div>

        {/* Bouton Passer en direct */}
        <div className="relative z-10 w-full max-w-md px-6 pb-8 space-y-2 text-center">
          <button
            type="button"
            onClick={handleGoLive}
            disabled={agoraStatus === "connecting"}
            className="w-full py-3.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-sm shadow-2xl shadow-blue-600/40 flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98] transition-transform"
          >
            <Radio className="w-4 h-4 animate-pulse" />
            <span>{agoraStatus === "connecting" ? "Connexion au studio LIVE..." : "Passer en direct"}</span>
          </button>
          <p className="text-[11px] text-slate-300">
            Diffusion en direct sous votre compte <strong>{hostDisplayName}</strong> • Agora RTC
          </p>
        </div>
      </div>
    );
  }

  // ============================================================================
  // ÉCRAN 2 : STUDIO LIVE TEMPS RÉEL (GRILLES 1 À 9 + MULTI-INVITÉS + MODÉRATION)
  // ============================================================================
  return (
    <div className="fixed inset-0 z-[70] bg-[#090A0F] text-white flex items-center justify-center font-sans overflow-hidden">
      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[90] bg-blue-600 text-white text-xs font-bold px-4 py-2 rounded-full shadow-2xl max-w-[90vw] text-center">
          {toastMsg}
        </div>
      )}

      {/* Conteneur principal vertical 9:16 sur PC / plein écran sur mobile */}
      <div
        onClick={handleTapScreen}
        className="relative w-full h-full lg:max-w-[480px] lg:h-[94vh] lg:rounded-3xl overflow-hidden bg-black lg:border lg:border-slate-800 shadow-2xl select-none"
      >
        {/* ZONE VIDÉO : GRILLE DYNAMIQUE AUTOMATIQUE (1 À 9 PARTICIPANTS) */}
        <div className={`absolute inset-0 ${getGridClass()}`}>
          {/* Tuile #1 : Créateur principal */}
          <div className={`relative w-full h-full bg-[#0A1628] overflow-hidden ${hostSpanClass}`}>
            {isHostMode ? (
              <>
                <div ref={hostContainerRef} className="w-full h-full object-cover" />
                {agoraStatus === "camera_only" && (
                  <video
                    ref={previewVideoRef}
                    muted
                    playsInline
                    autoPlay
                    className={`absolute inset-0 w-full h-full object-cover ${
                      hasCameraStream && !isVideoMuted ? "opacity-100" : "opacity-0"
                    }`}
                  />
                )}
              </>
            ) : remoteTrackEntries[0] && !lowDataMode ? (
              <RemoteVideoTile videoTrack={remoteTrackEntries[0][1]} />
            ) : null}

            {((isHostMode && (!hasCameraStream || isVideoMuted || audioOnlyStart)) ||
              (!isHostMode && (!remoteTrackEntries[0] || lowDataMode))) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#0A1628] to-[#090A0F] p-3 text-center">
                <img
                  src={hostDisplayPhoto}
                  alt={hostDisplayName}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-blue-500 shadow-xl mb-2"
                />
                <p className="text-xs sm:text-sm font-bold text-white truncate max-w-full">{hostDisplayName}</p>
                <span className="mt-1 px-2 py-0.5 rounded-full bg-blue-600/20 border border-blue-500/40 text-blue-300 text-[10px] font-bold">
                  {lowDataMode ? "MODE DONNÉES RÉDUITES • AUDIO" : "EN DIRECT • AUDIO ACTIF"}
                </span>
              </div>
            )}

            {totalParticipants > 1 && (
              <div className="absolute bottom-2 left-2 z-20 px-2 py-0.5 rounded-full bg-black/70 text-[10px] font-bold text-white flex items-center gap-1">
                <Crown className="w-3 h-3 text-blue-400" />
                <span className="truncate max-w-[110px]">{hostDisplayName}</span>
                {lockHostPosition && <Lock className="w-2.5 h-2.5 text-slate-300" />}
              </div>
            )}
          </div>

          {/* Tuiles #2..#9 : Invités réellement montés sur scène */}
          {onStageGuests.slice(0, 8).map((guest, idx) => {
            const isMe = Boolean(currentUser?.id && guest.userId === String(currentUser.id));
            const remoteEntry = !isMe
              ? remoteTrackEntries.find(([uid]) => guest.agoraUid && uid === guest.agoraUid) ||
                remoteTrackEntries[isHostMode ? idx : idx + 1]
              : null;

            return (
              <div
                key={guest.id}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full h-full bg-slate-950 overflow-hidden flex flex-col items-center justify-center border border-slate-800/60"
              >
                {isMe && isOnStageLocally && !isVideoMuted && guest.mediaMode === "video" ? (
                  <div ref={localGuestContainerRef} className="absolute inset-0 w-full h-full" />
                ) : remoteEntry && !guest.hostMutedVideo && !lowDataMode ? (
                  <RemoteVideoTile videoTrack={remoteEntry[1]} className="absolute inset-0 w-full h-full" />
                ) : (
                  <div className="relative z-10 flex flex-col items-center text-center p-2">
                    <img
                      src={guest.userPhoto}
                      alt={guest.userNom}
                      className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover border-2 border-blue-400 shadow-lg mb-1.5"
                    />
                    <p className="text-[11px] font-bold text-white truncate max-w-[110px]">{guest.userNom}</p>
                    <span className="text-[9px] text-blue-300 font-semibold">
                      {guest.mediaMode === "audio" ? "Audio en direct" : "Co-hôte"}
                    </span>
                  </div>
                )}

                {/* Badge nom + micro invité */}
                <div className="absolute bottom-1.5 left-1.5 right-1.5 z-20 flex items-center justify-between gap-1">
                  <span className="px-2 py-0.5 rounded-full bg-black/75 text-[10px] font-bold text-white truncate flex items-center gap-1">
                    {guest.hostMutedAudio && <MicOff className="w-2.5 h-2.5 text-slate-400" />}
                    <span className="truncate">{guest.userNom}</span>
                  </span>

                  {/* Contrôles créateur/modérateur sur cet invité */}
                  {myModRights.canManageGuests && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await postRoomAction({ action: "mute_guest_audio", targetUserId: guest.userId });
                          syncRoom();
                        }}
                        className="p-1 rounded-full bg-black/75 hover:bg-blue-600 text-white cursor-pointer"
                        title="Couper/activer le micro de l'invité"
                      >
                        {guest.hostMutedAudio ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await postRoomAction({ action: "mute_guest_video", targetUserId: guest.userId });
                          syncRoom();
                        }}
                        className="p-1 rounded-full bg-black/75 hover:bg-blue-600 text-white cursor-pointer"
                        title="Couper/activer la caméra de l'invité"
                      >
                        {guest.hostMutedVideo ? <VideoOff className="w-3 h-3" /> : <Video className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await postRoomAction({ action: "remove_guest", targetUserId: guest.userId });
                          showToast(`${guest.userNom} a été retiré de la scène.`);
                          syncRoom();
                        }}
                        className="p-1 rounded-full bg-black/75 hover:bg-slate-700 text-white cursor-pointer"
                        title="Retirer de la scène"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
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

        {/* BANNIÈRE ANIMÉE DE CADEAU (SYNCHRONISÉE POUR TOUTE LA SALLE) */}
        {activeGiftBanner && (
          <div className="absolute top-24 left-3 right-3 z-30 bg-gradient-to-r from-blue-600 to-[#0A1628] border border-blue-400/50 rounded-2xl p-3 shadow-2xl flex items-center gap-3 animate-fade-in">
            <span className="text-3xl">{activeGiftBanner.icon}</span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate">{activeGiftBanner.sender}</p>
              <p className="text-[11px] text-blue-200">
                a offert <strong>{activeGiftBanner.giftName}</strong> ({formatPrice(activeGiftBanner.price)})
              </p>
            </div>
          </div>
        )}

        {/* BARRE SUPÉRIEURE */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3 inset-x-3 z-30 flex items-center justify-between gap-2"
        >
          {/* Pilule Créateur */}
          <div className="flex items-center gap-2 bg-black/55 backdrop-blur-md rounded-full pl-1 pr-2.5 py-1 border border-white/15 max-w-[58%]">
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
                {totalGiftsFCFA > 0 && <span>• {formatPrice(totalGiftsFCFA)}</span>}
              </p>
            </div>
            {!isHostMode && (
              <button
                type="button"
                onClick={() => setIsFollowingHost((f) => !f)}
                className={`ml-1 px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer flex-shrink-0 ${
                  isFollowingHost ? "bg-slate-700 text-white" : "bg-blue-600 text-white"
                }`}
              >
                {isFollowingHost ? "Suivi" : "Suivre"}
              </button>
            )}
          </div>

          {/* Spectateurs + Paramètres/Partage + Quitter */}
          <div className="flex items-center gap-1">
            <div className="px-2 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[11px] font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
              <Users className="w-3 h-3 text-slate-300" />
              <span>{viewerCount}</span>
            </div>
            <button
              type="button"
              onClick={handleShareLive}
              className="p-2 rounded-full bg-black/60 hover:bg-black text-white border border-white/15 cursor-pointer"
              title="Partager le lien du LIVE"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettingsDrawer(true)}
              className="p-2 rounded-full bg-black/60 hover:bg-black text-white border border-white/15 cursor-pointer"
              title="Paramètres, Qualité & Modération"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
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

        {/* BADGE TITRE + STATUT DEMANDE INVITÉ + ALERTES CRÉATEUR */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-16 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-1.5"
        >
          <span className="px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-sm text-[10px] font-semibold text-slate-200 truncate max-w-[60%]">
            {liveTitle}
          </span>

          {/* Alerte persistante côté créateur/modérateur quand des demandes attendent */}
          {myModRights.canManageGuests && pendingGuests.length > 0 && (
            <button
              type="button"
              onClick={() => setShowGuestsDrawer(true)}
              className="px-2.5 py-1 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-extrabold flex items-center gap-1 shadow-lg animate-pulse cursor-pointer"
            >
              <UserPlus className="w-3 h-3" />
              <span>{pendingGuests.length} demande(s) à valider</span>
            </button>
          )}

          {/* Statut temps réel côté spectateur */}
          {!isHostMode && myGuestRequest && (
            <div className="flex items-center gap-1">
              {myGuestRequest.status === "pending" && (
                <button
                  type="button"
                  onClick={handleRequestStage}
                  className="px-2.5 py-1 rounded-full bg-blue-600/90 text-white text-[10px] font-bold cursor-pointer"
                >
                  Demande en attente • Annuler
                </button>
              )}
              {myGuestRequest.status === "accepted" && !isOnStageLocally && (
                <button
                  type="button"
                  onClick={() => setGuestPrepModalOpen(true)}
                  className="px-2.5 py-1 rounded-full bg-blue-600 text-white text-[10px] font-extrabold animate-pulse cursor-pointer"
                >
                  Acceptée ! Rejoindre la scène
                </button>
              )}
              {myGuestRequest.status === "rejected" && (
                <span className="px-2.5 py-1 rounded-full bg-slate-800/90 text-slate-200 text-[10px] font-bold">
                  Demande refusée
                </span>
              )}
              {isOnStageLocally && (
                <button
                  type="button"
                  onClick={handleGuestLeaveStage}
                  className="px-2.5 py-1 rounded-full bg-slate-900/90 border border-white/25 text-white text-[10px] font-bold cursor-pointer"
                >
                  Sur scène • Descendre
                </button>
              )}
            </div>
          )}
        </div>

        {/* COMMENTAIRE ÉPINGLÉ */}
        {pinnedEvent && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-[17.5rem] left-3 right-3 z-20 bg-[#0A1628]/90 backdrop-blur-md border border-blue-500/40 rounded-2xl px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <Pin className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
              <span className="font-bold text-blue-300 flex-shrink-0">{pinnedEvent.userNom} :</span>
              <span className="text-white truncate">{pinnedEvent.content}</span>
            </div>
            {myModRights.canManageComments && (
              <button
                type="button"
                onClick={async () => {
                  await postRoomAction({ action: "pin_comment", eventId: "" });
                  syncRoom();
                }}
                className="text-slate-400 hover:text-white cursor-pointer"
                title="Désépingler"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* FLUX DE CHAT & ÉVÉNEMENTS TEMPS RÉEL (S'AJUSTE PROPREMENT AU-DESSUS DE LA CAPSULE PRODUIT) */}
        <div
          ref={chatScrollRef}
          onClick={(e) => e.stopPropagation()}
          onTouchStart={() => setChatPaused(true)}
          onMouseDown={() => setChatPaused(true)}
          className={`absolute left-3 right-14 z-20 max-h-44 overflow-y-auto space-y-1.5 pr-2 no-scrollbar transition-[bottom] duration-200 ease-out ${
            pinnedProduct && !pinnedCardMinimized ? "bottom-[5.75rem]" : "bottom-20"
          }`}
        >
          {events.length === 0 ? (
            <p className="inline-block px-3 py-1.5 rounded-2xl bg-black/50 text-[11px] text-slate-300">
              Bienvenue dans le LIVE de <strong>{hostDisplayName}</strong>. Tapotez l&apos;écran ou commentez !
            </p>
          ) : (
            events
              .filter((ev) => !(hideJoinEvents && ev.eventType === "join"))
              .map((ev) => {
                const isSystem =
                  ev.eventType === "join" ||
                  ev.eventType === "guest_request" ||
                  ev.eventType === "guest_accepted" ||
                  ev.eventType === "guest_rejected" ||
                  ev.eventType === "mod_action";

                return (
                  <div
                    key={ev.id}
                    onClick={() => {
                      if (myModRights.canManageComments && ev.eventType === "comment") {
                        setSelectedCommentForMod(ev);
                      }
                    }}
                    className={`inline-flex items-start gap-2 px-3 py-1.5 rounded-2xl text-xs max-w-full ${
                      ev.eventType === "gift"
                        ? "bg-blue-600/85 border border-blue-400/50 text-white"
                        : ev.eventType === "purchase"
                        ? "bg-[#0A1628]/90 border border-blue-400/50 text-blue-100"
                        : ev.eventType === "guest_request" || ev.eventType === "guest_accepted"
                        ? "bg-[#0A1628]/85 border border-blue-500/40 text-blue-100"
                        : ev.eventType === "mod_action"
                        ? "bg-slate-900/90 border border-slate-600 text-slate-200"
                        : isSystem
                        ? "bg-black/40 text-slate-300 text-[11px]"
                        : "bg-black/55 backdrop-blur-sm text-white cursor-pointer"
                    }`}
                  >
                    {!isSystem && (
                      <img src={ev.userPhoto} alt="" className="w-5 h-5 rounded-full object-cover flex-shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <span className="font-bold text-blue-300 mr-1.5">{ev.userNom}</span>
                      <span className="text-white/95 break-words">{ev.content}</span>
                    </div>
                  </div>
                );
              })
          )}
        </div>

        {chatPaused && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setChatPaused(false);
            }}
            className="absolute bottom-[12.5rem] left-3 z-30 px-2.5 py-1 rounded-full bg-blue-600 text-white text-[10px] font-bold shadow-lg cursor-pointer"
          >
            Reprendre le défilement ↓
          </button>
        )}

        {/* CAPSULE CAGNOTTE / ALLODO / ZINDO EN DIRECT (ÉVOLUTION TEMPS RÉEL SUR ÉCRAN CRÉATEUR & SPECTATEUR) */}
        {liveCampaign && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute top-[4.4rem] left-3 right-3 sm:right-auto sm:w-[290px] z-30 bg-[#0A1628]/88 backdrop-blur-md border border-blue-500/40 rounded-2xl p-2.5 text-white shadow-xl space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[9px] font-black uppercase tracking-wider text-blue-300 block">
                  {liveCampaign.kind === "zindo" ? "ZINDO EN DIRECT" : "CAGNOTTE / ALLODO"} • {liveCampaign.beneficiaryTempleNom}
                </span>
                <p className="text-xs font-bold truncate">{liveCampaign.title}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLiveContribMethod((currentUser?.walletBalance ?? 0) >= 2000 ? "wallet" : "moneroo");
                  setShowCampaignContribModal(true);
                }}
                className="px-2.5 py-1 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[10px] font-extrabold flex-shrink-0 cursor-pointer"
              >
                Soutenir
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px]">
              <strong className="text-blue-300 font-mono">{formatPrice(liveCampaign.collectedFCFA)}</strong>
              <span className="text-slate-300">
                {liveCampaign.targetFCFA > 0
                  ? `/ ${formatPrice(liveCampaign.targetFCFA)}`
                  : `${liveCampaign.contributorsCount} souscription(s)`}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all duration-500"
                style={{
                  width: `${
                    liveCampaign.targetFCFA > 0
                      ? Math.min(100, Math.round((liveCampaign.collectedFCFA / liveCampaign.targetFCFA) * 100))
                      : 100
                  }%`,
                }}
              />
            </div>
          </div>
        )}

        {/* MODALE CONTRIBUTION RAPIDE PENDANT LE LIVE */}
        {showCampaignContribModal && liveCampaign && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setShowCampaignContribModal(false);
            }}
            className="fixed inset-0 z-[95] bg-black/75 flex items-center justify-center p-4"
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={handleLiveCampaignContribute}
              className="bg-white text-[#0A1628] rounded-2xl p-5 max-w-sm w-full border border-slate-200 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <h3 className="font-bold text-sm truncate">Soutenir : {liveCampaign.title}</h3>
                <button type="button" onClick={() => setShowCampaignContribModal(false)} className="p-1 text-slate-400 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-slate-600 bg-blue-50 p-2 rounded-xl border border-blue-100">
                100% crédité directement au Wallet de <strong>{liveCampaign.beneficiaryTempleNom}</strong>.
              </p>
              <input
                type="number"
                min={100}
                value={liveContribAmount}
                onChange={(e) => setLiveContribAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
                required
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setLiveContribMethod("wallet")}
                  className={`p-2 rounded-xl border-2 text-left cursor-pointer ${
                    liveContribMethod === "wallet" ? "border-blue-600 bg-blue-50" : "border-slate-200"
                  }`}
                >
                  <span className="font-bold block">Wallet</span>
                  <span className="text-[10px] text-slate-500">{formatPrice(currentUser?.walletBalance ?? 0)}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLiveContribMethod("moneroo")}
                  className={`p-2 rounded-xl border-2 text-left cursor-pointer ${
                    liveContribMethod === "moneroo" ? "border-blue-600 bg-blue-50" : "border-slate-200"
                  }`}
                >
                  <span className="font-bold block">Moneroo</span>
                  <span className="text-[10px] text-slate-500">Mobile Money / Carte</span>
                </button>
              </div>
              <button
                type="submit"
                disabled={isSendingLiveContrib}
                className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                {isSendingLiveContrib ? "Envoi..." : `Confirmer (${formatPrice(Number(liveContribAmount || 0))})`}
              </button>
            </form>
          </div>
        )}

        {/* CAPSULE PRODUIT ÉPINGLÉ LIVE SHOPPING (ULTRA-COMPACTE, NON ENCOMBRANTE, REPLIABLE) */}
        {pinnedProduct && !pinnedCardMinimized && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute bottom-[4.15rem] left-3 z-30 max-w-[268px] bg-[#0A1628]/88 backdrop-blur-md border border-white/15 rounded-xl p-1.5 pr-2 flex items-center gap-2 transition-transform duration-200 ease-out"
          >
            <img
              src={pinnedProduct.imageUrl}
              alt={pinnedProduct.titre}
              className="w-10 h-10 rounded-lg object-cover flex-shrink-0 border border-white/10"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-white truncate leading-tight">
                {pinnedProduct.titre}
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="text-[11px] font-black text-blue-300 font-mono">
                  {formatPrice(pinnedProduct.prixFCFA)}
                </span>
                <span className="text-[9px] text-slate-400">
                  {pinnedProduct.stock > 0 ? `• ${pinnedProduct.stock} disp.` : "• Épuisé"}
                </span>
              </div>
            </div>
            {isHostMode ? (
              <button
                type="button"
                onClick={() => setShowShopDrawer(true)}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold cursor-pointer active:scale-[0.97] transition-transform flex-shrink-0"
              >
                Gérer
              </button>
            ) : (
              <button
                type="button"
                disabled={pinnedProduct.stock <= 0}
                onClick={() => handleOpenCheckout(pinnedProduct)}
                className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer active:scale-[0.97] transition-transform flex-shrink-0"
              >
                Acheter
              </button>
            )}
            <button
              type="button"
              onClick={() => setPinnedCardMinimized(true)}
              className="p-0.5 text-slate-400 hover:text-white cursor-pointer flex-shrink-0"
              title="Masquer la carte produit"
              aria-label="Masquer la carte produit"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* BARRE BASSE : CHAT + BOUTIQUE LIVE + MULTI-INVITÉS + MICRO/CAM + CADEAUX + TAPOTAGE */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-3 inset-x-3 z-30 flex items-center gap-1.5"
        >
          <form
            onSubmit={handleSendComment}
            className="flex-1 flex items-center bg-black/65 backdrop-blur-md border border-white/20 rounded-full px-3 py-1.5 min-w-0"
          >
            <input
              type="text"
              value={inputComment}
              onChange={(e) => setInputComment(e.target.value)}
              disabled={!allowComments && !isHostMode}
              placeholder={
                !allowComments && !isHostMode
                  ? "Commentaires désactivés"
                  : myModRights.isMuted
                  ? "Vous êtes muet dans ce chat"
                  : "Ajouter un commentaire..."
              }
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder-slate-300 focus:outline-none"
            />
            <button type="submit" className="text-blue-400 hover:text-blue-300 p-1 cursor-pointer" aria-label="Envoyer">
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Bouton Multi-invités / Demande de montée */}
          {myModRights.canManageGuests ? (
            <button
              type="button"
              onClick={() => setShowGuestsDrawer(true)}
              className={`relative p-2.5 rounded-full border text-white transition-colors cursor-pointer ${
                pendingGuests.length > 0
                  ? "bg-blue-600 border-blue-400"
                  : "bg-black/65 border-white/20 hover:bg-blue-600"
              }`}
              title="Gérer les demandes de montée / Multi-invités"
            >
              <UserPlus className="w-5 h-5" />
              {pendingGuests.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#0A1628] text-[10px] font-black flex items-center justify-center">
                  {pendingGuests.length}
                </span>
              )}
            </button>
          ) : (
            guestPolicy !== "off" && (
              <button
                type="button"
                onClick={handleRequestStage}
                className={`p-2.5 rounded-full border text-white transition-colors cursor-pointer ${
                  myGuestRequest?.status === "pending" || isOnStageLocally
                    ? "bg-blue-600 border-blue-400"
                    : "bg-black/65 border-white/20 hover:bg-blue-600"
                }`}
                title={
                  myGuestRequest?.status === "pending"
                    ? "Annuler ma demande de montée"
                    : "Demander à monter en co-live"
                }
              >
                <UserPlus className="w-5 h-5" />
              </button>
            )
          )}

          {/* Micro / Caméra (Hôte ou Invité sur scène) */}
          {(isHostMode || isOnStageLocally) && (
            <>
              <button
                type="button"
                onClick={toggleMic}
                className="p-2.5 rounded-full bg-black/65 border border-white/20 text-white cursor-pointer"
                title={isMicMuted ? "Activer le micro" : "Couper le micro"}
              >
                {isMicMuted ? <MicOff className="w-4 h-4 text-slate-400" /> : <Mic className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={toggleCamera}
                className="p-2.5 rounded-full bg-black/65 border border-white/20 text-white cursor-pointer"
                title={isVideoMuted ? "Activer la caméra" : "Couper la caméra"}
              >
                {isVideoMuted ? <VideoOff className="w-4 h-4 text-slate-400" /> : <Video className="w-4 h-4" />}
              </button>
            </>
          )}

          {/* Bouton Boutique Live Shopping (visible si Live Shopping actif OU pour le créateur Temple/Lignée) */}
          {(roomIsLiveShopping || shoppingProducts.length > 0 || (isHostMode && canHostLiveShop)) && (
            <button
              type="button"
              onClick={() => {
                setPinnedCardMinimized(false);
                setCheckoutProduct(null);
                setShowShopDrawer(true);
              }}
              className={`relative p-2.5 rounded-full border text-white transition-transform active:scale-[0.97] cursor-pointer ${
                shoppingProducts.length > 0
                  ? "bg-blue-600 border-blue-400"
                  : "bg-black/65 border-white/20 hover:bg-blue-600"
              }`}
              title="Boutique Live Shopping Thronhi"
            >
              <ShoppingBag className="w-4 h-4" />
              {shoppingProducts.length > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-white text-[#0A1628] text-[9px] font-black flex items-center justify-center">
                  {shoppingProducts.length}
                </span>
              )}
            </button>
          )}

          {/* Cadeaux / Dons */}
          {allowGifts && (
            <button
              type="button"
              onClick={() => setShowGiftDrawer(true)}
              className="p-2.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white shadow-lg cursor-pointer"
              title="Envoyer un cadeau / Voir le classement donateurs"
            >
              <Gift className="w-4 h-4" />
            </button>
          )}

          {/* Tapotage */}
          <button
            type="button"
            onClick={handleTapScreen}
            className="p-2.5 rounded-full bg-black/65 border border-white/20 text-blue-400 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
            title="Tapoter pour soutenir"
          >
            <Heart className="w-4 h-4 fill-current" />
          </button>
        </div>

        {/* ================================================================ */}
        {/* MODALE PRÉPARATION INVITÉ ACCEPTÉ (AUDIO / VIDÉO + REJOINDRE)    */}
        {/* ================================================================ */}
        {guestPrepModalOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          >
            <div className="w-full max-w-sm bg-[#0A1628] border border-blue-500/40 rounded-3xl p-5 space-y-4 text-center shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4" /> Demande acceptée !
                </span>
                <button
                  type="button"
                  onClick={() => setGuestPrepModalOpen(false)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="w-full h-44 rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center relative">
                {guestPrepMediaMode === "video" ? (
                  <video
                    ref={guestPrepVideoRef}
                    muted
                    playsInline
                    autoPlay
                    className="w-full h-full object-cover -scale-x-100"
                  />
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <img
                      src={resolveUserPhoto(currentUser?.photoUrl, "homme")}
                      alt=""
                      className="w-16 h-16 rounded-full object-cover border-2 border-blue-500"
                    />
                    <span className="text-xs font-bold text-blue-300">Mode Audio uniquement</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGuestPrepMediaMode("video")}
                  className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border ${
                    guestPrepMediaMode === "video"
                      ? "bg-blue-600 text-white border-blue-400"
                      : "bg-slate-900 text-slate-300 border-slate-700"
                  }`}
                >
                  <Video className="w-4 h-4" /> Vidéo + Audio
                </button>
                <button
                  type="button"
                  onClick={() => setGuestPrepMediaMode("audio")}
                  className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer border ${
                    guestPrepMediaMode === "audio"
                      ? "bg-blue-600 text-white border-blue-400"
                      : "bg-slate-900 text-slate-300 border-slate-700"
                  }`}
                >
                  <Mic className="w-4 h-4" /> Audio seul
                </button>
              </div>

              <button
                type="button"
                disabled={joiningStageBusy}
                onClick={handleConfirmJoinStage}
                className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {joiningStageBusy ? "Connexion à la scène..." : "Rejoindre le live"}
              </button>
            </div>
          </div>
        )}

        {/* ================================================================ */}
        {/* TIROIR LIVE SHOPPING THRONHI & PAIEMENT EXPRESS (WALLET/MONEROO) */}
        {/* ================================================================ */}
        {showShopDrawer && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 z-40 bg-[#0A1628]/98 backdrop-blur-xl border-t border-slate-700 rounded-t-2xl p-4 space-y-3 max-h-[68vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-blue-400" />
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                    {checkoutProduct ? "Commander dans le Live" : "Boutique Live Thronhi"}
                  </h4>
                  {isHostMode && (shoppingSalesCount > 0 || shoppingRevenueFCFA > 0) && (
                    <p className="text-[10px] text-blue-300">
                      {shoppingSalesCount} vente(s) • {formatPrice(shoppingRevenueFCFA)} encaissés
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCheckoutProduct(null);
                  setShowShopDrawer(false);
                }}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* MODE CHECKOUT EXPRESS SPECTATEUR */}
            {checkoutProduct ? (
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 border border-white/10">
                  <img
                    src={checkoutProduct.imageUrl}
                    alt={checkoutProduct.titre}
                    className="w-14 h-14 rounded-lg object-cover flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-white truncate">{checkoutProduct.titre}</p>
                    <p className="text-[11px] text-blue-300 font-mono font-bold mt-0.5">
                      {formatPrice(checkoutProduct.prixFCFA)} / unité
                    </p>
                    <p className="text-[10px] text-slate-400">{checkoutProduct.stock} disponible(s)</p>
                  </div>
                </div>

                {/* Quantité */}
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-white/5">
                  <span className="font-semibold text-slate-200">Quantité</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCheckoutQty((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono font-bold text-sm w-6 text-center">{checkoutQty}</span>
                    <button
                      type="button"
                      onClick={() => setCheckoutQty((q) => Math.min(checkoutProduct.stock, q + 1))}
                      className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Choix paiement : Wallet par défaut si solde suffisant, sinon Moneroo */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCheckoutPayMethod("wallet")}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-transform active:scale-[0.98] ${
                      checkoutPayMethod === "wallet"
                        ? "bg-blue-600/25 border-blue-400 text-white"
                        : "bg-white/5 border-white/10 text-slate-300"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-bold text-[11px]">
                      <Wallet className="w-3.5 h-3.5 text-blue-400" /> Wallet
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">
                      Solde : {formatPrice(currentUser?.walletBalance ?? 0)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCheckoutPayMethod("moneroo")}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-transform active:scale-[0.98] ${
                      checkoutPayMethod === "moneroo"
                        ? "bg-blue-600/25 border-blue-400 text-white"
                        : "bg-white/5 border-white/10 text-slate-300"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-bold text-[11px]">
                      <CreditCard className="w-3.5 h-3.5 text-blue-400" /> Moneroo
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-0.5">Mobile Money / Carte</span>
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCheckoutProduct(null)}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold cursor-pointer"
                  >
                    Retour
                  </button>
                  <button
                    type="button"
                    disabled={checkoutBusy}
                    onClick={handleConfirmLivePurchase}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-extrabold cursor-pointer active:scale-[0.98] transition-transform disabled:opacity-50"
                  >
                    {checkoutBusy
                      ? "Traitement..."
                      : `Payer ${formatPrice(checkoutProduct.prixFCFA * checkoutQty)}`}
                  </button>
                </div>
              </div>
            ) : isHostMode ? (
              /* MODE GESTION CRÉATEUR : SÉLECTION & ÉPINGLAGE DES PRODUITS THRONHI */
              <div className="space-y-2.5 text-xs">
                {myShopProducts.length === 0 ? (
                  <p className="text-center text-slate-400 py-4">
                    Aucun produit actif dans votre boutique Thronhi. Ajoutez vos articles dans Thronhi pour les vendre en direct.
                  </p>
                ) : (
                  myShopProducts.map((p) => {
                    const isPinned = pinnedProductId === p.id;
                    const inLive = shoppingProducts.some((sp) => sp.id === p.id);
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center gap-2.5 p-2 rounded-xl border ${
                          isPinned ? "bg-blue-600/20 border-blue-400" : "bg-white/5 border-white/10"
                        }`}
                      >
                        <img src={p.imageUrl} alt="" className="w-11 h-11 rounded-lg object-cover flex-shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-white truncate">{p.titre}</p>
                          <p className="text-[11px] text-blue-300 font-mono">
                            {formatPrice(p.prixFCFA)} • {p.stock} en stock
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!inLive) {
                              const nextIds = Array.from(new Set([...shoppingProducts.map((x) => x.id), p.id]));
                              await postRoomAction({
                                action: "set_shopping_products",
                                isLiveShopping: true,
                                productIds: nextIds,
                                pinnedProductId: p.id,
                              });
                            } else {
                              await postRoomAction({
                                action: "pin_product",
                                productId: isPinned ? null : p.id,
                              });
                            }
                            syncRoom();
                          }}
                          className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer active:scale-[0.97] transition-transform flex-shrink-0 ${
                            isPinned
                              ? "bg-white text-[#0A1628]"
                              : "bg-blue-600 hover:bg-blue-500 text-white"
                          }`}
                        >
                          {isPinned ? "Épinglé ✓" : "Épingler"}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              /* MODE CATALOGUE SPECTATEUR */
              <div className="space-y-2 text-xs">
                {shoppingProducts.length === 0 ? (
                  <p className="text-center text-slate-400 py-4">Aucun article en vente sur ce direct.</p>
                ) : (
                  shoppingProducts.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-white/5 border border-white/10"
                    >
                      <img src={p.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-white truncate">{p.titre}</p>
                        <p className="text-[11px] text-blue-300 font-mono font-bold">
                          {formatPrice(p.prixFCFA)}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {p.stock > 0 ? `${p.stock} en stock` : "Épuisé"}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={p.stock <= 0}
                        onClick={() => handleOpenCheckout(p)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white text-[11px] font-bold cursor-pointer active:scale-[0.97] transition-transform flex-shrink-0"
                      >
                        Acheter
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* TIROIR CADEAUX & CLASSEMENT TOP DONATEURS                        */}
        {/* ================================================================ */}
        {showGiftDrawer && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 z-40 bg-[#0A1628]/98 backdrop-blur-xl border-t border-slate-700 rounded-t-3xl p-4 space-y-3 max-h-[70vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-blue-400" /> Envoyer un cadeau à {hostDisplayName}
              </h4>
              <button type="button" onClick={() => setShowGiftDrawer(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {LIVE_GIFTS.map((gift) => (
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

            {topDonors.length > 0 && (
              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-wider text-blue-400 flex items-center gap-1">
                  <Trophy className="w-3 h-3" /> Classement des donateurs
                </p>
                {topDonors.map((d, i) => (
                  <div key={d.userId || i} className="flex items-center justify-between text-xs bg-white/5 px-3 py-1.5 rounded-xl">
                    <span className="flex items-center gap-2 truncate">
                      <strong className="text-blue-400">#{i + 1}</strong>
                      <img src={d.userPhoto} alt="" className="w-5 h-5 rounded-full object-cover" />
                      <span className="truncate">{d.userNom}</span>
                    </span>
                    <strong className="text-blue-300 font-mono text-[11px]">{formatPrice(d.totalFCFA)}</strong>
                  </div>
                ))}
              </div>
            )}

            <p className="text-[10px] text-slate-400 text-center">
              Solde Wallet : <strong className="text-white">{formatPrice(currentUser?.walletBalance ?? 0)}</strong>
            </p>
          </div>
        )}

        {/* ================================================================ */}
        {/* TIROIR MULTI-INVITÉS & FILE DES DEMANDES (CRÉATEUR / MODÉRATEUR) */}
        {/* ================================================================ */}
        {showGuestsDrawer && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 z-40 bg-[#0A1628]/98 backdrop-blur-xl border-t border-slate-700 rounded-t-3xl p-4 space-y-3 max-h-[75vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
                <SplitSquareHorizontal className="w-4 h-4 text-blue-400" /> Multi-invités ({onStageGuests.length}/{maxGuests})
              </h4>
              <button type="button" onClick={() => setShowGuestsDrawer(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Disposition manuelle & verrouillage créateur */}
            <div className="flex items-center justify-between gap-2 bg-white/5 p-2 rounded-xl text-[11px]">
              <div className="flex items-center gap-1">
                <LayoutGrid className="w-3.5 h-3.5 text-blue-400" />
                {(["auto", "grid", "spotlight"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setLayoutMode(m)}
                    className={`px-2 py-0.5 rounded-lg font-bold capitalize cursor-pointer ${
                      layoutMode === m ? "bg-blue-600 text-white" : "text-slate-300 hover:bg-white/10"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setLockHostPosition((l) => !l)}
                className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/10 text-slate-200 font-bold cursor-pointer"
              >
                {lockHostPosition ? <Lock className="w-3 h-3 text-blue-400" /> : <Unlock className="w-3 h-3" />}
                <span>Position</span>
              </button>
            </div>

            {pendingGuests.length === 0 && acceptedGuests.length === 0 && onStageGuests.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-400">
                Aucune demande de montée pour le moment. Les demandes expirent automatiquement après 2 minutes.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingGuests.map((g) => (
                  <div key={g.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-blue-500/40">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={g.userPhoto} alt="" className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white truncate">{g.userNom}</p>
                        <p className="text-[10px] text-blue-300">{g.userGrade} • Demande à monter</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await postRoomAction({ action: "accept_guest", targetUserId: g.userId });
                          showToast(`${g.userNom} accepté ! En attente de sa connexion...`);
                          syncRoom();
                        }}
                        className="px-3 py-1 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3 h-3" /> Accepter
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await postRoomAction({ action: "reject_guest", targetUserId: g.userId });
                          syncRoom();
                        }}
                        className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 text-[11px] font-bold cursor-pointer"
                      >
                        Refuser
                      </button>
                    </div>
                  </div>
                ))}

                {acceptedGuests.map((g) => (
                  <div key={g.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-700">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={g.userPhoto} alt="" className="w-9 h-9 rounded-full object-cover" />
                      <div>
                        <p className="text-xs font-bold text-white">{g.userNom}</p>
                        <p className="text-[10px] text-blue-300">Accepté • Règle sa caméra...</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await postRoomAction({ action: "remove_guest", targetUserId: g.userId });
                        syncRoom();
                      }}
                      className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 text-[11px] font-bold cursor-pointer"
                    >
                      Annuler
                    </button>
                  </div>
                ))}

                {onStageGuests.map((g) => (
                  <div key={g.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={g.userPhoto} alt="" className="w-9 h-9 rounded-full object-cover" />
                      <div>
                        <p className="text-xs font-bold text-white">{g.userNom}</p>
                        <p className="text-[10px] text-blue-400">Sur scène ({g.mediaMode})</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await postRoomAction({ action: "remove_guest", targetUserId: g.userId });
                        syncRoom();
                      }}
                      className="px-3 py-1 rounded-full bg-slate-800 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Retirer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* TIROIR PARAMÈTRES, QUALITÉ RÉSEAU, MODÉRATEURS & SIGNALEMENT     */}
        {/* ================================================================ */}
        {showSettingsDrawer && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-x-0 bottom-0 z-40 bg-[#0A1628]/98 backdrop-blur-xl border-t border-slate-700 rounded-t-3xl p-4 space-y-3 max-h-[75vh] overflow-y-auto text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
                <Settings className="w-4 h-4 text-blue-400" /> Paramètres &amp; Modération
              </h4>
              <button type="button" onClick={() => setShowSettingsDrawer(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode données réduites (spectateur ou hôte) */}
            <label className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 cursor-pointer">
              <span className="flex items-center gap-2 font-semibold">
                <Wifi className="w-4 h-4 text-blue-400" /> Mode données réduites (Audio HD)
              </span>
              <input
                type="checkbox"
                checked={lowDataMode}
                onChange={(e) => setLowDataMode(e.target.checked)}
                className="accent-blue-600 w-4 h-4"
              />
            </label>

            {isHostMode && (
              <div className="space-y-2 pt-1 border-t border-slate-800">
                <label className="flex items-center justify-between p-2 rounded-xl bg-white/5 cursor-pointer">
                  <span>Commentaires autorisés</span>
                  <input
                    type="checkbox"
                    checked={allowComments}
                    onChange={async (e) => {
                      setAllowComments(e.target.checked);
                      await postRoomAction({ action: "update_settings", allowComments: e.target.checked });
                    }}
                    className="accent-blue-600 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between p-2 rounded-xl bg-white/5 cursor-pointer">
                  <span>Cadeaux autorisés</span>
                  <input
                    type="checkbox"
                    checked={allowGifts}
                    onChange={async (e) => {
                      setAllowGifts(e.target.checked);
                      await postRoomAction({ action: "update_settings", allowGifts: e.target.checked });
                    }}
                    className="accent-blue-600 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between p-2 rounded-xl bg-white/5 cursor-pointer">
                  <span>Masquer les notifications d&apos;entrées</span>
                  <input
                    type="checkbox"
                    checked={hideJoinEvents}
                    onChange={async (e) => {
                      setHideJoinEvents(e.target.checked);
                      await postRoomAction({ action: "update_settings", hideJoinEvents: e.target.checked });
                    }}
                    className="accent-blue-600 w-4 h-4"
                  />
                </label>
                <div className="flex items-center justify-between p-2 rounded-xl bg-white/5">
                  <span>Demandes de montée</span>
                  <select
                    value={guestPolicy}
                    onChange={async (e) => {
                      const val = e.target.value as any;
                      setGuestPolicy(val);
                      await postRoomAction({ action: "update_settings", guestPolicy: val });
                    }}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-[11px] text-white"
                  >
                    <option value="all">Tous</option>
                    <option value="followers">Followers</option>
                    <option value="off">Désactivées</option>
                  </select>
                </div>

                {/* Modérateurs nommés */}
                <div className="pt-2 border-t border-slate-800 space-y-1.5">
                  <p className="text-[10px] font-black uppercase text-blue-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Modérateurs du LIVE ({moderators.length})
                  </p>
                  {moderators.length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      Touchez un commentaire dans le chat pour nommer un spectateur modérateur.
                    </p>
                  ) : (
                    moderators.map((m) => (
                      <div key={m.userId} className="flex items-center justify-between bg-white/5 px-3 py-1.5 rounded-xl">
                        <span className="font-bold">{m.userNom}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await postRoomAction({ action: "remove_moderator", targetUserId: m.userId });
                            syncRoom();
                          }}
                          className="text-[10px] text-slate-300 hover:text-white underline cursor-pointer"
                        >
                          Retirer
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {!isHostMode && (
              <button
                type="button"
                onClick={() => {
                  setShowSettingsDrawer(false);
                  setShowReportModal(true);
                }}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" /> Signaler ce LIVE
              </button>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* MODALE ACTION MODÉRATION SUR UN COMMENTAIRE (HÔTE / MODÉRATEUR)  */}
        {/* ================================================================ */}
        {selectedCommentForMod && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setSelectedCommentForMod(null);
            }}
            className="absolute inset-0 z-50 bg-black/70 flex items-end justify-center p-3"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full bg-[#0A1628] border border-slate-700 rounded-3xl p-4 space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-bold text-white truncate">
                  Modérer : {selectedCommentForMod.userNom}
                </span>
                <button type="button" onClick={() => setSelectedCommentForMod(null)} className="text-slate-400 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-[11px] text-slate-300 italic line-clamp-2">&laquo; {selectedCommentForMod.content} &raquo;</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await postRoomAction({ action: "pin_comment", eventId: selectedCommentForMod.id });
                    setSelectedCommentForMod(null);
                    syncRoom();
                  }}
                  className="py-2 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Pin className="w-3.5 h-3.5" /> Épingler
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await postRoomAction({ action: "delete_comment", eventId: selectedCommentForMod.id });
                    setSelectedCommentForMod(null);
                    syncRoom();
                  }}
                  className="py-2 rounded-xl bg-slate-800 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Supprimer
                </button>
                {selectedCommentForMod.userId && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        await postRoomAction({
                          action: "mute_user",
                          targetUserId: selectedCommentForMod.userId,
                          targetUserNom: selectedCommentForMod.userNom,
                        });
                        setSelectedCommentForMod(null);
                        syncRoom();
                      }}
                      className="py-2 rounded-xl bg-slate-800 text-slate-200 font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <VolumeX className="w-3.5 h-3.5" /> Muter chat
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await postRoomAction({
                          action: "ban_user",
                          targetUserId: selectedCommentForMod.userId,
                          targetUserNom: selectedCommentForMod.userNom,
                        });
                        setSelectedCommentForMod(null);
                        syncRoom();
                      }}
                      className="py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" /> Exclure
                    </button>
                  </>
                )}
              </div>
              {isHostMode && selectedCommentForMod.userId && (
                <button
                  type="button"
                  onClick={async () => {
                    await postRoomAction({
                      action: "add_moderator",
                      targetUserId: selectedCommentForMod.userId,
                      targetUserNom: selectedCommentForMod.userNom,
                    });
                    showToast(`${selectedCommentForMod.userNom} est maintenant modérateur du LIVE.`);
                    setSelectedCommentForMod(null);
                    syncRoom();
                  }}
                  className="w-full py-2 rounded-xl bg-white/10 hover:bg-white/15 text-blue-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" /> Nommer modérateur de ce LIVE
                </button>
              )}
            </div>
          </div>
        )}

        {/* MODALE SIGNALEMENT */}
        {showReportModal && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setShowReportModal(false);
            }}
            className="absolute inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-[#0A1628] border border-slate-700 rounded-3xl p-5 space-y-3 text-xs"
            >
              <h4 className="font-bold text-sm text-white flex items-center gap-1.5">
                <Flag className="w-4 h-4 text-blue-400" /> Signaler ce LIVE
              </h4>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
              >
                <option value="Contenu inapproprié">Contenu inapproprié</option>
                <option value="Harcèlement ou discours haineux">Harcèlement ou discours haineux</option>
                <option value="Spam ou escroquerie">Spam ou escroquerie</option>
                <option value="Usurpation d'identité">Usurpation d&apos;identité</option>
              </select>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowReportModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await postRoomAction({ action: "report_live", reason: reportReason });
                    if (res) showToast(res.message || "Signalement envoyé.");
                    setShowReportModal(false);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white font-bold cursor-pointer"
                >
                  Envoyer
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
