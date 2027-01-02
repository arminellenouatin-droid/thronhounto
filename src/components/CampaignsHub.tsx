"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  HeartHandshake,
  Flame,
  Plus,
  Radio,
  Users,
  CheckCircle2,
  X,
  Wallet,
  CreditCard,
  ShieldCheck,
} from "lucide-react";
import { useLocaleCurrency } from "@/lib/localeCurrency";
import { getMaleGradeRank } from "@/lib/gradesHierarchy";

export interface CampaignItem {
  id: string;
  kind: "cagnotte" | "zindo";
  creatorId: string;
  creatorNom: string;
  beneficiaryTempleId?: string | null;
  beneficiaryTempleNom: string;
  ligneeNom: string;
  title: string;
  category: string;
  description: string;
  targetFCFA: number;
  collectedFCFA: number;
  initialStakeFCFA: number;
  contributorsCount: number;
  status: string;
  createdAt: string;
}

interface CampaignsHubProps {
  mode: "cagnotte" | "zindo";
  currentUserRole?: string;
  currentUserGrade?: string;
  walletBalance?: number;
  onBalanceUpdate?: (newBal: number) => void;
  onLaunchLiveForCampaign?: (campaign: CampaignItem) => void;
}

export const CampaignsHub: React.FC<CampaignsHubProps> = ({
  mode,
  currentUserRole = "member",
  currentUserGrade = "Hounvi",
  walletBalance = 0,
  onBalanceUpdate,
  onLaunchLiveForCampaign,
}) => {
  const { formatPrice } = useLocaleCurrency();
  const [campaigns, setCampaigns] = useState<CampaignItem[]>([]);
  const [temples, setTemples] = useState<{ id: string; nom: string; responsable_nom?: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Formulaire création
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Construction");
  const [description, setDescription] = useState("");
  const [targetFCFA, setTargetFCFA] = useState("");
  const [initialStakeFCFA, setInitialStakeFCFA] = useState("5000");
  const [selectedTempleId, setSelectedTempleId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modale contribution
  const [contributingTo, setContributingTo] = useState<CampaignItem | null>(null);
  const [contribAmount, setContribAmount] = useState("2000");
  const [payMethod, setPayMethod] = useState<"wallet" | "moneroo">("moneroo");
  const [isPaying, setIsPaying] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const canCreateCagnotte =
    currentUserRole === "lineage_admin" ||
    currentUserRole === "master_admin" ||
    getMaleGradeRank(currentUserGrade || "") >= 5;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/campaigns?kind=${mode}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.success) {
          setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : []);
          const tList = Array.isArray(data.temples) ? data.temples : [];
          setTemples(tList);
          if (tList[0] && !selectedTempleId) setSelectedTempleId(tList[0].id);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [mode, selectedTempleId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsSubmitting(true);
    try {
      const templeObj = temples.find((t) => t.id === selectedTempleId);
      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "cagnotte"
            ? {
                action: "create_cagnotte",
                title: title.trim(),
                category,
                description: description.trim(),
                targetFCFA: targetFCFA ? Number(targetFCFA) : 0,
              }
            : {
                action: "create_zindo",
                title: title.trim(),
                description: description.trim(),
                beneficiaryTempleId: selectedTempleId || null,
                beneficiaryTempleNom: templeObj?.nom || "Temple bénéficiaire",
                initialStakeFCFA: Number(initialStakeFCFA || 0),
                targetFCFA: targetFCFA ? Number(targetFCFA) : 0,
              }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        showToast(data?.error || "Impossible de créer cette collecte.");
        return;
      }
      if (typeof data.newBalance === "number") onBalanceUpdate?.(data.newBalance);
      setShowCreate(false);
      setTitle("");
      setDescription("");
      setTargetFCFA("");
      await loadData();
      showToast(
        mode === "cagnotte"
          ? "Cagnotte / Allodo lancée et publiée sur Togoun !"
          : "Zindo lancé ! Votre mise de départ a été créditée directement au temple bénéficiaire."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributingTo) return;
    const amt = Math.round(Number(contribAmount || 0));
    if (amt < 100) {
      showToast("Montant minimum : 100 F CFA.");
      return;
    }
    setIsPaying(true);
    try {
      if (payMethod === "moneroo") {
        const res = await fetch("/api/payments/moneroo/initialize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: amt,
            purpose: mode === "zindo" ? "zindo" : "cagnotte",
            description: `${mode === "zindo" ? "Zindo" : "Cagnotte/Allodo"} : ${contributingTo.title} (${contributingTo.beneficiaryTempleNom})`,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.checkoutUrl) {
          window.location.href = data.checkoutUrl;
          return;
        }
        showToast(data?.error || "Impossible d'ouvrir le paiement Moneroo.");
        return;
      }

      const res = await fetch("/api/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "contribute",
          campaignId: contributingTo.id,
          amountFCFA: amt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        if (data?.code === "INSUFFICIENT_WALLET") setPayMethod("moneroo");
        showToast(data?.error || "Contribution impossible.");
        return;
      }
      if (typeof data.newBalance === "number") onBalanceUpdate?.(data.newBalance);
      setContributingTo(null);
      await loadData();
      showToast(`Merci ! ${formatPrice(amt)} versé directement dans le Wallet de ${contributingTo.beneficiaryTempleNom}.`);
    } finally {
      setIsPaying(false);
    }
  };

  const handleLaunchLive = async (camp: CampaignItem) => {
    if (!confirm(`Lancer un Live solidaire pour « ${camp.title} » ? Frais d'ouverture : 5 000 F CFA (les dons collectés vont 100% au Wallet de ${camp.beneficiaryTempleNom}).`)) {
      return;
    }
    const res = await fetch("/api/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "pay_live_fee", campaignId: camp.id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      showToast(data?.error || "Rechargez au moins 5 000 F CFA sur votre Wallet pour lancer ce Live.");
      return;
    }
    if (typeof data.newBalance === "number") onBalanceUpdate?.(data.newBalance);
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem("thron_active_live_campaign", JSON.stringify(camp));
    }
    if (onLaunchLiveForCampaign) {
      onLaunchLiveForCampaign(camp);
    } else {
      showToast("Frais validés (5 000 F CFA) ! Ouverture du studio Live Agora...");
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 space-y-5 font-sans">
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0A1628] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-xl border border-blue-500/40 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* En-tête */}
      <div className="bg-[#0A1628] text-white rounded-3xl p-5 sm:p-6 border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-blue-600/20 border border-blue-500/30 text-blue-400 flex items-center justify-center flex-shrink-0">
            {mode === "cagnotte" ? <HeartHandshake className="w-6 h-6" /> : <Flame className="w-6 h-6" />}
          </div>
          <div className="min-w-0">
            <h2 className="font-serif text-lg sm:text-2xl font-bold">
              {mode === "cagnotte" ? "Cagnotte / Allodo" : "Zindo Communautaire"}
            </h2>
            <p className="text-xs text-blue-200/80">
              {mode === "cagnotte"
                ? "Mobilisations officielles des temples (Construction, Cérémonie, Santé, Aide) — 100% crédité au Wallet du temple."
                : "Tout membre peut lancer un Zindo avec une mise de départ au profit d'un temple bénéficiaire."}
            </p>
          </div>
        </div>

        {(mode === "zindo" || canCreateCagnotte) && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="min-h-[44px] px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md"
          >
            <Plus className="w-4 h-4" />
            <span>{mode === "cagnotte" ? "Lancer une Cagnotte / Allodo" : "Créer un Zindo"}</span>
          </button>
        )}
      </div>

      {/* Liste des campagnes */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Chargement en cours...
        </div>
      ) : campaigns.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#0A1628]">
            {mode === "cagnotte" ? "Aucune Cagnotte / Allodo active." : "Aucun Zindo en cours."}
          </p>
          <p className="text-xs text-slate-500">
            {mode === "cagnotte"
              ? "Les responsables de temple (Hounnon et +) peuvent ouvrir une cagnotte solidaire."
              : "Soyez le premier à poser une mise de départ pour mobiliser la communauté au profit d'un temple !"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((c) => {
            const pct = c.targetFCFA > 0 ? Math.min(100, Math.round((c.collectedFCFA / c.targetFCFA) * 100)) : 100;
            return (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between gap-3 shadow-sm"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold uppercase">
                      {c.category}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-blue-600" /> {c.contributorsCount} participant(s)
                    </span>
                  </div>
                  <h3 className="font-serif font-bold text-base text-[#0A1628]">{c.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{c.description}</p>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-0.5">
                    <p className="font-bold text-[#0A1628] flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-600 flex-shrink-0" />
                      Bénéficiaire : {c.beneficiaryTempleNom}
                    </p>
                    <p className="text-slate-500">
                      Initié par {c.creatorNom}
                      {c.kind === "zindo" && c.initialStakeFCFA > 0
                        ? ` • Mise de départ : ${formatPrice(c.initialStakeFCFA)}`
                        : ""}
                    </p>
                  </div>

                  {/* Jauge de collecte */}
                  <div className="space-y-1 pt-1">
                    <div className="flex items-baseline justify-between text-xs">
                      <strong className="text-blue-700 font-extrabold">{formatPrice(c.collectedFCFA)}</strong>
                      <span className="text-slate-500 text-[11px]">
                        {c.targetFCFA > 0 ? `Objectif : ${formatPrice(c.targetFCFA)} (${pct}%)` : "Collecte sans limite"}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      setContributingTo(c);
                      setPayMethod(walletBalance >= 2000 ? "wallet" : "moneroo");
                    }}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Contribuer
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchLive(c)}
                    className="min-h-[42px] px-3 py-2 rounded-xl bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    title="Relayer cette collecte en Live Agora (5 000 F CFA)"
                  >
                    <Radio className="w-3.5 h-3.5 text-blue-400" />
                    <span>Live</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modale Création */}
      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl p-5 max-w-md w-full border border-slate-200 space-y-3 text-xs max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">
                {mode === "cagnotte" ? "Lancer une Cagnotte / Allodo" : "Créer un Zindo"}
              </h3>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {mode === "cagnotte" ? (
              <div>
                <label className="block font-bold text-slate-700 mb-1">But de la mobilisation</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <option value="Construction">Construction de temple</option>
                  <option value="Cérémonie">Cérémonie</option>
                  <option value="Problème de santé">Problème de santé</option>
                  <option value="Aide">Aide &amp; Solidarité</option>
                  <option value="Autre">Autre cause</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Temple bénéficiaire (reçoit 100% des fonds)</label>
                <select
                  value={selectedTempleId}
                  onChange={(e) => setSelectedTempleId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  required
                >
                  {temples.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nom}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Titre / Objet</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={mode === "cagnotte" ? "Ex : Réfection de la toiture du temple" : "Ex : Zindo pour la grande fête annuelle"}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>

            {mode === "zindo" && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Votre mise de départ obligatoire (F CFA)</label>
                <input
                  type="number"
                  min={500}
                  value={initialStakeFCFA}
                  onChange={(e) => setInitialStakeFCFA(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  required
                />
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Créditée directement dans le Wallet du temple bénéficiaire (Solde Wallet actuel : {formatPrice(walletBalance)}).
                </p>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Montant cible (F CFA — laisser vide pour sans limite)</label>
              <input
                type="number"
                min={0}
                value={targetFCFA}
                onChange={(e) => setTargetFCFA(e.target.value)}
                placeholder="Ex : 500000 (ou vide = sans limite)"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Expliquez l'objet de cette mobilisation à la communauté..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[44px] py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
            >
              {isSubmitting ? "Enregistrement..." : mode === "cagnotte" ? "Publier la Cagnotte / Allodo" : "Verser la mise & Lancer le Zindo"}
            </button>
          </form>
        </div>
      )}

      {/* Modale Contribution */}
      {contributingTo && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleContribute} className="bg-white rounded-2xl p-5 max-w-md w-full border border-slate-200 space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-serif font-bold text-base text-[#0A1628] truncate">
                Soutenir : {contributingTo.title}
              </h3>
              <button type="button" onClick={() => setContributingTo(null)} className="p-1 text-slate-400 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[11px] text-slate-600 bg-blue-50 border border-blue-100 rounded-xl p-2.5">
              100% de votre contribution va directement dans le Wallet de <strong>{contributingTo.beneficiaryTempleNom}</strong>.
            </p>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Montant (F CFA)</label>
              <input
                type="number"
                min={100}
                value={contribAmount}
                onChange={(e) => setContribAmount(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm font-bold"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPayMethod("wallet")}
                className={`p-2.5 rounded-xl border-2 text-left cursor-pointer ${
                  payMethod === "wallet" ? "border-blue-600 bg-blue-50" : "border-slate-200"
                }`}
              >
                <span className="font-bold flex items-center gap-1"><Wallet className="w-3.5 h-3.5 text-blue-600" /> Wallet</span>
                <span className="text-[10px] text-slate-500 block">{formatPrice(walletBalance)}</span>
              </button>
              <button
                type="button"
                onClick={() => setPayMethod("moneroo")}
                className={`p-2.5 rounded-xl border-2 text-left cursor-pointer ${
                  payMethod === "moneroo" ? "border-blue-600 bg-blue-50" : "border-slate-200"
                }`}
              >
                <span className="font-bold flex items-center gap-1"><CreditCard className="w-3.5 h-3.5 text-blue-600" /> Moneroo</span>
                <span className="text-[10px] text-slate-500 block">Mobile Money / Carte</span>
              </button>
            </div>
            <button
              type="submit"
              disabled={isPaying}
              className="w-full min-h-[44px] py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
            >
              {isPaying ? "Traitement..." : `Confirmer (${formatPrice(Number(contribAmount || 0))})`}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
