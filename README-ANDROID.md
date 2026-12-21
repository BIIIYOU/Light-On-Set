# « Light on set » sur Android — Play Store via Bubblewrap (TWA)

L'application est 100 % statique (HTML/JS/Canvas, aucune build) : elle se
transforme en vraie application Android **Trusted Web Activity (TWA)** avec
[Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap), le CLI officiel
de Google. Le manifest PWA est déjà en place (`manifest.webmanifest` : display
standalone, icônes 192/512 any+maskable, screenshots, theme-color synchronisé
avec les thèmes), et le service worker (`sw.js`, cache `lumaplan-v22`) donne
le hors-ligne.

Deux voies, de la plus simple à la plus complète :

| Voie | Prérequis | Résultat |
|---|---|---|
| **A. PWA installée** (aucune build) | un hébergement HTTPS | « Installer l'application » depuis Chrome Android |
| **B. TWA + Play Store** | Node, JDK 17, Bubblewrap | APK/AAB signé, fiche Play Store complète |

---

## Voie A — installer la PWA (dès aujourd'hui)

1. Publier le dossier sur tout hébergeur statique en HTTPS (GitHub Pages,
   Netlify, Cloudflare Pages…). Rien à configurer : `index.html` + `css/` +
   `js/` + `icons/` + `manifest.webmanifest` + `sw.js`.
2. Ouvrir l'URL dans Chrome Android → menu ⋮ → **Installer l'application**.
   L'icône apparaît sur l'écran d'accueil, plein écran, hors-ligne.

---

## Voie B — TWA signée pour le Play Store

### 0. Ce qui est déjà installé sur ce PC (2026-12-20)

- **JDK 17** (winget `Microsoft.OpenJDK.17`) →
  `C:\Program Files\Microsoft\jdk-17.0.21.103-hotspot`
- **Node.js LTS** (winget `OpenJS.NodeJS.LTS` → npm 11) → `C:\Program Files\nodejs`
- **Bubblewrap** : `npm install -g @bubblewrap/cli` → `%APPDATA%\npm\bubblewrap.cmd`
- **Android SDK** : `C:\Users\cecil\.bubblewrap\android_sdk`
  (command-line tools + `platforms;android-36` + `build-tools;36.1.0`,
  licenses déjà acceptées dans `licenses/`)
- **Bubblewrap configuré** : `C:\Users\cecil\.bubblewrap\config.json` avec
  `jdkPath` et `androidSdkPath` **pré-écrits** (chemins en slashs forward) →
  le CLI ne pose plus les questions « installer le JDK / le SDK ? »
- ⚠ `jdkPath` vaut `C:/Users/cecil/jdk17`, une **junction** (chemin sans
  espaces) vers le JDK : à la signature, core lance `java.exe` **sans
  guillemets** (apksigner puis jarsigner) — un chemin avec espaces casse le
  build (« 'C:\Program' n'est pas reconnu »). Recréer la junction si besoin :
  `New-Item -ItemType Junction -Path C:\Users\cecil\jdk17 -Target "<JDK 17>"`
- **Projet Android généré** : dossier `android/` (keystore inclus)

Si tout est déjà en place, sauter directement à l'étape 3.

### 1. Prérequis (d'après zéro)

- Node.js ≥ 18, JDK 17, Bubblewrap (commandes ci-dessus)
- **SDK Android** : le ZIP `commandlinetools-win-*.zip` de
  `dl.google.com/android/repository/` se décompresse dans
  `~/.bubblewrap/android_sdk` (racine `tools/`) ; `sdkmanager` exige alors
  `--sdk_root` explicite (sinon « Could not create settings ») :
  ```
  sdkmanager --sdk_root=<sdk> --licenses        (ou écrire licenses/ à la main)
  sdkmanager --sdk_root=<sdk> --install "platforms;android-36" "build-tools;36.1.0"
  ```
- **config.json** : `{ "jdkPath": "<JDK>", "androidSdkPath": "<SDK>" }`

### 2. Le manifeste doit être servi en HTTP(S)

`bubblewrap init` lit le manifeste **à distance** (`new URL(url)`, icônes
téléchargées depuis la même origine) — un chemin local ne marche pas.
Deux options :

- **Test local** : `node tools/serve.js` (port 8123) + tunnel cloudflared
  (`tools/.cloudflared/cloudflared.exe tunnel --url http://127.0.0.1:8123`
  → URL `*.trycloudflare.com` dans `tunnel.log`) ;
- **Définitif** : hébergement HTTPS (voir Voie A) — c'est celui qui restera
  dans l'APK publié.

### 3. Initialiser le projet Android

Deux façons :

- **Interactive** (terminal) : `bubblewrap init --manifest <URL>/manifest.webmanifest --directory android`
  → ~24 questions (hôte, URL de départ, nom, package, couleurs, icônes,
  keystore…). En non-TTY le CLI crashe (readline).
- **Scriptée** (ce qui a été utilisé) : `node tools/android-init.js <URL>/manifest.webmanifest android`
  — injecte un prompt programmé (fiches de réponses, `null` = valeur par
  défaut). Réponses retenues : package `fr.lumapset.lightonset`, keystore
  `android/android.keystore` (alias `android`, RSA, 20000 jours),
  **mots de passe keystore et clé : `lumaplan2026`** (à conserver — rien
  d'autre ne les stocke).
  ⚠ Lancer avec le `bin` du JDK dans le **PATH** (Bubblewrap appelle
  `keytool` nu).

→ produit `android/` : `app/`, `gradlew.bat`, `build.gradle`,
`twa-manifest.json`, `manifest-checksum.txt`, `android.keystore`,
`store_icon.png`.

**Correctif Windows obligatoire** (une fois, et après chaque réinstallation
de @bubblewrap/cli) : `node tools/patch-gradlew.js` — le `GradleWrapper` de
core appelle `gradlew.bat` nu, que `cmd.exe` (lancé par node) ne résout pas
dans le cwd ; le script préfixe `.\` dans `GradleWrapper.js`.

### 4. Compiler (APK + AAB signés)

```
cd android
export JAVA_HOME="<JDK 17>"
export BUBBLEWRAP_KEYSTORE_PASSWORD="<mot de passe>"   # évite les questions
export BUBBLEWRAP_KEY_PASSWORD="<mot de passe>"
bubblewrap build
```

Gradle 8.11.1 + AGP 8.9.1 (téléchargés au premier build, ~500 Mo).
Sorties : **`android/app-release-signed.apk`** (test / sideload) et
**`android/app-release-bundle.aab`** (c'est celui que demande le Play Store).

**Sideload** : copier l'APK sur le téléphone (USB ou téléchargement),
installer (« sources inconnues »). L'app ouvre l'URL du TWA — elle doit être
**joignable depuis le téléphone** (tunnel cloudflared actif, ou hébergement
définitif). Hors-ligne ensuite : le service worker sert la coquille cachée.

**Changer d'URL ensuite** (tunnel → hébergement définitif) : relancer
`android-init.js` avec la nouvelle URL (le dossier `android/` peut être
réinitialisé — le keystore est conservé s'il existe déjà), ou éditer
`twa-manifest.json` (hôte + URL) puis `bubblewrap build` (il détecte le
checksum et régénère le projet).

### 5. Asset Links (barre d'URL masquée)

Le fingerprint SHA-256 du keystore (une seule fois) :

```
"<JDK>/bin/keytool" -list -keystore android/android.keystore
```

À publier dans `https://<hébergement>/.well-known/assetlinks.json` :

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "fr.lumapset.lightonset",
    "sha256_cert_fingerprints": ["AA:BB:CC:…:FF"]
  }
}]
```

(Sinon l'APK marche quand même, avec la barre d'URL Chrome affichée —
uniquement cosmétique. Sur GitHub Pages, déposer `.well-known/assetlinks.json`
à la racine du déploiement ; Netlify/Cloudflare Pages sont plus simples.)

### 6. Play Console

1. [play.google.com/console](https://play.google.com/console) → **Créer une
   application** → nom « Light on set », langue FR, type Application,
   gratuit, « contient des pubs » = non. **25 $ une fois.**
2. **Création** : package `fr.lumapset.lightonset`, catégorie
   « Productivité » ou « Photo/Vidéo ».
3. **Fiche Store** :
   - Description courte : « Plan de lumière pour plateau vidéo : caméras,
     optiques, lumières, ombres et éclairage en direct. »
   - Description longue : voir README.md (sections catalogues + thèmes).
   - **Captures d'écran** : `icons/screenshot-{plan,3d,jour}-169.png`
     (1600×900, 16:9 — générées par `tools/crop-169.ps1` depuis les
     captures 1658×902).
   - Icône : `icons/icon-512.png`.
   - Politique de confidentialité : page simple — aucune donnée ne quitte
     l'appareil (tout est en localStorage).
4. ⚠ **Règle récente (nouveaux comptes personnels)** : l'application doit
   d'abord tourner en **test fermé avec ~12 testeurs pendant 14 jours**
   avant l'accès à la piste Production. Prévoir les adresses e-mail des
   testeurs (amis, équipe) et y faire installer l'APK/AAB de test.
5. **Tester → Production** : téléverser l'AAB, questionnaire (audience,
   contenu), envoyer en revue. **Cocher « Play App Signing »** à la
   première publication.

### 7. Mettre à jour l'app ensuite

- Côté web : pousser les fichiers (le service worker v22+ prend le relais
  au prochain chargement) — **l'APK n'est pas mis à jour**, c'est l'URL qui
  change.
- Côté Play (nouvelle fiche) : `versionCode` +1 dans `android/twa-manifest.json`
  (ou `bubblewrap update`), re-build, re-téléverser l'AAB. Même keystore.

---

## Hébergement stable (GitHub Pages) puis Play Store

(2026-12-21) — tout est préparé côté dépôt ; il ne manque que le compte
GitHub (pas à pas dans README.md, section « Hébergement GitHub Pages »).

### 8. URL stable — ce que ça change

- Le tunnel quick (et le HTTP LAN) donne une URL **jetable** : à chaque
  redémarrage du PC, nouvelle URL → l'APK TWA pointerait vers le vide
  (§7 : « l'APK n'est pas mis à jour, c'est l'URL qui change »).
- Avec GitHub Pages, l'URL est **stable** : l'APK se construit une fois,
  les mises à jour de l'appli coulent seules (service worker resservi au
  prochain chargement). La PWA s'installe aussi en HTTPS propre —
  contrairement au HTTP LAN, les fonctions installables du navigateur
  (et un futur Prompt API) l'exigent.
- Sous-chemin : l'appli est 100 % chemins relatifs →
  `https://<user>.github.io/<repo>/index.html` convient tel quel ;
  `startUrl` du twa-manifeste devient `/<repo>/index.html`.

### 9. Rebuilder le TWA contre l'URL stable

1. `android/twa-manifest.json` : `"host"` → `biiiyou.github.io`,
   `"path"` → `/Light-On-Set` (ou `startUrl` → `/Light-On-Set/index.html`),
   `"appVersionCode"` / `"appVersionName"` cohérents, `"appVersionCode"`
   +1 à chaque build.
2. `bubblewrap update --manifest android/twa-manifest.json` (ou ré-init
   scriptée : `node tools/android-init.js <url> android`, mot de passe
   keystore via l'env `LUMAPLAN_KS_PW`).
3. Build AAB (JDK 17 — junction `C:\Users\cecil\jdk17` pour apksigner)
   → téléversement Play Console.

### 10. `assetlinks.json` — vérification du domaine

Le fichier est **déjà au dépôt** (`.well-known/assetlinks.json`,
empreinte SHA-256 du keystore `android`, calculée le 2026-12-21 :
`EF:DF:…:B5:26`). Chrome l'attend à la **racine du domaine** :

- **Sous-chemin `biiiyou.github.io/Light-On-Set`** : l'origine vérifiée est
  `https://biiiyou.github.io` → il faut un **second dépôt
  `biiiyou.github.io`** contenant `.well-known/assetlinks.json` — le
  chemin `/Light-On-Set/.well-known/…` du dépôt de l'appli est trop profond.
- **Domaine perso** (recommandé pour le Play Store, ex. `lightonset.fr`,
  ~12-15 €/an chez OVH/Gandi/CF Registrar) : CNAME `lightonset.fr` →
  `biiiyou.github.io` + Pages custom domain → `.well-known/assetlinks.json`
  du dépôt répond à la racine ✓, un seul dépôt suffit.
- ⚠ **Play App Signing** : une fois activé, Google détient la clé de
  signature finale — remplacer l'empreinte du fichier par celle de
  l'**app signing key** (Play Console → Setup → App signing), pas la
  clé d'upload.

### 11. Checklist Play Store (résumé opérationnel)

- [ ] Compte développeur Google Play (**25 € une seule fois**).
- [ ] AAB signé (keystore `android` — **sauvegarde hors PC** : sans lui,
  aucune mise à jour possible).
- [ ] `versionCode` +1 à chaque téléversement (§7).
- [ ] Captures téléphone ≥ 2 : `icons/screenshot-*-169.png` (ignorées par
  git, régénérables via `tools/crop-169.ps1`) ou captures 390×844 dsf2
  de `tools/shot-dev.js` (`phone-*.png`).
- [ ] Icône 512×512 (`icons/icon-512.png` — déjà là) + **feature
  graphic 1024×500** (`tools/shot-feature.png`, régénérable via
  `node tools/shot-feature.js`).
- [ ] Fiches : titres/descriptions courtes et longues (§3), politique de
  confidentialité (URL simple — aucune donnée ne quitte l'appareil ; la
  sync Firebase est une configuration *optionnelle* de l'utilisateur,
  vers sa propre base).
- [ ] Data safety : « aucune donnée collectée » (déclarer la sync si
  retenue par la fiche).
- [ ] ⚠ Nouveaux comptes personnels : **test fermé ~12 testeurs ×
  14 jours** avant l'accès production (§4).
- [ ] **Play App Signing** activé à la première publication (§5), puis
  assetlinks avec l'app signing key (§10).

👉 **Guide complet pas à pas : [`PLAY-STORE.md`](PLAY-STORE.md)** (compte,
téléversement, fiches prêtes à copier, test fermé, production, mises à jour).

---

## Notes

- **Hors-ligne** : le cache `lightonset-vNN` sert la coquille complète ; les
  scènes vivent dans `localStorage`, donc rien ne dépend du réseau.
- **Thèmes** : la meta `theme-color` est mise à jour à chaque changement de
  thème (la barre système Android suit Nuit/Atelier/Jour).
- **Outils utilisés** : `tools/android-init.js` (init scriptée),
  `tools/patch-gradlew.js` (correctif Windows), `tools/crop-169.ps1`
  (captures Play 16:9), `tools/.cloudflared/` (tunnel de test).
- **Futur (Capacitor)** : si un jour on veut un accès natif plus profond
  (partage de fichiers, WebView dédiée), le projet Bubblewrap se convertit
  presque mot pour mot en projet Capacitor — même manifeste, même icônes.