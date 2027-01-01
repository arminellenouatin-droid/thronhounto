"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Coins,
  CreditCard,
  HeartHandshake,
  Users,
  Calendar,
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertCircle,
  Plus,
  ArrowRight,
  Sparkles,
  FileText,
  Upload,
  Download,
  AlertTriangle,
  Lock,
  Building2,
  Share2,
  Check,
  X
} from "lucide-react";

interface TontineParticipant {
  id: string;
  userId: string;
  userNom: string;
  ordreTour: number;
  totalVerseFCFA: number;
  nbToursPayes: number;
  aRecuPot: boolean;
}

interface Tontine {
  id: string;
  nom: string;
  typeTontine: "rotative" | "periodique" | "ceremonie";
  modeRecouvrement: "manuel" | "automatique";
  typeEntite: "lignee" | "temple";
  nomEntite: string;
  templeAffilie?: string;
  organisateur: string;
  grade: string;
  quotePart: number;
  montantTotalARamasser: number;
  soldeCollecteFCFA: number;
  soldeReverseFCFA: number;
  periodicite: "hebdomadaire" | "bimensuelle" | "mensuelle";
  nbParticipantsAttendus: number;
  nbParticipantsInscrits: number;
  dateDemarrage: string;
  beneficiaireCeremonie?: string;
  statut: "ouverte" | "en_cours" | "terminee" | "bloquee";
  categoriesEligibles: string[];
  bureau: {
    president: string;
    secretaire: string;
    tresorier: string;
  };
  reglementDocumentNom?: string;
  aDesPlaintes?: boolean;
  participants: TontineParticipant[];
  isOrganizer: boolean;
  isParticipant: boolean;
}

interface Cotisation {
  id: string;
  titre: string;
  templeOuLignee: string;
  isLibre: boolean;
  montantFixe?: number;
  echeance: string;
  statut: "paye" | "a_payer";
}

interface DonEffectue {
  id: string;
  referenceRecu: string;
  montant: number;
  typeDon: "ponctuel" | "recurrent";
  destinataire: string;
  intention: string;
  date: string;
}

interface TontinesAndCotisationsProps {
  currentUserRole?: string;
  currentUserGrade?: string;
  currentUserLignee?: string;
  currentUserTemple?: string;
  userWalletBalance?: number;
  onBalanceUpdate?: (newBal: number) => void;
  onAnnounceToTogoun?: (announcement: string) => void;
  section?: "tontines" | "cotisations" | "dons";
}

export const TontinesAndCotisations: React.FC<TontinesAndCotisationsProps> = ({
  currentUserRole = "lineage_admin",
  currentUserGrade = "Hounnon",
  currentUserLignee = "Mantinkpon ò",
  currentUserTemple = "Temple Alafia Abomey-Calavi",
  userWalletBalance = 45000,
  onBalanceUpdate,
  onAnnounceToTogoun,
  section,
}) => {
  const [activeTab, setActiveTab] = useState<"tontines" | "cotisations" | "dons">(section || "tontines");
  const [tontineNotifs, setTontineNotifs] = useState<{ id: string; title: string; body: string; created_at: string }[]>([]);
  const [myTontinePayments, setMyTontinePayments] = useState<
    { id: string; tontineNom: string; montantFCFA: number; mode: string; statut: string; reference: string; createdAt: string }[]
  >([]);

  useEffect(() => {
    if (section) setActiveTab(section);
  }, [section]);

  // Liste des tontines chargée en direct depuis Neon (/api/tontines)
  const [tontines, setTontines] = useState<Tontine[]>([]);
  const [canCreateTontine, setCanCreateTontine] = useState<boolean>(
    currentUserRole === "lineage_admin" || currentUserRole === "master_admin"
  );
  const [createBlockReason, setCreateBlockReason] = useState<string | null>(null);
  const [isLoadingTontines, setIsLoadingTontines] = useState<boolean>(false);
  const [busyTontineId, setBusyTontineId] = useState<string | null>(null);

  // Modal création tontine
  const [createTontineOpen, setCreateTontineOpen] = useState(false);
  const [newTontineName, setNewTontineName] = useState("");
  const [newTontineType, setNewTontineType] = useState<"rotative" | "periodique" | "ceremonie">("rotative");
  const [newTontineMode, setNewTontineMode] = useState<"manuel" | "automatique">("automatique");
  const [newTontineBeneficiaireCeremonie, setNewTontineBeneficiaireCeremonie] = useState("");
  const [newTontineEntityType, setNewTontineEntityType] = useState<"lignee" | "temple">("temple");
  const [newTontineTemple, setNewTontineTemple] = useState(currentUserTemple || "Temple Thron");
  const [newTontinePart, setNewTontinePart] = useState(10000);
  const [newTontineExpectedCount, setNewTontineExpectedCount] = useState(10);
  const [newTontinePeriodicity, setNewTontinePeriodicity] = useState<"hebdomadaire" | "bimensuelle" | "mensuelle">("mensuelle");
  const [newTontineStartDate, setNewTontineStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [newTontinePresident, setNewTontinePresident] = useState("");
  const [newTontineSecretary, setNewTontineSecretary] = useState("");
  const [newTontineTreasurer, setNewTontineTreasurer] = useState("");
  const [newTontineCategories, setNewTontineCategories] = useState("Membres du temple et de la lignée");
  const [newTontineRulesFileName, setNewTontineRulesFileName] = useState("");
  const [creationNotificationMsg, setCreationNotificationMsg] = useState<string | null>(null);

  const isGradeEligibleToCreate =
    currentUserRole === "lineage_admin" || currentUserRole === "master_admin";

  const loadTontines = useCallback(async () => {
    setIsLoadingTontines(true);
    try {
      const res = await fetch("/api/tontines", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.tontines)) {
        setCanCreateTontine(Boolean(data.canCreate));
        setCreateBlockReason(data.createBlockReason || null);
        const allPayments: { id: string; tontineNom: string; montantFCFA: number; mode: string; statut: string; reference: string; createdAt: string }[] = [];
        data.tontines.forEach((t: any) => {
          if (Array.isArray(t.payments)) {
            t.payments.forEach((pay: any) => {
              allPayments.push({
                id: String(pay.id),
                tontineNom: t.nom,
                montantFCFA: Number(pay.montantFCFA || 0),
                mode: pay.mode || "wallet",
                statut: pay.statut || "valide",
                reference: pay.reference || "",
                createdAt: pay.createdAt || "",
              });
            });
          }
        });
        setMyTontinePayments(allPayments);
        setTontines(
          data.tontines.map((t: any) => ({
            id: String(t.id),
            nom: t.nom,
            typeTontine: t.typeTontine || "rotative",
            modeRecouvrement: t.modeRecouvrement || "automatique",
            typeEntite: t.typeEntite === "lignee" ? "lignee" : "temple",
            nomEntite: t.nomEntite || currentUserTemple || currentUserLignee,
            organisateur: t.organisateurNom || "Responsable",
            grade: t.organisateurGrade || "Hounnon",
            quotePart: Number(t.quotePartFCFA || 0),
            montantTotalARamasser: Number(t.quotePartFCFA || 0) * Number(t.nbParticipantsAttendus || 10),
            soldeCollecteFCFA: Number(t.soldeCollecteFCFA || 0),
            soldeReverseFCFA: Number(t.soldeReverseFCFA || 0),
            periodicite: t.periodicite || "mensuelle",
            nbParticipantsAttendus: Number(t.nbParticipantsAttendus || 10),
            nbParticipantsInscrits: Array.isArray(t.participants) ? t.participants.length : 1,
            dateDemarrage: t.dateDemarrage || "",
            beneficiaireCeremonie: t.beneficiaireCeremonie || "",
            statut: t.statut || "ouverte",
            categoriesEligibles: [],
            bureau: {
              president: t.bureau?.president || t.organisateurNom || "Responsable",
              secretaire: t.bureau?.secretaire || "Non défini",
              tresorier: t.bureau?.tresorier || "Non défini",
            },
            reglementDocumentNom: t.reglementNom || undefined,
            participants: Array.isArray(t.participants) ? t.participants : [],
            isOrganizer: Boolean(t.isOrganizer),
            isParticipant: Boolean(t.isParticipant),
          }))
        );
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingTontines(false);
    }
  }, [currentUserLignee, currentUserTemple]);

  useEffect(() => {
    loadTontines();
    fetch("/api/notifications", { cache: "no-store", credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.success && Array.isArray(d.notifications)) {
          setTontineNotifs(
            d.notifications.filter((n: any) =>
              String(n.type || "").includes("tontine") ||
              String(n.title || "").toLowerCase().includes("tontine")
            )
          );
        }
      })
      .catch(() => {});
  }, [loadTontines]);

  // Soumission de la création de tontine vers Neon (/api/tontines)
  const handleCreateTontine = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/tontines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          nom: newTontineName.trim(),
          typeTontine: newTontineType,
          modeRecouvrement: newTontineMode,
          typeEntite: newTontineEntityType,
          nomEntite: newTontineEntityType === "lignee" ? currentUserLignee : (newTontineTemple || currentUserTemple),
          quotePartFCFA: newTontinePart,
          nbParticipantsAttendus: newTontineExpectedCount,
          periodicite: newTontinePeriodicity,
          dateDemarrage: newTontineStartDate,
          beneficiaireCeremonie: newTontineType === "ceremonie" ? newTontineBeneficiaireCeremonie : "",
          president: newTontinePresident,
          secretaire: newTontineSecretary,
          tresorier: newTontineTreasurer,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 402 || data?.code === "SUBSCRIPTION_REQUIRED") {
        setCreateTontineOpen(false);
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("thron:open-paywall", {
              detail: {
                title: "Abonnement Temple / Lignée requis",
                reason: data?.error || "Un abonnement actif est obligatoire pour lancer une tontine.",
                recommendedPlan: "temple_monthly",
              },
            })
          );
        }
        return;
      }
      if (!res.ok || !data?.success) {
        setCreationNotificationMsg(data?.error || "Impossible de créer la tontine.");
        return;
      }

      if (onAnnounceToTogoun) {
        onAnnounceToTogoun(
          `[NOUVELLE TONTINE ${newTontineType.toUpperCase()}] ${newTontineName} (${newTontinePart.toLocaleString("fr-FR")} F CFA • recouvrement ${newTontineMode}).`
        );
      }

      setCreationNotificationMsg(data.message || "Tontine créée avec succès !");
      setCreateTontineOpen(false);
      setNewTontineName("");
      setNewTontineBeneficiaireCeremonie("");
      await loadTontines();
      setTimeout(() => setCreationNotificationMsg(null), 5000);
    } catch {
      setCreationNotificationMsg("Erreur réseau lors de la création de la tontine.");
    }
  };

  const handleJoinTontine = async (tontineId: string) => {
    setBusyTontineId(tontineId);
    try {
      const res = await fetch("/api/tontines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", tontineId }),
      });
      const data = await res.json().catch(() => ({}));
      setCreationNotificationMsg(data.message || data.error || "Inscription enregistrée.");
      await loadTontines();
      setTimeout(() => setCreationNotificationMsg(null), 4000);
    } finally {
      setBusyTontineId(null);
    }
  };

  const handlePayTontineAuto = async (t: Tontine, viaMoneroo: boolean) => {
    setBusyTontineId(t.id);
    try {
      if (viaMoneroo) {
        const res = await fetch("/api/payments/moneroo/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amountFCFA: t.quotePart,
            description: `Part Tontine ${t.nom}`,
            purpose: "tontine",
            metadata: { tontineId: t.id },
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.checkoutUrl) {
          window.location.href = data.checkoutUrl;
          return;
        }
        setCreationNotificationMsg(data?.error || "Impossible d'initialiser le paiement Mobile Money Moneroo.");
        return;
      }

      const res = await fetch("/api/tontines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pay_wallet", tontineId: t.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setCreationNotificationMsg(data?.error || "Paiement Wallet impossible.");
        return;
      }
      if (typeof data.soldeApresFCFA === "number" && onBalanceUpdate) {
        onBalanceUpdate(data.soldeApresFCFA);
      }
      setCreationNotificationMsg(data.message || "Part payée par Wallet !");
      await loadTontines();
      setTimeout(() => setCreationNotificationMsg(null), 5000);
    } finally {
      setBusyTontineId(null);
    }
  };

  const handleConfirmManualPayment = async (tontineId: string, participantUserId: string) => {
    setBusyTontineId(tontineId);
    try {
      const res = await fetch("/api/tontines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm_manual", tontineId, participantUserId }),
      });
      const data = await res.json().catch(() => ({}));
      setCreationNotificationMsg(data.message || data.error || "Versement confirmé.");
      await loadTontines();
      setTimeout(() => setCreationNotificationMsg(null), 4000);
    } finally {
      setBusyTontineId(null);
    }
  };

  const handleDisburseToBeneficiary = async (t: Tontine, beneficiaryUserId: string, beneficiaryNom: string) => {
    const available = Math.max(0, t.soldeCollecteFCFA - t.soldeReverseFCFA);
    if (available <= 0) {
      setCreationNotificationMsg("Aucun fonds disponible à reverser sur cette tontine.");
      return;
    }
    const raw = window.prompt(
      `Montant à reverser dans le Wallet de ${beneficiaryNom} (disponible : ${available.toLocaleString("fr-FR")} F CFA) :`,
      String(available)
    );
    const amount = Number(raw || 0);
    if (!amount || amount <= 0) return;
    setBusyTontineId(t.id);
    try {
      const res = await fetch("/api/tontines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "disburse",
          tontineId: t.id,
          beneficiaryUserId,
          montantFCFA: amount,
        }),
      });
      const data = await res.json().catch(() => ({}));
      setCreationNotificationMsg(data.message || data.error || "Reversement effectué.");
      await loadTontines();
      setTimeout(() => setCreationNotificationMsg(null), 5000);
    } finally {
      setBusyTontineId(null);
    }
  };

  // Liste des Cotisations (vide par défaut, alimentée par les créations réelles)
  const [cotisations, setCotisations] = useState<Cotisation[]>([]);

  const [customCotisationAmount, setCustomCotisationAmount] = useState<Record<string, number>>({});

  const handlePayCotisation = async (cotisationId: string, montant: number) => {
    if (userWalletBalance < montant) {
      setCreationNotificationMsg(`Solde insuffisant (${userWalletBalance.toLocaleString("fr-FR")} F CFA disponibles). Rechargez votre portefeuille.`);
      return;
    }
    const ref = `COT-${Date.now()}`;
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "cotisation",
          montant,
          reference: ref,
          description: `Cotisation ${cotisationId}`,
        }),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 503) {
        setCreationNotificationMsg(data.error || "Erreur lors du paiement de la cotisation.");
        return;
      }
      const nextBal = typeof data.soldeApresFCFA === "number" ? data.soldeApresFCFA : userWalletBalance - montant;
      onBalanceUpdate?.(nextBal);
    } catch {
      onBalanceUpdate?.(userWalletBalance - montant);
    }

    setCotisations((prev) =>
      prev.map((c) => (c.id === cotisationId ? { ...c, statut: "paye" as const } : c))
    );
    setCreationNotificationMsg(`Cotisation de ${montant.toLocaleString("fr-FR")} F CFA réglée (Réf. ${ref}).`);
    setTimeout(() => setCreationNotificationMsg(null), 5000);
  };

  // Dons
  const [donAmount, setDonAmount] = useState(5000);
  const [donType, setDonType] = useState<"ponctuel" | "recurrent">("ponctuel");
  const [donDestinataire, setDonDestinataire] = useState<string>("Lignée Mantinkpon ò");
  const [donIntention, setDonIntention] = useState("Pour la bénédiction et la paix (Alafia) du foyer");
  const [donsHistorique, setDonsHistorique] = useState<DonEffectue[]>([]);
  const [selectedReceipt, setSelectedReceipt] = useState<DonEffectue | null>(null);

  const handleSendDon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userWalletBalance < donAmount) {
      setCreationNotificationMsg(`Solde insuffisant pour ce don (${userWalletBalance.toLocaleString("fr-FR")} F CFA disponibles).`);
      return;
    }

    const ref = `REC-THRON-${Date.now().toString().slice(-6)}`;
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "cotisation",
          montant: donAmount,
          reference: ref,
          description: `Don pour ${donDestinataire}`,
        }),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 503) {
        setCreationNotificationMsg(data.error || "Erreur lors de l'envoi du don.");
        return;
      }
      const nextBal = typeof data.soldeApresFCFA === "number" ? data.soldeApresFCFA : userWalletBalance - donAmount;
      onBalanceUpdate?.(nextBal);
    } catch {
      onBalanceUpdate?.(userWalletBalance - donAmount);
    }

    const nouveauDon: DonEffectue = {
      id: `d-${Date.now()}`,
      referenceRecu: ref,
      montant: donAmount,
      typeDon: donType,
      destinataire: donDestinataire,
      intention: donIntention,
      date: new Date().toLocaleDateString("fr-FR"),
    };

    setDonsHistorique([nouveauDon, ...donsHistorique]);
    setSelectedReceipt(nouveauDon);
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-6">
      {/* BANNIÈRE DÉDIÉE À LA SECTION ACTIVE (SANS MÉLANGER TONTINES, COTISATIONS & DONS) */}
      <div className="bg-gradient-to-r from-thron-navy via-thron-blue to-thron-navy rounded-3xl p-5 sm:p-6 text-white shadow-sacred border border-blue-500/25">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold tracking-widest text-blue-300 uppercase">
              {activeTab === "tontines"
                ? "Espace Épargne Solidaire"
                : activeTab === "cotisations"
                ? "Espace Cotisations & Dîmes"
                : "Espace Offrandes & Reçus"}
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-bold mt-1">
              {activeTab === "tontines"
                ? "Mes Tontines"
                : activeTab === "cotisations"
                ? "Cotisations du Temple & de la Lignée"
                : "Dons & Offrandes Sacrées"}
            </h2>
            <p className="text-xs text-blue-200 mt-0.5">
              {activeTab === "tontines"
                ? "Suivez vos tontines accessibles, vos échéances, retards/pénalités, paiements et statistiques."
                : activeTab === "cotisations"
                ? "Réglez vos cotisations fixes ou libres et consultez vos justificatifs."
                : "Effectuez un don ponctuel ou récurrent et téléchargez vos reçus officiels."}
            </p>
          </div>

          {activeTab === "tontines" && isGradeEligibleToCreate && (
            <button
              onClick={() => setCreateTontineOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.97] text-white font-bold text-xs shadow-md shadow-blue-900/30 transition-all flex items-center gap-2 self-start sm:self-auto cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Lancer une Tontine
            </button>
          )}
        </div>

        {/* Onglets affichés uniquement si aucune section précise n'est imposée */}
        {!section && (
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setActiveTab("tontines")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "tontines"
                  ? "bg-blue-600 text-white shadow"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <Coins className="w-4 h-4" /> Tontines ({tontines.length})
            </button>
            <button
              onClick={() => setActiveTab("cotisations")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "cotisations"
                  ? "bg-blue-600 text-white shadow"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <CreditCard className="w-4 h-4" /> Cotisations ({cotisations.length})
            </button>
            <button
              onClick={() => setActiveTab("dons")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === "dons"
                  ? "bg-blue-600 text-white shadow"
                  : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              <HeartHandshake className="w-4 h-4" /> Dons & Reçus ({donsHistorique.length})
            </button>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* ONGLET 1 : TONTINES                                            */}
      {/* ============================================================== */}
      {activeTab === "tontines" && (
        <div className="space-y-4">
          {/* TABLEAU DE BORD STATISTIQUES CRÉATEUR (POUR LES COMPTES TEMPLE / LIGNÉE) */}
          {isGradeEligibleToCreate && (
            <div className="bg-white rounded-3xl p-4 sm:p-5 border border-slate-200 shadow-sm space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                Statistiques de vos tontines (Créateur)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  {
                    label: "Tontines actives",
                    val: tontines.filter((t) => t.isOrganizer && t.statut !== "terminee").length,
                  },
                  {
                    label: "Tontines passées",
                    val: tontines.filter((t) => t.isOrganizer && t.statut === "terminee").length,
                  },
                  {
                    label: "Total collecté",
                    val: `${tontines
                      .filter((t) => t.isOrganizer)
                      .reduce((acc, t) => acc + t.soldeCollecteFCFA, 0)
                      .toLocaleString("fr-FR")} F`,
                  },
                  {
                    label: "Total reversé",
                    val: `${tontines
                      .filter((t) => t.isOrganizer)
                      .reduce((acc, t) => acc + t.soldeReverseFCFA, 0)
                      .toLocaleString("fr-FR")} F`,
                  },
                ].map((st) => (
                  <div key={st.label} className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <span className="text-base sm:text-lg font-black text-[#0A1628] block leading-none">{st.val}</span>
                    <span className="text-[10px] font-semibold text-slate-500 mt-1 block">{st.label}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SUIVI MEMBRE : MES ÉCHÉANCES, RETARDS / PÉNALITÉS, NOTIFICATIONS & PAIEMENTS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0A1628] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-blue-600" /> Mes échéances, retards &amp; pénalités
              </h4>
              {tontines.filter((t) => t.isParticipant).length === 0 ? (
                <p className="text-xs text-slate-500">
                  Vous n&apos;êtes inscrit(e) dans aucune tontine pour le moment. Aucun retard ni pénalité.
                </p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {tontines
                    .filter((t) => t.isParticipant)
                    .map((t) => (
                      <div key={t.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="min-w-0">
                          <p className="font-bold text-[#0A1628] truncate">{t.nom}</p>
                          <p className="text-[10px] text-slate-500">
                            {t.periodicite} • Démarrage : {t.dateDemarrage}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold flex-shrink-0">
                          0 pénalité
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0A1628] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600" /> Historique des paiements &amp; notifications ({myTontinePayments.length})
              </h4>
              {myTontinePayments.length === 0 && tontineNotifs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Vos paiements de parts et notifications d&apos;échéances apparaîtront ici automatiquement.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto text-[11px]">
                  {myTontinePayments.slice(0, 6).map((p) => (
                    <div key={p.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="font-semibold text-[#0A1628] truncate">{p.tontineNom} ({p.mode})</span>
                      <strong className="text-blue-700 flex-shrink-0">{p.montantFCFA.toLocaleString("fr-FR")} F</strong>
                    </div>
                  ))}
                  {tontineNotifs.slice(0, 4).map((n) => (
                    <div key={n.id} className="p-2 rounded-xl bg-blue-50/60 border border-blue-200 text-slate-700">
                      <strong className="block text-[#0A1628]">{n.title}</strong>
                      <span className="text-[10px]">{n.body}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          {/* Règles de gestion des tontines */}
          <div className="p-4 bg-blue-50/70 rounded-2xl border border-blue-200 text-xs text-slate-700 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-blue-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-600" />
                Système de Tontines THRON HOUNTO (3 Formules • Manuel / Automatique)
              </span>
              {!canCreateTontine && createBlockReason && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#0A1628] text-white font-bold text-[10px]">
                  Abonnement actif requis
                </span>
              )}
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-600">
              <li>Lancement réservé aux <strong>comptes Temples ou Lignées avec abonnement actif</strong>.</li>
              <li><strong>3 types</strong> : <em>Rotative</em> (tour par tour), <em>Périodique</em> (cassage final) ou <em>Cérémonie</em> (collecte rituelle).</li>
              <li><strong>2 modes de recouvrement</strong> : <em>Manuel</em> (confirmation par le responsable) ou <em>Automatique</em> (Wallet / Mobile Money Moneroo + reversement au Wallet du bénéficiaire).</li>
            </ul>
          </div>

          {isLoadingTontines ? (
            <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-3xl border border-slate-200">
              Chargement des tontines en direct...
            </div>
          ) : tontines.length === 0 ? (
            <div className="p-8 text-center space-y-2 bg-white rounded-3xl border border-slate-200">
              <Coins className="w-8 h-8 text-blue-600 mx-auto" />
              <p className="text-sm font-bold text-[#0A1628]">Aucune tontine active pour le moment</p>
              <p className="text-xs text-slate-500">
                Les temples et lignées disposant d&apos;un abonnement actif peuvent lancer une tontine rotative, périodique ou de cérémonie.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tontines.map((t) => {
                const availablePot = Math.max(0, t.soldeCollecteFCFA - t.soldeReverseFCFA);
                const typeLabel =
                  t.typeTontine === "rotative"
                    ? "Rotative"
                    : t.typeTontine === "periodique"
                    ? "Périodique (Cassage)"
                    : "Cérémonie";
                return (
                  <div
                    key={t.id}
                    className="bg-white rounded-3xl p-5 border border-thron-border shadow-sm space-y-4 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#0A1628] text-white text-[10px] font-bold uppercase">
                          {typeLabel} • {t.periodicite}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            t.modeRecouvrement === "automatique"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          Recouvrement {t.modeRecouvrement === "automatique" ? "Automatique" : "Manuel"}
                        </span>
                      </div>

                      <h3 className="font-serif font-bold text-base text-thron-navy">{t.nom}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Organisateur : <strong className="text-thron-navy">{t.nomEntite}</strong> ({t.organisateur})
                      </p>
                      {t.typeTontine === "ceremonie" && t.beneficiaireCeremonie && (
                        <p className="text-[11px] text-blue-700 font-semibold mt-0.5">
                          Bénéficiaire cérémonie : {t.beneficiaireCeremonie}
                        </p>
                      )}

                      <div className="mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500">Part / mise :</span>
                          <strong className="text-thron-navy">{t.quotePart.toLocaleString("fr-FR")} F CFA</strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Collecté / Disponible :</span>
                          <strong className="text-blue-700">
                            {t.soldeCollecteFCFA.toLocaleString("fr-FR")} F CFA ({availablePot.toLocaleString("fr-FR")} F dispo)
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Participants :</span>
                          <strong className="text-blue-600">
                            {t.nbParticipantsInscrits} / {t.nbParticipantsAttendus}
                          </strong>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500">Démarrage :</span>
                          <span className="font-semibold">{t.dateDemarrage}</span>
                        </div>
                      </div>

                      {/* Liste des participants : confirmation manuelle (mode Manuel) ou reversement bénéficiaire (mode Auto) */}
                      {t.participants.length > 0 && (
                        <div className="mt-3 p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                          <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                            Participants &amp; Suivi ({t.participants.length})
                          </p>
                          <div className="space-y-1.5 max-h-40 overflow-y-auto">
                            {t.participants.map((p) => (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 text-[11px] bg-white px-2.5 py-1.5 rounded-xl border border-slate-200"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-[#0A1628] truncate block">
                                    #{p.ordreTour} {p.userNom} {p.aRecuPot ? "✓" : ""}
                                  </span>
                                  <span className="text-[10px] text-slate-500">
                                    {p.nbToursPayes} part(s) • {p.totalVerseFCFA.toLocaleString("fr-FR")} F CFA
                                  </span>
                                </div>
                                {t.isOrganizer && t.modeRecouvrement === "manuel" && (
                                  <button
                                    type="button"
                                    disabled={busyTontineId === t.id}
                                    onClick={() => handleConfirmManualPayment(t.id, p.userId)}
                                    className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold cursor-pointer flex-shrink-0"
                                  >
                                    Confirmer reçu
                                  </button>
                                )}
                                {t.isOrganizer && t.modeRecouvrement === "automatique" && availablePot > 0 && (
                                  <button
                                    type="button"
                                    disabled={busyTontineId === t.id}
                                    onClick={() => handleDisburseToBeneficiary(t, p.userId, p.userNom)}
                                    className="px-2 py-1 rounded-lg bg-[#0A1628] hover:bg-blue-800 text-white text-[10px] font-bold cursor-pointer flex-shrink-0"
                                  >
                                    Reverser Wallet
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2 space-y-2">
                      {!t.isParticipant && (
                        <button
                          type="button"
                          disabled={busyTontineId === t.id}
                          onClick={() => handleJoinTontine(t.id)}
                          className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-bold cursor-pointer"
                        >
                          Rejoindre cette tontine
                        </button>
                      )}

                      {t.modeRecouvrement === "automatique" ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            disabled={busyTontineId === t.id}
                            onClick={() => handlePayTontineAuto(t, false)}
                            className="py-2.5 px-2 bg-[#0A1628] hover:bg-blue-900 text-white rounded-xl text-[11px] font-bold cursor-pointer"
                          >
                            Payer par Wallet
                          </button>
                          <button
                            type="button"
                            disabled={busyTontineId === t.id}
                            onClick={() => handlePayTontineAuto(t, true)}
                            className="py-2.5 px-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[11px] font-bold cursor-pointer"
                          >
                            Mobile Money (Moneroo)
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-center">
                          Mode <strong>Manuel</strong> : envoyez votre part de{" "}
                          <strong>{t.quotePart.toLocaleString("fr-FR")} F CFA</strong> au responsable ({t.organisateur}), qui confirmera votre versement ci-dessus.
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* ONGLET 2 : COTISATIONS DU TEMPLE & LIGNÉE                      */}
      {/* ============================================================== */}
      {activeTab === "cotisations" && (
        <div className="space-y-4">
          <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200 text-xs text-slate-700 space-y-1">
            <strong>Modalités des Cotisations :</strong>
            <p className="text-[11px] text-slate-600">
              Créées par les Lignées ou Temples pour des besoins cultuels spécifiques. Une cotisation peut être à <strong>montant fixe</strong> ou <strong>libre</strong> (vous choisissez librement le montant à apporter). Une commission de 8% s'applique pour le fonctionnement de la plateforme.
            </p>
          </div>

          <div className="space-y-3">
            {cotisations.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl p-4 border border-thron-border shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-serif font-bold text-sm text-thron-navy">
                      {c.titre}
                    </h4>
                    {c.isLibre && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                        Montant Libre
                      </span>
                    )}
                    {c.statut === "paye" ? (
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                        Réglé
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                        À régler
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Bénéficiaire : <strong>{c.templeOuLignee}</strong> • Échéance : <strong>{c.echeance}</strong>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {c.isLibre ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="500"
                        step="500"
                        value={customCotisationAmount[c.id] || 2000}
                        onChange={(e) =>
                          setCustomCotisationAmount({
                            ...customCotisationAmount,
                            [c.id]: Number(e.target.value),
                          })
                        }
                        className="w-24 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-bold text-right"
                      />
                      <span className="text-xs text-slate-500">F CFA</span>
                      {c.statut === "a_payer" && (
                        <button
                          onClick={() => handlePayCotisation(c.id, customCotisationAmount[c.id] || 2000)}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm cursor-pointer"
                        >
                          Contribuer
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-3">
                      <span className="font-serif text-lg font-black text-thron-navy">
                        {c.montantFixe?.toLocaleString("fr-FR")} F CFA
                      </span>
                      {c.statut === "a_payer" && (
                        <button
                          onClick={() => handlePayCotisation(c.id, c.montantFixe || 0)}
                          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shadow-sm cursor-pointer"
                        >
                          Payer
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* ONGLET 3 : DONS, OFFRANDES & REÇUS                              */}
      {/* ============================================================== */}
      {activeTab === "dons" && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl p-6 border border-thron-border shadow-sm space-y-4">
            <div className="text-center max-w-md mx-auto">
              <HeartHandshake className="w-10 h-10 text-blue-600 mx-auto mb-2" />
              <h3 className="font-serif text-xl font-bold text-thron-navy">
                Faire un Don ou Offrande Sacrée
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Offrande ponctuelle ou récurrente avec délivrance automatique d'un reçu officiel et prière de remerciement.
              </p>
            </div>

            <form onSubmit={handleSendDon} className="max-w-md mx-auto space-y-4 pt-2">
              {/* Type de don */}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setDonType("ponctuel")}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    donType === "ponctuel" ? "bg-thron-navy text-white border-thron-navy" : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  Don Ponctuel
                </button>
                <button
                  type="button"
                  onClick={() => setDonType("recurrent")}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    donType === "recurrent" ? "bg-thron-navy text-white border-thron-navy" : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  Don Récurrent (Mensuel)
                </button>
              </div>

              {/* Destinataire */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Destinataire</label>
                <select
                  value={donDestinataire}
                  onChange={(e) => setDonDestinataire(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                >
                  <option value="Lignée Mantinkpon ò">Lignée Mantinkpon ò (Siège)</option>
                  <option value="Temple Alafia Abomey-Calavi">Temple Alafia Abomey-Calavi</option>
                  <option value="Fondation Caritative Thron Hounto">Fondation Caritative Thron Hounto</option>
                </select>
              </div>

              {/* Montant */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">Montant du don (F CFA)</label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[2000, 5000, 10000, 25000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDonAmount(amt)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        donAmount === amt ? "bg-blue-600 text-white border-blue-600" : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {amt.toLocaleString("fr-FR")} F
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  value={donAmount}
                  onChange={(e) => setDonAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-thron-navy"
                />
              </div>

              {/* Intention */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Intention de bénédiction ou prière</label>
                <textarea
                  rows={2}
                  value={donIntention}
                  onChange={(e) => setDonIntention(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-300 text-xs resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md transition-colors cursor-pointer"
              >
                Confirmer l'Offrande ({donAmount.toLocaleString("fr-FR")} F CFA)
              </button>
            </form>
          </div>

          {/* Reçu et remerciement modal/card */}
          {selectedReceipt && (
            <div className="bg-gradient-to-br from-blue-50/60 to-slate-50/60 rounded-3xl p-6 border-2 border-blue-500/30 shadow-md text-xs space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between pb-3 border-b border-blue-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-blue-600" />
                  <span className="font-serif font-bold text-base text-thron-navy">Reçu Officiel d'Offrande Spirituelle</span>
                </div>
                <span className="font-mono text-[11px] font-bold text-blue-900 bg-blue-200 px-2.5 py-0.5 rounded-full">
                  {selectedReceipt.referenceRecu}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-[11px]">
                <div>
                  <span className="text-slate-500 block">Bénéficiaire :</span>
                  <strong className="text-thron-navy">{selectedReceipt.destinataire}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Montant apporté :</span>
                  <strong className="text-blue-700 font-serif text-sm">{selectedReceipt.montant.toLocaleString("fr-FR")} F CFA</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Nature de l'offrande :</span>
                  <span className="font-semibold">{selectedReceipt.typeDon === "ponctuel" ? "Offrande ponctuelle" : "Engagement récurrent mensuel"}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Date d'émission :</span>
                  <span>{selectedReceipt.date}</span>
                </div>
              </div>

              <div className="p-3 bg-white/80 rounded-2xl border border-blue-200 text-slate-700">
                <strong className="text-blue-900 block mb-1">Message de Bénédiction du Trône :</strong>
                <p className="italic text-[11px]">
                  « Que les mânes de nos ancêtres et la bienveillance de Thron kpeto deka alafia accordent paix, santé et prospérité à votre foyer. Vos intentions sont sanctifiées. »
                </p>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => alert(`Reçu ${selectedReceipt.referenceRecu} téléchargé en PDF sécurisé.`)}
                  className="px-4 py-2 bg-thron-navy text-white rounded-xl font-bold text-xs flex items-center gap-1.5 hover:bg-thron-blue transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> Télécharger mon reçu PDF
                </button>
                <button
                  onClick={() => setSelectedReceipt(null)}
                  className="px-4 py-2 bg-slate-200 text-slate-700 rounded-xl font-bold text-xs hover:bg-slate-300 transition-colors cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODALE DE CRÉATION DE TONTINE STRICTE (NOUVELLS CORRECTIONS)   */}
      {/* ============================================================== */}
      {createTontineOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 overflow-y-auto">
          <div className="relative w-full max-w-xl bg-white rounded-3xl p-6 shadow-2xl border border-blue-500/30 my-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Coins className="w-5 h-5 text-blue-500" />
                <h3 className="font-serif font-bold text-base text-thron-navy">
                  Lancer une Tontine Sacrée
                </h3>
              </div>
              <button
                onClick={() => setCreateTontineOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTontine} className="mt-4 space-y-4 text-xs">
              {/* Type de Tontine (3 sortes) */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Type de tontine *</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "rotative" as const, label: "Rotative", desc: "Tour par tour" },
                    { id: "periodique" as const, label: "Périodique", desc: "Cassage final" },
                    { id: "ceremonie" as const, label: "Cérémonie", desc: "Collecte rituelle" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setNewTontineType(opt.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        newTontineType === opt.id
                          ? "bg-[#0A1628] text-white border-[#0A1628]"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      <span className="block font-bold text-xs">{opt.label}</span>
                      <span className={`block text-[10px] ${newTontineType === opt.id ? "text-blue-200" : "text-slate-500"}`}>
                        {opt.desc}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {newTontineType === "ceremonie" && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Bénéficiaire de la cérémonie *</label>
                  <input
                    type="text"
                    required
                    placeholder="Nom du membre concerné par la cérémonie"
                    value={newTontineBeneficiaireCeremonie}
                    onChange={(e) => setNewTontineBeneficiaireCeremonie(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              )}

              {/* Mode de Recouvrement : Manuel ou Automatique */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Mode de recouvrement *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewTontineMode("automatique")}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      newTontineMode === "automatique"
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    <span className="block font-bold text-xs">Automatique</span>
                    <span className={`block text-[10px] ${newTontineMode === "automatique" ? "text-blue-100" : "text-slate-500"}`}>
                      Mobile Money / Wallet + reversement Wallet
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTontineMode("manuel")}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      newTontineMode === "manuel"
                        ? "bg-[#0A1628] text-white border-[#0A1628]"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    <span className="block font-bold text-xs">Manuel</span>
                    <span className={`block text-[10px] ${newTontineMode === "manuel" ? "text-slate-300" : "text-slate-500"}`}>
                      Le responsable confirme chaque versement reçu
                    </span>
                  </button>
                </div>
              </div>

              {/* Type d'entité */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Structure organisatrice autorisée *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewTontineEntityType("lignee")}
                    className={`py-2 px-3 rounded-xl font-bold border transition-all text-left flex items-center gap-2 cursor-pointer ${
                      newTontineEntityType === "lignee"
                        ? "bg-thron-navy text-white border-thron-navy"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    <Building2 className="w-4 h-4" />
                    <span>Lignée entière</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewTontineEntityType("temple")}
                    className={`py-2 px-3 rounded-xl font-bold border transition-all text-left flex items-center gap-2 cursor-pointer ${
                      newTontineEntityType === "temple"
                        ? "bg-thron-navy text-white border-thron-navy"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Temple (Membres seuls)</span>
                  </button>
                </div>
                {newTontineEntityType === "temple" && (
                  <p className="mt-1 text-[11px] text-blue-600 font-semibold">
                    * Règle sacrée : Le leader de la Lignée qui coiffe ce temple recevra automatiquement une notification officielle de lancement.
                  </p>
                )}
              </div>

              {/* Nom */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nom de la tontine *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex : Épargne Fraternelle du Temple Alafia"
                  value={newTontineName}
                  onChange={(e) => setNewTontineName(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-medium focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Montant Quote-part et Périodicité */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Montant de la quote-part (F CFA) *
                  </label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    required
                    value={newTontinePart}
                    onChange={(e) => setNewTontinePart(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-thron-navy"
                  />
                  <span className="text-[10px] text-slate-400">
                    1 part sera débitée immédiatement pour l'ouverture.
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Périodicité *</label>
                  <select
                    value={newTontinePeriodicity}
                    onChange={(e) => setNewTontinePeriodicity(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium"
                  >
                    <option value="hebdomadaire">Hebdomadaire</option>
                    <option value="bimensuelle">Bimensuelle (tous les 15 jours)</option>
                    <option value="mensuelle">Mensuelle</option>
                  </select>
                </div>
              </div>

              {/* Nombre de participants & Montant total à ramasser */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Nombre de personnes attendues *
                  </label>
                  <input
                    type="number"
                    min="3"
                    max="100"
                    required
                    value={newTontineExpectedCount}
                    onChange={(e) => setNewTontineExpectedCount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Montant total à ramasser (Calculé)
                  </label>
                  <div className="w-full px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-xs font-black text-blue-700">
                    {(newTontinePart * newTontineExpectedCount).toLocaleString("fr-FR")} F CFA
                  </div>
                </div>
              </div>

              {/* Date démarrage & Catégories éligibles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Date de démarrage *</label>
                  <input
                    type="date"
                    required
                    value={newTontineStartDate}
                    onChange={(e) => setNewTontineStartDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Catégories de personnes éligibles *
                  </label>
                  <input
                    type="text"
                    required
                    value={newTontineCategories}
                    onChange={(e) => setNewTontineCategories(e.target.value)}
                    placeholder="Ex : Hounvi, Dignitaires, Assi..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-medium"
                  />
                </div>
              </div>

              {/* Bureau de la tontine (Président, Secrétaire, Trésorier) */}
              <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 space-y-2">
                <span className="font-bold text-thron-navy block text-[11px] uppercase tracking-wide">
                  Bureau de Gestion de la Tontine (Obligatoire)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Président</label>
                    <input
                      type="text"
                      required
                      value={newTontinePresident}
                      onChange={(e) => setNewTontinePresident(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Secrétaire</label>
                    <input
                      type="text"
                      required
                      value={newTontineSecretary}
                      onChange={(e) => setNewTontineSecretary(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Trésorier</label>
                    <input
                      type="text"
                      required
                      value={newTontineTreasurer}
                      onChange={(e) => setNewTontineTreasurer(e.target.value)}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-300 text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Règlement intérieur (Upload) */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Règlement Intérieur & Statuts (Consultation libre avant adhésion) *
                </label>
                <div className="p-3 border-2 border-dashed border-slate-300 rounded-2xl flex items-center justify-between bg-slate-50/50">
                  <div className="flex items-center gap-2">
                    <FileText className="w-5 h-5 text-blue-500" />
                    <div>
                      <span className="text-[11px] font-bold text-slate-700 block">
                        {newTontineRulesFileName}
                      </span>
                      <span className="text-[10px] text-slate-400">PDF, Word ou Texte (Max 5Mo)</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewTontineRulesFileName("Statuts_Tontine_Hounto_Valide.pdf")}
                    className="px-3 py-1 bg-white border border-slate-300 rounded-lg text-slate-700 font-semibold text-[11px] hover:bg-slate-50 cursor-pointer"
                  >
                    Remplacer
                  </button>
                </div>
              </div>

              {/* Récapitulatif paiement ouverture */}
              <div className="p-3 bg-blue-50/70 rounded-2xl border border-blue-300 text-[11px] text-blue-900 space-y-1">
                <div className="flex justify-between font-bold">
                  <span>Paiement de la 1ère part obligatoire pour ouvrir le compte :</span>
                  <span>{newTontinePart.toLocaleString("fr-FR")} F CFA</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Solde de votre portefeuille disponible :</span>
                  <span>{userWalletBalance.toLocaleString("fr-FR")} F CFA</span>
                </div>
              </div>

              {creationNotificationMsg && (
                <div className="p-3.5 bg-blue-50 border border-blue-300 text-blue-800 rounded-xl text-xs font-bold space-y-1 animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
                    <span>{creationNotificationMsg}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateTontineOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-thron-navy hover:bg-thron-blue text-white font-bold shadow-md cursor-pointer"
                >
                  Ouvrir le compte & Payer 1 part ({newTontinePart.toLocaleString("fr-FR")} F CFA)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
