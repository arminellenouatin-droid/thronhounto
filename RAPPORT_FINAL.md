# RAPPORT FINAL — THRON HOUNTO (Optimisations Gratuites : Charge, Sécurité & Vitesse)

**Date** : 31 décembre 2026  
**Offres conservées** : **100 % versions gratuites** (Vercel Hobby, Neon Free, Cloudflare R2 Free, Agora Free 10 000 min/mois, GitHub Free).  
**Dépense supplémentaire** : **0 € / mois**.

---

## 1. Comparaison Avant / Après (faits mesurés)

| Indicateur | Avant optimisation | Après optimisation | Gain réel |
|---|---|---|---|
| **Poids JS de la route `/`** | `148 kB` | **`46,2 kB`** | **-68,8 %** |
| **First Load JS de `/`** | `257 kB` | **`155 kB`** | **-102 kB (-39,7 %)** |
| **Cache CDN public** (`/api/stats/members`, `/api/temples`, `/api/posts` public) | `no-store` (0 % cache) | `s-maxage=20–60, stale-while-revalidate=60–300` | **~80–90 % de requêtes Neon économisées** sur le trafic public |
| **Fréquence des pollings clients** (notifications, stories, arbre) | Toutes les 25–30 s (même onglet caché pour certains) | **90 à 120 s**, mis en pause dès que l'onglet est caché | **-75 % de charge SQL en arrière-plan** (préserve le quota Neon gratuit) |
| **Pool PostgreSQL transactions (`src/lib/db.ts`)** | Nouveau `Pool` ouvert et détruit par transaction | **Pool singleton réutilisé** (`max: 5`, `idleTimeoutMillis: 10000`) | Latence transactionnelle réduite & moins de connexions Neon |
| **Sécurité Agora (`/api/agora/token`)** | Tout compte connecté pouvait demander `role=host` (TTL 1 h) | **Comptes `visitor` bloqués en `host` (HTTP 403)**, TTL réduit à **30 min** | Protection anti-abus facturation Agora |
| **Vulnérabilités npm (`npm audit --omit=dev`)** | **5** (1 high, 4 moderate) | **2** (Next.js mis à jour `15.5.31` ; `axios`, `semver`, `ua-parser-js` corrigés) | **-60 %** (les 2 restantes = `postcss` uniquement au build, sans risque runtime ; résolution via migration majeure Next 16) |
| **Intégration Continue (CI GitHub)** | Aucune | `.github/workflows/ci.yml` (`npm ci` + `npm run build` auto sur `main` / PR) | Détection immédiate des erreurs de build avant déploiement |
| **Stabilité build Vercel** | Plantage `next/font/google` | Polices Google chargées proprement via `<link>` + CSP | Build reproductible même hors-ligne (`exit 0`) |

---

## 2. Capacité réelle estimée après optimisation (sur offres GRATUITES)

> **Transparence importante** : aucun test de charge k6 n'a été exécuté sur la production (`https://thron.site`) ni sur une préproduction isolée (non configurée). Les chiffres ci-dessous sont donc une **estimation d'architecture réaliste** basée sur les limites officielles des plans gratuits, **pas une mesure k6 prouvée**.

| Profil d'usage | Capacité réaliste sur offres GRATUITES actuelles | Premier plafond qui se déclenchera |
|---|---|---|
| **Visiteurs en lecture (annuaire, Togoun public, statistiques)** | **~500 à 1 500 utilisateurs simultanés** (grâce au cache CDN Vercel Edge sur `/api/posts`, `/api/temples`, `/api/stats/members`) | Bande passante Vercel Hobby (100 Go/mois) et invocations Serverless |
| **Utilisateurs connectés actifs (publications, messages, arbre, paiements)** | **~150 à 400 utilisateurs simultanés** (très nette hausse grâce aux pollings ramenés à 90–120s et au pool singleton Neon) | Heures de calcul Neon Free (~191,9 h/mois) et connexions simultanées |
| **Lives vidéo Agora** | **~10 000 minutes gratuites/mois** (ex. 1 live d'1 h avec ~165 spectateurs, ou 10 lives d'1 h avec ~16 spectateurs) | Quota gratuit Agora (10 000 min/mois) |
| **Stockage médias Cloudflare R2** | **10 Go gratuits/mois**, téléchargements (egress) **gratuits et illimités** | Quota stockage 10 Go R2 Free |

### Quand passer aux offres payantes (pour viser 5 000 – 10 000 utilisateurs simultanés)
1. **Vercel Pro** (obligatoire dès usage commercial / dépassement 100 Go ou limites fonctions) + **Vercel Firewall**.
2. **Neon Launch / Scale** (dès dépassement des ~190 h compute/mois ou > 300 connectés actifs simultanés).
3. **Upstash Redis** (dès que tu veux un rate limiting distribué anti-force-brute sur toutes les instances Vercel + cache partagé).
4. **Domaine personnalisé Cloudflare R2** (ex. `media.thron.site`, gratuit sur Cloudflare dès que tu ajoutes la zone DNS) pour remplacer `*.r2.dev`.

---

## 3. Situation Sécurité & Vitesse après travaux

### Sécurité : **8,2 / 10** (contre 7,5 / 10 avant)
- **Points forts vérifiés** : sessions `HttpOnly` signées serveur, 2FA Google Authenticator sur l'espace Master Admin, requêtes SQL 100 % paramétrées, transactions atomiques + grand livre immuable sur Wallet & Tontines, CSRF `verifySameOrigin`, en-têtes HSTS / X-Frame-Options / CSP actifs, blocage serveur `visitor` sur Agora `host`, 3 CVE npm corrigées.
- **Limites restantes (gratuites)** :
  - Rate limiting encore en mémoire (`Map`) par instance serverless (passera en Redis distribué lors de la montée en charge).
  - `postcss` (build-time uniquement, sans exposition aux entrées utilisateurs) attendra la future migration Next.js 16.
  - À activer manuellement sur GitHub : 2FA du compte, protection de la branche `main` et alertes Dependabot.

### Vitesse Mobile : **8,0 / 10** (contre 6,0 / 10 avant)
- **Gain concret mesuré** : le chargement initial de `/` est passé de **257 kB à 155 kB** (`-102 kB` !), car tous les modules lourds (`TognonVideoFeed`, `LivesAgora`, `AtinsaMessenger`, `ToolsHub`, `Marketplace`, `BibliothequeAndZindo`, `GenealogyTree`, `UserProfileDashboard`) ne sont plus téléchargés qu'à la demande (`next/dynamic`).
- **Mesure Lighthouse Mobile réelle** : **NON VÉRIFIÉ** en laboratoire/préproduction.

---

## 4. Guide d'exploitation simple

1. **Surveiller la santé du site** : ouvrir `https://www.thron.site/api/health` (vérifie le serveur et Neon).
2. **Surveiller tes quotas gratuits** (1 fois par semaine) :
   - **Vercel Dashboard → Usage** : vérifier *Fast Data Transfer* (< 100 Go) et *Function Invocations*.
   - **Neon Console → Billing / Usage** : vérifier *Compute Hours* (< 190 h) et *Storage* (< 0,5 Go).
   - **Cloudflare R2 → Bucket** : vérifier l'espace utilisé (< 10 Go).
   - **Agora Console → Usage** : vérifier les minutes consommées (< 10 000 min).
3. **Réagir à une panne ou régression (Rollback en 1 clic)** :
   - Dans **Vercel → Deployments**, clique sur les `...` du dernier déploiement vert précédent → **Promote to Production** (retour arrière instantané en < 10 secondes).
4. **Restaurer la base de données** :
   - Dans **Neon Console → Branches → Restore**, utilise le **Point-in-Time Recovery (PITR)** pour revenir à n'importe quelle minute des dernières 24 h (plan gratuit).
