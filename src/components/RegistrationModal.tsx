"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  Phone,
  Mail,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
  ArrowLeft,
  Crown,
  Users,
  Compass,
  Building2,
  GitBranch,
  Filter,
  MapPin,
  Search,
  RotateCcw,
} from "lucide-react";
import { COURANTS_OFFICIELS, LIGNEE_MANTINKPON_O, TEMPLES_OFFICIELS } from "@/lib/data";
import {
  FAMILY_LINKS,
  FEMALE_GRADES_ORDERED,
  getAllowedMaleGradesUnderHead,
  getMaleGradeRank,
} from "@/lib/gradesHierarchy";
import { VoiceGuideButton } from "./VoiceGuideButton";
import { GoogleLoginButton } from "./GoogleOneTapAndPush";

export interface PreselectedTempleContext {
  id: string;
  nom: string;
  courantId?: string;
  courantNom?: string;
  ligneeId?: string;
  ligneeNom: string;
  responsableNom: string;
  responsableUserId?: string;
  responsableGrade: string;
  pays?: string;
  commune?: string;
}

interface RegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (userData: any) => void;
  onSwitchToLogin?: () => void;
  preselectedTemple?: PreselectedTempleContext | null;
  initialProfileType?: RegistrationType | null;
  currentUser?: {
    id?: string;
    nom?: string;
    prenom?: string;
    email?: string;
    telephone?: string;
  } | null;
}

export type RegistrationType = "membre" | "chef" | "visiteur";

interface LiveTempleItem {
  id: string;
  nom: string;
  courantId: string;
  courantNom?: string;
  ligneeId?: string;
  ligneeNom: string;
  responsableNom: string;
  responsableUserId?: string;
  responsableGrade: string;
  pays?: string;
  commune?: string;
}

function normMatch(value?: string | null): string {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^lignee\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

interface LiveHeadItem {
  id: string;
  nomComplet: string;
  grade: string;
  lignee: string;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onSwitchToLogin,
  preselectedTemple = null,
  initialProfileType = null,
  currentUser = null,
}) => {
  const [profileType, setProfileType] = useState<RegistrationType | null>(null);
  const [step, setStep] = useState<number>(1);
  const [isUsingPreselectedTemple, setIsUsingPreselectedTemple] = useState<boolean>(false);

  // Données live chargées depuis Neon (/api/temples et /api/genealogy)
  const [liveTemples, setLiveTemples] = useState<LiveTempleItem[]>([]);
  const [liveHeads, setLiveHeads] = useState<LiveHeadItem[]>([]);
  const [isLoadingTemples, setIsLoadingTemples] = useState<boolean>(false);

  // Étape 2 Membre : Courant -> Lignée -> Temple -> Genre
  const [selectedCourantId, setSelectedCourantId] = useState<string>(COURANTS_OFFICIELS[0].id);
  const [selectedLignee, setSelectedLignee] = useState<string>(LIGNEE_MANTINKPON_O.nom);
  const [selectedTempleId, setSelectedTempleId] = useState<string>("");
  const [sexe, setSexe] = useState<"homme" | "femme">("homme");

  // Filtres pour la sélection du temple (Grade, Pays, Ville, Recherche)
  const [templeFilterGrade, setTempleFilterGrade] = useState<string>("all");
  const [templeFilterPays, setTempleFilterPays] = useState<string>("all");
  const [templeFilterVille, setTempleFilterVille] = useState<string>("all");
  const [templeSearchQuery, setTempleSearchQuery] = useState<string>("");

  // Étape 3 Membre : Grade (plafonné au grade de la tête) + Liens de famille (cases à cocher)
  const [selectedGradeId, setSelectedGradeId] = useState<string>("h_hounvi");
  const [selectedFamilyLinks, setSelectedFamilyLinks] = useState<string[]>([]);

  // Parcours Chef de lignée / temple
  const [chefChoice, setChefChoice] = useState<"lignee" | "temple" | null>(null);
  const [nomLigneeCreee, setNomLigneeCreee] = useState("");
  const [nomSiegeAncestral, setNomSiegeAncestral] = useState("");
  const [selectedParentHeadId, setSelectedParentHeadId] = useState<string>("");
  const [nomTemplePrincipal, setNomTemplePrincipal] = useState("");
  const [templePays, setTemplePays] = useState("Bénin");
  const [templeDepartement, setTempleDepartement] = useState("Zou");
  const [templeCommune, setTempleCommune] = useState("Abomey");
  const [templeArrondissement, setTempleArrondissement] = useState("");
  const [templeQuartier, setTempleQuartier] = useState("");
  const [templeLienLocalisation, setTempleLienLocalisation] = useState("");

  // Coordonnées de base
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+229 ");
  const [password, setPassword] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isCompleted, setIsCompleted] = useState(false);
  const [registeredUser, setRegisteredUser] = useState<any>(null);

  // Pré-remplissage automatique si l'utilisateur est déjà connecté (ex: Google Login)
  const isLoggedInSelfUpgrade = Boolean(
    currentUser?.email &&
      email.trim().toLowerCase() === currentUser.email.trim().toLowerCase()
  );

  useEffect(() => {
    if (!isOpen || preselectedTemple) return;
    if (initialProfileType === "membre" || initialProfileType === "chef") {
      setProfileType(initialProfileType);
      setStep(2);
    }
  }, [isOpen, initialProfileType, preselectedTemple]);

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    if (currentUser.email) setEmail(currentUser.email);
    if (currentUser.prenom && !prenom) setPrenom(currentUser.prenom);
    if (currentUser.nom && !nom) setNom(currentUser.nom);
    if (currentUser.telephone && (!phone || phone.trim() === "+229")) {
      setPhone(currentUser.telephone);
    }
  }, [isOpen, currentUser]);

  // Synchronisation automatique si la modale est ouverte depuis "Devenir membre" d'un temple précis
  useEffect(() => {
    if (!isOpen) return;
    if (preselectedTemple) {
      setIsUsingPreselectedTemple(true);
      setProfileType("membre");
      setStep(1);
      setSelectedLignee(preselectedTemple.ligneeNom || LIGNEE_MANTINKPON_O.nom);
      setSelectedTempleId(preselectedTemple.id);
      if (preselectedTemple.courantId) {
        const matchedCourant = COURANTS_OFFICIELS.find(
          (c) =>
            c.id === preselectedTemple.courantId ||
            normMatch(c.nom) === normMatch(preselectedTemple.courantNom)
        );
        if (matchedCourant) setSelectedCourantId(matchedCourant.id);
      } else if (preselectedTemple.courantNom) {
        const matchedCourant = COURANTS_OFFICIELS.find(
          (c) => normMatch(c.nom) === normMatch(preselectedTemple.courantNom)
        );
        if (matchedCourant) setSelectedCourantId(matchedCourant.id);
      }
      setErrorMsg("");
      setIsCompleted(false);
    } else {
      setIsUsingPreselectedTemple(false);
    }
  }, [isOpen, preselectedTemple]);

  useEffect(() => {
    if (!isOpen) return;
    setIsLoadingTemples(true);
    fetch("/api/temples", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.temples) && data.temples.length > 0) {
          const mapped: LiveTempleItem[] = data.temples.map((t: any) => ({
            id: String(t.id),
            nom: t.nom || "Temple Thron",
            courantId: t.courant_id || COURANTS_OFFICIELS[0].id,
            courantNom: t.courant_nom || COURANTS_OFFICIELS[0].nom,
            ligneeId: t.lignee_id ? String(t.lignee_id) : undefined,
            ligneeNom: t.lignee_nom || LIGNEE_MANTINKPON_O.nom,
            responsableNom: t.responsable_nom || "Tête de Temple",
            responsableUserId: t.responsable_user_id ? String(t.responsable_user_id) : undefined,
            responsableGrade: t.grade_responsable || "Hounnon",
            pays: t.pays || "Bénin",
            commune: t.commune || "",
          }));
          setLiveTemples(mapped);
          if (!selectedTempleId && !preselectedTemple && mapped[0]) {
            setSelectedTempleId(mapped[0].id);
          }
        } else {
          const fallback: LiveTempleItem[] = TEMPLES_OFFICIELS.map((t) => ({
            id: t.id,
            nom: t.nom,
            courantId: COURANTS_OFFICIELS[0].id,
            courantNom: COURANTS_OFFICIELS[0].nom,
            ligneeNom: LIGNEE_MANTINKPON_O.nom,
            responsableNom: t.responsableNom,
            responsableGrade: (t as any).gradeResponsable || (t as any).grade || "Hounnon",
            pays: t.pays || "Bénin",
            commune: t.commune,
          }));
          setLiveTemples(fallback);
          if (!selectedTempleId && !preselectedTemple && fallback[0]) {
            setSelectedTempleId(fallback[0].id);
          }
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingTemples(false));

    fetch("/api/genealogy", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.nodes)) {
          const eligibleHeads: LiveHeadItem[] = data.nodes
            .filter((n: any) => getMaleGradeRank(n.grade || n.gradeId || "") >= 5)
            .map((n: any) => ({
              id: String(n.id),
              nomComplet: n.nomComplet || `${n.prenom} ${n.nom}`,
              grade: n.grade || "Hounnon",
              lignee: n.lignee || LIGNEE_MANTINKPON_O.nom,
            }));
          setLiveHeads(eligibleHeads);
          if (!selectedParentHeadId && eligibleHeads[0]) {
            setSelectedParentHeadId(eligibleHeads[0].id);
          }
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const selectedCourantObj = useMemo(
    () => COURANTS_OFFICIELS.find((c) => c.id === selectedCourantId) || COURANTS_OFFICIELS[0],
    [selectedCourantId]
  );

  const templeMatchesCourant = (t: LiveTempleItem): boolean => {
    if (!t.courantId && !t.courantNom) {
      return selectedCourantId === COURANTS_OFFICIELS[0].id;
    }
    if (t.courantId === selectedCourantId) return true;
    if (t.courantNom && normMatch(t.courantNom) === normMatch(selectedCourantObj.nom)) return true;
    // Compatibilité avec les IDs courants de Neon (ex. c_alafia / courant-1)
    if (
      selectedCourantId === COURANTS_OFFICIELS[0].id &&
      (normMatch(t.courantId).includes("alafia") || normMatch(t.courantId).includes("deka"))
    ) {
      return true;
    }
    return false;
  };

  // Cascade dynamique : Courant -> Lignées -> Temples
  const ligneesForCourant = useMemo(() => {
    const byKey = new Map<string, string>();
    liveTemples.filter(templeMatchesCourant).forEach((t) => {
      const k = normMatch(t.ligneeNom);
      if (k && !byKey.has(k)) byKey.set(k, t.ligneeNom);
    });
    if (byKey.size === 0 && selectedCourantId === COURANTS_OFFICIELS[0].id) {
      byKey.set(normMatch(LIGNEE_MANTINKPON_O.nom), LIGNEE_MANTINKPON_O.nom);
    }
    return Array.from(byKey.values());
  }, [liveTemples, selectedCourantId, selectedCourantObj]);

  // Auto-synchroniser la lignée sélectionnée si celle en cours n'est plus dans la liste du courant
  useEffect(() => {
    if (ligneesForCourant.length > 0) {
      const match = ligneesForCourant.find((l) => normMatch(l) === normMatch(selectedLignee));
      if (!match) {
        setSelectedLignee(ligneesForCourant[0]);
      } else if (match !== selectedLignee) {
        setSelectedLignee(match);
      }
    }
  }, [ligneesForCourant, selectedLignee]);

  const templesForLignee = useMemo(() => {
    const wantedLignee = normMatch(selectedLignee);
    return liveTemples.filter((t) => {
      if (!templeMatchesCourant(t)) return false;
      if (!wantedLignee) return true;
      return (
        normMatch(t.ligneeNom) === wantedLignee ||
        (t.ligneeId ? normMatch(t.ligneeId) === wantedLignee : false)
      );
    });
  }, [liveTemples, selectedLignee, selectedCourantId, selectedCourantObj]);

  // Options dynamiques pour les filtres (Grade, Pays, Ville)
  const availableTempleGrades = useMemo(() => {
    const grades = Array.from(
      new Set(templesForLignee.map((t) => t.responsableGrade).filter(Boolean))
    );
    return grades.sort((a, b) => getMaleGradeRank(a) - getMaleGradeRank(b));
  }, [templesForLignee]);

  const availableTemplePays = useMemo(() => {
    return Array.from(
      new Set(templesForLignee.map((t) => (t.pays || "").trim()).filter(Boolean))
    ).sort((a, b) => a.localeCompare(b, "fr"));
  }, [templesForLignee]);

  const availableTempleVilles = useMemo(() => {
    return Array.from(
      new Set(
        templesForLignee
          .filter((t) => templeFilterPays === "all" || (t.pays || "").trim() === templeFilterPays)
          .map((t) => (t.commune || "").trim())
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, "fr"));
  }, [templesForLignee, templeFilterPays]);

  const filteredTemplesForLignee = useMemo(() => {
    const q = normMatch(templeSearchQuery);
    return templesForLignee.filter((t) => {
      if (templeFilterGrade !== "all" && normMatch(t.responsableGrade) !== normMatch(templeFilterGrade)) {
        return false;
      }
      if (templeFilterPays !== "all" && (t.pays || "").trim() !== templeFilterPays) {
        return false;
      }
      if (templeFilterVille !== "all" && (t.commune || "").trim() !== templeFilterVille) {
        return false;
      }
      if (q) {
        const hay = normMatch(`${t.nom} ${t.responsableNom} ${t.responsableGrade} ${t.commune || ""} ${t.pays || ""}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [templesForLignee, templeFilterGrade, templeFilterPays, templeFilterVille, templeSearchQuery]);

  // Synchroniser le temple sélectionné dès que la liste filtrée change
  useEffect(() => {
    if (isUsingPreselectedTemple) return;
    if (filteredTemplesForLignee.length > 0) {
      if (!filteredTemplesForLignee.some((t) => t.id === selectedTempleId)) {
        setSelectedTempleId(filteredTemplesForLignee[0].id);
      }
    }
  }, [filteredTemplesForLignee, selectedTempleId, isUsingPreselectedTemple]);

  const activeTemple = useMemo<LiveTempleItem | null>(() => {
    if (isUsingPreselectedTemple && preselectedTemple) {
      const enriched = liveTemples.find(
        (t) =>
          t.id === preselectedTemple.id ||
          normMatch(t.nom) === normMatch(preselectedTemple.nom) ||
          normMatch(t.responsableNom) === normMatch(preselectedTemple.responsableNom)
      );
      if (enriched) return enriched;
      return {
        id: preselectedTemple.id,
        nom: preselectedTemple.nom,
        courantId: preselectedTemple.courantId || COURANTS_OFFICIELS[0].id,
        courantNom: preselectedTemple.courantNom || COURANTS_OFFICIELS[0].nom,
        ligneeId: preselectedTemple.ligneeId,
        ligneeNom: preselectedTemple.ligneeNom || LIGNEE_MANTINKPON_O.nom,
        responsableNom: preselectedTemple.responsableNom,
        responsableUserId: preselectedTemple.responsableUserId,
        responsableGrade: preselectedTemple.responsableGrade || "Hounnon",
        pays: preselectedTemple.pays || "Bénin",
        commune: preselectedTemple.commune || "",
      };
    }
    return (
      filteredTemplesForLignee.find((t) => t.id === selectedTempleId) ||
      filteredTemplesForLignee[0] ||
      templesForLignee[0] ||
      null
    );
  }, [isUsingPreselectedTemple, preselectedTemple, liveTemples, filteredTemplesForLignee, templesForLignee, selectedTempleId]);

  const hasActiveTempleFilters =
    templeFilterGrade !== "all" ||
    templeFilterPays !== "all" ||
    templeFilterVille !== "all" ||
    templeSearchQuery.trim().length > 0;

  // Liste des grades autorisés selon Genre ET plafonnée au grade de la tête du temple choisi
  const availableGrades = useMemo(() => {
    if (sexe === "femme") return FEMALE_GRADES_ORDERED;
    return getAllowedMaleGradesUnderHead(activeTemple?.responsableGrade || "Togbé");
  }, [sexe, activeTemple?.responsableGrade]);

  useEffect(() => {
    if (availableGrades.length > 0 && !availableGrades.some((g) => g.id === selectedGradeId)) {
      setSelectedGradeId(availableGrades[0].id);
    }
  }, [availableGrades, selectedGradeId]);

  if (!isOpen) return null;

  const resetAll = () => {
    setProfileType(null);
    setChefChoice(null);
    setStep(1);
    setErrorMsg("");
    setIsCompleted(false);
    setRegisteredUser(null);
    setPassword("");
    setSelectedFamilyLinks([]);
    setTempleFilterGrade("all");
    setTempleFilterPays("all");
    setTempleFilterVille("all");
    setTempleSearchQuery("");
    setIsUsingPreselectedTemple(false);
  };

  const toggleFamilyLink = (linkId: string) => {
    setSelectedFamilyLinks((prev) =>
      prev.includes(linkId) ? prev.filter((x) => x !== linkId) : [...prev, linkId]
    );
  };

  const submitRegistration = async (payload: Record<string, any>) => {
    setErrorMsg("");
    if (!prenom.trim() || !nom.trim()) {
      setErrorMsg("Veuillez renseigner votre prénom et votre nom.");
      return;
    }
    if (!isLoggedInSelfUpgrade && (!password || password.length < 8)) {
      setErrorMsg("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (isLoggedInSelfUpgrade && password.length > 0 && password.length < 8) {
      setErrorMsg("Si vous définissez un mot de passe, il doit contenir au moins 8 caractères.");
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prenom: prenom.trim(),
          nom: nom.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
          sexe,
          ...payload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success || !data?.user) {
        setErrorMsg(data?.error || "Impossible de créer le compte.");
        return;
      }
      if (payload.accountType === "visiteur") {
        onSuccess(data.user);
        onClose();
        resetAll();
      } else {
        setRegisteredUser(data.user);
        setIsCompleted(true);
      }
    } catch {
      setErrorMsg("Erreur de connexion au serveur d'inscription.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeCourantLabel =
    COURANTS_OFFICIELS.find((c) => c.id === selectedCourantId)?.nom || COURANTS_OFFICIELS[0].nom;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-blue-500/25 p-6 sm:p-8 my-8 animate-in fade-in zoom-in-95 duration-200">
        <button
          type="button"
          onClick={() => {
            onClose();
            resetAll();
          }}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Fermer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* EN-TÊTE */}
        <div className="text-center mb-5">
          <h3 className="font-serif text-xl sm:text-2xl font-black text-[#0A1628]">
            {isUsingPreselectedTemple && activeTemple
              ? `Devenir membre — ${activeTemple.nom}`
              : "Inscription à THRON HOUNTO"}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {isCompleted
              ? "Votre compte a été enregistré"
              : isUsingPreselectedTemple && activeTemple
              ? `Adhésion sous ${activeTemple.responsableNom} (${activeTemple.responsableGrade}) — Étape ${step} sur 3`
              : profileType === null
              ? "Choisissez votre profil pour démarrer étape par étape"
              : profileType === "membre"
              ? `Membre de lignée / temple — Étape ${step} sur 3`
              : profileType === "chef"
              ? `Chef de lignée / temple — Étape ${step} sur 3`
              : "Inscription rapide Visiteur (Agbilinon)"}
          </p>
          <div className="mt-2.5 flex justify-center">
            <VoiceGuideButton
              label="Écouter l'aide"
              text="Bienvenue sur THRON HOUNTO. Choisissez Membre de lignée ou temple pour vous rattacher à votre communauté étape par étape, ou Chef de lignée et temple pour créer votre propre lignée ou temple."
            />
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-800 text-xs flex items-center gap-2 font-semibold">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* ÉCRAN DE CONFIRMATION FINALE */}
        {isCompleted ? (
          <div className="text-center space-y-4 py-4">
            <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h4 className="font-serif text-lg font-black text-[#0A1628]">
              Demande transmise avec succès !
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
              Votre compte est créé et votre demande de rattachement a été envoyée à la tête concernée pour validation officielle sur l&apos;arbre généalogique.
            </p>
            <button
              type="button"
              onClick={() => {
                if (registeredUser) onSuccess(registeredUser);
                onClose();
                resetAll();
              }}
              className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold cursor-pointer"
            >
              Accéder à mon espace THRON HOUNTO
            </button>
          </div>
        ) : profileType === null ? (
          /* ================================================================ */
          /* ÉTAPE 1 : CHOIX PRINCIPAL (MEMBRE vs CHEF DE LIGNÉE / TEMPLE)    */
          /* ================================================================ */
          <div className="space-y-4">
            <GoogleLoginButton
              text="signup_with"
              onSuccess={(user) => {
                onSuccess(user);
                onClose();
                resetAll();
              }}
              onError={setErrorMsg}
            />

            <div className="grid gap-3">
              <button
                type="button"
                onClick={() => {
                  setProfileType("membre");
                  setStep(1);
                }}
                className="p-4 rounded-2xl border-2 border-slate-200 hover:border-blue-600 bg-white hover:bg-blue-50/50 text-left transition-all flex items-start gap-4 cursor-pointer shadow-sm"
              >
                <div className="w-12 h-12 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center flex-shrink-0">
                  <Users className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-sm text-[#0A1628]">Membre de lignée / temple</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                      Affiliation
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Inscrivez-vous étape par étape sous une tête (Courant → Lignée → Temple → Genre → Grade &amp; Lien de famille).
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setProfileType("chef");
                  setStep(1);
                }}
                className="p-4 rounded-2xl border-2 border-slate-200 hover:border-[#0A1628] bg-white hover:bg-slate-50 text-left transition-all flex items-start gap-4 cursor-pointer shadow-sm"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#0A1628] text-blue-400 flex items-center justify-center flex-shrink-0">
                  <Crown className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-bold text-sm text-[#0A1628]">Chef de lignée / temple</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#0A1628] text-white">
                      Hounnon+
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                    Créez votre propre lignée ou votre temple (à partir du grade Hounnon), gérez votre arbre et votre communauté.
                  </p>
                </div>
              </button>
            </div>

            <div className="pt-2 flex flex-col items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setProfileType("visiteur");
                  setStep(1);
                }}
                className="text-slate-600 hover:text-blue-700 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5 text-blue-600" />
                <span>S&apos;inscrire simplement comme Visiteur (Agbilinon)</span>
              </button>

              {onSwitchToLogin && (
                <p className="text-slate-500">
                  Déjà inscrit ?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSwitchToLogin();
                    }}
                    className="font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    Se connecter
                  </button>
                </p>
              )}
            </div>
          </div>
        ) : profileType === "membre" ? (
          /* ================================================================ */
          /* PARCOURS MEMBRE DE LIGNÉE / TEMPLE (3 ÉTAPES)                    */
          /* ================================================================ */
          <div className="space-y-4 text-xs">
            {step === 1 && (
              <div className="space-y-3.5">
                {isUsingPreselectedTemple && activeTemple ? (
                  /* PARCOURS CONTEXTUALISÉ DEPUIS LA FICHE D'UN TEMPLE */
                  <div className="rounded-2xl border-2 border-blue-600/30 bg-blue-50/70 p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase">
                          <Building2 className="w-3 h-3" /> Temple sélectionné
                        </span>
                        <h4 className="font-black text-sm text-[#0A1628] mt-1.5">
                          {activeTemple.nom}
                        </h4>
                        <p className="text-[11px] font-semibold text-blue-800">
                          Tête : {activeTemple.responsableNom} ({activeTemple.responsableGrade})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsUsingPreselectedTemple(false)}
                        className="text-[11px] font-bold text-blue-700 hover:underline cursor-pointer flex-shrink-0"
                      >
                        Changer
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 pt-1 border-t border-blue-200/70">
                      <span className="font-semibold text-[#0A1628]">{activeTemple.ligneeNom}</span>
                      {(activeTemple.commune || activeTemple.pays) && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-blue-600" />
                          {[activeTemple.commune, activeTemple.pays].filter(Boolean).join(", ")}
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  /* PARCOURS GÉNÉRAL : COURANT -> LIGNÉE -> TEMPLE AVEC FILTRES */
                  <>
                    <div>
                      <label className="block font-bold text-[#0A1628] mb-1">1. Choisissez votre Courant</label>
                      <select
                        value={selectedCourantId}
                        onChange={(e) => {
                          setSelectedCourantId(e.target.value);
                          setSelectedTempleId("");
                          setTempleFilterGrade("all");
                          setTempleFilterPays("all");
                          setTempleFilterVille("all");
                          setTempleSearchQuery("");
                        }}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                      >
                        {COURANTS_OFFICIELS.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.nom}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-bold text-[#0A1628] mb-1">2. Choisissez la Lignée</label>
                      <select
                        value={selectedLignee}
                        onChange={(e) => {
                          setSelectedLignee(e.target.value);
                          setSelectedTempleId("");
                          setTempleFilterGrade("all");
                          setTempleFilterPays("all");
                          setTempleFilterVille("all");
                          setTempleSearchQuery("");
                        }}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                      >
                        {ligneesForCourant.length > 0 ? (
                          ligneesForCourant.map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))
                        ) : (
                          <option value="">Aucune lignée enregistrée pour ce courant</option>
                        )}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <label className="font-bold text-[#0A1628] flex items-center gap-1.5">
                          <span>3. Choisissez le Temple</span>
                          <span className="px-1.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[10px] font-bold">
                            {isLoadingTemples ? "Chargement..." : `${filteredTemplesForLignee.length} / ${templesForLignee.length}`}
                          </span>
                        </label>
                        {hasActiveTempleFilters && (
                          <button
                            type="button"
                            onClick={() => {
                              setTempleFilterGrade("all");
                              setTempleFilterPays("all");
                              setTempleFilterVille("all");
                              setTempleSearchQuery("");
                            }}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Réinitialiser
                          </button>
                        )}
                      </div>

                      {/* FILTRES RAPIDES : GRADE, PAYS, VILLE & RECHERCHE */}
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          <Filter className="w-3 h-3 text-blue-600" /> Filtrer les temples
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <select
                            aria-label="Filtrer par grade"
                            value={templeFilterGrade}
                            onChange={(e) => setTempleFilterGrade(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-[#0A1628]"
                          >
                            <option value="all">Tous les grades</option>
                            {availableTempleGrades.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label="Filtrer par pays"
                            value={templeFilterPays}
                            onChange={(e) => {
                              setTempleFilterPays(e.target.value);
                              setTempleFilterVille("all");
                            }}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-[#0A1628]"
                          >
                            <option value="all">Tous les pays</option>
                            {availableTemplePays.map((p) => (
                              <option key={p} value={p}>
                                {p}
                              </option>
                            ))}
                          </select>

                          <select
                            aria-label="Filtrer par ville"
                            value={templeFilterVille}
                            onChange={(e) => setTempleFilterVille(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-[#0A1628]"
                          >
                            <option value="all">Toutes les villes</option>
                            {availableTempleVilles.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={templeSearchQuery}
                            onChange={(e) => setTempleSearchQuery(e.target.value)}
                            placeholder="Rechercher un temple ou un chef (ex: Gbédossou, Atchèdédji...)"
                            className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-white border border-slate-200 text-[11px] text-[#0A1628] placeholder:text-slate-400"
                          />
                        </div>
                      </div>

                      <select
                        value={activeTemple?.id || ""}
                        onChange={(e) => setSelectedTempleId(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold text-[#0A1628]"
                      >
                        {filteredTemplesForLignee.length > 0 ? (
                          filteredTemplesForLignee.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.nom} — {t.responsableNom} ({t.responsableGrade}){t.commune ? ` • ${t.commune}` : ""}
                            </option>
                          ))
                        ) : (
                          <option value="">
                            {isLoadingTemples
                              ? "Chargement des temples..."
                              : "Aucun temple ne correspond à ces filtres"}
                          </option>
                        )}
                      </select>
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-bold text-[#0A1628] mb-1.5">
                    {isUsingPreselectedTemple ? "Choisissez votre Genre" : "4. Votre Genre"}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSexe("homme")}
                      className={`py-2.5 rounded-xl font-bold border-2 cursor-pointer ${
                        sexe === "homme"
                          ? "border-blue-600 bg-blue-50 text-[#0A1628]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Homme
                    </button>
                    <button
                      type="button"
                      onClick={() => setSexe("femme")}
                      className={`py-2.5 rounded-xl font-bold border-2 cursor-pointer ${
                        sexe === "femme"
                          ? "border-blue-600 bg-blue-50 text-[#0A1628]"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      Femme
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  {!isUsingPreselectedTemple && (
                    <button
                      type="button"
                      onClick={() => setProfileType(null)}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" /> Retour
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!activeTemple}
                    onClick={() => setStep(2)}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Continuer vers le Grade</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <label className="block font-bold text-[#0A1628] mb-1">
                    Choisissez votre Grade ({sexe === "homme" ? "Homme" : "Femme"})
                  </label>
                  {sexe === "homme" && activeTemple && (
                    <p className="text-[11px] text-slate-500 mb-2">
                      Plafonné au niveau de la tête sélectionnée ({activeTemple.responsableGrade}).
                    </p>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {availableGrades.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setSelectedGradeId(g.id)}
                        className={`px-3 py-2 rounded-xl border-2 font-bold text-left transition-all cursor-pointer ${
                          selectedGradeId === g.id
                            ? "border-blue-600 bg-blue-50 text-[#0A1628]"
                            : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                        }`}
                      >
                        <span className="block text-xs">{g.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* LIEN DE FAMILLE (CASES À COCHER) */}
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                  <label className="block font-bold text-[#0A1628]">
                    Lien de famille avec la tête (cocher si applicable)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {FAMILY_LINKS.map((link) => {
                      const checked = selectedFamilyLinks.includes(link.id);
                      return (
                        <label
                          key={link.id}
                          className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border cursor-pointer transition-colors ${
                            checked
                              ? "border-blue-600 bg-blue-50 text-[#0A1628] font-bold"
                              : "border-slate-200 bg-white text-slate-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleFamilyLink(link.id)}
                            className="accent-blue-600 w-4 h-4"
                          />
                          <span className="text-[11px]">{link.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Retour
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Continuer vers mes coordonnées</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const gradeObj = availableGrades.find((g) => g.id === selectedGradeId);
                  submitRegistration({
                    accountType: "membre_lignee",
                    courant: activeCourantLabel,
                    lignee: selectedLignee,
                    templeId: activeTemple?.id,
                    templeNom: activeTemple?.nom,
                    targetHeadId: activeTemple?.responsableUserId,
                    gradeId: selectedGradeId,
                    grade: gradeObj?.label || "Hounvi",
                    familyLinks: selectedFamilyLinks,
                    affiliation: selectedFamilyLinks.includes("Assi")
                      ? "Assi"
                      : selectedFamilyLinks.includes("Vi")
                      ? "Vidjidji"
                      : "Hounvi",
                  });
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Prénom</label>
                    <input
                      type="text"
                      value={prenom}
                      onChange={(e) => setPrenom(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nom</label>
                    <input
                      type="text"
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Téléphone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                      required
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">Email</label>
                    {currentUser?.email && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        Compte Google / connecté conservé
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => {
                        if (!currentUser?.email) setEmail(e.target.value);
                      }}
                      readOnly={Boolean(currentUser?.email)}
                      className={`w-full pl-9 pr-3 py-2.5 rounded-xl border ${
                        currentUser?.email
                          ? "bg-blue-50/70 border-blue-200 text-[#0A1628] font-semibold cursor-not-allowed"
                          : "bg-slate-50 border-slate-200"
                      }`}
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {isLoggedInSelfUpgrade
                      ? "Mot de passe (optionnel — votre compte Google est déjà vérifié)"
                      : "Mot de passe (8 caractères min.)"}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={isLoggedInSelfUpgrade ? undefined : 8}
                    placeholder={isLoggedInSelfUpgrade ? "Laisser vide pour garder votre connexion Google" : ""}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    required={!isLoggedInSelfUpgrade}
                  />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Retour
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                  >
                    {isSubmitting ? "Inscription en cours..." : "Finaliser mon inscription"}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : profileType === "chef" ? (
          /* ================================================================ */
          /* PARCOURS CHEF DE LIGNÉE / TEMPLE (3 ÉTAPES)                      */
          /* ================================================================ */
          <div className="space-y-4 text-xs">
            {step === 1 && (
              <div className="space-y-3">
                <p className="font-bold text-[#0A1628]">Que souhaitez-vous créer ?</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setChefChoice("lignee");
                      setStep(2);
                    }}
                    className="p-4 rounded-2xl border-2 border-slate-200 hover:border-blue-600 bg-white hover:bg-blue-50/50 text-left space-y-1.5 cursor-pointer"
                  >
                    <GitBranch className="w-6 h-6 text-blue-600" />
                    <h4 className="font-bold text-sm text-[#0A1628]">Créer une Lignée</h4>
                    <p className="text-[11px] text-slate-600">
                      Choisissez votre courant et fondez ou déclarez votre lignée principale.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setChefChoice("temple");
                      setStep(2);
                    }}
                    className="p-4 rounded-2xl border-2 border-slate-200 hover:border-[#0A1628] bg-white hover:bg-slate-50 text-left space-y-1.5 cursor-pointer"
                  >
                    <Building2 className="w-6 h-6 text-[#0A1628]" />
                    <h4 className="font-bold text-sm text-[#0A1628]">Créer un Temple</h4>
                    <p className="text-[11px] text-slate-600">
                      Choisissez votre courant, lignée et la tête sous laquelle créer votre temple (grade Hounnon+).
                    </p>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setProfileType(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" /> Retour
                </button>
              </div>
            )}

            {step === 2 && chefChoice === "lignee" && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-[#0A1628] mb-1">1. Courant spirituel</label>
                  <select
                    value={selectedCourantId}
                    onChange={(e) => setSelectedCourantId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                  >
                    {COURANTS_OFFICIELS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#0A1628] mb-1">2. Nom de votre Lignée</label>
                  <input
                    type="text"
                    value={nomLigneeCreee}
                    onChange={(e) => setNomLigneeCreee(e.target.value)}
                    placeholder="Ex: Lignée Alafia..."
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-[#0A1628] mb-1">3. Siège ancestral / Temple principal</label>
                  <input
                    type="text"
                    value={nomSiegeAncestral}
                    onChange={(e) => setNomSiegeAncestral(e.target.value)}
                    placeholder="Ex: Temple Central d'Abomey"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    required
                  />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Retour
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!nomLigneeCreee.trim()) {
                        setErrorMsg("Veuillez renseigner le nom de votre lignée.");
                        return;
                      }
                      setErrorMsg("");
                      setStep(3);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Continuer</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 2 && chefChoice === "temple" && (
              <div className="space-y-3">
                <div>
                  <label className="block font-bold text-[#0A1628] mb-1">1. Courant</label>
                  <select
                    value={selectedCourantId}
                    onChange={(e) => setSelectedCourantId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                  >
                    {COURANTS_OFFICIELS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#0A1628] mb-1">2. Lignée</label>
                  <select
                    value={selectedLignee}
                    onChange={(e) => setSelectedLignee(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                  >
                    {ligneesForCourant.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#0A1628] mb-1">
                    3. Tête sous laquelle vous créez votre temple
                  </label>
                  <select
                    value={selectedParentHeadId}
                    onChange={(e) => setSelectedParentHeadId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                  >
                    {liveHeads.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.nomComplet} ({h.grade})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[#0A1628] mb-1">4. Nom de votre Temple</label>
                  <input
                    type="text"
                    value={nomTemplePrincipal}
                    onChange={(e) => setNomTemplePrincipal(e.target.value)}
                    placeholder="Ex: Temple Hounnon..."
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={templePays}
                    onChange={(e) => setTemplePays(e.target.value)}
                    placeholder="Pays"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                  <input
                    type="text"
                    value={templeDepartement}
                    onChange={(e) => setTempleDepartement(e.target.value)}
                    placeholder="Département"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                  <input
                    type="text"
                    value={templeCommune}
                    onChange={(e) => setTempleCommune(e.target.value)}
                    placeholder="Commune"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                  <input
                    type="text"
                    value={templeArrondissement}
                    onChange={(e) => setTempleArrondissement(e.target.value)}
                    placeholder="Arrondissement"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                  <input
                    type="text"
                    value={templeQuartier}
                    onChange={(e) => setTempleQuartier(e.target.value)}
                    placeholder="Quartier"
                    className="col-span-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                  <input
                    type="url"
                    value={templeLienLocalisation}
                    onChange={(e) => setTempleLienLocalisation(e.target.value)}
                    placeholder="Lien Google Maps (optionnel)"
                    className="col-span-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Retour
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!nomTemplePrincipal.trim()) {
                        setErrorMsg("Veuillez renseigner le nom de votre temple.");
                        return;
                      }
                      setErrorMsg("");
                      setStep(3);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Continuer</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const headObj = liveHeads.find((h) => h.id === selectedParentHeadId);
                  submitRegistration({
                    accountType: "chef_lignee",
                    courant: activeCourantLabel,
                    lignee: chefChoice === "lignee" ? nomLigneeCreee.trim() : selectedLignee,
                    nomTemplePrincipal:
                      chefChoice === "lignee" ? nomSiegeAncestral.trim() : nomTemplePrincipal.trim(),
                    targetHeadId: chefChoice === "temple" ? selectedParentHeadId : undefined,
                    targetHeadNom: chefChoice === "temple" ? headObj?.nomComplet : undefined,
                    gradeId: chefChoice === "lignee" ? "h_togbe" : "h_hounnon",
                    grade: chefChoice === "lignee" ? "Togbé" : "Hounnon",
                    affiliation: "Tete",
                    templePays,
                    templeDepartement,
                    templeCommune,
                    templeArrondissement,
                    templeQuartier,
                    templeLienLocalisation,
                  });
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Prénom / Titre</label>
                    <input
                      type="text"
                      value={prenom}
                      onChange={(e) => setPrenom(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                      required
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nom</label>
                    <input
                      type="text"
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    required
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">Email</label>
                    {currentUser?.email && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        Compte Google / connecté conservé
                      </span>
                    )}
                  </div>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      if (!currentUser?.email) setEmail(e.target.value);
                    }}
                    readOnly={Boolean(currentUser?.email)}
                    className={`w-full px-3 py-2.5 rounded-xl border ${
                      currentUser?.email
                        ? "bg-blue-50/70 border-blue-200 text-[#0A1628] font-semibold cursor-not-allowed"
                        : "bg-slate-50 border-slate-200"
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {isLoggedInSelfUpgrade
                      ? "Mot de passe (optionnel — votre compte Google est déjà vérifié)"
                      : "Mot de passe (8 caractères min.)"}
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={isLoggedInSelfUpgrade ? undefined : 8}
                    placeholder={isLoggedInSelfUpgrade ? "Laisser vide pour garder votre connexion Google" : ""}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                    required={!isLoggedInSelfUpgrade}
                  />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" /> Retour
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                  >
                    {isSubmitting ? "Création en cours..." : "Terminer et créer"}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          /* ================================================================ */
          /* PARCOURS VISITEUR SIMPLE (AGBILINON)                             */
          /* ================================================================ */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitRegistration({
                accountType: "visiteur",
                grade: "Agbilinon",
                affiliation: "Non-affilié",
                lignee: "Aucune",
              });
            }}
            className="space-y-3 text-xs"
          >
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Prénom</label>
                <input
                  type="text"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nom</label>
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                  required
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Téléphone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mot de passe (8 caractères min.)</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setProfileType(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Retour
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                {isSubmitting ? "Création..." : "Créer mon compte Visiteur"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
