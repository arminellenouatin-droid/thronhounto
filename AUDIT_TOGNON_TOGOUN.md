# AUDIT COMPLET — TOGNON (Style TikTok) & TOGOUN (Style Facebook)
**Plateforme : THRON HOUNTO (`https://www.thron.site`)**  
**Date : 2 Janvier 2027**  
**Statut : LECTURE SEULE — Aucun code de Tognon ou Togoun n'a été modifié pour cet audit. En attente de votre « OK » explicite sur les lots ou tâches de votre choix.**

---

## Comment lire ce rapport (Protection de votre existant)
Pour garantir que **rien de ce qui est déjà construit et fonctionnel ne soit détruit**, le plan d'action final est strictement divisé en **2 grandes catégories indépendantes** :
1. **CATÉGORIE 1 — Enrichissements Non Destructifs (Zéro risque sur l'architecture actuelle)** : ajouts modulaires, raccourcis clavier, gestes, menus contextuels, feature flags et améliorations cosmétiques qui s'ajoutent *par-dessus* l'existant sans casser aucun flux actuel.
2. **CATÉGORIE 2 — Évolutions Structurelles / Refontes (Modifie l'existant)** : chantiers lourds (streaming adaptatif HLS, disposition PC 3 zones, caméra multi-effets/Duo/Collage, algorithme de recommandation complet, sous-systèmes de modération de groupes). Chaque tâche est isolée pour que vous puissiez valider **tout, un seul lot, une seule tâche, ou rien du tout**.

---

## AUDIT A — TOGNON (Fil Vidéo Vertical Style TikTok)

### Fichiers & APIs analysés
- Frontend : `src/components/TognonVideoFeed.tsx` (2 120 lignes), `src/components/LivesAgora.tsx` (2 898 lignes), `src/app/page.tsx`
- APIs : `/api/posts` (vidéos & likes/commentaires), `/api/lives`, `/api/lives/room`, `/api/agora/token`, `/api/upload`
- Tables Neon : `togoun_posts`, `togoun_comments`, `live_sessions`, `live_room_events`, `live_guests`, `live_moderators`

### Tableau comparatif détaillé (Audit A — Tognon)

| Domaine / Fonctionnalité | Statut | Gravité | Valeur | Constat dans l'existant |
|---|:---:|---|---|---|
| **Onglets hauts** (`Suivis`, `Pour toi`, `LIVE`) + icône Recherche à droite | ✅ | — | Haute | Présents en haut sur mobile avec soulignement bleu actif + ombre de contraste. |
| **Vidéo 9:16 plein écran + snap vertical** (`snap-y snap-mandatory`) | ✅ | — | Haute | Opérationnel avec défilement infini et bouton « Nouvelles vidéos ↑ ». |
| **Colonne d'actions droite** (Avatar `+`, Cœur, Commentaires, Favoris, Partage) | ✅ | — | Haute | Présents avec cibles 44 px et compteurs. |
| **Disque de son rotatif** (1 tour / 4–5s + notes flottantes) | ❌ | Mineur | Moyenne | Absent en bas du rail droit (seule la ligne texte musique est affichée en bas à gauche). |
| **Badge `+` sur avatar & cœur rouge « pop »** | 🟡 | Mineur | Moyenne | Badge `+` et cœur actifs en bleu THRON (identitaire), manque l'animation « pop » au clic simple. |
| **Double-tap pour aimer + tap simple pause/lecture** | ✅ | — | Haute | Déjà implémentés dans `handleStageTap` avec cœur éclatant. |
| **Appui long (menu rapide : Enregistrer, Pas intéressé, Signaler, Vitesse 0.5x–2x)** | ❌ | Majeur | Haute | Absent. Aucun menu à appui long ni sélecteur de vitesse de lecture. |
| **Glissement horizontal vers profil créateur** | ❌ | Mineur | Moyenne | Non géré (clic sur avatar/nom fonctionne). |
| **Légende 2 lignes + bouton « plus »** | 🟡 | Mineur | Moyenne | Actuellement `line-clamp-3` fixe sans bouton dépliable « plus / moins ». |
| **Feuille de commentaires** (liste, ajout, réponses, likes, tri, mentions, épinglage créateur) | 🟡 | Majeur | Haute | Feuille glissante existante avec ajout/liste, mais **manquent** : tri, réponses imbriquées, like de commentaire, épinglage/suppression par le créateur. |
| **Menu Partage enrichi** (DM Atinsa, Copier lien, Reposter, Télécharger, Pas intéressé, Signaler, Duo/Collage) | 🟡 | Majeur | Haute | Partage social + copie lien actifs ; **manquent** : envoi direct dans Atinsa, « Pas intéressé », téléchargement conditionnel, Duo/Collage. |
| **Enregistrer dans des collections** | 🟡 | Mineur | Moyenne | Favoris simples présents ; pas encore de collections nommées. |
| **Page du son** (« Utiliser ce son » + vidéos utilisant cet audio) | ❌ | Majeur | Moyenne | Non implémentée. |
| **Caméra de création** (enregistrement + import, minuteur, vitesse, filtres, brouillons, couverture, confidentialité) | 🟡 | Majeur | Haute | Enregistrement caméra/micro + import vidéo R2 déjà fonctionnels ; **manquent** : minuteur, vitesse, filtres, brouillons, choix de couverture et options commentaires/Duo. |
| **Profil créateur style TikTok** (compteurs, onglets Vidéos/Likés/Favoris/Épinglées/Republications, Message, Suivre) | 🟡 | Majeur | Haute | Profil créateur déjà présent (Suivis, Abonnés, J'aime, Vidéos, Likés, Favoris) ; **manquent** : épingler jusqu'à 3 vidéos, onglet Republications, bouton « Message » direct vers Atinsa. |
| **PC — Disposition 3 zones** (Menu gauche + Vidéo centrale + Panneau commentaires fixe à droite) | 🟡 | Majeur | Moyenne | Sur PC, menu gauche + lecteur centré + rail droit existent ; le panneau commentaires s'ouvre en tiroir au clic plutôt qu'en 3ᵉ colonne persistante. |
| **PC — Raccourcis clavier** (`Espace` pause, `↑`/`↓` vidéo suivante, `M` muet, `L` aimer) | ❌ | Majeur | Haute | Non implémentés sur Tognon PC. |
| **Performance vidéo** (préchargement `n+1`, streaming adaptatif HLS `.m3u8`) | ⚠️ | Critique | Haute | Les vidéos sont servies en MP4 brut depuis Cloudflare R2 (pas de transcodage HLS adaptatif). Sur 3G lente au Bénin, les vidéos > 15 Mo peuvent mettre plusieurs secondes à démarrer. |
| **Algorithme de recommandation** (temps de visionnage, « pas intéressé », proximité) | 🟡 | Majeur | Haute | Tri par priorité déjà actif (Boosté → Proches → Région → Récents) ; pas encore de pondération par temps de visionnage réel ni de signal « Pas intéressé ». |

---

## AUDIT B — TOGOUN (Réseau Social Communautaire Style Facebook)

### Fichiers & APIs analysés
- Frontend : `src/components/TogounFeed.tsx` (3 585 lignes), `src/components/Header.tsx`, `src/components/AtinsaMessenger.tsx`
- APIs : `/api/posts`, `/api/stories`, `/api/messages`, `/api/notifications`, `/api/temples`, `/api/ads/envol`
- Tables Neon : `togoun_posts`, `togoun_comments`, `togoun_stories`, `atinsa_groups`, `atinsa_messages`, `notifications`

### Tableau comparatif détaillé (Audit B — Togoun)

| Domaine / Fonctionnalité | Statut | Gravité | Valeur | Constat dans l'existant |
|---|:---:|---|---|---|
| **Barre haute & Navigation** | ✅ | — | Haute | En-tête fixe, recherche, Lives, Atinsa, Favoris, Notifications, Panier, Stats, Profil. |
| **Colonne gauche PC** (raccourcis Fil, Pages, Groupes, Activités, Enregistrés, Créer) | ✅ | — | Haute | Présente sur desktop et regroupée dans `+` et `Filtres` sur mobile. |
| **Colonne centrale** (Stories, Compositeur « Quoi de neuf ? », Fil infini, Carrousels orchestrés) | ✅ | — | Haute | Opérationnel avec carrousels par grades, lignées, temples, Reels, produits boostés et bandeau « Nouvelles publications ↑ ». |
| **Colonne droite PC** (Contacts en ligne, Anniversaires, Sponsorisé) | 🟡 | Mineur | Moyenne | Présence de suggestions & publicités Envol Africa Ads ; **manquent** : encart « Contacts en ligne » (lié à Atinsa) et « Anniversaires / Fêtes du jour ». |
| **Compositeur de publication** (texte, fonds colorés, photo, vidéo, lieu, sondage, page/groupe) | 🟡 | Majeur | Haute | Texte, fonds dégradés, photo, vidéo, lieu, sondage et choix de page fonctionnent ; **manquent** : album multi-photos, humeur/activité, identification d'amis (`@mention`), sélecteur d'audience granulaire (`Public`, `Amis`, `Moi uniquement`) et programmation différée. |
| **Réactions sous post** (6 réactions : J'aime, J'adore, Haha, Wouah, Triste, Grrr) | 🟡 | Mineur | Moyenne | 4 réactions actives (J'aime, J'adore, Solidarité, Wouah) ; extension simple possible à 6 réactions. |
| **Actions sur un post** (Modifier, Supprimer, Enregistrer, Masquer, Signaler, Modifier audience, Partager en DM/Groupe/Story) | 🟡 | Majeur | Haute | Supprimer, Enregistrer, Masquer, Signaler, Reposter et Partager lien sont en place ; **manquent** : **Modifier le texte d'un post** après publication, partage direct vers une conversation Atinsa ou une Story, et notifications par post. |
| **Stories 24h** (photo/vidéo, barre progression, texte, autocollants, musique, réponses directes) | 🟡 | Majeur | Haute | Stories 24h photo/vidéo + légende + barre progression fonctionnelles ; **manquent** : réponses directes qui partent en message privé Atinsa et texte/autocollants sur la story. |
| **Amis & Relations** (Demandes d'amis, Accepter/Refuser, Suggestions, Liste d'amis) | 🟡 | Majeur | Haute | Système de suivi unidirectionnel (`Suivre`) + carrousels « Comptes à connaître » présents ; pas de demandes d'amis bilatérales persistées en base (`friend_requests`). |
| **Groupes** (Publics/Privés synchronisés Atinsa, Règles, Approbation des posts, Modérateurs) | 🟡 | Majeur | Haute | Groupes Publics/Privés synchronisés Atinsa ↔ Togoun déjà opérationnels ! **Manquent** : file d'approbation des posts par les admins et charte/règles de groupe éditables. |
| **Pages (Temples & Créateurs)** + Statistiques | 🟡 | Mineur | Moyenne | Pages de temples actives et création de page ; statistiques de page à enrichir. |
| **Événements** (Création, Invitation, Réponse Participe/Intéressé) | 🟡 | Mineur | Moyenne | Activités & Agenda présents ; invitations ciblées et compteurs « Intéressé / Participe » à enrichir. |
| **Profil complet** (Couverture, Bio, À propos, Onglets Photos/Vidéos, « Voir en tant que ») | 🟡 | Majeur | Moyenne | Profil utilisateur riche déjà en place ; **manquent** : photo de couverture, section « En vedette » et mode « Voir en tant que visiteur ». |
| **Liaison Tognon ↔ Togoun ↔ Atinsa** | 🟡 | Majeur | Très haute | ✅ Vidéos Togoun ouvrent Tognon ; ✅ Groupes publics Atinsa publient sur Togoun ; ✅ Notifications unifiées ; ⚠️ **À compléter** : bouton « Partager en message Atinsa » depuis un post Togoun ou une vidéo Tognon, et bouton « Message » sur un profil Tognon ouvrant directement la discussion Atinsa. |
| **Sécurité & Performance (Audit technique)** | ⚠️ | Majeur | Haute | `TogounFeed.tsx` (3 585 lignes) et `TognonVideoFeed.tsx` (2 120 lignes) sont monolithiques : un découpage ultérieur réduira la taille du bundle JS. Côté sécurité, les sessions `HttpOnly`, requêtes paramétrées et rate-limiting sont bien actifs. |

---

## SYSTÈME DE FEATURE FLAGS RECOMMANDÉ (Zéro redéploiement)
Créer une table `feature_flags (key TEXT PRIMARY KEY, enabled BOOLEAN, updated_at TIMESTAMPTZ)` + endpoint `/api/admin/flags` pilotable depuis votre **Console Master Admin (2FA)** :
- `tognon_long_press_menu`, `tognon_keyboard_shortcuts`, `tognon_sound_page`, `tognon_duo_collage`, `tognon_hls_streaming`
- `togoun_stories`, `togoun_post_edit`, `togoun_multi_photo_album`, `togoun_friend_requests`, `togoun_group_post_approval`, `togoun_scheduled_posts`
- `atinsa_product_share`, `thronhi_marketplace`

---

## PLAN D'ACTION SÉPARÉ EN 2 CATÉGORIES (À VALIDER PAR VOS SOINS)

### CATÉGORIE 1 — ENRICHISSEMENTS NON DESTRUCTIFS (Ne modifie PAS l'architecture existante)
> *Zéro risque de casser Togoun, Tognon ou Atinsa. Chaque lot peut être validé indépendamment.*

- **Lot 1A — Feature Flags Master Admin** *(Effort : 0,5 jour)*
  - Ajout de la table `feature_flags` + interrupteurs ON/OFF dans votre Console Master Admin pour activer/désactiver chaque module sans redéployer.
- **Lot 1B — Ergonomie & Gestes Tognon (sans changer le lecteur)** *(Effort : 1 jour)*
  - Raccourcis clavier PC (`Espace`, `↑`/`↓`, `M`, `L`), disque de son rotatif en bas à droite, légende « plus / moins », menu appui long (vitesse `0.5x–2x`, Enregistrer, Pas intéressé, Signaler), préchargement `preload="auto"` de la vidéo `n+1`.
- **Lot 1C — Liaison complète Tognon ↔ Togoun ↔ Atinsa** *(Effort : 1 jour)*
  - Bouton « Envoyer dans Atinsa » sur chaque post Togoun et vidéo Tognon, bouton « Message » sur chaque profil créateur Tognon ouvrant directement le chat Atinsa, et réponse directe aux Stories 24h envoyée en message privé Atinsa.
- **Lot 1D — Édition de post & Commentaires enrichis** *(Effort : 1 jour)*
  - Bouton « Modifier la publication » pour l'auteur sur Togoun, plus tri / réponses imbriquées / like / épinglage créateur dans la feuille de commentaires Tognon.

---

### CATÉGORIE 2 — ÉVOLUTIONS STRUCTURELLES / REFONTES (Modifie des écrans ou pipelines existants)
> *À ne lancer que si vous validez explicitement chaque bloc, car ces chantiers modifient en profondeur des parcours déjà en place.*

- **Lot 2A — Streaming Adaptatif HLS (Cloudflare Stream / Worker ou transcodage)** *(Effort : 2–3 jours — Coût externe éventuel)*
  - Remplacement du streaming MP4 direct par HLS adaptatif pour les réseaux 3G lents. *(Attention : Cloudflare Stream est payant hors quota gratuit ; à reporter si vous souhaitez rester 100% sur les plans gratuits.)*
- **Lot 2B — Refonte Caméra de Création avancée (Minuteur, Filtres, Brouillons, Duo & Collage)** *(Effort : 3–4 jours)*
  - Refonte complète du studio d'enregistrement vidéo Tognon + page dédiée « Page du Son » (`Utiliser ce son`).
- **Lot 2C — Refonte PC 3 Zones fixes sur Tognon + Découpage modulaire de `TogounFeed.tsx`** *(Effort : 2 jours)*
  - Modification de la mise en page desktop Tognon (panneau commentaires ouvert en permanence à droite) et découpage de `TogounFeed.tsx` (3 585 lignes) en sous-composants pour améliorer les performances mobiles.
- **Lot 2D — Système d'Amis bilatéral, Albums multi-photos, Programmation de posts & Modération de groupes** *(Effort : 3 jours)*
  - Nouvelles tables `friend_requests`, `group_post_queue`, sélecteur d'audience granulaire et couverture de profil + « Voir en tant que ».

---

**Fin de l'audit (lecture seule). Aucune modification n'a été appliquée sur Tognon/Togoun. Indiquez-moi quels lots ou tâches de Catégorie 1 ou Catégorie 2 vous souhaitez valider (ou si vous préférez ne rien lancer pour le moment).**
