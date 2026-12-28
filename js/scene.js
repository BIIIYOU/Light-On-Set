/* ═══════════════════════════════════════════════════════════
   Light on set — scene.js : modèle de scène, démo, undo/redo,
   persistance (localStorage), encodage partage (URL/JSON)
   ═══════════════════════════════════════════════════════════ */
"use strict";

const Scene = (() => {

  const LS_KEY = "lumaplans:v1";

  /* ─────────── Scène vierge ─────────── */
  function newScene(name) {
    return {
      v: 1,
      id: "sc-" + Date.now().toString(36),
      name: name || "Nouvelle scène",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      room: { w: 9, h: 6.5, fin: "blanc",     // mètres + finition des murs (rebonds, 2026-12-24)
              ouvertures: [] },               // chantier D : fenêtres/portes (jour qui entre)
      settings: {
        grid: true, shadows: true, beams: true,
        heat: false, labels: true, snap: true, angles: true,
        power: true,               /* P4b : power paths (câbles source → lumières) */
      },
      rot: 0,                      /* P4c : rotation du canvas (radians, centre = salle) */
      layersHidden: [],            /* P4c : noms de calques masqués */
      mirrorLine: "",              /* P4d : ligne miroir "" | "lr" | "ud" | "shot" */
      fixtureScale: 1,             /* P4d : échelle du matériel (0.5 à 2) */
      sunCalc: { date: "", time: "", lat: 48.86, lon: 2.35, cap: 0 },  /* R2 : position solaire par date/heure/lieu */
      weather: "none",            /* chantier B : ciel & météo none/haze/fog/rain/snow */
      elements: [],
      cables: [],                      /* R19 : tracés de câbles manuels (polylignes du plan) */
      shots: [],                       // §5.5 : liste de cadrages (shot list)
      packed: {},                      // checklist matériel : clés cochées
    };
  }

  /* ─────────── Scène de démonstration ───────────
     Une interview classique : sujet de 3/4, caméra de face,
     key 45°, réflecteur de remplissage, contre-jour, cyc.  */
  function demoScene() {
    const s = newScene("Interview — démo");
    const add = (kind, defId, x, y, props) => {
      const el = DATA.makeElement(kind, defId, x, y);
      Object.assign(el, props || {});
      s.elements.push(el);
      return el;
    };

    // Fond : cyc derrière le sujet (côté gauche)
    add("furniture", "cyclorama", 2.9, 0.75, { rot: Math.PI / 2, name: "Cyc / fond" });
    add("furniture", "bookshelf", 1.2, 2.6, { rot: Math.PI / 2 });
    add("furniture", "plant", 1.15, 4.6);
    add("furniture", "rug", 4.3, 3.5, { rot: 0 });

    // Sujet de 3/4 face caméra (caméra à droite)
    add("subject", "sub-solo", 4.1, 3.35, { rot: -0.12, name: "Sujet" });

    // Caméra cinéma de face, légèrement axiale
    add("camera", "alexa-35", 6.55, 3.05, { rot: 3.02, lens: 50, lensName: "50 mm f/1.4", label: "Cam 1",
      acc: ["cfx-b-160", "tripod-video", "micro-canon", "batt-fz100"] });
    // Caméra serrée profil
    add("camera", "sony-fx3", 4.55, 5.35, { rot: -1.79, lens: 85, lensName: "85 mm f/1.3", mount: "gimbal", label: "Cam 2",
      acc: ["sd-v90-256", "batt-npf", "gimbal-rs3"] });

    // Key : LS 600d à 45° avant (côté caméra haut), sur pied
    add("light", "aputure-ls-600d", 5.55, 1.45, {
      rot: 2.22, height: 2.35, tilt: 19, power: 85, name: "Key — LS 600d",
    });
    // Remplissage : réflecteur face au sujet, côté caméra bas
    add("gear", "reflector", 5.7, 4.9, { rot: -2.36, surface: "argent", name: "Réflecteur argent" });
    // Contre / cheveux : Amaran 300x derrière le sujet.
    // Power 30 (et non 45) : avec la photométrie Ω it8, Ω(30°) est
    // 11× plus petit que Ω(105°) de la key — à 45 % le contre
    // surpasserait la key au visage et les rôles s'inverseraient.
    add("light", "aputure-amaran-300x", 1.9, 4.3, {
      rot: -0.41, height: 2.3, tilt: 30, power: 30, name: "Contre — Amaran 300x",
      modifier: "grid30",
    });
    // Décor : drapeau noir pour découper le fond
    add("gear", "flag", 2.3, 2.7, { rot: 0.6 });
    // Micro-panicaut au-dessus du sujet
    add("gear", "boom", 5.1, 2.55, { rot: 2.5, height: 1.9 });

    /* R19 (2026-12-28) : cablage tracé à la main — prise murale → feeder →
       lunchbox 6 → stinger → key LS 600d (la chaîne Blushtools complète,
       visible au premier lancement). L'Amaran 300x est V-mount : batterie,
       pas de câble. */
    const po = add("gear", "outlet-32", 8.8, 1.6, { name: "Prise plateau" });
    const lb = add("gear", "distro-6", 7.9, 6.05, { name: "Lunchbox 6" });
    const keyL = s.elements.find(e => e.name === "Key — LS 600d");
    s.cables.push(
      { id: DATA.uid(), pts: [[8.8, 1.6], [8.45, 3.8], [7.9, 6.05]], from: po.id, to: lb.id, hide: false, kind: "feed" },
      { id: DATA.uid(), pts: [[7.9, 6.05], [6.9, 3.7], [5.55, 1.45]], from: lb.id, to: keyL ? keyL.id : "", hide: false, kind: "cord" },
    );

    return s;
  }

  /* ─────────── Bibliothèque de light plots (chantier E, 2026-12-25) ──
     Gabarits intégrés : build() reconstruit la scène à chaque appel
     (éléments frais, ids propres). Les presets utilisateurs vivent dans
     store.presets (localStorage, hors Sync Firebase). */
  function plotScene(name) {
    const s = newScene(name);
    const add = (kind, defId, x, y, props) => {
      const el = DATA.makeElement(kind, defId, x, y);
      Object.assign(el, props || {});
      s.elements.push(el);
      return el;
    };
    return { s, add };
  }

  const PLOTS = [
    { id: "interview3", name: "Interview — 3 points",
      desc: "Key 45°, réflecteur argent, contre grid30, caméra de face, cyc",
      build: () => {
        const { s, add } = plotScene("Interview — 3 points");
        add("furniture", "cyclorama", 2.9, 0.75, { rot: Math.PI / 2, name: "Cyc / fond" });
        add("subject", "sub-solo", 4.1, 3.35, { rot: -0.12, name: "Sujet" });
        add("camera", "alexa-35", 6.55, 3.05, { rot: 3.02, lens: 50, lensName: "50 mm f/1.4", label: "Cam 1", acc: [] });
        add("light", "aputure-ls-600d", 5.55, 1.45, { rot: 2.22, height: 2.35, tilt: 19, power: 85, name: "Key — LS 600d" });
        add("gear", "reflector", 5.7, 4.9, { rot: -2.36, surface: "argent", name: "Réflecteur argent" });
        add("light", "aputure-amaran-300x", 1.9, 4.3, { rot: -0.41, height: 2.3, tilt: 30, power: 30, name: "Contre — Amaran 300x", modifier: "grid30" });
        add("gear", "flag", 2.3, 2.7, { rot: 0.6 });
        return s;
      } },
    { id: "noir", name: "Noir — key dure",
      desc: "Dedolight latéral, flag négatif, caméra profil, mur noir",
      build: () => {
        const { s, add } = plotScene("Noir — key dure");
        add("subject", "sub-solo", 4.5, 3.3, { rot: 1.57, name: "Sujet" });
        add("camera", "sony-fx3", 2.6, 3.3, { rot: 0, lens: 85, lensName: "85 mm f/1.3", label: "Cam 1", acc: [] });
        add("light", "dedolight-dlh4", 3.4, 1.6, { rot: 0.995, height: 2.5, tilt: 15, power: 90, name: "Key — DLH4" });
        add("gear", "flag", 5.6, 3.0, { rot: 2.87, name: "Négatif — flag" });
        add("furniture", "black-wall", 7.8, 3.3, { rot: Math.PI / 2, name: "Mur noir" });
        return s;
      } },
    { id: "deuxcam", name: "Drame — 2 caméras",
      desc: "Key douce box120, deux caméras croisées, réflecteur blanc",
      build: () => {
        const { s, add } = plotScene("Drame — 2 caméras");
        add("subject", "sub-solo", 3.8, 3.4, { rot: 0.4, name: "Sujet A" });
        add("subject", "sub-solo", 5.4, 3.9, { rot: 2.9, name: "Sujet B" });
        add("camera", "alexa-35", 7.2, 2.3, { rot: 2.42, lens: 50, lensName: "50 mm f/1.4", label: "Cam 1", acc: [] });
        add("camera", "sony-fx3", 1.9, 5.4, { rot: -0.81, lens: 35, lensName: "35 mm f/1.4", label: "Cam 2", acc: [] });
        add("light", "aputure-nova-p300c", 4.5, 1.2, { rot: 1.53, height: 2.6, tilt: 20, power: 75, name: "Key — Nova P300c", modifier: "box120" });
        add("gear", "reflector", 6.8, 5.0, { rot: -2.59, surface: "blanc", name: "Réflecteur blanc" });
        add("furniture", "bookshelf", 1.2, 2.6, { rot: Math.PI / 2 });
        add("furniture", "rug", 4.5, 3.6, { rot: 0 });
        return s;
      } },
    { id: "produit", name: "Produit — table rasante",
      desc: "Table, deux clés croisées + overhead skypanel, sans sujet",
      build: () => {
        const { s, add } = plotScene("Produit — table rasante");
        add("furniture", "table", 4.5, 3.25, { rot: 0, name: "Table" });
        add("light", "aputure-amaran-p300x", 2.6, 2.1, { rot: 0.545, height: 1.8, tilt: 45, power: 70, name: "Clé G — P300x", modifier: "box90" });
        add("light", "aputure-amaran-p300x", 6.4, 4.4, { rot: -2.597, height: 1.8, tilt: 45, power: 55, name: "Clé D — P300x" });
        add("light", "arri-skypanel-s30c", 4.5, 3.25, { rot: 0, height: 2.9, tilt: 80, power: 80, name: "Overhead — SkyPanel S30" });
        add("furniture", "cyclorama", 4.5, 0.9, { rot: 0, name: "Cyc / fond" });
        add("camera", "alexa-mini", 4.5, 5.9, { rot: -1.5708, lens: 85, lensName: "85 mm f/1.4", label: "Cam 1", acc: [] });
        return s;
      } },
    { id: "sociale", name: "Ambiance — haze + contre",
      desc: "Key douce box60, deux contres, scène en haze",
      build: () => {
        const { s, add } = plotScene("Ambiance — haze + contre");
        s.weather = "haze";
        add("furniture", "cyclorama", 2.7, 0.8, { rot: Math.PI / 2, name: "Cyc / fond" });
        add("subject", "sub-solo", 4.3, 3.4, { rot: -0.3, name: "Sujet" });
        add("camera", "alexa-mini", 6.5, 3.1, { rot: 3.0, lens: 50, lensName: "50 mm f/1.4", label: "Cam 1", acc: [] });
        add("light", "aputure-ls-600d", 5.5, 1.5, { rot: 2.13, height: 2.4, tilt: 20, power: 80, name: "Key — LS 600d", modifier: "box60" });
        add("light", "aputure-storm-400x", 2.1, 5.3, { rot: -0.71, height: 2.3, power: 45, name: "Contre G — Storm 400x" });
        add("light", "aputure-amaran-60d", 2.0, 1.4, { rot: 0.716, height: 2.2, power: 35, name: "Contre D — Amaran 60d" });
        return s;
      } },
  ];

  /* ─────────── Encodage partage ─────────── */
  /* Audit (k) : TextEncoder/TextDecoder au lieu de btoa(unescape(...))
     (déprécié) — mêmes octets UTF-8, donc liens #d= existants toujours
     lisibles ; decode garde le chemin legacy en repli. */
  function encode(scene) {
    const json = JSON.stringify(scene);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 4096) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096));
    const b64 = btoa(bin);
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decode(str) {
    let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4) b64 += "=";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    let json;
    try { json = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch (e) { json = decodeURIComponent(escape(bin)); }
    return JSON.parse(json);
  }

  /* Lit la scène depuis l'URL (#d=...) s'il y en a une. */
  function fromURL() {
    const m = location.hash.match(/[#&]d=([A-Za-z0-9\-_]+)/);
    if (!m) return null;
    try { return decode(m[1]); } catch (e) { return null; }
  }

  /* ─────────── Persistance ─────────── */
  function loadStore() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* stockage indisponible (file:// ancien navigateur) */ }
    return { current: null, scenes: {} };
  }
  function saveStore(store) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(store)); } catch (e) {}
  }
  function persist(scene, store) {
    scene.updatedAt = Date.now();
    store.scenes[scene.id] = scene;
    store.current = scene.id;
    saveStore(store);
  }

  /* ─────────── Helpers ─────────── */
  function elById(scene, id) { return scene.elements.find(e => e.id === id); }
  function subjects(scene) { return scene.elements.filter(e => e.kind === "subject"); }
  function lights(scene) { return scene.elements.filter(e => e.kind === "light" && e.on); }
  function byType(scene, kind) { return scene.elements.filter(e => e.kind === kind); }

  /* Identification des anciens defId de caméras (migration v1 → v2). */
  const LEGACY_CAM = {
    "cam-cinema": "alexa-35",
    "cam-mirrorless": "sony-fx3",
    "cam-ptz": "cam-ptz",
    "cam-vlog": "cam-vlog",
  };

  /* Valide une scène importée (champs manquants → défauts)
     et migre les anciennes scènes (caméras sans capteur, etc.). */
  function sanitize(sc) {
    if (!sc || typeof sc !== "object" || !Array.isArray(sc.elements)) return null;
    const s = Object.assign(newScene(sc.name), sc);
    s.room = Object.assign({ w: 9, h: 6.5 }, sc.room);
    /* Chantier D (2026-12-25) : ouvertures — fenêtres/portes dans les
       murs (jour qui entre). Rectangle uniquement ; champs coercés. */
    if (!Array.isArray(s.room.ouvertures)) s.room.ouvertures = [];
    s.room.ouvertures = s.room.ouvertures
      .filter(o => o && typeof o === "object")
      .map((o, i) => {
        const type = o.type === "porte" ? "porte" : "fenetre";
        const mur = ["n", "e", "s", "o"].indexOf(o.mur) >= 0 ? o.mur : "n";
        const larg = Math.min(6, Math.max(0.6, +o.larg || 1.4));
        const haut = Math.min(3.5, Math.max(0.5, +o.haut || (type === "porte" ? 2.1 : 2.2)));
        const bas = Math.min(haut - 0.3, Math.max(0, +o.bas || (type === "porte" ? 0 : 0.9)));
        const pos = Math.min(1, Math.max(0, isFinite(+o.pos) ? +o.pos : 0.5));
        return { id: typeof o.id === "string" && o.id ? o.id : "o" + i + "-" + mur,
                 mur, pos, larg, type, haut, bas };
      });
    s.settings = Object.assign(newScene().settings, sc.settings);
    /* P4c : rotation + calques + underlay (anciennes scènes → défauts) */
    s.rot = +s.rot || 0;
    if (!Array.isArray(s.layersHidden)) s.layersHidden = [];
    if (s.room.pts && !Array.isArray(s.room.pts)) s.room.pts = null;
    if (s.underlay && !s.underlay.src) s.underlay = null;
    /* P4d : ligne miroir + échelle matériel (anciennes scènes → défauts) */
    if (["lr", "ud", "shot"].indexOf(s.mirrorLine) < 0) s.mirrorLine = "";
    s.fixtureScale = Math.min(2, Math.max(0.5, +s.fixtureScale || 1));
    /* R2 (2026-12-25) : position solaire (anciennes scènes → défauts Paris) */
    const scc = s.sunCalc;
    if (!scc || typeof scc !== "object") s.sunCalc = { date: "", time: "", lat: 48.86, lon: 2.35, cap: 0 };
    else {
      if (typeof scc.date !== "string") scc.date = "";
      if (typeof scc.time !== "string") scc.time = "";
      scc.lat = isFinite(+scc.lat) ? +scc.lat : 48.86;
      scc.lon = isFinite(+scc.lon) ? +scc.lon : 2.35;
      scc.cap = isFinite(+scc.cap) ? ((+scc.cap % 360) + 360) % 360 : 0;
    }
    /* Chantier B : ciel & météo (anciennes scènes → dégagé) */
    if (["none", "haze", "fog", "rain", "snow"].indexOf(s.weather) < 0) s.weather = "none";
    s.elements = s.elements.filter(e => e && typeof e === "object" && e.kind && e.id);
    /* R19 : tracés de câbles (anciennes scènes → []) */
    if (!Array.isArray(s.cables)) s.cables = [];
    s.cables = s.cables
      .filter(c => c && typeof c === "object" && Array.isArray(c.pts))
      .map((c, i) => ({
        id: typeof c.id === "string" && c.id ? c.id : "cab-" + i + "-" + Date.now().toString(36),
        pts: c.pts.filter(p => Array.isArray(p) && isFinite(+p[0]) && isFinite(+p[1])).map(p => [+p[0], +p[1]]),
        from: typeof c.from === "string" ? c.from : "",
        to: typeof c.to === "string" ? c.to : "",
        hide: c.hide === true,
        kind: c.kind === "feed" ? "feed" : "cord",
      }))
      .filter(c => c.pts.length >= 2);
    for (const e of s.elements) {
      if (typeof e.x !== "number" || typeof e.y !== "number") { e.x = 4; e.y = 3; }
      if (typeof e.rot !== "number") e.rot = 0;
      /* — Migration caméras v1 (lensEq) → v2 (sensor/lens/aspect/expo) — */
      if (e.kind === "camera") {
        if (LEGACY_CAM[e.defId]) e.defId = LEGACY_CAM[e.defId];
        if (!DATA.camById[e.defId]) e.defId = "alexa-35";
        const d = DATA.camById[e.defId];
        if (!Array.isArray(e.sensor) || e.sensor.length !== 2) e.sensor = d.sensor.slice();
        if (typeof e.lens !== "number" || e.lens <= 0) e.lens = e.lensEq || d.lens;
        if (!e.lensName) e.lensName = e.lens + " mm";
        if (!e.aspect) e.aspect = "16:9";
        if (typeof e.iso !== "number") e.iso = 800;
        if (typeof e.aperture !== "number") e.aperture = 2.8;
        if (!e.shutter) e.shutter = "1/50";
        if (typeof e.camHeight !== "number") e.camHeight = d.height;
        if (!e.mount) e.mount = d.mounts[0];
        if (!e.lensMount) e.lensMount = d.lensMount || "—";
        /* it8 : mise au point manuelle (0 = auto sujet) */
        if (typeof e.focus !== "number" || e.focus < 0) e.focus = 0;
        /* it9 : filtre ND (IL, 0-8) */
        if (typeof e.nd !== "number" || e.nd < 0 || e.nd > 8) e.nd = 0;
        /* Accessoires caméra (2026-12-20) : ids valides ; doublons
           volontaires (listes déroulantes + quantités, 2026-12-20) =
           2× la même carte SD, etc. */
        if (!Array.isArray(e.acc)) e.acc = [];
        e.acc = e.acc.filter(a => typeof a === "string" && !!DATA.accById[a]);
        delete e.lensEq;
      }
      /* — Migration sujets : visage paramétrable (v3) — */
      if (e.kind === "subject") {
        if (!e.hair || !DATA.HAIRS.some(h => h.id === e.hair)) e.hair = "court";
        if (typeof e.hairColor !== "string" || !e.hairColor) e.hairColor = "#2c2620";
        if (!e.beard || !DATA.BEARDS.some(b => b.id === e.beard)) e.beard = "none";
        /* it7/R17 : sexe + lunettes (bool → style, whitelist DATA.GLASSES) */
        if (!e.sex || !DATA.SEXES.some(x => x.id === e.sex)) e.sex = "homme";
        if (e.glasses === true) e.glasses = "classiques";
        else if (e.glasses === false) e.glasses = "";
        if (typeof e.glasses !== "string" || !DATA.GLASSES.some(g => g.id === e.glasses)) e.glasses = "";
        /* it8/R15 : posture (hauteur des yeux + maille — whitelist DATA.POSES) */
        if (!DATA.POSES.some(p => p.id === e.pose)) e.pose = "debout";
        /* nuit 2026-12-20 : assise choisie */
        if (typeof e.seat !== "string" || (e.seat && !(DATA.furnById[e.seat] && DATA.furnById[e.seat].cat === "assise"))) e.seat = "";
        /* R17 (2026-12-27) : vestiaire — styles haut/bas (whitelists) +
           couleur du bas ; objets portés (champ R16) retirés complètement */
        if (!DATA.TOPS.some(t => t.id === e.top)) e.top = "tee-shirt";
        if (!DATA.BOTTOMS.some(b => b.id === e.bottom)) e.bottom = "pantalon";
        if (typeof e.bottomColor !== "string" || !/^#[0-9a-fA-F]{6}$/.test(e.bottomColor)) e.bottomColor = DATA.BOT_COLORS[0];
        delete e.carried;
        /* 2026-12-20 : pose des bras */
        if (e.arms !== "leves") e.arms = "bas";
        /* V6 : repères de cadrage corporel (défaut : affichés) */
        if (e.guides !== false) e.guides = true;
      }
      /* — Migration matériel : surface valide pour le modèle de réflecteur,
           hauteur du réflecteur (item 15) + couplage pied standId/holdId — */
      if (e.kind === "gear") {
        const gdS = DATA.gearById[e.defId];
        if (gdS && gdS.bounce && gdS.faces && gdS.faces.indexOf(e.surface) < 0) e.surface = gdS.faces[0];
        if (gdS && gdS.bounce) {
          if (!(typeof e.height === "number" && e.height >= 0.2 && e.height <= 3.2)) e.height = gdS.ph || 1.0;
          if (typeof e.standId !== "string") e.standId = "";
        }
        if (DATA.STAND_IDS.indexOf(e.defId) >= 0 && typeof e.holdId !== "string") e.holdId = "";
      }
      /* — Migration lumières : champs RVB + alimentation (2026-12-20) — */
      if (e.kind === "light") {
        if (typeof e.rgbMode !== "boolean") e.rgbMode = false;
        if (!Array.isArray(e.r)) e.r = [1, 1, 1];
        if (typeof e.beamOverride !== "number") e.beamOverride = 0;
        /* Ciel solaire (2026-12-24, étude Blushtools) : état clair/voilé/
           couvert + ciel ambiant 7 500 K */
        if ((DATA.lightById[e.modelId] || {}).sun) {
          if (["clear", "hazy", "overcast"].indexOf(e.sunCond) < 0) e.sunCond = "clear";
          if (typeof e.sunSky !== "boolean") e.sunSky = true;
        }
        /* Alimentation : auto (défaut constructeur) | secteur | batterie ;
           battId = id du catalogue BATTERIES ("" = défaut de classe) */
        if (e.pwrMode !== "secteur" && e.pwrMode !== "batterie") e.pwrMode = "auto";
        if (typeof e.battId !== "string" || !DATA.battById[e.battId]) e.battId = "";
        /* R1 (2026-12-25) : lien manuel vers une source du plan ("" = auto) */
        if (typeof e.srcId !== "string") e.srcId = "";
      }
      /* — Migration caméras : profil d'image (it11), batterie (2026-12-20),
           balance des blancs (item 14) — */
      if (e.kind === "camera") {
        if (!e.profile) e.profile = DATA.BRAND_PROFILE[(DATA.camById[e.defId] || {}).brand] || "709";
        if (typeof e.battId !== "string" || !DATA.battById[e.battId]) e.battId = "";
        if (typeof e.wbK !== "number" || !(e.wbK >= 0)) e.wbK = 0;
      }
    }
    /* Couplage trépied ⇄ réflecteur (item 15, 2026-12-20) : les deux
       références doivent se désigner, sinon chacune est effacée */
    for (const e of s.elements) {
      /* Liaison sujet→caméra (audit regard extérieur, 2026-12-21) : le
         lien vit sur le SUJET (camId = id d'une caméra) ; une scène
         importée ou partagée peut porter un camId orphelin → effacé */
      if (e.kind === "subject") {
        if (typeof e.camId !== "string") e.camId = "";
        else if (e.camId && !s.elements.some(q => q.kind === "camera" && q.id === e.camId)) e.camId = "";
        continue;
      }
      if (e.kind !== "gear") continue;
      if (e.standId) {
        const st = s.elements.find(q => q.id === e.standId);
        if (!st || st.kind !== "gear" || DATA.STAND_IDS.indexOf(st.defId) < 0 || st.holdId !== e.id) e.standId = "";
      }
      if (e.holdId) {
        const r = s.elements.find(q => q.id === e.holdId);
        const gdR = r && DATA.gearById[r.defId];
        if (!r || r.kind !== "gear" || !(gdR && gdR.bounce) || r.standId !== e.id) e.holdId = "";
      }
    }
    /* §5.5 shot list (2026-12-20) : liste de cadrages par scène —
       ids valides, champs coerceés en chaînes */
    if (!Array.isArray(s.shots)) s.shots = [];
    s.shots = s.shots.filter(q => q && typeof q === "object" && q.id).map(q => ({
      id: String(q.id),
      nom: typeof q.nom === "string" ? q.nom : "",
      camId: typeof q.camId === "string" ? q.camId : "",
      taille: typeof q.taille === "string" ? q.taille : "",
      notes: typeof q.notes === "string" ? q.notes : "",
    }));
    /* Checklist matériel (2026-12-20) : cases cochées (clé → 1) */
    if (!s.packed || typeof s.packed !== "object" || Array.isArray(s.packed)) s.packed = {};
    else for (const k of Object.keys(s.packed)) {
      if (typeof s.packed[k] !== "number") delete s.packed[k];
      else s.packed[k] = 1;
    }
    if (!s.id) s.id = "sc-" + Date.now().toString(36);
    return s;
  }

  return { LS_KEY, newScene, demoScene, PLOTS, encode, decode, fromURL, loadStore, saveStore, persist, elById, subjects, lights, byType, sanitize };
})();


/* ═══════════════════════════════════════════════════════════
   History — pile d'annulation (captures JSON de la scène)
   ═══════════════════════════════════════════════════════════ */
const History = (() => {
  const LIMIT = 80;
  let undoStack = [], redoStack = [];

  function reset(scene) { undoStack = [JSON.stringify(scene)]; redoStack = []; }
  /* À appeler AVANT chaque mutation (la scène courante est encore l'état propre). */
  function push(scene) {
    undoStack.push(JSON.stringify(scene));
    if (undoStack.length > LIMIT) undoStack.shift();
    redoStack = [];
  }
  /* Retourne la scène précédente (ou null). */
  function undo(scene) {
    if (undoStack.length < 2) return null;
    redoStack.push(JSON.stringify(scene));
    return JSON.parse(undoStack.pop());
  }
  function redo(scene) {
    if (!redoStack.length) return null;
    undoStack.push(JSON.stringify(scene));
    return JSON.parse(redoStack.pop());
  }
  function canUndo() { return undoStack.length >= 2; }
  function canRedo() { return redoStack.length > 0; }

  return { reset, push, undo, redo, canUndo, canRedo };
})();