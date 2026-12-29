"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronUp,
  ChevronDown,
  MapPin,
  ShieldCheck,
  Users,
  Crown,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  SpiritualNode,
  ARBRE_MANTINKPON,
  NOEUD_FONDATEUR,
} from "@/lib/data";

interface GenealogyUserContext {
  nom: string;
  prenom: string;
  grade?: string;
  lignee?: string;
  temple?: string;
  photoUrl?: string;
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

function buildFullRootTree(): SpiritualNode {
  return {
    ...NOEUD_FONDATEUR,
    children: [ARBRE_MANTINKPON],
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
  const targetNom = (user.nom || "").trim().toLowerCase();
  const targetPrenom = (user.prenom || "").trim().toLowerCase();

  const walk = (node: SpiritualNode): SpiritualNode | null => {
    const nNom = node.nom.toLowerCase();
    const nPrenom = node.prenom.toLowerCase();
    const nFull = node.nomComplet.toLowerCase();

    if (
      (targetNom && nNom.includes(targetNom)) ||
      (targetNom && nFull.includes(targetNom)) ||
      (targetPrenom && targetNom && nFull.includes(`${targetPrenom} ${targetNom}`))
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
  const rootTree = useMemo(() => buildFullRootTree(), []);

  // Déterminer le nœud de départ : le responsable du compte connecté (ou Mantinkpon ò par défaut)
  const initialUserNodeId = useMemo(() => {
    const matched = findNodeForUser(rootTree, currentUser);
    return matched ? matched.id : ARBRE_MANTINKPON.id;
  }, [rootTree, currentUser]);

  const [activeNodeId, setActiveNodeId] = useState<string>(initialUserNodeId);

  useEffect(() => {
    setActiveNodeId(initialUserNodeId);
  }, [initialUserNodeId]);

  const location = useMemo(() => {
    return (
      findNodeById(rootTree, activeNodeId) ||
      findNodeById(rootTree, ARBRE_MANTINKPON.id) || {
        node: ARBRE_MANTINKPON,
        parent: NOEUD_FONDATEUR,
        grandParent: null,
        path: [NOEUD_FONDATEUR, ARBRE_MANTINKPON],
      }
    );
  }, [rootTree, activeNodeId]);

  const activeNode = location.node;
  const parrainDirect = location.parent;
  const arriereParrain = location.grandParent;
  const subBranches = activeNode.children || [];

  const handleActivateNode = (target: SpiritualNode) => {
    setActiveNodeId(target.id);
    if (onSelectMember) onSelectMember(target);
  };

  const resolvedActivePhoto =
    activeNode.id === initialUserNodeId && currentUserPhoto
      ? currentUserPhoto
      : activeNode.photoUrl;

  return (
    <div className="w-full max-w-4xl mx-auto px-3 sm:px-6 py-4 space-y-6">
      {/* FIL D'ARIANE HIÉRARCHIQUE TACTILE */}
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

        {activeNode.id !== initialUserNodeId && (
          <button
            type="button"
            onClick={() => setActiveNodeId(initialUserNodeId)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Revenir sur ma fiche
          </button>
        )}
      </div>

      {/* ZONE SUPÉRIEURE TACTILE : ARRIÈRE-PARRAIN (GAUCHE) & PARRAIN DIRECT (DROITE) */}
      <div className="relative bg-[#0A1628] text-white rounded-3xl p-5 sm:p-7 shadow-xl border border-white/10 overflow-hidden">
        <div className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-blue-600/15 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-blue-500/10 blur-2xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-3 items-center gap-3">
          {/* HAUT GAUCHE : ARRIÈRE-PARRAIN */}
          <div className="flex flex-col items-center text-center">
            {arriereParrain ? (
              <button
                type="button"
                onClick={() => handleActivateNode(arriereParrain)}
                className="flex flex-col items-center group transition-transform active:scale-95 cursor-pointer"
                title={`Cliquer pour centrer sur ${arriereParrain.nomComplet}`}
              >
                <div className="relative">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-blue-400 p-0.5 overflow-hidden shadow-lg group-hover:border-white transition-colors">
                    <img
                      src={arriereParrain.photoUrl}
                      alt={arriereParrain.nomComplet}
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <span className="absolute -bottom-1 -right-1 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center shadow">
                    <ChevronUp className="w-4 h-4" />
                  </span>
                </div>
                <span className="mt-2 text-[10px] font-extrabold uppercase tracking-wider text-blue-300">
                  Arrière-Parrain
                </span>
                <span className="text-xs font-bold text-white line-clamp-2 max-w-[130px] leading-tight mt-0.5 group-hover:text-blue-200">
                  {arriereParrain.nomComplet}
                </span>
                <span className="text-[10px] text-slate-400">{arriereParrain.grade}</span>
              </button>
            ) : (
              <div className="flex flex-col items-center opacity-50">
                <div className="w-14 h-14 rounded-full border border-dashed border-slate-500 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-slate-400" />
                </div>
                <span className="mt-2 text-[10px] uppercase font-bold text-slate-400">
                  Sommet atteint
                </span>
              </div>
            )}
          </div>

          {/* CENTRE : COURANT & LIGNÉE */}
          <div className="text-center space-y-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-200 border border-blue-400/30 text-[10px] font-bold uppercase tracking-wider">
              Thron Kpéto Déka Alafia
            </span>
            <h2 className="text-sm sm:text-xl font-black text-white leading-tight">
              Lignée Mantinkpon ò
            </h2>
            <p className="text-[11px] text-slate-300">
              Cliquez sur une photo pour monter ou descendre dans l&apos;arbre
            </p>
          </div>

          {/* HAUT DROITE : PARRAIN DIRECT */}
          <div className="flex flex-col items-center text-center">
            {parrainDirect ? (
              <button
                type="button"
                onClick={() => handleActivateNode(parrainDirect)}
                className="flex flex-col items-center group transition-transform active:scale-95 cursor-pointer"
                title={`Cliquer pour centrer sur ${parrainDirect.nomComplet}`}
              >
                <div className="relative">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 border-blue-400 p-0.5 overflow-hidden shadow-lg group-hover:border-white transition-colors">
                    <img
                      src={parrainDirect.photoUrl}
                      alt={parrainDirect.nomComplet}
                      className="w-full h-full object-cover rounded-full"
                    />
                  </div>
                  <span className="absolute -bottom-1 -left-1 w-6 h-6 bg-blue-600 text-white rounded-full flex items-center justify-center shadow">
                    <ChevronUp className="w-4 h-4" />
                  </span>
                </div>
                <span className="mt-2 text-[10px] font-extrabold uppercase tracking-wider text-blue-300">
                  Parrain Direct
                </span>
                <span className="text-xs font-bold text-white line-clamp-2 max-w-[130px] leading-tight mt-0.5 group-hover:text-blue-200">
                  {parrainDirect.nomComplet}
                </span>
                <span className="text-[10px] text-slate-400">{parrainDirect.grade}</span>
              </button>
            ) : (
              <div className="flex flex-col items-center opacity-50">
                <div className="w-14 h-14 rounded-full border border-dashed border-slate-500 flex items-center justify-center">
                  <Crown className="w-5 h-5 text-slate-400" />
                </div>
                <span className="mt-2 text-[10px] uppercase font-bold text-slate-400">
                  Fondateur
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PHOTO ACTIVE AU CENTRE (GRAND FORMAT) */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-200">
        <div className="flex flex-col items-center text-center">
          <div className="relative w-52 h-52 sm:w-64 sm:h-64 rounded-3xl overflow-hidden shadow-2xl border-4 border-blue-600 p-1 bg-[#0A1628]">
            <img
              src={resolvedActivePhoto}
              alt={activeNode.nomComplet}
              className="w-full h-full object-cover rounded-2xl"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent rounded-2xl" />
            <div className="absolute bottom-3 left-3 right-3 text-white text-center">
              <span className="inline-block px-3 py-0.5 mb-1 text-[11px] font-extrabold uppercase tracking-wider rounded-full bg-blue-600 text-white shadow">
                {activeNode.grade}
              </span>
              <h3 className="font-bold text-base sm:text-xl leading-tight drop-shadow">
                {activeNode.nomComplet}
              </h3>
              {activeNode.titreSpirituel && (
                <p className="text-[11px] text-blue-200 font-medium line-clamp-2 mt-0.5">
                  {activeNode.titreSpirituel}
                </p>
              )}
            </div>
          </div>

          {/* Informations du Temple & Localisation */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-700">
            {activeNode.temple && (
              <span className="inline-flex items-center gap-1.5 bg-slate-100 px-3.5 py-1.5 rounded-full font-semibold">
                <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0" />
                {activeNode.temple}
              </span>
            )}
            {activeNode.localisation && (
              <span className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-900 px-3.5 py-1.5 rounded-full font-semibold">
                <MapPin className="w-4 h-4 text-blue-600 flex-shrink-0" />
                {activeNode.localisation}
              </span>
            )}
          </div>

          {/* Compteurs réels */}
          <div className="mt-5 pt-5 border-t border-slate-100 w-full max-w-md grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-lg font-black text-[#0A1628] block">{activeNode.assiCount}</span>
              <span className="text-[11px] font-bold text-slate-500">Assi</span>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-lg font-black text-[#0A1628] block">{activeNode.vidjidjiCount}</span>
              <span className="text-[11px] font-bold text-slate-500">Vidjidji</span>
            </div>
            <div className="p-3 rounded-2xl bg-blue-50 border border-blue-200">
              <span className="text-lg font-black text-blue-700 block">{subBranches.length}</span>
              <span className="text-[11px] font-bold text-blue-800">Sous-branches</span>
            </div>
          </div>
        </div>
      </div>

      {/* SOUS-BRANCHES DIRECTES EN DESSOUS (PHOTOS TACTILES POUR DESCENDRE) */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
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

        {subBranches.length === 0 ? (
          <div className="p-8 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center space-y-1.5">
            <Sparkles className="w-6 h-6 text-slate-400 mx-auto" />
            <p className="text-sm font-bold text-[#0A1628]">
              Aucune sous-branche enregistrée en dessous pour le moment
            </p>
            <p className="text-xs text-slate-500">
              Les nouveaux Hounnon et adeptes inscrits sous ce temple apparaîtront ici automatiquement.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subBranches.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => handleActivateNode(child)}
                className="text-left p-4 rounded-2xl border border-slate-200 hover:border-blue-600 bg-slate-50 hover:bg-blue-50/40 transition-all group flex items-center gap-3.5 cursor-pointer shadow-sm hover:shadow-md active:scale-[0.98]"
              >
                <div className="relative flex-shrink-0">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-blue-500 shadow">
                    <img
                      src={child.photoUrl}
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
        )}
      </div>
    </div>
  );
};
