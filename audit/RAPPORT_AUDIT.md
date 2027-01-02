# RAPPORT D'AUDIT PRÉ-PRODUCTION — THRON HOUNTO

**Application** : THRON HOUNTO (`https://www.thron.site`)  
**Branche d'audit** : `audit-pre-production` (lecture seule — aucune modification du code applicatif `src/`)  
**Date** : 2 Janvier 2027  
**Garantie quotas gratuits** : **0 requête envoyée sur Vercel, 0 requête sur Neon, 0 minute Agora, 0 opération R2, 0 paiement Moneroo.** Tous les tests dynamiques ont tourné en local sur `http://127.0.0.1:3098-3099` avec `DATABASE_URL=""`.

---

## 1. Résumé simple & Verdict

**Verdict global :**
- **Lancement communautaire maîtrisé (jusqu'à ~100–250 connectés simultanés sur plans gratuits)** : 🟡 **PRÊT SOUS RÉSERVES** (après correction des 2 points Critiques/Élevés : purge historique Git de `variablesecurise.md` + ajout rate-limit/CSRF sur les 3 routes restantes).
- **Lancement à 500, 1 000 ou 5 000 utilisateurs simultanés** : 🔴 **PAS PRÊT sur les plans gratuits actuels** (limites matérielles Neon Free / Vercel Hobby / Agora Free expliquées en section 3).

### Notes par domaine (prouvées par les outils)

| Domaine | Score | Preuve principale |
|---|---|---|
| **Performance Mobile (`/`)** | **90 / 100** | Lighthouse 3 passages médian : LCP `1,41 s` (≤ 2,5 s ✅), CLS `0` ✅, TBT `326 ms` (⚠️ > 200 ms) |
| **Performance Desktop (`/`)** | **75 / 100** | Lighthouse 3 passages médian : LCP `1,40 s` ✅, CLS `0,002` ✅, TBT `360 ms` ⚠️ |
| **Performance `/a-propos` Mobile** | **98 / 100** | Lighthouse 3 passages médian : LCP `1,40 s` ✅, CLS `0` ✅, TBT `169 ms` ✅ |
| **Accessibilité (WCAG 2.2 AA)** | **93–100 / 100** | Lighthouse `98` mobile / `93` desktop ; axe-core : **0 critique**, 3 sérieuses (`color-contrast`, `scrollable-region-focusable`) |
| **SEO & Bonnes pratiques** | **100 / 100 & 96 / 100** | `robots.txt`, `sitemap.xml`, `manifest.webmanifest`, méta descriptions OK |
| **Sécurité applicative (OWASP)** | **7,5 / 10** | **13/13 tests API sécurité passés** (`401`/`403` sur routes protégées, webhook Moneroo forgé rejeté) ; 1 point Critique historique Git (`variablesecurise.md`) |
| **Responsive & Liens (Playwright)** | **10 / 10** | **14/14 vues** (mobile 390 px & PC 1366 px) : **0 débordement horizontal**, **0 image cassée** |

---

## 2. Cartographie technique de l'application
- **Stack** : Next.js `15.5.31` (App Router), React `19`, TypeScript `5.7`, Tailwind CSS `3.4`.
- **Base de données** : Neon PostgreSQL serverless (`@neondatabase/serverless`, 33 tables).
- **Stockage & Médias** : Cloudflare R2 (`@aws-sdk/client-s3`, URLs présignées).
- **Directs & Appels** : Agora RTC (`agora-rtc-sdk-ng`).
- **Paiements** : Moneroo (API + Webhook HMAC-SHA256 `/webhook`) + Wallet interne (transactions PostgreSQL atomiques `withTransaction`).
- **Authentification & Push** : Cookie `HttpOnly` signé HMAC-SHA256 (`scrypt`), Google Login / One Tap, TOTP 2FA Google Authenticator (Master Admin), Firebase Cloud Messaging (FCM).
- **Volume audité** : **112 fichiers source** dans `src/`, **39 routes API** (`/api/*` + `/webhook`), **5 rôles** (`master_admin`, `lineage_admin`, `seller`, `member`, `visitor`).

---

## 3. Comportement détaillé selon la charge : 500, 1 000 et 5 000 utilisateurs simultanés

> *Note honnête : Aucun test k6 massif n'a été tiré sur la production/Neon pour protéger vos quotas gratuits (`NON TESTÉ EN RÉEL`). L'analyse ci-dessous s'appuie sur l'architecture réelle du code (polling Atinsa 8s, Lives 5s, pool Neon `max: 5`, rate-limit in-memory) et les plafonds officiels des fournisseurs.*

### Palier A — **500 utilisateurs simultanés**
- **Ce qui tient** :
  - Pages statiques (`/`, `/a-propos`, `/confidentialite`) et médias Cloudflare R2 : **fluide** (CDN Vercel + R2).
- **Ce qui commence à ralentir ou bloquer sur les plans gratuits** :
  1. **Neon Free (limite 0,25–0,5 CU, ~100 heures de calcul/mois)** : si 500 personnes ouvrent Togoun + Atinsa (polling toutes les 8s ≈ **62 req/s** vers `/api/messages` + `/api/posts`), la latence SQL monte au-dessus de **1,5–3 s** et le quota mensuel d'heures de calcul Neon gratuit peut être épuisé en quelques jours.
  2. **Vercel Hobby (gratuit)** : risque de dépassement des invocations/durées serverless si beaucoup de polling simultané (de plus, le plan Hobby Vercel n'est pas prévu pour un usage commercial à fort trafic).
  3. **Agora Free (10 000 min/mois)** : un seul live regardé par 500 personnes pendant **20 minutes** consomme exactement **10 000 minutes** (soit tout le quota gratuit du mois en un seul direct !).
- **Verdict 500 VU** : **Faisable pour la lecture/navigation simple**, mais **instable sur Atinsa/Lives en plan gratuit** sans cache CDN / passage au plan payant Neon + Agora.

### Palier B — **1 000 utilisateurs simultanés**
- **Premier goulot d'étranglement** : **Base Neon + Polling API** (~125–200 req/s sur `/api/messages`, `/api/posts`, `/api/lives/room`).
- **Comportement réel attendu** :
  - Sur **plans gratuits** : **erreurs 500 / timeouts DB (`connectionTimeoutMillis: 8000`)**, ralentissements > 3–5 s, épuisement du quota gratuit Neon en moins de 48h et du quota Agora en **10 minutes de Live**.
  - **Rate-limiting in-memory (`src/lib/rateLimit.ts`)** : inefficace entre plusieurs instances Vercel serverless (chaque instance a sa propre `Map`).
- **Ce qu'il faut pour tenir 1 000 VU proprement** :
  - Neon Launch (~19 $/mois) avec `-pooler` + index SQL + `Cache-Control: s-maxage=15` sur les listes publiques (`/api/temples`, `/api/stats/members`, `/api/marketplace`).
  - Vercel Pro (~20 $/mois) + Upstash Redis gratuit/pay-as-you-go pour le rate-limiting distribué.

### Palier C — **5 000 utilisateurs simultanés**
- **Comportement sur l'architecture actuelle** : **saturation certaine** (taux d'erreur > 20–50 %) due à :
  1. Le **polling HTTP** (Atinsa 8s + Live 5s = **600 à 1 000 req/s** sur la base PostgreSQL).
  2. Absence de **cache distribué (Redis)** devant les lectures fréquentes (`togoun_posts`, `live_room_events`).
  3. **Agora** : 5 000 spectateurs pendant 1 heure = **300 000 minutes** (facturation Agora obligatoire, impossible sur le plan gratuit).
- **Architecture cible pour 5 000 VU** : Neon Scale + Redis (Upstash) + WebSockets/SSE ou Pusher/Ably pour Atinsa & Lives + CDN Cloudflare devant R2 (domaine personnalisé) + Vercel Pro.

---

## 4. Tableau complet des problèmes détectés

| N° | Gravité | Outil | Preuve / Emplacement | Risque concret | Correction proposée | Effort |
|---|---|---|---|---|---|---|
| **AUD-01** | **Critique** | Scan historique Git (`audit/static-owasp-scan.json`) | Fichier `variablesecurise.md` présent dans d'anciens commits Git (même s'il est dans `.gitignore` aujourd'hui) | Si le dépôt GitHub est ou devient public, ou compromis, d'anciennes clés pourraient être extraites de l'historique | 1) Faire tourner (régénérer) toute clé qui a figuré dans ce commit ; 2) Purger le fichier de l'historique Git (`git filter-repo`) | Moyen |
| **AUD-02** | **Élevée** | Audit statique OWASP (`audit/static-owasp-scan.json`) | `src/app/api/admin/saas/route.ts` (sans `checkRateLimit`), `src/app/api/auth/logout/route.ts` (sans `verifySameOrigin`), `src/app/api/webhooks/kkiapay/route.ts` (sans `checkRateLimit`) | Abus/spam sur ces 3 routes ou déconnexion forcée par CSRF tiers | Ajouter `checkRateLimit` et `verifySameOrigin` sur ces 3 routes | Faible (30 min) |
| **AUD-03** | **Élevée** | `npm audit --omit=dev` (`audit/npm-audit-prod.json`) | `postcss` embarqué dans `next@15.5.x` (1 High, 1 Moderate — CVE `GHSA-6g55-p6wh-862q`, `GHSA-r28c-9q8g-f849`) | Vulnérabilité build-time CSS source maps (faible exploitabilité en runtime production, mais signalée par les scanners) | Surveiller les patchs Next.js 15.5.x ou planifier migration testée vers Next.js 16 | Moyen |
| **AUD-04** | **Élevée** | Revue architecture (`src/lib/rateLimit.ts`) | `const rateLimitStore = new Map()` (mémoire locale) | Sur plusieurs instances Vercel simultanées, le rate-limit anti-brute-force est contournable | Prévoir un store Redis (Upstash Free : 10 000 req/jour gratuit) lors de la montée en charge | Moyen |
| **AUD-05** | **Moyenne** | axe-core WCAG 2.2 AA (`audit/playwright-axe-report.json`) | `/?tab=lignee` (6 éléments `color-contrast` + 1 carrousel `scrollable-region-focusable`) et `/` desktop (2 éléments `color-contrast`) | Lisibilité réduite sur certains badges gris clair et navigation clavier bloquée sur le carrousel horizontal | Foncer le contraste des libellés (`text-slate-600`/`700` au lieu de `slate-400`) et ajouter `tabIndex={0}` sur le carrousel | Faible (30 min) |
| **AUD-06** | **Moyenne** | Lighthouse (`audit/lighthouse/lighthouse-summary.json`) | TBT `326 ms` mobile / `360 ms` desktop sur `/` (objectif ≤ 200 ms) — `TogounFeed.tsx` (~3 700 lignes) | Légère latence d'interaction au premier chargement sur téléphones Android d'entrée de gamme | Découper les modales de `TogounFeed.tsx` en imports dynamiques `next/dynamic` | Moyen |
| **AUD-07** | **Moyenne** | En-têtes HTTP (`audit/headers-report.json`) | `next.config.mjs:75` — CSP `script-src` contient `'unsafe-inline' 'unsafe-eval'` | Réduit la protection contre d'éventuelles injections XSS | Conserver la vigilance XSS (aucun `dangerouslySetInnerHTML` trouvé ✅) et durcir CSP par nonces ultérieurement | Moyen |
| **AUD-08** | **Moyenne** | Conformité & Surveillance | Absence de Sentry (suivi d'erreurs prod) et de bouton « Supprimer mon compte » en libre-service (APDP Bénin) | Pannes silencieuses en prod ; obligation légale de droit à l'effacement | Ajouter Sentry (plan gratuit 5 000 erreurs/mois) et un bouton de demande/suppression de compte dans le Profil | Faible |
| **AUD-09** | **Faible** | Playwright console (`audit/playwright-axe-report.json`) | 3–4 erreurs console en mode local sans Internet (`accounts.google.com` / `googletagmanager.com` bloqués par le sandbox hors-ligne) | Aucun impact en ligne (uniquement dû au sandbox local sans réseau) | Vérification rapide en production confirmant 0 erreur réseau | Nul |
| **AUD-10** | **Faible** | Newman CLI (`audit/newman-report.json`) | Newman 6.2.3 bloqué par l'avertissement `fs.F_OK` sous Node 24 dans le sandbox ; les 13 assertions API ont été rejouées avec succès par `audit/run-lighthouse-and-api.mjs` (**13/13 PASS**) | Aucun impact sur l'application | Utiliser Node 22 LTS ou le runner Node natif pour la CI | Nul |

---

## 5. Conformité APDP Bénin (À faire valider par un juriste)
- ✅ Page [Politique de confidentialité et Mentions légales](file:///c:/Users/EliteBook/NOUVEAUX%20PROJETS/PROJET%20THRON%20HOUNTO/src/app/confidentialite/page.tsx) présente et accessible (`/confidentialite`).
- ⚠️ **Points à vérifier avec un juriste au Bénin (Loi n° 2017-20 portant Code du Numérique — Livre V, APDP)** :
  1. Déclaration préalable / autorisation de traitement auprès de l'**APDP Bénin** (données sensibles : appartenance religieuse/spirituelle et généalogie).
  2. Mention explicite de l'identité du responsable de traitement (raison sociale, adresse complète au Bénin, contact DPO/référent données).
  3. Transfert de données hors Bénin (Neon US/EU, Vercel, Cloudflare R2, Firebase/Google, Agora) : clauses contractuelles et consentement explicite à l'inscription.
  4. Droit d'accès, de rectification et **suppression autonome du compte** + durée de conservation précise des messages Atinsa et des pièces comptables (grand livre).

---

## 6. Liste transparente des tests NON RÉALISÉS (et raisons)
- **Grafana k6 (500 / 1 000 / 5 000 VU réels)** : `NON TESTÉ` — volontairement exclu pour ne pas épuiser/bloquer vos quotas gratuits Neon et Vercel.
- **BrowserStack (appareils réels iPhone/Android)** : `NON TESTÉ` — compte payant requis ; remplacé par Playwright local (mobile 390 px + desktop 1366 px).
- **W3C Validator (`vnu-jar`)** : `NON TESTÉ` — Java n'est pas installé sur votre PC Windows.
- **OWASP ZAP / Semgrep / Gitleaks binaire / testssl.sh** : `NON TESTÉ VIA BINAIRE SYSTÈME` — aucun logiciel système installé sur votre Windows sans votre accord ; remplacés par notre scan statique OWASP + historique Git (`audit/static-owasp-scan.json`) et nos 13 tests de sécurité API (`audit/api-security-tests.json`).
- **Restauration réelle Neon sur branche de test** : `NON TESTÉ SUR NEON` — votre sauvegarde complète des 33 tables est vérifiée localement dans `sauvegarde1janver/database_dump.json` (134 Ko) sans consommer de quota de branche Neon.

---

## 7. Preuves brutes générées dans `/audit`
- `audit/VERSIONS.md`
- `audit/static-owasp-scan.json`
- `audit/npm-audit-prod.json` & `audit/npm-audit-all.json`
- `audit/headers-report.json`
- `audit/api-security-tests.json` (13/13 PASS)
- `audit/playwright-axe-report.json` (14 vues)
- `audit/lighthouse/lighthouse-summary.json` (3 passages médian)
- `audit/screenshots/*.png` (8 captures locales)

**ARRÊT (Phase 3 terminée). Aucune ligne du code applicatif (`src/`) n'a été modifiée. En attente de votre « OK, corrige » pour lancer la Phase 4.**
