"use client";

import React, { useState } from "react";
import { useLocaleCurrency } from "@/lib/localeCurrency";
import {
  Coins,
  CreditCard,
  HeartHandshake,
  Wallet,
  BookOpen,
  BarChart3,
  Flame,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  ArrowLeft,
  Calendar,
  Megaphone,
  Settings,
  Award,
} from "lucide-react";
import { WalletAndSubscriptions } from "./WalletAndSubscriptions";
import { Marketplace } from "./Marketplace";
import { TontinesAndCotisations } from "./TontinesAndCotisations";
import { BibliothequeAndZindo } from "./BibliothequeAndZindo";
import { AnalyticsDashboard } from "./AnalyticsDashboard";
import { LivesAgora } from "./LivesAgora";
import { AnnoncesPanel } from "./AnnoncesPanel";
import { AgendaEventsPanel } from "./AgendaEventsPanel";
import { TempleAdministrationPanel } from "./TempleAdministrationPanel";
import { CampaignsHub } from "./CampaignsHub";

interface ToolsHubProps {
  onNavigateToTree?: () => void;
  onNavigateToTogoun?: () => void;
  walletBalance?: number;
  onBalanceUpdate?: (newBal: number) => void;
  initialToolView?: string | null;
  currentUserRole?: string;
  currentUserGrade?: string;
  currentUserLignee?: string;
  currentUserTemple?: string;
  onAnnounceToTogoun?: (announcement: string) => void;
  isLoggedIn?: boolean;
  isMemberOfLignee?: boolean;
  currentUser?: {
    nom: string;
    prenom: string;
    grade: string;
    lignee: string;
    walletBalance?: number;
    photoUrl?: string;
  } | null;
  onOpenLogin?: () => void;
  onOpenRegister?: () => void;
}

export const ToolsHub: React.FC<ToolsHubProps> = ({
  onNavigateToTree,
  onNavigateToTogoun,
  walletBalance = 0,
  onBalanceUpdate,
  initialToolView = null,
  currentUserRole = "visitor",
  currentUserGrade = "Agbilinon",
  currentUserLignee = "Communauté Thron",
  currentUserTemple = "",
  onAnnounceToTogoun,
  isLoggedIn = false,
  isMemberOfLignee = false,
  currentUser = null,
  onOpenLogin,
  onOpenRegister,
}) => {
  // Vue active dans les outils (null = menu principal de la boîte à outils)
  const [activeToolView, setActiveToolView] = useState<string | null>(initialToolView);
  const { formatPrice } = useLocaleCurrency();

  // Synchronisation avec le permalien (?tab=outils&tool=...)
  const openTool = (toolId: string | null) => {
    setActiveToolView(toolId);
    if (typeof window !== "undefined") {
      const url = toolId ? `/?tab=outils&tool=${toolId}` : "/?tab=outils";
      window.history.pushState({ tab: "outils", tool: toolId }, "", url);
    }
  };

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const toolParam = params.get("tool");
      setActiveToolView(toolParam || null);
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  // Synchronisation si initialToolView change
  React.useEffect(() => {
    if (initialToolView) {
      setActiveToolView(initialToolView);
    }
  }, [initialToolView]);

  const isTempleOrLineage =
    currentUserRole === "lineage_admin" || currentUserRole === "master_admin";

  const tools = [
    {
      id: "wallet",
      title: "Portefeuille Wallet",
      desc: "Solde converti automatiquement, recharges Moneroo / Mobile Money et grand livre.",
      icon: Wallet,
      color: "from-blue-600 to-blue-800",
      badge: isLoggedIn ? formatPrice(walletBalance) : "Connexion requise",
    },
    ...(isTempleOrLineage
      ? [
          {
            id: "abonnement",
            title: "Abonnement",
            desc: "Formules et gestion d'abonnement réservées aux comptes temples et lignées.",
            icon: Award,
            color: "from-[#0A1628] to-blue-900",
            badge: "Temple / Lignée",
          },
        ]
      : []),
    {
      id: "tontines",
      title: "Tontines",
      desc: "Tontines rotatives, périodiques ou de cérémonie gérées par les temples et lignées.",
      icon: Coins,
      color: "from-[#0A1628] to-[#1E40AF]",
      badge: "Épargne",
    },
    {
      id: "cotisations",
      title: "Cotisations",
      desc: "Dîmes annuelles, cotisations communautaires et suivi des reçus.",
      icon: CreditCard,
      color: "from-blue-700 to-[#0A1628]",
      badge: "Lignée",
    },
    {
      id: "dons",
      title: "Dons",
      desc: "Offrandes ponctuelles ou récurrentes en soutien aux temples et cérémonies.",
      icon: HeartHandshake,
      color: "from-blue-600 to-blue-800",
      badge: "Soutien",
    },
    {
      id: "cagnotte",
      title: "Cagnotte / Allodo",
      desc: "Mobilisations des temples (construction, cérémonie, santé, aide) avec relai Live.",
      icon: HeartHandshake,
      color: "from-[#0A1628] to-blue-700",
      badge: "Allodo",
    },
    {
      id: "zindo",
      title: "Zindo",
      desc: "Lancez un Zindo avec mise de départ au profit d'un temple bénéficiaire.",
      icon: Flame,
      color: "from-blue-600 to-[#0A1628]",
      badge: "Collecte",
    },
    {
      id: "ceremonies",
      title: "Cérémonies",
      desc: "Organisation, invitations et suivi des cérémonies cultuelles.",
      icon: Flame,
      color: "from-[#0A1628] to-slate-800",
      badge: "Culte",
    },
    {
      id: "annonces",
      title: "Annonces",
      desc: "Diffuser et consulter les annonces officielles sur Togoun et les temples.",
      icon: Megaphone,
      color: "from-blue-700 to-slate-900",
      badge: "Officiel",
    },
    {
      id: "administration",
      title: "Administrations et droits",
      desc: "Validation des membres, gestion des rôles, grades et autorisations.",
      icon: ShieldCheck,
      color: "from-[#0A1628] to-blue-900",
      badge: "Droits",
    },
    {
      id: "parametrages",
      title: "Parametrages",
      desc: "Identité, sécurité, langue, devise, notifications et préférences du compte.",
      icon: Settings,
      color: "from-slate-800 to-[#0A1628]",
      badge: "Compte",
    },
    {
      id: "agenda",
      title: "Agenda",
      desc: "Calendrier communautaire des rencontres, fêtes et événements.",
      icon: Calendar,
      color: "from-blue-600 to-blue-800",
      badge: "Calendrier",
    },
    {
      id: "yesoufifo",
      title: "Yesoufifo ou Rituels",
      desc: "Dates d'Atinkindoudou, Yesoufifo, rituels et planification sacrée.",
      icon: Sparkles,
      color: "from-[#0A1628] to-[#1E40AF]",
      badge: "Rituels",
    },
    {
      id: "analytics",
      title: "Statistiques",
      desc: "Suivi des membres, publications, cotisations, finances et audience.",
      icon: BarChart3,
      color: "from-blue-700 to-slate-900",
      badge: "Données",
    },
  ];

  // Verrouillage strict dès l'entrée sur /?tab=outils si l'utilisateur n'est pas connecté
  if (!isLoggedIn) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4 shadow-subtle">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h2 className="font-serif text-2xl font-bold text-[#0A1628]">
            Espace réservé aux membres connectés
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Connectez-vous ou créez votre compte gratuit pour accéder à votre Portefeuille, aux Tontines, aux Cotisations, à l&apos;Agenda et aux outils de votre lignée.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenLogin}
              className="min-h-[48px] px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={onOpenRegister || onOpenLogin}
              className="min-h-[48px] px-6 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-sm font-bold cursor-pointer"
            >
              Créer un compte
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Si un sous-outil est ouvert, on affiche la vue dédiée
  if (activeToolView) {
    const requiresLineage = ["tontines", "analytics"].includes(activeToolView);
    if (requiresLineage && !isMemberOfLignee) {
      return (
        <div className="max-w-xl mx-auto px-4 py-8 space-y-4">
          <button
            type="button"
            onClick={() => openTool(null)}
            className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Retour à la Boîte à Outils
          </button>
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
            <h3 className="font-serif text-xl font-bold text-[#0A1628]">
              Réservé aux membres d&apos;une lignée
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Les Tontines, Cotisations et Statistiques de lignée sont accessibles uniquement après rattachement validé à une lignée spirituelle.
            </p>
            <button
              type="button"
              onClick={onNavigateToTree}
              className="min-h-[44px] px-6 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              Choisir ma lignée
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 flex items-center justify-between">
          <button
            onClick={() => openTool(null)}
            className="flex items-center gap-2 px-4 py-2 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Retour à la Boîte à Outils
          </button>
        </div>

        {activeToolView === "wallet" && (
          <WalletAndSubscriptions
            section="wallet"
            initialBalance={walletBalance}
            ligneeName={currentUserLignee}
            currentGrade={currentUserGrade}
            onBalanceUpdate={onBalanceUpdate}
          />
        )}
        {activeToolView === "abonnement" && (
          <WalletAndSubscriptions
            section="abonnement"
            initialBalance={walletBalance}
            ligneeName={currentUserLignee}
            currentGrade={currentUserGrade}
            onBalanceUpdate={onBalanceUpdate}
          />
        )}
        {activeToolView === "marketplace" && (
          <Marketplace
            currentUser={currentUser}
            onOpenLogin={onOpenLogin}
            onBalanceUpdate={onBalanceUpdate}
          />
        )}
        {activeToolView === "tontines" && (
          <TontinesAndCotisations
            section="tontines"
            currentUserRole={currentUserRole}
            currentUserGrade={currentUserGrade}
            currentUserLignee={currentUserLignee}
            currentUserTemple={currentUserTemple}
            userWalletBalance={walletBalance}
            onBalanceUpdate={onBalanceUpdate}
            onAnnounceToTogoun={onAnnounceToTogoun}
          />
        )}
        {activeToolView === "cotisations" && (
          <TontinesAndCotisations
            section="cotisations"
            currentUserRole={currentUserRole}
            currentUserGrade={currentUserGrade}
            currentUserLignee={currentUserLignee}
            currentUserTemple={currentUserTemple}
            userWalletBalance={walletBalance}
            onBalanceUpdate={onBalanceUpdate}
            onAnnounceToTogoun={onAnnounceToTogoun}
          />
        )}
        {activeToolView === "dons" && (
          <TontinesAndCotisations
            section="dons"
            currentUserRole={currentUserRole}
            currentUserGrade={currentUserGrade}
            currentUserLignee={currentUserLignee}
            currentUserTemple={currentUserTemple}
            userWalletBalance={walletBalance}
            onBalanceUpdate={onBalanceUpdate}
            onAnnounceToTogoun={onAnnounceToTogoun}
          />
        )}
        {activeToolView === "cagnotte" && (
          <CampaignsHub
            mode="cagnotte"
            currentUserRole={currentUserRole}
            currentUserGrade={currentUserGrade}
            walletBalance={walletBalance}
            onBalanceUpdate={onBalanceUpdate}
            onLaunchLiveForCampaign={() => openTool("lives")}
          />
        )}
        {activeToolView === "zindo" && (
          <CampaignsHub
            mode="zindo"
            currentUserRole={currentUserRole}
            currentUserGrade={currentUserGrade}
            walletBalance={walletBalance}
            onBalanceUpdate={onBalanceUpdate}
            onLaunchLiveForCampaign={() => openTool("lives")}
          />
        )}
        {activeToolView === "lives" && <LivesAgora onClose={() => openTool(null)} />}
        {activeToolView === "agenda" && <AgendaEventsPanel section="agenda" />}
        {activeToolView === "ceremonies" && <AgendaEventsPanel section="ceremonies" />}
        {activeToolView === "yesoufifo" && <AgendaEventsPanel section="yesoufifo" />}
        {activeToolView === "annonces" && <AnnoncesPanel />}
        {activeToolView === "administration" && (
          <TempleAdministrationPanel onNavigateToTree={onNavigateToTree} />
        )}
        {activeToolView === "parametrages" && (
          <div className="max-w-3xl mx-auto px-3 sm:px-6">
            <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-2xl bg-slate-100 text-[#0A1628] flex items-center justify-center">
                  <Settings className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-bold text-base text-[#0A1628]">Parametrages du compte</h3>
                  <p className="text-xs text-slate-500">
                    Modifiez votre photo, votre email, votre mot de passe, la langue, la devise et le mode sombre/clair depuis votre Profil et l&apos;en-tête.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Compte actif</span>
                  <strong className="text-[#0A1628]">{currentUser?.prenom} {currentUser?.nom}</strong>
                  <p className="text-slate-500 mt-0.5">{currentUserGrade} • {currentUserLignee}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Temple rattaché</span>
                  <strong className="text-[#0A1628]">{currentUserTemple || "Aucun temple"}</strong>
                  <p className="text-slate-500 mt-0.5">Rôle : {currentUserRole}</p>
                </div>
              </div>
            </div>
          </div>
        )}
        {activeToolView === "bibliotheque" && (
          <BibliothequeAndZindo
            walletBalance={walletBalance}
            currentUser={currentUser}
            onOpenLogin={onOpenLogin}
            onBalanceUpdate={onBalanceUpdate}
          />
        )}
        {activeToolView === "analytics" && <AnalyticsDashboard />}
      </div>
    );
  }

  // MENU GÉNÉRAL DE LA BOÎTE À OUTILS
  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-6">
      {/* EN-TÊTE ÉPURÉ : TITRE « Boite à Outils » + SOLDE WALLET EN FACE (SANS TRONCATURE 320px) */}
      <div className="bg-[#0A1628] rounded-3xl px-4 py-3.5 sm:px-6 sm:py-5 text-white border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="min-w-0">
            <h2 className="font-serif text-base min-[360px]:text-lg sm:text-2xl font-bold text-white whitespace-nowrap">
              Boite à Outils
            </h2>
            <p className="text-[11px] text-blue-200/80">
              Wallet, Tontines, Cérémonies &amp; Agenda
            </p>
          </div>

          {/* SOLDE WALLET EN FACE */}
          <button
            type="button"
            onClick={() => openTool("wallet")}
            className="bg-white/10 hover:bg-white/15 backdrop-blur-md rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 border border-blue-500/25 flex items-center gap-2 cursor-pointer transition-all flex-shrink-0"
            title="Cliquez pour gérer votre Wallet"
          >
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold flex-shrink-0">
              <Wallet className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div className="text-left">
              <span className="text-[9px] text-blue-200 uppercase tracking-wider block leading-none">Solde Wallet</span>
              <span className="font-serif text-xs sm:text-base font-bold text-blue-100 leading-tight whitespace-nowrap">
                {formatPrice(walletBalance)}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* GRILLE DES OUTILS INTERACTIFS (2 PAR LIGNE SUR MOBILE — PERMALIENS ACTIFS) */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
        {tools.map((t) => {
          const Icon = t.icon;

          return (
            <div
              key={t.id}
              onClick={() => openTool(t.id)}
              className="bg-white rounded-2xl p-4 border border-thron-border shadow-sm hover:shadow-md hover:border-blue-500/30 transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div
                    className={`w-10 h-10 rounded-xl bg-gradient-to-br ${t.color} text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {t.badge}
                  </span>
                </div>

                <h3 className="font-serif font-bold text-sm text-thron-navy group-hover:text-thron-blue transition-colors">
                  {t.title}
                </h3>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  {t.desc}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-thron-blue">
                <span>Ouvrir l'outil</span>
                <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
