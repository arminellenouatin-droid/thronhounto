"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  ShieldCheck,
  DollarSign,
  Users,
  Ban,
  CheckCircle2,
  Search,
  Save,
  Megaphone,
  Award,
  RefreshCw,
  X,
  Lock,
  Unlock,
} from "lucide-react";
import type { SaasPricingConfig } from "@/app/api/admin/saas/route";

interface AdminUserRow {
  id: string;
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  role: string;
  photoUrl: string;
  templeNom: string;
  walletBalance: number;
  subscriptionPlan: string;
  subscriptionStatus: string;
  subscriptionExempt: boolean;
  exemptFees: string[];
  isBanned: boolean;
  bannedReason: string;
}

const FEE_EXEMPTION_OPTIONS = [
  { id: "subscription", label: "Abonnement à vie (Assiata 0 F)" },
  { id: "marketplace_commission", label: "Commission Marketplace (0 %)" },
  { id: "private_api", label: "Option API Privée (0 F)" },
  { id: "nouyin_fees", label: "Frais Nouyin Écoute & Téléchargement (0 F)" },
  { id: "boost_fees", label: "Frais Boost Publicitaire (0 F)" },
  { id: "consultation_fees", label: "Frais Consultations (0 F)" },
];

const PRICING_FIELDS: { key: keyof SaasPricingConfig; label: string; unit: string; group: string }[] = [
  { key: "togounkpevi_month", label: "Togounkpevi (Mensuel)", unit: "F CFA", group: "Abonnements" },
  { key: "togounkpevi_year", label: "Togounkpevi (Annuel)", unit: "F CFA", group: "Abonnements" },
  { key: "togoundaho_month", label: "Togoundaho (Mensuel)", unit: "F CFA", group: "Abonnements" },
  { key: "togoundaho_year", label: "Togoundaho (Annuel)", unit: "F CFA", group: "Abonnements" },
  { key: "assiata_month", label: "Assiata (Mensuel)", unit: "F CFA", group: "Abonnements" },
  { key: "assiata_year", label: "Assiata (Annuel)", unit: "F CFA", group: "Abonnements" },
  { key: "private_api_fee", label: "Option API de paiement privée", unit: "F CFA", group: "Options & Commissions" },
  { key: "marketplace_commission_pct", label: "Commission Marketplace / Cotisations", unit: "%", group: "Options & Commissions" },
  { key: "affiliate_commission_pct", label: "Commission Affiliation", unit: "%", group: "Options & Commissions" },
  { key: "boost_per_1k_day", label: "Boost produit (1 000 vues / jour)", unit: "F CFA", group: "Options & Commissions" },
  { key: "nouyin_audio_min", label: "Nouyin Écoute Audio / min", unit: "F CFA", group: "Nouyin & Services" },
  { key: "nouyin_video_min", label: "Nouyin Visionnage Vidéo / min", unit: "F CFA", group: "Nouyin & Services" },
  { key: "nouyin_audio_download", label: "Nouyin Téléchargement Audio", unit: "F CFA", group: "Nouyin & Services" },
  { key: "nouyin_video_download", label: "Nouyin Téléchargement Vidéo", unit: "F CFA", group: "Nouyin & Services" },
  { key: "consultation_default_fee", label: "Offrande Consultation par défaut", unit: "F CFA", group: "Nouyin & Services" },
];

export const MasterAdminDashboard: React.FC = () => {
  const [section, setSection] = useState<"pricing" | "users" | "broadcast">("pricing");
  const [loading, setLoading] = useState(true);
  const [savingPricing, setSavingPricing] = useState(false);
  const [pricing, setPricing] = useState<SaasPricingConfig | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    exemptUsers: 0,
    bannedUsers: 0,
    activeSubscribers: 0,
    totalPosts: 0,
    totalTemples: 0,
  });

  const [userSearch, setUserSearch] = useState("");
  const [editingExemptUser, setEditingExemptUser] = useState<AdminUserRow | null>(null);
  const [draftExemptFees, setDraftExemptFees] = useState<string[]>([]);
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastBody, setBroadcastBody] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/saas", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data?.success) {
        setPricing(data.pricing);
        setUsers(data.users || []);
        if (data.stats) setStats(data.stats);
      } else {
        showToast(data?.error || "Impossible de charger la console Master Admin.");
      }
    } catch {
      showToast("Erreur réseau lors du chargement.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricing) return;
    setSavingPricing(true);
    try {
      const res = await fetch("/api/admin/saas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_pricing", pricing }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setPricing(data.pricing);
        showToast(data.message || "Tarifs SaaS mis à jour !");
      } else {
        showToast(data?.error || "Erreur lors de la sauvegarde des tarifs.");
      }
    } catch {
      showToast("Erreur réseau.");
    } finally {
      setSavingPricing(false);
    }
  };

  const handleSaveExemptions = async () => {
    if (!editingExemptUser) return;
    try {
      const res = await fetch("/api/admin/saas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_exemptions",
          userId: editingExemptUser.id,
          exemptFees: draftExemptFees,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        showToast(data.message || "Exonérations mises à jour !");
        setEditingExemptUser(null);
        loadAdminData();
      } else {
        showToast(data?.error || "Erreur.");
      }
    } catch {
      showToast("Erreur réseau.");
    }
  };

  const handleToggleBan = async (u: AdminUserRow) => {
    const nextBan = !u.isBanned;
    const reason = nextBan
      ? window.prompt(`Motif du bannissement de ${u.prenom} ${u.nom} :`, "Non-respect des règles du SaaS") || "Compte suspendu par l'administration"
      : "";
    if (nextBan && !reason) return;

    try {
      const res = await fetch("/api/admin/saas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_ban", userId: u.id, ban: nextBan, reason }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        showToast(data.message);
        loadAdminData();
      } else {
        showToast(data?.error || "Action impossible.");
      }
    } catch {
      showToast("Erreur réseau.");
    }
  };

  const handleRoleChange = async (u: AdminUserRow, role: string) => {
    try {
      const res = await fetch("/api/admin/saas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_role", userId: u.id, role }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        showToast("Rôle mis à jour.");
        loadAdminData();
      } else {
        showToast(data?.error || "Impossible de modifier le rôle.");
      }
    } catch {
      showToast("Erreur réseau.");
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastBody.trim()) return;
    try {
      const res = await fetch("/api/admin/saas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "broadcast_notification",
          title: broadcastTitle.trim(),
          body: broadcastBody.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setBroadcastTitle("");
        setBroadcastBody("");
        showToast(data.message || "Annonce envoyée à toute la communauté !");
      } else {
        showToast(data?.error || "Erreur d'envoi.");
      }
    } catch {
      showToast("Erreur réseau.");
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    return `${u.prenom} ${u.nom} ${u.email} ${u.templeNom} ${u.role}`.toLowerCase().includes(q);
  });

  if (loading) {
    return (
      <div className="p-8 text-center text-xs text-slate-500">
        Chargement de la console Master Admin SaaS...
      </div>
    );
  }

  return (
    <div className="space-y-5 font-sans">
      {toastMsg && (
        <div className="p-3 rounded-xl bg-[#0A1628] text-white text-xs font-bold flex items-center gap-2 shadow-lg">
          <CheckCircle2 className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* KPIs Temps Réel du SaaS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Comptes inscrits", value: stats.totalUsers, color: "text-[#0A1628]" },
          { label: "Exonérés (à vie / frais)", value: stats.exemptUsers, color: "text-blue-600" },
          { label: "Comptes bannis", value: stats.bannedUsers, color: "text-slate-700" },
          { label: "Temples / Posts", value: `${stats.totalTemples} / ${stats.totalPosts}`, color: "text-[#0A1628]" },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white rounded-2xl p-3.5 border border-slate-200">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{kpi.label}</p>
            <p className={`text-xl font-black mt-1 ${kpi.color}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Sous-onglets Master Admin */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl text-xs font-bold">
          {[
            { id: "pricing" as const, label: "Tarifs & Frais SaaS", icon: DollarSign },
            { id: "users" as const, label: `Comptes, Exonérations & Ban (${users.length})`, icon: Users },
            { id: "broadcast" as const, label: "Annonce Globale", icon: Megaphone },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`px-3 py-2 rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors ${
                  section === t.id ? "bg-[#0A1628] text-white" : "text-slate-600 hover:text-[#0A1628]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={loadAdminData}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Actualiser
        </button>
      </div>

      {/* 1. GESTION DE TOUS LES PRIX, ABONNEMENTS ET FRAIS DU SAAS */}
      {section === "pricing" && pricing && (
        <form onSubmit={handleSavePricing} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-serif font-bold text-base text-[#0A1628]">
                Administration Centrale des Prix, Abonnements &amp; Commissions
              </h3>
              <p className="text-xs text-slate-500">
                Toute modification s&apos;applique immédiatement côté serveur à tous les comptes non exonérés.
              </p>
            </div>
            <button
              type="submit"
              disabled={savingPricing}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{savingPricing ? "Enregistrement..." : "Enregistrer tous les tarifs"}</span>
            </button>
          </div>

          {["Abonnements", "Options & Commissions", "Nouyin & Services"].map((groupName) => (
            <div key={groupName} className="space-y-2.5">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-blue-600">{groupName}</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {PRICING_FIELDS.filter((f) => f.group === groupName).map((field) => (
                  <div key={field.key} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      {field.label} ({field.unit})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={field.unit === "%" ? 100 : undefined}
                      value={pricing[field.key]}
                      onChange={(e) =>
                        setPricing({ ...pricing, [field.key]: Math.max(0, Number(e.target.value)) })
                      }
                      className="w-full px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-sm font-mono font-bold text-[#0A1628] focus:outline-none focus:border-blue-600"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </form>
      )}

      {/* 2. GESTION DES COMPTES : EXONÉRATIONS GRANULAIRES, BANNISSEMENTS & RÔLES */}
      {section === "users" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Rechercher un compte par nom, email, temple ou rôle..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="space-y-2.5">
            {filteredUsers.map((u) => (
              <div
                key={u.id}
                className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  u.isBanned ? "bg-slate-100 border-slate-300 opacity-85" : "bg-white border-slate-200"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={u.photoUrl}
                    alt={u.nom}
                    className="w-11 h-11 rounded-full object-cover border border-slate-200 flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-extrabold text-[#0A1628] truncate">
                        {u.prenom} {u.nom}
                      </p>
                      {u.subscriptionExempt && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[9px] font-extrabold">
                          Exonéré à vie
                        </span>
                      )}
                      {!u.subscriptionExempt && u.exemptFees.length > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold">
                          {u.exemptFees.length} frais exonéré(s)
                        </span>
                      )}
                      {u.isBanned && (
                        <span className="px-2 py-0.5 rounded-full bg-[#090A0F] text-white text-[9px] font-extrabold">
                          BANNI
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {u.email} • {u.templeNom} • Wallet: {u.walletBalance.toLocaleString("fr-FR")} F
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 flex-shrink-0">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u, e.target.value)}
                    className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-bold text-[#0A1628] cursor-pointer"
                    aria-label="Rôle du compte"
                  >
                    <option value="visitor">Visiteur</option>
                    <option value="member">Membre</option>
                    <option value="lineage_admin">Admin Temple</option>
                    <option value="master_admin">Master Admin</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingExemptUser(u);
                      setDraftExemptFees(u.exemptFees);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Award className="w-3.5 h-3.5" /> Exonérations
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleBan(u)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      u.isBanned
                        ? "bg-blue-600 hover:bg-blue-700 text-white"
                        : "bg-[#090A0F] hover:bg-slate-800 text-white"
                    }`}
                  >
                    {u.isBanned ? (
                      <>
                        <Unlock className="w-3.5 h-3.5" /> Débannir
                      </>
                    ) : (
                      <>
                        <Ban className="w-3.5 h-3.5" /> Bannir
                      </>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. DIFFUSION D'ANNONCE GLOBALE */}
      {section === "broadcast" && (
        <form onSubmit={handleBroadcast} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h3 className="font-serif font-bold text-base text-[#0A1628]">
            Envoyer une notification officielle à tout le SaaS
          </h3>
          <input
            type="text"
            value={broadcastTitle}
            onChange={(e) => setBroadcastTitle(e.target.value)}
            placeholder="Titre de l'annonce officielle"
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
            required
          />
          <textarea
            value={broadcastBody}
            onChange={(e) => setBroadcastBody(e.target.value)}
            rows={3}
            placeholder="Message envoyé dans les notifications de tous les comptes..."
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
            required
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
          >
            Diffuser à toute la communauté
          </button>
        </form>
      )}

      {/* MODALE D'EXONÉRATIONS GRANULAIRES PAR COMPTE */}
      {editingExemptUser && (
        <div className="fixed inset-0 z-[80] bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 border border-slate-200 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-bold text-sm text-[#0A1628]">
                  Exonérations — {editingExemptUser.prenom} {editingExemptUser.nom}
                </h4>
                <p className="text-[11px] text-slate-500">
                  Cochez les abonnements ou frais exonérés pour ce compte (ou décochez pour les facturer).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingExemptUser(null)}
                className="p-1 text-slate-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              {FEE_EXEMPTION_OPTIONS.map((opt) => {
                const checked = draftExemptFees.includes(opt.id);
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer ${
                      checked ? "bg-blue-50 border-blue-300 text-[#0A1628]" : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setDraftExemptFees((prev) =>
                          prev.includes(opt.id) ? prev.filter((x) => x !== opt.id) : [...prev, opt.id]
                        );
                      }}
                      className="accent-blue-600 w-4 h-4"
                    />
                    <span className="font-semibold">{opt.label}</span>
                  </label>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDraftExemptFees([])}
                className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                Tout retirer
              </button>
              <button
                type="button"
                onClick={handleSaveExemptions}
                className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer"
              >
                Enregistrer les exonérations
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
