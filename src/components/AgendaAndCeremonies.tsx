"use client";

import React, { useState } from "react";
import {
  Calendar,
  Clock,
  MapPin,
  Radio,
  Users,
  Plus,
  X,
  CheckCircle2,
} from "lucide-react";

interface Ceremony {
  id: string;
  nom: string;
  type: "Atinkindoudou" | "Yesoufifo" | "Rituel" | "Enseignement";
  date: string;
  heure: string;
  lieu: string;
  lignee: string;
  officiant: string;
  description: string;
  visibilite: "Tous les adeptes" | "Initié Hounnon+" | "Famille sacrée";
  participants: number;
  attending?: boolean;
}

export const AgendaAndCeremonies: React.FC<{
  onJoinLive?: () => void;
  isLoggedIn?: boolean;
  isMemberOfLignee?: boolean;
  onOpenLogin?: () => void;
}> = ({
  onJoinLive,
  isLoggedIn = false,
  isMemberOfLignee = false,
  onOpenLogin,
}) => {
  const [filterType, setFilterType] = useState<string>("Tous");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newNom, setNewNom] = useState("");
  const [newType, setNewType] = useState<Ceremony["type"]>("Atinkindoudou");
  const [newDate, setNewDate] = useState("");
  const [newHeure, setNewHeure] = useState("10:00");
  const [newLieu, setNewLieu] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2800);
  };

  const [ceremonies, setCeremonies] = useState<Ceremony[]>([
    {
      id: "cer-1",
      nom: "Grande Cérémonie d'Atinkindoudou",
      type: "Atinkindoudou",
      date: "Dimanche prochain",
      heure: "09:30 - 15:00",
      lieu: "Temple Principal Mantinkpon ò, Abomey-Calavi",
      lignee: "Lignée Mantinkpon ò",
      officiant: "Togbé Mintoniu bo tozé",
      description: "Consécration des nouveaux enfants spirituels (Hounvi), purification rituelle et présentation communautaire.",
      visibilite: "Tous les adeptes",
      participants: 186,
      attending: false,
    },
    {
      id: "cer-2",
      nom: "Célébration de Yesoufifo",
      type: "Yesoufifo",
      date: "Vendredi suivant",
      heure: "16:00 - 22:00",
      lieu: "Siège Ouidah / Cotonou",
      lignee: "Lignée Mantinkpon ò",
      officiant: "Togbé Mintoniu bo tozé",
      description: "Grande fête traditionnelle de communion, libations et offrandes pour l'assemblée des fidèles.",
      visibilite: "Tous les adeptes",
      participants: 312,
      attending: true,
    },
    {
      id: "cer-3",
      nom: "Conseil des Dignitaires & Enseignement",
      type: "Enseignement",
      date: "Jeudi soir",
      heure: "20:00",
      lieu: "Temple Alafia & Direct Agora",
      lignee: "Lignée Mantinkpon ò",
      officiant: "Hounnon Ayikodji MONSIA",
      description: "Session d'enseignement et de coordination liturgique ouverte aux dignitaires rattachés.",
      visibilite: "Initié Hounnon+",
      participants: 64,
      attending: false,
    },
  ]);

  const handleToggleAttend = (id: string) => {
    if (!isLoggedIn) {
      onOpenLogin?.();
      return;
    }
    setCeremonies((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const next = !c.attending;
        showToast(next ? `Inscription confirmée pour « ${c.nom} ».` : "Inscription annulée.");
        return { ...c, attending: next, participants: c.participants + (next ? 1 : -1) };
      })
    );
  };

  const handleCreateCeremony = (e: React.FormEvent) => {
    e.preventDefault();
    const created: Ceremony = {
      id: `cer-${Date.now()}`,
      nom: newNom.trim(),
      type: newType,
      date: newDate.trim(),
      heure: newHeure.trim(),
      lieu: newLieu.trim(),
      lignee: "Communauté Thron",
      officiant: "Organisateur",
      description: newDesc.trim(),
      visibilite: "Tous les adeptes",
      participants: 1,
      attending: true,
    };
    setCeremonies((prev) => [created, ...prev]);
    setShowCreateModal(false);
    setNewNom("");
    setNewDate("");
    setNewLieu("");
    setNewDesc("");
    showToast(`Cérémonie « ${created.nom} » ajoutée à l'agenda.`);
  };

  const visibleCeremonies = ceremonies.filter((c) => {
    if (!isMemberOfLignee && c.visibilite !== "Tous les adeptes") return false;
    return filterType === "Tous" || c.type === filterType;
  });

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-5 font-sans">
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0A1628] text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-xl border border-blue-500/40 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* EN-TÊTE AGENDA */}
      <div className="bg-[#0A1628] rounded-2xl p-5 sm:p-6 text-white border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold">
            Agenda des Cérémonies &amp; Rituels
          </h2>
          <p className="text-xs text-slate-300 mt-1 max-w-md">
            Programmes des célébrations Atinkindoudou, Yesoufifo, rituels et enseignements des lignées.
          </p>
        </div>

        <button
          type="button"
          onClick={() => (isLoggedIn ? setShowCreateModal(true) : onOpenLogin?.())}
          className="px-4 py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Planifier une cérémonie
        </button>
      </div>

      {/* FILTRES */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {["Tous", "Atinkindoudou", "Yesoufifo", "Rituel", "Enseignement"].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
              filterType === t
                ? "bg-[#0A1628] text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* LISTE DES CÉRÉMONIES */}
      <div className="space-y-4">
        {visibleCeremonies.map((c) => (
          <div
            key={c.id}
            className="bg-white rounded-2xl p-5 border border-slate-200 shadow-subtle space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                  {c.type}
                </span>
                <span className="text-xs text-slate-500">
                  {c.visibilite}
                </span>
              </div>
              <span className="text-xs font-bold text-[#0A1628] flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" /> {c.date}
              </span>
            </div>

            <div>
              <h3 className="font-serif text-lg font-bold text-[#0A1628]">{c.nom}</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{c.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-blue-600" /> {c.heure}
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-blue-600" /> {c.lieu}
              </span>
              <span className="flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-blue-600" /> {c.participants} participant(s)
              </span>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                Officiant : <strong className="text-[#0A1628]">{c.officiant}</strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleAttend(c.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
                    c.attending
                      ? "bg-[#0A1628] text-white"
                      : "bg-slate-100 hover:bg-slate-200 text-[#0A1628]"
                  }`}
                >
                  {c.attending ? "Inscrit ✓" : "Je participe"}
                </button>
                {onJoinLive && (
                  <button
                    type="button"
                    onClick={onJoinLive}
                    className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5" /> Direct
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* MODALE CRÉATION CÉRÉMONIE */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form onSubmit={handleCreateCeremony} className="bg-white rounded-2xl p-6 max-w-md w-full border border-slate-200 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-serif font-bold text-base text-[#0A1628]">Planifier une cérémonie</h3>
              <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 text-slate-400 cursor-pointer" aria-label="Fermer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              type="text"
              value={newNom}
              onChange={(e) => setNewNom(e.target.value)}
              placeholder="Nom de la cérémonie"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              required
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as Ceremony["type"])}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
            >
              <option value="Atinkindoudou">Atinkindoudou</option>
              <option value="Yesoufifo">Yesoufifo</option>
              <option value="Rituel">Rituel</option>
              <option value="Enseignement">Enseignement</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                placeholder="Date (ex: Dimanche 12)"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
              <input
                type="text"
                value={newHeure}
                onChange={(e) => setNewHeure(e.target.value)}
                placeholder="Heure (ex: 10:00)"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>
            <input
              type="text"
              value={newLieu}
              onChange={(e) => setNewLieu(e.target.value)}
              placeholder="Lieu ou Temple"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              required
            />
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              rows={3}
              placeholder="Programme et détails..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              required
            />
            <button type="submit" className="w-full py-2.5 rounded-full bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer">
              Ajouter à l&apos;agenda
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
