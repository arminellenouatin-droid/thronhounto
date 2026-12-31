# RAPPORT D'AUDIT — THRON HOUNTO (Charge, Sécurité, Vitesse & Fiabilité)

**Date** : 31 décembre 2026  
**Nom du site** : THRON HOUNTO  
**URL de production** : `https://thron.site` (`https://www.thron.site`)  
**URL de préproduction** : `NON CONFIGURÉE` (à créer sur une branche Vercel Preview + branche Neon dédiée)  
**Cible visée** : 5 000 utilisateurs connectés en même temps (pic à 10 000)  
**Fonctions vitales** : Inscription / Connexion (classique + Google Login), Arbre généalogique, Réseau social Togoun / Vidéos Tognon, Paiements Wallet / Moneroo, Tontines, Marketplace Thronhi, Médiathèque Nouyin, Lives Agora.  
**Pile technique vérifiée** : Next.js 15.5.28 (App Router), React 18, Tailwind CSS, GitHub, Vercel Serverless, Neon PostgreSQL (`@neondatabase/serverless`), Cloudflare R2, Agora RTC, Firebase FCM, Moneroo.

---

## 1. Résumé exécutif (pour un non-technicien)

Le site **THRON HOUNTO** est fonctionnellement très riche et dispose déjà de **bonnes fondations de sécurité** (sessions `HttpOnly` signées côté serveur, requêtes SQL paramétrées, 2FA Google Authenticator sur l'espace Master Admin, en-têtes HTTP de sécurité, transactions atomiques sur le Wallet et les Tontines).

En revanche, **en l'état actuel, l'architecture ne peut pas encore encaisser 5 000 à 10 000 utilisateurs simultanés** sans renforcement ciblé. Trois goulots d'étranglement majeurs bloqueraient le site bien avant 1 000 utilisateurs simultanés :
1. **Rafraîchissements automatiques (polling) toutes les 25–30 secondes** sur plusieurs composants (`page.tsx`, `TogounFeed.tsx`, `GenealogyTree.tsx`) : à 5 000 utilisateurs ouverts en même temps, cela génère **500 à 800 requêtes/seconde constantes** sur Neon PostgreSQL même si personne ne clique.
2. **Limitation de débit (rate limiting) en mémoire locale** (`src/lib/rateLimit.ts`) : efficace sur un seul serveur, mais remise à zéro sur chaque instance Vercel Serverless.
3. **Absence de cache CDN/Redis** sur les routes publiques en lecture (`/api/posts`, `/api/temples`, `/api/stats/members`, `/api/genealogy`), toutes marquées `force-dynamic` + `no-store`.

### Notes actuelles sur 10

| Axe | Note | Synthèse |
|---|---|---|
| **Charge & Scalabilité (cible 5k–10k VU)** | **4,5 / 10** | Bon socle serverless, mais polling client agressif, zéro cache CDN/Redis, et pool Neon recréé à chaque transaction. |
| **Sécurité** | **7,5 / 10** | Très bonne base (sessions serveur, SQL paramétré, 2FA Master, CSRF, CSP), mais 1 vulnérabilité npm `high` (`postcss`), rate limiting non distribué, et vérif `host` Agora à durcir contre les visiteurs. |
| **Vitesse (Mobile)** | **6,0 / 10** | `First Load JS` de `/` à **255 kB** (tous les onglets/modales importés statiquement dans `src/app/page.tsx`) et médias servis via `*.r2.dev` au lieu d'un domaine personnalisé Cloudflare avec cache Edge. |

---

## 2. Capacité actuelle mesurée vs estimée

- **Tests de charge k6 en préproduction** : **NON VÉRIFIÉ** (aucune préproduction isolée avec branche Neon dédiée n'existe encore ; conformément aux règles, aucun test de charge n'a été lancé sur la production `https://thron.site`).
- **Mesures Lighthouse Mobile réseau lent** : **NON VÉRIFIÉ** sur préproduction.
- **Mesures vérifiées localement (code & build)** :
  - `npm run build` : **SUCCÈS** (22 pages statiques + 31 routes API dynamiques).
  - Poids JS de la page d'accueil `/` : **146 kB** de route + **103 kB** partagés = **255 kB First Load JS**.
  - `npm audit --omit=dev` : **5 vulnérabilités** (**1 élevée**, **4 modérées**).
- **Estimation analytique du premier point de rupture** : autour de **150 à 350 utilisateurs simultanés actifs** (saturation du débit SQL Neon / coûts compute à cause des 3–4 pollings `setInterval` toutes les 25–30s sans cache CDN/Redis).

---

## 3. Constats détaillés (classés par gravité)

| ID | Gravité | Domaine | Preuve (fichier / mesure) | Risque concret | Correction proposée | Effort | Coût |
|---|---|---|---|---|---|---|---|
| **AUD-01** | **Critique** | Charge / Neon | `src/app/page.tsx:306` (poll 25s), `src/components/TogounFeed.tsx:487` (poll 30s), `src/components/GenealogyTree.tsx:234` (poll 30s), `no-store` sur `/api/posts`, `/api/temples`, `/api/genealogy`, `/api/stats/members` | À 5 000 VU, ~600 req/s permanentes frappent Neon → saturation connexions, latence > 5s, surcoût Vercel/Neon. | Ajouter cache CDN/Redis (`s-maxage=15, stale-while-revalidate=60` ou Upstash Redis) sur les lectures publiques, espacer le polling (≥ 60–120s avec pause onglet caché) ou passer à des notifications push uniquement. | Moyen (1–2 j) | Upstash Redis ~10–30 $/mois |
| **AUD-02** | **Critique** | Sécurité / Anti-abus | `src/lib/rateLimit.ts:10` (`new Map()`) | Sur Vercel Serverless, chaque instance a sa propre mémoire : un attaquant contourne le rate limit sur `/api/auth/login`, `/api/auth/register`, `/api/payments/*`. | Remplacer `Map` par **Upstash Redis** (`@upstash/ratelimit`) + activer **Vercel Firewall** (WAF + Rate Limiting Edge). | Moyen (1 j) | Inclus Upstash + Vercel Pro |
| **AUD-03** | **Élevée** | Dépendances | `npm audit --omit=dev` : `postcss <=8.5.22` (**High**), `next`, `axios`, `semver`, `ua-parser-js` (**Moderate**) | Failles connues dans des dépendances de production (XSS/Path Traversal CSS sur PostCSS, ReDoS, bypass Next.js). | Exécuter `npm audit fix` (avec ton accord explicite) et vérifier le build + tests de non-régression. | Faible (1 h) | 0 $ |
| **AUD-04** | **Élevée** | Agora / Coûts | `src/app/api/agora/token/route.ts:38-46` | Vérifie seulement que l'utilisateur est connecté (`if (!session)`), mais n'interdit pas explicitement à un compte `visitor` de demander un token `role=host` directement par appel API ! | Refuser `role=host` si `session.role === "visitor"` (HTTP 403), réduire `expireSeconds` à 1800s avec renouvellement auto côté client. | Faible (1 h) | 0 $ |
| **AUD-05** | **Élevée** | Base de données / Neon | `src/lib/db.ts:45-67` (`new Pool()` + `pool.end()` à chaque `withTransaction`), et `CREATE TABLE`/`ALTER TABLE` exécutés dans les handlers API (`/api/posts`, `/api/tontines`, `/api/auth/register`) | À forte charge, créer/fermer un pool WebSocket par transaction augmente la latence et épuise les connexions ; les DDL runtime verrouillent les tables. | Réutiliser un pool singleton sur `DATABASE_URL` `-pooler`, sortir toutes les DDL dans des scripts de migration versionnés, vérifier les index sur `togoun_posts(created_at DESC)`, `utilisateurs(maitre_id)`, `utilisateurs(temple_id)`. | Moyen (1 j) | 0 $ |
| **AUD-06** | **Élevée** | Vitesse / Mobile | `src/app/page.tsx:6-28` (imports statiques de `TognonVideoFeed`, `LivesAgora`, `AtinsaMessenger`, `ToolsHub`, `UserProfileDashboard`, `Marketplace`, `BibliothequeAndZindo`) → **255 kB First Load JS** | Sur téléphone 3G/4G lent, le navigateur télécharge et parse tout le JS du site avant d'afficher Togoun → dégradation LCP et INP/TBT. | Charger les onglets secondaires et modales avec `next/dynamic({ ssr: false })` → objectif First Load JS < 140 kB. | Faible (3 h) | 0 $ |
| **AUD-07** | **Moyenne** | Cloudflare R2 | `next.config.mjs:77-78` (`*.r2.dev`) & `src/app/api/posts/route.ts` (`DELETE`) | L'URL `r2.dev` est limitée en débit par Cloudflare et sans cache CDN optimal ; la suppression d'un post ne supprime pas encore le fichier média dans R2 (fichiers orphelins). | Configurer un **domaine personnalisé Cloudflare** (ex. `media.thron.site`) avec cache Edge + supprimer l'objet R2 lors du `DELETE` d'un post/produit/média. | Moyen (0,5 j) | 0 $ (inclus Cloudflare) |
| **AUD-08** | **Moyenne** | Sécurité / CSP | `next.config.mjs:75` (`'unsafe-inline' 'unsafe-eval'`) | Réduit la protection contre XSS si une faille d'injection apparaissait. | Durcir progressivement la CSP (retirer `'unsafe-eval'` en production et restreindre les domaines). | Moyen (0,5 j) | 0 $ |
| **AUD-09** | **Moyenne** | GitHub / CI-CD | Absence de `.github/workflows/ci.yml` | Aucun contrôle automatique (`npm run build` + `tsc`) avant fusion sur `main` (un bug de build n'est découvert qu'après push sur Vercel). | Ajouter un workflow GitHub Actions CI + activer la protection de branche `main` et Dependabot sur GitHub. | Faible (1 h) | 0 $ |
| **AUD-10** | **Moyenne** | Observabilité | Pas de suivi centralisé des erreurs (Sentry) ni d'alertes de latence/dépenses configurés | Une panne API ou un pic de facturation peut passer inaperçu. | Brancher Sentry (ou Vercel Observability + Spend Alerts) et enrichir `/api/health`. | Faible (2 h) | 0–26 $/mois |

---

## 4. Plan de correction priorisé par lots (Phase 3 — après ton OK)

- **Lot 1 (Urgent — Sécurité & Coûts)** : Durcir `/api/agora/token` (bloquer `visitor` en `host`), exécuter `npm audit fix` (corriger la faille `high` PostCSS + 4 modérées), ajouter CI GitHub Actions.
- **Lot 2 (Scalabilité Base & Cache)** : Optimiser `src/lib/db.ts` (pool singleton + index SQL + retrait des DDL runtime), brancher **Upstash Redis** pour le rate limiting distribué (`src/lib/rateLimit.ts`) et le cache des routes publiques (`/api/posts`, `/api/temples`, `/api/stats/members`), réduire la fréquence des pollings clients.
- **Lot 3 (Vitesse Mobile)** : Découpage dynamique (`next/dynamic`) dans `src/app/page.tsx` pour faire chuter le `First Load JS` sous 140 kB, ajout du nettoyage des fichiers orphelins R2 lors des suppressions.
- **Lot 4 (Préproduction & Preuve de charge)** : Créer une branche Neon de préproduction + Preview Vercel, exécuter les paliers k6 (50 → 100 → 500 → 1 000 → 5 000 → 10 000 VU) et Lighthouse Mobile, puis livrer `RAPPORT_FINAL.md`.

---

## 5. Ce que tu dois faire toi-même (comptes, offres & sécurité)

1. **GitHub** : Activer la 2FA sur ton compte GitHub, protéger la branche `main` (*Settings → Branches*), activer **Dependabot alerts** et **Secret Scanning**.
2. **Neon** : Vérifier que la région Neon est identique à la région Vercel (`iad1` ou `fra1`), vérifier que `DATABASE_URL` utilise bien `-pooler`, créer une **branche Neon `staging`** pour les tests de charge, et activer l'autoscaling adapté.
3. **Vercel** : Passer sur l'offre **Vercel Pro** (obligatoire pour usage commercial + fonctions + Firewall + Spend Alerts), séparer les variables `Production` vs `Preview`, activer les **Spend Management Alerts**.
4. **Cloudflare R2** : Connecter un **domaine personnalisé** (ex. `media.thron.site`) sur ton bucket R2 au lieu de `*.r2.dev` et restreindre le CORS à `https://thron.site` et `https://www.thron.site`.
5. **Upstash Redis** (recommandé pour 5 000–10 000 VU) : Créer une base Redis (via Vercel Marketplace) pour le rate limiting distribué et le cache.

---

## 6. Estimation des coûts mensuels d'hébergement

| Service | 1 000 utilisateurs actifs | 5 000 utilisateurs simultanés | Pic 10 000 utilisateurs simultanés |
|---|---|---|---|
| **Vercel** | Pro : ~20 $/mois | Pro + usage fonctions/bande passante : ~60–120 $/mois | Pro/Scale + Firewall : ~150–300 $/mois |
| **Neon PostgreSQL** | Launch : ~19 $/mois | Scale (autoscaling 2–4 CU) : ~69–140 $/mois | Scale (4–8 CU + read replica) : ~180–350 $/mois |
| **Upstash Redis (cache + rate limit)** | Free / Pay-as-you-go : 0–10 $/mois | ~15–30 $/mois | ~30–60 $/mois |
| **Cloudflare R2** | 0–5 $/mois (egress gratuit) | ~10–25 $/mois | ~20–50 $/mois |
| **Agora RTC (Lives)** | ~10–30 $/mois (selon minutes) | **Variable forte** : ~0,99 $ / 1 000 min audio ou ~3,99 $ / 1 000 min vidéo HD (ex. 1 live d'1h avec 1 000 spectateurs ≈ 240 $) | **Très variable** : prévoir plafonds et bascule audio-only sur réseau faible |
| **Total estimé (hors gros pics Agora)** | **~50 – 85 $/mois** | **~155 – 315 $/mois** | **~380 – 760 $/mois** |

---

## 7. Points marqués « NON VÉRIFIÉ » (accès externe ou préproduction requis)

- Capacité réelle mesurée par paliers k6 (50 → 10 000 VU) : **NON VÉRIFIÉ** (pas de préproduction isolée).
- Scores Lighthouse Mobile réels (LCP, INP/TBT, CLS) sur réseau 4G lent : **NON VÉRIFIÉ**.
- Configuration console GitHub (2FA, branch protection), console Neon (région, autoscaling, PITR, rôle applicatif), console Vercel (plan, Firewall, Spend Alerts), console Cloudflare R2 (CORS réel du bucket) : **NON VÉRIFIÉ** (accès tableau de bord propriétaire requis).
- Scan complet de l'historique Git via `gitleaks` : **NON VÉRIFIÉ** (`gitleaks` non installé localement).
