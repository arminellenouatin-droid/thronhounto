"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { uploadFileToR2 } from "@/lib/uploadClient";
import { resolveUserPhoto } from "@/lib/avatar";
import { UploadProgressBar } from "./UploadProgressBar";
import {
  Send,
  Mic,
  Paperclip,
  Phone,
  Video,
  CheckCheck,
  Search,
  Users,
  Plus,
  X,
  PhoneOff,
  MicOff,
  ArrowLeft,
  Globe,
  Lock,
  CheckCircle2,
  Camera,
  Square,
  Trash2,
} from "lucide-react";

interface ChatMessage {
  id: string;
  senderId: string;
  senderNom: string;
  senderPhoto?: string;
  isMe: boolean;
  text?: string;
  mediaUrl?: string;
  mediaType?: "image" | "video" | "audio" | "file" | null;
  timestamp: string;
  status: "sent" | "delivered" | "read";
}

interface ConversationItem {
  id: string;
  peerUserId?: string;
  groupId?: string;
  name: string;
  avatar: string;
  isGroup: boolean;
  privacy?: "Public" | "Privé";
  membersCount?: number;
  lastMessage: string;
  time: string;
  unread: number;
}

interface AtinsaMessengerProps {
  isMemberOfLignee?: boolean;
  currentUser?: {
    id?: string;
    nom: string;
    prenom: string;
    grade?: string;
    photoUrl?: string;
  } | null;
  onClose?: () => void;
}

export const AtinsaMessenger: React.FC<AtinsaMessengerProps> = ({
  currentUser,
  onClose,
}) => {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatFilter, setChatFilter] = useState<"tous" | "groupes" | "prives">("tous");
  const [searchQuery, setSearchQuery] = useState("");
  const [inputMessage, setInputMessage] = useState("");
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedAudioBlob, setRecordedAudioBlob] = useState<Blob | null>(null);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [isSendingVoice, setIsSendingVoice] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [activeCall, setActiveCall] = useState<{ type: "audio" | "video"; muted: boolean } | null>(null);

  // Création de groupe synchronisé Messagerie <-> Togoun
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupPrivacy, setNewGroupPrivacy] = useState<"Public" | "Privé">("Public");
  const [newGroupDesc, setNewGroupDesc] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  // Charger les vrais contacts & groupes Togoun depuis Neon (/api/messages)
  const loadConversations = useCallback(async () => {
    try {
      const res = await fetch("/api/messages", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.success) return;

      const groupConvs: ConversationItem[] = (data.groups || []).map((g: any) => ({
        id: g.id,
        groupId: g.groupId,
        name: g.name,
        avatar: "/images/avatars/avatar-homme.svg",
        isGroup: true,
        privacy: g.privacy === "Privé" ? "Privé" : "Public",
        membersCount: g.membersCount || 1,
        lastMessage:
          g.privacy === "Public"
            ? "Groupe Public • Synchronisé avec le fil Togoun"
            : "Groupe Privé • Réservé aux membres",
        time: "",
        unread: 0,
      }));

      const dmConvs: ConversationItem[] = (data.contacts || []).map((c: any) => ({
        id: c.id,
        peerUserId: c.peerUserId,
        name: c.name,
        avatar: c.avatar,
        isGroup: false,
        lastMessage: "Appuyez pour démarrer la discussion",
        time: "",
        unread: 0,
      }));

      const merged = [...groupConvs, ...dmConvs];
      setConversations(merged);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Charger les messages de la discussion active + polling temps réel toutes les 6s
  const loadMessages = useCallback(
    async (convId: string) => {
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
          mediaUrl: m.media_url || undefined,
          mediaType: m.media_type || null,
          timestamp: m.created_at
            ? new Date(m.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
            : "",
          status: "read",
        }));
        setMessages(mapped);
      } catch {
        // ignore
      }
    },
    [currentUser?.id]
  );

  useEffect(() => {
    if (!activeConvId) return;
    loadMessages(activeConvId);
    const interval = setInterval(() => loadMessages(activeConvId), 6000);
    return () => clearInterval(interval);
  }, [activeConvId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const activeConv = conversations.find((c) => c.id === activeConvId) || null;

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !inputMessage.trim()) return;

    const text = inputMessage.trim();
    setInputMessage("");

    const nowTime = new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    const optimistic: ChatMessage = {
      id: `tmp-${Date.now()}`,
      senderId: currentUser?.id || "me",
      senderNom: currentUser ? `${currentUser.prenom} ${currentUser.nom}` : "Moi",
      isMe: true,
      text,
      timestamp: nowTime,
      status: "sent",
    };
    setMessages((prev) => [...prev, optimistic]);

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
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        setMessages((prev) =>
          prev.map((m) => (m.id === optimistic.id ? { ...m, id: String(data.id || m.id), status: "read" } : m))
        );
        if (data.publishedToFeed) {
          showToast("Message publié dans le groupe et sur le fil d'actualité Togoun !");
        }
      }
    } catch {
      showToast("Erreur réseau lors de l'envoi.");
    }
  };

  // Nettoyage micro/timer si le composant est démonté
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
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
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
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
          const previewUrl = URL.createObjectURL(blob);
          setRecordedAudioBlob(blob);
          setRecordedAudioUrl(previewUrl);
        }
        setIsRecording(false);
      };

      recorder.start();
      setRecordedAudioBlob(null);
      if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
      setRecordedAudioUrl(null);
      setRecordSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      showToast("Veuillez autoriser l'accès au microphone pour enregistrer un vocal.");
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
          text: `🎤 Note vocale (${formatRecordTime(recordSeconds)})`,
          mediaUrl: fileUrl,
          mediaType: "audio",
        }),
      });
      discardVoiceRecording();
      await loadMessages(activeConv.id);
      setTimeout(() => setUploadProgress(null), 900);
      showToast("Note vocale envoyée !");
    } catch (err: any) {
      setUploadProgress(null);
      showToast(err?.message || "Erreur lors de l'envoi de la note vocale.");
    } finally {
      setIsSendingVoice(false);
    }
  };

  const handleAttachFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;
    setUploadProgress(1);
    try {
      const { fileUrl } = await uploadFileToR2(file, "uploads", (pct) => setUploadProgress(pct));
      setUploadProgress(100);
      const mediaType: "image" | "video" | "audio" | "file" = file.type.startsWith("image/")
        ? "image"
        : file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("audio/")
        ? "audio"
        : "file";

      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_message",
          convId: activeConv.id,
          isGroup: activeConv.isGroup,
          peerUserId: activeConv.peerUserId,
          text: mediaType === "file" ? `📎 ${file.name}` : "",
          mediaUrl: fileUrl,
          mediaType,
        }),
      });
      await loadMessages(activeConv.id);
      setTimeout(() => setUploadProgress(null), 1000);
    } catch (err: any) {
      setUploadProgress(null);
      showToast(err?.message || "Erreur lors de l'envoi vers R2.");
    } finally {
      e.target.value = "";
    }
  };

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
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data?.success) {
        await loadConversations();
        if (data.convId) setActiveConvId(data.convId);
        setShowNewGroupModal(false);
        setNewGroupName("");
        setNewGroupDesc("");
        showToast(
          newGroupPrivacy === "Public"
            ? "Groupe Public créé et synchronisé avec Togoun !"
            : "Groupe Privé créé (réservé aux membres)."
        );
      } else {
        showToast(data?.error || "Impossible de créer le groupe.");
      }
    } catch {
      showToast("Erreur réseau.");
    }
  };

  const filteredConversations = conversations.filter((c) => {
    if (chatFilter === "groupes" && !c.isGroup) return false;
    if (chatFilter === "prives" && c.isGroup) return false;
    if (searchQuery.trim() && !c.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="w-full h-[86vh] md:h-[82vh] bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex font-sans relative">
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[80] bg-[#0A1628] text-white text-xs font-bold px-4 py-2 rounded-full shadow-xl border border-blue-500/40 flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* COLONNE GAUCHE : LISTE DES DISCUSSIONS STYLE WHATSAPP                */}
      {/* (Plein écran sur mobile quand aucune discussion n'est ouverte)        */}
      {/* ==================================================================== */}
      <aside
        className={`${
          activeConv ? "hidden md:flex" : "flex"
        } w-full md:w-[340px] flex-shrink-0 flex-col border-r border-slate-200 bg-white`}
      >
        {/* En-tête WhatsApp */}
        <div className="px-4 py-3 bg-[#0A1628] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src={resolveUserPhoto(currentUser?.photoUrl, "homme")}
              alt=""
              className="w-9 h-9 rounded-full object-cover border border-blue-400"
            />
            <div>
              <h2 className="font-bold text-sm leading-tight">Atinsa</h2>
              <p className="text-[10px] text-blue-300">Messagerie &amp; Groupes</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowNewGroupModal(true)}
              className="p-2 rounded-full hover:bg-white/10 text-white cursor-pointer"
              title="Créer un groupe"
            >
              <Plus className="w-5 h-5" />
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
                title="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Barre de recherche WhatsApp */}
        <div className="p-2.5 border-b border-slate-100 space-y-2 bg-slate-50/70">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher ou démarrer une discussion..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs text-[#090A0F] focus:outline-none focus:border-blue-600"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {[
              { id: "tous" as const, label: "Toutes" },
              { id: "groupes" as const, label: "Groupes" },
              { id: "prives" as const, label: "Contacts" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setChatFilter(f.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                  chatFilter === f.id
                    ? "bg-blue-600 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Liste des discussions */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {filteredConversations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Aucune discussion trouvée. Créez un groupe avec le bouton « + ».
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const selected = activeConvId === conv.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveConvId(conv.id)}
                  className={`w-full px-3.5 py-3 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                    selected ? "bg-blue-50" : "hover:bg-slate-50"
                  }`}
                >
                  {conv.isGroup ? (
                    <div className="w-12 h-12 rounded-full bg-[#0A1628] text-blue-400 flex items-center justify-center flex-shrink-0">
                      <Users className="w-5 h-5" />
                    </div>
                  ) : (
                    <img
                      src={conv.avatar}
                      alt={conv.name}
                      className="w-12 h-12 rounded-full object-cover border border-slate-200 flex-shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#090A0F] truncate">{conv.name}</p>
                      {conv.isGroup && (
                        <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 text-slate-600 flex items-center gap-0.5 flex-shrink-0">
                          {conv.privacy === "Privé" ? <Lock className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5 text-blue-600" />}
                          {conv.privacy}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 truncate mt-0.5">{conv.lastMessage}</p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* ==================================================================== */}
      {/* COLONNE DROITE : FENÊTRE DE CHAT STYLE WHATSAPP                      */}
      {/* ==================================================================== */}
      <section
        className={`${
          activeConv ? "flex" : "hidden md:flex"
        } flex-1 flex-col bg-[#F1F5F9] min-w-0`}
      >
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-[#0A1628] text-blue-400 flex items-center justify-center">
              <Users className="w-8 h-8" />
            </div>
            <h3 className="font-serif font-bold text-lg text-[#0A1628]">Atinsa Messenger</h3>
            <p className="text-xs text-slate-500 max-w-sm">
              Sélectionnez une discussion ou un groupe pour échanger en direct. Les messages des groupes <strong>Publics</strong> apparaissent aussi sur le fil <strong>Togoun</strong>.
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
                  aria-label="Retour aux discussions"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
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
                    {activeConv.isGroup
                      ? activeConv.privacy === "Public"
                        ? "Groupe Public • Visible sur Togoun"
                        : "Groupe Privé • Membres uniquement"
                      : "En ligne"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveCall({ type: "video", muted: false })}
                  className="p-2 rounded-full hover:bg-slate-100 text-[#0A1628] cursor-pointer"
                  title="Appel vidéo"
                >
                  <Video className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCall({ type: "audio", muted: false })}
                  className="p-2 rounded-full hover:bg-slate-100 text-[#0A1628] cursor-pointer"
                  title="Appel vocal"
                >
                  <Phone className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Flux des bulles WhatsApp */}
            <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-2.5">
              {messages.length === 0 ? (
                <div className="py-12 text-center">
                  <span className="inline-block px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-[11px] text-slate-500 shadow-xs">
                    {activeConv.isGroup && activeConv.privacy === "Public"
                      ? "Groupe Public : vos messages apparaîtront aussi dans le fil d'actualité Togoun."
                      : "Messages chiffrés • Envoyez votre premier message."}
                  </span>
                </div>
              ) : (
                messages.map((m) => (
                  <div key={m.id} className={`flex ${m.isMe ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-3.5 py-2 shadow-xs space-y-1 ${
                        m.isMe
                          ? "bg-blue-600 text-white rounded-br-sm"
                          : "bg-white text-[#090A0F] border border-slate-200 rounded-bl-sm"
                      }`}
                    >
                      {!m.isMe && activeConv.isGroup && (
                        <p className="text-[10px] font-bold text-blue-600">{m.senderNom}</p>
                      )}
                      {m.mediaUrl && m.mediaType === "image" && (
                        <img src={m.mediaUrl} alt="Média" className="rounded-xl max-h-60 object-cover" />
                      )}
                      {m.mediaUrl && m.mediaType === "video" && (
                        <video src={m.mediaUrl} controls className="rounded-xl max-h-60 bg-black" />
                      )}
                      {m.mediaUrl && m.mediaType === "audio" && (
                        <audio src={m.mediaUrl} controls className="max-w-full" />
                      )}
                      {m.text && <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap">{m.text}</p>}
                      <div className={`flex items-center justify-end gap-1 text-[10px] ${m.isMe ? "text-blue-100" : "text-slate-400"}`}>
                        <span>{m.timestamp}</span>
                        {m.isMe && <CheckCheck className="w-3.5 h-3.5" />}
                      </div>
                    </div>
                  </div>
                ))
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Barre de progression R2 si pièce jointe en cours */}
            {uploadProgress !== null && (
              <div className="px-4 py-1.5 bg-white border-t border-slate-200">
                <UploadProgressBar progress={uploadProgress} label="Envoi pièce jointe" />
              </div>
            )}

            {/* Barre de saisie style WhatsApp + Enregistreur vocal complet (Stop / Pré-écoute / Supprimer / Envoyer) */}
            {isRecording ? (
              <div className="px-3 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={discardVoiceRecording}
                  className="p-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  title="Supprimer l'enregistrement"
                  aria-label="Supprimer l'enregistrement"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="flex-1 flex items-center justify-center gap-2 text-xs font-bold text-[#0A1628]">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
                  <span>Enregistrement vocal…</span>
                  <span className="font-mono text-blue-600">{formatRecordTime(recordSeconds)}</span>
                </div>
                <button
                  type="button"
                  onClick={stopVoiceRecording}
                  className="px-3.5 py-2 rounded-full bg-[#0A1628] hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  title="Arrêter pour écouter ou envoyer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Arrêter</span>
                </button>
              </div>
            ) : recordedAudioUrl ? (
              <div className="px-3 py-2.5 bg-white border-t border-slate-200 flex items-center gap-2">
                <button
                  type="button"
                  onClick={discardVoiceRecording}
                  className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer flex-shrink-0"
                  title="Supprimer le vocal"
                  aria-label="Supprimer le vocal"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <audio src={recordedAudioUrl} controls className="flex-1 h-9 min-w-0" />
                <button
                  type="button"
                  disabled={isSendingVoice}
                  onClick={sendRecordedVoiceNote}
                  className="px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer flex-shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isSendingVoice ? "Envoi..." : "Envoyer"}</span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSendMessage}
                className="px-3 py-2.5 bg-white border-t border-slate-200 flex items-center gap-2"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,video/*,audio/*,.pdf"
                  onChange={handleAttachFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-full hover:bg-slate-100 text-slate-600 cursor-pointer"
                  title="Joindre photo, vidéo, audio ou document"
                >
                  <Paperclip className="w-5 h-5" />
                </button>

                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Écrire un message..."
                  className="flex-1 px-4 py-2 rounded-full bg-slate-100 text-xs sm:text-sm text-[#090A0F] focus:outline-none focus:ring-2 focus:ring-blue-600/30"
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
                    aria-label="Message vocal"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                )}
              </form>
            )}
          </>
        )}
      </section>

      {/* MODALE CRÉATION DE GROUPE SYNCHRONISÉ */}
      {showNewGroupModal && (
        <div className="fixed inset-0 z-[75] bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateGroup}
            className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 space-y-3.5 text-xs"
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
                <option value="Public">Public (messages visibles aussi sur le fil Togoun)</option>
                <option value="Privé">Privé (réservé uniquement aux membres du groupe)</option>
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
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
              Créer le groupe
            </button>
          </form>
        </div>
      )}

      {/* OVERLAY APPEL VOCAL / VIDÉO WHATSAPP */}
      {activeCall && activeConv && (
        <div className="fixed inset-0 z-[80] bg-[#0A1628] text-white flex flex-col items-center justify-between py-12 px-6">
          <div className="text-center space-y-2">
            <img
              src={activeConv.avatar}
              alt={activeConv.name}
              className="w-24 h-24 rounded-full object-cover border-4 border-blue-500 mx-auto"
            />
            <h3 className="text-lg font-bold">{activeConv.name}</h3>
            <p className="text-xs text-blue-300">
              {activeCall.type === "video" ? "Appel vidéo chiffré en cours..." : "Appel vocal chiffré en cours..."}
            </p>
          </div>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveCall({ ...activeCall, muted: !activeCall.muted })}
              className="w-14 h-14 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              {activeCall.muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveCall(null)}
              className="w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center cursor-pointer"
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
