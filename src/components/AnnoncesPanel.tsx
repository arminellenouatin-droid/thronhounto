"use client";

import React, { useEffect, useState } from "react";
import { Megaphone, Send, Users, CheckCircle2, Bell } from "lucide-react";

const GRADE_TARGET_OPTIONS = [
  "TOUS",
  "Hounvi",
  "Atinkindouvi",
  "Kpindjigan",
  "Hounondalidji",
  "Hounnon",
  "Hounnongan",
  "Hounnongangan",
  "Togbé",
  "Tassinon",
  "Hounnonsi",
  "Confonon",
  "Gbéfa",
];

interface AnnonceItem {
  id: string;
  authorNom: string;
  authorGrade: string;
  ligneeNom: string;
  templeNom?: string;
  titre: string;
  contenu: string;
  targetGrades: string[];
  recipientsCount: number;
  createdAt: string;
}

export const AnnoncesPanel: React.FC = () => {
  const [annonces, setAnnonces] = useState<AnnonceItem[]>([]);
  const [members, setMembers] = useState<{ id: string; nomComplet: string; grade: string }[]>([]);
  const [canCreate, setCanCreate] = useState(false);
  const [loading, setLoading] = useState(true);

  const [titre, setTitre] = useState("");
  const [contenu, setContenu] = useState("");
  const [selectedGrades, setSelectedGrades] = useState<string[]>(["TOUS"]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAnnonces = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/annonces", { cache: "no-store", credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setAnnonces(Array.isArray(data.annonces) ? data.annonces : []);
        setMembers(Array.isArray(data.members) ? data.members : []);
        setCanCreate(Boolean(data.canCreate));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnnonces();
  }, []);

  const toggleGrade = (g: string) => {
    if (g === "TOUS") {
      setSelectedGrades(["TOUS"]);
      return;
    }
    setSelectedGrades((prev) => {
      const withoutAll = prev.filter((x) => x !== "TOUS");
      const next = withoutAll.includes(g) ? withoutAll.filter((x) => x !== g) : [...withoutAll, g];
      return next.length === 0 ? ["TOUS"] : next;
    });
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titre.trim() || !contenu.trim()) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/annonces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titre: titre.trim(),
          contenu: contenu.trim(),
          targetGrades: selectedGrades,
          targetUserIds: selectedUserIds,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setNotice(data?.error || "Impossible de publier l'annonce.");
        return;
      }
      setTitre("");
      setContenu("");
      setSelectedGrades(["TOUS"]);
      setSelectedUserIds([]);
      setNotice(data.message || "Annonce diffusée avec succès !");
      await loadAnnonces();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-5">
      <div className="bg-[#0A1628] text-white rounded-3xl p-5 sm:p-6 border border-slate-800 space-y-1">
        <span className="text-[10px] font-bold uppercase tracking-widest text-blue-400">
          Diffusion Officielle • Togoun + Notifications + Messagerie
        </span>
        <h2 className="font-serif text-xl sm:text-2xl font-bold flex items-center gap-2">
          <Megaphone className="w-5 h-5 text-blue-400" /> Annonces de la Communauté
        </h2>
        <p className="text-xs text-slate-300">
          Les temples et lignées diffusent ici leurs annonces ciblées par grade ou par membre directement sur Togoun, dans les notifications et dans la messagerie.
        </p>
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {canCreate && (
        <form onSubmit={handlePublish} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4 text-xs">
          <h3 className="font-bold text-sm text-[#0A1628] flex items-center gap-2">
            <Bell className="w-4 h-4 text-blue-600" /> Créer et diffuser une annonce ciblée
          </h3>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Titre de l&apos;annonce *</label>
            <input
              type="text"
              required
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Ex : Réunion préparatoire de cérémonie / Convocation des Hounnons..."
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Message de l&apos;annonce *</label>
            <textarea
              rows={3}
              required
              value={contenu}
              onChange={(e) => setContenu(e.target.value)}
              placeholder="Rédigez le contenu complet qui sera envoyé sur Togoun, en notification et dans la messagerie..."
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block font-bold text-slate-700">Grades destinataires</label>
            <div className="flex flex-wrap gap-1.5">
              {GRADE_TARGET_OPTIONS.map((g) => {
                const active = selectedGrades.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGrade(g)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                      active
                        ? "bg-[#0A1628] text-white border-[#0A1628]"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400"
                    }`}
                  >
                    {g === "TOUS" ? "Tous les membres" : g}
                  </button>
                );
              })}
            </div>
          </div>

          {members.length > 0 && (
            <div className="space-y-1.5">
              <label className="block font-bold text-slate-700">
                Ou cibler des personnes précises ({selectedUserIds.length} sélectionnée(s))
              </label>
              <div className="max-h-32 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200">
                {members.map((m) => {
                  const checked = selectedUserIds.includes(m.id);
                  return (
                    <label key={m.id} className="flex items-center gap-2 text-[11px] cursor-pointer px-2 py-1 rounded-lg hover:bg-white">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedUserIds((prev) =>
                            prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                          )
                        }
                        className="accent-blue-600"
                      />
                      <span className="truncate font-semibold text-[#0A1628]">{m.nomComplet}</span>
                      <span className="text-[10px] text-slate-500">({m.grade})</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>{submitting ? "Diffusion en cours..." : "Diffuser sur Togoun, Notifications & Messagerie"}</span>
          </button>
        </form>
      )}

      <div className="space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
          <Users className="w-4 h-4 text-blue-600" /> Annonces reçues ({annonces.length})
        </h3>
        {loading ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
            Chargement des annonces...
          </div>
        ) : annonces.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
            Aucune annonce diffusée pour le moment.
          </div>
        ) : (
          <div className="space-y-3">
            {annonces.map((a) => (
              <article key={a.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-[#0A1628]">{a.titre}</h4>
                    <p className="text-[11px] text-blue-700 font-semibold">
                      Par {a.authorNom} ({a.authorGrade}) • {a.templeNom || a.ligneeNom}
                    </p>
                  </div>
                  <span className="text-[10px] text-slate-400 flex-shrink-0">
                    {new Date(a.createdAt).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })}
                  </span>
                </div>
                <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">{a.contenu}</p>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {(a.targetGrades.length > 0 ? a.targetGrades : ["TOUS"]).map((tg) => (
                    <span key={tg} className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {tg === "TOUS" ? "Toute la communauté" : tg}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
