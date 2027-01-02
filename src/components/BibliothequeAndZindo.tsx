"use client";

import React, { useState, useRef, useEffect } from "react";
import { uploadFileToR2 } from "@/lib/uploadClient";
import {
  BookOpen,
  Download,
  Headphones,
  CheckCircle2,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Video,
  Clock,
  Eye,
  Sliders,
  Plus,
  X,
  Heart,
  MessageSquare,
  Share2,
  Send,
  Search,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { SocialShareModal } from "./SocialShareModal";
import { VoiceGuideButton } from "./VoiceGuideButton";
import { UploadProgressBar } from "./UploadProgressBar";
import { ContentReviewsSection } from "./ContentReviewsSection";

export type NouyinMediaType = "audio" | "video";

export interface NouyinItem {
  id: string;
  titre: string;
  type: NouyinMediaType;
  categorie: string;
  dureeMinutes: number;
  intervenant: string;
  editeurLignee: string;
  imageUrl: string;
  mediaUrl: string;
  nbEcoutesVues: number;
  nbTelechargements: number;
  tempsVisionnageHeures?: number;
  tempsEcouteHeures?: number;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  userLiked?: boolean;
  description: string;
  prixMinuteFCFA: number;
  prixTelechargementFCFA: number;
  isBoosted?: boolean;
}

interface BibliothequeProps {
  userPlan?: string;
  walletBalance?: number;
  currentUser?: {
    id?: string;
    role?: string;
    nom: string;
    prenom: string;
    grade: string;
    lignee: string;
  } | null;
  onOpenLogin?: () => void;
  onBalanceUpdate?: (newBal: number) => void;
  externalSearch?: string;
  controlledTab?: "mediatheque" | "editeur" | "admin";
  onTabChange?: (tab: "mediatheque" | "editeur" | "admin") => void;
}

export const BibliothequeAndZindo: React.FC<BibliothequeProps> = ({
  walletBalance = 0,
  currentUser,
  onOpenLogin,
  onBalanceUpdate,
  externalSearch = "",
  controlledTab,
  onTabChange,
}) => {
  const [internalTab, setInternalTab] = useState<"mediatheque" | "editeur" | "admin">("mediatheque");
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: "mediatheque" | "editeur" | "admin") => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [selectedCategory, setSelectedCategory] = useState("Tous");
  const [typeFilter, setTypeFilter] = useState<"tous" | "audio" | "video">("tous");
  const [localSearch, setLocalSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Lecteur réel HTML5 audio / vidéo
  const [activeItem, setActiveItem] = useState<NouyinItem | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  // Paiement / téléchargement
  const [showPayModal, setShowPayModal] = useState<{ item: NouyinItem; action: "telechargement" } | null>(null);
  const [downloadPayMethod, setDownloadPayMethod] = useState<"wallet" | "moneroo">("moneroo");
  const isVisitor = currentUser?.role === "visitor";

  useEffect(() => {
    if (!showPayModal) return;
    const cost = showPayModal.item.prixTelechargementFCFA;
    setDownloadPayMethod(walletBalance >= cost ? "wallet" : "moneroo");
  }, [showPayModal, walletBalance]);

  // Dépôt de média
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [newTitre, setNewTitre] = useState("");
  const [newType, setNewType] = useState<NouyinMediaType>("audio");
  const [newCat, setNewCat] = useState("Enseignements des Fondateurs");
  const [newDuree, setNewDuree] = useState(15);
  const [newIntervenant, setNewIntervenant] = useState("");
  const [newFileUrl, setNewFileUrl] = useState("");
  const [newThumbUrl, setNewThumbUrl] = useState("");
  const [mediaUploadProgress, setMediaUploadProgress] = useState<number | null>(null);

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const categories = [
    "Tous",
    "Enseignements des Fondateurs",
    "Cantiques & Louanges Sacrées",
    "Rituels & Cérémonies Yesoufifo",
    "Conseils des Hounnon",
  ];

  const [medias, setMedias] = useState<NouyinItem[]>([]);
  const [myMedias, setMyMedias] = useState<(NouyinItem & { status?: string })[]>([]);
  const [isPublishingMedia, setIsPublishingMedia] = useState(false);

  const loadNouyinMedias = async () => {
    try {
      const res = await fetch("/api/nouyin", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.medias)) {
          setMedias(data.medias);
        }
      }
      if (currentUser) {
        const mineRes = await fetch("/api/nouyin?mine=1", { cache: "no-store" });
        if (mineRes.ok) {
          const mineData = await mineRes.json();
          if (mineData?.success && Array.isArray(mineData.medias)) {
            setMyMedias(mineData.medias);
          }
        }
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadNouyinMedias();
  }, [currentUser]);

  const [shareModalData, setShareModalData] = useState<{
    isOpen: boolean;
    title: string;
    imageUrl?: string;
    itemId?: string;
  }>({ isOpen: false, title: "" });

  const [commentsModalItem, setCommentsModalItem] = useState<NouyinItem | null>(null);
  const [commentInput, setCommentInput] = useState("");
  const [mediaComments, setMediaComments] = useState<
    Record<string, { id: string; author: string; text: string; time: string }[]>
  >({});

  // Synchronisation lecture/pause réelle
  useEffect(() => {
    const el = activeItem?.type === "video" ? videoRef.current : audioRef.current;
    if (!el) return;
    el.muted = isMuted;
    if (isPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [activeItem, isPlaying, isMuted]);

  const handlePlayMedia = (item: NouyinItem) => {
    setMedias((prev) =>
      prev.map((m) => (m.id === item.id ? { ...m, nbEcoutesVues: m.nbEcoutesVues + 1 } : m))
    );
    setActiveItem({ ...item, nbEcoutesVues: item.nbEcoutesVues + 1 });
    setCurrentTime(0);
    setIsPlaying(true);
  };

  const handleToggleLike = (itemId: string) => {
    setMedias((prev) =>
      prev.map((m) => {
        if (m.id !== itemId) return m;
        const next = !m.userLiked;
        return { ...m, userLiked: next, likesCount: m.likesCount + (next ? 1 : -1) };
      })
    );
  };

  const handleAddComment = (itemId: string) => {
    if (!commentInput.trim()) return;
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    const newCm = {
      id: `cm-${Date.now()}`,
      author: `${currentUser.prenom} ${currentUser.nom} (${currentUser.grade})`,
      text: commentInput.trim(),
      time: "À l'instant",
    };
    setMediaComments((prev) => ({
      ...prev,
      [itemId]: [...(prev[itemId] || []), newCm],
    }));
    setMedias((prev) =>
      prev.map((m) => (m.id === itemId ? { ...m, commentsCount: m.commentsCount + 1 } : m))
    );
    setCommentInput("");
  };

  const handleConfirmDownload = () => {
    if (!showPayModal) return;
    if (!currentUser) {
      setShowPayModal(null);
      onOpenLogin?.();
      return;
    }
    const { item } = showPayModal;
    const cost = item.prixTelechargementFCFA;
    if (walletBalance < cost) {
      showToast(`Solde Wallet insuffisant (${walletBalance.toLocaleString("fr-FR")} FCFA disponibles).`);
      return;
    }
    onBalanceUpdate?.(walletBalance - cost);
    setMedias((prev) =>
      prev.map((m) =>
        m.id === item.id ? { ...m, nbTelechargements: m.nbTelechargements + 1 } : m
      )
    );
    setShowPayModal(null);
    // Déclencher l'ouverture/téléchargement direct du fichier
    if (typeof window !== "undefined") {
      window.open(item.mediaUrl, "_blank", "noopener,noreferrer");
    }
    showToast(`Téléchargement lancé (${cost.toLocaleString("fr-FR")} FCFA — 75% éditeur / 25% plateforme).`);
  };

  const captureVideoThumbnailFile = (videoFile: File): Promise<File | null> => {
    return new Promise((resolve) => {
      try {
        const video = document.createElement("video");
        const objectUrl = URL.createObjectURL(videoFile);
        video.src = objectUrl;
        video.muted = true;
        video.playsInline = true;
        video.crossOrigin = "anonymous";

        const cleanup = () => URL.revokeObjectURL(objectUrl);

        video.onloadedmetadata = () => {
          const seekTarget = Number.isFinite(video.duration) && video.duration > 1 ? Math.min(1.2, video.duration / 4) : 0.2;
          video.currentTime = seekTarget;
        };

        video.onseeked = () => {
          try {
            const w = video.videoWidth || 640;
            const h = video.videoHeight || 360;
            const canvas = document.createElement("canvas");
            canvas.width = Math.min(800, w);
            canvas.height = Math.round((canvas.width / w) * h);
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              cleanup();
              return resolve(null);
            }
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(
              (blob) => {
                cleanup();
                if (!blob) return resolve(null);
                resolve(new File([blob], `thumb-${Date.now()}.jpg`, { type: "image/jpeg" }));
              },
              "image/jpeg",
              0.82
            );
          } catch {
            cleanup();
            resolve(null);
          }
        };

        video.onerror = () => {
          cleanup();
          resolve(null);
        };
      } catch {
        resolve(null);
      }
    });
  };

  const handleMediaFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideoFile = file.type.startsWith("video/");
    setNewType(isVideoFile ? "video" : "audio");
    setNewThumbUrl("");
    setMediaUploadProgress(1);
    try {
      const { fileUrl } = await uploadFileToR2(file, "medias", (pct) => {
        setMediaUploadProgress(pct);
      });
      setNewFileUrl(fileUrl);

      // Capture automatique de la vraie miniature de la vidéo uploadée vers R2
      if (isVideoFile) {
        const thumbFile = await captureVideoThumbnailFile(file);
        if (thumbFile) {
          const uploadedThumb = await uploadFileToR2(thumbFile, "medias").catch(() => null);
          if (uploadedThumb?.fileUrl) {
            setNewThumbUrl(uploadedThumb.fileUrl);
          }
        }
      }

      setMediaUploadProgress(100);
      showToast("Téléversement terminé (100 %) !");
    } catch (err: any) {
      setMediaUploadProgress(null);
      showToast(err?.message || "Erreur lors du téléversement vers R2.");
    }
  };

  const handleCreateMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    if (!newTitre.trim() || !newFileUrl) {
      showToast("Veuillez saisir un titre et téléverser votre fichier MP3 ou MP4.");
      return;
    }
    setIsPublishingMedia(true);
    try {
      const res = await fetch("/api/nouyin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: newTitre.trim(),
          type: newType,
          categorie: newCat,
          dureeMinutes: Number(newDuree || 10),
          intervenant: newIntervenant.trim() || `${currentUser.prenom} ${currentUser.nom}`,
          mediaUrl: newFileUrl,
          imageUrl: newThumbUrl || undefined,
          description: "Enregistrement déposé dans la médiathèque Nouyin thronton.",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || "Impossible de publier ce média.");
        return;
      }
      const createdTitle = newTitre.trim();
      setShowUploadModal(false);
      setNewTitre("");
      setNewFileUrl("");
      setMediaUploadProgress(null);
      await loadNouyinMedias();
      setActiveTab("mediatheque");
      showToast(`« ${createdTitle} » est publié et disponible sur Nouyin thronton !`);
    } catch {
      showToast("Erreur réseau lors de la publication du média.");
    } finally {
      setIsPublishingMedia(false);
    }
  };

  const handleToggleMediaStatus = async (mediaId: string, currentStatus?: string) => {
    const nextStatus = currentStatus === "paused" ? "active" : "paused";
    const res = await fetch("/api/nouyin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: mediaId, status: nextStatus }),
    });
    if (res.ok) {
      await loadNouyinMedias();
      showToast(nextStatus === "active" ? "Média remis en ligne." : "Média mis en pause.");
    }
  };

  const handleDeleteMedia = async (mediaId: string) => {
    if (!confirm("Supprimer définitivement ce média de Nouyin thronton ?")) return;
    const res = await fetch(`/api/nouyin?id=${encodeURIComponent(mediaId)}`, { method: "DELETE" });
    if (res.ok) {
      await loadNouyinMedias();
      showToast("Média supprimé.");
    }
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const effectiveSearch = (externalSearch || localSearch).trim().toLowerCase();
  const filteredMedias = medias
    .filter((m) => {
      if (selectedCategory !== "Tous" && m.categorie !== selectedCategory) return false;
      if (typeFilter !== "tous" && m.type !== typeFilter) return false;
      if (effectiveSearch) {
        const hay = `${m.titre} ${m.intervenant} ${m.editeurLignee} ${m.description}`.toLowerCase();
        if (!hay.includes(effectiveSearch)) return false;
      }
      return true;
    })
    .sort(
      (a, b) =>
        Number(Boolean(b.isBoosted)) - Number(Boolean(a.isBoosted)) ||
        b.nbEcoutesVues + b.nbTelechargements * 2 - (a.nbEcoutesVues + a.nbTelechargements * 2)
    );

  const handleSkipTrack = (direction: -1 | 1) => {
    if (!activeItem || filteredMedias.length === 0) return;
    const idx = filteredMedias.findIndex((m) => m.id === activeItem.id);
    if (idx === -1) return;
    const nextIdx = (idx + direction + filteredMedias.length) % filteredMedias.length;
    handlePlayMedia(filteredMedias[nextIdx]);
  };

  return (
    <div className={`w-full max-w-5xl mx-auto px-3 sm:px-4 py-3 space-y-4 font-sans ${activeItem ? "pb-52" : "pb-24"}`}>
      {toastMsg && (
        <div className="fixed bottom-24 md:bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#0A1628] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-xl border border-blue-500/40 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* 1. EN-TÊTE NOUYIN THRONTON (TITRE SEUL SUR MOBILE + RECHERCHE/FILTRE COMPACTS) */}
      <div className="bg-[#0A1628] rounded-2xl p-4 sm:p-5 text-white border border-slate-800">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="hidden sm:flex w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 text-blue-400 items-center justify-center flex-shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif font-bold text-lg sm:text-2xl text-white truncate">Nouyin thronton</h1>
              <p className="text-[11px] sm:text-xs text-blue-200/80 truncate">
                Médiathèque · Chants, audios MP3 &amp; vidéos HD
              </p>
            </div>
          </div>

          {/* Bouton rapide Créer MP3 / MP4 (strictement masqué pour les visiteurs et non-connectés) + Recherche/Filtre */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {Boolean(currentUser && !isVisitor && currentUser.role !== "visitor") && (
              <button
                type="button"
                onClick={() => setShowUploadModal(true)}
                className="min-h-[40px] px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Créer</span>
              </button>
            )}
          {activeTab === "mediatheque" && (
            <div className="flex sm:hidden items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen((o) => !o);
                  setMobileFilterOpen(false);
                }}
                className={`w-11 h-11 flex items-center justify-center rounded-full border cursor-pointer ${
                  mobileSearchOpen || localSearch
                    ? "bg-blue-600 text-white border-blue-500"
                    : "bg-white/10 text-white border-white/15"
                }`}
                aria-label="Rechercher dans Nouyin"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileFilterOpen((o) => !o);
                  setMobileSearchOpen(false);
                }}
                className={`relative w-11 h-11 flex items-center justify-center rounded-full border cursor-pointer ${
                  mobileFilterOpen || typeFilter !== "tous" || selectedCategory !== "Tous"
                    ? "bg-blue-600 text-white border-blue-500"
                    : "bg-white/10 text-white border-white/15"
                }`}
                aria-label="Filtrer les médias"
              >
                <Sliders className="w-4 h-4" />
              </button>
            </div>
          )}
          </div>

          {/* Navigation Desktop (xl+) — sur mobile/tablette pilotée par la 2ᵉ ligne du Header */}
          <div className="hidden xl:flex flex-wrap items-center gap-2">
            <VoiceGuideButton
              variant="dark"
              text="Vous êtes dans la médiathèque Nouyin thronton. Appuyez sur le gros bouton bleu Lecture sur n'importe quel chant audio ou vidéo pour l'écouter immédiatement."
            />
            <div className="flex items-center gap-1.5 bg-white/10 p-1 rounded-full text-xs">
              {[
                { id: "mediatheque" as const, label: "Médiathèque" },
                { id: "editeur" as const, label: "Espace Éditeur" },
                { id: "admin" as const, label: "Tarifs & Quotas" },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`px-3.5 py-1.5 rounded-full font-bold transition-colors cursor-pointer ${
                    activeTab === t.id ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. MÉDIATHÈQUE */}
      {activeTab === "mediatheque" && (
        <div className="space-y-4">
          {/* Barre de recherche + filtre Audio / Vidéo (dépliable sur mobile, toujours visible sur sm+) */}
          <div className={`${mobileSearchOpen || mobileFilterOpen ? "block" : "hidden sm:block"} bg-white rounded-2xl p-4 border border-slate-200 space-y-3`}>
            <div className={`${mobileSearchOpen ? "flex" : "hidden sm:flex"} flex-col sm:flex-row gap-2.5`}>
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Rechercher un chant, un enseignement, un intervenant..."
                  className="w-full pl-10 pr-4 py-2 rounded-full bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
                />
              </div>
              <div className="hidden sm:flex items-center gap-1.5">
                {[
                  { id: "tous" as const, label: "Tous" },
                  { id: "audio" as const, label: "Audios MP3" },
                  { id: "video" as const, label: "Vidéos HD" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTypeFilter(f.id)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
                      typeFilter === f.id
                        ? "bg-[#0A1628] text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Filtres mobiles (Tous, Audio MP3, Vidéos HD + Catégories) */}
            {mobileFilterOpen && (
              <div className="sm:hidden space-y-2.5">
                <div className="flex items-center gap-1.5">
                  {[
                    { id: "tous" as const, label: "Tous" },
                    { id: "audio" as const, label: "Audios MP3" },
                    { id: "video" as const, label: "Vidéos HD" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTypeFilter(f.id)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        typeFilter === f.id
                          ? "bg-blue-600 text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setSelectedCategory(cat);
                        setMobileFilterOpen(false);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        selectedCategory === cat
                          ? "bg-[#0A1628] text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="hidden sm:flex flex-wrap items-center gap-1.5 pb-0.5 max-w-full">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-full whitespace-nowrap text-xs font-semibold cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Grille des médias */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {filteredMedias.map((item) => {
              const isCurrent = activeItem?.id === item.id;
              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-2xl overflow-hidden border transition-all flex flex-col justify-between ${
                    isCurrent ? "border-blue-600 ring-1 ring-blue-500/30" : "border-slate-200"
                  }`}
                >
                  <div className="relative h-44 bg-[#090A0F] overflow-hidden">
                    {item.type === "video" && (!item.imageUrl || item.imageUrl.includes("images.unsplash.com")) ? (
                      <video
                        src={`${item.mediaUrl}#t=0.5`}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover opacity-90"
                      />
                    ) : (
                      <img src={item.imageUrl} alt={item.titre} className="w-full h-full object-cover opacity-85" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                    <button
                      type="button"
                      onClick={() => (isCurrent ? setIsPlaying((p) => !p) : handlePlayMedia(item))}
                      className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-lg ring-4 ring-white/25 cursor-pointer"
                      aria-label={isCurrent && isPlaying ? "Mettre en pause" : "Lire"}
                    >
                      {isCurrent && isPlaying ? (
                        <Pause className="w-5 h-5" />
                      ) : (
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      )}
                    </button>

                    <div className="absolute top-2 left-2 right-2 flex flex-wrap items-center gap-1">
                      <span className="px-1.5 sm:px-2.5 py-0.5 rounded-full bg-black/75 text-white text-[9px] sm:text-[10px] font-bold flex items-center gap-0.5 sm:gap-1 whitespace-nowrap">
                        <Clock className="w-2.5 h-2.5 sm:w-3 sm:h-3" /> {item.dureeMinutes}
                        <span className="sm:hidden">m</span>
                        <span className="hidden sm:inline"> min</span>
                      </span>
                      <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-blue-600 text-white text-[9px] sm:text-[10px] font-bold uppercase whitespace-nowrap">
                        <span className="sm:hidden">{item.type === "video" ? "MP4" : "MP3"}</span>
                        <span className="hidden sm:inline">{item.type === "video" ? "Vidéo" : "Audio"}</span>
                      </span>
                      {item.isBoosted && (
                        <span
                          title="Média mis en avant"
                          className="px-1.5 sm:px-2 py-0.5 rounded-full bg-[#0A1628] border border-blue-400 text-blue-300 text-[9px] sm:text-[10px] font-black uppercase whitespace-nowrap"
                        >
                          <span className="sm:hidden">★</span>
                          <span className="hidden sm:inline">Boosté ★</span>
                        </span>
                      )}
                    </div>

                    <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-semibold flex items-center gap-1">
                      <Eye className="w-3 h-3 text-blue-400" /> {item.nbEcoutesVues.toLocaleString("fr-FR")}
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-blue-600 uppercase">{item.categorie}</span>
                      <h3 className="font-bold text-sm text-[#0A1628] line-clamp-2 mt-0.5">{item.titre}</h3>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.description}</p>
                    </div>

                    <div className="p-2 bg-slate-50 rounded-xl border border-slate-200 text-[11px] flex items-center justify-between">
                      <span className="font-bold text-[#0A1628] truncate">{item.intervenant}</span>
                      <span className="text-slate-500 text-[10px]">{item.editeurLignee}</span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-3 text-xs font-bold text-slate-600">
                        <button
                          type="button"
                          onClick={() => handleToggleLike(item.id)}
                          className={`flex items-center gap-1 cursor-pointer ${
                            item.userLiked ? "text-blue-600" : "hover:text-blue-600"
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${item.userLiked ? "fill-current" : ""}`} />
                          <span>{item.likesCount}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setCommentsModalItem(item)}
                          className="flex items-center gap-1 hover:text-blue-600 cursor-pointer"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>{item.commentsCount}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setShareModalData({
                              isOpen: true,
                              title: `${item.titre} — ${item.intervenant}`,
                              imageUrl: item.imageUrl,
                              itemId: item.id,
                            })
                          }
                          className="flex items-center gap-1 hover:text-blue-600 cursor-pointer"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>{item.sharesCount}</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePlayMedia(item)}
                          className="px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3 h-3 fill-current" /> Lire
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowPayModal({ item, action: "telechargement" })}
                          className="p-1.5 rounded-full border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                          title="Télécharger"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. ESPACE ÉDITEUR */}
      {activeTab === "editeur" && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif font-bold text-lg text-[#0A1628]">Espace Éditeur Nouyin</h2>
              <p className="text-xs text-slate-600">
                Déposez des audios MP3 ou vidéos HD. Partage 75% éditeur / 25% plateforme.
              </p>
            </div>
            {!isVisitor ? (
              <button
                type="button"
                onClick={() => (currentUser ? setShowUploadModal(true) : onOpenLogin?.())}
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Déposer un média
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                Réservé aux membres affiliés &amp; temples
              </span>
            )}
          </div>
          {isVisitor && (
            <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-slate-700">
              Les comptes <strong>Visiteurs</strong> ne peuvent pas publier d&apos;audios ou de vidéos sur Nouyin thronton. Rejoignez un temple ou une lignée pour devenir éditeur.
            </div>
          )}

          {/* MES DIFFUSIONS PUBLIÉES (ADMINISTRATION CRÉATEUR) */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#0A1628]">
                Mes diffusions MP3 / MP4 ({myMedias.length})
              </h3>
              <span className="text-[11px] text-slate-500">Synchronisées en direct sur la médiathèque</span>
            </div>
            {myMedias.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                Vous n&apos;avez encore publié aucun audio MP3 ni vidéo MP4. Cliquez sur « Déposer un média » pour publier.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {myMedias.map((mm) => (
                  <div
                    key={mm.id}
                    className="p-3 rounded-2xl border border-slate-200 bg-slate-50 flex items-center gap-3"
                  >
                    <div className="w-14 h-14 rounded-xl bg-[#0A1628] text-blue-400 flex items-center justify-center flex-shrink-0">
                      {mm.type === "video" ? <Video className="w-6 h-6" /> : <Headphones className="w-6 h-6" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-bold text-xs text-[#0A1628] truncate">{mm.titre}</p>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                            mm.status === "paused"
                              ? "bg-slate-200 text-slate-700"
                              : "bg-blue-100 text-blue-800"
                          }`}
                        >
                          {mm.status === "paused" ? "Pause" : "En ligne"}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {mm.type === "video" ? "Vidéo MP4" : "Audio MP3"} • {mm.nbEcoutesVues} écoute(s)
                      </p>
                      <div className="mt-2 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handlePlayMedia(mm)}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Lire
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleMediaStatus(mm.id, mm.status)}
                          className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
                        >
                          {mm.status === "paused" ? "Publier" : "Pause"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMedia(mm.id)}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Supprimer
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. TARIFS & QUOTAS */}
      {activeTab === "admin" && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#0A1628]" />
            <h2 className="font-serif font-bold text-lg text-[#0A1628]">Tarifs &amp; Quotas Nouyin</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-bold text-[#0A1628] flex items-center gap-1.5">
                <Headphones className="w-4 h-4 text-blue-600" /> Audio MP3
              </p>
              <p className="text-slate-600">Écoute : 15 FCFA / min • Téléchargement : 1 000 FCFA</p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="font-bold text-[#0A1628] flex items-center gap-1.5">
                <Video className="w-4 h-4 text-blue-600" /> Vidéo HD
              </p>
              <p className="text-slate-600">Visionnage : 35 FCFA / min • Téléchargement : 2 000 FCFA</p>
            </div>
          </div>
        </div>
      )}

      {/* LECTEUR RÉEL AUDIO / VIDÉO ACTIF (PLEIN ÉCRAN AVEC BOUTON FERMER VISIBLE POUR VIDÉOS) */}
      {activeItem && activeItem.type === "video" && (
        <div className="fixed inset-0 z-[75] bg-black/95 flex flex-col items-center justify-center p-3 sm:p-6">
          <div className="w-full max-w-4xl flex items-center justify-between gap-3 pb-3">
            <div className="min-w-0 text-white">
              <p className="font-bold text-sm sm:text-base truncate">{activeItem.titre}</p>
              <p className="text-xs text-blue-300 truncate">{activeItem.intervenant}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (typeof document !== "undefined" && document.fullscreenElement) {
                  document.exitFullscreen().catch(() => {});
                }
                setIsPlaying(false);
                setActiveItem(null);
              }}
              className="px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer flex-shrink-0"
              aria-label="Fermer la vidéo"
            >
              <X className="w-4 h-4" />
              <span>Fermer</span>
            </button>
          </div>
          <div className="relative w-full max-w-4xl flex-1 flex items-center justify-center overflow-hidden rounded-2xl bg-black border border-slate-800">
            <video
              ref={videoRef}
              src={activeItem.mediaUrl}
              poster={activeItem.imageUrl && !activeItem.imageUrl.includes("images.unsplash.com") ? activeItem.imageUrl : undefined}
              controls
              autoPlay
              playsInline
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              className="w-full h-full max-h-[78vh] object-contain bg-black"
            />
          </div>
        </div>
      )}

      {activeItem && activeItem.type === "audio" && (
        <div className="fixed bottom-16 md:bottom-4 left-2 right-2 md:left-1/2 md:-translate-x-1/2 md:max-w-2xl z-50 bg-[#0A1628] text-white p-4 rounded-2xl shadow-2xl border border-slate-700 space-y-3">
            <audio
              ref={audioRef}
              src={activeItem.mediaUrl}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              onEnded={() => setIsPlaying(false)}
            />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img src={activeItem.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
              <div className="min-w-0">
                <p className="font-bold text-xs truncate">{activeItem.titre}</p>
                <p className="text-[11px] text-blue-300 truncate">{activeItem.intervenant}</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => handleSkipTrack(-1)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="Média précédent"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="w-10 h-10 rounded-full bg-blue-600 hover:bg-blue-700 flex items-center justify-center cursor-pointer"
                aria-label={isPlaying ? "Pause" : "Lecture"}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => handleSkipTrack(1)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label="Média suivant"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 cursor-pointer"
                aria-label={isMuted ? "Activer le son" : "Couper le son"}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setActiveItem(null);
                }}
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Fermer le lecteur"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {activeItem.type === "audio" && (
            <div className="flex items-center gap-2 text-[10px] text-slate-300">
              <span>{formatTime(currentTime)}</span>
              <input
                type="range"
                min={0}
                max={duration || 100}
                value={currentTime}
                onChange={(e) => {
                  const t = Number(e.target.value);
                  if (audioRef.current) audioRef.current.currentTime = t;
                  setCurrentTime(t);
                }}
                className="flex-1 accent-blue-500 cursor-pointer"
              />
              <span>{formatTime(duration)}</span>
            </div>
          )}
        </div>
      )}

      {/* MODALE COMMENTAIRES */}
      {commentsModalItem && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-5 max-w-md w-full border border-slate-200 space-y-4 max-h-[82vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-sm text-[#0A1628] truncate">
                {commentsModalItem.titre}
              </h3>
              <button type="button" onClick={() => setCommentsModalItem(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2.5 text-xs">
              {(mediaComments[commentsModalItem.id] || []).map((cm) => (
                <div key={cm.id} className="p-3 rounded-xl bg-slate-100 space-y-0.5">
                  <div className="flex justify-between">
                    <span className="font-bold text-[#0A1628]">{cm.author}</span>
                    <span className="text-[10px] text-slate-500">{cm.time}</span>
                  </div>
                  <p className="text-slate-700">{cm.text}</p>
                </div>
              ))}
              <ContentReviewsSection
                targetType="nouyin"
                targetId={commentsModalItem.id}
                isLoggedIn={Boolean(currentUser)}
                onOpenLogin={() => {
                  setCommentsModalItem(null);
                  onOpenLogin?.();
                }}
              />
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddComment(commentsModalItem.id);
              }}
              className="flex items-center gap-2 pt-2 border-t border-slate-100"
            >
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Écrire un commentaire..."
                className="flex-1 px-3 py-2 rounded-full bg-slate-100 text-xs focus:outline-none focus:bg-white focus:border focus:border-blue-600"
              />
              <button type="submit" disabled={!commentInput.trim()} className="p-2 rounded-full bg-blue-600 text-white disabled:opacity-40 cursor-pointer">
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODALE TÉLÉCHARGEMENT */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 max-w-sm w-full border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-sm text-[#0A1628]">Téléchargement Nouyin</h3>
              <button type="button" onClick={() => setShowPayModal(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="font-bold text-[#0A1628]">{showPayModal.item.titre}</p>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between font-bold">
              <span>Montant :</span>
              <span className="text-blue-700">{showPayModal.item.prixTelechargementFCFA.toLocaleString("fr-FR")} FCFA</span>
            </div>
            {currentUser && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDownloadPayMethod("wallet")}
                  className={`p-2 rounded-xl border-2 text-left cursor-pointer ${
                    downloadPayMethod === "wallet"
                      ? "border-blue-600 bg-blue-50 text-[#0A1628]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <span className="block font-bold text-xs">Wallet</span>
                  <span className="block text-[10px] text-slate-500">{walletBalance.toLocaleString("fr-FR")} F</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDownloadPayMethod("moneroo")}
                  className={`p-2 rounded-xl border-2 text-left cursor-pointer ${
                    downloadPayMethod === "moneroo"
                      ? "border-blue-600 bg-blue-50 text-[#0A1628]"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  <span className="block font-bold text-xs">Moneroo</span>
                  <span className="block text-[10px] text-slate-500">Mobile Money / Carte</span>
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={async () => {
                if (!currentUser) {
                  setShowPayModal(null);
                  onOpenLogin?.();
                  return;
                }
                if (downloadPayMethod === "moneroo") {
                  try {
                    const res = await fetch("/api/payments/moneroo/initialize", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        amount: showPayModal.item.prixTelechargementFCFA,
                        purpose: "marketplace",
                        description: `Téléchargement Nouyin : ${showPayModal.item.titre}`,
                      }),
                    });
                    const d = await res.json().catch(() => ({}));
                    if (res.ok && d?.success && d?.checkoutUrl) {
                      window.location.href = d.checkoutUrl;
                      return;
                    }
                    showToast(d?.error || "Impossible d'ouvrir Moneroo.");
                  } catch {
                    showToast("Erreur réseau Moneroo.");
                  }
                  return;
                }
                handleConfirmDownload();
              }}
              className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
            >
              {!currentUser
                ? "Se connecter pour télécharger"
                : downloadPayMethod === "moneroo"
                ? "Payer avec Moneroo et télécharger"
                : `Télécharger via Wallet (${walletBalance.toLocaleString("fr-FR")} F dispo)`}
            </button>
          </div>
        </div>
      )}

      {/* MODALE DÉPÔT DE MÉDIA */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreateMedia} className="bg-white rounded-2xl p-6 max-w-md w-full border border-slate-200 space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Déposer un média</h3>
              <button type="button" onClick={() => setShowUploadModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewType("audio")}
                className={`py-2 rounded-xl font-bold border cursor-pointer ${
                  newType === "audio" ? "bg-blue-600 text-white border-blue-600" : "border-slate-200 text-slate-700"
                }`}
              >
                Audio MP3
              </button>
              <button
                type="button"
                onClick={() => setNewType("video")}
                className={`py-2 rounded-xl font-bold border cursor-pointer ${
                  newType === "video" ? "bg-[#0A1628] text-white border-[#0A1628]" : "border-slate-200 text-slate-700"
                }`}
              >
                Vidéo HD
              </button>
            </div>
            <input
              type="text"
              value={newTitre}
              onChange={(e) => setNewTitre(e.target.value)}
              placeholder="Titre de l'enregistrement"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              required
            />
            <input
              type="text"
              value={newIntervenant}
              onChange={(e) => setNewIntervenant(e.target.value)}
              placeholder="Intervenant"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
            />
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Fichier Audio / Vidéo (facultatif)</label>
              <input type="file" accept="audio/*,video/*" onChange={handleMediaFilePick} className="w-full text-xs" />
              <UploadProgressBar
                progress={mediaUploadProgress}
                label="Téléversement du fichier"
                className="mt-2"
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
              Mettre en ligne dans Nouyin
            </button>
          </form>
        </div>
      )}

      <SocialShareModal
        isOpen={shareModalData.isOpen}
        onClose={() => setShareModalData({ ...shareModalData, isOpen: false })}
        title={shareModalData.title}
        imageUrl={shareModalData.imageUrl}
        onShareSuccess={() => {
          if (shareModalData.itemId) {
            setMedias((prev) =>
              prev.map((m) =>
                m.id === shareModalData.itemId ? { ...m, sharesCount: m.sharesCount + 1 } : m
              )
            );
          }
        }}
      />
    </div>
  );
};
