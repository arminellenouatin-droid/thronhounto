"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Flame, Sparkles, Plus, MapPin, Clock, Trash2, CheckCircle2, Users } from "lucide-react";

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
];

interface AgendaEventItem {
  id: string;
  creatorNom: string;
  ligneeNom: string;
  templeNom?: string;
  scope: "personnel" | "communaute";
  eventType: "rendez_vous" | "ceremonie" | "evenement" | "yesoufifo" | "rituel";
  titre: string;
  description: string;
  eventDate: string;
  eventTime: string;
  location: string;
  targetGrades: string[];
  isOwner: boolean;
}

interface AgendaEventsPanelProps {
  section: "agenda" | "ceremonies" | "yesoufifo";
}

export const AgendaEventsPanel: React.FC<AgendaEventsPanelProps> = ({ section }) => {
  const [events, setEvents] = useState<AgendaEventItem[]>([]);
  const [members, setMembers] = useState<{ id: string; nomComplet: string; grade: string }[]>([]);
  const [isHead, setIsHead] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [scope, setScope] = useState<"personnel" | "communaute">("personnel");
  const [eventType, setEventType] = useState<AgendaEventItem["eventType"]>(
    section === "ceremonies" ? "ceremonie" : section === "yesoufifo" ? "yesoufifo" : "rendez_vous"
  );
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [eventTime, setEventTime] = useState("09:00");
  const [location, setLocation] = useState("");
  const [selectedGrades, setSelectedGrades] = useState<string[]>(["TOUS"]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setEventType(
      section === "ceremonies" ? "ceremonie" : section === "yesoufifo" ? "yesoufifo" : "rendez_vous"
    );
  }, [section]);

  const loadEvents = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/agenda", { cache: "no-store", credentials: "include" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setEvents(Array.isArray(data.events) ? data.events : []);
        setMembers(Array.isArray(data.members) ? data.members : []);
        setIsHead(Boolean(data.isHead));
        if (data.isHead && (section === "ceremonies" || section === "yesoufifo")) {
          setScope("communaute");
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, [section]);

  const visibleEvents = events.filter((ev) => {
    if (section === "ceremonies") return ev.eventType === "ceremonie";
    if (section === "yesoufifo") return ev.eventType === "yesoufifo" || ev.eventType === "rituel";
    return true; // L'Agenda affiche TOUT (personnel + rendez-vous + cérémonies + événements + yesoufifo)
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titre.trim() || !eventDate) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/agenda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: isHead ? scope : "personnel",
          eventType,
          titre: titre.trim(),
          description: description.trim(),
          eventDate,
          eventTime,
          location: location.trim(),
          targetGrades: scope === "communaute" ? selectedGrades : [],
          targetUserIds: scope === "communaute" ? selectedUserIds : [],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setNotice(data?.error || "Impossible d'enregistrer cet événement.");
        return;
      }
      setTitre("");
      setDescription("");
      setLocation("");
      setShowForm(false);
      setNotice(data.message || "Enregistré avec succès !");
      await loadEvents();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Supprimer cet événement de l'agenda ?")) return;
    const res = await fetch(`/api/agenda?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setEvents((prev) => prev.filter((x) => x.id !== id));
    }
  };

  const headerConfig =
    section === "ceremonies"
      ? {
          badge: "Cérémonies & Cultes",
          title: "Cérémonies de la Communauté",
          desc: "Toutes les cérémonies programmées par votre temple ou lignée (également synchronisées dans votre Agenda).",
          icon: Flame,
          addLabel: "Programmer une cérémonie",
        }
      : section === "yesoufifo"
      ? {
          badge: "Calendrier Sacré",
          title: "Yesoufifo & Rituels",
          desc: "Dates d'Atinkindoudou, Yesoufifo et rituels de votre communauté.",
          icon: Sparkles,
          addLabel: "Ajouter un Yesoufifo / Rituel",
        }
      : {
          badge: "Agenda Personnel & Communautaire",
          title: "Mon Agenda THRON HOUNTO",
          desc: "Consultez les rendez-vous et cérémonies diffusés par votre tête ou lignée et ajoutez vos propres rendez-vous personnels.",
          icon: Calendar,
          addLabel: "Nouveau rendez-vous",
        };

  const HeaderIcon = headerConfig.icon;

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-5">
      <div className="bg-[#0A1628] text-white rounded-3xl p-5 sm:p-6 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-blue-400 block">
            {headerConfig.badge}
          </span>
          <h2 className="font-serif text-xl sm:text-2xl font-bold flex items-center gap-2 mt-0.5">
            <HeaderIcon className="w-5 h-5 text-blue-400" /> {headerConfig.title}
          </h2>
          <p className="text-xs text-slate-300 mt-0.5">{headerConfig.desc}</p>
        </div>

        {(section === "agenda" || isHead) && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{headerConfig.addLabel}</span>
          </button>
        )}
      </div>

      {notice && (
        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-xs font-bold text-blue-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-3.5 text-xs">
          {isHead && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScope("communaute")}
                className={`py-2 px-3 rounded-xl font-bold border cursor-pointer ${
                  scope === "communaute"
                    ? "bg-[#0A1628] text-white border-[#0A1628]"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                Diffuser aux membres (Temple / Lignée)
              </button>
              <button
                type="button"
                onClick={() => setScope("personnel")}
                className={`py-2 px-3 rounded-xl font-bold border cursor-pointer ${
                  scope === "personnel"
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                Mon agenda personnel uniquement
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Type *</label>
              <select
                value={eventType}
                onChange={(e) => setEventType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
              >
                <option value="rendez_vous">Rendez-vous</option>
                <option value="ceremonie">Cérémonie (apparaît dans Agenda + Cérémonies)</option>
                <option value="evenement">Événement communautaire</option>
                <option value="yesoufifo">Yesoufifo</option>
                <option value="rituel">Rituel / Atinkindoudou</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Titre *</label>
              <input
                type="text"
                required
                value={titre}
                onChange={(e) => setTitre(e.target.value)}
                placeholder="Ex : Grande Cérémonie Alafia / Rendez-vous..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Heure</label>
              <input
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block font-bold text-slate-700 mb-1">Lieu</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Temple, Abomey..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Détails / Consignes</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tenue, programme, consignes..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
            />
          </div>

          {isHead && scope === "communaute" && (
            <div className="space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <label className="block font-bold text-[#0A1628] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-blue-600" /> Personnes / Grades concernés
              </label>
              <div className="flex flex-wrap gap-1.5">
                {GRADE_TARGET_OPTIONS.map((g) => {
                  const active = selectedGrades.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        setSelectedGrades((prev) => {
                          if (g === "TOUS") return ["TOUS"];
                          const w = prev.filter((x) => x !== "TOUS");
                          const next = w.includes(g) ? w.filter((x) => x !== g) : [...w, g];
                          return next.length === 0 ? ["TOUS"] : next;
                        })
                      }
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border cursor-pointer ${
                        active
                          ? "bg-[#0A1628] text-white border-[#0A1628]"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {g === "TOUS" ? "Toute la communauté" : g}
                    </button>
                  );
                })}
              </div>

              {members.length > 0 && (
                <div className="max-h-28 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1">
                  {members.map((m) => (
                    <label key={m.id} className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.includes(m.id)}
                        onChange={() =>
                          setSelectedUserIds((prev) =>
                            prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id]
                          )
                        }
                        className="accent-blue-600"
                      />
                      <span className="truncate">{m.nomComplet}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
            >
              {submitting ? "Enregistrement..." : "Enregistrer et diffuser"}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
          Chargement du calendrier...
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
          Aucun événement programmé pour le moment.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {visibleEvents.map((ev) => (
            <div key={ev.id} className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    ev.eventType === "ceremonie"
                      ? "bg-[#0A1628] text-white"
                      : ev.scope === "personnel"
                      ? "bg-slate-100 text-slate-700"
                      : "bg-blue-100 text-blue-800"
                  }`}>
                    {ev.eventType === "ceremonie"
                      ? "Cérémonie"
                      : ev.eventType === "yesoufifo"
                      ? "Yesoufifo"
                      : ev.eventType === "rituel"
                      ? "Rituel"
                      : ev.scope === "personnel"
                      ? "Personnel"
                      : "Communauté"}
                  </span>
                  {ev.isOwner && (
                    <button
                      type="button"
                      onClick={() => handleDelete(ev.id)}
                      className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      title="Supprimer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <h4 className="font-bold text-sm text-[#0A1628]">{ev.titre}</h4>
                <p className="text-[11px] text-slate-500">Par {ev.creatorNom}</p>
                {ev.description && <p className="text-xs text-slate-600 leading-relaxed">{ev.description}</p>}
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-[#0A1628]">
                  <Calendar className="w-3.5 h-3.5 text-blue-600" /> {ev.eventDate}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-blue-600" /> {ev.eventTime}
                </span>
                {ev.location && (
                  <span className="inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 text-blue-600" /> {ev.location}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
