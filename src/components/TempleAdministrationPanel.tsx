"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  Search,
  Filter,
  Users,
  CheckCircle2,
  Clock,
  X,
  Save,
  Trash2,
  GitBranch,
  Award,
  Wallet,
  KeyRound,
  AlertTriangle,
  RefreshCw,
  Lock,
  ArrowLeft,
} from "lucide-react";
import { MasterAdminDashboard } from "./MasterAdminDashboard";

interface AdminMember {
  id: string;
  niveau: number;
  nom: string;
  prenom: string;
  nomComplet: string;
  sexe: "homme" | "femme";
  email: string;
  telephone: string;
  role: string;
  affiliation: string;
  familyLinks: string[];
  gradeId: string;
  gradeNom: string;
  ligneeNom: string;
  templeNom: string;
  maitreId: string | null;
  statutValidation: string;
  photoUrl: string;
  responsibilities: string[];
  delegatedPermissions: string[];
  delegatedByHeadId: string | null;
  createdAt: string;
}

interface AdminHead {
  id: string;
  nomComplet: string;
  grade: string;
}

const TEMPLE_RESPONSIBILITIES = [
  "Président",
  "Secrétaire",
  "Trésorier",
  "Noukonto",
  "Singan",
  "Tassinon",
  "Conseiller",
  "Chargé de Communication",
] as const;

const FAMILY_LINK_OPTIONS = [
  { id: "Vi", label: "Vi (Enfant)" },
  { id: "Nonvi", label: "Nonvi (Frère / Sœur)" },
  { id: "Assi", label: "Assi (Épouse)" },
  { id: "To", label: "To (Père)" },
  { id: "Non", label: "Non (Mère)" },
  { id: "Atavi/Atagan", label: "Atavi / Atagan (Tante)" },
  { id: "Yonlon", label: "Yonlon (Allié / Proche)" },
] as const;

const DELEGATED_PERMISSIONS = [
  {
    id: "manage_page",
    label: "Administrer la Page du temple / lignée",
    desc: "Publier et modérer au nom de la page officielle",
  },
  {
    id: "manage_groups",
    label: "Administrer les Groupes",
    desc: "Créer et modérer les groupes de la communauté",
  },
  {
    id: "manage_shop",
    label: "Gérer la Boutique Thronhi",
    desc: "Créer et gérer les produits (ventes versées au Wallet du responsable)",
  },
  {
    id: "manage_nouyin",
    label: "Gérer les publications Nouyin",
    desc: "Publier MP3/MP4 dans la médiathèque (recettes versées au Wallet du responsable)",
  },
  {
    id: "manage_tontines",
    label: "Gérer & lancer les Tontines",
    desc: "Lancer des tontines et confirmer les paiements (fonds liés au Wallet du responsable)",
  },
  {
    id: "manage_cotisations",
    label: "Gérer Cotisations & Dons",
    desc: "Suivre cotisations et dons (encaissements versés au Wallet du responsable)",
  },
  {
    id: "manage_events",
    label: "Lancer Événements, Cérémonies & Annonces",
    desc: "Diffuser des annonces ciblées et programmer l'agenda / cérémonies",
  },
] as const;

const MALE_GRADE_OPTIONS = [
  { id: "aucun", label: "Aucun" },
  { id: "h_hounvi", label: "Hounvi" },
  { id: "h_atinkindouvi", label: "Atinkindouvi" },
  { id: "h_kpindjigan", label: "Kpindjigan" },
  { id: "h_hounnon_do_alidji", label: "Hounondalidji" },
  { id: "h_hounnon", label: "Hounnon" },
  { id: "h_hounnongan", label: "Hounnongan" },
  { id: "h_hounnongangan", label: "Hounnongangan" },
  { id: "h_hounnongan_daho", label: "Hounnongan daho" },
  { id: "h_togbe", label: "Togbé" },
  { id: "h_togbegan", label: "Togbégan" },
  { id: "h_togbegagangan", label: "Togbégangan" },
  { id: "h_togbegan_daho", label: "Togbegan daho" },
];

const FEMALE_GRADE_OPTIONS = [
  { id: "aucun", label: "Aucun" },
  { id: "f_hounvi", label: "Hounvi" },
  { id: "f_atinkindouvi", label: "Atinkindouvi" },
  { id: "f_hounonsi", label: "Hounnonsi" },
  { id: "f_tassinon", label: "Tassinon" },
  { id: "f_konfonon", label: "Confonon" },
  { id: "f_gbefa", label: "Gbéfa" },
];

const AFFILIATION_OPTIONS = ["Hounvi", "Assi", "Vidjidji", "Tete", "Fondateur"];

interface TempleAdministrationPanelProps {
  onNavigateToTree?: () => void;
}

export const TempleAdministrationPanel: React.FC<TempleAdministrationPanelProps> = ({
  onNavigateToTree,
}) => {
  const [members, setMembers] = useState<AdminMember[]>([]);
  const [heads, setHeads] = useState<AdminHead[]>([]);
  const [isMasterAdmin, setIsMasterAdmin] = useState(false);
  const [showMasterAdminView, setShowMasterAdminView] = useState(false);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Recherche et filtres sur la descendance
  const [searchQuery, setSearchQuery] = useState("");
  const [filterLevel, setFilterLevel] = useState("tous");
  const [filterGrade, setFilterGrade] = useState("tous");
  const [filterStatus, setFilterStatus] = useState("tous");
  const [filterResp, setFilterResp] = useState("tous");
  const [filterFamily, setFilterFamily] = useState("tous");
  const [showFilters, setShowFilters] = useState(false);

  // Membre sélectionné pour édition complète
  const [selected, setSelected] = useState<AdminMember | null>(null);
  const [editGradeId, setEditGradeId] = useState("aucun");
  const [editAffiliation, setEditAffiliation] = useState("Hounvi");
  const [editFamilyLinks, setEditFamilyLinks] = useState<string[]>([]);
  const [editMaitreId, setEditMaitreId] = useState("");
  const [editStatus, setEditStatus] = useState("valide");
  const [editResps, setEditResps] = useState<string[]>([]);
  const [editPerms, setEditPerms] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setErrorMsg(null);
    setForbidden(false);
    try {
      const res = await fetch("/api/administration", { cache: "no-store" });
      if (res.status === 403) {
        setForbidden(true);
        setLoading(false);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Impossible de charger les membres.");
      } else {
        setMembers(Array.isArray(data.members) ? data.members : []);
        setHeads(Array.isArray(data.heads) ? data.heads : []);
        setIsMasterAdmin(Boolean(data.isMasterAdmin));
      }
    } catch {
      setErrorMsg("Erreur réseau lors du chargement de l'administration.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const openMemberDetail = (m: AdminMember) => {
    setSelected(m);
    setEditGradeId(m.gradeId || "aucun");
    setEditAffiliation(m.affiliation || "Hounvi");
    setEditFamilyLinks(Array.isArray(m.familyLinks) ? [...m.familyLinks] : []);
    setEditMaitreId(m.maitreId || "");
    setEditStatus(m.statutValidation || "valide");
    setEditResps(Array.isArray(m.responsibilities) ? [...m.responsibilities] : []);
    setEditPerms(Array.isArray(m.delegatedPermissions) ? [...m.delegatedPermissions] : []);
    setConfirmRemove(false);
    setErrorMsg(null);
  };

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    if (list.includes(value)) {
      setter(list.filter((x) => x !== value));
    } else {
      setter([...list, value]);
    }
  };

  const handleSaveMember = async () => {
    if (!selected) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/administration", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_member",
          memberId: selected.id,
          gradeId: editGradeId,
          affiliation: editAffiliation,
          familyLinks: editFamilyLinks,
          maitreId: editMaitreId || null,
          statutValidation: editStatus,
          responsibilities: editResps,
          delegatedPermissions: editPerms,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Échec de l'enregistrement.");
      } else {
        setFeedback(data.message || "Membre mis à jour avec succès.");
        setSelected(null);
        await loadData();
      }
    } catch {
      setErrorMsg("Erreur réseau lors de la sauvegarde.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!selected) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/administration", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "remove_from_community",
          memberId: selected.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setErrorMsg(data.error || "Impossible de retirer ce membre.");
      } else {
        setFeedback(data.message || "Membre retiré de la communauté.");
        setSelected(null);
        await loadData();
      }
    } catch {
      setErrorMsg("Erreur réseau lors du retrait.");
    } finally {
      setSaving(false);
    }
  };

  const uniqueLevels = useMemo(() => {
    const s = new Set<number>();
    members.forEach((m) => s.add(m.niveau || 1));
    return Array.from(s).sort((a, b) => a - b);
  }, [members]);

  const uniqueGrades = useMemo(() => {
    const s = new Set<string>();
    members.forEach((m) => {
      if (m.gradeNom) s.add(m.gradeNom);
    });
    return Array.from(s).sort();
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (q) {
        const hay = `${m.nomComplet} ${m.email} ${m.telephone} ${m.gradeNom} ${m.templeNom} ${m.affiliation} ${m.familyLinks.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterLevel !== "tous" && String(m.niveau) !== filterLevel) return false;
      if (filterGrade !== "tous" && m.gradeNom !== filterGrade) return false;
      if (filterStatus !== "tous" && m.statutValidation !== filterStatus) return false;
      if (filterResp !== "tous" && !m.responsibilities.includes(filterResp)) return false;
      if (filterFamily !== "tous") {
        const matchesFamilyLink = m.familyLinks.includes(filterFamily);
        const matchesAffiliation = m.affiliation.toLowerCase() === filterFamily.toLowerCase();
        if (!matchesFamilyLink && !matchesAffiliation) return false;
      }
      return true;
    });
  }, [members, searchQuery, filterLevel, filterGrade, filterStatus, filterResp, filterFamily]);

  const activeFiltersCount = [filterLevel, filterGrade, filterStatus, filterResp, filterFamily].filter(
    (v) => v !== "tous"
  ).length;

  const stats = useMemo(() => {
    const pending = members.filter((m) => m.statutValidation === "en_attente").length;
    const delegated = members.filter((m) => m.delegatedPermissions.length > 0).length;
    const titled = members.filter((m) => m.responsibilities.length > 0).length;
    return { total: members.length, pending, delegated, titled };
  }, [members]);

  // VUE MASTER ADMIN SAAS (PROTÉGÉE PAR 2FA GOOGLE AUTHENTICATOR)
  if (showMasterAdminView && isMasterAdmin) {
    return (
      <div className="max-w-5xl mx-auto px-3 sm:px-6 space-y-4 pb-10">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0A1628] text-white rounded-2xl px-4 py-3 border border-slate-800">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-blue-400" />
            <span className="text-xs font-bold">
              Espace Master Admin SaaS (Protégé par 2FA Google Authenticator)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowMasterAdminView(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Retour à mon espace Temple
          </button>
        </div>
        <MasterAdminDashboard />
      </div>
    );
  }

  if (forbidden) {
    return (
      <div className="max-w-3xl mx-auto px-3 sm:px-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-[#0A1628] flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h3 className="font-serif text-lg font-bold text-[#0A1628]">
            Espace réservé aux responsables de Temple ou Lignée
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
            L&apos;administration des membres en dessous de votre tête, l&apos;attribution des responsabilités (Président, Secrétaire, Noukonto, Singan, Tassinon...) et la délégation des droits sont réservées aux comptes Têtes de temple ou de lignée.
          </p>
          {onNavigateToTree && (
            <button
              type="button"
              onClick={onNavigateToTree}
              className="px-5 py-2.5 rounded-xl bg-[#0A1628] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer"
            >
              Voir mon Arbre Généalogique
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 space-y-4 pb-10">
      {/* EN-TÊTE */}
      <div className="bg-[#0A1628] rounded-3xl p-5 sm:p-6 text-white border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </span>
            <div>
              <h2 className="font-serif text-lg sm:text-xl font-bold text-white">
                Administrations et droits
              </h2>
              <p className="text-xs text-blue-200">
                Membres situés en dessous de votre tête : grades, responsabilités, position d&apos;arbre et délégations.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isMasterAdmin && (
              <button
                type="button"
                onClick={() => setShowMasterAdminView(true)}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                title="Accéder à l'administration globale du SaaS (2FA Google Authenticator)"
              >
                <Lock className="w-3.5 h-3.5" /> Master Admin
              </button>
            )}
            {onNavigateToTree && (
              <button
                type="button"
                onClick={onNavigateToTree}
                className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <GitBranch className="w-3.5 h-3.5" /> Arbre tactile
              </button>
            )}
            <button
              type="button"
              onClick={loadData}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              title="Actualiser la liste"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="bg-white/10 rounded-2xl p-3 border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-blue-200 block">Sous ma tête</span>
            <strong className="text-lg font-bold text-white">{stats.total}</strong>
          </div>
          <div className="bg-white/10 rounded-2xl p-3 border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-blue-200 block">En attente</span>
            <strong className="text-lg font-bold text-white">{stats.pending}</strong>
          </div>
          <div className="bg-white/10 rounded-2xl p-3 border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-blue-200 block">Responsables</span>
            <strong className="text-lg font-bold text-white">{stats.titled}</strong>
          </div>
          <div className="bg-white/10 rounded-2xl p-3 border border-white/10">
            <span className="text-[10px] uppercase tracking-wider text-blue-200 block">Droits délégués</span>
            <strong className="text-lg font-bold text-white">{stats.delegated}</strong>
          </div>
        </div>
      </div>

      {/* BANDEAU RÈGLE FINANCIÈRE */}
      <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 flex items-start gap-3">
        <Wallet className="w-5 h-5 text-blue-700 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-[#0A1628] leading-relaxed">
          <strong>Sécurité financière garantie :</strong> lorsqu&apos;un membre reçoit un droit délégué (Tontines, Boutique Thronhi, Nouyin, Cotisations ou Dons), il peut créer et gérer les opérations, mais <strong>aucune somme ne transite par son wallet personnel</strong> : toutes les recettes sont versées exclusivement dans le <strong>Wallet du responsable de la tête</strong>.
        </p>
      </div>

      {feedback && (
        <div className="bg-blue-600 text-white rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && !selected && (
        <div className="bg-slate-900 text-white rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* RECHERCHE & FILTRES (NIVEAU, GRADE, RESPONSABILITÉ, FAMILLE, STATUT) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un membre par nom, grade, téléphone ou email..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628] focus:outline-none focus:border-blue-600"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer flex-shrink-0 ${
              showFilters || activeFiltersCount > 0
                ? "bg-[#0A1628] text-white border-[#0A1628]"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filtres{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ""}</span>
          </button>
        </div>

        {showFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Niveau arbre</label>
              <select
                value={filterLevel}
                onChange={(e) => setFilterLevel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
              >
                <option value="tous">Tous les niveaux</option>
                {uniqueLevels.map((lvl) => (
                  <option key={lvl} value={String(lvl)}>
                    Niveau {lvl} {lvl === 1 ? "(Directs)" : ""}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Grade</label>
              <select
                value={filterGrade}
                onChange={(e) => setFilterGrade(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
              >
                <option value="tous">Tous les grades</option>
                {uniqueGrades.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Responsabilité</label>
              <select
                value={filterResp}
                onChange={(e) => setFilterResp(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
              >
                <option value="tous">Toutes</option>
                {TEMPLE_RESPONSIBILITIES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Famille / Affiliation</label>
              <select
                value={filterFamily}
                onChange={(e) => setFilterFamily(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
              >
                <option value="tous">Tous les liens</option>
                {FAMILY_LINK_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
                <option value="Hounvi">Affiliation : Hounvi</option>
                <option value="Vidjidji">Affiliation : Vidjidji</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">Statut</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
              >
                <option value="tous">Tous les statuts</option>
                <option value="valide">Validé</option>
                <option value="en_attente">En attente</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* LISTE DES MEMBRES EN DESSOUS DE LA TÊTE */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Chargement des membres situés en dessous de votre tête...
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
          <Users className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-[#0A1628]">Aucun membre trouvé en dessous de votre tête</p>
          <p className="text-xs text-slate-500">
            Ajustez vos filtres ou invitez vos fidèles et sous-branches à s&apos;inscrire sous votre temple.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredMembers.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => openMemberDetail(m)}
              className="w-full text-left bg-white hover:bg-slate-50 rounded-2xl border border-slate-200 hover:border-blue-500/50 p-3.5 transition-all shadow-sm cursor-pointer flex items-start gap-3"
            >
              <img
                src={m.photoUrl}
                alt={m.nomComplet}
                className="w-12 h-12 rounded-full object-cover border border-slate-200 flex-shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-[#0A1628] truncate">{m.nomComplet}</h4>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                      Niv. {m.niveau}
                    </span>
                    {m.statutValidation === "en_attente" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 text-[10px] font-bold">
                        <Clock className="w-3 h-3" /> En attente
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
                        <CheckCircle2 className="w-3 h-3" /> Validé
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 truncate">
                  <strong>{m.gradeNom}</strong> • {m.affiliation}
                  {m.familyLinks.length > 0 ? ` (${m.familyLinks.join(", ")})` : ""}
                </p>
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {m.responsibilities.map((r) => (
                    <span
                      key={r}
                      className="px-2 py-0.5 rounded-full bg-[#0A1628] text-white text-[10px] font-semibold"
                    >
                      {r}
                    </span>
                  ))}
                  {m.delegatedPermissions.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-semibold">
                      <KeyRound className="w-2.5 h-2.5" /> {m.delegatedPermissions.length} droit(s)
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* MODALE DÉTAIL MEMBRE & GESTION DES DROITS */}
      {selected && (
        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white w-full max-w-2xl max-h-[92vh] rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
            {/* Header modale */}
            <div className="bg-[#0A1628] text-white px-5 py-4 flex items-center justify-between gap-3 flex-shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={selected.photoUrl}
                  alt={selected.nomComplet}
                  className="w-11 h-11 rounded-full object-cover border-2 border-blue-400 flex-shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="font-serif font-bold text-base truncate">
                    {selected.nomComplet}{" "}
                    <span className="text-[11px] font-sans font-semibold text-blue-300">
                      (Niveau {selected.niveau})
                    </span>
                  </h3>
                  <p className="text-[11px] text-blue-200 truncate">
                    {selected.email || selected.telephone || "Membre"} • {selected.templeNom}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white cursor-pointer flex-shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Contenu scrollable */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-5 flex-1">
              {errorMsg && (
                <div className="bg-slate-900 text-white rounded-xl px-3.5 py-2.5 text-xs font-semibold">
                  {errorMsg}
                </div>
              )}

              {/* 1. IDENTITÉ, GRADE, AFFILIATION & ARBRE */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-blue-600" />
                  Affiliation &amp; Position dans l&apos;arbre généalogique
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold text-[#0A1628] block mb-1">Grade spirituel</label>
                    <select
                      value={editGradeId}
                      onChange={(e) => setEditGradeId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
                    >
                      {(selected.sexe === "femme" ? FEMALE_GRADE_OPTIONS : MALE_GRADE_OPTIONS).map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#0A1628] block mb-1">Affiliation</label>
                    <select
                      value={editAffiliation}
                      onChange={(e) => setEditAffiliation(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
                    >
                      {AFFILIATION_OPTIONS.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#0A1628] block mb-1">Statut de validation</label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
                    >
                      <option value="valide">Validé dans la communauté</option>
                      <option value="en_attente">En attente de validation</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-[#0A1628] block mb-1">
                      Parrain / Tête directe (dans votre descendance)
                    </label>
                    <select
                      value={editMaitreId}
                      onChange={(e) => setEditMaitreId(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0A1628]"
                    >
                      <option value="">Conserver la position actuelle</option>
                      {heads
                        .filter((h) => h.id !== selected.id)
                        .map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.nomComplet} ({h.grade})
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* Liens de famille */}
                <div className="pt-1">
                  <label className="text-[11px] font-bold text-[#0A1628] block mb-1.5">Liens de famille</label>
                  <div className="flex flex-wrap gap-1.5">
                    {FAMILY_LINK_OPTIONS.map((fl) => {
                      const active = editFamilyLinks.includes(fl.id);
                      return (
                        <button
                          key={fl.id}
                          type="button"
                          onClick={() => toggleItem(editFamilyLinks, fl.id, setEditFamilyLinks)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                            active
                              ? "bg-blue-600 text-white border-blue-600"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {fl.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 2. RESPONSABILITÉS DANS LE TEMPLE */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-blue-600" />
                  Responsabilités au sein du temple / lignée
                </h4>
                <div className="flex flex-wrap gap-2">
                  {TEMPLE_RESPONSIBILITIES.map((resp) => {
                    const active = editResps.includes(resp);
                    return (
                      <button
                        key={resp}
                        type="button"
                        onClick={() => toggleItem(editResps, resp, setEditResps)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                          active
                            ? "bg-[#0A1628] text-white border-[#0A1628]"
                            : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        {active ? "✓ " : "+ "}
                        {resp}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. DROITS DÉLÉGUÉS */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                  Droits délégués (exécution pour le compte de la tête)
                </h4>
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 text-[11px] text-[#0A1628]">
                  Les recettes et fonds générés par ces droits arrivent <strong>uniquement dans votre Wallet de responsable</strong>, jamais sur le wallet personnel de {selected.prenom}.
                </div>
                <div className="space-y-2">
                  {DELEGATED_PERMISSIONS.map((perm) => {
                    const active = editPerms.includes(perm.id);
                    return (
                      <label
                        key={perm.id}
                        className={`flex items-start gap-3 p-3 rounded-2xl border cursor-pointer transition-all ${
                          active
                            ? "bg-blue-50/70 border-blue-500"
                            : "bg-white border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={active}
                          onChange={() => toggleItem(editPerms, perm.id, setEditPerms)}
                          className="mt-0.5 accent-blue-600 w-4 h-4 flex-shrink-0"
                        />
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-[#0A1628] block">{perm.label}</span>
                          <span className="text-[11px] text-slate-500 block">{perm.desc}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* 4. RETIRER DE LA COMMUNAUTÉ */}
              <div className="pt-3 border-t border-slate-200">
                {!confirmRemove ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#0A1628] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Retirer ce membre de ma communauté
                  </button>
                ) : (
                  <div className="bg-slate-100 border border-slate-300 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-start gap-2 text-xs text-[#0A1628]">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      <span>
                        Confirmer le retrait de <strong>{selected.nomComplet}</strong> ? Il sera détaché de votre temple/lignée et tous ses droits délégués seront immédiatement révoqués.
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleRemoveMember}
                        className="px-3.5 py-2 rounded-xl bg-[#0A1628] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                      >
                        Confirmer le retrait
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemove(false)}
                        className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer actions */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2.5 flex-shrink-0">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveMember}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? "Enregistrement..." : "Enregistrer les modifications"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
