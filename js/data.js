/* ═══════════════════════════════════════════════════════════
   Light on set — data.js : catalogues
   · lumières (Arri, Aputure/Amaran, Nanlite/Nanlux, Astera,
     Godox, Dedolight, Profoto, Mole, tungstène)
   · modificateurs (dômes, grilles, softboxes, NSight, snoot…)
   · caméras (capteurs réels mm, montures optiques), objectifs
     par marque (ciné + photo), ratios, obturateurs, ISO
   · sujets (visages paramétrables), mobilier, matériel
   ═══════════════════════════════════════════════════════════ */
"use strict";

const DATA = (() => {

  /* ─────────── Lumières ───────────
     kind : fresnel | panel | tube | flash | tungsten
     lmw  : lm/W (efficacité)   beam : faisceau nu (°)
     size : [largeur, hauteur] m   color : full-color RVB
     triées par marque dans la palette (grp)                   */
  const LIGHTS = [
    // — ARRI —
    { id:"arri-m18",            brand:"ARRI",      name:"M 18 (HMI)",       kind:"fresnel",  watts:1800, lmw:90,  cct:[5600,5600], beam:26, size:[0.28,0.28] },
    { id:"arri-m25",            brand:"ARRI",      name:"M 25 (HMI)",       kind:"fresnel",  watts:2500, lmw:90,  cct:[5600,5600], beam:24, size:[0.30,0.30] },
    { id:"arri-m40",            brand:"ARRI",      name:"M 40 (HMI)",       kind:"fresnel",  watts:4000, lmw:90,  cct:[5600,5600], beam:21, size:[0.34,0.34] },
    { id:"arri-m56",            brand:"ARRI",      name:"M 56 (HMI)",       kind:"fresnel",  watts:5600, lmw:90,  cct:[5600,5600], beam:18, size:[0.38,0.38] },
    { id:"arri-maxima-12",      brand:"ARRI",      name:"Maxima 12 (HMI)",  kind:"fresnel",  watts:1200, lmw:90,  cct:[5600,5600], beam:20, size:[0.24,0.24] },
    { id:"arri-skypanel-s30c",  brand:"ARRI",      name:"SkyPanel S30-C",   kind:"panel",    watts:200,  lmw:85,  cct:[2700,10000], beam:105, size:[0.44,0.36], color:true },
    { id:"arri-skypanel-s60c",  brand:"ARRI",      name:"SkyPanel S60-C",   kind:"panel",    watts:400,  lmw:85,  cct:[2700,10000], beam:105, size:[0.62,0.52], color:true },
    { id:"arri-skypanel-s360",  brand:"ARRI",      name:"SkyPanel S360",    kind:"panel",    watts:1600, lmw:85,  cct:[2700,10000], beam:105, size:[1.15,0.92], color:true },
    { id:"arri-l10c",           brand:"ARRI",      name:"L10-C",            kind:"panel",    watts:100,  lmw:85,  cct:[2700,10000], beam:110, size:[0.30,0.30], color:true },
    { id:"arri-l3c",            brand:"ARRI",      name:"L3-C (tube LED)",  kind:"tube",     watts:200,  lmw:80,  cct:[2700,10000], beam:150, size:[0.60,0.05], color:true },
    // — Aputure / Amaran —
    { id:"aputure-ls-1200d-pro",brand:"Aputure",   name:"LS 1200d Pro",     kind:"fresnel",  watts:1200, lmw:95,  cct:[5600,5600], beam:65,  size:[0.25,0.25] },
    { id:"aputure-storm-1200x", brand:"Aputure",   name:"STORM 1200x",      kind:"fresnel",  watts:1200, lmw:105, cct:[2500,10000], beam:80, size:[0.24,0.24] },
    { id:"aputure-ls-600d",     brand:"Aputure",   name:"LS 600d",          kind:"fresnel",  watts:600,  lmw:95,  cct:[5600,5600], beam:105, size:[0.21,0.21] },
    { id:"aputure-ls-600x",     brand:"Aputure",   name:"LS 600x",          kind:"fresnel",  watts:600,  lmw:95,  cct:[2700,6500], beam:105, size:[0.20,0.20] },
    { id:"aputure-ls-300x",     brand:"Aputure",   name:"LS 300x",          kind:"fresnel",  watts:300,  lmw:95,  cct:[2700,6500], beam:55, size:[0.16,0.16] },
    { id:"aputure-ls-25",       brand:"Aputure",   name:"LS 25 (poche)",    kind:"fresnel",  watts:25,   lmw:90,  cct:[5600,5600], beam:35, size:[0.08,0.08] },
    { id:"aputure-amaran-600x", brand:"Aputure",   name:"Amaran 600x",      kind:"fresnel",  watts:600,  lmw:95,  cct:[2700,7500], beam:45, size:[0.18,0.18] },
    { id:"aputure-amaran-300x", brand:"Aputure",   name:"Amaran 300x",      kind:"fresnel",  watts:300,  lmw:95,  cct:[2700,7500], beam:50, size:[0.15,0.15] },
    { id:"aputure-amaran-200x", brand:"Aputure",   name:"Amaran 200x",      kind:"fresnel",  watts:200,  lmw:95,  cct:[2700,7500], beam:55, size:[0.13,0.13] },
    { id:"aputure-amaran-100x", brand:"Aputure",   name:"Amaran 100x",      kind:"fresnel",  watts:100,  lmw:95,  cct:[2700,7500], beam:58, size:[0.11,0.11] },
    { id:"aputure-amaran-200s", brand:"Aputure",   name:"Amaran 200s",      kind:"fresnel",  watts:200,  lmw:95,  cct:[5600,5600], beam:22, size:[0.13,0.13] },
    { id:"aputure-amaran-60d",  brand:"Aputure",   name:"Amaran COB 60d",   kind:"fresnel",  watts:65,   lmw:110, cct:[5600,5600], beam:108, size:[0.11,0.11] },
    { id:"aputure-amaran-60ds", brand:"Aputure",   name:"Amaran COB 60d S", kind:"fresnel",  watts:65,   lmw:111, cct:[5600,5600], beam:108, size:[0.10,0.10] },
    { id:"aputure-amaran-60xs", brand:"Aputure",   name:"Amaran COB 60x S", kind:"fresnel",  watts:65,   lmw:100, cct:[2700,7500], beam:108, size:[0.10,0.10] },
    { id:"aputure-amaran-p600c",brand:"Aputure",   name:"Amaran P600c",     kind:"fresnel",  watts:600,  lmw:90,  cct:[2700,7500], beam:43, size:[0.19,0.19], color:true },
    { id:"aputure-amaran-p300x",brand:"Aputure",   name:"Amaran P300x",     kind:"fresnel",  watts:300,  lmw:90,  cct:[2700,7500], beam:50, size:[0.16,0.16], color:true },
    { id:"aputure-amaran-p200x",brand:"Aputure",   name:"Amaran P200x",     kind:"fresnel",  watts:200,  lmw:90,  cct:[2700,7500], beam:55, size:[0.14,0.14], color:true },
    { id:"aputure-amaran-p60x", brand:"Aputure",   name:"Amaran P60x",      kind:"panel",    watts:60,   lmw:46,  cct:[2700,7500], beam:45,  size:[0.19,0.19] },
    { id:"aputure-amaran-p150x",brand:"Aputure",   name:"Amaran P150x",     kind:"panel",    watts:150,  lmw:46,  cct:[2700,7500], beam:45,  size:[0.24,0.24] },
    { id:"aputure-amaran-300c", brand:"Aputure",   name:"Amaran 300c",      kind:"fresnel",  watts:300,  lmw:65,  cct:[2700,7500], beam:90,  size:[0.17,0.17], color:true },
    { id:"aputure-nova-p600c",  brand:"Aputure",   name:"Nova P600c",       kind:"panel",    watts:600,  lmw:85,  cct:[2700,7500], beam:120, size:[0.61,0.92], color:true },
    { id:"aputure-nova-p300c",  brand:"Aputure",   name:"Nova P300c",       kind:"panel",    watts:300,  lmw:85,  cct:[2700,7500], beam:120, size:[0.47,0.62], color:true },
    { id:"aputure-f22c",        brand:"Aputure",   name:"F22c (tapis LED)", kind:"panel",    watts:250,  lmw:85,  cct:[2700,7500], beam:130, size:[0.61,0.61], color:true },
    { id:"aputure-mc",          brand:"Aputure",   name:"MC (NanoPanel)",   kind:"panel",    watts:36,   lmw:80,  cct:[2700,7500], beam:120, size:[0.15,0.15], color:true },
    /* — amaran 2026 (nuit 2026-12-20) —
       Ray : PINS POT COB full-color (moteur OmniColor), monture Bowens,
       réflecteur fourni 45° vendu à part (modificateur « réflecteur Ray »
       de it12) — faisceau nu 70°. Efficacité famille 64 lm/W vérifiée
       deux fois : Ray 360c 23 174 lm / 360 W = 64,4 ; Ray 120c 6 850 lx@1m
       × Ω(70°) = 7 780 lm / 120 W = 64,8 (sources Thomann FR + datasheet).
       Halo : MONOLIGHT bi-color 2700-6500 K, alim intégrée, Bowens métal,
       faisceau 85° (datasheet Halo 300x). Flux 300x : 16 200 lx@1m nu
       × Ω(85°) = 26 750 lm → 88 lm/W ; 100x mesuré 4 890 lx@1m → 81 lm/W
       (les petits modèles rendent moins bien : lmw dégradé 80→88).
       Ace 25c : petit panneau RGB 32 W (juillet 2025), specs constructeur
       partielles — lmw/faisceau estimés sur la famille panneau (MC, RM120).
       dims : Ray 360c 25,8×19,4×25,8 cm avec support (Thomann) ; Halo 300x
       22,0×14,1×16,5 cm avec bracket ; les autres modèles extrapolés. */
    { id:"amaran-ray-60c",      brand:"Aputure",   name:"Ray 60c (pinspot)",   kind:"fresnel", watts:60,  lmw:64, cct:[2300,10000], beam:70, size:[0.13,0.13], color:true },
    { id:"amaran-ray-120c",     brand:"Aputure",   name:"Ray 120c (pinspot)",  kind:"fresnel", watts:120, lmw:64, cct:[2300,10000], beam:70, size:[0.16,0.16], color:true },
    { id:"amaran-ray-360c",     brand:"Aputure",   name:"Ray 360c (pinspot)",  kind:"fresnel", watts:360, lmw:64, cct:[2300,10000], beam:70, size:[0.20,0.20], color:true },
    { id:"amaran-ray-660c",     brand:"Aputure",   name:"Ray 660c (pinspot)",  kind:"fresnel", watts:660, lmw:64, cct:[2300,10000], beam:70, size:[0.24,0.24], color:true },
    { id:"amaran-halo-60x",     brand:"Aputure",   name:"Halo 60x",            kind:"fresnel", watts:60,  lmw:80, cct:[2700,6500],  beam:85, size:[0.12,0.12] },
    { id:"amaran-halo-100x",    brand:"Aputure",   name:"Halo 100x",           kind:"fresnel", watts:100, lmw:81, cct:[2700,6500],  beam:85, size:[0.13,0.13] },
    { id:"amaran-halo-200x",    brand:"Aputure",   name:"Halo 200x",           kind:"fresnel", watts:200, lmw:84, cct:[2700,6500],  beam:85, size:[0.15,0.15] },
    { id:"amaran-halo-300x",    brand:"Aputure",   name:"Halo 300x",           kind:"fresnel", watts:300, lmw:88, cct:[2700,6500],  beam:85, size:[0.17,0.17] },
    { id:"amaran-halo-600x",    brand:"Aputure",   name:"Halo 600x",           kind:"fresnel", watts:600, lmw:88, cct:[2700,6500],  beam:85, size:[0.20,0.20] },
    { id:"amaran-ace-25c",      brand:"Aputure",   name:"Ace 25c (panneau)",   kind:"panel",   watts:32,  lmw:78, cct:[2700,7500],  beam:115, size:[0.17,0.17], color:true },
    /* — versions « d » (daylight 5600 K) des têtes déjà au catalogue :
       LS 300d = même tête que LS 300x ; Amaran 200d/300d = même famille
       que 200x/300x (COB Bowens, 2021). Faisceaux repris des cousins x. */
    { id:"aputure-ls-300d",     brand:"Aputure",   name:"LS 300d",          kind:"fresnel",  watts:300,  lmw:95,  cct:[5600,5600], beam:55,  size:[0.16,0.16] },
    { id:"aputure-amaran-200d", brand:"Aputure",   name:"Amaran 200d",      kind:"fresnel",  watts:200,  lmw:95,  cct:[5600,5600], beam:55,  size:[0.13,0.13] },
    { id:"aputure-amaran-300d", brand:"Aputure",   name:"Amaran 300d",      kind:"fresnel",  watts:300,  lmw:95,  cct:[5600,5600], beam:50,  size:[0.15,0.15] },
    // — Nanlite / Nanlux —
    { id:"nanlite-forza-500",   brand:"Nanlite",   name:"Forza 500 II",     kind:"fresnel",  watts:500,  lmw:92,  cct:[5600,5600], beam:120, size:[0.19,0.19] },
    { id:"nanlite-forza-720b",  brand:"Nanlite",   name:"Forza 720B",       kind:"fresnel",  watts:720,  lmw:92,  cct:[2700,7500], beam:120, size:[0.21,0.21] },
    { id:"nanlite-forza-300",   brand:"Nanlite",   name:"Forza 300 II",     kind:"fresnel",  watts:300,  lmw:92,  cct:[5600,5600], beam:120, size:[0.16,0.16] },
    { id:"nanlite-forza-60b",   brand:"Nanlite",   name:"Forza 60B",        kind:"fresnel",  watts:60,   lmw:92,  cct:[2700,7500], beam:120, size:[0.11,0.11] },
    { id:"nanlite-forza-600b2", brand:"Nanlite",   name:"Forza 600B II",    kind:"fresnel",  watts:600,  lmw:92,  cct:[2700,6500], beam:120, size:[0.22,0.22] },
    { id:"nanlite-pavoslim-120c",brand:"Nanlite",  name:"PavoSlim 120c",    kind:"panel",    watts:120,  lmw:80,  cct:[2700,7500], beam:110, size:[0.60,0.32], color:true },
    { id:"nanlite-pavoslim-60c", brand:"Nanlite",  name:"PavoSlim 60c",     kind:"panel",    watts:60,   lmw:80,  cct:[2700,7500], beam:110, size:[0.30,0.30], color:true },
    { id:"nanlite-pavotube-30c",brand:"Nanlite",   name:"PavoTube II 30c",  kind:"tube",     watts:30,   lmw:80,  cct:[2700,7500], beam:160, size:[0.55,0.05], color:true },
    { id:"nanlite-pavotube-60c",brand:"Nanlite",   name:"PavoTube II 60c",  kind:"tube",     watts:60,   lmw:80,  cct:[2700,7500], beam:160, size:[0.55,0.05], color:true },
    { id:"nanlite-fs-60b",      brand:"Nanlite",   name:"FS-60B",           kind:"fresnel",  watts:60,   lmw:90,  cct:[2700,6500], beam:40,  size:[0.11,0.11] },
    { id:"nanlite-fc-60b",      brand:"Nanlite",   name:"FC-60B",           kind:"fresnel",  watts:78,   lmw:90,  cct:[2700,6500], beam:120, size:[0.12,0.12] },
    { id:"nanlux-evoke-200",    brand:"Nanlux",    name:"Evoke 200",        kind:"fresnel",  watts:200,  lmw:95,  cct:[5600,5600], beam:35, size:[0.14,0.14] },
    { id:"nanlux-evoke-500",    brand:"Nanlux",    name:"Evoke 500",        kind:"fresnel",  watts:500,  lmw:95,  cct:[2700,7500], beam:30, size:[0.18,0.18] },
    { id:"nanlux-evoke-900c",   brand:"Nanlux",    name:"Evoke 900C",       kind:"fresnel",  watts:900,  lmw:95,  cct:[2700,7500], beam:100, size:[0.22,0.22], color:true },
    { id:"nanlux-evoke-1200",   brand:"Nanlux",    name:"Evoke 1200",       kind:"fresnel",  watts:1200, lmw:95,  cct:[2700,7500], beam:120, size:[0.24,0.24] },
    { id:"nanlux-evoke-2400b",  brand:"Nanlux",    name:"Evoke 2400B",      kind:"fresnel",  watts:2400, lmw:90,  cct:[2700,6500], beam:45,  size:[0.28,0.28] },
    // — Astera —
    { id:"astera-titan",        brand:"Astera",    name:"Titan Tube",       kind:"tube",     watts:20,   lmw:80,  cct:[2700,7500], beam:120, size:[0.50,0.05], color:true },
    { id:"astera-titan-2",      brand:"Astera",    name:"Titan Tube 2",     kind:"tube",     watts:40,   lmw:80,  cct:[2700,7500], beam:120, size:[0.50,0.05], color:true },
    { id:"astera-helix-40",     brand:"Astera",    name:"Helix 40",         kind:"panel",    watts:40,   lmw:80,  cct:[2700,7500], beam:115, size:[0.22,0.22], color:true },
    // — Godox —
    { id:"godox-vl300",         brand:"Godox",     name:"VL300",            kind:"fresnel",  watts:300,  lmw:90,  cct:[5600,5600], beam:40, size:[0.17,0.17] },
    { id:"godox-vl150",         brand:"Godox",     name:"VL150",            kind:"fresnel",  watts:150,  lmw:90,  cct:[5600,5600], beam:45, size:[0.15,0.15] },
    { id:"godox-sk400ii",       brand:"Godox",     name:"SK400 II (strip)", kind:"fresnel",  watts:400,  lmw:85,  cct:[5600,5600], beam:35, size:[0.16,0.60] },
    { id:"godox-kp300b",        brand:"Godox",     name:"KP300B",           kind:"fresnel",  watts:300,  lmw:85,  cct:[2700,6500], beam:40,  size:[0.17,0.17] },
    // — Petites LED portables (façon SmallRig RM120) —
    { id:"smallrig-rm120",      brand:"SmallRig",  name:"RM120 (tube RGB)", kind:"tube",     watts:15,   lmw:80,  cct:[2500,8500], beam:165, size:[0.13,0.04], color:true },
    { id:"godox-ml60b",         brand:"Godox",     name:"ML60B II",         kind:"fresnel",  watts:60,   lmw:90,  cct:[2700,6500], beam:45,  size:[0.10,0.10] },
    { id:"aputure-amaran-100d", brand:"Aputure",   name:"Amaran 100d",      kind:"fresnel",  watts:100,  lmw:95,  cct:[5600,5600], beam:44,  size:[0.11,0.11] },
    { id:"nanlite-litostar-5",  brand:"Nanlite",   name:"LitoStar 5",       kind:"panel",    watts:5,    lmw:75,  cct:[2700,7500], beam:150, size:[0.06,0.06], color:true },
    // — Dedolight / tungstène —
    /* it11 : zoom = optic à tube zoomable — seul cas où le faisceau se
       règle sur le luminaire lui-même (DLH4 : super-spot 4,5° → flood 48°,
       source revendeur Dedolight). Sans zoom : faisceau figé par le modèle
       ou le modificateur équipé (bol, snoot, grille…). */
    { id:"dedolight-dlh4",      brand:"Dedolight", name:"DLH4-D60",         kind:"tungsten", watts:200,  lmw:17,  cct:[3200,3200], beam:36,  zoom:[4.5,48], size:[0.11,0.11] },
    { id:"dedolight-dlh2",      brand:"Dedolight", name:"DLH2 Jr",          kind:"tungsten", watts:150,  lmw:17,  cct:[3200,3200], beam:14,  size:[0.10,0.10] },
    { id:"dedolight-dedocenter",brand:"Dedolight", name:"Dedocenter 200",   kind:"fresnel",  watts:200,  lmw:20,  cct:[3200,3200], beam:20, size:[0.13,0.13] },
    { id:"fresnel-650",         brand:"Tungstène", name:"Fresnel 650 Jr",   kind:"tungsten", watts:650,  lmw:17,  cct:[3200,3200], beam:27, size:[0.19,0.19] },
    { id:"fresnel-1k",          brand:"Tungstène", name:"Fresnel 1K",       kind:"tungsten", watts:1000, lmw:17,  cct:[3200,3200], beam:25, size:[0.22,0.22] },
    { id:"fresnel-2k",          brand:"Tungstène", name:"Fresnel 2K",       kind:"tungsten", watts:2000, lmw:17,  cct:[3200,3200], beam:19, size:[0.26,0.26] },
    { id:"fresnel-5k",          brand:"Tungstène", name:"Fresnel 5K",       kind:"tungsten", watts:5000, lmw:17,  cct:[3200,3200], beam:12, size:[0.34,0.34] },
    { id:"openface-650",        brand:"Tungstène", name:"Open Face 650",    kind:"tungsten", watts:650,  lmw:17,  cct:[3200,3200], beam:33, size:[0.16,0.16] },
    { id:"openface-1k",         brand:"Tungstène", name:"Open Face 1K",     kind:"tungsten", watts:1000, lmw:17,  cct:[3200,3200], beam:30, size:[0.19,0.19] },
    { id:"openface-2k",         brand:"Tungstène", name:"Open Face 2K",     kind:"tungsten", watts:2000, lmw:17,  cct:[3200,3200], beam:20, size:[0.24,0.24] },
    { id:"mole-mini-250",       brand:"Mole",      name:"Mini 250 Jr",      kind:"fresnel",  watts:250,  lmw:17,  cct:[3200,3200], beam:30, size:[0.13,0.13] },
    { id:"mole-baby",           brand:"Mole",      name:"Baby 10 Junior",   kind:"fresnel",  watts:1000, lmw:17,  cct:[3200,3200], beam:28, size:[0.20,0.20] },
    { id:"mole-nova",           brand:"Mole",      name:"Nova P45",         kind:"panel",    watts:750,  lmw:20,  cct:[3200,3200], beam:45, size:[0.32,0.32] },
    // — Flash —
    { id:"profoto-b10x",        brand:"Profoto",   name:"B10X",             kind:"flash",    watts:500,  lmw:70,  cct:[5500,5500], beam:45, size:[0.16,0.16] },
    { id:"profoto-b1x",         brand:"Profoto",   name:"B1X",              kind:"flash",    watts:500,  lmw:70,  cct:[5500,5500], beam:45, size:[0.17,0.17] },
    { id:"profoto-d2",          brand:"Profoto",   name:"D2 (éclair)",      kind:"flash",    watts:2000, lmw:70,  cct:[5500,5500], beam:28, size:[0.24,0.24] },
    // — Extérieur —
    /* §5.2 (2026-12-20) : soleil parallèle — azimut + hauteur au lieu de
       rot/tilt, SANS loi inverse du carré (E constante), ombres en
       projection parallèle. 100 % ≈ 123 % de référence : on règle 15-30 %. */
    { id:"soleil",              brand:"Extérieur", name:"Soleil (parallèle)",kind:"sun",     watts:250,  lmw:100, cct:[5500,5500], beam:180, size:[0.53,0.53], sun:true },
  /* — Redo Blushtools (P3) : catalogue blush — 195 lumières ajoutées (générateur tools/_blush2los.js, dédup 27) — */
    { id:"aputure-ls-1200x", brand:"Aputure", name:"LS 1200x", kind:"fresnel", watts:1200 , lmw:90, cct:[5600,5600], beam:45  , size:[0.24,0.24] },
    { id:"aputure-ls-600c-pro", brand:"Aputure", name:"LS 600c Pro", kind:"fresnel", watts:600  , lmw:90, cct:[2700,7500], beam:45  , size:[0.2,0.2], color:true },
    { id:"aputure-storm-80c", brand:"Aputure", name:"Storm 80c", kind:"fresnel", watts:80   , lmw:90, cct:[2700,7500], beam:30  , size:[0.12,0.12], color:true },
    { id:"aputure-storm-400x", brand:"Aputure", name:"Storm 400x", kind:"fresnel", watts:400  , lmw:90, cct:[5600,5600], beam:35  , size:[0.2,0.2] },
    { id:"aputure-storm-700x", brand:"Aputure", name:"Storm 700x", kind:"fresnel", watts:700  , lmw:90, cct:[5600,5600], beam:35  , size:[0.24,0.24] },
    { id:"aputure-storm-1000c", brand:"Aputure", name:"Storm 1000c", kind:"fresnel", watts:1000 , lmw:90, cct:[2700,7500], beam:45  , size:[0.24,0.24], color:true },
    { id:"aputure-storm-xt52", brand:"Aputure", name:"Storm XT52", kind:"fresnel", watts:5200 , lmw:90, cct:[5600,5600], beam:50  , size:[0.4,0.4] },
    { id:"aputure-electro-storm-xt26", brand:"Aputure", name:"Electro Storm XT26", kind:"fresnel", watts:2600 , lmw:90, cct:[5600,5600], beam:50  , size:[0.34,0.34] },
    { id:"aputure-electro-storm-cs15", brand:"Aputure", name:"Electro Storm CS15", kind:"fresnel", watts:1500 , lmw:90, cct:[5600,5600], beam:50  , size:[0.28,0.28] },
    { id:"aputure-ls-600c-pro-ii", brand:"Aputure", name:"LS 600c Pro II", kind:"fresnel", watts:600  , lmw:90, cct:[2700,7500], beam:45  , size:[0.2,0.2], color:true },
    { id:"aputure-ls-60d", brand:"Aputure", name:"LS 60d", kind:"fresnel", watts:60   , lmw:90, cct:[5600,5600], beam:30  , size:[0.12,0.12] },
    { id:"aputure-ls-60x", brand:"Aputure", name:"LS 60x", kind:"fresnel", watts:60   , lmw:90, cct:[5600,5600], beam:30  , size:[0.12,0.12] },
    { id:"aputure-nova-ii-2x1", brand:"Aputure", name:"Nova II 2x1", kind:"panel", watts:600  , lmw:82, cct:[2700,7500], beam:35  , size:[0.62,0.32], color:true },
    { id:"aputure-nova-ii-1x1", brand:"Aputure", name:"Nova II 1x1", kind:"panel", watts:300  , lmw:82, cct:[2700,7500], beam:35  , size:[0.32,0.32], color:true },
    { id:"aputure-nova-9-2x1", brand:"Aputure", name:"Nova 9° 2x1", kind:"panel", watts:600  , lmw:82, cct:[5600,5600], beam:9   , size:[0.62,0.32] },
    { id:"aputure-infinibar-pb6", brand:"Aputure", name:"INFINIBAR PB6", kind:"tube", watts:24   , lmw:80, cct:[2700,7500], beam:120 , size:[0.9,0.05], color:true },
    { id:"aputure-infinibar-pb12", brand:"Aputure", name:"INFINIBAR PB12", kind:"tube", watts:48   , lmw:80, cct:[2700,7500], beam:120 , size:[0.9,0.05], color:true },
    { id:"aputure-infinimat-8x8", brand:"Aputure", name:"INFINIMAT 8x8", kind:"panel", watts:800  , lmw:82, cct:[2700,7500], beam:110 , size:[0.9,0.9], color:true },
    { id:"aputure-infinimat-20x20", brand:"Aputure", name:"INFINIMAT 20x20", kind:"panel", watts:2000 , lmw:82, cct:[2700,7500], beam:110 , size:[0.9,0.9], color:true },
    { id:"aputure-accent-b7c", brand:"Aputure", name:"Accent B7c", kind:"fresnel", watts:12   , lmw:80, cct:[2700,7500], beam:170 , size:[0.12,0.12], color:true },
    { id:"amaran-100d-s", brand:"amaran", name:"100d S", kind:"fresnel", watts:100  , lmw:90, cct:[5600,5600], beam:17  , size:[0.12,0.12] },
    { id:"amaran-100x-s", brand:"amaran", name:"100x S", kind:"fresnel", watts:100  , lmw:90, cct:[5600,5600], beam:18  , size:[0.12,0.12] },
    { id:"amaran-200d-s", brand:"amaran", name:"200d S", kind:"fresnel", watts:200  , lmw:90, cct:[5600,5600], beam:26  , size:[0.16,0.16] },
    { id:"amaran-200x-s", brand:"amaran", name:"200x S", kind:"fresnel", watts:200  , lmw:90, cct:[5600,5600], beam:26  , size:[0.16,0.16] },
    { id:"amaran-150c", brand:"amaran", name:"150c", kind:"fresnel", watts:150  , lmw:90, cct:[2700,7500], beam:63  , size:[0.16,0.16], color:true },
    { id:"amaran-f21c", brand:"amaran", name:"F21c", kind:"panel", watts:210  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"amaran-f21x", brand:"amaran", name:"F21x", kind:"panel", watts:210  , lmw:82, cct:[5600,5600], beam:120 , size:[0.4,0.4] },
    { id:"amaran-f22x", brand:"amaran", name:"F22x", kind:"panel", watts:220  , lmw:82, cct:[5600,5600], beam:120 , size:[0.4,0.4] },
    { id:"amaran-t2c", brand:"amaran", name:"T2c", kind:"tube", watts:30   , lmw:80, cct:[2700,7500], beam:140 , size:[0.9,0.05], color:true },
    { id:"amaran-t4c", brand:"amaran", name:"T4c", kind:"tube", watts:60   , lmw:80, cct:[2700,7500], beam:140 , size:[0.9,0.05], color:true },
    { id:"amaran-pt2c", brand:"amaran", name:"PT2c", kind:"tube", watts:30   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"amaran-pt4c", brand:"amaran", name:"PT4c", kind:"tube", watts:60   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"amaran-p60c", brand:"amaran", name:"P60c", kind:"panel", watts:60   , lmw:82, cct:[2700,7500], beam:45  , size:[0.4,0.4], color:true },
    { id:"arri-650-plus", brand:"ARRI", name:"650 Plus", kind:"fresnel", watts:650  , lmw:17, cct:[3200,3200], beam:40  , size:[0.24,0.24] },
    { id:"arri-300-plus", brand:"ARRI", name:"300 Plus", kind:"fresnel", watts:300  , lmw:17, cct:[3200,3200], beam:35  , size:[0.16,0.16] },
    { id:"arri-skypanel-s120-c", brand:"ARRI", name:"SkyPanel S120-C", kind:"panel", watts:800  , lmw:82, cct:[2700,7500], beam:105 , size:[0.9,0.62], color:true },
    { id:"arri-skypanel-x21", brand:"ARRI", name:"SkyPanel X21", kind:"panel", watts:100  , lmw:82, cct:[2700,7500], beam:11  , size:[0.4,0.4], color:true },
    { id:"arri-skypanel-x22", brand:"ARRI", name:"SkyPanel X22", kind:"panel", watts:100  , lmw:82, cct:[2700,7500], beam:11  , size:[0.4,0.4], color:true },
    { id:"arri-skypanel-x23", brand:"ARRI", name:"SkyPanel X23", kind:"panel", watts:100  , lmw:82, cct:[2700,7500], beam:11  , size:[0.4,0.4], color:true },
    { id:"arri-orbiter", brand:"ARRI", name:"Orbiter", kind:"fresnel", watts:80   , lmw:90, cct:[2700,7500], beam:30  , size:[0.12,0.12], color:true },
    { id:"arri-l7-c", brand:"ARRI", name:"L7-C", kind:"fresnel", watts:70   , lmw:90, cct:[2700,7500], beam:32  , size:[0.12,0.12], color:true },
    { id:"arri-m8", brand:"ARRI", name:"M8", kind:"fresnel", watts:8000 , lmw:90, cct:[5600,5600], beam:38  , size:[0.4,0.4] },
    { id:"arri-m90", brand:"ARRI", name:"M90", kind:"fresnel", watts:90000, lmw:90, cct:[5600,5600], beam:32  , size:[0.4,0.4] },
    { id:"arri-arrimax-18-12", brand:"ARRI", name:"ARRIMAX 18/12", kind:"fresnel", watts:18000, lmw:90, cct:[5600,5600], beam:32  , size:[0.4,0.4] },
    { id:"arri-d12", brand:"ARRI", name:"D12 (HMI)", kind:"fresnel", watts:1200 , lmw:90, cct:[5600,5600], beam:29  , size:[0.24,0.24] },
    { id:"arri-d25", brand:"ARRI", name:"D25 (HMI)", kind:"fresnel", watts:2500 , lmw:90, cct:[5600,5600], beam:32  , size:[0.28,0.28] },
    { id:"arri-arrisun-40-25", brand:"ARRI", name:"ARRISUN 40/25", kind:"fresnel", watts:40000, lmw:90, cct:[5600,5600], beam:29  , size:[0.4,0.4] },
    { id:"arri-150-fresnel", brand:"ARRI", name:"150 Fresnel", kind:"fresnel", watts:150  , lmw:17, cct:[3200,3200], beam:29  , size:[0.16,0.16] },
    { id:"arri-t1-1k", brand:"ARRI", name:"T1 1K", kind:"fresnel", watts:1000 , lmw:17, cct:[3200,3200], beam:32  , size:[0.24,0.24] },
    { id:"arri-t2-2k", brand:"ARRI", name:"T2 2K", kind:"fresnel", watts:2000 , lmw:17, cct:[3200,3200], beam:36  , size:[0.28,0.28] },
    { id:"arri-t5-5k", brand:"ARRI", name:"T5 5K", kind:"fresnel", watts:5000 , lmw:17, cct:[3200,3200], beam:34  , size:[0.34,0.34] },
    { id:"arri-t12-12k", brand:"ARRI", name:"T12 12K", kind:"fresnel", watts:12000, lmw:17, cct:[3200,3200], beam:34  , size:[0.4,0.4] },
    { id:"arri-t24-24k", brand:"ARRI", name:"T24 24K", kind:"fresnel", watts:24000, lmw:17, cct:[3200,3200], beam:34  , size:[0.4,0.4] },
    { id:"astera-helios-tube-2", brand:"Astera", name:"Helios Tube 2'", kind:"tube", watts:12   , lmw:80, cct:[2700,7500], beam:160 , size:[0.6,0.05], color:true },
    { id:"astera-nyx-bulb", brand:"Astera", name:"NYX Bulb", kind:"fresnel", watts:12   , lmw:80, cct:[2700,7500], beam:170 , size:[0.12,0.12], color:true },
    { id:"creamsource-vortex4", brand:"Creamsource", name:"Vortex4", kind:"panel", watts:400  , lmw:90, cct:[2700,7500], beam:20  , size:[0.62,0.52], color:true },
    { id:"creamsource-vortex8", brand:"Creamsource", name:"Vortex8", kind:"panel", watts:800  , lmw:90, cct:[2700,7500], beam:20  , size:[0.9,0.62], color:true },
    { id:"creamsource-vortex24", brand:"Creamsource", name:"Vortex24", kind:"panel", watts:2400 , lmw:90, cct:[2700,7500], beam:20  , size:[1.15,0.92], color:true },
    { id:"creamsource-micro-colour", brand:"Creamsource", name:"Micro Colour", kind:"panel", watts:100  , lmw:82, cct:[2700,7500], beam:20  , size:[0.4,0.4], color:true },
    { id:"k5600-joker2-400", brand:"K5600", name:"Joker2 400", kind:"fresnel", watts:400  , lmw:90, cct:[5600,5600], beam:29  , size:[0.2,0.2] },
    { id:"k5600-joker2-800", brand:"K5600", name:"Joker2 800", kind:"fresnel", watts:800  , lmw:90, cct:[5600,5600], beam:26  , size:[0.24,0.24] },
    { id:"k5600-joker2-1600", brand:"K5600", name:"Joker2 1600", kind:"fresnel", watts:1600 , lmw:90, cct:[5600,5600], beam:24  , size:[0.28,0.28] },
    { id:"knowled-mg1200bi", brand:"KNOWLED", name:"MG1200Bi", kind:"fresnel", watts:1200 , lmw:90, cct:[5600,5600], beam:45  , size:[0.24,0.24] },
    { id:"knowled-mg1200r", brand:"KNOWLED", name:"MG1200R", kind:"fresnel", watts:1200 , lmw:90, cct:[2700,7500], beam:45  , size:[0.24,0.24], color:true },
    { id:"knowled-mg2400bi", brand:"KNOWLED", name:"MG2400Bi", kind:"fresnel", watts:2400 , lmw:90, cct:[5600,5600], beam:45  , size:[0.28,0.28] },
    { id:"knowled-mg2400r", brand:"KNOWLED", name:"MG2400R", kind:"fresnel", watts:2400 , lmw:90, cct:[2700,7500], beam:45  , size:[0.28,0.28], color:true },
    { id:"knowled-mg4k", brand:"KNOWLED", name:"MG4K", kind:"fresnel", watts:4000 , lmw:90, cct:[5600,5600], beam:30  , size:[0.34,0.34] },
    { id:"knowled-mg4kr", brand:"KNOWLED", name:"MG4KR", kind:"fresnel", watts:4000 , lmw:90, cct:[2700,7500], beam:20  , size:[0.34,0.34], color:true },
    { id:"knowled-mg6k", brand:"KNOWLED", name:"MG6K", kind:"fresnel", watts:6000 , lmw:90, cct:[5600,5600], beam:30  , size:[0.4,0.4] },
    { id:"knowled-m1000r", brand:"KNOWLED", name:"M1000R", kind:"fresnel", watts:1000 , lmw:90, cct:[2700,7500], beam:30  , size:[0.24,0.24], color:true },
    { id:"knowled-m600bi-pro", brand:"KNOWLED", name:"M600Bi Pro", kind:"fresnel", watts:600  , lmw:90, cct:[5600,5600], beam:30  , size:[0.2,0.2] },
    { id:"knowled-m600r", brand:"KNOWLED", name:"M600R", kind:"fresnel", watts:600  , lmw:90, cct:[2700,7500], beam:45  , size:[0.2,0.2], color:true },
    { id:"knowled-m300r", brand:"KNOWLED", name:"M300R", kind:"fresnel", watts:300  , lmw:90, cct:[2700,7500], beam:30  , size:[0.16,0.16], color:true },
    { id:"knowled-ms60bi", brand:"KNOWLED", name:"MS60Bi", kind:"fresnel", watts:60   , lmw:90, cct:[5600,5600], beam:28  , size:[0.12,0.12] },
    { id:"knowled-ms60r", brand:"KNOWLED", name:"MS60R", kind:"fresnel", watts:60   , lmw:90, cct:[2700,7500], beam:28  , size:[0.12,0.12], color:true },
    { id:"knowled-p1200r-hard-pro", brand:"KNOWLED", name:"P1200R Hard Pro", kind:"panel", watts:1200 , lmw:82, cct:[2700,7500], beam:60  , size:[0.4,0.4], color:true },
    { id:"knowled-p1200r-hard", brand:"KNOWLED", name:"P1200R Hard", kind:"panel", watts:1200 , lmw:82, cct:[2700,7500], beam:60  , size:[0.4,0.4], color:true },
    { id:"knowled-p600r-hard-pro", brand:"KNOWLED", name:"P600R Hard Pro", kind:"panel", watts:600  , lmw:82, cct:[2700,7500], beam:60  , size:[0.4,0.4], color:true },
    { id:"knowled-p600r-hard", brand:"KNOWLED", name:"P600R Hard", kind:"panel", watts:600  , lmw:82, cct:[2700,7500], beam:60  , size:[0.4,0.4], color:true },
    { id:"knowled-p600bi-hard", brand:"KNOWLED", name:"P600Bi Hard", kind:"panel", watts:600  , lmw:82, cct:[5600,5600], beam:60  , size:[0.4,0.4] },
    { id:"knowled-p600r", brand:"KNOWLED", name:"P600R", kind:"panel", watts:600  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"knowled-p300r", brand:"KNOWLED", name:"P300R", kind:"panel", watts:300  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"knowled-f100r", brand:"KNOWLED", name:"F100R", kind:"panel", watts:100  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"knowled-f200r", brand:"KNOWLED", name:"F200R", kind:"panel", watts:200  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"knowled-f200sr", brand:"KNOWLED", name:"F200SR", kind:"panel", watts:200  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"knowled-f400r", brand:"KNOWLED", name:"F400R", kind:"panel", watts:400  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"knowled-f800r", brand:"KNOWLED", name:"F800R", kind:"panel", watts:800  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"knowled-am800r", brand:"KNOWLED", name:"AM800R", kind:"panel", watts:800  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"knowled-am1600r-4x8", brand:"KNOWLED", name:"AM1600R 4x8", kind:"panel", watts:1600 , lmw:82, cct:[2700,7500], beam:120 , size:[1.15,0.92], color:true },
    { id:"knowled-am1600r-8x8", brand:"KNOWLED", name:"AM1600R 8x8", kind:"panel", watts:1600 , lmw:82, cct:[2700,7500], beam:120 , size:[0.9,0.9], color:true },
    { id:"knowled-tp2r", brand:"KNOWLED", name:"TP2R", kind:"tube", watts:10   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"knowled-tp4r", brand:"KNOWLED", name:"TP4R", kind:"tube", watts:20   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"knowled-tp8r", brand:"KNOWLED", name:"TP8R", kind:"tube", watts:40   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"knowled-c5r", brand:"KNOWLED", name:"C5R", kind:"panel", watts:8    , lmw:82, cct:[2700,7500], beam:100 , size:[0.4,0.4], color:true },
    { id:"litegear-litemat-spectrum-1", brand:"LiteGear", name:"LiteMat Spectrum 1", kind:"panel", watts:45   , lmw:82, cct:[2700,7500], beam:50  , size:[0.4,0.4], color:true },
    { id:"litegear-litemat-spectrum-2", brand:"LiteGear", name:"LiteMat Spectrum 2", kind:"panel", watts:90   , lmw:82, cct:[2700,7500], beam:56  , size:[0.44,0.36], color:true },
    { id:"litegear-litemat-spectrum-2l", brand:"LiteGear", name:"LiteMat Spectrum 2L", kind:"panel", watts:90   , lmw:82, cct:[2700,7500], beam:55  , size:[0.44,0.36], color:true },
    { id:"litegear-litemat-spectrum-4", brand:"LiteGear", name:"LiteMat Spectrum 4", kind:"panel", watts:180  , lmw:82, cct:[2700,7500], beam:53  , size:[0.62,0.52], color:true },
    { id:"litegear-litemat-spectrum-8", brand:"LiteGear", name:"LiteMat Spectrum 8", kind:"panel", watts:360  , lmw:82, cct:[2700,7500], beam:53  , size:[0.9,0.62], color:true },
    { id:"nanlux-evoke-600c", brand:"Nanlux", name:"Evoke 600c", kind:"fresnel", watts:600  , lmw:90, cct:[2700,7500], beam:45  , size:[0.2,0.2], color:true },
    { id:"nanlux-evoke-150c", brand:"Nanlux", name:"Evoke 150c", kind:"fresnel", watts:150  , lmw:90, cct:[2700,7500], beam:45  , size:[0.16,0.16], color:true },
    { id:"nanlux-evoke-5000b", brand:"Nanlux", name:"Evoke 5000B", kind:"fresnel", watts:5000 , lmw:90, cct:[5600,5600], beam:45  , size:[0.34,0.34] },
    { id:"nanlux-matrix-2500b", brand:"Nanlux", name:"Matrix 2500B", kind:"fresnel", watts:2500 , lmw:90, cct:[5600,5600], beam:30  , size:[0.28,0.28] },
    { id:"nanlux-matrix-2500c", brand:"Nanlux", name:"Matrix 2500C", kind:"fresnel", watts:2500 , lmw:90, cct:[2700,7500], beam:30  , size:[0.28,0.28], color:true },
    { id:"nanlite-forza-60c", brand:"Nanlite", name:"Forza 60C", kind:"fresnel", watts:60   , lmw:90, cct:[2700,7500], beam:45  , size:[0.12,0.12], color:true },
    { id:"nanlite-fc-120c", brand:"Nanlite", name:"FC-120C", kind:"fresnel", watts:120  , lmw:90, cct:[2700,7500], beam:45  , size:[0.16,0.16], color:true },
    { id:"nanlite-fc-500b", brand:"Nanlite", name:"FC-500B", kind:"fresnel", watts:500  , lmw:90, cct:[5600,5600], beam:45  , size:[0.2,0.2] },
    { id:"nanlite-fc-500c", brand:"Nanlite", name:"FC-500C", kind:"fresnel", watts:500  , lmw:90, cct:[2700,7500], beam:55  , size:[0.2,0.2], color:true },
    { id:"nanlite-fs-300b", brand:"Nanlite", name:"FS-300B", kind:"fresnel", watts:300  , lmw:90, cct:[5600,5600], beam:55  , size:[0.16,0.16] },
    { id:"nanlite-pavoslim-240c", brand:"Nanlite", name:"PavoSlim 240C", kind:"panel", watts:240  , lmw:82, cct:[2700,7500], beam:60  , size:[0.4,0.4], color:true },
    { id:"nanlite-alien-150c", brand:"Nanlite", name:"Alien 150C", kind:"panel", watts:150  , lmw:82, cct:[2700,7500], beam:60  , size:[0.4,0.4], color:true },
    { id:"nanlite-alien-300c", brand:"Nanlite", name:"Alien 300C", kind:"panel", watts:300  , lmw:82, cct:[2700,7500], beam:60  , size:[0.4,0.4], color:true },
    { id:"nanlite-litolite-5c", brand:"Nanlite", name:"LitoLite 5C", kind:"panel", watts:8    , lmw:82, cct:[2700,7500], beam:45  , size:[0.4,0.4], color:true },
    { id:"nanlite-pavotube-ii-6c", brand:"Nanlite", name:"PavoTube II 6C", kind:"tube", watts:6    , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"nanlite-pavotube-ii-15c", brand:"Nanlite", name:"PavoTube II 15C", kind:"tube", watts:15   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"nanlite-pavotube-ii-15xr", brand:"Nanlite", name:"PavoTube II 15XR", kind:"tube", watts:15   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"nanlite-pavotube-ii-30x", brand:"Nanlite", name:"PavoTube II 30X", kind:"tube", watts:30   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"nanlite-pavotube-ii-60xr", brand:"Nanlite", name:"PavoTube II 60XR", kind:"tube", watts:60   , lmw:80, cct:[2700,7500], beam:160 , size:[0.9,0.05], color:true },
    { id:"litepanels-gemini-2x1", brand:"Litepanels", name:"Gemini 2x1", kind:"panel", watts:120  , lmw:82, cct:[2700,7500], beam:95  , size:[0.62,0.32], color:true },
    { id:"litepanels-astra-6x-bi-color", brand:"Litepanels", name:"Astra 6X Bi-Color", kind:"panel", watts:150  , lmw:82, cct:[5600,5600], beam:46  , size:[0.4,0.4] },
    { id:"quasar-rainbow-2-4ft", brand:"Quasar", name:"Rainbow 2 4ft", kind:"tube", watts:24   , lmw:80, cct:[2700,7500], beam:160 , size:[1.2,0.05], color:true },
    { id:"quasar-double-rainbow-4ft", brand:"Quasar", name:"Double Rainbow 4ft", kind:"tube", watts:24   , lmw:80, cct:[2700,7500], beam:160 , size:[1.2,0.05], color:true },
    { id:"etc-source-four", brand:"ETC", name:"Source Four", kind:"fresnel", watts:750  , lmw:17, cct:[3200,3200], beam:26  , size:[0.24,0.24] },
    { id:"kino-flo-4bank-4ft", brand:"Kino Flo", name:"4Bank 4ft", kind:"panel", watts:120  , lmw:82, cct:[5600,5600], beam:120 , size:[0.4,0.4] },
    { id:"kino-flo-4bank-2ft", brand:"Kino Flo", name:"4Bank 2ft", kind:"panel", watts:60   , lmw:82, cct:[5600,5600], beam:120 , size:[0.4,0.4] },
    { id:"kino-flo-diva-lite-401", brand:"Kino Flo", name:"Diva-Lite 401", kind:"panel", watts:120  , lmw:82, cct:[5600,5600], beam:120 , size:[0.4,0.4] },
    { id:"kino-flo-celeb-250", brand:"Kino Flo", name:"Celeb 250", kind:"panel", watts:250  , lmw:82, cct:[2700,7500], beam:120 , size:[0.4,0.4], color:true },
    { id:"kino-flo-freestyle-31", brand:"Kino Flo", name:"FreeStyle 31", kind:"panel", watts:31   , lmw:82, cct:[2700,7500], beam:160 , size:[0.4,0.4], color:true },
    { id:"mole-richardson-tweenie-ii-650", brand:"Mole-Richardson", name:"Tweenie II 650", kind:"fresnel", watts:650  , lmw:17, cct:[3200,3200], beam:35  , size:[0.24,0.24] },
    { id:"mole-richardson-baby-1k", brand:"Mole-Richardson", name:"Baby 1K", kind:"fresnel", watts:1000 , lmw:17, cct:[3200,3200], beam:30  , size:[0.24,0.24] },
    { id:"mole-richardson-junior-2k", brand:"Mole-Richardson", name:"Junior 2K", kind:"fresnel", watts:2000 , lmw:17, cct:[3200,3200], beam:30  , size:[0.28,0.28] },
    { id:"mole-richardson-maxi-brute-9-light", brand:"Mole-Richardson", name:"Maxi-Brute 9-Light", kind:"fresnel", watts:9000 , lmw:17, cct:[3200,3200], beam:21  , size:[0.4,0.4] },
    { id:"de-sisti-f4-7-d", brand:"De Sisti", name:"F4.7 D", kind:"fresnel", watts:289  , lmw:90, cct:[5600,5600], beam:28  , size:[0.16,0.16] },
    { id:"de-sisti-f4-7-t", brand:"De Sisti", name:"F4.7 T", kind:"fresnel", watts:289  , lmw:90, cct:[3200,3200], beam:28  , size:[0.16,0.16] },
    { id:"de-sisti-f4-7-vw", brand:"De Sisti", name:"F4.7 VW", kind:"fresnel", watts:289  , lmw:90, cct:[5600,5600], beam:35  , size:[0.16,0.16] },
    { id:"de-sisti-f4-7-vw-c", brand:"De Sisti", name:"F4.7 VW+C", kind:"fresnel", watts:289  , lmw:90, cct:[2700,7500], beam:34  , size:[0.16,0.16], color:true },
    { id:"de-sisti-f6-d", brand:"De Sisti", name:"F6 D", kind:"fresnel", watts:360  , lmw:90, cct:[5600,5600], beam:36  , size:[0.2,0.2] },
    { id:"de-sisti-f6-t", brand:"De Sisti", name:"F6 T", kind:"fresnel", watts:360  , lmw:90, cct:[3200,3200], beam:36  , size:[0.2,0.2] },
    { id:"de-sisti-f6-vw", brand:"De Sisti", name:"F6 VW", kind:"fresnel", watts:360  , lmw:90, cct:[5600,5600], beam:36  , size:[0.2,0.2] },
    { id:"de-sisti-f7-d", brand:"De Sisti", name:"F7 D", kind:"fresnel", watts:415  , lmw:90, cct:[5600,5600], beam:33  , size:[0.2,0.2] },
    { id:"de-sisti-f7-t", brand:"De Sisti", name:"F7 T", kind:"fresnel", watts:415  , lmw:90, cct:[3200,3200], beam:33  , size:[0.2,0.2] },
    { id:"de-sisti-f7-vw", brand:"De Sisti", name:"F7 VW", kind:"fresnel", watts:415  , lmw:90, cct:[5600,5600], beam:37  , size:[0.2,0.2] },
    { id:"de-sisti-f7-vw-c", brand:"De Sisti", name:"F7 VW+C", kind:"fresnel", watts:415  , lmw:90, cct:[2700,7500], beam:44  , size:[0.2,0.2], color:true },
    { id:"de-sisti-f10-d", brand:"De Sisti", name:"F10 D", kind:"fresnel", watts:580  , lmw:90, cct:[5600,5600], beam:34  , size:[0.2,0.2] },
    { id:"de-sisti-f10-t", brand:"De Sisti", name:"F10 T", kind:"fresnel", watts:580  , lmw:90, cct:[3200,3200], beam:34  , size:[0.2,0.2] },
    { id:"de-sisti-f10-vw", brand:"De Sisti", name:"F10 VW", kind:"fresnel", watts:580  , lmw:90, cct:[5600,5600], beam:32  , size:[0.2,0.2] },
    { id:"de-sisti-f10-vw-c", brand:"De Sisti", name:"F10 VW+C", kind:"fresnel", watts:580  , lmw:90, cct:[2700,7500], beam:37  , size:[0.2,0.2], color:true },
    { id:"de-sisti-f10-hp-d", brand:"De Sisti", name:"F10 HP D", kind:"fresnel", watts:812  , lmw:90, cct:[5600,5600], beam:34  , size:[0.24,0.24] },
    { id:"de-sisti-f10-hp-t", brand:"De Sisti", name:"F10 HP T", kind:"fresnel", watts:812  , lmw:90, cct:[3200,3200], beam:34  , size:[0.24,0.24] },
    { id:"de-sisti-f10-hp-vw", brand:"De Sisti", name:"F10 HP VW", kind:"fresnel", watts:812  , lmw:90, cct:[5600,5600], beam:34  , size:[0.24,0.24] },
    { id:"de-sisti-f10-shp-d", brand:"De Sisti", name:"F10 SHP D", kind:"fresnel", watts:928  , lmw:90, cct:[5600,5600], beam:47  , size:[0.24,0.24] },
    { id:"de-sisti-f10-shp-t", brand:"De Sisti", name:"F10 SHP T", kind:"fresnel", watts:928  , lmw:90, cct:[3200,3200], beam:47  , size:[0.24,0.24] },
    { id:"de-sisti-f10-shp-vw", brand:"De Sisti", name:"F10 SHP VW", kind:"fresnel", watts:928  , lmw:90, cct:[5600,5600], beam:47  , size:[0.24,0.24] },
    { id:"de-sisti-f14-hp-d", brand:"De Sisti", name:"F14 HP D", kind:"fresnel", watts:1120 , lmw:90, cct:[5600,5600], beam:32  , size:[0.24,0.24] },
    { id:"de-sisti-f14-hp-t", brand:"De Sisti", name:"F14 HP T", kind:"fresnel", watts:1120 , lmw:90, cct:[3200,3200], beam:32  , size:[0.24,0.24] },
    { id:"de-sisti-f14-hp-vw", brand:"De Sisti", name:"F14 HP VW", kind:"fresnel", watts:1120 , lmw:90, cct:[5600,5600], beam:36  , size:[0.24,0.24] },
    { id:"de-sisti-f20-d", brand:"De Sisti", name:"F20 D", kind:"fresnel", watts:1130 , lmw:90, cct:[5600,5600], beam:37  , size:[0.24,0.24] },
    { id:"de-sisti-f20-t", brand:"De Sisti", name:"F20 T", kind:"fresnel", watts:1130 , lmw:90, cct:[3200,3200], beam:37  , size:[0.24,0.24] },
    { id:"de-sisti-f6-lite-d", brand:"De Sisti", name:"F6 Lite D", kind:"fresnel", watts:180  , lmw:90, cct:[5600,5600], beam:30  , size:[0.16,0.16] },
    { id:"de-sisti-f6-lite-t", brand:"De Sisti", name:"F6 Lite T", kind:"fresnel", watts:180  , lmw:90, cct:[3200,3200], beam:30  , size:[0.16,0.16] },
    { id:"de-sisti-f6-lite-vw", brand:"De Sisti", name:"F6 Lite VW", kind:"fresnel", watts:180  , lmw:90, cct:[5600,5600], beam:36  , size:[0.16,0.16] },
    { id:"de-sisti-softled-1-d", brand:"De Sisti", name:"SoftLED 1 D", kind:"panel", watts:90   , lmw:82, cct:[5600,5600], beam:76  , size:[0.4,0.4] },
    { id:"de-sisti-softled-1-t", brand:"De Sisti", name:"SoftLED 1 T", kind:"panel", watts:90   , lmw:82, cct:[3200,3200], beam:76  , size:[0.4,0.4] },
    { id:"de-sisti-softled-1-vw", brand:"De Sisti", name:"SoftLED 1 VW", kind:"panel", watts:90   , lmw:82, cct:[5600,5600], beam:76  , size:[0.4,0.4] },
    { id:"de-sisti-softled-1xl-d", brand:"De Sisti", name:"SoftLED 1XL D", kind:"panel", watts:135  , lmw:82, cct:[5600,5600], beam:79  , size:[0.4,0.4] },
    { id:"de-sisti-softled-1xl-t", brand:"De Sisti", name:"SoftLED 1XL T", kind:"panel", watts:135  , lmw:82, cct:[3200,3200], beam:79  , size:[0.4,0.4] },
    { id:"de-sisti-softled-1xl-vw", brand:"De Sisti", name:"SoftLED 1XL VW", kind:"panel", watts:135  , lmw:82, cct:[5600,5600], beam:79  , size:[0.4,0.4] },
    { id:"de-sisti-softled-2-d", brand:"De Sisti", name:"SoftLED 2 D", kind:"panel", watts:180  , lmw:82, cct:[5600,5600], beam:77  , size:[0.44,0.36] },
    { id:"de-sisti-softled-2-t", brand:"De Sisti", name:"SoftLED 2 T", kind:"panel", watts:180  , lmw:82, cct:[3200,3200], beam:77  , size:[0.44,0.36] },
    { id:"de-sisti-softled-2-vw", brand:"De Sisti", name:"SoftLED 2 VW", kind:"panel", watts:180  , lmw:82, cct:[5600,5600], beam:77  , size:[0.44,0.36] },
    { id:"de-sisti-softled-2-vw-c", brand:"De Sisti", name:"SoftLED 2 VW+C", kind:"panel", watts:180  , lmw:82, cct:[2700,7500], beam:77  , size:[0.44,0.36], color:true },
    { id:"de-sisti-softled-2xl-d", brand:"De Sisti", name:"SoftLED 2XL D", kind:"panel", watts:270  , lmw:82, cct:[5600,5600], beam:80  , size:[0.44,0.36] },
    { id:"de-sisti-softled-2xl-t", brand:"De Sisti", name:"SoftLED 2XL T", kind:"panel", watts:270  , lmw:82, cct:[3200,3200], beam:80  , size:[0.44,0.36] },
    { id:"de-sisti-softled-2xl-vw", brand:"De Sisti", name:"SoftLED 2XL VW", kind:"panel", watts:270  , lmw:82, cct:[5600,5600], beam:80  , size:[0.44,0.36] },
    { id:"de-sisti-softled-2xl-vw-c", brand:"De Sisti", name:"SoftLED 2XL VW+C", kind:"panel", watts:270  , lmw:82, cct:[2700,7500], beam:78  , size:[0.44,0.36], color:true },
    { id:"de-sisti-softled-4-d", brand:"De Sisti", name:"SoftLED 4 D", kind:"panel", watts:360  , lmw:82, cct:[5600,5600], beam:79  , size:[0.62,0.52] },
    { id:"de-sisti-softled-4-t", brand:"De Sisti", name:"SoftLED 4 T", kind:"panel", watts:360  , lmw:82, cct:[3200,3200], beam:79  , size:[0.62,0.52] },
    { id:"de-sisti-softled-4-vw", brand:"De Sisti", name:"SoftLED 4 VW", kind:"panel", watts:360  , lmw:82, cct:[5600,5600], beam:79  , size:[0.62,0.52] },
    { id:"de-sisti-softled-4-vw-c", brand:"De Sisti", name:"SoftLED 4 VW+C", kind:"panel", watts:360  , lmw:82, cct:[2700,7500], beam:80  , size:[0.62,0.52], color:true },
    { id:"de-sisti-softled-8-d", brand:"De Sisti", name:"SoftLED 8 D", kind:"panel", watts:720  , lmw:82, cct:[5600,5600], beam:82  , size:[0.9,0.62] },
    { id:"de-sisti-softled-8-t", brand:"De Sisti", name:"SoftLED 8 T", kind:"panel", watts:720  , lmw:82, cct:[3200,3200], beam:82  , size:[0.9,0.62] },
    { id:"de-sisti-softled-8-vw", brand:"De Sisti", name:"SoftLED 8 VW", kind:"panel", watts:720  , lmw:82, cct:[5600,5600], beam:82  , size:[0.9,0.62] },
    { id:"de-sisti-softled-8-vw-c", brand:"De Sisti", name:"SoftLED 8 VW+C", kind:"panel", watts:720  , lmw:82, cct:[2700,7500], beam:80  , size:[0.9,0.62], color:true },
    { id:"de-sisti-softled-8xl-d", brand:"De Sisti", name:"SoftLED 8XL D", kind:"panel", watts:1080 , lmw:82, cct:[5600,5600], beam:87  , size:[0.9,0.62] },
    { id:"de-sisti-softled-8xl-t", brand:"De Sisti", name:"SoftLED 8XL T", kind:"panel", watts:1080 , lmw:82, cct:[3200,3200], beam:87  , size:[0.9,0.62] },
    { id:"de-sisti-softled-8xl-vw", brand:"De Sisti", name:"SoftLED 8XL VW", kind:"panel", watts:1080 , lmw:82, cct:[5600,5600], beam:87  , size:[0.9,0.62] },
    { id:"de-sisti-softled-8xl-vw-c", brand:"De Sisti", name:"SoftLED 8XL VW+C", kind:"panel", watts:1080 , lmw:82, cct:[2700,7500], beam:86  , size:[0.9,0.62], color:true },
    { id:"de-sisti-softled-1-lite-vw-rgb", brand:"De Sisti", name:"SoftLED 1 Lite VW+RGB", kind:"panel", watts:90   , lmw:82, cct:[2700,7500], beam:100 , size:[0.4,0.4], color:true },
    { id:"de-sisti-softled-2-lite-d", brand:"De Sisti", name:"SoftLED 2 Lite D", kind:"panel", watts:180  , lmw:82, cct:[5600,5600], beam:100 , size:[0.44,0.36] },
    { id:"de-sisti-softled-2-lite-t", brand:"De Sisti", name:"SoftLED 2 Lite T", kind:"panel", watts:180  , lmw:82, cct:[3200,3200], beam:100 , size:[0.44,0.36] },
    { id:"de-sisti-softled-2-lite-vw", brand:"De Sisti", name:"SoftLED 2 Lite VW", kind:"panel", watts:180  , lmw:82, cct:[5600,5600], beam:100 , size:[0.44,0.36] },
    { id:"practicals-lamp", brand:"Practicals", name:"Lamp", kind:"fresnel", watts:60   , lmw:80, cct:[2700,2700], beam:170 , size:[0.12,0.12] },
    { id:"practicals-60w-bulb", brand:"Practicals", name:"60W Bulb", kind:"fresnel", watts:60   , lmw:80, cct:[2700,2700], beam:170 , size:[0.12,0.12] },
    { id:"practicals-china-ball", brand:"Practicals", name:"China Ball", kind:"fresnel", watts:200  , lmw:80, cct:[3000,3000], beam:170 , size:[0.12,0.12] },
    { id:"practicals-candle", brand:"Practicals", name:"Candle", kind:"fresnel", watts:5    , lmw:80, cct:[1900,1900], beam:170 , size:[0.12,0.12] },
  ];

  /* Libellés de famille (palette + inspecteur) */
  const KIND_FR = { fresnel:"Fresnel / point", panel:"Panneau LED", tube:"Tube LED", flash:"Flash", tungsten:"Tungstène", sun:"Soleil (extérieur)" };

  /* ─────────── Modificateurs ───────────
     spread : faisceau (°) — 0 = celui du modèle
     gain   : RÉTENTION DE FLUX seule (l'optique ne crée que des
              pertes) — la concentration angulaire est portée par
              Ω = 2π(1−cos(spread/2)) dans Lighting.intensityAt :
              E = Φ·gain·cone/(Ω·d²). Avant it8, « gain » faisait
              aussi office de facteur de punch et surestimait les
              diffuseurs (lanterne 0,60 « punché » alors que le
              dôme 330° n'a rien concentré).
     size   : taille apparente (m)                            */
  const MODIFIERS = [
    { id:"bare",     name:"Nu",                    spread:0,   gain:1.00, size:0.15, kinds:["fresnel","panel","tube","flash","tungsten","sun"] },
    { id:"barndoor", name:"Battons (barndoor)",    spread:0,   gain:0.92, size:0.30, kinds:["fresnel","panel","flash","tungsten"], narrow:0.75 },
    { id:"refl60",   name:"Réflecteur 60°",        spread:60,  gain:0.95, size:0.22, kinds:["fresnel","flash","tungsten"] },
    { id:"snoot",    name:"Snoot / entonnoir",     spread:12,  gain:0.35, size:0.12, kinds:["fresnel","flash","tungsten"] },
    { id:"grid10",   name:"Grille 10°",            spread:10,  gain:0.50, size:0.24, kinds:["fresnel","panel","flash"] },
    { id:"grid20",   name:"Grille 20°",            spread:20,  gain:0.60, size:0.25, kinds:["fresnel","panel","flash"] },
    { id:"grid30",   name:"Grille 30°",            spread:30,  gain:0.70, size:0.26, kinds:["fresnel","panel","flash"] },
    { id:"grid40",   name:"Grille 40°",            spread:40,  gain:0.80, size:0.27, kinds:["fresnel","panel","flash"] },
    { id:"box60",    name:"Softbox 60×60",         spread:85,  gain:0.85, size:0.55, kinds:["fresnel","flash","tungsten"] },
    { id:"box90",    name:"Softbox 90×90",         spread:105, gain:0.80, size:0.80, kinds:["fresnel","flash","tungsten"] },
    { id:"box120",   name:"Softbox 120×120",       spread:115, gain:0.78, size:1.10, kinds:["fresnel","flash","tungsten"] },
    { id:"box150",   name:"Softbox 150×150",       spread:120, gain:0.75, size:1.35, kinds:["fresnel","flash","tungsten"] },
    { id:"strip",    name:"Strip 30×120",          spread:70,  gain:0.85, size:0.90, kinds:["fresnel","flash","tungsten"] },
    { id:"nsight",   name:"NSight 30×120 (strip)", spread:65,  gain:0.85, size:0.90, kinds:["fresnel","flash","tungsten"] },
    { id:"beauty",   name:"Beauty dish",           spread:50,  gain:0.75, size:0.45, kinds:["fresnel","flash","tungsten"] },
    { id:"dome45",   name:"Dôme 45°",              spread:45,  gain:0.95, size:0.25, kinds:["fresnel","flash","tungsten"] },
    { id:"dome90",   name:"Dôme 90°",              spread:90,  gain:0.95, size:0.30, kinds:["fresnel","flash","tungsten"] },
    { id:"dome120",  name:"Dôme 120°",             spread:120, gain:0.95, size:0.32, kinds:["fresnel","flash","tungsten"] },
    { id:"dome",     name:"Dôme 330°",             spread:330, gain:0.90, size:0.32, kinds:["fresnel","panel","flash"] },
    { id:"dome-se",  name:"Light Dome SE 165°",    spread:165, gain:0.90, size:0.34, kinds:["fresnel","panel"] },
    /* Famille amaran/Aputure Bowens (it11→it12) : Octa Dome 30/60/90/120 —
       octogonaux one-snap, tissu de diffusion 1,5 stop + panneau interne
       + grille (fiches constructeur help.amarancreators.com, décembre
       2026). Le capot dôme élargit le faisceau (~150°), la double
       diffusion emporte ~1,8 IL : gain 0,45. Profondeurs constructeur :
       30 (Ø 30 — pied), 60 (60×60×39), 90 (90×90×44,5), 120 (120×120×51). */
    { id:"octa-dome-30", name:"Octa Dome 30",      spread:150, gain:0.45, size:0.30, kinds:["fresnel","flash","tungsten"] },
    { id:"octa-dome-60", name:"Octa Dome 60",      spread:150, gain:0.45, size:0.60, kinds:["fresnel","flash","tungsten"] },
    { id:"octa-dome-90", name:"Octa Dome 90",      spread:150, gain:0.45, size:0.90, kinds:["fresnel","flash","tungsten"] },
    { id:"octa-dome-120",name:"Octa Dome 120",     spread:150, gain:0.45, size:1.20, kinds:["fresnel","flash","tungsten"] },
    /* Light Dome 60/90 : paraboliques 16 côtés Bowens (60,5×60,5×40 et
       92,5×92,5×59) — diffusion 1,5 stop + baffle + grille ; paroi
       parabolique plus profonde que l'octa : faisceau plus directionnel
       (~125-130°), même perte de double diffusion. */
    { id:"light-dome-60", name:"Light Dome 60",    spread:125, gain:0.45, size:0.60, kinds:["fresnel","flash","tungsten"] },
    { id:"light-dome-90", name:"Light Dome 90",    spread:130, gain:0.45, size:0.92, kinds:["fresnel","flash","tungsten"] },
    /* Light Box 45×45 / 60×90 / 30×120 : rectangulaires one-snap Bowens
       (profondeurs 34,5 / 43 / 41 cm) — toile de diffusion avant + grille
       (grille optionnelle, non portée ici) : perte ~0,2 IL, faisceau type
       softbox / strip selon le format. */
    { id:"light-box-45",  name:"Light Box 45×45",  spread:85,  gain:0.85, size:0.45, kinds:["fresnel","flash","tungsten"] },
    { id:"light-box-6090",name:"Light Box 60×90",  spread:90,  gain:0.85, size:0.75, kinds:["fresnel","flash","tungsten"] },
    { id:"light-box-30120",name:"Light Box 30×120",spread:70,  gain:0.85, size:0.90, kinds:["fresnel","flash","tungsten"] },
    /* Lantern 65/90 : sphères réfléchissantes Velcro Bowens — diffusion
       quasi totale (~340°), perte minime ~0,07 IL. */
    { id:"lantern-65", name:"Lanterne 65",         spread:340, gain:0.95, size:0.65, kinds:["fresnel","flash","tungsten"] },
    { id:"lantern-90", name:"Lanterne 90",         spread:340, gain:0.95, size:0.90, kinds:["fresnel","flash","tungsten"] },
    /* Light Dome Mini SE : octabox compacte Bowens (diffusion Ø 44,5) pour
       amaran 150c/300c — double membrane comme l'octa, faisceau ~150°. */
    { id:"light-dome-mini-se", name:"Light Dome Mini SE", spread:150, gain:0.45, size:0.45, kinds:["fresnel","flash","tungsten"] },
    /* Optiques Bowens (it12) — pour têtes pointues (catalogue : LS/Forza/
       amaran COB ; les lumières amaran 2026 Ray/Halo ne sont pas encore
       listées) :
       · Spotlight SE : bracket Bowens ≤ 300 W, lentilles 19° OU 36° (une
         seule par kit), shutters 4 feuillets internes, porte-gobos M ;
       · Fresnel / Mini Fresnel : lentille verre (Ø 24,5 / 12 cm) zoomable
         15–45° / 15–30° (mod.zoom), battons 4 feuillets, boost constructeur
         ×7-9 (concentration portée par Ω) ;
       · Réflecteur / Mini Réflecteur : paraboles facettées 45° / 25°.
       Perte verre ~5 % : gain 0,95 (spotlight SE 0,85 : shutters + porte-gobos). */
    { id:"spotlight-se-19", name:"Spotlight SE 19°", spread:19, gain:0.85, size:0.20, kinds:["fresnel","flash","tungsten"] },
    { id:"spotlight-se-36", name:"Spotlight SE 36°", spread:36, gain:0.85, size:0.20, kinds:["fresnel","flash","tungsten"] },
    { id:"fresnel-ray", name:"Fresnel 15–45°", spread:30, gain:0.95, size:0.245, zoom:[15,45], kinds:["fresnel","flash","tungsten"] },
    { id:"mini-fresnel-ray", name:"Mini Fresnel 15–30°", spread:22, gain:0.95, size:0.12, zoom:[15,30], kinds:["fresnel","flash","tungsten"] },
    { id:"reflector-ray", name:"Réflecteur 45°", spread:45, gain:0.95, size:0.24, kinds:["fresnel","flash","tungsten"] },
    { id:"mini-reflector-ray", name:"Mini Réflecteur 25°", spread:25, gain:0.95, size:0.145, kinds:["fresnel","flash","tungsten"] },
    { id:"lantern",  name:"Lanterne 360°",         spread:340, gain:0.95, size:0.45, kinds:["fresnel","panel","flash"] },
    { id:"umbrella", name:"Parapluie argenté",     spread:115, gain:0.85, size:1.00, kinds:["fresnel","flash","tungsten"] },
    { id:"umbrella-w",name:"Parapluie blanc",      spread:115, gain:0.75, size:1.00, kinds:["fresnel","flash","tungsten"] },
    { id:"silk",     name:"Soie / voile",          spread:0,   gain:0.55, size:1.20, kinds:["fresnel","panel","tube","flash","tungsten"], diffusion:true },
  ];

  /* ─────────── Gélatines ─────────── */
  const GELS = [
    { id:"none", name:"Sans filtre",   rgb:[1,1,1],        trans:1.00 },
    { id:"cto2", name:"CTO ½",         rgb:[1,.890,.796],  trans:0.90 },
    { id:"cto",  name:"CTO plein",     rgb:[1,.767,.546],  trans:0.80 },
    { id:"ctb2", name:"CTB ½",         rgb:[.687,.797,1],  trans:0.89 },
    { id:"ctb",  name:"CTB plein",     rgb:[.546,.712,1],  trans:0.77 },
    { id:"mint", name:"Menthe",        rgb:[.72,1,.86],    trans:0.80 },
    { id:"plusx",name:"Plus-X",        rgb:[.82,.95,.86],  trans:0.87 },
    { id:"green",name:"Vert plein",    rgb:[.42,1,.55],    trans:0.55 },
    { id:"red",  name:"Rouge plein",   rgb:[1,.16,.12],    trans:0.30 },
    { id:"blue", name:"Bleu plein",    rgb:[.22,.38,1],    trans:0.28 },
    { id:"dred", name:"Deep Red",      rgb:[.72,.06,.10],  trans:0.16 },
    { id:"216",  name:"Soie 216 (diffusion)", rgb:[1,1,1], trans:0.62 },
  ];

  /* ─────────── Caméras ───────────
     sensor : [largeur, hauteur] mm (capteur réel)
     lensMount : monture optique (LPL, PL, EF, E, RF, L, MFT, DL, Z, X)
     crop : facteur de recadrage vs plein format 36×24 mm       */
  /* Caméras — watts = conso corps typique (2026-12-20, item 12 : batteries V-lock caméra) */
  const CAMERAS = [
    { id:"alexa-35",      brand:"ARRI",       name:"Alexa 35",          sub:"S35 · ALEV 3 · 4,6 K Open Gate", sensor:[28.25,24.27], lens:45, lensName:"45 mm f/1.8",  watts:55, height:1.35, lensMount:"LPL", mounts:["tripode","slider","dolly","steadicam"] },
    { id:"alexa-mini-lf", brand:"ARRI",       name:"Alexa Mini LF",     sub:"Large Format · 4,5 K",           sensor:[36.70,25.54], lens:40, lensName:"40 mm f/2",    watts:45, height:1.30, lensMount:"LPL", mounts:["tripode","slider","dolly","steadicam"] },
    { id:"alexa-mini",    brand:"ARRI",       name:"Alexa Mini",        sub:"S35 · AW3 · 2,8 K",              sensor:[28.25,18.92], lens:35, lensName:"35 mm f/1.4",  watts:30, height:1.30, lensMount:"PL",  mounts:["tripode","slider","dolly","steadicam"] },
    { id:"arri-amira",    brand:"ARRI",       name:"Amira",             sub:"S35 · X-OCN · plateau",          sensor:[28.25,18.92], lens:35, lensName:"35 mm f/1.4",  watts:40, height:1.35, lensMount:"LPL", mounts:["tripode","slider","dolly","epaule"] },
    { id:"sony-fx6",      brand:"Sony",       name:"FX6",               sub:"Plein format · 4 K",             sensor:[35.90,24.00], lens:35, lensName:"35 mm f/1.4",  watts:13, height:1.40, lensMount:"E",   mounts:["tripode","slider","gimbal","epaule"] },
    { id:"sony-fx3",      brand:"Sony",       name:"FX3",               sub:"Plein format · cinéma compact",  sensor:[35.90,24.00], lens:24, lensName:"24 mm f/1.4",  watts:10, height:1.40, lensMount:"E",   mounts:["tripode","gimbal","epaule","main"] },
    { id:"sony-a1",       brand:"Sony",       name:"α1",                sub:"Plein format · 33 Mpx empilée",  sensor:[35.90,23.90], lens:35, lensName:"35 mm f/1.4",  watts:8, height:1.50, lensMount:"E",   mounts:["tripode","gimbal","epaule","main"] },
    { id:"sony-a7s3",     brand:"Sony",       name:"α7S III",           sub:"Plein format · vidéo",           sensor:[35.60,23.70], lens:24, lensName:"24 mm f/1.4",  watts:8, height:1.50, lensMount:"E",   mounts:["tripode","gimbal","main"] },
    /* — lot nuit 2026-12-20 : capteurs réels (mm), montures connues.
       APS-C Sony/Canon/Fuji = 23,5×15,6 ou 22,3×14,9 selon constructeur ;
       plein format ≈ 35,9×23,9 (Sony/Canon/Nikon) ou 35,6×23,8 (Panasonic) ;
       MFT 17,3×13,0. Amira = même aire ALEV III que l'Alexa Mini. */
    { id:"sony-fx30",     brand:"Sony",       name:"FX30",              sub:"S35 · cinéma compact",           sensor:[23.50,15.60], lens:24, lensName:"24 mm f/1.4",  watts:9, height:1.35, lensMount:"E",   mounts:["tripode","gimbal","epaule","main"] },
    { id:"sony-a7iv",     brand:"Sony",       name:"α7 IV",             sub:"Plein format · hybride",         sensor:[35.70,23.80], lens:35, lensName:"35 mm f/1.8",  watts:8, height:1.50, lensMount:"E",   mounts:["tripode","gimbal","main"] },
    { id:"sony-a6700",    brand:"Sony",       name:"α6700",             sub:"APS-C · hybride",                sensor:[23.50,15.60], lens:24, lensName:"24 mm f/1.4",  watts:7, height:1.45, lensMount:"E",   mounts:["tripode","gimbal","main"] },
    { id:"sony-zve1",     brand:"Sony",       name:"ZV-E1",             sub:"Plein format · vlog cinéma",     sensor:[35.70,23.80], lens:24, lensName:"24 mm f/1.4",  watts:7, height:1.45, lensMount:"E",   mounts:["gimbal","epaule","main"] },
    { id:"sony-fx9",      brand:"Sony",       name:"FX9",               sub:"Plein format · 6 K cinéma",      sensor:[35.90,24.00], lens:35, lensName:"35 mm f/1.4",  watts:24, height:1.40, lensMount:"E",   mounts:["tripode","slider","epaule"] },
    { id:"canon-r5c",     brand:"Canon",      name:"EOS R5 C",          sub:"Plein format · 8 K RAW",         sensor:[36.00,24.00], lens:35, lensName:"35 mm f/1.8",  watts:12, height:1.50, lensMount:"RF",  mounts:["tripode","gimbal","epaule","main"] },
    { id:"canon-r6m2",    brand:"Canon",      name:"EOS R6 Mark II",    sub:"Plein format · hybride",         sensor:[36.00,24.00], lens:35, lensName:"35 mm f/1.8",  watts:10, height:1.50, lensMount:"RF",  mounts:["tripode","gimbal","main"] },
    { id:"canon-r8",      brand:"Canon",      name:"EOS R8",            sub:"Plein format · compact",         sensor:[36.00,24.00], lens:35, lensName:"35 mm f/1.8",  watts:9, height:1.45, lensMount:"RF",  mounts:["tripode","gimbal","main"] },
    { id:"canon-r",       brand:"Canon",      name:"EOS R",             sub:"Plein format · hybride",         sensor:[36.00,24.00], lens:35, lensName:"35 mm f/1.8",  watts:9, height:1.50, lensMount:"RF",  mounts:["tripode","gimbal","main"] },
    { id:"canon-r7",      brand:"Canon",      name:"EOS R7",            sub:"APS-C · hybride",                sensor:[22.30,14.90], lens:24, lensName:"24 mm f/1.4",  watts:9, height:1.45, lensMount:"RF",  mounts:["tripode","gimbal","main"] },
    { id:"canon-c70",     brand:"Canon",      name:"C70",               sub:"S35 · cinéma compact",           sensor:[26.90,15.10], lens:35, lensName:"35 mm f/1.4",  watts:14, height:1.35, lensMount:"EF",  mounts:["tripode","slider","dolly"] },
    { id:"canon-c300m3",  brand:"Canon",      name:"C300 Mark III",     sub:"S35 · cinéma",                   sensor:[26.10,14.60], lens:50, lensName:"50 mm f/1.4",  watts:20, height:1.35, lensMount:"PL",  mounts:["tripode","slider","dolly","epaule"] },
    { id:"red-vraptor",   brand:"RED",        name:"V-RAPTOR 8K VV",    sub:"Grand format · 8 K",             sensor:[40.96,21.60], lens:50, lensName:"50 mm f/1.4",  watts:75, height:1.35, lensMount:"PL",  mounts:["tripode","slider","dolly","steadicam"] },
    { id:"red-komodo",    brand:"RED",        name:"Komodo 6K",         sub:"S35 · cinéma compact",           sensor:[27.03,14.24], lens:32, lensName:"32 mm f/1.4",  watts:28, height:1.40, lensMount:"EF",  mounts:["tripode","slider","steadicam"] },
    { id:"bmm-pocket-6k", brand:"Blackmagic", name:"Pocket 6K Pro",     sub:"S35 · compact",                  sensor:[23.10,12.99], lens:24, lensName:"24 mm f/1.4",  watts:12, height:1.45, lensMount:"EF",  mounts:["tripode","gimbal","steadicam"] },
    { id:"bmm-ursa-46k",  brand:"Blackmagic", name:"URSA Mini Pro 4,6 K",sub:"S35 · ENG",                    sensor:[21.12,11.88], lens:24, lensName:"24 mm f/1.4",  watts:25, height:1.40, lensMount:"EF",  mounts:["tripode","epaule","main"] },
    { id:"pana-s5ii",     brand:"Panasonic",  name:"S5II",              sub:"Plein format · hybride",         sensor:[35.60,23.80], lens:35, lensName:"35 mm f/1.8",  watts:10, height:1.50, lensMount:"L",   mounts:["tripode","gimbal","main"] },
    { id:"pana-s5iix",    brand:"Panasonic",  name:"S5IIX",             sub:"Plein format · RAW externe",     sensor:[35.60,23.80], lens:35, lensName:"35 mm f/1.8",  watts:11, height:1.50, lensMount:"L",   mounts:["tripode","gimbal","main"] },
    { id:"pana-gh6",      brand:"Panasonic",  name:"GH6",               sub:"Micro 4/3",                      sensor:[17.30,13.00], lens:24, lensName:"24 mm f/1.4",  watts:10, height:1.45, lensMount:"MFT", mounts:["tripode","gimbal","main"] },
    { id:"pana-gh7",      brand:"Panasonic",  name:"GH7",               sub:"Micro 4/3 · cinéma",             sensor:[17.30,13.00], lens:24, lensName:"24 mm f/1.4",  watts:11, height:1.45, lensMount:"MFT", mounts:["tripode","gimbal","main"] },
    { id:"dji-ronin4d",   brand:"DJI",        name:"Ronin 4D",          sub:"Micro 4/3 · caméra gimbal",      sensor:[17.30,13.00], lens:24, lensName:"24 mm f/1.4",  watts:40, height:1.55, lensMount:"DL",  mounts:["gimbal","main","epaule"] },
    { id:"nikon-z8",      brand:"Nikon",      name:"Z8",                sub:"Plein format · hybride",         sensor:[35.90,23.90], lens:35, lensName:"35 mm f/1.8",  watts:8, height:1.50, lensMount:"Z",   mounts:["tripode","gimbal","main"] },
    { id:"fuji-xh2s",     brand:"Fujifilm",   name:"X-H2S",             sub:"APS-C · cinéma hybride",         sensor:[23.50,15.60], lens:24, lensName:"24 mm f/1.4",  watts:9, height:1.45, lensMount:"X",   mounts:["tripode","gimbal","main"] },
    { id:"cam-ptz",       brand:"Générique",  name:"Caméra plateau PTZ",sub:"Régie · zoom 20×",               sensor:[13.20,8.80],  lens:4.5, lensName:"4,5 mm (zoom)",watts:30, height:1.20, lensMount:"—",   mounts:["tripode","platine"] },
    { id:"cam-vlog",      brand:"Générique",  name:"Caméra compacte",   sub:"1 pouce · pièce",                sensor:[13.20,8.80],  lens:8.8, lensName:"8,8 mm (éq. 24 mm)",watts:6, height:1.50, lensMount:"—", mounts:["gimbal","epaule","main"] },
    /* — lot R11 (2026-12-26) : fond de panier — capteurs réels (mm) — */
    { id:"sony-fx2",        brand:"Sony",       name:"FX2",              sub:"Plein format · cinéma compact",     sensor:[35.70,23.80], lens:35, lensName:"35 mm f/1.4",  watts:10, height:1.40, lensMount:"E",   mounts:["tripode","gimbal","epaule"] },
    { id:"sony-a7c2",       brand:"Sony",       name:"α7C II",           sub:"Plein format · compact hybride",    sensor:[35.70,23.80], lens:35, lensName:"35 mm f/1.8",  watts:8,  height:1.50, lensMount:"E",   mounts:["tripode","gimbal","main"] },
    { id:"sony-a9m3",       brand:"Sony",       name:"α9 III",           sub:"Plein format · empilée vitesse",    sensor:[35.60,23.80], lens:35, lensName:"35 mm f/1.4",  watts:8,  height:1.50, lensMount:"E",   mounts:["tripode","gimbal","main"] },
    { id:"sony-a7rv",       brand:"Sony",       name:"α7R V",            sub:"Plein format · 61 Mpx",             sensor:[35.70,23.80], lens:35, lensName:"35 mm f/1.8",  watts:8,  height:1.50, lensMount:"E",   mounts:["tripode","gimbal","main"] },
    { id:"canon-r1",        brand:"Canon",      name:"EOS R1",           sub:"Plein format · empilée vitesse",    sensor:[36.00,24.00], lens:35, lensName:"35 mm f/1.8",  watts:9,  height:1.50, lensMount:"RF",  mounts:["tripode","gimbal","main"] },
    { id:"canon-r5m2",      brand:"Canon",      name:"EOS R5 Mark II",   sub:"Plein format · 45 Mpx",             sensor:[36.00,24.00], lens:35, lensName:"35 mm f/1.8",  watts:10, height:1.50, lensMount:"RF",  mounts:["tripode","gimbal","main"] },
    { id:"canon-c80",       brand:"Canon",      name:"C80",              sub:"S35 · cinéma compact · ND intégré", sensor:[26.90,15.10], lens:35, lensName:"35 mm f/1.4",  watts:14, height:1.35, lensMount:"RF",  mounts:["tripode","slider","dolly","epaule"] },
    { id:"nikon-z6iii",     brand:"Nikon",      name:"Z6III",            sub:"Plein format · empilée partielle",  sensor:[35.90,23.90], lens:35, lensName:"35 mm f/1.8",  watts:8,  height:1.50, lensMount:"Z",   mounts:["tripode","gimbal","main"] },
    { id:"nikon-z9",        brand:"Nikon",      name:"Z9",               sub:"Plein format · 45 Mpx empilée",     sensor:[35.90,23.90], lens:35, lensName:"35 mm f/1.8",  watts:9,  height:1.50, lensMount:"Z",   mounts:["tripode","gimbal","main"] },
    { id:"fuji-x-t5",       brand:"Fujifilm",   name:"X-T5",             sub:"APS-C · 40 Mpx hybride",            sensor:[23.50,15.60], lens:24, lensName:"24 mm f/1.4",  watts:7,  height:1.45, lensMount:"X",   mounts:["tripode","main"] },
    { id:"fuji-x-s20",      brand:"Fujifilm",   name:"X-S20",            sub:"APS-C · vlog cinéma",               sensor:[23.50,15.60], lens:16, lensName:"16 mm f/2.8",  watts:7,  height:1.45, lensMount:"X",   mounts:["gimbal","epaule","main"] },
    { id:"red-vraptor-xl",  brand:"RED",        name:"V-RAPTOR XL 16K",  sub:"Grand format · 16 K",               sensor:[40.96,21.60], lens:50, lensName:"50 mm f/1.4",  watts:85, height:1.35, lensMount:"PL",  mounts:["tripode","slider","dolly","steadicam"] },
    { id:"bmm-ursa-cine-12k", brand:"Blackmagic", name:"URSA Cine 12K",  sub:"S35 · 12 K cinéma",                 sensor:[27.03,14.25], lens:32, lensName:"32 mm f/1.4",  watts:30, height:1.40, lensMount:"LPL", mounts:["tripode","slider","dolly","steadicam"] },
  ];

  /* ─────────── Objectifs ───────────
     brand + mount pour le tri ; mm = focale effective ;
     zoom : mmMin/mmMax, mm = valeur médiane par défaut          */
  const LENSES = [
    /* — ARRI — */
    { id:"sig25",  brand:"ARRI", name:"Signature Prime 25",  mm:25,  f:1.5, mount:"LPL" },
    { id:"sig32",  brand:"ARRI", name:"Signature Prime 32",  mm:32,  f:1.5, mount:"LPL" },
    { id:"sig40",  brand:"ARRI", name:"Signature Prime 40",  mm:40,  f:1.5, mount:"LPL" },
    { id:"sig50",  brand:"ARRI", name:"Signature Prime 50",  mm:50,  f:1.5, mount:"LPL" },
    { id:"sig65",  brand:"ARRI", name:"Signature Prime 65",  mm:65,  f:1.5, mount:"LPL" },
    { id:"sig85",  brand:"ARRI", name:"Signature Prime 85",  mm:85,  f:1.5, mount:"LPL" },
    { id:"arlfa",  brand:"ARRI", name:"ALFA 21 (S35)",       mm:21,  f:2.0, mount:"EF" },
    /* — ARRI Master Prime (LPL, T1.3) — nuit 2026-12-20 — */
    { id:"mp28",   brand:"ARRI", name:"Master Prime 28",     mm:28,  f:1.3, mount:"LPL" },
    { id:"mp32",   brand:"ARRI", name:"Master Prime 32",     mm:32,  f:1.3, mount:"LPL" },
    { id:"mp40",   brand:"ARRI", name:"Master Prime 40",     mm:40,  f:1.3, mount:"LPL" },
    { id:"mp50",   brand:"ARRI", name:"Master Prime 50",     mm:50,  f:1.3, mount:"LPL" },
    { id:"mp65",   brand:"ARRI", name:"Master Prime 65",     mm:65,  f:1.3, mount:"LPL" },
    { id:"mp75",   brand:"ARRI", name:"Master Prime 75",     mm:75,  f:1.3, mount:"LPL" },
    { id:"mp100",  brand:"ARRI", name:"Master Prime 100",    mm:100, f:1.3, mount:"LPL" },
    { id:"mp130",  brand:"ARRI", name:"Master Prime 130",    mm:130, f:1.3, mount:"LPL" },
    /* — Cooke — */
    { id:"s4-25",  brand:"Cooke", name:"S4/i 25",            mm:25,  f:2.0, mount:"PL" },
    { id:"s4-32",  brand:"Cooke", name:"S4/i 32",            mm:32,  f:2.0, mount:"PL" },
    { id:"s4-40",  brand:"Cooke", name:"S4/i 40",            mm:40,  f:2.0, mount:"PL" },
    { id:"s4-50",  brand:"Cooke", name:"S4/i 50",            mm:50,  f:2.0, mount:"PL" },
    { id:"s4-65",  brand:"Cooke", name:"S4/i 65",            mm:65,  f:2.0, mount:"PL" },
    { id:"s4-100", brand:"Cooke", name:"S4/i 100",           mm:100, f:2.0, mount:"PL" },
    { id:"panchro",brand:"Cooke", name:"Panchro/i Classic 40",mm:40, f:1.8, mount:"PL" },
    /* — Panchro/i Classic : gamme 27-180 (nuit 2026-12-20) — */
    { id:"pch27",  brand:"Cooke", name:"Panchro/i Classic 27",mm:27, f:1.8, mount:"PL" },
    { id:"pch32",  brand:"Cooke", name:"Panchro/i Classic 32",mm:32, f:1.8, mount:"PL" },
    { id:"pch50",  brand:"Cooke", name:"Panchro/i Classic 50",mm:50, f:1.8, mount:"PL" },
    { id:"pch75",  brand:"Cooke", name:"Panchro/i Classic 75",mm:75, f:1.8, mount:"PL" },
    { id:"pch100", brand:"Cooke", name:"Panchro/i Classic 100",mm:100,f:1.8, mount:"PL" },
    /* — Zeiss — */
    { id:"sup21",  brand:"Zeiss", name:"Supreme Prime 21",   mm:21,  f:1.5, mount:"LPL" },
    { id:"sup29",  brand:"Zeiss", name:"Supreme Prime 29",   mm:29,  f:1.5, mount:"LPL" },
    { id:"sup35",  brand:"Zeiss", name:"Supreme Prime 35",   mm:35,  f:1.5, mount:"LPL" },
    { id:"sup50",  brand:"Zeiss", name:"Supreme Prime 50",   mm:50,  f:1.5, mount:"LPL" },
    { id:"sup85",  brand:"Zeiss", name:"Supreme Prime 85",   mm:85,  f:1.5, mount:"LPL" },
    { id:"sup125", brand:"Zeiss", name:"Supreme Prime 125",  mm:125, f:1.5, mount:"LPL" },
    { id:"ss25",   brand:"Zeiss", name:"Super Speed 25 (MK III)", mm:25, f:1.3, mount:"PL" },
    { id:"ss50",   brand:"Zeiss", name:"Super Speed 50 (MK III)", mm:50, f:1.3, mount:"PL" },
    { id:"loxia25",brand:"Zeiss", name:"Loxia 25",           mm:25,  f:1.4, mount:"E" },
    { id:"loxia50",brand:"Zeiss", name:"Loxia 50",           mm:50,  f:1.4, mount:"E" },
    { id:"loxia85",brand:"Zeiss", name:"Loxia 85",           mm:85,  f:1.4, mount:"E" },
    { id:"batis25",brand:"Zeiss", name:"Batis 25",           mm:25,  f:2.0, mount:"E" },
    { id:"batis40",brand:"Zeiss", name:"Batis 40 CF",        mm:40,  f:2.0, mount:"E" },
    { id:"batis85",brand:"Zeiss", name:"Batis 85",           mm:85,  f:1.8, mount:"E" },
    { id:"batis135",brand:"Zeiss",name:"Batis 135",          mm:135, f:2.8, mount:"E" },
    /* — Sigma — */
    { id:"sc18",   brand:"Sigma", name:"Cine 18",            mm:18,  f:1.5, mount:"EF" },
    { id:"sc24",   brand:"Sigma", name:"Cine 24",            mm:24,  f:1.5, mount:"EF" },
    { id:"sc35",   brand:"Sigma", name:"Cine 35",            mm:35,  f:1.5, mount:"EF" },
    { id:"sc50",   brand:"Sigma", name:"Cine 50",            mm:50,  f:1.5, mount:"EF" },
    { id:"sc85",   brand:"Sigma", name:"Cine 85",            mm:85,  f:1.5, mount:"EF" },
    { id:"sa1835", brand:"Sigma", name:"Art 18-35 (éq. 27-52)", mm:24, mmMin:18, mmMax:35, f:1.8, mount:"EF" },
    { id:"sa50100",brand:"Sigma", name:"Art 50-100",         mm:75,  mmMin:50, mmMax:100, f:1.8, mount:"EF" },
    { id:"sa1530", brand:"Sigma", name:"Art 15-30",          mm:22,  mmMin:15, mmMax:30, f:1.8, mount:"EF" },
    { id:"sa56",   brand:"Sigma", name:"Art 56 (éq. 85)",    mm:56,  f:1.4, mount:"EF" },
    // — Sigma (suite) —
    { id:"sc14",   brand:"Sigma", name:"Cine 14",            mm:14,  f:1.5, mount:"EF" },
    { id:"sc20",   brand:"Sigma", name:"Cine 20",            mm:20,  f:1.5, mount:"EF" },
    { id:"sc28",   brand:"Sigma", name:"Cine 28",            mm:28,  f:1.5, mount:"EF" },
    { id:"sc40",   brand:"Sigma", name:"Cine 40",            mm:40,  f:1.5, mount:"EF" },
    { id:"sc65",   brand:"Sigma", name:"Cine 65",            mm:65,  f:1.5, mount:"EF" },
    { id:"sc105",  brand:"Sigma", name:"Cine 105",           mm:105, f:1.5, mount:"EF" },
    { id:"df25",   brand:"Sigma", name:"Cine Double Focus 25", mm:25,  f:1.9, mount:"EF" },
    { id:"df75",   brand:"Sigma", name:"Cine Double Focus 75", mm:75,  f:1.9, mount:"EF" },
    { id:"df100",  brand:"Sigma", name:"Cine Double Focus 100", mm:100, f:1.9, mount:"EF" },
    { id:"sa16",   brand:"Sigma", name:"Art 16",             mm:16,  f:1.4, mount:"EF" },
    { id:"sa23",   brand:"Sigma", name:"Art 23",             mm:23,  f:1.4, mount:"EF" },
    { id:"sa30",   brand:"Sigma", name:"Art 30",             mm:30,  f:1.4, mount:"EF" },
    { id:"sa35",   brand:"Sigma", name:"Art 35",             mm:35,  f:1.4, mount:"EF" },
    { id:"sa85",   brand:"Sigma", name:"Art 85",             mm:85,  f:1.4, mount:"EF" },
    { id:"sa105",  brand:"Sigma", name:"Art 105",            mm:105, f:1.4, mount:"EF" },
    { id:"sa135",  brand:"Sigma", name:"Art 135",            mm:135, f:1.8, mount:"EF" },
    { id:"az2470", brand:"Sigma", name:"Art 24-70",          mm:47,  mmMin:24, mmMax:70, f:2.8, mount:"EF" },
    { id:"az24105",brand:"Sigma", name:"Art 24-105",         mm:64,  mmMin:24, mmMax:105, f:4,   mount:"EF" },
    { id:"az100400",brand:"Sigma",name:"Art 100-400",        mm:250, mmMin:100, mmMax:400, f:5,  mount:"EF" },
    { id:"az150600",brand:"Sigma",name:"Sports 150-600",     mm:375, mmMin:150, mmMax:600, f:5,  mount:"EF" },
    { id:"se16",   brand:"Sigma", name:"E-Mount 16",         mm:16,  f:1.4, mount:"E" },
    { id:"se23",   brand:"Sigma", name:"E-Mount 23",         mm:23,  f:1.4, mount:"E" },
    { id:"se30",   brand:"Sigma", name:"E-Mount 30",         mm:30,  f:1.4, mount:"E" },
    { id:"se56",   brand:"Sigma", name:"E-Mount 56 (éq. 85)", mm:56,  f:1.4, mount:"E" },
    { id:"sez1850",brand:"Sigma", name:"E-Mount 18-50",      mm:34,  mmMin:18, mmMax:50, f:2.8, mount:"E" },
    /* — Sigma DG DN (monture L) — nuit 2026-12-20 — */
    { id:"sigl1628",brand:"Sigma", name:"Art 16-28 (L)",     mm:21,  mmMin:16, mmMax:28, f:2.8, mount:"L" },
    { id:"sigl2470",brand:"Sigma", name:"Art 24-70 (L)",     mm:40,  mmMin:24, mmMax:70, f:2.8, mount:"L" },
    { id:"sigl105", brand:"Sigma", name:"Art 105 F1.4 (L)",  mm:105, f:1.4, mount:"L" },
    /* — Canon — */
    { id:"cne14",  brand:"Canon", name:"CN-E 14",            mm:14,  f:1.3, mount:"PL" },
    { id:"cne24",  brand:"Canon", name:"CN-E 24",            mm:24,  f:1.3, mount:"PL" },
    { id:"cne35",  brand:"Canon", name:"CN-E 35",            mm:35,  f:1.3, mount:"PL" },
    { id:"cne50",  brand:"Canon", name:"CN-E 50",            mm:50,  f:1.3, mount:"PL" },
    { id:"cne80",  brand:"Canon", name:"CN-E 80",            mm:80,  f:1.3, mount:"PL" },
    { id:"cne135", brand:"Canon", name:"CN-E 135",           mm:135, f:1.3, mount:"PL" },
    { id:"cne180", brand:"Canon", name:"CN-E 180",           mm:180, f:1.3, mount:"PL" },
    { id:"cs24290",brand:"Canon", name:"Cine Servo 24-290",  mm:80,  mmMin:24, mmMax:290, f:3.4, mount:"PL" },
    { id:"cs1530", brand:"Canon", name:"Cine Servo 15,5-300",mm:80,  mmMin:15, mmMax:300, f:2.9, mount:"PL" },
    { id:"rf24105",brand:"Canon", name:"RF 24-105",          mm:50,  mmMin:24, mmMax:105, f:2.8, mount:"RF" },
    { id:"rf50",   brand:"Canon", name:"RF 50",              mm:50,  f:1.8, mount:"RF" },
    { id:"rf85",   brand:"Canon", name:"RF 85",              mm:85,  f:1.2, mount:"RF" },
    { id:"rf2870", brand:"Canon", name:"RF 28-70 L",         mm:42,  mmMin:28, mmMax:70,  f:2.0, mount:"RF" },
    { id:"rf70200",brand:"Canon", name:"RF 70-200 L",        mm:135, mmMin:70, mmMax:200, f:2.8, mount:"RF" },
    { id:"rf1535", brand:"Canon", name:"RF 15-35 L",         mm:24,  mmMin:15, mmMax:35,  f:2.8, mount:"RF" },
    { id:"rf16",   brand:"Canon", name:"RF 16",              mm:16,  f:2.8, mount:"RF" },
    { id:"rf24",   brand:"Canon", name:"RF 24",              mm:24,  f:1.8, mount:"RF" },
    { id:"rf35",   brand:"Canon", name:"RF 35 Macro",        mm:35,  f:1.8, mount:"RF" },
    { id:"rf5012", brand:"Canon", name:"RF 50 L",            mm:50,  f:1.2, mount:"RF" },
    { id:"rf100m", brand:"Canon", name:"RF 100 Macro STM",   mm:100, f:2.8, mount:"RF" },
    { id:"ef1124", brand:"Canon", name:"EF 11-24 L",         mm:16,  mmMin:11, mmMax:24,  f:4.0, mount:"EF" },
    { id:"ef2470", brand:"Canon", name:"EF 24-70L",          mm:40,  mmMin:24, mmMax:70,  f:2.8, mount:"EF" },
    { id:"ef70200",brand:"Canon", name:"EF 70-200L",         mm:135, mmMin:70, mmMax:200, f:2.8, mount:"EF" },
    { id:"ef1635", brand:"Canon", name:"EF 16-35L III",      mm:24,  mmMin:16, mmMax:35,  f:2.8, mount:"EF" },
    { id:"ef8512", brand:"Canon", name:"EF 85 L",            mm:85,  f:1.2, mount:"EF" },
    { id:"ef135f2",brand:"Canon", name:"EF 135 L",           mm:135, f:2.0, mount:"EF" },
    { id:"ef100m", brand:"Canon", name:"EF 100 L Macro",     mm:100, f:2.8, mount:"EF" },
    /* — Sony — */
    { id:"gm16",   brand:"Sony",  name:"G Master 16 F1.8 G", mm:16,  f:1.8, mount:"E" },
    { id:"gm24",   brand:"Sony",  name:"G Master 24 F1.4 GM",mm:24,  f:1.4, mount:"E" },
    { id:"gm35",   brand:"Sony",  name:"G Master 35 F1.4 GM",mm:35,  f:1.4, mount:"E" },
    { id:"gm50",   brand:"Sony",  name:"G Master 50 F1.2",   mm:50,  f:1.2, mount:"E" },
    { id:"gm85",   brand:"Sony",  name:"G Master 85 F1.4",   mm:85,  f:1.4, mount:"E" },
    { id:"fe2470", brand:"Sony",  name:"FE 24-70 F2.8 GM II",mm:40,  mmMin:24, mmMax:70,  f:2.8, mount:"E" },
    { id:"fe70200",brand:"Sony",  name:"FE 70-200 F2.8 GM",  mm:135, mmMin:70, mmMax:200, f:2.8, mount:"E" },
    { id:"fe135gm",brand:"Sony",  name:"FE 135 F1.8 GM",     mm:135, f:1.8, mount:"E" },
    { id:"fe85f18",brand:"Sony",  name:"FE 85 F1.8",         mm:85,  f:1.8, mount:"E" },
    { id:"fe24105g",brand:"Sony", name:"FE 24-105 F4 G",     mm:50,  mmMin:24, mmMax:105, f:4.0, mount:"E" },
    { id:"fe20g", brand:"Sony",   name:"FE 20 F1.8 G",       mm:20,  f:1.8, mount:"E" },
    { id:"fe28",  brand:"Sony",   name:"FE 28 F2",           mm:28,  f:2.0, mount:"E" },
    { id:"fe1224g",brand:"Sony",  name:"FE 12-24 F4 G",      mm:17,  mmMin:12, mmMax:24, f:4.0, mount:"E" },
    { id:"fe100mg",brand:"Sony",  name:"FE 100 F2.8 Macro G",mm:100, f:2.8, mount:"E" },
    /* — Nikon — */
    { id:"z1424",  brand:"Nikon", name:"Z 14-24 F2.8 S",     mm:19,  mmMin:14, mmMax:24,  f:2.8, mount:"Z" },
    { id:"z2470",  brand:"Nikon", name:"Z 24-70 F2.8 S",     mm:40,  mmMin:24, mmMax:70,  f:2.8, mount:"Z" },
    { id:"z50s",   brand:"Nikon", name:"Z 50 F1.8 S",        mm:50,  f:1.8, mount:"Z" },
    { id:"z70200", brand:"Nikon", name:"Z 70-200 F2.8 S",    mm:135, mmMin:70, mmMax:200, f:2.8, mount:"Z" },
    /* — Angénieux — */
    { id:"optimo24290",brand:"Angénieux", name:"Optimo 24-290", mm:80, mmMin:24, mmMax:290, f:3.5, mount:"PL" },
    { id:"optimo3080", brand:"Angénieux", name:"Optimo 30-80",  mm:50, mmMin:30, mmMax:80,  f:2.8, mount:"PL" },
    { id:"optimo45120",brand:"Angénieux", name:"Optimo 45-120", mm:80, mmMin:45, mmMax:120, f:2.6, mount:"PL" },
    /* — Fujinon — */
    { id:"premista28100",brand:"Fujinon", name:"Premista 28-100", mm:60, mmMin:28, mmMax:100, f:2.9, mount:"PL" },
    { id:"premista80250",brand:"Fujinon", name:"Premista 80-250", mm:160, mmMin:80, mmMax:250, f:2.9, mount:"PL" },
    /* — Fujifilm XF (monture X) + Micro 4/3 — nuit 2026-12-20 — */
    { id:"xf1655", brand:"Fujifilm", name:"XF 16-55 F2.8",    mm:30, mmMin:16, mmMax:55, f:2.8, mount:"X" },
    { id:"xf23",   brand:"Fujifilm", name:"XF 23",            mm:23, f:1.4, mount:"X" },
    { id:"xf33",   brand:"Fujifilm", name:"XF 33",            mm:33, f:1.4, mount:"X" },
    { id:"xf56",   brand:"Fujifilm", name:"XF 56",            mm:56, f:1.2, mount:"X" },
    { id:"mft1260",brand:"Panasonic",name:"Leica DG 12-60",   mm:30, mmMin:12, mmMax:60, f:4.0, mount:"MFT" },
    { id:"mft25",  brand:"Panasonic",name:"Leica DG 25",      mm:25, f:1.4, mount:"MFT" },
    /* — Tamron — */
    { id:"tam1728", brand:"Tamron", name:"17-28 F2.8 Di III", mm:22,  mmMin:17, mmMax:28,  f:2.8, mount:"E" },
    { id:"tam2875", brand:"Tamron", name:"28-75 F2.8 Di III G2", mm:42, mmMin:28, mmMax:75, f:2.8, mount:"E" },
    { id:"tam70180",brand:"Tamron", name:"70-180 F2.8 Di III", mm:125, mmMin:70, mmMax:180, f:2.8, mount:"E" },
    /* — Tokina — */
    { id:"vista35", brand:"Tokina", name:"Vista 35 (ciné)",  mm:35,  f:1.9, mount:"EF" },
    { id:"vista50", brand:"Tokina", name:"Vista 50 (ciné)",  mm:50,  f:1.9, mount:"EF" },
    { id:"atx1120", brand:"Tokina", name:"atx-i 11-20",      mm:15,  mmMin:11, mmMax:20, f:2.8, mount:"E" },
    /* — Laowa — */
    { id:"laowa12", brand:"Laowa", name:"NanoChoice 12 (probe)", mm:12, f:2.9, mount:"E" },
    { id:"laowa24", brand:"Laowa", name:"NanoChoice 24 (probe)", mm:24, f:2.9, mount:"E" },
    { id:"laowa33", brand:"Laowa", name:"Argus 33",         mm:33,  f:0.95, mount:"E" },
    /* — Voigtlander — */
    { id:"voigt15", brand:"Voigtlander", name:"15 Heliar III", mm:15, f:4.5, mount:"E" },
    { id:"voigt40", brand:"Voigtlander", name:"40 Nokton II", mm:40, f:1.2, mount:"E" },
    /* — Viltrox — */
    { id:"viltrox27", brand:"Viltrox", name:"AF 27",         mm:27,  f:1.2, mount:"E" },
    { id:"viltrox75", brand:"Viltrox", name:"AF 75",         mm:75,  f:1.2, mount:"E" },
    { id:"viltrox85", brand:"Viltrox", name:"AF 85 II",      mm:85,  f:1.8, mount:"E" },
    /* — Générique — */
    { id:"pz45",   brand:"Générique", name:"Zoom PTZ 4,5",   mm:4.5, f:1.6, mount:"—" },
    { id:"rfz2470", brand:"Canon", name:"RF 24-70", mm:  47, mmMin: 24, mmMax: 70, f:2.8, mount:"RF" },
    { id:"rfz100400", brand:"Canon", name:"RF 100-400", mm: 250, mmMin:100, mmMax:400, f:5.6, mount:"RF" },
    { id:"rfz100500", brand:"Canon", name:"RF 100-500", mm: 300, mmMin:100, mmMax:500, f:4.5, mount:"RF" },
    { id:"rfz200800", brand:"Canon", name:"RF 200-800", mm: 500, mmMin:200, mmMax:800, f:6.3, mount:"RF" },
    { id:"rfz24105", brand:"Canon", name:"RF 24-105", mm:  65, mmMin: 24, mmMax:105, f:4, mount:"RF" },
    { id:"rfz24240", brand:"Canon", name:"RF 24-240", mm: 132, mmMin: 24, mmMax:240, f:4, mount:"RF" },
    { id:"rfz2450", brand:"Canon", name:"RF 24-50", mm:  37, mmMin: 24, mmMax: 50, f:4.5, mount:"RF" },
    { id:"rfs1018", brand:"Canon", name:"RF-S 10-18", mm:  14, mmMin: 10, mmMax: 18, f:4.5, mount:"RF" },
    { id:"rfs1845", brand:"Canon", name:"RF-S 18-45", mm:  32, mmMin: 18, mmMax: 45, f:4.5, mount:"RF" },
    { id:"rfs18150", brand:"Canon", name:"RF-S 18-150", mm:  84, mmMin: 18, mmMax:150, f:3.5, mount:"RF" },
    { id:"cfe1740", brand:"Canon", name:"EF 17-40", mm:  29, mmMin: 17, mmMax: 40, f:4, mount:"EF" },
    { id:"cfe24105", brand:"Canon", name:"EF 24-105", mm:  65, mmMin: 24, mmMax:105, f:4, mount:"EF" },
    { id:"cfe70200", brand:"Canon", name:"EF 70-200", mm: 135, mmMin: 70, mmMax:200, f:4, mount:"EF" },
    { id:"cfe100400", brand:"Canon", name:"EF 100-400", mm: 250, mmMin:100, mmMax:400, f:5, mount:"EF" },
    { id:"cfe300", brand:"Canon", name:"EF 300", mm: 300, f:2.8, mount:"EF" },
    { id:"cfe400", brand:"Canon", name:"EF 400", mm: 400, f:2.8, mount:"EF" },
    { id:"cfe35", brand:"Canon", name:"EF 35", mm:  35, f:1.4, mount:"EF" },
    { id:"cfe50", brand:"Canon", name:"EF 50", mm:  50, f:1.2, mount:"EF" },
    { id:"cfe502", brand:"Canon", name:"EF 50", mm:  50, f:1.4, mount:"EF" },
    { id:"cfe85", brand:"Canon", name:"EF 85", mm:  85, f:1.4, mount:"EF" },
    { id:"cfe100", brand:"Canon", name:"EF 100", mm: 100, f:2, mount:"EF" },
    { id:"fep24", brand:"Sony", name:"FE 24", mm:  24, f:2.8, mount:"E" },
    { id:"fep35", brand:"Sony", name:"FE 35", mm:  35, f:1.8, mount:"E" },
    { id:"fep50", brand:"Sony", name:"FE 50", mm:  50, f:1.4, mount:"E" },
    { id:"fez1625", brand:"Sony", name:"FE 16-25", mm:  21, mmMin: 16, mmMax: 25, f:2.8, mount:"E" },
    { id:"fez1635", brand:"Sony", name:"FE 16-35", mm:  26, mmMin: 16, mmMax: 35, f:2.8, mount:"E" },
    { id:"fez70200", brand:"Sony", name:"FE 70-200", mm: 135, mmMin: 70, mmMax:200, f:4, mount:"E" },
    { id:"fez70300", brand:"Sony", name:"FE 70-300", mm: 185, mmMin: 70, mmMax:300, f:5, mount:"E" },
    { id:"fez100400", brand:"Sony", name:"FE 100-400", mm: 250, mmMin:100, mmMax:400, f:5, mount:"E" },
    { id:"fez200600", brand:"Sony", name:"FE 200-600", mm: 400, mmMin:200, mmMax:600, f:5.6, mount:"E" },
    { id:"fea11", brand:"Sony", name:"E DC 11", mm:  11, f:1.8, mount:"E" },
    { id:"fea15", brand:"Sony", name:"E DC 15", mm:  15, f:1.4, mount:"E" },
    { id:"fea1655", brand:"Sony", name:"E DC 16-55", mm:  36, mmMin: 16, mmMax: 55, f:2.8, mount:"E" },
    { id:"fea1020", brand:"Sony", name:"E DC 10-20", mm:  15, mmMin: 10, mmMax: 20, f:4, mount:"E" },
    { id:"fea70350", brand:"Sony", name:"E DC 70-350", mm: 210, mmMin: 70, mmMax:350, f:5.6, mount:"E" },
    { id:"sg14", brand:"Sigma", name:"Sigma 14", mm:  14, f:1.4, mount:"EF" },
    { id:"sg20", brand:"Sigma", name:"Sigma 20", mm:  20, f:1.4, mount:"EF" },
    { id:"sg24", brand:"Sigma", name:"Sigma 24", mm:  24, f:1.4, mount:"EF" },
    { id:"sg50", brand:"Sigma", name:"Sigma 50", mm:  50, f:1.4, mount:"EF" },
    { id:"sg135", brand:"Sigma", name:"Sigma 135", mm: 135, f:1.4, mount:"EF" },
    { id:"sg120300", brand:"Sigma", name:"Sigma 120-300", mm: 210, mmMin:120, mmMax:300, f:2.8, mount:"EF" },
    { id:"sg150600", brand:"Sigma", name:"Sigma 150-600", mm: 375, mmMin:150, mmMax:600, f:5.6, mount:"EF" },
    { id:"sg1750", brand:"Sigma", name:"Sigma 17-50", mm:  34, mmMin: 17, mmMax: 50, f:2.8, mount:"EF" },
    { id:"sg1224", brand:"Sigma", name:"Sigma 12-24", mm:  18, mmMin: 12, mmMax: 24, f:5, mount:"EF" },
    { id:"sg2435", brand:"Sigma", name:"Sigma 24-35", mm:  30, mmMin: 24, mmMax: 35, f:2, mount:"EF" },
    { id:"zmi28", brand:"Zeiss", name:"Milvus 28", mm:  28, f:2, mount:"E" },
    { id:"zmi35", brand:"Zeiss", name:"Milvus 35", mm:  35, f:1.4, mount:"E" },
    { id:"zmi135", brand:"Zeiss", name:"Milvus 135", mm: 135, f:2, mount:"E" },
    { id:"zot100", brand:"Zeiss", name:"Otus 100", mm: 100, f:2, mount:"E" },
    { id:"zlo21", brand:"Zeiss", name:"Loxia 21", mm:  21, f:2.8, mount:"E" },
    { id:"zlo35", brand:"Zeiss", name:"Loxia 35", mm:  35, f:2.8, mount:"E" },
    { id:"zmv35", brand:"Zeiss", name:"ZM 35", mm:  35, f:2, mount:"E" },
    { id:"zmv50", brand:"Zeiss", name:"ZM 50", mm:  50, f:1.5, mount:"E" },
    { id:"zmv85", brand:"Zeiss", name:"ZM 85", mm:  85, f:2.4, mount:"E" },
    { id:"zcp25", brand:"Zeiss", name:"CP.2 25", mm:  25, f:1.5, mount:"LPL" },
    { id:"zcp32", brand:"Zeiss", name:"CP.2 32", mm:  32, f:1.5, mount:"LPL" },
    { id:"zcp40", brand:"Zeiss", name:"CP.2 40", mm:  40, f:1.5, mount:"LPL" },
    { id:"zcp65", brand:"Zeiss", name:"CP.2 65", mm:  65, f:1.5, mount:"LPL" },
    { id:"zcp75", brand:"Zeiss", name:"CP.2 75", mm:  75, f:1.5, mount:"LPL" },
    { id:"zcp100", brand:"Zeiss", name:"CP.2 100", mm: 100, f:1.5, mount:"LPL" },
    { id:"zcp135", brand:"Zeiss", name:"CP.2 135", mm: 135, f:1.5, mount:"LPL" },
    { id:"pchc135", brand:"Cooke", name:"Panchro/i Classic 135", mm: 135, f:1.8, mount:"PL" },
    { id:"pchc180", brand:"Cooke", name:"Panchro/i Classic 180", mm: 180, f:1.8, mount:"PL" },
    { id:"s4a75", brand:"Cooke", name:"S4/i 75", mm:  75, f:2, mount:"PL" },
    { id:"s4a85", brand:"Cooke", name:"S4/i 85", mm:  85, f:2, mount:"PL" },
    { id:"s4a125", brand:"Cooke", name:"S4/i 125", mm: 125, f:2, mount:"PL" },
    { id:"s4a135", brand:"Cooke", name:"S4/i 135", mm: 135, f:2, mount:"PL" },
    { id:"s4a180", brand:"Cooke", name:"S4/i 180", mm: 180, f:2, mount:"PL" },
    { id:"ci65", brand:"Cooke", name:"i 65", mm:  65, f:1.8, mount:"PL" },
    { id:"sga75", brand:"ARRI", name:"Signature Prime 75", mm:  75, f:1.5, mount:"LPL" },
    { id:"sga95", brand:"ARRI", name:"Signature Prime 95", mm:  95, f:1.5, mount:"LPL" },
    { id:"sga100", brand:"ARRI", name:"Signature Prime 100", mm: 100, f:1.5, mount:"LPL" },
    { id:"sga125", brand:"ARRI", name:"Signature Prime 125", mm: 125, f:1.5, mount:"LPL" },
    { id:"sga150", brand:"ARRI", name:"Signature Prime 150", mm: 150, f:1.5, mount:"LPL" },
    { id:"sga180", brand:"ARRI", name:"Signature Prime 180", mm: 180, f:1.5, mount:"LPL" },
    { id:"fjp80250", brand:"Fujinon", name:"Premista 80-250", mm: 165, mmMin: 80, mmMax:250, f:3.4, mount:"PL" },
    { id:"fxj1655", brand:"Fujinon", name:"X 16-55", mm:  36, mmMin: 16, mmMax: 55, f:2.8, mount:"X" },
    { id:"fxj1680", brand:"Fujinon", name:"X 16-80", mm:  48, mmMin: 16, mmMax: 80, f:4, mount:"X" },
    { id:"fxj1855", brand:"Fujinon", name:"X 18-55", mm:  37, mmMin: 18, mmMax: 55, f:3.5, mount:"X" },
    { id:"fxj18135", brand:"Fujinon", name:"X 18-135", mm:  77, mmMin: 18, mmMax:135, f:4, mount:"X" },
    { id:"fxj50140", brand:"Fujinon", name:"X 50-140", mm:  95, mmMin: 50, mmMax:140, f:2.8, mount:"X" },
    { id:"fxj55200", brand:"Fujinon", name:"X 55-200", mm: 128, mmMin: 55, mmMax:200, f:4.8, mount:"X" },
    { id:"fxj70300", brand:"Fujinon", name:"X 70-300", mm: 185, mmMin: 70, mmMax:300, f:5.6, mount:"X" },
    { id:"fxj100400", brand:"Fujinon", name:"X 100-400", mm: 250, mmMin:100, mmMax:400, f:5, mount:"X" },
    { id:"fxj1024", brand:"Fujinon", name:"X 10-24", mm:  17, mmMin: 10, mmMax: 24, f:4, mount:"X" },
    { id:"fxp14", brand:"Fujifilm", name:"XF 14", mm:  14, f:2.8, mount:"X" },
    { id:"fxp16", brand:"Fujifilm", name:"XF 16", mm:  16, f:2.8, mount:"X" },
    { id:"fxp18", brand:"Fujifilm", name:"XF 18", mm:  18, f:1.4, mount:"X" },
    { id:"fxp23", brand:"Fujifilm", name:"XF 23", mm:  23, f:2, mount:"X" },
    { id:"fxp27", brand:"Fujifilm", name:"XF 27", mm:  27, f:2.8, mount:"X" },
    { id:"fxp35", brand:"Fujifilm", name:"XF 35", mm:  35, f:1.4, mount:"X" },
    { id:"fxp352", brand:"Fujifilm", name:"XF 35", mm:  35, f:2, mount:"X" },
    { id:"fxp50", brand:"Fujifilm", name:"XF 50", mm:  50, f:2, mount:"X" },
    { id:"fxp80", brand:"Fujifilm", name:"XF 80", mm:  80, f:2.8, mount:"X" },
    { id:"fxp90", brand:"Fujifilm", name:"XF 90", mm:  90, f:2, mount:"X" },
    { id:"fxz1680", brand:"Fujifilm", name:"XF 16-80", mm:  48, mmMin: 16, mmMax: 80, f:4, mount:"X" },
    { id:"fxz1855", brand:"Fujifilm", name:"XF 18-55", mm:  37, mmMin: 18, mmMax: 55, f:3.5, mount:"X" },
    { id:"fxz18120", brand:"Fujifilm", name:"XF 18-120", mm:  69, mmMin: 18, mmMax:120, f:4, mount:"X" },
    { id:"fxz18135", brand:"Fujifilm", name:"XF 18-135", mm:  77, mmMin: 18, mmMax:135, f:4, mount:"X" },
    { id:"fxz50140", brand:"Fujifilm", name:"XF 50-140", mm:  95, mmMin: 50, mmMax:140, f:2.8, mount:"X" },
    { id:"fxz55200", brand:"Fujifilm", name:"XF 55-200", mm: 128, mmMin: 55, mmMax:200, f:4.8, mount:"X" },
    { id:"fxz70300", brand:"Fujifilm", name:"XF 70-300", mm: 185, mmMin: 70, mmMax:300, f:5.6, mount:"X" },
    { id:"fxz100400", brand:"Fujifilm", name:"XF 100-400", mm: 250, mmMin:100, mmMax:400, f:5, mount:"X" },
    { id:"fxz150600", brand:"Fujifilm", name:"XF 150-600", mm: 375, mmMin:150, mmMax:600, f:6, mount:"X" },
    { id:"fxz1024", brand:"Fujifilm", name:"XF 10-24", mm:  17, mmMin: 10, mmMax: 24, f:4, mount:"X" },
    { id:"gfv2035", brand:"Fujifilm", name:"GF 20-35", mm:  28, mmMin: 20, mmMax: 35, f:4, mount:"GF" },
    { id:"gfv3264", brand:"Fujifilm", name:"GF 32-64", mm:  48, mmMin: 32, mmMax: 64, f:4, mount:"GF" },
    { id:"gfv45100", brand:"Fujifilm", name:"GF 45-100", mm:  73, mmMin: 45, mmMax:100, f:4, mount:"GF" },
    { id:"gfv100200", brand:"Fujifilm", name:"GF 100-200", mm: 150, mmMin:100, mmMax:200, f:5.6, mount:"GF" },
    { id:"gfv63", brand:"Fujifilm", name:"GF 63", mm:  63, f:2.8, mount:"GF" },
    { id:"gfv80", brand:"Fujifilm", name:"GF 80", mm:  80, f:1.7, mount:"GF" },
    { id:"gfv110", brand:"Fujifilm", name:"GF 110", mm: 110, f:2, mount:"GF" },
    { id:"znp20", brand:"Nikon", name:"Z 20", mm:  20, f:1.8, mount:"Z" },
    { id:"znp24", brand:"Nikon", name:"Z 24", mm:  24, f:1.7, mount:"Z" },
    { id:"znp28", brand:"Nikon", name:"Z 28", mm:  28, f:2.8, mount:"Z" },
    { id:"znp40", brand:"Nikon", name:"Z 40", mm:  40, f:2, mount:"Z" },
    { id:"znz1430", brand:"Nikon", name:"Z 14-30", mm:  22, mmMin: 14, mmMax: 30, f:4, mount:"Z" },
    { id:"znz1728", brand:"Nikon", name:"Z 17-28", mm:  23, mmMin: 17, mmMax: 28, f:4, mount:"Z" },
    { id:"znz24120", brand:"Nikon", name:"Z 24-120", mm:  72, mmMin: 24, mmMax:120, f:4, mount:"Z" },
    { id:"znz100400", brand:"Nikon", name:"Z 100-400", mm: 250, mmMin:100, mmMax:400, f:5.6, mount:"Z" },
    { id:"znz180600", brand:"Nikon", name:"Z 180-600", mm: 390, mmMin:180, mmMax:600, f:6.3, mount:"Z" },
    { id:"znd1228", brand:"Nikon", name:"Z DX 12-28", mm:  20, mmMin: 12, mmMax: 28, f:4, mount:"Z" },
    { id:"znd1650", brand:"Nikon", name:"Z DX 16-50", mm:  33, mmMin: 16, mmMax: 50, f:4, mount:"Z" },
    { id:"znd50250", brand:"Nikon", name:"Z DX 50-250", mm: 150, mmMin: 50, mmMax:250, f:5, mount:"Z" },
    { id:"slp24", brand:"Panasonic", name:"S Pro 24", mm:  24, f:1.4, mount:"L" },
    { id:"slp50", brand:"Panasonic", name:"S Pro 50", mm:  50, f:1.4, mount:"L" },
    { id:"slp85", brand:"Panasonic", name:"S Pro 85", mm:  85, f:1.4, mount:"L" },
    { id:"slz2470", brand:"Panasonic", name:"S Pro 24-70", mm:  47, mmMin: 24, mmMax: 70, f:2.8, mount:"L" },
    { id:"slz70200", brand:"Panasonic", name:"S Pro 70-200", mm: 135, mmMin: 70, mmMax:200, f:2.8, mount:"L" },
    { id:"slz100400", brand:"Panasonic", name:"S Pro 100-400", mm: 250, mmMin:100, mmMax:400, f:5, mount:"L" },
    { id:"slz1004002", brand:"Panasonic", name:"S Pro 100-400", mm: 250, mmMin:100, mmMax:400, f:5.6, mount:"L" },
    { id:"sla18", brand:"Panasonic", name:"S 18", mm:  18, f:1.8, mount:"L" },
    { id:"sla26", brand:"Panasonic", name:"S 26", mm:  26, f:2.8, mount:"L" },
    { id:"sla50", brand:"Panasonic", name:"S 50", mm:  50, f:1.8, mount:"L" },
    { id:"sgl15", brand:"Sigma", name:"Sigma 15", mm:  15, f:1.4, mount:"L" },
    { id:"sgl30", brand:"Sigma", name:"Sigma 30", mm:  30, f:1.4, mount:"L" },
    { id:"sgl56", brand:"Sigma", name:"Sigma 56", mm:  56, f:1.4, mount:"L" },
    { id:"sgl2845", brand:"Sigma", name:"Sigma 28-45", mm:  37, mmMin: 28, mmMax: 45, f:1.8, mount:"L" },
    { id:"sgl100400", brand:"Sigma", name:"Sigma 100-400", mm: 250, mmMin:100, mmMax:400, f:5.6, mount:"L" },
    { id:"sge16", brand:"Sigma", name:"Sigma 16", mm:  16, f:2.8, mount:"E" },
    { id:"sge23", brand:"Sigma", name:"Sigma 23", mm:  23, f:2.8, mount:"E" },
    { id:"sge30", brand:"Sigma", name:"Sigma 30", mm:  30, f:2.8, mount:"E" },
    { id:"sge1018", brand:"Sigma", name:"Sigma 10-18", mm:  14, mmMin: 10, mmMax: 18, f:2.8, mount:"E" },
    { id:"sge60", brand:"Sigma", name:"Sigma 60", mm:  60, f:2.8, mount:"E" },
    { id:"sge100400", brand:"Sigma", name:"Sigma 100-400", mm: 250, mmMin:100, mmMax:400, f:5.6, mount:"E" },
    { id:"sge150600", brand:"Sigma", name:"Sigma 150-600", mm: 375, mmMin:150, mmMax:600, f:5, mount:"E" },
    { id:"tme1120", brand:"Tamron", name:"Tamron 11-20", mm:  16, mmMin: 11, mmMax: 20, f:2.8, mount:"E" },
    { id:"tme1750", brand:"Tamron", name:"Tamron 17-50", mm:  34, mmMin: 17, mmMax: 50, f:2.8, mount:"E" },
    { id:"tme2040", brand:"Tamron", name:"Tamron 20-40", mm:  30, mmMin: 20, mmMax: 40, f:2.8, mount:"E" },
    { id:"tme28200", brand:"Tamron", name:"Tamron 28-200", mm: 114, mmMin: 28, mmMax:200, f:2.8, mount:"E" },
    { id:"tme35", brand:"Tamron", name:"Tamron 35", mm:  35, f:1.8, mount:"E" },
    { id:"tme50", brand:"Tamron", name:"Tamron 50", mm:  50, f:1.4, mount:"E" },
    { id:"tme90", brand:"Tamron", name:"Tamron 90", mm:  90, f:2.8, mount:"E" },
    { id:"tok1116", brand:"Tokina", name:"atx-i 11-16", mm:  14, mmMin: 11, mmMax: 16, f:2.8, mount:"E" },
    { id:"tok1228", brand:"Tokina", name:"atx-i 12-28", mm:  20, mmMin: 12, mmMax: 28, f:2.8, mount:"E" },
    { id:"tok1535", brand:"Tokina", name:"atx-i 15-35", mm:  25, mmMin: 15, mmMax: 35, f:1.8, mount:"E" },
    { id:"tok1628", brand:"Tokina", name:"atx-i 16-28", mm:  22, mmMin: 16, mmMax: 28, f:2.8, mount:"E" },
    { id:"tok100300", brand:"Tokina", name:"atx-i 100-300", mm: 200, mmMin:100, mmMax:300, f:2.8, mount:"E" },
    { id:"tok35", brand:"Tokina", name:"atx-i 35", mm:  35, f:1.4, mount:"E" },
    { id:"tok50", brand:"Tokina", name:"atx-i 50", mm:  50, f:1.4, mount:"E" },
    { id:"tok85", brand:"Tokina", name:"atx-i 85", mm:  85, f:1.4, mount:"E" },
    { id:"vil13", brand:"Viltrox", name:"AF 13", mm:  13, f:1.4, mount:"E" },
    { id:"vil16", brand:"Viltrox", name:"AF 16", mm:  16, f:1.4, mount:"E" },
    { id:"vil23", brand:"Viltrox", name:"AF 23", mm:  23, f:1.4, mount:"E" },
    { id:"vil33", brand:"Viltrox", name:"AF 33", mm:  33, f:1.4, mount:"E" },
    { id:"vil35", brand:"Viltrox", name:"AF 35", mm:  35, f:1.4, mount:"E" },
    { id:"vil50", brand:"Viltrox", name:"AF 50", mm:  50, f:1.4, mount:"E" },
    { id:"vil56", brand:"Viltrox", name:"AF 56", mm:  56, f:1.4, mount:"E" },
    { id:"vil502", brand:"Viltrox", name:"AF 50", mm:  50, f:1.2, mount:"E" },
    { id:"vil162", brand:"Viltrox", name:"AF 16", mm:  16, f:1.8, mount:"E" },
    { id:"law9", brand:"Laowa", name:"Laowa 9", mm:   9, f:2.8, mount:"E" },
    { id:"law65", brand:"Laowa", name:"Laowa 65", mm:  65, f:2, mount:"E" },
    { id:"law105", brand:"Laowa", name:"Laowa 105", mm: 105, f:2, mount:"E" },
    { id:"law135", brand:"Laowa", name:"Laowa 135", mm: 135, f:2.8, mount:"E" },
    { id:"law24", brand:"Laowa", name:"Laowa 24", mm:  24, f:1.4, mount:"E" },
    { id:"law200", brand:"Laowa", name:"Laowa 200", mm: 200, f:5.6, mount:"E" },
    { id:"law27", brand:"Laowa", name:"Laowa 27", mm:  27, f:1.2, mount:"E" },
    { id:"voi21", brand:"Voigtlander", name:"Voigtlander 21", mm:  21, f:1.8, mount:"E" },
    { id:"voi50", brand:"Voigtlander", name:"Voigtlander 50", mm:  50, f:1.2, mount:"E" },
    { id:"voi502", brand:"Voigtlander", name:"Voigtlander 50", mm:  50, f:2, mount:"E" },
    { id:"voi65", brand:"Voigtlander", name:"Voigtlander 65", mm:  65, f:1.5, mount:"E" },
    { id:"voi75", brand:"Voigtlander", name:"Voigtlander 75", mm:  75, f:1.5, mount:"E" },
    { id:"voi90", brand:"Voigtlander", name:"Voigtlander 90", mm:  90, f:2.3, mount:"E" },
    { id:"voi125", brand:"Voigtlander", name:"Voigtlander 125", mm: 125, f:2, mount:"E" },
    { id:"anx2530", brand:"Angénieux", name:"Optimo 25-30", mm:  28, mmMin: 25, mmMax: 30, f:2, mount:"PL" },
    { id:"anx3682", brand:"Angénieux", name:"Optimo 36-82", mm:  59, mmMin: 36, mmMax: 82, f:2, mount:"PL" },
    { id:"anx5060", brand:"Angénieux", name:"Optimo 50-60", mm:  55, mmMin: 50, mmMax: 60, f:1.7, mount:"PL" },
    { id:"anx105290", brand:"Angénieux", name:"Optimo 105-290", mm: 198, mmMin:105, mmMax:290, f:2.8, mount:"PL" },
    { id:"anx2733", brand:"Angénieux", name:"Optimo 27-33", mm:  30, mmMin: 27, mmMax: 33, f:1.7, mount:"PL" },
    { id:"anx45120", brand:"Angénieux", name:"Optimo 45-120", mm:  83, mmMin: 45, mmMax:120, f:2.8, mount:"PL" },
    { id:"mft2818", brand:"Panasonic", name:"Leica DG 8-18", mm:  13, mmMin:  8, mmMax: 18, f:2.8, mount:"MFT" },
    { id:"mft21260", brand:"Panasonic", name:"Leica DG 12-60", mm:  36, mmMin: 12, mmMax: 60, f:3.5, mount:"MFT" },
    { id:"mft214", brand:"Panasonic", name:"Leica DG 14", mm:  14, f:2.5, mount:"MFT" },
    { id:"mft220", brand:"Panasonic", name:"Leica DG 20", mm:  20, f:1.7, mount:"MFT" },
    { id:"mft242.5", brand:"Panasonic", name:"Leica DG 42.5", mm:42.5, f:1.7, mount:"MFT" },
    { id:"mft2100300", brand:"Panasonic", name:"Leica DG 100-300", mm: 200, mmMin:100, mmMax:300, f:4, mount:"MFT" },
    { id:"bmm18", brand:"Blackmagic", name:"BMM 18", mm:  18, f:1.8, mount:"PL" },
    { id:"bmm30", brand:"Blackmagic", name:"BMM 30", mm:  30, f:1.8, mount:"PL" },
    { id:"bmm45", brand:"Blackmagic", name:"BMM 45", mm:  45, f:1.8, mount:"PL" },
    { id:"redp22", brand:"RED", name:"RED 22", mm:  22, f:1.8, mount:"PL" },
    { id:"redp32", brand:"RED", name:"RED 32", mm:  32, f:1.8, mount:"PL" },
    { id:"redp42", brand:"RED", name:"RED 42", mm:  42, f:1.8, mount:"PL" },
    { id:"redp55", brand:"RED", name:"RED 55", mm:  55, f:1.8, mount:"PL" },
    { id:"redp85", brand:"RED", name:"RED 85", mm:  85, f:1.8, mount:"PL" },
    { id:"redp135", brand:"RED", name:"RED 135", mm: 135, f:1.8, mount:"PL" },
    { id:"cfc24", brand:"Canon", name:"CN-E 24", mm:  24, f:1.3, mount:"EF" },
    { id:"cfc35", brand:"Canon", name:"CN-E 35", mm:  35, f:1.3, mount:"EF" },
    { id:"cfc50", brand:"Canon", name:"CN-E 50", mm:  50, f:1.3, mount:"EF" },
    { id:"cfc85", brand:"Canon", name:"CN-E 85", mm:  85, f:1.3, mount:"EF" },
    { id:"cfc105", brand:"Canon", name:"CN-E 105", mm: 105, f:1.3, mount:"EF" },
    { id:"cfc135", brand:"Canon", name:"CN-E 135", mm: 135, f:1.3, mount:"EF" },
    { id:"cfc155", brand:"Canon", name:"CN-E 155", mm: 155, f:1.3, mount:"EF" },
    { id:"cfc180", brand:"Canon", name:"CN-E 180", mm: 180, f:1.3, mount:"EF" },
    { id:"zze21", brand:"Zeiss", name:"Milvus ZE 21", mm:  21, f:1.8, mount:"EF" },
    { id:"zze28", brand:"Zeiss", name:"Milvus ZE 28", mm:  28, f:1.8, mount:"EF" },
    { id:"zze35", brand:"Zeiss", name:"Milvus ZE 35", mm:  35, f:1.4, mount:"EF" },
    { id:"zze50", brand:"Zeiss", name:"Milvus ZE 50", mm:  50, f:1.4, mount:"EF" },
    { id:"zze85", brand:"Zeiss", name:"Milvus ZE 85", mm:  85, f:1.4, mount:"EF" },
    { id:"zze135", brand:"Zeiss", name:"Milvus ZE 135", mm: 135, f:2, mount:"EF" },
    { id:"sep2860", brand:"Sony", name:"FE PZ 28-60", mm:  44, mmMin: 28, mmMax: 60, f:2.8, mount:"E" },
    { id:"sep2070", brand:"Sony", name:"FE PZ 20-70", mm:  45, mmMin: 20, mmMax: 70, f:2.8, mount:"E" },
    { id:"syo12", brand:"Samyang", name:"Samyang 12", mm:  12, f:2.8, mount:"E" },
    { id:"syo14", brand:"Samyang", name:"Samyang 14", mm:  14, f:2.8, mount:"E" },
    { id:"syo24", brand:"Samyang", name:"Samyang 24", mm:  24, f:1.4, mount:"E" },
    { id:"syo35", brand:"Samyang", name:"Samyang 35", mm:  35, f:1.4, mount:"E" },
    { id:"syo50", brand:"Samyang", name:"Samyang 50", mm:  50, f:1.4, mount:"E" },
    { id:"syo85", brand:"Samyang", name:"Samyang 85", mm:  85, f:1.4, mount:"E" },
    { id:"syo135", brand:"Samyang", name:"Samyang 135", mm: 135, f:2.8, mount:"E" },
    { id:"syo1635", brand:"Samyang", name:"Samyang 16-35", mm:  26, mmMin: 16, mmMax: 35, f:2.8, mount:"E" },
    { id:"syo50120", brand:"Samyang", name:"Samyang 50-120", mm:  85, mmMin: 50, mmMax:120, f:2.8, mount:"E" },
  ];

  /* ─────────── Ratios d'image ─────────── */
  /* ─────────── Profils d'image (it11) ───────────
     curve : courbe de transfert de l'aperçu ("std" video Rec.709, "log"
             plate à large latitude, "hlg")
     stops : latitude au-dessus de l'exposition correcte avant que les
             hautes lumières ne brûlent (IL — ordre de grandeur constructeur)
     zebra : seuil de luminance (%) à partir duquel les zebres rayent le
             visualisateur — le point de brûlage du profil              */
  const PICT_PROFILES = [
    { id:"709",      brand:"Toutes",     name:"Rec.709 / Standard",   curve:"std", stops:2.7, zebra:88 },
    { id:"hlg",      brand:"Toutes",     name:"HLG (Hybrid Log-G)",   curve:"hlg", stops:4.3, zebra:90 },
    { id:"scineto",  brand:"Sony",       name:"S-Cinetone",           curve:"std", stops:3.0, zebra:90 },
    { id:"slog3",    brand:"Sony",       name:"S-Log3",               curve:"log", stops:6.3, zebra:94 },
    { id:"slog2",    brand:"Sony",       name:"S-Log2",               curve:"log", stops:5.5, zebra:94 },
    { id:"logc4",    brand:"ARRI",       name:"LogC4 (ALEXA 35)",     curve:"log", stops:6.5, zebra:94 },
    { id:"logc3",    brand:"ARRI",       name:"LogC3",                curve:"log", stops:6.3, zebra:94 },
    { id:"clog3",    brand:"Canon",      name:"C-Log3",               curve:"log", stops:6.3, zebra:94 },
    { id:"clog2",    brand:"Canon",      name:"C-Log2",               curve:"log", stops:5.5, zebra:94 },
    { id:"vlog",     brand:"Panasonic",  name:"V-Log",                curve:"log", stops:6.0, zebra:94 },
    { id:"blog4",    brand:"Blackmagic", name:"B-Log4",               curve:"log", stops:6.3, zebra:94 },
    { id:"redlog3d", brand:"RED",        name:"REDLog3D",             curve:"log", stops:6.3, zebra:94 },
    { id:"log3g10",  brand:"RED",        name:"Log3G10",              curve:"log", stops:6.5, zebra:94 },
    { id:"dlog",     brand:"DJI",        name:"D-Log",                curve:"log", stops:5.0, zebra:94 },
    { id:"dlogm",    brand:"DJI",        name:"D-Log M",              curve:"log", stops:5.0, zebra:92 },
    { id:"gblog",    brand:"GoPro",      name:"GP-Log",               curve:"log", stops:5.5, zebra:92 },
    { id:"ilog",     brand:"Insta360",   name:"I-Log",                curve:"log", stops:5.5, zebra:92 },
    { id:"nlog",     brand:"Nikon",      name:"N-Log",                curve:"log", stops:6.2, zebra:94 },
    { id:"flog",     brand:"Fujifilm",   name:"F-Log",                curve:"log", stops:6.3, zebra:94 },
    { id:"flog2",    brand:"Fujifilm",   name:"F-Log2",               curve:"log", stops:6.5, zebra:94 },
    { id:"pq",       brand:"Toutes",     name:"PQ (ST 2084 HDR)",     curve:"hlg", stops:8.0, zebra:96 },
  ];
  /* Accès par id (fonction, repli sur 709 — les appelants sont des
     selecteurs d'inspecteur et le gain de courbe du visualisateur) */
  const _pictMap = Object.fromEntries(PICT_PROFILES.map(p => [p.id, p]));
  /* « none » (ou "") = « Pas de profil » (2026-12-20) : image neutre —
     au rendu ni courbe de brûlage (knee 2,2, gain 1) ni zebres ; à
     l'inspecteur la ligne « Profil : … » est masquée. */
  const pictProfileById = id => (id === "none" || id === "" ? null : (_pictMap[id] || _pictMap["709"]));
  /* Profil par défaut d'une caméra selon sa marque */
  const BRAND_PROFILE = { ARRI:"logc3", Sony:"slog3", Canon:"clog3", RED:"redlog3d", Blackmagic:"blog4", Panasonic:"vlog", DJI:"dlog", Nikon:"nlog", Fujifilm:"flog" };

  const ASPECTS = [
    { id:"16:9",   name:"16:9 (video)",     v:16/9 },
    { id:"17:9",   name:"17:9 (DCI)",       v:17/9 },
    { id:"2:3",    name:"2:3 (photo vert.)",v:2/3 },
    { id:"3:2",    name:"3:2 (photo)",      v:3/2 },
    { id:"4:3",    name:"4:3",              v:4/3 },
    { id:"4:5",    name:"4:5 (réseaux)",    v:4/5 },
    { id:"1:1",    name:"1:1 (carré)",      v:1 },
    { id:"2.35:1", name:"2,35:1",           v:2.35 },
    { id:"2.39:1", name:"2,39:1 (cinema)",  v:2.39 },
    { id:"9:16",   name:"9:16 (vertical)",  v:9/16 },
    { id:"9:21",   name:"9:21 (vertical long)", v:9/21 },
  ];

  /* ─────────── Obturateur / ouverture / ISO ─────────── */
  const SHUTTERS = ["1/25","1/50","1/60","1/100","1/125","1/250","1/500","1/1000"];
  const APERTURES = [1.2,1.3,1.4,1.8,2,2.8,4,5.6,8,11,16];
  const ISOS = [160,320,400,500,640,800,1250,1600,2500,3200,6400];
  /* Filtres ND (densité neutre) : 1 IL par 0,3 de densité.
     el.nd stocke les IL (0-8) ; exposureEV retire nd à l'exposition. */
  const ND = [];
  for (let s = 0; s <= 8; s++)
    ND.push({ il: s, label: s === 0 ? "Aucun" : "ND " + (s * 0.3).toFixed(1).replace(".", ",") + " · " + s + " IL" });

  /* ─────────── Sujets ───────────
     Visage paramétrable : hair (coiffure), hairColor, beard.   */
  const SUBJECTS = [
    { id:"sub-solo", name:"Sujet",     sub:"Interview / présentateur", height:1.72, shoulders:0.46, headR:0.105, sex:"homme", hair:"court",  hairColor:"#33291f", beard:"none" },
    { id:"sub-duo",  name:"Sujet (2)", sub:"Deuxième intervenant",     height:1.68, shoulders:0.44, headR:0.10,  sex:"femme", hair:"carre",  hairColor:"#4a3527", beard:"none" },
    /* R18 (2026-12-28) : au-delà de deux sujets — quatre presets de plus
       (tailles, sexes, coiffures, barbes) ; addElement déduplique les noms
       quand le même preset est tiré plusieurs fois. La vue 3D et le plan
       dessinent déjà chaque sujet par élément (boucle + draw3DEl). */
    { id:"sub-3", name:"Sujet (3)", sub:"Troisième intervenant",   height:1.90, shoulders:0.50, headR:0.107, sex:"homme", hair:"ras",     hairColor:"#171310", beard:"courte" },
    { id:"sub-4", name:"Sujet (4)", sub:"Invitée / petite taille", height:1.60, shoulders:0.40, headR:0.094, sex:"femme", hair:"long",    hairColor:"#6e4a2f", beard:"none" },
    { id:"sub-5", name:"Sujet (5)", sub:"Invité / corpulence",     height:1.79, shoulders:0.48, headR:0.104, sex:"homme", hair:"afro",    hairColor:"#171310", beard:"stubble" },
    { id:"sub-6", name:"Sujet (6)", sub:"Invitée / lunettes",      height:1.67, shoulders:0.42, headR:0.097, sex:"femme", hair:"chignon", hairColor:"#9c6b3e", beard:"none", glasses:1 },
  ];
  const SKINS = ["#e9bd9d","#d9a17c","#bd8258","#94603c","#63412a"];
  const SHIRTS = ["#4a6d8c","#7c4a5e","#5e7c4a","#8c7a4a","#54585f","#7d5a8c","#b0b4bb"];

  /* Coiffures (rendu aperçu) */
  const HAIRS = [
    { id:"court",   name:"Court" },
    { id:"mi-long", name:"Mi-long" },
    { id:"long",    name:"Long" },
    { id:"carre",   name:"Carré" },
    { id:"pixie",   name:"Pixie" },
    { id:"boucle",  name:"Boucles" },
    { id:"afro",    name:"Afro" },
    { id:"chignon", name:"Chignon" },
    { id:"queue",   name:"Queue-de-cheval" },
    { id:"ras",     name:"Ras" },
  ];
  const HAIR_COLORS = ["#2c2620","#4a3527","#6e4a2f","#9c6b3e","#c9a05a","#e0c078","#8c8c94","#d8d8dc","#7a3b28","#171310"];
  const BEARDS = [
    { id:"none",      name:"Aucune" },
    { id:"stubble",   name:"Barbe de 3 jours" },
    { id:"courte",    name:"Barbe courte" },
    { id:"fornie",    name:"Barbe fournie" },
    { id:"moustache", name:"Moustache" },
  ];
  const SEXES = [
    { id:"homme", name:"Homme" },
    { id:"femme", name:"Femme" },
  ];
  /* R15 : postures du sujet — id = clé meshmannequin POSE_CHAINS/POSE_ANCHORS
     (déformations + ancrages) ; name = libellé UI. L'ordre suit le menu. */
  const POSES = [
    { id:"debout",       name:"Debout" },
    { id:"brasBas",      name:"Bras le long du corps" },
    { id:"brasCroises",  name:"Bras croisés" },
    { id:"assis",        name:"Assis" },
    { id:"assisBrasBas", name:"Assis, bras le long du corps" },
    { id:"allonge",      name:"Allongé sur le dos" },
  ];

  /* ─────────── Mobilier ───────────
     assise : seatH = hauteur d'assise (m) — nourrit la hauteur des yeux
     du sujet assis (Light.headHeightOf) et le dessin 3D ; back = dossier. */
  const FURNITURE = [
    { id:"sofa2",        name:"Canapé 2 places", cat:"assise",  shape:"rect",    w:1.80, d:0.88, color:"#5a4a63", seatH:0.42, back:true },
    { id:"armchair",     name:"Fauteuil",        cat:"assise",  shape:"rect",    w:0.84, d:0.84, color:"#5f5347", seatH:0.45, back:true },
    { id:"chair",        name:"Chaise",          cat:"assise",  shape:"rect",    w:0.46, d:0.52, color:"#4d5560", seatH:0.45, back:true },
    { id:"stool",        name:"Tabouret",        cat:"assise",  shape:"circle",  w:0.36, d:0.36, color:"#6b5138", seatH:0.46 },
    { id:"stool-haut",   name:"Tabouret de bar", cat:"assise",  shape:"circle",  w:0.38, d:0.38, color:"#57504a", seatH:0.75 },
    { id:"coffee-table", name:"Table basse",     cat:"table",   shape:"rect",    w:1.10, d:0.60, color:"#6b573f" },
    { id:"table",        name:"Table",           cat:"table",   shape:"rect",    w:1.60, d:0.85, color:"#6b573f" },
    { id:"round-table",  name:"Table ronde",     cat:"table",   shape:"circle",  w:1.30, d:1.30, color:"#5f5347" },
    { id:"desk",         name:"Bureau",          cat:"table",   shape:"rect",    w:1.50, d:0.75, color:"#4f5a66" },
    { id:"podium",       name:"Commodo",         cat:"table",   shape:"rect",    w:0.90, d:0.50, color:"#57504a" },
    { id:"bookshelf",    name:"Bibliothèque",    cat:"decor",   shape:"rect",    w:1.60, d:0.36, color:"#54463a" },
    { id:"plant",        name:"Plante",          cat:"decor",   shape:"circle",  w:0.60, d:0.60, color:"#4a7a4f" },
    { id:"rug",          name:"Tapis",           cat:"decor",   shape:"rect",    w:2.20, d:1.60, color:"#6e5a6e", alpha:0.45 },
    { id:"cyclorama",    name:"Cyc / fond",      cat:"decor",   shape:"cyc",     w:3.00, d:0.55, color:"#c9ccd2" },
    { id:"black-wall",   name:"Rideau noir",     cat:"decor",   shape:"rect",    w:3.00, d:0.14, color:"#1c1d21" },
    { id:"monitor",      name:"Moniteur",        cat:"decor",   shape:"rect",    w:0.55, d:0.38, color:"#23262c", screen:true },
  ];

  /* ─────────── Matériel / accessoires ───────────
     Réflecteurs classés par marque ; faces offertes par modèle
     (argent, blanc, or/doré, noir = masque, diffusion translucide).
     Panneaux rectangulaires debout : ph = hauteur.            */
  const FACES5 = ["argent", "blanc", "or", "noir", "diffusion"];
  const GEAR = [
    { id:"reflector",    brand:"Générique", name:"Réflecteur Ø1,1",        sub:"Renvoi la lumière",       shape:"circle", w:1.10, d:1.10, bounce:true, faces:["argent","blanc","or","noir"] },
    { id:"ref-ll-91",    brand:"Lastolite", name:"Disque 91 cm TriGrip",   sub:"5 faces · poignées",      shape:"circle", w:0.91, d:0.91, bounce:true, faces:FACES5 },
    { id:"ref-ll-110",   brand:"Lastolite", name:"Disque 110 cm 5-en-1",   sub:"5 faces",                 shape:"circle", w:1.10, d:1.10, bounce:true, faces:FACES5 },
    { id:"ref-ll-152",   brand:"Lastolite", name:"Disque 152 cm 5-en-1",   sub:"5 faces",                 shape:"circle", w:1.52, d:1.52, bounce:true, faces:FACES5 },
    { id:"ref-nw-80",    brand:"Neewer",    name:"Disque 80 cm 5-en-1",    sub:"5 faces · poignée",       shape:"circle", w:0.80, d:0.80, bounce:true, faces:FACES5 },
    { id:"ref-nw-110",   brand:"Neewer",    name:"Disque 110 cm 5-en-1",   sub:"5 faces",                 shape:"circle", w:1.10, d:1.10, bounce:true, faces:FACES5 },
    { id:"ref-nw-150",   brand:"Neewer",    name:"Disque 150 cm 5-en-1",   sub:"5 faces",                 shape:"circle", w:1.50, d:1.50, bounce:true, faces:FACES5 },
    { id:"ref-nw-p1520", brand:"Neewer",    name:"Panneau 150×200 5-en-1", sub:"5 faces · rectangulaire", shape:"rect",   w:1.50, d:0.10, ph:2.00, bounce:true, faces:FACES5 },
    { id:"ref-in-110",   brand:"Interfit",  name:"Disque 110 cm 5-en-1",   sub:"5 faces",                 shape:"circle", w:1.10, d:1.10, bounce:true, faces:FACES5 },
    { id:"ref-in-152",   brand:"Interfit",  name:"Disque 152 cm 5-en-1",   sub:"5 faces",                 shape:"circle", w:1.52, d:1.52, bounce:true, faces:FACES5 },
    { id:"ref-gd-80",    brand:"Godox",     name:"Disque 80 cm 5-en-1",    sub:"5 faces",                 shape:"circle", w:0.80, d:0.80, bounce:true, faces:FACES5 },
    { id:"ref-gd-110",   brand:"Godox",     name:"Disque 110 cm 5-en-1",   sub:"5 faces",                 shape:"circle", w:1.10, d:1.10, bounce:true, faces:FACES5 },
    { id:"ref-gd-p1218", brand:"Godox",     name:"Panneau 120×180 5-en-1", sub:"5 faces · rectangulaire", shape:"rect",   w:1.20, d:0.10, ph:1.80, bounce:true, faces:FACES5 },
    { id:"ref-p90120",   brand:"Générique", name:"Panneau 90×120",         sub:"Renvoi blanc / argent",   shape:"rect",   w:0.90, d:0.10, ph:1.20, bounce:true, faces:["blanc","argent"] },
    { id:"ref-gd-p1015", brand:"Godox",     name:"Panneau 100×150 5-en-1", sub:"5 faces · rectangulaire", shape:"rect",   w:1.00, d:0.10, ph:1.50, bounce:true, faces:FACES5 },
    { id:"ref-wc-110",   brand:"Westcott",  name:"Disque 110 cm (43\")",   sub:"Argent / blanc / noir",   shape:"circle", w:1.10, d:1.10, bounce:true, faces:["argent","blanc","noir"] },
    { id:"flag",       brand:"Générique", name:"Drapeau noir",     sub:"Coupe la lumière",   shape:"rect",    w:1.20, d:0.08, block:1, ph:1.70 },
    { id:"flag-44",    brand:"Générique", name:"Drapeau 4×4",      sub:"Cut grip (1,2 m)",   shape:"rect",    w:1.22, d:0.08, block:1, ph:1.80 },
    { id:"flag-22",    brand:"Générique", name:"Drapeau 2×2",      sub:"Cut compact",        shape:"rect",    w:0.62, d:0.07, block:1, ph:1.50 },
    { id:"floppy",     brand:"Générique", name:"Floppy 1,2 m",     sub:"Anti-overflow",      shape:"rect",    w:1.20, d:0.09, block:1, ph:1.90 },
    { id:"scrim",      brand:"Générique", name:"Soie / scrims",    sub:"Diffuse (÷2)",       shape:"rect",    w:1.20, d:0.09, block:1, ph:1.90, transmit:0.55 },
    { id:"scrim-full", brand:"Générique", name:"Full scrim 12×12", sub:"Diffuse (÷2) · 3,6 m", shape:"rect",  w:3.60, d:0.10, block:1, ph:2.60, transmit:0.55 },
    { id:"scrim-half", brand:"Générique", name:"Half scrim 12×6",  sub:"Diffuse (÷2) · 1,8 m", shape:"rect",  w:1.80, d:0.09, block:1, ph:2.00, transmit:0.55 },
    { id:"frame-diff", brand:"Générique", name:"Cadre diffusion",  sub:"Toile translucide 4×4", shape:"rect", w:1.22, d:0.09, block:1, ph:1.60, transmit:0.75 },
    { id:"cutter-bash", brand:"Générique", name:"Cutter bash", sub:"Cut bas · drapeau incliné", shape:"rect", w:1.20, d:0.08, block:1, ph:1.70, cutTilt:true },
    { id:"umb-d",      brand:"Générique", name:"Ombrelle UMB-D",   sub:"Parapluie + pied",   shape:"circle",  w:0.85, d:0.85, bounce:true, faces:["blanc","argent","noir"] },
    { id:"vflat-44",   brand:"Générique", name:"Chats & taquets",  sub:"Blanc / noir 4×4",   shape:"rect",    w:1.22, d:0.08, ph:1.22, bounce:true, faces:["blanc","noir"] },
    { id:"bounce-1010",brand:"Générique", name:"Panneau renvoi 1×1", sub:"Polystyrène debout", shape:"rect",  w:1.00, d:0.08, ph:1.00, bounce:true, faces:["blanc","or","argent"] },
    { id:"tripod",     brand:"Générique", name:"Trépied",          sub:"Pied / perche",      shape:"tripod",  w:0.60, d:0.60 },
    { id:"boom",       brand:"Générique", name:"Micro-panicaut",   sub:"Perche microphone",  shape:"boom",    w:0.95, d:0.95 },
    { id:"mic-stand",  brand:"Générique", name:"Micro sur pied",   sub:"Podcast / voix",     shape:"micstand",w:0.50, d:0.50 },
    { id:"apple-box",  brand:"Générique", name:"Brique",           sub:"Apple box",          shape:"rect",    w:0.32, d:0.46, block:0, low:true },
    { id:"sandbag",    brand:"Générique", name:"Sac de lest",      sub:"Sécurité",           shape:"rect",    w:0.55, d:0.26, low:true },
    { id:"cart",       brand:"Générique", name:"Table roulotte",   sub:"Logistique",         shape:"rect",    w:1.20, d:0.50, color:"#3f4a55" },
    { id:"c-stand",    brand:"Générique", name:"C-stand",          sub:"Perche grip",        shape:"cstand",  w:0.90, d:0.90 },
    { id:"combo-stand",brand:"Générique", name:"Combo stand",      sub:"Perche 12×12 (3,6 m)", shape:"cstand", w:1.20, d:1.20 },
    { id:"magic-leg",  brand:"Générique", name:"Magic leg",        sub:"Trépied bas",        shape:"tripod",  w:0.45, d:0.45 },
    /* §5.3 pratiques visibles (2026-12-20) : matériel de décor qui ÉMET
       vraiment — source ponctuelle isotrope E = lm/(4π·d²), sans faisceau
       ni orientation. Halo sur le plan, lueur en 3D, contribution au
       visage via practicalContribs (petite : 800 lm à 1,5 m ≈ 2,8 %). */
    { id:"lampe-chevet", brand:"Décor", name:"Lampe de chevet",     sub:"Pratique · 800 lm",   shape:"rect", w:0.30, d:0.30, emit:{ lm:800,  cct:2700, color:"#ffc27a", h:0.55 } },
    { id:"neon",         brand:"Décor", name:"Enseigne néon",       sub:"Pratique · 350 lm",   shape:"rect", w:0.80, d:0.12, emit:{ lm:350,  cct:2200, color:"#ff7ab0", h:1.55 } },
    { id:"tube-ledo",    brand:"Décor", name:"Tube Ledo",           sub:"Pratique · 2400 lm",  shape:"rect", w:0.42, d:0.10, emit:{ lm:2400, cct:3200, color:"#ffd9a8", h:1.20 } },
    { id:"guirlande",    brand:"Décor", name:"Guirlande lumineuse", sub:"Pratique · 500 lm",   shape:"rect", w:0.60, d:0.10, emit:{ lm:500,  cct:2400, color:"#ffca8a", h:0.90 } },
    /* §5.10 chemins/câbles : nappe plate posée sur les passages — si elle
       croise un couloir caméra → sujet, avertissement ⚠ (bilan + plan) */
    { id:"nappe-cables", brand:"Générique", name:"Nappe de câbles", sub:"Passage au sol · 1,2 m", shape:"rect", w:1.20, d:0.18 },
    /* §5.x électrique (redo Blushtools, 2026-12-24) : prises posées au plan —
       repères d'alimentation. Chaque lumière SUR SECTEUR tire sa rallonge de
       la prise la plus proche (DATA.cordPlan) → section « Rallonges » du
       matériel. La prise elle-même n'est pas transportée (infra murale). */
    { id:"outlet-16", brand:"Élec", name:"Prise murale 16 A", sub:"230 V · 16 A",           shape:"outlet", w:0.16, d:0.09, cap:16 },
    { id:"outlet-32", brand:"Élec", name:"Prise murale 32 A", sub:"230 V · 32 A (battement)", shape:"outlet", w:0.22, d:0.11, cap:32 },
    /* redo Blushtools P4a (2026-12-24) : éléments plateau — rigging
       overhead (truss, goalpost), mouvement caméra (voie, jib, slider),
       annotation (note fléchée) et élec lourde (groupes, lunchbox). Shapes
       dédiées : drawGear 2D + chaîne 3D + GEAR_H. La note est une annotation
       comme les prises : écartée du transport (matLines). */
    { id:"truss-3",     brand:"Grip",      name:"Truss aluminium 3 m", sub:"Overhead · lumière suspendue", shape:"truss",     w:3.00, d:0.30, transmit:0.7 },
    { id:"goalpost",    brand:"Grip",      name:"Goalpost (perche)",   sub:"2 pieds + perche 2 m",         shape:"goalpost",  w:2.00, d:0.50, transmit:0.5 },
    { id:"track-3",     brand:"Mouvement", name:"Voie dolly 3 m",      sub:"Dolly track · traversée",      shape:"track",     w:3.00, d:0.30 },
    { id:"jib",         brand:"Mouvement", name:"Jib",                 sub:"Mouvement caméra vertical",    shape:"jib",       w:2.20, d:0.60 },
    { id:"slider-1",    brand:"Mouvement", name:"Slider 1 m",          sub:"Traverse caméra courte",       shape:"slider",    w:1.00, d:0.16 },
    { id:"note-flchee", brand:"Générique", name:"Note fléchée",        sub:"Annotation du plan",           shape:"note",      w:0.90, d:0.34 },
    { id:"gen-plant",   brand:"Élec",      name:"Groupe sur remorque", sub:"750 A · alim. plateau",        shape:"generator", w:1.60, d:0.85, cap:750 },
    { id:"gen-truck",   brand:"Élec",      name:"Groupe sur camion",   sub:"1400 A · grosses charges",     shape:"generator", w:2.60, d:1.00, cap:1400 },
    { id:"distro-6",    brand:"Élec",      name:"Lunchbox 6 sorties",  sub:"6 × 16 A · entrée 63 A",       shape:"distro",    w:0.60, d:0.35, cap:63 },
    { id:"distro-12",   brand:"Élec",      name:"Lunchbox 12 sorties", sub:"12 × 16 A · entrée 125 A",     shape:"distro",    w:0.80, d:0.40, cap:125 },
    /* Élec léger (R1, 2026-12-25) : multiprise (source à part entière —
       chaîne prise → multiprise → lumière comme un lunchbox), réels et
       power banks (références de transport). */
    { id:"strip-4",     brand:"Élec",      name:"Multiprise 4 postes", sub:"230 V · 4 × 16 A",               shape:"distro",    w:0.45, d:0.22, cap:16, outs:4 },
    { id:"reel-25",     brand:"Élec",      name:"Rallonge 25 m",       sub:"enrouleur 16 A · 2,5 mm²",       shape:"reel",      w:0.55, d:0.45, cap:16 },
    { id:"reel-50",     brand:"Élec",      name:"Rallonge 50 m",       sub:"enrouleur 32 A · 6 mm²",         shape:"reel",      w:0.70, d:0.55, cap:32 },
    { id:"bank-99",     brand:"Élec",      name:"Power bank 99 Wh",    sub:"batterie nomade · cabine",       shape:"bank",      w:0.35, d:0.25 },
    { id:"bank-v230",   brand:"Élec",      name:"Power bank V-mount 230 Wh", sub:"alim. lumière · plateau",  shape:"bank",      w:0.28, d:0.18 },
  ];

  /* ─────────── Vestiaire (R17, 2026-12-27) ───────────
     Menus déroulants pour habiller le sujet : haut (style + couleur),
     bas (style + couleur), lunettes (par style). Les couleurs passent
     par le colorRow existant (nuancier + couleur libre) — l'éclairage
     se simule sur ces couleurs. sleeve = longueur de couverture,
     partagée par le masque de la maille et les silhouettes 2,5D.  */
  const TOPS = [
    { id:"tee-shirt", name:"Tee-shirt",        sleeve:"courte" },
    { id:"polo",      name:"Polo",             sleeve:"courte" },
    { id:"chemise",   name:"Chemise",          sleeve:"longue" },
    { id:"pull",      name:"Pull",             sleeve:"longue" },
    { id:"veste",     name:"Veste",            sleeve:"longue" },
    { id:"costume",   name:"Veste de costume", sleeve:"longue" },
  ];
  const BOTTOMS = [
    { id:"pantalon",  name:"Pantalon",         sleeve:"longue" },
    { id:"jean",      name:"Jean",             sleeve:"longue" },
    { id:"chino",     name:"Chino",            sleeve:"longue" },
    { id:"short",     name:"Short",            sleeve:"courte" },
  ];
  const GLASSES = [
    { id:"",          name:"Aucune" },
    { id:"classiques",name:"Classiques" },
    { id:"solaires",  name:"Solaires" },
    { id:"aviateur",  name:"Aviateur" },
    { id:"cadres",    name:"Cadrés" },
  ];
  const BOT_COLORS = ["#3a3f4a","#2c3e50","#5d4a36","#4a4e54","#1f2933","#6b4f4f","#3d4a3a","#7d7f86"];
  /* Pose des bras du sujet (2026-12-20) */
  const ARMS = [
    { id:"bas",   name:"Le long du corps" },
    { id:"leves", name:"Levés, mains devant" },
  ];
  const SURFACE_FR = { argent:"Argent", blanc:"Blanc", or:"Or (doré)", noir:"Noir (masque)", diffusion:"Diffusion (translucide)" };

  /* ─────────── Recherche rapide ─────────── */
  const lightById = Object.fromEntries(LIGHTS.map(l => [l.id, l]));
  const modById   = Object.fromEntries(MODIFIERS.map(m => [m.id, m]));
  const gelById   = Object.fromEntries(GELS.map(g => [g.id, g]));
  const camById   = Object.fromEntries(CAMERAS.map(c => [c.id, c]));
  const subById   = Object.fromEntries(SUBJECTS.map(s => [s.id, s]));
  const furnById  = Object.fromEntries(FURNITURE.map(f => [f.id, f]));
  const gearById  = Object.fromEntries(GEAR.map(g => [g.id, g]));
  /* Pieds susceptibles de porter un réflecteur (item 15, 2026-12-20) */
  const STAND_IDS = ["c-stand", "combo-stand", "magic-leg", "boom", "mic-stand", "tripod"];
  /* (#30) pieds qui se lestent (sacs de lest : bilan, checklist matériel,
     pas-à-pas) — sous-ensemble de STAND_IDS : perche micro et trépied
     photo ne se lestent pas */
  const STAND_BAG_IDS = ["c-stand", "combo-stand", "magic-leg", "boom"];
  const lensById  = Object.fromEntries(LENSES.map(l => [l.id, l]));

  /* Fabrique d'éléments */
  let _uid = 0;
  const uid = () => "el-" + Date.now().toString(36) + "-" + (++_uid).toString(36);

  function makeElement(kind, defId, x, y) {
    const el = { id: uid(), kind, defId, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0 };
    switch (kind) {
      case "subject": {
        const d = subById[defId];
        Object.assign(el, {
          name: d.name, height: d.height, shoulders: d.shoulders, headR: d.headR,
          skin: SKINS[0], shirt: SHIRTS[0], rot: Math.PI,
          top: "tee-shirt",      /* R17 : style du haut (DATA.TOPS) */
          bottom: "pantalon",    /* R17 : style du bas (DATA.BOTTOMS) */
          bottomColor: BOT_COLORS[0], /* R17 : couleur du bas */
          sex: d.sex || "homme",
          glasses: d.glasses ? "classiques" : "", /* R17 : lunettes par style (DATA.GLASSES) */
          hair: d.hair || "court", hairColor: d.hairColor || "#2c2620", beard: d.beard || "none",
          pose: "debout",   /* it8/R15 : posture (DATA.POSES — hauteur des yeux + maille) */
          seat: "",         /* nuit 2026-12-20 : assise choisie (furniture) */
          arms: "bas",      /* 2026-12-20 : pose des bras */
          guides: true,     /* V6 2026-12-20 : repères de cadrage (aperçu) */
        });
        break;
      }
      case "camera": {
        const d = camById[defId];
        Object.assign(el, {
          name: d.brand + " " + d.name, label: "",
          sensor: d.sensor.slice(),
          lens: d.lens, lensName: d.lensName, lensId: "",
          aspect: "16:9", iso: 800, aperture: 2.8, shutter: "1/50",
          camHeight: d.height, mount: d.mounts[0],
          focus: 0,         /* it8 : mise au point manuelle (0 = auto sujet) */
          nd: 0,            /* it9 : filtre ND en IL (0 = aucun) */
          profile: BRAND_PROFILE[d.brand] || "709",  /* it11 : profil d'image */
          lensMount: d.lensMount || "—",
          acc: [],           /* accessoires caméra (carte, trépied, micro…) */
          battId: "",        /* batterie V-lock/Gold-mount/NP-F (item 12) */
          wbK: 0,            /* balance des blancs : 0 = auto (item 14) */
        });
        break;
      }
      case "light": {
        const d = lightById[defId];
        Object.assign(el, {
          name: d.brand + " " + d.name,
          modelId: defId, power: 80, cct: d.cct[0] === d.cct[1] ? d.cct[0] : 5600,
          modifier: "bare", gel: "none", silk: false,
          height: 2.20, tilt: 18,
          on: true, beamOverride: 0,
          rgbMode: false, r: [1, 1, 1],
          pwrMode: "auto", battId: "",   /* alimentation : auto = défaut constructeur */
        });
        if (d.sun) { el.sunAz = 215; el.sunAlt = 35; el.sunCond = "clear"; el.sunSky = true; }   /* §5.2 soleil + ciel (2026-12-24) */
        break;
      }
      case "furniture": {
        const d = furnById[defId];
        Object.assign(el, { name: d.name, w: d.w, d: d.d, color: d.color || "#5a5f68" });
        break;
      }
      case "gear": {
        const d = gearById[defId];
        Object.assign(el, {
          name: (d.brand && d.brand !== "Générique" ? d.brand + " " : "") + d.name,
          w: d.w, d: d.d, height: 1.30,
          surface: (d.faces && d.faces[0]) || "argent",
        });
        /* Nuit 2026-12-20 : hauteurs par famille (magic leg bas, combo
           12×12 plus haut, pied micro comme GEAR_H) */
        if (d.shape === "boom")     { el.arm = 0.95; }
        if (d.shape === "tripod")   { el.height = d.id === "magic-leg" ? 0.90 : 1.50; el.payload = ""; }
        if (d.shape === "cstand")   { el.height = d.id === "combo-stand" ? 2.60 : 2.10; }  /* it10 : perche grip */
        if (d.shape === "micstand") { el.height = 1.45; }
        if (d.shape === "outlet")   { el.height = 0.30; }   /* plaque murale basse */
        /* redo Blushtools P4a : hauteurs des shapes plateau */
        if (d.shape === "truss")    { el.height = 3.60; }   /* overhead */
        if (d.shape === "goalpost") { el.height = 3.00; }
        if (d.shape === "jib")      { el.height = 1.80; }
        if (d.shape === "track")    { el.height = 0.05; }
        if (d.shape === "slider")   { el.height = 0.35; }
        if (d.shape === "note")     { el.noteTxt = ""; el.height = 0.01; }
        if (d.shape === "generator"){ el.height = (d.cap || 0) >= 1000 ? 1.80 : 1.10; }
        if (d.shape === "distro")   { el.height = 0.45; }
        /* R1 (2026-12-25) : réels et power banks au sol */
        if (d.shape === "reel")     { el.height = 0.50; }
        if (d.shape === "bank")     { el.height = 0.25; }
        /* R2 (2026-12-25) : tissu block (drapeaux, floppy, soies, cadres) —
           hauteur sur pied = ph du catalogue (aligné GEAR_H, pilote l'occultation) */
        if (d.block === 1 && !d.bounce) el.height = d.ph || 1.5;
        /* Item 15 (2026-12-20) : réflecteur — hauteur réglable (disque :
           centre, rendu depuis l'aube 0,45 + rayon ; panneau : hauteur
           totale) + standId = pied couplé ("" = pied intégré) */
        if (d.bounce) {
          el.height = d.ph ? d.ph : +(0.45 + (d.w || 1.1) / 2).toFixed(2);
          el.standId = "";
        }
        if (STAND_IDS.indexOf(d.id) >= 0) el.holdId = "";
        if (d.emit) { el.emitOn = true; }   /* §5.3 pratiques visibles */
        break;
      }
    }
    return el;
  }

  /* ─────────── Entrées de palette (triées par marque) ─────────── */
  const brandOrder = ls => {
    /* ordre d'apparition des marques dans le catalogue */
    const seen = [];
    for (const l of ls) if (!seen.includes(l.brand)) seen.push(l.brand);
    return seen;
  };
  /* Listings alphabétiques (2026-12-20) : ordre A→Z FR, naturel sur les
     nombres (98 avant 150). byName trie des objets {name}, byNameStr des
     chaînes, byOpt des paires [valeur, libellé] d'options de select. */
  const byName = (a, b) => (a.name || "").localeCompare(b.name || "", "fr", { numeric: true });
  const byNameStr = (a, b) => String(a).localeCompare(String(b), "fr", { numeric: true });
  const byOpt = (a, b) => a[1].localeCompare(b[1], "fr", { numeric: true });
  const byBrand = (ls, nameOf) => {
    const out = [];
    for (const b of brandOrder(ls)) {
      for (const l of ls.filter(x => x.brand === b)) out.push({ grp: b, ...nameOf(l) });
    }
    return out;
  };

  const PALETTE = [
    /* R20 : un seul preset dans l'onglet — « ➕ Ajouter un sujet » ajoute
       les 6 en rotation (addSubjectQuick) ; les 6 n'avaient rien de distinct. */
    { tab:"Sujets", items: SUBJECTS.slice(0, 1).map(s => ({ kind:"subject", defId:s.id, name:s.name, sub:s.sub })) },
    { tab:"Caméras", items: byBrand(CAMERAS, c => ({ kind:"camera", defId:c.id, name:c.name, sub:c.sub + " · " + (c.lensMount || "—") })) },
    { tab:"Lumières", items: [] }, // rempli ci-dessous
    { tab:"⚡ Élec", items: [] },   // rempli ci-dessous (R1, 2026-12-25)
    { tab:"Mobilier", items: FURNITURE.map(f => ({ kind:"furniture", defId:f.id, name:f.name, sub:f.cat })) },
    { tab:"Matériel", items: [] }, // rempli ci-dessous
  ];
  PALETTE[2].items = byBrand(LIGHTS, l => ({ kind:"light", defId:l.id, name:l.name, sub:l.watts + " W · " + (KIND_FR[l.kind] || l.kind) }));
  PALETTE[2].groups = brandOrder(LIGHTS);   /* séparateurs par marque */
  /* Onglet ⚡ Élec (R1, 2026-12-25) : toute l'alimentation regroupe au même
     endroit — elle dormait éparpillée A→Z au milieu des 53 items de
     « Matériel ». La nappe de câbles (marque Générique) rejoint l'onglet. */
  const isElec = g => g.brand === "Élec" || g.id === "nappe-cables";
  PALETTE[3].items = GEAR.filter(isElec).map(g => ({
    kind: "gear", defId: g.id, name: g.name, sub: g.sub || "",
  }));
  PALETTE.find(p => p.tab === "Matériel").items = byBrand(GEAR.filter(g => !isElec(g)), g => ({
    kind: "gear", defId: g.id, name: g.name,
    sub: g.bounce
      ? (g.ph ? Math.round(g.w * 100) + "×" + Math.round(g.ph * 100) + " cm · " : "Ø " + Math.round(g.w * 100) + " cm · ") + (g.faces ? g.faces.length + " faces" : "")
      : (g.sub || ""),
  }));
  /* Listings alphabétiques (2026-12-20) : chaque onglet de palette est
     trié par nom affiché — les séparateurs de marque laissent place à
     l'ordre A→Z (buildPalette rend une liste plate). */
  for (const p of PALETTE) p.items.sort(byName);

  /* Libellés humains */
  const KIND_LABEL = {
    subject:"Sujet", camera:"Caméra", light:"Lumière", furniture:"Mobilier", gear:"Matériel",
  };
  const GEAR_SHAPE = Object.fromEntries(GEAR.map(g => [g.id, g.shape]));
  const FURN_SHAPE = Object.fromEntries(FURNITURE.map(f => [f.id, f.shape]));
  const ASPECT_V = Object.fromEntries(ASPECTS.map(a => [a.id, a.v]));

  /* Groupes d'objectifs par marque (optgroup inspecteur) */
  const lensGroups = (() => {
    const out = [];
    for (const b of [...brandOrder(LENSES)].sort(byNameStr)) {
      out.push([b, LENSES.filter(l => l.brand === b)
        .map(l => [l.id, l.name + (l.mmMin ? " · f/" + String(l.f).replace(".", ",") : " T" + String(l.f).replace(".", ","))])
        .sort(byOpt)]);
    }
    return out;
  })();
  /* Groupes de caméras par marque */
  const camGroups = (() => {
    const out = [];
    for (const b of [...brandOrder(CAMERAS)].sort(byNameStr)) {
      out.push([b, CAMERAS.filter(c => c.brand === b)
        .map(c => [c.id, c.name + " — " + c.sub])
        .sort(byOpt)]);
    }
    return out;
  })();
  /* Groupes de lumières par marque */
  const lightBrandGroups = (() => {
    const out = [];
    for (const b of [...brandOrder(LIGHTS)].sort(byNameStr)) {
      out.push([b, LIGHTS.filter(l => l.brand === b)
        .map(l => [l.id, l.name + " — " + l.watts + " W"])
        .sort(byOpt)]);
    }
    return out;
  })();
  /* Groupes de profils d'image par marque (it11) */
  const profileGroups = (() => {
    /* « Pas de profil » (none) en tête de liste : sélectionnable sur
       n'importe quelle caméra, image neutre. */
    const out = [["—", [["none", "Pas de profil"]]]];
    for (const b of [...brandOrder(PICT_PROFILES)].sort(byNameStr)) {
      out.push([b, PICT_PROFILES.filter(p => p.brand === b)
        .map(p => [p.id, p.name])
        .sort(byOpt)]);
    }
    return out;
  })();

  /* ─────────── Alimentation (bilan électrique, nuit 2026-12-20) ───────────
     S = secteur 230 V (breakers/distro), V = V-mount 14,4 V,
     P = batterie intégrée ou NP-F. Par défaut : S. */
  const PWR_V = ("arri-l10c arri-l3c aputure-ls-25 aputure-ls-300d aputure-ls-300x"
    + " aputure-amaran-60d aputure-amaran-60ds aputure-amaran-60xs"
    + " aputure-amaran-100d aputure-amaran-100x aputure-amaran-200d"
    + " aputure-amaran-200s aputure-amaran-200x aputure-amaran-300d"
    + " aputure-amaran-300x aputure-amaran-300c aputure-amaran-p60x"
    + " aputure-amaran-p150x aputure-amaran-p200x aputure-amaran-p300x"
    + " aputure-nova-p300c aputure-f22c"
    + " nanlite-forza-300 nanlite-forza-60b nanlite-fs-60b nanlite-fc-60b"
    + " nanlite-pavoslim-60c nanlite-pavoslim-120c"
    + " nanlux-evoke-200 astera-titan astera-titan-2 astera-helix-40"
    + " godox-vl300 godox-vl150 godox-kp300b profoto-d2").split(/\s+/);
  const PWR_P = ("godox-ml60b nanlite-litostar-5 smallrig-rm120 profoto-b10x"
    + " profoto-b1x nanlite-pavotube-30c nanlite-pavotube-60c aputure-mc"
    + " amaran-ace-25c").split(/\s+/); /* audit (g) : Ace 25c = batterie NP-F */
  const _pwrV = new Set(PWR_V), _pwrP = new Set(PWR_P);
  const pwrOf = id => (_pwrP.has(id) ? "P" : (_pwrV.has(id) ? "V" : "S"));

  /* ─────────── Catalogue batteries (2026-12-20) ───────────
     Chaque lumière peut être forcée sur batterie : le modèle choisi
     rejoint la checklist plateau (bilan + fiche équipe). wh = énergie
     nominale, kg = poids. Défauts de classe sans modèle choisi :
     V-mount → vm-98, NP-F → npf-72, secteur → gm-288 (gold mount
     pour les heads gourmands). */
  const BATTERIES = [
    { id: "vm-98",  name: "V-mount 98 Wh",    mount: "V-mount",    wh: 98,  kg: 0.72 },
    { id: "vm-150", name: "V-mount 150 Wh",   mount: "V-mount",    wh: 150, kg: 1.10 },
    { id: "vm-230", name: "V-mount 230 Wh",   mount: "V-mount",    wh: 230, kg: 1.60 },
    { id: "gm-150", name: "Gold-mount 150 Wh", mount: "Gold-mount", wh: 150, kg: 1.70 },
    { id: "gm-288", name: "Gold-mount 288 Wh", mount: "Gold-mount", wh: 288, kg: 2.20 },
    { id: "npf-72", name: "NP-F 72 Wh",       mount: "NP-F",       wh: 72,  kg: 0.35 },
  ];
  const battById = Object.fromEntries(BATTERIES.map(b => [b.id, b]));
  const BATT_DEF = { V: "vm-98", P: "npf-72", S: "gm-288" };
  /* Batterie d'une lumière (null si ni batterie ni V-mount) : modèle
     choisi, sinon le défaut de classe. Le V-mount a toujours batterie. */
  const battOf = el => {
    if (!el || el.kind !== "light") return null;
    const p = pwrOf(el.modelId);
    if (el.pwrMode === "secteur") return null;
    if (el.pwrMode !== "batterie" && p !== "V") return null;
    return battById[el.battId] || battById[BATT_DEF[p]] || BATTERIES[0];
  };
  /* Classe d'alimentation effective : S/V/P (défaut constructeur) ou
     B (batterie externe forcée sur lumière non V-mount). */
  const pwrEffOf = el => {
    const p = pwrOf(el.modelId);
    if (el.pwrMode === "secteur") return "S";
    if (el.pwrMode === "batterie") return p === "V" ? "V" : "B";
    return p;
  };

  /* ─────────── Position solaire (R2, 2026-12-25 — inspire Helios) ───────────
     Azimut VRAI (cap boussole depuis le Nord, 0→360) + hauteur solaire pour
     une date/heure locale et un lieu (lat/lon en degrés, lon Est positif).
     Algorithme NOAA simplifié (série de Meeus tronquée) : précision ~0,1° —
     largement assez pour la previz (réfraction non corrigée).
     dMs = ms epoch du Date local (new Date(y, m-1, d, h, min)). */
  const sunPos = (dMs, lat, lon) => {
    const rad = Math.PI / 180;
    const jd = dMs / 86400000 + 2440587.5;
    const n = jd - 2451545.0;                        /* jours depuis J2000 */
    const L = (280.460 + 0.9856474 * n) % 360;       /* longitude moyenne */
    const g = (357.5291 + 0.9856003 * n) % 360;      /* anomalie moyenne */
    const lam = L + 1.915 * Math.sin(g * rad) + 0.020 * Math.sin(2 * g * rad);
    const e = 23.439 - 0.0000004 * n;                /* obliquité écliptique */
    let ra = Math.atan2(Math.cos(e * rad) * Math.sin(lam * rad), Math.cos(lam * rad)) / rad;
    if (ra < 0) ra += 360;
    const dec = Math.asin(Math.sin(e * rad) * Math.sin(lam * rad)) / rad;
    let gmst = (280.46061837 + 360.98564736629 * n) % 360;
    if (gmst < 0) gmst += 360;
    let H = (gmst + lon - ra) % 360;                 /* angle horaire local */
    if (H < 0) H += 360;
    if (H > 180) H -= 360;
    const sinAlt = Math.sin(lat * rad) * Math.sin(dec * rad) +
                   Math.cos(lat * rad) * Math.cos(dec * rad) * Math.cos(H * rad);
    const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) / rad;
    let A = Math.acos(Math.max(-1, Math.min(1,
      (Math.sin(dec * rad) - Math.sin(lat * rad) * sinAlt) /
      (Math.cos(lat * rad) * Math.cos(alt * rad))))) / rad;
    if (Math.sin(H * rad) > 0) A = 360 - A;          /* après le midi → ouest */
    return { az: A, alt };
  };

  /* ─────────── Rallonges + circuits (R19 : câbles tracés, redo Blushtools) ──
     R19 (2026-12-28) : fin de l'automatisation — chaque lumière secteur
     (pwrEffOf « S ») est alimentée par un CÂBLE tracé à la main sur le plan
     (scene.cables : polyligne allant jusqu'à l'objet), comme les routes de
     Blushtools (« Edit Cable Path »). La source = l'extrémité du câble qui
     touche une prise, un lunchbox ou un groupe. Course = longueur le long du
     tracé + 1,5 m de mou, découpée en cordes standard (25 m empilées,
     dernière 10 ou 25 m — logique Blushtools Yd). Chaque lunchbox reçoit son
     feeder par un câble tracé depuis une prise ou un groupe. Par circuit
     (DATA.circuits) : charge, ampères, capacité (règle 80 % : cap × 230 V ×
     0,8), breaker, chute de tension par course (2,5 mm² rallonge/stinger,
     16 mm² feeder). Les lumières sur batterie (V/P/B) en sont dispensées ;
     une lumière secteur sans câble rejoint l'audit « sans câble »
     (Blushtools : « No source for: … »). */
  const CORD_STD = 25, CORD_LAST = 10, CORD_SLACK = 1.5;
  const CAP80 = 230 * 0.8;
  const srcKindOf = e => (e.defId.indexOf("distro") === 0 || e.defId.indexOf("strip") === 0) ? "distro"
    : e.defId.indexOf("gen-") === 0 ? "gen" : "outlet";
  /* R20 : les réaux (rallonges enrouleur) et les power banks rejoignent les
     sources — posables dans l'onglet Élec mais morts pour les câbles. */
  const isSrcEl = e => !!(e && e.kind === "gear" && e.defId &&
    (e.defId.indexOf("outlet") === 0 || e.defId.indexOf("distro") === 0 ||
     e.defId.indexOf("strip") === 0 || e.defId.indexOf("gen-") === 0 ||
     e.defId.indexOf("reel-") === 0 || e.defId.indexOf("bank-") === 0));
  /* Longueur le long du tracé (mètres) — la distance « comme le câble
     parcourt la pièce », pas la droite. */
  function cableLen(c) {
    const p = (c && c.pts) || [];
    let d = 0;
    for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    return d;
  }
  function circuits(S) {
    const els = (S && S.elements) || [];
    const cables = (S && S.cables) || [];
    const byId = new Map(els.map(e => [e.id, e]));
    const lights = els.filter(e => e.kind === "light" && e.on !== false && pwrEffOf(e) === "S");
    /* 1 — Affectation : le câble tracé jusqu'à la lumière (cible = son id,
          ou extrémité posée à ≤ 0,6 m d'elle). Un câble n'appartient qu'à
          un seul objet (claim). La source = l'extrémité qui touche une
          prise / lunchbox / groupe (cab.from sinon détection). */
    const claim = new Map();   /* id câble → id propriétaire */
    const assigns = [];
    let noSource = 0;
    const noNames = [];
    for (const L of lights) {
      let cab = null;
      for (const c of cables) {
        const own = claim.get(c.id);
        if (own && own !== L.id) continue;
        if (c.to === L.id) { cab = c; break; }
        const e0 = (c.pts || [])[c.pts.length - 1];
        if (e0 && Math.hypot(e0[0] - L.x, e0[1] - L.y) <= 0.6) { cab = c; break; }
      }
      if (cab) claim.set(cab.id, L.id);
      const eff = Math.round(((DATA.lightById[L.modelId] || {}).watts || 0) * (L.power || 80) / 100);
      if (!cab) {
        noSource++;
        noNames.push(L.name || (DATA.lightById[L.modelId] || {}).name || L.modelId);
        assigns.push({ el: L, src: null, cab: null, via: "", run: 0, eff, vd: 0,
                       x1: L.x, y1: L.y, x2: L.x, y2: L.y, cord: true });
        continue;
      }
      const p0 = cab.pts[0], p1 = cab.pts[cab.pts.length - 1];
      let srcE = isSrcEl(byId.get(cab.from)) && byId.get(cab.from).id !== L.id ? byId.get(cab.from) : null;
      if (!srcE) {
        for (const e of els) {
          if (!isSrcEl(e) || e.id === L.id) continue;
          if (Math.hypot(e.x - p0[0], e.y - p0[1]) <= 0.7 ||
              Math.hypot(e.x - p1[0], e.y - p1[1]) <= 0.7) { srcE = e; break; }
        }
      }
      const kind = srcE ? srcKindOf(srcE) : "outlet";
      const run = +(cableLen(cab) + CORD_SLACK).toFixed(1);
      const area = kind === "gen" ? 16 : 2.5;   /* mm² : feeder épais, rallonge fine */
      const vd = 2 * run * (eff / 230) * 0.0175 / area;
      assigns.push({
        el: L, src: srcE, cab,
        via: !srcE ? "cord" : kind === "distro" ? "stinger" : kind === "gen" ? "feeder" : "cord",
        run, eff, vd: +(vd / 230 * 100).toFixed(2),
        outOver: kind === "distro" && eff / 230 > 16,
        x1: srcE ? srcE.x : p0[0], y1: srcE ? srcE.y : p0[1], x2: L.x, y2: L.y,
        /* R19 : le câble masqué (cab.hide) reste compté au bilan — comme
           l'ancien srcId « none » (R12). */
        cord: cab.hide !== true,
      });
    }
    /* 2 — Feeders : câble tracé jusqu'à une lunchbox (multiprise) depuis
          une prise ou un groupe */
    const feeds = [];
    for (const d of els) {
      if (!(d.kind === "gear" && d.defId && srcKindOf(d) === "distro")) continue;
      let fc = null;
      for (const c of cables) {
        const own = claim.get(c.id);
        if (own && own !== d.id) continue;
        const e0 = (c.pts || [])[c.pts.length - 1];
        if (c.to === d.id || (e0 && Math.hypot(e0[0] - d.x, e0[1] - d.y) <= 0.6)) { fc = c; break; }
      }
      if (fc) claim.set(fc.id, d.id);
      let fsrc = null;
      if (fc) {
        const p0 = fc.pts[0], p1 = fc.pts[fc.pts.length - 1];
        const f0 = byId.get(fc.from);
        if (isSrcEl(f0) && f0.id !== d.id) fsrc = f0;
        if (!fsrc) {
          for (const e of els) {
            if (!isSrcEl(e) || e.id === d.id) continue;
            if (Math.hypot(e.x - p0[0], e.y - p0[1]) <= 0.7 ||
                Math.hypot(e.x - p1[0], e.y - p1[1]) <= 0.7) { fsrc = e; break; }
          }
        }
      }
      feeds.push({ distro: d, feed: fsrc ? { src: fsrc, d: +cableLen(fc).toFixed(1) } : null, cab: fc });
    }
    /* 3 — Agrégation par circuit : lumières directes + feeder des lunchbox */
    const bySrc = new Map();
    const addLoad = (src, w) => {
      const c = bySrc.get(src.id) || {
        src, kind: srcKindOf(src), name: src.name,
        cap: (DATA.gearById[src.defId] || {}).cap || 16, load: 0, n: 0,
      };
      c.load += w; c.n++;
      bySrc.set(src.id, c);
    };
    for (const a of assigns) if (a.src) addLoad(a.src, a.eff);
    for (const f of feeds) {
      if (!f.feed) continue;
      const dLoad = assigns.reduce((s, a) => s + (a.src === f.distro ? a.eff : 0), 0);
      f.load = dLoad;
      if (dLoad) addLoad(f.feed.src, dLoad);
    }
    const circs = [...bySrc.values()].map(c => {
      c.capW = Math.round(c.cap * CAP80);
      c.amps = +(c.load / 230).toFixed(1);
      c.pct = c.capW ? Math.round(c.load / c.capW * 100) : 0;
      c.over = c.load > c.capW;
      c.full = !c.over && c.pct > 80;
      c.lights = assigns.filter(a => a.src === c.src);
      return c;
    }).sort((a, b) => b.load - a.load);
    const worstVd = assigns.reduce((m, a) => Math.max(m, a.vd), 0);
    /* Audit Blushtools : câbles tracés branchés nulle part (« Not in use ») */
    const unused = cables.filter(c => !claim.has(c.id)).length;
    return { circs, assigns, feeds, noSource, noNames, unused, worstVd };
  }
  function cordPlan(S) {
    const cp = circuits(S);
    const cords = new Map();   /* longueur (m) → nombre */
    const runs = [];           /* { el, run, cords } par lumière secteur */
    const feeders = new Map(); /* cours de feeder 25 m / coupe → nombre */
    for (const a of cp.assigns) {
      if (!a.cab) continue;    /* R19 : la rallonge vient du câble tracé */
      let s = a.run;
      const list = [];
      while (s > CORD_STD) { list.push(CORD_STD); s -= CORD_STD; }
      list.push(s <= CORD_LAST ? CORD_LAST : CORD_STD);
      for (const c of list) cords.set(c, (cords.get(c) || 0) + 1);
      runs.push({ el: a.el, run: a.run, cords: list });
    }
    for (const f of cp.feeds) {
      if (!f.cab) continue;
      let s = (f.feed ? f.feed.d : cableLen(f.cab)) + CORD_SLACK;
      while (s > CORD_STD) { feeders.set(CORD_STD, (feeders.get(CORD_STD) || 0) + 1); s -= CORD_STD; }
      if (s > 0.5) feeders.set(Math.ceil(s), (feeders.get(Math.ceil(s)) || 0) + 1);
    }
    return { cords, runs, feeders, noOutlet: cp.noSource, noNames: cp.noNames,
             unused: cp.unused, slack: CORD_SLACK };
  }

  /* ─────────── Accessoires caméra (2026-12-20) ───────────
     Les plus utilisés sur un plateau : cartes, supports, son, alim,
     suivi/image. Assignés caméra par caméra (inspecteur, el.acc) et
     repris dans la checklist « 🎒 Matériel ». kg = poids transport. */
  const ACCESSORIES = [
    { id: "sd-v90-128",   name: "Carte SD U3 V90 128 Go",      cat: "Cartes",        kg: 0.01 },
    { id: "sd-v90-256",   name: "Carte SD U3 V90 256 Go",      cat: "Cartes",        kg: 0.01 },
    { id: "cfx-b-160",    name: "Carte CFexpress B 160 Go",    cat: "Cartes",        kg: 0.02 },
    { id: "tripod-video", name: "Trépied vidéo (tête fluide)", cat: "Supports",      kg: 3.2 },
    { id: "tripod-100",   name: "Trépied strict 100 mm",       cat: "Supports",      kg: 1.8 },
    { id: "gimbal-rs3",   name: "Stabilisateur gimbal",        cat: "Supports",      kg: 1.3 },
    { id: "slate",        name: "Slate / clap",                cat: "Supports",      kg: 0.8 },
    { id: "micro-cravate", name: "Micro-cravate sans fil",     cat: "Son",           kg: 0.05 },
    { id: "micro-canon",  name: "Micro canon XLR",             cat: "Son",           kg: 0.3 },
    { id: "enr-2p",       name: "Enregistreur 2 pistes",       cat: "Son",           kg: 0.4 },
    { id: "batt-fz100",   name: "Batterie Sony FZ100",         cat: "Alim caméra",   kg: 0.4 },
    { id: "batt-npf",     name: "Batterie NP-F 970",           cat: "Alim caméra",   kg: 0.15 },
    { id: "secteur-fb",   name: "Secteur + fausse batterie",   cat: "Alim caméra",   kg: 0.5 },
    { id: "moniteur-5",   name: "Moniteur 5 pouces",           cat: "Suivi & image", kg: 0.45 },
    { id: "matte-box",    name: "Matte box",                   cat: "Suivi & image", kg: 0.9 },
    { id: "follow-focus", name: "Suiveur-focus",               cat: "Suivi & image", kg: 0.6 },
    { id: "plaque-qr",    name: "Plaque quick-release",        cat: "Suivi & image", kg: 0.15 },
  ];
  const accById = Object.fromEntries(ACCESSORIES.map(a => [a.id, a]));

  /* ─────────── Photométrie constructeur (P4d, table Blushtools) ───────────
     ~190 entrées { match:[mots-clés], def, soft?, lamp?, open:{deg,cd},
     a$:[{id,deg,cd}|{id,focus:[[deg,cd]…]}] } — intensités en candela.
     src « est » = valeur estimée (pas mesurée). photoOf(name) → entrée
     dont un mot-clé est contenu dans le nom (ou inversement), sinon null. */
  const PHOTO = [{match:["storm 1200x","ls 1200x","1200x"],def:"refl45",soft:!0,open:{deg:67,cd:80360},a$:[{id:"refl15",deg:15,cd:813400},{id:"refl30",deg:30,cd:345450},{id:"refl45",deg:45,cd:175420},{id:"fresnel",focus:[[15,725200],[45,157290]]},{id:"spot19",deg:19,cd:263250},{id:"spot26",deg:26,cd:163820,src:"est"},{id:"spot36",deg:36,cd:102960}]},{match:["ls 1200d","1200d"],def:"refl45",soft:!0,open:{deg:66,cd:78084},a$:[{id:"refl15",deg:15,cd:694980},{id:"refl30",deg:30,cd:233280},{id:"refl45",deg:45,cd:143775},{id:"f10",focus:[[15,319140],[45,155520]]},{id:"spot19",deg:19,cd:135877},{id:"spot36",deg:36,cd:47628}]},{match:["ls 600d","600d"],def:"hyper",soft:!0,open:{deg:105,cd:25500},a$:[{id:"hyper",deg:55,cd:75000},{id:"f10",focus:[[15,264500],[45,106500]]},{id:"spot19",deg:19,cd:141750},{id:"spot26",deg:26,cd:95750},{id:"spot36",deg:36,cd:53450}]},{match:["ls 600c","600c"],def:"hyper",soft:!0,open:{deg:93,cd:20425},a$:[{id:"hyper",deg:62,cd:47225},{id:"f10",focus:[[15,75250],[45,31350]]},{id:"spot19",deg:19,cd:44325},{id:"spot36",deg:36,cd:19675}]},{match:["ls 600x","600x"],def:"hyper",soft:!0,open:{deg:105,cd:18200},a$:[{id:"hyper",deg:55,cd:49900},{id:"f10",focus:[[15,166590],[45,67000]],src:"est"},{id:"spot19",deg:19,cd:120750},{id:"spot26",deg:26,cd:83000},{id:"spot36",deg:36,cd:45775},{id:"domeF",deg:45,cd:13350}]},{match:["nova p600"],def:"open",d$:[2.3,1.2],open:{deg:120,cd:21175},a$:[{id:"softbox",deg:100,cd:8667},{id:"eggcrate",deg:45,cd:32500,src:"est"}]},{match:["nova p300"],def:"open",d$:[1.7,1],open:{deg:120,cd:10750},a$:[{id:"softbox",deg:100,cd:4400,src:"est"},{id:"eggcrate",deg:40,cd:16500,src:"est"}]},{match:["f22"],def:"open",d$:[2,2],open:{deg:120,cd:7350},a$:[{id:"softbox",deg:110,cd:5050,opt:"½ Grid"},{id:"softbox25",deg:110,cd:1300,src:"est"}]},{match:["mc pro","mc"],def:"open",d$:[0.3,0.2],open:{deg:100,cd:396},a$:[{id:"bubble",deg:120,cd:74},{id:"domeD",deg:120,cd:98},{id:"flat",deg:110,cd:177},{id:"grid30",deg:30,cd:331}]},{match:["m18"],def:"open",lamp:"hmi",open:{focus:[[15,1125000],[40,211500],[58,110250]]},a$:[]},{match:["skypanel","s60"],def:"diffS",d$:[2.1,1],open:null,a$:[{id:"diffS",deg:105,cd:13851},{id:"diffL",deg:105,cd:14013},{id:"diffH",deg:105,cd:10935},{id:"intens",deg:105,cd:21870}]},{match:["650 plus"],def:"open",lamp:"tungsten",open:{focus:[[13,52750],[54,10750]]},a$:[]},{match:["300 plus"],def:"open",lamp:"tungsten",open:{focus:[[15,16803],[55,4500]]},a$:[]},{match:["fresnel"],def:"open",lamp:"tungsten",open:{focus:[[13,52750],[54,10750]],src:"est"},a$:[]},{match:["hmi"],def:"open",lamp:"hmi",open:{focus:[[15,675000],[55,66000]],src:"est"},a$:[]},{match:["evoke 600c"],def:"refl45",open:{deg:65,cd:26050},a$:[{id:"refl25",deg:25,cd:165620},{id:"refl45",deg:45,cd:70021},{id:"reflPB55",deg:8,cd:592900},{id:"fresnel",focus:[[15,183750],[50,29750]]},{id:"spot19",deg:19,cd:133035},{id:"spot36",deg:36,cd:49686},{id:"softbox",deg:100,cd:6860,opt:"Octa"}]},{match:["evoke 150c"],def:"refl45",soft:!0,open:{deg:65,cd:11952},a$:[{id:"refl45",deg:45,cd:19395},{id:"refl25",deg:25,cd:49140},{id:"reflPB",deg:8,cd:127400},{id:"fresnel",focus:[[15,82750],[30,27325]],opt:"FL-12"},{id:"fresnelE",focus:[[15,87250],[35,19425]],opt:"FL-12E"},{id:"spot19",deg:19,cd:50082,src:"est"},{id:"spot36",deg:36,cd:21768,src:"est"},{id:"dome25",deg:40,cd:7430,src:"est"},{id:"dome50",deg:40,cd:5255,src:"est"},{id:"domeF",deg:40,cd:3620,src:"est"},{id:"lantern",deg:150,cd:2050,src:"est"}]},{match:["evoke 5000b"],def:"refl45",open:{deg:95,cd:193000},a$:[{id:"refl15",deg:15,cd:2967500},{id:"refl30",deg:30,cd:1425000},{id:"refl45",deg:45,cd:600500},{id:"refl60",deg:60,cd:403500},{id:"fresnel",focus:[[16,1987500],[50,313000]]},{id:"nl70",deg:6,cd:3652500}]},{match:["matrix 2500b"],def:"fresnel",open:null,a$:[{id:"fresnel",focus:[[16,927000],[48,104300]],src:"est"}]},{match:["matrix 2500c"],def:"fresnel",open:null,a$:[{id:"fresnel",focus:[[16,611100],[48,68750]],src:"est"}]},{match:["evoke"],def:"refl45",soft:!0,open:{deg:120,cd:56100},a$:[{id:"refl45",deg:45,cd:170000},{id:"spot19",deg:19,cd:255116,src:"est"},{id:"spot26",deg:26,cd:158758,src:"est"},{id:"spot36",deg:36,cd:99779,src:"est"}]},{match:["titan"],def:"open",d$:[3.7,0.15],open:{deg:135,cd:785},a$:[]},{match:["helios"],def:"open",d$:[1.8,0.15],open:{deg:135,cd:393},a$:[]},{match:["nyx bulb","nyx"],def:"open",open:{deg:360,cd:124},a$:[]},{match:["accent b7c","b7c","accent"],def:"open",open:{deg:360,cd:124},a$:[]},{match:["pavotube"],def:"open",d$:[3.7,0.15],open:{deg:135,cd:746},a$:[]},{match:["forza 60c"],def:"refl45",soft:!0,open:{deg:45,cd:5814},a$:[{id:"refl45",deg:45,cd:11547},{id:"fresnel",focus:[[10,34236],[45,11511]]},{id:"spot19",deg:19,cd:29817},{id:"spot36",deg:36,cd:12960},{id:"dome25",deg:40,cd:4423,src:"est"},{id:"dome50",deg:40,cd:3129,src:"est"},{id:"domeF",deg:40,cd:2155,src:"est"},{id:"lantern",deg:150,cd:1220,src:"est"}]},{match:["forza 60b ii"],def:"refl45",soft:!0,open:{deg:120,cd:2772},a$:[{id:"refl45",deg:45,cd:12429},{id:"fresnel",focus:[[10,32067],[45,6921]]},{id:"spot19",deg:19,cd:32095,src:"est"},{id:"spot36",deg:36,cd:13950,src:"est"},{id:"dome25",deg:40,cd:4761,src:"est"},{id:"dome50",deg:40,cd:3368,src:"est"},{id:"domeF",deg:40,cd:2320,src:"est"},{id:"lantern",deg:150,cd:1314,src:"est"}]},{match:["forza 300b ii"],def:"refl55",soft:!0,open:{deg:120,cd:15138},a$:[{id:"refl55",deg:55,cd:36144},{id:"fresnel",focus:[[10,123480],[45,44595]]},{id:"spot19",deg:19,cd:80306,src:"est"},{id:"spot36",deg:36,cd:31460,src:"est"},{id:"dome25",deg:40,cd:20552,src:"est"},{id:"dome50",deg:40,cd:14537,src:"est"},{id:"domeF",deg:40,cd:10013,src:"est"},{id:"lantern",deg:150,cd:5670,src:"est"}]},{match:["forza 500b ii"],def:"refl55",soft:!0,open:{deg:100,cd:28500},a$:[{id:"refl55",deg:55,cd:55620},{id:"fresnel",focus:[[10,146755],[45,71295]]},{id:"spot19",deg:19,cd:123578},{id:"spot36",deg:36,cd:48412},{id:"dome25",deg:40,cd:31626,src:"est"},{id:"dome50",deg:40,cd:22370,src:"est"},{id:"domeF",deg:40,cd:15408,src:"est"},{id:"lantern",deg:150,cd:8725,src:"est"}]},{match:["forza 720b"],def:"refl55",soft:!0,open:{deg:120,cd:28044},a$:[{id:"refl55",deg:55,cd:71271},{id:"fresnel",focus:[[10,158850],[45,66267]]},{id:"spot19",deg:19,cd:156960},{id:"spot36",deg:36,cd:62035,src:"est"},{id:"dome25",deg:40,cd:40526,src:"est"},{id:"dome50",deg:40,cd:28664,src:"est"},{id:"domeF",deg:40,cd:19744,src:"est"},{id:"lantern",deg:150,cd:11180,src:"est"}]},{match:["fc-120c","fc 120c"],def:"refl45",soft:!0,open:{deg:60,cd:7713},a$:[{id:"refl45",deg:45,cd:11295},{id:"fresnel",focus:[[10,30348],[45,16281]]},{id:"spot19",deg:19,cd:29166,src:"est"},{id:"spot36",deg:36,cd:12677,src:"est"},{id:"dome25",deg:40,cd:4327,src:"est"},{id:"dome50",deg:40,cd:3060,src:"est"},{id:"domeF",deg:40,cd:2108,src:"est"},{id:"lantern",deg:150,cd:1194,src:"est"}]},{match:["fc-500b","fc 500b"],def:"refl45",soft:!0,open:{deg:120,cd:23616},a$:[{id:"refl45",deg:45,cd:84618},{id:"fresnel",focus:[[10,195363],[45,58563]]},{id:"spot19",deg:19,cd:167139},{id:"spot36",deg:36,cd:68382},{id:"dome25",deg:40,cd:32415,src:"est"},{id:"dome50",deg:40,cd:22928,src:"est"},{id:"domeF",deg:40,cd:15792,src:"est"},{id:"lantern",deg:150,cd:8943,src:"est"}]},{match:["fc-500c","fc 500c"],def:"refl55",soft:!0,open:{deg:65,cd:29727},a$:[{id:"refl55",deg:55,cd:51291},{id:"fresnel",focus:[[10,140400],[45,60642]]},{id:"spot19",deg:19,cd:113960,src:"est"},{id:"spot36",deg:36,cd:44644,src:"est"},{id:"dome25",deg:40,cd:29165,src:"est"},{id:"dome50",deg:40,cd:20629,src:"est"},{id:"domeF",deg:40,cd:14209,src:"est"},{id:"lantern",deg:150,cd:8046,src:"est"}]},{match:["fs-300b","fs 300b"],def:"refl55",soft:!0,open:{deg:120,cd:12546},a$:[{id:"refl55",deg:55,cd:31698},{id:"fresnel",focus:[[10,93060],[45,30555]]},{id:"spot19",deg:19,cd:70427,src:"est"},{id:"spot36",deg:36,cd:27590,src:"est"},{id:"dome25",deg:40,cd:18024,src:"est"},{id:"dome50",deg:40,cd:12749,src:"est"},{id:"domeF",deg:40,cd:8781,src:"est"},{id:"lantern",deg:150,cd:4972,src:"est"}]},{match:["pavoslim 60c"],def:"open",d$:[1,1],open:{deg:60,cd:7641},a$:[{id:"softbox",deg:100,cd:2702,opt:"1.5 Stop",src:"est"},{id:"softbox25",deg:110,cd:1351,src:"est"}]},{match:["pavoslim 120c"],def:"open",d$:[2,1],open:{deg:60,cd:15075},a$:[{id:"softbox",deg:100,cd:5330,opt:"1.5 Stop",src:"est"},{id:"softbox25",deg:110,cd:2665,src:"est"}]},{match:["pavoslim 240c"],def:"open",d$:[2,2],open:{deg:60,cd:30969},a$:[{id:"softbox",deg:100,cd:10949,opt:"1.5 Stop",src:"est"},{id:"softbox25",deg:110,cd:5475,src:"est"}]},{match:["alien 150c"],def:"open",d$:[1.3,1.2],open:{deg:60,cd:13734},a$:[{id:"softbox",deg:100,cd:4856,opt:"1.5 Stop",src:"est"},{id:"softbox25",deg:110,cd:2428,src:"est"}]},{match:["alien 300c"],def:"open",d$:[1.7,1.5],open:{deg:60,cd:30357},a$:[{id:"softbox",deg:100,cd:10733,opt:"1.5 Stop",src:"est"},{id:"softbox25",deg:110,cd:5366,src:"est"}]},{match:["litolite 5c"],def:"open",d$:[0.35,0.2],open:{deg:45,cd:581},a$:[{id:"silicone",deg:110,cd:55,src:"est"}]},{match:["pavotube ii 6c"],def:"open",d$:[0.8,0.15],open:{deg:135,cd:168},a$:[]},{match:["pavotube ii 15c"],def:"open",d$:[2,0.15],open:{deg:135,cd:495},a$:[]},{match:["pavotube ii 30c"],def:"open",d$:[3.7,0.15],open:{deg:135,cd:873},a$:[]},{match:["pavotube ii 15xr","pavotube ii 15x"],def:"open",d$:[2,0.15],open:{deg:135,cd:378},a$:[]},{match:["pavotube ii 60xr","pavotube ii 60x"],def:"open",d$:[7.3,0.15],open:{deg:135,cd:1746},a$:[]},{match:["gemini"],def:"open",d$:[2,1],open:{deg:93,cd:9720},a$:[]},{match:["storm 80c","80c"],def:"hyper",soft:!0,open:{deg:60,cd:6525},a$:[{id:"hyper",deg:30,cd:17883},{id:"fresnel",focus:[[15,31608],[40,13131]]},{id:"dome50",deg:40,cd:2169},{id:"domeF",deg:40,cd:1494},{id:"lantern",deg:150,cd:846},{id:"spot19",deg:19,cd:29430},{id:"spot26",deg:26,cd:16093,src:"est"},{id:"spot36",deg:36,cd:8685}]},{match:["storm 400x","400x"],def:"refl35",soft:!0,spot:"max",open:{deg:57,cd:29025},a$:[{id:"refl35",deg:35,cd:44225},{id:"refl30",deg:30,cd:82750},{id:"fresnel",focus:[[15,205500],[40,59175]]}]},{match:["storm 700x","700x"],def:"refl35",soft:!0,spot:"max",open:{deg:58,cd:59850},a$:[{id:"refl35",deg:35,cd:133000},{id:"refl25",deg:25,cd:198750},{id:"fresnel",focus:[[15,488750],[40,114250]]}]},{match:["storm 1000c","1000c"],def:"refl45",soft:!0,open:{deg:67,cd:63700},a$:[{id:"refl45",deg:45,cd:127400},{id:"refl30",deg:30,cd:245000},{id:"refl15",deg:15,cd:588000},{id:"fresnel",focus:[[15,490000],[45,117600]]},{id:"spot19",deg:19,cd:191700},{id:"spot26",deg:26,cd:120634,src:"est"},{id:"spot36",deg:36,cd:76680}]},{match:["xt52"],def:"refl50",open:{deg:93,cd:210500},a$:[{id:"refl50",deg:50,cd:612000},{id:"refl35",deg:35,cd:1047500},{id:"refl25",deg:25,cd:1937500},{id:"refl20",deg:20,cd:3412500},{id:"fresnel",deg:18,cd:1647500}]},{match:["xt26"],def:"refl50",open:{deg:62,cd:86730},a$:[{id:"refl50",deg:50,cd:267540},{id:"refl35",deg:35,cd:490980},{id:"refl20",deg:20,cd:1436680},{id:"fresnel",focus:[[18,845250],[50,220500]]},{id:"spot19",deg:19,cd:169540},{id:"spot36",deg:36,cd:92365}]},{match:["cs15"],def:"refl50",open:{deg:62,cd:51401},a$:[{id:"refl50",deg:50,cd:161700},{id:"refl35",deg:35,cd:284690},{id:"refl20",deg:20,cd:811440},{id:"fresnel",focus:[[18,458150],[50,117208]]},{id:"spot19",deg:19,cd:88641},{id:"spot36",deg:36,cd:46893}]},{match:["ls 600c pro ii","600c pro ii","600c ii"],def:"hyper",soft:!0,open:{deg:93,cd:21600},a$:[{id:"hyper",deg:45,cd:91500},{id:"f10",focus:[[15,97596],[45,48400]]},{id:"spot19",deg:19,cd:73450},{id:"spot26",deg:26,cd:50000},{id:"spot36",deg:36,cd:27525}]},{match:["ls 300d","300d ii","300d"],def:"hyper",soft:!0,open:{deg:105,cd:13750},a$:[{id:"hyper",deg:55,cd:30000},{id:"fresnel",focus:[[12,87500],[40,47500]]},{id:"spot19",deg:19,cd:95500},{id:"spot26",deg:26,cd:49150},{id:"spot36",deg:36,cd:31825}]},{match:["ls 300x","300x"],def:"hyper",soft:!0,open:{deg:105,cd:6250},a$:[{id:"hyper",deg:55,cd:13750},{id:"spot19",deg:19,cd:60000},{id:"spot26",deg:26,cd:32875},{id:"spot36",deg:36,cd:20750}]},{match:["ls 60d","60d"],def:"open",open:{focus:[[15,67875],[45,10050]]},a$:[]},{match:["ls 60x","60x"],def:"open",open:{focus:[[15,36275],[45,6700]]},a$:[]},{match:["nova ii 2x1","nova ii"],def:"open",d$:[2,1],open:{deg:35,cd:255420},a$:[{id:"flat",deg:95,cd:46170},{id:"domeD",deg:60,cd:42120}]},{match:["nova ii 1x1"],def:"open",d$:[1,1],open:{deg:35,cd:123000},a$:[{id:"flat",deg:95,cd:22194}]},{match:["nova 9"],def:"open",d$:[2,1],open:{deg:9,cd:891600},a$:[]},{match:["pb6"],def:"open",d$:[2,0.15],open:{deg:120,cd:317},a$:[]},{match:["pb12"],def:"open",d$:[4,0.15],open:{deg:120,cd:593},a$:[]},{match:["infinimat 8x8","infinimat"],def:"open",d$:[8,8],open:{deg:110,cd:89572},a$:[]},{match:["infinimat 20x20","infinimat 20"],def:"open",d$:[20,20],open:{deg:110,cd:137214},a$:[]},{match:["amaran 60d","60d s"],def:"hyper",soft:!0,spot:"se",open:{deg:108,cd:3096},a$:[{id:"hyper",deg:14,cd:37800}]},{match:["amaran 60x","60x s"],def:"hyper",soft:!0,spot:"se",open:{deg:109,cd:2592},a$:[{id:"hyper",deg:14,cd:31590}]},{match:["amaran 100d","100d s","100d"],def:"hyper",soft:!0,spot:"se",open:{deg:111,cd:4410},a$:[{id:"hyper",deg:17,cd:33750}]},{match:["amaran 100x","100x s","100x"],def:"hyper",soft:!0,spot:"se",open:{deg:110,cd:3897},a$:[{id:"hyper",deg:18,cd:29160}]},{match:["amaran 200d","200d s","200d"],def:"hyper",soft:!0,spot:"se",open:{deg:111,cd:8505},a$:[{id:"hyper",deg:26,cd:51570}]},{match:["amaran 200x","200x s","200x"],def:"hyper",soft:!0,spot:"se",open:{deg:111,cd:6876},a$:[{id:"hyper",deg:26,cd:41670}]},{match:["amaran 150c","150c"],def:"hyper",soft:!0,open:{deg:86,cd:5661},a$:[{id:"hyper",deg:63,cd:11898},{id:"fresnel",focus:[[12,36810],[40,19305]]},{id:"spot19",deg:19,cd:22374},{id:"spot26",deg:26,cd:13419,src:"est"},{id:"spot36",deg:36,cd:8109}]},{match:["amaran 300c","300c"],def:"hyper",soft:!0,open:{deg:90,cd:10260},a$:[{id:"hyper",deg:65,cd:21159},{id:"fresnel",focus:[[12,48690],[40,28620]]},{id:"spot19",deg:19,cd:30420},{id:"spot26",deg:26,cd:17345,src:"est"},{id:"spot36",deg:36,cd:9882}]},{match:["f21c"],def:"open",d$:[2,1],open:{deg:120,cd:3627},a$:[{id:"softbox",deg:110,cd:2520}]},{match:["f21x"],def:"open",d$:[2,1],open:{deg:120,cd:3600},a$:[{id:"softbox",deg:110,cd:2367}]},{match:["f22x"],def:"open",d$:[2,2],open:{deg:120,cd:7925},a$:[{id:"softbox",deg:110,cd:5800}]},{match:["t2c"],def:"open",d$:[2,0.15],open:{deg:140,cd:475},a$:[]},{match:["t4c"],def:"open",d$:[4,0.15],open:{deg:140,cd:744},a$:[]},{match:["pt2c"],def:"open",d$:[2,0.15],open:{deg:160,cd:195},a$:[]},{match:["pt4c"],def:"open",d$:[4,0.15],open:{deg:160,cd:332},a$:[]},{match:["p60c"],def:"open",d$:[1,0.7],open:{deg:45,cd:6200},a$:[]},{match:["p60x"],def:"open",d$:[1,0.7],open:{deg:45,cd:5312},a$:[]},{match:["skypanel s30","s30-c","s30"],def:"diffS",d$:[1.2,1],open:null,a$:[{id:"diffS",deg:105,cd:7047},{id:"diffL",deg:105,cd:7614},{id:"diffH",deg:105,cd:5751},{id:"intens",deg:105,cd:10773}]},{match:["skypanel s120","s120"],def:"diffS",d$:[4.3,1],open:null,a$:[{id:"diffS",deg:105,cd:14013},{id:"diffL",deg:105,cd:14661},{id:"diffH",deg:105,cd:11421},{id:"intens",deg:105,cd:21789}]},{match:["skypanel s360","s360"],def:"diffS",d$:[4.6,4.2],open:null,a$:[{id:"diffS",deg:105,cd:58032},{id:"diffL",deg:105,cd:59328},{id:"diffH",deg:105,cd:47808},{id:"intens",deg:105,cd:85824}]},{match:["skypanel x21","x21"],def:"hyper11",d$:[2,2],open:{deg:121,cd:15300},a$:[{id:"hyper11",deg:11,cd:480000},{id:"domeD",deg:107,cd:13800},{id:"s60a",deg:101,cd:14300}]},{match:["skypanel x22","x22"],def:"hyper11",d$:[2,2],open:{deg:121,cd:30600},a$:[{id:"hyper11",deg:11,cd:960000},{id:"domeD",deg:107,cd:27600},{id:"s60a",deg:101,cd:28600}]},{match:["skypanel x23","x23"],def:"hyper11",d$:[2,2],open:{deg:121,cd:45900},a$:[{id:"hyper11",deg:11,cd:1440000},{id:"domeD",deg:107,cd:41400},{id:"s60a",deg:101,cd:42900}]},{match:["orbiter"],def:"refl30",open:null,a$:[{id:"beam4",deg:4,cd:835000},{id:"refl15",deg:15,cd:162000},{id:"refl30",deg:30,cd:54875},{id:"refl60",deg:60,cd:20000}]},{match:["l7-c","l7c"],def:"open",open:{focus:[[15,67600],[30,19900],[50,8075]]},a$:[]},{match:["l10-c","l10c"],def:"open",open:{focus:[[15,138800],[30,47500],[50,19200]]},a$:[]},{match:["m8"],def:"open",lamp:"hmi",open:{focus:[[15,405000],[60,40050]]},a$:[]},{match:["m40"],def:"open",lamp:"hmi",open:{focus:[[18,1968750],[52,241875]]},a$:[]},{match:["m90"],def:"open",lamp:"hmi",open:{focus:[[15,5103000],[49,756000]]},a$:[]},{match:["arrimax"],def:"open",lamp:"hmi",open:{focus:[[15,12420000],[50,1278000]]},a$:[]},{match:["d12"],def:"open",lamp:"hmi",open:{focus:[[8,591872],[50,69888]]},a$:[]},{match:["d25"],def:"open",lamp:"hmi",open:{focus:[[6,1622800],[59,122800]]},a$:[]},{match:["arrisun 40","arrisun"],def:"sun31",lamp:"hmi",open:null,a$:[{id:"sun9",deg:7,cd:5671125},{id:"sun16",deg:15,cd:2237805},{id:"sun31",deg:29,cd:776180},{id:"sun49",deg:41,cd:400445},{id:"sun50",deg:39,cd:264500},{id:"sunFF",deg:41,cd:167445}]},{match:["150 fresnel","arri 150"],def:"open",lamp:"tungsten",open:{focus:[[14,4100],[44,1500]]},a$:[]},{match:["t1 1k","t1"],def:"open",lamp:"tungsten",open:{focus:[[8,145800],[56,17100]]},a$:[]},{match:["t2 2k","t2"],def:"open",lamp:"tungsten",open:{focus:[[13,194400],[60,32400]]},a$:[]},{match:["t5 5k","t5"],def:"open",lamp:"tungsten",open:{focus:[[16,373050],[51,115875]]},a$:[]},{match:["t12"],def:"open",lamp:"tungsten",open:{focus:[[13,1740000],[55,298000]]},a$:[]},{match:["t24"],def:"open",lamp:"tungsten",open:{focus:[[13,3230000],[56,520800]]},a$:[]},{match:["vortex4"],def:"open",d$:[1,1],open:{deg:20,cd:68400},a$:[]},{match:["vortex8","vortex"],def:"open",d$:[1.4,1.4],open:{deg:20,cd:133200},a$:[]},{match:["vortex24"],def:"open",d$:[4,2.3],open:{deg:20,cd:293400},a$:[{id:"diffS",deg:60,cd:36360}]},{match:["micro colour","creamsource micro"],def:"open",d$:[0.6,0.6],open:{deg:20,cd:12000},a$:[]},{match:["joker2 400","joker 400"],def:"lensM",lamp:"hmi",open:{deg:8,cd:855000},a$:[{id:"lensM",deg:20,cd:127800},{id:"lensW",deg:50,cd:45000},{id:"lensSW",deg:56,cd:21600},{id:"lensFF",deg:40,cd:22500}]},{match:["joker2 800","joker 800","joker"],def:"lensM",lamp:"hmi",open:{deg:8,cd:2340000},a$:[{id:"lensM",deg:25,cd:338400},{id:"lensFF",deg:44,cd:27900},{id:"lensB",deg:15,cd:225900}]},{match:["joker2 1600","joker 1600"],def:"lensM",lamp:"hmi",open:{deg:8,cd:4005000},a$:[{id:"lensM",deg:25,cd:630000},{id:"lensW",deg:41,cd:218700},{id:"lensSW",deg:56,cd:126900},{id:"lensFF",deg:44,cd:161100},{id:"lensB",deg:15,cd:747000}]},{match:["rainbow 2","q50r2","rainbow"],def:"open",d$:[4,0.15],open:{deg:160,cd:828},a$:[]},{match:["double rainbow","rr100"],def:"open",d$:[4,0.3],open:{deg:160,cd:1332},a$:[]},{match:["litemat spectrum 1","litemat 1","spectrum 1"],def:"open",d$:[1.6,0.8],open:{deg:50,cd:1872},a$:[{id:"diffS",deg:60,cd:864}]},{match:["litemat spectrum 2","litemat 2","spectrum 2"],def:"open",d$:[1.7,1.7],open:{deg:56,cd:3744},a$:[{id:"diffS",deg:62,cd:2016}]},{match:["litemat spectrum 2l","litemat 2l","spectrum 2l"],def:"open",d$:[3.3,0.85],open:{deg:55,cd:3744},a$:[{id:"diffS",deg:61,cd:2736}]},{match:["litemat spectrum 4","litemat 4","spectrum 4"],def:"open",d$:[3.3,1.7],open:{deg:53,cd:7488},a$:[{id:"diffS",deg:60,cd:5184}]},{match:["litemat spectrum 8","litemat 8","spectrum 8","litemat"],def:"open",d$:[3.3,3.3],open:{deg:53,cd:14544},a$:[{id:"diffS",deg:60,cd:8064}]},{match:["mg1200bi"],def:"refl45",open:{deg:110,cd:64750},a$:[{id:"refl15",deg:15,cd:1214359,src:"est"},{id:"refl30",deg:30,cd:510871,src:"est"},{id:"refl45",deg:45,cd:262500},{id:"refl60",deg:60,cd:176384,src:"est"},{id:"fresnel",focus:[[15,774900],[45,177023]],src:"est"},{id:"spot19",deg:19,cd:394458,src:"est"},{id:"spot26",deg:26,cd:246850,src:"est"},{id:"spot36",deg:36,cd:156032,src:"est"},{id:"dome25",deg:40,cd:100559,src:"est"},{id:"dome50",deg:40,cd:71136,src:"est"},{id:"domeF",deg:40,cd:49004,src:"est"},{id:"lantern",deg:150,cd:27741,src:"est"}]},{match:["mg1200r"],def:"refl45",open:{deg:110,cd:54750},a$:[{id:"refl15",deg:15,cd:891686,src:"est"},{id:"refl30",deg:30,cd:375125,src:"est"},{id:"refl45",deg:45,cd:192750},{id:"refl60",deg:60,cd:129516,src:"est"},{id:"fresnel",focus:[[15,508500],[45,116165]],src:"est"},{id:"spot19",deg:19,cd:289645,src:"est"},{id:"spot26",deg:26,cd:181259,src:"est"},{id:"spot36",deg:36,cd:114572,src:"est"},{id:"dome25",deg:40,cd:73839,src:"est"},{id:"dome50",deg:40,cd:52234,src:"est"},{id:"domeF",deg:40,cd:35983,src:"est"},{id:"lantern",deg:150,cd:20370,src:"est"}]},{match:["mg2400bi"],def:"refl45",open:{deg:110,cd:122250},a$:[{id:"refl15",deg:15,cd:1873582,src:"est"},{id:"refl30",deg:30,cd:788201,src:"est"},{id:"refl45",deg:45,cd:405000},{id:"refl60",deg:60,cd:272136,src:"est"},{id:"fresnel",focus:[[15,1132002],[45,258601]],src:"est"},{id:"spot19",deg:19,cd:608592,src:"est"},{id:"spot26",deg:26,cd:380855,src:"est"},{id:"spot36",deg:36,cd:240736,src:"est"},{id:"dome25",deg:40,cd:155147,src:"est"},{id:"dome50",deg:40,cd:109753,src:"est"},{id:"domeF",deg:40,cd:75606,src:"est"},{id:"lantern",deg:150,cd:42800,src:"est"}]},{match:["mg2400r"],def:"refl45",open:{deg:110,cd:90680,src:"est"},a$:[{id:"refl15",deg:15,cd:1336488,src:"est"},{id:"refl30",deg:30,cd:562250,src:"est"},{id:"refl45",deg:45,cd:288900},{id:"refl60",deg:60,cd:194123,src:"est"},{id:"fresnel",focus:[[15,807495],[45,184469]],src:"est"},{id:"spot19",deg:19,cd:434129,src:"est"},{id:"spot26",deg:26,cd:271676,src:"est"},{id:"spot36",deg:36,cd:171725,src:"est"},{id:"dome25",deg:40,cd:110672,src:"est"},{id:"dome50",deg:40,cd:78291,src:"est"},{id:"domeF",deg:40,cd:53932,src:"est"},{id:"lantern",deg:150,cd:30531,src:"est"}]},{match:["mg4k"],def:"refl30",open:{deg:110,cd:101666,src:"est"},a$:[{id:"refl15",deg:15,cd:2310244,src:"est"},{id:"refl20",deg:20,cd:1900800},{id:"refl30",deg:30,cd:640000},{id:"fresnel",focus:[[15,919158],[45,209978]],src:"est"},{id:"dome25",deg:40,cd:124498,src:"est"},{id:"dome50",deg:40,cd:88072,src:"est"},{id:"domeF",deg:40,cd:60670,src:"est"},{id:"lantern",deg:150,cd:34345,src:"est"}]},{match:["mg4kr"],def:"refl20",open:{deg:110,cd:111211,src:"est"},a$:[{id:"refl15",deg:15,cd:2462291,src:"est"},{id:"refl20",deg:20,cd:2025900},{id:"refl30",deg:30,cd:682121,src:"est"},{id:"fresnel",focus:[[15,979652],[45,223797]],src:"est"},{id:"dome25",deg:40,cd:132692,src:"est"},{id:"dome50",deg:40,cd:93868,src:"est"},{id:"domeF",deg:40,cd:64663,src:"est"},{id:"lantern",deg:150,cd:36606,src:"est"}]},{match:["mg6k"],def:"refl30",open:{deg:110,cd:190071,src:"est"},a$:[{id:"refl15",deg:15,cd:3700000},{id:"refl20",deg:20,cd:3044250,src:"est"},{id:"refl30",deg:30,cd:1025000},{id:"fresnel",focus:[[15,1472089],[45,336293]],src:"est"},{id:"dome25",deg:40,cd:199392,src:"est"},{id:"dome50",deg:40,cd:141053,src:"est"},{id:"domeF",deg:40,cd:97167,src:"est"},{id:"lantern",deg:150,cd:55006,src:"est"}]},{match:["m1000r"],def:"refl30",open:{deg:110,cd:41250},a$:[{id:"refl30",deg:30,cd:175750},{id:"refl45",deg:45,cd:90305,src:"est"},{id:"fresnel",focus:[[10,160524],[35,95384]],src:"est"},{id:"spot19",deg:19,cd:135702,src:"est"},{id:"spot26",deg:26,cd:84922,src:"est"},{id:"spot36",deg:36,cd:53678,src:"est"},{id:"dome25",deg:40,cd:34594,src:"est"},{id:"dome50",deg:40,cd:24472,src:"est"},{id:"domeF",deg:40,cd:16858,src:"est"},{id:"lantern",deg:150,cd:9543,src:"est"}]},{match:["m600bi pro"],def:"refl30",open:{deg:110,cd:23900},a$:[{id:"refl30",deg:30,cd:125302,src:"est"},{id:"refl45",deg:45,cd:64384,src:"est"},{id:"fresnel",focus:[[10,114446],[35,68004]],src:"est"},{id:"dome25",deg:40,cd:24664,src:"est"},{id:"dome50",deg:40,cd:17448,src:"est"},{id:"domeF",deg:40,cd:12019,src:"est"},{id:"lantern",deg:150,cd:6804,src:"est"}]},{match:["m600r"],def:"refl45",open:{deg:110,cd:22657,src:"est"},a$:[{id:"refl30",deg:30,cd:221377,src:"est"},{id:"refl45",deg:45,cd:113750},{id:"fresnel",focus:[[10,202199],[35,120147]],src:"est"},{id:"spot19",deg:19,cd:170932,src:"est"},{id:"spot26",deg:26,cd:106968,src:"est"},{id:"spot36",deg:36,cd:67614,src:"est"},{id:"dome25",deg:40,cd:43575,src:"est"},{id:"dome50",deg:40,cd:30826,src:"est"},{id:"domeF",deg:40,cd:21235,src:"est"},{id:"lantern",deg:150,cd:12021,src:"est"}]},{match:["m300r"],def:"refl30",open:{deg:110,cd:12450},a$:[{id:"refl30",deg:30,cd:77500},{id:"refl45",deg:45,cd:39822,src:"est"},{id:"fresnel",focus:[[10,70786],[35,42061]],src:"est"},{id:"dome25",deg:40,cd:15255,src:"est"},{id:"dome50",deg:40,cd:10792,src:"est"},{id:"domeF",deg:40,cd:7434,src:"est"},{id:"lantern",deg:150,cd:4208,src:"est"}]},{match:["ms60bi"],def:"reflLens",open:{deg:110,cd:1962},a$:[{id:"reflLens",deg:28,cd:17460},{id:"refl15",deg:15,cd:41508,src:"est"},{id:"spot36",deg:36,cd:5333,src:"est"}]},{match:["ms60r"],def:"reflLens",open:{deg:110,cd:1359},a$:[{id:"reflLens",deg:28,cd:10557},{id:"refl15",deg:15,cd:25097,src:"est"},{id:"spot36",deg:36,cd:3224,src:"est"}]},{match:["p1200r hard pro"],def:"open",d$:[2,1],open:{deg:60,cd:175028},a$:[{id:"diffS",deg:100,cd:35055,src:"est"},{id:"softbox",deg:100,cd:26652,src:"est"},{id:"grid30",deg:30,cd:148774,src:"est"}]},{match:["p1200r hard"],def:"open",d$:[2,1],open:{deg:60,cd:184240},a$:[{id:"diffS",deg:100,cd:36900,src:"est"},{id:"softbox",deg:100,cd:28055,src:"est"},{id:"grid30",deg:30,cd:156604,src:"est"}]},{match:["p600r hard pro"],def:"open",d$:[1,1],open:{deg:60,cd:101000},a$:[{id:"diffS",deg:100,cd:20228,src:"est"},{id:"softbox",deg:100,cd:15380,src:"est"},{id:"grid30",deg:30,cd:85850,src:"est"}]},{match:["p600r hard"],def:"open",d$:[1,1],open:{deg:60,cd:93590},a$:[{id:"diffS",deg:100,cd:18744,src:"est"},{id:"softbox",deg:100,cd:14251,src:"est"},{id:"grid30",deg:30,cd:79552,src:"est"}]},{match:["p600bi hard"],def:"open",d$:[1,1],open:{deg:60,cd:121500},a$:[{id:"diffS",deg:100,cd:24334,src:"est"},{id:"softbox",deg:100,cd:18501,src:"est"},{id:"grid30",deg:30,cd:103275,src:"est"}]},{match:["p600r"],def:"open",d$:[2,1],open:{deg:120,cd:44051},a$:[{id:"diffS",deg:120,cd:23523,src:"est"},{id:"softbox",deg:120,cd:17885,src:"est"},{id:"grid30",deg:30,cd:37443,src:"est"}]},{match:["p300r"],def:"open",d$:[1,1],open:{deg:120,cd:23030},a$:[{id:"diffS",deg:120,cd:12298,src:"est"},{id:"softbox",deg:120,cd:9350,src:"est"},{id:"grid30",deg:30,cd:19576,src:"est"}]},{match:["f100r"],def:"open",d$:[2,1],open:{deg:120,cd:5012,src:"est"},a$:[{id:"softbox",deg:110,cd:2035,src:"est"}]},{match:["f200r"],def:"open",d$:[2,2],open:{deg:120,cd:9920,src:"est"},a$:[{id:"softbox",deg:110,cd:4027,src:"est"}]},{match:["f200sr"],def:"open",d$:[4,1],open:{deg:120,cd:8805,src:"est"},a$:[{id:"softbox",deg:110,cd:3575,src:"est"}]},{match:["f400r"],def:"open",d$:[4,2],open:{deg:120,cd:17700,src:"est"},a$:[{id:"softbox",deg:110,cd:7186,src:"est"}]},{match:["f800r"],def:"open",d$:[4,4],open:{deg:120,cd:35292,src:"est"},a$:[{id:"softbox",deg:110,cd:14329,src:"est"}]},{match:["am800r"],def:"open",d$:[4,4],open:{deg:120,cd:34750},a$:[{id:"diffS",deg:120,cd:20694,src:"est"}]},{match:["am1600r 4x8"],def:"open",d$:[8,4],open:{deg:120,cd:69500,src:"est"},a$:[{id:"diffS",deg:120,cd:41388,src:"est"}]},{match:["am1600r 8x8"],def:"open",d$:[8,8],open:{deg:120,cd:69500,src:"est"},a$:[{id:"diffS",deg:120,cd:41388,src:"est"}]},{match:["tp2r"],def:"open",d$:[2,0.15],open:{deg:135,cd:565},a$:[]},{match:["tp4r"],def:"open",d$:[4,0.15],open:{deg:135,cd:765},a$:[]},{match:["tp8r"],def:"open",d$:[7.5,0.15],open:{deg:135,cd:1800},a$:[]},{match:["c5r"],def:"open",d$:[0.35,0.22],open:{deg:100,cd:200,src:"est"},a$:[{id:"flat",deg:110,cd:89,src:"est"}]},{match:["astra 6x","astra"],def:"open",d$:[1,1],open:{deg:46,cd:14695},a$:[{id:"softbox",deg:100,cd:1328,src:"est"},{id:"grid30",deg:30,cd:12491,src:"est"}]},{match:["source four","source 4","leko"],def:"spotT26",open:null,a$:[{id:"spotT19",deg:19,cd:243520},{id:"spotT26",deg:26,cd:176255},{id:"spotT36",deg:36,cd:90885},{id:"spotT50",deg:50,cd:45650}]},{match:["4bank 4ft","4bank"],def:"open",d$:[4,1],open:{deg:120,cd:3375},a$:[{id:"eggcrate",deg:90,cd:2869,src:"est",opt:"90°"},{id:"flozier",deg:120,cd:1688,src:"est"}]},{match:["4bank 2ft"],def:"open",d$:[2,1],open:{deg:120,cd:1100},a$:[{id:"eggcrate",deg:90,cd:935,src:"est",opt:"90°"},{id:"flozier",deg:120,cd:550,src:"est"}]},{match:["diva-lite","diva lite","diva"],def:"open",d$:[1.8,1],open:{deg:120,cd:3375},a$:[{id:"eggcrate",deg:90,cd:2869,src:"est",opt:"90°"},{id:"flozier",deg:120,cd:1688,src:"est"}]},{match:["celeb 250","celeb"],def:"open",d$:[2.4,1.3],open:{deg:120,cd:3275},a$:[{id:"eggcrate",deg:90,cd:2784,src:"est",opt:"90°"}]},{match:["freestyle 31","freestyle"],def:"open",d$:[3,0.7],open:{deg:160,cd:2808},a$:[{id:"eggcrate",deg:90,cd:2387,src:"est",opt:"90°"}]},{match:["tweenie"],def:"open",lamp:"tungsten",open:{focus:[[9,72000],[59,7200]]},a$:[]},{match:["baby 1k","mole baby"],def:"open",lamp:"tungsten",open:{focus:[[9,175500],[46,18000]]},a$:[]},{match:["junior 2k","mole junior"],def:"open",lamp:"tungsten",open:{focus:[[10,405000],[47,50625]]},a$:[]},{match:["maxi-brute","maxi brute","nine-light","9-light"],def:"lensMF",open:null,a$:[{id:"lensVN",deg:11,cd:4050000},{id:"lensNS",deg:12,cd:3262500},{id:"lensMF",deg:21,cd:1237500},{id:"lensWF",deg:37,cd:400000}]},{match:["f4.7 d"],def:"open",m$:!0,fixed:!0,open:{focus:[[12,44100],[44,10080]]},a$:[]},{match:["f4.7 t"],def:"open",m$:!0,fixed:!0,open:{focus:[[12,37260],[44,8640]]},a$:[]},{match:["f4.7 vw"],def:"open",m$:!0,open:{focus:[[12,39816],[57,8928]]},a$:[]},{match:["f4.7 vw+c"],def:"open",m$:!0,open:{focus:[[12,19620],[55,6327]]},a$:[]},{match:["f6 d"],def:"open",m$:!0,fixed:!0,open:{focus:[[15,66510],[57,16020]]},a$:[]},{match:["f6 t"],def:"open",m$:!0,fixed:!0,open:{focus:[[15,58500],[57,14760]]},a$:[]},{match:["f6 vw"],def:"open",m$:!0,open:{focus:[[12,82584],[60,14490]]},a$:[]},{match:["f7 d"],def:"open",m$:!0,fixed:!0,open:{focus:[[13,88470],[52,21060]]},a$:[]},{match:["f7 t"],def:"open",m$:!0,fixed:!0,open:{focus:[[13,82800],[52,18900]]},a$:[]},{match:["f7 vw"],def:"open",m$:!0,open:{focus:[[13,111060],[60,18270]]},a$:[]},{match:["f7 vw+c"],def:"open",m$:!0,open:{focus:[[23,25470],[64,10530]]},a$:[]},{match:["f10 d"],def:"open",m$:!0,fixed:!0,open:{focus:[[12,178200],[55,24300]]},a$:[]},{match:["f10 t"],def:"open",m$:!0,fixed:!0,open:{focus:[[12,170100],[55,22500]]},a$:[]},{match:["f10 vw"],def:"open",m$:!0,open:{focus:[[11,198414],[53,21618]]},a$:[]},{match:["f10 vw+c"],def:"open",m$:!0,open:{focus:[[18,49410],[55,13860]]},a$:[]},{match:["f10 hp d"],def:"open",m$:!0,fixed:!0,open:{focus:[[13,179100],[54,43470]]},a$:[]},{match:["f10 hp t"],def:"open",m$:!0,fixed:!0,open:{focus:[[13,145800],[54,36540]]},a$:[]},{match:["f10 hp vw"],def:"open",m$:!0,open:{focus:[[12,224100],[55,42390]]},a$:[]},{match:["f10 shp d"],def:"open",m$:!0,fixed:!0,open:{focus:[[15,162000],[58,48906],[78,40788]]},a$:[]},{match:["f10 shp t"],def:"open",m$:!0,fixed:!0,open:{focus:[[15,128700],[58,37755],[78,31140]]},a$:[]},{match:["f10 shp vw"],def:"open",m$:!0,open:{focus:[[15,190620],[58,56070],[78,47160]]},a$:[]},{match:["f14 hp d"],def:"open",m$:!0,fixed:!0,open:{focus:[[11,442500],[52,88500]]},a$:[]},{match:["f14 hp t"],def:"open",m$:!0,fixed:!0,open:{focus:[[11,395875],[52,79575]]},a$:[]},{match:["f14 hp vw"],def:"open",m$:!0,open:{focus:[[15,326547],[56,68040]]},a$:[]},{match:["f20 d"],def:"open",m$:!0,fixed:!0,open:{focus:[[10,845000],[32,187250],[64,87250]]},a$:[]},{match:["f20 t"],def:"open",m$:!0,fixed:!0,open:{focus:[[10,735150],[32,161975],[64,75350]]},a$:[]},{match:["f6 lite d"],def:"open",m$:!0,fixed:!0,open:{focus:[[8.5,37260],[52,4716]]},a$:[]},{match:["f6 lite t"],def:"open",m$:!0,fixed:!0,open:{focus:[[8.5,31707],[46,6237],[52,4032]]},a$:[]},{match:["f6 lite vw"],def:"open",m$:!0,open:{focus:[[9,23940],[55,4455],[63,3483]]},a$:[]},{match:["softled 1 d"],def:"open",d$:[1,0.23],fixed:!0,open:{deg:76,cd:1943},a$:[{id:"eggcrateM",deg:58,cd:1660},{id:"eggcrateN",deg:35,cd:1590}]},{match:["softled 1 t"],def:"open",d$:[1,0.23],fixed:!0,open:{deg:76,cd:1653},a$:[{id:"eggcrateM",deg:58,cd:1412},{id:"eggcrateN",deg:35,cd:1352}]},{match:["softled 1 vw"],def:"open",d$:[1,0.23],open:{deg:76,cd:2412},a$:[{id:"eggcrateM",deg:58,cd:2060,src:"est"},{id:"eggcrateN",deg:35,cd:1973,src:"est"}]},{match:["softled 1xl d"],def:"open",d$:[2,0.23],fixed:!0,open:{deg:79,cd:5436},a$:[{id:"eggcrateM",deg:55,cd:4642},{id:"eggcrateN",deg:33,cd:4447}]},{match:["softled 1xl t"],def:"open",d$:[2,0.23],fixed:!0,open:{deg:79,cd:4280},a$:[{id:"eggcrateM",deg:55,cd:3655},{id:"eggcrateN",deg:33,cd:3501}]},{match:["softled 1xl vw"],def:"open",d$:[2,0.23],open:{deg:79,cd:6345},a$:[{id:"eggcrateM",deg:55,cd:5419,src:"est"},{id:"eggcrateN",deg:33,cd:5190,src:"est"}]},{match:["softled 2 d"],def:"open",d$:[1,0.43],fixed:!0,open:{deg:77,cd:4853},a$:[{id:"eggcrateM",deg:58,cd:4144,src:"est"},{id:"eggcrateN",deg:35,cd:3969,src:"est"}]},{match:["softled 2 t"],def:"open",d$:[1,0.43],fixed:!0,open:{deg:77,cd:4092},a$:[{id:"eggcrateM",deg:58,cd:3494},{id:"eggcrateN",deg:35,cd:3347}]},{match:["softled 2 vw"],def:"open",d$:[1,0.43],open:{deg:77,cd:6039},a$:[{id:"eggcrateM",deg:58,cd:5157,src:"est"},{id:"eggcrateN",deg:35,cd:4940,src:"est"}]},{match:["softled 2 vw+c"],def:"open",d$:[1,0.43],open:{deg:77,cd:5679},a$:[{id:"eggcrateM",deg:58,cd:4850,src:"est"},{id:"eggcrateN",deg:35,cd:4645,src:"est"}]},{match:["softled 2xl d"],def:"open",d$:[2,0.43],fixed:!0,open:{deg:80,cd:10530},a$:[{id:"eggcrateM",deg:55,cd:8993},{id:"eggcrateN",deg:33,cd:8614}]},{match:["softled 2xl t"],def:"open",d$:[2,0.43],fixed:!0,open:{deg:80,cd:8289},a$:[{id:"eggcrateM",deg:55,cd:7079},{id:"eggcrateN",deg:33,cd:6780}]},{match:["softled 2xl vw"],def:"open",d$:[2,0.43],open:{deg:80,cd:11997},a$:[{id:"eggcrateM",deg:55,cd:10245,src:"est"},{id:"eggcrateN",deg:33,cd:9814,src:"est"}]},{match:["softled 2xl vw+c"],def:"open",d$:[2,0.43],open:{deg:78,cd:11700},a$:[{id:"eggcrateM",deg:45,cd:9992},{id:"eggcrateN",deg:33,cd:9571}]},{match:["softled 4 d"],def:"open",d$:[1,0.62],fixed:!0,open:{deg:79,cd:7749},a$:[{id:"eggcrateM",deg:38,cd:6618},{id:"eggcrateN",deg:28,cd:6339}]},{match:["softled 4 t"],def:"open",d$:[1,0.62],fixed:!0,open:{deg:79,cd:6102},a$:[{id:"eggcrateM",deg:38,cd:5211},{id:"eggcrateN",deg:28,cd:4992}]},{match:["softled 4 vw"],def:"open",d$:[1,0.62],open:{deg:79,cd:9027},a$:[{id:"eggcrateM",deg:38,cd:7709,src:"est"},{id:"eggcrateN",deg:28,cd:7384,src:"est"}]},{match:["softled 4 vw+c"],def:"open",d$:[1,0.62],open:{deg:80,cd:11250},a$:[{id:"eggcrateM",deg:45,cd:9608},{id:"eggcrateN",deg:35,cd:9203}]},{match:["softled 8 d"],def:"open",d$:[2,0.62],fixed:!0,open:{deg:82,cd:19854},a$:[{id:"eggcrateM",deg:45,cd:16955},{id:"eggcrateN",deg:31,cd:16241}]},{match:["softled 8 t"],def:"open",d$:[2,0.62],fixed:!0,open:{deg:82,cd:14898},a$:[{id:"eggcrateM",deg:45,cd:12723},{id:"eggcrateN",deg:31,cd:12187}]},{match:["softled 8 vw"],def:"open",d$:[2,0.62],open:{deg:82,cd:21456},a$:[{id:"eggcrateM",deg:45,cd:18323,src:"est"},{id:"eggcrateN",deg:31,cd:17551,src:"est"}]},{match:["softled 8 vw+c"],def:"open",d$:[2,0.62],open:{deg:80,cd:23940},a$:[{id:"eggcrateM",deg:44,cd:20445,src:"est"},{id:"eggcrateN",deg:30,cd:19583,src:"est"}]},{match:["softled 8xl d"],def:"open",d$:[1.9,1.39],fixed:!0,open:{deg:87,cd:22219},a$:[{id:"eggcrateM",deg:55,cd:18975},{id:"eggcrateN",deg:33,cd:18175}]},{match:["softled 8xl t"],def:"open",d$:[1.9,1.39],fixed:!0,open:{deg:87,cd:18206},a$:[{id:"eggcrateM",deg:55,cd:15548},{id:"eggcrateN",deg:33,cd:14893}]},{match:["softled 8xl vw"],def:"open",d$:[1.9,1.39],open:{deg:87,cd:27324},a$:[{id:"eggcrateM",deg:55,cd:23335,src:"est"},{id:"eggcrateN",deg:33,cd:22351,src:"est"}]},{match:["softled 8xl vw+c"],def:"open",d$:[1.9,1.39],open:{deg:86,cd:29979},a$:[{id:"eggcrateM",deg:55,cd:25602,src:"est"},{id:"eggcrateN",deg:33,cd:24523,src:"est"}]},{match:["softled 1 lite vw+rgb"],def:"open",d$:[1,1],open:{deg:100,cd:2133},a$:[{id:"eggcrateM",deg:45,cd:1822,src:"est"}]},{match:["softled 2 lite d"],def:"open",d$:[1.6,0.8],fixed:!0,open:{deg:100,cd:5877},a$:[{id:"eggcrateM",deg:45,cd:5019},{id:"eggcrateN",deg:35,cd:4807}]},{match:["softled 2 lite t"],def:"open",d$:[1.6,0.8],fixed:!0,open:{deg:100,cd:5031},a$:[{id:"eggcrateM",deg:45,cd:4296},{id:"eggcrateN",deg:35,cd:4115}]},{match:["softled 2 lite vw"],def:"open",d$:[1.6,0.8],open:{deg:100,cd:5913},a$:[{id:"eggcrateM",deg:45,cd:5050},{id:"eggcrateN",deg:35,cd:4837}]},{match:["candle"],def:"open",open:{deg:360,cd:1},a$:[]},{match:["china"],def:"open",open:{deg:360,cd:170,src:"est"},a$:[]},{match:["practical","60w","bulb"],def:"open",open:{deg:360,cd:64},a$:[]}];

  function photoOf(name) {
    const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const n = norm(name);
    if (!n) return null;
    for (const e of PHOTO) {
      if ((e.match || []).some(m => { const mm = norm(m); return mm.length >= 2 && n.includes(mm); })) return e;
    }
    for (const e of PHOTO) {
      if ((e.match || []).some(m => { const mm = norm(m); return mm.length >= 2 && mm.includes(n); })) return e;
    }
    return null;
  }

  return {
    LIGHTS, MODIFIERS, GELS, CAMERAS, LENSES, ASPECTS, SHUTTERS, APERTURES, ISOS, ND,
    SUBJECTS, FURNITURE, GEAR, ARMS, PALETTE,
    SKINS, SHIRTS, TOPS, BOTTOMS, GLASSES, BOT_COLORS, HAIRS, HAIR_COLORS, BEARDS, SEXES, POSES, KIND_FR, KIND_LABEL, SURFACE_FR,
    GEAR_SHAPE, STAND_IDS, STAND_BAG_IDS, FURN_SHAPE, ASPECT_V, lensGroups, camGroups, lightBrandGroups,
    PICT_PROFILES, BRAND_PROFILE, profileGroups, pictProfileById,
    lightById, modById, gelById, camById, subById, furnById, gearById, lensById,
    pwrOf, PWR_V, PWR_P, BATTERIES, battById, BATT_DEF, battOf, pwrEffOf, sunPos,
    ACCESSORIES, accById,
    makeElement, uid, cordPlan, circuits, cableLen,
    /* R20 : un gear est-il du matériel Élec (brand « Élec » ou nappe) ? */
    isElecDef: defId => { const g = gearById[defId]; return !!(g && isElec(g)); },
    PHOTO, photoOf,
  };
})();