# Versions des outils d'audit installés (Branche `audit-pre-production`)

Date : 2 Janvier 2027  
Système : Windows (PowerShell 5.1)

| Outil / Runtime | Version mesurée | Statut |
|---|---|---|
| Node.js | `v24.11.1` | ✅ Actif |
| npm | `11.6.2` | ✅ Actif |
| Git | `2.55.0.windows.3` | ✅ Actif |
| Docker | `29.0.1` | ✅ Présent |
| Lighthouse (`lighthouse`) | `13.9.1` | ✅ Installé (`devDependencies`) |
| Playwright (`@playwright/test`) | `1.66.1` | ✅ Installé (`devDependencies`) |
| axe-core (`@axe-core/playwright`) | `4.10.2` (via `package.json`) | ✅ Installé (`devDependencies`) |
| Newman (`newman`) | `6.2.3` | ✅ Installé (`devDependencies`) |
| Dependabot | `.github/dependabot.yml` | ✅ Configuré |
| Java / W3C `vnu-jar` | Non installé sur Windows | ⚠️ NON TESTÉ (Java absent) |
| BrowserStack / Sentry | Non installé (compte/payant) | ⚠️ Remplacé par Playwright local gratuit |
| Grafana k6 / OWASP ZAP / Gitleaks | Non installé sur Windows (sans accord logiciel système) | ⚠️ Remplacé par audit statique Git/OWASP + analyse de capacité 500/1000/5000 VU |
