"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { EnvolAfricaAd, EnvolAfricaAdCard } from "./EnvolAfricaAdCard";
import {
  X,
  ArrowLeft,
  Heart,
  MessageCircle,
  Share2,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Radio,
  Eye,
  CheckCircle2,
  Music,
  Send,
  UserPlus,
  UserCheck,
  ChevronUp,
  ChevronDown,
  Bookmark,
  Home,
  Users,
  Compass,
  Upload,
  Search,
  BadgeCheck,
  Plus,
  Trash2,
  ArrowUp,
  Grid3X3,
  MessageSquare,
  User,
  Camera,
  SwitchCamera,
  Square,
  RotateCcw,
} from "lucide-react";
import { uploadFileToR2 } from "@/lib/uploadClient";
import { resolveUserPhoto } from "@/lib/avatar";
import { UploadProgressBar } from "./UploadProgressBar";
import { LivesAgora } from "./LivesAgora";

export interface TognonItem {
  id: string;
  isLive?: boolean;
  authorNom: string;
  authorHandle: string;
  authorGrade: string;
  authorPhoto: string;
  lignee: string;
  temple?: string;
  caption: string;
  songName: string;
  videoUrl: string;
  posterUrl: string;
  likes: number;
  bookmarksCount: number;
  commentsCount: number;
  sharesCount: number;
  viewsCount: number;
  liveViewers?: number;
  comments: {
    id: string;
    authorNom: string;
    authorPhoto: string;
    text: string;
    timestamp: string;
    likes: number;
  }[];
}

const INITIAL_TOGNON_ITEMS: TognonItem[] = [];

interface TognonVideoFeedProps {
  initialVideoId?: string | null;
  onClose: () => void;
  currentUser?: {
    nom: string;
    prenom: string;
    grade?: string;
    lignee?: string;
    temple?: string;
    photoUrl?: string;
  } | null;
  onOpenLogin?: () => void;
  onOpenMessages?: () => void;
  onLaunchLive?: () => void;
  onOpenShareModal?: (title: string, url: string) => void;
}

export const TognonVideoFeed: React.FC<TognonVideoFeedProps> = ({
  initialVideoId,
  onClose,
  currentUser,
  onOpenLogin,
  onOpenMessages,
  onLaunchLive,
  onOpenShareModal,
}) => {
  const [navTab, setNavTab] = useState<"pour_toi" | "suivis" | "explorer" | "live">("pour_toi");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [items, setItems] = useState<TognonItem[]>(() => {
    if (!initialVideoId) return INITIAL_TOGNON_ITEMS;
    const found = INITIAL_TOGNON_ITEMS.find((i) => i.id === initialVideoId);
    if (!found) return INITIAL_TOGNON_ITEMS;
    return [found, ...INITIAL_TOGNON_ITEMS.filter((i) => i.id !== initialVideoId)];
  });

  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [pausedMap, setPausedMap] = useState<Record<string, boolean>>({});
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const [followedAuthors, setFollowedAuthors] = useState<Set<string>>(
    new Set(["Togbé Mintoniu bo tozé"])
  );
  const [envolTognonAds, setEnvolTognonAds] = useState<EnvolAfricaAd[]>([]);

  useEffect(() => {
    fetch("/api/ads/envol?placement=tognon", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.ads)) setEnvolTognonAds(data.ads);
      })
      .catch(() => {});
  }, []);

  // Tiroir de commentaires (style TikTok desktop à droite / mobile en bas)
  const [commentsItemId, setCommentsItemId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");
  const [commentSort, setCommentSort] = useState<"recent" | "top">("recent");
  const [likedCommentIds, setLikedCommentIds] = useState<Set<string>>(new Set());
  const [pinnedCommentByVideo, setPinnedCommentByVideo] = useState<Record<string, string>>({});

  // Améliorations non destructives Lot 1B (sans disque tournant) :
  // Vitesse, appui long, Pas intéressé, légende dépliable, Page du Son, Minuteur & filtres caméra, Brouillons
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [longPressMenuItem, setLongPressMenuItem] = useState<TognonItem | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [notInterestedIds, setNotInterestedIds] = useState<Set<string>>(new Set());
  const [expandedCaptionIds, setExpandedCaptionIds] = useState<Set<string>>(new Set());
  const [activeSoundPage, setActiveSoundPage] = useState<string | null>(null);
  const [camTimerSec, setCamTimerSec] = useState<0 | 3 | 10>(0);
  const [camCountdown, setCamCountdown] = useState<number>(0);
  const [camFilter, setCamFilter] = useState<"none" | "brightness(1.15) saturate(1.15)" | "contrast(1.2)" | "grayscale(1)" | "sepia(0.5)">("none");
  const [atinsaShareVideo, setAtinsaShareVideo] = useState<TognonItem | null>(null);
  const [atinsaConvs, setAtinsaConvs] = useState<{ id: string; name: string }[]>([]);

  const openSendToAtinsaModal = async (item: TognonItem) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setAtinsaShareVideo(item);
    try {
      const res = await fetch("/api/messages", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        const list = [
          ...(d.groups || []).map((g: any) => ({ id: g.id, name: g.name })),
          ...(d.contacts || []).map((c: any) => ({ id: c.id, name: c.name })),
        ];
        setAtinsaConvs(list);
      }
    } catch {
      // ignore
    }
  };

  const handleSendVideoToAtinsaConv = async (convId: string) => {
    if (!atinsaShareVideo) return;
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/p/${atinsaShareVideo.id}`
        : `https://www.thron.site/p/${atinsaShareVideo.id}`;
    const text = `🎬 Vidéo Tognon de ${atinsaShareVideo.authorNom}\n${atinsaShareVideo.caption.slice(0, 120)}\n${shareUrl}`;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_message", convId, text }),
    });
    if (res.ok) {
      setAtinsaShareVideo(null);
      showToast("Vidéo envoyée dans la discussion Atinsa !");
    } else {
      showToast("Impossible d'envoyer dans Atinsa.");
    }
  };

  // Appliquer la vitesse de lecture sur toutes les vidéos
  useEffect(() => {
    Object.values(videoRefs.current).forEach((v) => {
      if (v) v.playbackRate = playbackRate;
    });
  }, [playbackRate, activeIndex]);

  // Raccourcis clavier PC (Espace = pause, ↑↓ = vidéo précédente/suivante, M = muet, L = aimer)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (showUploadModal || activeLiveAgora || profileAuthor) return;

      if (e.code === "Space") {
        e.preventDefault();
        const cur = filteredItems[activeIndex];
        if (cur) handleStageTap(cur.id);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (containerRef.current && activeIndex < filteredItems.length - 1) {
          const next = activeIndex + 1;
          setActiveIndex(next);
          containerRef.current.scrollTo({
            top: next * containerRef.current.clientHeight,
            behavior: "smooth",
          });
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (containerRef.current && activeIndex > 0) {
          const prev = activeIndex - 1;
          setActiveIndex(prev);
          containerRef.current.scrollTo({
            top: prev * containerRef.current.clientHeight,
            behavior: "smooth",
          });
        }
      } else if (e.key === "m" || e.key === "M") {
        setIsMuted((m) => !m);
      } else if (e.key === "l" || e.key === "L") {
        const cur = filteredItems[activeIndex];
        if (cur) toggleLike(cur.id);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Live Agora actif
  const [activeLiveAgora, setActiveLiveAgora] = useState<TognonItem | null>(null);

  // Page profil style TikTok (Suivis, Abonnés, J'aime, Bio, Onglets Vidéos / Favoris / Likés)
  const [profileAuthor, setProfileAuthor] = useState<{
    authorNom: string;
    authorHandle: string;
    authorGrade: string;
    authorPhoto: string;
    lignee: string;
    temple?: string;
  } | null>(null);
  const [profileTab, setProfileTab] = useState<"videos" | "favoris" | "likes">("videos");

  const handleDeleteVideo = async (videoId: string) => {
    if (!confirm("Supprimer définitivement cette vidéo de Tognon et Togoun ?")) return;
    try {
      const res = await fetch(`/api/posts?id=${encodeURIComponent(videoId)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || "Impossible de supprimer cette vidéo.");
        return;
      }
      setItems((prev) => prev.filter((it) => it.id !== videoId));
      showToast("Vidéo supprimée.");
    } catch {
      showToast("Erreur réseau lors de la suppression.");
    }
  };

  const openCreatorProfile = (item: TognonItem) => {
    setProfileAuthor({
      authorNom: item.authorNom,
      authorHandle: item.authorHandle,
      authorGrade: item.authorGrade,
      authorPhoto: item.authorPhoto,
      lignee: item.lignee,
      temple: item.temple,
    });
    setProfileTab("videos");
  };

  // Upload OU Enregistrement caméra + micro en direct dans Tognon (+)
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [captureTab, setCaptureTab] = useState<"upload" | "camera">("upload");
  const [uploadCaption, setUploadCaption] = useState("");
  const [uploadSong, setUploadSong] = useState("Son original • THRON HOUNTO");
  const [uploadVideoUrl, setUploadVideoUrl] = useState("");
  const [uploadFileInfo, setUploadFileInfo] = useState<string | null>(null);
  const [isUploadingVideo, setIsUploadingVideo] = useState(false);
  const [isPublishingVideo, setIsPublishingVideo] = useState(false);
  const [uploadVideoProgress, setUploadVideoProgress] = useState<number | null>(null);

  // Enregistrement caméra + micro en direct (MediaRecorder)
  const [camFacingMode, setCamFacingMode] = useState<"user" | "environment">("user");
  const [isRecordingCam, setIsRecordingCam] = useState(false);
  const [camRecordSeconds, setCamRecordSeconds] = useState(0);
  const [recordedCamBlob, setRecordedCamBlob] = useState<Blob | null>(null);
  const [recordedCamPreviewUrl, setRecordedCamPreviewUrl] = useState<string | null>(null);
  const [camError, setCamError] = useState<string | null>(null);
  const camPreviewRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const camRecorderRef = useRef<MediaRecorder | null>(null);
  const camChunksRef = useRef<BlobPart[]>([]);
  const camTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopCameraResources = useCallback(() => {
    if (camTimerRef.current) {
      clearInterval(camTimerRef.current);
      camTimerRef.current = null;
    }
    if (camRecorderRef.current && camRecorderRef.current.state !== "inactive") {
      camRecorderRef.current.onstop = null;
      camRecorderRef.current.stop();
    }
    if (camStreamRef.current) {
      camStreamRef.current.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
    }
    setIsRecordingCam(false);
  }, []);

  // Démarrer l'aperçu caméra + micro quand on ouvre l'onglet "Filmer"
  useEffect(() => {
    if (!showUploadModal || captureTab !== "camera" || recordedCamPreviewUrl) {
      stopCameraResources();
      return;
    }
    let active = true;
    setCamError(null);
    async function initCam() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        if (active) setCamError("Votre navigateur ne supporte pas l'accès caméra.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: camFacingMode },
          audio: true,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        camStreamRef.current = stream;
        if (camPreviewRef.current) {
          camPreviewRef.current.srcObject = stream;
          camPreviewRef.current.play().catch(() => {});
        }
      } catch {
        if (active) setCamError("Veuillez autoriser l'accès à votre caméra et votre microphone.");
      }
    }
    initCam();
    return () => {
      active = false;
      stopCameraResources();
    };
  }, [showUploadModal, captureTab, camFacingMode, recordedCamPreviewUrl, stopCameraResources]);

  const startCamRecording = () => {
    if (!camStreamRef.current) {
      showToast("Caméra non prête. Vérifiez vos permissions.");
      return;
    }
    camChunksRef.current = [];
    const mimeType =
      typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
        ? "video/webm;codecs=vp8,opus"
        : typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("video/mp4")
        ? "video/mp4"
        : "video/webm";
    const recorder = new MediaRecorder(camStreamRef.current, { mimeType });
    camRecorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) camChunksRef.current.push(ev.data);
    };
    recorder.onstop = () => {
      if (camTimerRef.current) {
        clearInterval(camTimerRef.current);
        camTimerRef.current = null;
      }
      const cleanMime = mimeType.split(";")[0];
      const blob = new Blob(camChunksRef.current, { type: cleanMime });
      const url = URL.createObjectURL(blob);
      setRecordedCamBlob(blob);
      setRecordedCamPreviewUrl(url);
      setIsRecordingCam(false);
      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }
    };

    recorder.start();
    setCamRecordSeconds(0);
    setIsRecordingCam(true);
    camTimerRef.current = setInterval(() => {
      setCamRecordSeconds((s) => s + 1);
    }, 1000);
  };

  const stopCamRecording = () => {
    if (camRecorderRef.current && camRecorderRef.current.state !== "inactive") {
      camRecorderRef.current.stop();
    }
  };

  const uploadRecordedCamVideoToR2 = async () => {
    if (!recordedCamBlob || isUploadingVideo) return;
    setIsUploadingVideo(true);
    setUploadVideoProgress(1);
    try {
      const ext = recordedCamBlob.type.includes("mp4") ? "mp4" : "webm";
      const file = new File([recordedCamBlob], `tognon_cam_${Date.now()}.${ext}`, {
        type: recordedCamBlob.type || "video/webm",
      });
      const sizeMo = (file.size / (1024 * 1024)).toFixed(1);
      setUploadFileInfo(`Vidéo caméra (${sizeMo} Mo)`);
      const { fileUrl } = await uploadFileToR2(file, "medias", (pct) => setUploadVideoProgress(pct));
      setUploadVideoUrl(fileUrl);
      setUploadVideoProgress(100);
      showToast("Vidéo caméra téléversée (100 %) — Cliquez sur « Publier sur Tognon » !");
    } catch (err: any) {
      setUploadVideoProgress(null);
      showToast(err?.message || "Erreur lors du téléversement de la vidéo caméra.");
    } finally {
      setIsUploadingVideo(false);
    }
  };

  // Pagination (scroll infini) et mise à jour automatique style LinkedIn
  const [hasMoreVideos, setHasMoreVideos] = useState(false);
  const [nextVideosOffset, setNextVideosOffset] = useState(0);
  const [isLoadingMoreVideos, setIsLoadingMoreVideos] = useState(false);
  const [pendingNewVideos, setPendingNewVideos] = useState<TognonItem[]>([]);

  const mapRowToTognonItem = (row: any): TognonItem => ({
    id: String(row.id),
    isLive: false,
    authorNom: row.author_nom || "Membre Thron",
    authorHandle: `@${String(row.author_nom || "membre").toLowerCase().replace(/[^a-z0-9]/g, "")}`,
    authorGrade: row.author_grade || "Membre",
    authorPhoto: resolveUserPhoto(row.author_photo, row.author_sexe || "homme"),
    lignee: row.lignee || "Communauté Thron",
    caption: row.content || "",
    songName: "Son original • THRON HOUNTO",
    videoUrl: row.video_url,
    posterUrl: row.image_url || "",
    likes: 0,
    bookmarksCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    viewsCount: 1,
    comments: [],
  });

  // Chargement initial + mise à jour automatique toutes les 25s et au focus
  useEffect(() => {
    let active = true;

    const fetchVideos = async (isPoll: boolean) => {
      try {
        const [res, livesRes] = await Promise.all([
          fetch("/api/posts?type=video&limit=10&offset=0", { cache: "no-store" }),
          fetch("/api/lives", { cache: "no-store" }).catch(() => null),
        ]);
        const data = res.ok ? await res.json() : null;
        const livesData = livesRes && livesRes.ok ? await livesRes.json().catch(() => null) : null;
        if (!active) return;

        const liveItems: TognonItem[] = Array.isArray(livesData?.lives)
          ? livesData.lives.map((lv: any) => ({
              id: `live-${lv.id}`,
              isLive: true,
              authorNom: lv.host_nom || "Créateur Thron",
              authorHandle: `@${String(lv.host_nom || "live").toLowerCase().replace(/[^a-z0-9]/g, "")}`,
              authorGrade: lv.host_grade || "Membre",
              authorPhoto: resolveUserPhoto(lv.host_photo, "homme"),
              lignee: lv.lignee || "Communauté Thron",
              temple: lv.temple || undefined,
              caption: lv.title || "Direct en cours",
              songName: lv.channel_name || "LIVE Agora HD",
              videoUrl: "",
              posterUrl: resolveUserPhoto(lv.host_photo, "homme"),
              likes: Number(lv.taps_count || 0),
              bookmarksCount: 0,
              commentsCount: 0,
              sharesCount: 0,
              viewsCount: Number(lv.viewers_count || 1),
              liveViewers: Number(lv.viewers_count || 1),
              comments: [],
            }))
          : [];

        const videoPosts: TognonItem[] = [
          ...liveItems,
          ...(data?.success && Array.isArray(data.posts)
            ? data.posts.filter((row: any) => Boolean(row.video_url)).map(mapRowToTognonItem)
            : []),
        ];

        if (!isPoll) {
          const ordered = initialVideoId
            ? [
                ...videoPosts.filter((v) => v.id === initialVideoId),
                ...videoPosts.filter((v) => v.id !== initialVideoId),
              ]
            : videoPosts;
          setItems(ordered);
          setHasMoreVideos(Boolean(data.hasMore));
          setNextVideosOffset(typeof data.nextOffset === "number" ? data.nextOffset : videoPosts.length);
          if (initialVideoId) {
            setActiveIndex(0);
            if (containerRef.current) {
              containerRef.current.scrollTo({ top: 0, behavior: "auto" });
            }
          }
        } else {
          // Pilule temps réel style LinkedIn : notifier les nouvelles vidéos en haut sans couper la lecture en cours
          setItems((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const fresh = videoPosts.filter((p) => !existingIds.has(p.id));
            if (fresh.length === 0) return prev;
            setPendingNewVideos((oldPending) => {
              const pendingIds = new Set(oldPending.map((p) => p.id));
              const dedup = fresh.filter((p) => !pendingIds.has(p.id));
              return [...dedup, ...oldPending];
            });
            return prev;
          });
        }
      } catch {
        // Silencieux
      }
    };

    fetchVideos(false);

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchVideos(true);
      }
    }, 25000);

    const onFocus = () => fetchVideos(true);
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [initialVideoId]);

  // Préchargement automatique (scroll infini vertical style TikTok)
  const loadMoreVideos = useCallback(async () => {
    if (isLoadingMoreVideos || !hasMoreVideos) return;
    setIsLoadingMoreVideos(true);
    try {
      const res = await fetch(`/api/posts?type=video&limit=10&offset=${nextVideosOffset}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.success || !Array.isArray(data.posts)) return;
      const more = data.posts
        .filter((row: any) => Boolean(row.video_url))
        .map(mapRowToTognonItem);
      setItems((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        return [...prev, ...more.filter((v: TognonItem) => !existingIds.has(v.id))];
      });
      setHasMoreVideos(Boolean(data.hasMore));
      setNextVideosOffset(
        typeof data.nextOffset === "number" ? data.nextOffset : nextVideosOffset + more.length
      );
    } catch {
      // Ignore
    } finally {
      setIsLoadingMoreVideos(false);
    }
  }, [hasMoreVideos, isLoadingMoreVideos, nextVideosOffset]);

  // Toast & Micro-interactions TikTok (double-tap cœur, progression, indice de défilement)
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [heartBurstId, setHeartBurstId] = useState<string | null>(null);
  const [progressMap, setProgressMap] = useState<Record<string, number>>({});
  const [showSwipeHint, setShowSwipeHint] = useState(true);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    const t = setTimeout(() => setShowSwipeHint(false), 2800);
    return () => clearTimeout(t);
  }, []);

  const handleStageTap = (id: string) => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      // Double-tap / double-clic : J'aime instantané + cœur bleu animé
      if (!likedIds.has(id)) {
        toggleLike(id);
      }
      setHeartBurstId(id);
      setTimeout(() => setHeartBurstId(null), 650);
    } else {
      togglePlayPause(id);
    }
    lastTapRef.current = now;
  };
  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2500);
  };

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  // Filtrage selon l'onglet TikTok (Pour toi, Suivis, Explorer, LIVE) + recherche
  const filteredItems = items.filter((item) => {
    if (navTab === "live" && !item.isLive) return false;
    if (navTab === "suivis" && !followedAuthors.has(item.authorNom)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const hay = `${item.authorNom} ${item.authorHandle} ${item.caption} ${item.lignee} ${item.songName}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Autoplay strict : lance la vidéo visible et met en pause toutes les autres
  useEffect(() => {
    const activeItem = filteredItems[activeIndex];
    Object.entries(videoRefs.current).forEach(([id, vid]) => {
      if (!vid) return;
      if (activeItem && id === activeItem.id && !pausedMap[id] && !activeLiveAgora && !profileAuthor) {
        vid.muted = isMuted;
        vid.play().catch(() => {
          vid.muted = true;
          vid.play().catch(() => {});
        });
      } else {
        vid.pause();
      }
    });
  }, [activeIndex, filteredItems, isMuted, pausedMap, activeLiveAgora, profileAuthor]);

  // Déclenchement automatique du scroll infini quand on approche de la fin du fil vidéo
  useEffect(() => {
    if (hasMoreVideos && !isLoadingMoreVideos && filteredItems.length > 0 && activeIndex >= filteredItems.length - 3) {
      loadMoreVideos();
    }
  }, [activeIndex, filteredItems.length, hasMoreVideos, isLoadingMoreVideos, loadMoreVideos]);

  // Observer de défilement vertical (snap)
  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el || filteredItems.length === 0) return;
    const h = el.clientHeight;
    if (h <= 0) return;
    const nextIdx = Math.round(el.scrollTop / h);
    if (nextIdx !== activeIndex && nextIdx >= 0 && nextIdx < filteredItems.length) {
      setActiveIndex(nextIdx);
    }
  }, [activeIndex, filteredItems.length]);

  const scrollToIndex = (targetIdx: number) => {
    const el = containerRef.current;
    if (!el || targetIdx < 0 || targetIdx >= filteredItems.length) return;
    el.scrollTo({ top: targetIdx * el.clientHeight, behavior: "smooth" });
    setActiveIndex(targetIdx);
  };

  // Raccourcis clavier Flèche Haut / Bas (style TikTok Desktop)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (commentsItemId || showUploadModal || activeLiveAgora) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      } else if (e.key === "m" || e.key === "M") {
        setIsMuted((m) => !m);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const togglePlayPause = (id: string) => {
    setPausedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleLike = (id: string) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setLikedIds((prev) => {
      const next = new Set(prev);
      const isLiked = next.has(id);
      if (isLiked) next.delete(id);
      else next.add(id);
      setItems((all) =>
        all.map((it) =>
          it.id === id ? { ...it, likes: it.likes + (isLiked ? -1 : 1) } : it
        )
      );
      return next;
    });
  };

  const toggleBookmark = (id: string) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      const saved = next.has(id);
      if (saved) {
        next.delete(id);
        showToast("Retiré des favoris Tognon.");
      } else {
        next.add(id);
        showToast("Ajouté aux favoris Tognon.");
      }
      setItems((all) =>
        all.map((it) =>
          it.id === id
            ? { ...it, bookmarksCount: it.bookmarksCount + (saved ? -1 : 1) }
            : it
        )
      );
      return next;
    });
  };

  const toggleFollow = (authorNom: string) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setFollowedAuthors((prev) => {
      const next = new Set(prev);
      if (next.has(authorNom)) {
        next.delete(authorNom);
        showToast(`Désabonné de ${authorNom}`);
      } else {
        next.add(authorNom);
        showToast(`Vous suivez ${authorNom}`);
      }
      return next;
    });
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentsItemId || !commentText.trim()) return;
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    const newComment = {
      id: `tc-${Date.now()}`,
      authorNom: `${currentUser.prenom} ${currentUser.nom}`,
      authorPhoto:
        currentUser.photoUrl ||
        "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&auto=format&fit=crop&q=80",
      text: commentText.trim(),
      timestamp: "À l'instant",
      likes: 0,
    };
    setItems((prev) =>
      prev.map((it) =>
        it.id === commentsItemId
          ? {
              ...it,
              commentsCount: it.commentsCount + 1,
              comments: [newComment, ...it.comments],
            }
          : it
      )
    );
    setCommentText("");
  };

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const maxBytes = 500 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast("Cette vidéo dépasse la limite de 500 Mo.");
      e.target.value = "";
      return;
    }
    const sizeMo = (file.size / (1024 * 1024)).toFixed(1);
    setUploadFileInfo(`${file.name} (${sizeMo} Mo)`);
    setUploadVideoUrl("");
    setIsUploadingVideo(true);
    setUploadVideoProgress(1);
    try {
      const { fileUrl } = await uploadFileToR2(file, "medias", (pct) => {
        setUploadVideoProgress(pct);
      });
      setUploadVideoUrl(fileUrl);
      setUploadVideoProgress(100);
      showToast("Téléversement terminé (100 %) — Cliquez sur « Publier sur Tognon ».");
    } catch (err: any) {
      setUploadVideoUrl("");
      setUploadVideoProgress(null);
      setUploadFileInfo(null);
      showToast(err?.message || "Erreur lors de l'envoi de la vidéo vers R2.");
    } finally {
      setIsUploadingVideo(false);
      e.target.value = "";
    }
  };

  const handlePublishTognonVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    if (isUploadingVideo) {
      showToast("Veuillez attendre la fin du téléversement (100 %).");
      return;
    }
    if (!uploadVideoUrl) {
      showToast("Veuillez d'abord sélectionner et téléverser une vidéo.");
      return;
    }

    setIsPublishingVideo(true);
    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: uploadCaption.trim() || "Vidéo publiée sur Tognon",
          audience: "public",
          videoUrl: uploadVideoUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || "Impossible d'enregistrer la vidéo. Réessayez.");
        setIsPublishingVideo(false);
        return;
      }

      const persistedId = data?.id ? String(data.id) : `tognon-usr-${Date.now()}`;
      const newVid: TognonItem = {
        id: persistedId,
        isLive: false,
        authorNom: `${currentUser.prenom} ${currentUser.nom}`,
        authorHandle: `@${currentUser.prenom.toLowerCase().replace(/\s+/g, "")}`,
        authorGrade: currentUser.grade || "Membre",
        authorPhoto: resolveUserPhoto(currentUser.photoUrl, "homme"),
        lignee: currentUser.lignee || "Communauté Thron",
        caption: uploadCaption.trim() || "Vidéo publiée sur Tognon",
        songName: uploadSong.trim() || "Son original • THRON HOUNTO",
        videoUrl: uploadVideoUrl,
        posterUrl: "",
        likes: 0,
        bookmarksCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        viewsCount: 1,
        comments: [],
      };
      setItems((prev) => [newVid, ...prev]);
      setNavTab("pour_toi");
      setActiveIndex(0);
      if (containerRef.current) {
        containerRef.current.scrollTo({ top: 0, behavior: "auto" });
      }
      setShowUploadModal(false);
      setUploadCaption("");
      setUploadVideoUrl("");
      setUploadFileInfo(null);
      setUploadVideoProgress(null);
      showToast("Vidéo publiée sur Tognon et visible dans le fil Togoun !");
    } catch {
      showToast("Erreur réseau lors de la publication. Vérifiez votre connexion.");
    } finally {
      setIsPublishingVideo(false);
    }
  };

  const activeCommentsItem = items.find((i) => i.id === commentsItemId) || null;
  const liveCount = items.filter((i) => i.isLive).length;

  return (
    <div className="fixed inset-0 z-50 bg-[#090A0F] text-white flex overflow-hidden font-sans">
      {/* TOAST */}
      {toastMsg && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[70] bg-blue-600 text-white text-xs font-bold px-4 py-2 rounded-full shadow-2xl">
          {toastMsg}
        </div>
      )}

      {/* ==================================================================== */}
      {/* BARRE LATÉRALE GAUCHE STYLE TIKTOK.COM (DESKTOP lg+)                 */}
      {/* ==================================================================== */}
      <aside className="hidden lg:flex flex-col w-[240px] flex-shrink-0 border-r border-slate-800 bg-[#090A0F] p-4 justify-between">
        <div className="space-y-5">
          {/* Logo & Retour */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-2 text-slate-300 hover:text-white text-xs font-bold px-2.5 py-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Togoun</span>
            </button>
            <span className="font-serif font-extrabold text-lg tracking-tight text-white">
              Tognon
            </span>
          </div>

          {/* Barre de recherche TikTok */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setActiveIndex(0);
              }}
              placeholder="Rechercher..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Navigation principale TikTok */}
          <nav className="space-y-1">
            {[
              { id: "pour_toi" as const, label: "Pour toi", icon: Home },
              { id: "suivis" as const, label: "Suivis", icon: Users },
              { id: "explorer" as const, label: "Explorer", icon: Compass },
              { id: "live" as const, label: `LIVE (${liveCount})`, icon: Radio },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = navTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setNavTab(item.id);
                    setActiveIndex(0);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    isActive
                      ? "bg-blue-600/15 text-blue-400"
                      : "text-slate-300 hover:bg-white/5 hover:text-white"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => (currentUser ? setShowUploadModal(true) : onOpenLogin?.())}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-300 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
            >
              <Upload className="w-5 h-5" />
              <span>Téléverser</span>
            </button>
          </nav>

          {/* Comptes suggérés */}
          <div className="pt-4 border-t border-slate-800 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-2">
              Comptes à suivre
            </p>
            {INITIAL_TOGNON_ITEMS.slice(0, 3).map((acc) => {
              const isFol = followedAuthors.has(acc.authorNom);
              return (
                <div key={acc.id} className="flex items-center justify-between gap-2 px-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={acc.authorPhoto}
                      alt={acc.authorNom}
                      className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{acc.authorNom}</p>
                      <p className="text-[10px] text-slate-400 truncate">{acc.authorHandle}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFollow(acc.authorNom)}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                      isFol
                        ? "bg-slate-800 text-slate-300"
                        : "bg-blue-600 text-white hover:bg-blue-700"
                    }`}
                  >
                    {isFol ? "Suivi" : "Suivre"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bas de sidebar : Connexion ou Profil */}
        <div className="pt-4 border-t border-slate-800">
          {currentUser ? (
            <div className="flex items-center gap-2.5 px-2">
              <img
                src={currentUser.photoUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&auto=format&fit=crop&q=80"}
                alt={currentUser.prenom}
                className="w-9 h-9 rounded-full object-cover border border-blue-500"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">
                  {currentUser.prenom} {currentUser.nom}
                </p>
                <p className="text-[10px] text-slate-400 truncate">{currentUser.grade}</p>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              Se connecter
            </button>
          )}
        </div>
      </aside>

      {/* ==================================================================== */}
      {/* ZONE CENTRALE : FLUX VIDÉO VERTICAL SNAP STYLE TIKTOK                */}
      {/* ==================================================================== */}
      <div className="flex-1 relative flex items-center justify-center bg-black">
        {/* PILULE STYLE LINKEDIN : NOUVELLES VIDÉOS DISPONIBLES */}
        {pendingNewVideos.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setItems((prev) => {
                const ids = new Set(prev.map((p) => p.id));
                return [...pendingNewVideos.filter((v) => !ids.has(v.id)), ...prev];
              });
              setPendingNewVideos([]);
              setNavTab("pour_toi");
              setActiveIndex(0);
              if (containerRef.current) {
                containerRef.current.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className="absolute top-16 lg:top-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xl border border-white/25 flex items-center gap-1.5 cursor-pointer animate-fade-in"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            <span>
              {pendingNewVideos.length} nouvelle{pendingNewVideos.length > 1 ? "s" : ""} vidéo{pendingNewVideos.length > 1 ? "s" : ""}
            </span>
          </button>
        )}

        {/* EN-TÊTE FLOTTANT MOBILE (< lg) STYLE TIKTOK : [←] Suivis | Pour toi | LIVE [🔍] */}
        <div className="lg:hidden absolute top-0 inset-x-0 z-30 pt-3 pb-4 px-3 bg-gradient-to-b from-black/85 via-black/45 to-transparent flex items-center justify-between gap-2">
          {mobileSearchOpen ? (
            <div className="flex items-center gap-2 w-full">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-300" />
                <input
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setActiveIndex(0);
                  }}
                  placeholder="Rechercher vidéo, créateur, #hashtag..."
                  className="w-full pl-9 pr-8 py-2 rounded-full bg-black/75 border border-white/25 text-xs text-white placeholder-slate-300 focus:outline-none focus:border-blue-500 backdrop-blur-md"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setActiveIndex(0);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-300 hover:text-white cursor-pointer"
                    aria-label="Effacer la recherche"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileSearchOpen(false);
                  setSearchQuery("");
                  setActiveIndex(0);
                }}
                className="px-2.5 py-1.5 text-xs font-bold text-white/90 hover:text-white cursor-pointer"
              >
                Fermer
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                className="w-11 h-11 flex items-center justify-center rounded-full bg-black/60 text-white cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
                aria-label="Retour à Togoun"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-4 text-sm font-bold drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                {[
                  { id: "suivis" as const, label: "Suivis" },
                  { id: "pour_toi" as const, label: "Pour toi" },
                  { id: "live" as const, label: "LIVE" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setNavTab(t.id);
                      setActiveIndex(0);
                    }}
                    className={`relative min-h-[40px] px-1 flex items-center cursor-pointer transition-colors ${
                      navTab === t.id ? "text-white" : "text-white/75 hover:text-white"
                    }`}
                  >
                    {t.label}
                    {navTab === t.id && (
                      <span className="absolute bottom-1 inset-x-1 h-0.5 bg-blue-500 rounded-full shadow-sm" />
                    )}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setMobileSearchOpen(true)}
                className="w-11 h-11 flex items-center justify-center rounded-full bg-black/60 hover:bg-black/80 text-white cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
                aria-label="Rechercher sur Tognon"
              >
                <Search className="w-5 h-5" />
              </button>
            </>
          )}
        </div>

        {/* BOUTON « + » POUR LANCER SON PROPRE LIVE EN MODE FIL LIVE (MASQUÉ DÈS QU'ON PARTICIPE À UN LIVE) */}
        {navTab === "live" && !activeLiveAgora && !profileAuthor && (
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                onOpenLogin?.();
              } else if (onLaunchLive) {
                onLaunchLive();
              }
            }}
            title="Lancer mon propre Live"
            aria-label="Lancer mon propre Live"
            className="absolute top-16 lg:top-6 right-4 z-40 px-3.5 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xl border border-white/25 flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Lancer un Live</span>
          </button>
        )}

        {/* FLUX VERTICAL SNAP-SCROLL */}
        {filteredItems.length === 0 ? (
          <div className="text-center space-y-3 px-6 pb-20 lg:pb-0">
            <p className="text-sm font-bold text-white">
              {navTab === "live"
                ? "Aucun live en cours pour le moment."
                : navTab === "suivis"
                ? "Aucune vidéo de vos amis suivis pour le moment."
                : "Aucune vidéo dans cet onglet."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {navTab === "live" && (
                <button
                  type="button"
                  onClick={() => {
                    if (!currentUser) {
                      onOpenLogin?.();
                    } else if (onLaunchLive) {
                      onLaunchLive();
                    }
                  }}
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>Lancer un LIVE Agora</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setNavTab("pour_toi");
                  setSearchQuery("");
                }}
                className="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer"
              >
                Revenir à Pour toi
              </button>
            </div>
          </div>
        ) : (
          <div
            ref={containerRef}
            onScroll={handleScroll}
            className="w-full h-full overflow-y-scroll snap-y snap-mandatory scroll-smooth no-scrollbar"
          >
            {filteredItems.map((item, idx) => {
              const isLiked = likedIds.has(item.id);
              const isSaved = bookmarkedIds.has(item.id);
              const isFollowing = followedAuthors.has(item.authorNom);
              const isPaused = Boolean(pausedMap[item.id]);

              return (
                <React.Fragment key={item.id}>
                <section
                  className="w-full h-full snap-start snap-always flex items-center justify-center lg:py-4 lg:gap-4 relative"
                >
                  {/* LECTEUR VIDÉO 9:16 (CLIC SUR UN LIVE = PARTICIPER DIRECTEMENT, APPUI LONG = MENU RAPIDE) */}
                  <div
                    onPointerDown={() => {
                      if (item.isLive) return;
                      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                      longPressTimerRef.current = setTimeout(() => {
                        setLongPressMenuItem(item);
                      }, 550);
                    }}
                    onPointerUp={() => {
                      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                    }}
                    onPointerLeave={() => {
                      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
                    }}
                    onClick={() => {
                      if (item.isLive) {
                        setActiveLiveAgora(item);
                      } else {
                        handleStageTap(item.id);
                      }
                    }}
                    className="relative w-full h-full lg:w-[410px] lg:h-[calc(100vh-32px)] lg:rounded-2xl overflow-hidden bg-[#090A0F] lg:border lg:border-slate-800 cursor-pointer flex items-center justify-center"
                  >
                    {item.isLive && (
                      <div className="absolute top-20 lg:top-5 left-4 z-20 flex items-center gap-2 pointer-events-none">
                        <span className="px-2.5 py-1 rounded-full bg-blue-600 text-white text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-lg">
                          <Radio className="w-3 h-3 animate-pulse" /> EN DIRECT
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-bold border border-white/15">
                          Toucher pour participer
                        </span>
                      </div>
                    )}
                    <video
                      ref={(el) => {
                        videoRefs.current[item.id] = el;
                      }}
                      src={item.videoUrl}
                      poster={item.posterUrl}
                      preload={Math.abs(idx - activeIndex) <= 1 ? "auto" : "metadata"}
                      loop
                      playsInline
                      muted={isMuted}
                      onTimeUpdate={(e) => {
                        const v = e.currentTarget;
                        if (v.duration > 0) {
                          setProgressMap((prev) => ({
                            ...prev,
                            [item.id]: (v.currentTime / v.duration) * 100,
                          }));
                        }
                      }}
                      className="w-full h-full object-cover"
                    />

                    {/* ANIMATION CŒUR BLEU AU DOUBLE-TAP */}
                    {heartBurstId === item.id && (
                      <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none">
                        <Heart className="w-24 h-24 text-blue-500 fill-blue-500 drop-shadow-2xl animate-ping" />
                      </div>
                    )}

                    {/* INDICE DE DÉFILEMENT PREMIÈRE VISITE */}
                    {showSwipeHint && activeIndex === 0 && (
                      <div className="absolute top-28 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-black/75 border border-white/15 text-[11px] font-semibold text-white pointer-events-none">
                        Glissez vers le haut pour la vidéo suivante ↑
                      </div>
                    )}

                    {/* BARRE DE PROGRESSION INTERACTIVE EN BAS DU LECTEUR */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        const rect = e.currentTarget.getBoundingClientRect();
                        const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                        const v = videoRefs.current[item.id];
                        if (v && v.duration > 0) {
                          v.currentTime = pct * v.duration;
                        }
                      }}
                      className="absolute bottom-16 lg:bottom-0 inset-x-0 z-30 h-1.5 bg-white/20 hover:h-2.5 transition-all cursor-pointer"
                    >
                      <div
                        className="h-full bg-blue-500 transition-all duration-150"
                        style={{ width: `${progressMap[item.id] || 0}%` }}
                      />
                    </div>

                    {/* OVERLAY PLAY SI EN PAUSE */}
                    {isPaused && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <div className="w-16 h-16 rounded-full bg-black/60 flex items-center justify-center text-white">
                          <Play className="w-8 h-8 fill-current ml-1" />
                        </div>
                      </div>
                    )}

                    {/* CONTRÔLE VOLUME EN HAUT À DROITE DU LECTEUR */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMuted((m) => !m);
                      }}
                      className="absolute top-16 lg:top-4 right-4 z-20 p-2 rounded-full bg-black/55 text-white hover:bg-black/80 cursor-pointer"
                      aria-label={isMuted ? "Activer le son" : "Couper le son"}
                    >
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>

                    {/* BADGE LIVE + ACTION REGARDER LE LIVE */}
                    {item.isLive && (
                      <div className="absolute top-16 lg:top-4 left-4 z-20 flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-md bg-blue-600 text-white text-[11px] font-extrabold tracking-wider flex items-center gap-1">
                          <Radio className="w-3.5 h-3.5" /> LIVE
                        </span>
                        <span className="px-2.5 py-1 rounded-md bg-black/65 text-white text-[11px] font-bold flex items-center gap-1">
                          <Eye className="w-3.5 h-3.5" /> {item.liveViewers || 0}
                        </span>
                      </div>
                    )}

                    {/* INFOS BAS GAUCHE (STYLE TIKTOK) */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute bottom-16 lg:bottom-0 inset-x-0 z-20 p-4 pr-20 lg:pr-6 pt-16 bg-gradient-to-t from-black/95 via-black/55 to-transparent space-y-2"
                    >
                      {item.isLive && (
                        <button
                          type="button"
                          onClick={() => setActiveLiveAgora(item)}
                          className="mb-1 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-lg cursor-pointer"
                        >
                          <Radio className="w-4 h-4" />
                          <span>Regarder le LIVE en direct</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openCreatorProfile(item)}
                        className="flex items-center gap-1.5 hover:opacity-90 cursor-pointer text-left max-w-[calc(100%-12px)] min-w-0 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"
                      >
                        <span className="font-bold text-sm text-white hover:underline truncate">{item.authorNom}</span>
                        <BadgeCheck className="w-4 h-4 text-blue-400 flex-shrink-0" />
                        <span className="hidden sm:inline text-xs text-slate-300 truncate max-w-[110px]">{item.authorHandle}</span>
                      </button>

                      <div>
                        <p
                          className={`text-xs sm:text-[13px] text-white/95 leading-relaxed ${
                            expandedCaptionIds.has(item.id) ? "" : "line-clamp-2"
                          }`}
                        >
                          {item.caption}
                        </p>
                        {item.caption.length > 85 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCaptionIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(item.id)) next.delete(item.id);
                                else next.add(item.id);
                                return next;
                              })
                            }
                            className="text-[11px] font-bold text-blue-300 hover:underline cursor-pointer mt-0.5"
                          >
                            {expandedCaptionIds.has(item.id) ? "moins" : "plus"}
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setActiveSoundPage(item.songName)}
                        className="flex items-center gap-2 text-xs text-slate-200 hover:text-blue-300 pt-0.5 cursor-pointer max-w-full"
                        title="Voir toutes les vidéos utilisant ce son"
                      >
                        <Music className="w-3.5 h-3.5 text-blue-400 flex-shrink-0" />
                        <span className="truncate font-medium">{item.songName}</span>
                      </button>
                    </div>

                    {/* RAIL D'ACTIONS MOBILE (À L'INTÉRIEUR À DROITE) */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="lg:hidden absolute right-3 bottom-24 z-20 flex flex-col items-center gap-4"
                    >
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => openCreatorProfile(item)}
                          aria-label={`Voir le profil de ${item.authorNom}`}
                          className="block rounded-full cursor-pointer"
                        >
                          <img
                            src={item.authorPhoto}
                            alt={item.authorNom}
                            className="w-11 h-11 rounded-full object-cover border-2 border-white hover:border-blue-400 transition-colors"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleFollow(item.authorNom)}
                          className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center cursor-pointer"
                        >
                          {isFollowing ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <button type="button" onClick={() => toggleLike(item.id)} className="flex flex-col items-center gap-1 cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                        <div className={`w-11 h-11 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center ${isLiked ? "text-blue-400" : "text-white"}`}>
                          <Heart className={`w-6 h-6 ${isLiked ? "fill-current" : ""}`} />
                        </div>
                        <span className="text-[11px] font-bold text-white">{item.likes}</span>
                      </button>

                      <button type="button" onClick={() => setCommentsItemId(item.id)} className="flex flex-col items-center gap-1 cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                        <div className="w-11 h-11 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-white">
                          <MessageCircle className="w-6 h-6" />
                        </div>
                        <span className="text-[11px] font-bold text-white">{item.commentsCount}</span>
                      </button>

                      <button type="button" onClick={() => toggleBookmark(item.id)} className="flex flex-col items-center gap-1 cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
                        <div className={`w-11 h-11 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center ${isSaved ? "text-blue-400" : "text-white"}`}>
                          <Bookmark className={`w-6 h-6 ${isSaved ? "fill-current" : ""}`} />
                        </div>
                        <span className="text-[11px] font-bold text-white">{item.bookmarksCount}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenShareModal) {
                            onOpenShareModal(
                              `${item.authorNom} — ${item.caption.slice(0, 60)}`,
                              typeof window !== "undefined"
                                ? `${window.location.origin}/p/${item.id}`
                                : `https://www.thron.site/p/${item.id}`
                            );
                          } else {
                            showToast("Lien copié.");
                          }
                        }}
                        className="flex flex-col items-center gap-1 cursor-pointer drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]"
                      >
                        <div className="w-11 h-11 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center text-white">
                          <Share2 className="w-6 h-6" />
                        </div>
                        <span className="text-[11px] font-bold text-white">{item.sharesCount}</span>
                      </button>
                    </div>
                  </div>

                  {/* RAIL D'ACTIONS DESKTOP STYLE TIKTOK.COM (À DROITE DU LECTEUR) */}
                  <div className="hidden lg:flex flex-col items-center justify-end h-[calc(100vh-32px)] pb-6 gap-4">
                    <div className="relative mb-2">
                      <button
                        type="button"
                        onClick={() => openCreatorProfile(item)}
                        aria-label={`Voir le profil de ${item.authorNom}`}
                        className="block rounded-full cursor-pointer"
                      >
                        <img
                          src={item.authorPhoto}
                          alt={item.authorNom}
                          className="w-12 h-12 rounded-full object-cover border-2 border-white hover:border-blue-400 transition-colors"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFollow(item.authorNom)}
                        className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center cursor-pointer"
                        title={isFollowing ? "Abonné" : "Suivre"}
                      >
                        {isFollowing ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                      </button>
                    </div>

                    <button type="button" onClick={() => toggleLike(item.id)} className="flex flex-col items-center gap-1 cursor-pointer group">
                      <div className={`w-12 h-12 rounded-full bg-slate-900 border border-slate-800 group-hover:bg-slate-800 flex items-center justify-center transition-colors ${isLiked ? "text-blue-400" : "text-white"}`}>
                        <Heart className={`w-6 h-6 ${isLiked ? "fill-current" : ""}`} />
                      </div>
                      <span className="text-xs font-bold text-slate-300">{item.likes}</span>
                    </button>

                    <button type="button" onClick={() => setCommentsItemId(item.id)} className="flex flex-col items-center gap-1 cursor-pointer group">
                      <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 group-hover:bg-slate-800 flex items-center justify-center text-white transition-colors">
                        <MessageCircle className="w-6 h-6" />
                      </div>
                      <span className="text-xs font-bold text-slate-300">{item.commentsCount}</span>
                    </button>

                    <button type="button" onClick={() => toggleBookmark(item.id)} className="flex flex-col items-center gap-1 cursor-pointer group">
                      <div className={`w-12 h-12 rounded-full bg-slate-900 border border-slate-800 group-hover:bg-slate-800 flex items-center justify-center transition-colors ${isSaved ? "text-blue-400" : "text-white"}`}>
                        <Bookmark className={`w-6 h-6 ${isSaved ? "fill-current" : ""}`} />
                      </div>
                      <span className="text-xs font-bold text-slate-300">{item.bookmarksCount}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenShareModal) {
                          onOpenShareModal(
                            `${item.authorNom} — ${item.caption.slice(0, 60)}`,
                            typeof window !== "undefined" ? `${window.location.origin}/?tab=tognon` : "https://thronhounto.bj/?tab=tognon"
                          );
                        } else {
                          showToast("Lien partagé.");
                        }
                      }}
                      className="flex flex-col items-center gap-1 cursor-pointer group"
                    >
                      <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 group-hover:bg-slate-800 flex items-center justify-center text-white transition-colors">
                        <Share2 className="w-6 h-6" />
                      </div>
                      <span className="text-xs font-bold text-slate-300">{item.sharesCount}</span>
                    </button>

                    {currentUser &&
                      item.authorNom.toLowerCase().includes(`${currentUser.prenom} ${currentUser.nom}`.trim().toLowerCase()) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteVideo(item.id)}
                          className="flex flex-col items-center gap-1 cursor-pointer group"
                          title="Supprimer ma vidéo"
                        >
                          <div className="w-12 h-12 rounded-full bg-slate-900 border border-blue-500/40 group-hover:bg-blue-600 flex items-center justify-center text-white transition-colors">
                            <Trash2 className="w-5 h-5" />
                          </div>
                          <span className="text-[10px] font-bold text-slate-300">Supprimer</span>
                        </button>
                      )}

                    <div className="w-11 h-11 rounded-full bg-slate-900 border-2 border-slate-700 flex items-center justify-center text-blue-400 mt-1">
                      <Music className="w-5 h-5" />
                    </div>
                  </div>
                </section>
                {envolTognonAds.length > 0 && (idx + 1) % 3 === 0 && (
                  <section
                    key={`envol-ad-${item.id}`}
                    className="w-full h-full snap-start snap-always flex items-center justify-center lg:py-4 relative"
                  >
                    <div className="relative w-full h-full lg:w-[410px] lg:h-[calc(100vh-32px)] lg:rounded-2xl overflow-hidden bg-[#090A0F] lg:border lg:border-slate-800">
                      <EnvolAfricaAdCard
                        ad={envolTognonAds[Math.floor((idx + 1) / 3 - 1) % envolTognonAds.length]}
                        variant="tognon"
                      />
                    </div>
                  </section>
                )}
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* FLÈCHES HAUT / BAS STYLE TIKTOK.COM DESKTOP */}
        <div className="hidden lg:flex flex-col gap-3 absolute right-6 top-1/2 -translate-y-1/2 z-30">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => scrollToIndex(activeIndex - 1)}
            className="w-11 h-11 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
            aria-label="Vidéo précédente"
          >
            <ChevronUp className="w-6 h-6" />
          </button>
          <button
            type="button"
            disabled={activeIndex >= filteredItems.length - 1}
            onClick={() => scrollToIndex(activeIndex + 1)}
            className="w-11 h-11 rounded-full bg-slate-900 hover:bg-slate-800 border border-slate-700 disabled:opacity-30 flex items-center justify-center text-white cursor-pointer"
            aria-label="Vidéo suivante"
          >
            <ChevronDown className="w-6 h-6" />
          </button>
        </div>

        {/* BARRE DE NAVIGATION BAS DE PAGE MOBILE STYLE TIKTOK (Amis, Lives, +, Messages, Profil) */}
        <nav
          aria-label="Navigation mobile Tognon"
          className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#090A0F]/95 backdrop-blur-md border-t border-slate-800 px-2 flex items-center justify-around"
        >
          {/* 1. Amis */}
          <button
            type="button"
            onClick={() => {
              setProfileAuthor(null);
              setNavTab("suivis");
              setActiveIndex(0);
              if (containerRef.current) {
                containerRef.current.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 transition-colors cursor-pointer ${
              navTab === "suivis" && !profileAuthor ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Users className={`w-5 h-5 ${navTab === "suivis" && !profileAuthor ? "text-blue-400" : ""}`} />
            <span className="text-[10px] font-semibold">Amis</span>
          </button>

          {/* 2. Lives (change de couleur + badge nombre quand il y a des lives en cours) */}
          <button
            type="button"
            onClick={() => {
              setProfileAuthor(null);
              setNavTab("live");
              setActiveIndex(0);
              if (containerRef.current) {
                containerRef.current.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className={`relative flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 rounded-xl transition-colors cursor-pointer ${
              liveCount > 0
                ? "text-blue-400 bg-blue-600/15"
                : navTab === "live" && !profileAuthor
                ? "text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <div className="relative">
              <Radio
                className={`w-5 h-5 ${
                  liveCount > 0
                    ? "text-blue-400 animate-pulse"
                    : navTab === "live" && !profileAuthor
                    ? "text-blue-400"
                    : ""
                }`}
              />
              {liveCount > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 bg-blue-600 text-white rounded-full text-[9px] font-black flex items-center justify-center ring-1 ring-[#090A0F]">
                  {liveCount > 99 ? "99+" : liveCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-semibold">Lives</span>
          </button>

          {/* 3. Bouton central + style TikTok (Bleu / Blanc / Noir) */}
          <button
            type="button"
            onClick={() => (currentUser ? setShowUploadModal(true) : onOpenLogin?.())}
            aria-label="Publier une vidéo sur Tognon"
            className="flex items-center justify-center flex-1 cursor-pointer"
          >
            <div className="relative w-12 h-8 rounded-xl bg-white text-[#090A0F] flex items-center justify-center shadow-lg border-x-[3px] border-x-blue-600 active:scale-95 transition-transform">
              <Plus className="w-5 h-5 stroke-[2.75]" />
            </div>
          </button>

          {/* 4. Messages (Atinsa Messenger) */}
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                onOpenLogin?.();
              } else if (onOpenMessages) {
                onOpenMessages();
              } else {
                showToast("Messagerie Atinsa ouverte.");
              }
            }}
            className="flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[10px] font-semibold">Messages</span>
          </button>

          {/* 5. Profil (Page Profil style TikTok de l'utilisateur connecté) */}
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                onOpenLogin?.();
                return;
              }
              const fullName = `${currentUser.prenom} ${currentUser.nom}`.trim();
              setProfileAuthor({
                authorNom: fullName,
                authorHandle: `@${fullName.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
                authorGrade: currentUser.grade || "Membre",
                authorPhoto: resolveUserPhoto(currentUser.photoUrl, "homme"),
                lignee: currentUser.lignee || "Communauté Thron",
                temple: currentUser.temple,
              });
              setProfileTab("videos");
            }}
            className={`flex flex-col items-center justify-center gap-0.5 flex-1 py-1.5 transition-colors cursor-pointer ${
              profileAuthor ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            {currentUser?.photoUrl ? (
              <img
                src={resolveUserPhoto(currentUser.photoUrl, "homme")}
                alt={currentUser.prenom}
                className={`w-5 h-5 rounded-full object-cover border ${
                  profileAuthor ? "border-blue-400" : "border-slate-500"
                }`}
              />
            ) : (
              <User className={`w-5 h-5 ${profileAuthor ? "text-blue-400" : ""}`} />
            )}
            <span className="text-[10px] font-semibold">Profil</span>
          </button>
        </nav>
      </div>

      {/* ==================================================================== */}
      {/* TIROIR DE COMMENTAIRES TIKTOK ENRICHI (TRI, LIKES, RÉPONSES, ÉPINGLAGE) */}
      {/* ==================================================================== */}
      {activeCommentsItem && (
        <div className="fixed inset-x-0 bottom-0 lg:static lg:w-[360px] h-[68vh] lg:h-full z-40 bg-[#0A1628] border-t lg:border-t-0 lg:border-l border-slate-800 flex flex-col">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">
              Commentaires ({activeCommentsItem.commentsCount})
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCommentSort((s) => (s === "recent" ? "top" : "recent"))}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-[10px] font-bold text-blue-300 cursor-pointer"
              >
                {commentSort === "recent" ? "Récents" : "Plus aimés"}
              </button>
              <button
                type="button"
                onClick={() => setCommentsItemId(null)}
                className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {activeCommentsItem.comments.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">
                Aucun commentaire pour le moment. Soyez le premier à réagir.
              </p>
            ) : (
              [...activeCommentsItem.comments]
                .sort((a, b) => {
                  const pinnedId = pinnedCommentByVideo[activeCommentsItem.id];
                  if (a.id === pinnedId) return -1;
                  if (b.id === pinnedId) return 1;
                  if (commentSort === "top") return (b.likes || 0) - (a.likes || 0);
                  return 0;
                })
                .map((cm) => {
                  const isLiked = likedCommentIds.has(cm.id);
                  const isPinned = pinnedCommentByVideo[activeCommentsItem.id] === cm.id;
                  const isCreator =
                    currentUser &&
                    `${currentUser.prenom} ${currentUser.nom}`.trim().toLowerCase() ===
                      activeCommentsItem.authorNom.trim().toLowerCase();
                  return (
                    <div key={cm.id} className="flex items-start gap-2.5">
                      <img src={cm.authorPhoto} alt="" className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white flex items-center gap-1.5">
                            {cm.authorNom}
                            {isPinned && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-600/30 text-blue-300 text-[9px] font-bold">
                                Épinglé
                              </span>
                            )}
                          </span>
                          <span className="text-[10px] text-slate-400">{cm.timestamp}</span>
                        </div>
                        <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">{cm.text}</p>
                        <div className="flex items-center gap-3 mt-1 text-[10px] text-slate-400">
                          <button
                            type="button"
                            onClick={() =>
                              setLikedCommentIds((prev) => {
                                const next = new Set(prev);
                                if (next.has(cm.id)) next.delete(cm.id);
                                else next.add(cm.id);
                                return next;
                              })
                            }
                            className={`flex items-center gap-1 cursor-pointer ${
                              isLiked ? "text-blue-400 font-bold" : "hover:text-white"
                            }`}
                          >
                            <Heart className={`w-3 h-3 ${isLiked ? "fill-current" : ""}`} />
                            <span>{(cm.likes || 0) + (isLiked ? 1 : 0)}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setCommentText(`@${cm.authorNom} `)}
                            className="hover:text-white cursor-pointer"
                          >
                            Répondre
                          </button>
                          {isCreator && (
                            <button
                              type="button"
                              onClick={() =>
                                setPinnedCommentByVideo((prev) => ({
                                  ...prev,
                                  [activeCommentsItem.id]: isPinned ? "" : cm.id,
                                }))
                              }
                              className="hover:text-blue-300 cursor-pointer"
                            >
                              {isPinned ? "Désépingler" : "Épingler"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
            )}
          </div>

          <form onSubmit={handleAddComment} className="p-3 border-t border-slate-800 flex items-center gap-2">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={currentUser ? "Ajouter un commentaire..." : "Connectez-vous pour commenter"}
              className="flex-1 px-3.5 py-2 rounded-full bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="p-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE TÉLÉVERSER UNE VIDÉO SUR TOGNON                               */}
      {/* ==================================================================== */}
      {showUploadModal && (
        <div className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handlePublishTognonVideo}
            className="bg-white text-[#090A0F] rounded-2xl max-w-md w-full p-5 border border-slate-200 space-y-3.5 my-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Publier une vidéo sur Tognon</h3>
              <button
                type="button"
                onClick={() => {
                  stopCameraResources();
                  setShowUploadModal(false);
                }}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 2 OPTIONS : TÉLÉVERSER OU FILMER DIRECTEMENT AVEC CAMÉRA & MICRO */}
            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setCaptureTab("upload")}
                className={`py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  captureTab === "upload" ? "bg-[#0A1628] text-white" : "text-slate-600 hover:text-[#0A1628]"
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Téléverser</span>
              </button>
              <button
                type="button"
                onClick={() => setCaptureTab("camera")}
                className={`py-2 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  captureTab === "camera" ? "bg-blue-600 text-white" : "text-slate-600 hover:text-[#0A1628]"
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Filmer (Caméra)</span>
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {captureTab === "upload" ? (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fichier vidéo (MP4 / WebM / MOV — max 500 Mo)</label>
                  <input type="file" accept="video/*" onChange={handleVideoFileSelect} className="w-full text-xs" />
                  {uploadFileInfo && (
                    <p className="text-[11px] text-slate-500 mt-1 truncate">{uploadFileInfo}</p>
                  )}
                  <div className="mt-2">
                    <UploadProgressBar progress={uploadVideoProgress} label="Téléversement de la vidéo" />
                  </div>
                  {uploadVideoUrl && (
                    <div className="mt-2 rounded-xl overflow-hidden bg-black border border-slate-200">
                      <video
                        src={uploadVideoUrl}
                        controls
                        muted
                        playsInline
                        className="w-full max-h-44 object-contain"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {camError ? (
                    <div className="p-4 rounded-xl bg-slate-100 border border-slate-200 text-center text-xs text-slate-600">
                      {camError}
                    </div>
                  ) : recordedCamPreviewUrl ? (
                    <div className="space-y-2">
                      <div className="rounded-xl overflow-hidden bg-black border border-slate-200">
                        <video src={recordedCamPreviewUrl} controls playsInline className="w-full max-h-52 object-contain" />
                      </div>
                      <UploadProgressBar progress={uploadVideoProgress} label="Téléversement vidéo caméra" />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            URL.revokeObjectURL(recordedCamPreviewUrl);
                            setRecordedCamPreviewUrl(null);
                            setRecordedCamBlob(null);
                            setUploadVideoUrl("");
                            setUploadVideoProgress(null);
                          }}
                          className="flex-1 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A1628] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Refaire
                        </button>
                        {!uploadVideoUrl && (
                          <button
                            type="button"
                            disabled={isUploadingVideo}
                            onClick={uploadRecordedCamVideoToR2}
                            className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                          >
                            {isUploadingVideo ? `Envoi ${uploadVideoProgress ?? 0}%...` : "Valider cette vidéo"}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="relative rounded-xl overflow-hidden bg-black border border-slate-200">
                      <video ref={camPreviewRef} muted playsInline autoPlay className="w-full h-56 object-cover" />
                      <button
                        type="button"
                        onClick={() => setCamFacingMode((m) => (m === "user" ? "environment" : "user"))}
                        className="absolute top-2 right-2 p-2 rounded-full bg-black/60 text-white cursor-pointer"
                        title="Changer de caméra"
                      >
                        <SwitchCamera className="w-4 h-4" />
                      </button>
                      {isRecordingCam && (
                        <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                          <span>
                            {Math.floor(camRecordSeconds / 60)}:{camRecordSeconds % 60 < 10 ? "0" : ""}
                            {camRecordSeconds % 60}
                          </span>
                        </div>
                      )}
                      <div className="absolute bottom-3 inset-x-0 flex justify-center">
                        {isRecordingCam ? (
                          <button
                            type="button"
                            onClick={stopCamRecording}
                            className="px-4 py-2 rounded-full bg-white text-[#090A0F] font-extrabold text-xs flex items-center gap-1.5 shadow-xl cursor-pointer"
                          >
                            <Square className="w-3.5 h-3.5 fill-current text-blue-600" /> Arrêter
                          </button>
                        ) : (
                          <div className="flex flex-col items-center gap-2 w-full px-3">
                            {/* Minuteur & Filtres Caméra (100% gratuits côté client) */}
                            <div className="flex flex-wrap items-center justify-center gap-1 bg-black/65 backdrop-blur-md px-2 py-1 rounded-full text-[10px]">
                              {([0, 3, 10] as const).map((sec) => (
                                <button
                                  key={sec}
                                  type="button"
                                  onClick={() => setCamTimerSec(sec)}
                                  className={`px-2 py-0.5 rounded-full font-bold cursor-pointer ${
                                    camTimerSec === sec ? "bg-blue-600 text-white" : "text-slate-300"
                                  }`}
                                >
                                  {sec === 0 ? "Direct" : `${sec}s`}
                                </button>
                              ))}
                              <span className="text-slate-500">|</span>
                              {[
                                { label: "Normal", val: "none" as const },
                                { label: "Clair", val: "brightness(1.15) saturate(1.15)" as const },
                                { label: "N&B", val: "grayscale(1)" as const },
                                { label: "Sépia", val: "sepia(0.5)" as const },
                              ].map((fl) => (
                                <button
                                  key={fl.label}
                                  type="button"
                                  onClick={() => setCamFilter(fl.val)}
                                  className={`px-2 py-0.5 rounded-full font-bold cursor-pointer ${
                                    camFilter === fl.val ? "bg-white text-[#0A1628]" : "text-slate-300"
                                  }`}
                                >
                                  {fl.label}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                if (camTimerSec > 0) {
                                  setCamCountdown(camTimerSec);
                                  let rem = camTimerSec;
                                  const iv = setInterval(() => {
                                    rem -= 1;
                                    setCamCountdown(rem);
                                    if (rem <= 0) {
                                      clearInterval(iv);
                                      startCamRecording();
                                    }
                                  }, 1000);
                                } else {
                                  startCamRecording();
                                }
                              }}
                              className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-xl cursor-pointer"
                            >
                              <Camera className="w-4 h-4" />
                              {camCountdown > 0 ? `Démarrage dans ${camCountdown}s...` : "Démarrer l'enregistrement"}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Description &amp; #hashtags (facultatif)</label>
                <textarea
                  value={uploadCaption}
                  onChange={(e) => setUploadCaption(e.target.value)}
                  rows={2}
                  placeholder="Décrivez votre vidéo..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Son / Musique</label>
                <input
                  type="text"
                  value={uploadSong}
                  onChange={(e) => setUploadSong(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  try {
                    window.localStorage.setItem(
                      "thron_tognon_draft",
                      JSON.stringify({ caption: uploadCaption, song: uploadSong, videoUrl: uploadVideoUrl })
                    );
                    showToast("Brouillon sauvegardé sur cet appareil.");
                  } catch {
                    // ignore
                  }
                }}
                className="px-3.5 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-bold cursor-pointer"
              >
                Brouillon
              </button>
              <button
                type="submit"
                disabled={isUploadingVideo || isPublishingVideo || !uploadVideoUrl}
                className="flex-1 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {isUploadingVideo
                  ? `Téléversement en cours (${uploadVideoProgress ?? 0} %)...`
                  : isPublishingVideo
                  ? "Publication en cours..."
                  : "Publier sur Tognon"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MENU APPUI LONG (VITESSE, ENREGISTRER, ENVOYER DANS ATINSA, PAS INTÉRESSÉ, SIGNALER) */}
      {longPressMenuItem && (
        <div
          onClick={() => setLongPressMenuItem(null)}
          className="fixed inset-0 z-[75] bg-black/75 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0A1628] border border-slate-700 rounded-3xl w-full max-w-sm p-5 space-y-3 text-xs text-white"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <span className="font-bold text-sm">Options vidéo</span>
              <button type="button" onClick={() => setLongPressMenuItem(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">Vitesse de lecture</span>
              <div className="grid grid-cols-5 gap-1.5">
                {[0.5, 1, 1.25, 1.5, 2].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setPlaybackRate(r);
                      setLongPressMenuItem(null);
                      showToast(`Vitesse : ${r}x`);
                    }}
                    className={`py-2 rounded-xl font-bold cursor-pointer ${
                      playbackRate === r ? "bg-blue-600 text-white" : "bg-white/10 text-slate-200"
                    }`}
                  >
                    {r}x
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                toggleBookmark(longPressMenuItem.id);
                setLongPressMenuItem(null);
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 font-bold text-left cursor-pointer"
            >
              Enregistrer dans mes Favoris
            </button>
            <button
              type="button"
              onClick={() => {
                const target = longPressMenuItem;
                setLongPressMenuItem(null);
                openSendToAtinsaModal(target);
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 font-bold text-left cursor-pointer"
            >
              Envoyer dans une discussion Atinsa
            </button>
            <button
              type="button"
              onClick={() => {
                setNotInterestedIds((prev) => new Set(prev).add(longPressMenuItem.id));
                setItems((prev) => prev.filter((v) => v.id !== longPressMenuItem.id));
                setLongPressMenuItem(null);
                showToast("Nous vous montrerons moins de vidéos similaires.");
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 font-bold text-left cursor-pointer"
            >
              Pas intéressé
            </button>
            <button
              type="button"
              onClick={() => {
                setLongPressMenuItem(null);
                showToast("Signalement transmis à la modération.");
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 font-bold text-left cursor-pointer"
            >
              Signaler cette vidéo
            </button>
          </div>
        </div>
      )}

      {/* PAGE DU SON (AU CLIC SUR LA LIGNE SON — SANS DISQUE TOURNANT) */}
      {activeSoundPage && (
        <div
          onClick={() => setActiveSoundPage(null)}
          className="fixed inset-0 z-[75] bg-black/80 flex items-end sm:items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#0A1628] border border-slate-700 rounded-3xl w-full max-w-md p-5 space-y-4 text-xs text-white max-h-[80vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center flex-shrink-0">
                  <Music className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-sm truncate">{activeSoundPage}</h3>
                  <p className="text-[11px] text-slate-400">
                    {items.filter((v) => v.songName === activeSoundPage).length} vidéo(s) utilisant ce son
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setActiveSoundPage(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setUploadSong(activeSoundPage);
                setActiveSoundPage(null);
                if (!currentUser) onOpenLogin?.();
                else setShowUploadModal(true);
              }}
              className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
            >
              Utiliser ce son pour ma vidéo
            </button>
            <div className="grid grid-cols-3 gap-2">
              {items
                .filter((v) => v.songName === activeSoundPage)
                .map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      const targetIdx = filteredItems.findIndex((f) => f.id === v.id);
                      if (targetIdx >= 0 && containerRef.current) {
                        setActiveIndex(targetIdx);
                        containerRef.current.scrollTo({ top: targetIdx * containerRef.current.clientHeight, behavior: "smooth" });
                      }
                      setActiveSoundPage(null);
                    }}
                    className="aspect-[9/16] rounded-xl overflow-hidden bg-black relative cursor-pointer"
                  >
                    <video src={v.videoUrl} poster={v.posterUrl} muted playsInline className="w-full h-full object-cover" />
                    <span className="absolute bottom-1 left-1 text-[9px] font-bold bg-black/60 px-1.5 py-0.5 rounded">
                      {v.likes} ♥
                    </span>
                  </button>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* MODALE ENVOYER UNE VIDÉO TOGNON DIRECTEMENT DANS ATINSA */}
      {atinsaShareVideo && (
        <div
          onClick={() => setAtinsaShareVideo(null)}
          className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white text-[#0A1628] rounded-2xl p-5 max-w-sm w-full border border-slate-200 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm">Envoyer dans Atinsa</h3>
              <button type="button" onClick={() => setAtinsaShareVideo(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1.5">
              {atinsaConvs.length === 0 ? (
                <p className="text-slate-500 text-center py-4">Aucune discussion disponible.</p>
              ) : (
                atinsaConvs.map((cv) => (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => handleSendVideoToAtinsaConv(cv.id)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-bold truncate">{cv.name}</span>
                    <span className="text-[10px] font-bold text-blue-600">Envoyer</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* PAGE PROFIL CRÉATEUR STYLE TIKTOK (SUIVIS, ABONNÉS, J'AIME, BIO, GRILLE) */}
      {/* ==================================================================== */}
      {profileAuthor && (() => {
        const authorVideos = items.filter((v) => v.authorNom === profileAuthor.authorNom);
        const isProfileFollowed = followedAuthors.has(profileAuthor.authorNom);
        const isOwnProfile = Boolean(
          currentUser &&
            `${currentUser.prenom} ${currentUser.nom}`.trim().toLowerCase() ===
              profileAuthor.authorNom.trim().toLowerCase()
        );
        const totalAuthorLikes = authorVideos.reduce((acc, v) => acc + (v.likes || 0), 0);
        const followersCount = isProfileFollowed ? 1 : 0;
        const followingCount = isOwnProfile ? followedAuthors.size : 0;
        const savedVideos = items.filter((v) => bookmarkedIds.has(v.id));
        const likedVideos = items.filter((v) => likedIds.has(v.id));
        const tabVideos =
          profileTab === "videos"
            ? authorVideos
            : profileTab === "favoris"
            ? savedVideos
            : likedVideos;

        return (
          <div className="fixed inset-0 z-[62] bg-[#090A0F] text-white overflow-y-auto">
            {/* En-tête sticky du profil TikTok */}
            <div className="sticky top-0 z-20 bg-[#090A0F]/95 backdrop-blur-md border-b border-slate-800 px-4 py-3 flex items-center justify-between max-w-3xl mx-auto">
              <button
                type="button"
                onClick={() => setProfileAuthor(null)}
                className="p-2 rounded-full hover:bg-white/10 text-white cursor-pointer"
                aria-label="Retour aux vidéos"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-bold text-sm truncate">{profileAuthor.authorNom}</span>
                <BadgeCheck className="w-4 h-4 text-blue-400 flex-shrink-0" />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (onOpenShareModal) {
                    onOpenShareModal(
                      `Profil Tognon — ${profileAuthor.authorNom}`,
                      typeof window !== "undefined" ? `${window.location.origin}/?tab=tognon` : "https://www.thron.site/?tab=tognon"
                    );
                  } else {
                    showToast("Lien du profil copié.");
                  }
                }}
                className="p-2 rounded-full hover:bg-white/10 text-white cursor-pointer"
                aria-label="Partager le profil"
              >
                <Share2 className="w-5 h-5" />
              </button>
            </div>

            <div className="max-w-3xl mx-auto px-4 pt-6 pb-12 space-y-5">
              {/* Avatar, Nom, Handle */}
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-24 h-24 rounded-full p-0.5 bg-blue-600 shadow-lg shadow-blue-900/40">
                  <img
                    src={profileAuthor.authorPhoto}
                    alt={profileAuthor.authorNom}
                    className="w-full h-full rounded-full object-cover border-2 border-[#090A0F]"
                  />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white flex items-center justify-center gap-1.5">
                    <span>{profileAuthor.authorNom}</span>
                    <BadgeCheck className="w-4 h-4 text-blue-400" />
                  </h2>
                  <p className="text-xs text-slate-400 font-medium">{profileAuthor.authorHandle}</p>
                </div>

                {/* Compteurs TikTok : Suivis | Abonnés | J'aime */}
                <div className="flex items-center justify-center gap-7 pt-1">
                  <div className="text-center">
                    <p className="text-base font-extrabold text-white">{followingCount}</p>
                    <p className="text-[11px] text-slate-400">Suivis</p>
                  </div>
                  <div className="h-5 w-px bg-slate-800" />
                  <div className="text-center">
                    <p className="text-base font-extrabold text-white">{followersCount}</p>
                    <p className="text-[11px] text-slate-400">Abonnés</p>
                  </div>
                  <div className="h-5 w-px bg-slate-800" />
                  <div className="text-center">
                    <p className="text-base font-extrabold text-white">{totalAuthorLikes}</p>
                    <p className="text-[11px] text-slate-400">J&apos;aime</p>
                  </div>
                </div>

                {/* Boutons d'action */}
                <div className="flex items-center justify-center gap-2 pt-1">
                  {isOwnProfile ? (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileAuthor(null);
                        setShowUploadModal(true);
                      }}
                      className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Publier une vidéo</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleFollow(profileAuthor.authorNom)}
                      className={`px-8 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                        isProfileFollowed
                          ? "bg-slate-800 hover:bg-slate-700 text-white border border-slate-700"
                          : "bg-blue-600 hover:bg-blue-700 text-white"
                      }`}
                    >
                      {isProfileFollowed ? "Suivi ✓" : "Suivre"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (onOpenShareModal) {
                        onOpenShareModal(
                          `Profil Tognon — ${profileAuthor.authorNom}`,
                          typeof window !== "undefined" ? `${window.location.origin}/?tab=tognon` : "https://www.thron.site/?tab=tognon"
                        );
                      } else {
                        showToast("Lien du profil copié.");
                      }
                    }}
                    className="p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-white cursor-pointer"
                    aria-label="Partager"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Bio */}
                <div className="max-w-md text-xs text-slate-300 space-y-1 pt-1">
                  <p className="font-semibold text-blue-400">
                    {profileAuthor.authorGrade} • {profileAuthor.lignee}
                  </p>
                  {profileAuthor.temple && (
                    <p className="text-slate-400">{profileAuthor.temple}</p>
                  )}
                  <p className="text-slate-300/90">
                    Créateur officiel sur Tognon • Communauté mondiale THRON HOUNTO.
                  </p>
                </div>
              </div>

              {/* Onglets TikTok : Vidéos | Favoris | Likés */}
              <div className="border-b border-slate-800 flex items-center">
                {[
                  { id: "videos" as const, label: `Vidéos (${authorVideos.length})`, icon: Grid3X3 },
                  { id: "favoris" as const, label: `Favoris (${savedVideos.length})`, icon: Bookmark },
                  { id: "likes" as const, label: `Likés (${likedVideos.length})`, icon: Heart },
                ].map((t) => {
                  const Icon = t.icon;
                  const active = profileTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setProfileTab(t.id)}
                      className={`relative flex-1 py-3 flex items-center justify-center gap-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        active ? "text-white" : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{t.label}</span>
                      {active && (
                        <span className="absolute bottom-0 left-4 right-4 h-0.5 rounded-full bg-blue-500" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Grille 3 colonnes 9:16 style TikTok */}
              {tabVideos.length === 0 ? (
                <div className="py-16 text-center space-y-2">
                  <p className="text-sm font-bold text-slate-300">
                    {profileTab === "videos"
                      ? "Aucune vidéo publiée pour le moment"
                      : profileTab === "favoris"
                      ? "Aucune vidéo enregistrée en favoris"
                      : "Aucune vidéo aimée pour le moment"}
                  </p>
                  <p className="text-xs text-slate-500">
                    Les vidéos apparaîtront ici en grille verticale 9:16.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                  {tabVideos.map((vid) => (
                    <button
                      key={vid.id}
                      type="button"
                      onClick={() => {
                        setProfileAuthor(null);
                        setNavTab("pour_toi");
                        const idx = items.findIndex((x) => x.id === vid.id);
                        if (idx >= 0) {
                          setTimeout(() => scrollToIndex(idx), 50);
                        }
                      }}
                      className="relative aspect-[9/16] rounded-lg overflow-hidden bg-slate-900 border border-slate-800 group cursor-pointer text-left"
                    >
                      <video
                        src={vid.videoUrl}
                        poster={vid.posterUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                      <div className="absolute bottom-1.5 left-1.5 right-1.5 flex items-center justify-between text-[11px] font-bold text-white">
                        <span className="inline-flex items-center gap-1">
                          <Play className="w-3 h-3 fill-current" />
                          {vid.viewsCount}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-slate-200">
                          <Heart className="w-3 h-3" />
                          {vid.likes}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ==================================================================== */}
      {/* STUDIO LIVE AGORA PLEIN ÉCRAN                                        */}
      {/* ==================================================================== */}
      {activeLiveAgora && (
        <LivesAgora
          currentUser={currentUser}
          mode="viewer"
          initialLive={{
            id: activeLiveAgora.id.replace("live-", ""),
            hostNom: activeLiveAgora.authorNom,
            hostGrade: activeLiveAgora.authorGrade,
            hostPhoto: activeLiveAgora.authorPhoto,
            lignee: activeLiveAgora.lignee,
            temple: activeLiveAgora.temple,
            title: activeLiveAgora.caption,
            channelName: activeLiveAgora.songName,
          }}
          onClose={() => setActiveLiveAgora(null)}
        />
      )}
    </div>
  );
};
