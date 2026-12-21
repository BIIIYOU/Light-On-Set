# PLAY-STORE.md — mettre « Light on set » sur le Play Store

Guide opérationnel écrit le 2026-12-21, le jour où tout a été préparé :
dépôt GitHub Pages en ligne, TWA rebâti, visuels et textes fabriqués.
Ce qui se fait **dans le navigateur** (les tiens) vs **sur le PC** (ceux
de l'agent) est marqué. L'ordre des sections est l'ordre des étapes.

---

## 0. Inventaire du matériel prêt

| Élément | Où | État |
|---|---|---|
| **AAB signé** (versionCode 3) | `android/app-release-bundle.aab` | rebuilt 2026-12-21, host `biiiyou.github.io`, chemin `/Light-On-Set/` |
| Feature graphic 1024×500 | `tools/shot-feature.png` | capturé (icône + titre + capture téléphone) |
| Captures téléphone ≥ 2 | `tools/shot-dev-phone-plan.png`, `phone-pal`, `phone-hub`, `phone-dossier` | 780×1688 px (390×844 dsf2) — 4 dispo, il en faut 2 |
| Captures tablette (option) | `tools/shot-dev-tab-plan.png`, `tab-land` | 1640×2360 px |
| Icône 512×512 | `icons/icon-512.png` | déjà au dépôt, servie |
| Politique de confidentialité | `confidentialite.html` → `https://biiiyou.github.io/Light-On-Set/confidentialite.html` | page statique, écrite |
| Textes de fiche | §4 ci-dessous | prêts à copier-coller |
| assetlinks.json | `.well-known/assetlinks.json` au dépôt | empreinte de la clé d'upload ; **à remplacer** par l'app signing key après l'inscription Play (§3, §9) |
| Second dépôt `biiiyou.github.io` | à créer (§9) | assetlinks à la racine du domaine |

Rappel keystore : `android/android.keystore`, alias `android`,
mots de passe `lumaplan2026` (env `LUMAPLAN_KS_PW`), SHA-256 d'upload
`EF:DF:6E:6F:…:E2:B5:26`. **Sauvegarde hors PC recommandée** : sans ce
fichier, plus aucune mise à jour possible.

---

## 1. Compte développeur — 25 € (toi, navigateur)

1. [play.google.com/console](https://play.google.com/console) → s'inscrire
   avec le compte Google BIIIYOU → payer les **25 €** (une seule fois,
   pas un abonnement) → vérification d'identité (pièce d'identité).
2. ⚠ **Nouveau compte personnel** : règle des **12 testeurs × 14 jours**
   de test fermé avant l'accès production (§9). Le chronomètre ne démarre
   qu'au premier testeur réel — autant le prévoir dans le plan.

## 2. Créer l'application (toi)

Play Console → *Créer une application* :
- Nom : **Light on set**
- Langue par défaut : **Français (France)**
- Type : **Application** · Élément(s) : **Application** (pas jeu)
- Gratuit ou payant : choisis **Gratuit** pour le premier cycle (test
  fermé + production), puis **2 €** ensuite (§8 — ça se modifie après).
- Cases de déclaration : accepter.

## 3. Téléverser l'AAB + Play App Signing (toi, puis agent)

1. Application → *Tests* → **Tests fermés** → *Internal testing* →
   *Créer une version de test* (ou « Créer une première version »).
2. *Gérer les trackers* → téléverser **`android/app-release-bundle.aab`**
   → notes de version : « Première version — plan de lumière plateau
   vidéo. » → *Enregistrer* → *Commencer le test*.
3. Au premier téléversement, Play propose **Play App Signing** :
   accepter — *« Laisser Google signer l'application »* (recommandé).
   Ta clé `android.keystore` devient la **clé d'upload**.
4. **Agent** : Play Console → *Setup → App signing* → noter le
   **SHA-256 du certificat de l'app signing key** → le donner à l'agent
   → il remplace l'empreinte dans `.well-known/assetlinks.json` du dépôt
   `biiiyou.github.io` (§9) et pousse. La TWA vérifiée par Chrome =
   celle signée par Play.

## 4. Fiche boutique (toi — textes prêts à copier)

### Titre (30 max)
```
Light on set
```

### Description courte (80 max)
```
Plan de lumière plateau vidéo : faisceaux, bilan électrique, exports PDF/JPG.
```

### Description complète (4000 max)
```
Light on set est un plan de lumière de plateau vidéo : placez vos lumières,
vos caméras et vos sujets sur le plateau, et voyez instantanément ce qui sera
à l'image.

LE PLATEAU
Vue de dessus interactive : sujet (buste et tête), faisceaux colorés, zones
d'ombre, radar polaire, aperçu 3D du subjectif. Pinch, pan et zoom au doigt
comme à la souris.

LA BIBLIOTHÈQUE
91 lumières (Amaran, Nanlux, Astera…), 150 objectifs, 33 caméras, 21 profils
d'image, 42 modifiers — diffusions, drapeaux, grilles, caches —, 12 gels,
mobilier et mattos, trépieds, batteries V-lock. Listes déroulantes, ordre
alphabétique, recherche.

LA CAMÉRA ET L'EXPOSITION
Champ et distance focale, profondeur de champ selon le profil d'image,
balance des blancs au réglage fin (2000–10000 K), exposition par profil.

L'ÉLECTRICIEN
Bilan électrique de la scène : consommation, durée sur batterie V-lock,
câbles. Liste du matériel, shot list, positions — et export en CSV.

LES EXPORTS
Depuis la toolbar, un hub regroupe tout : dossier technique PDF, bilan
électrique PDF, plan en JPG ou PNG, radar PNG, scène en JSON (réimportable),
positions, bilan, shot list et matériel en CSV. Fichiers au nom de la scène.

PARTOUT
Application web installable (PWA) : ordinateur, tablette, téléphone. Fonctionne
hors-ligne. Synchronisation optionnelle PC ⇄ téléphone via votre propre base
Firebase (votre compte, votre configuration).

Aucun compte, aucune collecte : vos scènes restent sur votre appareil.
```
### Graphismes
- Icône : `icons/icon-512.png` (512×512)
- Feature graphic : `tools/shot-feature.png` (1024×500)
- Captures téléphone : `tools/shot-dev-phone-plan.png` + `phone-pal`
  (+ `phone-hub`, `phone-dossier` en option) — 2 minimum, 8 maximum

## 5. Questionnaire IARC / contenu (toi)

*Contenu* → se référer à l'auto-évaluation :
- **Détail** : pas de contenu utilisateur partagé, pas d'achats dans
  l'appli, pas de pub, pas de partages sociaux, pas de localisation,
  pas de mineurs → l'appli affiche des plans que l'utilisateur dessine
  sur son propre appareil.
- Réponses : « Contenu par l'application : oui (aucun contenu dynamique
  tiers) », « Partages/social : non », « Achats : non » (le prix de
  l'appli elle-même, réglé à l'étape 8, ne compte pas), « Rareté des
  images/violence/etc. : aucun » → **note visée : Everyone (3+)**.

## 6. Data safety (toi)

*Sécurité des données* → *Commencer* :
- « Votre application collecte ou partage des données utilisateurs ? » →
  **Non** (aucune donnée ne quitte l'appareil ; la sync Firebase est une
  configuration optionnelle de l'utilisateur vers SA propre base — ce
  n'est pas l'éditeur qui collecte).
- Si une question porte sur le chiffrement / la suppression : « non
  concerné » côté éditeur.
- Déclaration retenue : **Aucune donnée collectée, aucune donnée
  partagée.**

## 7. Politique de confidentialité (toi)

URL à coller : `https://biiiyou.github.io/Light-On-Set/confidentialite.html`
(page déjà écrite et servie — aucune donnée ne quitte l'appareil).

## 8. Prix — 2 € (toi, après la production)

*Distributeurs et prix* (ou *Monétisation*) :
- Pays : tous (ou la France d'abord).
- *Tarif* : **Payant** → prix **2 €** (Google retient ~15 % sous
  1 M$/an → ~1,70 €/vente). Le passage gratuit → payant se fait sans
  réinstallation pour les acheteurs existants.

## 9. Test fermé — 12 testeurs × 14 jours + second dépôt (toi + agent)

1. **Toi** : créer le dépôt vide **`biiiyou.github.io`** sur
   [github.com/new](https://github.com/new) (Public, vide) — c'est lui
   qui porte l'assetlinks à la racine du domaine (la TWA de Play est
   vérifiée sur `https://biiiyou.github.io`, pas sur le sous-chemin
   `/Light-On-Set/`).
2. **Agent** : pousse le contenu préparé (`.well-known/assetlinks.json`
   + page d'accueil redirigeant vers `/Light-On-Set/`).
3. **Toi** : activer Pages sur ce dépôt (Settings → Pages → Deploy from
   a branch → main / (root) → Save) — ou l'agent si le token a le droit
   Pages en écriture.
4. Vérification : `https://biiiyou.github.io/.well-known/assetlinks.json`
   doit répondre 200.
5. **Toi** : Tests fermés → *Internal testing* → *Testeurs* → ajouter
   **12 comptes Google** (proches, collègues) → envoyer le **lien
   d'opt-in** → chacun installe (le TWA charge
   `biiiyou.github.io/Light-On-Set` en plein écran, icône « Light on set »).
6. **14 jours consécutifs** avec au moins un testeur actif → accès
   production accordé (un courriel de Play le confirme).

## 10. Production (toi)

*Tests → Production* → *Créer une version de production* → même AAB →
notes de version → *Revoir la production*. Examen : de quelques heures à
quelques jours → mise en ligne.

## 11. Mettre à jour l'appli ensuite

- **Contenu de l'appli** (cas le plus courant) : commit + push sur
  `Light-On-Set` → le site se ressert (service worker) → **aucun upload
  Play** — la TWA affiche la nouvelle version.
- **Vraie mise à jour binaire** : `versionCode` +1 dans
  `android/twa-manifest.json` → `bubblewrap update --manifest
  twa-manifest.json` → `bubblewrap build …` (voir §12) → téléverser le
  nouvel AAB sur le track.

## 12. Commandes de build (agent)

```bash
# depuis android/, JDK 17 ET npm global dans le PATH (jarsigner !)
cd android
export PATH="/c/Users/cecil/AppData/Roaming/npm:/c/Users/cecil/jdk17/bin:$PATH"
export BUBBLEWRAP_KEYSTORE_PASSWORD=lumaplan2026
export BUBBLEWRAP_KEY_PASSWORD=lumaplan2026

bubblewrap update --manifest twa-manifest.json     # host/versions → projet
bubblewrap build --keystore android.keystore \
  --package fr.lumapset.lightonset \
  --android_sdk "C:/Users/cecil/.bubblewrap/android_sdk"
# sorties : app-release-signed.apk + app-release-bundle.aab (racine android/)

# vérification signature (build-tools 36.1.0)
export JAVA_HOME="/c/Users/cecil/jdk17"
/c/Users/cecil/.bubblewrap/android_sdk/build-tools/36.1.0/apksigner.bat \
  verify --print-certs app-release-bundle.aab
```
Piège du 2026-12-21 : le premier build a réussi gradle + signature de
l'APK mais **jarsigner absent du PATH** → AAB non signé. Le PATH doit
**contenir** `jdk17/bin`.