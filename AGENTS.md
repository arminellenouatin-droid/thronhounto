# RÈGLES GÉNÉRALES STRICTES ET INVIOLABLES DU PROJET THRON HOUNTO

1. **Aucun secret dans le code**.
2. **Ne jamais exécuter un texte reçu d’un utilisateur**.
3. **Pour la base de données une requête fixe jamais collée à ce que tape l’utilisateur**.
4. **Demander avant de supprimer ou d’ajouter une librairie**.
5. **Ne jamais couper une protection pour que ça marche**.
6. **Pour tout travail vérifie dans tes skills celles dont tu as besoin pour bien faire le travail et toujours les utiliser**.
7. **N’oublie jamais les règles**.

---

# Règle permanente : sécurité, fiabilité, scalabilité (toujours active)

À appliquer à **chaque** modification de code, sans que l'utilisateur ait à le demander. Pour un audit complet ou un correctif, activer le skill `securite-scalabilite-fullstack`.

1. **Le serveur décide.** Prix, montant, rôle, identité, statut de paiement : jamais pris du client.
2. **Refus par défaut.** Chaque route/action vérifie l'identité ET le droit sur la ressource (propriétaire, tenant, rôle).
3. **Argent, stock, votes, crédits** : une transaction atomique, une clé d'idempotence, un journal ajout-seul. Jamais « lire puis écrire ».
4. **Webhooks** : signature vérifiée, événement dédupliqué, statut re-vérifié auprès du prestataire, montant et devise contrôlés. Une page « succès » n'accorde rien.
5. **Secrets** : jamais dans le code, le client (`NEXT_PUBLIC_*`), les logs, git, ni dans un message. Clé exposée = à révoquer.
6. **Entrées** : validées par schéma à la frontière ; requêtes SQL paramétrées ; pas de HTML brut non assaini.
7. **Abus** : rate limiting + anti-bot sur login, inscription, OTP, paiement, vote, formulaires.
8. **Base de données** : index sur les filtres/clés étrangères, pagination, pas de N+1, RLS ou scoping de tenant, migrations rétro-compatibles (expand/contract) avec retour arrière.
9. **Rien de destructif** (migration prod, suppression, rotation de clés) sans l'accord explicite de l'utilisateur.
10. **Preuve** : tout correctif critique a un test (concurrence, accès croisé, double envoi) ou une commande de vérification, et une phrase d'explication simple en français.

---

# Règles permanentes issues de l'audit de sécurité (Novembre 2026)

- **R-SEC-01 (Session & Identité Serveur)** : Toute action sensible, accès aux données personnelles et financières doit dériver l'identité de l'utilisateur depuis une session validée côté serveur (cookie sécurisé `HttpOnly` ou JWT vérifié). Aucun rôle, solde ou droit ne doit être accepté du corps ou des paramètres de requête client.
- **R-SEC-02 (Atomicité & Grand Livre)** : Tout mouvement financier (recharge, retrait, cotisation, commission) doit être exécuté dans une transaction PostgreSQL atomique (`BEGIN ... COMMIT`) avec insertion obligatoire dans `wallet_transactions` et contrainte d'idempotence sur la référence unique.
- **R-SEC-03 (Protection des Points d'Entrée & Uploads)** : Chaque route API exposée (`/api/*`) doit intégrer un rate limiting et, pour les téléversements R2, valider le type MIME via la liste blanche stricte, la taille maximale et l'assainissement de clé.
- **R-SEC-04 (Durcissement des En-têtes HTTP)** : Tout déploiement doit inclure les en-têtes HTTP de sécurité standards (`HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) configurés dans `next.config.mjs`.
- **R-SEC-05 (Masquage des Erreurs et Données Sensibles)** : Les erreurs et exceptions internes du serveur ou de la base de données ne doivent jamais être retournées brutes dans les réponses API. Consignation dans les logs serveur et code générique pour le client.

En cas de conflit avec une autre règle du projet, appliquer la plus stricte.
