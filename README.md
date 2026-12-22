# FST Notes

Application Android de consultation des notes (React Native 0.88.1 et Hermes)
et API Express 5 sous Node.js 22. Le binôme a corrigé onze constats sur la
version pédagogique initiale. Les essais sur appareil restent à compléter.

> **Charte éthique du mini-projet**
>
> Les manipulations sont limitées à FST Notes en laboratoire isolé, avec
> des données fictives, dans le respect des lois marocaines 07-03, 09-08 et
> 05-20. La décompilation, l'interception et l'instrumentation d'applications
> tierces sont exclues de ce travail. Ne publiez ni secrets, ni jetons, ni
> captures contenant des données personnelles. Gardez l'API hors des réseaux ouverts.

```
app/       Application React Native (Android)
backend/   API Express (port 3000)
```

## Prérequis

- Node.js 22 (22.13.0 ou plus récent dans cette version majeure), npm et Bash.
- Pour Android, Android Studio, un JDK compatible avec Gradle (17 en CI,
  21 lors du build local), Android SDK avec Platform 37 et Build-Tools 37.0.0,
  Platform-Tools (`adb`) et un émulateur. Configurez `ANDROID_HOME`.
- Docker et Docker Compose v2 ou supérieur pour le lancement conteneurisé.
  Les commandes locales de configuration du compte admin utilisent Node.js.

Lancez les commandes depuis la racine du dépôt, sauf indication contraire.
Choisissez une seule instance de l'API sur le port 3000.

## Synthèse des corrections

| Constats | Décision et résultat |
|---|---|
| FST-003, FST-007 | L'API sélectionne le dossier selon l'identité authentifiée et réserve l'export au rôle administratif. |
| FST-005, FST-006 | Les secrets historiques ont été renouvelés ou retirés. Le client ne reçoit plus de clé administrative. |
| FST-009, FST-011 | Le serveur vérifie les JWT, limite leur durée à 15 minutes et peut révoquer une session. Les dépendances sont verrouillées. |
| FST-001, FST-008 | Le jeton passe par Keychain, le profil reste en mémoire et les anciennes entrées sont supprimées. |
| FST-002, FST-004 | L'origine est fixe par variante. La release exige HTTPS et les liens de reconfiguration sont supprimés. |
| FST-010 | La signature de distribution est séparée du debug. R8 et la réduction de ressources sont activés. |

## 1. Lancer l'API

Prérequis : Node.js 22. Le serveur charge `backend/.env` au démarrage.
Ne réutilisez pas les secrets de l'archive. Le fichier local est ignoré par Git.

```bash
cd backend
npm ci
npm test
```

### Configuration initiale et remplacement du mot de passe administrateur

Depuis `backend/`, sous Bash, exécutez le bloc suivant pour une nouvelle
installation ou pour définir votre propre mot de passe administrateur.
Choisissez un mot de passe unique de 16 caractères minimum et 72 octets maximum.
La saisie reste masquée. La commande conserve la clé JWT si elle existe déjà,
et en génère une de 32 octets aléatoires pour une nouvelle installation.
L'adresse administrative par défaut est `admin@fstt.lab`. Chaque instance
du laboratoire possède un compte administratif à réserver à une seule personne.

```bash
(
  set +x
  umask 077
  read -r -s -p "Nouveau mot de passe administrateur : " admin_password || exit 1
  printf '\n'
  printf '%s' "$admin_password" | node -e '
    const fs = require("node:fs");
    const {randomBytes} = require("node:crypto");
    const password = fs.readFileSync(0, "utf8");
    if (password.length < 16 || Buffer.byteLength(password) > 72) {
      throw Error("Longueur de mot de passe invalide");
    }
    const source = fs.existsSync(".env") ? ".env" : ".env.example";
    const config = fs.readFileSync(source, "utf8");
    if (!/^ADMIN_PASSWORD_HASH=/m.test(config)) throw Error("Modèle .env obsolète");
    const hash = require("bcryptjs").hashSync(password, 12);
    const updated = config
      .replace(/^JWT_SECRET=$/m, () => "JWT_SECRET=" + randomBytes(32).toString("hex"))
      .replace(/^ADMIN_EMAIL=$/m, "ADMIN_EMAIL=admin@fstt.lab")
      .replace(/^ADMIN_PASSWORD_HASH=.*$/m, () => "ADMIN_PASSWORD_HASH=\x27" + hash + "\x27");
    fs.writeFileSync(".env.tmp", updated, {flag: "wx", mode: 0o600});
    fs.renameSync(".env.tmp", ".env");
  '
)
npm start
```

Pour renouveler la clé JWT, videz uniquement la valeur de `JWT_SECRET` dans le
fichier local avant de relancer cette procédure. Redémarrez le serveur après
tout changement. Le fichier `.env.example` doit rester sans secret.

### Docker local

Après configuration de `backend/.env` pour le laboratoire
(`NODE_ENV=development`, port 3000, variables TLS vides), arrêtez l'API
lancée par `npm start` avant d'exécuter ces commandes depuis la racine.

```bash
docker compose config --quiet
docker compose build
docker compose up -d --wait
docker compose ps
```

Si le DNS du réseau de construction Docker ne résout pas le registre npm
(`EAI_AGAIN`) alors que l'hôte y accède, sous Linux vous pouvez exécuter
`FST_BUILD_NETWORK=host docker compose build` pour ce projet de confiance.
Cette option donne aux étapes de construction accès au réseau de l'hôte.
Elle ne modifie ni le réseau du conteneur lancé ni les ports publiés.

Le port est publié uniquement sur `127.0.0.1:3000`. L'émulateur Android
utilise `10.0.2.2:3000`. Le conteneur s'exécute sous l'utilisateur `node`,
sans capacités Linux, avec un système de fichiers en lecture seule et sans
élévation de privilèges. Docker contrôle `/health` en HTTP dans le conteneur.
Ce profil Compose est réservé au développement local. Les variables de
`backend/.env` sont injectées au démarrage et exclues du contexte de build.
Évitez de publier la sortie détaillée de `docker compose config`, qui peut
contenir les valeurs résolues.

Vérification : ouvrir http://localhost:3000/health

### Sessions et autorisations

Après `POST /api/login`, les requêtes authentifiées utilisent un jeton Bearer
valable 15 minutes. Les sessions sont propres au processus, en mémoire.
Le redémarrage déconnecte tous les utilisateurs. Pour le laboratoire, lancez
une seule instance. La connexion est limitée à 20 échecs par adresse IP sur
15 minutes. Les tests utilisent des clés éphémères indépendantes de `.env`.

| Route | Comportement |
|---|---|
| `GET /api/me` | Profil de la session active |
| `GET /api/me/grades` | Notes du seul étudiant connecté |
| `GET /api/students/:id/grades` | Compatibilité mobile, 200 si propriétaire, 403 si autre identifiant valide, 400 si format invalide |
| `GET /api/admin/export` | Export des étudiants réservé au rôle administratif |
| `POST /api/logout` | Révocation de la session courante, réponse 204 |

Une session manquante, invalide, expirée ou révoquée entraîne une réponse 401.
Le client corrigé ne conserve que le jeton dans le stockage sécurisé de
react-native-keychain. Il recharge le profil avec `GET /api/me` et les notes
avec `GET /api/me/grades`. Au démarrage il supprime les anciennes entrées
AsyncStorage, y compris l'ancienne adresse de l'API. Reconnectez-vous après
la migration. La déconnexion tente de révoquer la session avant de supprimer
le jeton local. Hors ligne, la session distante peut rester active jusqu'à
son expiration. Une panne temporaire pendant la consultation conserve le jeton.

## 2. Installer l'application

L'APK fourni par l'enseignant correspond à la version initiale. Pour tester les
corrections, reconstruisez l'application avec ses modules natifs.

### Émulateur Android en debug

Démarrez l'API avec `NODE_ENV=development` et les deux variables TLS vides.
Réservez le réseau au laboratoire. Depuis la racine, avec un émulateur ouvert,
exécutez dans un terminal :

```bash
cd app
npm ci
npm start
```

Dans un second terminal, depuis la racine :

```bash
cd app
npm run android
```

Pour compiler puis installer explicitement l'APK debug, laissez Metro ouvert
et exécutez ces commandes depuis la racine avec un seul émulateur connecté.

```bash
adb devices
(cd app/android && ./gradlew assembleDebug)
adb install -r app/android/app/build/outputs/apk/debug/app-debug.apk
adb reverse tcp:8081 tcp:8081
adb shell am start -n ma.fst.notes/.MainActivity
```

Le client debug utilise `http://10.0.2.2:3000`. La politique Android autorise
HTTP uniquement pour `10.0.2.2`, `localhost` et `127.0.0.1`, sans sous-domaines.
La variante release interdit HTTP, y compris en boucle locale.

### HTTPS et release

Dans `backend/.env`, configurez `NODE_ENV=production`, `TLS_CERT_FILE` (chaîne
de certificats PEM) et `TLS_KEY_FILE` (clé privée PEM hors dépôt). Utilisez
des chemins lisibles par le processus Node. Relancez l'API. TLS est obligatoire
hors développement et une configuration partielle bloque le démarrage.
Le client release vise par défaut `https://10.0.2.2:3000`. Avant distribution,
définissez dans `app/src/config.ts` l'origine HTTPS de votre déploiement.
Le certificat doit couvrir cette adresse et être reconnu par Android.
Le champ de configuration et les liens externes ont été retirés.

```bash
cd app
npm ci
cd android
./gradlew assembleRelease
```

### Signature et vérification de la release

Sans configuration de signature, la commande produit
`app/android/app/build/outputs/apk/release/app-release-unsigned.apk`.
Cet APK sert à vérifier la compilation, le bundle Hermes, R8 et les ressources.
Il faut le signer avant de l'installer. La variante debug garde sa clé de
développement, à considérer comme publique.

Pour signer avec une clé de distribution existante, renseignez les quatre
paramètres suivants dans l'environnement du processus Gradle ou dans
`~/.config/fst-notes/release.properties` (fichier privé, permissions `600`).
Les variables d'environnement ont priorité sur les propriétés du même nom.

| Paramètre | Valeur attendue |
|---|---|
| `FST_RELEASE_STORE_FILE` | Chemin absolu du keystore dédié, hors dépôt |
| `FST_RELEASE_STORE_PASSWORD` | Mot de passe du keystore |
| `FST_RELEASE_KEY_ALIAS` | Alias de la clé de distribution |
| `FST_RELEASE_KEY_PASSWORD` | Mot de passe de cette clé |

Une configuration partielle bloque Gradle. Avec les quatre paramètres valides,
la sortie signée est `app-release.apk` dans le même dossier. Vérifiez-la avec
`apksigner verify --verbose --print-certs` suivi du chemin de l'APK et comparez
l'empreinte au certificat de distribution attendu. Conservez en privé le fichier
`app/android/app/build/outputs/mapping/release/mapping.txt` pour décoder les traces.

Pour installer une release **déjà signée**, utilisez un émulateur distinct
de celui du debug si les certificats diffèrent. Depuis la racine, vérifiez
d'abord l'empreinte affichée avec celle du certificat attendu.

```bash
APK=app/android/app/build/outputs/apk/release/app-release.apk
"$ANDROID_HOME/build-tools/37.0.0/apksigner" verify --verbose --print-certs "$APK"
```

Uniquement après validation de l'empreinte, exécutez `adb install -r "$APK"`.
L'artefact non signé de la CI ne convient pas à cette commande.

## 3. Se connecter

Ces trois comptes étudiants sont des comptes fictifs publics du laboratoire.
Ne réutilisez jamais leurs identifiants sur un autre service.

| E-mail | Mot de passe |
|---|---|
| yassine.idrissi@etu.fstt.lab | Etudiant1! |
| imane.tazi@etu.fstt.lab | Etudiant2! |
| omar.chraibi@etu.fstt.lab | Etudiant3! |

Les données sont fictives et réinitialisées à chaque redémarrage de l'API.

## 4. Vérifications et intégration continue

Depuis la racine, exécutez les contrôles locaux après installation des dépendances.

```bash
(cd backend && npm test && npm audit --omit=dev --audit-level=high)
(cd app && npm test -- --runInBand && npm run lint && npx tsc --noEmit)
(cd app && npm audit --omit=dev --audit-level=high)
```

### Workflow Security

[security.yml](.github/workflows/security.yml) s'exécute à chaque push,
pull request et lancement manuel. Les trois contrôles sont indépendants.

- **Gitleaks** analyse l'historique Git récupéré en profondeur complète.
  L'image 8.30.1 est fixée par son empreinte. Les règles par défaut sont
  complétées pour les affectations littérales de `JWT_SECRET` et
  `ADMIN_API_KEY`. Le scan utilise `--redact=100`, ignore les commentaires
  de dérogation et ne publie aucun rapport contenant les valeurs.
- **npm audit (app)** et **npm audit (backend)** analysent les dépendances
  de production à partir des fichiers de verrouillage. Une vulnérabilité
  haute ou critique fait échouer le contrôle concerné.

Le fichier [.gitleaksignore](.gitleaksignore) contient exactement trois
empreintes de la règle `fst-credentials` pour deux anciens secrets du labo.
Deux concernent `backend/.env` dans `135e020` et une concerne l'ancienne
copie de la clé administrative dans `app/src/api.ts` dans `4ed517d`.
Le commit `d4c1deb` a supprimé le fichier. Il ne nécessite aucune exception.
Chaque empreinte lie le commit complet, le chemin, la règle et la ligne.
Une réintroduction dans un autre commit reste signalable, même au même endroit.
Les anciennes valeurs restent dans Git et doivent rester révoquées.

Pour empêcher la fusion après un échec, rendez les trois contrôles obligatoires
dans les règles de protection de la branche principale. Examinez toute
modification du workflow ou des empreintes avant fusion. Le scan ne couvre
pas les changements locaux non enregistrés dans Git.

### Workflow Build APK

[build-apk.yml](.github/workflows/build-apk.yml) conserve ses propres audits
npm. Il contrôle les chemins sensibles suivis, compile la release sans clé
de distribution et vérifie la sortie R8. L'artefact de vérification s'appelle
`fst-notes-release-unsigned-verification`.

### Limites des preuves

Les tests Jest simulent le stockage natif. La protection matérielle de la clé,
le fonctionnement sur appareil, la connexion HTTPS Android avec un certificat
reconnu et l'exécution de la release signée restent à confirmer. Une validation
locale des workflows ne démontre pas leur exécution sur GitHub Actions.
