<h1 align="center">FST Notes</h1>

<p align="center">
  <strong>Audit et remédiation d’une application Android de consultation des notes</strong><br>
  React Native 0.88.1 · Hermes · Express 5 · Node.js 22
</p>

<p align="center">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/React-Dark.svg" alt="React Native" title="React Native" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/TypeScript.svg" alt="TypeScript" title="TypeScript" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/Kotlin-Dark.svg" alt="Kotlin" title="Kotlin" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/AndroidStudio-Dark.svg" alt="Android Studio" title="Android Studio" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/Gradle-Dark.svg" alt="Gradle" title="Gradle" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/NodeJS-Dark.svg" alt="Node.js" title="Node.js" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/ExpressJS-Dark.svg" alt="Express" title="Express" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/Docker.svg" alt="Docker" title="Docker" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/Jest.svg" alt="Jest" title="Jest" width="42" height="42">
  <img src="https://raw.githubusercontent.com/tandpfun/skill-icons/7f7e691e71aec64e8354bf697835e009d1ad80f8/icons/GithubActions-Dark.svg" alt="GitHub Actions" title="GitHub Actions" width="42" height="42">
</p>

<p align="center">
  <a href="https://github.com/salim-elbourmaki/fst-notes/actions/workflows/security.yml"><img alt="Contrôles de sécurité sur main" src="https://github.com/salim-elbourmaki/fst-notes/actions/workflows/security.yml/badge.svg?branch=main"></a>
  <a href="https://github.com/salim-elbourmaki/fst-notes/actions/workflows/build-apk.yml"><img alt="Compilation Android sur main" src="https://github.com/salim-elbourmaki/fst-notes/actions/workflows/build-apk.yml/badge.svg?branch=main"></a>
</p>

<p align="center">
  <a href="docs/rapport_projet_fst-notes_secu-mobile.pdf"><strong>Lire le rapport PDF</strong></a> ·
  <a href="#installation">Installation</a> ·
  <a href="#comptes">Comptes de test</a> ·
  <a href="#securite">Corrections</a> ·
  <a href="#verification">Tests et CI</a>
</p>

Un étudiant consulte ses propres notes. Un administrateur peut exporter les dossiers.
**L’API décide des droits à partir de la session vérifiée.** Changer un identifiant
dans une requête ne suffit pas pour accéder au relevé d’un autre étudiant.

Ce projet en binôme documente **11 constats** sur une application pédagogique
volontairement vulnérable. Le [rapport](docs/rapport_projet_fst-notes_secu-mobile.pdf)
relie chaque constat aux contrôles OWASP MASVS et au Mobile Top 10 2024.

| Pour explorer le projet | Où aller |
| --- | --- |
| Client Android | [Écrans](app/App.tsx) · [Appels API](app/src/api.ts) · [Stockage de session](app/src/session.ts) |
| Serveur et droits d’accès | [API Express](backend/src/server.js) · [Tests de sécurité](backend/test/security.test.js) |
| Déploiement et contrôles | [Docker Compose](docker-compose.yml) · [GitHub Actions](.github/workflows/) |

> [!IMPORTANT]
> **Laboratoire isolé et données fictives uniquement.** La charte du projet limite
> les manipulations à FST Notes, dans le respect des lois marocaines 07-03, 09-08
> et 05-20. Toute analyse d’une application tierce sans autorisation écrite est exclue.
> Gardez les secrets, jetons, clés et captures contenant des données personnelles hors du dépôt.

<a id="installation"></a>

## Démarrer sur un émulateur Android

Les commandes utilisent Bash. Ouvrez chaque terminal à la racine du dépôt.
Le parcours conseillé utilise Docker pour l’API et un APK **Debug** pour l’émulateur.

| Outil | Configuration |
| --- | --- |
| Node.js et npm | Node.js 22 à partir de 22.13.0, y compris pour initialiser les comptes avec Docker |
| Android | Android Studio, SDK Platform 37, Build-Tools 37.0.0, Platform-Tools (`adb`), `ANDROID_HOME` et un émulateur |
| Java | JDK 17 en CI, JDK 21 utilisé pour la compilation locale |
| Conteneurs | Docker et Docker Compose v2 ou ultérieur, facultatifs si vous lancez l’API directement avec Node.js |

### 1. Préparer la configuration locale

Installez les dépendances de l’API. Les tests créent des clés éphémères et peuvent
s’exécuter avant la création du fichier `backend/.env`.

```bash
cd backend
npm ci
npm test
```

<details>
<summary><strong>Étape obligatoire au premier lancement · Initialiser le compte administrateur et la clé JWT</strong></summary>

Depuis `backend/`, exécutez le bloc Bash ci-dessous à la première installation
ou pour remplacer le mot de passe administrateur. Choisissez un mot de passe
unique de 16 caractères minimum et de 72 octets maximum. La saisie reste masquée.

Le script génère 32 octets aléatoires si la clé JWT est vide et conserve la clé
existante dans les autres cas. Le compte administratif du laboratoire est individuel.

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
```

Pour renouveler la clé JWT, videz uniquement la valeur de `JWT_SECRET` dans le
fichier local, relancez le bloc et redémarrez le serveur. Ne renseignez jamais de
valeur privée dans [le modèle](backend/.env.example).

</details>

### 2. Lancer une seule instance de l’API

**Avec Docker**, depuis la racine dans un autre terminal, gardez
`NODE_ENV=development`, le port 3000 et les deux variables TLS vides.

```bash
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
```

Le conteneur s’exécute avec l’utilisateur `node`, sans capacités Linux et sans
élévation de privilèges. Son système de fichiers racine est en lecture seule.
Docker publie le port sur `127.0.0.1:3000` et vérifie la route `/health`.

<details>
<summary>Alternative Node.js et dépannage Docker</summary>

Pour lancer directement l’API sans Docker, depuis la racine, exécutez
`npm --prefix backend start`. Le serveur charge `backend/.env`. Réservez ce mode
à un réseau de laboratoire isolé. Si le conteneur occupe le port, arrêtez-le
d’abord avec `docker compose down`.

Si Docker échoue avec `EAI_AGAIN` alors que l’hôte résout le registre npm,
vous pouvez utiliser `FST_BUILD_NETWORK=host docker compose build` sous Linux
pour ce projet de confiance, puis `docker compose up -d --wait`.
Seule la construction accède alors au réseau de l’hôte.

La configuration locale est injectée au démarrage et exclue du contexte de
construction. Évitez de publier la sortie de `docker compose config` sans
`--quiet`, car elle peut contenir des valeurs confidentielles.

</details>

**Vérification depuis l’hôte** — La commande suivante doit répondre `{"status":"ok"}`.

```bash
curl -fsS http://127.0.0.1:3000/health
```

### 3. Installer et ouvrir l’application

Utilisez le code corrigé de ce dépôt. L’APK initial fourni pour l’audit correspond
à la version antérieure aux corrections.

**Terminal Metro** — Laissez le serveur JavaScript ouvert.

```bash
cd app
npm ci
npm start
```

**Terminal Android** — Ouvrez un seul émulateur et vérifiez que son état est
`device` avant de lancer l’installation.

```bash
adb devices
cd app
npm run android
```

<details>
<summary>Compilation et installation manuelles sur une machine à mémoire limitée</summary>

Après `npm ci` dans `app/`, vous pouvez compiler avant d’ouvrir l’émulateur.
Depuis la racine du dépôt, limitez le nombre de tâches parallèles.

```bash
(cd app/android && ./gradlew assembleDebug --no-daemon --max-workers=1)
```

Démarrez ensuite l’émulateur et Metro. Utilisez `npm start -- --max-workers 1` depuis
`app/` pour limiter la mémoire utilisée par Metro. Dans un autre terminal,
depuis la racine, installez l’APK puis lancez l’activité principale.

```bash
adb -e install -r app/android/app/build/outputs/apk/debug/app-debug.apk
adb -e reverse tcp:8081 tcp:8081
adb -e shell am start -n ma.fst.notes/.MainActivity
```

</details>

<a id="comptes"></a>

### 4. Se connecter avec un compte de test

Les trois comptes étudiants ci-dessous sont publics et fictifs. Utilisez-les
uniquement dans le laboratoire. Les données sont réinitialisées au redémarrage de l’API.

| E-mail | Mot de passe |
|---|---|
| yassine.idrissi@etu.fstt.lab | Etudiant1! |
| imane.tazi@etu.fstt.lab | Etudiant2! |
| omar.chraibi@etu.fstt.lab | Etudiant3! |

**Parcours de vérification.** Consultez les notes, fermez l’application et relancez-la
pendant la durée de validité de la session. Le relevé doit réapparaître.
Déconnectez-vous et relancez l’application. Le formulaire doit rester vide.

<a id="securite"></a>

## Corrections de sécurité

| Constats | Décision ou protection | Mise en œuvre |
| --- | --- | --- |
| FST-003 · FST-007 | L’API sélectionne le dossier du titulaire et réserve l’export au rôle administratif. | [Autorisation](backend/src/server.js) |
| FST-005 · FST-006 | La clé JWT a été renouvelée. L’API abandonne la clé administrative partagée et le client ne l’embarque plus. | [Configuration](backend/.env.example) · [Client](app/src/api.ts) |
| FST-009 · FST-011 | L’API vérifie les JWT, limite leur durée à 15 minutes et révoque les sessions. Les versions npm sont verrouillées. | [Tests](backend/test/security.test.js) · [Dépendances](backend/package-lock.json) |
| FST-001 · FST-008 | Keychain conserve le jeton. Le profil reste en mémoire et les anciennes entrées AsyncStorage sont supprimées. | [Session](app/src/session.ts) |
| FST-002 · FST-004 | L’origine est fixe par variante. Le champ serveur et le lien de reconfiguration ont été retirés. | [Origine](app/src/config.ts) · [Manifeste](app/android/app/src/main/AndroidManifest.xml) |
| FST-010 | La signature de distribution est distincte de celle de développement. R8 et la réduction de ressources sont activés en Release. | [Gradle](app/android/app/build.gradle) |

### Sessions et contrôle d’accès

La connexion est limitée à 20 échecs par adresse IP sur 15 minutes.
Le serveur conserve les sessions en mémoire. Son redémarrage déconnecte tous les
utilisateurs. Une route protégée renvoie `401` lorsque la session est absente,
invalide, expirée ou révoquée.

| Méthode et route | Comportement |
| --- | --- |
| `GET /health` | Disponibilité du service |
| `POST /api/login` | Authentification et émission d’un jeton Bearer |
| `GET /api/me` | Profil associé à la session active |
| `GET /api/me/grades` | Notes de l’étudiant connecté |
| `GET /api/students/:id/grades` | `200` pour le titulaire, `403` pour un autre identifiant valide, `400` pour un format invalide |
| `GET /api/admin/export` | Export réservé à l’administration, `403` pour une session étudiante |
| `POST /api/logout` | Révocation de la session courante et réponse `204` |

Après une migration, reconnectez-vous. Le client recharge le profil et les notes
depuis le serveur. Une réponse `401` clôt la session concernée. Une panne réseau
pendant la consultation conserve le jeton. À la déconnexion, le client tente la
révocation puis le nettoyage local, même hors ligne. Si l’API est inaccessible,
la session distante peut rester valide jusqu’à son expiration.

## Android et signature

| Variante | Origine de l’API dans le laboratoire | Politique réseau | APK |
| --- | --- | --- | --- |
| Debug | `http://10.0.2.2:3000` | [HTTP limité à trois adresses](app/android/app/src/debug/res/xml/network_security_config.xml) | Clé de développement, Metro requis |
| Release | `https://10.0.2.2:3000` | [HTTP interdit](app/android/app/src/main/res/xml/network_security_config.xml), boucle locale comprise | Non signé par défaut |

Sur l’émulateur Android, `10.0.2.2` désigne la boucle locale de l’hôte.
Les exceptions Debug concernent uniquement `10.0.2.2`, `localhost` et
`127.0.0.1`, sans sous-domaines. Le profil Docker local fonctionne en HTTP.

<details>
<summary><strong>Configurer HTTPS, compiler et vérifier une Release</strong></summary>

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

</details>

<a id="verification"></a>

## Tests et intégration continue

Depuis la racine, après installation des dépendances des deux projets, exécutez les contrôles locaux.

```bash
(cd backend && npm test && npm audit --omit=dev --audit-level=high)
(cd app && npm test -- --runInBand && npm run lint && npx tsc --noEmit)
(cd app && npm audit --omit=dev --audit-level=high)
```

| Workflow | Déclenchement | Vérifications |
| --- | --- | --- |
| [Security](.github/workflows/security.yml) | Push, pull request ou lancement manuel | Gitleaks sur l’historique et deux audits npm de production |
| [Build APK](.github/workflows/build-apk.yml) | Lancement manuel ou push sur `main` touchant `app/**`, `backend/**` ou le workflow de build | Audits npm, contrôle des chemins sensibles, compilation Release et présence du fichier de correspondance R8 |

L’artefact `fst-notes-release-unsigned-verification` sert à contrôler la
compilation. Il doit être signé avec une clé dédiée avant installation.

<details>
<summary>Portée du scan Gitleaks et gestion des exceptions</summary>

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

Deux formes de lignes de test sont également autorisées par une règle
contextuelle limitée au fichier `backend/test/security.test.js`. Le chemin
et le contenu de la ligne doivent correspondre ensemble.

</details>

### Résultats observés et limites

| Périmètre | Résultat documenté pour [`416415f`](https://github.com/salim-elbourmaki/fst-notes/tree/416415f) |
| --- | --- |
| Tests locaux | 7 tests serveur et 9 tests mobiles réussis. ESLint et TypeScript sans erreur signalée. |
| Android 14 · API 34 | Connexion, consultation, restauration après arrêt et retour au formulaire après déconnexion sur émulateur Debug. |
| GitHub Actions | [Security](https://github.com/salim-elbourmaki/fst-notes/actions/runs/51350079231) et [Build APK](https://github.com/salim-elbourmaki/fst-notes/actions/runs/51350079098) réussis après fusion sur `main`. |

Les tests Jest simulent le stockage natif. La protection matérielle de la clé,
la validation HTTPS sur Android et l’exécution d’une Release signée restent
à vérifier sur appareil. Les résultats locaux de Jest et du serveur sont
distincts des contrôles exécutés par les workflows.

---

**EL BOURMAKI Salim** · **AMAZGHAR Mohamed**<br>
Master en Sciences et Techniques — Systèmes Intelligents et Cybersécurité<br>
Développement Sécurisé des Applications Mobiles · Encadrement **ZILI Hassan**

[Icônes Skill Icons](https://github.com/tandpfun/skill-icons) · [OWASP MASVS](https://mas.owasp.org/MASVS/) · [OWASP MASTG](https://mas.owasp.org/MASTG/)
