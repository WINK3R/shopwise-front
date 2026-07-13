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

## Conteneurs Docker

Le dépôt contient les éléments suivants :

- `Dockerfile` construit l'application Angular puis la sert avec Nginx ;
- `nginx.conf` gère le routage de la SPA et transmet `/api` au backend ;
- `docker-compose.yml` orchestre PostgreSQL, le backend et le frontend.

Construire et tester l'image frontend localement :

```bash
docker build -t shopwise-frontend:local .
```

Pour l'utiliser temporairement avec Compose, définir `FRONTEND_IMAGE=shopwise-frontend:local` dans `.env`. En production, Compose ne construit aucune source : il télécharge les deux images produites indépendamment par les pipelines frontend et backend.

Le backend étant dans un dépôt indépendant, son Dockerfile et sa pipeline CI/CD doivent rester dans ce dépôt. Cette pipeline frontend ne lit pas les sources backend et ne publie jamais son image. Le seul contrat entre les deux déploiements est la variable `BACKEND_IMAGE` de Docker Compose et l'accès HTTP au port interne `8080`.

## Pipeline CI/CD frontend

La pipeline `.github/workflows/ci-cd.yml` est exécutée :

- sur chaque pull request vers `main` : installation, tests, couverture et build ;
- sur chaque push vers `main` : mêmes contrôles, puis publication de l'image DockerHub ;
- sur chaque tag `v*` et lors d'un lancement manuel : contrôles et publication de l'image.

Deux artefacts téléchargeables sont conservés pendant 14 jours dans la page du workflow :

- `couverture-frontend-*`, contenant le rapport HTML de couverture ;
- `build-frontend-*`, contenant les fichiers Angular compilés.

L'image DockerHub reçoit un tag immuable `sha-<commit>`. Sur `main`, elle reçoit aussi `latest`, et un tag Git tel que `v1.0.0` est repris tel quel.

## Configuration concrète sur GitHub pour le frontend

1. Créer sur DockerHub un dépôt public ou privé nommé `shopwise-frontend`.
2. Dans DockerHub, ouvrir **Account settings > Personal access tokens**, créer un token avec les droits **Read & Write**, puis copier sa valeur.
3. Sur GitHub, ouvrir le dépôt frontend, puis **Settings > Secrets and variables > Actions > New repository secret**.
4. Ajouter exactement ces deux secrets :
   - `DOCKERHUB_USERNAME` : le nom du compte DockerHub qui possède `shopwise-frontend` ;
   - `DOCKERHUB_TOKEN` : le token DockerHub créé à l'étape précédente, et non le mot de passe du compte.
5. Ouvrir **Settings > Actions > General** et vérifier que les Actions sont autorisées. Les permissions par défaut peuvent rester en lecture : la pipeline n'a besoin que de lire le dépôt et s'authentifie directement auprès de DockerHub.
6. Vérifier que la branche principale s'appelle bien `main`. Si elle porte un autre nom, remplacer les deux occurrences de `main` dans `.github/workflows/ci-cd.yml`.
7. Commiter et pousser les fichiers. Ouvrir ensuite l'onglet **Actions**, choisir **Frontend CI/CD**, puis ouvrir l'exécution pour suivre les jobs.
8. Pour télécharger la couverture, ouvrir une exécution terminée et utiliser la section **Artifacts** en bas de sa page.
9. Après le premier push réussi sur `main`, vérifier sur DockerHub la présence de `VOTRE_COMPTE_DOCKERHUB/shopwise-frontend:latest` et du tag `sha-*`.

Pour empêcher une fusion si les tests échouent, ouvrir **Settings > Branches** (ou **Rules > Rulesets**), protéger `main`, activer **Require status checks to pass before merging**, puis sélectionner le contrôle **Tests, couverture et build** après sa première exécution.

## Déploiement avec Docker Compose

Prérequis sur le serveur : Docker Engine avec le plugin Compose, accès aux images DockerHub et ports HTTP ouverts. Copier `docker-compose.yml` et `.env.example` sur le serveur, puis préparer la configuration :

```bash
cp .env.example .env
```

Modifier `.env` avec les vrais noms d'images et un mot de passe PostgreSQL fort. Si les dépôts DockerHub sont privés, s'authentifier avant le déploiement :

```bash
docker login
```

Lancer ou mettre à jour l'application :

```bash
docker compose pull
docker compose up -d
docker compose ps
```

L'application est exposée sur `http://ADRESSE_DU_SERVEUR` par défaut. Le navigateur appelle `/api` sur la même origine ; Nginx transmet ces requêtes au conteneur `backend`, qui n'est donc pas exposé directement sur Internet.

Consulter les journaux ou arrêter l'application :

```bash
docker compose logs -f
docker compose down
```

La commande `docker compose down` conserve les données PostgreSQL. Ne pas ajouter `--volumes` en production, car cette option supprime le volume de base de données.

Pour déployer une version déterministe plutôt que `latest`, placer par exemple les tags suivants dans `.env`, puis relancer `docker compose pull` et `docker compose up -d` :

```dotenv
FRONTEND_IMAGE=VOTRE_COMPTE_DOCKERHUB/shopwise-frontend:sha-abcdef1
BACKEND_IMAGE=VOTRE_COMPTE_DOCKERHUB/shopwise-backend:sha-abcdef1
```
