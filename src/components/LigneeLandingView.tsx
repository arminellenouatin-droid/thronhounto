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
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { VoiceGuideButton } from "./VoiceGuideButton";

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
    photoUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80",
    temple: "Siège Central Mantinkpon ò (Abomey-Calavi)",
    biographieCourte: "Gardien suprême des traditions et des archives oraculaires de la Lignée Mantinkpon ò.",
  },
  {
    id: "t2",
    nomComplet: "Dah MONSIA Gbèdan",
    titreSpirituel: "Dah Kpeto Gbedan",
    poste: "Grand Conseiller Spirituel & Patriarche",
    grade: "Hounnongan daho",
    photoUrl: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80",
    temple: "Temple Historique de Ouidah",
    biographieCourte: "Père spirituel direct, veilleur des rites ancestraux et des consécrations d'Atinkindoudou.",
  },
  {
    id: "t3",
    nomComplet: "DOSSOU Mahugnon",
    titreSpirituel: "Hounnon Mahugnon Alafia",
    poste: "Responsable des Rituels & Grand Prêtre",
    grade: "Hounnon",
    photoUrl: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=800&auto=format&fit=crop&q=80",
    temple: "Temple Alafia Calavi",
    biographieCourte: "Conducteur des cérémonies d'élévation et superviseur des autels sacrés.",
  },
  {
    id: "t4",
    nomComplet: "TOSSOU Pélagie",
    titreSpirituel: "Tassinon Kpezinvi",
    poste: "Matriarche & Guide des Femmes Dignitaires (Assi)",
    grade: "Hounonsi",
    photoUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80",
    temple: "Temple de Cotonou-Est",
    biographieCourte: "Présidente de l'assemblée des Assi et protectrice du foyer rituel des femmes initiées.",
  },
  {
    id: "t5",
    nomComplet: "HOUNKPÉ Marcel",
    titreSpirituel: "Hounnongan Agbessi",
    poste: "Superviseur Général des Temples Affiliés",
    grade: "Hounnongan",
    photoUrl: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800&auto=format&fit=crop&q=80",
    temple: "Temple Paix & Lumière Porto-Novo",
    biographieCourte: "Coordonnateur des 12 temples placés sous la tutelle de la lignée.",
  },
  {
    id: "t6",
    nomComplet: "ADANHOUNZO Clément",
    titreSpirituel: "Hounnon Djisso",
    poste: "Maître des Chants & Invocations Zindo",
    grade: "Hounnon",
    photoUrl: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80",
    temple: "Temple Alafia Calavi",
    biographieCourte: "Archiviste des hymnes sacrés et directeur des veillées nocturnes.",
  },
  {
    id: "t7",
    nomComplet: "KPONOU Justine",
    titreSpirituel: "Assi Daho Mantinkpon",
    poste: "Trésorière du Conseil des Dignitaires",
    grade: "Hounonsi",
    photoUrl: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&auto=format&fit=crop&q=80",
    temple: "Siège Central Mantinkpon ò",
    biographieCourte: "Gestionnaire du fonds d'entraide et de la tontine solidaire du trône.",
  },
  {
    id: "t8",
    nomComplet: "SOHOU Marcellin",
    titreSpirituel: "Hounnon Aligbonon",
    poste: "Conservateur du Patrimoine & Objets Sacrés",
    grade: "Hounnon",
    photoUrl: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=800&auto=format&fit=crop&q=80",
    temple: "Sanctuaire d'Allada",
    biographieCourte: "Responsable de la purification des regalia et des cloches d'Atinsa.",
  },
  {
    id: "t9",
    nomComplet: "AVOCÈ Barnabé",
    titreSpirituel: "Hounnon Mawugnon",
    poste: "Délégué aux Relations Inter-Lignées",
    grade: "Hounnon",
    photoUrl: "https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?w=800&auto=format&fit=crop&q=80",
    temple: "Temple Thron Lokossa",
    biographieCourte: "Émissaire officiel auprès des autres trônes du Courant Alafia.",
  },
  {
    id: "t10",
    nomComplet: "ZANNOU Félicien",
    titreSpirituel: "Hounnon Akovogan",
    poste: "Secrétaire Général du Trône & Registres",
    grade: "Hounnon",
    photoUrl: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80",
    temple: "Siège Central Mantinkpon ò",
    biographieCourte: "Enregistreur des baptêmes cultuels (Atinkindouvi) et des actes de la lignée.",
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
    superieurPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Assiata",
    ville: "Abomey-Calavi",
    pays: "Bénin",
    localisation: "Abomey-Calavi & Ouidah, Bénin",
    nbFideles: 1450,
    activitesDescription: "Cérémonies d'Atinkindoudou, veillées de chants sacrés Zindo, oracles Alafia, soutien solidaire.",
    horaires: "Tous les dimanches 10h00 • Veillée le 1er vendredi du mois",
    templesCount: 12,
    description: "Siège historique fondé par Feu Mantinkpon ò Adjikanmahoutokounon MONSIA, garant de la pureté du trône Alafia.",
  },
  {
    id: "lig-2",
    nom: "Lignée Kpodékon Daho",
    entityType: "lignee",
    ligneeParente: "Lignée Kpodékon Daho",
    courant: "Thron gokaodja kpéto déka",
    superieurNom: "Togbé Kpodékon Mawulé",
    superieurTitre: "Togbegan • Gardien des Enseignements",
    superieurPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Togoundaho",
    ville: "Porto-Novo",
    pays: "Bénin",
    localisation: "Porto-Novo, Bénin",
    nbFideles: 890,
    activitesDescription: "Transmission doctrinale des chants rituels Zindo, prières de bénédiction et purifications familiales.",
    horaires: "Samedis à 16h00",
    templesCount: 6,
    description: "Lignée réputée pour sa rigueur d'initiation et la préservation mélodique des cantiques.",
  },
  {
    id: "lig-3",
    nom: "Lignée Gbémin Alafia",
    entityType: "lignee",
    ligneeParente: "Lignée Gbémin Alafia",
    courant: "Thron kpétové",
    superieurNom: "Dah Hounnon Gbèto",
    superieurTitre: "Hounnongan daho • Patriarche",
    superieurPhoto: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Assiata",
    ville: "Allada",
    pays: "Bénin",
    localisation: "Allada & Cotonou, Bénin",
    nbFideles: 620,
    activitesDescription: "Rites de protection ancestrale, levée d'épreuves, cérémonies de baptêmes initiatiques.",
    horaires: "Dimanches à 09h00",
    templesCount: 4,
    description: "Pôle traditionnel d'Allada perpétuant les rites de purification et la cohésion communautaire.",
  },
  {
    id: "tmp-atchededji-sehoun",
    nom: "Temple Hounnongangan Atchèdédji — Sèhoun",
    entityType: "temple",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Hounnongangan Atchèdédji",
    superieurTitre: "Hounnongangan • Branche sous Lignée Mantinkpon ò",
    superieurPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Togoundaho",
    ville: "Abomey",
    pays: "Bénin",
    departement: "Zou",
    commune: "Abomey",
    arrondissement: "Sèhoun",
    quartier: "Sèhoun",
    lienLocalisation: "https://maps.google.com/?q=Sehoun,Abomey,Benin",
    localisation: "Sèhoun, Commune d'Abomey (Zou), Bénin",
    nbFideles: 160,
    activitesDescription: "Cérémonies d'initiation, consultations spirituelles, prières Alafia et accompagnement des adeptes de la branche Atchèdédji (Abomey).",
    horaires: "Dimanches 09h30 & Jeudis 16h00",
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
    superieurPhoto: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Togoundaho",
    ville: "Savalou",
    pays: "Bénin",
    departement: "Collines",
    commune: "Savalou",
    arrondissement: "Savalou",
    quartier: "Finangnon, Konkondji",
    lienLocalisation: "https://maps.google.com/?q=Konkondji,Savalou,Benin",
    localisation: "Finangnon, Konkondji, Commune de Savalou (Collines), Bénin",
    nbFideles: 140,
    activitesDescription: "Accueil des adeptes de Savalou et des Collines, rites d'initiation, purifications et chants sacrés Zindo.",
    horaires: "Dimanches 09h30 & Vendredis 17h00",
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
    superieurPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Togoundaho",
    ville: "Abomey",
    pays: "Bénin",
    departement: "Zou",
    commune: "Abomey",
    arrondissement: "Djègbé",
    quartier: "Tohizanli",
    lienLocalisation: "https://maps.google.com/?q=Tohizanli,Djegbe,Abomey,Benin",
    localisation: "Quartier Tohizanli, Arr. Djègbé, Commune d'Abomey (Zou), Bénin",
    nbFideles: 110,
    activitesDescription: "Cultes hebdomadaires, consultations oraculaires, initiation des Hounvi et entraide communautaire.",
    horaires: "Dimanches 10h00",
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
    nbFideles: 65,
    activitesDescription: "Prières d'Alafia, accompagnement des fidèles de Tohizanli, chants Zindo et cérémonies familiales.",
    horaires: "Dimanches 10h00",
    templesCount: 1,
    description: "Temple de la branche Hounnon Sèmèvo (rattachée à Hounnongan Gbédossou, sous Hounnongangan Atchèdédji, Lignée Mantinkpon ò), situé à Tohizanli, Abomey.",
  },
  {
    id: "tmp-1",
    nom: "Temple Alafia Abomey-Calavi",
    entityType: "temple",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Hounnon Mahugnon DOSSOU",
    superieurTitre: "Hounnon • Responsable des Rituels",
    superieurPhoto: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Assiata",
    ville: "Abomey-Calavi",
    pays: "Bénin",
    localisation: "Abomey-Calavi, Bénin",
    nbFideles: 480,
    activitesDescription: "Cultes dominicaux, initiations Atinkindouvi, consultations et école des chants.",
    horaires: "Dimanches 09h30 & Mercredis 17h00",
    templesCount: 1,
    description: "Temple principal d'Abomey-Calavi rattaché au siège Mantinkpon ò, ouvert aux fidèles et visiteurs.",
  },
  {
    id: "tmp-2",
    nom: "Temple Historique de Ouidah",
    entityType: "temple",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Dah MONSIA Gbèdan",
    superieurTitre: "Hounnongan daho • Patriarche",
    superieurPhoto: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Assiata",
    ville: "Ouidah",
    pays: "Bénin",
    localisation: "Ouidah, Bénin",
    nbFideles: 390,
    activitesDescription: "Cérémonies annuelles Yesoufifo, veillées de prières et accueil des pèlerins.",
    horaires: "Vendredis 18h00 & Dimanches 10h00",
    templesCount: 1,
    description: "Sanctuaire racine situé à Ouidah, haut lieu de mémoire et de transmission rituelle.",
  },
  {
    id: "tmp-3",
    nom: "Temple Paix & Lumière Porto-Novo",
    entityType: "temple",
    ligneeParente: "Lignée Kpodékon Daho",
    courant: "Thron gokaodja kpéto déka",
    superieurNom: "Hounnongan Marcel HOUNKPÉ",
    superieurTitre: "Hounnongan • Superviseur",
    superieurPhoto: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Togoundaho",
    ville: "Porto-Novo",
    pays: "Bénin",
    localisation: "Porto-Novo, Bénin",
    nbFideles: 310,
    activitesDescription: "Enseignements communautaires, médiation familiale et célébrations mensuelles.",
    horaires: "Samedis 16h00 & Dimanches 10h00",
    templesCount: 1,
    description: "Temple actif de la capitale accueillant les fidèles et les nouveaux postulants.",
  },
  {
    id: "tmp-4",
    nom: "Temple de Cotonou-Est",
    entityType: "temple",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Tassinon Pélagie TOSSOU",
    superieurTitre: "Hounonsi • Guide des Femmes Dignitaires",
    superieurPhoto: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Togoundaho",
    ville: "Cotonou",
    pays: "Bénin",
    localisation: "Cotonou, Bénin",
    nbFideles: 275,
    activitesDescription: "Assemblée des femmes Assi, entraide sociale, tontines et prières d'intercession.",
    horaires: "Jeudis 18h00 & Dimanches 09h30",
    templesCount: 1,
    description: "Temple urbain de Cotonou dédié à l'accompagnement spirituel et solidaire des familles.",
  },
  {
    id: "tmp-5",
    nom: "Temple Thron Lokossa",
    entityType: "temple",
    ligneeParente: "Lignée Gbémin Alafia",
    courant: "Thron kpétové",
    superieurNom: "Hounnon Barnabé AVOCÈ",
    superieurTitre: "Hounnon • Délégué Régional",
    superieurPhoto: "https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Togounkpevi",
    ville: "Lokossa",
    pays: "Bénin",
    localisation: "Lokossa, Bénin",
    nbFideles: 195,
    activitesDescription: "Cérémonies locales, consultations et accompagnement des fidèles du Mono.",
    horaires: "Dimanches 09h00",
    templesCount: 1,
    description: "Temple régional du Mono rattaché au courant Thron kpeto vé.",
  },
  {
    id: "com-1",
    nom: "Communauté Thron Lomé",
    entityType: "communaute",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Hounnon Kodjo AMOUZOU",
    superieurTitre: "Hounnon • Responsable Communautaire",
    superieurPhoto: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Togoundaho",
    ville: "Lomé",
    pays: "Togo",
    localisation: "Lomé, Togo",
    nbFideles: 340,
    activitesDescription: "Rencontres fraternelles, retransmissions en direct des cérémonies et entraide.",
    horaires: "Dimanches 10h00 (heure locale)",
    templesCount: 2,
    description: "Communauté togolaise affiliée réunissant les fidèles de Lomé et de la région Maritime.",
  },
  {
    id: "com-2",
    nom: "Communauté Diaspora Thron France",
    entityType: "communaute",
    ligneeParente: "Lignée Mantinkpon ò",
    courant: "Thron Kpéto Déka Alafia",
    superieurNom: "Hounnon Félicien ZANNOU",
    superieurTitre: "Hounnon • Coordinateur Diaspora",
    superieurPhoto: "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&auto=format&fit=crop&q=80",
    formuleAbonnement: "Assiata",
    ville: "Paris",
    pays: "France",
    localisation: "Paris & Île-de-France, France",
    nbFideles: 260,
    activitesDescription: "Rencontres de la diaspora, consultations en ligne, soutien aux temples du Bénin.",
    horaires: "Samedis 17h00 (heure de Paris) & Directs du dimanche",
    templesCount: 1,
    description: "Antenne européenne permettant aux fidèles de la diaspora de rester reliés à leur lignée.",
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
  onOpenMemberRegistration?: () => void;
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

  useEffect(() => {
    let cancelled = false;
    fetch("/api/temples")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.success || !Array.isArray(data.temples)) return;
        const dbTemples: SubscribedLineage[] = data.temples.map((t: any) => ({
          id: `db-${t.id}`,
          nom: t.nom,
          entityType: "temple",
          ligneeParente: t.lignee_nom || "Lignée Mantinkpon ò",
          courant: t.courant_nom || "Thron Kpéto Déka Alafia",
          superieurNom: t.responsable_nom || "Responsable de Temple",
          superieurTitre: `${t.grade_responsable || "Hounnon"} • Branche sous ${t.branche_parente_nom || "Lignée Mantinkpon ò"}`,
          superieurPhoto:
            t.responsable_photo ||
            "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&auto=format&fit=crop&q=80",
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

  // Activités de la lignée
  const [activities] = useState([
    {
      id: "act-1",
      titre: "Cérémonie Sacrée d'Atinkindoudou",
      type: "Baptême & Consécration",
      date: "Ce Dimanche 10h00",
      lieu: "Siège Central Mantinkpon ò",
      statut: "a_venir" as const, // 'deja_passee' | 'a_venir' | 'en_cours'
      description: "Rassemblement de tous les fidèles et postulants pour le baptême traditionnel et la bénédiction du trône.",
    },
    {
      id: "act-2",
      titre: "Rituels de Purification Yesoufifo",
      type: "Rituel Mensuel",
      date: "En ce moment même",
      lieu: "Temple Alafia Calavi",
      statut: "en_cours" as const,
      description: "Purification des autels et séances d'écoute oraculaire avec les Hounnons du temple.",
    },
    {
      id: "act-3",
      titre: "Grande Veillée de Louanges Zindo",
      type: "Chants & Cantiques",
      date: "Vendredi 10 Octobre",
      lieu: "Temple de Ouidah",
      statut: "deja_passee" as const,
      description: "Nuit de recueillement et de ferveur spirituelle sous la conduite des Tassinons et chantres.",
    },
    {
      id: "act-4",
      titre: "Consultation Oraculaire Communautaire",
      type: "Guidance Spirituelle",
      date: "Jeudi Prochain 14h00",
      lieu: "Cabinet du Maître",
      statut: "a_venir" as const,
      description: "Séance réservée aux fidèles inscrits pour les prédictions et orientations de vie.",
    },
  ]);

  // Communications officielles
  const [communications] = useState([
    {
      id: "comm-1",
      titre: "Message du Maître de Lignée sur la Fraternité et la Paix (Alafia)",
      auteur: "Togbé Mintoniu bo tozé",
      grade: "Togbegan daho",
      date: "Il y a 2 jours",
      contenu: "Chers dignitaires, initiés et fidèles du Trône Mantinkpon ò, que la clarté et la paix accompagnent vos demeures. Nous rappelons l'importance de la solidarité mutuelle et de la participation assidue aux tontines et cotisations de la communauté.",
      urgent: false,
    },
    {
      id: "comm-2",
      titre: "Appel solennel à la préparation des cérémonies de fin d'année",
      auteur: "Conseil des Sages & Hounnongans",
      grade: "Collège Spirituel",
      date: "Il y a 5 jours",
      contenu: "Tous les temples affiliés sont invités à harmoniser les calendriers d'offrandes et de dons afin d'assurer l'accueil solennel des nouveaux initiés Atinkindouvi.",
      urgent: true,
    },
  ]);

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
      <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-6 space-y-8 animate-in fade-in duration-500">
        {/* BARRE DE RECHERCHE & FILTRES EN HAUT (LIGNÉE, TEMPLE, COMMUNAUTÉ, VILLE, PAYS, COURANT) */}
        <section
          aria-label="Recherche et filtres des lignées, temples et communautés"
          className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-blue-600">
                Annuaire Officiel Thron Hounto
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-[#0A1628] tracking-tight">
                Rechercher une Lignée, un Temple ou une Communauté
              </h1>
            </div>
            <VoiceGuideButton
              label="Écouter l'aide"
              text="Bienvenue sur l'annuaire officiel Thron Hounto. Utilisez la barre de recherche pour trouver un temple, une lignée ou une communauté, puis filtrez par type, lignée, ville, pays ou courant spirituel."
            />
          </div>

          {/* Champ de recherche libre */}
          <div className="relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={directorySearch}
              onChange={(e) => setDirectorySearch(e.target.value)}
              placeholder="Rechercher un temple, une lignée, une communauté, un maître, une ville ou un pays..."
              aria-label="Rechercher un temple, une lignée, une communauté, une ville ou un pays"
              className="w-full pl-12 pr-10 py-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-sm text-[#0A1628] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 transition-all"
            />
            {directorySearch && (
              <button
                type="button"
                onClick={() => setDirectorySearch("")}
                aria-label="Effacer la recherche"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-slate-400 hover:text-[#0A1628] hover:bg-slate-200/70 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Onglets rapides par catégorie */}
          <div className="flex flex-wrap items-center gap-2">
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
                  className={`px-4 py-2 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? "bg-[#0A1628] text-white border-[#0A1628] shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-500 hover:text-blue-700"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Filtres déroulants : Lignée, Ville, Pays, Courant */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div>
              <label htmlFor="filter-lignee" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Lignée
              </label>
              <select
                id="filter-lignee"
                value={filterLignee}
                onChange={(e) => setFilterLignee(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0A1628] focus:outline-none focus:bg-white focus:border-blue-600 transition-colors cursor-pointer"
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
              <label htmlFor="filter-ville" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Ville
              </label>
              <select
                id="filter-ville"
                value={filterVille}
                onChange={(e) => setFilterVille(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0A1628] focus:outline-none focus:bg-white focus:border-blue-600 transition-colors cursor-pointer"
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
              <label htmlFor="filter-pays" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Pays
              </label>
              <select
                id="filter-pays"
                value={filterPays}
                onChange={(e) => setFilterPays(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0A1628] focus:outline-none focus:bg-white focus:border-blue-600 transition-colors cursor-pointer"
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
              <label htmlFor="filter-courant" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Courant Spirituel
              </label>
              <select
                id="filter-courant"
                value={filterCourant}
                onChange={(e) => setFilterCourant(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-[#0A1628] focus:outline-none focus:bg-white focus:border-blue-600 transition-colors cursor-pointer"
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

          {/* Compteur de résultats + bouton réinitialiser */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-600">
              <span className="font-black text-[#0A1628]">{filteredDirectory.length}</span>{" "}
              {filteredDirectory.length > 1 ? "résultats trouvés" : "résultat trouvé"} sur {directoryItems.length} inscrits
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetDirectoryFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0A1628] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Réinitialiser les filtres
              </button>
            )}
          </div>
        </section>

        {/* BANDEAU COMPACT : LES 3 COURANTS SPIRITUELS (CLIQUABLES POUR FILTRER) */}
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#0A1628] via-[#0F1E36] to-[#0A1628] text-white p-6 sm:p-8 border border-white/10 shadow-xl">
          <div className="absolute top-0 right-0 w-72 h-72 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/15 text-blue-200 border border-blue-400/30 text-[11px] font-bold uppercase tracking-widest w-fit">
                <Sparkles className="w-3.5 h-3.5 text-blue-300" /> Les 3 Courants Spirituels Thron
              </div>
              <span className="text-xs text-slate-300">
                Cliquez sur un courant pour filtrer la liste ci-dessous
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4 text-left">
              {[
                {
                  index: "Courant 1",
                  nom: "Thron Kpéto Déka Alafia",
                  desc: "Le courant originel de la paix suprême (Alafia), de la justice oraculaire et de la concorde fraternelle.",
                },
                {
                  index: "Courant 2",
                  nom: "Thron kpétové",
                  desc: "Courant des traditions ancestrales, de la protection des familles et de l'enracinement sacré.",
                },
                {
                  index: "Courant 3",
                  nom: "Thron gokaodja kpéto déka",
                  desc: "Branche de la pureté rituelle, de la fraternité et de l'enseignement des cantiques sacrés Zindo.",
                },
              ].map((courantCard) => {
                const isSelected = filterCourant === courantCard.nom;
                return (
                  <button
                    key={courantCard.nom}
                    type="button"
                    onClick={() =>
                      setFilterCourant(isSelected ? "tous" : courantCard.nom)
                    }
                    className={`text-left p-4 rounded-2xl backdrop-blur-md border transition-all cursor-pointer ${
                      isSelected
                        ? "bg-blue-600/35 border-blue-300 ring-2 ring-blue-400/50"
                        : "bg-white/10 hover:bg-white/15 border-white/15"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                        {courantCard.index}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#0A1628]">
                          Actif
                        </span>
                      )}
                    </div>
                    <h2 className="font-bold text-base text-white">{courantCard.nom}</h2>
                    <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                      {courantCard.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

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
                      onClick={onOpenMemberRegistration}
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

              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
                <button
                  onClick={() => {
                    setSelectedLineageForDetail(null);
                    if (onOpenConsultationModal) onOpenConsultationModal();
                  }}
                  className="w-full sm:w-auto px-6 py-2.5 bg-[#0A1628] hover:bg-blue-900 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer btn-press"
                >
                  <MessageSquare className="w-4 h-4 text-blue-400" /> Faire une consultation
                </button>

                <button
                  onClick={() => {
                    setSelectedLineageForDetail(null);
                    if (onOpenDonationModal) onOpenDonationModal();
                  }}
                  className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow btn-press"
                >
                  <Heart className="w-4 h-4" /> Faire un don au temple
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
      {/* 1. ANIMATION EN FONDU DES 10 PREMIÈRES TÊTES (GRAND FORMAT AVEC NOM) */}
      {/* ==================================================================== */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-b from-[#0A1628] via-[#0F1E36] to-[#0A1628] text-white p-6 sm:p-10 shadow-2xl border border-white/10">
        <div className="text-center mb-6">
          <span className="inline-block px-3 py-1 rounded-full bg-blue-500/10 text-blue-300 border border-blue-400/30 text-[11px] font-black uppercase tracking-widest mb-1">
            Collège Sacré • Lignée Mantinkpon ò
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-blue-100 to-blue-400">
            Les 10 Premières Têtes Spirituelles du Trône
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-lg mx-auto">
            Présentation solennelle en fondu des dignitaires et piliers initiatiques guidant notre Hounto.
          </p>
        </div>

        {/* CADRE GRAND FORMAT DE LA TÊTE ACTIVE AVEC ANIMATION EN FONDU (Framer Motion) */}
        <div className="relative max-w-xl mx-auto min-h-[460px] sm:min-h-[500px] flex flex-col justify-end">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeHead.id}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.02 }}
              transition={{ duration: 0.8, ease: "easeInOut" }}
              className="relative w-full h-[460px] sm:h-[500px] rounded-3xl overflow-hidden shadow-2xl border-2 border-blue-500/40 p-1 bg-[#0A1628]"
            >
              <img
                src={activeHead.photoUrl}
                alt={activeHead.nomComplet}
                className="w-full h-full object-cover rounded-2xl"
              />

              {/* DÉGRADÉ D'OMBRE CINÉMATOGRAPHIQUE */}
              <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent rounded-2xl" />

              {/* EN-TÊTE DANS L'IMAGE : NOM, TITRE ET POSTE OCCUPÉ (CONSIGNE DOCUMENT) */}
              <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-blue-600 text-white text-[11px] font-extrabold shadow-md uppercase tracking-wider">
                  Tête #{activeHeadIndex + 1} / 10 • {activeHead.grade}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-blue-200 border border-white/20 text-[10px] font-bold">
                  {activeHead.temple}
                </span>
              </div>

              {/* BAS DE L'IMAGE : TITRE SPIRITUEL ET POSTE EN GRAND FORMAT */}
              <div className="absolute bottom-6 left-6 right-6 text-white text-center space-y-1">
                <span className="inline-block px-3 py-0.5 bg-blue-600/30 text-blue-200 border border-blue-400/40 rounded-full text-xs font-black uppercase tracking-wider">
                  {activeHead.poste}
                </span>
                <h3 className="text-2xl sm:text-3xl font-black text-white leading-tight drop-shadow-md">
                  {activeHead.nomComplet}
                </h3>
                <p className="text-sm sm:text-base text-blue-300 font-bold italic">
                  « {activeHead.titreSpirituel} »
                </p>
                <p className="text-xs text-slate-300 max-w-md mx-auto pt-1 line-clamp-2">
                  {activeHead.biographieCourte}
                </p>
              </div>
            </motion.div>
          </AnimatePresence>

          {/* CONTRÔLES DU FONDU (PRÉCÉDENT / SUIVANT / PAUSE) */}
          <div className="flex items-center justify-between mt-4">
            <button
              onClick={() => {
                setIsAutoFading(false);
                setActiveHeadIndex((prev) => (prev - 1 + DIX_TETES_MANTINKPON.length) % DIX_TETES_MANTINKPON.length);
              }}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Tête précédente"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* INDICATEURS DES 10 TÊTES */}
            <div className="flex items-center gap-1.5">
              {DIX_TETES_MANTINKPON.map((_, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setIsAutoFading(false);
                    setActiveHeadIndex(i);
                  }}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    activeHeadIndex === i ? "w-8 bg-blue-500 shadow-md" : "w-2 bg-white/30 hover:bg-white/60"
                  }`}
                  title={`Voir tête #${i + 1}`}
                />
              ))}
            </div>

            <button
              onClick={() => {
                setIsAutoFading(false);
                setActiveHeadIndex((prev) => (prev + 1) % DIX_TETES_MANTINKPON.length);
              }}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              title="Tête suivante"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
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
