# RAPPORT D'AUDIT DESIGN UI/UX — THRON HOUNTO (`https://thron.site`)

> **Date** : 1er janvier 2027  
> **Périmètre** : Audit en lecture seule (Phases 0 à 2 — aucune modification du code).  
> **Session observée** : Compte connecté « Hounnongan GBÉDOSSOU » sur `https://www.thron.site` (`0` erreur console relevée).  
> **Preuve visuelle hôte** : `final_step_46.png` (et série de captures 320 px à 1920 px + paysage).  
> **Règle d'honnêteté** : Tout élément non observé visuellement dans cette session est explicitement marqué **« NON VÉRIFIÉ »**.

---

## 1. Résumé simple & Notes sur 10 par module

L'application **THRON HOUNTO** possède déjà une identité sérieuse (palette Bleu / Noir / Blanc, typographie `Lora` + `Plus Jakarta Sans`, zéro erreur JavaScript en console) et une richesse fonctionnelle remarquable. Cependant, l'audit visuel multi-écrans révèle **3 problèmes prioritaires** qui pénalisent l'usage quotidien sur téléphone et tablette :

1. **Débordement horizontal critique sur Tablette (`768 px`) et Petit PC (`1024 px`)** : la barre d'en-tête desktop pousse 7 à 8 icônes hors de l'écran.
2. **Débordement sur `Tognon` en petit mobile (`320 px` / `360 px`)** : les noms d'auteurs longs dépassent la largeur de l'écran, et les libellés blancs manquent de contraste sur vidéo claire.
3. **Zones tactiles trop petites (`< 44 px`) et troncatures** : plus de 80 % des boutons sur mobile mesurent 26 à 36 px (difficiles à toucher d'une main pour un public peu familier du numérique), et en mode paysage mobile les barres fixes occupent 60 % de la hauteur.

### Notes sur 10 par module

| Module | Ergonomie / Layout | Mobile & Adaptatif | Lisibilité & Accessibilité | Note globale |
|---|---|---|---|---|
| **Togoun** (Réseau social) | 7,5 / 10 | 6,0 / 10 | 6,5 / 10 | **6,7 / 10** |
| **Tognon** (Vidéo courte) | 7,0 / 10 | 5,5 / 10 | 6,0 / 10 | **6,2 / 10** |
| **Directs Agora & Live Shopping** | 7,5 / 10 | 7,0 / 10 | 6,5 / 10 | **7,0 / 10** *(code audité ; flux live multi-appareils : NON VÉRIFIÉ en capture)* |
| **Atinsa** (Messagerie) | 8,0 / 10 | 7,5 / 10 | 7,0 / 10 | **7,5 / 10** *(audit code + spec ; captures clavier mobile réel : NON VÉRIFIÉ)* |
| **Thronhi** (Marketplace) | 7,0 / 10 | 6,0 / 10 | 6,5 / 10 | **6,5 / 10** |
| **Nouyin** (Médiathèque) | 7,0 / 10 | 5,5 / 10 | 6,0 / 10 | **6,2 / 10** |
| **Lignée & Arbre** | 7,0 / 10 | 6,0 / 10 | 6,5 / 10 | **6,5 / 10** |
| **Outils** (Wallet, Tontines, Admin) | 7,5 / 10 | 6,5 / 10 | 6,5 / 10 | **6,8 / 10** |
| **MOYENNE GLOBALE** | **7,3 / 10** | **6,3 / 10** | **6,4 / 10** | **6,7 / 10** |

---

## 2. Inventaire des routes, écrans, modales et rôles

### Routes & Permaliens actifs
- `/?tab=togoun` — Réseau social communautaire (Fil, Pages & Temples, Groupes, Activités, Favoris)
- `/?tab=tognon` — Fil vidéo court vertical plein écran + onglet Lives en cours
- `/?tab=thronhi` — Marketplace (Catalogue, Espace Vendeur, Commandes, Règles)
- `/?tab=nouyin` — Médiathèque audio/vidéo (Médiathèque, Espace Éditeur, Tarifs & Quotas)
- `/?tab=lignee` — Annuaire officiel, Landing Lignée, Arbre généalogique tactile (`&view=tree`), Gestion & Annonces (`&view=dashboard`)
- `/?tab=outils` — Boîte à outils avec sous-vues : `&tool=wallet`, `abonnement`, `tontines`, `cotisations`, `dons`, `ceremonies`, `annonces`, `administration`, `parametrages`, `agenda`, `yesoufifo`, `analytics`
- `/p/[id]` — Permalien partageable de publication (aperçu réseaux sociaux)
- `/a-propos`, `/confidentialite`, `/manifest.webmanifest`, `/sitemap.xml`, `/robots.txt`

### Fenêtres & Modales principales
- Messagerie Atinsa (`AtinsaMessenger` — Discussions, Appels, Statuts 24h, Groupes, Panneau Infos)
- Studio Direct (`LivesAgora` — Pré-live, Salle multi-invités 1–9, Live Shopping, Modération, Fin de Live)
- Panneau Lives en direct (`Header` — Lancer un Live + Liste des directs actifs)
- Modale Statistiques globales / Lignée / Personnelles (`Header`)
- Modales Connexion, Inscription (assistant étape par étape), Profil & Paramètres, Master Admin SaaS (2FA Google Authenticator), Notifications, Panier Thronhi, Paywall abonnement.

### Rôles existants
1. **Visiteur** (non connecté ou inscrit sans lignée) — *Écrans d'accès refusé & modales Connexion/Inscription : NON VÉRIFIÉ en capture (session déjà connectée).*
2. **Fidèle / Membre de lignée** — *NON VÉRIFIÉ séparément en capture.*
3. **Administrateur de lignée / temple** (`lineage_admin`) — **VÉRIFIÉ** (session active « Hounnongan GBÉDOSSOU »).
4. **Vendeur / Délégué** — *NON VÉRIFIÉ séparément en capture.*
5. **Super Administrateur SaaS** (`master_admin` + 2FA) — *NON VÉRIFIÉ en capture.*

---

## 3. Proposition de sous-titres clairs pour les nouveaux visiteurs (Navigation)

Un visiteur qui découvre la plateforme ne connaît pas forcément les termes en fongbe/Thron. Sous-titres recommandés (courts, compréhensibles en 2 secondes) :

| Module | Libellé court | Sous-titre explicite proposé |
|---|---|---|
| **Togoun** | Togoun | *Réseau social & Fil des temples* |
| **Tognon** | Tognon | *Vidéos courtes & Directs* |
| **Atinsa** | Atinsa | *Messagerie & Appels* |
| **Thronhi** | Thronhi | *Boutique communautaire* |
| **Nouyin** | Nouyin | *Audios, chants & enseignements* |
| **Lignée** | Lignée | *Arbre généalogique & Temples* |
| **Outils** | Outils | *Wallet, Tontines & Agenda* |

---

## 4. Constats détaillés par gravité (prouvés par mesures & captures)

### BLOQUANTS (à corriger en priorité absolue)

| ID | Écran & Appareil | Problème constaté (mesure réelle) | Fichier concerné | Solution recommandée | Effort |
|---|---|---|---|---|---|
| **UX-B01** | **Tous les onglets** — Tablette `768×1024` & Petit PC `1024×768` | **Débordement horizontal massif de l'en-tête** : la barre desktop (`hidden sm:flex`) reste active à 768 px et 1024 px, poussant 7 à 8 icônes de droite (Live, Messages, Favoris, Notifs, Panier, Stats, Profil) hors de l'écran jusqu'à `x = 1091 px` (`1150 px` sur `lignee`). | `src/components/Header.tsx` | Basculer la barre desktop complète uniquement à partir de `xl:` (`1280 px`) ou rendre la 2ᵉ ligne compacte/wrappable à `768–1024 px` avec icônes serrées sans débordement. | Faible (1–2 h) |
| **UX-B02** | **Tognon** (`?tab=tognon`) — Mobile `320×568` et `360×800` | **Débordement horizontal du nom d'auteur** : le bouton `"Hounnongan Gbedossou Germain DASSOU"` mesure `352 px` (`x=16..368 px`), dépassant l'écran de `8 px` en 360 px et `48 px` en 320 px. | `src/components/TognonVideoFeed.tsx` | Contraindre le conteneur auteur à `max-w-[calc(100%-76px)]` avec `truncate` / `line-clamp-1` et `min-w-0`. | Faible (30 min) |
| **UX-B03** | **Thronhi & Nouyin** — Tablette `768×1024` | **Débordement des pilules de filtres** : `"Formations"` (`x=761..871`) et `"Conseils des Hounnon"` (`x=712..863`) débordent au-delà de `768 px`. | `src/components/Marketplace.tsx`, `src/components/BibliothequeAndZindo.tsx` | Envelopper les rangées de filtres dans `overflow-x-auto no-scrollbar max-w-full` ou `flex-wrap`. | Faible (30 min) |

### MAJEURS (impact fort sur le confort mobile & l'accessibilité)

| ID | Écran & Appareil | Problème constaté (mesure réelle) | Fichier concerné | Solution recommandée | Effort |
|---|---|---|---|---|---|
| **UX-M01** | **Tous les onglets** — Mobile `320–430 px` | **Zones tactiles inférieures à 44 px** : `82/88` boutons sur Togoun `360 px`, `48/56` sur Tognon `360 px`, `13/20` sur Thronhi `360 px` mesurent entre `26 px` et `36 px` (norme WCAG 2.2 AA / HIG / Material : `44–48 px`). | `Header.tsx`, `TognonVideoFeed.tsx`, `TogounFeed.tsx`, `Marketplace.tsx` | Appliquer `min-h-[44px] min-w-[44px]` sur toutes les icônes d'action et boutons de navigation mobiles. | Moyen (3–4 h) |
| **UX-M02** | **Togoun** — Mobile paysage `667×375` | **Hauteur utile écrasée** : les barres fixes haute et basse cumulent `~224 px` sur `375 px` de hauteur totale, laissant seulement `~151 px` pour lire le fil et masquant les stories. | `Header.tsx`, `BottomNav` dans `src/app/page.tsx` | En paysage mobile (`max-h-[450px]` / `landscape:`), compacter l'en-tête sur 1 seule ligne (`44 px`) et masquer/replier la barre basse pendant le scroll. | Moyen (2 h) |
| **UX-M03** | **En-tête & Outils** — Mobile `320–360 px` | **Troncatures visibles** : `"THRON HOUNTO"` coupé en `"THRO..."` (320 px) / `"THRON HO..."` (360 px) ; `"Boite à Outils"` coupé en `"Boite à ..."` à 320 px. | `Header.tsx`, `ToolsHub.tsx` | Réduire légèrement la taille du logo sur `xs` (`text-[13px]`) + ajuster le padding des icônes ; empiler ou compacter le badge Wallet dans `ToolsHub` sous `360 px`. | Faible (1 h) |
| **UX-M04** | **Nouyin** — Mobile `320–360 px` | **Badges rognés en grille 2 colonnes** : chaque carte fait `~140 px` ; les badges (`15 min`, `VIDÉO`, `Boosté ★`) passent à la ligne et sont coupés (`"B ★"`). | `src/components/BibliothequeAndZindo.tsx` | Afficher au maximum 1 badge court sur la vignette mobile (`MP3` / `MP4`) + durée en bas à droite, et une étoile discrète `★` pour Boosté. | Faible (1 h) |
| **UX-M05** | **Tognon** — Mobile `320–360 px` | **Contraste insuffisant sur vidéos claires** : onglets blancs (`Suivis`, `Pour toi`, `LIVE`) et compteurs d'actions sans ombre/voile suffisant sur fond clair. | `src/components/TognonVideoFeed.tsx` | Ajouter `drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]` sur les textes/icônes et renforcer les dégradés haut/bas (`from-black/80`). | Faible (45 min) |
| **UX-M06** | **Togoun** — Mobile `320–768 px` | **Incohérence fugitive de libellé** : lors du chargement initial avant hydratation complète de la session, la pilule profil peut afficher `"Connexion"` à côté de l'avatar. | `src/components/Header.tsx` | Afficher un squelette neutre (`animate-pulse`) tant que `authReady === false` au lieu de `"Connexion"`. | Faible (30 min) |

### MINEURS (finitions, typographie & confiance)

| ID | Écran & Appareil | Problème constaté | Solution recommandée | Effort |
|---|---|---|---|---|
| **UX-m01** | **Global** — Mobile | Nombreux textes secondaires en `11px` / `12px` (`text-[11px]`, `text-xs`) alors que le texte courant recommandé est `16px` (`text-base`) pour les utilisateurs peu à l'aise sur téléphone. | Relever le corps des publications/messages à `15–16 px` et les métadonnées à `12–13 px` minimum. | Moyen (2 h) |
| **UX-m02** | **Global** — Réseau lent | Absence de squelettes de chargement unifiés (`Skeleton`) sur certains onglets (Lignée, Thronhi, Nouyin). | Ajouter un composant réutilisable `CardSkeleton` pour éviter les sauts visuels (CLS ≤ 0,1). | Faible (1–2 h) |
| **UX-m03** | **Accessibilité** — Clavier & Lecteur d'écran | Audit automatisé `axe-core`, navigation `Tab`/`Escape`, zoom `200 %` et `prefers-reduced-motion` non encore vérifiés automatiquement. | Passer un script `axe-core` + ajouter `focus-visible:ring-2` et support `Escape` sur toutes les modales. | Moyen (2 h) |

---

## 5. Maquettes des 4 écrans prioritaires (avant de coder)

### A. Accueil Togoun (Mobile 360 px)
```text
┌──────────────────────────────────────────┐
│ THRON HOUNTO [42]   [💬2] [🔔5] [🛒] [🇧🇯]│  ← Ligne 1 (48px, sans troncature)
│ [⚙] [🔴2] [🔖] [📊]   [+]   [👤 Hounnon] │  ← Ligne 2 (48px, cibles ≥44px, fixe au scroll)
├──────────────────────────────────────────┤
│ Togoun · Réseau social & Fil des temples │  ← Sous-titre clair + [🔍]
│ [＋ Story] (👤) (👤) (👤) (👤) →          │  ← Barre Stories compacte
├──────────────────────────────────────────┤
│ ┌──────────────────────────────────────┐ │
│ │ 👤 Hounnon Sèmèvo · Il y a 2h    [⋯]│ │
│ │ Texte lisible 16px, interligne aéré  │ │
│ │ [       Image / Vidéo 16:9       ]   │ │
│ │ 👍 24   💬 5   ↗ Partager   👁 142   │ │  ← Boutons 44px de haut
│ └──────────────────────────────────────┘ │
├──────────────────────────────────────────┤
│ [Togoun] [Tognon] [Thronhi] [Nouyin] [+] │  ← Barre basse (safe-area-inset-bottom)
└──────────────────────────────────────────┘
```

### B. Messagerie Atinsa (Mobile 360 px & PC 3 colonnes)
```text
MOBILE (360px)                              PC (1366px — 3 colonnes + Infos)
┌────────────────────────────┐   ┌──┬──────────┬────────────────────┬──────────┐
│ Atinsa · Messagerie  [+]   │   │💬│ Atinsa   │ 👤 Contact · En lg │ Infos    │
│ (＋) (👤) (👤) (👤) → 24h  │   │📞│ [🔍 Rech]│ 📞  📹  🔍  ℹ️     │ 👤 Photo │
│ [🔍 Rechercher...]         │   │⭕│ [Toutes] │ ┌────────────────┐ │ Épingler │
│ [Toutes][Non lus][Groupes] │   │👥│ 👤 Nom 1 │ │ [Pin] Msg fixé │ │ Muet     │
│ 👤 Nom 1       14:20  (2)  │   │  │   Dern.. │ │  Bulle reçue   │ │ Médias   │
│ 👤 Nom 2       12:05       │   │  │ 👤 Nom 2 │ │      Bulle moi │ │ [][][]   │
│ 👥 Groupe Pub  Hier        │   │  │ 👥 Grp 1 │ │      ✓✓ 14:20  │ │ Exporter │
│ [💬][📞][⭕][👥]            │   │  │          │ │ [📎][⏱][Écrire]│ │ Bloquer  │
└────────────────────────────┘   └──┴──────────┴────────────────────┴──────────┘
```

### C. Fil Vidéo Tognon (Mobile 360 px)
```text
┌──────────────────────────────────────────┐
│ [←]    Suivis  |  Pour toi  |  LIVE  [🔍]│  ← Voile sombre haut + drop-shadow
│                                          │
│                                     [👤+]│  ← Colonne actions droite (48x48px)
│                                     [❤️] │
│              VIDÉO 9:16             [💬] │
│             PLEIN ÉCRAN             [🔖] │
│                                     [↗️] │
│                                          │
│ Hounnongan Gbedossou… (tronqué propre)   │  ← max-w-[calc(100%-76px)], jamais déborde
│ Légende 2 lignes max · #Thron            │
├──────────────────────────────────────────┤
│  Amis   [🔴2 Lives]  [+]  Messages Profil│  ← Barre basse sombre (48px)
└──────────────────────────────────────────┘
```

### D. Studio Direct Agora + Live Shopping (Mobile 360 px)
```text
┌──────────────────────────────────────────┐
│ [👤 Créateur · ❤ 120]  [👁 18] [↗][⚙][✕] │  ← Barre haute compacte
│ Titre du live        [2 demandes à val.] │
│                                          │
│      GRILLE DYNAMIQUE 1 À 9 CAMÉRAS      │
│    (1 plein | 2 côtes | 3 asym | 2×2..)  │
│                                          │
│ [📌 Commentaire épinglé]                 │
│ 💬 Amina : Alafia !                      │  ← Chat décalé au-dessus de la capsule
│ 🛍 Kossi vient de commander Encens ×1    │
│ ┌──────────────────────────────┐         │
│ │ [🖼] Encens Sacré · 2 500 F  │ [Acheter│  ← Capsule compacte 52px, repliable [×]
│ └──────────────────────────────┘         │
│ [Commenter...] [🛍] [👥] [🎁] [❤️]        │  ← Barre basse tactile 44px
└──────────────────────────────────────────┘
```

---

## 6. Éléments marqués « NON VÉRIFIÉ » (accès de test requis)

Conformément aux règles de l'audit, voici ce qui n'a pas pu être capturé dans cette session sans modifier l'état de connexion :
- **État visiteur non connecté** (`?tab=outils` accès refusé, modales Connexion et Inscription, découverte visiteur).
- **Rôles spécifiques** : Fidèle simple, Vendeur/Délégué, Super Administrateur SaaS (2FA).
- **États réseau spécifiques** : Mode hors connexion PWA, écran pliable (`280 px` / `540 px`), clavier virtuel sur vrais téléphones physiques (Android entrée de gamme + iPhone).
- **Audit automatisé `axe-core` & Lighthouse mobile** sur la version actuellement en ligne.

---

## 7. Plan de correction par lots (Phase 3 — après votre « OK »)

1. **Lot 1 — Blocages & Zéro débordement (320 à 2560 px)** :
   - Corriger l'en-tête à `768 px` et `1024 px` (`UX-B01`), le nom d'auteur Tognon (`UX-B02`), les filtres Thronhi/Nouyin (`UX-B03`) et le mode paysage mobile (`UX-M02`).
2. **Lot 2 — Système graphique, Navigation & Zones tactiles (44–48 px)** :
   - Relever les zones tactiles à `≥ 44 px` (`UX-M01`), supprimer les troncatures `320/360 px` (`UX-M03`, `UX-M04`), ajouter les sous-titres explicites (Togoun, Tognon, Atinsa, Thronhi, Nouyin, Lignée, Outils), corriger le squelette d'hydratation (`UX-M06`).
3. **Lot 3 — Vidéo, Direct & Accessibilité WCAG 2.2 AA** :
   - Renforcer les contrastes sur Tognon (`UX-M05`), relever le texte courant à `16 px`, ajouter `focus-visible`, `Escape` sur modales, squelettes de chargement et vérification `axe-core`.
4. **Lot 4 — QA visuelle avant/après** :
   - Rejouer les captures multi-tailles (320 à 1920 px + paysage) pour prouver zéro débordement et zéro régression.

---

**STOP — Aucune modification du code n'a été appliquée. J'attends votre « OK » écrit (et, si vous le souhaitez, des accès de test par rôle) avant de démarrer la Phase 3 sur une branche Git dédiée.**
