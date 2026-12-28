# Light On Set — Propositions R21 (2026-12-28)

> Trois listes demandées après R20 :
> 1. **Vidéo** — déplacements de sujets et de caméras dans une même scène
>    (« marques au sol, simulation 3D » — la liste « 5 Vidéo ») ;
> 2. **Visuel global** — directions différentes pour l'apparence de l'application ;
> 3. **Interface** — une UI plus claire, plus limpide.
>
> Référence Blushtools = fouille du bundle blushtools.com (© Daniyal Shah,
> conservé dans `tools/_blush-app.js` + notes `tools/_blush-notes.md`).
> Légende : 🔵 Blush le possède · 🟡 LoS le possède partiellement · ⚪ à construire.
> Ordre conseillé en fin de document (§ 1.6, § 2.5, § 3.4).

---

## 1. Vidéo — sujet et caméra en mouvement

### 1.1 Marques au sol (étape 1 — 2D, immédiatement utile)

**V1 — Marques au sol** ⚪ (Blush 🟡 « up to 3 marks » sur sliders/dolly).
Bouton « 📍 Marque » dans la barre d'outils : on pose des marques nommées
(X, A, B…) croisées au ruban adhésif sur le plan. Chaque marque a une couleur
et un numéro. Elles vivent dans la scène (`scene.marks`) → synchronisées,
annulables, exportables.

**V2 — Sujet → marque** ⚪. Menu déroulant « Cible » dans l'inspecteur sujet :
la marque assignée devient la cible du sujet. Le sujet s'y déplace en ligne
droite (distance + angle calculés, `rot` orienté vers la cible ou vers la
marche — au choix). Prévisualisation : flèche pointillée sujet → cible +
distance en mètres.

**V3 — Caméra → marque de cadrage** ⚪. Même mécanique pour les caméras :
la marque devient le point de visée. La ligne de visée caméra → marque existe
déjà (regard & contre, chantier F) — elle se branche sur la marque au lieu
du sujet. Champ de vision dessiné depuis la marque (les deux angles de
champ `Xh` blush) : ce que la caméra voit de la cible.

**V4 — Marque « focus »** ⚪. Croix de ruban au sol + cercle de 0,5 m :
la position du mark à l'endroit. Distance marque-sujet et hors-champ
affichés dans la barre de statut.

**V5 — Marques multiples et numérotées** ⚪. Jusqu'à 8 marques par scène
(pas 3 — LoS n'a pas la contrainte blush), chacune avec son rôle libre
(cible sujet, cadrage caméra, départ d'une trajectoire, position d'un mark
comédie). Liste des marques dans l'inspecteur Salle avec rebaptisme/suppression.

### 1.2 Trajectoires et lecture (étape 2 — 2D animée)

**V6 — Trajectoires waypoints** ⚪. Une trajectoire = une suite de marques
de passage ; la courbe les relie (Bézier quadratique ou Catmull-Rom — lissé
aux sommets, tangentes continues). Vitesse par segment (m/s), ou durée
totale de la trajectoire. Plusieurs trajectoires par scène (un sujet, une
caméra, un accessoire).

**V7 — Orientation sur trajectoire** ⚪. Trois modes : (a) le sujet regarde
dans sa direction de marche (tangente), (b) le sujet regarde la cible
(marque ou autre sujet), (c) rotation libre interpolée par waypoints
(chaque waypoint porte un angle). Interpolation douce (slerp).

**V8 — Boucle et timing** ⚪. Lecture : une fois, boucle, ping-pong ;
accélération/décélération aux extrémités (ease in/out) ; pauses dans la
trajectoire (un waypoint peut porter une durée d'arrêt — « il attend 2 s »).

**V9 — Barre de lecture** ⚪. Barre au-dessus du plan quand une trajectoire
existe : ▶/⏸, scrub (glisser = se positionner dans le temps), boucle,
vitesse ×0,5 / ×1 / ×2, temps écoulé/total. Le plan devient une scène
d'animatique 2D : les sujets et caméras se déplacent en temps réel,
les faisceaux suivent (beamCast est déjà recalculé par frame).

**V10 — Caméra sur trajectoire** ⚪. Les caméras utilisent le même système
de waypoints, avec amortissement (la caméra « traîne » légèrement — inertie).
Option « cadrage verrouillé » : la caméra vise en permanence la marque cible
 pendant son déplacement (tournesol simplifié).

**V11 — Ghost de prévisualisation** ⚪. Pendant la lecture, la trace des
10 dernières positions s'estompe derrière le sujet (fantôme d'animation
d' storyboard) ; option « calque d'exposition » : toutes les positions
restent en trace légère (pattern de mouvement complet).

**V12 — Export d'animatique 2D** ⚪. PNG séquence (toutes les frames de la
trajectoire) ou GIF/MP4 via `canvas.captureStream()` + MediaRecorder —
l'animatique 2D part telle quelle dans un brief ou au montage.

### 1.3 Rigs et grips — la référence Blushtools 🔵

Blush possède un système de grips complet (extrait du bundle) :

- **Mounts caméra** : Trépied (défaut), Handheld, Gimbal, Steadicam
  (les trois premiers = montage libre `Xa`), Slider, Dana Dolly, Jib, Dolly.
- **Rails de dolly** (`Ut`) : Doorway Dolly 4,25 m, GFM-Primo 3,31 m,
  rail jib 4 m ; segments enfilés bout à bout, **rails courbes** (arc de
  rayon `r`) ; position le long du run (`Qt`), retour maison (`dollyHome`),
  cible de déplacement (`moveTo`), bouton « ⇄ Swap Ends — ride the run from
  the other end » (parcourir le run en sens inverse).
- **Sliders** (`Sn`) : Slider 3/4/6/8 m (chariot 1 m), Dana Dolly
  4/6/8/10/12 m (chariot 1,17 m) ; **Mark 1 / Mark 2** (bornes `d1`/`d2`)
  et mode Move 1 ou 2.
- **Jibs** (`qa`) : Jimmy Jib 12/18/24/30 (contre-poids tail 4/6/7,5/9 m,
  objectif 19/25/30/33 mm), Technocrane 15/22/30/50 (hauteur min/max,
  base, tail, objectif).
- **Truss et mâts** : box truss 2/3/4, lights **et caméras** accrochées
  (`onTruss`) avec position sur le run (`trussAt`), hauteur de suspension
  (`hangFt`), boom ; supports Spreader / Goalpost / Autopole (4 à 20 m),
  crank stands Global Truss ST-132/ST-157.

Propositions LoS :

**V13 — Rail de dolly** ⚪ (Blush 🔵). Élément « Dolly Track » : segment
droit ou courbe (arc), longueurs 2/3/4/4,5 m enfilables. La caméra posée
dessus (`onDolly`) est **contrainte au rail** : elle ne glisse que le long
du rail, angle tangent automatiquement. Bouton ⇄ sens de course. Retour
`dollyHome` (la caméra revient à sa position de départ).

**V14 — Slider et Dana Dolly** ⚪ (Blush 🔵). Rails courts (Slider 3-8 m,
Dana 4-12 m) avec chariot ; Mark 1 / Mark 2 réglables dans l'inspecteur
(comme blush `d1`/`d2`) : le chariot va de mark 1 à mark 2 — c'est déjà
une mini-trajectoire avec ses deux bornes.

**V15 — Jimmy Jib et Technocrane** ⚪ (Blush 🔵). Élément « Jib » : bras
de longueur 12-30 pieds avec contre-poids (tail) ; la caméra bouge en ARC
(deux paramètres : braçage horizontal + élévation) — en 2D, l'arc est
dessiné et la caméra y glisse ; en 3D, l'élévation donne le plan
amorce/plongée. Technocrane : colonne télescopique min/max.

**V16 — Mounts caméra** ⚪ (Blush 🔵). Menu « Mount » dans l'inspecteur
caméra : Trépied / Handheld / Gimbal / Steadicam / Rail / Jib. Le mount
change le rendu 2D (symbole) et la simulation 3D (micro-mouvements :
handheld = flottement sinusoïdal, steadicam = amorti, trépied = fixe).

**V17 — Truss et accroche** 🟡 (Blush 🔵 — truss déjà cités aux éléments).
Box truss 2/3/4 posable (élément) ; lumières et caméras s'y accrochent
(`onTruss`) : position le long du run, hauteur de suspension, boom
orientable. C'est le chaîman manquant pour les scènes aériennes
(référence : les 222 lumières blush accrochées en truss).

**V18 — Goalpost / Spreader / Autopole** ⚪ (Blush 🔵). Mâts 4-20 m avec
bras : suspension de lumière ou de drapeau au-dessus du sujet, sans truss.

**V19 — Courses et runs composés** ⚪. Un « run » = plusieurs segments
raccordés (droits + arcs) — la position le long du run (`Qt` blush) permet
à la caméra de faire tout le run ; les segments s'emboîtent au magnétisme
existant (R21 câbles → même système pour les rails).

### 1.4 Simulation 3D (étape 3 — la version finalisée)

**V20 — Vue caméra 3D le long de la trajectoire** ⚪. La vue 3D existe
(`renderScene3D`, maille GLB, mode 3d). Proposition : la caméra de la
scène devient une **vue** — on voit le plan par ses yeux (projection
perspective du contexte, sujet en maille 3D au bon endroit, faisceaux
en volume). Pendant la lecture V9, la vue 3D suit la caméra → animatique.

**V21 — Sujets animés en 3D** 🟡 (maille + posures existent). Le sujet
avance le long de sa trajectoire en 3D : position + rotation (V7) ;
option posures de marche (2-3 poses de maille entrelacées — la maille
existe déjà avec ses posures R15).

**V22 — Ombres des faisceaux sur la maille** 🟡. `beamCast` calcule déjà
les impacts ; la 3D pourrait projeter la nappe/pool sur la maille (au
minimum : assombrir la maille côté opposé au key — ombre de contour).

**V23 — Objectifs et champ** ⚪. Presets 24/35/50/85 mm (lensMm existe
déjà dans le catalogue caméras blush) → angle de champ calculé, cadre
dessiné en 3D comme en 2D. Option profondeur de champ : flou hors-zone
(fake, selon la distance focus — marque V4).

**V24 — Jib/dolly/tracking en 3D** ⚪. Les rigs V13-V15 prennent leur pleine
valeur en 3D : le jib fait sa montée en arc, le dolly sa traverse, le
tracking suit la marque — avec la caméra 3D (V20) qui regarde par-dessus
l'épaule ou à travers le cadre.

### 1.5 Pratique

**V25 — Shot list** ⚪. Panneau « Plans » : chaque caméra + sa marque de
cadrage + son objectif + sa trajectoire = un plan de tournage listé,
exportable (PNG/PDF) pour le brief.

**V26 — Répétition et chronomètre** ⚪. Mode répète : marques + compte à
rebours par trajectoire (timing de passage), pour chronométrer les
déplacements avant le jour J.

### 1.6 Ordre conseillé

1. **V1-V5** (marques, 2-3 jours) — immédiatement utiles au préviz ;
2. **V6-V12** (trajectoires + lecture + export) — l'animatique 2D ;
3. **V13-V16** (rails d'abord : dolly, slider, jib, mounts) ;
4. **V20-V24** (3D) quand l'appli est finalisée — comme prévu ;
5. **V17-V19, V25-V26** en continu (grips et pratique).

---

## 2. Visuel global — quatre directions

L'appli aujourd'hui : fond d'encre `#181b21`, murs `#454d5c`/`#5d6675`,
accents ambre `#d9b36a` (câbles) et jade `#45c4b0` (feeders), faisceaux
additifs. **Sept thèmes** se basculent depuis la barre du haut (nuit,
atelier, jour, graphite, tungsten, blueprint, menthol — `app.css`,
préférence `LOS_THEME`) mais ils ne touchent que le **DOM** : panneaux,
barre, bordures. Capture mesurée (`tools/_theme-shot.js`) : le thème
« jour » fait passer `--bg` de `#131519` à `#e8eaee`, pendant que le
canvas du plan reste **exactement le même** — sol `18 19 22`, identique
en nuit comme en jour, 22,6 % de pixels, moyennes identiques. Chrome
clair + plan sombre : deux mondes sur un écran.

Le levier est donc unique : **faire suivre le canvas au thème** — une
palette de couleurs canvas (sol, grille, murs, ombres) associée à
chaque thème. Les prototypes A2 et A3 ci-dessous prouvent que ça passe
par un simple remap de `fillStyle`/`strokeStyle`, sans réécrire le
rendu.

Blush a déjà son propre levier : `uiTheme` (blackout), `uiFont`,
`underlay` (photo importée sous le plan), `fixtureScale`.

**A1 — « Plateau nuit » (affinage de l'existant)** ⚪
Le plan devient un plateau éclairé la nuit : sol plus profond
(`#12141a`), vignettage doux aux bords du canvas, halo chaud sous chaque
lumière allumée (déjà ~), accents ambre unifiés (câbles, poignées,
sélection), grille plus discrète (0,5 m à 6 % au lieu de 10 %).
Coût : CSS + quelques constantes de rendu. Impact : cohérence maximale,
zéro risque.

**A2 — « Papier technique »** ⚪ (thème clair, à la blush `uiTheme`)
Sol papier chaud `#f1ede4`, murs encre `#2a2e36`, grille millimétrée
bleu-gris, ombres portées douces sous les éléments, câbles ambre/jade
qui restent lisibles sur clair, faisceaux en multiply (encre + lumière).
Le thème s'inverse comme un plan de production imprimé.
**Prototypé** (`tools/_theme-jour-papier.png`) : palette canvas remappée
vers le papier — luminance moyenne 37 → 106, câbles ambre/jade toujours
lisibles. Pour industrialiser : table thème → palette canvas + mode
multiply pour les faisceaux. Impact : identité forte, lecture en journée,
impression possible.

**A3 — « Verre & néon »** ⚪
Panneaux en verre dépoli (backdrop-filter blur), bordures 1 px lumineuses,
accents néon (ambre chaud / jade froid), sols légèrement réfléchissants
(reflet vertical dégradé sous les éléments), glow des faisceaux renforcé.
**Prototypé** (`tools/_theme-verre-neon.png`) : panneaux dépoli en CSS
(backdrop-filter) + canvas assombri vers `#0c0e14` (66,8 % des pixels
proches). Pour industrialiser : CSS panneaux + calque de réflexion
canvas. Impact : modernité « régie » — le plus spectaculaire en démo.

**A4 — « Maquette d'atelier »** ⚪
Le plan devient une maquette physique : sol feutre (`#1d2026` texturalement
bruité), murs bois clair avec ombre de porte, éléments légèrement
extrudés (ombre portée 2,5 D de 2-3 px), température chaude générale,
compass en laiton. Coût : textures CSS/canvas + ombres. Impact :
chaleur et « vrai plateau » — le plus photographique.

**Transverses (n'importe quelle direction)** :
- **X1 — Underlay photo** 🔵 blush : importer une photo de plateau sous
  le plan (opacité réglable) — caler le plan sur le réel.
- **X2 — Finition des murs visible** 🟡 : `room.fin` (blanc/noir…) déjà
  dans les données → colorer le liseré intérieur des murs (le blanc
  rebondit, le noir avale — cohérence physique avec les nappes R20).
- **X3 — Thème sombre/clair commutable** (A1+A2) avec bascule dans la
  modale Salle ; préférence persistée.
- **X4 — Grille et repères** : grille 0,5/1 m commutable, règles graduées
  au bord du canvas, échelle graphique.

**Maquettes** (captures réelles, `tools/_theme-shot.js`, même scène,
même angle) : `tools/_theme-nuit.png` (référence),
`tools/_theme-jour.png` (thème « jour » actuel — l'écart : chrome clair,
canvas sombre), `tools/_theme-jour-papier.png` (A2 prototypée par remap
canvas), `tools/_theme-verre-neon.png` (A3 prototypée : panneaux dépoli
+ canvas sombre). A1 affinera l'existant (pas de maquette spécifique),
A4 reste à prototyper.

### 2.5 Ordre conseillé

A1 d'abord (fin, gratuit, unifie), puis A2 (thème clair = vraie demande
« pro » des plateaux), A3 en démo si le temps le permet, A4 en choix
final. X1 (underlay) est le plus utile opérationnellement.

---

## 3. Interface — plus claire, plus limpide

### 3.1 Barre d'outils et modes

**I1 — Barre groupée par familles** ⚪. Actuellement une rangée de boutons.
Proposition : 5 groupes labelisés — **Plan** (sélection, pan, mètre,
tracé murs) · **Lumière** (faisceaux, chaleur, heatmap) · **Élec** (câble,
prises, bilan) · **Caméra** (visée, 3D, radar) · **Vue** (zoom, fit,
compas). Séparateurs + libellés micro-caps. Chaque famille garde ses
raccourcis.

**I2 — Barre de mode contextuelle** ⚪. Sous la barre d'outils : une fine
bande qui dit où on en est — « 🔌 Mode Câble — glissez pour tracer,
Maj = hors aimant, Échap pour quitter ». Le mode courant y est surligné.
Fini les toasts éphémères pour l'état permanent (le toast reste pour les
résultats : « Câble tracé : 12,4 m »).

**I3 — Curseur parlant** ⚪. Le curseur change selon le mode visé
(croix en mode câble/mètre, grab en pan, pointer sur sélection) — déjà
partiel ; le compléter + tooltip court sous le curseur en mode Câble.

### 3.2 Inspecteur

**I4 — En-tête collant avec fil d'Ariane** ⚪. Haut de l'inspecteur :
icône + nom de l'élément sélectionné + type, collant au scroll ; clic sur
le nom = renommer. Sous le titre : les 2-3 actions fréquentes de l'élément
(on/off, power, masquer) en boutons — avant de descendre dans les sections.

**I5 — Sections avec icônes et compteurs** 🟡 (repliables R18). Ajouter
une icône par section (⚡ Alimentation, 🎨 Aspect, 📐 Position…) et un
compteur d'état (« ⚡ 600 W · secteur ») visible même replié — on lit la
scène sans déplier.

**I6 — Bouton Annuler dans l'inspecteur** ⚪. Les actions destructives
(supprimer le câble, retirer l'alimentation) portent un ↩ contextuel :
l'annulation le plus proche de là où on a agi.

### 3.3 Palette et matériel

**I7 — Favoris et récents** ⚪. Les 6 derniers matériel posé en haut de
chaque onglet de palette (« Récents »), étoile pour épingler. Fini de
farfouiller 78 lumières.

**I8 — Recherche dans la palette** ⚪. Champ filtre en haut de palette
(« sis… » → De Sisti F4.7/F20…) — la catalogue blush de 222 lumières
devient searchable.

**I9 — Aperçu au survol** 🟡 (icônes canvas existem). Bulle d'aperçu :
nom + watts + faisceau + photo/schéma miniature du matériel.

### 3.4 Panneau de commande et guide

**I10 — Palette de commandes (Ctrl+K)** ⚪. Recherche universelle :
matériel, éléments de scène, réglages, sondes (« ouvre la modale Salle »,
« ajoute un LS 600d », « passe en thème clair »). C'est le fil directeur
de la limpideur : tout est trouvable sans chercher dans les menus.

**I11 — Panneau « ? » raccourcis** ⚪. Aide mémo : tous les raccourcis
(Espace pan, Maj aimant, Suppr, Échap, Ctrl+K…) en une page, accessible
par « ? » et le bouton d'aide.

**I12 — Premier lancement guidé** ⚪. Trois pas : poser une lumière →
l'allumer → la brancher (câble). L'onboarding par le geste, pas par le texte.

### 3.5 Statut, sélection, cohérence

**I13 — Barre de statut enrichie** 🟡 (existe : « N éléments · N lumières
· salle »). Y ajouter : mode courant, sélection courante (nom), conso
totale du circuit, heure solaire. Chaque information cliquable ouvre son
panneau.

**I14 — Sélection lisible sur le plan** 🟡. L'élément sélectionné porte
son nom en étiquette au-dessus (comme blush `label`) + halo de sélection
unique (ambre) — on sait toujours ce qu'on tient.

### 3.6 Ordre conseillé

I2 (barre de mode) + I4 (en-tête inspecteur) d'abord — ce sont les deux
plus gros gains de clarté ; puis I7/I8 (favoris + recherche) ; I10
(Ctrl+K) quand le catalogue aura grossi ; I1, I5, I13-I14 en continu.

---

*Document écrit le 2026-12-28 (R21) — fouille du bundle blush :
`tools/_blush-app.js`, `tools/_blush-notes.md`, extraction `Ut`/`qa`/`Sn`
@143904/152437/161707, mounts @166317, Zh/bp/ba pour les câbles (R21).*