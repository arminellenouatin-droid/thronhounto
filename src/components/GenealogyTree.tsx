"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronUp,
  ChevronDown,
  MapPin,
  ShieldCheck,
  Users,
  Crown,
  RotateCcw,
  Sparkles,
  UserPlus,
  CheckCircle2,
  XCircle,
  Clock,
  X,
} from "lucide-react";
import {
  SpiritualNode,
  ARBRE_MANTINKPON,
  NOEUD_FONDATEUR,
  GRADES_HOMMES,
  GRADES_FEMMES,
} from "@/lib/data";
import { resolveUserPhoto } from "@/lib/avatar";
import {
  FAMILY_LINKS,
  FEMALE_GRADES_ORDERED,
  getAllowedMaleGradesUnderHead,
  getMaleGradeRank,
  getSpouseTitleForHead,
  isSpouseNode,
  MALE_GRADES_ORDERED,
} from "@/lib/gradesHierarchy";

interface GenealogyUserContext {
  id?: string;
  role?: string;
  nom: string;
  prenom: string;
  grade?: string;
  lignee?: string;
  temple?: string;
  photoUrl?: string;
}

interface PendingRequestItem {
  id: string;
  nom: string;
  prenom: string;
  sexe: "homme" | "femme";
  grade: string;
  affiliation: string;
  temple: string;
  photoUrl: string;
  createdAt?: string;
}

interface GenealogyTreeProps {
  onSelectMember?: (node: SpiritualNode) => void;
  currentUser?: GenealogyUserContext | null;
  currentUserPhoto?: string;
  onUpdatePhoto?: (newPhoto: string) => void;
}

interface NodeLocation {
  node: SpiritualNode;
  parent: SpiritualNode | null;
  grandParent: SpiritualNode | null;
  path: SpiritualNode[];
}

function buildFallbackRootTree(): SpiritualNode {
  return {
    ...NOEUD_FONDATEUR,
    photoUrl: resolveUserPhoto(NOEUD_FONDATEUR.photoUrl, "homme"),
    children: [ARBRE_MANTINKPON],
  };
}

function buildTreeFromDbRows(rows: any[]): SpiritualNode {
  if (!rows || rows.length === 0) return buildFallbackRootTree();

  const nodeMap = new Map<string, SpiritualNode>();
  for (const r of rows) {
    nodeMap.set(r.id, {
      id: r.id,
      nom: r.nom || "",
      prenom: r.prenom || "",
      nomComplet: r.nomComplet || `${r.prenom || ""} ${r.nom || ""}`.trim(),
      titreSpirituel: `${r.grade || "Membre"} • ${r.temple || "Lignée Mantinkpon ò"}`,
      grade: r.grade || "Membre",
      sexe: r.sexe === "femme" ? "femme" : "homme",
      affiliation: (r.affiliation as SpiritualNode["affiliation"]) || "Hounvi",
      photoUrl: resolveUserPhoto(r.photoUrl, r.sexe),
      temple: r.temple || undefined,
      localisation: r.localisation || "Bénin",
      assiCount: 0,
      vidjidjiCount: 0,
      hounviCount: 0,
      children: [],
    });
  }

  const topLevelNodes: SpiritualNode[] = [];
  for (const r of rows) {
    const node = nodeMap.get(r.id)!;
    const parentId = r.maitreId || r.pereDirectId;
    if (parentId && parentId !== r.id && nodeMap.has(parentId)) {
      const parent = nodeMap.get(parentId)!;
      parent.children = parent.children || [];
      parent.children.push(node);
    } else {
      topLevelNodes.push(node);
    }
  }

  return {
    ...NOEUD_FONDATEUR,
    photoUrl: resolveUserPhoto(null, "homme"),
    children: topLevelNodes.length > 0 ? topLevelNodes : [ARBRE_MANTINKPON],
  };
}

function findNodeById(
  root: SpiritualNode,
  targetId: string,
  parent: SpiritualNode | null = null,
  grandParent: SpiritualNode | null = null,
  path: SpiritualNode[] = []
): NodeLocation | null {
  const nextPath = [...path, root];
  if (root.id === targetId) {
    return { node: root, parent, grandParent, path: nextPath };
  }
  for (const child of root.children || []) {
    const found = findNodeById(child, targetId, root, parent, nextPath);
    if (found) return found;
  }
  return null;
}

function findNodeForUser(
  root: SpiritualNode,
  user: GenealogyUserContext | null | undefined
): SpiritualNode | null {
  if (!user) return null;
  const targetId = user.id ? String(user.id) : "";
  const targetNom = (user.nom || "").trim().toLowerCase();
  const targetPrenom = (user.prenom || "").trim().toLowerCase();

  const walk = (node: SpiritualNode): SpiritualNode | null => {
    if (targetId && node.id === targetId) return node;
    const nNom = node.nom.toLowerCase();
    const nFull = node.nomComplet.toLowerCase();
    if (
      (targetNom && nNom === targetNom && (!targetPrenom || nFull.includes(targetPrenom))) ||
      (targetNom && targetPrenom && nFull.includes(targetNom) && nFull.includes(targetPrenom))
    ) {
      return node;
    }
    for (const child of node.children || []) {
      const res = walk(child);
      if (res) return res;
    }
    return null;
  };

  return walk(root);
}

export const GenealogyTree: React.FC<GenealogyTreeProps> = ({
  onSelectMember,
  currentUser,
  currentUserPhoto,
}) => {
  const [rootTree, setRootTree] = useState<SpiritualNode>(() => buildFallbackRootTree());
  const [treeLoadedFromDb, setTreeLoadedFromDb] = useState(false);
  const [pendingRequests, setPendingRequests] = useState<PendingRequestItem[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modale création d'une sous-branche par la tête connectée
  const [createBranchOpen, setCreateBranchOpen] = useState(false);
  const [bNom, setBNom] = useState("");
  const [bPrenom, setBPrenom] = useState("");
  const [bSexe, setBSexe] = useState<"homme" | "femme">("homme");
  const [bGradeId, setBGradeId] = useState("h_hounvi");
  const [bFamilyLinks, setBFamilyLinks] = useState<string[]>([]);
  const [bEmail, setBEmail] = useState("");
  const [bPhone, setBPhone] = useState("+229 ");
  const [bPassword, setBPassword] = useState("");
  const [bTempleNom, setBTempleNom] = useState("");
  const [bPays, setBPays] = useState("Bénin");
  const [bDepartement, setBDepartement] = useState("Zou");
  const [bCommune, setBCommune] = useState("Abomey");
  const [bArrondissement, setBArrondissement] = useState("");
  const [bQuartier, setBQuartier] = useState("");
  const [bLienLocalisation, setBLienLocalisation] = useState("");
  const [isSubmittingBranch, setIsSubmittingBranch] = useState(false);
  const [branchError, setBranchError] = useState("");
  const [requestAffOpen, setRequestAffOpen] = useState(false);
  const [reqPosition, setReqPosition] = useState<string>("Vidjidji");
  const [reqGradeId, setReqGradeId] = useState<string>("h_atinkindouvi");
  const [isSubmittingAff, setIsSubmittingAff] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const loadLiveGenealogy = useCallback(async () => {
    try {
      const res = await fetch("/api/genealogy", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.nodes) && data.nodes.length > 0) {
        setRootTree(buildTreeFromDbRows(data.nodes));
        setTreeLoadedFromDb(true);
      }
      if (data?.success && Array.isArray(data.pendingRequests)) {
        setPendingRequests(data.pendingRequests);
      }
    } catch {
      // Conserve l'arbre de secours si hors-ligne
    } finally {
      setTreeLoadedFromDb(true);
    }
  }, []);

  useEffect(() => {
    loadLiveGenealogy();
    // Actualisation douce toutes les 2 min uniquement si l'onglet est visible (économie quota Neon gratuit)
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        loadLiveGenealogy();
      }
    }, 120000);
    return () => clearInterval(interval);
  }, [loadLiveGenealogy, currentUser?.id, currentUserPhoto]);

  const initialUserNodeId = useMemo(() => {
    const matched = findNodeForUser(rootTree, currentUser);
    if (matched) return matched.id;
    return rootTree.children?.[0]?.id || rootTree.id;
  }, [rootTree, currentUser]);

  const [activeNodeId, setActiveNodeId] = useState<string>(initialUserNodeId);
  const lastUserIdRef = useRef<string | null>(null);
  const [selectedTitleGroup, setSelectedTitleGroup] = useState<string | null>(null);
  const titleCarouselRef = useRef<HTMLDivElement | null>(null);
  const carouselPausedRef = useRef<boolean>(false);

  useEffect(() => {
    const currentKey = `${currentUser?.id || "guest"}:${initialUserNodeId}`;
    // Ne réinitialiser la photo active que lors du chargement initial ou d'un changement de compte
    if (lastUserIdRef.current !== currentKey && (!activeNodeId || lastUserIdRef.current === null || !lastUserIdRef.current.startsWith(`${currentUser?.id || "guest"}:`))) {
      lastUserIdRef.current = currentKey;
      setActiveNodeId(initialUserNodeId);
      setSelectedTitleGroup(null);
    }
  }, [initialUserNodeId, currentUser?.id, activeNodeId]);

  // Défilement automatique fluide du carrousel des titres sous la photo principale
  useEffect(() => {
    const timer = setInterval(() => {
      const el = titleCarouselRef.current;
      if (!el || carouselPausedRef.current) return;
      if (el.scrollWidth <= el.clientWidth + 4) return;
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 2) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        el.scrollLeft += 1.5;
      }
    }, 35);
    return () => clearInterval(timer);
  }, [activeNodeId]);

  const location = useMemo(() => {
    return (
      findNodeById(rootTree, activeNodeId) ||
      findNodeById(rootTree, initialUserNodeId) || {
        node: rootTree,
        parent: null,
        grandParent: null,
        path: [rootTree],
      }
    );
  }, [rootTree, activeNodeId, initialUserNodeId]);

  const activeNode = location.node;
  const parrainDirect = location.parent;
  const arriereParrain = location.grandParent;
  const subBranches = activeNode.children || [];

  const isHeadOfBranch =
    currentUser?.role === "lineage_admin" || currentUser?.role === "master_admin";

  const handleActivateNode = (target: SpiritualNode) => {
    setActiveNodeId(target.id);
    if (onSelectMember) onSelectMember(target);
  };

  const resolvedActivePhoto =
    activeNode.id === initialUserNodeId && currentUserPhoto
      ? resolveUserPhoto(currentUserPhoto, activeNode.sexe)
      : resolveUserPhoto(activeNode.photoUrl, activeNode.sexe);

  // Tête parente pour la création d'une sous-branche :
  // - Pour un responsable de temple (ex. Hounnongan Gbédossou), toujours directement sous son propre compte/temple
  // - Pour master_admin, sous le nœud actif dans l'arbre (ou lui-même)
  const branchParentName =
    currentUser?.role === "master_admin" && activeNode
      ? activeNode.nomComplet
      : `${currentUser?.prenom || ""} ${currentUser?.nom || ""}`.trim() || activeNode.nomComplet;
  const branchParentGrade =
    currentUser?.role === "master_admin" && activeNode
      ? activeNode.grade
      : currentUser?.grade || activeNode.grade || "Hounnon";
  const branchParentTemple =
    currentUser?.role === "master_admin" && activeNode
      ? activeNode.temple || currentUser?.temple || "Temple de la Lignée"
      : currentUser?.temple || activeNode.temple || "Temple de la Lignée";

  const allowedBranchGrades = useMemo(() => {
    if (bSexe === "femme") return FEMALE_GRADES_ORDERED;
    return getAllowedMaleGradesUnderHead(branchParentGrade);
  }, [bSexe, branchParentGrade]);

  const isSelectedBranchGradeTempleEligible = useMemo(() => {
    if (bSexe === "femme") return false;
    const found = allowedBranchGrades.find((g) => g.id === bGradeId);
    return found ? getMaleGradeRank(found.id) >= 5 : false;
  }, [bSexe, bGradeId, allowedBranchGrades]);

  useEffect(() => {
    if (allowedBranchGrades.length > 0 && !allowedBranchGrades.some((g) => g.id === bGradeId)) {
      setBGradeId(allowedBranchGrades[0].id);
    }
  }, [allowedBranchGrades, bGradeId]);

  const handleCreateSubBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBranchError("");
    setIsSubmittingBranch(true);
    try {
      const res = await fetch("/api/genealogy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parentNodeId: currentUser?.role === "master_admin" ? activeNode.id : currentUser?.id,
          nom: bNom,
          prenom: bPrenom,
          sexe: bSexe,
          gradeId: bGradeId,
          familyLinks: bFamilyLinks,
          email: bEmail,
          telephone: bPhone,
          password: bPassword,
          templeNom: isSelectedBranchGradeTempleEligible ? bTempleNom : "",
          pays: bPays,
          departement: bDepartement,
          commune: bCommune,
          arrondissement: bArrondissement,
          quartier: bQuartier,
          lienLocalisation: bLienLocalisation,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setBranchError(data.error || "Impossible de créer la sous-branche.");
        return;
      }
      setCreateBranchOpen(false);
      setBNom("");
      setBPrenom("");
      setBFamilyLinks([]);
      setBEmail("");
      setBPhone("+229 ");
      setBPassword("");
      setBTempleNom("");
      setBArrondissement("");
      setBQuartier("");
      setBLienLocalisation("");
      showToast(data.message || "Sous-branche créée avec succès !");
      await loadLiveGenealogy();
    } catch {
      setBranchError("Erreur réseau lors de la création.");
    } finally {
      setIsSubmittingBranch(false);
    }
  };

  const handleValidateRequest = async (userId: string, action: "approve" | "reject") => {
    try {
      const res = await fetch("/api/genealogy", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, action }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Action impossible.");
        return;
      }
      showToast(data.message || "Statut mis à jour.");
      await loadLiveGenealogy();
    } catch {
      showToast("Erreur réseau lors de la validation.");
    }
  };

  const gradesForSexe = bSexe === "femme" ? GRADES_FEMMES : GRADES_HOMMES;

  if (!treeLoadedFromDb) {
    return (
      <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-12 text-center text-xs text-slate-500">
        Chargement de l&apos;arbre généalogique en direct...
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-6">
      {toastMsg && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#0A1628] text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-xl border border-blue-500/40 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* DEMANDES D'INSCRIPTION EN ATTENTE DE VALIDATION PAR LA TÊTE */}
      {isHeadOfBranch && pendingRequests.length > 0 && (
        <section className="bg-blue-50 border border-blue-200 rounded-3xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#0A1628] flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" />
              Demandes d&apos;affiliation en attente de votre validation ({pendingRequests.length})
            </h3>
            <span className="text-[11px] font-semibold text-blue-700">
              Validation requise par la tête
            </span>
          </div>

          <div className="space-y-2.5">
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="bg-white rounded-2xl p-3.5 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={req.photoUrl}
                    alt={`${req.prenom} ${req.nom}`}
                    className="w-11 h-11 rounded-full object-cover border border-blue-500 flex-shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0A1628] truncate">
                      {req.prenom} {req.nom}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {req.grade} ({req.affiliation}) • {req.temple}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => handleValidateRequest(req.id, "approve")}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Valider
                  </button>
                  <button
                    type="button"
                    onClick={() => handleValidateRequest(req.id, "reject")}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Refuser
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* FIL D'ARIANE HIÉRARCHIQUE TACTILE + BOUTON CRÉER UNE SOUS-BRANCHE */}
      <div className="bg-white rounded-2xl px-4 py-3 border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Crown className="w-4 h-4 text-blue-600 flex-shrink-0" />
          {location.path.map((stepNode, idx) => {
            const isCurrent = stepNode.id === activeNode.id;
            return (
              <React.Fragment key={stepNode.id}>
                {idx > 0 && <span className="text-slate-400">›</span>}
                <button
                  type="button"
                  onClick={() => handleActivateNode(stepNode)}
                  className={`px-2 py-0.5 rounded-lg transition-colors cursor-pointer ${
                    isCurrent
                      ? "bg-[#0A1628] text-white font-bold"
                      : "text-slate-600 hover:bg-slate-100 font-medium"
                  }`}
                >
                  {stepNode.nomComplet}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {activeNode.id !== initialUserNodeId && (
            <button
              type="button"
              onClick={() => setActiveNodeId(initialUserNodeId)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0A1628] text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Ma fiche
            </button>
          )}
          {currentUser && currentUser.id !== activeNode.id && (
            <button
              type="button"
              onClick={() => setRequestAffOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0A1628] hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              <Users className="w-3.5 h-3.5 text-blue-400" /> M&apos;inscrire sous cette tête
            </button>
          )}
          {isHeadOfBranch && (
            <button
              type="button"
              onClick={() => setCreateBranchOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" /> Créer une sous-branche
            </button>
          )}
        </div>
      </div>

      {/* ZONE SUPÉRIEURE TACTILE : ARRIÈRE-PARRAIN (GAUCHE) & PARRAIN DIRECT (DROITE) */}
      <div className="relative bg-[#0A1628] text-white rounded-3xl p-4 sm:p-7 shadow-xl border border-white/10 overflow-hidden">
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-blue-600/15 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-blue-500/10 blur-2xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-3 items-center gap-2 sm:gap-3">
          {/* HAUT GAUCHE : ARRIÈRE-PARRAIN */}
          <div className="flex flex-col items-center text-center min-w-0">
            {arriereParrain ? (
              <button
                key={`gp-${arriereParrain.id}`}
                type="button"
                onClick={() => handleActivateNode(arriereParrain)}
                className="flex flex-col items-center group transition-transform active:scale-95 cursor-pointer max-w-full"
                title={`Cliquer pour centrer sur ${arriereParrain.nomComplet}`}
              >
                <div className="relative">
                  <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-full border-2 border-blue-400 p-0.5 overflow-hidden shadow-lg group-hover:border-white transition-colors bg-[#0A1628]">
                    <img
                      src={resolveUserPhoto(arriereParrain.photoUrl, arriereParrain.sexe)}
                      alt={arriereParrain.nomComplet}
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 sm:w-6 sm:h-6 bg-blue-600 text-white rounded-full flex items-center justify-center shadow">
                    <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </span>
                </div>
                <span className="mt-2 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-blue-300 truncate max-w-full">
                  Arrière-Parrain
                </span>
                <span translate="no" className="text-[11px] sm:text-xs font-bold text-white line-clamp-2 max-w-[100px] sm:max-w-[130px] leading-tight mt-0.5 group-hover:text-blue-200">
                  {arriereParrain.nomComplet}
                </span>
                <span translate="no" className="text-[9px] sm:text-[10px] text-slate-400 truncate max-w-[100px] sm:max-w-[130px]">{arriereParrain.grade}</span>
              </button>
            ) : (
              <div className="flex flex-col items-center opacity-50">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border border-dashed border-slate-500 flex items-center justify-center">
                  <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                </div>
                <span className="mt-2 text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">
                  Sommet atteint
                </span>
              </div>
            )}
          </div>

          {/* CENTRE : COURANT & LIGNÉE */}
          <div className="text-center space-y-1 min-w-0 px-1">
            <span className="inline-block px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 text-[9px] sm:text-[10px] font-bold uppercase tracking-wider max-w-full truncate">
              Thron Kpéto Déka Alafia
            </span>
            <h2 className="text-xs sm:text-xl font-black text-white leading-tight break-words">
              Lignée Mantinkpon ò
            </h2>
            <p className="text-[10px] sm:text-[11px] text-slate-300 hidden sm:block">
              Cliquez sur une photo pour monter ou descendre dans l&apos;arbre
            </p>
          </div>

          {/* HAUT DROITE : PARRAIN DIRECT */}
          <div className="flex flex-col items-center text-center min-w-0">
            {parrainDirect ? (
              <button
                key={`p-${parrainDirect.id}`}
                type="button"
                onClick={() => handleActivateNode(parrainDirect)}
                className="flex flex-col items-center group transition-transform active:scale-95 cursor-pointer max-w-full"
                title={`Cliquer pour centrer sur ${parrainDirect.nomComplet}`}
              >
                <div className="relative">
                  <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-full border-2 border-blue-400 p-0.5 overflow-hidden shadow-lg group-hover:border-white transition-colors bg-[#0A1628]">
                    <img
                      src={resolveUserPhoto(parrainDirect.photoUrl, parrainDirect.sexe)}
                      alt={parrainDirect.nomComplet}
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <span className="absolute -bottom-1 -left-1 w-5 h-5 sm:w-6 sm:h-6 bg-blue-600 text-white rounded-full flex items-center justify-center shadow">
                    <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </span>
                </div>
                <span className="mt-2 text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-blue-300 truncate max-w-full">
                  Parrain Direct
                </span>
                <span translate="no" className="text-[11px] sm:text-xs font-bold text-white line-clamp-2 max-w-[100px] sm:max-w-[130px] leading-tight mt-0.5 group-hover:text-blue-200">
                  {parrainDirect.nomComplet}
                </span>
                <span translate="no" className="text-[9px] sm:text-[10px] text-slate-400 truncate max-w-[100px] sm:max-w-[130px]">{parrainDirect.grade}</span>
              </button>
            ) : (
              <div className="flex flex-col items-center opacity-50">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border border-dashed border-slate-500 flex items-center justify-center">
                  <Crown className="w-4 h-4 sm:w-5 sm:h-5 text-slate-400" />
                </div>
                <span className="mt-2 text-[9px] sm:text-[10px] uppercase font-bold text-slate-400">
                  Fondateur
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PHOTO ACTIVE AU CENTRE (GRAND FORMAT ÉPURÉ — UNIQUEMENT LE TITRE EN BAS DE LA PHOTO) */}
      <div className="bg-white rounded-3xl p-5 sm:p-7 shadow-sm border border-slate-200 space-y-5">
        <div className="flex flex-col items-center text-center">
          <button
            key={`active-node-${activeNode.id}`}
            type="button"
            onClick={() => setSelectedTitleGroup(null)}
            className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-3xl overflow-hidden shadow-2xl border-4 border-blue-600 p-1 bg-[#0A1628] cursor-pointer active:scale-[0.98] transition-transform"
            title={activeNode.nomComplet}
          >
            <img
              src={resolvedActivePhoto}
              alt={activeNode.nomComplet}
              className="w-full h-full object-cover rounded-2xl"
            />
            <div className="absolute inset-x-1 bottom-1 h-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent rounded-b-2xl pointer-events-none" />
            <div className="absolute bottom-3 left-3 right-3 text-white text-center pointer-events-none">
              <h3 translate="no" className="font-bold text-base sm:text-xl leading-tight drop-shadow truncate">
                {activeNode.nomComplet}
              </h3>
            </div>
          </button>

          {/* CARROUSEL AUTOMATIQUE DES TITRES CUMULATIFS & NOMBRES DES BRANCHES EN DESSOUS */}
          {(() => {
            const allDescendants: SpiritualNode[] = [];
            const walk = (n: SpiritualNode) => {
              for (const child of n.children || []) {
                allDescendants.push(child);
                walk(child);
              }
            };
            walk(activeNode);

            const titleGroups: { title: string; count: number; nodes: SpiritualNode[] }[] = [];

            // 1. Tout grade inscrit sous une tête est avant tout « Hounvi » (fidèle) de cette tête et de ses parrains
            if (allDescendants.length > 0) {
              titleGroups.push({
                title: allDescendants.length > 1 ? "Hounvi (Fidèles)" : "Hounvi (Fidèle)",
                count: allDescendants.length,
                nodes: allDescendants,
              });
            }

            // 2. Épouses (Hounnonsi / Hounnongansi / Togbési / Assi) : UNIQUEMENT les épouses DIRECTES de cette tête (jamais remontées aux parrains!)
            const directSpouses = (activeNode.children || []).filter((c) => isSpouseNode(c));
            if (directSpouses.length > 0) {
              const spouseTitle = getSpouseTitleForHead(activeNode.grade);
              titleGroups.push({
                title: spouseTitle,
                count: directSpouses.length,
                nodes: directSpouses,
              });
            }

            // 3. Grades masculins cumulatifs (Hounnon = Hounnon + Hounnongan + Hounnongangan + ... ; Hounnongan = Hounnongan + Hounnongangan + ...)
            const nonSpouseDescendants = allDescendants.filter((d) => !isSpouseNode(d));
            const maleTempleTiers = MALE_GRADES_ORDERED.filter((g) => g.rank >= 5);
            for (const tier of maleTempleTiers) {
              const matching = nonSpouseDescendants.filter(
                (d) => d.sexe !== "femme" && getMaleGradeRank(d.grade) >= tier.rank
              );
              if (matching.length > 0) {
                titleGroups.push({
                  title: matching.length > 1 ? `${tier.label}s` : tier.label,
                  count: matching.length,
                  nodes: matching,
                });
              }
            }

            // 4. Grades inférieurs (< Hounnon : Atinkindouvi, Kpindjigan, Hounondalidji) et grades féminins (Tassinon, Confonon, Gbéfa)
            const otherMap = new Map<string, SpiritualNode[]>();
            for (const d of nonSpouseDescendants) {
              if (d.sexe === "femme" || getMaleGradeRank(d.grade) < 5) {
                const lbl = (d.grade || "").trim();
                if (lbl && lbl.toLowerCase() !== "hounvi") {
                  const arr = otherMap.get(lbl) || [];
                  arr.push(d);
                  otherMap.set(lbl, arr);
                }
              }
            }
            otherMap.forEach((nodes, title) => {
              titleGroups.push({ title, count: nodes.length, nodes });
            });

            const activeGroup = selectedTitleGroup
              ? titleGroups.find((g) => g.title === selectedTitleGroup) || null
              : null;

            return (
              <div className="w-full mt-5 space-y-4">
                {titleGroups.length > 0 ? (
                  <div
                    ref={titleCarouselRef}
                    onMouseEnter={() => {
                      carouselPausedRef.current = true;
                    }}
                    onMouseLeave={() => {
                      carouselPausedRef.current = false;
                    }}
                    onTouchStart={() => {
                      carouselPausedRef.current = true;
                    }}
                    onTouchEnd={() => {
                      carouselPausedRef.current = false;
                    }}
                    className="flex items-center gap-2.5 overflow-x-auto pb-2 no-scrollbar"
                  >
                    {titleGroups.map((grp) => {
                      const isSelected = selectedTitleGroup === grp.title;
                      return (
                        <button
                          key={grp.title}
                          type="button"
                          onClick={() =>
                            setSelectedTitleGroup((prev) => (prev === grp.title ? null : grp.title))
                          }
                          className={`flex-shrink-0 min-w-[132px] px-4 py-3 rounded-2xl border transition-all cursor-pointer text-center active:scale-95 ${
                            isSelected
                              ? "bg-[#0A1628] text-white border-blue-500 shadow-md"
                              : "bg-slate-50 hover:bg-blue-50/70 text-[#0A1628] border-slate-200 hover:border-blue-400"
                          }`}
                        >
                          <span
                            className={`text-xl font-black block leading-none ${
                              isSelected ? "text-blue-400" : "text-blue-600"
                            }`}
                          >
                            {grp.count}
                          </span>
                          <span
                            className={`text-xs font-bold block mt-1 truncate ${
                              isSelected ? "text-white" : "text-slate-700"
                            }`}
                          >
                            {grp.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}

                {/* DÉTAIL TACTILE DU TITRE SÉLECTIONNÉ DANS LE CARROUSEL */}
                {activeGroup && (
                  <div className="text-left p-4 rounded-2xl bg-slate-50 border border-blue-200 space-y-3 animate-in fade-in duration-150">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs sm:text-sm font-extrabold text-[#0A1628]">
                        Détail : {activeGroup.count} {activeGroup.title}
                      </h4>
                      <button
                        type="button"
                        onClick={() => setSelectedTitleGroup(null)}
                        className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Fermer le détail
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {activeGroup.nodes.map((member) => (
                        <button
                          key={member.id}
                          type="button"
                          onClick={() => {
                            setSelectedTitleGroup(null);
                            handleActivateNode(member);
                          }}
                          className="p-2.5 rounded-2xl bg-white border border-slate-200 hover:border-blue-600 flex items-center gap-2.5 text-left transition-all cursor-pointer active:scale-95 shadow-sm"
                        >
                          <img
                            src={resolveUserPhoto(member.photoUrl, member.sexe)}
                            alt={member.nomComplet}
                            className="w-11 h-11 rounded-xl object-cover border border-blue-500 flex-shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0A1628] truncate">{member.nomComplet}</p>
                            <p className="text-[10px] text-blue-600 font-semibold truncate">{member.grade}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      </div>

      {/* SOUS-BRANCHES DIRECTES EN DESSOUS (MASQUÉ S'IL N'Y A AUCUNE BRANCHE SOUS CE MEMBRE) */}
      {subBranches.length > 0 && (
        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-blue-600">
                Descendance Spirituelle Directe
              </span>
              <h3 className="text-base sm:text-lg font-bold text-[#0A1628] flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                Branches en dessous de {activeNode.nomComplet} ({subBranches.length})
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subBranches.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => handleActivateNode(child)}
                className="text-left p-4 rounded-2xl border border-slate-200 hover:border-blue-600 bg-slate-50 hover:bg-blue-50/40 transition-all group flex items-center gap-3.5 cursor-pointer shadow-sm hover:shadow-md active:scale-[0.98]"
              >
                <div className="relative flex-shrink-0">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-blue-500 shadow bg-[#0A1628]">
                    <img
                      src={resolveUserPhoto(child.photoUrl, child.sexe)}
                      alt={child.nomComplet}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  </div>
                  <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shadow">
                    <ChevronDown className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-[#0A1628] text-white text-[10px] font-bold mb-1">
                    {child.grade}
                  </span>
                  <h4 className="font-bold text-sm text-[#0A1628] group-hover:text-blue-700 leading-tight truncate">
                    {child.nomComplet}
                  </h4>
                  {child.temple && (
                    <p className="text-[11px] text-slate-600 truncate mt-0.5">{child.temple}</p>
                  )}
                  <p className="text-[10px] font-semibold text-blue-600 mt-1">
                    Cliquer pour ouvrir cette branche →
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* MODALE CRÉATION D'UNE SOUS-BRANCHE DIRECTEMENT SOUS LA TÊTE DU TEMPLE */}
      {createBranchOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateSubBranch}
            className="bg-white rounded-3xl max-w-lg w-full p-5 sm:p-6 border border-slate-200 shadow-2xl space-y-4 my-8"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 block">
                  Rattachement Direct • Sous-Branche
                </span>
                <h3 className="font-bold text-base text-[#0A1628] leading-snug">
                  Créer une sous-branche sous {branchParentName}
                </h3>
                <p className="text-[11px] text-slate-600 mt-0.5 truncate">
                  {branchParentGrade} • {branchParentTemple}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateBranchOpen(false)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 cursor-pointer flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-blue-50/80 border border-blue-200 text-[11px] text-[#0A1628]">
              Ce nouveau compte sera créé, validé et rattaché <strong>directement sous {branchParentName}</strong> ({branchParentTemple}).
            </div>

            {branchError && (
              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-semibold">
                {branchError}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nom</label>
                <input
                  type="text"
                  value={bNom}
                  onChange={(e) => setBNom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Prénom</label>
                <input
                  type="text"
                  value={bPrenom}
                  onChange={(e) => setBPrenom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Genre</label>
                <select
                  value={bSexe}
                  onChange={(e) => {
                    const nextSexe = e.target.value === "femme" ? "femme" : "homme";
                    setBSexe(nextSexe);
                    setBGradeId(nextSexe === "femme" ? "f_hounvi" : "h_hounvi");
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <option value="homme">Homme</option>
                  <option value="femme">Femme</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Grade {bSexe === "homme" ? `(max : ${branchParentGrade})` : ""}
                </label>
                <select
                  value={bGradeId}
                  onChange={(e) => setBGradeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                >
                  {allowedBranchGrades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-xs space-y-1.5">
              <label className="block font-semibold text-slate-700">Lien de famille (optionnel)</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {FAMILY_LINKS.map((link) => {
                  const checked = bFamilyLinks.includes(link.id);
                  return (
                    <label
                      key={link.id}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border cursor-pointer text-[11px] ${
                        checked
                          ? "border-blue-600 bg-blue-50 text-[#0A1628] font-bold"
                          : "border-slate-200 bg-white text-slate-600"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setBFamilyLinks((prev) =>
                            prev.includes(link.id) ? prev.filter((x) => x !== link.id) : [...prev, link.id]
                          )
                        }
                        className="accent-blue-600 w-3.5 h-3.5"
                      />
                      <span className="truncate">{link.id}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email de connexion</label>
                <input
                  type="email"
                  value={bEmail}
                  onChange={(e) => setBEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Téléphone</label>
                <input
                  type="tel"
                  value={bPhone}
                  onChange={(e) => setBPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  required
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-slate-700 mb-1">
                Mot de passe initial (min. 8 caractères)
              </label>
              <input
                type="password"
                value={bPassword}
                onChange={(e) => setBPassword(e.target.value)}
                minLength={8}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                required
              />
            </div>

            {isSelectedBranchGradeTempleEligible && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <p className="font-bold text-[#0A1628]">Temple de cette nouvelle branche (grade Hounnon+)</p>
                <input
                  type="text"
                  value={bTempleNom}
                  onChange={(e) => setBTempleNom(e.target.value)}
                  placeholder="Nom du temple (ex: Temple de ...)"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200"
                />
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={bPays}
                    onChange={(e) => setBPays(e.target.value)}
                    placeholder="Pays"
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                  />
                  <input
                    type="text"
                    value={bDepartement}
                    onChange={(e) => setBDepartement(e.target.value)}
                    placeholder="Département"
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                  />
                  <input
                    type="text"
                    value={bCommune}
                    onChange={(e) => setBCommune(e.target.value)}
                    placeholder="Commune"
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                  />
                  <input
                    type="text"
                    value={bArrondissement}
                    onChange={(e) => setBArrondissement(e.target.value)}
                    placeholder="Arrondissement"
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                  />
                  <input
                    type="text"
                    value={bQuartier}
                    onChange={(e) => setBQuartier(e.target.value)}
                    placeholder="Quartier"
                    className="col-span-2 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                  />
                </div>
                <input
                  type="url"
                  value={bLienLocalisation}
                  onChange={(e) => setBLienLocalisation(e.target.value)}
                  placeholder="Lien de localisation Google Maps"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmittingBranch}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {isSubmittingBranch ? "Création en cours..." : `Créer et valider sous ${branchParentName}`}
            </button>
          </form>
        </div>
      )}

      {/* MODALE DEMANDE D'AFFILIATION DEPUIS UN COMPTE EXISTANT (VISITEUR / MEMBRE -> TÊTE) */}
      {requestAffOpen && (() => {
        const gLower = (activeNode.grade || "").toLowerCase();
        const spouseLabel = gLower.includes("togb")
          ? "Togbési (Épouse de Togbé)"
          : gLower.includes("hounnongangan")
          ? "Hounnongangansi (Épouse de Hounnongangan)"
          : gLower.includes("hounnongan")
          ? "Hounnongansi (Épouse de Hounnongan)"
          : gLower.includes("hounnon")
          ? "Hounnonsi (Épouse de Hounnon)"
          : "Assi (Épouse)";

        const handleSubmitAffiliation = async (e: React.FormEvent) => {
          e.preventDefault();
          setIsSubmittingAff(true);
          try {
            const res = await fetch("/api/genealogy", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "request_affiliation",
                targetHeadId: activeNode.id,
                position: reqPosition,
                gradeId: reqGradeId,
              }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data?.success) {
              showToast(data?.error || "Impossible d'envoyer la demande.");
              return;
            }
            setRequestAffOpen(false);
            showToast(data.message || "Demande envoyée pour validation par la tête.");
          } catch {
            showToast("Erreur réseau lors de l'envoi.");
          } finally {
            setIsSubmittingAff(false);
          }
        };

        return (
          <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitAffiliation}
              className="bg-white rounded-3xl p-6 max-w-md w-full border border-slate-200 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="font-bold text-sm text-[#0A1628]">
                    M&apos;inscrire sous {activeNode.nomComplet}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Validation officielle requise par {activeNode.nomComplet}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRequestAffOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2">
                <label className="block font-bold text-[#0A1628]">Votre position sous cette tête</label>
                <select
                  value={reqPosition}
                  onChange={(e) => {
                    const pos = e.target.value;
                    setReqPosition(pos);
                    if (pos === "Assi") setReqGradeId("f_hounonsi");
                    else if (pos === "Kpindjigan") setReqGradeId("h_kpindjigan");
                    else if (pos === "Hounnon") setReqGradeId("h_hounnon");
                    else if (pos === "Hounnongan") setReqGradeId("h_hounnongan");
                    else setReqGradeId("h_atinkindouvi");
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 font-semibold"
                >
                  <option value="Hounvi">Fidèle (Hounvi)</option>
                  <option value="Assi">{spouseLabel}</option>
                  <option value="Vidjidji">Enfant / Fils / Fille (Vi / Vidjidji)</option>
                  <option value="Kpindjigan">Kpindjigan</option>
                  <option value="Hounnon">Hounnon (habilité à avoir un temple)</option>
                  <option value="Hounnongan">Hounnongan (habilité à avoir un temple)</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-slate-700 leading-relaxed">
                Votre demande sera transmise directement à <strong>{activeNode.nomComplet}</strong>. Votre position deviendra officielle sur l&apos;arbre dès sa validation.
              </div>

              <button
                type="submit"
                disabled={isSubmittingAff}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                {isSubmittingAff ? "Envoi en cours..." : "Envoyer ma demande d'inscription"}
              </button>
            </form>
          </div>
        );
      })()}
    </div>
  );
};
