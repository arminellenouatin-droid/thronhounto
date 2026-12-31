"use client";

import React, { useState, useEffect } from "react";
import {
  Crown,
  Users,
  Heart,
  Calendar,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  MapPin,
  Clock,
  ArrowRight,
  Bell,
  CheckCircle2,
  AlertCircle,
  Coins,
  CreditCard,
  MessageSquare,
  Building2,
  X,
  ExternalLink,
  Search,
  RotateCcw,
  Filter,
  BarChart3,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { VoiceGuideButton } from "./VoiceGuideButton";
import type { PreselectedTempleContext } from "./RegistrationModal";

// ============================================================================
// DONNÉES DES 10 PREMIÈRES TÊTES DE LA LIGNÉE (POUR L'ANIMATION EN FONDU)
// ============================================================================
export interface LigneeHead {
  id: string;
  nomComplet: string;
  titreSpirituel: string;
  poste: string;
  grade: string;
  photoUrl: string;
  temple: string;
  biographieCourte: string;
}

export const DIX_TETES_MANTINKPON: LigneeHead[] = [
  {
    id: "t1",
    nomComplet: "MONSIA Serge",
    titreSpirituel: "Togbé Mintoniu bo tozé",
    poste: "Maître Suprême & Héritier Coiffant le Trône",
    grade: "Togbegan daho",
    photoUrl: "/images/avatars/avatar-homme.svg",
    temple: "Siège Central Mantinkpon ò",
    biographieCourte: "Gardien suprême de la Lignée Mantinkpon ò.",
  },
  {
    id: "t2",
    nomComplet: "Hounnongangan Atchèdédji",
    titreSpirituel: "Hounnongangan Atchèdédji",
    poste: "Responsable de Branche sous Lignée Mantinkpon ò",
    grade: "Hounnongangan",
    photoUrl: "/images/avatars/avatar-homme.svg",
    temple: "Temple de Sèhoun (Abomey) & Temple Finangnon, Konkondji (Savalou)",
    biographieCourte: "Branche directe sous la Lignée Mantinkpon ò avec deux temples (Abomey et Savalou).",
  },
  {
    id: "t3",
    nomComplet: "Hounnongan Gbédossou",
    titreSpirituel: "Hounnongan Gbédossou",
    poste: "Responsable de Branche sous Hounnongangan Atchèdédji",
    grade: "Hounnongan",
    photoUrl: "/images/avatars/avatar-homme.svg",
    temple: "Temple Hounnongan Gbédossou — Tohizanli (Djègbé, Abomey)",
    biographieCourte: "Branche rattachée à Hounnongangan Atchèdédji, située à Tohizanli, arrondissement de Djègbé (Abomey).",
  },
  {
    id: "t4",
    nomComplet: "Quentin DAVAKAN",
    titreSpirituel: "Hounnon Sèmèvo",
    poste: "Responsable de Temple & Administrateur SaaS",
    grade: "Hounnon",
    photoUrl: "/images/profiles/hounnon-semevo.jpg",
    temple: "Temple Hounnon Sèmèvo — Tohizanli (Abomey)",
    biographieCourte: "Branche sous Hounnongan Gbédossou, située à Tohizanli (Abomey).",
  },
];

// ============================================================================
// DONNÉES DES COURANTS & LIGNÉES ABONNÉES (POUR LE VISITEUR)
// ============================================================================
export interface SubscribedLineage {
  id: string;
  nom: string;
  entityType: "lignee" | "temple" | "communaute";
  ligneeParente: string;
  courant: string;
  superieurNom: string;
  superieurTitre: string;
  superieurPhoto: string;
  formuleAbonnement: "Assiata" | "Togoundaho" | "Togounkpevi";
  ville: string;
  pays: string;
  departement?: string;
  commune?: string;
  arrondissement?: string;
  quartier?: string;
  lienLocalisation?: string;
  localisation: string;
  nbFideles: number;
  activitesDescription: string;
  horaires: string;
  templesCount: number;
  description: string;
  rawTempleId?: string;
  courantId?: string;
  ligneeId?: string;
  gradeResponsable?: string;
  responsableUserId?: string;
}

export const LIGNEES_ABONNEES: SubscribedLineage[] = [
  {
    id: "lig-1",
    nom: "Lignée Mantinkpon ò",
    entityType: "lignee",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Togbé Mintoniu bo tozé (Serge MONSIA)",
    superieurTitre: "Togbegan daho • Maître Suprême Coiffant le Trône",
    superieurPhoto: "/images/avatars/avatar-homme.svg",
    formuleAbonnement: "Assiata",
    ville: "Abomey",
    pays: "Bénin",
    departement: "Zou",
    commune: "Abomey",
    localisation: "Bénin",
    nbFideles: 4,
    activitesDescription: "Lignée officielle du courant Thron Kpéto Déka Alafia.",
    horaires: "Selon le calendrier de chaque temple",
    templesCount: 4,
    description: "Siège historique fondé par Feu Mantinkpon ò Adjikanmahoutokounon MONSIA.",
  },
  {
    id: "tmp-atchededji-sehoun",
    nom: "Temple Hounnongangan Atchèdédji — Sèhoun",
    entityType: "temple",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Hounnongangan Atchèdédji",
    superieurTitre: "Hounnongangan • Branche sous Lignée Mantinkpon ò",
    superieurPhoto: "/images/avatars/avatar-homme.svg",
    formuleAbonnement: "Togoundaho",
    ville: "Abomey",
    pays: "Bénin",
    departement: "Zou",
    commune: "Abomey",
    arrondissement: "Sèhoun",
    quartier: "Sèhoun",
    lienLocalisation: "https://maps.google.com/?q=Sehoun,Abomey,Benin",
    localisation: "Sèhoun, Commune d'Abomey (Zou), Bénin",
    nbFideles: 1,
    activitesDescription: "Temple de la branche Hounnongangan Atchèdédji (Commune d'Abomey).",
    horaires: "Selon le calendrier du temple",
    templesCount: 1,
    description: "Premier temple de la branche Hounnongangan Atchèdédji sous la Lignée Mantinkpon ò, situé à Sèhoun dans la commune d'Abomey.",
  },
  {
    id: "tmp-atchededji-konkondji",
    nom: "Temple Hounnongangan Atchèdédji — Finangnon (Konkondji)",
    entityType: "temple",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Hounnongangan Atchèdédji",
    superieurTitre: "Hounnongangan • Branche sous Lignée Mantinkpon ò",
    superieurPhoto: "/images/avatars/avatar-homme.svg",
    formuleAbonnement: "Togoundaho",
    ville: "Savalou",
    pays: "Bénin",
    departement: "Collines",
    commune: "Savalou",
    arrondissement: "Savalou",
    quartier: "Finangnon, Konkondji",
    lienLocalisation: "https://maps.google.com/?q=Konkondji,Savalou,Benin",
    localisation: "Finangnon, Konkondji, Commune de Savalou (Collines), Bénin",
    nbFideles: 1,
    activitesDescription: "Temple de la branche Hounnongangan Atchèdédji (Commune de Savalou).",
    horaires: "Selon le calendrier du temple",
    templesCount: 1,
    description: "Second temple de la branche Hounnongangan Atchèdédji sous la Lignée Mantinkpon ò, situé à Finangnon, Konkondji dans la commune de Savalou.",
  },
  {
    id: "tmp-gbedossou-tohizanli",
    nom: "Temple Hounnongan Gbédossou — Tohizanli",
    entityType: "temple",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Hounnongan Gbédossou",
    superieurTitre: "Hounnongan • Branche sous Hounnongangan Atchèdédji",
    superieurPhoto: "/images/avatars/avatar-homme.svg",
    formuleAbonnement: "Togoundaho",
    ville: "Abomey",
    pays: "Bénin",
    departement: "Zou",
    commune: "Abomey",
    arrondissement: "Djègbé",
    quartier: "Tohizanli",
    lienLocalisation: "https://maps.google.com/?q=Tohizanli,Djegbe,Abomey,Benin",
    localisation: "Quartier Tohizanli, Arr. Djègbé, Commune d'Abomey (Zou), Bénin",
    nbFideles: 1,
    activitesDescription: "Temple de la branche Hounnongan Gbédossou (Arrondissement de Djègbé, Abomey).",
    horaires: "Selon le calendrier du temple",
    templesCount: 1,
    description: "Temple de la branche Hounnongan Gbédossou (rattachée à Hounnongangan Atchèdédji, Lignée Mantinkpon ò), situé à Tohizanli, arrondissement de Djègbé, Abomey.",
  },
  {
    id: "tmp-semevo-tohizanli",
    nom: "Temple Hounnon Sèmèvo — Tohizanli",
    entityType: "temple",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Hounnon Sèmèvo (Quentin DAVAKAN)",
    superieurTitre: "Hounnon • Super-Admin SaaS & Responsable du Temple",
    superieurPhoto: "/images/profiles/hounnon-semevo.jpg",
    formuleAbonnement: "Togounkpevi",
    ville: "Abomey",
    pays: "Bénin",
    departement: "Zou",
    commune: "Abomey",
    arrondissement: "Djègbé",
    quartier: "Tohizanli",
    lienLocalisation: "https://maps.google.com/?q=Tohizanli,Abomey,Benin",
    localisation: "Quartier Tohizanli, Commune d'Abomey (Zou), Bénin",
    nbFideles: 1,
    activitesDescription: "Temple de la branche Hounnon Sèmèvo (Tohizanli, Abomey).",
    horaires: "Selon le calendrier du temple",
    templesCount: 1,
    description: "Temple de la branche Hounnon Sèmèvo (rattachée à Hounnongan Gbédossou, sous Hounnongangan Atchèdédji, Lignée Mantinkpon ò), situé à Tohizanli, Abomey.",
  },
];

// ============================================================================
// PROPS DU COMPOSANT
// ============================================================================
interface LigneeLandingViewProps {
  isMember: boolean;
  currentUser?: {
    nom: string;
    prenom: string;
    grade: string;
    lignee: string;
    temple: string;
    role: string;
    photoUrl?: string;
  };
  onOpenConsultationModal?: () => void;
  onOpenDonationModal?: () => void;
  onOpenMemberRegistration?: (temple?: PreselectedTempleContext) => void;
  onNavigateToCotisations?: () => void;
  onNavigateToTontines?: () => void;
}

export const LigneeLandingView: React.FC<LigneeLandingViewProps> = ({
  isMember,
  currentUser,
  onOpenConsultationModal,
  onOpenDonationModal,
  onOpenMemberRegistration,
  onNavigateToCotisations,
  onNavigateToTontines,
}) => {
  // Index de la tête active pour l'animation en fondu (Member Mode)
  const [activeHeadIndex, setActiveHeadIndex] = useState(0);
  const [isAutoFading, setIsAutoFading] = useState(true);

  // Modal détaillée d'une lignée pour visiteur
  const [selectedLineageForDetail, setSelectedLineageForDetail] = useState<SubscribedLineage | null>(null);

  // Annuaire dynamique (lignées + temples réels chargés depuis Neon /api/temples)
  const [directoryItems, setDirectoryItems] = useState<SubscribedLineage[]>(LIGNEES_ABONNEES);
  const [showDirectoryFilters, setShowDirectoryFilters] = useState(false);
  const [siteStats, setSiteStats] = useState<{
    fidelesCount: number;
    ligneesCount: number;
    templesCount: number;
    hounnonsCount: number;
    postsCount: number;
    paysCount: number;
  }>({
    fidelesCount: 0,
    ligneesCount: 1,
    templesCount: 0,
    hounnonsCount: 0,
    postsCount: 0,
    paysCount: 1,
  });

  useEffect(() => {
    let active = true;
    fetch("/api/stats/members", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        setSiteStats({
          fidelesCount: Number(data.fidelesCount ?? data.count ?? 0),
          ligneesCount: Number(data.ligneesCount ?? 1),
          templesCount: Number(data.templesCount ?? 0),
          hounnonsCount: Number(data.hounnonsCount ?? 0),
          postsCount: Number(data.postsCount ?? 0),
          paysCount: Number(data.paysCount ?? 1),
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/temples")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.success || !Array.isArray(data.temples)) return;
        const dbTemples: SubscribedLineage[] = data.temples.map((t: any) => ({
          id: `db-${t.id}`,
          rawTempleId: String(t.id),
          courantId: t.courant_id ? String(t.courant_id) : undefined,
          ligneeId: t.lignee_id ? String(t.lignee_id) : undefined,
          gradeResponsable: t.grade_responsable || "Hounnon",
          responsableUserId: t.responsable_user_id ? String(t.responsable_user_id) : undefined,
          nom: t.nom,
          entityType: "temple",
          ligneeParente: t.lignee_nom || "Lignée Mantinkpon ò",
          courant: t.courant_nom || "Thron Kpéto Déka Alafia",
          superieurNom: t.responsable_nom || "Responsable de Temple",
          superieurTitre: `${t.grade_responsable || "Hounnon"} • Branche sous ${t.branche_parente_nom || "Lignée Mantinkpon ò"}`,
          superieurPhoto:
            t.responsable_photo && !String(t.responsable_photo).includes("unsplash.com")
              ? t.responsable_photo
              : "/images/avatars/avatar-homme.svg",
          formuleAbonnement: "Togoundaho",
          ville: t.commune || "Abomey",
          pays: t.pays || "Bénin",
          departement: t.departement || undefined,
          commune: t.commune || undefined,
          arrondissement: t.arrondissement || undefined,
          quartier: t.quartier || undefined,
          lienLocalisation: t.lien_localisation || undefined,
          localisation: [t.quartier, t.arrondissement, t.commune, t.departement, t.pays]
            .filter(Boolean)
            .join(", "),
          nbFideles: 100,
          activitesDescription:
            "Cérémonies rituelles, initiations, consultations spirituelles et prières communautaires.",
          horaires: "Dimanches 09h30",
          templesCount: 1,
          description: `Temple officiel enregistré sous ${t.branche_parente_nom || "Lignée Mantinkpon ò"}, dirigé par ${t.responsable_nom}.`,
        }));

        // Fusionner sans doublons (priorité aux données live de Neon)
        const existingNames = new Set(dbTemples.map((item) => item.nom.toLowerCase()));
        const merged = [
          ...LIGNEES_ABONNEES.filter((item) => item.entityType === "lignee"),
          ...dbTemples,
          ...LIGNEES_ABONNEES.filter(
            (item) => item.entityType !== "lignee" && !existingNames.has(item.nom.toLowerCase())
          ),
        ];
        setDirectoryItems(merged);
      })
      .catch(() => {
        // Fallback silencieux sur LIGNEES_ABONNEES
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Filtres annuaire pour visiteur non connecté ou sans communauté
  const [directorySearch, setDirectorySearch] = useState("");
  const [filterEntityType, setFilterEntityType] = useState<"tous" | "lignee" | "temple" | "communaute">("tous");
  const [filterLignee, setFilterLignee] = useState<string>("toutes");
  const [filterVille, setFilterVille] = useState<string>("toutes");
  const [filterPays, setFilterPays] = useState<string>("tous");
  const [filterCourant, setFilterCourant] = useState<string>("tous");

  const uniqueLigneess = Array.from(new Set(directoryItems.map((i) => i.ligneeParente)));
  const uniqueVilles = Array.from(new Set(directoryItems.map((i) => i.ville)));
  const uniquePays = Array.from(new Set(directoryItems.map((i) => i.pays)));
  const uniqueCourants = [
    "Thron Kpéto Déka Alafia",
    "Thron kpétové",
    "Thron gokaodja kpéto déka",
  ];

  const filteredDirectory = directoryItems.filter((item) => {
    if (filterEntityType !== "tous" && item.entityType !== filterEntityType) return false;
    if (filterLignee !== "toutes" && item.ligneeParente !== filterLignee) return false;
    if (filterVille !== "toutes" && item.ville !== filterVille) return false;
    if (filterPays !== "tous" && item.pays !== filterPays) return false;
    if (filterCourant !== "tous" && item.courant !== filterCourant) return false;
    if (directorySearch.trim()) {
      const q = directorySearch.trim().toLowerCase();
      const hay = `${item.nom} ${item.ligneeParente} ${item.courant} ${item.superieurNom} ${item.ville} ${item.pays} ${item.departement || ""} ${item.commune || ""} ${item.arrondissement || ""} ${item.quartier || ""} ${item.localisation} ${item.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const resetDirectoryFilters = () => {
    setDirectorySearch("");
    setFilterEntityType("tous");
    setFilterLignee("toutes");
    setFilterVille("toutes");
    setFilterPays("tous");
    setFilterCourant("tous");
  };

  // Activités de la lignée (vide par défaut, alimenté par les créations réelles)
  const [activities] = useState<
    Array<{
      id: string;
      titre: string;
      type: string;
      date: string;
      lieu: string;
      statut: "a_venir" | "en_cours" | "deja_passee";
      description: string;
    }>
  >([]);

  // Communications officielles (vide par défaut, alimenté par les annonces réelles)
  const [communications] = useState<
    Array<{
      id: string;
      titre: string;
      auteur: string;
      grade: string;
      date: string;
      contenu: string;
      urgent: boolean;
    }>
  >([]);

  // Carrousel des activités : index de défilement
  const [activityIndex, setActivityIndex] = useState(0);

  // Rotation automatique en fondu toutes les 6 secondes pour les 10 têtes
  useEffect(() => {
    if (!isMember || !isAutoFading) return;
    const interval = setInterval(() => {
      setActiveHeadIndex((prev) => (prev + 1) % DIX_TETES_MANTINKPON.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [isMember, isAutoFading]);

  const activeHead = DIX_TETES_MANTINKPON[activeHeadIndex];

  // ==========================================================================
  // 1. CAS VISITEUR (NON-FIDÈLE)
  // ==========================================================================
  if (!isMember) {
    const hasActiveFilters =
      directorySearch.trim() !== "" ||
      filterEntityType !== "tous" ||
      filterLignee !== "toutes" ||
      filterVille !== "toutes" ||
      filterPays !== "tous" ||
      filterCourant !== "tous";

    const totalLignees = directoryItems.filter((i) => i.entityType === "lignee").length;
    const totalTemples = directoryItems.filter((i) => i.entityType === "temple").length;
    const totalCommunautes = directoryItems.filter((i) => i.entityType === "communaute").length;

    const entityBadgeLabel = (type: SubscribedLineage["entityType"]) =>
      type === "lignee" ? "Lignée" : type === "temple" ? "Temple" : "Communauté";

    const entityBadgeClass = (type: SubscribedLineage["entityType"]) =>
      type === "lignee"
        ? "bg-[#0A1628] text-white border-[#0A1628]"
        : type === "temple"
          ? "bg-blue-600 text-white border-blue-600"
          : "bg-blue-50 text-blue-800 border-blue-200";

    return (
      <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-6 animate-in fade-in duration-500">
        {/* TITRE « COURANTS » + CARROUSEL MINIMALISTE DES 3 COURANTS */}
        <section aria-label="Courants officiels" className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-serif font-extrabold text-base sm:text-lg text-[#0A1628]">Courants</h2>
            {filterCourant !== "tous" && (
              <button
                type="button"
                onClick={() => setFilterCourant("tous")}
                className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
              >
                Voir tous
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 snap-x no-scrollbar">
            {["Thron Kpéto Déka Alafia", "Thron kpétové", "Thron gokaodja kpéto déka"].map((c, idx) => {
              const active = filterCourant === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFilterCourant(active ? "tous" : c)}
                  className={`min-w-[210px] snap-start px-4 py-3 rounded-2xl border text-left transition-all cursor-pointer ${
                    active
                      ? "bg-[#0A1628] text-white border-[#0A1628] shadow-md"
                      : "bg-white text-[#0A1628] border-slate-200 hover:border-blue-400"
                  }`}
                >
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${active ? "text-blue-300" : "text-blue-600"}`}>
                    Courant {idx + 1}
                  </span>
                  <p className="text-xs font-extrabold mt-0.5 line-clamp-1">{c}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* BARRE COMPACTE AVEC ICÔNE FILTRE (TOUS LES FILTRES RANGÉS DEDANS) */}
        <section
          aria-label="Filtres des lignées, temples et communautés"
          className="bg-white rounded-2xl p-3.5 sm:p-4 border border-slate-200 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black text-[#0A1628] tracking-tight truncate">
                Lignées, Temples &amp; Communautés
              </h1>
              <p className="text-[11px] font-semibold text-slate-500">
                {filteredDirectory.length} {filteredDirectory.length > 1 ? "résultats" : "résultat"} sur {directoryItems.length} inscrits
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetDirectoryFilters}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                  title="Réinitialiser les filtres"
                  aria-label="Réinitialiser les filtres"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowDirectoryFilters((v) => !v)}
                aria-expanded={showDirectoryFilters}
                aria-label="Ouvrir les filtres"
                className={`relative inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  showDirectoryFilters || hasActiveFilters
                    ? "bg-[#0A1628] text-white border-[#0A1628]"
                    : "bg-slate-50 hover:bg-slate-100 text-[#0A1628] border-slate-200"
                }`}
              >
                <Filter className="w-4 h-4" />
                <span>Filtres</span>
                {hasActiveFilters && (
                  <span className="w-2 h-2 rounded-full bg-blue-400" />
                )}
              </button>
            </div>
          </div>

          {showDirectoryFilters && (
            <div className="pt-3 border-t border-slate-100 space-y-3 animate-in fade-in duration-150">
              {/* Champ de recherche libre */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={directorySearch}
                  onChange={(e) => setDirectorySearch(e.target.value)}
                  placeholder="Rechercher un temple, une lignée, un maître, une ville ou un pays..."
                  aria-label="Rechercher un temple, une lignée, une communauté, une ville ou un pays"
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 transition-all"
                />
                {directorySearch && (
                  <button
                    type="button"
                    onClick={() => setDirectorySearch("")}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-[#0A1628] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Onglets rapides par catégorie */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "tous", label: `Tout (${directoryItems.length})` },
                    { id: "lignee", label: `Lignées (${totalLignees})` },
                    { id: "temple", label: `Temples (${totalTemples})` },
                    { id: "communaute", label: `Communautés (${totalCommunautes})` },
                  ] as const
                ).map((tab) => {
                  const active = filterEntityType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterEntityType(tab.id)}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? "bg-[#0A1628] text-white border-[#0A1628]"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-500"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Filtres déroulants : Lignée, Ville, Pays, Courant */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div>
                  <label htmlFor="filter-lignee" className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Lignée
                  </label>
                  <select
                    id="filter-lignee"
                    value={filterLignee}
                    onChange={(e) => setFilterLignee(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0A1628]"
                  >
                    <option value="toutes">Toutes les lignées</option>
                    {uniqueLigneess.map((lig) => (
                      <option key={lig} value={lig}>
                        {lig}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="filter-ville" className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Ville
                  </label>
                  <select
                    id="filter-ville"
                    value={filterVille}
                    onChange={(e) => setFilterVille(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0A1628]"
                  >
                    <option value="toutes">Toutes les villes</option>
                    {uniqueVilles.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="filter-pays" className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Pays
                  </label>
                  <select
                    id="filter-pays"
                    value={filterPays}
                    onChange={(e) => setFilterPays(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0A1628]"
                  >
                    <option value="tous">Tous les pays</option>
                    {uniquePays.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="filter-courant" className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Courant Spirituel
                  </label>
                  <select
                    id="filter-courant"
                    value={filterCourant}
                    onChange={(e) => setFilterCourant(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0A1628]"
                  >
                    <option value="tous">Tous les courants</option>
                    {uniqueCourants.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* CARROUSEL MANUEL DES STATISTIQUES RÉELLES DE LA PLATEFORME */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-blue-600" /> Statistiques de la communauté
            </h2>
            <span className="text-[10px] font-semibold text-slate-400">Faites glisser →</span>
          </div>
          <div className="flex items-center gap-3 overflow-x-auto pb-2 snap-x no-scrollbar">
            {[
              { label: "Fidèles & Membres", value: siteStats.fidelesCount, icon: Users, sub: "Inscrits sur le site" },
              { label: "Lignées officielles", value: Math.max(siteStats.ligneesCount, totalLignees), icon: Crown, sub: "Branches mères" },
              { label: "Temples inscrits", value: Math.max(siteStats.templesCount, totalTemples), icon: Building2, sub: "Communautés actives" },
              { label: "Hounnons & Dignitaires", value: siteStats.hounnonsCount, icon: ShieldCheck, sub: "Têtes spirituelles" },
              { label: "Pays représentés", value: Math.max(siteStats.paysCount, uniquePays.length), icon: MapPin, sub: "Présence mondiale" },
              { label: "Publications Togoun", value: siteStats.postsCount, icon: MessageSquare, sub: "Partages communautaires" },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className="min-w-[165px] sm:min-w-[190px] snap-start rounded-2xl bg-[#0A1628] text-white p-4 border border-slate-800 shadow-sm flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xl sm:text-2xl font-black text-white">
                      {stat.value.toLocaleString("fr-FR")}
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white leading-tight">{stat.label}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{stat.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* LISTE COMPLÈTE DES LIGNÉES, TEMPLES ET COMMUNAUTÉS INSCRITS */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                Annuaire Complet Inscrit sur la Plateforme
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-[#0A1628]">
                Lignées, Temples & Communautés Thron
              </h2>
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Choisissez un temple ou une communauté pour rejoindre sa lignée
            </span>
          </div>

          {filteredDirectory.length === 0 ? (
            <div className="bg-white rounded-3xl p-10 border border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-[#0A1628]">
                Aucune lignée, temple ou communauté ne correspond à votre recherche
              </h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Essayez un autre nom de temple, une autre ville, un autre pays ou réinitialisez vos filtres.
              </p>
              <button
                type="button"
                onClick={resetDirectoryFilters}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Afficher toute la liste
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredDirectory.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm hover:shadow-xl hover:border-blue-500/50 transition-all flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wide ${entityBadgeClass(
                          item.entityType
                        )}`}
                      >
                        {entityBadgeLabel(item.entityType)}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-blue-600" /> {item.nbFideles} fidèles
                      </span>
                    </div>

                    {/* Photo & Nom du Supérieur */}
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-14 h-14 rounded-2xl overflow-hidden border-2 border-blue-500 shadow-md flex-shrink-0">
                        <img
                          src={item.superieurPhoto}
                          alt={item.superieurNom}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] uppercase font-bold text-blue-600 block">
                          Responsable Spirituel
                        </span>
                        <h4 className="font-bold text-sm text-[#0A1628] leading-tight truncate">
                          {item.superieurNom}
                        </h4>
                        <span className="text-[10px] text-slate-500 line-clamp-1">
                          {item.superieurTitre}
                        </span>
                      </div>
                    </div>

                    <h3 className="font-bold text-base text-[#0A1628] group-hover:text-blue-600 transition-colors">
                      {item.nom}
                    </h3>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                        {item.ligneeParente}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-semibold">
                        {item.courant}
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 mt-2 line-clamp-2">
                      {item.description}
                    </p>

                    <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                      <span className="flex items-center gap-1.5 truncate font-medium">
                        <MapPin className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                        <span className="truncate">
                          {item.ville}, {item.pays}
                        </span>
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 flex-shrink-0">
                        Formule {item.formuleAbonnement}
                      </span>
                    </div>
                  </div>

                  <div className="pt-4 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!onOpenMemberRegistration) return;
                        const extractedGrade =
                          item.gradeResponsable ||
                          (item.superieurTitre || "").split("•")[0].trim() ||
                          "Hounnon";
                        onOpenMemberRegistration({
                          id: item.rawTempleId || item.id.replace(/^db-/, ""),
                          nom: item.nom,
                          courantId: item.courantId,
                          courantNom: item.courant,
                          ligneeId: item.ligneeId,
                          ligneeNom: item.ligneeParente || "Lignée Mantinkpon ò",
                          responsableNom: item.superieurNom,
                          responsableUserId: item.responsableUserId,
                          responsableGrade: extractedGrade,
                          pays: item.pays,
                          commune: item.commune || item.ville,
                        });
                      }}
                      className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 flex items-center justify-center gap-1 cursor-pointer btn-press"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Devenir membre
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedLineageForDetail(item)}
                      className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer btn-press"
                    >
                      Voir plus
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* MODALE DE PRÉSENTATION DÉTAILLÉE DU TEMPLE / LIGNÉE */}
        {selectedLineageForDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
            <div className="relative w-full max-w-2xl bg-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-blue-500/20 ring-1 ring-black/5 my-6 animate-in fade-in zoom-in-95 duration-200">
              <button
                onClick={() => setSelectedLineageForDetail(null)}
                className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-4 border-b border-slate-100">
                <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-blue-500 shadow-md flex-shrink-0">
                  <img
                    src={selectedLineageForDetail.superieurPhoto}
                    alt={selectedLineageForDetail.superieurNom}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black uppercase">
                    {selectedLineageForDetail.courant}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#0A1628] mt-1">
                    {selectedLineageForDetail.nom}
                  </h3>
                  <p className="text-xs text-blue-700 font-semibold">
                    Supérieur : {selectedLineageForDetail.superieurNom} ({selectedLineageForDetail.superieurTitre})
                  </p>
                </div>
              </div>

              <div className="py-4 space-y-4 text-xs">
                <div>
                  <h4 className="font-bold text-[#0A1628] uppercase text-[11px] mb-1">
                    Présentation & Origines
                  </h4>
                  <p className="text-slate-600 leading-relaxed">
                    {selectedLineageForDetail.description}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Localisation complète</span>
                    <strong className="text-[#0A1628] block">{selectedLineageForDetail.localisation}</strong>
                    <div className="text-[11px] text-slate-600 space-y-0.5 pt-1">
                      <div><strong>Pays :</strong> {selectedLineageForDetail.pays}</div>
                      {selectedLineageForDetail.departement && (
                        <div><strong>Département :</strong> {selectedLineageForDetail.departement}</div>
                      )}
                      {selectedLineageForDetail.commune && (
                        <div><strong>Commune :</strong> {selectedLineageForDetail.commune}</div>
                      )}
                      {selectedLineageForDetail.arrondissement && (
                        <div><strong>Arrondissement :</strong> {selectedLineageForDetail.arrondissement}</div>
                      )}
                      {selectedLineageForDetail.quartier && (
                        <div><strong>Quartier :</strong> {selectedLineageForDetail.quartier}</div>
                      )}
                    </div>
                    {selectedLineageForDetail.lienLocalisation && (
                      <a
                        href={selectedLineageForDetail.lienLocalisation}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 underline pt-1"
                      >
                        <MapPin className="w-3.5 h-3.5" /> Ouvrir la localisation sur la carte
                      </a>
                    )}
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase block">Horaires Cultuels</span>
                    <strong className="text-[#0A1628]">{selectedLineageForDetail.horaires}</strong>
                    <span className="text-[11px] text-slate-500 block mt-2">
                      {selectedLineageForDetail.templesCount} temple(s) rattaché(s)
                    </span>
                  </div>
                </div>

                <div>
                  <h4 className="font-bold text-[#0A1628] uppercase text-[11px] mb-1">
                    Activités & Rituels du Temple
                  </h4>
                  <p className="text-slate-600 leading-relaxed">
                    {selectedLineageForDetail.activitesDescription}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2.5">
                <button
                  onClick={() => {
                    const detail = selectedLineageForDetail;
                    setSelectedLineageForDetail(null);
                    if (onOpenMemberRegistration && detail) {
                      const extractedGrade =
                        detail.gradeResponsable ||
                        (detail.superieurTitre || "").split("•")[0].trim() ||
                        "Hounnon";
                      onOpenMemberRegistration({
                        id: detail.rawTempleId || detail.id.replace(/^db-/, ""),
                        nom: detail.nom,
                        courantId: detail.courantId,
                        courantNom: detail.courant,
                        ligneeId: detail.ligneeId,
                        ligneeNom: detail.ligneeParente || "Lignée Mantinkpon ò",
                        responsableNom: detail.superieurNom,
                        responsableUserId: detail.responsableUserId,
                        responsableGrade: extractedGrade,
                        pays: detail.pays,
                        commune: detail.commune || detail.ville,
                      });
                    }
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow btn-press"
                >
                  <CheckCircle2 className="w-4 h-4" /> Devenir membre
                </button>

                <button
                  onClick={() => {
                    setSelectedLineageForDetail(null);
                    if (onOpenConsultationModal) onOpenConsultationModal();
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-[#0A1628] hover:bg-blue-900 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer btn-press"
                >
                  <MessageSquare className="w-4 h-4 text-blue-400" /> Faire une consultation
                </button>

                <button
                  onClick={() => {
                    setSelectedLineageForDetail(null);
                    if (onOpenDonationModal) onOpenDonationModal();
                  }}
                  className="w-full sm:w-auto px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-[#0A1628] rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer btn-press"
                >
                  <Heart className="w-4 h-4 text-blue-600" /> Faire un don
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==========================================================================
  // 2. CAS MEMBRE (FIDÈLE DÉJÀ AFFILIÉ À SA LIGNÉE)
  // ==========================================================================
  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-10 animate-in fade-in duration-500">
      {/* ==================================================================== */}
      {/* 1. LES PLUS GRANDES LIGNÉES PAR COURANT (DONNÉES RÉELLES UNIQUEMENT) */}
      {/* ==================================================================== */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-b from-[#0A1628] via-[#0F1E36] to-[#0A1628] text-white p-6 sm:p-10 shadow-2xl border border-white/10 space-y-6">
        <div className="text-center">
          <span className="inline-block px-3 py-1 rounded-full bg-blue-500/15 text-blue-300 border border-blue-400/30 text-[11px] font-black uppercase tracking-widest mb-1">
            Classement Officiel • 3 Courants Thron
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-blue-100 to-blue-400">
            Les Plus Grandes Lignées par Courant
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-xl mx-auto">
            Classement en direct des lignées officiellement enregistrées au sein de chacun des trois courants spirituels Thron.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            "Thron Kpéto Déka Alafia",
            "Thron kpétové",
            "Thron gokaodja kpéto déka",
          ].map((courantNom, cIdx) => {
            const ligneesDuCourant = directoryItems.filter(
              (item) => item.entityType === "lignee" && item.courant === courantNom
            );
            const templesDuCourant = directoryItems.filter(
              (item) => item.entityType === "temple" && item.courant === courantNom
            );

            return (
              <div
                key={courantNom}
                className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300 block">
                        Courant {cIdx + 1}
                      </span>
                      <h3 className="text-base font-extrabold text-white leading-tight">
                        {courantNom}
                      </h3>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-600/30 border border-blue-400/40 text-[10px] font-bold text-blue-200">
                      {ligneesDuCourant.length} lignée{ligneesDuCourant.length > 1 ? "s" : ""}
                    </span>
                  </div>

                  {ligneesDuCourant.length === 0 ? (
                    <div className="py-6 text-center space-y-1.5">
                      <p className="text-xs font-semibold text-slate-300">
                        Aucune lignée encore inscrite dans ce courant
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Les lignées inscrites apparaîtront ici automatiquement par ordre d&apos;effectif.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {ligneesDuCourant.map((lig, idx) => (
                        <div
                          key={lig.id}
                          className="p-3.5 rounded-2xl bg-[#0A1628]/80 border border-blue-400/30 space-y-2"
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center flex-shrink-0">
                              #{idx + 1}
                            </span>
                            <img
                              src={lig.superieurPhoto}
                              alt={lig.superieurNom}
                              className="w-10 h-10 rounded-xl object-cover border border-blue-400 flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <h4 className="text-sm font-bold text-white truncate">{lig.nom}</h4>
                              <p className="text-[11px] text-blue-200 truncate">{lig.superieurNom}</p>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1 border-t border-white/10">
                            <span>{templesDuCourant.length} temple(s) actif(s)</span>
                            <span className="text-blue-300 font-bold">{lig.pays}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {templesDuCourant.length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 block">
                      Temples rattachés ({templesDuCourant.length})
                    </span>
                    <div className="space-y-1">
                      {templesDuCourant.map((tmp) => (
                        <div
                          key={tmp.id}
                          className="text-[11px] text-slate-200 flex items-center justify-between gap-2 bg-white/5 rounded-lg px-2.5 py-1.5"
                        >
                          <span className="truncate font-medium">{tmp.nom}</span>
                          <span className="text-[10px] text-blue-300 flex-shrink-0">{tmp.ville}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 2. STATISTIQUES OFFICIELLES DE LA LIGNÉE (CONSIGNE DOCUMENT)         */}
      {/* ==================================================================== */}
      <div className="space-y-3">
        <div className="text-center">
          <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Dénombrement Officiel du Trône
          </span>
          <h3 className="font-serif text-lg font-bold text-thron-navy">
            Statistiques de la Lignée Mantinkpon ò
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm text-center">
            <span className="text-2xl sm:text-3xl font-black text-[#0A1628] block">1 450</span>
            <span className="text-xs font-bold text-slate-700 block mt-1">Nombre de fidèles</span>
            <span className="text-[10px] text-slate-400">Arbre tactile actif</span>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm text-center">
            <span className="text-2xl sm:text-3xl font-black text-blue-600 block">28</span>
            <span className="text-xs font-bold text-slate-700 block mt-1">Hounnons (Hn)</span>
            <span className="text-[10px] text-slate-400">Détenteurs d'un Hounto</span>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm text-center">
            <span className="text-2xl sm:text-3xl font-black text-slate-800 block">6</span>
            <span className="text-xs font-bold text-slate-700 block mt-1">Hounnongan (Hng)</span>
            <span className="text-[10px] text-slate-400">Grands Dignitaires</span>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm text-center">
            <span className="text-2xl sm:text-3xl font-black text-blue-600 block">12</span>
            <span className="text-xs font-bold text-slate-700 block mt-1">Temples rattachés</span>
            <span className="text-[10px] text-slate-400">Calavi, Ouidah, Cotonou</span>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 3. LES DEUX BOUTONS MAJEURS : FAIRE UN DON & FAIRE UNE CONSULTATION  */}
      {/* ==================================================================== */}
      <div className="p-6 bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h4 className="font-bold text-lg text-[#0A1628]">
            Actions & Dévotion auprès du Trône
          </h4>
          <p className="text-xs text-slate-500">
            Soutenez les œuvres de la lignée ou sollicitez la guidance oraculaire d'un dignitaire Hounnon.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <button
            onClick={onOpenDonationModal}
            className="flex-1 sm:flex-initial px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer btn-press"
          >
            <Heart className="w-4 h-4" /> Faire un don
          </button>

          <button
            onClick={onOpenConsultationModal}
            className="flex-1 sm:flex-initial px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer btn-press"
          >
            <MessageSquare className="w-4 h-4 text-white" /> Faire une consultation
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 4. BLOC DES ACTIVITÉS DE LA LIGNÉE (CARROUSEL AVEC STATUTS)          */}
      {/* ==================================================================== */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Agenda & Rituels du Siège
            </span>
            <h3 className="font-bold text-xl text-[#0A1628]">
              Activités de la Lignée
            </h3>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setActivityIndex((prev) => (prev > 0 ? prev - 1 : activities.length - 1))}
              className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setActivityIndex((prev) => (prev + 1) % activities.length)}
              className="p-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activities.map((act) => {
            const isSelected = activities[activityIndex].id === act.id;
            return (
              <div
                key={act.id}
                className={`p-5 rounded-3xl border transition-all flex flex-col justify-between ${
                  isSelected
                    ? "bg-white border-blue-500 shadow-md ring-1 ring-blue-500/20"
                    : "bg-white/80 border-slate-200 shadow-sm hover:border-slate-300"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                      {act.type}
                    </span>

                    {/* ÉTIQUETTE DU STATUT REQUIS : passée, à venir, en cours */}
                    {act.statut === "en_cours" && (
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-extrabold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 animate-pulse" />
                        En cours
                      </span>
                    )}
                    {act.statut === "a_venir" && (
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-extrabold">
                        À venir
                      </span>
                    )}
                    {act.statut === "deja_passee" && (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        Déjà passée
                      </span>
                    )}
                  </div>

                  <h4 className="font-bold text-base text-[#0A1628]">
                    {act.titre}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    {act.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                  <span className="flex items-center gap-1 font-semibold text-[#0A1628]">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" /> {act.date}
                  </span>
                  <span className="flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="w-3.5 h-3.5 text-blue-600" /> {act.lieu}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 5. BLOC COMMUNICATION OFFICIELLE (COMMUNIQUÉS OFFICIELS)             */}
      {/* ==================================================================== */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-blue-600" />
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
              Voix du Trône
            </span>
            <h3 className="font-bold text-xl text-[#0A1628]">
              Communication Officielle de la Lignée
            </h3>
          </div>
        </div>

        <div className="space-y-3">
          {communications.map((comm) => (
            <div
              key={comm.id}
              className="p-5 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-2 hover:border-blue-300 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-extrabold uppercase">
                    {comm.grade}
                  </span>
                  <span className="font-bold text-xs text-[#0A1628]">{comm.auteur}</span>
                </div>
                <span className="text-[10px] text-slate-400">{comm.date}</span>
              </div>

              <h4 className="font-bold text-sm text-[#0A1628]">
                {comm.titre}
              </h4>

              <p className="text-xs text-slate-600 leading-relaxed italic bg-slate-50 p-3 rounded-2xl border border-slate-100">
                « {comm.contenu} »
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* 6. BLOC COTISATIONS SUIVI DU BLOC TONTINES (ACCÈS RAPIDE)            */}
      {/* ==================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* BLOC COTISATIONS */}
        <div
          onClick={onNavigateToCotisations}
          className="bg-gradient-to-br from-[#0A1628] to-[#1E3A8A] text-white rounded-3xl p-6 border border-white/10 shadow-md hover:shadow-xl hover:border-blue-400/40 transition-all cursor-pointer flex flex-col justify-between btn-press"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-blue-400">
                <CreditCard className="w-5 h-5" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-400/30 text-[10px] font-bold">
                Cotisation Libre & Fixe
              </span>
            </div>

            <h4 className="font-bold text-lg text-white">
              Cotisations du Temple & Lignée
            </h4>
            <p className="text-xs text-slate-300 mt-1">
              Participez à l'entretien du sanctuaire, aux travaux du trône et à la préparation des rituels cultuels.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs font-bold text-blue-300">
            <span>Gérer mes cotisations</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>

        {/* BLOC TONTINES */}
        <div
          onClick={onNavigateToTontines}
          className="bg-gradient-to-br from-[#0F1E36] to-[#0A1628] text-white rounded-3xl p-6 border border-white/10 shadow-md hover:shadow-xl hover:border-blue-400/40 transition-all cursor-pointer flex flex-col justify-between btn-press"
        >
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-blue-400">
                <Coins className="w-5 h-5" />
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 text-[10px] font-bold">
                Épargne Solidaire 8%
              </span>
            </div>

            <h4 className="font-bold text-lg text-white">
              Tontines de la Lignée & Temples
            </h4>
            <p className="text-xs text-slate-300 mt-1">
              Souscrivez aux tontines rotatives lancées par les Hounnons et Hounnonsis pour financer vos projets sous séquestre.
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-xs font-bold text-blue-300">
            <span>Accéder aux tontines</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
};
