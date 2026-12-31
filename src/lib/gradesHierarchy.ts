/**
 * Hiérarchie officielle des grades THRON HOUNTO (source unique de vérité)
 * Règles validées :
 * - Ordre Hommes : Hounvi (1) < Atinkindouvi (2) < Kpindjigan (3) < Hounondalidji (4)
 *                  < Hounnon (5) < Hounnongan (6) < Hounnongangan (7) < Hounnongan daho (8)
 *                  < Togbé (9) < Togbégan (10) < Togbégangan (11) < Togbegan daho (12)
 * - Seuil Temple : rang >= 5 (à partir de Hounnon)
 * - Cumul hiérarchique : un Hounnongan est aussi un Hounnon ; un Hounnongangan est aussi Hounnongan et Hounnon.
 * - Tout grade sous une tête est d'abord Hounvi (fidèle) de cette tête et de ses parrains.
 * - Les épouses (Assi / Hounnonsi / Hounnongansi...) sont strictement rattachées à leur mari direct uniquement.
 */

export interface GradeDefinition {
  id: string;
  label: string;
  rank: number;
  canHaveTemple: boolean;
}

export const MALE_GRADES_ORDERED: GradeDefinition[] = [
  { id: "h_hounvi", label: "Hounvi", rank: 1, canHaveTemple: false },
  { id: "h_atinkindouvi", label: "Atinkindouvi", rank: 2, canHaveTemple: false },
  { id: "h_kpindjigan", label: "Kpindjigan", rank: 3, canHaveTemple: false },
  { id: "h_hounnon_do_alidji", label: "Hounondalidji", rank: 4, canHaveTemple: false },
  { id: "h_hounnon", label: "Hounnon", rank: 5, canHaveTemple: true },
  { id: "h_hounnongan", label: "Hounnongan", rank: 6, canHaveTemple: true },
  { id: "h_hounnongangan", label: "Hounnongangan", rank: 7, canHaveTemple: true },
  { id: "h_hounnongan_daho", label: "Hounnongan daho", rank: 8, canHaveTemple: true },
  { id: "h_togbe", label: "Togbé", rank: 9, canHaveTemple: true },
  { id: "h_togbegan", label: "Togbégan", rank: 10, canHaveTemple: true },
  { id: "h_togbegagangan", label: "Togbégangan", rank: 11, canHaveTemple: true },
  { id: "h_togbegan_daho", label: "Togbegan daho", rank: 12, canHaveTemple: true },
];

export const NONE_GRADE: GradeDefinition = {
  id: "aucun",
  label: "Aucun",
  rank: 0,
  canHaveTemple: false,
};

export const FEMALE_GRADES_ORDERED: GradeDefinition[] = [
  NONE_GRADE,
  { id: "f_hounvi", label: "Hounvi", rank: 1, canHaveTemple: false },
  { id: "f_atinkindouvi", label: "Atinkindouvi", rank: 2, canHaveTemple: false },
  { id: "f_tassinon", label: "Tassinon", rank: 3, canHaveTemple: false },
  { id: "f_konfonon", label: "Confonon", rank: 4, canHaveTemple: false },
  { id: "f_gbefa", label: "Gbéfa", rank: 5, canHaveTemple: false },
];

export const FAMILY_LINKS = [
  { id: "Vi", label: "Vi (Enfant)" },
  { id: "Nonvi", label: "Nonvi (Frère / Sœur)" },
  { id: "Assi", label: "Assi (Épouse)" },
  { id: "To", label: "To (Père)" },
  { id: "Non", label: "Non (Mère)" },
  { id: "Atavi/Atagan", label: "Atavi / Atagan (Tante)" },
  { id: "Yonlon", label: "Yonlon (Allié / Proche)" },
];

function normalizeText(s: string): string {
  return (s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Retourne le rang numérique d'un grade masculin (1..12) à partir de son ID ou de son libellé.
 */
export function getMaleGradeRank(gradeOrId: string): number {
  const n = normalizeText(gradeOrId);
  if (!n) return 1;
  if (n.includes("togbegan daho") || n.includes("togbegan_daho")) return 12;
  if (n.includes("togbegangan") || n.includes("togbegagangan")) return 11;
  if (n.includes("togbegan")) return 10;
  if (n.includes("togbe")) return 9;
  if (n.includes("hounnongan daho") || n.includes("hounnongan_daho")) return 8;
  if (n.includes("hounnongangan")) return 7;
  if (n.includes("hounnongan") || n.includes("honnongan")) return 6;
  if (n.includes("hounondalidji") || n.includes("hounnon_do_alidji") || n.includes("alidji")) return 4;
  if (n.includes("hounnonsi") || n.includes("hounonsi") || n.includes("assi")) return 0; // Épouse
  if (n.includes("hounnon")) return 5;
  if (n.includes("kpindjigan")) return 3;
  if (n.includes("atinkindouvi")) return 2;
  return 1;
}

/**
 * Filtre les grades masculins sélectionnables sous une tête donnée :
 * si la tête est de grade Hounnon (rang 5), on ne peut choisir qu'un grade <= rang 5.
 */
export function getAllowedMaleGradesUnderHead(headGradeOrId?: string | null): GradeDefinition[] {
  const headRank = headGradeOrId ? getMaleGradeRank(headGradeOrId) : 9;
  const maxRank = Math.max(1, Math.min(9, headRank || 9));
  return [NONE_GRADE, ...MALE_GRADES_ORDERED.filter((g) => g.rank <= maxRank)];
}

/**
 * Détermine si un nœud est une épouse (Assi / Hounnonsi / Hounnongansi...)
 */
export function isSpouseNode(node: { grade?: string; affiliation?: string }): boolean {
  const g = normalizeText(node.grade || "");
  const a = normalizeText(node.affiliation || "");
  return (
    a === "assi" ||
    g.includes("hounnonsi") ||
    g.includes("hounonsi") ||
    g.includes("hounnongansi") ||
    g.includes("togbesi")
  );
}

/**
 * Libellé d'épouse adapté au grade du mari / de la tête
 */
export function getSpouseTitleForHead(headGrade?: string): string {
  const g = normalizeText(headGrade || "");
  if (g.includes("togb")) return "Togbési";
  if (g.includes("hounnongangan")) return "Hounnongangansi";
  if (g.includes("hounnongan")) return "Hounnongansi";
  if (g.includes("hounnon")) return "Hounnonsi";
  return "Assi";
}
