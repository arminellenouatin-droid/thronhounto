"use client";

import React, { useState } from "react";
import {
  X,
  Mail,
  Phone,
  Eye,
  EyeOff,
  Lock,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { VoiceGuideButton } from "./VoiceGuideButton";
import { GoogleLoginButton } from "./GoogleOneTapAndPush";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (userData: any) => void;
  onSwitchToRegister: () => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onSwitchToRegister,
}) => {
  const [loginMethod, setLoginMethod] = useState<"phone" | "email">("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotPasswordStep, setForgotPasswordStep] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    const identifier = (loginMethod === "phone" ? phone : email).trim();

    if (loginMethod === "phone" && !identifier) {
      setErrorMsg("Veuillez renseigner votre numéro de téléphone.");
      return;
    }
    if (loginMethod === "email" && !identifier) {
      setErrorMsg("Veuillez renseigner votre adresse email.");
      return;
    }
    if (!password) {
      setErrorMsg("Veuillez renseigner votre mot de passe.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.user) {
        setErrorMsg(data.error || "Identifiants invalides.");
        return;
      }

      setPassword("");
      onSuccess(data.user);
      onClose();
    } catch {
      setErrorMsg("Impossible de contacter le serveur d'authentification.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotSent(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl border border-blue-500/25 p-6 sm:p-8 my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* BOUTON FERMER */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label="Fermer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* EN-TÊTE */}
        <div className="text-center mb-6">
          <h3 className="font-serif text-xl sm:text-2xl font-bold text-thron-navy">
            {forgotPasswordStep ? "Récupération de compte" : "Connexion à THRON HOUNTO"}
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            {forgotPasswordStep
              ? "Recevez un code de réinitialisation sécurisé"
              : "Entrez votre téléphone ou email et votre mot de passe"}
          </p>
          <div className="mt-3 flex justify-center">
            <VoiceGuideButton
              label="Écouter l'aide"
              text="Pour vous connecter à THRON HOUNTO, choisissez Téléphone ou Email, tapez votre identifiant, puis votre mot de passe, et appuyez sur le bouton bleu Se connecter."
            />
          </div>
        </div>

        {/* MESSAGE D'ERREUR */}
        {errorMsg && (
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-xl text-blue-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {!forgotPasswordStep ? (
          <div className="space-y-4">
            <GoogleLoginButton
              text="signin_with"
              onSuccess={(user) => {
                onSuccess(user);
                onClose();
              }}
              onError={setErrorMsg}
            />
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* CHOIX DE LA MÉTHODE DE CONNEXION */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => setLoginMethod("phone")}
                className={`py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                  loginMethod === "phone"
                    ? "bg-white text-thron-navy shadow-sm border border-slate-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Téléphone</span>
              </button>
              <button
                type="button"
                onClick={() => setLoginMethod("email")}
                className={`py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 transition-all ${
                  loginMethod === "email"
                    ? "bg-white text-thron-navy shadow-sm border border-slate-200"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </button>
            </div>

            {/* IDENTIFIANT (TÉLÉPHONE OU EMAIL) */}
            {loginMethod === "phone" ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Numéro de téléphone
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+229 97 00 00 00"
                    className="w-full min-h-[48px] pl-10 pr-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-thron-blue/30 focus:border-thron-blue"
                    required
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Adresse email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="exemple@thronhounto.org"
                    className="w-full min-h-[48px] pl-10 pr-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-thron-blue/30 focus:border-thron-blue"
                    required
                  />
                </div>
              </div>
            )}

            {/* MOT DE PASSE AVEC ICÔNE ŒIL */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Mot de passe
                </label>
                <button
                  type="button"
                  onClick={() => setForgotPasswordStep(true)}
                  className="text-[11px] text-thron-blue hover:text-thron-navy font-semibold hover:underline"
                >
                  Mot de passe oublié ?
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full min-h-[48px] pl-10 pr-11 py-3 bg-slate-50 border border-slate-200 rounded-xl text-base sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-thron-blue/30 focus:border-thron-blue"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                  aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {/* BOUTON SE CONNECTER */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full min-h-[48px] py-3.5 px-4 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition-colors flex items-center justify-center gap-2 mt-2 cursor-pointer"
            >
              {isLoading ? (
                <span>Connexion en cours...</span>
              ) : (
                <>
                  <span>Se connecter</span>
                  <ArrowRight className="w-4 h-4 text-blue-500" />
                </>
              )}
            </button>

            {/* BASCULE VERS INSCRIPTION */}
            <div className="pt-4 border-t border-slate-100 text-center">
              <p className="text-xs text-slate-600">
                Vous n'avez pas encore de compte ?{" "}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSwitchToRegister();
                  }}
                  className="font-bold text-thron-blue hover:text-thron-navy underline"
                >
                  S'inscrire
                </button>
              </p>
            </div>
          </form>
          </div>
        ) : (
          /* FORMULAIRE MOT DE PASSE OUBLIÉ */
          <div className="space-y-4">
            {!forgotSent ? (
              <form onSubmit={handleForgotSubmit} className="space-y-4">
                <p className="text-xs text-slate-600">
                  Renseignez votre email ou numéro de téléphone pour recevoir le lien de réinitialisation.
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email ou Téléphone
                  </label>
                  <input
                    type="text"
                    placeholder="+229 97 00 00 00 ou email@thronhounto.org"
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-thron-blue/30 focus:border-thron-blue"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-xl bg-thron-navy hover:bg-thron-blue text-white font-bold text-xs shadow transition-colors"
                >
                  Envoyer les instructions
                </button>
                <button
                  type="button"
                  onClick={() => setForgotPasswordStep(false)}
                  className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  Retour à la connexion
                </button>
              </form>
            ) : (
              <div className="text-center py-4 space-y-3">
                <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto border border-blue-200">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="font-bold text-sm text-thron-navy">Instructions envoyées</h4>
                <p className="text-xs text-slate-600">
                  Un code de réinitialisation vous a été envoyé. Veuillez vérifier vos messages SMS ou vos emails.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setForgotPasswordStep(false);
                    setForgotSent(false);
                  }}
                  className="w-full py-2 px-4 rounded-xl bg-thron-navy text-white font-bold text-xs shadow hover:bg-thron-blue transition-colors mt-2"
                >
                  Revenir à la connexion
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
