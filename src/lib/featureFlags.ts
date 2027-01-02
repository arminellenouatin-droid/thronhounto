export interface FeatureFlagDef {
  key: string;
  label: string;
  category: "tognon" | "togoun" | "atinsa" | "thronhi";
  defaultEnabled: boolean;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlagDef[] = [
  { key: "tognon_keyboard_shortcuts", label: "Tognon : Raccourcis clavier PC (Espace, ↑↓, M, L)", category: "tognon", defaultEnabled: true },
  { key: "tognon_long_press_menu", label: "Tognon : Menu appui long (vitesse, Pas intéressé, Signaler)", category: "tognon", defaultEnabled: true },
  { key: "tognon_sound_page", label: "Tognon : Disque rotatif & Page du Son", category: "tognon", defaultEnabled: true },
  { key: "tognon_camera_tools", label: "Tognon : Minuteur, filtres & brouillons caméra", category: "tognon", defaultEnabled: true },
  { key: "togoun_stories", label: "Togoun : Stories 24h & réponses privées Atinsa", category: "togoun", defaultEnabled: true },
  { key: "togoun_post_edit", label: "Togoun : Modification de publication par l'auteur", category: "togoun", defaultEnabled: true },
  { key: "togoun_multi_photo", label: "Togoun : Albums multi-photos & sélecteur d'audience", category: "togoun", defaultEnabled: true },
  { key: "togoun_6_reactions", label: "Togoun : 6 réactions complètes", category: "togoun", defaultEnabled: true },
  { key: "atinsa_direct_share", label: "Atinsa : Partage direct de posts & vidéos en DM", category: "atinsa", defaultEnabled: true },
  { key: "thronhi_marketplace", label: "Thronhi : Marketplace & Catalogue Atinsa", category: "thronhi", defaultEnabled: true },
];

export function buildDefaultFlagsMap(): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const f of DEFAULT_FEATURE_FLAGS) map[f.key] = f.defaultEnabled;
  return map;
}
