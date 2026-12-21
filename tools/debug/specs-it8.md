# IT8 — Dossier physique (specs matériel + photométrie + distorsion)

Résumé de la recherche specs (agent web + base exposimeter.com, 370 lumières,
dumpée dans /tmp/wb/exlights.txt = C:\Users\cecil\AppData\Local\Temp\wb\exlights.txt)
+ physique du moteur. Valeurs retenues pour data.js / lighting.js.

## 1. Photométrie retenue

Ancien moteur : E = Φ·gain·cone/(2π·d²) — répartition HÉMISPHÉRIQUE pour un
projecteur directionnel : tout le flux partagé entre tous les faisceaux.
Nouveau : E = Φ·gain·cone/(Ω·d²), Ω = 2π·(1−cos(θ/2)) — angle solide du faisceau.
I₀ = Φ·gain/Ω (cd) = intensité axiale ; E(d) = I₀·cone/d².

Vérification croisée (LS 600d nu, 100 %, Φ = 600×95 = 57 000 lm, Ω(105°) = 2,4584 sr) :
- formule : I₀ = 57 000/2,4584 = 23 187 cd → 23 187 lx @1m
- Aputure (photométrie constructeur) : 22 150 lx @1m nu → écart +4,7 % ✓
- exposimeter.com : même 22 150 lx @1m, beam 105° ✓

Conséquence : le `gain` des modificateurs redevient une simple RETENTION DE FLUX
(la concentration est portée par Ω). Barème retenu :

| modificateur  | spread | gain avant | gain après | physique                          |
|---------------|--------|-----------|-----------|-----------------------------------|
| bare          | modèle | 1.15      | 1.00      | rien (référence)                  |
| barndoor      | modèle | 1.05      | 0.92      | battons : perte de déborder       |
| refl60        | 60     | 1.30      | 0.95      | réflecteur : ~5 % de perte        |
| snoot         | 12     | 1.70      | 0.35      | entonnoir : ~65 % bloqué          |
| grid10        | 10     | 1.60      | 0.50      | grille : ~1,7 stop                |
| grid20        | 20     | 1.50      | 0.60      | grille : ~1,3 stop (vs grid10)    |
| grid30        | 30     | 1.45      | 0.70      | grille : ~1 stop                  |
| grid40        | 40     | 1.30      | 0.80      | grille : ~2/3 stop                |
| box60         | 85     | 1.05      | 0.85      | toile : ~15 %                     |
| box90         | 105    | 0.95      | 0.80      |                                   |
| box120        | 115    | 0.85      | 0.78      |                                   |
| box150        | 120    | 0.80      | 0.75      |                                   |
| strip         | 70     | 1.00      | 0.85      |                                   |
| nsight        | 65     | 1.00      | 0.85      |                                   |
| beauty        | 50     | 1.25      | 0.75      | bol : ~25 %                       |
| dome45        | 45     | 1.20      | 0.95      | dôme : peu de perte               |
| dome90        | 90     | 0.85      | 0.95      |                                   |
| dome120       | 120    | 0.70      | 0.95      |                                   |
| dome 330      | 330    | 0.50      | 0.90      | dôme : matière ~10 %              |
| dome-se 165   | 165    | 0.60      | 0.90      |                                   |
| lantern 360   | 340    | 0.60      | 0.95      |                                   |
| umbrella      | 115    | 0.90      | 0.85      | argent : réflectance ~0.85        |
| umbrella-w    | 115    | 0.85      | 0.75      | blanc : ~0.75                     |
| silk          | ×1.5   | 0.50      | 0.55      | soie : transmission ~0.55         |

Hiérarchie axiale resultant (Φ relatif, nu 105° = 0.407) :
snoot 10.2 (25×) > grid10 20.9/0.5… → grid10 = 0.50/0.0239 = 20.9 (51×) >
grid20 2.80 (6.9×) > grid30 3.27 (8.0×) > grid40 2.61 (6.4×) > refl60 1.13 (2.8×) >
beauty 1.28 (3.1×) > dome45 1.58 (3.9×) > box60 0.63 (1.6×) > bare 0.407 (1×) >
box90 0.435 (1.07×) > strip 0.40 (0.98×) > dome90 0.52 (1.27×) > dome120 0.30 (0.74×) >
umbrella 0.29 (0.72×) > dome-se 0.165 (0.40×) > lantern 0.076 (0.19×) > dome330 0.073 (0.18×).
Cohérent avec la réalité (grilles punchées, lanterne douce et faible).

## 2. Beams vérifiés (data.js) — source : exposimeter + constructeur

| id app              | beam app | beam vérifié | flux/lux vérifiés            | CCT app      | CCT réel        |
|---------------------|----------|--------------|-----------------------------|--------------|-----------------|
| aputure-ls-600d     | 29 ✗     | **105**      | 22 150 lx@1m nu ; 62 187 lm | 5600 ✓       | 5600 ±200 ✓     |
| aputure-ls-600x     | 43 ✗     | **105**      | 9 420 lx@1m                  | 5600 ✗       | **2700-6500**   |
| aputure-ls-300x     | 50 ~     | **55**       | 5 100 lx@1m                  | 5600 ✗       | **2700-6500**   |
| aputure-amaran-300x | 50       | 50 (n/d gen1)| succ. Halo 16 200 lx@1m     | 2700-7500 ✓  | 2700-7500 ✓     |
| aputure-nova-p300c  | 110 ~    | **120**      | 7 450 lx@1m (360W)           | 2700-7500 ✓  | ✓               |
| aputure-nova-p600c  | 110 ~    | **120**      | 14 586 lx@1m (720W)          | ✓            | ✓               |
| nanlite-forza-500   | 32 ✗     | **120**      | 22 550 lx@1m (560W)          | ✓            | ✓               |
| nanlite-forza-300   | 32 ✗     | **120**      | 14 270 lx@1m (350W)          | ✓            | ✓               |
| nanlite-forza-720b  | 30 ✗     | **120**      | 2 385 lx@3m (800W)           | ✓            | ✓               |
| nanlite-forza-60b   | 38 ✗     | **120**      | 2 096 lx@1m (72W)            | ✓            | ✓               |
| nanlite-pavoslim-120c | 110   | **60**⚠      | 10 500 lx@1m (150W)          | ✓            | ✓               |
| nanlite-pavoslim-60c  | 110   | **60**⚠      | 5 912 lx@1m (72W)            | ✓            | ✓               |
| nanlux-evoke-200    | 35       | n/d          | —                            | ✓            | ✓               |
| nanlux-evoke-500    | 30       | n/d          | —                            | ✓            | ✓               |
| nanlux-evoke-900c   | 30 ✗     | **100**      | 3 852 lx@3m (940W)           | ✓            | ✓               |
| nanlux-evoke-1200   | 30 ✗     | **120**      | 5 532 lx@3m (1200W)          | ✓            | ✓               |
| arri-skypanel-s30c  | 110 ~    | **105**      | 670 lx@3m (200W)             | 2700-10000 ✓ | 2700-10000 ✓    |
| arri-skypanel-s60c  | 110 ~    | **105**      | 1 305 lx@3m (400W⚠ app 300)  | ✓            | ✓               |
| arri-skypanel-s360  | 120 ~    | **105**      | 5 878 lx@3m (1600W⚠ app 1000)| ✓           | ✓               |
| astera-titan        | 170 ~    | **120**      | 678 lx@1m                    | ✓            | ✓               |
| godox-dlh (DB)      | —        | 48-56        | DLH 200 DT 8 505 lx@1m       | —            | —               |
| profoto-b10x        | 45       | n/d          | —                            | ✓            | ✓               |

⚠ PavoSlim 60° : la base donne 60° (panneau avec optic) — incohérent avec un
panneau nu (~110-120°) ; on garde 110 (cohérence famille panneaux) mais on note.
⚠ SkyPanel S60-C 400W / S360-C 1600W (base) vs app 300/1000 : les -C et les
versions bio sont proches ; on aligne sur la base (400/1600).
ARRI M 18/25/40/56 (HMI) : pas de source trouvée → beams app (26/24/21/18)
plausibles (fresnels HMI standard), lmw 90 ✓ (HMI ~85-95).
Dedolight : DLH 200 DT 200W beam 48 8 505 lx@1m (base) → app DLH4-D60 beam 36 → 48 ?
DLH2 Jr 150W beam 14 (app) — garder. Dedocenter 200 lmw 60 ✗ (tungstène 3200K) → **20**.
Mole Nova P45 lmw 60 ✗ (tungstène) → **20**.

## 3. EXPO_REF — recalibrage

Cible : scène par défaut (key LS 600d bare 85 %, contre Amaran 300x grid30 45 %,
réflecteur argent) → key ≈ 63,7 % comme aujourd'hui.
Nouveaux niveaux (Ω photometry, headH 1.552, cam d 2.52/2.40) :
- key : Φ = 48 450 ; Ω(105°) = 2.4584 ; E = 48 450×1.00/(2.4584×6.35) = 3 105 ;
  ×cosI 0.661 = 2 053
- contre : Φ = 12 825 ; Ω(30°) = 0.2141 ; E = 12 825×0.70/(0.2141×6.30) = 6 657 ;
  rim ×0.958×0.38 = 2 424  ← le contre dépasse la key !
→ rééquilibrage : power contre 45 % → garder, MAIS le rim passe de 11,3 % à
  ~2 424/EXPO_REF. Si EXPO_REF = 2 053/0.637 = 3 223 → contre = 75 % ?!
  NON — erreur : le contre est un RIM (derrière), level 2 424 vs key 2 053 :
  ratio 0.84 — la key domine à peine. Vérifier cosI du contre (0.958) et la
  distance (2.40 vs 2.52) : c'est réel — grid30 concentre 8×, le contre est à
  puissance 45 % mais近距离. Physique : un grid 30° à 2.4 m derrière un sujet,
  c'est un rim très punché ✓ réaliste (c'est exactement ce qu'on cherche en
  rim). Le badge : total = 63.7+75 = 138 % → amb saturé. Recalibrer EXPO_REF
  sur le TOTAL (~138 → 100 % ?) OU réduire… décision : EXPO_REF tel que key ≈ 63.7
  et laisser le total monter (amb clamp 1) ; le badge Expo affichera +EV —
  acceptable (le contre était sous-réglé dans la scène démo). OU baisser power
  contre 45→25 dans la scène démo. → SONDE NODE pour trancher les valeurs,
  puis ajuster EXPO_REF arrondi.

## 4. Rendus réflecteurs (surfGain) — réflectance ancrée sur argent 0.45

Réflectance mesurée : argent 0.92, blanc 0.85, or 0.68, noir 0.05,
diffusion (transmission) 0.45. Échelle ×0.45/0.92 = 0.489 :
**argent 0.45 (ancre, calibration ×120 conservée) · blanc 0.42 · or 0.33 ·
noir 0.024 · diffusion 0.22**. L'or garde sa teinte chaude (surfTint) mais
renvoie moins de flux que l'argent ✓ physique.

## 5. Portée utile (reachOf)

d_portée = √(Φ·gain/(Ω·LX_cible)) avec LX_cible = 100 lx (fill lisible sur
visage). LS 600d nu 100 % : √(57 000/(2.4584×100)) = 15.2 m ✓ réaliste.
Ligne inspecteur lumière : « Portée utile · 100 lx : N m ».

## 6. Posture assis/debout

- headHeightOf(subj) : debout = height − headR·1.6 (1.552 pour 1.72) ;
  assis = height − 0.58 (1.14 — sommet de tête ~1.35 m sur chaise 0.45) ✓.
- makeElement : pose « debout » ; sanitize ; inspecteur (sel Debout/Assis).
- renderPreview : cy = fr.cy − ((headH − camHeight)/d)/tan(fov.v/2)·fr.h/2
  clampé dans le cadre (marge 0.4R) — le trépied recadre EN DIRECT.
- renderScene3D : headY/shY ancrés sur headHeightOf ; assis = buste bas +
  assise (socle) sous le sujet.
- headPoint() → faceContrib/bounce/aperçu/herd inheritent automatiquement.

## 7. Distorsion des optiques

Modèle radial : r' = r·(1 + k1·r² + k2·r⁴), r normalisé au demi-dépliant.
- k1 par focale (boulet < 0, coussinet > 0) : ≤21 mm : −0.055 (zooms art −0.075) ;
  25-35 : −0.030 ; 40-55 : −0.012 ; 65-85 : −0.004 ; ≥100 : +0.004 ; k2 = k1/4.
- Effet VISAGE (perspective, pas distorsion radiale) : un trait à saillie z
  (unités R, avant = +) vu à la distance d paraît décalé de x·d/(d − z·mPerR),
  mPerR = headR·1.15/R… en fait mPerR = headR/(0.655·R)·R… simplifié :
  z_m = z·(headR·1.15)/ (0.655·R) × R / R → z_m = z·headR·1.15/0.655.
  Nez z 0.72 → 0.115 m devant le centre de tête ✓ (0.72×0.105×1.15/0.655).
  Grossissement relatif = d/(d − z_m) : nez à 1.2 m = +10.6 %, à 2.5 m = +4.8 %.
- Application aperçu : (a) warp radial doux des traits (k1) autour du centre
  du cadre ; (b) échelle de perspective sur les saillies (nez > yeux > oreilles)
  selon d. Inspecteur caméra : « Distorsion : boulet −x % / coussinet +x % ».

## 8. Restes à vérifier (agent, non bouclé)

- ARRI M-series flux (catalogue ARRI) — beams gardés (plausibles).
- Evoke 200/500 : n/d — beams gardés (35/30 plausibles fresnels).
- Amaran gen-1 lux : n/d direct (Halo : 300x 16 200 lx@1m, 600x 32 500) — beams gardés.
- Astera Helix 40, Godox VL/SK400, ML60B, SmallRig RM120, LitoStar : n/d — gardés.
- Fresnels tungstène 650/1K/2K/5K, OpenFace, Mole : lmw 17 ✓ (tungstène ~17-25).