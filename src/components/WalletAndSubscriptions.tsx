"use client";

import React, { useState } from "react";
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  CreditCard,
  History,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Download,
  Calendar,
  Lock,
  Flame,
  X,
  Smartphone,
} from "lucide-react";
import { SUBSCRIPTION_PLANS, SubscriptionPlan } from "@/lib/data";
import { VoiceGuideButton } from "./VoiceGuideButton";
import { useLocaleCurrency } from "@/lib/localeCurrency";
import { openPaywallModal } from "./SubscriptionPaywallModal";

interface Transaction {
  id: string;
  reference: string;
  date: string;
  type: "recharge" | "abonnement" | "vente" | "cotisation" | "retrait";
  label: string;
  montantBrut: number;
  commission8pct: number;
  montantNet: number;
  soldeApres: number;
  statut: "succes" | "en_attente";
}

interface WalletAndSubscriptionsProps {
  initialBalance?: number;
  ligneeName?: string;
  currentGrade?: string;
  onBalanceUpdate?: (newBalance: number) => void;
  section?: "wallet" | "abonnement" | "all";
}

export const WalletAndSubscriptions: React.FC<WalletAndSubscriptionsProps> = ({
  initialBalance = 45000,
  ligneeName = "Lignée Mantinkpon ò",
  currentGrade = "Togbegan daho",
  onBalanceUpdate,
  section = "all",
}) => {
  const showWalletOnly = section === "wallet";
  const showAbonnementOnly = section === "abonnement";
  // Solde dynamique du wallet synchronisé avec l'API serveur /api/wallet et /api/subscriptions
  const { formatPrice } = useLocaleCurrency();
  const [balance, setBalance] = useState<number>(initialBalance);
  const [isLifetimeExempt, setIsLifetimeExempt] = useState<boolean>(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<"active" | "inactive" | "lifetime_exempt">("inactive");

  React.useEffect(() => {
    let active = true;
    fetch("/api/wallet", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success && typeof data.soldeFCFA === "number") {
          setBalance(data.soldeFCFA);
          onBalanceUpdate?.(data.soldeFCFA);
        }
      })
      .catch(() => {});

    fetch("/api/subscriptions", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success) return;
        setIsLifetimeExempt(Boolean(data.isLifetimeExempt));
        setSubscriptionStatus(data.status || "inactive");
        if (data.plan === "Togounkpevi" || data.plan === "Togoundaho" || data.plan === "Assiata") {
          setActivePlanId(data.plan);
        }
        if (data.isLifetimeExempt) {
          setNextBillingDate("Exonéré à vie (0 F)");
        } else if (data.expiresAt) {
          setNextBillingDate(new Date(data.expiresAt).toLocaleDateString("fr-FR"));
        } else if (data.status === "grace_period" && typeof data.graceDaysRemaining === "number") {
          setNextBillingDate(`Période de grâce : ${data.graceDaysRemaining} j restants`);
        } else {
          setNextBillingDate("Aucun abonnement actif");
        }
      })
      .catch(() => {});

    // Vérification automatique au retour d'un paiement Moneroo (?moneroo_return=1&paymentId=...)
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const monerooPaymentId = sp.get("paymentId") || sp.get("payment_id");
      if (monerooPaymentId) {
        fetch(`/api/payments/moneroo/verify?paymentId=${encodeURIComponent(monerooPaymentId)}`, {
          cache: "no-store",
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((vData) => {
            if (!active || !vData?.success) return;
            if (vData.settled) {
              if (typeof vData.soldeApresFCFA === "number") {
                setBalance(vData.soldeApresFCFA);
                onBalanceUpdate?.(vData.soldeApresFCFA);
              }
              setPaymentSuccessNotice(
                `Paiement Moneroo confirmé (${Number(vData.amount || 0).toLocaleString("fr-FR")} F CFA) !`
              );
              setTimeout(() => setPaymentSuccessNotice(null), 6000);
            }
          })
          .catch(() => {});
      }
    }
    return () => {
      active = false;
    };
  }, []);

  // Formule active de la lignée
  const [activePlanId, setActivePlanId] = useState<"Togounkpevi" | "Togoundaho" | "Assiata">("Assiata");
  const [billingCycle, setBillingCycle] = useState<"mensuel" | "annuel">("mensuel");
  const [autoRenew, setAutoRenew] = useState(true);
  const [nextBillingDate, setNextBillingDate] = useState("15 Novembre 2026");

  // Option API privée Assiata (100 000 F CFA)
  const [hasPrivateApiOption, setHasPrivateApiOption] = useState(false);
  const [privateApiOperator, setPrivateApiOperator] = useState<"KKIAPAY" | "MTN">("KKIAPAY");

  // Modales
  const [rechargeModalOpen, setRechargeModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [planChangeModalOpen, setPlanChangeModalOpen] = useState(false);

  // Formulaire Recharge Kkiapay
  const [rechargeAmount, setRechargeAmount] = useState<number>(10000);
  const [momoOperator, setMomoOperator] = useState<"MTN" | "MOOV" | "CELTIIS">("MTN");
  const [momoPhone, setMomoPhone] = useState("+229 97 12 34 56");
  const [isProcessingKkiapay, setIsProcessingKkiapay] = useState(false);
  const [paymentSuccessNotice, setPaymentSuccessNotice] = useState<string | null>(null);

  // Formulaire Retrait
  const [withdrawAmount, setWithdrawAmount] = useState<number>(5000);
  const [withdrawPhone, setWithdrawPhone] = useState("+229 97 12 34 56");
  const [withdrawNotice, setWithdrawNotice] = useState<string | null>(null);

  // Grand livre (Ledger immuable — alimenté par les transactions réelles /api/wallet)
  const [ledger, setLedger] = useState<Transaction[]>([]);

  // Exécution du Rechargement sécurisé via Moneroo (Mobile Money & Carte bancaire)
  const handleExecuteKkiapayRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rechargeAmount < 100) {
      alert("Le montant minimum de rechargement est de 100 F CFA.");
      return;
    }

    setIsProcessingKkiapay(true);
    try {
      const res = await fetch("/api/payments/moneroo/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: rechargeAmount,
          purpose: "wallet_recharge",
          description: `Recharge Wallet THRON HOUNTO (${rechargeAmount.toLocaleString("fr-FR")} F CFA)`,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success || !data?.checkoutUrl) {
        setWithdrawNotice(data?.error || "Impossible d'initialiser le paiement Moneroo.");
        setIsProcessingKkiapay(false);
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setWithdrawNotice("Erreur réseau lors de la connexion à Moneroo.");
      setIsProcessingKkiapay(false);
    }
  };

  // Exécution de la demande de Retrait (reliée à POST /api/wallet)
  const handleExecuteWithdrawal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (withdrawAmount < 2000) {
      setWithdrawNotice("Le montant minimum de retrait est de 2 000 F CFA.");
      return;
    }
    if (withdrawAmount > balance) {
      setWithdrawNotice("Solde insuffisant dans votre Portefeuille.");
      return;
    }

    const ref = `RET-${Date.now()}`;
    try {
      const res = await fetch("/api/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "retrait",
          montant: withdrawAmount,
          reference: ref,
          description: `Retrait vers ${momoOperator} (${withdrawPhone})`,
        }),
      });
      const data = await res.json();
      if (!res.ok && res.status !== 503) {
        setWithdrawNotice(data.error || "Erreur lors du retrait.");
        return;
      }
      const nextBal = typeof data.soldeApresFCFA === "number" ? data.soldeApresFCFA : balance - withdrawAmount;
      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        reference: ref,
        date: "À l'instant",
        type: "retrait",
        label: `Demande de retrait vers ${momoOperator} (${withdrawPhone})`,
        montantBrut: withdrawAmount,
        commission8pct: 0,
        montantNet: -withdrawAmount,
        soldeApres: nextBal,
        statut: "succes",
      };
      setBalance(nextBal);
      setLedger([newTx, ...ledger]);
      onBalanceUpdate?.(nextBal);
      setWithdrawModalOpen(false);
      setWithdrawNotice(`Retrait de ${withdrawAmount.toLocaleString("fr-FR")} F CFA enregistré (Réf. ${ref}).`);
      setTimeout(() => setWithdrawNotice(null), 5000);
    } catch {
      setWithdrawNotice("Impossible de joindre le serveur de paiement.");
    }
  };

  // Changement de formule d'abonnement (relié au serveur sécurisé POST /api/subscriptions)
  const handleSelectPlan = async (plan: SubscriptionPlan) => {
    if (isLifetimeExempt) {
      setPaymentSuccessNotice("Votre compte fondateur est déjà exonéré d'abonnement à vie (Formule Assiata illimitée).");
      setPlanChangeModalOpen(false);
      setTimeout(() => setPaymentSuccessNotice(null), 5000);
      return;
    }

    const cost = billingCycle === "mensuel" ? plan.prixMoisFCFA : plan.prixAnFCFA;
    if (balance < cost) {
      openPaywallModal({
        code: "SUBSCRIPTION_PAYMENT_REQUIRED",
        message: `Votre solde Wallet (${formatPrice(balance)}) est insuffisant pour la formule ${plan.nom} (${formatPrice(cost)}). Réglez directement via Moneroo pour activer vos droits immédiatement.`,
      });
      return;
    }

    const ref = `SUB-${plan.id.toUpperCase()}-${Date.now()}`;
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "subscribe",
          planId: plan.id,
          cycle: billingCycle,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setWithdrawNotice(data?.error || "Erreur lors de la souscription.");
        return;
      }
      const nextBal = typeof data.soldeApresFCFA === "number" ? data.soldeApresFCFA : balance - cost;
      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        reference: ref,
        date: "À l'instant",
        type: "abonnement",
        label: `Souscription Formule ${plan.nom} (${billingCycle})`,
        montantBrut: cost,
        commission8pct: 0,
        montantNet: -cost,
        soldeApres: nextBal,
        statut: "succes",
      };
      setBalance(nextBal);
      setActivePlanId(plan.id);
      setSubscriptionStatus("active");
      if (data.expiresAt) {
        setNextBillingDate(new Date(data.expiresAt).toLocaleDateString("fr-FR"));
      }
      setLedger([newTx, ...ledger]);
      onBalanceUpdate?.(nextBal);
      setPlanChangeModalOpen(false);
      setPaymentSuccessNotice(data.message || `Formule ${plan.nom} activée !`);
      setTimeout(() => setPaymentSuccessNotice(null), 5000);
    } catch {
      setWithdrawNotice("Erreur de communication avec le serveur.");
    }
  };

  // Souscription à l'Option API privée (100 000 F CFA)
  const handleSubscribePrivateApi = async () => {
    if (!isLifetimeExempt && balance < 100000) {
      setWithdrawNotice(`Solde insuffisant : ${formatPrice(100000)} requis (actuel : ${formatPrice(balance)}).`);
      return;
    }

    const ref = `API-PRIV-${Date.now()}`;
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "private_api_option" }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setWithdrawNotice(data?.error || "Impossible d'activer l'option API privée.");
        return;
      }
      const newBal = typeof data.soldeApresFCFA === "number" ? data.soldeApresFCFA : balance;
      const newTx: Transaction = {
        id: `tx-${Date.now()}`,
        reference: ref,
        date: "À l'instant",
        type: "abonnement",
        label: "Frais d'accès API Privée de Paiement Lignée Assiata",
        montantBrut: isLifetimeExempt ? 0 : 100000,
        commission8pct: 0,
        montantNet: isLifetimeExempt ? 0 : -100000,
        soldeApres: newBal,
        statut: "succes",
      };

      setBalance(newBal);
      setHasPrivateApiOption(true);
      setLedger([newTx, ...ledger]);
      onBalanceUpdate?.(newBal);
      setPaymentSuccessNotice(data.message || "Option API privée débloquée pour votre lignée.");
      setTimeout(() => setPaymentSuccessNotice(null), 5000);
    } catch {
      setWithdrawNotice("Erreur de communication avec le serveur.");
    }
  };

  const activePlan = SUBSCRIPTION_PLANS.find((p) => p.id === activePlanId) || SUBSCRIPTION_PLANS[2];

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 py-4 space-y-6">
      {/* NOTIFICATIONS DE SUCCÈS TEMPORAIRES */}
      {paymentSuccessNotice && (
        <div className="bg-blue-50 border border-blue-300 text-blue-800 p-4 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-sm animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-blue-600 flex-shrink-0" />
          <span>{paymentSuccessNotice}</span>
        </div>
      )}

      {withdrawNotice && (
        <div className="bg-blue-50 border border-blue-300 text-thron-blue p-4 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-sm animate-fade-in">
          <Clock className="w-5 h-5 text-thron-blue flex-shrink-0" />
          <span>{withdrawNotice}</span>
        </div>
      )}

      {/* STATUT D'ABONNEMENT SAAS RÉEL (UNIQUEMENT DANS ABONNEMENT, JAMAIS DANS PORTEFEUILLE WALLET) */}
      {!showWalletOnly && (isLifetimeExempt ? (
        <div className="bg-[#0A1628] border border-blue-500/40 text-white p-4 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-blue-400 flex-shrink-0" />
            <div>
              <p className="font-extrabold text-sm">Compte Fondateur — Exonéré d&apos;abonnement à vie</p>
              <p className="text-[11px] text-blue-200">
                Accès illimité à la formule <strong>Assiata</strong> et à tous les outils SaaS sans facturation d&apos;abonnement.
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-blue-600 text-white font-extrabold text-[11px]">
            Assiata • À vie (0 F)
          </span>
        </div>
      ) : (
        <div className="bg-blue-50 border border-blue-200 text-[#0A1628] p-4 rounded-2xl text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-blue-600 flex-shrink-0" />
            <div>
              <p className="font-extrabold text-sm">
                {subscriptionStatus === "active"
                  ? `Abonnement actif : Formule ${activePlanId} (valide jusqu'au ${nextBillingDate})`
                  : "Abonnement SaaS requis pour débloquer les outils de temple & lignée"}
              </p>
              <p className="text-[11px] text-slate-600">
                Choisissez Togounkpevi ({formatPrice(5000)}/mois), Togoundaho ({formatPrice(10000)}/mois) ou Assiata ({formatPrice(20000)}/mois).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPlanChangeModalOpen(true)}
            className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs cursor-pointer"
          >
            {subscriptionStatus === "active" ? "Changer de formule" : "Souscrire maintenant"}
          </button>
        </div>
      ))}

      {/* 1. CARTE DU PORTEFEUILLE STYLE WAVE / MOMO (MASQUÉE DANS ABONNEMENT SEUL) */}
      {!showAbonnementOnly && (
      <div className="bg-[#0A1628] rounded-3xl p-6 sm:p-8 text-white border border-slate-800 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-blue-300 uppercase tracking-wider">
                Mon Portefeuille
              </span>
              <VoiceGuideButton
                variant="dark"
                text="Voici votre portefeuille. Votre solde s'affiche en grand en Francs CFA. Appuyez sur le bouton bleu Recharger pour ajouter de l'argent via MTN, Moov ou Celtiis, ou sur Retirer pour transférer vers votre téléphone."
              />
            </div>
            <div className="font-serif text-4xl sm:text-5xl font-black text-white tracking-tight">
              {balance.toLocaleString("fr-FR")} <span className="text-xl sm:text-2xl text-blue-400">F CFA</span>
            </div>
            <p className="text-xs text-slate-300">
              Titulaire : <strong className="text-white">{ligneeName}</strong>
            </p>
          </div>

          {/* 2 gros boutons tactiles >= 48px style Wave / MoMo */}
          <div className="grid grid-cols-2 sm:flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRechargeModalOpen(true)}
              className="min-h-[52px] px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowDownLeft className="w-5 h-5" /> Recharger
            </button>
            <button
              type="button"
              onClick={() => setWithdrawModalOpen(true)}
              className="min-h-[52px] px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-sm border border-white/20 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <ArrowUpRight className="w-5 h-5" /> Retirer
            </button>
          </div>
        </div>

        {/* Garanties en français simple */}
        <div className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-300">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-blue-400 flex-shrink-0" />
            <span>Historique protégé de tous vos paiements</span>
          </div>
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-blue-400 flex-shrink-0" />
            <span>Compatible MTN, Moov et Celtiis</span>
          </div>
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-blue-400 flex-shrink-0" />
            <span>Reçu instantané après chaque opération</span>
          </div>
        </div>
      </div>
      )}

      {/* ============================================================== */}
      {/* 2. GESTION DE L'ABONNEMENT DE LA LIGNÉE (MASQUÉE DANS WALLET)  */}
      {/* ============================================================== */}
      {!showWalletOnly && (
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-thron-border shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <span className="text-[10px] font-bold tracking-widest text-blue-500 uppercase">
              Formule de la Lignée • Section 9.1
            </span>
            <h3 className="font-serif text-xl sm:text-2xl font-bold text-thron-navy">
              Abonnement Actif : <span className="text-thron-blue">{activePlan.nom}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {activePlan.signification} • Prochaine échéance le{" "}
              <strong className="text-thron-navy">{nextBillingDate}</strong>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setPlanChangeModalOpen(true)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-thron-navy text-xs font-bold rounded-xl transition-colors"
            >
              Changer de Formule
            </button>
            <span className="px-3 py-1 bg-blue-100 text-blue-800 font-bold text-xs rounded-full border border-blue-300">
              ● Statut Actif
            </span>
          </div>
        </div>

        {/* DÉTAILS DE LA FORMULE ET PRELEVEMENT AUTOMATIQUE */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 space-y-3">
            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 font-medium">Tarif souscrit :</span>
              <strong className="font-serif text-base text-thron-navy">
                {(billingCycle === "mensuel" ? activePlan.prixMoisFCFA : activePlan.prixAnFCFA).toLocaleString("fr-FR")} F CFA / {billingCycle === "mensuel" ? "mois" : "an"}
              </strong>
            </div>

            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 font-medium">Capacité membres :</span>
              <span className="font-bold text-thron-blue">{activePlan.membresMax}</span>
            </div>

            <div className="flex justify-between items-center text-xs">
              <span className="text-slate-500 font-medium">Grade requis du chef :</span>
              <span className="font-bold text-blue-600">{activePlan.gradeRequis}</span>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
              <div>
                <span className="block text-xs font-bold text-slate-700">Prélèvement automatique</span>
                <span className="text-[10px] text-slate-400">Prélève l'abonnement sur le Wallet à l'échéance</span>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoRenew}
                  onChange={(e) => setAutoRenew(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>
          </div>

          {/* OPTION API DE PAIEMENT PRIVÉE (Section 9.2 pour Assiata) */}
          <div className="bg-gradient-to-br from-blue-50/60 to-slate-50/50 rounded-2xl p-5 border border-blue-500/25 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-blue-600" />
                <h4 className="font-bold text-xs text-thron-navy uppercase tracking-wider">
                  Option API de Paiement Privé
                </h4>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-thron-dark text-[10px] font-bold">
                Assiata Uniquement
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Permet à la lignée d'encaisser directement les cotisations et ventes sur ses propres clés API Kkiapay ou MTN Mobile Money (Frais d'accès unique : 100 000 F CFA).
            </p>

            {hasPrivateApiOption ? (
              <div className="p-3 bg-white rounded-xl border border-blue-300 text-xs space-y-2">
                <div className="text-blue-700 font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                  <span>Option API Activée</span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-600">
                  <span>Passerelle dédiée :</span>
                  <select
                    value={privateApiOperator}
                    onChange={(e) => setPrivateApiOperator(e.target.value as any)}
                    className="font-bold bg-slate-100 rounded px-2 py-1 text-xs"
                  >
                    <option value="KKIAPAY">Kkiapay Privé</option>
                    <option value="MTN">MTN Mobile Money Direct</option>
                  </select>
                </div>
              </div>
            ) : (
              <button
                onClick={handleSubscribePrivateApi}
                className="w-full py-2.5 bg-thron-navy hover:bg-thron-blue text-white rounded-xl text-xs font-bold shadow-sm transition-colors"
              >
                Activer l'Option API (100 000 F CFA)
              </button>
            )}
          </div>
        </div>
      </div>
      )}

      {/* ============================================================== */}
      {/* 3. CALCULATEUR DES COMMISSIONS & HISTORIQUE (WALLET UNIQUEMENT) */}
      {/* ============================================================== */}
      {!showAbonnementOnly && (
      <>
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-thron-border shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold tracking-widest text-blue-500 uppercase">
              Moteur Financier • Section 9.3
            </span>
            <h3 className="font-serif text-xl font-bold text-thron-navy">
              Moteur des Commissions de 8 %
            </h3>
          </div>
          <span className="px-3 py-1 rounded-full bg-blue-100 text-blue-900 text-xs font-black">
            Commission Fixe : 8%
          </span>
        </div>

        <p className="text-xs text-slate-600">
          Une commission automatique de 8% est prélevée sur le montant total des ventes marketplace, des cotisations et des tontines.
        </p>

        {/* Décomposition visuelle transparente */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <span className="font-bold text-thron-navy block">Exemple Vente Marketplace :</span>
            <div className="flex justify-between">
              <span className="text-slate-500">Prix de l'article sacré :</span>
              <strong className="text-slate-800">10 000 F CFA</strong>
            </div>
            <div className="flex justify-between text-blue-600">
              <span>Commission plateforme (8%) :</span>
              <strong>- 800 F CFA</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-blue-700 font-bold">
              <span>Crédit net versé au vendeur :</span>
              <span>9 200 F CFA</span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <span className="font-bold text-thron-navy block">Exemple Cotisation de Temple :</span>
            <div className="flex justify-between">
              <span className="text-slate-500">Montant de la cotisation :</span>
              <strong className="text-slate-800">5 000 F CFA</strong>
            </div>
            <div className="flex justify-between text-blue-600">
              <span>Commission plateforme (8%) :</span>
              <strong>- 400 F CFA</strong>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-200 text-blue-700 font-bold">
              <span>Net crédité au Hounto :</span>
              <span>4 600 F CFA</span>
            </div>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 4. GRAND LIVRE COMPTABLE IMMUABLE (Ledger à double entrée)     */}
      {/* ============================================================== */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-thron-border shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-thron-blue" />
            <h3 className="font-serif text-xl font-bold text-thron-navy">
              Grand Livre Comptable (Ledger)
            </h3>
          </div>
          <span className="text-xs text-slate-400 font-medium">
            {ledger.length} écritures enregistrées
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-3">Date & Réf.</th>
                <th className="py-3 px-3">Opération</th>
                <th className="py-3 px-3 text-right">Montant Brut</th>
                <th className="py-3 px-3 text-right">Comm. (8%)</th>
                <th className="py-3 px-3 text-right">Montant Net</th>
                <th className="py-3 px-3 text-right">Solde Après</th>
                <th className="py-3 px-3 text-center">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-3">
                    <span className="font-bold text-slate-800 block">{tx.date}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{tx.reference}</span>
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-700">
                    {tx.label}
                  </td>
                  <td className="py-3 px-3 text-right font-medium">
                    {tx.montantBrut.toLocaleString("fr-FR")} F
                  </td>
                  <td className="py-3 px-3 text-right text-blue-600 font-medium">
                    {tx.commission8pct > 0 ? `-${tx.commission8pct.toLocaleString("fr-FR")} F` : "—"}
                  </td>
                  <td className={`py-3 px-3 text-right font-bold ${tx.montantNet > 0 ? "text-blue-600" : "text-slate-800"}`}>
                    {tx.montantNet > 0 ? `+${tx.montantNet.toLocaleString("fr-FR")}` : tx.montantNet.toLocaleString("fr-FR")} F
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-thron-navy">
                    {tx.soldeApres.toLocaleString("fr-FR")} F
                  </td>
                  <td className="py-3 px-3 text-center">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                      {tx.statut === "succes" ? "Validé" : "En cours"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}

      {/* ============================================================== */}
      {/* MODAL 1 : RECHARGE KKIAPAY (Widget & Mobile Money)             */}
      {/* ============================================================== */}
      {rechargeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-blue-500/25 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-blue-500" />
                <h4 className="font-serif font-bold text-base text-thron-navy">
                  Recharger mon Portefeuille Kkiapay
                </h4>
              </div>
              <button
                onClick={() => setRechargeModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleExecuteKkiapayRecharge} className="py-4 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Montant à recharger en F CFA
                </label>
                <input
                  type="number"
                  min="500"
                  step="500"
                  value={rechargeAmount}
                  onChange={(e) => setRechargeAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold text-thron-navy focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Choisir l'opérateur Mobile Money
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["MTN", "MOOV", "CELTIIS"] as const).map((op) => (
                    <button
                      key={op}
                      type="button"
                      onClick={() => setMomoOperator(op)}
                      className={`py-2.5 rounded-xl font-bold border transition-all ${
                        momoOperator === op
                          ? "bg-thron-navy text-white border-thron-navy shadow"
                          : "bg-slate-50 text-slate-700 border-slate-200"
                      }`}
                    >
                      {op}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Numéro de téléphone Mobile Money
                </label>
                <input
                  type="tel"
                  value={momoPhone}
                  onChange={(e) => setMomoPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-[11px] text-slate-500">
                Paiement sécurisé par la passerelle officielle <strong>Kkiapay Bénin</strong>. Un message de validation USSD vous sera envoyé sur votre téléphone.
              </div>

              <button
                type="submit"
                disabled={isProcessingKkiapay}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs shadow-md transition-colors flex items-center justify-center gap-2"
              >
                {isProcessingKkiapay ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" /> Connexion Kkiapay en cours...
                  </>
                ) : (
                  <>Payer {rechargeAmount.toLocaleString("fr-FR")} F CFA</>
                )}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 2 : DEMANDE DE RETRAIT DU WALLET                         */}
      {/* ============================================================== */}
      {withdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-blue-500/25 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <ArrowUpRight className="w-5 h-5 text-thron-blue" />
                <h4 className="font-serif font-bold text-base text-thron-navy">
                  Demander un Retrait de Fonds
                </h4>
              </div>
              <button
                onClick={() => setWithdrawModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleExecuteWithdrawal} className="py-4 space-y-4 text-xs">
              <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 text-[11px] text-slate-700">
                Solde actuel : <strong>{balance.toLocaleString("fr-FR")} F CFA</strong> • Minimum de retrait : <strong>2 000 F CFA</strong>.
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Montant à retirer
                </label>
                <input
                  type="number"
                  min="2000"
                  max={balance}
                  step="500"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-base font-bold text-thron-navy focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Numéro Mobile Money destinataire
                </label>
                <input
                  type="tel"
                  value={withdrawPhone}
                  onChange={(e) => setWithdrawPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-thron-navy hover:bg-thron-blue text-white font-bold rounded-xl text-xs shadow-md transition-colors"
              >
                Confirmer la demande ({withdrawAmount.toLocaleString("fr-FR")} F CFA)
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 3 : SÉLECTEUR DE CHANGEMENT DE FORMULE D'ABONNEMENT      */}
      {/* ============================================================== */}
      {planChangeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl p-6 max-w-2xl w-full shadow-2xl border border-blue-500/25 animate-in fade-in zoom-in-95 duration-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h4 className="font-serif font-bold text-lg text-thron-navy">
                Choisir une Formule d'Abonnement pour la Lignée
              </h4>
              <button
                onClick={() => setPlanChangeModalOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              {SUBSCRIPTION_PLANS.map((plan) => (
                <div
                  key={plan.id}
                  className={`p-4 rounded-2xl border-2 flex flex-col justify-between ${
                    activePlanId === plan.id
                      ? "border-blue-500/30 bg-blue-50/70/40 shadow-sm"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div>
                    <h5 className="font-serif font-bold text-base text-thron-navy">{plan.nom}</h5>
                    <p className="text-[10px] text-slate-500 mt-0.5">{plan.signification}</p>
                    <div className="font-serif text-lg font-black text-thron-navy my-2">
                      {(billingCycle === "mensuel" ? plan.prixMoisFCFA : plan.prixAnFCFA).toLocaleString("fr-FR")} F
                      <span className="text-[10px] text-slate-400 font-normal"> / {billingCycle === "mensuel" ? "mois" : "an"}</span>
                    </div>
                    <span className="text-[10px] font-bold text-thron-blue block mb-2">{plan.membresMax}</span>
                    <p className="text-[10px] text-slate-600 mb-3">Grade requis : <strong>{plan.gradeRequis}</strong></p>
                  </div>

                  <button
                    onClick={() => handleSelectPlan(plan)}
                    className={`w-full py-2 rounded-xl text-xs font-bold transition-all ${
                      activePlanId === plan.id
                        ? "bg-blue-600 text-white shadow"
                        : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                    }`}
                  >
                    {activePlanId === plan.id ? "Formule Active" : "Choisir"}
                  </button>
                </div>
              ))}
            </div>

            <button
              onClick={() => setPlanChangeModalOpen(false)}
              className="w-full py-2.5 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-200 transition-colors"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
