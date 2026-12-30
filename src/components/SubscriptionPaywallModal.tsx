"use client";

import React, { useEffect, useState } from "react";
import { X, ShieldCheck, CreditCard, Wallet, Sparkles, CheckCircle2, Lock, Loader2 } from "lucide-react";
import { useLocaleCurrency } from "@/lib/localeCurrency";

export interface PaywallTriggerDetail {
  code?: string;
  message?: string;
  role?: string;
}

export function openPaywallModal(detail: PaywallTriggerDetail) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("thron:open-paywall", { detail }));
  }
}

interface PlanOption {
  id: string;
  name: string;
  priceXof: number;
  period: string;
  cycle: "mensuel" | "annuel";
  features: string[];
  highlight?: boolean;
}

const VISITOR_PLANS: PlanOption[] = [
  {
    id: "visitor_monthly",
    name: "Pass Visiteur Mensuel",
    priceXof: 500,
    period: "/ mois",
    cycle: "mensuel",
    features: [
      "Publications texte & photos illimitées sans communauté",
      "Commentaires, partages et messagerie",
      "Renouvellement libre sans engagement",
    ],
  },
  {
    id: "visitor_annual",
    name: "Pass Visiteur Annuel",
    priceXof: 4000,
    period: "/ an",
    cycle: "annuel",
    features: [
      "Publications texte & photos illimitées pendant 12 mois",
      "Économisez 2 000 F CFA par rapport au mensuel",
      "Accès complet à Togoun thronton",
    ],
  },
  {
    id: "visitor_video_annual",
    name: "Pass Visiteur Vidéo Annuel",
    priceXof: 10000,
    period: "/ an",
    cycle: "annuel",
    highlight: true,
    features: [
      "Publication de vidéos sur Togoun & Tognon pendant 1 an",
      "Publications texte & photos illimitées",
      "Note : les Lives restent réservés aux membres affiliés",
    ],
  },
];

const TEMPLE_PLANS: PlanOption[] = [
  {
    id: "Togounkpevi",
    name: "Togounkpevi",
    priceXof: 5000,
    period: "/ mois",
    cycle: "mensuel",
    features: [
      "Gestion de temple & arbre généalogique",
      "Publications, vidéos et Lives Agora",
      "Tontines, cotisations et dons",
    ],
  },
  {
    id: "Togoundaho",
    name: "Togoundaho",
    priceXof: 10000,
    period: "/ mois",
    cycle: "mensuel",
    highlight: true,
    features: [
      "Multi-branches et gestion avancée de lignée",
      "Lives Agora HD & médiathèque Nouyin",
      "Statistiques d'audience et annonces",
    ],
  },
  {
    id: "Assiata",
    name: "Assiata (Complet)",
    priceXof: 20000,
    period: "/ mois",
    cycle: "mensuel",
    features: [
      "Capacité illimitée pour grandes lignées & temples",
      "Accès prioritaire à tous les outils SaaS",
      "Option API de paiement privée disponible",
    ],
  },
];

export const SubscriptionPaywallModal: React.FC<{
  currentUserRole?: string;
  walletBalance?: number;
  onBalanceUpdate?: (newBal: number) => void;
}> = ({ currentUserRole, walletBalance = 0, onBalanceUpdate }) => {
  const { formatPrice } = useLocaleCurrency();
  const [isOpen, setIsOpen] = useState(false);
  const [detail, setDetail] = useState<PaywallTriggerDetail>({});
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [loadingMethod, setLoadingMethod] = useState<"moneroo" | "wallet" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<PaywallTriggerDetail>;
      const d = custom.detail || {};
      setDetail(d);
      setErrorMsg(null);
      setSuccessMsg(null);
      const isVisitor =
        d.role === "visitor" ||
        currentUserRole === "visitor" ||
        (d.code || "").startsWith("VISITOR_");
      if (d.code === "VISITOR_VIDEO_SUBSCRIPTION_REQUIRED") {
        setSelectedPlanId("visitor_video_annual");
      } else if (isVisitor) {
        setSelectedPlanId("visitor_monthly");
      } else {
        setSelectedPlanId("Togoundaho");
      }
      setIsOpen(true);
    };

    window.addEventListener("thron:open-paywall", handler);
    return () => window.removeEventListener("thron:open-paywall", handler);
  }, [currentUserRole]);

  if (!isOpen) return null;

  const isVisitorFlow =
    detail.role === "visitor" ||
    currentUserRole === "visitor" ||
    (detail.code || "").startsWith("VISITOR_");
  const isLiveBlockedForVisitor = detail.code === "VISITOR_LIVE_FORBIDDEN";
  const plans = isVisitorFlow ? VISITOR_PLANS : TEMPLE_PLANS;
  const activePlan = plans.find((p) => p.id === selectedPlanId) || plans[0];

  const handlePayWithMoneroo = async () => {
    if (!activePlan) return;
    setErrorMsg(null);
    setLoadingMethod("moneroo");
    try {
      const res = await fetch("/api/payments/moneroo/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "subscription",
          planId: activePlan.id,
          cycle: activePlan.cycle,
          description: `Activation ${activePlan.name} — THRON HOUNTO`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.checkoutUrl) {
        setErrorMsg(data.error || "Impossible d'ouvrir le paiement Moneroo.");
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setErrorMsg("Erreur réseau lors de l'initialisation Moneroo.");
    } finally {
      setLoadingMethod(null);
    }
  };

  const handlePayWithWallet = async () => {
    if (!activePlan) return;
    setErrorMsg(null);
    setLoadingMethod("wallet");
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: activePlan.id,
          cycle: activePlan.cycle,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Solde Wallet insuffisant. Utilisez Moneroo ci-dessous.");
        return;
      }
      if (typeof data.soldeApresFCFA === "number") {
        onBalanceUpdate?.(data.soldeApresFCFA);
      }
      setSuccessMsg(data.message || `${activePlan.name} activé avec succès ! Vous pouvez maintenant finaliser votre opération.`);
      setTimeout(() => {
        setIsOpen(false);
      }, 2200);
    } catch {
      setErrorMsg("Impossible de contacter le serveur d'abonnement.");
    } finally {
      setLoadingMethod(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* EN-TÊTE */}
        <div className="bg-[#0A1628] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/25 border border-blue-400/30 flex items-center justify-center flex-shrink-0">
              <Lock className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <span className="text-[10px] font-black uppercase tracking-widest text-blue-300">
                Activation des droits requise
              </span>
              <h3 className="font-serif text-base sm:text-lg font-bold leading-snug mt-0.5">
                {isLiveBlockedForVisitor
                  ? "Les Lives sont réservés aux membres affiliés"
                  : "Débloquez cette fonctionnalité pour continuer"}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* CORPS */}
        <div className="p-5 space-y-4">
          <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-slate-800 leading-relaxed">
            {detail.message ||
              "Un abonnement ou un droit spécifique est requis pour finaliser cette opération."}
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-slate-900 text-white text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-xl bg-blue-600 text-white text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {!isLiveBlockedForVisitor && (
            <>
              <div className="space-y-2.5">
                <p className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Choisissez la formule adaptée
                </p>
                <div className="grid gap-2.5">
                  {plans.map((plan) => {
                    const selected = activePlan.id === plan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => setSelectedPlanId(plan.id)}
                        className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                          selected
                            ? "border-blue-600 bg-blue-50/70 shadow-sm"
                            : "border-slate-200 bg-white hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-[#0A1628]">{plan.name}</span>
                            {plan.highlight && (
                              <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[9px] font-black uppercase">
                                Recommandé
                              </span>
                            )}
                          </div>
                          <div className="text-right">
                            <span className="font-mono font-black text-sm text-blue-700">
                              {formatPrice(plan.priceXof)}
                            </span>
                            <span className="text-[10px] text-slate-500 ml-1">{plan.period}</span>
                          </div>
                        </div>
                        <ul className="mt-2 space-y-1">
                          {plan.features.map((f) => (
                            <li key={f} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                              <Sparkles className="w-3 h-3 text-blue-600 flex-shrink-0" />
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* BOUTONS DE PAIEMENT DIRECT (WALLET PAR DÉFAUT SI SOLDE SUFFISANT, SINON MONEROO PAR DÉFAUT) */}
              {(() => {
                const walletSufficient = walletBalance >= activePlan.priceXof;
                return (
                  <div className="space-y-2 pt-1">
                    {walletSufficient ? (
                      <>
                        <button
                          type="button"
                          disabled={loadingMethod !== null}
                          onClick={handlePayWithWallet}
                          className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          {loadingMethod === "wallet" ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Wallet className="w-4 h-4" />
                          )}
                          <span>
                            Payer {formatPrice(activePlan.priceXof)} avec mon Wallet ({formatPrice(walletBalance)} dispo)
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={loadingMethod !== null}
                          onClick={handlePayWithMoneroo}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#0A1628] hover:bg-slate-800 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          {loadingMethod === "moneroo" ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CreditCard className="w-4 h-4 text-blue-400" />
                          )}
                          <span>Ou payer via Moneroo (Mobile Money / Carte)</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={loadingMethod !== null}
                          onClick={handlePayWithMoneroo}
                          className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          {loadingMethod === "moneroo" ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CreditCard className="w-4 h-4" />
                          )}
                          <span>
                            Payer {formatPrice(activePlan.priceXof)} via Moneroo (Mobile Money / Carte)
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={loadingMethod !== null}
                          onClick={handlePayWithWallet}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#0A1628] hover:bg-slate-800 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
                        >
                          {loadingMethod === "wallet" ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Wallet className="w-4 h-4 text-blue-400" />
                          )}
                          <span>Ou utiliser mon Wallet ({formatPrice(walletBalance)} dispo)</span>
                        </button>
                      </>
                    )}
                  </div>
                );
              })()}
            </>
          )}

          <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 pt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            <span>Paiement sécurisé et vérifié côté serveur par Moneroo</span>
          </div>
        </div>
      </div>
    </div>
  );
};
