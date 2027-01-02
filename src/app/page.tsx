"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Header } from "@/components/Header";
import { BottomNav, NavTab } from "@/components/BottomNav";
import { TogounFeed } from "@/components/TogounFeed";
import { GoogleOneTapAndPush } from "@/components/GoogleOneTapAndPush";
import { SubscriptionPaywallModal } from "@/components/SubscriptionPaywallModal";
import type { PreselectedTempleContext } from "@/components/RegistrationModal";

const GenealogyTree = dynamic(() => import("@/components/GenealogyTree").then((m) => m.GenealogyTree), { ssr: false });
const TognonVideoFeed = dynamic(() => import("@/components/TognonVideoFeed").then((m) => m.TognonVideoFeed), { ssr: false });
const Marketplace = dynamic(() => import("@/components/Marketplace").then((m) => m.Marketplace), { ssr: false });
const BibliothequeAndZindo = dynamic(() => import("@/components/BibliothequeAndZindo").then((m) => m.BibliothequeAndZindo), { ssr: false });
const AtinsaMessenger = dynamic(() => import("@/components/AtinsaMessenger").then((m) => m.AtinsaMessenger), { ssr: false });
const ToolsHub = dynamic(() => import("@/components/ToolsHub").then((m) => m.ToolsHub), { ssr: false });
const LandingPage = dynamic(() => import("@/components/LandingPage").then((m) => m.LandingPage), { ssr: false });
const RegistrationModal = dynamic(() => import("@/components/RegistrationModal").then((m) => m.RegistrationModal), { ssr: false });
const LoginModal = dynamic(() => import("@/components/LoginModal").then((m) => m.LoginModal), { ssr: false });
const LivesAgora = dynamic(() => import("@/components/LivesAgora").then((m) => m.LivesAgora), { ssr: false });
const MasterAdminDashboard = dynamic(() => import("@/components/RoleDashboards").then((m) => m.MasterAdminDashboard), { ssr: false });
const LineageAdminDashboard = dynamic(() => import("@/components/RoleDashboards").then((m) => m.LineageAdminDashboard), { ssr: false });
const SellerDashboard = dynamic(() => import("@/components/RoleDashboards").then((m) => m.SellerDashboard), { ssr: false });
const LigneeLandingView = dynamic(() => import("@/components/LigneeLandingView").then((m) => m.LigneeLandingView), { ssr: false });
const SocialShareModal = dynamic(() => import("@/components/SocialShareModal").then((m) => m.SocialShareModal), { ssr: false });
const UserProfileDashboard = dynamic(() => import("@/components/UserProfileDashboard").then((m) => m.UserProfileDashboard), { ssr: false });
import {
  Bell,
  Wallet,
  User,
  X,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  ChevronRight,
  Sparkles,
  MessageSquare,
  Crown,
  ShoppingBag,
  Store,
  Layers,
  ArrowLeft,
  Camera,
  Heart,
  Link2,
  Copy,
} from "lucide-react";

// DÉFINITION DES 5 PROFILS DE TEST (CONFORME AU CAHIER DES CHARGES)
export type UserRole = "master_admin" | "lineage_admin" | "seller" | "visitor" | "member";

interface UserProfile {
  id: string;
  role: UserRole;
  nom: string;
  prenom: string;
  titreSpirituel?: string;
  grade: string;
  affiliation: string;
  lignee: string;
  courant: string;
  temple: string;
  walletBalance: number;
  isMemberOfLignee: boolean;
  photoUrl: string;
  email: string;
  telephone: string;
}

const TEST_PROFILES: Record<UserRole, UserProfile> = {
  master_admin: {
    id: "usr-master",
    role: "master_admin",
    nom: "DAVAKAN",
    prenom: "Quentin",
    titreSpirituel: "Super-Admin Suprême",
    grade: "Super-Admin SaaS",
    affiliation: "Direction Générale SaaS",
    lignee: "Toutes Lignées (42 Sièges)",
    courant: "Courants Thron Unifiés",
    temple: "Console Centrale",
    walletBalance: 3020000,
    isMemberOfLignee: true,
    photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
    email: "envolafrica@gmail.com",
    telephone: "+2290195153177",
  },
  lineage_admin: {
    id: "usr-lineage",
    role: "lineage_admin",
    nom: "MONSIA",
    prenom: "Serge",
    titreSpirituel: "Togbé Mintoniu bo tozé",
    grade: "Togbegan daho",
    affiliation: "Maître de Lignée",
    lignee: "Mantinkpon ò",
    courant: "Thron kpeto deka alafia",
    temple: "Temple Alafia Abomey-Calavi",
    walletBalance: 450000,
    isMemberOfLignee: true,
    photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80",
    email: "togbemintoniu@thronhounto.bj",
    telephone: "+2290197000101",
  },
  seller: {
    id: "usr-seller",
    role: "seller",
    nom: "DOSSOU",
    prenom: "Mahugnon",
    titreSpirituel: "Dignitaire Vendeur",
    grade: "Hounnon",
    affiliation: "Comptoir Sacré Alafia",
    lignee: "Mantinkpon ò",
    courant: "Thron kpeto deka alafia",
    temple: "Temple Alafia Abomey-Calavi",
    walletBalance: 680000,
    isMemberOfLignee: true,
    photoUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&auto=format&fit=crop&q=80",
    email: "hounnon.dossou@thronhounto.bj",
    telephone: "+2290196554433",
  },
  visitor: {
    id: "usr-visitor",
    role: "visitor",
    nom: "KOUASSI",
    prenom: "Jean",
    titreSpirituel: "Visiteur / Curieux",
    grade: "Agbilinon",
    affiliation: "Non-affilié (Visiteur)",
    lignee: "Aucune (Découverte)",
    courant: "Découverte des Trônes",
    temple: "Aucun",
    walletBalance: 0,
    isMemberOfLignee: false,
    photoUrl: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&auto=format&fit=crop&q=80",
    email: "jean.kouassi@test.com",
    telephone: "+2290194112233",
  },
  member: {
    id: "usr-member",
    role: "member",
    nom: "KPODÉKON",
    prenom: "Bienvenu",
    titreSpirituel: "Fidèle Initié",
    grade: "Hounvi",
    affiliation: "Atinkindouvi",
    lignee: "Mantinkpon ò",
    courant: "Thron kpeto deka alafia",
    temple: "Temple Alafia Abomey-Calavi",
    walletBalance: 35000,
    isMemberOfLignee: true,
    photoUrl: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400&auto=format&fit=crop&q=80",
    email: "bienvenu.kpodekon@thronhounto.bj",
    telephone: "+2290195223344",
  },
};

export default function Home() {
  // CONFORME AU DOCUMENT : LA PAGE D'ACCUEIL (HERO VITRINE) EST DÉSACTIVÉE AU DÉMARRAGE.
  // L'application s'ouvre DIRECTEMENT sur le réseau social Togoun.
  const [viewMode, setViewMode] = useState<"landing" | "app">("app");

  // Onglet actif : commence directement sur "togoun"
  const [activeTab, setActiveTab] = useState<NavTab>("togoun");

  // Modales
  const [loginOpen, setLoginOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [preselectedTempleForReg, setPreselectedTempleForReg] = useState<PreselectedTempleContext | null>(null);
  const [initialRegProfileType, setInitialRegProfileType] = useState<"membre" | "chef" | null>(null);
  const [welcomeCommunityModalOpen, setWelcomeCommunityModalOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [walletViewOpen, setWalletViewOpen] = useState(false);
  const [liveAgoraOpen, setLiveAgoraOpen] = useState(false);
  const [joiningLive, setJoiningLive] = useState<{
    id?: string;
    hostNom: string;
    hostGrade?: string;
    hostPhoto?: string;
    lignee?: string;
    temple?: string;
    title?: string;
    channelName?: string;
  } | null>(null);
  const [atinsaMessengerOpen, setAtinsaMessengerOpen] = useState(false);
  const [consultationModalOpen, setConsultationModalOpen] = useState(false);
  const [donationModalOpen, setDonationModalOpen] = useState(false);

  // Vidéo initiale pour Tognon (deep-linking depuis Togoun)
  const [tognonInitialVideoId, setTognonInitialVideoId] = useState<string | null>(null);
  const [shareModalData, setShareModalData] = useState<{ isOpen: boolean; title: string; url: string }>({
    isOpen: false,
    title: "",
    url: "",
  });

  // Recherche globale & signaux rapides depuis le Header
  const [globalSearch, setGlobalSearch] = useState<string>("");
  const [cartCount, setCartCount] = useState<number>(0);
  const [openCartSignal, setOpenCartSignal] = useState<number>(0);
  const [openFavoritesSignal, setOpenFavoritesSignal] = useState<number>(0);
  const [togounSubTab, setTogounSubTab] = useState<"fil" | "pages" | "groupes" | "activites" | "favoris">("fil");
  const [thronhiSubTab, setThronhiSubTab] = useState<"catalogue" | "vendeur" | "commandes" | "sanctions">("catalogue");
  const [nouyinSubTab, setNouyinSubTab] = useState<"mediatheque" | "editeur" | "admin">("mediatheque");
  const [ordersCount, setOrdersCount] = useState<number>(0);
  const [notifications, setNotifications] = useState<
    { id: string; type: string; title: string; body: string; target_tab?: string; is_read: boolean; created_at: string }[]
  >([]);
  const [notifUnreadCount, setNotifUnreadCount] = useState<number>(0);
  const [totalMembersCount, setTotalMembersCount] = useState<number>(0);

  useEffect(() => {
    fetch("/api/stats/members", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && typeof data.count === "number") {
          setTotalMembersCount(data.count);
        }
      })
      .catch(() => {});
  }, []);

  const speakPageGuide = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "fr-FR";
    window.speechSynthesis.speak(utter);
  };

  // Synchronisation complète des permaliens (?tab=...&view=...&tool=...)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const syncFromUrl = () => {
        const params = new URLSearchParams(window.location.search);
        const tabParam = params.get("tab") as NavTab;
        const viewParam = params.get("view");
        const toolParam = params.get("tool");
        const videoParam = params.get("video");
        const validTabs: NavTab[] = ["togoun", "tognon", "thronhi", "nouyin", "lignee", "outils"];
        const targetTab = tabParam && validTabs.includes(tabParam) ? tabParam : "togoun";
        setActiveTab(targetTab);
        setTognonInitialVideoId(targetTab === "tognon" && videoParam ? videoParam : null);

        if (targetTab === "lignee" && (viewParam === "tree" || viewParam === "dashboard" || viewParam === "landing")) {
          setLineageViewMode(viewParam);
        }
        if (targetTab === "outils" && toolParam === "wallet") {
          setWalletViewOpen(true);
        } else if (targetTab !== "outils") {
          setWalletViewOpen(false);
        }
      };

      syncFromUrl();
      const params = new URLSearchParams(window.location.search);
      if (!params.get("tab")) {
        window.history.replaceState({ tab: "togoun" }, "", "/?tab=togoun");
      }

      window.addEventListener("popstate", syncFromUrl);
      return () => window.removeEventListener("popstate", syncFromUrl);
    }
  }, []);

  const updatePermalink = (tab: NavTab, extra?: { view?: string; tool?: string; video?: string }) => {
    if (typeof window === "undefined") return;
    const qs = new URLSearchParams();
    qs.set("tab", tab);
    if (extra?.view && extra.view !== "landing") qs.set("view", extra.view);
    if (extra?.tool) qs.set("tool", extra.tool);
    if (extra?.video) qs.set("video", extra.video);
    window.history.pushState({ tab, ...extra }, "", `/?${qs.toString()}`);
  };

  const handleTabChange = (tab: NavTab, initialVideoId?: string | null) => {
    if (tab === "tognon") {
      setTognonInitialVideoId(initialVideoId ?? null);
    }
    setActiveTab(tab);
    if (tab !== "outils") setWalletViewOpen(false);
    updatePermalink(tab, initialVideoId ? { video: initialVideoId } : undefined);
  };

  const handleLineageModeChange = (mode: "landing" | "tree" | "dashboard") => {
    setLineageViewMode(mode);
    updatePermalink("lignee", { view: mode });
  };

  // État utilisateur connecté : null au chargement (mode visiteur par défaut sans utilisateur pré-connecté)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  // Chargement et synchronisation automatique des notifications réelles (/api/notifications)
  useEffect(() => {
    if (!currentUser) {
      setNotifications([]);
      setNotifUnreadCount(0);
      return;
    }
    let active = true;
    const fetchNotifs = async () => {
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!active || !data?.success) return;
        setNotifications(data.notifications || []);
        setNotifUnreadCount(Number(data.unreadCount || 0));
      } catch {
        // ignore
      }
    };
    fetchNotifs();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchNotifs();
      }
    }, 90000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [currentUser]);

  // Fermeture des modales à la touche Échap (WCAG 2.2)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setLoginOpen(false);
      setRegisterOpen(false);
      setNotificationsOpen(false);
      setProfileOpen(false);
      setLiveAgoraOpen(false);
      setAtinsaMessengerOpen(false);
      setConsultationModalOpen(false);
      setDonationModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Restauration sécurisée d'une session serveur existante (cookie HttpOnly)
  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.authenticated && data.user) {
          setCurrentUser(data.user);
        }
      })
      .catch(() => {
        // Reste en mode visiteur si aucune session valide
      })
      .finally(() => {
        if (active) setAuthChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Vue sous-espace selon le rôle (ex: Boutique vendeur vs Marketplace générale, Dashboard Lignée vs Arbre)
  const [sellerViewMode, setSellerViewMode] = useState<"catalog" | "dashboard">("catalog");
  const [lineageViewMode, setLineageViewMode] = useState<"tree" | "dashboard" | "landing">("landing");
  const [showPublicDemoTree, setShowPublicDemoTree] = useState(false);

  const [activeLang, setActiveLang] = useState("FR");

  // Changer de rôle (strictement désactivé en production pour prévenir toute élévation UI)
  const handleSwitchRole = (newRole: UserRole) => {
    if (process.env.NODE_ENV === "production") return;
    const profile = TEST_PROFILES[newRole];
    setCurrentUser(profile);
    if (!profile.isMemberOfLignee && activeTab === "lignee") {
      setShowPublicDemoTree(false);
    }
  };

  // Synchronisation Photo Profil <-> Arbre Généalogique (Consigne stricte du document)
  const handlePhotoUpdate = (newPhotoUrl: string) => {
    setCurrentUser((prev) => (prev ? { ...prev, photoUrl: newPhotoUrl } : null));
  };

  const handleLoginSuccess = (data: any) => {
    setCurrentUser({
      id: data.id || "usr-" + Date.now(),
      role: data.role || "visitor",
      nom: data.nom || "Utilisateur",
      prenom: data.prenom || "",
      titreSpirituel: data.titreSpirituel || (data.role === "visitor" ? "Visiteur / Curieux" : "Fidèle Initié"),
      grade: data.grade || (data.role === "visitor" ? "Agbilinon" : "Hounvi"),
      affiliation: data.affiliation || (data.role === "visitor" ? "Non-affilié" : "Fidèle Initié"),
      lignee: data.lignee || (data.role === "visitor" ? "Aucune" : "Mantinkpon ò"),
      courant: data.courant || "Thron kpeto deka alafia",
      temple: data.temple || "",
      walletBalance: data.walletBalance !== undefined ? data.walletBalance : 0,
      isMemberOfLignee: data.isMemberOfLignee !== undefined ? data.isMemberOfLignee : data.role !== "visitor",
      photoUrl: data.photoUrl || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
      email: data.email || "",
      telephone: data.telephone || "",
    });
    setViewMode("app");
    // Fenêtre d'accueil post-Google Login pour les nouveaux comptes non encore rattachés à un temple/lignée
    if (data.isNewAccount || (data.role === "visitor" && !data.isMemberOfLignee)) {
      setWelcomeCommunityModalOpen(true);
    }
    // Redirection directe vers le tableau de bord ou vue selon le rôle
    if (data.role === "master_admin") {
      setActiveTab("outils");
    } else if (data.role === "seller") {
      setActiveTab("thronhi");
      setSellerViewMode("dashboard");
    } else if (data.role === "lineage_admin") {
      setActiveTab("lignee");
      setLineageViewMode("dashboard");
    } else if (data.role === "visitor") {
      setActiveTab("togoun");
    } else {
      setActiveTab("lignee");
      setLineageViewMode("landing");
    }
  };

  const handleRegistrationSuccess = (data: any) => {
    const isVisiteur = data.role === "visitor" || data.accountType === "visiteur";
    setCurrentUser({
      id: data.id || "usr-" + Date.now(),
      nom: data.nom || "Initié",
      prenom: data.prenom || "",
      titreSpirituel: data.titreSpirituel || (isVisiteur ? "Visiteur / Curieux" : "Fidèle Initié"),
      grade: data.grade || (isVisiteur ? "Agbilinon" : "Hounvi"),
      affiliation: data.affiliation || (isVisiteur ? "Visiteur Non-affilié" : "Communauté"),
      lignee: data.lignee || (isVisiteur ? "Aucune" : "Mantinkpon ò"),
      courant: data.courant || "Thron kpeto deka alafia",
      temple: data.temple || "Temple Alafia",
      walletBalance: data.walletBalance !== undefined ? data.walletBalance : 0,
      isMemberOfLignee: data.isMemberOfLignee !== undefined ? data.isMemberOfLignee : !isVisiteur,
      role: data.role || (isVisiteur ? "visitor" : "member"),
      photoUrl: data.photoUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&auto=format&fit=crop&q=80",
      email: data.email || "",
      telephone: data.telephone || data.phone || "",
    });
    setViewMode("app");
    setActiveTab(isVisiteur ? "togoun" : "lignee");
    // Fenêtre d'accueil post-inscription (« Bienvenue sur la plateforme mondiale de la communauté Thron »)
    if (isVisiteur || !data.isMemberOfLignee) {
      setWelcomeCommunityModalOpen(true);
    }
  };

  const handleBalanceUpdate = (newBal: number) => {
    setCurrentUser((prev) => (prev ? { ...prev, walletBalance: newBal } : null));
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex flex-col relative selection:bg-blue-600/20 selection:text-blue-900">
      {/* BASCULE ENTRE LANDING PAGE ET APPLICATION CONNECTÉE (Préchargement désactivé) */}
      {viewMode === "landing" ? (
        <LandingPage
          onOpenLogin={() => setLoginOpen(true)}
          onOpenRegister={() => setRegisterOpen(true)}
          onEnterApp={() => setViewMode("app")}
        />
      ) : (
        <div className="flex-1 flex flex-col pb-20 md:pb-6">
          {/* EN-TÊTE OFFICIEL DE L'APPLICATION (Masqué en mode plein écran Vidéo / Tognon) */}
          {activeTab !== "tognon" && (
            <Header
              isLoggedIn={currentUser !== null}
              authReady={authChecked}
              currentLigneeName={
                !currentUser
                  ? undefined
                  : currentUser.role === "master_admin"
                  ? "SaaS Suprême Thron"
                  : currentUser.isMemberOfLignee
                  ? `Lignée ${currentUser.lignee}`
                  : "Communauté Thron"
              }
              courantName={currentUser?.courant}
              onOpenLogin={() => setLoginOpen(true)}
              onOpenRegister={() => setRegisterOpen(true)}
              onOpenMessenger={() => {
                if (!currentUser) setLoginOpen(true);
                else setAtinsaMessengerOpen(true);
              }}
              onOpenNotifications={() => {
                if (!currentUser) setLoginOpen(true);
                else setNotificationsOpen(true);
              }}
              onOpenProfile={() => {
                if (!currentUser) setLoginOpen(true);
                else setProfileOpen(true);
              }}
              onOpenWallet={() => {
                if (!currentUser) {
                  setLoginOpen(true);
                } else {
                  setActiveTab("outils");
                  setWalletViewOpen(true);
                  updatePermalink("outils", { tool: "wallet" });
                }
              }}
              onOpenFavorites={() => {
                handleTabChange("togoun");
                setTogounSubTab("favoris");
                setOpenFavoritesSignal((c) => c + 1);
              }}
              onOpenCart={() => {
                handleTabChange("thronhi");
                setOpenCartSignal((c) => c + 1);
              }}
              onOpenAnalytics={() => {
                handleTabChange("outils");
                setWalletViewOpen(false);
              }}
              onOpenLives={() => {
                setJoiningLive(null);
                setLiveAgoraOpen(true);
              }}
              onJoinLive={(lv) => {
                setJoiningLive(lv);
                setLiveAgoraOpen(true);
              }}
              cartCount={cartCount}
              notifUnreadCount={notifUnreadCount}
              ordersCount={ordersCount}
              totalMembersCount={totalMembersCount}
              searchQuery={globalSearch}
              onSearchChange={(q) => setGlobalSearch(q)}
              activeLanguage={activeLang}
              onLanguageChange={(l) => setActiveLang(l)}
              walletBalance={currentUser?.walletBalance ?? 0}
              userPhoto={currentUser?.photoUrl}
              userName={currentUser ? `${currentUser.prenom} ${currentUser.nom}` : undefined}
              userTitle={currentUser ? currentUser.titreSpirituel || `${currentUser.prenom} ${currentUser.nom}` : undefined}
              activeTab={activeTab}
              onChangeTab={handleTabChange}
              showTogounSubNav={activeTab === "togoun"}
              togounSubTab={togounSubTab}
              onTogounSubTabChange={setTogounSubTab}
              thronhiSubTab={thronhiSubTab}
              onThronhiSubTabChange={setThronhiSubTab}
              nouyinSubTab={nouyinSubTab}
              onNouyinSubTabChange={setNouyinSubTab}
              lineageViewMode={lineageViewMode}
              onLineageViewModeChange={handleLineageModeChange}
              onSelectOutil={(tool) => {
                if (tool === "wallet") {
                  setWalletViewOpen(true);
                  updatePermalink("outils", { tool: "wallet" });
                } else if (tool === "thronhi") {
                  handleTabChange("thronhi");
                } else if (tool === "tontines") {
                  if (!currentUser) setLoginOpen(true);
                  else setDonationModalOpen(true);
                } else if (tool === "lives") {
                  if (!currentUser) setLoginOpen(true);
                  else setLiveAgoraOpen(true);
                } else if (tool === "agenda") {
                  if (!currentUser) setLoginOpen(true);
                  else setConsultationModalOpen(true);
                } else if (tool === "nouyin") {
                  handleTabChange("nouyin");
                } else if (tool === "stats") {
                  handleTabChange("lignee");
                  handleLineageModeChange("dashboard");
                }
              }}
              onSpeakPageGuide={speakPageGuide}
            />
          )}

          {/* CONTENU PRINCIPAL DE L'ONGLET SÉLECTIONNÉ */}
          <div className="flex-1 w-full max-w-7xl mx-auto py-2">
            {/* 1. TOGOUN (RÉSEAU SOCIAL) */}
            {activeTab === "togoun" && (
              <TogounFeed
                onOpenVideoImmersion={(videoId) => {
                  handleTabChange("tognon", videoId || null);
                }}
                onLaunchLive={() => setLiveAgoraOpen(true)}
                currentUser={currentUser}
                onOpenLogin={() => setLoginOpen(true)}
                onOpenRegister={() => setRegisterOpen(true)}
                externalSearch={globalSearch}
                openFavoritesSignal={openFavoritesSignal}
                controlledSubTab={togounSubTab}
                onSubTabChange={setTogounSubTab}
              />
            )}

            {/* 2. TOGNON (FIL VIDÉO SACRÉ & LIVES PLEIN ÉCRAN DÉDIÉ AVEC DÉFILEMENT INFINI ET AUTOPLAY STYLE TIKTOK) */}
            {activeTab === "tognon" && (
              <TognonVideoFeed
                initialVideoId={tognonInitialVideoId}
                onClose={() => {
                  setTognonInitialVideoId(null);
                  handleTabChange("togoun");
                }}
                currentUser={currentUser}
                onOpenLogin={() => setLoginOpen(true)}
                onOpenMessages={() => {
                  if (!currentUser) setLoginOpen(true);
                  else setAtinsaMessengerOpen(true);
                }}
                onLaunchLive={() => {
                  if (!currentUser) setLoginOpen(true);
                  else setLiveAgoraOpen(true);
                }}
                onOpenShareModal={(title, url) => {
                  setShareModalData({ isOpen: true, title, url });
                }}
              />
            )}

            {/* 3. THRONHI (MARKETPLACE SPIRITUELLE) */}
            {activeTab === "thronhi" && (
              <div className="space-y-4">
                {currentUser?.role === "seller" && (
                  <div className="max-w-4xl mx-auto px-3 sm:px-6 flex items-center justify-between bg-white/95 backdrop-blur-sm rounded-2xl p-3 border border-blue-200 shadow-sm">
                    <div className="flex items-center gap-2">
                      <Store className="w-5 h-5 text-blue-600" />
                      <span className="text-xs font-bold text-[#0A1628]">
                        Espace Vendeur Certifié : Comptoir Sacré Alafia
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setSellerViewMode("catalog")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer btn-press ${
                          sellerViewMode === "catalog"
                            ? "bg-[#0A1628] text-white shadow"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        Articles en vente
                      </button>
                      <button
                        onClick={() => setSellerViewMode("dashboard")}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer btn-press ${
                          sellerViewMode === "dashboard"
                            ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        Tableau de bord Vendeur & Séquestre
                      </button>
                    </div>
                  </div>
                )}

                {currentUser?.role === "seller" && sellerViewMode === "dashboard" ? (
                  <SellerDashboard />
                ) : (
                  <Marketplace
                    currentUser={currentUser}
                    onOpenLogin={() => setLoginOpen(true)}
                    onBalanceUpdate={handleBalanceUpdate}
                    onCartCountChange={setCartCount}
                    onOrdersCountChange={setOrdersCount}
                    openCartSignal={openCartSignal}
                    externalSearch={globalSearch}
                    controlledTab={thronhiSubTab}
                    onTabChange={setThronhiSubTab}
                  />
                )}
              </div>
            )}

            {/* 4. NOUYIN (MÉDIAS, BIBLIOTHÈQUE SACRÉE ET ZINDO) */}
            {activeTab === "nouyin" && (
              <BibliothequeAndZindo
                userPlan="Assiata"
                walletBalance={currentUser?.walletBalance ?? 0}
                currentUser={currentUser}
                onOpenLogin={() => setLoginOpen(true)}
                onBalanceUpdate={handleBalanceUpdate}
                externalSearch={globalSearch}
                controlledTab={nouyinSubTab}
                onTabChange={setNouyinSubTab}
              />
            )}

            {/* 5. LIGNÉE (LANDING PAGE DE LA LIGNÉE / ARBRE TACTILE / GESTION — PILOTÉS PAR LA 2E LIGNE D'EN-TÊTE) */}
            {activeTab === "lignee" && (
              <div className="space-y-4">
                {/* Affichage du mode sélectionné */}
                {currentUser?.isMemberOfLignee && lineageViewMode === "tree" ? (
                  <GenealogyTree
                    currentUser={currentUser}
                    currentUserPhoto={currentUser?.photoUrl}
                    onUpdatePhoto={handlePhotoUpdate}
                  />
                ) : currentUser?.isMemberOfLignee && lineageViewMode === "dashboard" && (currentUser?.role === "lineage_admin" || currentUser?.role === "master_admin") ? (
                  <LineageAdminDashboard
                    onNavigateToTree={() => handleLineageModeChange("tree")}
                    onNavigateToTogoun={() => handleTabChange("togoun")}
                  />
                ) : (
                  <LigneeLandingView
                    isMember={Boolean(currentUser?.isMemberOfLignee)}
                    currentUser={currentUser || undefined}
                    onOpenConsultationModal={() => {
                      if (!currentUser) setLoginOpen(true);
                      else setConsultationModalOpen(true);
                    }}
                    onOpenDonationModal={() => {
                      if (!currentUser) setLoginOpen(true);
                      else setDonationModalOpen(true);
                    }}
                    onOpenMemberRegistration={(temple) => {
                      setPreselectedTempleForReg(temple || null);
                      setRegisterOpen(true);
                    }}
                    onNavigateToCotisations={() => {
                      handleTabChange("outils");
                      updatePermalink("outils", { tool: "tontines" });
                    }}
                    onNavigateToTontines={() => {
                      handleTabChange("outils");
                      updatePermalink("outils", { tool: "tontines" });
                    }}
                  />
                )}
              </div>
            )}

            {/* 6. OUTILS (BOÎTE À OUTILS COMPLÈTE & CONSOLE MASTER ADMIN) */}
            {activeTab === "outils" && (
              <div className="space-y-4">
                {currentUser?.role === "master_admin" && (
                  <div className="max-w-4xl mx-auto px-3 sm:px-6">
                    <MasterAdminDashboard onNavigateToTab={(t) => setActiveTab(t as NavTab)} />
                  </div>
                )}

                <ToolsHub
                  initialToolView={walletViewOpen ? "wallet" : null}
                  currentUserRole={currentUser?.role}
                  currentUserGrade={currentUser?.grade}
                  currentUserLignee={currentUser?.lignee}
                  currentUserTemple={currentUser?.temple}
                  walletBalance={currentUser?.walletBalance ?? 0}
                  onBalanceUpdate={handleBalanceUpdate}
                  onNavigateToTree={() => setActiveTab("lignee")}
                  onNavigateToTogoun={() => setActiveTab("togoun")}
                  isLoggedIn={currentUser !== null}
                  isMemberOfLignee={Boolean(currentUser?.isMemberOfLignee)}
                  currentUser={currentUser}
                  onOpenLogin={() => setLoginOpen(true)}
                  onOpenRegister={() => setRegisterOpen(true)}
                />
              </div>
            )}
          </div>

          {/* BARRE DE MENU EN BAS : STRICTEMENT DANS L'ORDRE SUIVANT (Masquée en mode vidéo immersion) :
              Togoun, Tognon, Thronhi, Nouyin, Lignée et Outils */}
          {activeTab !== "tognon" && (
            <BottomNav
              activeTab={activeTab}
              onChangeTab={handleTabChange}
              isMemberOfLignee={Boolean(currentUser?.isMemberOfLignee)}
            />
          )}
        </div>
      )}

      {/* 3. MODALE DE CONNEXION */}
      <LoginModal
        isOpen={loginOpen}
        onClose={() => setLoginOpen(false)}
        onSuccess={handleLoginSuccess}
        onSwitchToRegister={() => {
          setLoginOpen(false);
          setRegisterOpen(true);
        }}
      />

      {/* 4. MODALE D'INSCRIPTION */}
      <RegistrationModal
        isOpen={registerOpen}
        preselectedTemple={preselectedTempleForReg}
        initialProfileType={initialRegProfileType}
        currentUser={currentUser}
        onClose={() => {
          setRegisterOpen(false);
          setPreselectedTempleForReg(null);
          setInitialRegProfileType(null);
        }}
        onSuccess={handleRegistrationSuccess}
        onSwitchToLogin={() => {
          setRegisterOpen(false);
          setPreselectedTempleForReg(null);
          setInitialRegProfileType(null);
          setLoginOpen(true);
        }}
      />

      {/* 4b. FENÊTRE DE BIENVENUE POST-INSCRIPTION / POST-GOOGLE LOGIN */}
      {welcomeCommunityModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-slate-200 shadow-2xl space-y-5 text-center animate-fade-in">
            <div className="w-14 h-14 rounded-2xl bg-[#0A1628] text-blue-400 flex items-center justify-center mx-auto shadow-lg">
              <Crown className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-blue-600 block">
                THRON HOUNTO
              </span>
              <h3 className="font-serif text-xl sm:text-2xl font-bold text-[#0A1628] leading-snug">
                Bienvenue sur la plateforme mondiale de la communauté Thron
              </h3>
              <p className="text-xs text-slate-500">
                Choisissez votre profil pour finaliser votre rattachement ou explorez librement.
              </p>
            </div>
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setWelcomeCommunityModalOpen(false);
                  setPreselectedTempleForReg(null);
                  setInitialRegProfileType("membre");
                  setRegisterOpen(true);
                }}
                className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-md shadow-blue-600/20 cursor-pointer transition-colors"
              >
                Membre de lignée/temple
              </button>
              <button
                type="button"
                onClick={() => {
                  setWelcomeCommunityModalOpen(false);
                  setPreselectedTempleForReg(null);
                  setInitialRegProfileType("chef");
                  setRegisterOpen(true);
                }}
                className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#0A1628] hover:bg-slate-800 text-white text-sm font-bold cursor-pointer transition-colors"
              >
                Chef de lignée/temple
              </button>
              <button
                type="button"
                onClick={() => setWelcomeCommunityModalOpen(false)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold cursor-pointer transition-colors"
              >
                Ignorer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODALE DE MESSAGERIE ATINSA STYLE WHATSAPP */}
      {atinsaMessengerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-1 sm:p-4">
          <div className="w-full max-w-5xl">
            <AtinsaMessenger
              currentUser={currentUser}
              isMemberOfLignee={Boolean(currentUser?.isMemberOfLignee)}
              onClose={() => setAtinsaMessengerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* 6. STUDIO LIVE AGORA STYLE TIKTOK LIVE (HÔTE OU SPECTATEUR PARTICIPANT) */}
      {liveAgoraOpen && (
        <LivesAgora
          currentUser={currentUser}
          mode={joiningLive ? "viewer" : "host"}
          initialLive={joiningLive}
          onBalanceUpdate={handleBalanceUpdate}
          onClose={() => {
            setLiveAgoraOpen(false);
            setJoiningLive(null);
          }}
        />
      )}

      {/* 7. MODALE DE NOTIFICATIONS RÉELLES DU COMPTE */}
      {notificationsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl border border-blue-500/20 ring-1 ring-black/5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center">
                  <Bell className="w-4 h-4 text-blue-600" />
                </div>
                <div>
                  <h4 className="font-bold text-base text-[#0A1628]">Notifications</h4>
                  <p className="text-[10px] text-slate-500">{notifUnreadCount} non lue(s)</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {notifUnreadCount > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch("/api/notifications", {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ markAllRead: true }),
                      }).catch(() => {});
                      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                      setNotifUnreadCount(0);
                    }}
                    className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold hover:bg-blue-100 cursor-pointer"
                  >
                    Tout lire
                  </button>
                )}
                <button
                  onClick={() => setNotificationsOpen(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="py-4 space-y-2.5 text-xs max-h-[55vh] overflow-y-auto">
              {notifications.length === 0 ? (
                <div className="py-10 text-center text-slate-500 space-y-1">
                  <Bell className="w-7 h-7 text-slate-300 mx-auto" />
                  <p className="font-semibold text-slate-700">Aucune notification pour le moment</p>
                  <p className="text-[11px]">Les nouveaux lives, messages et alertes apparaîtront ici en direct.</p>
                </div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={async () => {
                      if (!n.is_read) {
                        await fetch("/api/notifications", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: n.id }),
                        }).catch(() => {});
                        setNotifications((prev) =>
                          prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
                        );
                        setNotifUnreadCount((c) => Math.max(0, c - 1));
                      }
                      if (n.target_tab && ["togoun", "tognon", "thronhi", "nouyin", "lignee", "outils"].includes(n.target_tab)) {
                        handleTabChange(n.target_tab as NavTab);
                      }
                      setNotificationsOpen(false);
                    }}
                    className={`w-full text-left p-3.5 rounded-2xl border flex items-start gap-3 transition-colors cursor-pointer ${
                      n.is_read
                        ? "bg-slate-50 border-slate-200"
                        : "bg-blue-50/80 border-blue-200"
                    }`}
                  >
                    <Sparkles className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <h5 className="font-bold text-[#0A1628] truncate">{n.title}</h5>
                      <p className="text-slate-600 text-[11px] mt-0.5 leading-relaxed">{n.body}</p>
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        {new Date(n.created_at).toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            <button
              onClick={() => setNotificationsOpen(false)}
              className="w-full py-3 bg-[#0A1628] hover:bg-blue-900 text-white rounded-xl text-xs font-bold transition-all cursor-pointer btn-press"
            >
              Fermer
            </button>
          </div>
        </div>
      )}

      {/* 8. MODALE PROFIL & ESPACE WORKSPACE DASHBOARD TIDEWELL COMPLET */}
      {profileOpen && currentUser && (
        <UserProfileDashboard
          isOpen={profileOpen}
          onClose={() => setProfileOpen(false)}
          currentUser={currentUser}
          onUpdateProfile={async (updated) => {
            try {
              const res = await fetch("/api/profile", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updated),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok || !data?.success) {
                return { ok: false, error: data?.error || "Impossible de mettre à jour le profil." };
              }
              const { newPassword: _ignored, ...safeUpdated } = updated;
              setCurrentUser((prev) => (prev ? { ...prev, ...safeUpdated, ...(data.user || {}) } : null));
              return { ok: true };
            } catch {
              return { ok: false, error: "Erreur réseau lors de la mise à jour du profil." };
            }
          }}
          onSwitchRole={(newRole) => {
            handleSwitchRole(newRole);
          }}
          onLogout={async () => {
            try {
              await fetch("/api/auth/logout", { method: "POST" });
            } catch {
              // ignore network error on logout
            }
            setProfileOpen(false);
            setCurrentUser(null);
          }}
        />
      )}

      {/* 9. MODALE DE CONSULTATION SPIRITUELLE */}
      {consultationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-blue-500/20 ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setConsultationModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                <MessageSquare className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-[#0A1628]">
                  Consultation Oraculaire Thron
                </h3>
                <p className="text-xs text-slate-500">
                  Prenez rendez-vous avec un Dignitaire Hounnon de la Lignée
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                alert("Votre demande de consultation a été transmise avec succès au Dignitaire !");
                setConsultationModalOpen(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Sélectionner le Dignitaire Référent
                </label>
                <select className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500">
                  <option>Togbé Mintoniu bo tozé (Togbegan daho - Siège Central)</option>
                  <option>Dah MONSIA Gbédan (Patriarche - Ouidah)</option>
                  <option>Hounnon Mahugnon DOSSOU (Grand Prêtre - Calavi)</option>
                  <option>Hounnon Houndégnon (Temple Alafia)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Motif spirituel de la consultation
                </label>
                <select className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500">
                  <option>Guidance d'orientation & Bénédiction de vie</option>
                  <option>Protection spirituelle familiale (Alafia)</option>
                  <option>Préparation aux rites d'Atinkindoudou</option>
                  <option>Purification & Dénouement d'entraves</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Mode de consultation souhaité
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="p-3 rounded-xl border border-blue-500 bg-blue-50/70 flex items-center gap-2 cursor-pointer font-bold text-blue-900 transition-all">
                    <input type="radio" name="consult_type" defaultChecked className="accent-blue-600" />
                    <span>Présentiel au Temple</span>
                  </label>
                  <label className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 cursor-pointer font-bold text-slate-700 hover:border-slate-300 transition-all">
                    <input type="radio" name="consult_type" className="accent-blue-600" />
                    <span>Visiophonie Atinsa</span>
                  </label>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                    Offrande rituelle de consultation
                  </span>
                  <span className="font-bold text-base text-[#0A1628]">10 000 FCFA</span>
                </div>
                <span className="px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-800 text-[10px] font-bold">
                  Portefeuille ou Mobile Money
                </span>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg shadow-blue-500/25 transition-all cursor-pointer btn-press"
                >
                  Confirmer et Réserver ma Consultation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 10. MODALE DE DON & OFFRANDE SACRÉE */}
      {donationModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-rose-300 animate-in fade-in zoom-in-95 duration-200">
            <button
              onClick={() => setDonationModalOpen(false)}
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 flex items-center justify-center text-rose-600">
                <Heart className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif text-lg font-bold text-thron-navy">
                  Faire un Don au Temple & Trône
                </h3>
                <p className="text-xs text-slate-500">
                  Soutenez les œuvres caritatives, cultuelles et la communauté
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                alert("Votre don a été reçu et enregistré sous séquestre avec bénédiction du Trône !");
                setDonationModalOpen(false);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Affectation du don
                </label>
                <select className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800">
                  <option>Entretien du Sanctuaire & Lampes Perpétuelles</option>
                  <option>Soutien aux Orphelins & Veuves du Trône</option>
                  <option>Travaux d'Extension du Temple Central</option>
                  <option>Offrande d'Action de Grâce Alafia</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Montant de l'offrande (FCFA)
                </label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {["2000", "5000", "10000", "25000"].map((montant) => (
                    <button
                      key={montant}
                      type="button"
                      className="py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:border-rose-400 hover:bg-rose-50/50 font-bold text-slate-700 text-center transition-colors cursor-pointer"
                    >
                      {montant} F
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  placeholder="Ou saisir un montant libre (ex: 50 000)"
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 font-medium text-slate-800"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Moyen de paiement sécurisé
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="p-3 rounded-xl border border-rose-300 bg-rose-50/50 flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                    <input type="radio" name="pay_mode" defaultChecked className="accent-rose-600" />
                    <span>Mobile Money (Moneroo)</span>
                  </label>
                  <label className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-2 cursor-pointer font-bold text-slate-700">
                    <input type="radio" name="pay_mode" className="accent-rose-600" />
                    <span>Portefeuille Sacré</span>
                  </label>
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="submit"
                  className="flex-1 py-3 bg-gradient-to-r from-rose-600 to-rose-700 text-white rounded-xl font-bold shadow-md hover:from-rose-700 hover:to-rose-800 transition-all cursor-pointer"
                >
                  Faire mon Don avec Bénédiction
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* 9. MODALE DE PARTAGE RÉSEAUX SOCIAUX */}
      {shareModalData.isOpen && (
        <SocialShareModal
          isOpen={shareModalData.isOpen}
          onClose={() => setShareModalData({ isOpen: false, title: "", url: "" })}
          title={shareModalData.title}
          url={shareModalData.url}
        />
      )}

      {/* 10. GOOGLE ONE TAP & NOTIFICATIONS PUSH FIREBASE */}
      <GoogleOneTapAndPush
        currentUser={currentUser}
        onGoogleLoginSuccess={handleLoginSuccess}
      />

      {/* 11. MODALE D'ACTIVATION DE DROITS & PAIEMENT MONEROO / WALLET */}
      <SubscriptionPaywallModal
        currentUserRole={currentUser?.role}
        walletBalance={currentUser?.walletBalance ?? 0}
        onBalanceUpdate={handleBalanceUpdate}
      />
    </main>
  );
}
