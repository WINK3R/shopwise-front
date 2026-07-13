# ShopWise Frontend

Application Angular de gestion des clients, rendez-vous et programmes de fidélité pour plusieurs commerces.

## Prérequis

- Node.js 24.16.0 (`nvm use` utilise le fichier `.nvmrc`)
- npm 11
- Backend ShopWise disponible sur `http://localhost:8080` pour utiliser les données réelles

## Démarrage

```bash
nvm use
npm install
npm start
```

Le serveur Angular est disponible sur `http://localhost:4200`. Les requêtes `/api` sont transmises au backend par `proxy.conf.json`, afin de conserver les cookies de session et la protection XSRF.

Le compte initial créé par le backend local est :

- Email : `owner@shopwise.local`
- Mot de passe : `Shopwise123!`

Les commerces et rôles affichés sont ceux renvoyés par la session backend. Le frontend ne transforme pas un refus `401/403` en session de démonstration.

## Multi-commerce

- La carte située en haut de la sidebar ouvre la liste des commerces accessibles.
- Le commerce choisi devient le contexte de toutes les pages et requêtes métier.
- Le contexte actif est conservé localement entre deux visites.
- Un propriétaire peut créer un commerce et inviter des responsables ou employés depuis « Commerce & équipe ».
- Les permissions sensibles restent contrôlées par le backend ; l’interface masque également les actions indisponibles.

Le contrat attendu est documenté dans `docs/openapi.yaml`. Les réponses de session fournissent le compte connecté et ses rattachements aux commerces.

## Vérifications

```bash
npm test -- --watch=false
npm run test:coverage
npm run test:report
npm run build
```

La commande de couverture exécute les tests une seule fois et échoue si les
instructions, branches, fonctions ou lignes passent sous 60 %. Le rapport HTML
détaillé est généré dans `coverage/shopwise-front/index.html`.

La commande `npm run test:report` régénère le
[rapport de tests frontend](docs/rapport-tests-frontend/index.html), versionné dans le
dépôt. Pour le consulter avec ses ressources générées, lancer
`npm run test:report:view`, puis ouvrir
`http://localhost:4173/rapport-tests-frontend/`. Ce rapport présente les
pourcentages globaux et le détail de couverture de chaque fichier source.
