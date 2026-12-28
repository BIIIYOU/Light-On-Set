# Light on set — plan de lumière pour plateau vidéo

Application qui schématise **en vue de dessus** le placement des éléments d'une séquence
vidéo (interview, plateau TV, podcast…) : sujet, mobilier, caméras, trépieds, réflecteurs
et lumières — avec le **rendu des ombres et de l'éclairage en direct** sur le sujet, selon
la puissance, la hauteur et la position de chaque lumière. Une **vue 3D de face** prend
l'écran principal, des **repères d'angles et de distances** autour du sujet aident à placer
chaque élément, et chaque caméra se règle comme une vraie caméra (capteur réel, monture,
objectif, ratio, ISO, ouverture, obturateur) avec **mesure d'exposition**. Un sujet relié
à une caméra donne un **aperçu cadré comme cette caméra** : même ratio, même focale,
même distance.

Aucune installation : c'est du HTML/JS local. S'installe aussi en **PWA** sur PC et
téléphone (icône, plein écran, hors-ligne).

---

## Lancer l'application

- **Double-clic sur `index.html`** (Chrome, Edge, Firefox) — c'est tout.
- Ou via un serveur (recommandé pour installer la PWA) :
  ```
  node tools/serve.js        →  http://127.0.0.1:8123
  ```
  Le serveur écoute aussi en **LAN** : le téléphone sur le même Wi-Fi
  ouvre `http://<IP du PC>:8123` (les adresses LAN sont affichées au
  démarrage). Et un tunnel quick (`tools/.cloudflared/cloudflared.exe
  tunnel --url http://127.0.0.1:8123 --no-autoupdate`) donne une URL
  **HTTPS** joignable de partout : c'est celle qu'on ouvre sur le
  téléphone pour installer la PWA en version complète (icône, plein
  écran, hors-ligne) — voir README-ANDROID.md, Voie A.

## Installer sur PC / téléphone (PWA)

- **Chrome/Edge desktop** : icône d'installation dans la barre d'adresse, ou menu →
  « Installer Light on set ».
- **Android / iOS** : menu du navigateur → « Ajouter à l'écran d'accueil ».
- L'app fonctionne alors hors-ligne (les scènes restent dans le navigateur).

---

## Ce que fait l'application

### La bibliothèque (colonne de gauche)
- **Sujets** : interviewé, second intervenant — **visage paramétrable** : **homme ou
  femme**, **lunettes** (verres + reflets), 10 coiffures (court, mi-long, long, carré,
  pixie, boucles, afro, chignon, queue-de-cheval, ras), **couleur des cheveux libre**
  (10 teintes + pipette), barbe (4 régimes), **teinte de peau et couleur des vêtements
  libres**. **Position** : debout ou **assis** sur les 5 assises à hauteur d'assise
  réelle (chaise 0,45 m, tabouret 0,46 m, tabouret de bar 0,75 m, canapé 0,42 m,
  fauteuil 0,45 m) — les yeux se recalculent ; **objets portés** : micro à main,
  micro perche, micro cravate, guitare acoustique, guitare électrique, violon,
  violoncelle, saxophone, harmonica — dessinés en plan, en 3D et dans l'aperçu.
- **Caméras — 33 modèles réels, triés par marque** (ARRI, Sony, Canon, RED, Blackmagic,
  Panasonic, DJI, Nikon, Fujifilm), avec **capteurs réels en mm** et **monture optique** :
  ARRI Alexa 35 (28,25×24,27 — LPL), Alexa Mini LF (36,70×25,54 — LPL), Alexa Mini
  (28,25×18,92 — PL), Amira ; Sony FX6 / FX3 / FX9 / FX30 / α1 / α7 IV / α7S III /
  α6700 / ZV-E1 (plein format — E) ; Canon EOS R5 C / R / R6 Mark II / R8 / R7 (RF),
  C70 (EF), C300 Mark III (PL) ; RED V-RAPTOR 8K VV (40,96×21,60 — PL), Komodo 6K ;
  BMPCC 6K Pro, URSA Mini Pro 4,6K (EF) ; Panasonic S5II / S5IIx (L), GH6 / GH7
  (micro 4/3) ; Nikon Z8 (Z), Fujifilm X-H2S (X), DJI Ronin 4D (DL), plateau PTZ,
  compacte 1 pouce. Le **cône de champ se dessine selon le capteur et l'objectif**,
  avec le cadre du ratio d'image.
- **Objectifs — 150 modèles par marque** : ARRI Signature Prime (T1.5) et **Prime MP**,
  ALFA, Cooke S4/i et **Panchro/i Classic 27→100**, Zeiss Supreme / Super Speed /
  Loxia / **Batis 25→135**, **Sigma — 40+ objectifs** (Cine 14→105 T1.5, Cine Double
  Focus, Art primes 16→135, zooms Art 24-70/24-105/100-400/150-600, Sports,
  E-mount, **L-Mount**), Canon CN-E (T1.3) et Cine Servo 24-290 / 15,5-300, **RF 11**,
  EF 8, Sony G Master / FE, Angénieux Optimo, Fujinon Premista, Tokina Vista,
  **Fujifilm XF 16-55/23/33/56**, **Leica DG 12-60**, micro 4/3, Laowa probe,
  Voigtlander, Viltrox. Les zooms portent leur plage.
- **Lumières — 90 modèles réels, triés par marque** : **ARRI** (M 18, M 25, M 40,
  M 56, Maxima 12 — HMI —, SkyPanel S30-C/S60-C/S360, L10-C, L3-C), **Aputure/Amaran**
  (LS 600d/600x/300d/300x/25, LS 1200d Pro, Storm 1200x, F22c, MC, Amaran 60d/60ds/60xs/600x/300x/200x/100x/100d/200d/300d, P600c/P60x/P300x/P300c/
  P200x/P150x, Nova P600c/P300c, **Halo 60x→600x — monolights bi-colour 85°**,
  **Ray 60c→660c — pinspots COB full-color 70° (45° avec réflecteur)**, **Ace 25c**),
  **Nanlite** (Forza 500/600B2/720B/300/60B/60b, PavoSlim 120c/60c, PavoTube II
  30c/60c, LitoStar 5), **Nanlux** (Evoke 200/500/900C/1200/2400B), **Astera**
  (Titan, Titan 2, Helix 40), **Godox** (VL300/VL150, SK400 II, KP300B, ML60B II),
  **SmallRig** (RM120 — tube RGB 2500-8500 K), **Dedolight** (DLH4, DLH2 Jr,
  Dedocenter), **Profoto** (B10X, B1X, D2), **Mole** (Mini 250 Jr, Baby 10 Junior,
  Nova P45), et **tungstène 3200 K** : fresnels 650 Jr / 1K / 2K / 5K, open-face
  650 / 1K / 2K.
- **Mobilier — 16 pièces** dont **5 assises** (canapé 2 places, fauteuil, chaise,
  tabouret, tabouret de bar — hauteur d'assise réelle `seatH`) : tables, table
  ronde (podcast), bureau, pupitre, bibliothèque, plante, tapis, cyclorama,
  rideau noir, moniteur.
- **Matériel — 36 pièces** : **réflecteurs — 17 modèles classés par marque**
  (Lastolite TriGrip 91 et Disques 5-en-1 110/152, Neewer 80/110/150 + **panneau
  150×200**, Interfit 110/152, Godox 80/110 + **panneaux 120×180 et 100×150**,
  parasol 1,01 m, V-flat 44, réflecteur 100×100, Westcott 110), **jusqu'à 5 faces**
  (argent, blanc, or, noir, diffusion) selon ce que propose chaque modèle — chacun
  **renvoie vraiment la lumière** avec la teinte de sa face ; drapeau noir (44/22),
  floppy, soie/scrim/diffusion 120×120 (diffuse la lumière), **trépieds** (dont
  **magic leg**), **C-stand et combo-stand 12×12**, **boom**, pied de micro,
  micro-panneau, brique, sac de lest, table roulotte.

Glisser-déposer depuis la bibliothèque, ou clic simple (ajout au centre).
Caméras et lumières sont **regroupées par marque** avec séparateurs.

### Les lumières
Chaque lumière se règle :
- **Modèle** (sélecteur groupé par marque), **intensité** 1–100 %, **CCT** 2700–10000 K,
  **couleur RVB** pour les modèles full-color (Pavo, Nova, SkyPanel, Titan, Evoke 900C…),
- **Équipement — 42 modificateurs** : nu, battons (barndoor), réflecteur 60°,
  **snoot 12°**, **grilles 10°/20°/30°/40°**, softbox 60/90/120/150, strip 30×120,
  **NSight 30×120**, beauty dish, **dômes 45°/90°/120°/165°/330°**,
  **famille amaran/Aputure Bowens** — Octa Dome 30/60/90/120, Light Dome 60/90,
  Light Box 45×45/60×90/30×120, Lantern 65/90, Light Dome Mini SE, Spotlight SE
  19°/36°, Fresnel 15–45°, Mini Fresnel 15–30°, Réflecteur 45°, Mini Réflecteur
  25° — lanterne 360°,
  parapluies argenté et blanc, soie/voile 216,
- **Gélatines — 12** : CTO ½ / plein, CTB ½ / plein, menthe, Plus-X, vert, rouge,
  bleu, Deep Red, soie 216,
- **Hauteur** du pied (0,4–4,5 m), **inclinaison** (0–70°), **faisceau
  personnalisé** (optiques zoomables — ex. Dedolight DLH4 4,5–48° — et
  **modificateurs zoomables** — Fresnel 15–45°, Mini Fresnel 15–30° ; sinon le
  faisceau vient du modificateur ou de l'optic),
  orientation, allumée/éteinte.

### Caméra et exposition
Sélectionner une caméra : **modèle** (groupé par marque), repère (« Cam 1 »…),
**capteur** affiché en mm avec sa **monture**, **objectif** (catalogue groupé par marque
ou focale libre 8–300 mm), **ratio d'image** (16:9, DCI, 2:3, 3:2, 4:3, 4:5, 1:1,
2,35:1, 2,39:1, 9:16, 9:21), **champ de vision** calculé en degrés — horizontal ×
vertical, **diagonal** et **facteur de recadrage** vs plein format — hauteur, support,
puis **ISO / ouverture / obturateur** et **profil d'image** (Rec.709, HLG,
S-Cinetone, S-Log3/2, LogC4/3, C-Log3/2, V-Log, B-Log4, REDLog3D, D-Log — le
profil par défaut suit la marque de la caméra). Une **mesure d'exposition** compare l'éclairement
du sujet aux réglages : indice **EV** coloré (sous-exposé / correct / surexposé) dans
l'inspecteur et sous l'aperçu sujet. **La focale suit l'objectif** : sélectionner un
zoom verrouille sa plage réelle (ex. 18–35 mm pour le Sigma Art 18-35) et le curseur
de focale se limite à cette plage.

### Relier un sujet à une caméra
La liaison se fait **dans les deux sens** : depuis l'inspecteur du sujet (section
« Caméra liée ») **ou depuis l'inspecteur de la caméra** (ligne « Sujet », qui relie et
affiche le sujet dans l'aperçu). Une fois reliés, **l'aperçu s'adapte au cadrage réel** —
ratio d'image, focale, distance caméra-sujet (la tête rétrécit au loin, le corps apparaît
en plan large), lettrebox sombre autour du cadre, marqueur REC et rappel focale · distance ·
ratio. Chaque changement (focale, ratio, déplacement de la caméra) **recadre l'aperçu
immédiatement**.

### Profondeur de champ
Caméra reliée à un sujet : **mise au point** sur le sujet, **hyperfocale**, **limites
nette/proche** calculées depuis la focale, l'ouverture et le capteur — et dans l'aperçu
cadré, **le flou progresse précisément selon la distance** : ce qui dépasse la limite
lointaine (ou reste devant la limite proche) est défocalisé. La ligne « Profondeur de
champ » de l'inspecteur affiche hyperfocale et limites.

### L'aperçu suit l'angle de la caméra (3D)
Déplacer la caméra **autour** du sujet fait pivoter la tête dans l'aperçu, comme un
vrai plateau filmé : **de face**, puis **trois quarts** (les yeux se compressent, le
lointain disparaît derrière le crâne), puis **profil** (le nez forme sa saillie, une
seule oreille visible, un seul œil) et **nuque** (plus de traits). Le buste se rétrécit
en tournant, les cheveux et la barbe suivent, et **les lumières, ombres, rim et
catchlights pivotent avec la tête** — **le visage ne disparaît plus en orbitant**
(garde de profondeur sur chaque trait, occiput couvert). **Les objets placés derrière
le sujet** (cyclorama, plante, mobilier…) **apparaissent dans l'aperçu cadré**,
projetés comme sur le plateau. L'angle caméra-sujet s'affiche dans le cadre
(« 50 mm · 2,5 m · 16:9 · 45° »).

### Le visualisateur : ratios et aperçu
- **Sélecteur de ratio** dans l'en-tête de l'aperçu : change le ratio du cadre de la
  caméra liée (ou relie la première caméra du plateau si aucune ne l'est).
- **Aperçu sujet** : le **visage éclairé en direct** — traits réalistes (yeux avec iris
  et **catchlights** dirigés vers la key, nez, lèvres, oreilles), **coiffure et barbe
  du sujet**, teintes de cheveux/sourcils cohérentes, dégradés selon la position et la
  hauteur de chaque lumière, ombre du côté opposé à la key — **qui se dissipe selon la
  taille apparente des sources** (un COB nu la creuse, une box ou un réflecteur la
  fond) —, orbites/nez selon l'élévation, liseré de contre (rim), boussole des
  lumières, statistiques **Key / Fill / Renvoi / Rim, ratio, distance, éclairement**
  + mesure EV, et **zebres** : au-delà du seuil de brûlage du profil d'image, les
  pixels concerned sont rayés de bandes diagonales.

### Vue 3D (onglet « 3D »)
La vue 3D **prend l'écran principal** à la place du plan : élévation de la scène vue du
sujet, avec nom, éclairement et distance sur chaque élément. **Chaque lumière a une tête
proportionnée à son modèle** (panneau, barre de tube, ou corps + came + lentille pour
fresnels/tungstène/flash) **et son modificateur en 3D** : softbox et bandes (rectangles,
membrane claire allumée), grilles et battants (nervures), dômes et beauté (disques,
capsules pour lanternes, **octogones pour Octa Dome et Light Dome Mini SE,
disques cerclés de lentille pour Spotlight SE, Fresnel et Réflecteur**),
parapluies (éventail),
snoots (entonnoir). **Les caméras** ont
leur barillet de focale (avec matte box sur les grands angulaires) et leur ND affiché.
**Le mobilier se reconnaît par type** : canapé et fauteuil avec accoudoirs, tables et
bureaux, pupitre à tiroirs, bibliothèque à étagères, plante, moniteur avec dalle
allumée, cyc et rideau noir. **Quand le sujet est assis, il est sur une chaise en bois**
(dossier, assise, quatre pieds, traverse). **Le cadran d'angles est reproduit au sol** :
ellipses de distance 1 → 5 m en perspective, repères 15°, étiquettes 30°, axe 0° = la
face du sujet, et **ligne de visée** caméra → sujet. **Molette = zoom, glisser =
déplacement** pour voir tous les éléments (F = recadrer).

### Repères d'angles et distances (touche A)
Autour du sujet : **cercles de distance 1 → 5 m**, **graduations tous les 15°**,
**étiquettes précises tous les 30° dans des pastilles** (0° = la face du sujet, en
ambre), axe d'orientation, **lignes de distance sujet → chaque élément** avec la valeur
en mètres (la sélection passe en ambre) et **l'angle depuis la face** (« 2,4 m · 30° D »).
**Cadran rapproché** : les repères 15° et les étiquettes 30° repartent du bord du sujet
(1,12 m) pour lire précisément les premiers mètres. **En glissant un élément, l'angle
s'accroche magnétiquement aux multiples de 15°** (à moins de 2,5° près, il se recale
sur le rayon exact, distance conservée). L'inspecteur de chaque lumière/matériel/caméra
porte une ligne **« Angle face »** : le curseur place l'élément à l'angle exact —
« 30° droite », « 0° face »… Le bouton « repères » fait le même chose.

### L'effet d'ombre en direct
- Chaque lumière **projette les ombres** des sujets, meubles et drapeaux sur le sol
  (projection 3D → sol selon la hauteur de la source) ; un obstacle entre une lumière
  et le sujet le plonge dans l'ombre (marqueur ◐ dans les statistiques).
- **Nappes de lumière** : cônes et taches au sol colorées (CCT × gélatine), intensité
  proportionnelle à la puissance.
- **Carte de chaleur** (touche H) : éclairment au sol, cellule par cellule, obstacles
  compris.

### Les scènes
- Enregistrement **automatique** (localStorage) + bouton **Scènes** (liste, ouvrir,
  doubler, exporter, supprimer) ; **Ctrl+S** pour sauvegarder.
- Les scènes enregistrées avant la mise à jour sont **migrées automatiquement**
  (anciennes caméras « focale équivalente » → capteur + objectif réels ; champs visage
  et monture-complétés).
- **Export / Import JSON**.
- **Partager** : bouton → lien contenant la scène complète (à envoyer tel quel) ou
  JSON copiable.

### Raccourcis
| Touche | Action |
|---|---|
| Molette | Zoom (au curseur) — en vue 3D : zoom de la vue |
| Espace + glisser / clic milieu | Déplacer la vue |
| F | Recadrer sur le plateau (vue 3D : réinitiale le zoom) |
| R / Maj+R | Pivoter de ±15° |
| Flèches / Maj+flèches | Déplacer 0,1 m / 0,5 m |
| Suppr | Supprimer la sélection |
| Ctrl+D | Dupliquer |
| Ctrl+Z / Ctrl+Y | Annuler / rétablir |
| Ctrl+S | Sauvegarder |
| G · O · L · H · T · S · A | Grille · ombres · faisceaux · chaleur · étiquettes · aimant · **repères/angles** |
| Échap | Désélectionner / fermer |
| Clic droit | Menu de l'élément |

---

## Nouveautés — itération 7

- **Sujet homme/femme + lunettes** : choix dans l'inspecteur, rendu dans le visage
  projeté et le buste 3D.
- **Bug orbite corrigé** : le visage du sujet ne disparaît plus quand la caméra fait
  le tour (garde de profondeur sur chaque trait + occiput couvert).
- **Objets derrière le sujet** : visibles dans l'aperçu cadré (billboards projetés) ET
  pris en compte par l'éclairage — occlusion par type d'obstacle (soie traversable,
  drapeau opaque…) et **test de hauteur du rayon** (un drapeau de 1,7 m ne bloque plus
  un rayon qui passe à 2 m).
- **Profondeur de champ** : hyperfocale, limites nette/proche, flou progressif précis
  dans l'aperçu cadré.
- **Focale asservie à l'objectif** : les zooms imposent leur plage réelle au curseur.
- **Catalogue réflecteurs** : 14 modèles par marque, jusqu'à 5 faces, panneaux debout,
  renvoi réel avec la teinte de la face (or chaud, argent, diffusion…).
- **Degrés près du sujet** : cadran rapproché (repères 15° dès 1,12 m), accroche
  magnétique aux 15° en glissant, ligne « Angle face » dans l'inspecteur, étiquette
  « N m · X° D/G », cadran reproduit au sol en vue 3D avec ligne de visée.
- **Corrections moteur** : transmission de la lumière remise à niveau (transmission par
  type + hauteur), un réflecteur ne s'occlute plus lui-même dans son propre renvoi,
  palette « Matériel » qui écrasait « Mobilier ».

---

## Correctifs — fin d'itération 7

- **Visage : les traits ne disparaissent plus en tournant** — au-delà de ~12° de rotation,
  le détourage de la tête tombait sur l'ellipse de l'oreille proche (qui reconstruit le
  tracé du chemin) : calotte, yeux, nez et bouche étaient épinglés hors du clip, et seul
  le dégradé de peau restait. La silhouette est rétablie avant chaque détourage.
- **Réflecteurs : plus d'ombre au sol** — un matériel de renvoi (réflecteur, panneau) ne
  projette plus son ombre portée : elle tombait justement sur la surface qu'il renvoie
  vers la lumière. L'occlusion reste dans le calcul lumière → visage/sol.
- **Mesure d'exposition : ISO remise dans le bon sens** — le badge « Expo » annonçait
  « surexpo » en baissant les ISO ; l'exposition perçue est bien ∝ E·t·ISO/N²
  (ISO/800, et non 800/ISO).

---

## Nouveautés — itération 8

- **Posture assis / debout** : choix dans l'inspecteur sujet. La hauteur de tête suit
  (debout = taille − 1,6 × rayon de tête ; assis = yeux à 1,14 m, sommet ~1,35 m sur
  une assise à 0,45 m) : cadrage aperçu, visée des lumières et buste 3D (avec tabouret)
  s'adaptent en direct.
- **Cadrage en direct** : la hauteur de trépied recadre l'aperçu caméra comme une vraie
  caméra de niveau — sujet bas si trépied haut, sujet haut si trépied bas (position
  physique projetée dans le cadre, bornes pour garder la tête visible).
- **Mise au point** : champ « Mise au point » dans l'inspecteur caméra (0 à 20 m,
  < 0,4 m = « auto · sujet »). Le flou de subjectivité est simulé dans l'aperçu cadré
  (cercle de confusion réel : f²/N × |D−s| / (D·s), rapporté au capteur) et la ligne
  ND/DF affiche « MF x,xx m » en manuel.
- **Buste 3D retravaillé** : bras, col, barbe, ligne de cheveux haute, traits (sourcils,
  yeux, nez, bouche), tabouret en position assise, ancrage sur la hauteur de tête réelle.
- **Photométrie Ω** : intensité calculée en E = Φ·gain·cone / (Ω·d²) avec Ω le solide
  angulaire réel du faisceau (2π(1−cos θ/2)) — calé sur les fiches constructeur
  (LS 600d nu 100 % : 23 187 lx @ 1 m contre 22 150 annoncés, +4,7 %). Les angles
  faisceaux de 17 lumières ont été vérifiés/corrigés sur les specs (105-120°).
- **Gains de modificateurs = rétention de flux** : chaque modificateur ne perd que la
  fraction réellement bloquée (barndoor 0,92, grille 10° 0,50, soie 0,55, dôme 0,90…) —
  la punch d'une grille 10° vs un dôme suit maintenant la hiérarchie réelle du matériel.
- **Portée utile** : l'évaluation affiche la portée 100 lx (reachOf) de chaque lumière.
- **Distorsion optiques sur le visage** : k1/k2 par bande de focale (grand-angle boulet
  → téléobjectif coussinet, zoom artistique ≤ 21 mm renforcé) appliqués en warp radial
  sur le tracé du visage, plus la perspective de rapprochement (le nez gros, les oreilles
  fines) selon la distance caméra.
- **Rôles key/fill assumés** : la key est la contribution *frontale* la plus forte
  (plus la lumière la plus contributeur en contre), le fill la meilleure frontale ≥ 8 %.

---

## Correctifs — fin d'itération 8

- **Faisceau géant en changeant la hauteur de lumière** : la nappe au sol se calcule
  poolDist = hauteur / tan(inclinaison) — inclinaison ≈ 0 → distance infinie, étirée
  par les clamps (60 m nappe, 40 m cône) en ellipse géante. Corrigé : nappe et éventail
  découpés au rectangle de la pièce, longueur bornée à 30 m, intensité atténuée ×0,55
  quand le pool tombe hors pièce.
- **Repère d'inclinaison** : marqueur « 0° · lumière droite » sur la barre d'inclinaison
  de l'inspecteur lumière — l'inclinaison de base (lumière verticale, sur le trépied).
- **Exposition recalée** : EXPO_REF 1450 → 3224 (cohérent avec la photométrie Ω) et
  renvoi des réflecteurs ×120 → ×64 (lamberienne ρ·A/(π·d²)) : la démo retombe sur
  key 63,7 % / rim 47,9 % / fill 22,7 %, ratio 2,80 (1,5 IL), badge « correcte ».

---

## Itération 9 — correctifs et filtre ND

- **Ombre du nez en orbite** : il y avait deux ombres de nez — une suivant le nez,
  une ancrée au centre du visage ; à mesure que la caméra tournait, la seconde restait
  décrochée du nez (jusqu'à 0,75 R). Fusion en une seule ombre ancrée sur le bout du
  nez (projection hx), poussée du côté sombre et vers le bas selon l'élévation de la
  lumière key.
- **Profondeur de champ du plan réactive** : la bande verte du plan calculait la
  distance sujet en dur et restait épinglée quand on réglait la mise au point ; elle
  suit maintenant `focusDistOf` (manuelle ou sujet), avec un **tick du plan focal**
  vert sur l'axe caméra.
- **Filtres ND caméra** : ligne « Filtre ND » dans l'inspecteur caméra (Aucun →
  ND 2,4 · 8 IL), déduits de l'exposition (1 IL par 0,3 de densité) : badge « Expo »
  et mesure d'exposition compensés, mention « ND x,x » dans la ligne REC de l'aperçu.
  Le ND ne change ni la profondeur de champ ni le rendu — il est densément neutre.

---

## Itération 10 — catalogues et vue 3D

### Catalogues enrichis (spécificités constructeur vérifiées)

- **77 lumières** (+14) : Aputure **LS 1200d Pro** et **STORM 1200x** (2 500–10 000 K,
  faisceau 80°), **Amaran COB 60d / 60d S / 60x S** (65 W bi-color, faisceau 108° nu),
  **P60x / P150x** (pannes lensed bi-color 45°), **Amaran 300c** (RGBWW), Nanlite
  **Forza 600B II**, **FS-60B** (faisceau 40°), **FC-60B** (120°), Nanlux **Evoke 2400B**
  (bi-color 2 700–6 500 K), Godox **KP300B**, Profoto **B1X**. Watts, lm/W, plage CCT et
  faisceau relevés sur fiches constructeur et revendeurs (Aputure, Nanguang, Nanlux,
  B&H…) puis **croisés faisceau ↔ lm/W** (E@1 m = Φ·gain/Ω) pour rester cohérents avec
  la photométrie.
- **120 objectifs** (+32) : les plus connus manquants — Zeiss Batis 25/40 CF et 85,
  Sigma Art 105 f/1.4, Canon **RF** 28-70 L, 70-200 L, 15-35 L, 16 f/2.8, 24 f/1.8,
  35 Macro, 50 L + **EF** 16-35 L III, 85 L f/1.2, 135 L f/2, 100 L Macro, Sony FE
  135 f/1.8 GM, 85 f/1.8, 24-105 f/4 G, **Nikon Z** 14-24 f/2.8, 24-70 f/2.8, 50 f/1.8,
  70-200 f/2.8 (nouveau libellé de monture « Z »), Tamron 17-28, 28-75 G2, 70-180,
  Tokina atx-i 11-20, Laowa Argus 33 f/0.95, Voigtlander 15 Heliar III et 40 Nokton II,
  Viltrox AF 27/75/85 II.
- **36 pièces de matériel** (+13) : panneaux 5-en-1 120×180 et 90×120, drapeaux 4×4 et
  2×2, **full/half scrim**, cadre de diffusion, ombrelle UMB-D, **perches C-stand,
  combo-stand et magic leg** (nouvelle forme « cstand » avec bras et contrepoids),
  chats & taquets 4×4, panneau de renvoi 1×1. Chaque pièce a sa hauteur d'occultation
  et sa **transmission propre** (scrim 0,55, cadre 0,75 — lues par déf, plus en dur).

### Vue 3D retravaillée

- **Chaise en bois** sous le sujet assis (quatre pieds, traverse, dossier à montants).
- **Têtes de lumière par famille** (panneau / tube / fresnel-tungsten-flash avec came,
  corps et lentille) et **modificateurs dessinés en 3D** (rectangles de softbox avec
  membrane allumée, nervures de grilles et battants, disques de dômes, éventails de
  parapluies, entonnoirs de snoots).
- **Caméras** avec barillet de focale proportionnel, matte box sur les angulaires et
  mention ND.
- **Mobilier par type** : assises avec accoudoirs et coussins, tables/bureaux/pupitres,
  bibliothèque, plante, moniteur, cyc — hauteurs issues des mêmes tables que l'occultation.
- **C-stand** rendu en perche (colonne, bras, contrepoids, grip head).

---

## Itération 11 — faisceau, profils d'image et ombres

- **Faisceau corrigé** : le curseur « Faisceau » s'affichait pour toutes les
  lumières et écrasait le faisceau du modificateur — un 60d équipé d'un simple
  bol de réflexion n'a rien à régler. Désormais **le modificateur à faisceau
  défini prime** (bol 60°, snoot 12°, grilles…), sinon l'optic du luminaire ; le
  **curseur n'apparaît que pour les optiques zoomables** (Dedolight **DLH4**
  4,5–48°, clampé dans la plage réelle) ; **battons : narrowing ×0,75** (champ
  déclaré jusque-là jamais lu).
- **Champ de vision sans aplats bleus** : le wedge de FOV du plan était teinté
  d'aplats translucides qui faussaient la colorimétrie des lumières installées —
  bords et cadre pointillé seulement.
- **Bouton « Allumée » stable** : allumer/éteindre une lumière ajoutait ou
  retirait une ligne sous l'aperçu, et l'inspecteur en flex glissait de 18 px —
  **hauteur réservée** au contenu maximum (4 lignes + ratio + expo) pour que
  plus rien ne bouge.
- **Profils d'image + zebres** (par caméra) : 13 profils (Rec.709, HLG,
  S-Cinetone, S-Log3/2, LogC4/3, C-Log3/2, V-Log, B-Log4, REDLog3D, D-Log),
  **profil par défaut selon la marque** (ARRI → LogC3, Sony → S-Log3…). Chaque
  profil porte sa **latitude** (IL avant brûlage) et son **seuil de zebres**.
  Dans l'aperçu, au-delà du genou (latitude − 2,2 IL) le **gain double par IL** —
  l'aperçu continue de brûler là où l'ambiante est plafonnée — et les pixels
  au-delà du seuil du profil sont rayés de **bandes diagonales contrastées**
  (façon ARRI). Migration des scènes existantes (profil de la marque).
- **Dissipation des ombres du sujet** : la dureté d'ombre est **géométrique** —
  taille angulaire apparente de la source vue de la tête
  θ = 2·atan(taille/2 / distance), normalisée de 2° (nette, soleil/COB nu) à
  24° (entièrètement dissoute). Chaque source contribue sa dureté ; la **moyenne
  pondérée par contribution** éclaircit l'ombre du côté sombre (densité et
  pénombre) et élargit l'ombre du nez. Un snoot à 3 m la creuse, une box 90, un
  Octa Dome ou un réflecteur 1,1 m la dissout.
- **Aputure Octa Dome 60** : 25e modificateur — octogonal 60 cm monture Bowens,
  tissu de diffusion 1,5 stop + panneau interne (fiche constructeur/Thomann) :
  faisceau 150°, rétention 0,45, taille apparente 0,60 m ; dessiné en octogone
  sur le plan et en 3D.

---

## Itération 12 — famille de modificateurs amaran/Aputure

Inscription au catalogue des **17 modificateurs Bowens amaran/Aputure** manquants
(specs constructeur help.amarancreators.com, décembre 2026) — de 25 à
**42 modificateurs** :

- **Octa Dome 30/90/120** : même famille que l'Octa Dome 60 (it11) — octogonaux
  one-snap, tissu 1,5 stop + baffle interne + grille ; faisceau 150°, rétention
  0,45, tailles apparentes 0,30/0,90/1,20 m.
- **Light Dome 60/90** : paraboliques 16 côtés (60,5×60,5×40 / 92,5×92,5×59) —
  paroi plus profonde que l'octa : faisceau directionnel 125–130°, double
  diffusion 0,45.
- **Light Box 45×45 / 60×90 / 30×120** : rectangulaires one-snap — toile de
  diffusion avant, rétention 0,85 ; le 30×120 se comporte en strip (70°).
- **Lantern 65/90** : sphères réfléchissantes Velcro — ~340°, rétention 0,95.
- **Light Dome Mini SE** : octabox compacte (diffusion Ø 44,5) pour 150c/300c.
- **Optiques Bowens** : **Spotlight SE 19°/36°** (lentille + shutters 4 feuillets
  internes, porte-gobos M, ≤ 300 W), **Fresnel 15–45°** et **Mini Fresnel 15–30°**
  (lentilles verre Ø 24,5/12 cm, **curseur de zoom** — champ `mod.zoom`, comme
  les optiques zoomables des têtes), **Réflecteur 45°** et **Mini Réflecteur 25°**
  (paraboles facettées).
- **Dessins plan et 3D** : octogones étendus à tout Octa Dome et au Mini SE,
  rectangles Light Box (30×120 au format strip), capsules lanterne étendues,
  disques cerclés de lentille pour les optiques.

*Périmètre : ce lot porte sur les **modificateurs** — les lumières amaran 2026
qui les reçoivent en montage natif (Ray 60c/120c/360c/660c, Halo 60x/100x/200x/
300x/600x) ne sont pas encore listées au catalogue des lumières ; les fixings
Bowens se montent sur les fresnels, flash et tungstène existants.*

---

## Itération 13 — le lot de nuit du 20 décembre 2026

Six chantiers en une nuit, tous sondés au pixel (outils `tools/`) :

1. **Faisceau** — audit des mouvements de hauteur/inclinaison signalés par
   l'utilisateur : la géométrie de rendu est saine (H20 réfutée), ce sont les
   **specs photométriques** qui commandaient. Specs réelles amaran 2026
   relevées (Ray : pinspot COB 70°, 45° avec le réflecteur fourni, ~64 lm/W ;
   Halo : monolight bi-colour 85°, 81-88 lm/W) ; écarts E@1m contre mesures
   constructeur ≤ 1,3 % (`verify-catalogs.js`).
2. **Catalogues** — 77 → **90 lumières** (Ray 60c→660c, Halo 60x→600x,
   Ace 25c, LS 300d, Amaran 200d/300d), 19 → **33 caméras** (FX30/FX9/A7 IV/
   A6700/ZV-E1, Amira, R/R6 II/R7/R8, S5IIx, GH7, Z8, X-H2S), 120 → **150
   optiques** (Signature Prime MP ×8, Panchro/i Classic ×5, Batis ×4, Art 135,
   Sigma L-Mount ×3, XF ×4, Leica DG 12-60…).
3. **Sujet assis + objets portés** — 5 assises avec **hauteur d'assise réelle**
   (`seatH` : chaise 0,45 / tabouret 0,46 / bar 0,75 / canapé 0,42 / fauteuil
   0,45) — les yeux se recalculent `seatH + stature − 1,03` ; **9 objets
   portés** (micro main, perche, cravate, 2 guitares, violon, violoncelle,
   saxophone, harmonica) dessinés en plan, 3D et aperçu (gros plan et corps) ;
   assises dessinées en 3D (tabouret 3 pieds, canapé avec accoudoirs).
4. **Dessins matériels** — trépieds 3D détaillés (jambes en deux tronçons,
   verrous, entretoises, embouts, moyeu, tête + poignée de pan) pour lumière
   ET matériel ; **magic leg**, **C-stand/combo** (bras + disques contrepoids),
   **boom** (colonne deux étages, pince + micro), **pied de micro** distingués ;
   **tissus ressuscités** — la branche 3D « flag » était morte depuis un
   refactoring de forme (drapeau, floppy, soie, cadre diffusion redessinés avec
   pied trois jambes) ; hauteurs par famille dans `makeElement` (qui pilotent
   aussi l'occlusion).
5. **Design + Android** — **3 thèmes** commutables (Nuit / Atelier bois chaud /
   Jour clair) sur le chrome, le canvas restant volontairement sombre partout
   (« écran cinéma ») ; switcher en pastilles dans la topbar, persistance
   `lumaplans:theme`, script anti-flash au chargement, meta theme-color
   synchronisée (la barre Android suit le thème) ; manifest renforcé (3 captures
   Play Store) ; sw v13 ; guide **README-ANDROID.md** (PWA immédiate ou TWA
   Bubblewrap → Play Store).
6. **Vérification** — **PROPOSITIONS.md** (panel de modélisation du sujet,
   objets portés et assises étendus, panel design global, catalogues à venir,
   idées d'outils, Android) + sondes `probe-beam`, `probe-subject`,
   `probe-gear`, `shot-themes`, `verify-catalogs` au vert.

---

## Itération 14 — bilan électrique et outils de terrain (2026-12-20)

La suite du lot de nuit, dans l'ordre des idées de PROPOSITIONS.md :

1. **Bilan électrique & checklist plateau** (bouton « ⚡ Bilan ») — table par
   lumière (alimentation, nominale, intensité, conso = watts × intensité),
   cartes totales : **secteur 230 V** (ampères, circuits 16 A utilisables à
   80 % = 2 944 W, 32 A = 5 888 W), **V-mount 98 Wh** (autonomie à fond,
   batteries pour une journée de 8 h), batteries intégrées, total plateau ;
   **checklist plateau** dérivée de la scène (matériel, mobilier, caméras)
   avec avertissement « N pieds sans sac de lest ». Alimentation classée au
   catalogue : 36 V-mount, 8 batteries intégrées/NP-F, 46 secteur.
2. **Calculateur de gel** — ligne « CCT filtré » dans l'inspecteur lumière :
   balayage du locus de Planck (`cctOfRGB`, 1800-12000 K) sur la couleur
   filtrée → « ≈ 3200 K (−134 mired) · flux 80 % ». Gels CTO/CTB (½ et
   pleins) **recalibrés** sur le locus : CTO plein 5600→3200 pile.
3. **Mode client** — touche **C** (ou bouton ⛶) : chrome masqué, plan plein
   écran, bouton flottant « ✕ Client » pour sortir ; présentation au client
   sans les inspecteurs.
4. **Bouton Installer PWA** — visible seulement si le navigateur signale
   `beforeinstallprompt` (Chrome/Edge, HTTPS).
5. **Raccourcis manifeste** — appui long sur l'icône : « Nouvelle scène »
   (?new=1), « Scènes » (?scenes=1), « Bilan » (?bilan=1), câblés au
   démarrage.
6. **Rappel 180°** — sous l'obturateur, inspecteur caméra : « 1/(2 × im/s) —
   1/50 s pour 25 im/s ».

Sondes : `probe-bilan.js` (listes PWR node + bilan contrôlé + gel/CCT) et
`probe-outils.js` (mode client, Installer, 180°, ?bilan=1) — toutes vertes.
sw v14.

## Itération 15 — suite du programme « réalise les » (2026-12-20)

Dans l'ordre annoncé après le bilan électrique :

1. **V2 — Bras articulés du sujet** — nouvelle ligne « Bras » dans
   l'inspecteur sujet : *Le long du corps* ou *Levés, mains devant*. Helper
   `drawArms` partagé entre l'aperçu corps entier (bodyMode) et la vue 3D :
   haut du bras en manche de chemise, avant-bras et main en teintes peau ;
   coudes et poignets replacés selon la pose. Debout ou assis, le sujet tient
   son geste — la guitare et le micro à main s'ancrent dans la main levée.
   Le gros plan (bras hors cadre) et le glyphe vu de dessus restent sans bras.

Sonde : `probe-arms.js` (data vm + delta pixels vue 3D et aperçu bodyMode,
poses bas/levés/guitare, inspecteur) — verte du premier coup. sw v15.

2. **D6 — Tablette terrain** — à 900 px et moins : barre d'onglets basse
   (📚 Bibliothèque / 🎬 Scènes / 🔍 Inspecteur, cibles 55 px), la
   statusbar cède sa place, palette et inspecteur deviennent des
   **tiroirs escamotables** au-dessus du plan plein écran (un seul ouvert
   à la fois ; re-tap sur l'onglet ou tap sur zone vide = fermeture ; tap
   sur un élément = l'inspecteur s'ouvre). Gestes sur le plan :
   **pincer/étirer pour zoomer** (bornes 12-260), deux doigts pour
   déplacer, un doigt pour paner. Topbar défilante horizontalement.

Sonde : `probe-tablette.js` (Input.dispatchTouchEvent réel, émulation
834×1112, tiroirs + pinch + pan + modale Scènes) — verte au 3e run
(deux pièges de sonde : sémantique « points actifs » de touchEnd, tiroir
ouvert recouvrant le point de tap). sw v16.

3. **V6 — Repères de cadrage corporel** — dans l'aperçu corps entier
   (bodyMode), quatre lignes pointillées ambrées marquent les repères du
   corps : **tête, poitrine, taille, genoux** — on voit où tombe le buste
   dans le cadre 16:9 / 2.39:1 selon la distance caméra. La ligne d'info
   de l'aperçu ajoute la **taille de plan** déduite de la hauteur visible
   (`Light.shotSizeOf` : gros plan, tête-épaules, buste, plan taille,
   américain, plan grand). Masquables par sujet : inspecteur
   « Repères cadrage » (*Affichés* / *Masqués*).

Sonde : `probe-cadrage.js` (data vm, delta pixels bodyMode on/off,
shotSizeOf sur 6 hauteurs, inspecteur) — verte au 2e run (1 piège de
sonde : headFrac mesurée après restauration de la caméra). sw v17.

4. **Objets portés multiples** — `el.carried` passe de chaîne unique à
   **liste d'ids** : guitare ET micro à main, perche ET harmonica…
   L'inspecteur sujet remplace le menu déroulant par une **grille de cases
   à cocher** (les 9 objets). Les anciennes scènes (chaîne) sont migrées au
   chargement (sanitize : chaîne → tableau, ids valides, uniques). Les
   quatre rendus suivent la liste : glyphe en plan, aperçu corps entier,
   gros plan visage, vue 3D.

Sonde : `probe-portes.js` (data vm, migration localStorage avec
rechargement complet, garbage trié, deltas pixels bodyMode/plan/3D, cases
à cocher de l'inspecteur) — verte du premier coup. sw v18.

5. **Correctif — cercle blanc sur le visage** (signalé par l'utilisateur) —
   les dégradés « éclairages » du mode visage additionnaient chaque
   lumière frontale en `lighter` : la peau déjà claire (R≈233) s'écrêtait
   en **disque blanc** sur le haut du visage — et le contre-jour (rim,
   derrière le sujet) peignait un disque frontal de surcroît. Deux
   corrections : les rims sont exclus des dégradés frontaux (leur rôle est
   le liseré de bord plus bas), et la composition passe en **`screen`** —
   la lumière tend vers le blanc sans écrêtage. Même correction pour le
   lavage lumineux du bodyMode.

Sondes : `debug/face-contribs.js` (vm : contributions et centres des dégradés
prédits) + `shot-visage.js`, `map-png.ps1`, `sample-png.ps1` (captures et
cartes RGB/ASCII) — disque FFFFFE confirmé au hotspot prédit de la key,
fix vérifié : pic F5D8C1 chaud, yeux devenus visibles. sw v18 (même lot).

6. **Soleil / extérieur** (idée d'outil §5 n° 2) — nouvelle lumière de la
   marque « Extérieur » : **« Soleil (parallèle) »**. Au lieu de rot/tilt :
   **azimut + hauteur solaire** (cap où le soleil se trouve). Lumière
   parallèle : éclairement **constant** (pas de loi inverse du carré — il
   éclaire tout), ombres en **projection parallèle** (décalage = hauteur ÷
   tan(altitude)), point solaire virtuel à 4 m pour le visage, **flèche +
   disque** sur le plan. 100 % ≈ 123 % de la référence : on règle 15-30 %.
   Les réflecteurs renvoient le soleil via le chemin bounce existant.

   Sonde : `probe-soleil.js` (vm : E constante en 2 points, cap/hauteur →
   direction, rim 22,9 % az 215 / frontal 64,7 % az 30, ombres parallèles ;
   CDP : plan, inspecteur Azimut/Hauteur solaire, hauteur 35→70) — verte au
   3e run (2 pièges de sonde : onglet palette par défaut « Sujets »,
   assertion rim écrite en valeur frontale). sw v19 (lot §5).

7. **Pratiques visibles** (idée d'outil §5 n° 3) — 4 matériels « Décor »
   qui **émettent vraiment** : lampe de chevet (800 lm), enseigne néon
   (350 lm), tube Ledo (2400 lm), guirlande (500 lm). Source ponctuelle
   isotrope — E = lm/(4π·d²), sans faisceau ni orientation : **petite
   contribution** au visage (tube à 1,15 m ≈ 4 %), mergée dans `faceInfo`
   par `practicalContribs` (rôles front/rim, auto-exclusion d'occultation
   comme les réflecteurs). **Halo** chaud sur le plan, **lueur** à la
   hauteur d'émission en 3D, case « Allumée » dans l'inspecteur.

   Sonde : `probe-pratiques.js` (vm : 4,2 % / 0,5 % / drapeau qui coupe /
   éteint ; CDP : halo, palette « Décor », lueur 3D, inspecteur) —
   **verte du premier coup**.

8. **Shot list — cadrages multi-caméra** (idée d'outil §5 n° 5) —
   `S.shots` par scène : bouton **« 🎬 Cadrages »** en barre → modale à
   lignes éditables (nom de prise, caméra, taille de plan, notes),
   ajouter/supprimer, **« 🖨 Imprimer la liste »** → liste papier régie
   (`#shotPrint` + `@media print` : seule la liste s'imprime). La taille
   de plan est **automatique** au choix d'une caméra :
   `shotSizeOf(2·d·tan(fov/2))`, normalisée sur les entrées affichées
   (minuscules moteur vs capitales — seul piège du lot, sonde run 3).
   Enregistré avec la scène (sanitize au chargement).
   Sonde : `probe-shotlist.js` (vm : sanitize ; CDP : modale, taille
   auto, impression mockée, persistance après rechargement) — **verte**.

9. **Fiche équipe — tech print** (idée d'outil §5 n° 6) — bouton
   **« 📋 Fiche »** → modale : **capture du plan** (canvas → data URL
   PNG), table des lumières (nom, alimentation, **conso effective**
   W × %, modificateur + gel/soie, hauteur, **angle au sujet**
   0° = devant + distance), total plateau, caméras/matériel/mobilier
   dérivés ; **« 🖨 Imprimer la fiche »** → `#fichePrint` (`@media print`
   partagé avec la shot list), **« ⬇ PNG du plan »** en téléchargement.
   Sonde : `probe-fiche.js` (vm : démo 510/90 W ; CDP : image, tables,
   angle 314° · 2,4 m, impression, PNG) — **verte du premier coup**.

10. **Radar de placement** (idée d'outil §5 n° 9) — vue simplifiée pour
    le téléphone pendant le montage du plateau : **sujet au centre**
    (orientation incluse), cercles de distance 1-4 m, **lumières**
    (couleur CCT, halo, trait vers le sujet, nom + intensité),
    **caméras** (cône de FOV), matériel et mobilier en points gris.
    Auto-cadré, vue figée (ni sélection ni zoom). Bascule : onglet
    **« Radar »** des vues, bouton **« 📡 Radar »** en barre, ou
    **`?radar=1`** (lien partagé — le hash de scène reste `#d=`).
    Sonde : `probe-radar.js` (delta pixels, onglets, `?radar=1`) +
    échantillonnage pixels (5 éléments aux positions prédites) —
    **verte du premier coup**.

11. **Détection chemins/câbles** (idée d'outil §5 n° 10) — **couloir
    caméra → sujet** de 0,9 m : bande ambre faufilée + axe pointillé sur
    le plan (et sur le radar). Le matériel **posé au sol** (hauteur ≤ 0,35 m :
    nappe de câbles, sac de lest, apple-box…) dont un coin ou un milieu de
    bord croise le couloir porte un **⚠** et une ligne d'avertissement dans
    la checklist du bilan (« risque de marche : gaffer à plat ou longer le
    couloir »). Nouveau matériel : **nappe de câbles** (1,20 × 0,18 m,
    3 cm au sol). Piège : `GEAR_H` à `null` (boom, trépied) — `null > 0,35`
    est faux, le boom passait au test (sonde run 1).
    Sonde : `probe-chemins.js` (vm : 0/1/1 + Cam 1 ; CDP : hook 0→1,
    delta pixels, bilan) — **verte**.

12. **Alimentation batterie / secteur par lumière** (demande utilisateur,
    2026-12-20) — inspecteur lumière : section **« Lumière — alimentation »**
    (Auto — défaut du modèle / Secteur 230 V / Batterie). En batterie :
    **catalogue de 6 batteries** (V-mount 98/150/230 Wh, Gold-mount 150/288 Wh,
    NP-F 72 Wh) avec **autonomie ≈ Wh × 90 % ÷ W** et poids. Le bilan
    électrique gagne la classe « batterie externe » (5e carte), l'autonomie
    par modèle de batterie, la ligne **« Batteries : »** dans la checklist
    plateau (listing du matériel global, avec le nombre pour 8 h) et un ⚠
    au-delà de 6 kg de batteries. Fiche équipe alignée (colonne Alim avec le
    modèle + ligne Batteries). Défauts de classe sans modèle choisi :
    V-mount → 98 Wh, NP-F → 72 Wh, secteur → Gold-mount 288 Wh.
    Sonde : `probe-alim.js` (vm : matrice 10/10 + sanitize ; CDP : bilan
    6 lumières, 5 cartes, checklist, inspecteur, bilan réouvert identique) —
    **verte** ; `probe-bilan.js` et cdp-test relancés, toujours verts.

13. **Checklist « Matériel à prendre / à ramener »** (demande utilisateur,
    2026-12-20) — bouton **« 🎒 Matériel »** en barre : checklist consolidée
    de la scène en 10 sections — Lumières (par modèle), Modification &
    gélatines (octa + CTO…), Supports & lest (⚠ pieds sans sac de lest),
    Matériel plateau, Batteries (modèle, autonomie, nombre pour 8 h, poids),
    Caméras (ND), Objectifs, Accessoires caméra, Mobilier, Portés. Chaque
    ligne se **coche** (chargement / retour) : état mémorisé dans la scène
    (`S.packed`, voyage avec le JSON et le lien de partage), progression
    « X / Y lignes cochées », bouton « Tout décocher » et **impression
    papier** (#matPrint, cases ☐/☑). Raccourci **`?materiel=1`**. Le
    regroupement des batteries est partagé avec le bilan électrique
    (`battGroupsOf`).
    Sonde : `probe-materiel.js` (vm : sanitize `packed` ; CDP 6 phases —
    21 lignes / 10 sections / ⚠, cases + persistance localStorage, reset +
    impression ☑/☐, bilan inchangé après extraction, `?materiel=1`) —
    **verte** ; probe-alim et cdp-test relancés, toujours verts.

14. **Accessoires caméra** (demande utilisateur, 2026-12-20) — l'inspecteur
    caméra a une grille **« Accessoires »** : 17 entrées classées (cartes SD
    V90 / CFexpress B, trépied vidéo à tête fluide, trépied strict, gimbal,
    slate, micros-cravate / canon / enregistreur 2 pistes, batteries caméra
    FZ100 / NP-F / secteur + fausse batterie, moniteur 5", matte box,
    suiveur-focus, plaque quick-release) — **cocher** une entrée l'ajoute à
    la caméra, décocher la retire. La checklist matériel gagne les sections
    **Objectifs** (une ligne par focale, avec les repères des caméras qui la
    montent) et **Accessoires caméra** (regroupés par accessoire, repères +
    poids total, 2 décimales sous 0,1 kg). La scène démo équipe les deux
    caméras (CFexpress + trépied + micro + FZ100 / SD + NP-F + gimbal).
    Sonde : `probe-acc.js` (vm : catalogue + sanitize `acc` ; CDP : chips
    inspecteur, toggles → `el.acc`, modale matériel contrôlée 3 sections /
    6 lignes, scène démo 7 accessoires) — **verte** ; probe-materiel mis à
    jour (21 lignes / 10 sections), probe-alim et cdp-test relancés,
    toujours verts.

15. **Listes déroulantes, ordre alphabétique, profils d'image** (demandes
    utilisateur, 2026-12-20) — la row **« Accessoires »** de l'inspecteur
    caméra passe de la grille de chips à une **liste déroulante**
    (« Ajouter un accessoire… », 17 entrées groupées par catégorie puis
    triées) et des lignes **« 2× Trépied vidéo »** avec boutons **− / +** :
    garder un accessoire en double compte comme **quantité** (2 cartes SD
    identiques, 3 trépieds…). La checklist suit : poids × quantités,
    caméras listées sans doublon. **Partout, les listes sont triées par
    ordre alphabétique** (localeCompare « fr ») : les 5 onglets de palette
    (séparateurs de catégories supprimés), les groupes de marques
    (modèles de caméra / de lumière, objectifs, profils), les selects
    assise, bras, sexe, coiffure, barbe, caméra liée, modificateur,
    gélatine et batterie, les chips d'objets portés. Catalogue de
    **profils d'image porté à 21** (ajouts RED Log3G10, DJI D-LogM,
    GoPro GP-Log, Insta360 I-Log, Fujifilm F-Log2, PQ — toutes caméras
    hlg) et **« Pas de profil »** en tête de chaque liste de profils :
    rendu neutre (knee 2,2, gain 1, zébrures coupées).
    Sonde : `probe-alpha.js` (vm : catalogues triés + 21 profils + ids
    « Pas de profil » ; CDP : 5 onglets palette, inspecteurs lumière /
    caméra / sujet, sélection « Pas de profil » puis retour LogC3) —
    **verte** ; probe-acc réécrit (listes + quantités), probe-materiel,
    probe-alim et cdp-test relancés, toujours verts.

16. **Jambes et bras articulés** (2026-12-20) — le sujet ne s'arrête plus
    au buste : en **vue 3D**, deux jambes descendent du bassin au sol
    (debout), avec chaussures sombres ; assis, cuisses sur l'assise et
    tibias verticaux — pieds au sol, ou sur le repose-pieds du tabouret
    de bar (assise ≥ 0,6 m). L'**aperçu corps entier** suit la même
    règle, et assis, l'étendue du sujet redevient assise + buste +
    calotte au lieu de la stature pleine. Les bras articulés (point V2)
    sont recâblés sur cette géométrie dans les deux rendus.
    Sonde : `probe-jambes.js` (vm : seatH du tabouret de bar ; CDP : 3D
    debout — jambes symétriques, chaussure, torse chemise ; 3D assis
    chaise et bar ; bodyMode debout / assis avec delta de pixels — scène
    dépouillée au sujet + lumières pour que le corps et le trépied de la
    caméra liée ne dessinent pas par-dessus les échantillons) —
    **verte** ; probe-subject, probe-arms, probe-cadrage, probe-portes,
    probe-it10 et cdp-test relancés, toujours verts.

17. **Bras lisibles** (demande utilisateur, 2026-12-20) — « on ne les voit
    quasiment pas sur le visualisateur » : la manche, de la même teinte que
    la chemise du buste (20 % plus foncée), disparaissait dedans. Chaque
    segment est maintenant doublé d'un **liseré sombre** (stroke épaissi
    tracé dessous), une **casquette d'épaule** détoure le bras du buste, la
    manche est nettement plus foncée que le torse (shirtL·0,62 contre
    shirtL), les bras sont légèrement écartés du corps et les mains
    épaissies et cerclées. Mesuré en 3D : manche (41,61,78) contre buste
    (67,98,126) — contraste 111 (avant : 58) ; avant-bras peau
    (194,158,131).
    Sonde : `probe-arms.js` enrichi d'une phase 4 « visibilité » (scène
    dépouillée sujet + lumières ; manche ≥ 50 plus sombre que le buste,
    avant-bras plus clair que la manche, segments distincts) — **verte** ;
    probe-jambes relancé, toujours vert.

18. **Ombres portées et diffusion** (demande utilisateur, 2026-12-20) —
    « des ombres énormes autour du bureau ; même le dome light 60 en crée
    énormément alors que la lumière est diffuse » — mesuré puis corrigé :
    `Light.floorShadows` ne connaissait la taille de source que via le
    terme de pénombre (dôme 60 à peine 7 % plus clair qu'un COB nu à
    géométrie égale). La dureté θ d'it11 (taille angulaire de la source
    vue de l'occultateur) y est réutilisée : **α × (1 − 0,55·soft)** —
    dôme, box, lanterne, soie dissipent l'ombre, le COB nu la creuse ; la
    pénombre élargie suit le même soft. Les hauteurs entrent deux fois :
    le pied en hauteur rapetisse k (l'ombre du sujet passe de ×6,0 à
    ×2,8 à 2,6 m) et dObs (distance 3D lumière → sommet de l'élément)
    module la taille angulaire. Mesuré : α sujet 0,245 au dôme contre
    0,366 nu, softness 0,55 contre 0,13 ; sol dans l'ombre plus clair
    (Δ somme RGB +8).
    Sonde : `probe-ombres.js` (vm : sizes des mods + θ théorique ; CDP :
    floorShadows bare vs light-dome-60 à 2,0 et 2,6 m, apparié par
    occultateur ; pixels — jupe de l'ombre du sujet à 15 %, scène
    dépouillée, faisceaux et labels coupés) — **verte** ; cdp-test,
    probe-soleil, probe-gear et probe-it11 relancés, toujours verts.

19. **Bouton « Sauver »** (demande utilisateur, 2026-12-20) — « je ne vois
    pas de bouton sauvegarder » : le persist automatique passe par un
    debounce de 900 ms (invisible) et Ctrl+S existait sans être visible.
    Un bouton **💾 Sauver** rejoint la toolbar (avant « Scènes ») :
    écriture immédiate du localStorage (`saveNow`, sans debounce) + toast
    « Scène sauvegardée ».
    Sonde : `probe-save.js` (bouton présent, avant « Scènes », titre
    Ctrl+S ; nom de scène modifié → clic → marqueur dans le localStorage
    avant le debounce, toast, restauration) — **verte** ; probe-outils
    relancé, toujours vert.

20. **Exports multi-formats et dossier technique** (demande utilisateur,
    2026-12-20) — « exporter le fichier en PDF et autres avec une mise en
    page sympa… donné à des techniciens vidéo… tous les onglets doivent
    être exportables dans des formats différents » : chaque onglet s'exporte
    et un bouton **📄 Dossier** (toolbar, après « Fiche ») génère le
    document d'installation complet.
    - **Bilan** : 🖨 PDF (`#bilanPrint`) + ⬇ CSV (consommations par
      lumière, totaux, autonomies batteries).
    - **Cadrages** : 🖨 PDF (existant) + ⬇ CSV shot list.
    - **Matériel** : 🖨 PDF (existant) + ⬇ CSV checklist.
    - **Fiche équipe** : 🖨 PDF + PNG du plan (existants).
    - **Dossier** : captures plan + radar, repères (coordonnées mètres,
      angles), table des positions de tous les éléments (type, X/Y,
      rotation, hauteur, détails), **mise en place pas à pas** (sujet puis
      lumières allumées d'abord : pied à X/Y, support le plus proche, tête
      à la hauteur, visée/angle au sujet, intensité, alimentation,
      ⚠ chemins câbles), caméras (position, axe, objectif, accessoires,
      cadrages), alimentation, cadrages, checklist. Sorties : 🖨 PDF,
      🖼 PNG plan, 🖼 PNG radar, ⬇ CSV positions.
    - **Radar** : capture PNG (via le Dossier).
    CSV : BOM UTF-8 + séparateur « ; » (Excel FR). PDF : impression
    navigateur → « Enregistrer au format PDF » (zones `@media print`,
    Georgia, tables bordées, pas-à-pas insécables).
    Sonde : `probe-export.js` (espions `createObjectURL`, clics d'ancre
    download et `window.print` ; BOM relu en octets car `blob.text()`
    l'avale ; 12 éléments → 12 lignes de positions, captures plan/radar,
    0 erreur page) — **verte** ; cdp-test, probe-bilan, probe-shotlist,
    probe-fiche, probe-materiel, probe-radar, probe-outils et probe-save
    relancés.

21. **Batteries V-lock caméra** (demande utilisateur, 2026-12-20) —
    « possibilité d'ajouter les batteries V-lock pour la caméra » :
    les caméras du catalogue ont désormais une conso corps typique
    (`watts:` sur les 33 entrées, ex. FX6 13 W, R5C 12 W, VRaptor 75 W)
    et l'inspecteur caméra propose un menu **Batterie** (« — interne /
    plaque — » + les 6 batteries amovibles du catalogue). Une batterie
    choisie affiche la conso, l'autonomie (Wh × 90 % ÷ W), la masse et
    le type de monture ; elle entre dans le bilan (« Caméras —
    batteries » : conso + autonomie par caméra, uniquement si au moins
    une caméra a une batterie), dans la checklist batterie (regroupement
    par modèle) et dans la ligne matériel (« Caméra X · V-mount 98 Wh
    ≈ 6,8 h »). Migration des scènes existantes : `battId: ""` par
    défaut.
    Sonde : `probe-vlock.js` (scène contrôlée FX6 + LS 600d comme
    probe-alim ; clic caméra sur le canvas → inspecteur, choix vm-98 →
    6,8 h, bilan 3 sections avec table caméras, persistance localStorage
    après debounce, checklist matériel, restauration) — **verte**.

22. **Cohérence visualisateur ↔ vue 3D** (demande utilisateur,
    2026-12-20) — « la tête du sujet est dans ses épaules, son torse
    est gigantesque ; la vue 3D et le visualisateur doivent être
    cohérents » : le buste 3D s'ancreait autrement que l'aperçu —
    ligne des épaules à 0.5 R sous le centre des yeux (tête enfoncée de
    la moitié, coins d'épaules à mi-visage) et torse à 1.15 ×
    shoulders/2 (±2.41 R au lieu de ±1.7 R). Les deux vues partagent
    désormais la même géométrie, **en unités R** (R = rayon de tête)
    mise à l'échelle du coefficient d'épaule du sujet
    **k = shoulders / (2 × headR)** (défaut 2.19) :
    - ligne des épaules à **0.78 R** sous le centre des yeux (l'aperçu
      avait les coins d'épaules au même niveau, juste sous le menton) ;
    - bords du torse à **±0.78k R** (1.70 R par défaut), coins à
      ±0.39k R, encolure creusée de +0.19 R sous la ligne d'épaules ;
    - visualisateur : demi-largeur `0.78 × kW × R` — 1.70 R par défaut
      (inchangé), suit désormais les épaules du sujet ;
    - bras 3D (`drawArms`, ancrés à ±1.02 × demi-largeur) et cou
      (bas à headY + 1.1 R) recalés sur la nouvelle géométrie ; jambes,
      mobilier et objets portés gardent l'ancre métrique (shW).
    Marqueur géométrique `cv._lp3d3d` (vue 3D), miroir de `cv._lp3d`
    (aperçu), pour les sondes.
    Sonde : `probe-3d.js` (marqueur 0.78 R + k3, pixels 3D en scène
    réduite sujet+lumières — crâne, menton, encolure, demi-largeur à
    hipY ±3.5 px de bw3, visualisateur, shoulders 0.52 suivi par **les
    deux** vues, pose assis) — **verte du premier coup** ; `probe-arms`
    (phase 4) mis à la nouvelle géométrie.

23. **Balance des blancs caméra + tirage du visualisateur** (demande
    utilisateur, 2026-12-20) — « je dois pouvoir changer la température
    de couleur de la caméra et le visualisateur change en fonction » :
    chaque caméra liée à un cadre a sa row **« Balance des blancs »**
    dans l'inspecteur (auto, puis 2800 à 7500 K — 7 préréglages), avec
    affichage de la **CCT de la lumière dominante** (plus proche valeur
    du locus Planck, `cctOfRGB`) et du tirage perçu (chaud / froid /
    quasi neutre, seuil ±300 K). WB posé → le visualisateur teint **toute
    l'image** (sujet, avant-plans, fond — avant zebres, cadre et HUD) du
    tirage perçu = couleur de la lumière dominante ÷ référence WB,
    normalisée par canal sur son maximum (le « multiply » ne peut
    qu'assombrir), borné à [0.45, 1] : WB 5600 K sur une lumière 3200 K
    → tirage chaud (b ×0.55), WB = lumière → neutre, auto (`wbK: 0`,
    défaut) → aucun tint. Migration des scènes existantes : `wbK: 0`.
    Sonde : `probe-wb.js` (fabrique + migration sanitize, inspecteur
    8 options + dominante 3200 K, pixels peau r/b du visualisateur :
    neutre à 0 et 3200, ×1.73 à 5600 sur 955 pixels stables — seuil
    r > 60 car la lumière par défaut regarde à côté, visage à ~0.29,
    persistance, restauration) — **verte**.

24. **Trépied ⇄ réflecteur + hauteur du réflecteur** (demande
    utilisateur, 2026-12-20) — « je dois pouvoir ajouter un trépied à
    un réflecteur et inversement… je dois pouvoir changer la hauteur du
    réflecteur » : les réflecteurs (matériel `bounce`) avaient une
    hauteur figée — disque 3D rendu à 0.45 + rayon, panneau à sa
    hauteur produit `ph`, renvoi photométrique à 0.85 m fixe. Désormais :
    - **hauteur réglable** par réflecteur — disque : centre (0.35–2.8 m,
      défaut 0.45 + rayon) ; panneau : haut (0.5–3.0 m, défaut `ph`) —
      lue par le rendu 3D (disque et panneau), l'aperçu (éléments de
      fond), les occlusions (`topH`) et le point de renvoi
      (`bounceContribs` : disque → son centre, panneau → sa demi-hauteur) ;
    - **couplage trépied** — row « Trépied » de l'inspecteur réflecteur
      (« — Pied intégré — » ou les pieds de la scène : `DATA.STAND_IDS`
      — C-stand, combo, magic leg, micro-panicaut, pied micro, trépied),
      et **l'inverse** : row « Réflecteur » dans l'inspecteur du pied.
      Le montage : les deux références se désignent (`standId`/`holdId`,
      la migration sanitize répare les références pendues), le disque
      est ramenée à la position du pied et centré sur sa tête (hauteur
      bornée 0.35–2.8 m) ; monté, le pied intégré du disque est tué
      (le pied dessine sa colonne).
    Migration des scènes existantes : `standId: ""` / `holdId: ""`,
    hauteur coercée si invalide.
    Sonde : `probe-tripode.js` (fabrique, sanitize champs absents /
    orphelins, inspecteur, montage et décrochage **des deux côtés**,
    persistance, photométrie du renvoi à 0.6 vs 2.2 m — 952.8 contre
    1531.9 lux) — **verte**.

25. **Exposition du sujet selon le profil d'image** (demande
    utilisateur, 2026-12-20) — « ton indicateur d'exposition du sujet
    doit tenir compte des spécificités du profil d'image utilisé… en
    fonction des caméras et de leur profil d'image » : les deux
    indicateurs (ligne « Expo · » du panneau de statistiques et mesure
    d'exposition de l'inspecteur caméra) verdictaient correct /
    sur / sous-exposé à **±0.5 EV fixe** — la latitude des courbes log
    était ignorée. Nouveau `Light.exposureBandOf(profil)` :
    **bande = clamp((stops − 2.2) × 0.3 ; 0.5 ; 1.5)** — même logique
    que le knee du visualisateur (stops − 2.2) : 709 / S-Cinetone
    ±0.50 (inchangé), HLG ±0.63, D-Log ±0.84, S-Log2 ±0.99, V-Log
    ±1.14, S-Log3 ±1.23, LogC4 ±1.29, PQ ±1.50 ; « Pas de profil »
    retombe sur 709. La ligne « Profil : » de l'inspecteur affiche la
    bande (« EV correcte ± 1,23 IL »). L'EV reste physique (obturateur
    × ouverture × ISO × ND) — seule la bande de verdict suit le profil.
    Sonde : `probe-exposition.js` (11 bandes exactes, verdicts
    calibrés par ISO à +0.83 et +1.83 EV : 709 surexposé, S-Log3
    correcte à +0.83 puis surexposée à +1.83, « Pas de profil » = 709
    avec la ligne masquée, les deux indicateurs d'accord, persistance)
    — **verte**.

26. **Audit utilisateur points a→l + correctifs Gemini** (liste
    d'attente, 2026-12-20) — corrections et durcissements divers :
    - **Modèle de lumière** — le select « Modèle » met à jour
      `modelId`/`name`/`cct` mais pas `el.defId` (incohérence visible
      dans le lien `#d=`) : `el.defId = v` ajouté au callback ;
    - **C-stand** — l'id de test « cstand » ne correspondait jamais à
      l'entrée catalogue « c-stand » → row « Hauteur » jamais affichée
      pour ce pied ; corrigé. Libellé «  étiquette » du trépied :
      espace de trop retiré ;
    - **Suppression** (`deleteEl`) — les références orphelines sont
      nettoyées : caméra supprimée → `subj.camId` vidé et cadrages
      (`S.shots`) de cette caméra filtrés ; pied ou réflecteur
      supprimé → couplage `standId`/`holdId` de l'autre côté effacé ;
      sujet prévisualisé supprimé → retour au repli. L'undo applique le
      même nettoyage (`previewSubjectId`) ;
    - **Bilan électrique** — `vmH`/`vmDay` partaient d'une batterie
      fixe de 98 Wh : désormais les **Wh réels** des batteries V-mount
      affectées aux lumières (`battOf`, catalogue) — autonomie =
      Σ Wh × 0.9 ÷ W total, et nombre de batteries pour une journée de
      8 h calculé par lumière ;
    - **Échappement** — les noms du checklist (bilan et fiche) passent
      par `esc()` : un `defId` importé piégé ne peut plus injecter de
      HTML ;
    - **Alimentation** — `amaran-ace-25c` ajouté à PWR_P (batterie
      intégrée) ; les Halo restent au secteur (alimentation 230 V
      intégrée — vérifié, documenté) ;
    - **Encodage URL de partage** — `btoa(unescape(encodeURIComponent(…)))`
      (déprécié) remplacé par `TextEncoder`/`TextDecoder` : **mêmes
      octets**, donc les liens `#d=` existants restent lisibles (le
      décodage garde le chemin legacy en repli) ;
    - **Performance du drag** — `pathWarnings` et `floorShadows` se
      recalcularaient à chaque frame : caches à **signatures**, sans
      fenêtre temporelle (jamais de valeur périmée) — chemins caméra
      signés caméras/sujets/matériel, ombres signées lumières + cache
      par élément (seul l'élément draggé est recalculé, une lumière
      draggée recalcule tout car toutes les ombres changent) ;
    - **CSS** — `grid-template-rows: 24px` du media query ≤ 860 px :
      mort, écrasé par le bloc ≤ 900 px (tabbar D6) qui passe après —
      retiré ;
    - **tools/** — `cdp-test.js` dérive ses chemins de `__dirname`
      (plus d'absolu) ; `android-init.js` prend le mot de passe keystore
      dans la variable `LUMAPLAN_KS_PW` (plus en clair dans le
      fichier) ; diagnostics déplacés dans `tools/debug/`
      (`face-contribs.js`, `crop-169.ps1`, `it8-check*.ps1`,
      `specs-it8.md`) ; artefacts (`out-*.txt`, `shot-*.png`,
      `.serve.log`) purgés et `.gitignore` ajouté.
    Sonde : `probe-audit.js` (33 vérifications : round-trip + compat
    legacy de l'encodage URL, defId modèle, rows C-stand/Étiquette,
    deleteEl orphelins et undo, bilan à Wh réels — 0,59 h au lieu des
    0,29 h de l'ancienne constante —, checklist échappée, `__chemins`
    qui suit un déplacement sans attente) — **verte**.

27. **Synchronisation Firebase PC ⇄ téléphone** (liste d'attente,
    item 7, 2026-12-20) — les scènes voyagent entre les deux
    appareils via une Firebase Realtime Database :
    - **Module `js/sync.js`** — sans SDK ni build : appels REST bruts
      (`GET`/`PUT` de `<databaseURL>/sync/<secret>/scenes/<id>.json`,
      requête CORS simple qui marche aussi depuis `file://`) ;
      configuration dans `lumaplans:sync` (`db`, `secret`, `on`) ;
    - **Poussée** — `Scene.persist` est patché : chaque sauvegarde
      (y compris l'auto-sauvegarde) marque la scène « sale » et une
      poussée part après 2 s de quietude ; les boutons « ⬆ Pousser
      maintenant » / « ⬇ Tirer maintenant » forcent l'instantané et le
      téléchargement ;
    - **Tirée** — sondage toutes les 15 s + rattrapage au démarrage +
      bouton « Ouvrir » de la liste des scènes : la scène distante
      n'est adoptée que si `remote.updatedAt > local.updatedAt`
      (**Last-Write-Wins** — `persist` pose déjà l'horodatage) ;
    - **Suppressions** — une scène supprimée d'un côté laisse une
      pierre tombale `{deleted:1, updatedAt}` : l'autre côté ne la
      ressuscite pas ;
    - **Anti-boucle** — la scène distante adoptée passe par `saveStore`
      (pas `persist`) : elle n'est jamais repoussée ;
    - **Modale « ☁ Sync »** — bouton de la barre d'outils : URL de la
      base Firebase + secret d'accès, interrupteur marche/arrêt, état
      (☁ actif / en pause / non configuré, poussé à, tiré à, ⚠
      erreurs) et les deux boutons manuels.
    **Mise en place Firebase** (une fois, ~5 min) : console
    .firebase.google.com → « Ajouter un projet » → **Build → Realtime
    Database → Créer une base de données** (région au choix) → onglet
    **Règles** → coller `{"rules":{".read":true,".write":true}}` →
    Publier. Le **secret** saisi dans la modale est inséré dans
    le chemin de l'URL et fait office de code d'accès : ne partage
    l'URL de la base (avec le secret) qu'avec toi-même. Dans la
    modale ☁ : coller l'URL de la base + un secret de ton choix,
    activer — **le même couple sur le PC et le téléphone**.
    Sonde : `probe-sync.js` (13 vérifications contre un mock RTDB
    node embarqué : config, poussée à 2 s, tirée par bouton, LWW dans
    les deux sens, pierre tombale poussée par « Suppr », URL collée
    avec slash final, zéro erreur page) — **verte**.

28. **Débordement de la barre d'outils → page étirée** (correctif
    layout découvert à la régression après le bouton ☁ Sync,
    2026-12-20) — `body` est une grille à colonne **auto**, dont le
    minimum vaut le min-content des éléments : la barre supérieure
    `nowrap` (~2069 px avec 14 boutons) **gonflait la colonne au-delà
    du viewport** et étirait `#main` — le canvas mesurait 61 px de
    plus selon le nombre de boutons (1444 ↔ 1505), et le latéral
    droit tombait hors écran sous ~2070 px de large. Correctif :
    `overflow-x: auto` + `#topbar > * { flex-shrink: 0 }` dans la
    règle de base de `#topbar` (le même traitement que la branche
    ≤ 900 px) — un conteneur défilant a un minimum automatique nul :
    la colonne reste à la largeur du viewport et la barre défile si
    les boutons débordent (hauteur 54 px inchangée).
    **Effet de bord rattrapé au passage** — la sonde `probe-jambes`
    échantillonnait l'entre-jambes assis sur `yShin = floorY −
    0,225·scaleY` (hauteur du canvas) alors que le sommet de l'anneau
    1 m suit `floorY − 0,22·scaleX` (**largeur**) : marge de 0,8 px
    qui passait de « l'anneau touche la ligne » à « l'anneau la rate »
    selon la largeur du canvas — le verdict basculait sans aucune
    régression du rendu (jambes octet-pour-octet identiques).
    L'échantillon gap est passé à `yShin + 16` (sous l'anneau et sous
    la traverse de chaise, à quelque largeur que ce soit) et la phase
    2 imprime maintenant `geom` (w, h, dpr, ringTop, yGap). Sonde
    **verte** — marge 10 au lieu de 1.

29. **Cache d'ombres : signature incomplète** (régression de
    l'audit (j), découverte par la regression élargie — 2026-12-20) —
    l'audit (j) cache `Light.floorShadows` derrière une signature des
    lumières (position, puissance, rot, hauteur, modificateur, soie,
    gel) : deux champs d'influence manquaient.
    - **`sunAz`/`sunAlt`** — le slider « Hauteur solaire » raccourcit
      les ombres parallèles (`topH/tan(altitude)`) mais ne changeait
      aucune clé : ombres **gelées** tant qu'une lumière ne bougeait
      pas. `probe-soleil` le prouvait : diff **canvas entier** avant ↔
      après 35° → 70° = **0 pixel** (13 378 après correctif) ;
    - **les occultateurs** — ce sont eux qui portent des ombres :
      dragguer un bureau ou un panneau ne changeait aucune clé non
      plus, l'ombre restait à sa place ancienne.
    `_shKey` est devenu une signature de **tous** les éléments
    (position, rot, hauteur — arrondis au cm) + les champs lumière
    (puissance, modificateur, soie, gel) + **soleil (azimut,
    hauteur)**. Le cache par élément et `markShadowsDirty` (changements
    structurels) restent en place.
    **Enseignement suite** — `probe-soleil`, `probe-alim` et
    `probe-pratiques` n'étaient pas dans la regression (23 sondes) :
    la suite canonique est maintenant les **39 sondes de la liste
    tools** ci-dessous. Au passage, deux attendus périmés mis à jour :
    `probe-alim` vmH 2,57 / vmDay 8 (Wh réels de l'audit (l) — avant :
    constante 98 Wh → 0,77 / 11) ; `probe-pratiques` groupe « Décor »
    → sous-libellé « 2400 lm » (séparateurs de marque supprimés par
    les listings A→Z) + comptage gear 41. Les trois sondes : **vertes**.

30. **« Regard extérieur » — relecture de toute l'application**
    (2026-12-21, fenêtre de nuit) — demande du vidéaste : « réanalyse
    toute l'application comme si tu étais un nouveau regard extérieur
    en cherchant les erreurs, les incohérences et les possibles
    améliorations ». Méthode : agent relecteur **frais** (lecture
    intégrale du code, ~12 000 lignes, sans navigateur) puis chaque
    trouvaille vérifiée par lecture du site cité avant correctif.
    Bilan : **32 trouvailles** (6 bugs, 14 incohérences, 12 notes),
    **21 correctifs** posés, 4 notes reportées (documentées plus bas),
    service worker **v38**, nouvelle sonde **`probe-regard.js`**
    (40e de la suite canonique).
    - **L'undo mentait (5 sites)** — contrat : « `History.push` s'appelle
      *avant* chaque mutation » (scene.js) — mais les puces « objets
      portés », les accessoires (−/+/liste déroulante) et le ratio de
      l'aperçu poussaient *après* : premier Ctrl+Z = rien au visuel,
      pile redo dupliquée. Push déplacé avant mutation. Sonde phase C :
      4:3 → undo → **16:9 et lien caméra restaurés**.
    - **Liaison caméra ⇄ sujet inversée (7 lecteurs)** — le lien vit sur
      le **sujet** (`subject.camId` = id caméra) mais sept endroits
      lisaient `cam.camId` (jamais écrit) : profondeur de champ
      (`focusDistOf`), coin FOV, ligne de visée 3D, auto-aim au dépôt,
      accroche 15°, orbite du drag, « Angle face » — repli systématique
      sur le sujet #1 (invisible en mono-sujet, faux en multi). Lookups
      inversés + `camId` orphelin sanitisé à l'import. Les **couloirs et
      avertissements suivent le sujet prévisualisé** (`view.subjP` posé
      par tick, `pathWarnings(scene, subjId)`, id du sujet dans la
      signature `pwKey`).
    - **Ratio 17:9 no-op** — le catalogue donnait `v: 16/9` : l'option
      « 17:9 (DCI) » rendait du 16:9 partout (fov.v, cadre, bande DoF).
      Maintenant `17/9`.
    - **La fiche équipe captait le canvas affiché** — en vue 3D ou radar,
      la fiche (aperçu, PDF, « PNG du plan ») embarquait l'élévation au
      lieu de la vue de dessus promise : `grabPlanPNG()` (redessine le
      plan, rend la main au tick) sur les trois chemins. Sonde phase E :
      `__ficheImg` ≠ capture 3D brute.
    - **Impressions empilées** — `@media print` affichait **les cinq
      zones d'un coup** : imprimer le Bilan puis les Cadrages réimprimait
      les deux. `body[data-pz]` (posé par `printZone`) ne cible que le
      dernier document. Sonde phase F : pz suit, règle CSSOM présente,
      deux zones peuplées. Trois trous CSS bouchés au passage (fiche
      `.hint`/`.bil-check`, dossier `.mat-print-line`).
    - **Sync : deux passages manquants** — le « Doublon » et l'undo/redo
      passaient par `saveStore` seul : le téléphone n'était jamais au
      courant. `Sync.pushScene(copie)` au doublon, `doUndo` via
      `Scene.persist` (marquage push). Commentaire LWW corrigé : à
      égalité c'est le **local** qui gagne (`>` strict — sinon
      ré-application du distant à chaque sondage). Paramètres `silent`
      morts retirés, `pushScene` exporté.
    - **Clavier derrière les modales** — seul Échap était modal-aware :
      Bilan ouvert, Suppr/R/flèches/G…H agissaient sur l'élément
      sélectionné **derrière** la modale. Garde ajoutée (phase D : « g »
      bloqué modale ouverte, actif après Échap).
    - **Profondeur du cyclorama** — l'occultateur utilisait la
      profondeur du **catalogue** (`d.d`) au lieu de celle de l'élément
      (`el.d`) : changer « Profondeur » à l'inspecteur déplaçait le
      rectangle et le billboard, pas l'ombre ni l'occlusion (phase 0 vm).
    - **« Poser le pied »** — le gear le plus proche à 2,5 m **de toute
      espèce** pouvait être nommé « pied » (démo : drapeau noir à 1,65 m
      du contre-jour) : filtré par `DATA.STAND_BAG_IDS` (nouvelle
      constante — les 4 pieds lestables étaient dupliqués en deux
      endroits, bilan et checklist).
    - **Nettoyage & cohérence** — `case "reflector"` mort retiré
      (drawGear) ; ternaire mort (positionRows) ; branche morte « reste
      16 A » (c16 = 0 ⟹ totS < 2944) ; 4 classes CSS sans usage
      (.pal-cat-sep, .insp-section, .insp-row.wide, .insp-checks) ;
      `textAlign` en save/restore dans drawPaths (aucun consumer ne
      dépendait de la fuite — chacun fixe son alignement) ; le ratio de
      l'aperçu affiche le **nom** (« 17:9 (DCI) ») comme l'inspecteur ;
      DoF « ND » → « Net » (« ND » désignait aussi le filtre OD dans le
      même cadre) ; clamp de zoom unifié 12–260 ; export JSON avec le
      slug `sceneSlug()` comme les PNG/CSV ; renommage de scène
      annulable ; 4 raccourcis manifeste ajoutés (cadrages/fiche/
      matériel/radar — les paramètres d'URL existaient déjà) ;
      **cache de la carte de chaleur par signature** (`_heatKey` : room
      + tous les éléments + champs lumière — renommer ou déplacer une
      caméra ne recalcule plus 1 485 cellules ; `heatGrid` vérifié pur).
    - **Notes reportées** — `_shKey` sur-inclut puissance/modificateur
      (conservé par sécurité) ; ratio `faceInfo` d'API à types mixtes
      (l'unique consumer le gère) ; `relAngle` non normalisé (les
      consumers sin/cos tolèrent le wrap) ; clamp des étiquettes 3D
      (`sx` déjà en espace écran — claim de l'agent non revérifié,
      reporté). **Zones vérifiées propres par l'agent** : `node --check`
      8/8 ; catalogues vm (13 listes == README, zéro id dupliqué, PWR
      complets, chaque objectif a sa monture) ; tous les ids DOM ui ↔
      html résolus ; demoScene cohérent (rotations atan2 ±0,003) ;
      fuites d'écouteurs équilibrées ; stale state remis à zéro aux
      undo/switch/import ; hitTest en ordre inverse du dessin ; thèmes,
      impression et responsive CSS complets.
    - **Sonde** — `probe-regard.js` (port 9398) : phase 0 vm (17:9,
      STAND_BAG_IDS, focusDistOf lié/repli, occluder cyc) + CDP (undo
      ratio, garde clavier, fiche 3D, zones d'impression, **balayage
      console** : 7 modales, vues 3D/radar, 3 thèmes, zoom, mode client,
      export JSON — 0 erreur). 14 verdicts **verts au premier run** ;
      suite complète de nuit : **reg10 — 40 sondes**.
    - **reg10 (suite complète de nuit)** — **40/40 vertes** : 35 dès le
      premier passage ; 5 rouges (audit, materiel, ombres, save,
      tablette) repassées vertes aux re-runs — sous charge machine, la
      sélection de cible CDP (`/json`) accrochait un target vide au lieu
      de l'app (les 3 200 ms d'attente ne suffisaient pas). Harness
      corrigé dans les 46 sondes CDP de `tools/` : la recherche de
      cible privilégie désormais le target dont l'URL contient
      `index.html` (filtre ajoutée aux deux variantes du `find`).

31. **Balance des blancs — réglage fin continu**
    (2026-12-21, matin) — demande du vidéaste : « ajuster la balance des
    blancs de la caméra plus précisément, pas par palier ». Jusqu'ici :
    un menu à 8 paliers (Auto, 2800, 3200, 4000, 4800, 5600, 6500,
    7500 K) alors que le tirage du visualisateur était déjà continu
    (`Light.cctToRGB`) — c'était le menu qui sautait de 800 K en 800 K.
    - **Réglage fin** (inspecteur, caméra) — deux lignes empilées
      (CSS `.wb-fine`) : **curseur 2 000 → 10 000 K au pas de 10 K**
      (en Auto, le curseur se pose sur la température de la lumière
      dominante, la lecture affiche « auto »), puis **saisie numérique
      exacte** (0 = Auto) + case **Auto**. Synchronisation croisée des
      trois contrôles : bouger le curseur décoche Auto, saisir 0 la
      recoche, une valeur au-delà de 10 000 est bornée ; chaque
      contrôle pousse l'undo *avant* mutation (un push par geste) ; la
      ligne d'info dessous (« Lumière dominante 3200 K · WB 5550 K →
      tirage chaud ») se met à jour en direct.
    - **probe-wb** — phases 1/2/4 réécrites pour le nouveau contrôle :
      existence du curseur + de la saisie + Auto cochée + lecture
      « auto » ; r/b peau du visualisateur tiré au **curseur** (3200 →
      neutre, 5600 → chaud ×1,7) et à la **saisie numérique**
      (**5550 — hors des anciens paliers, prouve la continuité** ;
      r/b à moins de 3 % de celui de 5600) ; restauration par le
      **clic sur Auto**. Verte au premier run ; **reg11 — 40/40 vertes**
      au premier passage ; sw **v39**.

32. **Hub Export — tous les formats depuis la toolbar**
    (2026-12-21, matin) — demande du vidéaste : « je ne trouve pas comment
    exporter ma scène en PDF ou JPG ». Diagnostic : les exports existaient
    déjà mais étaient **dispersés** — les PDF vivent dans les modales
    Bilan / Dossier / Cadrages / Matériel (« 🖨 PDF / imprimer »), les PNG
    dans Dossier / Fiche, et le bouton **Export** de la toolbar ne faisait
    que du JSON. Le JPG, lui, n'existait pas.
    - **Modale « Exporter la scène »** — le bouton Export ouvre désormais
      `modalExport` (statique, trois groupes CSS `.exp-group`) :
      **Document (PDF)** — Dossier technique, Bilan électrique ;
      **Images** — **JPG du plan (nouveau)**, PNG du plan, PNG du radar ;
      **Données** — JSON de la scène, CSV des positions. Un rappel
      indique que le PDF passe par « Enregistrer au format PDF » de la
      fenêtre d'impression. Les boutons d'export des modales existantes
      restent en place — le hub est un chemin racourci, pas un
      déménagement.
    - **JPG** (`dlPlanJPG`) — `grabPlanPNG` paramétré (fmt, qualité) ;
      le canvas est peint opaque par `renderPlan` (#0e1013) →
      `toDataURL("image/jpeg", 0.92)` direct, sans composition. Fichier
      `lightonset-<scène>.jpg` : 120 Ko contre 1 Mo pour le PNG du plan sur
      la scène de test — **8,6× plus léger** pour un envoi rapide.
    - **probe-export** — phase 6 ajoutée : btnExport ouvre modalExport
      (7 boutons), JPG (nom + taille du dataURL), JSON (`{` en tête du
      blob), CSV positions. Verte au premier run ; **reg12 — 40/40** ;
      sw **v40**.

33. **Nommage des exports — « lightonset-« remplace « lumaplan-«**
    (2026-12-21) — l'exemple donné par le vidéaste pour « re-vérifier les
    erreurs » : à l'export JPG, le fichier se nommait `lumaplan-…` —
    l'ancien nom du projet, alors que l'appli s'appelle **Light on set**.
    - **`dlName(suffixe)`** (ui.js) : point de vérité unique des noms de
      fichiers exportés — `lightonset-<scène><suffixe>`. Les dix
      téléchargements passent par lui : PNG plan, JPG plan, PNG radar,
      JSON scène et les cinq CSV (positions ×2, bilan, shot list,
      matériel — qui n'avaient aucun préfixe ; schéma unifié du coup).
    - Les clés `localStorage` (`lumaplans:v1`, `:sync`, `:theme`) restent
      nom de projet (internes) ; le **CACHE du service worker passe à
      `lightonset-v41`** (puis v42 au chantier suivant).
    - probe-fiche : regex alignée (`/^lightonset-.+\.png$/`) — seule sonde
      à assertion de préfixe complet ; probe-export (assertions en
      suffixe) et probe-fiche **vertes**, noms vérifiés dans les sorties.

34. **Multi-appareils — cibles tactiles, probe-responsive et shot-dev**
    (2026-12-21) — demande : « optimise au mieux l'appli pour qu'elle
    tourne sur PC, téléphone et tablette ».
    - **Audit** — `tools/shot-dev.js` : sept captures via
      `Emulation.setDeviceMetricsOverride` (PC 1680×1000, tablette
      820×1180 et 1180×820, téléphone 390×844 — `tools/shot-dev-*.png`,
      ignorées par git) ; `tools/probe-responsive.js` (**41e sonde**,
      port 9400) mesure les quatre viewports : débordement horizontal,
      tabbar, toolbar, troncature de textes, cibles tactiles, canvas,
      modales hub Export et Dossier.
    - **Base** — la structure terrain était déjà saine : 0 débordement,
      0 troncature, tabbar 55 px, modales ajustées partout, pinch et pan
      du canvas déjà là (D6). Seul défaut mesuré : **cibles tactiles à
      21-26 px** (boutons de toolbar, toggles, onglets de vue `pv-tab`,
      onglets de palette `palTabs`).
    - **Correctif** — CSS additif (PC 1680×1000 inchangé) : bloc
      `@media (max-width: 1200px)` (couvre aussi la tablette paysage) —
      `.tb-btn`/toggles/scene-name 40 px, mbtn/pv-tab/palTabs/selects/
      saisies 38 px, range 28 px ; rows mobiles 50→56 px et tiroirs
      palette/inspecteur à `top: 56px` pour absorber les boutons.
    - probe-responsive **verte au 3e run** (1er : base ; 2e : palTabs
      nommés via le mapping enrichi texte+parent) ; **reg13 — 41/41** ;
      sw **v42**.

35. **Fenêtre droite mobile — badge de mode, tiroir à l'ajout, formulaire
    plein hauteur** (2026-12-22) — signalement : « quand je clique sur un
    élément, le sujet reste ouvert dans la fenêtre droite » (aussi depuis
    la bibliothèque). Diagnostic par `tools/probe-insp-mobile.js`
    (vrais taps tactiles via `Input.dispatchTouchEvent`, 390×844) :
    en **mode 3D ou radar**, un tap sur le plan ne fait que panorer (ou
    est ignoré) — la sélection reste figée sur l'élément précédent, et
    le seul indicateur du mode (la statusbar « · vue 3D ») est caché
    ≤ 900 px ; un **ajout depuis la bibliothèque** laissait le tiroir
    palette ouvert sans jamais ouvrir l'inspecteur.
    - **Correctifs** — (a) badge `#modeBadge` sur le plan, visible
      ≤ 900 px en mode 3D/radar : « ↩ Vue 3D — revenir au plan », un tap
      dessus rend la main au plan ; (b) `addElement` bascule le tiroir
      vers l'inspecteur sur mobile (`setTab("insp")`) ; (c) classe
      `body.insp-el` posée par `buildInspector` : élément non-sujet
      sélectionné → l'aperçu Sujet (404 px) masque le formulaire, qui
      prend alors toute la hauteur du tiroir (732 px).
    - **Paysage téléphone** (2e signalement, même jour) — à 932×390
      (Pro Max : au-delà de 900 px de large) la mise en page bureau
      s'appliquait : la colonne droite de 310 px était engloutie par
      l'aperçu Sujet (404 px), le formulaire reconstruit se retrouvait
      à y ≈ 458, hauteur 0, **jamais visible** — la fenêtre droite ne
      montrait que le sujet, quel que soit l'élément cliqué. Correctif :
      double condition média `(max-width: 900px), (orientation: landscape)
      and (max-height: 500px)` sur les blocs D6 (tabbar/tiroirs) et badge,
      même seuil que `isTablet()` côté JS ; sur écran court, canvas
      d'aperçu réduit à 140 px, bilan lumière masqué, sidebar défilable.
    - **« Deuxième clic » (3e signalement, même jour)** — tap sur un
      élément visible pendant que le tiroir était déjà ouvert : la
      sélection bascule mais `setTab("insp")` a une sémantique toggle
      (re-tap = fermeture) → le tiroir se **refermait**, cachant le
      résultat ; le tap suivant le rouvrait sur l'élément. Correctif :
      `setTab(which, force)` — le tap sur un élément passe `force`
      (le tiroir reste ouvert sur l'élément) ; le toggle ne sert qu'au
      bouton d'onglet.
    - **Preuve** — probe-insp-mobile (viewport paramétrable) : P6a ajout
      bibliothèque → tiroir inspecteur ouvert sur le nouvel élément ;
      P7a badge visible en 3D ; P7c tap badge → retour au plan ; P1
      lumière → formulaire plein hauteur ; P5 sujet → aperçu de retour ;
      932×390 et 844×390 : tiroirs actifs, formulaire visible (y=250) ;
      P8 tap lumière tiroir ouvert → avant : refermé (« insp-el » seul),
      après : « insp-el insp-open » sur « Key — LS 600d ». **reg16 —
      42/42** ; sw **v45**. (Le seul rouge du premier passage, probe-
      soleil dAlt=0, était un résidu de profil : la scène du run
      précédent gardait le soleil à la hauteur cible. Garde `rmSync`
      ajoutée aux 30 sondes qui en étaient privées, comme arms et
      shotlist dès reg15.)


36. **Audit des interactions mobiles** (2026-12-22) — après les trois
    correctifs « fenêtre droite » (point 35), audit systématique de ce que
    probe-responsive (layout), probe-tablette (pinch/pan) et
    probe-insp-mobile (inspecteur) ne couvraient pas, via
    **tools/probe-mobile2.js** (vrais taps tactiles, 390×844 + rotation
    vive) : glisser une lumière au doigt, slider de l'inspecteur au doigt,
    Annuler/Rétablir, Scènes (Sauver → modale → Doublon → Ouvrir),
    Supprimer + Annuler, rotation 390×844 ↔ 932×390.
    - **Résultat** — 15 des 16 vérifications vertes d'emblée (drag,
      slider, modale Scènes dans le viewport, bascule de scène, fermeture
      par Ouvrir, suppression, canvas et sujet re-trouvés après rotation).
    - **Bug trouvé — undo et sliders désynchronisés** : `doUndo` ne
      reconstruisait l'inspecteur que si l'élément sélectionné avait
      disparu. Après Annuler, la scène revenait en arrière (le canvas
      rendait la bonne valeur) mais les sliders/champs de l'inspecteur
      gardaient la valeur posée au doigt — mesuré : rotation scène 2,22 rad
      (127°) avec le curseur resté à -141°. Correctif : `doUndo`
      reconstruit l'inspecteur quand l'élément existe toujours.
    - **Piège de sonde (consigné)** : mesurer le rect de deux boutons de
      toolbar défilable puis tapper — le `scrollIntoView` du second déplace
      la barre, le rect du premier est périmé et le tap tombe sur le
      bouton voisin. Un rect par tap (tapBtn).
    - **reg17 — 43/43** ; sw **v46**.


37. **Synchro simplifiée PC ⇄ téléphone** (2026-12-22) — la synchro du
    point 27 marchait mais exigeait : créer le projet Firebase, relever
    l'URL de la base, inventer un secret, **saisir l'URL + le secret à la
    main sur les deux appareils**. Trois correctifs de confort (`js/sync.js`,
    modale ☁) :
    - **`DEFAULT_DB` cuit dans l'appli** : une fois le projet Firebase créé,
      son databaseURL est injecté dans la constante — la modale n'a plus de
      URL à coller (`""` → saisie manuelle comme avant) ;
    - **🎲 Générer** : un bouton pose un secret aléatoire (`cle-…`) dans le
      champ, plus de clé à inventer ;
    - **📱 Envoyer au téléphone** : construit le lien public
      `…index.html?syncdb=…&syncsecret=…` (copié dans le presse-papiers,
      repli champ sélectionnable). Ouvert sur le téléphone, le lien pose la
      configuration (`?syncdb`/`?syncsecret` lus au boot par ui.js, sync
      activée, URL nettoyée par `history.replaceState`) — **rien à ressaisir**.
    - **Fidélité du mock RTDB** (probe-sync) : un GET sur un chemin ou un
      secret inconnu renvoie désormais **200 + null** comme la vraie Realtime
      Database en mode test — le secret 🎲 (inconnu du mock) produisait un 404
      et donc une erreur page factice.
    - **Flux simplifié** : créer Firebase une fois → coller son URL dans
      `DEFAULT_DB` (une ligne) → sur le PC : ☁ Sync → 🎲 → Activer → 📱 →
      envoyer le lien au téléphone → l'ouvrir. C'est tout.
    - **probe-sync : 17 vérifications** (phase 6 : lien → config auto au boot
      et URL nettoyée, 🎲 appliqué, lien vers l'appli publique) — **vertes**.
    - **reg18 — 43/43** ; sw **v47**.

38. **Benchmark Blushtools — moteur lumière, 4 intégrations** (2026-12-24) —
    demande utilisateur : comparer l'appli à blushtools.com (Blush, diagramme
    lumière gratuit de Daniyal Shah), décoder sa gestion de la lumière
    (photométrie, distances, diffraction), dresser la liste précise des gaps
    et intégrer les améliorations.

    **Modèle Blushtools** (décodé depuis `_blush-app.js` + la table
    photométrique 224 entrées/617 cd de `_blush-photo.txt`) : table cd par
    lampe × modificateur (LS 600d 1200x : 725 200 cd à 15° contre 157 290 à
    45°) ; section transverse **gaussienne** Xs = exp(−ln2·s²) (mi-hauteur au
    bord du faisceau, 6 % à 2×, nulle au-delà) + **lobe de déborder** linéaire
    [0,8 % jusqu'à 60°] pour fresnels ; Ly = cd·Xs·eo·cos/(d²+E$) où E$ corrige
    la source étendue ; throw √cd ; **les murs deviennent émetteurs**
    (25/50/75 % selon la finition wallFin/silver/CRLS) ; soleil 90 000/45 000/
    15 000 cd (clair/voilé/couvert) avec ombres M 0,18/0,45/0,85 et ciel
    20 000 cd 7 500 K en 16 rays ; **mètre lux partout** (total + T-stop +
    ratio + parts) ; focus fresnel interpolé log cd.

    **Gaps — intégrés cette fois :**
    - **A) Soleil 3 états + ciel ambiant** (`js/lighting.js`, inspecteur) :
      `sunCond` clear/hazy/overcast → facteur direct 1 / 0,5 / 1/6, ombres
      alpha ×(1−0,45M) et softness M (SUNF/SUNM) ; `skyE` ∝ puissance
      (≈ 22 % du plein soleil, 7 500 K) en contribution « amb » ×0,5 dans
      faceInfo, + heatGrid + mètre ; inspecteur : select « Ciel », case
      « Ciel ambiant », zone info « Soleil · parallèle — clair, sans loi
      inverse du carré » ; clés de cache `_heatKey`/`_shKey` + label plan.
    - **B) Forme du faisceau** : cône **gaussien** (avant : cône plein +
      rampe linéaire 25°) avec spill [0,008, 60°] linéaire pour
      fresnel/flash/tungstène, plat à 1 au-delà de 170° ; **rendement zoom**
      Φ×(Ωzoom/Ωbase)^0,33 (mesures Blush ×4,6 entre 45° et 15° contre ×8,9
      la conservation du flux — le focus serré était surestimé) ;
      `spreadBase` capturé avant l'override.
    - **C) Rebonds des murs** : `wallBounceAt` — 4 parois × 3 patchs
      lambertiens (25/50/75 % de la longueur, échantillonnés à 1,4 m, patch
      de 2,5 m de haut) ; E = E_inc·ρ·A·cosθ_w·cosθ_P/(π·d²) avec
      transmissions lumière→patch et patch→cible et teinte de finition ;
      `WALL_FIN` blanc 0,55 / gris 0,35 / bois 0,30 + tint chaud / noir 0,10 ;
      `room.fin` (défaut blanc, migration) modale « Plateau » → select ;
      contribution « bounce » soft 1 dans faceInfo + mètre.
    - **D) Mètre lux libre** : `meterAt(scene, x, y, occ)` au plan 1,5 m —
      bouton **📏 Mètre** (toolbar, après le radar, curseur crosshair), clic
      pose le point, carte `#meterCard` : total lx + **T-stop = 2,8√(total/
      3224)** (1/50 s · ISO 800), ratio 1re/2e lumière (∞ si seule), parts
      top 6 (pastille couleur, nom, lx, %), lignes Ciel ambiant et Rebonds
      murs, ✕ ferme ; réticule + étiquette lx sur le canvas (export PNG
      épargné) ; le sujet est ignoré dans l'occlusion (comme faceContrib) ;
      cosH soleil = |axis.z| (plan horizontal, pas le point virtuel h=8).
    - **Déjà chez LoS** (gap nul ou mineur) : throw/portée (`reachOf` 100 lx
      ≈ √cd), douceurs d'ombre (θ apparent it11 ≥ Blush sur les visages),
      Ω calibré +4,7 % Aputure, occlusion/transmission (flags, scrims),
      carte de chaleur.
    - **Gaps différés** — photométrie : table cd constructeur par lampe ×
      modificateur (224 entrées — le modèle lumens/Ω de LoS est sound, coût
      data élevé) ; source étendue E$ (correction proche des grands
      panneaux) ; focus fresnel log cd exact (LoS : Ω + exposant 0,33,
      approximation) ; spéculaire miroir Rf + fusion Ty ; CRLS/silver par
      grade. Fonctionnels : gear list auto kW/régions/breakers/stingers/
      runtime ; murs courbes ; underlay photo ; truss/goalposts ; layers ;
      scans USDZ/OBJ ; rotation canvas ; notes fléchées ; blocking moves
      A→B multi-caméras.

    **Sondes** — `probe-soleil2.js` (9372) : skyE 706,6, facteurs 0,5/0,167,
    ratioOver 6, alpha 0,349→0,235, soft 0,18→0,85, select couvert → dOver
    2507 + « couvert », case off → skyE 0 + « éteint » — **verte du premier
    coup**. `probe-faisceau.js` (9373) : r525 0,5, r105 0,0625, r150 0,
    e0 2061, spill35 0,00333, spill70 0, zoomRatio 4,33, flat 1, slider 15°
    → dZoom 32639 ; probe-beam diff 0 vs reg18 (rendu géométrique inchangé)
    — **verte**. `probe-murs.js` (9374) : lvlB 43,5, rN 0,182, rG 0,636,
    lvl0 0, tint bois 0,742 vs blanc 0,883, cwPct 1,35 rôle fill soft 1 ;
    CDP : modale select 4 options, noir → 0,47 (ratio 0,182), modal cachée —
    **verte** (bug rattrapé : teinte de finition pas appliquée au 1er run).
    `probe-metre.js` (9375) : tot1 6193, nParts 2, ratio 1,62, tStop 3,88 =
    2,8√(total/3224), wall1 142,5, sky1 0, plus près 10762, sky3 706,6,
    keyR 0,55 (scrim-full), salle noir → tot 6076 < 6193 + wall 25,9 < 142,5 ;
    CDP : btnMeter .on + crosshair, clic centre → carte (lx, Ratio, coords),
    dMark 243, 2e clic décalé → moved, ✕ → hidden + btnOff — **verte**
    (bug rattrapé : `L.name` sur l'objet résolu → `L.el.name`).

    **reg19 — 38/47 : deux régressions des contributions sans élément**
    (9 sondes anciennes rouges, les 4 nouvelles vertes). Les contributions
    « ciel » et « rebonds murs » portent `el: null` — or :
    - `render.js` appelait `Light.resolve(c.el)` pour la douceur des
      dégradés d'éclairage → exception `null (reading 'modelId')` → aperçu
      dégradé (deltas d'aperçu à 0 : bras 0/0, jambes pixels blancs, cadrage
      51/25 < 80, portés 28/15 < 60/40, mark WB perdu) ; les erreurs page
      étaient captées par tablette (×21), export (×3) et regard (console) ;
    - la liste des lumières lisait `c.el.name` (3e site, masqué par le
      throw précédent) ;
    - surtout, les rôles : `frontish` inkludait « bounce » sans condition —
      à l'azimut 215 le **soleil seul renvoie ~15 % des murs**, qui volaient
      la key au rim (probe-soleil : rôle mesuré « rim »).
    Correctifs : douceur propre pour le ciel (1,9) et les murs (1,5) ;
    noms « Ciel ambiant »/« Rebonds murs » dans la liste ; rôles séparés —
    **la key est frontale** (à défaut la plus forte), les rebonds ne sont
    candidats au **fill** que ≥ 8 %, sous 8 % ils gardent « bounce ».
    - **reg20 — 12/13** : seul probe-soleil restait rouge — le seuil de 8 %
      ne suffisait pas en scène soleil seul (murs ≥ 8 % → key volée
      quand même) ; d'où la séparation key/fill ci-dessus.
    - **reg21 — 46/47** : probe-soleil vert, mais **probe-3d rouge** —
      hairTop 99999 déjà présent en reg19, masqué par un crash de phase 2
      (`_lp3d` absent : renderPreview jetait à 2546 avant de poser le
      repère ; le crash sortait sans marqueur ÉCHEC → compté « 0 » à tort
      dans les summaries reg18/reg19). Comparatif vm old↔new sur la même
      scène démo : LS 600d 63,70 → 63,69 (à l'axe — le gaussien n'y change
      rien), **Amaran 47,86 → 29,20** — le contre est tilté 30°, le
      visage est à ~50° hors axe : l'ancien cône plein (1 jusqu'au bord,
      rampe 25°) surestimait, le gaussien (0,61 à s ≈ 0,85) est la courbe
      Blushtools. tot 111,6 → 94,3 → amb 0,725 → la calotte 3D
      `shade(#33291f, 0,4 + 0,6·amb)` passe de r 47 (classe 3) à r 43
      (classe 0 « fond », seuil mx 46) → crâne introuvable. Correctif
      côté rendu : **reflet du sommet du crâne** en 3D — le « hairHi » de
      l'aperçu (1,05 + 0,35·amb → r 66), qui ancre le crâne et le rend
      lisible au pixel, cohérence visualisateur ↔ vue 3D. probe-3d :
      hairTop 406 (attendu 404,8 ± 3) — **verte**.
    - **reg22 — 47/47** ; sw **v48**.

39. **Redo Blushtools — faisceaux progressifs** (2026-12-24) — poursuite du
    benchmark (point 38) : l'utilisateur veut voir **que la lumière s'estompe**
    le long du faisceau, avec des calculs réalistes par type de lumière,
    diffusion et spread — comme les faisceaux de Blushtools, pas le wedge
    uniforme de LoS.

    **Avant** — `drawCone` (`js/render.js`) peignait un wedge 2 arrêts
    (`a·1,4` au centre → 0 au bout) : bord dur, luminance uniforme en angle,
    longueur constante quel que soit le type. **Après** — rendu à la Blushtools :
    - **N tranches angulaires** (N = clamp(spread/4, 16, 40)) réparties sur
      [−half, +half] ; chaque tranche = un quad lampe→arc peint avec un
      **dégradé radial de profondeur** (cœur `A·1,2` près de la source,
      `A·0,85` à mi-course, `A·0,4` à 80 %, 0 au bout) — la lumière s'estompe
      au bout du faisceau.
    - Le **pic d'alpha** de chaque tranche porte le **profil angulaire**
      `cos(L·π/2)^f` (L = écart normalisé à l'axe) : bright sur l'axe, bords
      mous. **f** dépend du type et de la diffusion — 1,15 fresnel/spot nu
      (bord net), 0,55 sous soie/diffusion (bords très mous), ≤ 0,72
      panneau/tube, 0,35 lanterne ≥ 170° (enveloppe douce).
    - **Portée par type** : la longueur visible est bornée par le **throw**
      `reachOf(R, 50)` = √(Φ·gain/(Ω·50)) — un spot serré porte loin, une
      lanterne large courtes — elle-même plafonnée par la géométrie (impact au
      sol + nappe, 30 m, plancher 4 m).
    - **Lueur à la source** : blobe radial doux (a0·0,55) — le corps de lumière
      brille. Composite `lighter` + clip pièce hérités.

    **Sonde** — `probe-faisceau2.js` (9374, diff beams on/off dans une pièce
    30×20 vide, LS 600d tilt 0) : profondeur le long de l'axe
    [118, 112, 98, 80, 53, 18] décroissante (cœur 6,4× le bout), angulaire
    axe/bord 3,6×, profil fin 33 samples = cloche lisse [7…105…7] sd2/range
    0,045 (coutures invisibles), glow source 77,8 non saturé, throw
    reachOf(50) spot 15° = 113 m > nu 105° = 21,5 m > lanterne 340° = 9,3 m —
    **verte**. Phase 0 vm : portées par type. — sw **v49**.

40. **Redo Blushtools — prises + rallonges + liste matériel** (2026-12-24, P2)
    — l'utilisateur veut poser des **prises électriques** sur le plan, voir
    **combien mesure chaque rallonge** et les retrouver dans la **liste
    matériel** (comme Blushtools outlets + f2/Yd).

    - **Prises** (`js/data.js`, catalogue GEAR) : `outlet-16` (16 A) et
      `outlet-32` (32 A battement), shape « outlet » — petite plaque claire +
      deux contacts au plan (`drawGear`), plaque basse en 3D ; posables par
      glisser-déposer depuis l'onglet Matériel. GEAR_H 0,30 m (n'occultent
      rien), écartées du « Matériel plateau » (infra, pas du transport).
    - **Rallonges** (`DATA.cordPlan(S)`) : chaque lumière **sur secteur**
      (`pwrEffOf` « S ») est alimentée par la **prise la plus proche** — course
      = distance droite + **1,5 m de mou**, découpée en cordes standard
      (25 m empilées, dernière de 10 ou 25 m — logique Blushtools Yd). Les
      lumières sur batterie (V/P/B) en sont dispensées ; une lumière secteur
      sans prise nulle part lève un avertissement.
    - **Liste matériel** (`ui.js matLines`) : nouvelle section **« Rallonges »**
      — « Rallonge 25 m × N », « Rallonge 10 m × N » + le rappel « sans prise »
      — reprise automatiquement par le CSV et l'impression.

    **Sonde** — `probe-outlets.js` (9376) : phase 0 vm — 3 m→10, 19 m→25,
    31,5 m→25+10, batterie dispensée (runs 3→2), sans prise comptée (noOutlet
    2) ; CDP — modale Matériel contient « Rallonges » + « Rallonge 10 m »,
    prise rendue, 0 erreur — **verte**. — sw **v50**.

41. **Redo Blushtools — catalogue : 195 lumières blush** (2026-12-24, P3)
    — Blushtools référence **222 lumières** ; LoS n'en avait que 91. Le
    catalogue passe de 91 à **286** (+195), dédupiqué contre l'existant.

    - **Générateur** (`tools/_blush2los.js`) : lit le catalogue blush extrait
      (`_blush-catalog-readable.txt` — 222 lignes groupe|nom|type|spread|b$|cct|rgb)
      + les noms LoS, **déduplique par tokens + cœur numérique** (pas de
      sous-chaîne : « storm 400x » contenait « m 40 », « evoke 5000b »
      « evoke 500 », les runs {d,2} de « D2 (éclair) » tombaient dans
      « SoftLED 2 D ») → **27 doublons** écartés, **195 entrées** émises.
      Blush n'a pas de watts : **numéro du nom** d'abord (LS 600→600, M40→40 000,
      T24→24 000, MG1200→1200, PavoTube 60XR→60…), puis **classes calibrées**
      sur la portée b$ et les ancres LoS (Storm Electro ×100, ARRIMAX/ARRISUN
      ×1000, D-series ×100, Orbiter 80 W ancré b$38, SkyPanel S120 800 W calé
      LoS, INFINIMAT 800/2000, tubes par longueur, De Sisti F 30+55×v avec
      HP×1,4 / SHP×1,6 / Lite×0,5, SoftLED ×90 avec XL×1,5). kind blush
      spot/panel/tube/omni → fresnel/panel/tube/fresnel 170°, lmw 17-90 par
      technique (HMI 90, tungstène 17, LED 80-90), cct blush (rgb → 2700-7500),
      beam = spread, size par classe. Entrées dans `tools/_blush-entries.txt`,
      splicées dans LIGHTS (`tools/_blush-paste.js`, marque « Redo Blushtools (P3) »).
    - **Marques ajoutées** : De Sisti 59, KNOWLED 32, Aputure 20, Nanlite 16,
      ARRI 21 (M8/M90, T-series, SkyPanel X + S120, Orbiter, ARRIMAX/ARRISUN),
      amaran 13, LiteGear 5, Kino Flo 5, Nanlux 4, Creamsource 4,
      Mole-Richardson 4, Practicals 4, K5600 3, Astera 2, Litepanels 2,
      Quasar 2, ETC 1. La palette **Lumières** (byBrand au chargement) les
      récupère toutes sans toucher à l'UI.

    **Sonde** — `probe-catalogue.js` (9377) : phase 0 vm — 286 lumières, ids
    uniques, champs/kind/watts/lmw/cct/beam 9-180/size valides, resolve M90
    8,1 Mlm / De Sisti F20 101,7 klM / PavoTube 6C 480 lm ; CDP — trois
    nouvelles posées, faisceaux dessinés (diff 44 439 px), 0 erreur — **verte**.
    — sw **v51**.

42. **Redo Blushtools — éléments plateau (P4a)** (2026-12-24) — les **16
    candidats** Blushtools retenus sont découpés en 4 sous-phases : P4a
    éléments plateau, P4b électrique (circuits/breakers, voltage drop,
    power paths), P4c plan (underlay photo, murs courbes, rotation canvas,
    layers), P4d export & UI (batch 1/2/4-up, table photométrie cd,
    mirrorLine/fixtureScale, thèmes + polices). P4a ajoute **10 pièces de
    matériel** en 8 shapes dédiées :

    - **Rigging** : truss aluminium 3 m (overhead — 2 longerons + croisillons
      en zigzag, occultation partielle trans 0,7 à 3,6 m), goalpost (2 pieds
      + perche 2 m, trans 0,5). **Mouvement** : voie dolly 3 m (2 rails +
      traverses), jib (bras + contrepoids à disques + tête caméra), slider
      1 m (rail + carrosse).
    - **Note fléchée** : annotation du plan — étiquette texte éditable
      (inspecteur, champ « Texte », affiché sur l'étiquette 2D) + flèche
      orientable par la rotation. Hauteur 0,01 m → sous le seuil d'occultation (jamais
      bloquante), épargnée par pathWarnings (« risque de marche ») et par la
      liste de transport (matLines), comme les prises murales.
    - **Élec lourde** : groupe sur remorque 750 A, groupe sur camion
      1400 A, lunchbox 6 sorties (entrée 63 A) et 12 sorties (entrée 125 A)
      — coffres + capot/échappement/roue en 2D et 3D, rangée de sorties.
    - Chaque shape : cas **2D** dans `drawGear` (avant le switch), cas
      **3D** dans la chaîne render.js (treillis à hauteur sur montants,
      perche sur pieds, rails au sol, jib sur trépied, fanion note),
      **GEAR_H** + hauteurs `makeElement`. Marques **Grip** (truss,
      goalpost) et **Mouvement** (voie, jib, slider) ajoutées ; palette
      Matériel + icônes automatiques (byBrand + drawGear). Inspecteur :
      hauteur réglable (truss/goalpost/jib), texte de la note.
      GEAR : 43 → **53**.

    **Sonde** — `probe-p4a.js` (9378) : phase 0 vm — GEAR 53, ids/shapes/
    GEAR_H/hauteurs exacts, note non occultante + épargnée par
    pathWarnings, palette 10/10 ; CDP — 10 éléments + sujet + caméra posés,
    diff 2D 19 325 px, vue 3D 483 908 px, modale Matériel avec la truss et
    sans la note, 0 erreur — **verte 16/16**. — sw **v52**.

43. **Redo Blushtools — électrique : circuits, breakers, power paths (P4b)**
    (2026-12-24) — chaque lumière secteur est **affectée à une source** du
    plan : prise murale, lunchbox (stinger ≤ 15 m) ou groupe (feeder ≤ 40 m)
    — la source la plus proche gagne, sans candidat avertissement « sans
    source ». `DATA.circuits(S)` le calcule et `cordPlan` s'y appuie désormais
    (rallonges P2 inchangées).

    - **Par circuit** : règle des 80 % (capacité × 184 W — 16 A → 2 944 W,
      32 A → 5 888 W, 63 A → 11 592 W, 125 A → 23 000 W, 750 A → 138 kW,
      1400 A → 257,6 kW), charge, ampérage et **chute de tension**
      2·L·I·ρ/A (ρ cuivre 0,0175 ; 2,5 mm² rallonge/stinger, 16 mm² feeder)
      en % de 230 V. Un lunchbox s'alimente de la prise ou du groupe le
      plus proche (feeder) ; une lumière > 16 A sur une sortie de lunchbox
      est signalée.
    - **Power paths** (bouton « **câbles** », actif par défaut) : câbles
      ambre source → lumière sur le plan, feeders en orange épais ; section
      « **Circuits & breakers** » du bilan électrique (table
      source/capacité/charge/%/breaker, breaker sauté ⚠, chute de tension
      > 3 %, sans source) + indices de règles. Liste matériel : lignes
      « Feeder X m » + avertissement « sans source ».
    - **Correctif** (révélé par la sonde) : `toggleSetting` n'appelait pas
      `requestRender()` — le canvas ne suivait les toggles qu'au prochain
      survol ou geste (faille latente pour tous les toggles).

    **Sonde** — `probe-p4b.js` (9379) : phase 0 vm × 3 scénarios — régression
    rallonges P2 (4,5/20,5/33 m + circuit 16 A), 5 200 W → breaker sauté
    177 % + chute 5,71 %, groupe → lunchbox 6,5 m (stingers, 91 130 W,
    breaker lunchbox sauté) ; CDP — scène prise + lunchbox + groupe + 3
    lumières secteur : diff 2D 509 110 px, câbles qui disparaissent au
    toggle (715 px), « Feeder 6 m » + « Rallonge 10 m » à la liste matériel,
    sections du bilan + 3 circuits, 0 erreur — **verte 16/16**. — sw **v53**.

44. **Redo Blushtools — le plan : rotation, murs courbes, photo
    sous-jacente, calques (P4c)** (2026-12-25) — la modale **Plateau**
    devient l'atelier du plan :

    - **Rotation du canvas** : curseur −180…180° — le plan pivote autour
      du centre de la salle (tout le contenu suit, l'échelle reste à
      l'écran) ; `fitView` recadre sur l'emprise tournée ; clics, drag,
      pinch et mètre suivent via la rotation inverse portée par `s2w`/`w2s`
      (poignée de rotation et angle écran compensés).
    - **Murs courbes** : bouton « Tracer » → mode tracé (clics sur le
      plan = points, Entrée valide, Échap annule, clic sur le 1er point
      ferme) ; `room.pts` ≥ 3 remplace le rectangle — sol et grille se
      découpent dans le polygone, double trait + sommets. Bouton
      « Rectangle » pour revenir. Rebonds murs et carte de chaleur
      gardent l'emprise rectangle (enveloppe du tracé).
    - **Photo sous-jacente (underlay)** : fichier image → dataURL
      redimensionnée (1200 px max, JPEG 82 % — tient dans localStorage),
      posée centrée dans la salle ; largeur, opacité, rotation, position
      X/Y et suppression dans la modale. Dessinée au-dessus du sol, sous
      tout le reste.
    - **Calques** : ligne « Calque » dans l'inspecteur (tous éléments) ;
      la modale Plateau liste les calques avec leur nombre et un bouton
      masquer/afficher (`layersHidden`) — un calque masqué échappe aussi
      au clic (hitTest), et faisceaux/ombres des lumières cachées suivent.
    - Modèle : `scene.rot`, `scene.room.pts`, `scene.underlay`,
      `scene.layersHidden` + `el.layer` — migration des anciennes scènes
      dans `sanitize` (défauts + normalisation).

    **Sonde** — `probe-p4c.js` (9382) : phase 0 vm — newScene, sanitize
    (ancienne scène, scène complète, underlay sans src, pts invalide) ;
    CDP — sous-jacente (diff 471 980 px, pixel exact #2a4a6a), murs
    courbes (coin hors polygone = fond, intérieur = sol), rotation 30°
    (diff 160 041 px + **clic CDP réel sur le sujet tourné** →
    inspecteur « Sujet · sub-solo »), calques masqués (diff 4 594 px,
    clic non sélectif), modale Plateau (4 blocs), tracé fonctionnel
    (3 clics + Entrée → 3 points), 0 erreur — **verte 17/17**. — sw **v54**.

45. **Redo Blushtools — export & UI : photométrie, miroir, échelle,
    thèmes, polices, feuilles (P4d)** (2026-12-25) — dernière
    sous-phase des 4 : mirrorLine, fixtureScale, table cd constructeur,
    thèmes +4, polices, feuilles d'export 1/2/4-up.

    - **Photométrie (`DATA.PHOTO`)** : table Blushtools recopiée dans
      data.js — **224 entrées** `{match[], def, open {deg,cd} ou focus
      [[deg,cd]…], a$ [{id,deg,cd}|focus, src « est » = estimée]}`.
      `photoOf(name)` trouve l'entrée dont un mot-clé est contenu dans
      le nom (ou l'inverse) ; l'**inspecteur lumière** gagne une section
      « Photométrie (cd) » : nu ouvert/zoom, diffusion douce, lamp,
      faisceau figé, réflecteur par défaut, puis accessoires par angle
      (zooms fresnel…), valeur estimée marquée *(est.)*.
    - **Ligne miroir** : select de la modale Plateau — `scene.mirrorLine`
      `"" | "lr"` (verticale) `| "ud"` (horizontale) `| "shot"` (axe
      caméra → sujet). Dessinée sous les éléments : pointillés bleus
      [10,6], centre = premier sujet (sinon centre de la salle ou de
      l'enveloppe du polygone de murs), pastille centrale + étiquette.
    - **Échelle matériel** : `scene.fixtureScale` 0,5–2 (slider de la
      modale Plateau, live) — `drawElement` met à l'échelle **gear +
      light** autour du point de pose (cônes et nappes restent à
      l'échelle monde) ; multiplicateur par élément `el.fxSize`. Les
      icônes palette/inspecteur ne suivent pas (view sans scene).
    - **Thèmes +4** (palettes Blushtools) : graphite (acier neutre),
      tungsten (brun-orange profond), blueprint (bleu plan, accent
      #5fa8ff), menthol (vert menthe) — blocs CSS `[data-theme]`
      complets + pastilles + THEME_BG + meta theme-color. **7 thèmes**.
    - **14 polices** : select de la topbar — 14 **stacks système**
      (équivalents hors-ligne des web fonts Blushtools : rotary/Saira,
      eurobeat/Michroma, vfd/Doto, emotion/Jura, vmu/Pixelify,
      pc98/DotGothic…) posées en `--font` inline sur `<html>`,
      persistées lumaplans:font (+ fontStack relu par le script du head
      avant le paint).
    - **Feuilles 1/2/4-up** (hub Export, groupe « Feuilles ») : planche
      PNG composite — 1 = plan, 2 = plan + radar, 4 = plan + radar +
      3D + fiche texte (scène, salle, éléments positionnés). Chaque
      tuile est capturée depuis le canvas principal (redessinée avant
      capture), bandeau scène + date, fichier
      lightonset-⟨slug⟩-feuilleN.png.

    **Sonde** — `probe-p4d.js` (9383) : phase 0 vm — PHOTO 224, photoOf
    (storm → refl45 80 360 cd, inconnu → null), newScene/sanitize
    (mirrorLine/fixtureScale, clamp 0,5–2) ; CDP — miroir lr/ud/shot
    (diff 1 431/2 898/3 428 px + boîtes bleues 20/18/21 px), extinction,
    fixtureScale 2× (diff 5 769 px à l'aller et au retour), clic lumière
    → « Photométrie (cd) » (De Sisti F20 D → zoom 10° 845 000 cd),
    thème graphite (data-theme + meta + --bg + localStorage), fontSel 14
    → mono → --font, modale Plateau (miroir + échelle 100 %), feuilles
    86 202 / 613 990 octets, 0 erreur — **verte 17/17 dès le 1er run**.
    — sw **v55**.

46. **R1 — faisceau estompé + onglet ⚡ Élec + matériel vidéaste**
    (2026-12-25) — post-P4d, audit des 3 symptômes signalés par
    l'utilisateur : le faisceau ne semble pas s'estomper avec la distance,
    pas d'onglet « Électricité » pour poser des prises et relier les
    équipements, power banks/rallonges/multiprises absents.

    - **Faisceau estompé** : `tools/_beam-profile.js` mesure la luminance
      le long de l'axe (7 lignes de pixels, 0,25 m de pas) avec diag des
      valeurs internes — verdict : la **nappe** (`drawPool`) était un
      ellipse de 6,8 m de long (faisceau incliné, stretch = 1/sin) dont
      le dégradé (0→a, 0,55→0,45a, 1→0) **baignait tout le faisceau** :
      axe plat 103→116, pool 0,002→0,30 en sens inverse du cône
      0,29→0,06 (composite « lighter » additif). Fix : pool plafond
      0,42→**0,24** + chute rapide (0→a, 0,35→0,5a, 0,7→0,12a, 1→0) ;
      cône a0 = clamp(0,08+0,22·p, 0,06, **0,30**) + arrêts resserrés
      1,45/1,0/0,55/0,22/0. Après : **124 (0,5 m) → 101 (4 m) = −18 %**,
      creux au milieu, cœur lumineux à l'impact.
    - **Onglet ⚡ Élec** : 6e onglet de la palette (entre Lumières et
      Mobilier) — toute l'alimentation regrouppée au même endroit
      (**12 items** : prises murales, lunchbox, générators, nappe de
      câbles, multiprise, réels, power banks) ; « Matériel » reste 46
      items sans élec (avant : 53 éparpillés A→Z).
    - **Matériel +5** (`GEAR`) : **Multiprise 4 postes** (shape distro,
      source à part entière — chaîne prise → multiprise → lumière comme
      un lunchbox), **Réals 25/50 m** (shape reel), **Power banks 99 Wh
      et V-mount 230 Wh** (shape bank) — hauteurs 0,45/0,50/0,25 m.
    - **Lien manuel source→lumière** : `el.srcId` — l'inspecteur des
      lumières secteur gagne une row « Source » (Auto — la plus proche,
      ou chaque prise/lunchbox/multiprise/générateur du plan avec ses
      coordonnées) ; la boucle d'assignation de `circuits()` respecte le
      lien forcé **sans limite de rayon** ; power paths et câbles
      suivent automatiquement ; sanitize : srcId non-chaîne → "".
    - **Sonde** — `probe-r1.js` (9385) : P0 DATA (6 onglets dont ⚡ Élec
      [3], 12 items = GEAR élec, Matériel 46 sans élec, GEAR +5,
      hauteurs, sanitize srcId 42→"" / "abc" conservé) ; P1 palette DOM
      (6 boutons, 12 items rendus avec icônes, noms nouveaux) ; P2 power
      paths (auto = plus proche D2, forcé = D1, diff 2 793 px) ; P3
      inspecteur (clic CDP sur la lumière → row Source, 3 options,
      select → srcId posé, diff 2 791 px) ; P4 faisceau (124,1 > 107,5 >
      101,5 et 6 m < 0,5 m) — **verte 19/19 dès le 1er run**.
      — sw **v56**.

47. **R2 — position solaire par date/heure/lieu + autonomie auto + grip
    tissu** (2026-12-25) — premières implémentations du benchmark
    concurrentiel (point 48) : le soleil réel d'un lieu, l'autonomie des
    V-mount en mode auto, et le grip qui coupe vraiment la lumière.

    - **Position solaire** : `DATA.sunPos(dMs, lat, lon)` — azimut **vrai**
      (cap boussole depuis le Nord, 0→360) + hauteur solaire, algorithme
      NOAA simplifié (série de Meeus tronquée, précision ~0,1°, réfraction
      non corrigée — largement assez pour la previz). Validé node +
      navigateur sur Paris : 25/12 12:00 → az 167,9° alt 16,9° ; **midi
      solaire 12h50, hauteur max 17,8°, azimut 180,0°** (heure réelle
      12h50) ; lever 8h49, coucher 16h52 ; GMST écart 0,0000° vs Meeus.
      Piège documenté : `new Date(y, m, d, h)` prend le **fuseau de la
      machine**, pas celui du lieu testé (12:00 CET = 11:00 UT — d'où les
      « écarts » apparents aux tests équateur/Sydney, en fait corrects).
    - **Inspecteur soleil** : section « Soleil — position réelle » sous
      azimut/hauteur/ciel — champs **date, heure, latitude, longitude,
      cap du haut du plan** + boutons **☀ Calculer** (azimut vrai +
      hauteur → sunAz/sunAlt, toast détaillé, nuit < 2° bridée),
      **Placer le soleil** (déplace la lumière au cap calculé, à
      0,6 × la salle + 2 m du centre), **Maintenant** (date/heure du
      jour). Mapping plan : `az_plan = (az_vrai − cap − 90) mod 360`
      (x → droite écran, y → bas écran ; cap 0 = Nord en haut).
      `S.sunCalc` persisté dans la scène (newScene + sanitize : défauts
      Paris 48,86/2,35, cap borné 0-359, champs non-chaînes → défauts).
    - **Autonomie étendue** : la row « Batterie » + « ≈ X h à fond »
      s'affiche dès que la **batterie effective** existe — un V-mount en
      mode auto a droit à son autonomie (avant : mode « batterie »
      seulement) ; le secteur reste sans row.
    - **Grip tissu** : le catalogue existait déjà (drapeaux 1,2 / 4×4 /
      2×2, floppy, 3 scrims, cadre diffusion — `block:1`, occlusion par
      segments) mais `el.transmit` n'avait **aucune UI** et le topH
      d'occlusion était figé au GEAR_H. Fix : `ph` sur les 8 defs block
      (= GEAR_H, 1,5 à 2,6 m), makeElement hauteur = ph, `occluders()`
      suit `el.height` pour le tissu block, inspecteur rows **Hauteur**
      (0,4-3,2 m), **Transmission** (0-100 % — 0 = opaque, soie 55 %,
      cadre 75 %) et **Largeur**, rendu 3D suit el.height. Validé : flag
      1,7 m bloque un rayon à 1,6 m, 2,4 m bloque, **1,0 m laisse
      passer**, soie 0,55, transmit 0,2 → 0,2.
    - **Sonde** — `probe-r2.js` (9386) : P0 sunPos (Paris 12:00 az 167,87
      alt 16,88 ; midi 17,76 à az 179,85 ; lever/coucher par bisection ;
      sunCalc défauts + sanitize null/partiel/cap négatif) ; P1
      inspecteur (sec, 5 champs, 3 boutons, Calculer cap 0 → az 78 alt 17,
      cap 90 → az 348, Placer → 11,74 ; 1,71, Maintenant → date du jour) ;
      P2 autonomie (V auto → vm-98 + « ≈ 1,1 h à fond », secteur → pas de
      row) ; P3 grip (ph = GEAR_H, occultation hauteur/transmission, rows
      inspecteur) — **verte 31/31**. Régression : **18/18 sondes** vertes.
      — sw **v58**.

48. **Benchmark concurrentiel — LoS face aux simulateurs de tournage**
    (2026-12-25) — étude web (recherche + fiches produit) des sites et
    applications simulant un tournage : comparatif franc, ce que LoS a
    déjà, ce qui en a été tiré (R1/R2), ce qui reste proposé.

    | Outil | Force propre | LoS y répond par |
    |---|---|---|
    | **set.a.light 3D** V3.5 | Concurrent direct photo/film : 482 modèles 3D, Room Creator (plan/scan → salle + fenêtres jour), Sky & Weather 17 types + pluie/neige/haze + **lux au sujet**, 46 caméras / 500 formats, 80+ pratiques, peau/cheveux transmettent en contre, flags/cutters/floppies en tissu réel, AI Assistant (MCP) | Plan 2D + visages paramétrables + photométrie constructeur 224 cd + **élec/circuits/breakers/power paths** (absent d'sa.light) + grip tissu hauteur/transmission (R2) |
    | **Cine Tracer II** (Unreal, ~65 $) | Previz gear-accurate temps réel : time of day + weather, eyeline, bouncing light, lumière UE | Photométrie cd + occlusion par segments + **position solaire réelle** (R2) ; pas de moteur 3D temps réel |
    | **Capture / Depence / WYSIWYG / Vision / L8** | Previz DMX (console → projection vidéo) | Autre registre (éclairage scénique) ; LoS vise le vidéaste : caméra, sujet, élec plateau |
    | **Vectorworks Spotlight** | Light plots / inventaires pro, export terrain tourné | Light plot 2D + liste matériel + bilan élec + exports PDF/CSV/JSON — même famille, sans le CAD |
    | **Helios** | **Sun tracking** par date/heure/lieu | → **implémenté R2** (`DATA.sunPos` + inspecteur) |
    | **FrameForge 3D** | Previz storyboard 3D | Shot list + cadrages + radar + feuilles export |
    | **Blushtools** (outils en ligne) | Calculs lumière/élec (logique Yd), cours de référence | → **déjà intégré** P4a/P4b (circuits, cordes, stretch, photométrie) |

    - **Ce que LoS a déjà** (rappel) : mètre lux, soleil azimut/hauteur +
      3 états de ciel, shot list, radar, vue 3D, feuilles d'export,
      miroir, underlay photo, tracé de murs courbes, liste matériel
      cochable, bilan élec, circuits/breakers/power paths, 286 lumières +
      table photométrique 224 cd, autonomie caméras et lumières.
    - **Tiré du benchmark → implémenté** : position solaire date/heure/lieu
      (Helios → R2), grip tissu hauteur + transmission (set.a.light → R2),
      onglet ⚡ Élec + power banks/réels/multiprises (Blushtools + besoins
      vidéaste → R1), faisceau estompé à la distance (R1).
    - **Propositions restantes** (valeur/effort décroissants) : (1) ciel &
      météo étendu — haze, pluie, neige, surfaces mouillées (17 types
      set.a.light vs 3 LoS) ; (2) **lux au sujet** dans le bilan et le
      radar ; (3) Room Creator — plan importé → salle + fenêtres jour ;
      (4) modèles 3D étendus (corps entiers, décors) ; (5) previz DMX
      (registre éloigné, écarté pour l'instant).

49. **R3 — lux au sujet (bilan + aperçu + radar)** — l'éclairement du
    visage du sujet devient lisible à trois endroits, depuis le même
    calcul (`Light.faceInfo`, formules du mètre lux : N = 2,8·√(lx/3 224)
    au 1/50 s · ISO 800) :
    - **Bilan** — section « Sujet — illumination au visage » : 4 cards
      (visage lx + % d'expo, ratio key : fill — « pas de fill » si ∞,
      « pas de key » si 0, T-stop, ombres douces/mi-douces/dures) +
      table par source (Source / Rôle / lx / %, triées) ;
      `window.__bilan.face` pour les sondes.
    - **Aperçu sujet** — row « Visage · X lx · f/N » sous le ratio.
    - **Radar** — badge ambre sous l'en-tête « Sujet · X lx · f/N ·
      ratio R » ; `renderRadar(cv, scene, subj, info)` reçoit désormais
      le `faceInfo` (comme la vue 3D) ; `window.__radar.faceLux/faceT/faceR`.
    - **Sonde** — `probe-r3.js` (9387) : 19/19 — scène démo 6 190,5 lx
      (key/rim/fill/bounce, ratio 5,31, f/3,88), totLux identique
      bilan = recalcul direct = radar = aperçu, 4 cards, table 6 lignes,
      Escape referme, pixels ambre du badge.
    sw **v59**.

50. **R4 — boussole du plan (rose cliquable)** — une rose des vents écran
    (bas-droite) indique le Nord sur le plan 2D, orientée par `sunCalc.cap`
    (cap boussole du haut du plan) :
    - **Rendu** — `drawCompass` (render.js) : anneau + graduations tous les
      30° (fortes aux cardinaux), aiguille demi-Nord ambre / demi-Sud gris,
      lettre N, libellé « cap X° » (qui passe au-dessus de la rose quand le
      Nord pointe vers le bas) ; `window.__comp` = géométrie écran pour le
      hit-test et les sondes. Masquée en 3D et radar (`__comp = null`).
    - **Clic** — clic ou drag dans la rose : le Nord se pose à l'angle du
      pointeur (cap = (−θ − 90) mod 360), ajustement au glisser ; Ctrl+Z
      annule ; curseur pointer au survol. Le champ « Cap haut du plan » de
      l'inspecteur soleil redemande un rendu (la rose suit dans les deux sens).
    - **Sonde** — `probe-r4.js` (9388) : 15/15 — géométrie bas-droite,
      pixels ambre + anneau, clic droite → 270 / bas → 180 / gauche → 90,
      Ctrl+Z, drag 270 → 180, inspecteur soleil cap 180, champ 45 → rose 45.
    sw **v60**.

51. **R5 — ciel & météo de scène** — `scene.weather` (none / haze / fog /
    rain / snow), réglé depuis le modal Salle (« Ciel & météo »), appliqué
    sur quatre voies (table `WXF`, lighting.js) :
    - **Soleil / ciel** — facteur direct (haze 0,72 · fog 0,5 · rain 0,55 ·
      snow 0,65) et coupole (0,85 / 0,7 / 0,8 / 0,9) multipliés dans
      `resolve(el, weather)` → sunF et skyE. Tous les appelants passent la
      météo : faceContrib, faceInfo, bounceContribs, wallBounceAt, meterAt,
      floorShadows, rendu 2D/3D, inspecteur exposition.
    - **Faisceaux** — lisibilité au rendu : alpha des cônes × beam
      (haze 1,9 · fog 2,8 · rain 1,5 · snow 1,35), en 2D comme en 3D.
    - **Sol** — renvoi du sol vers le sujet par pluie/neige (albédo 0,28 /
      0,8) : 5 patches, lambertien, incidence soleil sin(hauteur) — ajouté
      à wallBounceAt ; « none » = pas de terme (références des sondes
      inchangées).
    - **Sonde** — `window.__wx = {w, beam}` ; `probe-r5.js` (9389) : 11/11 —
      sanitize, WXF, resolve (sunF 1/0,5/0,65, skyE ×0,7), renvoi sol
      fog < none < rain < snow (763 / 1 379 / 1 978 / 4 415), soleil
      direct × 0,65 (1 826 → 1 187), ciel ambiant × 0,9, sélecteur modal,
      diff pixels haze → none 270 k.
    sw **v61**.

52. **R6 — Bibliothèque de light plots** — le modal Scènes héberge une
    bibliothèque de gabarits intégrés (`Scene.PLOTS`, scene.js) :
    - **5 gabarits** — Interview 3 points, Noir (key dure), Drame
      2 caméras, Produit (table rasante), Ambiance (haze) : chaque
      `build()` reconstruit une scène complète (éléments frais, ids
      propres, sanitizable).
    - **Presets utilisateur** — « Enregistrer la scène comme plot… »
      stocke la scène courante (copie JSON) dans `store.presets`
      (localStorage, **LOCALS** : pas de Sync Firebase — l'export JSON
      de la scène reste le canal d'échange entre appareils).
    - **Appliquer** — remplace la scène courante (sanitize + nouvel id,
      historique réinitialisé), même idiom que « Nouvelle scène ».
    - **Sonde** — `probe-r6.js` (9390) : 12/12 — build + sanitize des
      5 PLOTS (comptes, lumières, positions salle, weather haze),
      section bibliothèque du modal, Appliquer gabarit → « Interview —
      3 points », presets Enregistrer / Appliquer / Suppr.
    sw **v62**.

53. **R7 — Ouvertures : fenêtres & portes** — `room.ouvertures`
    (rectangle uniquement ; un plan tracé `room.pts` les masque),
    éditées dans le modal Plateau (« Ouvertures ») : mur (N/E/S/O,
    N = haut du plan), position, largeur, type (fenêtre/porte),
    suppression.
    - **Jour** (lighting.js) — chaque ouverture donne : le **ciel vu
      à travers la vitre** (dome du soleil s'il existe, sinon base
      800 lx × météo ; × vitre 0,88 ; × facteur de surface) et le
      **patch de soleil direct** quand le rayon tête→soleil traverse
      l'ouverture (`winPass`, × vitre). Injectées dans `faceInfo`
      (contributions « Fenêtre N » / « Soleil · Fenêtre N », nommées
      au bilan) et `meterAt` (parts).
    - **Anti double comptage** — ouvertures présentes, le direct de
      l'élément soleil est mis à 0 au visage et au point de mesure :
      c'est le patch fenêtre qui le porte. Sol, murs et carte de
      chaleur gardent le soleil « ciel ouvert » (approximation v1).
    - **Rendu plan** — encoche au sol dans le mur, symbole fenêtre
      (double trait bleu), porte (arc de battant), halo de jour à
      l'intérieur de la pièce.
    - **Sonde** — `probe-r7.js` (9391) : 11/11 — sanitize (junk
      filtré, coercés), winPass (dedans/côté/dessus), faceInfo
      (patch = key, direct élément 0, sans soleil → key 1 056 lx,
      fog × 0,700), modal (2 ouvertures, mur → e, type → porte
      bas 0/haut 2,1, Suppr), pixels bleus 1 026 vs témoin 0,
      meterAt « Fenêtre S ». Bug attrapé au passage : ids d'ouvertures
      dupliqués à la milliseconde (deux Ajouts d'affilée).
    sw **v63**.

54. **R8 — Peau & cheveux au contre** — le rim qui traverse la
    chevelure porte sa coupe et sa teinte, et le regard se lit sur
    le plan comme en 3D.
    - **HAIR_TX** (lighting.js) — table de transmission par coupe
      (ras 0,94 → afro 1,10) : le niveau du rim est multiplié par
      celle du sujet — la lumière rebondit dans une masse
      volumineuse, le cuir chevelu rasé la laisse passer.
    - **Teinte du rim** — un rim qui traverse des cheveux prend
      leur couleur : blend de la source et de `hairColor`, d'autant
      plus marqué que la masse est foncée (k = 0,30 + 0,35 ×
      (1 − luminance)). Le liseré de l'aperçu et la table du bilan
      lisent déjà la couleur du contrib : la teinte circule sans
      les toucher.
    - **Regard au plan** — lignes de visée caméra → sujet (pointillés
      + losange côté caméra), tick de direction (rot, 1,1 m) et
      halo de contre dans la chevelure : arcs additifs cheveux
      (teinte de la masse) + peau chaude, alpha ∝ Σ niveaux rim.
    - **Aperçu** — subsurface dermique : disque radial chaud du
      côté du contre le plus fort, sous le liseré (sucre `__f8r`).
    - **3D** — lignes de visée caméra → tête du sujet projeté
      (l'axe optique, au-dessus de la visée sol existante).
    - **Sonde** — `probe-r8.js` (9392) : 11/11 — ratio HAIR_TX
      afro/ras ×1,1702, neutralité court/chignon ×1,0000, teintes
      rouge R>B et bleue B−R renversée, `__f8` (tick + cam + halo +
      rim), pixels halo vs témoin rim éteint, losange caméra, tick
      cyan, `__f8r`, renderScene3D offscreen, visée 3D 8/8 points.
      Bug attrapé au passage : un canvas détaché mesure 1×1 aux
      yeux de setupCanvas (getBoundingClientRect) — les sondes
      offscreen attachent leur canvas avec une taille CSS fixe.
    sw **v64**.

55. **R9 — Modèles 2.5D** — le second sujet devient un personnage,
    les meubles se contractent de profil et le matériel électrique
    retrouve sa forme.
    - **Second sujet** (render.js, draw3DEl) — même squelette que le
      buste de référence : siège (tabouret + 3 pieds si assis), buste
      aux ratios k, jambes + chaussures, bras (drawArms), tête,
      cheveux (masse arrière + calotte + pattes) — sans traits,
      lunettes ni objets portés. Avant : il tombait dans la branche
      mobilier (`furnById` sans sa defId) → boîte grise générique.
    - **Foreshortment** — largeurs mobilier, block et cyc ×
      `max(0,25, |cos(el.rot − subj.rot)|)` : un meuble de profil se
      contracte comme en vrai.
    - **Réel / power bank / nappe** — branches dédiées : disque +
      moyeu + câble déroulé, boîte + prises + LED verte + anse, bande
      plate nervurée. Avant : brique apple box.
    - **Rim glow 3D** (v2 de F) — demi-lune de la couleur du contre
      sur le bord de la tête côté lumière projetée (contribs rim
      ≥ 4 %, trois plus forts, additif).
    - **Sucre** — `__f9 {nSubj2, nRot}`.
    - **Sonde** — `probe-r9.js` (9393) : 6/6 — `__f9` (nSubj2 1,
      nRot 2), tête du 2e sujet debout au-dessus de l'ancienne boîte
      (R>B — pas de gris), assis (siège + tête), cyc ×0,400 (cos 1,2
      = 0,362), reel/bank/nappe dessinés, rim glow côté > opposé >
      témoin éteint. Bug attrapé au passage : `bank-v230` (pas
      bank-230) et canvas offscreen attaché avec taille CSS fixe.
    sw **v65**.

56. **R10 — Previz DMX (planche de patch)** — la scène part à la
    console.
    - **Évaluation** — l'analyse du chantier H (« Capture/Depence/
      WYSIWYG : console → projection ») dit effort très élevé :
      ArtNet/sACN = UDP, et le navigateur ne parle pas UDP seul — il
      faudrait un pont natif (ou une intégration console), pour une
      audience vidéaste où le DMX live est niche. Décision : **borner**
      — la sortie DMX devient une planche de patch exportable, pas un
      flux live. Le report du live est documenté ici (pont UDP =
      piste future).
    - **Profils génériques** (lighting.js, `DMX_PROFILES`) — par
      famille du catalogue : dimmable 1 ch (mono, cct min = max),
      bi-color 2 ch (Dimmer + CCT), full-color 5 ch (`color:true` —
      Dimmer, CCT, R, G, B). Modèle inconnu → dimmer. Le soleil
      reste au gabarit dim (canalisé séparément en console).
    - **Auto-patch** (`Light.dmxPatch`) — fixtures groupées par profil
      (dim → bic → fc), puis modèle, puis ordre de scène ; adresses
      séquentielles, 512 slots par univers, retour à l'adresse 1 à
      l'univers suivant.
    - **Hub Export** — groupe « Previz DMX » : résumé live (N
      luminaires · M canaux · U univers), **CSV planche** (Uni /
      Adresse / Fixture / Modèle / Profil / Canaux adressés, « ; »
      Excel FR) et **JSON `los-dmx-v1`** (univers + fixtures +
      totaux). `window.__dmx` = dernière planche calculée (sondes).
    - **Sonde** — `probe-r10.js` (9394) : 7/7 — profils (M 18 → 1 ch,
      LS 600x → 2 ch, SkyPanel S60-C → 5 ch, inconnu → 1 ch), patch
      synthétique 3+2+2 (17 canaux, 1 univers, groupes ordonnés),
      débordement 110 full-color (550 ch → 2 univers : 510 + 40
      slots), rangées CSV, JSON los-dmx-v1, hub + boutons, scène démo
      déterministe.
    sw **v66**.

57. **R11 — Fond de panier** — catalogue, cutter bash, soleil sur
    polygone.
    - **Catalogues** — caméras 33 → **46** (FX2, α7C II, α9 III,
      α7R V, EOS R1, R5 Mark II, C80, Z6III, Z9, X-T5, X-S20,
      V-RAPTOR XL 16K, URSA Cine 12K — capteurs réels en mm) ;
      optiques 150 → **380** (+230 entrées générées : RF/EF, FE,
      Sigma, Zeiss Milvus/Otus/Loxia/ZM/CP.2, Cooke, ARRI Signature
      manquantes, Fujinon, XF/GF, Nikon Z, Panasonic/S · Leica DG,
      Tamron/Tokina/Viltrox/Laowa/Voigtlander/Samyang, Angénieux,
      CN-E, RED, BMM — dédup marque + monture + focale + ouverture
      contre l'existant). `verify-catalogs` : ids uniques, formes,
      montures — aucun échec.
    - **Cutter bash** (GEAR `cutter-bash`) — drapeau incliné sur
      C-stand : `block:1` + `cutTilt:true`, GEAR_H 1,7 m. Plan :
      toile + barre d'inclinaison ; 3D : quad incliné depuis la tête
      grip + clip bash. Inspecteur : ligne « Trépied » (couplage
      `setHold` comme les réflecteurs) ; le dropdown inverse
      « Réflecteur » des pieds accepte désormais tous les blocs
      (`bounce` ou `block === 1`).
    - **Soleil sur `room.pts`** — « Placer le soleil » tire un rayon
      du centroïde du polygone tracé dans le cap ; la lumière est
      posée au-delà de la paroi visée (bord + 2 m) au lieu de
      0,6 × la salle. Fallback inchangé sans polygone.
    - **Sonde** — `probe-r11.js` (9395) : 8/8 — catalogues
      (46/380/59, ids uniques, formes, cutter, capteurs), pixels
      plan et 3D (diff avec/sans cutter : 1 924 / 1 489 px),
      dropdown inverse (cutter + flag + ombrelle), couplage
      standId/holdId + snap, soleil rectangle (4 ; 7), triangle
      (31/3 ; 4/3), fallback (0,6 × salle + 2 m).
    sw **v67**.

58. **R12 — Ombres de prises, câbles, atténuation, modèle sujet** —
    quatre signalements utilisateur.
    - **Ombres de prises** — `floorShadows` projetait une ombre de
      **tous** les occultateurs pour **toutes** les lumières, y compris
      hors faisceau (mesuré : une prise à 10,25 m de la lumière, dans
      son dos, en gardait une — α 0,38-0,41). R12 : les plaques
      d'alimentation (`outlet` / `distro` / `strip`, topH ≤ 0,30 m,
      plaquées mur/sol) sont exclues des ombres portées —
      `floorShadows` ne rend plus que le sujet.
    - **Câbles** — les câbles (overlays `DATA.circuits`) deviennent
      **cliquables** : à ≤ 9 px d'un segment, la lumière alimentée est
      sélectionnée (clic plan et survol). La ligne « Source » de
      l'inspecteur lumière gagne l'option « — Sans câble (masqué) — » :
      `srcId: "none"` masque le dessin (flag `cord` sur l'affectation)
      mais **l'agrégat électrique le compte toujours** (charge, chute de
      tension, source auto recalculée pour le bilan).
    - **Atténuation** — l'alpha du faisceau `a0` ne dépendait que du
      rhéostat : désormais ∝ à l'intensité réelle cd =
      lumens × gain / omega, échelle logarithmique (2 000 cd → 0,08 ;
      12 000 cd → 0,30). Les arrêts du dégradé de profondeur étaient
      **relatifs** à la portée (un throw de 20 m restait demi-bright à
      10 m) : désormais en **mètres absolus** — (1+(d/d0)²)^−0,75 ×
      taper, d0 = demi-portée optique (clamp 2-8 m). Nappe (ellipse de
      lumière) : le dégradé était circulaire de rayon radMaj (16 m à
      stretch 2,4) sur une ellipse large radMin seulement (6,8 m) → le
      bord gardait ~40 % d'alpha, calque plat sur toute la pièce ; il
      suit désormais l'**ellipse** (échelle locale + dégradé de rayon
      radMin), mort à zéro sur son bord.
    - **Modèle sujet (3 vues)** — la tête mesurait trois tailles
      différentes selon la vue : **1,15 × headR** en 3D et en aperçu
      corps entier, 1,25 × sur l'icône plan ; planchers ambiants
      relevés (0,44/0,40) pour que le sujet reste lisible lumières
      éteintes. Nouvelle ligne « Modèle 3D/2D » sur le sujet :
      **Buste détaillé** (défaut) ou **Mannequin 2,5D** (palette argile
      #c6ccd7/#98a0ac, tête lisse — ni calotte, ni pattes, ni traits,
      ni lunettes, ni barbe ; rim glow et objets portés conservés),
      appliquée en vue 3D au buste de référence **et** au second sujet.
    - **Sonde** — `probe-r12.js` (9397) : 8/8 — prises hors ombres
      (sujet seul 5 ; 3,5 pour L1 et L2), clic câble → lumière, ligne
      Source (4 options), « none » masque le câble (253 px) circuits
      intacts (eff 510 W, run 4,6 m, charge o1), atténuation axe ×1,28
      (137 → 106,7), pool elliptique mort au bord (35,5) / contrôle
      119,8, ligne Modèle 3D/2D (buste/mannequin), tête 3D 25 px
      (attendu 27,6, avant-fix 23,9) + diff buste↔mannequin 8 017 px.
    sw **v68**.

59. **R13d — Mannequin : modèle de base unique (plan 2D ↔ vue 3D)** —
    signalement utilisateur : « les modèles 2D et 3D du sujet ne
    correspondent pas, ce ne sont pas les mêmes formes en fonction de
    l'angle de vue ». Avant R13d : **trois représentations
    indépendantes** — le plan (`drawSubject`, ellipse crâne + torse
    historiques), la vue 3D (buste quadratique 0,78k R, jambes rr,
    ellipses tête/cou), l'aperçu corps entier — sans ratios communs.
    - **Modèle de base** — `js/mannequin.js` : calibration « Tan T-Pose
      Mannequin » (Meshy, CC0 — 138 836 faces), ratios de stature H
      repris exactement du SDF de référence (`tools/_r13c-sdf.js`,
      PARAM h ÷ 1,846, f ÷ 1,720) : eyeCal 0,9339 (h) / 0,9325 (f),
      shoulderY 0,8234 / 0,8244, deltR 0,0303 / 0,0302, poitrine
      0,0337 (f). Conventions moteur **conservées** (le mannequin
      s'ancre sur elles) : ligne des yeux = `Light.headHeightOf`,
      R = 1,15 × headR, crâne centré sur la ligne des yeux (rx 0,73 R,
      ry R), épaules = envergure `el.shoulders` avec deltoïdes aux
      bouts, projection oblique Z → 0,22.
    - **Un squelette, trois vues** — `dims()` (squelette métrique :
      tête, torse, bras/jambes articulés debout-assis, traits en
      mètres) alimente `topShapes`/`drawTop` (plan : ellipse crâne
      headRx × headRz, nez triangle saillant, oreilles bosses
      latérales) et `draw3d` (corps 2,5D + traits **communs à tous les
      modèles** — nez, oreilles, bouche, yeux : palette argile
      #c6ccd7 en mannequin, teintes peau en buste). Le sujet est
      repositionnable et **assittable** : dy fait pendre le torse sous
      la tête, bassin ≈ assise (0,034-0,041 m au-dessus), seatY =
      plateau.
    - **Sondes réancrées** — `probe-3d.js` : offR CAL 1,660 debout
      **et** assis (dy se compense), bw3 = shoulderX × scaleX (16,9),
      cw3 = waistRX × scaleY (15,2), menton 458 = nkB + cap, encolure
      2,50 R ∈ [2,3 ; 2,7] (col V visible sous le cap du cou).
      `probe-r12.js` P8 : tête 2 × 0,73 R = 23,4 px attendu, mesuré
      21 (yeux sombres), tolérance ±3,5.
    - **Sonde neuve** — `probe-r13.js` (9409) : **9/9** — eyeY moteur
      (1,552 debout / 1,14 assis), dims CAL homme+femme debout/assis,
      ancres draw3d (assis 0,45 : seatY = floorY−0,45×sy, hipY =
      max(hipY−0,06 ; assise+0,02)), largeur de tête **plan 22 px ↔
      3D 24 px** à échelle égale, nez saillant en plan (3 px au-delà
      du crâne), traits buste (sclères 4 px claires, bouche 10 px) et
      mannequin (pupilles+sourcils 19 px sombres, bouche 10 px).
      Régression portée à **30 sondes** (probe-3d et probe-r13
      ajoutées à la liste) : 30/30.
    sw **v69**.

60. **R14 — Le vrai mannequin Meshy : la maille 3D dans les trois vues** —
    Demande utilisateur (verbatim) : « On reprend tout. Remplace tous
    les modèles "sujets" 2D, 3D et visualisateur par ça : [Meshy Tan
    T-Pose]. Ce modèle est déjà en 3D, tu n'as rien d'autre à faire que
    l'intégrer dans l'application. APPLIQUE TOI ». Jusqu'à R13d :
    trois représentations canvas indépendantes calibrées sur les ratios
    du SDF de référence. R14 : c'est la **vraie maille GLB** qui rend
    partout — les modèles canvas R13d restent en repli si le GLB n'est
    pas chargé.
    - **Extraction** — « Tan T-Pose Mannequin » (Meshy, CC0) : GLB
      gltfpack 0,25 (KHR_mesh_quantization, EXT_texture_webp,
      KHR_texture_transform), 83 359 sommets, 138 836 triangles,
      4 textures WEBP 2048². `js/mesh/mannequin.glb` (3,8 Mo)
      déchiffré du conteneur Meshy (.meshy, magic « MESHY.AI ») hors
      navigateur par `tools/_r14-decrypt.js` : rejeu du loader-worker
      (mesh_loader.wasm) + signature FNV « Meshy_Crypto_Key »
      reproduite. Déquantification des positions au chargement
      (ushort × nœud scale/translation), pieds à Y=0.
    - **Module** — `js/meshmannequin.js` : parse GLB → buffers Float32,
      métriques M mesurées sur le décodage (H 1,8465, eyeY 1,736,
      chinY 1,575, shoulderY 1,47, hipY 0,88, spanX 0,950, headRx
      0,089, headRz 0,114, waistRX 0,1225), scalePose debout/assis
      (debout s = Hh/eyeY ; assis s = (Hh−seatH−0,02)/(eyeY−hipY),
      Hh = Light.headHeightOf avec la pose courante), pose assise
      précalculée (cuisse rotX −90° autour de la hanche, tibia +90°,
      blend lissé), renderer WebGL à éclairage fragment reprenant
      Light.intensityAt (cône gaussien + carré inverse Φ·cone/(Ω·d²),
      ≤ 24 lumières triées par contribution) + **plancher d'ambiance**
      uAmb = 0,75+0,25·amb (le sujet reste lisible dans les scènes
      sombres, calibre 2,5D lum 0,44+0,56·amb) + Reinhard, et les
      trois projections : drawTop (plan, retour hr), draw3d (oblique
      0,22, ancres headY/headR/shY/shW/waistRX/hipY + stature),
      drawPreview (perspective w = d−Z, retour eyes/headPx/headTopY/
      pxm). Échelle fixée par les YEUX : la ligne des yeux du maillage
      tombe sur l'ancre headY de l'app (stature dérivant de ~4 %).
    - **Trois vues** — render.js : le plan rend drawTop (retour hr) ;
      la vue 3D (2 sujets) réancore headR sur la maille (m3d += mesh3,
      cw3 = waistRX·s·scaleY, hideHair3 quand pas de maille) ; le
      visualisateur rend la maille en corps entier et en portrait
      (R réancré sur la tête mesh, cadre remonté de shiftP pour que le
      sommet tombe à cy−R exactement, clippage even-odd des cheveux,
      buste/cou/peau 2,5D conservés sous !mesh). Cheveux, yeux,
      lunettes, barbes et objets portés : overlays maintenus par-dessus
      la maille (le mannequin a une tête lisse sans traits).
    - **vp monde post-model** — le shader compose `clip = uVP·(uModel·pos)`
      et uModel porte déjà s (w = s·X, s·Y+yOff, s·Z) : les vp de
      drawTop/draw3d doivent mapper le MONDE post-model. s restait dans
      les coefficients vp — **s² appliqué deux fois** (corps 10,5 %
      petit, tête ~21 px sous l'ancre : sommet mesh mesuré à 428 au lieu
      de 406 ; plan 10,5 % sous le hr ancré). Corrigé ; drawPreview
      était déjà cohérent (vp sans s, ancrages proj en coordonnées
      passées × s).
    - **Pseudo-caméra** — un sujet sans camId retombait sur le buste
      2,5D (le gate maille de renderPreview exigeait une caméra) :
      caméra synthétique 85 mm à 1,5 m en face du sujet, de niveau à
      ses yeux (R ≈ 0,285·h = cadrage classique, turn 0).
    - **Sondes** — probe-3d réancré maille (offR = (eyeY−shoulderY)/
      headRx = 2,989 pose-indépendant, bw3 = spanX·0,245·s·scaleX,
      peau mesurée sous le menton mesh, ceinture ≈ 0,5263×bw3 en
      classe 1) → OK ; **probe-r14 neuve** (9412) : **5/5** —
      chargement + scalePose (s 0,894 debout / 0,7827 assis, yOff
      0/−0,2188), ancres 3D debout (headY 418,67, headR 10,56, shY
      450,24, shW 19,71, cw3 14,54, hipY3 520,27, stature 219,17 px),
      assis (seatY 564,98, ancre yeux tenue), plan drawTop (hr 9,95,
      2 249 px), visualisateur pseudo-caméra (yeux cy−shiftP 97,34,
      headTopY 46,62 = cy−R, headPx 40,85, face au repère yeux
      1 205/1 369 px mean 113 vs fond 32) ; probe-r12 P8 réancré
      maille (boîte au repère eyeY en vue 3D, buste ↔ mannequin
      convergents < 150 en maille) → 8/8 ; probe-r9 P1 (assertions
      pixel génériques, inchangé depuis R9) repasse grâce au fix s²
      → 6/6.
      Régression **31 sondes** (probe-r14 ajoutée à la liste) : 31/31.
    sw **v70**.

61. **R15 — Postures du sujet et visage ancré sur la maille** —
    Demande utilisateur (verbatim) : « Le visage que tu as rajouté sur
    le buste ne suit pas l'inclinaison du corps comme il faudrait.
    Choisis un type de visage qui s'adapte mieux a la forme du visage
    du buste et fais en sorte qu'il reste au bon endroit quand on
    tourne le buste. Maintenant, je veux que tu crées des postures
    différentes pour le buste : assis, debout, allongé, bras long du
    cors etc ... C'est un modèle 3D, tu devrais avoir tout ce qu'il
    faut pour ca ». R14 : une seule posture (debout/assis dérivée de
    la hauteur d'yeux) et des traits 2,5D ancrés sur un cy théorique.
    R15 : six postures de maille et le visage recâblé sur les yeux du
    maillage — il suit la rotation du buste et reste en place.
    - **Postures** — `js/meshmannequin.js` : POSE_CHAINS (debout,
      brasBas, brasCroises, assis, assisBrasBas, allonge) et
      POSE_ANCHORS par pose (eye/base/seg/anchorY/anchorZ/eyeZ/topY/
      topZ/topScreen/span) ; déformations sur les positions décodées
      (Float32Array pas 3), normales tournées pareil, blend smoothstep
      sm : bendSeated (cuisse/tibia), bendArms 85°, bendArmsCrossed,
      bendLying (rigide, corps à plat, traduction Z +1,605) ; scalePose
      généralisé — s = max(0,2 ; (Hh−baseW)/A.seg), baseW = assis ?
      (seatH||0,45)+0,02 : A.base, yOff = baseW−A.base·s, de sorte que
      les yeux du maillage retombent toujours sur Hh (mesuré 1,568 /
      1,156 / 0,248 m debout/assis/allongé). lighting.js : headHeightOf
      étendue (assisBrasBas = assis ; allonge = height·0,264/1,8465).
      data.js : DATA.POSES, source unique des six postures {id,name} +
      défaut "debout" ; scene.js : sanitize whitelist ; ui.js : menu
      Posture, Assise/seatH affiché pour assis et assisBrasBas,
      libellés dans la fiche sujet et la description. render.js : les
      six gates siège passent "assis" → "assis"||"assisBrasBas" (plan
      1129/1147, bodyMode 2505, portrait 2731, vue 3D 4758/5008).
    - **Portrait par pose** — R réancré sur la pose : headHPx =
      AP.span·s·pxm (au lieu de headTop−chinY) et topEyes via
      AP.topScreen — allonge, la tête est à flanc : le haut de l'écran
      est le visage topScreen 0,276, pas le crâne 0,146 (span vertical
      0,226).
    - **Visage ancré** — fy = cy − shiftP + R·0,10 en mode maille
      (fy = cy en 2,5D) : eyeY = fy − 0,10 R tombe exactement sur la
      ligne des yeux du maillage (cy − shiftP). Sourcils, yeux, nez,
      philtrum, bouche, moustache, lunettes, orbites et reflets
      réancrés sur fy ; la silhouette headPath, les oreilles et les
      cheveux restent ancrés sur cy (cadre tête = cadre maille : la
      couronne mesh tombe à cy − R). Bouche à fy + 0,72 R (anciennement
      cy + 0,56 R) : proportions du visage mesh — yeux 1,736, menton
      1,575, la bouche mesh ≈ 0,69 de la distance yeux→menton, l'ancienne
      ancre la mettait 0,66 R sous les yeux (visage inférieur ~10 % trop
      court) ; barbe recalée fy + 0,545..0,63 R. C'est le type de
      visage adapté au crâne lisse du mannequin : mêmes traits, mais
      d'aplomb sur ses mesures.
    - **Miroir rotY** — drawPreview tournait rotY = −turn : le visage
      regardait à l'envers quand on tourne le buste. Fix rotY = +turn
      (meshmannequin 844) ; prouvé in-app par la sonde P4 : delta
      meanX entre turn ±1,1 = +57,24 px.
    - **Fix camH′** — décalage traits ↔ maille mesuré (probe-r15 P3) :
      les yeux du maillage projettent à meY = C′ − shiftP −
      (Hh−camH)·fCss/zz (C′ = centre du cadre) ; le clamp de cy
      (plancher debout, plafond assis/allonge) et la parallaxe Z
      (yeux à Zr devant l'axe optique) ne sont pas compensés par
      shiftP : écart 12,4 px debout (clamp 7,9 + parallaxe 4,2),
      14,9 assis, 305 allonge — un sujet allongé projetait sa tête HORS
      du scratch (scratch-y 463 pour un cadre de 185 : la caméra de
      niveau à 1,35 m ne voit même pas le corps au sol), clipée avant
      le composite — décaler le cadre ne ramène pas du contenu clipé.
      Fix : recadrer le frustum — camH′ = Hh − (C′−cy)·zz′/fCss passé à
      drawPreview en camH (zz′ = max(0,3 ; d−Zr), Zr = eyeZ·s·cos
      turn). Écart dbgY−meY ramené à 0,00 aux six poses, tête allongée
      à 181,8 dans le cadre (avant 469,9 hors), clamp intact ; debout
      camH′ ≈ camH (recadrage minime). bodyMode déjà auto-calé
      (cyB = meshB.eyes[0].y).
    - **Sondes** — **probe-r15 neuve** (9416) : **25/25** — P0
      bounds/anchors aux six poses (brasBas x ±0,268, brasCroises z1
      0,245, assis z1 0,524, allonge z −0,242..1,605), P1 drawTop
      (bboxes), P2 draw3d (headY = headYexp ±1 px, eyeWorld = Hh
      ±0,01), P3 renderPreview in-app (écart dbgY−meY ≤ 1,5 px),
      P4 miroir (delta > 0) ; régression **32 sondes** (probe-r15
      ajoutée à la liste) : 32/32.
    sw **v71**.

62. **R16 — Les objets portés ancrés sur la main du sujet** —
    Demande utilisateur (verbatim) : « Maintenant la liste d'objets. Soit
    tu arrives a faire en sorte que le sujet les porte de manière réaliste
    (par exemple le micro vole sans etre tenu dans la main du sujet), soit
    tu supprimes la liste d'objets que le sujet peut porter ». Option
    retenue : le port réaliste — avant R16, les glyphs des 9 objets
    portés (micro, perche, lavalier, guitares, violon, violoncelle, sax,
    harmonica) flottaient ancrés sur des positions 2,5D arbitraires (le
    micro « volait » sans être tenu) ; R16 : chaque objet s'ancre sur le
    POIGNET du maillage dans les vues qui le dessinent.
    - **Poignets du maillage** — `js/meshmannequin.js` : handOf(pose,
      side), rejeu MONO-SOMMET de la chaîne POSE_CHAINS depuis le
      poignet au repos (±0,720 ; 1,471 ; −0,044) → [x,y,z] mètres
      modèle ; validé contre le centroïde réel de l'anneau poignet
      déformé (écart max 0,010 m aux 6 poses, tools/_r16-hand.js).
      draw3d et drawPreview retournent handL/handR — handL = main
      DROITE du sujet (side −1 : maille face +Z, right = f×u = −X ; les
      noms L/R sont anatomiquement inversés mais identiques dans les
      deux rendus). Fix P() de draw3d : le terme X des poignets (premier
      appel jamais fait avec X ≠ 0 — headP/shP/hipP sont sur l'axe)
      portait le mauvais signe et sans le facteur s (cx + X·scaleX →
      cx − X·s·scaleX) ; mesuré probe-r16 : dxL = 0,72·s·scaleX exact
      aux 6 poses (128,7 debout s 0,894 ; 112,7 assis s 0,783 ; 134,1
      allonge s 0,932 — bug 144,0), alpha 255 aux 12 ancrages : l'ancre
      est sur la maille rendue.
    - **Trois vues, trois miroirs** — décision : ne PAS corriger les
      miroirs pré-existants (vp[0] et lightsFrom partagés, ombrages R8/R14
      validés) ; chaque vue ancre sur la main réelle. BUSTE (draw3d,
      miroir) : la main droite du sujet tombe à droite de l'écran ;
      PREVIEW (drawPreview, caméra vraie) : la main droite à gauche. Le
      micro est dans la main droite du sujet partout — à droite de
      l'écran en buste, à gauche dans le visualisateur.
    - **Câblage par vue** — `js/render.js` : helper frameClip(depuis,
      vers, fr) — coupe le segment au bord du cadre quand le poignet
      projeté déboite (gros plan : mains debout à ~6 R du centre, hors
      cadre), le glyphe pointe vers la main. Buste 3D (6 kinds) :
      mic/pole/sax → main droite (hdR3), manche de guitare + cou
      violon/violoncelle → main gauche (hdG3), archet → main droite ;
      bodyMode (6 kinds) et portrait (mic/sax/violin) en preview avec
      les mêmes ancres + frameClip ; violon du portrait repositionné
      côté gauche du sujet (écran droite en preview) avec archet.
      Repli 2,5D : valeurs d'origine exactes quand la maille est
      absente (anchors sans mains). Plan (glyphes) inchangé — symboles
      schématiques lisibles à l'échelle plan. Lav (col) et harmonica
      (bouche) inchangés partout.
    - **Sondes** — **probe-r16 neuve** (9417) : **24/24** — mesh rendu,
      ancrages sur la maille (alpha > 8), dx conformes handOf·s·scaleX
      (facteur s + miroir), ancre dans l'étendue maille, aux 6 poses ;
      régression **33 sondes** (probe-r16 ajoutée à la liste) : 33/33.
    sw **v72**.

63. **R17 — Le vestiaire (visage, haut, bas) et le retrait des objets portés** —
    Demande utilisateur (verbatim) : « Ce que tu as fais sur les instruments
    en fonctionne pas. Retire ce menu avec guitare etc ... \n\nCrée des menus
    déroulants pour habiller le sujet. Un menu "visage" "haut" "bas"... ou on
    a le choix de tee shirts, veste de costumes, de lunettes, etc ... Il faut
    que l'on puisse avoir toutes les couleurs pour simuler les éclairages sur
    ces couleurs. Les vêtements doivent coller et s'adapter au corps du
    sujet. » Deux chantiers : retrait COMPLET des objets portés de R16, puis
    vestiaire (visage, haut, bas) en toutes couleurs — les vêtements collent
    au corps et se voient dans les trois vues.
    - **Retrait des objets portés** — menu inspecteur « Objets portés »
      (9 cases à cocher), catalogue DATA.CARRIED + carriedById, helper
      carriedOf et frameClip (coupe au bord du cadre), les 4 sites de
      dessin (glyphe plan, carB bodyMode, carP portrait, car3 buste 3D),
      la sanitize, la ligne « Portés » de la checklist et le CSS
      .car-grid / .car-chip. Migration : la sanitize supprime e.carried.
      Les sondes handOf / handL / handR et probe-r16 survivent : elles
      testent draw3d et les ancrages, pas les glyphes portés.
    - **Catalogue vestiaire** — `js/data.js` : TOPS 6 (tee-shirt, polo,
      chemise, pull, veste, costume — manches courtes ou longues),
      BOTTOMS 4 (pantalon, jean, chino + short), GLASSES 5 (aucune,
      classiques, solaires, aviateur, cadres), BOT_COLORS 8 ; makeElement
      ajoute top, bottom, bottomColor et glasses ("", la lunette
      booléenne devient une chaîne) ; inspecteur : sections Visage
      (Lunettes), Haut (Style + Couleur sur el.shirt, nuancier SHIRTS)
      et Bas (Style + Couleur sur el.bottomColor) ; sanitize :
      whitelist des styles et test hexadécimal sur bottomColor.
    - **Masque vestiaire aGar (vec2 par sommet)** — `js/meshmannequin.js` :
      couverture calculée en espace REPOS (restPos — décodage « debout »,
      pieds à Y = 0) ; l'ordre des sommets étant identique le long de
      POSE_CHAINS, chaque sommet garde sa couverture aux 6 poses → les
      vêtements collent au corps, quelles que soient les postures.
      Règles : bande torse 0,84→1,50, fade de manche 0,27→0,34 (courte)
      ou 0,66→0,74 (longue), bas 0,09→0,96, ourlet du short 0,46→0,58
      croissant (tibias nus sous l'ourlet). Shader de fragment :
      alb = mix(alb, uTopC, vG.x) puis uBotC — le bas domine au niveau
      de la ceinture. setGarment(el) appelé juste avant renderAt dans
      drawTop, draw3d et drawPreview : clé topId|botId|shirt|bottomColor,
      early-return si inchangée → les trois vues se teintent ensemble.
    - **2.5D** — `js/render.js` : drawArms avec paramètre sleeve (manche
      longue : avant-bras en tissu, courte : peau), jambes bodyMode
      teintées bottomColor (+ short : tibias nus), portrait et buste col
      et revers (veste et costume : triangle clair + revers sombres,
      pull : col rond, chemise et polo : pointes + patte de
      boutonnage), Mannequin.draw3d avec pantalon en bottomColor ;
      lunettes portrait et buste dans les 5 styles (solaires et aviateur
      à verres sombres, aviateur à retombée).
    - **Torse noir (cause racine)** — sonde C1 de probe-r17 : le premier
      setGarment de l'app s'exécute avant tout useProgram → les uniform3f
      de uTopC / uBotC sont silencieusement ignorés (WebGL : un uniform
      appartient au programme courant) → torse noir au premier rendu
      vestiaire, et la clé partagée empêche toute repose. Bisection avec
      le hook _dbgRepose ("u" = uniformes seuls → bleu 69,89,103). Fix :
      gl.useProgram(prog) en fin d'initGL — double correctif : uUvS /
      uUvO (KHR_texture_transform ≈ 16) restaient à 0 depuis R14,
      invisible car la texture 2048² est unie (chair — décodée en carte
      16×16 avec tools/_r17-tex.js). Erreur GL 1282 pendue → 0.
    - **Sondes** — **probe-r17 neuve** (9418) : **19/19** — catalogues et
      makeElement, sanitize (glasses bool→chaîne, styles, hex), inspecteur
      DOM (sections Visage / Haut / Bas, sélecteurs 5 / 6 / 4 options,
      « Objets portés » absent), teintes de la maille (torse bleu→rouge,
      manche longue tissu, manche courte peau, short cuisse et tibia nu),
      pantalon 2.5D #c03030 ; capture pv3d _r17-shot.png (tête, chemise
      bleue, pantalon sombre) ; régression **34 sondes** (probe-r17
      ajoutée à la liste) : 34/34.
    sw **v73**.

64. **R18 — Tee-shirt opaque, sections repliables, sujets multiples,
    intégration du visage et sync Gist** —
    Demande utilisateur (verbatim) : « Pas mal. \n\nLe tee shirt ne recouvre
    pas la zone qu'il devrait recouvrir et il semble transparent. Si tu peux
    régler ca en gardant les effets de lumière dessus qui sont super fais le.
    \nFais des menus déroulants que tu peux choisir de ne pas dérouler
    notamment pour les vetements (mais pour tous les menus "generaux" aussi)
    pour que l'appli soit plus "propre".\nDonne la possibilité de créer plus
    de sujets que deux.\nSi tu peux, proposes moi d'autres intégrations du
    visage avec d'autres visages. on voit vraiment que le visage est juste
    "posé" sur le sujet en transparence. reste simple mais fais des
    propositions différentes en me montrant les images démo dans la
    conversation.\nTrouve un moyen pour que la synchronisation des scènes
    sauvegardées soient beaucoup plus simples. Dès que l'on save la scène ou
    que l'on clique sur "sync" je veux que l'appli tel et PC puissent accéder
    directement a mes scenes sauvegardées.\nVérifie l'appli, la diffusion de
    la lumière, le code en général, fais d'autres propositions si tu veux pour
    que l'on puisse sortir la V1 de la meilleure application de simulation de
    scène vidéo. Courage ! » Cinq chantiers.
    - **Tee-shirt (masque aGar resserré)** — `js/meshmannequin.js`
      setGarment : bande torse yBand = sm((y−0,85)/0,035)·(1−sm((y−1,545)/
      0,045)), bas bot = (1−sm((y−0,86)/0,04))·sm((y−0,09)/0,07), fades de
      manche resserrées 0,38→0,42 (courte) et 0,71→0,745 (longue), ourlet du
      short inchangé — épaules, haut des bras, cou et hanche pleine peinture
      là où le fade R17 laissait 84 % et une zone boueuse ; le shader de
      fragment reste en Reinhard(alb·L) → les effets de lumière sur le tissu
      sont conservés. Mesuré avant/après (tools/_r18-gar.js, CDP 9421,
      _r18-gar-before/after.png) ; probe-r17 **19/19** ×2.
    - **Sections repliables** — `js/ui.js` : sec(title) reconstruit — titre
      CLIQUABLE (chevron en CSS ::before ▾/▸ via la classe .folded,
      textContent reste le titre nu pour les sondes) suivi d'un corps
      div.insp-sec-body ; row() et les 10 appendChild directs de sections
      passent par « cur » (la cible courante) ; l'état de repli par titre
      persiste en localStorage (lumaplans:secfold) et survit aux rebuilds.
      CSS : .insp-sec-title / .folded / .insp-sec-body[hidden].
    - **Sujets multiples** — `js/data.js` : SUBJECTS 6 presets (sub-3 ras
      1,90 barbe courte, sub-4 long 1,60, sub-5 afro 1,79 stubble, sub-6
      chignon 1,67 lunettes) ; addElement déduplique les noms de sujets
      (suffixe (2), (3)…) ; row « Aperçu » (« Afficher dans l'aperçu ») dans
      la section Sujet dès qu'il y a plus d'un sujet ; la vue 3D et le plan
      dessinaient déjà N sujets par élément.
    - **Intégration du visage** — `js/render.js` : trois modes
      subj.faceMode dans le portrait (row « Intégration » de la section
      Visage) — « pose » (traits vectoriels à plat, historique), « fondu »
      (ctx.filter blur max(0,8, R·0,014) px + globalAlpha 0,92 : les contours
      épousent l'ombrage du maillage), « estompe » (globalCompositeOperation
      multiply : les traits TEINTENT l'ombrage mesh, relief gravé dans la
      peau) ; enveloppe save/restore des sourcils à la barbe, passes lumière
      (orbites, dégradés screen, côté sombre, rim, sousurface, catchlights)
      par-dessus en mode normal. Démos tools/_r18-face.js (renderPreview
      offscreen 960×600, CDP 9422) → _r18-face-A/B/C.png ; diffs mesurés
      (tools/_r18-facediff.js, décodeur PNG inline) : A→C 3017 px modifiés,
      carte 100 % confinée aux traits (yeux/sourcils, nez, bouche) — ni
      cheveux, ni fond, ni peau.
    - **Sync GitHub Gist (zéro configuration)** — `js/sync.js` réécrit :
      DEUX providers au choix dans la modale ☁ — **Gist** (recommandé : un
      token de jeton personnel scope « gist » collé une seule fois, l'appli
      crée elle-même un gist secret scenes.json = { v, at, scenes } et s'en
      sert comme support ; fusion LWW par scène au push, TOUTES les scènes
      du store voyagent via le hook scenes()) et **Firebase** (ancienne voie,
      conservée : détection legacy — une base cuite → firebase, sinon
      gist). Poussée dès qu'une scène est sauvegardée (Scene.persist
      monkey-patché, debounce 2 s) + « Pousser maintenant » ; tirée au boot +
      sondage 15 s + « Tirer maintenant » ; tombstones { deleted: 1 } ;
      anti-boucle via saveStore. phoneLink étendu :
      ?syncprovider=gist&synctoken=&syncgist= (lus au boot par ui.js).
      Modale ☁ réécrite : Mode (select), token, « ☁ Créer / connecter »
      (création automatique du gist + poussée de tout), « ✚ Nouveau gist »,
      état provider-aware. gh() : Bearer token, POST/PATCH/GET api.github.com
      (CORS ouvert par GitHub).
    - **Sondes** — **probe-r18 neuve** (9423) : **15/15** — sujets (6
      presets, dédup des noms via la palette, row « Aperçu »), visage (row
      « Intégration » 3 modes, faceMode posé), sections (titres, repli/
      déplie, persistance), sync Gist mockée (modale, création + poussée de
      toutes les scènes, phoneLink, tirée LWW, tombstone, __syncState,
      zéro exception page) ; régression **35 sondes** (probe-r18 ajoutée à
      la liste) : 35/35.
    sw **v74**.

65. **R19 — Câbles tracés à la main (redo Blushtools), visage « peau »
    par défaut, reflets dans les lunettes, ajout de sujets et sync
    « clé simple » kvdb.io** —
    Demande utilisateur (verbatim) : « Ok fais la liste de tes
    propositions, enleve la prmeière je ne comprends pas l'intéret de
    pouvoir exporter une vidéo d'un plan de light. Explique moi
    l'interet quand tu auras fini tout ca.\n\nAjoute :\n- Améliore le
    cablage electrique, dès qu'on met une prise elctrique, retire
    l'automatisation des cables. D'ailleurs tu relies le sujet a la
    prise, ca n'a aucun sens. Je veux que l'on puisse faire courir les
    cables la ou l'on veut, jusqu'a l'objet que l'on veut. Chaque cable
    mis, en fonction de comment il parcourt la pièce, je veux que tu
    calcules sa distance et que tu mettes dans la liste matériel la
    distance de la rallonge nécessaire a tous les branchements.
    Inspire toi de brush tools pour ca.\n- L'intégration du visage n'a
    pas vraiment changé, fais mieux et propose moi d'autres solutions,
    je choisirai la meilleure.\n- Si je t'ai demandé d'avoir la
    possibilité de mettre des lunettes au sujet c'est pour simuler les
    reflets des lunettes des lumières que l'on va poser autour du
    sujet. Il est très désagréable dans une interview d'attraper les
    relfets des lumières dans les lumières du sujet. Simule cela pour
    que l'on puisse éviter les erreurs lors d'un tournage.\n- Ajoute la
    possibilité d'ajouter autant de sujets que l'on veut. Juste crée un
    bouton "ajouter un sujet" aussi simple que ca.\n- Ne fais pas
    apparaitre les traits du visage par dessus la forme de base,
    c'est moche et on ne comprend pas.\n- Trouve un autre moyen de
    synchroniser, ca reste incompréhensible et long. O Peut on ajouter
    la possibilité de se connecter avec un compte Google par exemple ?
    Ou que chacun ait une clé spécifique quand il obtient l'applciation
    et qu'il a juste à la mettre sur son deuxième appareil ? Trouve un
    moyen SIMPLE\n- Refais un tour de comparaison et de calculs avec
    Brush tools pour etre sur de rien oublier. » Cinq chantiers + le
    tour de comparaison Blushtools (l'export vidéo retiré de la liste
    des propositions, son intérêt expliqué).
    - **Câbles tracés à la main** — Fin de l'automatisation (le câble
      reliait la prise au sujet — plus de sens) : bouton **🔌 Câble**
      (accent) dans la barre — glisser sur le plan trace un câble, un
      point tous les 0,12 m de tracé (`finishCabDraw`). Le câble
      devient un objet de scène : `scene.cables`, polylignes { pts,
      from, to, kind, hide } (sanitize : anciennes scènes → []).
      Hit-test câble (`cableHit`) sous les éléments — hitTest garde
      la priorité. Inspecteur Câble dédié : titre « 🔌 Câble · tracé à
      la main · N points · from → to », longueur le long du tracé +
      1,5 m de mou → coupes de rallonge standard (25 m empilées,
      dernière 10 ou 25 m — logique Blushtools), rows **Source** (« —
      détectée sur le tracé — » + prises/lunchboxes/multiprises/
      groupes), **Cible** (« jusqu'à l'objet que l'on veut » —
      n'importe quel élément), **Type** (rallonge or / feeder jade),
      **Masquer** (checkbox — compté au bilan quand même, et encore
      dessiné tant qu'il est sélectionné), **Supprimer**. Poignées
      sur le plan : glisser un point courbe le tracé (Edit Cable
      Path), glisser un segment le translate ; Suppr efface le câble
      sélectionné. `DATA.circuits`/`cordPlan` réancrés sur le câble
      seule : affectation par claim (un câble = un objet), source =
      l'extrémité accrochée (from, ou ≤ 0,7 m d'une extrémité), via
      cord/stinger/feeder, course = tracé + 1,5 m, chute de tension
      par course (2,5 mm² rallonge/stinger, 16 mm² feeder), capacité
      80 % (cap × 230 V × 0,8) ; lumières batterie dispensées ;
      audits « N lumière(s) secteur sans câble » et « N câble(s) non
      branché(s) » dans la modale Matériel. Rendu : or #d9b36a
      (rallonge) / jade #45c4b0 (feeder), sous les éléments, gate
      power. Scène démo cablée : Prise plateau → feeder → Lunchbox 6
      → cord → Key.
    - **Visage « peau » (défaut)** — « Ne fais pas apparaitre les
      traits par-dessus la forme de base » : les traits (sourcils,
      yeux amande/sclère/iris/paupière, nez dégradé + narines,
      bouche, barbe) sont peints dans une texture 1024² à base
      transparente (`paintFace`, coords locales) et **mixés à l'albédo
      du maillage** (uniforms uFace/uFaceBox/uFaceOn, varyings
      vL/vNZ — la normale z efface les traits côté nuque) : la peau
      est éclairée par la scène comme le reste du buste. « Peau »
      devient le mode par défaut (row Intégration : pose, **peau**,
      fondu, estompe — trois bascules cohérents) ; repli traits
      vectoriels si la maille est absente ou pose allongée. Démos
      `tools/_r19-face-A/P/B/C.png` (pose/peau/fondu/estompe) +
      `_r19-facezoom` : ancres des yeux 455/505 tenues dans les deux
      modes, bande d'ombre du nez plus profonde en peau (traits
      éclairés par la scène). P2 « ombré » écarté (la modulation a
      posteriori reproduit ce que le mix albédo fait avant éclairage) ;
      P3 « tete25d » — tête 2.5D repeinte au complet dans le repli
      sans maille — proposé à l'écrit.
    - **Reflets dans les lunettes** — Les verres deviennent un miroir
      plan vertical passant par les yeux (normale = avant du sujet) :
      l'image réfléchie de chaque lumière allumée (L' = L − 2(L·n)n),
      vue de la caméra, retombe sur un verre si l'intersection
      p = L' + t(C − L') tombe dans la lentille (offsets ul/vl en
      mètres, yeux à ±0,041 m) ; intensité = même éclairage que le
      shader du maillage (cône gaussien, lobe de déborder, soleil
      sans distance², division par d²) ; `GLARE_STYLE` par verre
      (classiques/solaires/aviateur/cadres). Les dessineurs (aperçu
      visage + buste 3D) reportent les glints en pixels sur les
      verres ; ligne d'alerte « 👓 Reflets verres · N lum. » dans les
      stats lumières — éviter de poser une lumière qui retombe dans
      les lunettes avant le tournage.
    - **« ➕ Ajouter un sujet »** — En tête de l'onglet Sujets, un tap :
      le prochain preset non encore utilisé (sinon rotation dans les
      6), ajouté au centre de la vue ; les noms se dédupliquent
      (addElement R18). Autant de sujets que l'on veut.
    - **Sync « clé simple » kvdb.io** — « Trouve un moyen SIMPLE » :
      4ᵉ provider dans la modale ☁ — on saisit son e-mail, « ☁ Créer
      ma clé » crée le bucket kvdb.io avec une clé de write aléatoire
      (22 car.) et déclenche le lien magique kvdb (POST /login,
      formulaire urlencoded — seul type parsé par kvdb et safelisted
      CORS) ; sondage d'activation POST ping toutes les 5 s (60
      essais) — l'utilisateur clique le lien de son mail, l'appli
      détecte l'activation. Une scène = une valeur JSON ≤ 16 Ko (clé
      « scenes », fusion LWW comme le gist). Sur l'autre appareil :
      bucket + clé saisis à la main, ou « 📱 Envoyer au téléphone » →
      ?syncprovider=kv&synckv=&synckey= (posés au boot, URL
      nettoyée). Gist (R18) et Firebase conservés.
    - **Sondes** — **probe-r19 neuve** (9425) : **22/22** — seed câblé
      (circuits chiffrés via/run/vd/eff, cordPlan cordes 10/25 +
      feeder, audits noSource/unused), drag synthétique du bouton
      Câble (tracé 4 points), pixels or/jade au milieu des segments,
      sélection + inspecteur, poignée cabpt, Delete, Escape ;
      `_r19-glare` (9428) 15/15, `_r19-kvprov` (9429) 12/12,
      `_r19-facedemo` (9422) 4/4, `_r19-facezoom` (9427) ; sondes
      réancrées câbles R19 : probe-p4b 15/15, probe-outlets,
      probe-materiel, probe-r1 18/18, probe-r12 8/8 (inspecteur
      Câble + checkbox Masquer), probe-3d (peau par défaut : peau
      chaude étendue r−b ≥ 18 ≈ 1 R au col), probe-r18 16/16 (+ B4
      bouton ➕) ; régression **36 sondes** (probe-r19 ajoutée à la
      liste) : 36/36.
    sw **v75**.

---

## Structure du projet

```
index.html            page unique
css/app.css           7 thèmes Nuit → Menthol (variables CSS + surcouches)
js/data.js            catalogues (286 lumières, 42 modificateurs, 12 gélatines,
                      33 caméras à capteurs réels, 150 objectifs par marque,
                      21 profils d'image, 58 pièces de matériel (dont 4
                      pratiques émettrices, 1 nappe de câbles, 2 prises
                      murales, 1 multiprise, 2 réels et 2 power banks
                      R1, et 10 éléments plateau P4a), 16 meubles
                      dont 5 assises (seatH), 9 objets portés, 2 poses de
                      bras, 11 ratios,
                      6 batteries amovibles, 17 accessoires
                      caméra, coiffures/barbes…, table photométrique
                      constructeur 224 entrées cd (P4d))
js/scene.js           modèle de scène, démo, undo/redo, localStorage,
                      partage URL, migration des anciennes scènes
js/lighting.js        moteur lumière (intensité, cônes, ombres, visages,
                      chaleur, champ de vision h×v×diag + recadrage, exposition EV)
js/mannequin.js       modèle de base du sujet — CAL Tan T-Pose (Meshy CC0,
                      ratios stature H), squelette dims(), plan drawTop,
                      rendu 2,5D draw3d + traits (nez/oreilles/bouche/yeux)
                      (repli R14 si le GLB n'est pas chargé)
js/meshmannequin.js   R14 — LE VRAI mannequin Meshy : GLB décodé
                      (déquantification), métriques M, scalePose
                      debout/assis, renderer WebGL (éclairage Light.
                      intensityAt, plancher d'ambiance, Reinhard),
                      drawTop/draw3d/drawPreview + ancres
js/mesh/mannequin.glb « Tan T-Pose Mannequin » (Meshy, CC0) — gltfpack,
                      83 359 sommets, 4 textures WEBP 2048² (3,8 Mo)
js/render.js          rendu Canvas (plan, visage réaliste paramétrable,
                      assis/portés, cadre caméra + letterbox, zebres, vue 3D,
                      anneaux 30°, icônes) + maille Meshy dans les trois
                      vues (plan/3D/visualisateur, pseudo-caméra 85 mm)
js/ui.js              interactions, inspecteur, palettes par marque, modales,
                      sélecteur de ratio, raccourcis
js/main.js            amorçage
sw.js                 service worker (PWA)
manifest.webmanifest  manifeste PWA + raccourcis
icons/                icônes générées + captures Play Store (screenshot-*.png,
                      dont screenshot-*-169.png recadrées 16:9)
android/              projet TWA Bubblewrap généré (keystore, gradle,
                      app-release-signed.apk + app-release-bundle.aab)
README-ANDROID.md     guide PWA / TWA Bubblewrap → Play Store
PROPOSITIONS.md       propositions du lot de nuit 2026-12-20
tools/
  make-icons.js       générateur d'icônes PNG (node tools/make-icons.js)
  serve.js            mini serveur de test (localhost + LAN)
  cdp-test.js         test automatisé headless (node tools/cdp-test.js [--migrate])
  probe.js            sonde pixels du canvas d'aperçu (diagnostic cadre caméra)
  probe3d.js          sonde rotation 3D (7 angles, screenshots shot-3d-*.png)
  probe-trans.js      sonde node : occlusion, transmission, renvoi des réflecteurs
  probe-it8.js        sonde node : photométrie Ω, rôles key/fill, portée, flou
  probe-it8c.js       sonde CDP it8 : cadrage camHeight, posture, mise au point,
                      inspecteurs, screenshots shot-it8-*.png
  probe-it9.js        sonde CDP it9 : ombre du nez en orbite, bande DoF du plan
  probe-it9nd.js      micro-sonde node : table ND + exposureEV − IL
  probe-it10.js       sonde CDP it10 : vue 3D enrichie (chaise assise, têtes par
                      famille, mobilier), échantillons pixels, shots shot-it10-*.png
  probe-it11.js       sonde CDP it11 : stabilité du bouton Allumée + hauteur
                      lightStats, table des faisceaux resolve(), wedge FOV,
                      zebres (pixels rayés au-delà du seuil), dissipation des
                      ombres (nu vs box90), Octa Dome 60 et compteur de
                      modificateurs (42 après la famille amaran)
  probe-beam.js       sonde CDP : géométrie du faisceau (hauteur × inclinaison,
                      nappes, ombre du sujet)
  probe-subject.js    sonde CDP : assises (hauteurs d'yeux), objets portés
                      plan/3D/aperçu, cadrage bodyMode
  probe-gear.js       sonde CDP : 20 matériels posés, delta pixels plan + 3D
  probe-bilan.js      sonde CDP + node : listes d'alimentation PWR, bilan
                      électrique contrôlé (watts, circuits, V-mount),
                      gel → CCT estimé
  probe-outils.js     sonde CDP : mode client, bouton Installer, rappel
                      180°, raccourcis manifeste (?bilan=1)
  probe-arms.js       sonde CDP + node : pose des bras du sujet (delta pixels
                      vue 3D, aperçu bodyMode, inspecteur) + visibilité
                      (contraste manche / buste / avant-bras)
  probe-tablette.js   sonde CDP : tablette terrain — tiroirs escamotables,
                      pinch/pan tactiles (Input.dispatchTouchEvent),
                      émulation 834×1112, onglets
  probe-cadrage.js    sonde CDP + node : repères de cadrage corporel
                      (delta pixels bodyMode on/off, shotSizeOf, inspecteur)
  probe-portes.js     sonde CDP + node : objets portés multiples (migration
                      localStorage, deltas plan/3D/bodyMode, cases inspecteur)
  probe-soleil.js     sonde CDP + node : soleil parallèle (E constante,
                      cap/hauteur, ombres parallèles, inspecteur)
  probe-pratiques.js  sonde CDP + node : pratiques visibles (contribution
                      isotrope, halo plan, lueur 3D, inspecteur)
  probe-shotlist.js   sonde CDP + node : shot list (modale cadrages,
                      taille de plan auto, impression régie, persistance)
  probe-fiche.js      sonde CDP + node : fiche équipe (capture plan,
                      tables lumières, impression, PNG)
  probe-radar.js      sonde CDP : radar de placement (delta pixels,
                      onglets, ?radar=1)
  probe-chemins.js    sonde CDP + node : chemins/câbles (détection
                      matériel au sol, ⚠, bilan)
  probe-alim.js       sonde CDP + node : alimentation batterie/secteur
                      (catalogue batteries, bilan, checklist, inspecteur)
  probe-materiel.js   sonde CDP + node : checklist matériel (sections,
                      cases cochées, impression, ?materiel=1)
  probe-acc.js        sonde CDP + node : accessoires caméra (catalogue,
                      liste déroulante + quantités, sections matériel)
  probe-alpha.js      sonde CDP + vm : listings alphabétiques (palettes,
                      groupes, selects) + profils d'image (21, Pas de profil)
  probe-jambes.js     sonde CDP + vm : jambes du sujet (3D debout, assis
                      chaise et bar, bodyMode) — scène dépouillée sujet +
                      lumières pour des échantillons pixels propres
  probe-ombres.js     sonde CDP + vm : ombres portées — amortissement par
                      la diffusion (θ it11), hauteur du pied (k), pixels
                      dans la jupe de l'ombre
  probe-save.js       sonde CDP : bouton « Sauver » — écriture immédiate
                      du localStorage + toast
  probe-export.js     sonde CDP : exports multi-formats + hub Export —
                      CSV (BOM relu
                      en octets), zones print (#shotPrint/#matPrint/
                      #bilanPrint/#dossierPrint), dossier technique
                      (captures plan/radar, positions, pas-à-pas), PNG
  probe-vlock.js      sonde CDP : batteries V-lock caméra — watts du
                      catalogue, inspecteur, bilan « Caméras —
                      batteries », checklist, persistance
  probe-3d.js         sonde CDP : cohérence visualisateur ↔ vue 3D —
                      buste en unités R (marqueur cv._lp3d3d, pixels,
                      shoulders, pose assis)
  probe-wb.js         sonde CDP : balance des blancs caméra — migration,
                      inspecteur à réglage fin continu (curseur, saisie
                      numérique, Auto, CCT dominante), tirage du
                      visualisateur (pixels peau r/b), persistance
  probe-tripode.js    sonde CDP : trépied ⇄ réflecteur — fabrique,
                      sanitize, inspecteur, montage/décrochage des deux
                      côtés, photométrie, persistance
  probe-exposition.js sonde CDP : exposition selon le profil d'image —
                      bandes dérivées des stops, verdicts aux deux
                      indicateurs, persistance
  probe-audit.js      sonde CDP : audit points a→l — defId modèle, rows
                      C-stand/Étiquette, deleteEl orphelins + undo, bilan
                      à Wh réels, checklist échappé, encodage URL
                      legacy-compatible, caches chemins/ombres
  probe-sync.js       sonde CDP : sync Firebase PC ⇄ téléphone — poussée
                      2 s, tirée par bouton, LWW, tombstones, config ;
                      mock RTDB node embarqué (port 9395, app 9394)
  probe-regard.js     sonde CDP + vm : audit « regard extérieur » — undo
                      après mutation, garde clavier modale, fiche équipe
                      en 3D, zones d'impression ciblées, ratio 17:9,
                      focusDist lien sujet↔caméra, occluder cyclorama,
                      balayage console (7 modales, vues, thèmes)
  probe-responsive.js sonde CDP : layout multi-appareils — 4 viewports
                      émulés (PC 1680×1000, tablette 820×1180 et
                      1180×820, téléphone 390×844) : débordement, tabbar,
                      toolbar, troncature, cibles tactiles ≥ 38 px,
                      modales hub/dossier
  shot-dev.js         captures d'audit multi-appareils — 7 PNG via
                      Emulation.setDeviceMetricsOverride (shot-dev-*.png)
  probe-insp-mobile.js sonde CDP : fenêtre droite au téléphone — vrais taps
                      tactiles (Input.dispatchTouchEvent), 390×844, scène
                      démo : ouverture du tiroir, bascule de sélection,
                      ajout bibliothèque, modes 3D/radar et badge
  probe-mobile2.js    audit des interactions mobiles (point 36) : drag au
                      doigt, slider inspecteur, undo/redo, modale Scènes,
                      suppression, rotation vive portrait ↔ paysage
  android-init.js     init Bubblewrap scriptée (prompt injecté, hors TTY) :
                      node tools/android-init.js <manifestUrl> android —
                      mot de passe keystore via la variable d'environnement
                      LUMAPLAN_KS_PW (plus en clair dans le fichier)
  patch-gradlew.js    correctif Windows : GradleWrapper appelle .\gradlew.bat
                      (à rejouer après un npm i -g @bubblewrap/cli)
  debug/crop-169.ps1  captures Play Store recadrées 16:9 (1600×900)
  debug/face-contribs.js
                      diagnostic vm : contributions lumière au visage et
                      centres des dégradés d'éclairage (cercle blanc)
  debug/jambes-scan.js
                      jetable CDP : décomposition gap entre-jambes vs triangles
                      de faisceaux, scans h/v, géométrie 3D (port 9396)
  debug/planw-probe.js
                      jetable CDP : largeur du canvas vs barre d'outils —
                      bascule .hidden du bouton ☁ Sync en page (port 9397)
  debug/              aussi it8-check*.ps1 + specs-it8.md (diagnostics it8)
  shot-visage.js      captures PNG de l'aperçu sujet (visage/plan/body/3D)
  map-png.ps1         carte ASCII d'un PNG ; sample-png.ps1 : grille RGB hex
  shot-themes.js      sonde CDP : sanity des 3 thèmes + captures Play Store
  verify-catalogs.js  sonde node : comptes catalogues, ids uniques, E@1m contre
                      specs constructeur, montures d'optiques
```

## Transformer en app native plus tard

L'application étant 100 % HTML/JS/Canvas, elle se **cape** dans une coque native sans
réécriture avec **Capacitor** :

```
npm init -y && npm i @capacitor/core @capacitor/cli
npx cap init LightOnSet com.votre.nom --web-dir=.
npx cap add android        (Android Studio requis — compilable depuis Windows)
npx cap add ios            (Mac requis pour compiler)
```

Les stores acceptent les apps Capacitor comme des apps natives. Le PWA reste
valable en parallèle pour un déploiement sans store.

Voie recommandée pour le **Play Store Android** : la **TWA** (Trusted Web
Activity) via **Bubblewrap** — l'app reste l'URL hébergée, empaquetée et signée,
sans recompilation de code. Guide pas à pas (init, build, signature, asset
links, fiches Play Console, mises à jour) : **README-ANDROID.md**.
**Déjà fait (2026-12-20)** : projet `android/` généré (keystore RSA, package
`fr.lumapset.lightonset`), et `bubblewrap build` produit `app-release-signed.apk`
(test/sideload) + `app-release-bundle.aab` (Play Store). Captures Play Store
16:9 dans `icons/screenshot-*-169.png`. Reste : hébergement définitif
(re-init avec la bonne URL + `assetlinks.json`), compte Play Console (25 $)
et la période de test fermé (12 testeurs / 14 jours).

## Hébergement GitHub Pages — dépôt `BIIIYOU/Light-On-Set`

(2026-12-21) — hébergement choisi : **GitHub Pages**, dépôt public
**`Light-On-Set`** (compte `BIIIYOU`). URL stable : PWA installable +
hors-ligne sur téléphone et tablette, et l'APK TWA se construit une fois
pour toutes (README-ANDROID.md, section « Hébergement stable »).

1. **Dépôt** : créé le 2026-12-21 sur github.com/new → nom
   `Light-On-Set`, visibilité **Public**, vide (aucun fichier initial).
2. **Pousser** (depuis la racine du projet) :
   `git remote add origin https://github.com/BIIIYOU/Light-On-Set.git`
   puis `git push -u origin main` — remote déjà configuré ; authentification
   par Personal Access Token (droits *Contents* en écriture) ou fenêtre
   de connexion Git Credential Manager.
3. **Activer Pages** : le dépôt → Settings → Pages → *Deploy from a
   branch* → branche `main`, dossier `/ (root)` → Save.
4. **URL** : `https://biiiyou.github.io/Light-On-Set/` — l'appli est 100 %
   chemins relatifs (manifeste `./index.html`, icônes relatives) → le
   sous-chemin `/Light-On-Set/` fonctionne tel quel. `.nojekyll` est
   fourni (Jekyll muet, `assetlinks.json` servi tel quel).
5. **Mises à jour** : commit + push ; le service worker (cache
   `lightonset-vNN`) se ressert au prochain chargement de page.
6. **TWA / Play** : `startUrl` du manifeste Bubblewrap devient
   `/Light-On-Set/index.html` ; `assetlinks.json` (déjà au dépôt,
   empreinte SHA-256 du keystore) est vérifié à la **racine du domaine** —
   soit un second dépôt `biiiyou.github.io`, soit un domaine perso.
   Détails dans README-ANDROID.md.

## Test automatisé

```
node tools/cdp-test.js                                  # en file://
node tools/cdp-test.js --migrate                        # + migration d'une scène v1
node tools/serve.js &  node tools/cdp-test.js --url=http://127.0.0.1:8123/index.html
node tools/verify-catalogs.js                           # comptes catalogues + E@1m (node seul)
node tools/probe-beam.js                                # faisceau h × tilt (CDP)
node tools/probe-subject.js                             # assises, portés, bodyMode (CDP)
node tools/probe-gear.js                                # 20 matériels plan + 3D (CDP)
node tools/probe-bilan.js                               # bilan électrique contrôlé (CDP + node)
node tools/probe-outils.js                              # mode client, Installer, 180°, ?bilan=1 (CDP)
node tools/probe-arms.js                                # bras du sujet, poses + visibilité (CDP + node)
node tools/probe-tablette.js                            # tablette terrain : tiroirs, pinch, pan (CDP)
node tools/probe-cadrage.js                             # repères cadrage, bodyMode on/off (CDP + node)
node tools/probe-portes.js                              # objets portés multiples, migration (CDP + node)
node tools/probe-soleil.js                              # soleil parallèle (CDP + node)
node tools/probe-pratiques.js                           # pratiques visibles (CDP + node)
node tools/probe-shotlist.js                            # shot list, cadrages (CDP + node)
node tools/probe-fiche.js                               # fiche équipe (CDP + node)
node tools/probe-radar.js                               # radar de placement (CDP)
node tools/probe-chemins.js                             # chemins/câbles (CDP + node)
node tools/probe-alim.js                                # alimentation batterie/secteur (CDP + node)
node tools/probe-materiel.js                            # checklist matériel (CDP + node)
node tools/probe-acc.js                                 # accessoires caméra (CDP + node)
node tools/probe-alpha.js                               # listings alphabétiques + profils (CDP + vm)
node tools/probe-jambes.js                              # jambes du sujet, 3 rendus (CDP + vm)
node tools/probe-ombres.js                              # ombres portées et diffusion (CDP + vm)
node tools/probe-save.js                                # bouton « Sauver » (CDP)
node tools/probe-export.js                              # exports et dossier technique (CDP)
node tools/probe-vlock.js                               # batteries V-lock caméra (CDP)
node tools/probe-3d.js                                  # cohérence visualisateur ↔ vue 3D (CDP)
node tools/probe-wb.js                                  # balance des blancs caméra + tirage (CDP)
node tools/probe-tripode.js                             # trépied ⇄ réflecteur + hauteur (CDP)
node tools/probe-exposition.js                          # exposition selon profil d'image (CDP)
node tools/probe-audit.js                               # audit points a→l (CDP)
node tools/probe-sync.js                                # sync Firebase PC ⇄ téléphone (CDP + mock RTDB)
node tools/probe-regard.js                              # audit regard extérieur (CDP + vm)
node tools/probe-responsive.js                          # layout multi-appareils, 4 viewports émulés (CDP)
node tools/probe-soleil2.js                             # soleil : ciel ambiant + 3 états (CDP + vm)
node tools/probe-faisceau.js                            # faisceau : gaussien + spill + rendement zoom (CDP + vm)
node tools/probe-faisceau2.js                           # faisceau DESSINÉ progressif : profondeur + angulaire (CDP + vm)
node tools/probe-outlets.js                             # prises + rallonges + liste matériel (CDP + vm)
node tools/probe-catalogue.js                           # catalogue blush 286 lumières : intégrité + rendu (CDP + vm)
node tools/probe-p4a.js                                 # éléments plateau P4a : 10 gear, 2D/3D, palette (CDP + vm)
node tools/probe-p4b.js                                 # électrique P4b : circuits, breakers, power paths (CDP + vm)
node tools/probe-p4c.js                                 # plan P4c : rotation, murs courbes, underlay, calques (CDP + vm)
node tools/probe-p4d.js                                 # export & UI P4d : photométrie, miroir, échelle, thèmes, feuilles (CDP + vm)
node tools/probe-r1.js                                  # R1 : faisceau estompé, onglet ⚡ Élec, matériel élec, lien source (CDP)
node tools/probe-r2.js                                  # R2 : position solaire date/heure/lieu, autonomie auto, grip tissu (CDP)
node tools/probe-r3.js                                  # R3 : lux au sujet — bilan, aperçu, badge radar (CDP)
node tools/probe-r4.js                                  # R4 : boussole du plan — rose cliquable, cap bidirectionnel (CDP)
node tools/probe-r5.js                                  # R5 : ciel & météo — facteurs WXF, renvoi sol, faisceaux (CDP)
node tools/probe-r6.js                                  # R6 : bibliothèque light plots — gabarits + presets (CDP)
node tools/probe-r7.js                                  # R7 : ouvertures fenêtres/portes — jour qui entre (CDP)
node tools/probe-r8.js                                  # R8 : peau & cheveux au contre — HAIR_TX, teinte rim, visées (CDP)
node tools/probe-r9.js                                  # R9 : modèles 2.5D — seconds sujets, foreshortment, réels/banks/nappes (CDP)
node tools/probe-murs.js                                # rebonds des murs + finitions de salle (CDP + vm)
node tools/probe-metre.js                               # mètre lux libre : carte, T-stop, ratio (CDP + vm)
node tools/shot-themes.js                               # sanity thèmes + captures (CDP)
```

Vérifie : chargement des modules, scène démo, rendu des canvas (pixels), physique
(key/fill/rim/ratio), champ de vision (h × v × diag, recadrage) et exposition EV,
ombres, inspecteurs des 5 types, palettes alphabétiques (5 onglets), optgroups
modèles/objectifs, **cadre caméra lié** (letterbox atténué, cadrage distance, corps en
plan large), **sélecteur de ratio** (liaison + auto-lien), **visages paramétrables**
(coiffure, couleur cheveux, barbe → hachages de rendu distincts), pastilles d'angles
30°, **catalogue it5** (comptes lumières/objectifs, HMI, tungstène, petites LED),
**liaison caméra→sujet depuis l'inspecteur caméra** + impact live (éloigner la caméra et
changer la focale modifient l'aperçu, retour au cadre initial identique), **rotation 3D de
la tête** (caméra à 0/45/90/−90/180° : nombre d'yeux visibles 2→1→0, nez en saillie vérifié
par isPointInPath, hachages de rendu distincts à chaque angle, équilibre save/restore),
onglet 3D (pan/zoom/retour), undo, toggles, menu contextuel, encodage partage,
**itération 7** (profondeur de champ, focale asservie au zoom, sexe/lunettes du sujet →
hachage de rendu, billboards derrière le sujet, occultation par panneau, renvoi du
réflecteur or teinté chaud, curseur « Angle face » → 30,0° pile + cadran sondé au pixel,
cadran 3D au sol), **itération 8** (cadrage live camHeight/posture, mise au point
manuelle + flou simulé, photométrie Ω calée constructeur, rôles key frontaux, repère
tilt 0°, buste 3D complet sans exception arcTo), **itération 9** (ombre du nez ancrée
sur le nez en orbite, bande DoF du plan réactive au réglage MF + tick plan focal,
filtres ND caméra déduits de l'exposition), **itération 10** (comptes 77 lumières /
120 objectifs, chaise 3D du sujet assis sondée au pixel, têtes et modificateurs 3D sans
exception), **itération 11** (bouton Allumée sans glissement + hauteur lightStats
réservée, table des faisceaux resolve, wedge FOV sans aplats, zebres sondés au pixel
— gain de courbe et rayures au-delà du seuil —, dissipation des ombres nu vs box90,
Octa Dome 60 à 150°), **itération 12** (famille amaran/Aputure : 42 modificateurs
au catalogue, table resolve des 18 entrées famille, clamps du zoom Fresnel
15–45°/15–30°), **lot de nuit 2026-12-20** (géométrie du faisceau conforme sur
hauteur × inclinaison, 90 lumières / 33 caméras / 150 objectifs vérifiés node,
5 assises et hauteurs d'yeux sondées, 9 objets portés dessinés plan/3D/aperçu,
20 matériels au delta ≥ 1025 px en plan et 3D, 3 thèmes sondés aux pixels)
— et capture un screenshot. La sonde `probe3d.js` rend l'aperçu à sept angles et écrit quatre
screenshots (`tools/shot-3d-*.png`). `--migrate` sème une scène ancien format, recharge la page et
vérifie la migration (capteur, monture LPL, visage, champs RVB) sans exception.

66. **R20 — La prise se dégage du sujet, rallonges et multiprises
    s'alliment, bouche et contour noir du visage, faisceaux redo
    Blushtools** —
    Demande utilisateur (verbatim) : « Bon tout n'a pas été fait
    correctement, tu peux faire mieux. \n- quand on met une prise
    elctrique sur le plan, pourquoi est elel reliée au sujet ? \n- On
    devrait pouvoir mettre des rallonges et multiprises sur les prises
    elctriques pour alimenter ce que l'on veut et faire passer le cable
    ou l'on veut, ce n'est pas fait. \n- L'intégration bouches levre,
    visage n'a pas été amélioré. Tu n'as toujours pas enlevé le contour
    noir autour du visage non plus alors que je l'ai demandé\n- Pas la
    peine dans le menu des sujets de mettre déjà 6 sujets puisqu'on peut
    en rajouter quand on en a besoin\n- Oui je comprends maintenant
    l'intéret de la vidéo mais ce sera surtout nécessaire quand on aura
    une version plus finalisée de l'application. Quand on intégrera la
    vidéo, il faudra déjà avoir élaboré le moyen de faire des
    déplacements de sujets dans une meme scène et pareil pour les
    caméras. Ca demandera de la simulation 3D, des marques au sol
    etc.... Tu peux commencer a me faire des propositions pour cela
    après avoir réglé toutes les errezurs énoncés\n- Je le redis mais
    tu ne m'écoutes pas, chaque erreur va voir comment
    https://blushtools.com/ fait, surtout pour sa egstion des cables
    elctriques, prises et branchements mais aussi pour le reste
    notamment la diffusion de la lumière qui aprait plus "travaillée".
    \n- Inspire toi de https://blushtools.com/ et d'autres si tu en
    trouves pour prendre le meilleur de chaque application\n- Prend le
    temps et respcte a la lettre toutes mes consignes » Quatre
    correctifs + redo des faisceaux à la source Blushtools + propositions
    vidéo.
    - **Correctif 1 — la prise ne relie plus le sujet** — L'automate
      résiduel : `drawDistanceLines`/`drawDistanceLabels` traçaient
      depuis chaque élément électrique une ligne de distance et un label
      vers le sujet le plus proche. Les matériels élec (`isElecDef` :
      outlet-, strip-, bank-, reel-) sont désormais passés par les deux
      boucles. Sonde P1 : pixels changés le long du segment prise↔sujet
      **0/36** (avant 12/36), emprise du diff 0,37 (avant 0,81 — icône
      seule centrée sur la prise), delta de sélection 327 px (avant
      1720).
    - **Correctif 2 — rallonges et multiprises branchées sur les
      prises** — Catalogue : **Rallonge 25 m** et **Rallonge 50 m**
      (capacités 16/32 A) ; `isSrcEl` étendu aux `reel-`/`bank-` (une
      rallonge alimente une multiprise, une bank alimente une rallonge)
      ; section **⚡ Alimentation** dans l'inspecteur de tout matériel
      élec : **Reçoit** (source, distance, câble), **Charge** (W et %),
      **Alimente** (aval listé), **Câble** + bouton **🔌 Tracer un
      câble depuis ici** (mode câble armé). Sondes P2/P2b/P3 : strip-4
      nourrie depuis outlet-16, lumière assignée via la multiprise,
      câble tracé à la main strip→lumière reconnu (from/to + circuits).
    - **Correctif 3 — bouche et contour noir** — Le contour 2,5D du
      visage (stroke `headPath`) était dessiné PAR-DESSUS la maille :
      gardé par `if (!meshP)` — il ne reste que quand il n'y a pas de
      maille. Bouche peinte dans `paintFace` : bézier en arc de
      Cupidon, `lipMix` mêlé à `el.skin`, coins, reflet, ombre sous la
      lèvre inférieure. Profil sondé (vertical, 0,30→1,05 R sous la
      ligne des yeux) : bande rosée sombre à **0,71-0,76 R** (0,73 R :
      111/93/86, r−g 18) contre peau à 0,53 R (128/116/101) — ancrée à
      ~0,72 R, `faceOn` vrai sans exception.
    - **Correctif 4 — menu Sujets : un sujet** — `PALETTE[0]` =
      `SUBJECTS.slice(0,1)` : une entrée, le bouton ➕ (R19) ajoute les
      autres — rotation des 6 sujets préservée à l'ajout. Sonde P0 :
      `palSujets` = 1.
    - **Faisceaux redo Blushtools** — Le bundle de blushtools.com
      (696 Ko, minifié) a été démonté : `Gd` (instrument → éventail de
      rayons), `Gh` (propagation par rayon : atténuateurs et gels,
      bloqueurs, premier hit), `un` (bandes, chute de profondeur, teinte
      gel), `Jo`/`Yo` (nappes d'impact au mur et rebonds). Porté dans
      `js/lighting.js` — **`beamCast`/`wallCast`/`rayPolyT`** : murs
      `room.pts` ou rectangle avec normale intérieure, occulteurs testés
      en hauteur (passer au-dessus du sommet = libre), transmissions
      combinées au passage — et `drawCone` réécrit : éventail projeté
      (cast par tranche, dégradé mètres absolus × transmission),
      **sous-éventilateurs** (panels 2-4 le long du corps, tubes 3,
      dômes 3, décalage latéral ⊥), **profil angulaire mappé** (fresnel
      nu plat f=0, diffusion 0,45, softbox 0,5, sinon 0,65, wrap ≥170°
      0,35), lueur de source ∝ taille, **nappes de mur** (hits groupés
      par secteur de normale π/4, max 3, centroïde pondéré, re-éventail
      165°, teinte `WALL_FIN`), **renvois réflecteur** (gain par
      surface — argent 0,45, blanc 0,42, or 0,33, noir 0,024, diffusion
      0,22 — éventail réfléchi 120°). `drawPool` atténué lui aussi par
      les occulteurs (centre + deux normales ±90°). Sonde P6 : bande de
      nappe au mur **×2,57** vs référence hors éventail ; flag-44 coupe
      le faisceau (aval 0,144 contre 0,55-0,71 sans obstacle) ; soie
      transmet (aval 0,443, ×3,08 vs drapeau) ; réflecteur : aval
      sombre + éventail de renvoi 0,180 ; 13 lumières **106,6
      ms/frame**, 0 exception.
    - **Sonde pérennisée** — `tools/probe-r20.js` (port 9432, profil
      `.chrome-r20p`) : P0-P4 (correctifs) + P6a-e (faisceaux) +
      **checks C1-C11** avec exit 0/1 et dernière ligne « R20-CHECKS
      n/11 » ; `_reg28.js` passe à **37 sondes**.
    - **Vidéo — propositions** (implémentation différée à la demande
      de l'utilisateur) : déplacements de sujets et de caméras dans une
      même scène — marques au sol (à la Blushtools, jusqu'à 3 repères
      par sujet), trajectoires courbes par waypoints, simulation 3D des
      mouvements (jib, dolly, travelling), avec au sol les mêmes
      repères que pour les lumières.
67. **R21 — Câbles au système Blushtools : deux passes animées, aimantés
      au mur, sonde probe-r21** — Retour utilisateur (verbatim) : « Les
    rallonges : utilise le système de blush tools qui est bien meilleur :
    on voit que les cables sont élctrique visuellement, les cables sont
    "aimantés" au mur : utilise le système de blush tools, améliore tout
    ca. Fais la liste de propositions "5 Video", tu as toute la nuit pour
    ca. Si tu as du temps libre, n'hésite pas à retravailler le visuel de
    l'application dans sa globalité, fais moi des propositions
    différentes. N'hésite pas a trouevr des moyens d'améliorer
    l'interface utilisateur pour qu'elle soit plus claire, plus limpide. »
    Bundle blush démonté (`Zh` dessin câble, `bp`/`ba`/`As` aimant mur,
    mode pointeur `runPt`) :
    - **Deux passes « courant »** — `drawPowerPaths` réécrit comme `Zh` :
      halo large pointillé long `[14,52]` alpha 0,16 (0,30 sélectionné)
      puis cœur fin `[6,5]` alpha 0,40 (0,95), **offsets animés**
      `t·0,014 px/ms` (modules 11 et 66 px) → les tirets circulent de la
      fiche vers la charge ; feeders jade ×1,7 de largeur (bates), point
      de fiche arrondi, label de longueur au milieu du PLUS LONG segment
      (`yp`). Boucle d'animation `cableAnim` ~30 i/s (`kickCableAnim` en
      fin de tick, s'éteinte sans câble visible).
    - **Aimant au mur** — `wallSnap` (port de `bp`/`ba`) : projection du
      point sur le polygone `room` (pts ou rectangle), seuil max(0,2 m ;
      16 px écran), face intérieure à 4 px écran (demi-bande 2,5 px +
      jeu), normale vers le côté du point. Câblé sur : tracé `cabdraw`
      (chaque point s'accroche + anneau aimant `cd.mag`), poignée `cabpt`
      (le point glisse sur le mur — `runPt` blush) et extrémités de
      `finishCabDraw` (fiche ancrée sur la face — `ba`). Maj = aimant
      coupé. Sucre de sondes `__cabDrawGet`.
    - **Sonde** — `tools/probe-r21.js` (port 9435) : 10 checks — scène
      posée (room 10×8), alternances **77/503 px**, contraste cœur/fond
      **24→82**, ambre r>g>b (82/72,3/53,7), jade g−r 46, anim **343/503
      px en 220 ms**, snap cabpt [4,5 ; 0,05] = face (gap 0,053), cabdraw
      tout sur la face 9,95 + extrémité ancrée, anneau mag vu, 0
      exception ; `_reg28.js` → **38 sondes**.
    - **Propositions R21** — `PROPOSITIONS.md` à la racine : **V1-V26
      vidéo** (marques au sol, trajectoires waypoints + barre de lecture +
      export, rails dolly Doorway 4,25 m/GFM-Primo 3,31 m avec sens de
      course et `dollyHome`, sliders 3-12 m Mark 1/2, Jimmy Jib
      12-30/Technocrane 15-50, mounts handheld→dolly, truss + accroche
      `onTruss`, vue caméra 3D, objectifs, shot list) ; **A1-A4 directions
      visuelles** (plateau nuit, papier technique, verre & néon, maquette
      d'atelier — maquettes `tools/_theme-nuit/jour/jour-papier/
      verre-neon.png` ; constat mesuré : les 7 thèmes DOM ne changent pas
      le canvas du plan — sol `18 19 22` identique nuit/jour — le levier
      est « faire suivre le canvas au thème ») + underlay photo ;
      **I1-I14 interface** (barre de mode contextuelle, en-tête inspecteur
      collant, favoris/recherche palette, Ctrl+K, statut enrichi…).