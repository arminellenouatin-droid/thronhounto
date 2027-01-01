"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  MessageSquare,
  Bookmark,
  Bell,
  ShoppingCart,
  BarChart3,
  User,
  Globe,
  Wallet,
  Search,
  Sparkles,
  Eye,
  EyeOff,
  LogIn,
  UserPlus,
  Home,
  Compass,
  Users,
  Calendar,
  Volume2,
  Store,
  PlusCircle,
  Receipt,
  ShieldAlert,
  BookOpen,
  Upload,
  Sliders,
  GitBranch,
  Megaphone,
  LayoutDashboard,
  Coins,
  Radio,
  PlaySquare,
  ShoppingBag,
  GitFork,
  Wrench,
  Sun,
  Moon,
  Filter,
  Plus,
  X,
} from "lucide-react";
import {
  SUPPORTED_COUNTRIES,
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  useLocaleCurrency,
} from "@/lib/localeCurrency";

interface HeaderProps {
  currentLigneeName?: string;
  courantName?: string;
  isLoggedIn?: boolean;
  authReady?: boolean;
  onOpenLogin?: () => void;
  onOpenRegister?: () => void;
  onOpenMessenger?: () => void;
  onOpenNotifications?: () => void;
  onOpenProfile?: () => void;
  onOpenWallet?: () => void;
  onOpenFavorites?: () => void;
  onOpenCart?: () => void;
  onOpenAnalytics?: () => void;
  onOpenLives?: () => void;
  onJoinLive?: (live: {
    id: string;
    hostNom: string;
    hostGrade?: string;
    hostPhoto?: string;
    lignee?: string;
    temple?: string;
    title?: string;
    channelName?: string;
  }) => void;
  cartCount?: number;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  activeLanguage?: string;
  onLanguageChange?: (lang: string) => void;
  walletBalance?: number;
  unreadCount?: number;
  notifUnreadCount?: number;
  ordersCount?: number;
  totalMembersCount?: number;
  userPhoto?: string;
  userName?: string;
  userTitle?: string;
  activeTab?: "togoun" | "tognon" | "thronhi" | "nouyin" | "lignee" | "outils";
  onChangeTab?: (tab: "togoun" | "tognon" | "thronhi" | "nouyin" | "lignee" | "outils") => void;
  showTogounSubNav?: boolean;
  togounSubTab?: "fil" | "pages" | "groupes" | "activites" | "favoris";
  onTogounSubTabChange?: (tab: "fil" | "pages" | "groupes" | "activites" | "favoris") => void;
  thronhiSubTab?: "catalogue" | "vendeur" | "commandes" | "sanctions";
  onThronhiSubTabChange?: (tab: "catalogue" | "vendeur" | "commandes" | "sanctions") => void;
  nouyinSubTab?: "mediatheque" | "editeur" | "admin";
  onNouyinSubTabChange?: (tab: "mediatheque" | "editeur" | "admin") => void;
  lineageViewMode?: "landing" | "tree" | "dashboard";
  onLineageViewModeChange?: (mode: "landing" | "tree" | "dashboard") => void;
  onSelectOutil?: (tool: "wallet" | "thronhi" | "tontines" | "lives" | "agenda" | "nouyin" | "stats") => void;
  onSpeakPageGuide?: (text: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentLigneeName,
  courantName,
  isLoggedIn = false,
  authReady = true,
  onOpenLogin,
  onOpenRegister,
  onOpenMessenger,
  onOpenNotifications,
  onOpenProfile,
  onOpenWallet,
  onOpenFavorites,
  onOpenCart,
  onOpenAnalytics,
  onOpenLives,
  onJoinLive,
  cartCount = 0,
  searchQuery = "",
  onSearchChange,
  activeLanguage = "FR",
  onLanguageChange,
  walletBalance = 0,
  unreadCount = 0,
  notifUnreadCount = 0,
  ordersCount = 0,
  totalMembersCount = 0,
  userPhoto,
  userName,
  userTitle,
  activeTab = "togoun",
  onChangeTab,
  showTogounSubNav = false,
  togounSubTab = "fil",
  onTogounSubTabChange,
  thronhiSubTab = "catalogue",
  onThronhiSubTabChange,
  nouyinSubTab = "mediatheque",
  onNouyinSubTabChange,
  lineageViewMode = "landing",
  onLineageViewModeChange,
  onSelectOutil,
  onSpeakPageGuide,
}) => {
  const formatCompactCount = (n: number) => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}K`;
    return String(n);
  };
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [hideBalance, setHideBalance] = useState(false);
  const [togounFilterOpen, setTogounFilterOpen] = useState(false);
  const [togounCreateMenuOpen, setTogounCreateMenuOpen] = useState(false);
  const [statsModalOpen, setStatsModalOpen] = useState(false);
  const [livesMenuOpen, setLivesMenuOpen] = useState(false);
  const [liveUnreadMessages, setLiveUnreadMessages] = useState(0);
  const effectiveUnreadCount = Math.max(unreadCount, liveUnreadMessages);
  const [activeLives, setActiveLives] = useState<
    {
      id: string;
      host_nom: string;
      host_grade?: string;
      host_photo?: string;
      lignee?: string;
      temple?: string;
      title: string;
      category?: string;
      channel_name: string;
      viewers_count?: number;
    }[]
  >([]);
  const activeLivesCount = activeLives.length;
  const [hideTopRowOnScroll, setHideTopRowOnScroll] = useState(false);
  const scrollStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsSummary, setStatsSummary] = useState<{
    global: {
      onlineCount: number;
      totalUsers: number;
      courantsCount: number;
      ligneesCount: number;
      templesCount: number;
      paysCount: number;
      postsCount: number;
      videosCount: number;
      productsCount: number;
      nouyinCount: number;
      tontinesCount: number;
    };
    community: {
      scopeLabel: string;
      ligneeName: string;
      templeName: string;
      fidelesCount: number;
      hounnonsCount: number;
      hounnongansCount: number;
      templesCount: number;
      tontinesCount: number;
    } | null;
    personal: {
      postsCount: number;
      videosCount: number;
      viewsTotal: number;
      productsCount: number;
      nouyinCount: number;
      tontinesCount: number;
      walletBalanceFCFA: number;
    } | null;
  }>({
    global: {
      onlineCount: 1,
      totalUsers: totalMembersCount,
      courantsCount: 3,
      ligneesCount: 1,
      templesCount: 0,
      paysCount: 1,
      postsCount: 0,
      videosCount: 0,
      productsCount: 0,
      nouyinCount: 0,
      tontinesCount: 0,
    },
    community: null,
    personal: null,
  });

  // Mobile Togoun : pendant le scroll, la 1re ligne d'en-tête s'efface et seule la 2e ligne reste fixe ;
  // dès que le scroll s'arrête, les deux lignes réapparaissent.
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (activeTab !== "togoun") {
      setHideTopRowOnScroll(false);
      return;
    }
    const handleScroll = () => {
      if (window.innerWidth >= 768) {
        setHideTopRowOnScroll(false);
        return;
      }
      if (window.scrollY > 36) {
        setHideTopRowOnScroll(true);
      } else {
        setHideTopRowOnScroll(false);
      }
      if (scrollStopTimerRef.current) clearTimeout(scrollStopTimerRef.current);
      scrollStopTimerRef.current = setTimeout(() => {
        setHideTopRowOnScroll(false);
      }, 450);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (scrollStopTimerRef.current) clearTimeout(scrollStopTimerRef.current);
    };
  }, [activeTab]);

  // Récupération légère du nombre de messages reçus non lus (/api/messages?mode=unread_count)
  useEffect(() => {
    if (!isLoggedIn) {
      setLiveUnreadMessages(0);
      return;
    }
    let mounted = true;
    const fetchUnread = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      fetch("/api/messages?mode=unread_count", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (mounted && data?.success) {
            setLiveUnreadMessages(Number(data.unreadCount || 0));
          }
        })
        .catch(() => {});
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 30000);
    const onRead = () => fetchUnread();
    if (typeof window !== "undefined") window.addEventListener("thron:messages-read", onRead);
    return () => {
      mounted = false;
      clearInterval(timer);
      if (typeof window !== "undefined") window.removeEventListener("thron:messages-read", onRead);
    };
  }, [isLoggedIn]);

  // Récupération légère des lives en cours (/api/lives) pour l'icône Live dynamique et son panneau
  useEffect(() => {
    let mounted = true;
    const fetchLives = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      fetch("/api/lives", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!mounted || !data) return;
          setActiveLives(Array.isArray(data.lives) ? data.lives : []);
        })
        .catch(() => {});
    };
    fetchLives();
    const timer = setInterval(fetchLives, 45000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);

  // Rafraîchir immédiatement la liste des lives dès l'ouverture du panneau Live
  useEffect(() => {
    if (!livesMenuOpen) return;
    fetch("/api/lives", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.lives)) setActiveLives(data.lives);
      })
      .catch(() => {});
  }, [livesMenuOpen]);

  // Bouton Live unifié (ouvre le panneau : bouton "Lancer un live" + liste des lives en cours)
  const renderLiveIconButton = (variant: "desktop" | "mobile-flex" | "mobile-compact") => {
    const hasLive = activeLivesCount > 0;
    const handleClick = () => {
      setTogounFilterOpen(false);
      setTogounCreateMenuOpen(false);
      setLivesMenuOpen(true);
    };
    if (variant === "desktop") {
      return (
        <button
          type="button"
          onClick={handleClick}
          className={`relative p-2 rounded-full transition-colors btn-press cursor-pointer ${
            hasLive
              ? "bg-blue-600/25 text-blue-400 ring-1 ring-blue-500/50 hover:bg-blue-600/35"
              : "hover:bg-white/10 text-slate-300 hover:text-white"
          }`}
          title={
            hasLive
              ? `${activeLivesCount} Live(s) en cours — Cliquez pour regarder ou diffuser`
              : "Lives Agora & Directs"
          }
          aria-label="Lives en direct"
        >
          <Radio className={`w-5 h-5 ${hasLive ? "animate-pulse text-blue-400" : ""}`} />
          {hasLive && (
            <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 bg-blue-600 text-white rounded-full text-[9px] font-black flex items-center justify-center ring-2 ring-[#0A1628]">
              {activeLivesCount > 99 ? "99+" : activeLivesCount}
            </span>
          )}
          <span className="sr-only">Lives</span>
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={handleClick}
        title={
          hasLive
            ? `${activeLivesCount} Live(s) en cours`
            : "Lives Agora & Directs"
        }
        aria-label="Lives en direct"
        className={`relative ${
          variant === "mobile-flex" ? "flex-1 min-w-[38px]" : "px-2.5"
        } flex items-center justify-center py-2 rounded-lg transition-colors cursor-pointer ${
          hasLive
            ? "text-blue-400 bg-blue-600/20 ring-1 ring-blue-500/40"
            : "text-slate-300 hover:text-white hover:bg-white/10"
        }`}
      >
        <Radio className={`w-5 h-5 ${hasLive ? "animate-pulse text-blue-400" : ""}`} />
        {hasLive && (
          <span className="absolute top-0.5 right-1 min-w-[15px] h-3.5 px-1 bg-blue-600 text-white rounded-full text-[9px] font-black flex items-center justify-center ring-1 ring-[#0A1628]">
            {activeLivesCount > 99 ? "99+" : activeLivesCount}
          </span>
        )}
      </button>
    );
  };

  // Charger les 3 volets de statistiques réelles (THRON HOUNTO, Lignée & Temple, Personnelles) depuis /api/stats/overview
  useEffect(() => {
    if (!statsModalOpen) return;
    let active = true;
    setStatsLoading(true);
    fetch("/api/stats/overview", { cache: "no-store", credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        setStatsSummary({
          global: data.global || statsSummary.global,
          community: data.community || null,
          personal: data.personal || null,
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setStatsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statsModalOpen]);

  const triggerTogounCreateAction = (
    action: "post" | "live" | "create_page" | "create_group" | "create_activity"
  ) => {
    setTogounCreateMenuOpen(false);
    if (!isLoggedIn) {
      onOpenLogin?.();
      return;
    }
    if (action === "post") {
      handleQuickCreatePost();
      return;
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("thron:togoun-action", { detail: { action } }));
    }
  };

  const handleQuickCreatePost = () => {
    if (!isLoggedIn) {
      onOpenLogin?.();
      return;
    }
    if (onTogounSubTabChange) onTogounSubTabChange("fil");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => {
        const el = document.getElementById("togoun-composer-input") as HTMLTextAreaElement | null;
        if (el) {
          el.focus();
          el.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 220);
    }
  };
  const {
    country,
    currency,
    language,
    isManual,
    theme,
    setTheme,
    setManualPreferences,
    resetToAuto,
    formatPrice,
    t,
  } = useLocaleCurrency();
  const [draftCurrency, setDraftCurrency] = useState<string>(currency.code);
  const [draftLanguage, setDraftLanguage] = useState<string>(language);

  return (
    <header className="thron-header-shell sticky top-0 z-40 w-full bg-[#0A1628]/95 backdrop-blur-xl text-white shadow-card border-b border-slate-800/80">
      {/* LIGNE PRINCIPALE DE L'EN-TÊTE SOUVERAINE BLEU / BLANC / NOIR */}
      <div className="max-w-7xl mx-auto px-2.5 sm:px-4 lg:px-6 py-1.5 sm:py-2">
        <div
          className={`thron-header-top-row flex items-center justify-between gap-1.5 sm:gap-3 transition-all duration-200 ${
            hideTopRowOnScroll
              ? "max-h-0 opacity-0 overflow-hidden pointer-events-none py-0 md:max-h-24 md:opacity-100 md:overflow-visible md:pointer-events-auto"
              : "max-h-24 opacity-100 py-0.5"
          }`}
        >
          {/* GAUCHE : TITRE OFFICIEL « THRON HOUNTO » + COMPTEUR DE LA COMMUNAUTÉ */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1 sm:gap-2">
                <span className="font-serif font-bold text-[11px] min-[360px]:text-[13px] sm:text-base md:text-lg text-white whitespace-nowrap tracking-tight sm:tracking-wide">
                  THRON HOUNTO
                </span>
                {totalMembersCount > 0 && (
                  <span
                    title={`${totalMembersCount.toLocaleString("fr-FR")} membres inscrits dans la communauté`}
                    className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 sm:px-2 py-0.5 rounded-full bg-blue-600/25 border border-blue-400/35 text-[9px] min-[360px]:text-[10px] font-extrabold text-blue-200 flex-shrink-0"
                  >
                    <Users className="w-2.5 h-2.5 text-blue-400" />
                    <span>{formatCompactCount(totalMembersCount)}</span>
                  </span>
                )}
                {isLoggedIn &&
                  courantName &&
                  !/^(aucun|d[ée]couverte|non)/i.test(courantName.trim()) && (
                    <span className="hidden md:inline-block px-2 py-0.5 text-[10px] bg-blue-500/20 text-blue-300 font-semibold rounded-full border border-blue-400/30">
                      {courantName.trim().replace(/^thron\s+/i, "")}
                    </span>
                  )}
              </div>

              {/* Ligne 2 sous-titre : masquée sur mobile pour éviter la surcharge */}
              <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-300">
                <span className="font-extrabold tracking-wider text-blue-400 uppercase">
                  {isLoggedIn ? "THRON HOUNTO" : "PORTAIL SACRÉ"}
                </span>
                <span className="text-slate-500">•</span>
                <span className="truncate text-slate-300/90 font-light">
                  {isLoggedIn
                    ? t("header.subtitle", "communauté mondiale de thron")
                    : t("header.subtitle", "communauté mondiale • trônes & lignées")}
                </span>
              </div>
            </div>
          </div>

          {/* CENTRE (DESKTOP) : RECHERCHE GLOBALE FONCTIONNELLE */}
          <div className="hidden lg:flex items-center flex-1 max-w-md mx-4">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder={t("header.search", "Rechercher publications, produits Thronhi, médias Nouyin...")}
                className="w-full bg-white/10 text-white placeholder-slate-400 pl-9 pr-4 py-1.5 rounded-full text-xs border border-white/15 focus:outline-none focus:border-blue-500 focus:bg-white/15 transition-all"
              />
            </div>
          </div>

          {/* DROITE : ACTIONS MOBILE (MESSAGERIE, NOTIF, PANIER) + WALLET/AUTH + DRAPEAU */}
          <div className="flex items-center gap-1 sm:gap-2.5 flex-shrink-0">
            {/* Boutons rapides Mobile Ligne 1 : Messagerie, Notification, Panier avec badges (cibles >= 40-44px) */}
            <div className="flex sm:hidden items-center gap-0.5">
              <button
                type="button"
                onClick={isLoggedIn ? onOpenMessenger : onOpenLogin}
                className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-white/10 text-slate-200 cursor-pointer"
                aria-label="Messagerie Atinsa"
              >
                <MessageSquare className="w-[18px] h-[18px]" />
                {isLoggedIn && effectiveUnreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 bg-blue-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center ring-2 ring-[#0A1628]">
                    {effectiveUnreadCount > 99 ? "99+" : effectiveUnreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={isLoggedIn ? onOpenNotifications : onOpenLogin}
                className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-white/10 text-slate-200 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-[18px] h-[18px]" />
                {isLoggedIn && notifUnreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 bg-blue-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center ring-2 ring-[#0A1628]">
                    {notifUnreadCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onOpenCart}
                className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full hover:bg-white/10 text-slate-200 cursor-pointer"
                aria-label="Panier Thronhi"
              >
                <ShoppingCart className="w-[18px] h-[18px]" />
                {cartCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 bg-blue-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center ring-2 ring-[#0A1628]">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>

            {isLoggedIn ? (
              /* Solde Wallet rapide (Desktop/Tablette) */
              <div className="hidden sm:flex items-center gap-1.5 bg-white/10 hover:bg-white/15 border border-white/20 rounded-full px-3 py-1 text-xs font-medium text-white transition-all shadow-sm">
                <button
                  type="button"
                  onClick={() => setHideBalance(!hideBalance)}
                  className="p-0.5 text-blue-300 hover:text-white transition-colors btn-press"
                  title={hideBalance ? "Afficher le solde" : "Masquer le solde"}
                  aria-label={hideBalance ? "Afficher le solde" : "Masquer le solde"}
                >
                  {hideBalance ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={onOpenWallet}
                  className="flex items-center gap-1.5 text-white hover:text-blue-300 transition-colors cursor-pointer btn-press"
                  title="Accéder à mon compte Wallet"
                >
                  <Wallet className="w-3.5 h-3.5 text-blue-400" />
                  <span className="font-mono font-bold tracking-tight text-[11px] sm:text-xs">
                    {hideBalance ? "••••••" : formatPrice(walletBalance)}
                  </span>
                </button>
              </div>
            ) : authReady ? (
              /* Boutons Se connecter / S'inscrire uniquement pour visiteur réellement non connecté */
              <div className="flex items-center gap-1 sm:gap-2">
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="min-h-[36px] px-2 sm:px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 text-[11px] sm:text-xs font-bold transition-all btn-press flex items-center gap-1 cursor-pointer"
                  title="Se connecter"
                >
                  <LogIn className="w-3.5 h-3.5 text-blue-400" />
                  <span className="hidden sm:inline">{t("auth.login", "Connexion")}</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenRegister}
                  className="min-h-[36px] px-2 sm:px-3.5 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-[11px] sm:text-xs font-bold transition-all shadow-md shadow-blue-900/30 btn-press flex items-center gap-1 cursor-pointer"
                  title="Créer un compte"
                >
                  <UserPlus className="w-3.5 h-3.5 text-white" />
                  <span className="hidden sm:inline">{t("auth.register", "S'inscrire")}</span>
                </button>
              </div>
            ) : (
              /* Squelette discret pendant la vérification de session (évite le flash « Connexion ») */
              <div className="hidden sm:flex items-center gap-2" aria-hidden="true">
                <div className="h-8 w-24 rounded-full bg-white/10 animate-pulse" />
              </div>
            )}

            {/* Sélecteur de Drapeau, Pays, Devise & Langue (Auto + Surcharge Manuelle) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  const next = !langMenuOpen;
                  if (next) {
                    setDraftCurrency(currency.code);
                    setDraftLanguage(language);
                  }
                  setLangMenuOpen(next);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-xs border border-white/20 transition-all btn-press cursor-pointer"
                aria-label="Changer de devise ou de langue"
                title={`${country.name} • ${currency.code} • ${language} (${isManual ? "Manuel" : "Auto"})`}
              >
                <span className="text-base leading-none">{country.flag}</span>
                <span className="font-bold text-[11px] text-white">{currency.code}</span>
                <span className="hidden sm:inline text-[10px] text-blue-200">• {language}</span>
              </button>

              {langMenuOpen && (
                <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[min(18rem,calc(100vw-1.5rem))] max-h-[80vh] overflow-y-auto bg-[#090A0F] border border-slate-700 rounded-2xl shadow-2xl p-3.5 z-50 text-xs space-y-3 animate-fade-in">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-400 block">
                        Devise &amp; Langue
                      </span>
                      <span className="text-[11px] text-slate-300">
                        {country.flag} {country.name} • {isManual ? t("common.manual", "Mode manuel") : t("common.auto", "Mode automatique")}
                      </span>
                    </div>
                    {isManual && (
                      <button
                        type="button"
                        onClick={() => {
                          resetToAuto();
                          setLangMenuOpen(false);
                        }}
                        className="text-[10px] font-bold text-blue-400 hover:underline cursor-pointer"
                      >
                        Auto
                      </button>
                    )}
                  </div>

                  {/* Pays détecté automatiquement (lecture seule, non modifiable) */}
                  <div className="px-3 py-2 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Pays détecté</span>
                    <span className="text-xs font-bold text-white">
                      {country.flag} {country.name}
                    </span>
                  </div>

                  {/* Choix manuel de la Devise */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Devise d&apos;affichage des prix
                    </label>
                    <select
                      value={draftCurrency}
                      onChange={(e) => setDraftCurrency(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs cursor-pointer"
                    >
                      {Object.values(SUPPORTED_CURRENCIES).map((cur) => (
                        <option key={cur.code} value={cur.code}>
                          {cur.code} ({cur.symbol}) — {cur.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Choix manuel de la Langue */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Langue
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {SUPPORTED_LANGUAGES.map((l) => (
                        <button
                          key={l.code}
                          type="button"
                          onClick={() => setDraftLanguage(l.code)}
                          className={`px-2.5 py-1.5 rounded-lg text-left text-[11px] font-semibold transition-colors cursor-pointer ${
                            draftLanguage === l.code
                              ? "bg-blue-600 text-white"
                              : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                          }`}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Choix du Thème : Mode Clair / Mode Sombre */}
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      Thème d&apos;affichage
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setTheme("light")}
                        className={`px-2.5 py-1.5 rounded-lg flex items-center justify-center gap-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          theme === "light"
                            ? "bg-blue-600 text-white"
                            : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>Mode clair</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTheme("dark")}
                        className={`px-2.5 py-1.5 rounded-lg flex items-center justify-center gap-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                          theme === "dark"
                            ? "bg-blue-600 text-white"
                            : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>Mode sombre</span>
                      </button>
                    </div>
                  </div>

                  {/* Bouton Valider (applique le mode manuel prioritaire et ferme le menu) */}
                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setManualPreferences(draftCurrency, draftLanguage);
                        if (onLanguageChange) onLanguageChange(draftLanguage);
                        setLangMenuOpen(false);
                      }}
                      className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      {t("common.validate", "Valider")}
                    </button>
                    {isManual && (
                      <button
                        type="button"
                        onClick={() => {
                          resetToAuto();
                          setLangMenuOpen(false);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold cursor-pointer"
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 2ᵉ LIGNE DESKTOP/TABLETTE (sm+) : NAVIGATION PRINCIPALE À GAUCHE (md+) + ICÔNES D'ACTION & PROFIL À DROITE — ZERO OVERFLOW 768..2560px */}
        <div className="hidden sm:flex mt-2 pt-2 border-t border-slate-800 items-center justify-between gap-2 xl:gap-4 max-w-full overflow-x-auto no-scrollbar">
          {/* Navigation principale Desktop (remplace la barre de bas de page sur ordinateur) */}
          {onChangeTab && (
            <nav aria-label="Navigation principale ordinateur" className="hidden md:flex items-center gap-0.5 lg:gap-1 flex-shrink-0">
              {[
                { id: "togoun" as const, label: "Togoun", icon: Users },
                { id: "tognon" as const, label: "Tognon", icon: PlaySquare },
                { id: "thronhi" as const, label: "Thronhi", icon: ShoppingBag },
                { id: "nouyin" as const, label: "Nouyin", icon: BookOpen },
                { id: "lignee" as const, label: "Lignée", icon: GitFork },
                { id: "outils" as const, label: "Outils", icon: Wrench },
              ].map((navItem) => {
                const NavIcon = navItem.icon;
                const isActive = activeTab === navItem.id;
                return (
                  <button
                    key={navItem.id}
                    type="button"
                    onClick={() => onChangeTab(navItem.id)}
                    className={`relative px-2 lg:px-2.5 xl:px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 lg:gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? "bg-blue-600/20 text-blue-300"
                        : "text-slate-300 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <NavIcon className={`w-4 h-4 flex-shrink-0 ${isActive ? "text-blue-400" : ""}`} />
                    <span>{navItem.label}</span>
                    {isActive && (
                      <span className="absolute -bottom-2 left-2 right-2 h-0.5 rounded-full bg-blue-500" />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-1 lg:gap-2 xl:gap-3 ml-auto flex-shrink-0">
          {activeTab === "togoun" && onTogounSubTabChange && (
            <>
              {/* Filtre Pages / Groupes / Activités (PC) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTogounFilterOpen((v) => !v)}
                  className={`px-2 xl:px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    togounSubTab === "pages" || togounSubTab === "groupes" || togounSubTab === "activites"
                      ? "bg-blue-600/25 text-blue-300"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                  title="Filtrer : Pages & Temples, Groupes, Activités"
                  aria-label="Filtrer Togoun"
                >
                  <Filter className="w-4 h-4" />
                  <span className="hidden xl:inline">Filtres</span>
                </button>
              </div>

              {/* Bouton + Publier (PC) */}
              <button
                type="button"
                onClick={handleQuickCreatePost}
                className="px-2 xl:px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer"
                title="Créer une publication sur Togoun"
                aria-label="Publier sur Togoun"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden xl:inline">Publier</span>
              </button>
            </>
          )}

          {activeTab === "lignee" && isLoggedIn && onLineageViewModeChange && (
            <div className="hidden xl:flex items-center gap-1 border-r border-slate-700 pr-3 mr-1">
              {[
                { id: "landing" as const, label: "Landing Lignée" },
                { id: "tree" as const, label: "Arbre Tactile" },
                { id: "dashboard" as const, label: "Gestion & Annonces" },
              ].map((lBtn) => (
                <button
                  key={lBtn.id}
                  type="button"
                  onClick={() => onLineageViewModeChange(lBtn.id)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    lineageViewMode === lBtn.id
                      ? "bg-blue-600 text-white shadow-sm"
                      : "text-slate-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  {lBtn.label}
                </button>
              ))}
            </div>
          )}

          {/* 0. Lives en direct (PC — 2e ligne d'en-tête) */}
          {renderLiveIconButton("desktop")}

          {/* 1. Message Atinsa */}
          <button
            onClick={isLoggedIn ? onOpenMessenger : onOpenLogin}
            className="relative p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors btn-press"
            title={isLoggedIn ? "Messages Atinsa" : "Se connecter pour accéder aux messages Atinsa"}
          >
            <MessageSquare className="w-5 h-5" />
            {isLoggedIn && effectiveUnreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-blue-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-[#0A1628]">
                {effectiveUnreadCount > 99 ? "99+" : effectiveUnreadCount}
              </span>
            )}
            <span className="sr-only">Messages</span>
          </button>

          {/* 2. Favoris */}
          <button
            type="button"
            onClick={onOpenFavorites}
            className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors btn-press cursor-pointer"
            title="Publications et médias favoris"
          >
            <Bookmark className="w-5 h-5" />
            <span className="sr-only">Favoris</span>
          </button>

          {/* 3. Notification */}
          <button
            type="button"
            onClick={isLoggedIn ? onOpenNotifications : onOpenLogin}
            className="relative p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors btn-press cursor-pointer"
            title={isLoggedIn ? "Notifications du temple" : "Se connecter pour voir vos notifications"}
          >
            <Bell className="w-5 h-5" />
            {isLoggedIn && notifUnreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-blue-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-[#0A1628]">
                {notifUnreadCount}
              </span>
            )}
            <span className="sr-only">Notifications</span>
          </button>

          {/* 4. Panier */}
          <button
            type="button"
            onClick={onOpenCart}
            className="relative p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors btn-press cursor-pointer"
            title="Panier Thronhi"
          >
            <ShoppingCart className="w-5 h-5" />
            {cartCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-blue-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-[#0A1628]">
                {cartCount}
              </span>
            )}
            <span className="sr-only">Panier</span>
          </button>

          {/* 5. Analytics / Statistiques globales & personnelles */}
          <button
            type="button"
            onClick={() => setStatsModalOpen(true)}
            className="p-2 rounded-full hover:bg-white/10 text-slate-300 hover:text-white transition-colors btn-press cursor-pointer"
            title="Statistiques globales du site et personnelles"
          >
            <BarChart3 className="w-5 h-5" />
            <span className="sr-only">Statistiques</span>
          </button>

          {/* 6. Profil / Connexion */}
          <button
            onClick={isLoggedIn ? onOpenProfile : onOpenLogin}
            className="p-0.5 rounded-full border-2 border-blue-500/80 hover:border-blue-400 transition-all shadow-md cursor-pointer group btn-press ring-2 ring-blue-500/20"
            title={isLoggedIn ? "Mon Profil & Espace de Gestion" : "Se connecter / Créer un compte"}
          >
            <div className="w-8 h-8 rounded-full overflow-hidden bg-blue-700 flex items-center justify-center text-white text-xs font-bold">
              {isLoggedIn && userPhoto ? (
                <img
                  src={userPhoto}
                  alt={userName || "Profil"}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
              ) : (
                <User className="w-4 h-4 text-white" />
              )}
            </div>
            <span className="sr-only">{isLoggedIn ? "Profil" : "Connexion"}</span>
          </button>
          </div>
        </div>

        {/* 2ᵉ LIGNE D'EN-TÊTE MOBILE/TABLETTE CONTEXTUELLE : TOGOUN (Filtre, Enregistrées, Statistiques, +, Profil) */}
        {(showTogounSubNav || activeTab === "togoun") && onTogounSubTabChange && (
          <nav
            aria-label="Navigation Togoun"
            className={`xl:hidden ${hideTopRowOnScroll ? "mt-0 pt-0.5 border-t-0" : "mt-2 pt-1.5 border-t border-slate-800/90"} flex items-center justify-between gap-1`}
          >
            {/* 1. Icône Filtre (regroupe Fil, Pages & Temples, Groupes, Activités) */}
            <button
              type="button"
              onClick={() => setTogounFilterOpen((v) => !v)}
              title="Filtrer : Fil, Pages & Temples, Groupes, Activités"
              aria-label="Filtrer les sections de Togoun"
              className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                togounFilterOpen || togounSubTab === "pages" || togounSubTab === "groupes" || togounSubTab === "activites"
                  ? "text-blue-400 bg-white/10"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <Filter className="w-5 h-5" />
              {(togounSubTab === "pages" || togounSubTab === "groupes" || togounSubTab === "activites") && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-blue-500" />
              )}
            </button>

            {/* 2. Lives en direct (change de couleur + badge nombre quand live actif) */}
            {renderLiveIconButton("mobile-compact")}

            {/* 3. Publications enregistrées */}
            <button
              type="button"
              onClick={() => {
                onTogounSubTabChange(togounSubTab === "favoris" ? "fil" : "favoris");
                if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              title="Publications enregistrées"
              aria-label="Publications enregistrées"
              className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                togounSubTab === "favoris" ? "text-blue-400 bg-white/10" : "text-slate-300 hover:text-white"
              }`}
            >
              <Bookmark className="w-5 h-5" />
              {togounSubTab === "favoris" && <span className="absolute bottom-0 left-2 right-2 h-0.5 rounded-full bg-blue-500" />}
            </button>

            {/* 3. Statistiques (globales du site + personnelles du compte) */}
            <button
              type="button"
              onClick={() => setStatsModalOpen(true)}
              title="Statistiques globales et personnelles"
              aria-label="Statistiques"
              className={`relative min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                statsModalOpen ? "text-blue-400 bg-white/10" : "text-slate-300 hover:text-white"
              }`}
            >
              <BarChart3 className="w-5 h-5" />
            </button>

            {/* 4. Bouton « + » regroupant Publier, Live, Créer Page, Groupe, Activité */}
            <button
              type="button"
              onClick={() => {
                setTogounFilterOpen(false);
                setTogounCreateMenuOpen((v) => !v);
              }}
              title="Créer : Publication, Direct Live, Page, Groupe, Activité"
              aria-label="Menu Créer Togoun"
              aria-expanded={togounCreateMenuOpen}
              className={`flex items-center justify-center w-10 h-10 rounded-full text-white shadow-md shadow-blue-600/30 transition-transform active:scale-95 cursor-pointer flex-shrink-0 ${
                togounCreateMenuOpen ? "bg-blue-500 rotate-45" : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              <Plus className="w-5 h-5" />
            </button>

            {/* 5. Profil + Nom/Titre du titulaire du compte à côté */}
            <button
              type="button"
              onClick={isLoggedIn ? onOpenProfile : onOpenLogin}
              className="flex items-center gap-1.5 pl-1.5 pr-2 min-h-[40px] rounded-full bg-white/10 hover:bg-white/15 border border-white/15 max-w-[110px] min-[360px]:max-w-[130px] cursor-pointer"
              title={isLoggedIn ? "Mon Profil" : "Se connecter"}
            >
              <div className="w-6 h-6 rounded-full overflow-hidden border border-blue-400 bg-blue-700 flex items-center justify-center flex-shrink-0">
                {isLoggedIn && userPhoto ? (
                  <img src={userPhoto} alt={userName || "Profil"} className="w-full h-full object-cover" />
                ) : (
                  <User className="w-3.5 h-3.5 text-white" />
                )}
              </div>
              <span className="text-[10px] font-bold text-white truncate">
                {!authReady ? "..." : isLoggedIn ? (userTitle || userName || "Mon profil") : "Connexion"}
              </span>
            </button>
          </nav>
        )}

        {/* MENU POPOVER DU BOUTON « + » TOGOUN (PUBLIER, DIRECT LIVE, PAGE, GROUPE, ACTIVITÉ) */}
        {togounCreateMenuOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setTogounCreateMenuOpen(false)} />
            <div className="fixed right-3 top-24 md:top-28 w-[min(17rem,calc(100vw-1.5rem))] bg-[#090A0F] border border-slate-700 rounded-2xl shadow-2xl p-2 z-50 space-y-1 text-xs animate-fade-in">
              <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-blue-400">
                Créer sur Togoun thronton
              </div>
              <button
                type="button"
                onClick={() => triggerTogounCreateAction("post")}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-bold text-left text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-blue-400" />
                <span>Publier sur Togoun</span>
              </button>
              <button
                type="button"
                onClick={() => triggerTogounCreateAction("live")}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-bold text-left bg-blue-600 hover:bg-blue-700 text-white transition-colors cursor-pointer"
              >
                <Radio className="w-4 h-4 text-white" />
                <span>Lancer un Direct Live</span>
              </button>
              <button
                type="button"
                onClick={() => triggerTogounCreateAction("create_page")}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-bold text-left text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Compass className="w-4 h-4 text-blue-400" />
                <span>Créer une Page</span>
              </button>
              <button
                type="button"
                onClick={() => triggerTogounCreateAction("create_group")}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-bold text-left text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Users className="w-4 h-4 text-blue-400" />
                <span>Créer un Groupe</span>
              </button>
              <button
                type="button"
                onClick={() => triggerTogounCreateAction("create_activity")}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-bold text-left text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-blue-400" />
                <span>Créer une Activité</span>
              </button>
            </div>
          </>
        )}

        {/* MENU POPOVER DU BOUTON FILTRE TOGOUN (FIL, PAGES & TEMPLES, GROUPES, ACTIVITÉS) */}
        {togounFilterOpen && onTogounSubTabChange && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setTogounFilterOpen(false)} />
            <div className="fixed left-3 md:left-auto md:right-24 top-24 md:top-28 w-[min(16rem,calc(100vw-1.5rem))] bg-[#090A0F] border border-slate-700 rounded-2xl shadow-2xl p-2 z-50 space-y-1 text-xs animate-fade-in">
              <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-blue-400">
                Filtrer Togoun thronton
              </div>
              {[
                { id: "fil" as const, label: "Fil d'actualité", icon: Home },
                { id: "pages" as const, label: "Pages & Temples", icon: Compass },
                { id: "groupes" as const, label: "Groupes", icon: Users },
                { id: "activites" as const, label: "Activités", icon: Calendar },
              ].map((opt) => {
                const OptIcon = opt.icon;
                const active = togounSubTab === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onTogounSubTabChange(opt.id);
                      setTogounFilterOpen(false);
                      if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl font-bold text-left transition-colors cursor-pointer ${
                      active ? "bg-blue-600 text-white" : "text-slate-200 hover:bg-white/10"
                    }`}
                  >
                    <OptIcon className="w-4 h-4" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* MODALE / PANNEAU LIVES EN DIRECT (LANCER UN LIVE + LISTE DES LIVES EN COURS) */}
        {livesMenuOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
              onClick={() => setLivesMenuOpen(false)}
            >
              <div
                className="bg-white text-[#0A1628] rounded-3xl w-full max-w-md overflow-hidden border border-slate-200 shadow-2xl my-auto max-h-[88vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
              >
                {/* En-tête */}
                <div className="bg-[#0A1628] text-white px-5 py-4 flex items-center justify-between gap-3 flex-shrink-0">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-9 h-9 rounded-2xl flex items-center justify-center ${
                        activeLivesCount > 0 ? "bg-blue-600 text-white" : "bg-white/10 text-blue-300"
                      }`}
                    >
                      <Radio className={`w-5 h-5 ${activeLivesCount > 0 ? "animate-pulse" : ""}`} />
                    </span>
                    <div>
                      <h3 className="font-serif font-bold text-base leading-tight">Lives en direct</h3>
                      <p className="text-[11px] text-blue-200">
                        {activeLivesCount > 0
                          ? `${activeLivesCount} direct(s) en cours sur THRON HOUNTO`
                          : "Aucun direct en cours actuellement"}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLivesMenuOpen(false)}
                    className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    aria-label="Fermer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Corps */}
                <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
                  {/* Bouton Lancer un live (toujours disponible) */}
                  <button
                    type="button"
                    onClick={() => {
                      setLivesMenuOpen(false);
                      if (!isLoggedIn) {
                        onOpenLogin?.();
                        return;
                      }
                      if (onOpenLives) onOpenLives();
                      else if (onSelectOutil) onSelectOutil("lives");
                    }}
                    className="w-full py-3 px-4 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/25 cursor-pointer transition-colors"
                  >
                    <Radio className="w-4 h-4" />
                    <span>Lancer un Live</span>
                  </button>

                  {/* Liste des lives en cours ou état vide */}
                  {activeLivesCount === 0 ? (
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center space-y-2">
                      <Radio className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-[#0A1628]">Aucun live en cours</p>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        Cliquez sur « Lancer un Live » ci-dessus pour démarrer une diffusion en direct avec votre communauté.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                        Lives en cours — cliquez pour participer
                      </p>
                      {activeLives.map((lv) => (
                        <button
                          key={lv.id}
                          type="button"
                          onClick={() => {
                            setLivesMenuOpen(false);
                            if (onJoinLive) {
                              onJoinLive({
                                id: lv.id,
                                hostNom: lv.host_nom,
                                hostGrade: lv.host_grade,
                                hostPhoto: lv.host_photo,
                                lignee: lv.lignee,
                                temple: lv.temple,
                                title: lv.title,
                                channelName: lv.channel_name,
                              });
                            } else if (onOpenLives) {
                              onOpenLives();
                            }
                          }}
                          className="w-full text-left bg-slate-50 hover:bg-blue-50/70 border border-slate-200 hover:border-blue-400 rounded-2xl p-3 flex items-center gap-3 transition-all cursor-pointer group"
                        >
                          <div className="relative flex-shrink-0">
                            <img
                              src={lv.host_photo || "/avatar-homme.svg"}
                              alt={lv.host_nom}
                              className="w-12 h-12 rounded-full object-cover border-2 border-blue-600"
                            />
                            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[8px] font-black uppercase tracking-wider">
                              LIVE
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="font-bold text-xs sm:text-sm text-[#0A1628] truncate group-hover:text-blue-700">
                              {lv.title || "Direct en cours"}
                            </p>
                            <p className="text-[11px] text-slate-600 truncate">
                              {lv.host_nom} {lv.host_grade ? `• ${lv.host_grade}` : ""}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500">
                              <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                                <Users className="w-3 h-3" /> {Number(lv.viewers_count || 1)} spectateur(s)
                              </span>
                              {lv.category && <span>• {lv.category}</span>}
                            </div>
                          </div>
                          <span className="px-2.5 py-1.5 rounded-xl bg-[#0A1628] group-hover:bg-blue-600 text-white text-[10px] font-bold flex-shrink-0 transition-colors">
                            Participer
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )}

        {/* MODALE STATISTIQUES GLOBALES DU SITE & PERSONNELLES DU COMPTE (PORTAL AU PREMIER PLAN) */}
        {statsModalOpen &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
              onClick={() => setStatsModalOpen(false)}
            >
              <div
                className="bg-white text-[#0A1628] rounded-3xl w-full max-w-lg p-5 sm:p-6 border border-slate-200 shadow-2xl space-y-5 my-auto max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 block">
                      Données en direct • THRON HOUNTO
                    </span>
                    <h3 className="font-bold text-base sm:text-lg text-[#0A1628] flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-blue-600" /> Statistiques Globales &amp; Compte
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatsModalOpen(false)}
                    className="p-2 rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                    aria-label="Fermer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {statsLoading && (
                  <p className="text-xs text-blue-600 font-semibold text-center py-1">
                    Chargement des données réelles en direct...
                  </p>
                )}

                {/* 1. Statistiques THRON HOUNTO (Toute la communauté) */}
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Statistiques THRON HOUNTO (Communauté globale)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { label: "Personnes en ligne", val: statsSummary.global.onlineCount },
                      { label: "Communauté totale", val: statsSummary.global.totalUsers },
                      { label: "Courants", val: statsSummary.global.courantsCount },
                      { label: "Lignées", val: statsSummary.global.ligneesCount },
                      { label: "Temples", val: statsSummary.global.templesCount },
                      { label: "Pays", val: statsSummary.global.paysCount },
                      { label: "Posts Togoun", val: statsSummary.global.postsCount },
                      { label: "Vidéos Tognon", val: statsSummary.global.videosCount },
                      { label: "Produits Thronhi", val: statsSummary.global.productsCount },
                      { label: "Médias Nouyin", val: statsSummary.global.nouyinCount },
                    ].map((s) => (
                      <div key={s.label} className="p-2.5 rounded-2xl bg-slate-50 border border-slate-200">
                        <span className="text-base sm:text-lg font-black text-[#0A1628] block leading-none">
                          {Number(s.val || 0).toLocaleString("fr-FR")}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 mt-1 block">{s.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Statistiques Lignée & Temple (si rattaché à une lignée / un temple) */}
                {statsSummary.community && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0A1628]">
                      Statistiques Lignée &amp; Temple ({statsSummary.community.scopeLabel})
                    </h4>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { label: "Fidèles & Membres", val: statsSummary.community.fidelesCount },
                        { label: "Hounnons", val: statsSummary.community.hounnonsCount },
                        { label: "Hounnongans", val: statsSummary.community.hounnongansCount },
                        { label: "Temples de la lignée", val: statsSummary.community.templesCount },
                        { label: "Tontines actives", val: statsSummary.community.tontinesCount },
                      ].map((s) => (
                        <div key={s.label} className="p-2.5 rounded-2xl bg-blue-50/80 border border-blue-200">
                          <span className="text-base sm:text-lg font-black text-[#0A1628] block leading-none">
                            {Number(s.val || 0).toLocaleString("fr-FR")}
                          </span>
                          <span className="text-[10px] font-semibold text-blue-800 mt-1 block">{s.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Statistiques personnelles du compte */}
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    Statistiques personnelles de votre compte
                  </h4>
                  {isLoggedIn && statsSummary.personal ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {[
                        { label: "Mes publications", val: statsSummary.personal.postsCount },
                        { label: "Mes vidéos", val: statsSummary.personal.videosCount },
                        { label: "Vues totales", val: statsSummary.personal.viewsTotal },
                        { label: "Mes produits Thronhi", val: statsSummary.personal.productsCount },
                        { label: "Mes médias Nouyin", val: statsSummary.personal.nouyinCount },
                        { label: "Mes tontines", val: statsSummary.personal.tontinesCount },
                      ].map((s) => (
                        <div key={s.label} className="p-2.5 rounded-2xl bg-slate-100 border border-slate-200">
                          <span className="text-base sm:text-lg font-black text-blue-700 block leading-none">
                            {Number(s.val || 0).toLocaleString("fr-FR")}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-600 mt-1 block">{s.label}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-between gap-2">
                      <span>Connectez-vous pour voir vos statistiques personnelles.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setStatsModalOpen(false);
                          onOpenLogin?.();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold cursor-pointer"
                      >
                        Connexion
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setStatsModalOpen(false)}
                  className="w-full py-2.5 rounded-xl bg-[#0A1628] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>,
            document.body
          )}

        {/* 2ᵉ LIGNE MOBILE : THRONHI (Lives remplace Écouter, Catalogue, Vendre, Commandes, Règles + Profil) */}
        {activeTab === "thronhi" && onThronhiSubTabChange && (
          <nav
            aria-label="Navigation Thronhi"
            className="xl:hidden mt-2 pt-1.5 border-t border-slate-800/90 flex items-center justify-around gap-1"
          >
            {renderLiveIconButton("mobile-flex")}
            {[
              { id: "catalogue" as const, label: "Catalogue", icon: Store, badge: 0 },
              { id: "vendeur" as const, label: "Vendre", icon: PlusCircle, badge: 0 },
              { id: "commandes" as const, label: "Commandes", icon: Receipt, badge: ordersCount },
              { id: "sanctions" as const, label: "Règles", icon: ShieldAlert, badge: 0 },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = thronhiSubTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onThronhiSubTabChange(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`relative flex-1 flex items-center justify-center py-2 rounded-lg transition-colors cursor-pointer ${
                    isActive ? "text-blue-400 bg-white/10" : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.badge > 0 && (
                    <span className="absolute top-0.5 right-2 min-w-[15px] h-3.5 px-1 bg-blue-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                  {isActive && <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-blue-500" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={isLoggedIn ? onOpenProfile : onOpenLogin}
              title="Mon Profil"
              aria-label="Mon Profil"
              className="flex-1 flex items-center justify-center py-1.5 rounded-lg cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden border-2 border-blue-500/80 bg-blue-700 flex items-center justify-center">
                {isLoggedIn && userPhoto ? (
                  <img src={userPhoto} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4 text-white" />
                )}
              </div>
            </button>
          </nav>
        )}

        {/* 2ᵉ LIGNE MOBILE : NOUYIN THRONTON (Lives remplace Écouter, Médiathèque, Espace Éditeur, Tarifs & Quota + Profil) */}
        {activeTab === "nouyin" && onNouyinSubTabChange && (
          <nav
            aria-label="Navigation Nouyin"
            className="xl:hidden mt-2 pt-1.5 border-t border-slate-800/90 flex items-center justify-around gap-1"
          >
            {renderLiveIconButton("mobile-flex")}
            {[
              { id: "mediatheque" as const, label: "Médiathèque", icon: BookOpen },
              { id: "editeur" as const, label: "Espace Éditeur", icon: Upload },
              { id: "admin" as const, label: "Tarifs & Quotas", icon: Sliders },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = nouyinSubTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNouyinSubTabChange(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`relative flex-1 flex items-center justify-center py-2 rounded-lg transition-colors cursor-pointer ${
                    isActive ? "text-blue-400 bg-white/10" : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {isActive && <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-blue-500" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={isLoggedIn ? onOpenProfile : onOpenLogin}
              title="Mon Profil"
              aria-label="Mon Profil"
              className="flex-1 flex items-center justify-center py-1.5 rounded-lg cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden border-2 border-blue-500/80 bg-blue-700 flex items-center justify-center">
                {isLoggedIn && userPhoto ? (
                  <img src={userPhoto} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4 text-white" />
                )}
              </div>
            </button>
          </nav>
        )}

        {/* 2ᵉ LIGNE MOBILE : LIGNÉE (Lives, Arbre généalogique, Gestion & Annonces, Landing, Statistiques + Profil) */}
        {activeTab === "lignee" && onLineageViewModeChange && (
          <nav
            aria-label="Navigation Lignée"
            className="xl:hidden mt-2 pt-1.5 border-t border-slate-800/90 flex items-center justify-around gap-1"
          >
            {renderLiveIconButton("mobile-flex")}
            {[
              { id: "tree" as const, label: "Arbre généalogique", icon: GitBranch },
              { id: "dashboard" as const, label: "Gestion & Annonces", icon: Megaphone },
              { id: "landing" as const, label: "Landing Lignée", icon: LayoutDashboard },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = lineageViewMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onLineageViewModeChange(item.id)}
                  title={item.label}
                  aria-label={item.label}
                  className={`relative flex-1 flex items-center justify-center py-2 rounded-lg transition-colors cursor-pointer ${
                    isActive ? "text-blue-400 bg-white/10" : "text-slate-300 hover:text-white"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {isActive && <span className="absolute bottom-0 left-3 right-3 h-0.5 rounded-full bg-blue-500" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={isLoggedIn ? onOpenAnalytics : onOpenLogin}
              title="Statistiques"
              aria-label="Statistiques"
              className="flex-1 flex items-center justify-center py-2 rounded-lg text-slate-300 hover:text-white cursor-pointer"
            >
              <BarChart3 className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={isLoggedIn ? onOpenProfile : onOpenLogin}
              title="Mon Profil"
              aria-label="Mon Profil"
              className="flex-1 flex items-center justify-center py-1.5 rounded-lg cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden border-2 border-blue-500/80 bg-blue-700 flex items-center justify-center">
                {isLoggedIn && userPhoto ? (
                  <img src={userPhoto} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4 text-white" />
                )}
              </div>
            </button>
          </nav>
        )}

        {/* 2ᵉ LIGNE MOBILE : OUTILS (Lives remplace la 1re icône, Thronhi, Tontines, Agenda, Nouyin, Stats + Profil) */}
        {activeTab === "outils" && onSelectOutil && (
          <nav
            aria-label="Navigation Outils"
            className="xl:hidden mt-2 pt-1.5 border-t border-slate-800/90 flex items-center justify-between gap-0.5 overflow-x-auto no-scrollbar"
          >
            {renderLiveIconButton("mobile-flex")}
            {[
              { id: "thronhi" as const, label: "Marketplace Thronhi", icon: Store },
              { id: "tontines" as const, label: "Tontines, Cotisations & Dons", icon: Coins },
              { id: "agenda" as const, label: "Agenda, Yesoufifo & Rituels", icon: Calendar },
              { id: "nouyin" as const, label: "Nouyin thronton (Médias)", icon: BookOpen },
              { id: "stats" as const, label: "Statistiques & Audience", icon: BarChart3 },
            ].map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => onSelectOutil(tool.id)}
                  title={tool.label}
                  aria-label={tool.label}
                  className="flex-1 min-w-[38px] flex items-center justify-center py-2 rounded-lg text-slate-300 hover:text-blue-400 hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <Icon className="w-5 h-5" />
                </button>
              );
            })}
            <button
              type="button"
              onClick={isLoggedIn ? onOpenProfile : onOpenLogin}
              title="Mon Profil"
              aria-label="Mon Profil"
              className="flex-1 min-w-[38px] flex items-center justify-center py-1.5 rounded-lg cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full overflow-hidden border-2 border-blue-500/80 bg-blue-700 flex items-center justify-center">
                {isLoggedIn && userPhoto ? (
                  <img src={userPhoto} alt="" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-4 h-4 text-white" />
                )}
              </div>
            </button>
          </nav>
        )}
      </div>
    </header>
  );
};
