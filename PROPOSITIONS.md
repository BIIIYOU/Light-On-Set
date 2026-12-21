# PROPOSITIONS — nuit du 20 décembre 2026

> Bilan de la nuit + propositions. Ce que l'app est devenue, puis tout ce qui
> pourrait venir : modélisation du sujet, objets portés, design global,
> catalogues, idées d'outils, Android. Chaque proposition dit ce qu'elle
> apporte et ce qu'elle coûte — pour choisir à tête reposée.

---

## 0. Ce qui a été fait cette nuit

| Chantier | Livré |
|---|---|
| **1. Faisceau** | Audit des mouvements incohérents de hauteur/inclinaison : géométrie de rendu saine (H20 réfutée), c'est la **photométrie** qui commandait — specs réelles amaran relevées (Ray 70°/45°, Halo 85°, ~64-88 lm/W), écarts E@1m ≤ 1,3 % contre les mesures constructeur. |
| **2. Catalogues** | **90 lumières** (+13 : Ray 60c→660c, Halo 60x→600x, Ace 25c, LS 300d, 200d/300d), **33 caméras** (+14 : FX30, A7IV, ZV-E1, FX9, Amira, R6 Mark II/R8/R/R7, S5IIx, GH7, Z8, X-H2S…), **150 optiques** (+30 : Signature Prime MP ×8, Panchro/i Classic ×5, Batis ×4, Art 135, Sigma L-mount ×3, XF Fujifilm ×4, Leica DG 12-60…), profils N-Log/F-Log. |
| **3. Sujet assis + porté** | 5 assises avec **hauteur d'assise réelle** (chaise 0,45 / tabouret 0,46 / bar 0,75 / canapé 0,42 / fauteuil 0,45) → les yeux se recalculent `seatH + stature − 1,03` ; **9 objets portés** (micro main, perche, cravate, guitares, violon, violoncelle, sax, harmonica) dessinés en plan, 3D et aperçu ; dessin 3D de l'assise au choix (tabouret 3 pieds, chaise, canapé accoudoirs). |
| **4. Dessins matériels** | Trépieds 3D détaillés (jambes 2 tronçons, verrous, entretoises, embouts, moyeu, tête + poignée de pan) — lumière ET matériel ; **magic leg** (jambes courtes écartées, bol + plaque), **C-stand/combo** (récepteur + fût, rotule à molettes, bras + disques contrepoids, combo doublé) distingués ; **boom** (colonne 2 étages, molette, pince + micro) ; **pied de micro** (socle, collier, micro incliné) ; **tissus ressuscités** (la branche « flag » était morte depuis un ancien refactoring : drapeau, floppy, soie avec trame, cadre diffusion — pied 3 jambes + tête grip) ; disque à rim intérieur ; brique/sac/roulotte différenciés ; étiquettes sur tous les pieds. |
| **5. Design + Android** | **3 thèmes** commutables (Nuit / Atelier bois chaud / Jour clair) persistés, anti-flash au chargement, meta theme-color synchronisée (barre Android suit le thème) ; manifest renforcé (3 captures Play Store) ; **sw v13** ; guide complet **README-ANDROID.md** (PWA immédiate ou TWA Bubblewrap → Play Store). |

Outils de vérification créés ou étendus : `verify-catalogs.js` (comptes, ids,
E@1m contre mesures constructeur), `probe-subject.js` (hauteurs/assises/portés),
`probe-gear.js` (20 matériels, plan + 3D), `shot-themes.js` (sanity thèmes +
captures). Tous au vert.

---

## 1. Modélisation du sujet — panel de propositions

Le sujet actuel est un **buste** : tête paramétrable (sexe, lunettes, coiffure,
barbe, peau) + épaules/torse. Pas de jambes, pas de bras — c'est ce qui le
rend lisible en plan et en aperçu, et c'est aussi ce qui limite : un sujet
assis doit « flotter » sur son assise, un objet porté ne tient dans rien.

Six pistes, de la plus chère à la moins chère :

### V1 — Buste actuel (référence)
Ce qui existe. Lisible à toutes les distances, 0 régression. Sert de socle à
toutes les variantes ci-dessous (elles l'étendent, pas ne le remplacent).

### V2 — Buste + bras articulés  ⭐ recommandé en premier
Deux bras simples (cylindres épaule→coude→main, 2 poses préréglées : **le long
du corps** et **levés/tiennent**). Coût : moyen (géométrie 3D + glyphe plan).
Bénéfice : l'objet porté **tient vraiment** (micro à main dans la main levée,
guitare calée sur l'épaule), le sujet assis a des mains posées sur les genoux.
C'est le meilleur rapport lisibilité/effort.
→ **FAIT** (inspecteur sujet, ligne « Bras » : *Le long du corps* / *Levés,
mains devant* ; bras à deux segments — manche chemise, avant-bras et main en
teintes peau — partagés entre l'aperçu corps entier et la vue 3D ; gros plan
et glyphe plan volontairement sans bras : hors cadre / vue de dessus).
**Lisibilité** (2026-12-20) : liserés sombres sous chaque segment, casquette
d'épaule, manche plus foncée que le buste (shirtL·0,62), bras écartés, mains
épaissies et cerclées — probe-arms phase 4 « visibilité » (contraste manche/
buste mesuré 111 contre 58 avant).

### V3 — Silhouette jambes (buste + jupes de jambes)
Le buste existant + deux jambes simples descendant jusqu'au sol (debout) ou
**pliera 90° sur l'assise** (assis : cuisses horizontales, tibias verticaux —
la hauteur des yeux devient cohérente avec seatH sans formule). Coût : moyen-
élevé en 3D (perspective des genoux), faible en plan. Bénéfice : debout ET
assis crédibles, le tabouret de bar s'explique visuellement.
→ **FAIT** (2026-12-20) — jambes dans les trois rendus : vue 3D debout (deux
jambes du bassin au sol + chaussures sombres), assis chaise et tabouret de
bar (cuisses sur l'assise, tibias verticaux ; pieds au sol, ou sur le
repose-pieds quand l'assise dépasse 0,6 m) ; aperçu corps entier — assis,
l'étendue du sujet devient assise + buste + calotte au lieu de la stature
pleine. Bras articulés recâblés sur la nouvelle géométrie dans les deux
rendus. Sonde probe-jambes.js.

### V4 — Mannequin articulé bois
Même géométrie que V3 mais dessinée en **mannequin d'atelier** (joints sphères
bois, membres cylindriques clairs) : choix de style plutôt que technique —
« simple » assumé, lisible comme une figurine. Coût : faible par-dessus V3.
Bénéfice : l'identité visuelle du sujet devient mémorable ; propose 2-3
couleurs de mannequin (boulot, érable, foncé).

### V5 — Pose complète par curseurs
Hanches/coudes/épaules réglables (curseurs « bras », « buste incliné »,
« tête pivot »). Coût : élevé (IK ou poses clé à la main + inspecteur riche).
Bénéfice : chaque shot a son geste. À ne faire qu'après V2/V3, et sans doute
en **poses prénommées** (debout, assis main dans la main, podcast, guitare…)
plutôt qu'en IK libre.

### V6 — Repères de cadrage corporel
Pas de geometry supplémentaire : en aperçu, dessiner les **lignes de cadrage**
(tête, poitrine, taille, genoux) selon le ratio et la distance caméra. Coût :
faible. Bénéfice : l'outil « plan de lumière » gagne un vrai usage cadrage —
on voit où tombe le buste dans le cadre 16:9 / 2.39:1.
→ **FAIT** (2026-12-20) — quatre lignes pointillées ambrées (tête, poitrine,
taille, genoux) dans l'aperçu corps entier, libellés si le corps est assez
grand ; la ligne d'info ajoute la taille de plan (`Light.shotSizeOf` d'après
la hauteur visible) ; masquables par sujet (inspecteur « Repères cadrage »).
Sonde probe-cadrage.js.

**Ordre conseillé** : V2 → V6 → V3/V4 → V5.

---

## 2. Objets portés et assises — extensions

- **Portés multiples** : aujourd'hui `el.carried` est unique. Passer à une
  liste (`carried: ["guitare-acou", "mic-blouson"]`) — guitare ET cravate,
  perche ET harmonica. Coût : faible (sanitize + inspecteur multi-select).
  → **FAIT** (2026-12-20) — `carried` est un tableau d'ids ; inspecteur :
  grille de 9 cases à cocher ; migration des chaînes au chargement ; les
  quatre rendus suivent la liste. Sonde `probe-portes.js` (sw v18).
- **Nouveaux kinds** : tablette, carnet + stylo, tasse (plateau café), sacoche,
  instrument dans l'étui (étui au sol à côté de l'assise), marchecane…
  Coût : ~10 lignes par kind (plan + 3D + aperçu).
- **Objet posé au sol** vs porté : un catalogue `FLOOR_PROPS` (étui, sac,
  replicate au sol près de l'assise) — complémentaire de CARRIED.
- **Assises étendues** : pouf, banc, tabouret de labo (règlable), bord d'une
  table (assis « contre-table »), step/stilt pour sujet surélevé. Le mécanisme
  seatH est déjà général — c'est du catalogue pur.
- **Deux sujets assis face à face** (interview croisée) : la scène le permet
  déjà ; ajouter un bouton « dupliquer avec posture » dans l'inspecteur.

---

## 3. Variantes de design global — panel

Trois sont **livrées cette nuit** (pastilles dans la barre du haut) :

- **D1 Nuit** (défaut) — graphite froid, ambre.
- **D2 Atelier** — bois chaud, ambre profond, coins plus arrondis (11 px).
- **D3 Jour** — clair, accents foncés (ambre #a2691a), lisible en journée /
  sur écran reflected en extérieur.

Le **canvas reste sombre dans les trois** : la scène plateau est un « écran
cinéma », seul le chrome change. Quatre pistes pour aller plus loin :

- **D4 Console** — OLED pur (#0a0b0d), lignes fines 1 px, panneaux resserrés,
  monospace généralisé, accents cyan. Coût : faible (surcouche [data-theme]).
- **D5 Cinéma verre** — canvas plein cadre, panneaux **flottants en verre
  dépoli** (backdrop-blur, coins 14 px, ombres portées) par-dessus la scène.
  Coût : moyen (grid → overlays positionnés). Rendu « régie ».
- **D6 Tablette terrain** — mobile-first : onglets en bas (Bibliothèque /
  Scènes / Inspecteur), cibles tactiles 44 px, panneaux escamotables, plan
  plein écran. Coût : moyen-élevé (responsive réel + gestes pincer/étirer).
  C'est la voie la plus rentable pour la fiche Play Store téléphone.
  → **FAIT** (2026-12-20) — barre d'onglets basse ≤ 900 px (cibles 55 px,
  statusbar cède sa place) ; palette et inspecteur en tiroirs escamotables
  au-dessus du plan plein écran (un seul ouvert, re-tap ou tap vide =
  fermeture, tap sur élément = inspecteur) ; pincer/étirer pour zoomer,
  deux doigts pour déplacer, un doigt pour paner. Sonde probe-tablette.js.
- **D7 Blueprint** — thème du CANVAS : plan en bleu tracer, lignes blanches,
  cotation technique. Exigerait une **table de couleurs par thème** dans
  render.js (fonds, grilles, éléments) — le vrai chantier « canvas thémable ».
  Coût : élevé mais faisable (les couleurs sont déjà centralisées par
  famille : jambes, têtes, tissus…).

**D8 — identité du sujet-manque** : petit ajout transversal aux thèmes —
l'icône de marque (brandIco) et l'écran de démarrage PWA déclinent le thème
(actif). Coût : faible.

---

## 4. Catalogues — ce qui manque encore

### Familles amaran 2026 recensées mais sans specs fiables (carte 404)
À n'ajouter qu'avec une source constructeur (le verify-catalogs exige un
lm/W et un faisceau défendables) :

- **Pano 60c / 120c** (paneau full-color fin), **Verge / Verge Max** (fresnels
  full-color 600/900), **Tag** (mini RGB poche), **Go** (RGB compact),
- **T4c / T2c** (tubes full-color), **PT4c / PT2c / PT1c** (dalles),
- **F21x / F22c / F22x / F21x** (fibres/fresnels cinéma), **SM5c** (dali),
- **P60c / P60x**, **300c / 150c**, **200d S / 100d S**, **200x S / 100x S**,
- **COB 60d S / 60x S** (S = série studio).

### Marques à explorer (mêmes critères : specs publiées)
- **Astera** : Helix 80, Mines 2X/M 1X, wand 1m — RGB portables très diffusés.
- **Nanlux** : Evoke 2400B/400B/900B (bagues HMI), Force series.
- **Dedolight** : Dedocenter 60/120, DLH4/2 complétés avec optiques 15-60°.
- **Aputure** : Vers 60/120 (basse consommation), Novo, MT Pro, Storm 120.
- **LiteGear / LiteMat** : panneaux flexibles (matelas lumière).
- **ARRI** : L5/L22, S40, Orbit (fresnels LED).
- **Caméras** : Sony FX2/FX12, Canon C400/C80, RED Raptor XL/Komodo-X,
  BMPCC 6K G2. **Optiques** : Cooke Panchro/i Classic 40-120 zoom, Sigma
  Cine Alpine, Laowa/Nikon Z AF cine, Tokina Vista zooms manquants.
- **Monture DL** (Ronin 4D) : seule sans optique — optique fixe documentée
  dans la fiche caméra (proposition : champ `fixedLens`).

### Modificateurs
- **Dômes Deep/paraboliques** Nanlite, **grilles magnétiques** (toutes marques),
  **dômes frost** ; **bande d'ombrage/flags** assortis au matériel grip.

---

## 5. Idées d'outils — ce à quoi on n'aurait pas pensé

1. **Bilan électrique du plateau** ⭐ — somme des watts + conso par lumière →
   « il te faut N V-mount / X distros / Y breakers 16/32 A ». Calcul trivial
   depuis les specs déjà en catalogue (watts + conso réelle des amaran 2026
   relevées ce soir). Coût : faible. Valeur terrain : énorme.
   → **FAIT** (bouton « ⚡ Bilan » : table par lumière, circuits 16/32 A à
   80 %, V-mount 98 Wh autonomie + journée 8 h, checklist plateau avec rappel
   sacs de lest — sonde `probe-bilan.js` verte).
   → **Suivi utilisateur** (2026-12-20) : alimentation **batterie ou secteur
   au choix par lumière** (section « Lumière — alimentation » de l'inspecteur)
   + catalogue de 6 batteries (V-mount / Gold-mount / NP-F) qui rejoignent la
   checklist plateau et la fiche équipe ; 5e carte « Batteries externes » au
   bilan — sonde `probe-alim.js` verte (README point 12, sw v20).
   Puis **liste « 🎒 Matériel »** consolidée à partir de la scène :
   sections (lumières, modification, supports/lest, matériel, batteries,
   caméras, objectifs, accessoires caméra, mobilier, portés), cases cochées
   persistées, impression papier — sonde `probe-materiel.js` verte
   (README point 13, sw v21).
   → **Suivi utilisateur** (2026-12-20) : **accessoires caméra** — 17
   entrées cochables par caméra dans l'inspecteur (cartes SD/CFexpress,
   trépieds vidéo, gimbals, micros, batteries caméra, moniteurs…), reprise
   dans la checklist avec une **ligne propre par objectif** — sonde
   `probe-acc.js` verte (README point 14, sw v22).
2. **Soleil et extérieur** — une lumière « soleil » parallèle (azimut +
   hauteur, dureté fixe) + reflet/revirement ; les ombres du moteur marchent
   déjà. Coût : moyen. Ouvre les plans diurnes et les nappes.
   → **FAIT** (2026-12-20) — marque « Extérieur » : « Soleil (parallèle) »,
   azimut + hauteur solaire au lieu de rot/tilt, éclairement **constant**
   (pas de loi inverse du carré — il éclaire tout), ombres en **projection
   parallèle**, flèche + disque sur le plan, point virtuel à 4 m pour le
   visage ; les réflecteurs le renvoient via le chemin bounce existant ;
   sonde `probe-soleil.js` (sw v19).
3. **Pratiques visibles** — lampes de décor (lampe de chevet, néon, tube
   Ledo) posées au plateau : émettent vraiment (petite contribution E) et se
   allument dans la 3D. Coût : moyen.
   → **FAIT** (2026-12-20) — 4 GEAR « Décor » avec champ `emit` (lampe de
   chevet 800 lm, néon 350 lm, tube Ledo 2400 lm, guirlande 500 lm) :
   source ponctuelle isotrope E = lm/4π·d², contribution au visage via
   `practicalContribs`, halo chaud sur le plan, lueur en 3D à la hauteur
   d'émission, « Allumée » dans l'inspecteur ; sonde `probe-pratiques.js`
   verte du premier coup (sw v19).
4. **Calculateur de gel** — température de la lumière + gel choisi (CTO,
   CTB, full-color…) → CCT final affiché sur la tête et dans l'aperçu. Les
   gels sont déjà au catalogue (12). Coût : faible.
   → **FAIT** (inspecteur lumière, ligne « CCT filtré » : « ≈ 3200 K
   (−134 mired) · flux 80 % » — balayage du locus de Planck, gels CTO/CTB
   recalibrés, sonde probe-bilan phase 3).
5. **Shot list / multi-cadrages** — plusieurs cadrages (caméras + notes) par
   scène, exportables en liste papier « régie ». Coût : moyen.
   → **FAIT** (`S.shots` par scène, bouton « 🎬 Cadrages » en barre → modale
   : lignes nom / caméra / taille / notes, ajouter/supprimer ; taille de
   plan **auto** au choix caméra (`shotSizeOf`, normalisée sur les entrées
   affichées) ; « 🖨 Imprimer la liste » → `#shotPrint` + `@media print` ;
   persisté + sanitize au chargement — sonde probe-shotlist, sw v19).
6. **Plan équipe exportable (PDF/PNG)** — vue de dessus + liste des lumières
   (marque, puissance, modificateur, hauteur, angle) + matériel. Le « tech
   print » du chef électricien. Coût : moyen (canvas → PNG existe déjà via
   screenshot ; la liste est du HTML).
   → **FAIT** (bouton « 📋 Fiche » → modale : capture du plan (canvas →
   data URL PNG), table lumières (alimentation, conso effective W × %,
   modificateur + gel/soie, hauteur, angle au sujet 0° = devant +
   distance), total, caméras/matériel/mobilier dérivés ; « 🖨 Imprimer la
   fiche » → `#fichePrint` (`@media print` partagé shot list),
   « ⬇ PNG du plan » en téléchargement — sonde probe-fiche, sw v19).
7. **Checklist plateau / grip truck** — depuis la scène : « 2 × C-stand,
   1 × combo, N sacs de lest… » — dérivé du catalogue GEAR. Coût : faible.
   → **FAIT** (même modale « ⚡ Bilan », section checklist + avertissement
   « N pieds sans sac de lest »).
8. **ND + obturateur** — champ ND caméra déduit de l'exposition (il10) →
   bouton « ND auto » et rappel du shutter 180° (règle du 1/50e). Coût : faible.
   → **FAIT en partie** (rappel « 1/(2 × im/s) — 1/50 s pour 25 im/s » sous
   l'obturateur ; le ND déduit existe depuis it9).
9. **Téléphone en mirroir/radar** — le téléphone ouvre l'URL avec `#scene=`
   (partage existe déjà) et affiche un radar de placement simplifié pendant
   que le plateau se monte. Coût : moyen (la vue radar est un sous-ensemble
   du plan).
   → **FAIT** (`renderRadar` : sujet au centre + orientation, cercles
   1-4 m, lumières couleur CCT + halo + trait vers le sujet + nom/intensité,
   caméras cône FOV, points gris matériel/mobilier ; auto-cadré, vue figée ;
   onglet « Radar », bouton « 📡 Radar », `?radar=1` — hash réel `#d=` ;
   sonde probe-radar verte du premier coup + échantillonnage pixels,
   sw v19).
10. **Détection de chemins/câbles** — zones de passage entre pieds et sujet
    (avertissement « cette nappe traverse le chemin caméra »). Coût : moyen,
    gadget — à garder en fin de liste.
    → **FAIT** (`pathWarnings` : couloir caméra → sujet de 0,9 m, matériel
    au sol de hauteur ≤ 0,35 m — nappe, sac de lest, apple-box — dont un
    coin ou milieu de bord croise le couloir → avertissement ; bande ambre
    + axe pointillé sur le plan et le radar, ⚠ sur l'élément, ligne dans la
    checklist du bilan ; nouveau matériel « Nappe de câbles » ; piège
    `GEAR_H` null boom/trépied — sonde probe-chemins, sw v19).
11. **Chronomètre/timeline** — pas besoin : c'est du still. *(mention
    honorifique — la tentation existe.)*
12. **Mode client** — chrome masqué (F11-like) + plan épuré pour présenter
    l'éclairage au client sans les inspecteurs. Coût : très faible.
    → **FAIT** (touche **C** ou bouton ⛶ : chrome masqué, plan plein écran,
    bouton flottant « ✕ Client » ; sonde probe-outils).

---

## 6. Android / Play Store

- **Guide complet** : `README-ANDROID.md` (voie A PWA immédiate, voie B TWA
  Bubblewrap : init → buildBundle → sign → asset links → Play Console →
  mises à jour). Captures déjà dans `icons/screenshot-*.png`.
- **Captures téléphone** : recadrer les 1658×902 en 1080×1920 ou capturer
  depuis un téléphone (la voie D6 « Tablette terrain » les rendra natives).
- **Shortcuts manifeste** : « Nouvelle scène », « Ouvrir les Scènes »,
  « Partager » — une ligne JSON chacun, à câbler sur des paramètres d'URL
  (`?new=1`, `?scenes=1`). Coût : faible.
  → **FAIT** (3 raccourcis câblés : ?new=1 / ?scenes=1 / ?bilan=1).
- **Badge d'installation** : bouton « Installer » dans la topbar quand
  `beforeinstallprompt` est capturé (PWA). Coût : faible.
  → **FAIT** (bouton « Installer », visible seulement si beforeinstallprompt
  est capturé).
- **Haptique/zoom pincer** : gestures tactiles sur le plan (pinch-zoom,
  pan deux doigts). Coût : moyen — prerequisite du confort téléphone.

---

## 7. Ce que la nuit a montré côté qualité (pour mémoire)

- La branche 3D « flag » était **morte** depuis un refactoring shape→rect :
  les drapeaux se dessinaient en boîte basse. Type d'erreur invisible sans
  sonde pixel — d'où `probe-gear.js` (20 matériels × plan × 3D).
- Le preview ne se cadre que via la **caméra liée** au sujet (`subj.camId`) :
  sans lien, gros plan permanent. Documenté dans le carnet.
- Baseline de sonde contaminée par l'itération précédente (carried restait
  actif) — toujours réinitialiser avant de capturer une baseline.
- Les hooks `node --check` tournent parfois sur un **état intermédiaire**
  d'édition multiple : le verdict final vient du check manuel.

---

*Généré dans le cadre du lot de nuit 2026-12-20. Livrables : app (chantiers
1-5), PROPOSITIONS.md, README-ANDROID.md, sw v13, outils de vérification.*