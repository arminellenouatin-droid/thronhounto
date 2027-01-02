# PLAN DE CORRECTION PRIORISÉ — THRON HOUNTO
*(À exécuter uniquement après votre accord écrit « OK, corrige » — 100 % compatible avec vos plans gratuits actuels)*

---

## Priorité 1 — CRITIQUE (À faire avant toute ouverture publique large)
1. **`AUD-01` — Historique Git (`variablesecurise.md`)** :
   - **Action côté utilisateur** : vérifier si le dépôt GitHub est **Privé** (recommandé) et renouveler toute clé qui aurait figuré dans l'ancien commit `variablesecurise.md`.
   - **Action technique** (avec votre accord explicite) : nettoyer l'historique Git si nécessaire.

## Priorité 2 — ÉLEVÉE (Sécurité API & Dépendances)
2. **`AUD-02` — Compléter Rate-Limit & CSRF sur les 3 routes restantes** *(Effort : 20 min, 0 €)* :
   - Ajouter `checkRateLimit` dans `src/app/api/admin/saas/route.ts` et `src/app/api/webhooks/kkiapay/route.ts`.
   - Ajouter `verifySameOrigin` + `checkRateLimit` dans `src/app/api/auth/logout/route.ts`.
3. **`AUD-03` — Dépendances production (`postcss` / `next`)** *(Effort : 15 min, 0 €)* :
   - Vérifier la dernière version corrective de `next@15.5.x` (sans casser React 19) ou documenter la fenêtre de migration vers `next@16`.

## Priorité 3 — MOYENNE (Accessibilité WCAG 2.2 AA, Performance TBT & Conformité)
4. **`AUD-05` — Corriger les 3 violations axe-core sérieuses** *(Effort : 30 min, 0 €)* :
   - Rehausser le contraste des textes `text-slate-400` sur fond clair dans `LigneeLandingView.tsx` et `TogounFeed.tsx` (`>= 4.5:1`).
   - Ajouter `tabIndex={0}` et `role="region" aria-label="Statistiques"` sur le carrousel horizontal de `LigneeLandingView.tsx`.
5. **`AUD-06` — Réduire le TBT sur `/` sous 200 ms** *(Effort : 1 h, 0 €)* :
   - Charger les modales secondaires de `TogounFeed.tsx` uniquement à l'ouverture (`next/dynamic`) pour alléger le thread principal sur mobile.
6. **`AUD-08` — Droit à l'effacement (APDP Bénin) & Alertes** *(Effort : 45 min, 0 €)* :
   - Ajouter une option « Demander la suppression de mon compte » dans `UserProfileDashboard.tsx` + enrichir `/confidentialite` avec les rubriques APDP Bénin.

## Priorité 4 — ÉVOLUTION QUAND LE TRAFIC DÉPASSERA 250–500 VU (Hors plan gratuit)
7. **`AUD-04` & Charge 1 000–5 000 VU** *(À déclencher uniquement quand vous passerez aux plans payants)* :
   - Activer Upstash Redis (rate-limit distribué + cache lectures), Neon Launch/Scale, Vercel Pro, et budget Agora Live.
