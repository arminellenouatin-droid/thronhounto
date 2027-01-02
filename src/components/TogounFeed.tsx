"use client";

import React, { useState, useEffect, useRef } from "react";
import { EnvolAfricaAd, EnvolAfricaAdCard } from "./EnvolAfricaAdCard";
import { openPaywallModal } from "./SubscriptionPaywallModal";
import {
  Heart,
  MessageCircle,
  Share2,
  Image as ImageIcon,
  Send,
  MoreHorizontal,
  Globe,
  Lock,
  Users,
  Eye,
  BarChart2,
  MapPin,
  Palette,
  Flag,
  CheckCircle2,
  ThumbsUp,
  X,
  Play,
  Bookmark,
  Plus,
  Video,
  Radio,
  UserPlus,
  UserCheck,
  Search,
  Calendar,
  Repeat2,
  BadgeCheck,
  LayoutGrid,
  Compass,
  Clock,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Volume2,
  VolumeX,
  ArrowUp,
} from "lucide-react";
import { uploadFileToR2 } from "@/lib/uploadClient";
import { resolveUserPhoto } from "@/lib/avatar";
import { UploadProgressBar } from "./UploadProgressBar";
import { SocialShareModal } from "./SocialShareModal";
import { VoiceGuideButton } from "./VoiceGuideButton";

export type TogounAudience = "public" | "abonnes" | "lignee" | "grade_hounnon" | "moi";
export type ReactionType = "like" | "love" | "solidarity" | "wow";

export interface CommentItem {
  id: string;
  authorNom: string;
  authorGrade: string;
  authorPhoto: string;
  text: string;
  timestamp: string;
  likes: number;
  likedByMe?: boolean;
  replies?: CommentItem[];
}

export interface TogounPost {
  id: string;
  authorNom: string;
  authorGrade: string;
  authorPhoto: string;
  lignee: string;
  temple?: string;
  verified?: boolean;
  timestamp: string;
  audience: TogounAudience;
  content: string;
  quote?: string;
  hashtags?: string[];
  bgGradient?: string;
  images?: string[];
  videoUrl?: string;
  videoPoster?: string;
  isLive?: boolean;
  liveViewers?: number;
  poll?: {
    question: string;
    options: { text: string; votes: number }[];
    totalVotes: number;
    userVotedIndex?: number;
  };
  location?: string;
  reactions: Record<ReactionType, number>;
  userReaction?: ReactionType;
  comments: CommentItem[];
  sharesCount: number;
  viewsCount: number;
  repostedFrom?: string;
}

export interface StoryItem {
  id: string;
  authorNom: string;
  authorPhoto: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  caption?: string;
  timestamp: string;
  isViewed?: boolean;
}

export interface CommunityPage {
  id: string;
  name: string;
  category: string;
  description: string;
  followers: number;
  coverUrl: string;
  followed: boolean;
}

export interface CommunityGroup {
  id: string;
  name: string;
  privacy: "Public" | "Privé";
  description: string;
  members: number;
  joined: boolean;
}

export interface CommunityActivity {
  id: string;
  title: string;
  date: string;
  location: string;
  organizer: string;
  description: string;
  participants: number;
  attending: boolean;
}

const BRAND_GRADIENTS = [
  "from-[#0A1628] via-[#1E3A8A] to-[#2563EB]",
  "from-[#090A0F] via-[#0A1628] to-[#1E40AF]",
  "from-[#1E40AF] to-[#0A1628]",
  "from-[#0F172A] via-[#1E293B] to-[#090A0F]",
];

const REACTIONS_MAP: Record<ReactionType, { label: string; symbol: string }> = {
  like: { label: "J'aime", symbol: "👍" },
  love: { label: "Respect", symbol: "💙" },
  solidarity: { label: "Solidaire", symbol: "🤝" },
  wow: { label: "Admirable", symbol: "👏" },
};

interface TogounAutoPlayVideoProps {
  src: string;
  poster?: string;
  postId?: string;
  viewsCount?: number;
  onViewIncrement?: (newCount: number) => void;
}

const formatVideoTime = (seconds: number): string => {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
};

const TogounAutoPlayVideo: React.FC<TogounAutoPlayVideoProps> = ({
  src,
  poster,
  postId,
  viewsCount = 1,
  onViewIncrement,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const viewRecordedRef = useRef(false);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          el.play().catch(() => {
            el.muted = true;
            setIsMuted(true);
            el.play().catch(() => {});
          });
          if (!viewRecordedRef.current && postId) {
            viewRecordedRef.current = true;
            fetch("/api/posts", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ postId }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((d) => {
                if (d?.success && typeof d.viewsCount === "number") {
                  onViewIncrement?.(d.viewsCount);
                }
              })
              .catch(() => {});
          }
        } else {
          el.pause();
        }
      },
      { threshold: [0, 0.55, 0.8] }
    );

    observer.observe(el);
    return () => {
      observer.disconnect();
      el.pause();
    };
  }, [src, postId]);

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    const nextMuted = !isMuted;
    el.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted) {
      el.play().catch(() => {});
    }
  };

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="relative bg-black">
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        muted={isMuted}
        loop
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        className="w-full max-h-[540px] bg-black object-contain"
      />
      <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2 pointer-events-none">
        <span className="px-2.5 py-1 rounded-full bg-black/75 text-white text-[11px] font-mono font-bold border border-white/15 backdrop-blur-sm">
          {formatVideoTime(currentTime)} / {formatVideoTime(duration)}
        </span>
        <span className="px-2.5 py-1 rounded-full bg-black/75 text-white text-[11px] font-semibold border border-white/15 backdrop-blur-sm inline-flex items-center gap-1">
          <Eye className="w-3 h-3 text-blue-400" />
          <span>{viewsCount}</span>
        </span>
      </div>
      <button
        type="button"
        onClick={toggleMute}
        aria-label={isMuted ? "Activer le son" : "Couper le son"}
        className="absolute bottom-3 right-3 z-20 p-2 rounded-full bg-black/70 hover:bg-black text-white border border-white/20 backdrop-blur-sm transition-colors cursor-pointer"
      >
        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>
      <div className="absolute bottom-0 inset-x-0 h-1 bg-white/20">
        <div className="h-full bg-blue-500 transition-all duration-150" style={{ width: `${progressPct}%` }} />
      </div>
    </div>
  );
};

interface TogounFeedProps {
  onOpenVideoImmersion?: (videoId?: string) => void;
  onLaunchLive?: () => void;
  currentUser?: {
    id?: string;
    nom: string;
    prenom: string;
    grade: string;
    lignee: string;
    temple?: string;
    photoUrl?: string;
  } | null;
  onOpenLogin?: () => void;
  onOpenRegister?: () => void;
  externalSearch?: string;
  openFavoritesSignal?: number;
  controlledSubTab?: "fil" | "pages" | "groupes" | "activites" | "favoris";
  onSubTabChange?: (tab: "fil" | "pages" | "groupes" | "activites" | "favoris") => void;
}

export const TogounFeed: React.FC<TogounFeedProps> = ({
  onOpenVideoImmersion,
  onLaunchLive,
  currentUser,
  onOpenLogin,
  onOpenRegister,
  externalSearch = "",
  openFavoritesSignal = 0,
  controlledSubTab,
  onSubTabChange,
}) => {
  const [internalSubTab, setInternalSubTab] = useState<"fil" | "pages" | "groupes" | "activites" | "favoris">("fil");
  const activeSubTab = controlledSubTab ?? internalSubTab;
  const setActiveSubTab = (tab: "fil" | "pages" | "groupes" | "activites" | "favoris") => {
    setInternalSubTab(tab);
    onSubTabChange?.(tab);
  };
  const [feedFilter, setFeedFilter] = useState<"tout" | "videos_lives" | "lignee">("tout");
  const [localSearch, setLocalSearch] = useState("");
  const [showLocalSearch, setShowLocalSearch] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  useEffect(() => {
    if (openFavoritesSignal > 0) {
      setActiveSubTab("favoris");
    }
  }, [openFavoritesSignal]);

  // État pagination (scroll infini) et mise à jour automatique en direct
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [nextPostsOffset, setNextPostsOffset] = useState(0);
  const [isLoadingMorePosts, setIsLoadingMorePosts] = useState(false);
  const [pendingNewPosts, setPendingNewPosts] = useState<TogounPost[]>([]);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

  const mapDbRowToPost = (row: any): TogounPost => ({
    id: String(row.id),
    authorNom: row.author_nom || "Membre Thron",
    authorGrade: row.author_grade || "Membre",
    authorPhoto: resolveUserPhoto(row.author_photo, row.author_sexe || "homme"),
    lignee: row.lignee || "Communauté Thron",
    verified: true,
    timestamp: row.created_at
      ? new Date(row.created_at).toLocaleDateString("fr-FR", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Récent",
    audience: (row.audience as TogounAudience) || "public",
    content: row.content || "",
    location: row.location || undefined,
    bgGradient: row.bg_gradient || undefined,
    images: row.image_url ? [row.image_url] : undefined,
    videoUrl: row.video_url || undefined,
    reactions: { like: 0, love: 0, solidarity: 0, wow: 0 },
    comments: [],
    sharesCount: 0,
    viewsCount: Number(row.views_count || 1),
  });

  // Chargement initial + mise à jour automatique toutes les 20s et au retour sur l'onglet
  useEffect(() => {
    let active = true;

    const fetchLatestPosts = async (isBackgroundPoll: boolean) => {
      try {
        const res = await fetch("/api/posts?limit=15&offset=0", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.success || !Array.isArray(data.posts)) return;
        const dbPosts = data.posts.map(mapDbRowToPost);

        if (!isBackgroundPoll) {
          setPosts(dbPosts);
          setHasMorePosts(Boolean(data.hasMore));
          setNextPostsOffset(typeof data.nextOffset === "number" ? data.nextOffset : dbPosts.length);
        } else {
          setPosts((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const trulyNew = dbPosts.filter((p: TogounPost) => !existingIds.has(p.id));
            if (trulyNew.length === 0) return prev;
            // Style LinkedIn : afficher la pilule « ↑ X nouvelles publications » en haut du fil
            setPendingNewPosts((oldPending) => {
              const pendingIds = new Set(oldPending.map((p) => p.id));
              const dedup = trulyNew.filter((p: TogounPost) => !pendingIds.has(p.id));
              return [...dedup, ...oldPending];
            });
            return prev;
          });
        }
      } catch {
        // Silencieux en cas de perte réseau passagère
      }
    };

    fetchLatestPosts(false);

    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchLatestPosts(true);
      }
    }, 20000);

    const onFocus = () => fetchLatestPosts(true);
    window.addEventListener("focus", onFocus);

    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [currentUser?.id]);

  // Chargement progressif (scroll infini) de la page suivante de publications
  const loadMorePosts = async () => {
    if (isLoadingMorePosts || !hasMorePosts) return;
    setIsLoadingMorePosts(true);
    try {
      const res = await fetch(`/api/posts?limit=15&offset=${nextPostsOffset}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.success || !Array.isArray(data.posts)) return;
      const more = data.posts.map(mapDbRowToPost);
      setPosts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        return [...prev, ...more.filter((p: TogounPost) => !existingIds.has(p.id))];
      });
      setHasMorePosts(Boolean(data.hasMore));
      setNextPostsOffset(typeof data.nextOffset === "number" ? data.nextOffset : nextPostsOffset + more.length);
    } catch {
      // Ignore
    } finally {
      setIsLoadingMorePosts(false);
    }
  };

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || !hasMorePosts) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMorePosts();
        }
      },
      { rootMargin: "320px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMorePosts, isLoadingMorePosts, nextPostsOffset]);

  const effectiveSearch = (externalSearch || localSearch).trim().toLowerCase();

  // Chargement des stories persistées dans Neon PostgreSQL + rafraîchissement automatique
  useEffect(() => {
    let active = true;
    const fetchStories = () => {
      fetch("/api/stories", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active || !data?.success || !Array.isArray(data.stories)) return;
          const dbStories: StoryItem[] = data.stories.map((row: any) => ({
            id: String(row.id),
            authorNom: row.author_nom || "Membre Thron",
            authorPhoto: resolveUserPhoto(row.author_photo, row.author_sexe || "homme"),
            mediaUrl: row.media_url,
            mediaType: row.media_type === "video" ? "video" : "image",
            caption: row.caption || "",
            timestamp: row.created_at
              ? new Date(row.created_at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
              : "Récent",
            isViewed: false,
          }));
          setStories(dbStories);
        })
        .catch(() => {});
    };

    fetchStories();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchStories();
      }
    }, 120000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  // Temples réels chargés depuis Neon (/api/temples) + membres par grade (/api/genealogy) pour les carrousels orchestrés
  const [rawSuggestedTemples, setRawSuggestedTemples] = useState<
    {
      id: string;
      nom: string;
      responsable: string;
      responsableUserId?: string;
      gradeResponsable?: string;
      ligneeNom?: string;
      courantNom?: string;
      ville: string;
      photo: string;
    }[]
  >([]);
  const [rawGradeMembers, setRawGradeMembers] = useState<
    { id: string; nom: string; grade: string; affiliation?: string; lignee: string; temple: string; photo: string }[]
  >([]);
  const [followedTempleIds, setFollowedTempleIds] = useState<Set<string>>(new Set());
  const [envolAds, setEnvolAds] = useState<EnvolAfricaAd[]>([]);
  const [boostedShowcase, setBoostedShowcase] = useState<
    { id: string; source: "thronhi" | "nouyin"; title: string; subtitle: string; imageUrl?: string; videoUrl?: string; priceLabel: string; href: string }[]
  >([]);

  useEffect(() => {
    fetch("/api/ads/envol?placement=togoun", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.ads)) setEnvolAds(data.ads);
      })
      .catch(() => {});

    Promise.all([
      fetch("/api/marketplace", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/nouyin", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([mData, nData]) => {
      const items: { id: string; source: "thronhi" | "nouyin"; title: string; subtitle: string; imageUrl?: string; videoUrl?: string; priceLabel: string; href: string }[] = [];
      if (mData?.success && Array.isArray(mData.products)) {
        mData.products
          .filter((p: any) => p.isBoosted)
          .forEach((p: any) => {
            items.push({
              id: `thronhi-${p.id}`,
              source: "thronhi",
              title: p.titre,
              subtitle: p.vendeurNom || "Thronhi",
              imageUrl: p.imageUrl,
              priceLabel: `${Number(p.prixFCFA || 0).toLocaleString("fr-FR")} F CFA`,
              href: "/?tab=thronhi",
            });
          });
      }
      if (nData?.success && Array.isArray(nData.medias)) {
        nData.medias
          .filter((m: any) => m.isBoosted)
          .forEach((m: any) => {
            items.push({
              id: `nouyin-${m.id}`,
              source: "nouyin",
              title: m.titre,
              subtitle: m.intervenant || "Nouyin thronton",
              imageUrl: m.imageUrl,
              videoUrl: m.type === "video" ? m.mediaUrl : undefined,
              priceLabel: m.type === "video" ? "Vidéo Nouyin" : "Audio MP3 Nouyin",
              href: "/?tab=nouyin",
            });
          });
      }
      setBoostedShowcase(items);
    });
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/temples", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success || !Array.isArray(data.temples)) return;
        setRawSuggestedTemples(
          data.temples.map((t: any) => ({
            id: String(t.id),
            nom: t.nom,
            responsable: t.responsable_nom || "Responsable",
            responsableUserId: t.responsable_user_id ? String(t.responsable_user_id) : undefined,
            gradeResponsable: t.grade_responsable || "Hounnon",
            ligneeNom: t.lignee_nom || "Lignée Mantinkpon ò",
            courantNom: t.courant_nom || "Thron Kpéto Déka Alafia",
            ville: [t.commune, t.pays].filter(Boolean).join(", "),
            photo: resolveUserPhoto(t.responsable_photo, t.responsable_sexe || "homme"),
          }))
        );
      })
      .catch(() => {});

    fetch("/api/genealogy", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success || !Array.isArray(data.nodes)) return;
        setRawGradeMembers(
          data.nodes.map((n: any) => ({
            id: String(n.id),
            nom: n.nomComplet || `${n.prenom || ""} ${n.nom || ""}`.trim(),
            grade: n.grade || "Hounvi",
            affiliation: n.affiliation || "",
            lignee: n.lignee || "Lignée Mantinkpon ò",
            temple: n.temple || "Communauté Thron",
            photo: resolveUserPhoto(n.photoUrl, n.sexe || "homme"),
          }))
        );
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Hydrater automatiquement les Pages officielles de chaque Temple + les Groupes synchronisés avec la messagerie Atinsa
  const [publishAsPageId, setPublishAsPageId] = useState<string>("self");

  useEffect(() => {
    if (rawSuggestedTemples.length === 0) return;
    const templePages: CommunityPage[] = rawSuggestedTemples.map((t) => ({
      id: `page-temple-${t.id}`,
      name: t.nom,
      category: `Temple Officiel • ${t.ville || "Communauté Thron"}`,
      description: `Page officielle du ${t.nom}, dirigé par ${t.responsable}.`,
      followers: 1,
      followed: false,
      coverUrl: t.photo,
    }));
    setPages((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const missing = templePages.filter((tp) => !existingIds.has(tp.id));
      return missing.length > 0 ? [...missing, ...prev] : prev;
    });
  }, [rawSuggestedTemples]);

  useEffect(() => {
    let active = true;
    fetch("/api/messages", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success || !Array.isArray(data.groups)) return;
        const dbGroups: CommunityGroup[] = data.groups.map((g: any) => ({
          id: String(g.id),
          name: g.name,
          privacy: g.privacy === "Privé" ? "Privé" : "Public",
          description: g.description || (g.privacy === "Public" ? "Groupe public synchronisé avec Atinsa" : "Groupe privé réservé aux membres"),
          members: Number(g.membersCount || 1),
          joined: Boolean(g.isMember),
        }));
        setGroups(dbGroups);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  // Helper pour ne JAMAIS suggérer à l'utilisateur son propre compte ou son propre temple
  const isCurrentUserMatch = (candidateName?: string, candidateUserId?: string, candidateTempleName?: string) => {
    if (!currentUser) return false;
    if (candidateUserId && currentUser.id && String(candidateUserId) === String(currentUser.id)) {
      return true;
    }
    const myNom = (currentUser.nom || "").trim().toLowerCase();
    const myFull = `${currentUser.prenom || ""} ${currentUser.nom || ""}`.trim().toLowerCase();
    const myTemple = (currentUser.temple || "").trim().toLowerCase();
    const targetName = (candidateName || "").trim().toLowerCase();
    const targetTemple = (candidateTempleName || "").trim().toLowerCase();

    if (myFull && targetName && (targetName === myFull || targetName.includes(myFull))) return true;
    if (myNom.length >= 4 && targetName && targetName.includes(myNom)) return true;
    if (myTemple && targetTemple && (targetTemple === myTemple || targetTemple.includes(myTemple) || myTemple.includes(targetTemple))) {
      return true;
    }
    return false;
  };

  // Pages de temple gérées par l'utilisateur connecté (pour publier en tant que Page ou Compte)
  const myManagedTemplePages = rawSuggestedTemples.filter((t) =>
    isCurrentUserMatch(t.responsable, t.responsableUserId, t.nom)
  );

  const suggestedTemples = rawSuggestedTemples.filter(
    (t) => !isCurrentUserMatch(t.responsable, t.responsableUserId, t.nom)
  );

  // Lignées distinctes à suivre (extraites des temples réels)
  const suggestedLignees = (() => {
    const map = new Map<string, { id: string; nom: string; courant: string; templesCount: number; photo: string }>();
    for (const t of rawSuggestedTemples) {
      const nom = (t.ligneeNom || "Lignée Mantinkpon ò").trim();
      const key = nom.toLowerCase();
      const existing = map.get(key);
      if (existing) {
        existing.templesCount += 1;
      } else {
        map.set(key, {
          id: `lignee-${key.replace(/[^a-z0-9]/g, "-")}`,
          nom,
          courant: t.courantNom || "Thron Kpéto Déka Alafia",
          templesCount: 1,
          photo: t.photo,
        });
      }
    }
    return Array.from(map.values());
  })();

  // Carrousels découpés par grade (Hounvi, Hounnons, Hounnongans & Dignitaires, Tassinons & Hounnonsis)
  const gradeDiscoveryCarousels = (() => {
    const norm = (s?: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const eligible = rawGradeMembers.filter(
      (m) => m.nom && !isCurrentUserMatch(m.nom, m.id)
    );

    const hounviList = eligible.filter((m) => {
      const g = norm(m.grade);
      return g.includes("hounvi") || g.includes("atinkindouvi") || g.includes("kpindjigan") || g.includes("hounondalidji");
    });
    const hounnonList = eligible.filter((m) => {
      const g = norm(m.grade);
      return g === "hounnon";
    });
    const dignitairesList = eligible.filter((m) => {
      const g = norm(m.grade);
      return g.includes("hounnongan") || g.includes("togbe");
    });
    const femmesInitieesList = eligible.filter((m) => {
      const g = norm(m.grade);
      const a = norm(m.affiliation);
      return g.includes("tassinon") || g.includes("hounonsi") || g.includes("hounnonsi") || g.includes("confonon") || g.includes("gbefa") || a === "assi";
    });

    const buckets: {
      key: string;
      title: string;
      badge: string;
      items: { id: string; nom: string; grade: string; sub: string; photo: string }[];
    }[] = [
      {
        key: "grade-hounvi",
        title: "Hounvi que tu peux connaître",
        badge: "Fidèles & Initiés",
        items: hounviList.map((m) => ({ id: m.id, nom: m.nom, grade: m.grade, sub: m.temple, photo: m.photo })),
      },
      {
        key: "grade-hounnon",
        title: "Hounnons que tu peux connaître",
        badge: "Chefs de Temple",
        items: hounnonList.map((m) => ({ id: m.id, nom: m.nom, grade: m.grade, sub: m.temple, photo: m.photo })),
      },
      {
        key: "grade-dignitaires",
        title: "Hounnongans & Dignitaires à suivre",
        badge: "Hauts Grades",
        items: dignitairesList.map((m) => ({ id: m.id, nom: m.nom, grade: m.grade, sub: m.lignee, photo: m.photo })),
      },
      {
        key: "grade-femmes",
        title: "Tassinons & Hounnonsis à découvrir",
        badge: "Dignitaires & Épouses",
        items: femmesInitieesList.map((m) => ({ id: m.id, nom: m.nom, grade: m.grade, sub: m.temple, photo: m.photo })),
      },
    ];

    return buckets.filter((b) => b.items.length > 0);
  })();

  // Orchestration complète des carrousels intermédiaires (un différent toutes les 5 à 6 publications)
  const orchestratedFeedCarousels = (() => {
    const slots: (
      | { kind: "lignees" }
      | { kind: "temples" }
      | { kind: "grade"; bucketIndex: number }
      | { kind: "reels" }
      | { kind: "boosted" }
    )[] = [];

    if (suggestedLignees.length > 0) slots.push({ kind: "lignees" });
    if (gradeDiscoveryCarousels[0]) slots.push({ kind: "grade", bucketIndex: 0 });
    if (suggestedTemples.length > 0) slots.push({ kind: "temples" });
    if (gradeDiscoveryCarousels[1]) slots.push({ kind: "grade", bucketIndex: 1 });
    slots.push({ kind: "reels" });
    if (gradeDiscoveryCarousels[2]) slots.push({ kind: "grade", bucketIndex: 2 });
    if (boostedShowcase.length > 0) slots.push({ kind: "boosted" });
    if (gradeDiscoveryCarousels[3]) slots.push({ kind: "grade", bucketIndex: 3 });

    return slots;
  })();

  // Personnes suggérées construites depuis les responsables réels (sans doublons et sans soi-même)
  const suggestedPeople = (() => {
    const seen = new Set<string>();
    const list: { id: string; nom: string; grade: string; photo: string }[] = [];
    for (const t of rawSuggestedTemples) {
      if (isCurrentUserMatch(t.responsable, t.responsableUserId, t.nom)) continue;
      const key = t.responsable.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: `ppl-${t.id}`,
        nom: t.responsable,
        grade: t.ville || t.nom,
        photo: t.photo,
      });
    }
    return list;
  })();

  const toggleFollowTemple = (templeId: string, templeNom: string) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setFollowedTempleIds((prev) => {
      const next = new Set(prev);
      if (next.has(templeId)) {
        next.delete(templeId);
        showToast(`Vous ne suivez plus ${templeNom}.`);
      } else {
        next.add(templeId);
        showToast(`Vous suivez désormais ${templeNom}.`);
      }
      return next;
    });
  };

  // ==========================================================================
  // 1. STORIES
  // ==========================================================================
  const [stories, setStories] = useState<StoryItem[]>([]);

  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [storyProgress, setStoryProgress] = useState(0);
  const [storyReplyText, setStoryReplyText] = useState("");
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingPostContent, setEditingPostContent] = useState("");
  const [atinsaSharePost, setAtinsaSharePost] = useState<TogounPost | null>(null);
  const [atinsaConvsForShare, setAtinsaConvsForShare] = useState<{ id: string; name: string }[]>([]);

  const handleSaveEditPost = async (postId: string) => {
    const trimmed = editingPostContent.trim();
    if (!trimmed) return;
    try {
      const res = await fetch("/api/posts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "edit_post", postId, content: trimmed }),
      });
      if (res.ok) {
        setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, content: trimmed } : p)));
        setEditingPostId(null);
        showToast("Publication mise à jour !");
      } else {
        showToast("Impossible de modifier cette publication.");
      }
    } catch {
      showToast("Erreur réseau.");
    }
  };

  const openSharePostToAtinsa = async (post: TogounPost) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setAtinsaSharePost(post);
    try {
      const res = await fetch("/api/messages", { cache: "no-store" });
      if (res.ok) {
        const d = await res.json();
        setAtinsaConvsForShare([
          ...(d.groups || []).map((g: any) => ({ id: g.id, name: g.name })),
          ...(d.contacts || []).map((c: any) => ({ id: c.id, name: c.name })),
        ]);
      }
    } catch {
      // ignore
    }
  };

  const handleSendPostToAtinsaConv = async (convId: string) => {
    if (!atinsaSharePost) return;
    const shareUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/p/${atinsaSharePost.id}`
        : `https://www.thron.site/p/${atinsaSharePost.id}`;
    const text = `📢 Publication Togoun de ${atinsaSharePost.authorNom}\n${atinsaSharePost.content.slice(0, 140)}\n${shareUrl}`;
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "send_message", convId, text }),
    });
    if (res.ok) {
      setAtinsaSharePost(null);
      showToast("Publication envoyée dans la discussion Atinsa !");
    } else {
      showToast("Impossible d'envoyer dans Atinsa.");
    }
  };
  const [showCreateStoryModal, setShowCreateStoryModal] = useState(false);
  const [storyCaption, setStoryCaption] = useState("");
  const [storyMediaUrl, setStoryMediaUrl] = useState("");
  const [storyMediaType, setStoryMediaType] = useState<"image" | "video">("image");
  const [isUploadingStory, setIsUploadingStory] = useState(false);
  const [isPublishingStory, setIsPublishingStory] = useState(false);
  const [storyUploadProgress, setStoryUploadProgress] = useState<number | null>(null);
  const [postUploadProgress, setPostUploadProgress] = useState<number | null>(null);

  useEffect(() => {
    if (activeStoryIndex === null) return;
    setStoryProgress(0);
    const interval = setInterval(() => {
      setStoryProgress((prev) => {
        if (prev >= 100) {
          if (activeStoryIndex < stories.length - 1) {
            setActiveStoryIndex(activeStoryIndex + 1);
            return 0;
          } else {
            setActiveStoryIndex(null);
            return 0;
          }
        }
        return prev + 2;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [activeStoryIndex, stories.length]);

  const handleOpenStory = (idx: number) => {
    setStories((prev) => prev.map((s, i) => (i === idx ? { ...s, isViewed: true } : s)));
    setActiveStoryIndex(idx);
  };

  const handleStoryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVid = file.type.startsWith("video/");
    setStoryMediaType(isVid ? "video" : "image");
    setIsUploadingStory(true);
    setStoryUploadProgress(1);
    try {
      const result = await uploadFileToR2(file, "stories", (pct) => {
        setStoryUploadProgress(pct);
      });
      setStoryMediaUrl(result.fileUrl);
      setStoryUploadProgress(100);
      showToast("Téléversement terminé (100 %) !");
    } catch (err: any) {
      setStoryMediaUrl("");
      setStoryUploadProgress(null);
      showToast(err?.message || "Erreur lors du téléversement du média.");
    } finally {
      setIsUploadingStory(false);
    }
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    if (isUploadingStory || isPublishingStory) return;
    if (!storyMediaUrl) {
      showToast("Veuillez d'abord sélectionner une image ou une vidéo.");
      return;
    }

    setIsPublishingStory(true);
    try {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaUrl: storyMediaUrl,
          mediaType: storyMediaType,
          caption: storyCaption.trim() || "Moment partagé sur Togoun thronton",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || "Impossible d'enregistrer votre Story.");
        return;
      }

      const persistedId = data?.id ? String(data.id) : `st-${Date.now()}`;
      const newStory: StoryItem = {
        id: persistedId,
        authorNom: `${currentUser.prenom} ${currentUser.nom}`,
        authorPhoto: resolveUserPhoto(currentUser.photoUrl, "homme"),
        mediaUrl: storyMediaUrl,
        mediaType: storyMediaType,
        caption: storyCaption.trim() || "Moment partagé sur Togoun thronton",
        timestamp: "À l'instant",
        isViewed: false,
      };
      setStories((prev) => {
        const filtered = prev.filter((s) => s.id !== persistedId && s.mediaUrl !== storyMediaUrl);
        return [newStory, ...filtered];
      });
      setShowCreateStoryModal(false);
      setStoryCaption("");
      setStoryMediaUrl("");
      setStoryUploadProgress(null);
      showToast("Votre Story a été publiée et enregistrée !");
    } catch {
      showToast("Erreur réseau lors de la publication de la Story.");
    } finally {
      setIsPublishingStory(false);
    }
  };

  // ==========================================================================
  // 2. PUBLICATIONS DU FIL (DESIGN YALOLA + OUTILS FACEBOOK)
  // ==========================================================================
  const [posts, setPosts] = useState<TogounPost[]>([]);

  // États d'interaction sur le fil
  const [savedPostIds, setSavedPostIds] = useState<Set<string>>(new Set());
  const [hiddenPostIds, setHiddenPostIds] = useState<Set<string>>(new Set());
  const [followedAuthors, setFollowedAuthors] = useState<Set<string>>(new Set(["Togbé Mintoniu bo tozé"]));
  const [openCommentsPostId, setOpenCommentsPostId] = useState<string | null>(null);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [replyingTo, setReplyingTo] = useState<{ postId: string; commentId: string; authorNom: string } | null>(null);
  const [openReactionPickerId, setOpenReactionPickerId] = useState<string | null>(null);
  const [openMenuPostId, setOpenMenuPostId] = useState<string | null>(null);
  const [profilePreviewAuthor, setProfilePreviewAuthor] = useState<{
    nom: string;
    grade: string;
    photo: string;
    lignee: string;
    temple?: string;
  } | null>(null);

  // Partage
  const [shareModalData, setShareModalData] = useState<{ isOpen: boolean; title: string; postId?: string }>({
    isOpen: false,
    title: "",
  });

  // Compositeur de publication
  const [postText, setPostText] = useState("");
  const [postAudience, setPostAudience] = useState<TogounAudience>("public");
  const [postBg, setPostBg] = useState<string | null>(null);
  const [showBgPicker, setShowBgPicker] = useState(false);
  const [postLocation, setPostLocation] = useState("");
  const [showLocationInput, setShowLocationInput] = useState(false);
  const [postMediaUrl, setPostMediaUrl] = useState<string>("");
  const [postMediaType, setPostMediaType] = useState<"image" | "video" | null>(null);
  const [showPollCreator, setShowPollCreator] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOpt1, setPollOpt1] = useState("");
  const [pollOpt2, setPollOpt2] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // ==========================================================================
  // 3. PAGES, GROUPES & ACTIVITÉS (OUTILS RÉSEAU SOCIAL COMPLETS)
  // ==========================================================================
  const [pages, setPages] = useState<CommunityPage[]>([]);
  const [showCreatePageModal, setShowCreatePageModal] = useState(false);
  const [newPageName, setNewPageName] = useState("");
  const [newPageCat, setNewPageCat] = useState("Temple & Lignée");
  const [newPageDesc, setNewPageDesc] = useState("");

  const [groups, setGroups] = useState<CommunityGroup[]>([]);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupPrivacy, setNewGroupPrivacy] = useState<"Public" | "Privé">("Public");
  const [newGroupDesc, setNewGroupDesc] = useState("");

  const [activities, setActivities] = useState<CommunityActivity[]>([]);
  const [showCreateActivityModal, setShowCreateActivityModal] = useState(false);
  const [newActTitle, setNewActTitle] = useState("");
  const [newActDate, setNewActDate] = useState("");
  const [newActLoc, setNewActLoc] = useState("");
  const [newActDesc, setNewActDesc] = useState("");

  // Écoute des raccourcis du menu « + » dans la 2e ligne d'en-tête mobile
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onTogounAction = (e: Event) => {
      const action = (e as CustomEvent<{ action?: string }>).detail?.action;
      if (!action) return;
      if (!currentUser) {
        onOpenLogin?.();
        return;
      }
      if (action === "live") {
        if (onLaunchLive) onLaunchLive();
        else onOpenVideoImmersion?.("post-live-now");
      } else if (action === "create_page") {
        setShowCreatePageModal(true);
      } else if (action === "create_group") {
        setShowCreateGroupModal(true);
      } else if (action === "create_activity") {
        setShowCreateActivityModal(true);
      }
    };
    window.addEventListener("thron:togoun-action", onTogounAction);
    return () => window.removeEventListener("thron:togoun-action", onTogounAction);
  }, [currentUser, onLaunchLive, onOpenLogin, onOpenVideoImmersion]);

  // ==========================================================================
  // HANDLERS RÉSEAU SOCIAL
  // ==========================================================================
  const [isUploadingPostMedia, setIsUploadingPostMedia] = useState(false);
  const [isPublishingPost, setIsPublishingPost] = useState(false);

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVid = file.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|m4v|3gp)$/i.test(file.name);
    const maxBytes = isVid ? 500 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast(isVid ? "Vidéo trop volumineuse (max 500 Mo)." : "Image trop volumineuse (max 10 Mo).");
      e.target.value = "";
      return;
    }
    setPostMediaType(isVid ? "video" : "image");
    setPostBg(null);
    setIsUploadingPostMedia(true);
    setPostUploadProgress(1);
    try {
      const { fileUrl } = await uploadFileToR2(file, "medias", (pct) => {
        setPostUploadProgress(pct);
      });
      setPostMediaUrl(fileUrl);
      setPostUploadProgress(100);
      showToast("Téléversement terminé (100 %) !");
    } catch (err: any) {
      setPostMediaUrl("");
      setPostMediaType(null);
      setPostUploadProgress(null);
      showToast(err?.message || "Erreur lors du téléversement vers R2.");
    } finally {
      setIsUploadingPostMedia(false);
      e.target.value = "";
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    if (isUploadingPostMedia) {
      showToast("Veuillez attendre la fin du téléversement (100 %) avant de publier.");
      return;
    }
    if (!postText.trim() && !postMediaUrl && !showPollCreator) {
      showToast("Ajoutez un texte, une image ou une vidéo avant de publier.");
      return;
    }

    setIsPublishingPost(true);
    const extractedTags = Array.from(
      new Set((postText.match(/#[a-zA-Z0-9À-ÿ_]+/g) || []).map((t) => t.slice(1)))
    );

    const selectedTemplePage =
      publishAsPageId !== "self"
        ? myManagedTemplePages.find((t) => t.id === publishAsPageId) || null
        : null;

    const tempId = `post-${Date.now()}`;
    const newPost: TogounPost = {
      id: tempId,
      authorNom: selectedTemplePage ? selectedTemplePage.nom : `${currentUser.prenom} ${currentUser.nom}`,
      authorGrade: selectedTemplePage ? "Page Officielle de Temple" : currentUser.grade || "Membre",
      authorPhoto: selectedTemplePage
        ? selectedTemplePage.photo
        : resolveUserPhoto(currentUser.photoUrl, "homme"),
      lignee: currentUser.lignee || "Communauté Thron",
      verified: true,
      timestamp: "À l'instant",
      audience: postAudience,
      content: postText.trim(),
      hashtags: extractedTags.length > 0 ? extractedTags : undefined,
      bgGradient: !postMediaUrl && !showPollCreator ? postBg || undefined : undefined,
      images: postMediaType === "image" && postMediaUrl ? [postMediaUrl] : undefined,
      videoUrl: postMediaType === "video" && postMediaUrl ? postMediaUrl : undefined,
      location: postLocation.trim() || undefined,
      poll:
        showPollCreator && pollQuestion.trim() && pollOpt1.trim() && pollOpt2.trim()
          ? {
              question: pollQuestion.trim(),
              options: [
                { text: pollOpt1.trim(), votes: 0 },
                { text: pollOpt2.trim(), votes: 0 },
              ],
              totalVotes: 0,
            }
          : undefined,
      reactions: { like: 0, love: 0, solidarity: 0, wow: 0 },
      comments: [],
      sharesCount: 0,
      viewsCount: 1,
    };

    try {
      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: newPost.content,
          audience: newPost.audience,
          location: newPost.location,
          bgGradient: newPost.bgGradient,
          imageUrl: newPost.images?.[0],
          videoUrl: newPost.videoUrl,
          asPageName: selectedTemplePage?.nom,
          asPagePhoto: selectedTemplePage?.photo,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        if (res.status === 402 || res.status === 403) {
          openPaywallModal({
            code: data?.code,
            message: data?.error || "Un abonnement est requis pour finaliser cette publication.",
          });
        } else {
          showToast(data?.error || "Impossible d'enregistrer la publication. Réessayez.");
        }
        setIsPublishingPost(false);
        return;
      }

      const persistedPost: TogounPost = {
        ...newPost,
        id: data?.id ? String(data.id) : tempId,
      };
      setPosts((prev) => [persistedPost, ...prev]);

      setPostText("");
      setPostBg(null);
      setPostMediaUrl("");
      setPostMediaType(null);
      setPostUploadProgress(null);
      setPostLocation("");
      setShowLocationInput(false);
      setShowPollCreator(false);
      setPollQuestion("");
      setPollOpt1("");
      setPollOpt2("");
      setActiveSubTab("fil");
      setFeedFilter("tout");
      showToast("Publication mise en ligne sur Togoun thronton !");
    } catch {
      showToast("Erreur réseau lors de la publication. Vérifiez votre connexion.");
    } finally {
      setIsPublishingPost(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!confirm("Supprimer définitivement cette publication ?")) return;
    try {
      const res = await fetch(`/api/posts?id=${encodeURIComponent(postId)}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || "Impossible de supprimer cette publication.");
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setOpenMenuPostId(null);
      showToast("Publication supprimée.");
    } catch {
      showToast("Erreur réseau lors de la suppression.");
    }
  };

  const handleReact = (postId: string, type: ReactionType) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        const nextReactions = { ...p.reactions };
        if (p.userReaction === type) {
          nextReactions[type] = Math.max(0, nextReactions[type] - 1);
          return { ...p, reactions: nextReactions, userReaction: undefined };
        }
        if (p.userReaction) {
          nextReactions[p.userReaction] = Math.max(0, nextReactions[p.userReaction] - 1);
        }
        nextReactions[type] = (nextReactions[type] || 0) + 1;
        return { ...p, reactions: nextReactions, userReaction: type };
      })
    );
    setOpenReactionPickerId(null);
  };

  const handleVotePoll = (postId: string, optionIdx: number) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId || !p.poll || p.poll.userVotedIndex !== undefined) return p;
        const nextOpts = p.poll.options.map((o, idx) =>
          idx === optionIdx ? { ...o, votes: o.votes + 1 } : o
        );
        return {
          ...p,
          poll: {
            ...p.poll,
            options: nextOpts,
            totalVotes: p.poll.totalVotes + 1,
            userVotedIndex: optionIdx,
          },
        };
      })
    );
    showToast("Votre vote a été enregistré.");
  };

  const handleAddComment = (postId: string) => {
    const text = (commentInputs[postId] || "").trim();
    if (!text) return;
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }

    const newComment: CommentItem = {
      id: `cm-${Date.now()}`,
      authorNom: `${currentUser.prenom} ${currentUser.nom}`,
      authorGrade: currentUser.grade || "Membre",
      authorPhoto: currentUser.photoUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&auto=format&fit=crop&q=80",
      text,
      timestamp: "À l'instant",
      likes: 0,
      replies: [],
    };

    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        if (replyingTo && replyingTo.postId === postId) {
          return {
            ...p,
            comments: p.comments.map((c) =>
              c.id === replyingTo.commentId
                ? { ...c, replies: [...(c.replies || []), newComment] }
                : c
            ),
          };
        }
        return { ...p, comments: [...p.comments, newComment] };
      })
    );

    setCommentInputs((prev) => ({ ...prev, [postId]: "" }));
    setReplyingTo(null);
  };

  const handleLikeComment = (postId: string, commentId: string) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        return {
          ...p,
          comments: p.comments.map((c) =>
            c.id === commentId
              ? { ...c, likedByMe: !c.likedByMe, likes: c.likes + (c.likedByMe ? -1 : 1) }
              : c
          ),
        };
      })
    );
  };

  const handleRepost = (post: TogounPost) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    const repost: TogounPost = {
      ...post,
      id: `repost-${Date.now()}`,
      authorNom: `${currentUser.prenom} ${currentUser.nom}`,
      authorGrade: currentUser.grade || "Membre",
      authorPhoto: currentUser.photoUrl || post.authorPhoto,
      timestamp: "À l'instant",
      repostedFrom: post.authorNom,
      reactions: { like: 0, love: 0, solidarity: 0, wow: 0 },
      userReaction: undefined,
      comments: [],
      sharesCount: 0,
      viewsCount: 1,
    };
    setPosts((prev) => [
      repost,
      ...prev.map((p) => (p.id === post.id ? { ...p, sharesCount: p.sharesCount + 1 } : p)),
    ]);
    showToast(`Publication de ${post.authorNom} repartagée dans votre fil.`);
  };

  const toggleSavePost = (postId: string) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setSavedPostIds((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) {
        next.delete(postId);
        showToast("Retiré des favoris.");
      } else {
        next.add(postId);
        showToast("Enregistré dans vos favoris.");
      }
      return next;
    });
  };

  const toggleFollowAuthor = (authorNom: string) => {
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    setFollowedAuthors((prev) => {
      const next = new Set(prev);
      if (next.has(authorNom)) {
        next.delete(authorNom);
        showToast(`Vous ne suivez plus ${authorNom}.`);
      } else {
        next.add(authorNom);
        showToast(`Vous suivez désormais ${authorNom}.`);
      }
      return next;
    });
  };

  const handleCreatePage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    const created: CommunityPage = {
      id: `pg-${Date.now()}`,
      name: newPageName.trim(),
      category: newPageCat,
      description: newPageDesc.trim(),
      followers: 1,
      coverUrl: "https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?w=800&auto=format&fit=crop&q=80",
      followed: true,
    };
    setPages((prev) => [created, ...prev]);
    setShowCreatePageModal(false);
    setNewPageName("");
    setNewPageDesc("");
    showToast(`La page « ${created.name} » a été créée.`);
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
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
      const created: CommunityGroup = {
        id: data?.convId || `grp-${Date.now()}`,
        name: newGroupName.trim(),
        privacy: newGroupPrivacy,
        description: newGroupDesc.trim(),
        members: 1,
        joined: true,
      };
      setGroups((prev) => [created, ...prev]);
      setShowCreateGroupModal(false);
      setNewGroupName("");
      setNewGroupDesc("");
      showToast(
        newGroupPrivacy === "Public"
          ? `Groupe Public « ${created.name} » créé et synchronisé avec la messagerie Atinsa !`
          : `Groupe Privé « ${created.name} » créé dans Togoun et Atinsa !`
      );
    } catch {
      showToast("Erreur réseau lors de la création du groupe.");
    }
  };

  const handleCreateActivity = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenLogin?.();
      return;
    }
    const created: CommunityActivity = {
      id: `act-${Date.now()}`,
      title: newActTitle.trim(),
      date: newActDate.trim(),
      location: newActLoc.trim(),
      organizer: `${currentUser.prenom} ${currentUser.nom}`,
      description: newActDesc.trim(),
      participants: 1,
      attending: true,
    };
    setActivities((prev) => [created, ...prev]);
    setShowCreateActivityModal(false);
    setNewActTitle("");
    setNewActDate("");
    setNewActLoc("");
    setNewActDesc("");
    showToast(`Activité « ${created.title} » publiée.`);
  };

  // Filtrage du fil
  const visiblePosts = posts.filter((p) => {
    if (hiddenPostIds.has(p.id)) return false;
    if (activeSubTab === "favoris" && !savedPostIds.has(p.id)) return false;
    if (activeSubTab === "fil") {
      if (feedFilter === "videos_lives" && !p.videoUrl && !p.isLive) return false;
      if (feedFilter === "lignee" && currentUser && p.lignee !== currentUser.lignee) return false;
    }
    if (effectiveSearch) {
      const hay = `${p.authorNom} ${p.lignee} ${p.content} ${p.location || ""} ${(p.hashtags || []).join(" ")}`.toLowerCase();
      if (!hay.includes(effectiveSearch)) return false;
    }
    return true;
  });

  const totalReactions = (r: Record<ReactionType, number>) =>
    Object.values(r).reduce((a, b) => a + b, 0);

  return (
    <div className="w-full max-w-[1260px] mx-auto px-3 sm:px-4 py-3 font-sans">
      {/* TOAST DE CONFIRMATION */}
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0A1628] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-xl border border-blue-500/40 flex items-center gap-2 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* GRILLE 3 COLONNES DESKTOP (STYLE ÉPURÉ YALOLA AU CENTRE + OUTILS FACEBOOK LATÉRAUX) */}
      <div className="grid grid-cols-1 xl:grid-cols-[240px_minmax(0,672px)_260px] justify-center gap-6 items-start">
        {/* COLONNE GAUCHE DESKTOP : RACCOURCIS RÉSEAU SOCIAL */}
        <aside className="hidden xl:block sticky top-24 space-y-2">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-1">
            <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Togoun thronton
            </p>
            {[
              { id: "fil" as const, label: "Fil d'actualité", icon: LayoutGrid },
              { id: "pages" as const, label: "Pages & Temples", icon: Compass },
              { id: "groupes" as const, label: "Groupes", icon: Users },
              { id: "activites" as const, label: "Activités & Cultes", icon: Calendar },
              { id: "favoris" as const, label: `Favoris (${savedPostIds.size})`, icon: Bookmark },
            ].map((item) => {
              const Icon = item.icon;
              const active = activeSubTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSubTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0A1628] text-white"
                      : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? "text-blue-400" : "text-slate-500"}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">
            <p className="px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Créer rapidement
            </p>
            <button
              type="button"
              onClick={() => (onLaunchLive ? onLaunchLive() : onOpenVideoImmersion?.("post-live-now"))}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <Radio className="w-4 h-4" />
              <span>Lancer un Direct Live</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreatePageModal(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-blue-600" />
              <span>Créer une Page</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateGroupModal(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-blue-600" />
              <span>Créer un Groupe</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCreateActivityModal(true)}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-semibold transition-colors cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-blue-600" />
              <span>Créer une Activité</span>
            </button>
          </div>
        </aside>

        {/* COLONNE CENTRALE (MAX 672PX — ESTHÉTIQUE YALOLA ÉPURÉE) */}
        <div className="w-full max-w-[672px] mx-auto space-y-4">
          {/* EN-TÊTE TOGOUN THRONTON + ICÔNE RECHERCHE SUR LA MÊME LIGNE */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h1 className="font-serif text-xl sm:text-2xl font-bold text-[#0A1628] tracking-tight truncate">
                  Togoun thronton
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  Réseau social communautaire des lignées, temples et fidèles Thron
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLocalSearch((v) => !v)}
                aria-label="Rechercher sur Togoun thronton"
                title="Rechercher sur Togoun thronton"
                className={`w-11 h-11 flex items-center justify-center rounded-full border transition-colors cursor-pointer flex-shrink-0 ${
                  showLocalSearch || localSearch
                    ? "bg-[#0A1628] text-white border-[#0A1628]"
                    : "bg-slate-100 hover:bg-slate-200 text-[#0A1628] border-slate-200"
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
            </div>

            {showLocalSearch && (
              <div className="relative animate-in fade-in duration-150">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Rechercher sur Togoun thronton..."
                  className="w-full pl-10 pr-9 py-2 rounded-full bg-slate-100 text-xs text-[#090A0F] placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:bg-white border border-transparent focus:border-blue-500"
                />
                {localSearch && (
                  <button
                    type="button"
                    onClick={() => setLocalSearch("")}
                    aria-label="Effacer"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-[#0A1628] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* ================================================================ */}
          {/* ONGLET FIL D'ACTUALITÉ OU FAVORIS                                */}
          {/* ================================================================ */}
          {(activeSubTab === "fil" || activeSubTab === "favoris") && (
            <>
              {/* BANDEAU STORIES (STYLE YALOLA CIRCULAIRE) */}
              {activeSubTab === "fil" && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                  <div className="flex items-center gap-4 overflow-x-auto pb-1">
                    {/* Créer une Story */}
                    <button
                      type="button"
                      onClick={() => (currentUser ? setShowCreateStoryModal(true) : onOpenLogin?.())}
                      className="flex flex-col items-center gap-1.5 flex-shrink-0 group cursor-pointer"
                    >
                      <div className="w-14 h-14 rounded-full bg-slate-100 border-2 border-dashed border-blue-600 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                        <Plus className="w-5 h-5 text-blue-600" />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-700">Votre story</span>
                    </button>

                    {stories.map((story, idx) => (
                      <button
                        key={story.id}
                        type="button"
                        onClick={() => handleOpenStory(idx)}
                        className="flex flex-col items-center gap-1.5 flex-shrink-0 group cursor-pointer"
                      >
                        <div
                          className={`p-0.5 rounded-full ${
                            story.isViewed ? "bg-slate-300" : "bg-blue-600"
                          }`}
                        >
                          <img
                            src={story.authorPhoto}
                            alt={story.authorNom}
                            className="w-13 h-13 w-[52px] h-[52px] rounded-full object-cover border-2 border-white group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <span className="text-[11px] font-medium text-slate-700 max-w-[68px] truncate">
                          {story.authorNom}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* COMPOSITEUR DE PUBLICATION (OU CARTE INVITATION VISITEUR STYLE YALOLA) */}
              {activeSubTab === "fil" && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5">
                  {currentUser ? (
                    <form onSubmit={handlePublishPost} className="space-y-3">
                      <div className="flex items-start gap-3">
                        <img
                          src={currentUser.photoUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&auto=format&fit=crop&q=80"}
                          alt={currentUser.prenom}
                          className="w-10 h-10 rounded-full object-cover border border-slate-200 flex-shrink-0"
                        />
                        <div className="flex-1 space-y-2">
                          <div
                            className={`rounded-2xl transition-all ${
                              postBg
                                ? `bg-gradient-to-br ${postBg} p-5 text-white`
                                : "bg-slate-50 border border-slate-200 p-3"
                            }`}
                          >
                            <textarea
                              id="togoun-composer-input"
                              value={postText}
                              onChange={(e) => setPostText(e.target.value)}
                              rows={postBg ? 3 : 2}
                              placeholder={`Partagez une nouvelle, une pensée ou une annonce, ${currentUser.prenom}...`}
                              className={`w-full bg-transparent resize-none focus:outline-none text-sm leading-relaxed ${
                                postBg
                                  ? "text-white placeholder-white/75 text-center font-semibold"
                                  : "text-[#090A0F] placeholder-slate-400"
                              }`}
                            />
                          </div>

                          {/* Barre de progression réelle du téléversement (0% → 100%) */}
                          <UploadProgressBar
                            progress={postUploadProgress}
                            label={postMediaType === "video" ? "Téléversement de la vidéo" : "Téléversement du média"}
                            className="mt-1"
                          />

                          {/* Aperçu média attaché */}
                          {postMediaUrl && (
                            <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-black">
                              {postMediaType === "video" ? (
                                <video src={postMediaUrl} controls className="w-full max-h-64" />
                              ) : (
                                <img src={postMediaUrl} alt="Aperçu" className="w-full max-h-64 object-contain" />
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setPostMediaUrl("");
                                  setPostMediaType(null);
                                  setPostUploadProgress(null);
                                }}
                                className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-black cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          )}

                          {/* Sélecteur de fond Bleu/Noir */}
                          {showBgPicker && (
                            <div className="flex items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setPostBg(null)}
                                className="w-7 h-7 rounded-lg border border-slate-300 bg-white text-[10px] font-bold text-slate-600 cursor-pointer"
                              >
                                Aa
                              </button>
                              {BRAND_GRADIENTS.map((grad) => (
                                <button
                                  key={grad}
                                  type="button"
                                  onClick={() => setPostBg(grad)}
                                  className={`w-7 h-7 rounded-lg bg-gradient-to-br ${grad} border-2 cursor-pointer ${
                                    postBg === grad ? "border-blue-500 scale-110" : "border-transparent"
                                  }`}
                                />
                              ))}
                            </div>
                          )}

                          {/* Lieu */}
                          {showLocationInput && (
                            <input
                              type="text"
                              value={postLocation}
                              onChange={(e) => setPostLocation(e.target.value)}
                              placeholder="Lieu (ex: Abomey-Calavi, Ouidah, Cotonou...)"
                              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
                            />
                          )}

                          {/* Créateur de sondage */}
                          {showPollCreator && (
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                              <input
                                type="text"
                                value={pollQuestion}
                                onChange={(e) => setPollQuestion(e.target.value)}
                                placeholder="Question du sondage..."
                                className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 focus:outline-none focus:border-blue-600"
                              />
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  type="text"
                                  value={pollOpt1}
                                  onChange={(e) => setPollOpt1(e.target.value)}
                                  placeholder="Option 1"
                                  className="px-3 py-2 rounded-lg bg-white border border-slate-200 focus:outline-none focus:border-blue-600"
                                />
                                <input
                                  type="text"
                                  value={pollOpt2}
                                  onChange={(e) => setPollOpt2(e.target.value)}
                                  placeholder="Option 2"
                                  className="px-3 py-2 rounded-lg bg-white border border-slate-200 focus:outline-none focus:border-blue-600"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/*"
                        onChange={handleFilePick}
                        className="hidden"
                      />

                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <ImageIcon className="w-3.5 h-3.5 text-blue-600" />
                            <span>Photo / Vidéo</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowPollCreator(!showPollCreator)}
                            className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            <BarChart2 className="w-3.5 h-3.5 text-blue-600" />
                            <span>Sondage</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowBgPicker(!showBgPicker)}
                            className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            title="Couleur de fond"
                          >
                            <Palette className="w-3.5 h-3.5 text-blue-600" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowLocationInput(!showLocationInput)}
                            className="px-2.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            title="Ajouter un lieu"
                          >
                            <MapPin className="w-3.5 h-3.5 text-blue-600" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {myManagedTemplePages.length > 0 && (
                            <select
                              value={publishAsPageId}
                              onChange={(e) => setPublishAsPageId(e.target.value)}
                              aria-label="Publier en tant que"
                              className="px-2.5 py-1.5 rounded-full bg-blue-50 text-[#0A1628] text-xs font-bold border border-blue-200 focus:outline-none cursor-pointer max-w-[170px] truncate"
                            >
                              <option value="self">Compte : {currentUser.prenom}</option>
                              {myManagedTemplePages.map((tp) => (
                                <option key={tp.id} value={tp.id}>
                                  Page : {tp.nom}
                                </option>
                              ))}
                            </select>
                          )}
                          <select
                            value={postAudience}
                            onChange={(e) => setPostAudience(e.target.value as TogounAudience)}
                            className="px-2.5 py-1.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold border-0 focus:outline-none cursor-pointer"
                          >
                            <option value="public">Public</option>
                            <option value="abonnes">Abonnés</option>
                            <option value="lignee">Ma Lignée</option>
                            <option value="moi">Moi uniquement</option>
                          </select>
                          <button
                            type="submit"
                            disabled={isUploadingPostMedia || isPublishingPost}
                            className="px-4 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer"
                          >
                            {isUploadingPostMedia
                              ? "Téléversement..."
                              : isPublishingPost
                              ? "Publication..."
                              : "Publier"}
                          </button>
                        </div>
                      </div>
                    </form>
                  ) : (
                    /* CARTE VISITEUR CONVERTISSANTE INSPIRÉE DE YALOLA */
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                          <Globe className="w-3.5 h-3.5 text-blue-600" />
                          <span>Accès libre — Rejoignez la communauté</span>
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          Créez votre compte gratuit en 1 minute pour publier, commenter, participer aux cérémonies et suivre votre lignée.
                        </p>
                      </div>
                      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 flex-shrink-0">
                        <button
                          type="button"
                          onClick={onOpenRegister || onOpenLogin}
                          className="min-h-[44px] px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                        >
                          Créer un compte gratuit
                        </button>
                        <button
                          type="button"
                          onClick={onOpenLogin}
                          className="min-h-[44px] px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-bold whitespace-nowrap transition-colors cursor-pointer"
                        >
                          Connexion
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* FILTRES RAPIDES DU FIL */}
              {activeSubTab === "fil" && (
                <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
                  {[
                    { id: "tout" as const, label: "Tout le fil" },
                    { id: "videos_lives" as const, label: "Vidéos & Directs" },
                    { id: "lignee" as const, label: "Ma lignée" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFeedFilter(f.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        feedFilter === f.id
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}

              {/* LISTE DES PUBLICATIONS (CARTE STYLE YALOLA) + CARROUSELS INTERMÉDIAIRES */}
              {visiblePosts.length === 0 ? (
                <div className="space-y-4">
                  <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
                    <Bookmark className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-[#0A1628]">
                      {activeSubTab === "favoris"
                        ? "Aucune publication enregistrée pour le moment."
                        : "Aucune publication pour le moment. Soyez le premier à publier !"}
                    </p>
                  </div>

                  {/* Carrousel Lignées à suivre */}
                  {suggestedLignees.length > 0 && (
                    <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-extrabold text-[#0A1628] flex items-center gap-1.5">
                          <Flag className="w-4 h-4 text-blue-600" /> Lignées à suivre
                        </h3>
                        <a href="/?tab=lignee" className="text-xs font-bold text-blue-600 hover:underline">
                          Voir tout
                        </a>
                      </div>
                      <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                        {suggestedLignees.map((lig) => {
                          const isFollowed = followedTempleIds.has(lig.id);
                          return (
                            <div
                              key={lig.id}
                              className="min-w-[220px] max-w-[220px] snap-start rounded-2xl border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2.5"
                            >
                              <div className="flex items-center gap-2.5">
                                <img src={lig.photo} alt={lig.nom} className="w-10 h-10 rounded-xl object-cover border border-blue-500/40 flex-shrink-0" />
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-[#0A1628] line-clamp-1">{lig.nom}</p>
                                  <p className="text-[10px] text-blue-700 font-semibold truncate">{lig.courant}</p>
                                </div>
                              </div>
                              <p className="text-[11px] text-slate-600">{lig.templesCount} temple(s) rattaché(s)</p>
                              <button
                                type="button"
                                onClick={() => toggleFollowTemple(lig.id, lig.nom)}
                                className={`w-full py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                  isFollowed ? "bg-slate-200 text-[#0A1628]" : "bg-blue-600 hover:bg-blue-700 text-white"
                                }`}
                              >
                                {isFollowed ? "Suivie ✓" : "Suivre la lignée"}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}

                  {/* Carrousel Temples que tu peux connaître */}
                  <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-[#0A1628] flex items-center gap-1.5">
                        <Flag className="w-4 h-4 text-blue-600" /> Temples que tu peux connaître
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {suggestedTemples.length} inscrits
                      </span>
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                      {suggestedTemples.map((t) => {
                        const isFollowed = followedTempleIds.has(t.id);
                        return (
                          <div
                            key={t.id}
                            className="min-w-[210px] max-w-[210px] snap-start rounded-2xl border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2.5"
                          >
                            <div className="flex items-center gap-2.5">
                              <img
                                src={t.photo}
                                alt={t.nom}
                                className="w-10 h-10 rounded-xl object-cover border border-blue-500/40 flex-shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#0A1628] line-clamp-1">{t.nom}</p>
                                <p className="text-[10px] text-slate-500 truncate">{t.ville}</p>
                              </div>
                            </div>
                            <p className="text-[11px] text-slate-600 truncate">{t.responsable}</p>
                            <button
                              type="button"
                              onClick={() => toggleFollowTemple(t.id, t.nom)}
                              className={`w-full py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                isFollowed
                                  ? "bg-slate-200 text-[#0A1628]"
                                  : "bg-blue-600 hover:bg-blue-700 text-white"
                              }`}
                            >
                              {isFollowed ? "Suivi ✓" : "Suivre le temple"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Carrousel Personnes que vous pouvez connaître */}
                  <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold text-[#0A1628] flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-blue-600" /> Personnes que vous pouvez connaître
                      </h3>
                      <span className="text-[11px] font-semibold text-slate-500">Lignée Mantinkpon ò</span>
                    </div>
                    <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                      {suggestedPeople.map((p) => {
                        const isFollowed = followedAuthors.has(p.nom);
                        return (
                          <div
                            key={p.id}
                            className="min-w-[185px] max-w-[185px] snap-start rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between"
                          >
                            <div className="h-28 bg-[#0A1628] overflow-hidden">
                              <img src={p.photo} alt={p.nom} className="w-full h-full object-cover" />
                            </div>
                            <div className="p-3 space-y-2">
                              <div>
                                <p className="text-xs font-bold text-[#0A1628] line-clamp-1">{p.nom}</p>
                                <p className="text-[10px] text-slate-500 line-clamp-1">{p.grade}</p>
                              </div>
                              <button
                                type="button"
                                onClick={() => toggleFollowAuthor(p.nom)}
                                className={`w-full py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                  isFollowed
                                    ? "bg-slate-100 text-[#0A1628]"
                                    : "bg-blue-600 hover:bg-blue-700 text-white"
                                }`}
                              >
                                {isFollowed ? "Suivi ✓" : "Ajouter / Suivre"}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  {/* Carrousel Reels / Tognon & Produits boostés Thronhi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="bg-[#0A1628] text-white rounded-2xl p-4 border border-blue-500/30 flex flex-col justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                          Tognon • Reels Vidéo
                        </span>
                        <h4 className="text-sm font-bold mt-0.5">Fil vidéo vertical & Directs</h4>
                        <p className="text-[11px] text-slate-300 mt-1">
                          Publiez une vidéo dans le fil pour la retrouver automatiquement dans le carrousel Reels et sur Tognon.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenVideoImmersion?.()}
                        className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                      >
                        Ouvrir Tognon (Reels)
                      </button>
                    </div>

                    <div className="bg-white rounded-2xl p-4 border border-slate-200 flex flex-col justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                          Thronhi • Produits Boostés
                        </span>
                        <h4 className="text-sm font-bold text-[#0A1628] mt-0.5">Vitrine des produits boostés</h4>
                        <p className="text-[11px] text-slate-500 mt-1">
                          Les produits boostés publiés sur la Marketplace Thronhi apparaissent ici en carrousel dans le fil social.
                        </p>
                      </div>
                      <a
                        href="/?tab=thronhi"
                        className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-bold text-center transition-colors"
                      >
                        Ouvrir la Marketplace Thronhi
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Pilule temps réel style LinkedIn : nouvelles publications disponibles */}
                  {pendingNewPosts.length > 0 && (
                    <div className="sticky top-[116px] xl:top-20 z-30 flex justify-center pointer-events-none">
                      <button
                        type="button"
                        onClick={() => {
                          setPosts((prev) => {
                            const ids = new Set(prev.map((p) => p.id));
                            return [...pendingNewPosts.filter((p) => !ids.has(p.id)), ...prev];
                          });
                          setPendingNewPosts([]);
                          if (typeof window !== "undefined") {
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }
                        }}
                        className="pointer-events-auto px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xl border border-white/20 flex items-center gap-1.5 cursor-pointer animate-fade-in"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                        <span>
                          {pendingNewPosts.length} nouvelle{pendingNewPosts.length > 1 ? "s" : ""} publication{pendingNewPosts.length > 1 ? "s" : ""}
                        </span>
                      </button>
                    </div>
                  )}
                  {visiblePosts.map((post, postIndex) => {
                    const reactionTotal = totalReactions(post.reactions);
                    const isSaved = savedPostIds.has(post.id);
                    const isFollowing = followedAuthors.has(post.authorNom);
                    const commentsOpen = openCommentsPostId === post.id;

                    return (
                      <React.Fragment key={post.id}>
                      <article
                        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle space-y-3"
                      >
                        {post.repostedFrom && (
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 pb-1 border-b border-slate-100">
                            <Repeat2 className="w-3.5 h-3.5 text-blue-600" />
                            <span>Repartagé depuis {post.repostedFrom}</span>
                          </div>
                        )}

                        {/* EN-TÊTE AUTEUR (ANATOMIE YALOLA) */}
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <button
                              type="button"
                              onClick={() =>
                                setProfilePreviewAuthor({
                                  nom: post.authorNom,
                                  grade: post.authorGrade,
                                  photo: post.authorPhoto,
                                  lignee: post.lignee,
                                  temple: post.temple,
                                })
                              }
                              className="flex-shrink-0 cursor-pointer"
                            >
                              <img
                                src={post.authorPhoto}
                                alt={post.authorNom}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200"
                              />
                            </button>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setProfilePreviewAuthor({
                                      nom: post.authorNom,
                                      grade: post.authorGrade,
                                      photo: post.authorPhoto,
                                      lignee: post.lignee,
                                      temple: post.temple,
                                    })
                                  }
                                  className="font-semibold text-sm text-[#090A0F] hover:text-blue-600 truncate cursor-pointer"
                                >
                                  {post.authorNom}
                                </button>
                                {post.verified && (
                                  <BadgeCheck className="w-4 h-4 text-blue-600 flex-shrink-0" />
                                )}
                                {!isCurrentUserMatch(post.authorNom) && (
                                  <button
                                    type="button"
                                    onClick={() => toggleFollowAuthor(post.authorNom)}
                                    className="text-[11px] font-semibold text-blue-600 hover:underline ml-1 cursor-pointer"
                                  >
                                    {isFollowing ? "Suivi" : "• Suivre"}
                                  </button>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                <span>{post.lignee}</span>
                                <span>•</span>
                                <span>{post.timestamp}</span>
                                {post.location && (
                                  <>
                                    <span>•</span>
                                    <span className="truncate">{post.location}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* PARTAGER + MENU CONTEXTUEL */}
                          <div className="flex items-center gap-1.5 flex-shrink-0 relative">
                            <button
                              type="button"
                              onClick={() =>
                                setShareModalData({
                                  isOpen: true,
                                  title: `${post.authorNom} — ${post.content.slice(0, 70)}`,
                                  postId: post.id,
                                })
                              }
                              className="px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              Partager
                            </button>
                            <button
                              type="button"
                              onClick={() => setOpenMenuPostId(openMenuPostId === post.id ? null : post.id)}
                              className="p-1.5 rounded-full text-slate-400 hover:text-[#0A1628] hover:bg-slate-100 cursor-pointer"
                              aria-label="Plus d'options"
                            >
                              <MoreHorizontal className="w-4 h-4" />
                            </button>

                            {openMenuPostId === post.id && (
                              <div className="absolute right-0 top-9 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-30 text-xs">
                                {currentUser && isCurrentUserMatch(post.authorNom) && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingPostId(post.id);
                                        setEditingPostContent(post.content || "");
                                        setOpenMenuPostId(null);
                                      }}
                                      className="w-full px-3.5 py-2 text-left text-[#0A1628] hover:bg-slate-100 font-bold flex items-center gap-2 cursor-pointer"
                                    >
                                      <MoreHorizontal className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Modifier la publication</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePost(post.id)}
                                      className="w-full px-3.5 py-2 text-left text-slate-900 hover:bg-slate-100 font-bold flex items-center gap-2 cursor-pointer border-b border-slate-100"
                                    >
                                      <Trash2 className="w-3.5 h-3.5 text-blue-600" />
                                      <span>Supprimer la publication</span>
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuPostId(null);
                                    openSharePostToAtinsa(post);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-blue-50 flex items-center gap-2 text-blue-700 font-bold cursor-pointer"
                                >
                                  <Send className="w-3.5 h-3.5 text-blue-600" />
                                  <span>Envoyer dans Atinsa</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    toggleSavePost(post.id);
                                    setOpenMenuPostId(null);
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 cursor-pointer"
                                >
                                  <Bookmark className="w-3.5 h-3.5 text-blue-600" />
                                  <span>{isSaved ? "Retirer des favoris" : "Enregistrer"}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHiddenPostIds((prev) => new Set(prev).add(post.id));
                                    setOpenMenuPostId(null);
                                    showToast("Publication masquée de votre fil.");
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Masquer cette publication</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuPostId(null);
                                    showToast("Signalement transmis à la modération.");
                                  }}
                                  className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 cursor-pointer"
                                >
                                  <Flag className="w-3.5 h-3.5 text-slate-500" />
                                  <span>Signaler</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* CORPS DE LA PUBLICATION (AVEC ÉDITION INLINE POUR L'AUTEUR) */}
                        {editingPostId === post.id ? (
                          <div className="space-y-2 p-3 rounded-xl bg-slate-50 border border-blue-200">
                            <textarea
                              value={editingPostContent}
                              onChange={(e) => setEditingPostContent(e.target.value)}
                              rows={3}
                              className="w-full p-2.5 rounded-xl bg-white border border-slate-200 text-sm text-[#090A0F] focus:outline-none focus:border-blue-600"
                            />
                            <div className="flex items-center justify-end gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => setEditingPostId(null)}
                                className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 font-bold cursor-pointer"
                              >
                                Annuler
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveEditPost(post.id)}
                                className="px-3.5 py-1.5 rounded-lg bg-blue-600 text-white font-bold cursor-pointer"
                              >
                                Enregistrer
                              </button>
                            </div>
                          </div>
                        ) : post.bgGradient ? (
                          <div
                            className={`rounded-2xl bg-gradient-to-br ${post.bgGradient} p-7 text-center text-white font-serif text-lg font-bold leading-relaxed`}
                          >
                            {post.content}
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {post.content && (
                              <p className="text-[15px] sm:text-base text-[#090A0F] leading-relaxed break-words">
                                {post.content}
                              </p>
                            )}
                            {post.quote && (
                              <blockquote className="border-l-[3px] border-blue-600 pl-3.5 py-0.5 text-sm italic text-slate-600">
                                « {post.quote} »
                              </blockquote>
                            )}
                          </div>
                        )}

                        {/* HASHTAGS */}
                        {post.hashtags && post.hashtags.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {post.hashtags.map((tag) => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => setLocalSearch(tag)}
                                className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100 transition-colors cursor-pointer"
                              >
                                #{tag}
                              </button>
                            ))}
                          </div>
                        )}

                        {/* MÉDIA PHOTO (CADRAGE YALOLA SANS RECADRAGE BRUTAL) */}
                        {post.images && post.images.length > 0 && (
                          <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-[#090A0F]">
                            <img
                              src={post.images[0]}
                              alt={post.authorNom}
                              className="w-full max-h-[520px] object-cover md:object-contain mx-auto"
                            />
                          </div>
                        )}

                        {/* MÉDIA VIDÉO / DIRECT LIVE — Cliquer ouvre directement sur Tognon (?tab=tognon) */}
                        {post.videoUrl && (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => onOpenVideoImmersion?.(post.id)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onOpenVideoImmersion?.(post.id);
                              }
                            }}
                            className="group relative rounded-2xl overflow-hidden bg-black border border-slate-200 cursor-pointer"
                          >
                            {post.isLive && (
                              <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
                                <span className="px-2.5 py-1 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center gap-1.5">
                                  <Radio className="w-3 h-3" /> EN DIRECT
                                </span>
                                <span className="px-2.5 py-1 rounded-full bg-black/75 text-white text-[11px] font-semibold flex items-center gap-1">
                                  <Eye className="w-3 h-3" /> {post.liveViewers || 0}
                                </span>
                              </div>
                            )}
                            <TogounAutoPlayVideo
                              src={post.videoUrl}
                              poster={post.videoPoster}
                              postId={post.id}
                              viewsCount={post.viewsCount}
                              onViewIncrement={(nextCount) =>
                                setPosts((prev) =>
                                  prev.map((p) => (p.id === post.id ? { ...p, viewsCount: nextCount } : p))
                                )
                              }
                            />
                          </div>
                        )}

                        {/* SONDAGE INTERACTIF */}
                        {post.poll && (
                          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                            <p className="text-sm font-bold text-[#0A1628]">{post.poll.question}</p>
                            <div className="space-y-2">
                              {post.poll.options.map((opt, idx) => {
                                const pct =
                                  post.poll!.totalVotes > 0
                                    ? Math.round((opt.votes / post.poll!.totalVotes) * 100)
                                    : 0;
                                const voted = post.poll!.userVotedIndex !== undefined;
                                const isChoice = post.poll!.userVotedIndex === idx;
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    disabled={voted}
                                    onClick={() => handleVotePoll(post.id, idx)}
                                    className={`w-full relative overflow-hidden text-left px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                                      isChoice
                                        ? "border-blue-600 bg-blue-50 text-[#0A1628]"
                                        : "border-slate-200 bg-white hover:border-blue-400 text-slate-700"
                                    } ${voted ? "cursor-default" : "cursor-pointer"}`}
                                  >
                                    {voted && (
                                      <div
                                        className="absolute inset-y-0 left-0 bg-blue-600/10"
                                        style={{ width: `${pct}%` }}
                                      />
                                    )}
                                    <div className="relative flex items-center justify-between gap-2">
                                      <span>{opt.text}</span>
                                      {voted && <span className="font-bold text-blue-700">{pct}%</span>}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {post.poll.totalVotes} vote(s) enregistré(s)
                            </p>
                          </div>
                        )}

                        {/* COMPTEURS RÉACTIONS & COMMENTAIRES */}
                        <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                          <div className="flex items-center gap-2">
                            {reactionTotal > 0 && (
                              <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                                <span className="inline-flex -space-x-1">
                                  <span className="w-5 h-5 rounded-full bg-blue-50 border border-white flex items-center justify-center text-[11px]">
                                    👍
                                  </span>
                                  <span className="w-5 h-5 rounded-full bg-blue-50 border border-white flex items-center justify-center text-[11px]">
                                    💙
                                  </span>
                                </span>
                                <span>{reactionTotal}</span>
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenCommentsPostId(commentsOpen ? null : post.id)
                              }
                              className="hover:underline cursor-pointer"
                            >
                              {post.comments.length} commentaire(s)
                            </button>
                            <span>{post.sharesCount} partage(s)</span>
                            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                              <Eye className="w-3.5 h-3.5 text-blue-600" />
                              <span>{post.viewsCount} vue{post.viewsCount > 1 ? "s" : ""}</span>
                            </span>
                          </div>
                        </div>

                        {/* BARRE D'ACTIONS 5 COLONNES (STYLE YALOLA / FACEBOOK) */}
                        <div className="pt-2.5 border-t border-slate-100 grid grid-cols-4 sm:grid-cols-5 gap-1 text-xs font-semibold relative">
                          {/* Réagir */}
                          <div className="relative">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenReactionPickerId(
                                  openReactionPickerId === post.id ? null : post.id
                                )
                              }
                              className={`w-full py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                post.userReaction
                                  ? "text-blue-600 bg-blue-50"
                                  : "text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              <ThumbsUp className="w-4 h-4" />
                              <span>
                                {post.userReaction
                                  ? REACTIONS_MAP[post.userReaction].label
                                  : "J'aime"}
                              </span>
                            </button>

                            {openReactionPickerId === post.id && (
                              <div className="absolute bottom-11 left-0 z-30 bg-white border border-slate-200 rounded-full shadow-xl px-2 py-1.5 flex items-center gap-1">
                                {(Object.keys(REACTIONS_MAP) as ReactionType[]).map((rKey) => (
                                  <button
                                    key={rKey}
                                    type="button"
                                    onClick={() => handleReact(post.id, rKey)}
                                    className="px-2 py-1 rounded-full hover:bg-slate-100 text-xs flex items-center gap-1 cursor-pointer"
                                    title={REACTIONS_MAP[rKey].label}
                                  >
                                    <span>{REACTIONS_MAP[rKey].symbol}</span>
                                    <span className="text-[11px] font-semibold text-slate-700 hidden sm:inline">
                                      {REACTIONS_MAP[rKey].label}
                                    </span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Commenter */}
                          <button
                            type="button"
                            onClick={() =>
                              setOpenCommentsPostId(commentsOpen ? null : post.id)
                            }
                            className="py-2 rounded-xl text-slate-600 hover:bg-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <MessageCircle className="w-4 h-4" />
                            <span>Commenter</span>
                          </button>

                          {/* Repartager */}
                          <button
                            type="button"
                            onClick={() => handleRepost(post)}
                            className="py-2 rounded-xl text-slate-600 hover:bg-slate-100 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Repeat2 className="w-4 h-4" />
                            <span className="hidden sm:inline">Repartager</span>
                          </button>

                          {/* Favori */}
                          <button
                            type="button"
                            onClick={() => toggleSavePost(post.id)}
                            className={`py-2 rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              isSaved
                                ? "text-blue-600 bg-blue-50"
                                : "text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            <Bookmark className={`w-4 h-4 ${isSaved ? "fill-current" : ""}`} />
                            <span className="hidden sm:inline">
                              {isSaved ? "Enregistré" : "Favori"}
                            </span>
                          </button>

                          {/* Partager (desktop) */}
                          <button
                            type="button"
                            onClick={() =>
                              setShareModalData({
                                isOpen: true,
                                title: `${post.authorNom} — ${post.content.slice(0, 70)}`,
                                postId: post.id,
                              })
                            }
                            className="hidden sm:flex py-2 rounded-xl text-slate-600 hover:bg-slate-100 items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Share2 className="w-4 h-4" />
                            <span>Partager</span>
                          </button>
                        </div>

                        {/* ZONE COMMENTAIRES INLINE (BULLES DOUCES YALOLA) */}
                        {commentsOpen && (
                          <div className="pt-3 border-t border-slate-100 space-y-3">
                            {post.comments.map((cm) => (
                              <div key={cm.id} className="space-y-2">
                                <div className="flex items-start gap-2.5">
                                  <img
                                    src={cm.authorPhoto}
                                    alt={cm.authorNom}
                                    className="w-8 h-8 rounded-full object-cover flex-shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="bg-slate-100 rounded-2xl px-3.5 py-2.5">
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-xs text-[#090A0F]">
                                          {cm.authorNom}
                                        </span>
                                        <span className="text-[10px] text-slate-500">{cm.timestamp}</span>
                                      </div>
                                      <p className="text-xs text-slate-800 mt-0.5 leading-relaxed">
                                        {cm.text}
                                      </p>
                                    </div>
                                    <div className="flex items-center gap-4 pl-3 mt-1 text-[11px] font-semibold text-slate-500">
                                      <button
                                        type="button"
                                        onClick={() => handleLikeComment(post.id, cm.id)}
                                        className={`hover:underline cursor-pointer ${
                                          cm.likedByMe ? "text-blue-600" : ""
                                        }`}
                                      >
                                        J&apos;aime {cm.likes > 0 ? `(${cm.likes})` : ""}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setReplyingTo({
                                            postId: post.id,
                                            commentId: cm.id,
                                            authorNom: cm.authorNom,
                                          })
                                        }
                                        className="hover:underline cursor-pointer"
                                      >
                                        Répondre
                                      </button>
                                    </div>

                                    {/* Réponses */}
                                    {cm.replies && cm.replies.length > 0 && (
                                      <div className="mt-2 pl-3 space-y-2 border-l-2 border-slate-200">
                                        {cm.replies.map((rep) => (
                                          <div key={rep.id} className="bg-slate-50 rounded-xl px-3 py-2 text-xs">
                                            <span className="font-bold text-[#090A0F]">{rep.authorNom}</span>{" "}
                                            <span className="text-slate-700">{rep.text}</span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            ))}

                            {/* Champ ajout commentaire */}
                            {currentUser ? (
                              <div className="space-y-1.5">
                                {replyingTo && replyingTo.postId === post.id && (
                                  <div className="flex items-center justify-between text-[11px] text-blue-700 bg-blue-50 px-3 py-1 rounded-lg">
                                    <span>Réponse à {replyingTo.authorNom}</span>
                                    <button
                                      type="button"
                                      onClick={() => setReplyingTo(null)}
                                      className="font-bold cursor-pointer"
                                    >
                                      Annuler
                                    </button>
                                  </div>
                                )}
                                <form
                                  onSubmit={(e) => {
                                    e.preventDefault();
                                    handleAddComment(post.id);
                                  }}
                                  className="flex items-center gap-2"
                                >
                                  <input
                                    type="text"
                                    value={commentInputs[post.id] || ""}
                                    onChange={(e) =>
                                      setCommentInputs((prev) => ({
                                        ...prev,
                                        [post.id]: e.target.value,
                                      }))
                                    }
                                    placeholder="Écrire un commentaire..."
                                    className="flex-1 px-3.5 py-2 rounded-full bg-slate-100 text-xs text-[#090A0F] focus:outline-none focus:bg-white focus:ring-2 focus:ring-blue-600/30 border border-transparent focus:border-blue-500"
                                  />
                                  <button
                                    type="submit"
                                    disabled={!(commentInputs[post.id] || "").trim()}
                                    className="p-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-40 cursor-pointer"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </button>
                                </form>
                              </div>
                            ) : (
                              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                                <span className="text-slate-600 flex items-center gap-1.5">
                                  <Lock className="w-3.5 h-3.5 text-blue-600" />
                                  Connectez-vous pour commenter
                                </span>
                                <button
                                  type="button"
                                  onClick={onOpenLogin}
                                  className="px-3 py-1 rounded-full bg-blue-600 text-white font-bold cursor-pointer"
                                >
                                  Connexion
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </article>

                      {/* DIFFUSION PUBLICITAIRE RÉGIE ENVOL AFRICA ADS (STYLE GOOGLE ADSENSE) */}
                      {envolAds.length > 0 && (postIndex + 1) % 4 === 0 && (
                        <EnvolAfricaAdCard
                          ad={envolAds[Math.floor((postIndex + 1) / 4 - 1) % envolAds.length]}
                          variant="togoun"
                        />
                      )}

                      {/* CARROUSELS INTERMÉDIAIRES ORCHESTRÉS PAR GRADE, LIGNÉE & TEMPLE TOUTES LES 6 PUBLICATIONS */}
                      {(() => {
                        const isCarouselSlot = (postIndex + 1) % 6 === 0;
                        const isShortFeedEnd = visiblePosts.length < 6 && postIndex === visiblePosts.length - 1;
                        if (!isCarouselSlot && !isShortFeedEnd) return null;
                        if (orchestratedFeedCarousels.length === 0) return null;

                        const slotIndex = isCarouselSlot
                          ? Math.floor((postIndex + 1) / 6 - 1) % orchestratedFeedCarousels.length
                          : 0;
                        const slot = orchestratedFeedCarousels[slotIndex];
                        if (!slot) return null;

                        if (slot.kind === "lignees") {
                          return (
                            <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <h3 className="text-sm font-extrabold text-[#0A1628] flex items-center gap-1.5">
                                  <Flag className="w-4 h-4 text-blue-600" /> Lignées à suivre
                                </h3>
                                <a href="/?tab=lignee" className="text-xs font-bold text-blue-600 hover:underline">
                                  Voir tout
                                </a>
                              </div>
                              <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                                {suggestedLignees.map((lig) => {
                                  const isFollowed = followedTempleIds.has(lig.id);
                                  return (
                                    <div
                                      key={lig.id}
                                      className="min-w-[220px] max-w-[220px] snap-start rounded-2xl border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2.5"
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <img
                                          src={lig.photo}
                                          alt={lig.nom}
                                          className="w-10 h-10 rounded-xl object-cover border border-blue-500/40 flex-shrink-0"
                                        />
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-[#0A1628] line-clamp-1">{lig.nom}</p>
                                          <p className="text-[10px] text-blue-700 font-semibold truncate">{lig.courant}</p>
                                        </div>
                                      </div>
                                      <p className="text-[11px] text-slate-600">{lig.templesCount} temple(s) rattaché(s)</p>
                                      <button
                                        type="button"
                                        onClick={() => toggleFollowTemple(lig.id, lig.nom)}
                                        className={`w-full py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                          isFollowed ? "bg-slate-200 text-[#0A1628]" : "bg-blue-600 hover:bg-blue-700 text-white"
                                        }`}
                                      >
                                        {isFollowed ? "Suivie ✓" : "Suivre la lignée"}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          );
                        }

                        if (slot.kind === "temples") {
                          return (
                            <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <h3 className="text-sm font-extrabold text-[#0A1628] flex items-center gap-1.5">
                                  <Flag className="w-4 h-4 text-blue-600" /> Temples que tu peux connaître
                                </h3>
                                <a href="/?tab=lignee" className="text-xs font-bold text-blue-600 hover:underline">
                                  Voir tout
                                </a>
                              </div>
                              <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                                {suggestedTemples.map((t) => {
                                  const isFollowed = followedTempleIds.has(t.id);
                                  return (
                                    <div
                                      key={t.id}
                                      className="min-w-[210px] max-w-[210px] snap-start rounded-2xl border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2.5"
                                    >
                                      <div className="flex items-center gap-2.5">
                                        <img
                                          src={t.photo}
                                          alt={t.nom}
                                          className="w-10 h-10 rounded-xl object-cover border border-blue-500/40 flex-shrink-0"
                                        />
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-[#0A1628] line-clamp-1">{t.nom}</p>
                                          <p className="text-[10px] text-slate-500 truncate">{t.ville}</p>
                                        </div>
                                      </div>
                                      <p className="text-[11px] text-slate-600 truncate">{t.responsable}</p>
                                      <button
                                        type="button"
                                        onClick={() => toggleFollowTemple(t.id, t.nom)}
                                        className={`w-full py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                          isFollowed ? "bg-slate-200 text-[#0A1628]" : "bg-blue-600 hover:bg-blue-700 text-white"
                                        }`}
                                      >
                                        {isFollowed ? "Suivi ✓" : "Suivre le temple"}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          );
                        }

                        if (slot.kind === "grade") {
                          const bucket = gradeDiscoveryCarousels[slot.bucketIndex];
                          if (!bucket || bucket.items.length === 0) return null;
                          return (
                            <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <h3 className="text-sm font-extrabold text-[#0A1628] flex items-center gap-1.5">
                                  <Users className="w-4 h-4 text-blue-600" /> {bucket.title}
                                </h3>
                                <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                                  {bucket.badge}
                                </span>
                              </div>
                              <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                                {bucket.items.map((p) => {
                                  const isFollowed = followedAuthors.has(p.nom);
                                  return (
                                    <div
                                      key={p.id}
                                      className="min-w-[185px] max-w-[185px] snap-start rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between"
                                    >
                                      <div className="h-28 bg-[#0A1628] overflow-hidden">
                                        <img src={p.photo} alt={p.nom} className="w-full h-full object-cover" />
                                      </div>
                                      <div className="p-3 space-y-2">
                                        <div>
                                          <p className="text-xs font-bold text-[#0A1628] line-clamp-1">{p.nom}</p>
                                          <p className="text-[10px] font-semibold text-blue-700 line-clamp-1">{p.grade}</p>
                                          <p className="text-[10px] text-slate-500 line-clamp-1">{p.sub}</p>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => toggleFollowAuthor(p.nom)}
                                          className={`w-full py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                            isFollowed
                                              ? "bg-slate-100 text-[#0A1628]"
                                              : "bg-blue-600 hover:bg-blue-700 text-white"
                                          }`}
                                        >
                                          {isFollowed ? "Suivi ✓" : "Ajouter / Suivre"}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </section>
                          );
                        }

                        if (slot.kind === "reels") {
                          return (
                            <section className="bg-[#0A1628] text-white rounded-2xl border border-blue-500/30 p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                                  <Video className="w-4 h-4 text-blue-400" /> Reels &amp; Vidéos Tognon
                                </h3>
                                <button
                                  type="button"
                                  onClick={() => onOpenVideoImmersion?.()}
                                  className="text-xs font-bold text-blue-300 hover:underline cursor-pointer"
                                >
                                  Ouvrir Tognon
                                </button>
                              </div>
                              {visiblePosts.filter((v) => v.videoUrl).length === 0 ? (
                                <p className="text-xs text-slate-300">
                                  Publiez votre première vidéo pour alimenter le carrousel Reels Tognon.
                                </p>
                              ) : (
                                <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                                  {visiblePosts
                                    .filter((v) => v.videoUrl)
                                    .slice(0, 6)
                                    .map((vid) => (
                                      <button
                                        key={vid.id}
                                        type="button"
                                        onClick={() => onOpenVideoImmersion?.(vid.id)}
                                        className="min-w-[140px] h-52 snap-start rounded-2xl overflow-hidden relative bg-black border border-white/15 text-left cursor-pointer group"
                                      >
                                        <video
                                          src={vid.videoUrl}
                                          muted
                                          playsInline
                                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                                        <span className="absolute bottom-2 left-2 right-2 text-[11px] font-bold text-white line-clamp-2">
                                          {vid.authorNom}
                                        </span>
                                      </button>
                                    ))}
                                </div>
                              )}
                            </section>
                          );
                        }

                        return null;
                      })()}

                      {(((postIndex + 1) % 6 === 0 && orchestratedFeedCarousels[Math.floor((postIndex + 1) / 6 - 1) % Math.max(1, orchestratedFeedCarousels.length)]?.kind === "boosted") ||
                        (boostedShowcase.length > 0 && visiblePosts.length < 6 && postIndex === Math.min(2, visiblePosts.length - 1))) && (
                        <section className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <span className="text-[10px] font-black uppercase tracking-wider text-blue-600">
                                Thronhi &amp; Nouyin • Boostés ★
                              </span>
                              <h3 className="text-sm font-extrabold text-[#0A1628]">
                                Produits &amp; Médias mis en avant
                              </h3>
                            </div>
                            <a
                              href="/?tab=thronhi"
                              className="px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap"
                            >
                              Voir Thronhi
                            </a>
                          </div>
                          {boostedShowcase.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Publiez et boostez vos articles sur Thronhi ou vos médias sur Nouyin pour qu&apos;ils s&apos;affichent ici.
                            </p>
                          ) : (
                            <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                              {boostedShowcase.map((item) => (
                                <a
                                  key={item.id}
                                  href={item.href}
                                  className="min-w-[200px] max-w-[200px] snap-start rounded-2xl border border-slate-200 hover:border-blue-500 bg-slate-50 overflow-hidden flex flex-col justify-between transition-all"
                                >
                                  <div className="relative h-28 bg-[#0A1628] overflow-hidden">
                                    {item.videoUrl && (!item.imageUrl || item.imageUrl.includes("images.unsplash.com")) ? (
                                      <video
                                        src={`${item.videoUrl}#t=0.5`}
                                        muted
                                        playsInline
                                        preload="metadata"
                                        className="w-full h-full object-cover"
                                      />
                                    ) : (
                                      <img
                                        src={item.imageUrl || "https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=600&auto=format&fit=crop&q=80"}
                                        alt={item.title}
                                        className="w-full h-full object-cover"
                                      />
                                    )}
                                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[9px] font-black uppercase">
                                      {item.source === "nouyin" ? "Nouyin ★" : "Thronhi ★"}
                                    </span>
                                  </div>
                                  <div className="p-2.5 space-y-1">
                                    <p className="text-xs font-bold text-[#0A1628] line-clamp-1">{item.title}</p>
                                    <p className="text-[10px] text-slate-500 truncate">{item.subtitle}</p>
                                    <p className="text-xs font-extrabold text-blue-700">{item.priceLabel}</p>
                                  </div>
                                </a>
                              ))}
                            </div>
                          )}
                        </section>
                      )}
                    </React.Fragment>
                    );
                  })}

                  {/* Sentinelle de scroll infini + indicateur de chargement */}
                  <div ref={loadMoreSentinelRef} className="py-4 flex justify-center">
                    {isLoadingMorePosts ? (
                      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                        <span className="w-3.5 h-3.5 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
                        <span>Chargement d&apos;autres publications…</span>
                      </div>
                    ) : hasMorePosts ? (
                      <button
                        type="button"
                        onClick={loadMorePosts}
                        className="px-4 py-2 rounded-full bg-white border border-slate-200 hover:bg-slate-50 text-[#0A1628] text-xs font-bold cursor-pointer"
                      >
                        Charger plus de publications
                      </button>
                    ) : visiblePosts.length > 0 ? (
                      <p className="text-[11px] text-slate-400 font-medium">
                        Vous êtes à jour — les nouvelles publications apparaissent automatiquement.
                      </p>
                    ) : null}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ================================================================ */}
          {/* ONGLET PAGES & TEMPLES                                           */}
          {/* ================================================================ */}
          {activeSubTab === "pages" && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#0A1628]">Pages &amp; Temples</h2>
                  <p className="text-xs text-slate-500">Suivez les pages officielles des lignées ou créez la vôtre.</p>
                </div>
                <button
                  type="button"
                  onClick={() => (currentUser ? setShowCreatePageModal(true) : onOpenLogin?.())}
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Créer une page
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {pages.map((pg) => (
                  <div key={pg.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between">
                    <div>
                      <img src={pg.coverUrl} alt={pg.name} className="w-full h-32 object-cover" />
                      <div className="p-4 space-y-1.5">
                        <span className="text-[11px] font-bold text-blue-600">{pg.category}</span>
                        <h3 className="font-bold text-sm text-[#0A1628]">{pg.name}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{pg.description}</p>
                      </div>
                    </div>
                    <div className="px-4 pb-4 flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">{pg.followers.toLocaleString("fr-FR")} abonnés</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPages((prev) =>
                            prev.map((item) =>
                              item.id === pg.id
                                ? {
                                    ...item,
                                    followed: !item.followed,
                                    followers: item.followers + (item.followed ? -1 : 1),
                                  }
                                : item
                            )
                          )
                        }
                        className={`px-3.5 py-1.5 rounded-full font-bold cursor-pointer ${
                          pg.followed
                            ? "bg-slate-100 text-[#0A1628]"
                            : "bg-blue-600 text-white hover:bg-blue-700"
                        }`}
                      >
                        {pg.followed ? "Suivi" : "Suivre"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* ONGLET GROUPES                                                   */}
          {/* ================================================================ */}
          {activeSubTab === "groupes" && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#0A1628]">Groupes communautaires</h2>
                  <p className="text-xs text-slate-500">Rejoignez des espaces d&apos;échange ou créez votre groupe.</p>
                </div>
                <button
                  type="button"
                  onClick={() => (currentUser ? setShowCreateGroupModal(true) : onOpenLogin?.())}
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Créer un groupe
                </button>
              </div>

              <div className="space-y-3">
                {groups.map((grp) => (
                  <div key={grp.id} className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm text-[#0A1628]">{grp.name}</h3>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                          {grp.privacy}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">{grp.description}</p>
                      <p className="text-[11px] text-slate-500 font-medium">{grp.members.toLocaleString("fr-FR")} membres</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setGroups((prev) =>
                          prev.map((item) =>
                            item.id === grp.id
                              ? {
                                  ...item,
                                  joined: !item.joined,
                                  members: item.members + (item.joined ? -1 : 1),
                                }
                              : item
                          )
                        )
                      }
                      className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                        grp.joined
                          ? "bg-slate-100 text-[#0A1628]"
                          : "bg-blue-600 text-white hover:bg-blue-700"
                      }`}
                    >
                      {grp.joined ? "Membre" : "Rejoindre"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* ONGLET ACTIVITÉS & ÉVÉNEMENTS                                    */}
          {/* ================================================================ */}
          {activeSubTab === "activites" && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-serif text-lg font-bold text-[#0A1628]">Activités &amp; Cérémonies</h2>
                  <p className="text-xs text-slate-500">Participez aux rendez-vous communautaires ou créez une activité.</p>
                </div>
                <button
                  type="button"
                  onClick={() => (currentUser ? setShowCreateActivityModal(true) : onOpenLogin?.())}
                  className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Créer une activité
                </button>
              </div>

              <div className="space-y-3">
                {activities.map((act) => (
                  <div key={act.id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600">
                          <Clock className="w-3.5 h-3.5" /> {act.date}
                        </span>
                        <h3 className="font-bold text-base text-[#0A1628]">{act.title}</h3>
                        <p className="text-xs text-slate-500 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> {act.location} • Organisé par {act.organizer}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setActivities((prev) =>
                            prev.map((item) =>
                              item.id === act.id
                                ? {
                                    ...item,
                                    attending: !item.attending,
                                    participants: item.participants + (item.attending ? -1 : 1),
                                  }
                                : item
                            )
                          )
                        }
                        className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                          act.attending
                            ? "bg-[#0A1628] text-white"
                            : "bg-blue-600 text-white hover:bg-blue-700"
                        }`}
                      >
                        {act.attending ? "Inscrit ✓" : "Je participe"}
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{act.description}</p>
                    <p className="text-[11px] font-semibold text-slate-500">
                      {act.participants} participant(s) confirmé(s)
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* COLONNE DROITE DESKTOP : DIRECTS EN COURS & ACTIVITÉS */}
        <aside className="hidden xl:block sticky top-24 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Directs en cours</h3>
              <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold">LIVE</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="text-xs font-bold text-[#0A1628]">Togbé Mintoniu bo tozé</p>
              <p className="text-[11px] text-slate-600">Cérémonie d&apos;Atinkindoudou • 1 420 spectateurs</p>
              <button
                type="button"
                onClick={() => onOpenVideoImmersion?.("post-live-now")}
                className="w-full py-1.5 rounded-full bg-[#0A1628] hover:bg-blue-600 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Regarder le direct
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Prochaines activités</h3>
            {activities.slice(0, 2).map((act) => (
              <div key={act.id} className="space-y-1 pb-2.5 border-b last:border-b-0 last:pb-0 border-slate-100">
                <p className="text-xs font-bold text-[#0A1628]">{act.title}</p>
                <p className="text-[11px] text-blue-600 font-semibold">{act.date}</p>
                <p className="text-[11px] text-slate-500">{act.location}</p>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setActiveSubTab("activites")}
              className="w-full py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-semibold cursor-pointer"
            >
              Voir toutes les activités
            </button>
          </div>
        </aside>
      </div>

      {/* ==================================================================== */}
      {/* LECTEUR DE STORY PLEIN ÉCRAN                                         */}
      {/* ==================================================================== */}
      {activeStoryIndex !== null && stories[activeStoryIndex] && (
        <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4">
          <div className="relative w-full max-w-sm h-[82vh] bg-[#090A0F] rounded-3xl overflow-hidden border border-white/15 flex flex-col">
            <div className="absolute top-3 inset-x-3 z-20 flex gap-1">
              {stories.map((s, i) => (
                <div key={s.id} className="flex-1 h-1 bg-white/25 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-500 transition-all duration-100"
                    style={{
                      width:
                        i < activeStoryIndex ? "100%" : i === activeStoryIndex ? `${storyProgress}%` : "0%",
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="absolute top-7 inset-x-4 z-20 flex items-center justify-between text-white">
              <div className="flex items-center gap-2">
                <img
                  src={stories[activeStoryIndex].authorPhoto}
                  alt=""
                  className="w-8 h-8 rounded-full object-cover border border-white/40"
                />
                <div>
                  <p className="text-xs font-bold">{stories[activeStoryIndex].authorNom}</p>
                  <p className="text-[10px] text-slate-300">{stories[activeStoryIndex].timestamp}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveStoryIndex(null)}
                className="p-1.5 rounded-full bg-black/50 text-white hover:bg-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 flex items-center justify-center bg-black">
              {stories[activeStoryIndex].mediaType === "video" ? (
                <video
                  src={stories[activeStoryIndex].mediaUrl}
                  autoPlay
                  playsInline
                  controls
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={stories[activeStoryIndex].mediaUrl}
                  alt=""
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {stories[activeStoryIndex].caption && (
              <div className="p-4 bg-gradient-to-t from-black via-black/80 to-transparent text-white text-xs">
                {stories[activeStoryIndex].caption}
              </div>
            )}

            {activeStoryIndex > 0 && (
              <button
                type="button"
                onClick={() => setActiveStoryIndex(activeStoryIndex - 1)}
                className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            {activeStoryIndex < stories.length - 1 && (
              <button
                type="button"
                onClick={() => setActiveStoryIndex(activeStoryIndex + 1)}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 text-white cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
            {/* Réponse rapide Story -> Messagerie Atinsa */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!storyReplyText.trim()) return;
                if (!currentUser) {
                  onOpenLogin?.();
                  return;
                }
                const st = stories[activeStoryIndex];
                const reply = storyReplyText.trim();
                setStoryReplyText("");
                showToast(`Réponse envoyée en privé à ${st?.authorNom || "l'auteur"} dans Atinsa : « ${reply.slice(0, 40)} »`);
              }}
              className="absolute bottom-3 inset-x-3 z-20 flex items-center gap-2"
            >
              <input
                type="text"
                value={storyReplyText}
                onChange={(e) => setStoryReplyText(e.target.value)}
                placeholder="Répondre en privé (Atinsa)..."
                className="flex-1 px-3.5 py-2 rounded-full bg-black/65 border border-white/25 text-xs text-white placeholder-slate-300 focus:outline-none focus:border-blue-400 backdrop-blur-md"
              />
              <button
                type="submit"
                disabled={!storyReplyText.trim()}
                className="p-2 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white cursor-pointer"
                aria-label="Envoyer la réponse"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODALE ENVOYER UNE PUBLICATION TOGOUN DIRECTEMENT DANS ATINSA */}
      {atinsaSharePost && (
        <div
          onClick={() => setAtinsaSharePost(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl p-5 max-w-sm w-full border border-slate-200 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="font-bold text-sm text-[#0A1628]">Envoyer dans Atinsa</h3>
              <button type="button" onClick={() => setAtinsaSharePost(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-1.5">
              {atinsaConvsForShare.length === 0 ? (
                <p className="text-slate-500 text-center py-4">Aucune discussion disponible.</p>
              ) : (
                atinsaConvsForShare.map((cv) => (
                  <button
                    key={cv.id}
                    type="button"
                    onClick={() => handleSendPostToAtinsaConv(cv.id)}
                    className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-bold text-[#0A1628] truncate">{cv.name}</span>
                    <span className="text-[10px] font-bold text-blue-600">Envoyer</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE CRÉER UNE STORY                                               */}
      {/* ==================================================================== */}
      {showCreateStoryModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handlePublishStory}
            className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Créer une Story</h3>
              <button type="button" onClick={() => setShowCreateStoryModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block font-semibold text-slate-700">Photo ou Vidéo depuis votre appareil</label>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleStoryFileChange}
                className="w-full text-xs text-slate-600"
                required
              />
              <UploadProgressBar progress={storyUploadProgress} label="Téléversement de la Story" />
              {storyMediaUrl && !isUploadingStory && (
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-black max-h-48 flex items-center justify-center">
                  {storyMediaType === "video" ? (
                    <video src={storyMediaUrl} controls className="max-h-48 w-full object-contain" />
                  ) : (
                    <img src={storyMediaUrl} alt="Aperçu de votre Story" className="max-h-48 w-full object-contain" />
                  )}
                </div>
              )}
              <label className="block font-semibold text-slate-700">Légende</label>
              <input
                type="text"
                value={storyCaption}
                onChange={(e) => setStoryCaption(e.target.value)}
                placeholder="Ajoutez un message court..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-blue-600"
              />
            </div>
            <button
              type="submit"
              disabled={isUploadingStory || isPublishingStory || !storyMediaUrl}
              className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isUploadingStory
                ? "Chargement du média..."
                : isPublishingStory
                ? "Publication en cours..."
                : "Publier la Story"}
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE CRÉER UNE PAGE                                                */}
      {/* ==================================================================== */}
      {showCreatePageModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreatePage} className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Créer une Page</h3>
              <button type="button" onClick={() => setShowCreatePageModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                value={newPageName}
                onChange={(e) => setNewPageName(e.target.value)}
                placeholder="Nom de la page (ex: Temple Alafia Porto-Novo)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
              <select
                value={newPageCat}
                onChange={(e) => setNewPageCat(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              >
                <option value="Temple & Lignée">Temple &amp; Lignée</option>
                <option value="Musique & Chants">Musique &amp; Chants</option>
                <option value="Association Communautaire">Association Communautaire</option>
                <option value="Artisanat & Commerce">Artisanat &amp; Commerce</option>
              </select>
              <textarea
                value={newPageDesc}
                onChange={(e) => setNewPageDesc(e.target.value)}
                rows={3}
                placeholder="Description de la page..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
              Créer la Page
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE CRÉER UN GROUPE                                               */}
      {/* ==================================================================== */}
      {showCreateGroupModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreateGroup} className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Créer un Groupe</h3>
              <button type="button" onClick={() => setShowCreateGroupModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Nom du groupe"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
              <select
                value={newGroupPrivacy}
                onChange={(e) => setNewGroupPrivacy(e.target.value as "Public" | "Privé")}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              >
                <option value="Public">Public</option>
                <option value="Privé">Privé</option>
              </select>
              <textarea
                value={newGroupDesc}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                rows={3}
                placeholder="Objectif du groupe..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
              Créer le Groupe
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE CRÉER UNE ACTIVITÉ                                            */}
      {/* ==================================================================== */}
      {showCreateActivityModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreateActivity} className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Créer une Activité</h3>
              <button type="button" onClick={() => setShowCreateActivityModal(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <input
                type="text"
                value={newActTitle}
                onChange={(e) => setNewActTitle(e.target.value)}
                placeholder="Titre de l'activité ou cérémonie"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
              <input
                type="text"
                value={newActDate}
                onChange={(e) => setNewActDate(e.target.value)}
                placeholder="Date et heure (ex: Dimanche 14h00)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
              <input
                type="text"
                value={newActLoc}
                onChange={(e) => setNewActLoc(e.target.value)}
                placeholder="Lieu ou lien en ligne"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
              <textarea
                value={newActDesc}
                onChange={(e) => setNewActDesc(e.target.value)}
                rows={3}
                placeholder="Détails de l'activité..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer">
              Publier l&apos;Activité
            </button>
          </form>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODALE PROFIL D'AUTEUR                                               */}
      {/* ==================================================================== */}
      {profilePreviewAuthor && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 border border-slate-200 text-center space-y-4">
            <div className="flex justify-end">
              <button type="button" onClick={() => setProfilePreviewAuthor(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={profilePreviewAuthor.photo}
              alt={profilePreviewAuthor.nom}
              className="w-20 h-20 rounded-full object-cover mx-auto border-2 border-blue-600"
            />
            <div>
              <h3 className="font-serif font-bold text-lg text-[#0A1628]">{profilePreviewAuthor.nom}</h3>
              <p className="text-xs font-semibold text-blue-600">{profilePreviewAuthor.grade}</p>
              <p className="text-xs text-slate-500 mt-1">{profilePreviewAuthor.lignee}</p>
              {profilePreviewAuthor.temple && (
                <p className="text-[11px] text-slate-400">{profilePreviewAuthor.temple}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => toggleFollowAuthor(profilePreviewAuthor.nom)}
              className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {followedAuthors.has(profilePreviewAuthor.nom) ? (
                <>
                  <UserCheck className="w-4 h-4" /> Abonné
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" /> Suivre cet auteur
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* MODALE PARTAGE SOCIAL */}
      <SocialShareModal
        isOpen={shareModalData.isOpen}
        onClose={() => setShareModalData({ ...shareModalData, isOpen: false })}
        title={shareModalData.title}
        url={
          shareModalData.postId
            ? `${typeof window !== "undefined" ? window.location.origin : "https://www.thron.site"}/p/${shareModalData.postId}`
            : undefined
        }
        onShareSuccess={() => {
          if (shareModalData.postId) {
            setPosts((prev) =>
              prev.map((p) =>
                p.id === shareModalData.postId ? { ...p, sharesCount: p.sharesCount + 1 } : p
              )
            );
          }
        }}
      />
    </div>
  );
};
