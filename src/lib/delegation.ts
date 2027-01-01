import { isDatabaseConfigured, queryNeon } from "@/lib/db";
import { isValidUuid, SessionUser } from "@/lib/auth";

export const TEMPLE_RESPONSIBILITIES = [
  "Président",
  "Secrétaire",
  "Trésorier",
  "Noukonto",
  "Singan",
  "Tassinon",
  "Conseiller",
  "Chargé de Communication",
] as const;

export const DELEGATED_PERMISSIONS = [
  {
    id: "manage_page",
    label: "Administrer la Page du temple / lignée",
    desc: "Publier et modérer au nom de la page officielle",
  },
  {
    id: "manage_groups",
    label: "Administrer les Groupes",
    desc: "Créer et gérer les groupes de la communauté",
  },
  {
    id: "manage_shop",
    label: "Gérer la Boutique Thronhi",
    desc: "Créer et gérer les produits (recettes versées au Wallet du responsable)",
  },
  {
    id: "manage_nouyin",
    label: "Gérer les publications Nouyin",
    desc: "Publier audios/vidéos dans la médiathèque (recettes versées au Wallet du responsable)",
  },
  {
    id: "manage_tontines",
    label: "Gérer & lancer les Tontines",
    desc: "Créer des tontines et confirmer les paiements (fonds rattachés au Wallet du responsable)",
  },
  {
    id: "manage_cotisations",
    label: "Gérer Cotisations & Dons",
    desc: "Suivre les cotisations et dons (encaissements versés au Wallet du responsable)",
  },
  {
    id: "manage_events",
    label: "Lancer Événements, Cérémonies & Annonces",
    desc: "Diffuser des annonces ciblées et programmer l'agenda / cérémonies",
  },
] as const;

export type DelegatedPermissionId = (typeof DELEGATED_PERMISSIONS)[number]["id"];

export const VALID_DELEGATED_PERMISSION_IDS = new Set<string>(
  DELEGATED_PERMISSIONS.map((p) => p.id)
);

let delegationColumnsEnsured = false;

export async function ensureDelegationColumns() {
  if (!isDatabaseConfigured || delegationColumnsEnsured) return;
  try {
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS temple_responsibilities JSONB DEFAULT '[]'::jsonb`).catch(() => {});
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS delegated_permissions JSONB DEFAULT '[]'::jsonb`).catch(() => {});
    await queryNeon(`ALTER TABLE utilisateurs ADD COLUMN IF NOT EXISTS delegated_by_head_id UUID`).catch(() => {});
    delegationColumnsEnsured = true;
  } catch (err: any) {
    console.error("Notice ensureDelegationColumns:", err?.message || err);
  }
}

export interface UserDelegationContext {
  permissions: string[];
  responsibilities: string[];
  headUserId: string | null;
}

/**
 * Récupère côté serveur les droits délégués et le responsable financier (tête) d'un utilisateur.
 * RÈGLE FINANCIÈRE STRICTE : toute rentrée d'argent opérée par un membre délégué est
 * routée vers le Wallet du responsable (headUserId), JAMAIS vers le wallet personnel du délégué.
 */
export async function getUserDelegation(userId: string): Promise<UserDelegationContext> {
  if (!isDatabaseConfigured || !isValidUuid(userId)) {
    return { permissions: [], responsibilities: [], headUserId: null };
  }
  await ensureDelegationColumns();
  const res = await queryNeon(
    `SELECT delegated_permissions, temple_responsibilities, delegated_by_head_id::text AS head_id, maitre_id::text AS maitre_id
     FROM utilisateurs
     WHERE id = $1
     LIMIT 1`,
    [userId]
  ).catch(() => ({ rows: [] as any[] }));
  const row = res.rows?.[0];
  if (!row) return { permissions: [], responsibilities: [], headUserId: null };
  return {
    permissions: Array.isArray(row.delegated_permissions) ? row.delegated_permissions : [],
    responsibilities: Array.isArray(row.temple_responsibilities) ? row.temple_responsibilities : [],
    headUserId: row.head_id || row.maitre_id || null,
  };
}

/**
 * Vérifie si la session est soit une tête (lineage_admin/master_admin), soit un membre délégué
 * disposant de la permission demandée, et retourne l'ID du propriétaire du Wallet bénéficiaire.
 */
export async function checkPermissionAndWalletOwner(
  session: SessionUser,
  permission: DelegatedPermissionId
): Promise<{
  allowed: boolean;
  isDelegated: boolean;
  revenueWalletOwnerId: string;
}> {
  if (session.role === "lineage_admin" || session.role === "master_admin") {
    return { allowed: true, isDelegated: false, revenueWalletOwnerId: session.id };
  }
  const del = await getUserDelegation(session.id);
  if (del.permissions.includes(permission) && del.headUserId && isValidUuid(del.headUserId)) {
    return {
      allowed: true,
      isDelegated: true,
      revenueWalletOwnerId: del.headUserId,
    };
  }
  return { allowed: false, isDelegated: false, revenueWalletOwnerId: session.id };
}
