"use client";

import React, { useState } from "react";
import {
  X,
  Phone,
  Mail,
  UserCheck,
  CheckCircle2,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
  Clock,
  ArrowRight,
  ArrowLeft,
  Crown,
  HeartHandshake,
  Compass,
} from "lucide-react";
import {
  COURANTS_OFFICIELS,
  GRADES_HOMMES,
  GRADES_FEMMES,
  LIGNEE_MANTINKPON_O,
  TEMPLES_OFFICIELS,
} from "@/lib/data";
import { VoiceGuideButton } from "./VoiceGuideButton";
import { GoogleLoginButton } from "./GoogleOneTapAndPush";

interface RegistrationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (userData: any) => void;
  onSwitchToLogin?: () => void;
}

export type RegistrationType = "agbilinon" | "hounvi" | "chef_lignee";

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onSwitchToLogin,
}) => {
  // Profil choisi : null (écran de choix), "agbilinon", "hounvi", "chef_lignee"
  const [profileType, setProfileType] = useState<RegistrationType | null>(null);

  // Étape interne (si plusieurs étapes pour Hounvi ou Chef)
  const [step, setStep] = useState<number>(1);

  // Champs d'identification de base
  const [nom, setNom] = useState("");
  const [prenom, setPrenom] = useState("");
  const [sexe, setSexe] = useState<"homme" | "femme">("homme");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("+229 ");
  const [password, setPassword] = useState("");

  // Pour Hounvi (Membre de lignée)
  const [selectedCourant, setSelectedCourant] = useState(COURANTS_OFFICIELS[0].id);
  const [selectedLignee, setSelectedLignee] = useState(LIGNEE_MANTINKPON_O.nom);
  const [selectedTete, setSelectedTete] = useState("Hounnongangan Atchèdédji");
  const [selectedTempleId, setSelectedTempleId] = useState(TEMPLES_OFFICIELS[1].id);
  const [affiliation, setAffiliation] = useState<"Hounvi" | "Assi" | "Vidjidji">("Hounvi");
  const [selectedGrade, setSelectedGrade] = useState("Atinkindouvi");
  const [roleCommunaute, setRoleCommunaute] = useState("");
  const [positionPersonnelle, setPositionPersonnelle] = useState("Membre régulier du temple");

  // Localisation structurée du temple (Chef de Lignée / Temple)
  const [templePays, setTemplePays] = useState("Bénin");
  const [templeDepartement, setTempleDepartement] = useState("Zou");
  const [templeCommune, setTempleCommune] = useState("Abomey");
  const [templeArrondissement, setTempleArrondissement] = useState("");
  const [templeQuartier, setTempleQuartier] = useState("");
  const [templeLienLocalisation, setTempleLienLocalisation] = useState("");

  // Branches disponibles et temples dynamiques selon la branche choisie
  const availableBranches = Array.from(new Set(TEMPLES_OFFICIELS.map((t) => t.responsableNom)));
  const branchTemples = TEMPLES_OFFICIELS.filter((t) => t.responsableNom === selectedTete);
  const activeTemple =
    branchTemples.find((t) => t.id === selectedTempleId) || branchTemples[0] || TEMPLES_OFFICIELS[0];

  const handleBranchChange = (branchName: string) => {
    setSelectedTete(branchName);
    const matching = TEMPLES_OFFICIELS.filter((t) => t.responsableNom === branchName);
    if (matching[0]) {
      setSelectedTempleId(matching[0].id);
    }
  };

  // Pour Chef de Lignée
  const [chefStatut, setChefStatut] = useState<"fondateur" | "heritier">("heritier");
  const [ancetreFondateur, setAncetreFondateur] = useState("Feu Mantinkpon ò Adjikanmahoutokounon MONSIA");
  const [nomLigneeCreee, setNomLigneeCreee] = useState("");
  const [nomSiegeAncestral, setNomSiegeAncestral] = useState("");
  const [nomTemplePrincipal, setNomTemplePrincipal] = useState("");

  // Écran de fin & état réseau
  const [isCompleted, setIsCompleted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [registeredUser, setRegisteredUser] = useState<any>(null);

  if (!isOpen) return null;

  const resetAll = () => {
    setProfileType(null);
    setStep(1);
    setIsCompleted(false);
    setErrorMsg("");
    setRegisteredUser(null);
    setPassword("");
  };

  const submitRegistrationToServer = async (payload: Record<string, any>) => {
    setErrorMsg("");
    if (!password || password.length < 8) {
      setErrorMsg("Le mot de passe doit contenir au moins 8 caractères.");
      return null;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, password }),
      });
      const data = await response.json();
      if (!response.ok || !data.success || !data.user) {
        setErrorMsg(data.error || "Impossible de créer le compte.");
        return null;
      }
      return data.user;
    } catch {
      setErrorMsg("Erreur de connexion au serveur d'inscription.");
      return null;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinishAgbilinon = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = await submitRegistrationToServer({
      nom,
      prenom,
      sexe,
      email,
      phone,
      accountType: "visiteur",
      grade: "Agbilinon",
      affiliation: "Non-affilié",
      lignee: "Aucune",
    });
    if (user) {
      onSuccess(user);
      onClose();
      resetAll();
    }
  };

  const handleFinishHounvi = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = await submitRegistrationToServer({
      nom,
      prenom,
      sexe,
      email,
      phone,
      accountType: "membre_lignee",
      grade: affiliation === "Hounvi" ? selectedGrade : affiliation,
      affiliation,
      lignee: selectedLignee,
      courant: COURANTS_OFFICIELS.find((c) => c.id === selectedCourant)?.nom || "Thron Kpéto Déka Alafia",
      templeId: activeTemple?.id,
      templeNom: activeTemple?.nom,
      brancheResponsable: selectedTete,
    });
    if (user) {
      setRegisteredUser(user);
      setIsCompleted(true);
    }
  };

  const handleFinishChef = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = await submitRegistrationToServer({
      nom,
      prenom,
      sexe,
      email,
      phone,
      accountType: "chef_lignee",
      grade: "Togbegan daho",
      affiliation: "Tete",
      lignee: nomLigneeCreee || "Nouvelle Lignée",
      templeNom: nomSiegeAncestral || nomTemplePrincipal || "Temple Principal",
      templePays,
      templeDepartement,
      templeCommune,
      templeArrondissement,
      templeQuartier,
      templeLienLocalisation,
    });
    if (user) {
      setRegisteredUser(user);
      setIsCompleted(true);
    }
  };

  const finalizeRegistration = () => {
    if (registeredUser) {
      onSuccess(registeredUser);
    }
    onClose();
    resetAll();
  };

  const gradesList = sexe === "homme" ? GRADES_HOMMES : GRADES_FEMMES;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-blue-500/25 p-6 sm:p-8 my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* BOUTON FERMER */}
        <button
          onClick={() => {
            onClose();
            resetAll();
          }}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Fermer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* LOGO */}
        <div className="text-center mb-4">
          <h3 className="font-serif text-xl sm:text-2xl font-black text-thron-navy">
            Inscription à THRON HOUNTO
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Choisissez votre profil en un geste pour créer votre compte
          </p>
          <div className="mt-2.5 flex justify-center">
            <VoiceGuideButton
              label="Écouter l'aide"
              text="Bienvenue sur THRON HOUNTO. Choisissez votre situation : le premier bouton si vous êtes visiteur non initié, le deuxième si vous êtes membre initié Hounvi, ou le troisième si vous êtes Chef de lignée."
            />
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-700 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* ============================================================== */}
        {/* ÉCRAN 0 : SÉLECTION DES 3 POSSIBILITÉS D'INSCRIPTION            */}
        {/* ============================================================== */}
        {profileType === null && (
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

            <p className="text-xs text-slate-600 text-center font-medium">
              Veuillez choisir votre situation d'inscription dans la tradition Thron :
            </p>

            <div className="grid gap-3">
              {/* OPTION 1 : AGBILINON */}
              <button
                type="button"
                onClick={() => setProfileType("agbilinon")}
                className="p-4 rounded-2xl border-2 border-slate-200 hover:border-thron-blue bg-white hover:bg-blue-50/50 text-left transition-all group flex items-start gap-4 shadow-sm"
              >
                <div className="w-11 h-11 rounded-2xl bg-blue-100 text-thron-blue flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                  <Compass className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-thron-navy group-hover:text-thron-blue">
                      S'inscrire comme Non Initié (« Agbilinon »)
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      Visiteur
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Processus simple et direct. Accédez à toutes les publications et cérémonies publiques. Un compte <strong>Agbilinon</strong> peut devenir <strong>Hounvi</strong> après son initiation.
                  </p>
                </div>
              </button>

              {/* OPTION 2 : HOUNVI */}
              <button
                type="button"
                onClick={() => setProfileType("hounvi")}
                className="p-4 rounded-2xl border-2 border-slate-200 hover:border-blue-500/30 bg-white hover:bg-blue-50/70/40 text-left transition-all group flex items-start gap-4 shadow-sm"
              >
                <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-800 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                  <HeartHandshake className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-thron-navy group-hover:text-blue-800">
                      S'inscrire en tant que « Hounvi » (Initié / Membre)
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                      Affiliation
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Rattachez-vous à votre lignée ou tête de branche (Hounvi, Assi ou Vidjidji). Votre Maître spirituel validera votre demande pour activer tous vos droits spirituels.
                  </p>
                </div>
              </button>

              {/* OPTION 3 : CHEF DE LIGNÉE */}
              <button
                type="button"
                onClick={() => setProfileType("chef_lignee")}
                className="p-4 rounded-2xl border-2 border-slate-200 hover:border-blue-600 bg-white hover:bg-blue-50/40 text-left transition-all group flex items-start gap-4 shadow-sm"
              >
                <div className="w-11 h-11 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                  <Crown className="w-6 h-6" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-thron-navy group-hover:text-blue-700">
                      S'inscrire comme Chef de Lignée (Fondateur / Héritier)
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                      Trône & Siège
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                    Créez votre propre lignée sur le SaaS, gérez votre arbre généalogique ascendant et descendant, et administrez vos temples rattachés.
                  </p>
                </div>
              </button>
            </div>

            {/* BASCULE VERS CONNEXION */}
            {onSwitchToLogin && (
              <div className="pt-4 border-t border-slate-100 text-center">
                <p className="text-xs text-slate-600">
                  Vous avez déjà un compte ?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSwitchToLogin();
                    }}
                    className="font-bold text-thron-blue hover:text-thron-navy underline"
                  >
                    Se connecter
                  </button>
                </p>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* PARCOURS 1 : AGBILINON (NON INITIÉ / VISITEUR)                 */}
        {/* ============================================================== */}
        {profileType === "agbilinon" && (
          <form onSubmit={handleFinishAgbilinon} className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => setProfileType(null)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Retour
              </button>
              <span className="text-xs font-bold text-thron-blue bg-blue-50 px-2.5 py-0.5 rounded-full">
                Compte Agbilinon (Visiteur)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nom de famille
                </label>
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  placeholder="Ex: DOSSOU"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-thron-blue/30"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prénom(s)
                </label>
                <input
                  type="text"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  placeholder="Ex: Michel"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-thron-blue/30"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sexe</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSexe("homme")}
                  className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                    sexe === "homme"
                      ? "border-thron-blue bg-blue-50 text-thron-blue"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Homme
                </button>
                <button
                  type="button"
                  onClick={() => setSexe("femme")}
                  className={`py-2 text-xs font-bold rounded-xl border transition-all ${
                    sexe === "femme"
                      ? "border-thron-blue bg-blue-50 text-thron-blue"
                      : "border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  Femme
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Adresse email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nom@exemple.com"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-thron-blue/30"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Numéro de téléphone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+229 97 00 00 00"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-thron-blue/30"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mot de passe
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Au moins 8 caractères"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-thron-blue/30"
                required
              />
            </div>

            <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 text-[11px] text-blue-800">
              💡 <strong>Note communautaire :</strong> Un compte Agbilinon vous permet de visiter le site et voir tout ce qui est public. Vous pourrez devenir Hounvi après rattachement à un Hounto.
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-thron-blue to-thron-navy text-white font-bold text-xs shadow hover:shadow-md transition-all flex items-center justify-center gap-2"
            >
              <span>Créer son compte Agbilinon</span>
              <ArrowRight className="w-4 h-4 text-blue-500" />
            </button>
          </form>
        )}

        {/* ============================================================== */}
        {/* PARCOURS 2 : HOUNVI (MEMBRE DE LIGNÉE / INITIÉ)                */}
        {/* ============================================================== */}
        {profileType === "hounvi" && !isCompleted && (
          <form onSubmit={handleFinishHounvi} className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => setProfileType(null)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Retour
              </button>
              <span className="text-xs font-bold text-blue-800 bg-blue-50/70 px-2.5 py-0.5 rounded-full">
                Inscription Hounvi / Membre
              </span>
            </div>

            {/* Étape 1 : Identité */}
            {step === 1 && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nom</label>
                    <input
                      type="text"
                      value={nom}
                      onChange={(e) => setNom(e.target.value)}
                      placeholder="Nom de famille"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Prénom</label>
                    <input
                      type="text"
                      value={prenom}
                      onChange={(e) => setPrenom(e.target.value)}
                      placeholder="Prénom"
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSexe("homme")}
                    className={`py-2 text-xs font-bold rounded-xl border ${
                      sexe === "homme" ? "border-blue-600 bg-blue-50/70 text-blue-800" : "border-slate-200"
                    }`}
                  >
                    Homme
                  </button>
                  <button
                    type="button"
                    onClick={() => setSexe("femme")}
                    className={`py-2 text-xs font-bold rounded-xl border ${
                      sexe === "femme" ? "border-blue-600 bg-blue-50/70 text-blue-800" : "border-slate-200"
                    }`}
                  >
                    Femme
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="email@..."
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mot de passe (min. 8 caractères)
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Au moins 8 caractères"
                    minLength={8}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                    required
                  />
                </div>

                <button
                  type="button"
                  disabled={!nom || !prenom || password.length < 8}
                  onClick={() => setStep(2)}
                  className="w-full py-2.5 bg-thron-navy text-white rounded-xl text-xs font-bold hover:bg-thron-blue transition-colors flex items-center justify-center gap-1"
                >
                  Suivant : Rattachement spirituel <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Étape 2 : Rattachement, Tête et Affiliation */}
            {step === 2 && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Courant spirituel de Thron
                  </label>
                  <select
                    value={selectedCourant}
                    onChange={(e) => setSelectedCourant(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium"
                  >
                    {COURANTS_OFFICIELS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Branche / Responsable spirituel (Lignée {selectedLignee})
                  </label>
                  <select
                    value={selectedTete}
                    onChange={(e) => handleBranchChange(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-thron-navy"
                  >
                    {availableBranches.map((branch) => (
                      <option key={branch} value={branch}>
                        {branch}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Temple fréquenté ({branchTemples.length > 1 ? `${branchTemples.length} temples disponibles` : "Temple de la branche"})
                  </label>
                  <select
                    value={activeTemple?.id || ""}
                    onChange={(e) => setSelectedTempleId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-thron-navy"
                  >
                    {branchTemples.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nom} — {t.commune} ({t.quartier})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Affiliation sacrée dans la généalogie
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["Hounvi", "Assi", "Vidjidji"] as const).map((aff) => (
                      <button
                        key={aff}
                        type="button"
                        onClick={() => setAffiliation(aff)}
                        className={`py-2 px-2 text-xs font-bold rounded-xl border text-center transition-all ${
                          affiliation === aff
                            ? "border-blue-600 bg-blue-50/70 text-blue-900"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        {aff}
                      </button>
                    ))}
                  </div>
                </div>

                {affiliation === "Hounvi" && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Grade ou rôle communautaire
                    </label>
                    <select
                      value={selectedGrade}
                      onChange={(e) => setSelectedGrade(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                    >
                      {gradesList.map((g) => (
                        <option key={g.id} value={g.nom}>
                          {g.nom}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Position personnelle / Rôle dans la communauté
                  </label>
                  <input
                    type="text"
                    value={positionPersonnelle}
                    onChange={(e) => setPositionPersonnelle(e.target.value)}
                    placeholder="Ex: Trésorier du temple, Hounvi de prière..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  />
                </div>

                {/* Localisation structurée du Temple sélectionné */}
                {activeTemple && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-thron-navy flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                        Localisation du Temple sélectionné
                      </span>
                      {activeTemple.lienLocalisation && (
                        <a
                          href={activeTemple.lienLocalisation}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-bold text-blue-600 hover:text-blue-800 underline"
                        >
                          Voir sur la carte
                        </a>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-slate-600">
                      <span><strong>Pays :</strong> {activeTemple.pays}</span>
                      <span><strong>Département :</strong> {activeTemple.departement}</span>
                      <span><strong>Commune :</strong> {activeTemple.commune}</span>
                      <span><strong>Arrondissement :</strong> {activeTemple.arrondissement}</span>
                      <span className="col-span-2"><strong>Quartier :</strong> {activeTemple.quartier}</span>
                    </div>
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600"
                  >
                    Précédent
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-blue-500 text-thron-navy font-black text-xs shadow hover:opacity-95"
                  >
                    Envoyer ma demande d'affiliation
                  </button>
                </div>
              </div>
            )}
          </form>
        )}

        {/* ============================================================== */}
        {/* PARCOURS 3 : CHEF DE LIGNÉE                                    */}
        {/* ============================================================== */}
        {profileType === "chef_lignee" && !isCompleted && (
          <form onSubmit={handleFinishChef} className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <button
                type="button"
                onClick={() => setProfileType(null)}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Retour
              </button>
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full">
                Création de Lignée (Dignitaire)
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du Dignitaire</label>
                <input
                  type="text"
                  value={nom}
                  onChange={(e) => setNom(e.target.value)}
                  placeholder="Ex: MONSIA"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Prénom spirituel</label>
                <input
                  type="text"
                  value={prenom}
                  onChange={(e) => setPrenom(e.target.value)}
                  placeholder="Ex: Mintoniu bo tozé"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Statut sur le siège</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setChefStatut("heritier")}
                  className={`py-2 text-xs font-bold rounded-xl border ${
                    chefStatut === "heritier" ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-200"
                  }`}
                >
                  Héritier du Trône
                </button>
                <button
                  type="button"
                  onClick={() => setChefStatut("fondateur")}
                  className={`py-2 text-xs font-bold rounded-xl border ${
                    chefStatut === "fondateur" ? "border-blue-600 bg-blue-50 text-blue-800" : "border-slate-200"
                  }`}
                >
                  Fondateur de la lignée
                </button>
              </div>
            </div>

            {chefStatut === "heritier" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Fondateur historique (Généalogie au-dessus de vous)
                </label>
                <input
                  type="text"
                  value={ancetreFondateur}
                  onChange={(e) => setAncetreFondateur(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nom de la Lignée</label>
                <input
                  type="text"
                  value={nomLigneeCreee}
                  onChange={(e) => setNomLigneeCreee(e.target.value)}
                  placeholder="Ex: Lignée Mantinkpon ò"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nom du Temple / Siège</label>
                <input
                  type="text"
                  value={nomSiegeAncestral}
                  onChange={(e) => setNomSiegeAncestral(e.target.value)}
                  placeholder="Ex: Temple de Sèhoun"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
              </div>
            </div>

            {/* Localisation structurée complète du Temple */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-thron-navy flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-blue-600" /> Localisation complète du Temple
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Pays</label>
                  <input
                    type="text"
                    value={templePays}
                    onChange={(e) => setTemplePays(e.target.value)}
                    placeholder="Ex: Bénin"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Département</label>
                  <input
                    type="text"
                    value={templeDepartement}
                    onChange={(e) => setTempleDepartement(e.target.value)}
                    placeholder="Ex: Zou"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Commune</label>
                  <input
                    type="text"
                    value={templeCommune}
                    onChange={(e) => setTempleCommune(e.target.value)}
                    placeholder="Ex: Abomey"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Arrondissement</label>
                  <input
                    type="text"
                    value={templeArrondissement}
                    onChange={(e) => setTempleArrondissement(e.target.value)}
                    placeholder="Ex: Djègbé"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Quartier</label>
                  <input
                    type="text"
                    value={templeQuartier}
                    onChange={(e) => setTempleQuartier(e.target.value)}
                    placeholder="Ex: Tohizanli / Finangnon, Konkondji"
                    className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Lien de localisation (Google Maps)</label>
                <input
                  type="url"
                  value={templeLienLocalisation}
                  onChange={(e) => setTempleLienLocalisation(e.target.value)}
                  placeholder="https://maps.google.com/?q=..."
                  className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone personnel</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email officiel</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mot de passe sécurisé (min. 8 caractères)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Au moins 8 caractères"
                minLength={8}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 px-4 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs shadow transition-all flex items-center justify-center gap-2"
            >
              <span>Enregistrer et créer la Lignée</span>
              <Crown className="w-4 h-4 text-blue-200" />
            </button>
          </form>
        )}

        {/* ============================================================== */}
        {/* ÉCRAN DE CONFIRMATION / ATTENTE VALIDATION MAÎTRE              */}
        {/* ============================================================== */}
        {isCompleted && (
          <div className="text-center py-4 space-y-4 animate-in fade-in zoom-in-95">
            <div className="w-16 h-16 rounded-full bg-blue-50/70 border-2 border-blue-500/30 flex items-center justify-center mx-auto text-blue-600 shadow-sacred">
              <Clock className="w-8 h-8" />
            </div>

            <div>
              <h4 className="font-serif font-black text-lg text-thron-navy">
                Inscription enregistrée avec succès !
              </h4>
              <p className="text-xs text-slate-600 mt-2 max-w-sm mx-auto leading-relaxed">
                Votre demande d'affiliation sous la tête de branche{" "}
                <strong className="text-thron-navy">{selectedTete}</strong> (
                {selectedLignee}) a été transmise.
              </p>
            </div>

            <div className="p-3.5 bg-blue-50/70 border border-blue-300 rounded-2xl text-[11px] text-blue-900 text-left space-y-1">
              <p className="font-bold flex items-center gap-1.5 text-[#0A1628]">
                <ShieldAlert className="w-4 h-4 text-blue-600" /> Validation par le Maître spirituel :
              </p>
              <p className="text-slate-600">
                Conformément aux règles du Thron, vous attendrez la validation qui va venir de votre Maître (celui qui coiffe la tête sous laquelle vous vous trouvez). Dès validation, vous pourrez vous connecter librement.
              </p>
            </div>

            <button
              type="button"
              onClick={finalizeRegistration}
              className="w-full py-3 px-4 rounded-xl bg-thron-navy hover:bg-thron-blue text-white font-bold text-xs shadow transition-colors"
            >
              Accéder à la démonstration de l'espace
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
