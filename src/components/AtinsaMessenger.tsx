"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { uploadFileToR2 } from "@/lib/uploadClient";
import { resolveUserPhoto } from "@/lib/avatar";
import { getAgoraRTC } from "@/lib/agora";
import { useLocaleCurrency } from "@/lib/localeCurrency";
import { UploadProgressBar } from "./UploadProgressBar";
import {
  Send,
  Mic,
  Paperclip,
  Phone,
  Video,
  Check,
  CheckCheck,
  Search,
  Users,
  Plus,
  X,
  PhoneOff,
  MicOff,
  VideoOff,
  ArrowLeft,
  Globe,
  Lock,
  CheckCircle2,
  Square,
  Trash2,
  MessageSquare,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  CircleDot,
  Info,
  Pin,
  Reply,
  Pencil,
  Copy,
  Forward,
  Timer,
  BellOff,
  Ban,
  Download,
  MonitorUp,
  Play,
  Pause,
  FileText,
  UserPlus,
  ShoppingBag,
  CreditCard,
  Wallet,
  Share2,
} from "lucide-react";

interface ChatMessage {
  id: string;
  senderId: string;
  senderNom: string;
  senderPhoto?: string;
  isMe: boolean;
  text?: string;
  mediaUrl?: string | null;
  mediaType?: "image" | "video" | "audio" | "file" | null;
  replyToId?: string | null;
  replyPreview?: string | null;
  reactions?: Record<string, string[]>;
  editedAt?: string | null;
  deletedForAll?: boolean;
  isPinned?: boolean;
  expiresAt?: string | null;
  timestamp: string;
  status: "sent" | "delivered" | "read";
}

interface ConversationItem {
  id: string;
  peerUserId?: string;
  groupId?: string;
  creatorId?: string;
  name: string;
  avatar: string;
  isGroup: boolean;
  privacy?: "Public" | "Privé";
  description?: string;
  membersCount?: number;
  lastMessage: string;
  time: string;
  lastAt: number;
  unread: number;
  isOnline?: boolean;
  lastSeen?: string | null;
  isPinned?: boolean;
  isMuted?: boolean;
  isBlocked?: boolean;
}

interface CallLogItem {
  id: string;
  convId: string;
  channelName: string;
  callType: "audio" | "video";
  callerId: string;
  callerNom: string;
  callerPhoto: string;
  calleeId: string | null;
  calleeNom: string;
  isOutgoing: boolean;
  status: string;
  startedAt: string;
}

interface IncomingCallData {
  id: string;
  convId: string;
  channelName: string;
  callType: "audio" | "video";
  callerId: string;
  callerNom: string;
  callerPhoto: string;
}

interface GroupMemberItem {
  userId: string;
  nomComplet: string;
  role: string;
  avatar: string;
}

interface StatusItem {
  id: string;
  authorNom: string;
  authorPhoto: string;
  mediaUrl: string;
  caption: string;
  createdAt: string;
}

interface CatalogProductItem {
  id: string;
  titre: string;
  type: string;
  categorie: string;
  prixFCFA: number;
  stock: number;
  imageUrl: string;
  description: string;
  vendeurNom: string;
  status?: string;
}

const PRODUCT_CARD_PREFIX = "[THRONHI_PRODUCT]";
const PRODUCT_CARD_SUFFIX = "[/THRONHI_PRODUCT]";

function parseSharedProduct(text?: string | null): CatalogProductItem | null {
  if (!text) return null;
  const s = text.indexOf(PRODUCT_CARD_PREFIX);
  const e = text.indexOf(PRODUCT_CARD_SUFFIX);
  if (s === -1 || e === -1 || e <= s) return null;
  try {
    const raw = text.slice(s + PRODUCT_CARD_PREFIX.length, e);
    const parsed = JSON.parse(raw);
    if (parsed && parsed.id && parsed.titre && typeof parsed.prixFCFA === "number") {
      return parsed as CatalogProductItem;
    }
  } catch {
    return null;
  }
  return null;
}

interface AtinsaMessengerProps {
  isMemberOfLignee?: boolean;
  currentUser?: {
    id?: string;
    nom: string;
    prenom: string;
    grade?: string;
    photoUrl?: string;
    walletBalance?: number;
  } | null;
  onClose?: () => void;
}

const QUICK_REACTIONS = ["👍", "❤️", "😂", "🙏", "🔥"];

// Lecteur vocal enrichi : waveform visuelle + vitesse 1x / 1.5x / 2x
const VoiceNotePlayer: React.FC<{ src: string; isMe: boolean }> = ({ src, isMe }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState<1 | 1.5 | 2>(1);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const bars = [35, 60, 85, 45, 70, 95, 50, 65, 80, 40, 75, 90, 55, 60, 45, 70, 50, 35];

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.playbackRate = rate;
      el.play().then(() => setPlaying(true)).catch(() => {});
    }
  };

  const cycleRate = () => {
    const next: 1 | 1.5 | 2 = rate === 1 ? 1.5 : rate === 1.5 ? 2 : 1;
    setRate(next);
    if (audioRef.current) audioRef.current.playbackRate = next;
  };

  return (
    <div className="flex items-center gap-2 min-w-[195px] py-0.5">
      <audio
        ref={audioRef}
        src={src}
        onLoadedMetadata={(e) => setDuration(Math.round((e.currentTarget.duration || 0)))}
        onTimeUpdate={(e) => {
          const d = e.currentTarget.duration || 1;
          setProgress((e.currentTarget.currentTime / d) * 100);
        }}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        className="hidden"
      />
      <button
        type="button"
        onClick={togglePlay}
        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 cursor-pointer active:scale-95 transition-transform ${
          isMe ? "bg-white/20 text-white" : "bg-blue-600 text-white"
        }`}
        aria-label={playing ? "Pause" : "Lire"}
      >
        {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>
      <div className="flex-1 flex items-center gap-[2px] h-7">
        {bars.map((h, i) => {
          const filled = (i / bars.length) * 100 <= progress;
          return (
            <span
              key={i}
              style={{ height: `${Math.max(22, h)}%` }}
              className={`w-[3px] rounded-full transition-colors ${
                filled
                  ? isMe
                    ? "bg-white"
                    : "bg-blue-600"
                  : isMe
                  ? "bg-white/35"
                  : "bg-slate-300"
              }`}
            />
          );
        })}
      </div>
      <button
        type="button"
        onClick={cycleRate}
        className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold cursor-pointer flex-shrink-0 ${
          isMe ? "bg-white/20 text-white" : "bg-slate-100 text-[#0A1628]"
        }`}
        title="Vitesse de lecture"
      >
        {rate}x
      </button>
      {duration > 0 && (
        <span className={`text-[9px] font-mono ${isMe ? "text-blue-100" : "text-slate-500"}`}>
          {Math.floor(duration / 60)}:{duration % 60 < 10 ? "0" : ""}
          {duration % 60}
        </span>
      )}
    </div>
  );
};

export const AtinsaMessenger: React.FC<AtinsaMessengerProps> = ({
  currentUser,
  onClose,
}) => {
  // Navigation principale (Discussions / Appels / Statuts / Groupes)
  const [navSection, setNavSection] = useState<"chats" | "calls" | "statuses" | "groups">("chats");
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [peerOnline, setPeerOnline] = useState(false);
  const [peerLastSeen, setPeerLastSeen] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [groupMembers, setGroupMembers] = useState<GroupMemberItem[]>([]);

  // Filtres & recherche
  const [chatFilter, setChatFilter] = useState<"tous" | "non_lus" | "groupes" | "prives">("tous");
  const [searchQuery, setSearchQuery] = useState("");
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState("");
  const [showInfoPanel, setShowInfoPanel] = useState(false);

  // Saisie & actions messages
  const [inputMessage, setInputMessage] = useState("");
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMsg, setEditingMsg] = useState<ChatMessage | null>(null);
  const [forwardingMsg, setForwardingMsg] = useState<ChatMessage | null>(null);
  const [selectedMsgActions, setSelectedMsgActions] = useState<string | null>(null);
  const [ephemeral24h, setEphemeral24h] = useState(false);

  // Médias, Aperçu avant envoi, Drag & Drop, Visionneuse
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [pendingAttachment, setPendingAttachment] = useState<{
    file: File;
    previewUrl: string;
    mediaType: "image" | "video" | "audio" | "file";
    caption: string;
  } | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [lightboxMedia, setLightboxMedia] = useState<{ url: string; type: "image" | "video" | "file"; title?: string } | null>(null);

  // Enregistrement vocal
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isSendingVoice, setIsSendingVoice] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Appels réels Agora RTC + Historique + Sonnerie entrante
  const [callHistory, setCallHistory] = useState<CallLogItem[]>([]);
  const [incomingCall, setIncomingCall] = useState<IncomingCallData | null>(null);
  const [activeCall, setActiveCall] = useState<{
    callId: string;
    channelName: string;
    peerName: string;
    peerAvatar: string;
    type: "audio" | "video";
    muted: boolean;
    videoOff: boolean;
    screenSharing: boolean;
    connected: boolean;
  } | null>(null);
  const callClientRef = useRef<any>(null);
  const callTracksRef = useRef<{ audioTrack: any; videoTrack: any; screenTrack: any }>({
    audioTrack: null,
    videoTrack: null,
    screenTrack: null,
  });
  const callLocalVideoRef = useRef<HTMLDivElement | null>(null);
  const callRemoteVideoRef = useRef<HTMLDivElement | null>(null);

  // Statuts 24h (Stories) & Catalogue Thronhi intégré
  const { formatPrice } = useLocaleCurrency();
  const [statuses, setStatuses] = useState<StatusItem[]>([]);
  const [viewingStatus, setViewingStatus] = useState<StatusItem | null>(null);
  const [myCatalogProducts, setMyCatalogProducts] = useState<CatalogProductItem[]>([]);
  const [showCatalogCreate, setShowCatalogCreate] = useState(false);
  const [catTitle, setCatTitle] = useState("");
  const [catType, setCatType] = useState("physique");
  const [catPrice, setCatPrice] = useState("10000");
  const [catDesc, setCatDesc] = useState("");
  const [catImageUrl, setCatImageUrl] = useState("");
  const [catUploading, setCatUploading] = useState<number | null>(null);
  const [sharingCatalogProduct, setSharingCatalogProduct] = useState<CatalogProductItem | null>(null);
  const [payingProduct, setPayingProduct] = useState<CatalogProductItem | null>(null);
  const [payMethod, setPayMethod] = useState<"wallet" | "moneroo">("moneroo");
  const [isPayingProduct, setIsPayingProduct] = useState(false);
  const hasCatalog = myCatalogProducts.length > 0;

  const loadMyCatalog = useCallback(async () => {
    try {
      const res = await fetch("/api/marketplace?mine=1", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.products)) {
          setMyCatalogProducts(data.products);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (currentUser) loadMyCatalog();
  }, [currentUser, loadMyCatalog]);

  const handleCreateCatalogProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catTitle.trim()) return;
    const res = await fetch("/api/marketplace", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titre: catTitle.trim(),
        type: catType,
        categorie: catType,
        prixFCFA: Number(catPrice || 0),
        description: catDesc.trim(),
        imageUrl: catImageUrl || undefined,
        stock: 10,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      showToast(data?.error || "Impossible de créer le produit.");
      return;
    }
    setShowCatalogCreate(false);
    setCatTitle("");
    setCatDesc("");
    setCatImageUrl("");
    setCatUploading(null);
    await loadMyCatalog();
    showToast("Produit publié dans votre Catalogue Atinsa & Thronhi !");
  };

  const handleShareCatalogProductToConv = async (convId: string, prod: CatalogProductItem) => {
    const payload = `${PRODUCT_CARD_PREFIX}${JSON.stringify({
      id: prod.id,
      titre: prod.titre,
      type: prod.type,
      categorie: prod.categorie,
      prixFCFA: prod.prixFCFA,
      imageUrl: prod.imageUrl,
      vendeurNom: prod.vendeurNom,
    })}${PRODUCT_CARD_SUFFIX}`;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_message", convId, text: payload }),
    });
    if (res.ok) {
      setSharingCatalogProduct(null);
      setNavSection("chats");
      setActiveConvId(convId);
      showToast(`Produit « ${prod.titre} » partagé dans la discussion !`);
    } else {
      showToast("Erreur lors du partage du produit.");
    }
  };

  const handlePublishCatalogProductAsStatus = async (prod: CatalogProductItem) => {
    const caption = `${PRODUCT_CARD_PREFIX}${JSON.stringify({
      id: prod.id,
      titre: prod.titre,
      type: prod.type,
      categorie: prod.categorie,
      prixFCFA: prod.prixFCFA,
      imageUrl: prod.imageUrl,
      vendeurNom: prod.vendeurNom,
    })}${PRODUCT_CARD_SUFFIX}`;
    const res = await fetch("/api/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mediaUrl: prod.imageUrl,
        mediaType: "image",
        caption,
      }),
    });
    if (res.ok) {
      showToast(`« ${prod.titre} » publié en Statut 24h avec bouton Payer !`);
    } else {
      showToast("Impossible de publier en statut 24h.");
    }
  };

  const handlePaySharedProduct = async () => {
    if (!payingProduct) return;
    setIsPayingProduct(true);
    try {
      if (payMethod === "moneroo") {
        const res = await fetch("/api/payments/moneroo/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: payingProduct.prixFCFA,
            purpose: "marketplace",
            description: `Achat Catalogue Atinsa : ${payingProduct.titre}`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.checkoutUrl) {
          window.location.href = data.checkoutUrl;
          return;
        }
        showToast(data?.error || "Impossible d'ouvrir le paiement Moneroo.");
        return;
      }
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "vente_marketplace",
          montant: payingProduct.prixFCFA,
          reference: `ATINSA-CAT-${Date.now()}`,
          description: `Achat Catalogue Atinsa : ${payingProduct.titre}`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setPayMethod("moneroo");
        showToast(data?.error || "Solde Wallet insuffisant — passez par Moneroo.");
        return;
      }
      setPayingProduct(null);
      showToast(`Paiement confirmé pour « ${payingProduct.titre} » (séquestre actif) !`);
    } finally {
      setIsPayingProduct(false);
    }
  };

  // Modales groupes
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupPrivacy, setNewGroupPrivacy] = useState<"Public" | "Privé">("Public");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [newGroupMemberIds, setNewGroupMemberIds] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const lastTypingSentRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  }, []);

  // 1. Charger les conversations + appel entrant
  const loadConversations = useCallback(async () => {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    try {
      const res = await fetch("/api/messages", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.success) return;

      const groupConvs: ConversationItem[] = (data.groups || []).map((g: any) => ({
        id: g.id,
        groupId: g.groupId,
        creatorId: g.creatorId,
        name: g.name,
        avatar: "/images/avatars/avatar-homme.svg",
        isGroup: true,
        privacy: g.privacy === "Privé" ? "Privé" : "Public",
        description: g.description || "",
        membersCount: g.membersCount || 1,
        lastMessage: g.lastMessage || "Groupe communautaire",
        time: g.time || "",
        lastAt: Number(g.lastAt || 0),
        unread: Number(g.unread || 0),
        isPinned: Boolean(g.isPinned),
        isMuted: Boolean(g.isMuted),
      }));

      const dmConvs: ConversationItem[] = (data.contacts || []).map((c: any) => ({
        id: c.id,
        peerUserId: c.peerUserId,
        name: c.name,
        avatar: c.avatar,
        isGroup: false,
        lastMessage: c.lastMessage || "Appuyez pour démarrer la discussion",
        time: c.time || "",
        lastAt: Number(c.lastAt || 0),
        unread: Number(c.unread || 0),
        isOnline: Boolean(c.isOnline),
        lastSeen: c.lastSeen || null,
        isPinned: Boolean(c.isPinned),
        isMuted: Boolean(c.isMuted),
        isBlocked: Boolean(c.isBlocked),
      }));

      const merged = [...groupConvs, ...dmConvs].sort((a, b) => {
        if (Boolean(a.isPinned) !== Boolean(b.isPinned)) return a.isPinned ? -1 : 1;
        return (b.lastAt || 0) - (a.lastAt || 0);
      });
      setConversations(merged);

      if (data.incomingCall && !activeCall) {
        setIncomingCall(data.incomingCall);
      } else if (!data.incomingCall) {
        setIncomingCall(null);
      }
    } catch {
      // ignore
    }
  }, [activeCall]);

  useEffect(() => {
    loadConversations();
    const timer = setInterval(loadConversations, 8000);
    return () => clearInterval(timer);
  }, [loadConversations]);

  // 2. Charger historique d'appels & statuts 24h quand les onglets sont ouverts
  const loadCalls = useCallback(async () => {
    try {
      const res = await fetch("/api/messages?mode=calls", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setCallHistory(Array.isArray(data.calls) ? data.calls : []);
        if (data.incomingCall && !activeCall) setIncomingCall(data.incomingCall);
      }
    } catch {
      // ignore
    }
  }, [activeCall]);

  useEffect(() => {
    if (navSection === "calls") loadCalls();
  }, [navSection, loadCalls]);

  useEffect(() => {
    fetch("/api/stories", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.stories && Array.isArray(data.stories)) {
          setStatuses(
            data.stories.map((s: any) => ({
              id: String(s.id),
              authorNom: s.author_nom || s.authorNom || "Membre",
              authorPhoto: resolveUserPhoto(s.author_photo || s.authorPhoto, "homme"),
              mediaUrl: s.media_url || s.mediaUrl || "",
              caption: s.caption || "",
              createdAt: s.created_at || "",
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  // 3. Charger les messages de la discussion active (polling 4s quand onglet visible)
  const loadMessages = useCallback(
    async (convId: string) => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const res = await fetch(`/api/messages?convId=${encodeURIComponent(convId)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!data?.success || !Array.isArray(data.messages)) return;
        const mapped: ChatMessage[] = data.messages.map((m: any) => ({
          id: String(m.id),
          senderId: String(m.sender_id),
          senderNom: m.sender_nom || "Membre",
          senderPhoto: resolveUserPhoto(m.sender_photo, "homme"),
          isMe: Boolean(currentUser?.id && String(m.sender_id) === String(currentUser.id)),
          text: m.text || undefined,
          mediaUrl: m.media_url || null,
          mediaType: m.media_type || null,
          replyToId: m.reply_to_id || null,
          replyPreview: m.reply_preview || null,
          reactions: m.reactions || {},
          editedAt: m.edited_at || null,
          deletedForAll: Boolean(m.deleted_for_all),
          isPinned: Boolean(m.is_pinned),
          expiresAt: m.expires_at || null,
          timestamp: m.created_at
            ? new Date(m.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
            : "",
          status: m.status || "sent",
        }));
        setMessages(mapped);
        setPeerOnline(Boolean(data.peerOnline));
        setPeerLastSeen(data.peerLastSeen || null);
        setTypingUsers(Array.isArray(data.typingUsers) ? data.typingUsers : []);
        setGroupMembers(Array.isArray(data.groupMembers) ? data.groupMembers : []);
        if (typeof window !== "undefined") window.dispatchEvent(new Event("thron:messages-read"));
      } catch {
        // ignore
      }
    },
    [currentUser?.id]
  );

  useEffect(() => {
    if (!activeConvId) return;
    loadMessages(activeConvId);
    const interval = setInterval(() => loadMessages(activeConvId), 4000);
    return () => clearInterval(interval);
  }, [activeConvId, loadMessages]);

  useEffect(() => {
    if (!inChatSearchOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, inChatSearchOpen]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;
  const pinnedMsg = useMemo(() => [...messages].reverse().find((m) => m.isPinned && !m.deletedForAll) || null, [messages]);
  const sharedMedias = useMemo(() => messages.filter((m) => m.mediaUrl && !m.deletedForAll), [messages]);

  // Signal "en train d'écrire" (throttlé toutes les 3s)
  const notifyTyping = () => {
    if (!activeConvId) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 3000) return;
    lastTypingSentRef.current = now;
    fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "typing", convId: activeConvId }),
    }).catch(() => {});
  };

  // Envoi ou modification de message
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !inputMessage.trim()) return;
    const text = inputMessage.trim();
    setInputMessage("");

    if (editingMsg) {
      const targetId = editingMsg.id;
      setEditingMsg(null);
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "edit_message", messageId: targetId, text }),
      }).catch(() => {});
      await loadMessages(activeConv.id);
      return;
    }

    const replyToId = replyingTo?.id || null;
    const replyPreview = replyingTo
      ? `${replyingTo.senderNom}: ${(replyingTo.text || "Média").slice(0, 80)}`
      : null;
    setReplyingTo(null);

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_message",
          convId: activeConv.id,
          isGroup: activeConv.isGroup,
          peerUserId: activeConv.peerUserId,
          text,
          replyToId,
          replyPreview,
          ephemeralHours: ephemeral24h ? 24 : 0,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        await loadMessages(activeConv.id);
        loadConversations();
        if (data.publishedToFeed) {
          showToast("Message publié dans le groupe et sur Togoun !");
        }
      } else {
        showToast(data?.error || "Impossible d'envoyer le message.");
      }
    } catch {
      showToast("Erreur réseau lors de l'envoi.");
    }
  };

  // Pièce jointe avec aperçu + légende avant envoi (clic OU glisser-déposer PC)
  const stageFileForPreview = (file: File) => {
    const mediaType: "image" | "video" | "audio" | "file" = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("video/")
      ? "video"
      : file.type.startsWith("audio/")
      ? "audio"
      : "file";
    const previewUrl = URL.createObjectURL(file);
    setPendingAttachment({ file, previewUrl, mediaType, caption: "" });
  };

  const confirmSendAttachment = async () => {
    if (!pendingAttachment || !activeConv) return;
    const { file, mediaType, caption, previewUrl } = pendingAttachment;
    setPendingAttachment(null);
    setUploadProgress(1);
    try {
      const { fileUrl } = await uploadFileToR2(file, "uploads", (pct) => setUploadProgress(pct));
      setUploadProgress(100);
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_message",
          convId: activeConv.id,
          isGroup: activeConv.isGroup,
          peerUserId: activeConv.peerUserId,
          text: caption.trim() || (mediaType === "file" ? `Document : ${file.name}` : ""),
          mediaUrl: fileUrl,
          mediaType,
          ephemeralHours: ephemeral24h ? 24 : 0,
        }),
      });
      URL.revokeObjectURL(previewUrl);
      await loadMessages(activeConv.id);
      loadConversations();
      setTimeout(() => setUploadProgress(null), 900);
    } catch (err: any) {
      setUploadProgress(null);
      showToast(err?.message || "Erreur lors de l'envoi vers R2.");
    }
  };

  // Enregistrement vocal
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (mediaStreamRef.current) mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
    };
  }, [recordedAudioUrl]);

  const formatRecordTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const startVoiceRecording = async () => {
    if (!activeConv) return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      showToast("Enregistrement vocal non supporté sur ce navigateur.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      audioChunksRef.current = [];
      const mimeType =
        typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        if (recordTimerRef.current) {
          clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
        if (audioChunksRef.current.length > 0) {
          const cleanMime = mimeType.split(";")[0];
          const blob = new Blob(audioChunksRef.current, { type: cleanMime });
          setRecordedAudioBlob(blob);
          setRecordedAudioUrl(URL.createObjectURL(blob));
        }
        setIsRecording(false);
      };

      recorder.start();
      setRecordedAudioBlob(null);
      if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
      setRecordedAudioUrl(null);
      setRecordSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch {
      showToast("Autorisez le microphone pour enregistrer un vocal.");
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      setIsRecording(false);
    }
  };

  const discardVoiceRecording = () => {
    audioChunksRef.current = [];
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
    setRecordedAudioBlob(null);
    setRecordedAudioUrl(null);
    setIsRecording(false);
    setRecordSeconds(0);
  };

  const sendRecordedVoiceNote = async () => {
    if (!activeConv || !recordedAudioBlob || isSendingVoice) return;
    setIsSendingVoice(true);
    setUploadProgress(1);
    try {
      const ext = recordedAudioBlob.type.includes("mp4") ? "m4a" : "webm";
      const file = new File([recordedAudioBlob], `vocal_${Date.now()}.${ext}`, {
        type: recordedAudioBlob.type || "audio/webm",
      });
      const { fileUrl } = await uploadFileToR2(file, "uploads", (pct) => setUploadProgress(pct));
      setUploadProgress(100);
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_message",
          convId: activeConv.id,
          isGroup: activeConv.isGroup,
          peerUserId: activeConv.peerUserId,
          text: "",
          mediaUrl: fileUrl,
          mediaType: "audio",
        }),
      });
      discardVoiceRecording();
      await loadMessages(activeConv.id);
      loadConversations();
      setTimeout(() => setUploadProgress(null), 900);
      showToast("Note vocale envoyée !");
    } catch (err: any) {
      setUploadProgress(null);
      showToast(err?.message || "Erreur lors de l'envoi du vocal.");
    } finally {
      setIsSendingVoice(false);
    }
  };

  // ============================================================================
  // APPELS RÉELS AGORA RTC (VOCAL, VIDÉO & PARTAGE D'ÉCRAN)
  // ============================================================================
  const cleanupAgoraCall = async () => {
    try {
      callTracksRef.current.audioTrack?.close();
      callTracksRef.current.videoTrack?.close();
      callTracksRef.current.screenTrack?.close();
      callTracksRef.current = { audioTrack: null, videoTrack: null, screenTrack: null };
      if (callClientRef.current) {
        await callClientRef.current.leave().catch(() => {});
        callClientRef.current = null;
      }
    } catch {
      // ignore
    }
  };

  const connectAgoraCallChannel = async (channelName: string, callType: "audio" | "video") => {
    try {
      const tokenRes = await fetch(
        `/api/agora/token?channel=${encodeURIComponent(channelName)}&role=host`
      );
      const tokenData = await tokenRes.json().catch(() => ({}));
      const AgoraRTC = await getAgoraRTC();
      if (!AgoraRTC || !tokenData?.success || !tokenData?.appId || !tokenData?.token) {
        showToast("Appel lancé (mode audio/signalisation).");
        return;
      }
      if (typeof AgoraRTC.setLogLevel === "function") AgoraRTC.setLogLevel(4);
      const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
      callClientRef.current = client;

      client.on("user-published", async (user: any, mediaType: "audio" | "video") => {
        await client.subscribe(user, mediaType);
        if (mediaType === "video" && callRemoteVideoRef.current) {
          user.videoTrack?.play(callRemoteVideoRef.current);
        }
        if (mediaType === "audio") {
          user.audioTrack?.play();
        }
        setActiveCall((prev) => (prev ? { ...prev, connected: true } : prev));
      });

      await client.join(tokenData.appId, tokenData.channelName, tokenData.token, null);
      if (callType === "video") {
        const [audioTrack, videoTrack] = await AgoraRTC.createMicrophoneAndCameraTracks();
        callTracksRef.current = { audioTrack, videoTrack, screenTrack: null };
        await client.publish([audioTrack, videoTrack]);
        setTimeout(() => {
          if (callLocalVideoRef.current) videoTrack.play(callLocalVideoRef.current);
        }, 120);
      } else {
        const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
        callTracksRef.current = { audioTrack, videoTrack: null, screenTrack: null };
        await client.publish([audioTrack]);
      }
    } catch {
      showToast("Micro/Caméra non disponible pour cet appel.");
    }
  };

  const handleStartCall = async (conv: ConversationItem, type: "audio" | "video") => {
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "start_call",
          convId: conv.id,
          callType: type,
          calleeId: conv.peerUserId || null,
          calleeNom: conv.name,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.channelName) {
        showToast(data?.error || "Impossible de lancer l'appel.");
        return;
      }
      setActiveCall({
        callId: data.callId,
        channelName: data.channelName,
        peerName: conv.name,
        peerAvatar: conv.avatar,
        type,
        muted: false,
        videoOff: type === "audio",
        screenSharing: false,
        connected: false,
      });
      await connectAgoraCallChannel(data.channelName, type);
    } catch {
      showToast("Erreur réseau appel.");
    }
  };

  const handleAnswerIncomingCall = async () => {
    if (!incomingCall) return;
    const call = incomingCall;
    setIncomingCall(null);
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "answer_call", callId: call.id }),
    }).catch(() => {});
    setActiveCall({
      callId: call.id,
      channelName: call.channelName,
      peerName: call.callerNom,
      peerAvatar: call.callerPhoto,
      type: call.callType,
      muted: false,
      videoOff: call.callType === "audio",
      screenSharing: false,
      connected: true,
    });
    await connectAgoraCallChannel(call.channelName, call.callType);
  };

  const handleDeclineIncomingCall = async () => {
    if (!incomingCall) return;
    const id = incomingCall.id;
    setIncomingCall(null);
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "end_call", callId: id, declined: true }),
    }).catch(() => {});
  };

  const handleHangupCall = async () => {
    const id = activeCall?.callId;
    await cleanupAgoraCall();
    setActiveCall(null);
    if (id) {
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "end_call", callId: id }),
      }).catch(() => {});
    }
    loadCalls();
  };

  const handleToggleScreenShare = async () => {
    if (!activeCall || !callClientRef.current) return;
    try {
      const AgoraRTC = await getAgoraRTC();
      if (!AgoraRTC) return;
      if (activeCall.screenSharing && callTracksRef.current.screenTrack) {
        await callClientRef.current.unpublish([callTracksRef.current.screenTrack]);
        callTracksRef.current.screenTrack.close();
        callTracksRef.current.screenTrack = null;
        if (callTracksRef.current.videoTrack) {
          await callClientRef.current.publish([callTracksRef.current.videoTrack]);
        }
        setActiveCall({ ...activeCall, screenSharing: false });
      } else {
        const screenTrack = await AgoraRTC.createScreenVideoTrack({}, "disable");
        if (callTracksRef.current.videoTrack) {
          await callClientRef.current.unpublish([callTracksRef.current.videoTrack]);
        }
        callTracksRef.current.screenTrack = screenTrack;
        await callClientRef.current.publish([screenTrack]);
        setActiveCall({ ...activeCall, screenSharing: true });
      }
    } catch {
      showToast("Partage d'écran annulé ou non supporté sur cet appareil.");
    }
  };

  // Créer un groupe avec sélection initiale de membres
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_group",
          name: newGroupName.trim(),
          privacy: newGroupPrivacy,
          description: newGroupDesc.trim(),
          memberIds: newGroupMemberIds,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        await loadConversations();
        if (data.convId) {
          setNavSection("chats");
          setActiveConvId(data.convId);
        }
        setShowNewGroupModal(false);
        setNewGroupName("");
        setNewGroupDesc("");
        setNewGroupMemberIds([]);
        showToast(
          newGroupPrivacy === "Public"
            ? "Groupe Public créé et synchronisé avec Togoun !"
            : "Groupe Privé créé."
        );
      } else {
        showToast(data?.error || "Impossible de créer le groupe.");
      }
    } catch {
      showToast("Erreur réseau.");
    }
  };

  // Export de la conversation en fichier texte
  const handleExportChat = () => {
    if (!activeConv) return;
    const lines = messages.map(
      (m) => `[${m.timestamp}] ${m.senderNom}: ${m.text || (m.mediaUrl ? `[Média: ${m.mediaUrl}]` : "")}`
    );
    const blob = new Blob([`Conversation Atinsa — ${activeConv.name}\n\n${lines.join("\n")}`], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `atinsa_${activeConv.name.replace(/[^a-z0-9]/gi, "_")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Conversation exportée.");
  };

  const dmContacts = useMemo(() => conversations.filter((c) => !c.isGroup), [conversations]);

  const filteredConversations = conversations.filter((c) => {
    if (navSection === "groups" && !c.isGroup) return false;
    if (chatFilter === "groupes" && !c.isGroup) return false;
    if (chatFilter === "prives" && c.isGroup) return false;
    if (chatFilter === "non_lus" && c.unread === 0) return false;
    if (searchQuery.trim() && !c.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const displayedMessages = inChatSearchQuery.trim()
    ? messages.filter((m) =>
        (m.text || "").toLowerCase().includes(inChatSearchQuery.trim().toLowerCase())
      )
    : messages;

  const totalUnread = conversations.reduce((s, c) => s + (c.unread || 0), 0);

  return (
    <div className="w-full h-[88vh] md:h-[84vh] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex font-sans relative">
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[90] bg-[#0A1628] text-white text-xs font-bold px-4 py-2 rounded-full shadow-xl border border-blue-500/40 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* BANNIÈRE APPEL ENTRANT (SONNERIE TEMPS RÉEL) */}
      {incomingCall && !activeCall && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[85] w-[min(22rem,calc(100%-1.5rem))] bg-[#0A1628] text-white rounded-2xl p-3.5 border border-blue-500 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={incomingCall.callerPhoto}
              alt=""
              className="w-10 h-10 rounded-full object-cover border-2 border-blue-400 animate-pulse flex-shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">{incomingCall.callerNom}</p>
              <p className="text-[10px] text-blue-300">
                Appel {incomingCall.callType === "video" ? "vidéo" : "vocal"} entrant...
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={handleDeclineIncomingCall}
              className="p-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
              title="Refuser"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleAnswerIncomingCall}
              className="p-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white cursor-pointer animate-bounce"
              title="Répondre"
            >
              <PhoneCall className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* COLONNE 1 (DESKTOP) : BARRE LATÉRALE ICÔNES (3 COLONNES PC)          */}
      {/* ==================================================================== */}
      <nav
        aria-label="Sections Atinsa"
        className="hidden md:flex w-16 flex-shrink-0 flex-col items-center justify-between py-3 bg-[#0A1628] text-slate-300 border-r border-slate-800"
      >
        <div className="flex flex-col items-center gap-2">
          <img
            src={resolveUserPhoto(currentUser?.photoUrl, "homme")}
            alt=""
            className="w-9 h-9 rounded-full object-cover border-2 border-blue-500 mb-2"
          />
          {[
            { id: "chats" as const, label: "Discussions", icon: MessageSquare, badge: totalUnread },
            { id: "calls" as const, label: "Appels", icon: Phone, badge: 0 },
            {
              id: "statuses" as const,
              label: hasCatalog ? "Catalogue" : "Statuts 24h",
              icon: hasCatalog ? ShoppingBag : CircleDot,
              badge: hasCatalog ? myCatalogProducts.length : 0,
            },
            { id: "groups" as const, label: "Groupes", icon: Users, badge: 0 },
          ].map((item) => {
            const Icon = item.icon;
            const active = navSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setNavSection(item.id)}
                title={item.label}
                className={`relative w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                  active ? "bg-blue-600 text-white" : "hover:bg-white/10 text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="w-5 h-5" />
                {item.badge > 0 && (
                  <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-white text-[#0A1628] text-[9px] font-black flex items-center justify-center">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
            title="Fermer Atinsa"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </nav>

      {/* ==================================================================== */}
      {/* COLONNE 2 : LISTE (DISCUSSIONS / APPELS / STATUTS / GROUPES)         */}
      {/* ==================================================================== */}
      <aside
        className={`${
          activeConv ? "hidden md:flex" : "flex"
        } w-full md:w-[320px] flex-shrink-0 flex-col border-r border-slate-200 bg-white`}
      >
        {/* En-tête colonne liste */}
        <div className="px-4 py-3 bg-[#0A1628] md:bg-white text-white md:text-[#0A1628] border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-sm leading-tight">
              {navSection === "calls"
                ? "Appels"
                : navSection === "statuses"
                ? hasCatalog
                  ? "Mon Catalogue Thronhi"
                  : "Statuts (24h)"
                : navSection === "groups"
                ? "Groupes & Communautés"
                : "Atinsa Messenger"}
            </h2>
            <p className="text-[10px] text-blue-300 md:text-slate-500">
              Chiffrement AES-256 • Synchronisé Togoun
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowNewGroupModal(true)}
              className="p-2 rounded-full hover:bg-white/10 md:hover:bg-slate-100 cursor-pointer"
              title="Créer un groupe"
            >
              <Plus className="w-5 h-5" />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="md:hidden p-2 rounded-full hover:bg-white/10 text-slate-300 cursor-pointer"
                title="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Contenu selon l'onglet actif */}
        {navSection === "calls" ? (
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {callHistory.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                <Phone className="w-8 h-8 text-slate-300 mx-auto" />
                <p>Aucun appel enregistré. Ouvrez une discussion pour lancer un appel audio ou vidéo.</p>
              </div>
            ) : (
              callHistory.map((c) => (
                <div key={c.id} className="px-3.5 py-3 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img src={c.callerPhoto} alt="" className="w-10 h-10 rounded-full object-cover border border-slate-200" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#090A0F] truncate">
                        {c.isOutgoing ? c.calleeNom : c.callerNom}
                      </p>
                      <p className="text-[10px] text-slate-500 flex items-center gap-1">
                        {c.status === "missed" ? (
                          <PhoneMissed className="w-3 h-3 text-slate-700" />
                        ) : (
                          <PhoneIncoming className="w-3 h-3 text-blue-600" />
                        )}
                        <span>
                          {c.callType === "video" ? "Vidéo" : "Vocal"} •{" "}
                          {c.status === "missed" ? "Manqué" : c.isOutgoing ? "Sortant" : "Entrant"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const found = conversations.find((cv) => cv.id === c.convId);
                      if (found) handleStartCall(found, c.callType);
                    }}
                    className="p-2 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
                    title="Rappeler"
                  >
                    {c.callType === "video" ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                  </button>
                </div>
              ))
            )}
          </div>
        ) : navSection === "statuses" ? (
          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {hasCatalog ? (
              <>
                <div className="flex items-center justify-between gap-2 pb-1 border-b border-slate-100">
                  <span className="text-[11px] font-bold text-[#0A1628]">
                    {myCatalogProducts.length} article(s) synchronisés Thronhi
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCatalogCreate(true)}
                    className="px-2.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Créer
                  </button>
                </div>

                {myCatalogProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="p-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <img
                        src={prod.imageUrl}
                        alt={prod.titre}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 flex-shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-[#0A1628] truncate">{prod.titre}</p>
                        <p className="text-[10px] text-slate-500 uppercase">{prod.type}</p>
                        <p className="font-extrabold text-blue-700 text-xs mt-0.5">{formatPrice(prod.prixFCFA)}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200/70">
                      <button
                        type="button"
                        onClick={() => {
                          if (activeConv) {
                            handleShareCatalogProductToConv(activeConv.id, prod);
                          } else {
                            setSharingCatalogProduct(prod);
                          }
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" /> Partager
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePublishCatalogProductAsStatus(prod)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#0A1628] hover:bg-slate-800 text-white text-[10px] font-bold cursor-pointer"
                        title="Mettre ce produit en Statut 24h payable"
                      >
                        Statut 24h
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const nextStatus = prod.status === "paused" ? "active" : "paused";
                          await fetch("/api/marketplace", {
                            method: "PATCH",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({ id: prod.id, status: nextStatus }),
                          });
                          loadMyCatalog();
                          showToast(nextStatus === "active" ? "Article réactivé." : "Article mis en pause.");
                        }}
                        className="px-2 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                      >
                        {prod.status === "paused" ? "Activer" : "Pause"}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm("Supprimer ce produit du catalogue ?")) return;
                          await fetch(`/api/marketplace?id=${encodeURIComponent(prod.id)}`, { method: "DELETE" });
                          loadMyCatalog();
                          showToast("Produit supprimé.");
                        }}
                        className="p-1.5 rounded-xl bg-white border border-slate-200 text-slate-500 hover:text-[#0A1628] cursor-pointer"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </>
            ) : statuses.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Aucun statut publié dans les dernières 24h. Publiez une Story depuis Togoun pour la voir ici.
              </div>
            ) : (
              statuses.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setViewingStatus(st)}
                  className="w-full p-2.5 rounded-xl hover:bg-slate-50 border border-slate-100 flex items-center gap-3 text-left cursor-pointer"
                >
                  <img
                    src={st.authorPhoto}
                    alt=""
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-blue-600 p-0.5 flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#090A0F] truncate">{st.authorNom}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {parseSharedProduct(st.caption)?.titre || st.caption || "Statut 24h"}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        ) : (
          <>
            {/* BARRE DE STATUTS 24H EN HAUT DANS « DISCUSSIONS » SUR MOBILE (AU-DESSUS DE LA RECHERCHE) */}
            {navSection === "chats" && (
              <div className="md:hidden px-3 py-2 bg-white border-b border-slate-100">
                <div className="flex items-center gap-3 overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setNavSection("statuses")}
                    className="flex flex-col items-center gap-1 flex-shrink-0 w-14 cursor-pointer"
                  >
                    <div className="relative w-11 h-11 rounded-full overflow-hidden border-2 border-slate-200">
                      <img
                        src={resolveUserPhoto(currentUser?.photoUrl, "homme")}
                        alt="Mon statut"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center ring-2 ring-white">
                        <Plus className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-600 truncate w-full text-center">
                      Statuts
                    </span>
                  </button>
                  {statuses.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setViewingStatus(st)}
                      className="flex flex-col items-center gap-1 flex-shrink-0 w-14 cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-full p-[2px] ring-2 ring-blue-600 overflow-hidden">
                        <img
                          src={st.authorPhoto}
                          alt={st.authorNom}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      <span className="text-[10px] font-semibold text-[#0A1628] truncate w-full text-center">
                        {st.authorNom.split(" ")[0]}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Recherche & Filtres */}
            <div className="p-2.5 border-b border-slate-100 space-y-2 bg-slate-50/70">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher une discussion..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#090A0F] focus:outline-none focus:border-blue-600"
                />
              </div>
              {navSection === "chats" && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {[
                    { id: "tous" as const, label: "Toutes" },
                    { id: "non_lus" as const, label: "Non lus" },
                    { id: "groupes" as const, label: "Groupes" },
                    { id: "prives" as const, label: "Contacts" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setChatFilter(f.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                        chatFilter === f.id
                          ? "bg-blue-600 text-white"
                          : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Liste des conversations */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Aucune discussion trouvée.
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const selected = activeConvId === conv.id;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => {
                        setActiveConvId(conv.id);
                        setShowInfoPanel(false);
                      }}
                      className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                        selected ? "bg-blue-50" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="relative flex-shrink-0">
                        {conv.isGroup ? (
                          <div className="w-11 h-11 rounded-full bg-[#0A1628] text-blue-400 flex items-center justify-center">
                            <Users className="w-5 h-5" />
                          </div>
                        ) : (
                          <img
                            src={conv.avatar}
                            alt={conv.name}
                            className="w-11 h-11 rounded-full object-cover border border-slate-200"
                          />
                        )}
                        {!conv.isGroup && conv.isOnline && (
                          <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-blue-600 ring-2 ring-white" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs sm:text-sm font-bold text-[#090A0F] truncate flex items-center gap-1">
                            {conv.isPinned && <Pin className="w-3 h-3 text-blue-600 flex-shrink-0" />}
                            <span className="truncate">{conv.name}</span>
                          </p>
                          <span className="text-[10px] text-slate-400 flex-shrink-0">{conv.time}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p className="text-[11px] text-slate-500 truncate">{conv.lastMessage}</p>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {conv.isMuted && <BellOff className="w-3 h-3 text-slate-400" />}
                            {conv.unread > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                                {conv.unread}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}

        {/* BARRE D'ONGLETS BAS DE PAGE MOBILE (Discussions, Appels, Statuts, Groupes) */}
        <nav
          aria-label="Navigation mobile Atinsa"
          className="md:hidden border-t border-slate-200 bg-white flex items-center justify-around py-1.5"
        >
          {[
            { id: "chats" as const, label: "Discussions", icon: MessageSquare, badge: totalUnread },
            { id: "calls" as const, label: "Appels", icon: Phone, badge: 0 },
            {
              id: "statuses" as const,
              label: hasCatalog ? "Catalogue" : "Statuts",
              icon: hasCatalog ? ShoppingBag : CircleDot,
              badge: hasCatalog ? myCatalogProducts.length : 0,
            },
            { id: "groups" as const, label: "Groupes", icon: Users, badge: 0 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = navSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setNavSection(tab.id)}
                className={`relative flex flex-col items-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-bold cursor-pointer ${
                  active ? "text-blue-600" : "text-slate-500"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="absolute top-0 right-1 min-w-[15px] h-3.5 px-1 rounded-full bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* ==================================================================== */}
      {/* COLONNE 3 : FENÊTRE DE DISCUSSION (DRAG & DROP + ACTIONS COMPLÈTES)  */}
      {/* ==================================================================== */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          if (activeConv) setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const f = e.dataTransfer.files?.[0];
          if (f && activeConv) stageFileForPreview(f);
        }}
        className={`${
          activeConv ? "flex" : "hidden md:flex"
        } flex-1 flex-col bg-[#F1F5F9] min-w-0 relative`}
      >
        {isDraggingFile && (
          <div className="absolute inset-3 z-40 rounded-2xl border-2 border-dashed border-blue-600 bg-blue-50/90 flex flex-col items-center justify-center text-blue-700 pointer-events-none">
            <Paperclip className="w-8 h-8 mb-2" />
            <p className="text-sm font-bold">Déposez votre fichier ici pour l&apos;envoyer</p>
          </div>
        )}

        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-[#0A1628] text-blue-400 flex items-center justify-center">
              <MessageSquare className="w-8 h-8" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#0A1628]">Atinsa Messenger</h3>
            <p className="text-xs text-slate-500 max-w-sm">
              Sélectionnez une discussion ou un groupe pour échanger, envoyer des vocaux ou lancer un appel audio/vidéo chiffré.
            </p>
          </div>
        ) : (
          <>
            {/* En-tête de la discussion active */}
            <div className="px-3 sm:px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveConvId(null)}
                  className="md:hidden p-1.5 rounded-full hover:bg-slate-100 text-slate-700 cursor-pointer"
                  aria-label="Retour"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowInfoPanel((v) => !v)}
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                >
                  {activeConv.isGroup ? (
                    <div className="w-10 h-10 rounded-full bg-[#0A1628] text-blue-400 flex items-center justify-center flex-shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                  ) : (
                    <img
                      src={activeConv.avatar}
                      alt={activeConv.name}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 flex-shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#090A0F] truncate">{activeConv.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {typingUsers.length > 0 ? (
                        <span className="text-blue-600 font-semibold">
                          {typingUsers[0]} est en train d&apos;écrire...
                        </span>
                      ) : activeConv.isGroup ? (
                        `${activeConv.membersCount || 1} membre(s) • ${
                          activeConv.privacy === "Public" ? "Public (Togoun)" : "Privé"
                        }`
                      ) : peerOnline ? (
                        <span className="text-blue-600 font-semibold">En ligne</span>
                      ) : peerLastSeen ? (
                        `Vu à ${new Date(peerLastSeen).toLocaleTimeString("fr-FR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}`
                      ) : (
                        "Hors ligne"
                      )}
                    </p>
                  </div>
                </button>
              </div>

              <div className="flex items-center gap-0.5 sm:gap-1 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setInChatSearchOpen((v) => !v)}
                  className="p-2 rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer"
                  title="Rechercher dans la conversation"
                >
                  <Search className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStartCall(activeConv, "video")}
                  className="p-2 rounded-full hover:bg-slate-100 text-[#0A1628] cursor-pointer"
                  title="Appel vidéo Agora"
                >
                  <Video className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStartCall(activeConv, "audio")}
                  className="p-2 rounded-full hover:bg-slate-100 text-[#0A1628] cursor-pointer"
                  title="Appel vocal Agora"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowInfoPanel((v) => !v)}
                  className={`p-2 rounded-full cursor-pointer ${
                    showInfoPanel ? "bg-blue-50 text-blue-600" : "hover:bg-slate-100 text-slate-600"
                  }`}
                  title="Infos & médias partagés"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Barre de recherche interne à la conversation */}
            {inChatSearchOpen && (
              <div className="px-3 py-2 bg-white border-b border-slate-200 flex items-center gap-2">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={inChatSearchQuery}
                  onChange={(e) => setInChatSearchQuery(e.target.value)}
                  placeholder="Rechercher un mot dans cette discussion..."
                  className="flex-1 text-xs bg-transparent focus:outline-none text-[#090A0F]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setInChatSearchOpen(false);
                    setInChatSearchQuery("");
                  }}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Bandeau message épinglé */}
            {pinnedMsg && (
              <div className="px-3.5 py-1.5 bg-blue-50 border-b border-blue-200 flex items-center justify-between gap-2 text-[11px]">
                <span className="flex items-center gap-1.5 truncate text-[#0A1628]">
                  <Pin className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                  <strong className="flex-shrink-0">{pinnedMsg.senderNom} :</strong>
                  <span className="truncate">{pinnedMsg.text || "Média épinglé"}</span>
                </span>
              </div>
            )}

            {/* Flux des messages */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-2.5">
              {displayedMessages.length === 0 ? (
                <div className="py-12 text-center">
                  <span className="inline-block px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-[11px] text-slate-500">
                    {activeConv.isGroup && activeConv.privacy === "Public"
                      ? "Groupe Public : les messages sont synchronisés avec le fil Togoun."
                      : "Messages protégés par chiffrement AES-256-GCM • Démarrez la conversation."}
                  </span>
                </div>
              ) : (
                displayedMessages.map((m) => {
                  const reactionEntries = Object.entries(m.reactions || {}).filter(
                    ([, users]) => Array.isArray(users) && users.length > 0
                  );
                  const showActions = selectedMsgActions === m.id;
                  return (
                    <div key={m.id} className={`flex flex-col ${m.isMe ? "items-end" : "items-start"}`}>
                      <div
                        onClick={() => setSelectedMsgActions(showActions ? null : m.id)}
                        className={`group relative max-w-[85%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 shadow-xs space-y-1 cursor-pointer ${
                          m.isMe
                            ? "bg-blue-600 text-white rounded-br-sm"
                            : "bg-white text-[#090A0F] border border-slate-200 rounded-bl-sm"
                        }`}
                      >
                        {!m.isMe && activeConv.isGroup && (
                          <p className="text-[10px] font-bold text-blue-600">{m.senderNom}</p>
                        )}
                        {m.replyPreview && !m.deletedForAll && (
                          <div
                            className={`px-2.5 py-1 rounded-lg border-l-2 text-[11px] truncate ${
                              m.isMe
                                ? "bg-white/15 border-white text-blue-100"
                                : "bg-slate-100 border-blue-600 text-slate-600"
                            }`}
                          >
                            {m.replyPreview}
                          </div>
                        )}
                        {m.mediaUrl && m.mediaType === "image" && (
                          <img
                            src={m.mediaUrl}
                            alt="Photo"
                            onClick={(e) => {
                              e.stopPropagation();
                              setLightboxMedia({ url: m.mediaUrl!, type: "image" });
                            }}
                            className="rounded-xl max-h-60 object-cover cursor-zoom-in"
                          />
                        )}
                        {m.mediaUrl && m.mediaType === "video" && (
                          <video src={m.mediaUrl} controls className="rounded-xl max-h-60 bg-black" />
                        )}
                        {m.mediaUrl && m.mediaType === "audio" && (
                          <div onClick={(e) => e.stopPropagation()}>
                            <VoiceNotePlayer src={m.mediaUrl} isMe={m.isMe} />
                          </div>
                        )}
                        {m.mediaUrl && m.mediaType === "file" && (
                          <a
                            href={m.mediaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-bold ${
                              m.isMe ? "bg-white/15 text-white" : "bg-slate-100 text-[#0A1628]"
                            }`}
                          >
                            <FileText className="w-4 h-4 flex-shrink-0" />
                            <span className="truncate">{m.text || "Document joint"}</span>
                            <Download className="w-3.5 h-3.5 flex-shrink-0" />
                          </a>
                        )}
                        {m.text && m.mediaType !== "file" && (() => {
                          const sharedProd = !m.deletedForAll ? parseSharedProduct(m.text) : null;
                          if (sharedProd) {
                            return (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="rounded-xl overflow-hidden bg-white text-[#0A1628] border border-slate-200 w-56 sm:w-64 shadow-sm"
                              >
                                <img src={sharedProd.imageUrl} alt={sharedProd.titre} className="w-full h-32 object-cover" />
                                <div className="p-2.5 space-y-1.5">
                                  <span className="text-[9px] font-black uppercase text-blue-600 block">
                                    Catalogue Thronhi • {sharedProd.type}
                                  </span>
                                  <p className="text-xs font-bold leading-snug line-clamp-2">{sharedProd.titre}</p>
                                  <p className="text-sm font-black text-blue-700">{formatPrice(sharedProd.prixFCFA)}</p>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setPayingProduct(sharedProd);
                                      setPayMethod((currentUser?.walletBalance ?? 0) >= sharedProd.prixFCFA ? "wallet" : "moneroo");
                                    }}
                                    className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    Payer maintenant
                                  </button>
                                </div>
                              </div>
                            );
                          }
                          return (
                            <p
                              className={`text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                                m.deletedForAll ? "italic opacity-70" : ""
                              }`}
                            >
                              {m.text}
                            </p>
                          );
                        })()}
                        <div
                          className={`flex items-center justify-end gap-1 text-[10px] ${
                            m.isMe ? "text-blue-100" : "text-slate-400"
                          }`}
                        >
                          {m.isPinned && <Pin className="w-2.5 h-2.5" />}
                          {m.expiresAt && <Timer className="w-2.5 h-2.5" />}
                          {m.editedAt && !m.deletedForAll && <span>modifié •</span>}
                          <span>{m.timestamp}</span>
                          {m.isMe &&
                            (m.status === "read" ? (
                              <CheckCheck className="w-3.5 h-3.5 text-white" />
                            ) : m.status === "delivered" ? (
                              <CheckCheck className="w-3.5 h-3.5 text-blue-200/70" />
                            ) : (
                              <Check className="w-3.5 h-3.5 text-blue-200/70" />
                            ))}
                        </div>
                      </div>

                      {/* Réactions emoji */}
                      {reactionEntries.length > 0 && (
                        <div className="flex items-center gap-1 mt-0.5 px-1">
                          {reactionEntries.map(([emoji, users]) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={async () => {
                                await fetch("/api/messages", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ action: "react_message", messageId: m.id, emoji }),
                                });
                                loadMessages(activeConv.id);
                              }}
                              className="px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-[11px] shadow-xs cursor-pointer"
                            >
                              {emoji} {users.length > 1 ? users.length : ""}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Barre d'actions rapides sur le message sélectionné */}
                      {showActions && !m.deletedForAll && (
                        <div className="mt-1 bg-[#0A1628] text-white rounded-xl px-2 py-1.5 flex flex-wrap items-center gap-1 text-[11px] shadow-lg z-20">
                          {QUICK_REACTIONS.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={async () => {
                                setSelectedMsgActions(null);
                                await fetch("/api/messages", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ action: "react_message", messageId: m.id, emoji: em }),
                                });
                                loadMessages(activeConv.id);
                              }}
                              className="px-1 hover:scale-125 transition-transform cursor-pointer"
                            >
                              {em}
                            </button>
                          ))}
                          <span className="w-px h-3.5 bg-slate-700 mx-0.5" />
                          <button
                            type="button"
                            onClick={() => {
                              setReplyingTo(m);
                              setSelectedMsgActions(null);
                            }}
                            className="p-1 hover:bg-white/10 rounded cursor-pointer"
                            title="Répondre"
                          >
                            <Reply className="w-3.5 h-3.5" />
                          </button>
                          {m.text && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(m.text || "");
                                showToast("Texte copié.");
                                setSelectedMsgActions(null);
                              }}
                              className="p-1 hover:bg-white/10 rounded cursor-pointer"
                              title="Copier"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setForwardingMsg(m);
                              setSelectedMsgActions(null);
                            }}
                            className="p-1 hover:bg-white/10 rounded cursor-pointer"
                            title="Transférer"
                          >
                            <Forward className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setSelectedMsgActions(null);
                              await fetch("/api/messages", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ action: "pin_message", messageId: m.id }),
                              });
                              loadMessages(activeConv.id);
                            }}
                            className="p-1 hover:bg-white/10 rounded cursor-pointer"
                            title="Épingler"
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>
                          {m.isMe && m.text && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMsg(m);
                                setInputMessage(m.text || "");
                                setSelectedMsgActions(null);
                              }}
                              className="p-1 hover:bg-white/10 rounded cursor-pointer"
                              title="Modifier"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {m.isMe && (
                            <button
                              type="button"
                              onClick={async () => {
                                setSelectedMsgActions(null);
                                await fetch("/api/messages", {
                                  method: "POST",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ action: "delete_message", messageId: m.id }),
                                });
                                loadMessages(activeConv.id);
                              }}
                              className="p-1 hover:bg-white/10 rounded text-slate-300 cursor-pointer"
                              title="Supprimer pour tous"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {uploadProgress !== null && (
              <div className="px-4 py-1.5 bg-white border-t border-slate-200">
                <UploadProgressBar progress={uploadProgress} label="Envoi média R2" />
              </div>
            )}

            {/* Bandeau Réponse citée / Modification */}
            {(replyingTo || editingMsg) && (
              <div className="px-3.5 py-2 bg-slate-100 border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="font-bold text-blue-600 block text-[10px] uppercase">
                    {editingMsg ? "Modification du message" : `Réponse à ${replyingTo?.senderNom}`}
                  </span>
                  <p className="text-slate-600 truncate">{(editingMsg || replyingTo)?.text || "Média"}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReplyingTo(null);
                    setEditingMsg(null);
                    setInputMessage("");
                  }}
                  className="p-1 text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Barre de saisie + Enregistreur vocal */}
            {isRecording ? (
              <div className="px-3 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={discardVoiceRecording}
                  className="p-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="flex-1 flex items-center justify-center gap-2 text-xs font-bold text-[#0A1628]">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
                  <span>Enregistrement…</span>
                  <span className="font-mono text-blue-600">{formatRecordTime(recordSeconds)}</span>
                </div>
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="px-3.5 py-2 rounded-full bg-[#0A1628] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" /> Arrêter
                </button>
              </div>
            ) : recordedAudioUrl ? (
              <div className="px-3 py-2.5 bg-white border-t border-slate-200 flex items-center gap-2">
                <button
                  type="button"
                  onClick={discardVoiceRecording}
                  className="p-2 rounded-full bg-slate-100 text-slate-700 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <audio src={recordedAudioUrl} controls className="flex-1 h-9 min-w-0" />
                <button
                  type="button"
                  disabled={isSendingVoice}
                  onClick={sendRecordedVoiceNote}
                  className="px-3.5 py-2 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" /> {isSendingVoice ? "Envoi..." : "Envoyer"}
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSendMessage}
                className="px-3 py-2.5 bg-white border-t border-slate-200 flex items-center gap-1.5"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*,audio/*,.pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) stageFileForPreview(f);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer"
                  title="Joindre photo, vidéo, audio ou PDF"
                >
                  <Paperclip className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEphemeral24h((v) => !v)}
                  className={`p-2 rounded-full cursor-pointer ${
                    ephemeral24h ? "bg-blue-50 text-blue-600" : "hover:bg-slate-100 text-slate-500"
                  }`}
                  title={ephemeral24h ? "Messages éphémères 24h activés" : "Activer messages éphémères 24h"}
                >
                  <Timer className="w-4 h-4" />
                </button>

                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => {
                    setInputMessage(e.target.value);
                    notifyTyping();
                  }}
                  placeholder={ephemeral24h ? "Message éphémère (24h)..." : "Écrire un message..."}
                  className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-slate-100 text-xs sm:text-sm text-[#090A0F] focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />

                {inputMessage.trim() ? (
                  <button
                    type="submit"
                    className="p-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                    aria-label="Envoyer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startVoiceRecording}
                    className="p-2.5 rounded-full bg-[#0A1628] hover:bg-blue-700 text-white cursor-pointer"
                    title="Enregistrer un message vocal"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}
              </form>
            )}
          </>
        )}
      </section>

      {/* ==================================================================== */}
      {/* COLONNE 4 (REPLIABLE) : PANNEAU D'INFORMATIONS CONTACT / GROUPE      */}
      {/* ==================================================================== */}
      {showInfoPanel && activeConv && (
        <aside className="absolute inset-0 md:static md:w-[290px] z-30 bg-white border-l border-slate-200 flex flex-col overflow-y-auto">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#0A1628]">
              Infos {activeConv.isGroup ? "du groupe" : "du contact"}
            </h3>
            <button type="button" onClick={() => setShowInfoPanel(false)} className="p-1 text-slate-500 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="p-4 space-y-4 text-xs">
            <div className="text-center space-y-1.5">
              {activeConv.isGroup ? (
                <div className="w-16 h-16 rounded-full bg-[#0A1628] text-blue-400 flex items-center justify-center mx-auto">
                  <Users className="w-8 h-8" />
                </div>
              ) : (
                <img
                  src={activeConv.avatar}
                  alt=""
                  className="w-16 h-16 rounded-full object-cover border-2 border-blue-500 mx-auto"
                />
              )}
              <p className="font-bold text-sm text-[#0A1628]">{activeConv.name}</p>
              {activeConv.description && <p className="text-[11px] text-slate-500">{activeConv.description}</p>}
            </div>

            {/* Actions rapides */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/messages", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "toggle_pin_conv", convId: activeConv.id }),
                  });
                  loadConversations();
                  showToast("Épinglage mis à jour.");
                }}
                className="py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-[#0A1628] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Pin className="w-3.5 h-3.5" /> {activeConv.isPinned ? "Désépingler" : "Épingler"}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await fetch("/api/messages", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "toggle_mute_conv", convId: activeConv.id }),
                  });
                  loadConversations();
                  showToast("Notifications mises à jour.");
                }}
                className="py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-[#0A1628] flex items-center justify-center gap-1 cursor-pointer"
              >
                <BellOff className="w-3.5 h-3.5" /> {activeConv.isMuted ? "Réactiver" : "Muet"}
              </button>
              <button
                type="button"
                onClick={handleExportChat}
                className="py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-bold text-[#0A1628] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Exporter
              </button>
              {!activeConv.isGroup && (
                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/messages", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "block_user", targetKey: activeConv.peerUserId || activeConv.id }),
                    });
                    loadConversations();
                    showToast("Statut de blocage mis à jour.");
                  }}
                  className="py-2 rounded-xl bg-[#0A1628] text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" /> {activeConv.isBlocked ? "Débloquer" : "Bloquer"}
                </button>
              )}
            </div>

            {/* Médias partagés */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100">
              <p className="text-[10px] font-black uppercase text-slate-400">
                Médias &amp; fichiers ({sharedMedias.length})
              </p>
              {sharedMedias.length === 0 ? (
                <p className="text-[11px] text-slate-400">Aucun média partagé.</p>
              ) : (
                <div className="grid grid-cols-3 gap-1.5">
                  {sharedMedias.slice(0, 9).map((sm) =>
                    sm.mediaType === "image" ? (
                      <img
                        key={sm.id}
                        src={sm.mediaUrl!}
                        alt=""
                        onClick={() => setLightboxMedia({ url: sm.mediaUrl!, type: "image" })}
                        className="w-full h-16 rounded-lg object-cover cursor-pointer border border-slate-200"
                      />
                    ) : (
                      <a
                        key={sm.id}
                        href={sm.mediaUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-16 rounded-lg bg-slate-100 border border-slate-200 flex flex-col items-center justify-center text-[10px] font-bold text-[#0A1628]"
                      >
                        <FileText className="w-4 h-4 text-blue-600 mb-0.5" />
                        <span>{sm.mediaType}</span>
                      </a>
                    )
                  )}
                </div>
              )}
            </div>

            {/* Membres du groupe */}
            {activeConv.isGroup && activeConv.groupId && (
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-[10px] font-black uppercase text-slate-400">
                  Membres ({groupMembers.length})
                </p>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {groupMembers.map((gm) => (
                    <div key={gm.userId} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 truncate">
                        <img src={gm.avatar} alt="" className="w-6 h-6 rounded-full object-cover" />
                        <span className="truncate font-semibold text-[#0A1628]">{gm.nomComplet}</span>
                      </span>
                      {gm.role === "admin" && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold">Admin</span>
                      )}
                    </div>
                  ))}
                </div>
                {currentUser?.id === activeConv.creatorId && dmContacts.length > 0 && (
                  <div className="pt-1">
                    <select
                      defaultValue=""
                      onChange={async (e) => {
                        const targetId = e.target.value;
                        if (!targetId) return;
                        await fetch("/api/messages", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "add_group_member",
                            groupId: activeConv.groupId,
                            targetUserId: targetId,
                          }),
                        });
                        e.target.value = "";
                        loadMessages(activeConv.id);
                        showToast("Membre ajouté au groupe !");
                      }}
                      className="w-full px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                    >
                      <option value="">+ Ajouter un membre au groupe...</option>
                      {dmContacts
                        .filter((c) => !groupMembers.some((gm) => gm.userId === c.peerUserId))
                        .map((c) => (
                          <option key={c.peerUserId} value={c.peerUserId}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* MODALE APERÇU + LÉGENDE AVANT ENVOI DE FICHIER */}
      {pendingAttachment && (
        <div className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-4 space-y-3 border border-slate-200">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-[#0A1628]">Aperçu avant envoi</h4>
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(pendingAttachment.previewUrl);
                  setPendingAttachment(null);
                }}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="bg-slate-950 rounded-xl overflow-hidden max-h-64 flex items-center justify-center">
              {pendingAttachment.mediaType === "image" ? (
                <img src={pendingAttachment.previewUrl} alt="" className="max-h-64 object-contain" />
              ) : pendingAttachment.mediaType === "video" ? (
                <video src={pendingAttachment.previewUrl} controls className="max-h-64" />
              ) : (
                <div className="p-6 text-white text-xs flex items-center gap-2">
                  <FileText className="w-6 h-6 text-blue-400" />
                  <span>{pendingAttachment.file.name}</span>
                </div>
              )}
            </div>
            <input
              type="text"
              value={pendingAttachment.caption}
              onChange={(e) => setPendingAttachment({ ...pendingAttachment, caption: e.target.value })}
              placeholder="Ajouter une légende (facultatif)..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
            />
            <button
              type="button"
              onClick={confirmSendAttachment}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> Envoyer maintenant
            </button>
          </div>
        </div>
      )}

      {/* MODALE TRANSFERT DE MESSAGE */}
      {forwardingMsg && (
        <div className="fixed inset-0 z-[80] bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-sm text-[#0A1628]">Transférer vers...</h4>
              <button type="button" onClick={() => setForwardingMsg(null)} className="text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100">
              {conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={async () => {
                    await fetch("/api/messages", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "send_message",
                        convId: c.id,
                        isGroup: c.isGroup,
                        peerUserId: c.peerUserId,
                        text: forwardingMsg.text || "",
                        mediaUrl: forwardingMsg.mediaUrl || null,
                        mediaType: forwardingMsg.mediaType || null,
                      }),
                    });
                    setForwardingMsg(null);
                    showToast(`Message transféré à ${c.name}.`);
                  }}
                  className="w-full py-2.5 px-2 hover:bg-slate-50 flex items-center gap-2.5 text-left text-xs font-bold text-[#0A1628] cursor-pointer"
                >
                  <img src={c.avatar} alt="" className="w-8 h-8 rounded-full object-cover" />
                  <span className="truncate">{c.name}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VISIONNEUSE MÉDIA PLEIN ÉCRAN */}
      {lightboxMedia && (
        <div
          onClick={() => setLightboxMedia(null)}
          className="fixed inset-0 z-[95] bg-black/92 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxMedia(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxMedia.url}
            alt=""
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-xl object-contain"
          />
        </div>
      )}

      {/* VISIONNEUSE STATUT 24H */}
      {viewingStatus && (
        <div
          onClick={() => setViewingStatus(null)}
          className="fixed inset-0 z-[95] bg-black/95 flex flex-col items-center justify-center p-4 text-white"
        >
          <div className="w-full max-w-sm space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img src={viewingStatus.authorPhoto} alt="" className="w-8 h-8 rounded-full object-cover" />
                <span className="text-xs font-bold">{viewingStatus.authorNom}</span>
              </div>
              <button type="button" onClick={() => setViewingStatus(null)} className="p-1 text-slate-300 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {viewingStatus.mediaUrl && (
              <img src={viewingStatus.mediaUrl} alt="" className="w-full max-h-[65vh] rounded-2xl object-contain bg-black" />
            )}
            {(() => {
              const statusProd = parseSharedProduct(viewingStatus.caption);
              if (statusProd) {
                return (
                  <div className="bg-white text-[#0A1628] rounded-2xl p-3.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{statusProd.titre}</p>
                      <p className="text-sm font-black text-blue-700">{formatPrice(statusProd.prixFCFA)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setViewingStatus(null);
                        setPayingProduct(statusProd);
                        setPayMethod((currentUser?.walletBalance ?? 0) >= statusProd.prixFCFA ? "wallet" : "moneroo");
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex-shrink-0 cursor-pointer"
                    >
                      Payer maintenant
                    </button>
                  </div>
                );
              }
              return viewingStatus.caption ? (
                <p className="text-xs text-center text-slate-200">{viewingStatus.caption}</p>
              ) : null;
            })()}
          </div>
        </div>
      )}

      {/* MODALE CRÉATION DE PRODUIT DEPUIS LE CATALOGUE ATINSA */}
      {showCatalogCreate && (
        <div className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreateCatalogProduct} className="bg-white rounded-2xl p-5 max-w-md w-full border border-slate-200 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Ajouter au Catalogue (Atinsa &amp; Thronhi)</h3>
              <button type="button" onClick={() => setShowCatalogCreate(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Type</label>
              <select value={catType} onChange={(e) => setCatType(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200">
                <option value="physique">Physique</option>
                <option value="formation">Formation</option>
                <option value="telechargeable">Téléchargeable</option>
                <option value="service">Service</option>
                <option value="consultation">Consultation</option>
                <option value="rituels">Rituels</option>
              </select>
            </div>
            <input type="text" value={catTitle} onChange={(e) => setCatTitle(e.target.value)} placeholder="Titre du produit" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" required />
            <input type="number" min={100} value={catPrice} onChange={(e) => setCatPrice(e.target.value)} placeholder="Prix (F CFA)" className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" required />
            <div>
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setCatUploading(1);
                  try {
                    const { fileUrl } = await uploadFileToR2(f, "uploads", (p) => setCatUploading(p));
                    setCatImageUrl(fileUrl);
                    setCatUploading(100);
                  } catch {
                    setCatUploading(null);
                  }
                }}
                className="w-full text-xs"
              />
              <UploadProgressBar progress={catUploading} label="Photo du produit" className="mt-1" />
            </div>
            <textarea value={catDesc} onChange={(e) => setCatDesc(e.target.value)} rows={2} placeholder="Description..." className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" required />
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
              Publier dans le Catalogue
            </button>
          </form>
        </div>
      )}

      {/* MODALE SÉLECTEUR DE DISCUSSION POUR PARTAGER UN PRODUIT */}
      {sharingCatalogProduct && (
        <div className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full border border-slate-200 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-[#0A1628] truncate">Partager « {sharingCatalogProduct.titre} »</h3>
              <button type="button" onClick={() => setSharingCatalogProduct(null)} className="p-1 text-slate-400 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1.5">
              {conversations.map((cv) => (
                <button
                  key={cv.id}
                  type="button"
                  onClick={() => handleShareCatalogProductToConv(cv.id, sharingCatalogProduct)}
                  className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 flex items-center justify-between text-left cursor-pointer"
                >
                  <span className="font-bold text-[#0A1628] truncate">{cv.name}</span>
                  <span className="text-[10px] font-bold text-blue-600">Envoyer</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODALE PAIEMENT DIRECT D'UN PRODUIT DEPUIS LA MESSAGERIE OU STATUT */}
      {payingProduct && (
        <div className="fixed inset-0 z-[85] bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 max-w-sm w-full border border-slate-200 space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Paiement direct Thronhi</h3>
              <button type="button" onClick={() => setPayingProduct(null)} className="p-1 text-slate-400 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
              <img src={payingProduct.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover" />
              <div className="min-w-0">
                <p className="font-bold text-[#0A1628] truncate">{payingProduct.titre}</p>
                <p className="text-sm font-black text-blue-700">{formatPrice(payingProduct.prixFCFA)}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setPayMethod("wallet")} className={`p-2.5 rounded-xl border-2 text-left cursor-pointer ${payMethod === "wallet" ? "border-blue-600 bg-blue-50" : "border-slate-200"}`}>
                <span className="font-bold flex items-center gap-1"><Wallet className="w-3.5 h-3.5 text-blue-600" /> Wallet</span>
                <span className="text-[10px] text-slate-500 block">{formatPrice(currentUser?.walletBalance ?? 0)}</span>
              </button>
              <button type="button" onClick={() => setPayMethod("moneroo")} className={`p-2.5 rounded-xl border-2 text-left cursor-pointer ${payMethod === "moneroo" ? "border-blue-600 bg-blue-50" : "border-slate-200"}`}>
                <span className="font-bold flex items-center gap-1"><CreditCard className="w-3.5 h-3.5 text-blue-600" /> Moneroo</span>
                <span className="text-[10px] text-slate-500 block">Mobile Money / Carte</span>
              </button>
            </div>
            <button
              type="button"
              disabled={isPayingProduct}
              onClick={handlePaySharedProduct}
              className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
            >
              {isPayingProduct ? "Traitement..." : `Payer ${formatPrice(payingProduct.prixFCFA)}`}
            </button>
          </div>
        </div>
      )}

      {/* MODALE CRÉATION DE GROUPE */}
      {showNewGroupModal && (
        <div className="fixed inset-0 z-[75] bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateGroup}
            className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 space-y-3 text-xs max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Créer un groupe Atinsa / Togoun</h3>
              <button type="button" onClick={() => setShowNewGroupModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Nom du groupe</label>
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Ex : Chorale des Initiés d'Abomey"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Confidentialité</label>
              <select
                value={newGroupPrivacy}
                onChange={(e) => setNewGroupPrivacy(e.target.value as "Public" | "Privé")}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              >
                <option value="Public">Public (synchronisé avec Togoun)</option>
                <option value="Privé">Privé (membres uniquement)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Description</label>
              <textarea
                value={newGroupDesc}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                rows={2}
                placeholder="Objet du groupe..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>
            {dmContacts.length > 0 && (
              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5 text-blue-600" /> Ajouter des membres ({newGroupMemberIds.length})
                </label>
                <div className="max-h-32 overflow-y-auto border border-slate-200 rounded-xl p-2 space-y-1">
                  {dmContacts.map((c) => {
                    const checked = Boolean(c.peerUserId && newGroupMemberIds.includes(c.peerUserId));
                    return (
                      <label key={c.id} className="flex items-center gap-2 cursor-pointer py-0.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (!c.peerUserId) return;
                            setNewGroupMemberIds((prev) =>
                              prev.includes(c.peerUserId!)
                                ? prev.filter((id) => id !== c.peerUserId)
                                : [...prev, c.peerUserId!]
                            );
                          }}
                          className="accent-blue-600"
                        />
                        <span className="truncate font-semibold text-[#0A1628]">{c.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
              Créer le groupe
            </button>
          </form>
        </div>
      )}

      {/* OVERLAY APPEL VOCAL / VIDÉO / PARTAGE D'ÉCRAN RÉEL AGORA */}
      {activeCall && (
        <div className="fixed inset-0 z-[90] bg-[#0A1628] text-white flex flex-col items-center justify-between py-10 px-6">
          <div ref={callRemoteVideoRef} className="absolute inset-0 w-full h-full object-cover" />
          {activeCall.type === "video" && !activeCall.videoOff && (
            <div
              ref={callLocalVideoRef}
              className="absolute top-5 right-5 z-20 w-28 h-40 rounded-2xl overflow-hidden border-2 border-blue-500 bg-black shadow-2xl"
            />
          )}

          <div className="relative z-10 text-center space-y-2 bg-black/45 backdrop-blur-md px-5 py-3 rounded-2xl">
            <img
              src={activeCall.peerAvatar}
              alt={activeCall.peerName}
              className="w-20 h-20 rounded-full object-cover border-4 border-blue-500 mx-auto"
            />
            <h3 className="text-lg font-bold">{activeCall.peerName}</h3>
            <p className="text-xs text-blue-300">
              {activeCall.connected
                ? `Appel ${activeCall.type === "video" ? "vidéo" : "vocal"} connecté (Agora)`
                : "Sonnerie en cours..."}
            </p>
          </div>

          <div className="relative z-10 flex items-center gap-4">
            <button
              type="button"
              onClick={() => {
                const next = !activeCall.muted;
                setActiveCall({ ...activeCall, muted: next });
                callTracksRef.current.audioTrack?.setEnabled(!next);
              }}
              className="w-13 h-13 p-3.5 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              title="Micro"
            >
              {activeCall.muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>
            {activeCall.type === "video" && (
              <button
                type="button"
                onClick={() => {
                  const next = !activeCall.videoOff;
                  setActiveCall({ ...activeCall, videoOff: next });
                  callTracksRef.current.videoTrack?.setEnabled(!next);
                }}
                className="w-13 h-13 p-3.5 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                title="Caméra"
              >
                {activeCall.videoOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
              </button>
            )}
            <button
              type="button"
              onClick={handleToggleScreenShare}
              className={`hidden sm:flex w-13 h-13 p-3.5 rounded-full items-center justify-center cursor-pointer ${
                activeCall.screenSharing ? "bg-blue-600" : "bg-white/15 hover:bg-white/25"
              }`}
              title="Partager l'écran"
            >
              <MonitorUp className="w-6 h-6" />
            </button>
            <button
              type="button"
              onClick={handleHangupCall}
              className="w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center cursor-pointer shadow-xl"
              title="Raccrocher"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
