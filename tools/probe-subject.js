/* probe-subject.js — sujet assis + objets portés (nuit 2026-12-20, chantier 3)
   Moteur (via la page) : Light.headHeightOf pour debout et chaque assise
   (formule : seatH + stature − 1,03 ; chaise 0,45 conserve la valeur it8).
   Plan (#plan) : delta de pixels (seuil 30 sur la somme des 3 canaux) contre
   la baseline sujet nu — 5 assises (emprise du siège) puis les 9 objets
   portés (glyphe).
   3D (clic #pv3d) : delta global du canvas pour micro, guitare, violoncelle
   et tabouret de bar vs chaise générique.
   Aperçu (#subjectPreview) : delta pour micro, cravate, harmonica.
   Erreurs page : Log.enable (level error) capturé pendant le run.
   Port 9353, profil .chrome-probesubject. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9353;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probesubject");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const ch = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + PROFILE,
    "--window-size=1680,1000",
    "--allow-file-access-from-files",
    URL,
  ], { stdio: "ignore" });

  let ws = null, idc = 0;
  const pending = new Map();
  const pageErrors = [];
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(300);
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      const list = await res.json();
      const page = list.find(t => t.type === "page" && t.webSocketDebuggerUrl && (t.url || "").indexOf("index.html") >= 0);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        ws.addEventListener("message", ev => {
          const m = JSON.parse(ev.data);
          if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
          if (m.method === "Log.entryAdded" && m.params.entry.level === "error") {
            pageErrors.push(m.params.entry.text.slice(0, 160));
          }
        });
        await new Promise(r => ws.addEventListener("open", r));
      }
    } catch (e) { /* pas encore prêt */ }
  }
  if (!ws) { console.log("RAW: CHROME-INTROUVABLE"); ch.kill(); process.exit(1); }

  const send = (method, params) => new Promise(res => {
    const id = ++idc;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
  async function evalJs(expr) {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    const m = r.result;
    if (m.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(m.exceptionDetails).slice(0, 700);
    return m.result ? m.result.value : JSON.stringify(m).slice(0, 300);
  }
  const parseOr = raw => {
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) { console.log("  RAW: " + String(raw).slice(0, 500)); ch.kill(); process.exit(1); }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);
  await evalJs(`UI.fitView()`);
  await sleep(250);

  /* ── Phases 1-3 : moteur + plan (hauteurs, assises, portés) ── */
  const main1 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    if (!subj) return JSON.stringify({ ERR: "pas de sujet dans la scène" });
    const saved = { pose: subj.pose, seat: subj.seat, carried: subj.carried };
    const cv = document.getElementById("plan");
    const c = cv.getContext("2d", { willReadFrequently: true });
    const dpr = cv.width / cv.clientWidth;
    const snap = () => {
      const v = UI.view;
      const x0 = Math.max(0, Math.floor(((subj.x - 0.75) * v.scale + v.ox) * dpr));
      const y0 = Math.max(0, Math.floor(((subj.y - 0.75) * v.scale + v.oy) * dpr));
      const x1 = Math.min(cv.width, Math.ceil(((subj.x + 0.75) * v.scale + v.ox) * dpr));
      const y1 = Math.min(cv.height, Math.ceil(((subj.y + 0.75) * v.scale + v.oy) * dpr));
      return c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    };
    const delta = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const render = async () => { UI.requestRender(); await new Promise(r => setTimeout(r, 170)); };

    /* Phase 1 — hauteurs des yeux (moteur pur) */
    const H = subj.height, hr = subj.headR;
    const heights = { debout: +(H - hr * 1.6).toFixed(3) };
    subj.pose = "debout"; subj.seat = "";
    heights.deboutMesure = +Light.headHeightOf(subj).toFixed(3);
    for (const sid of ["", "chair", "stool", "stool-haut", "sofa2", "armchair"]) {
      subj.pose = "assis"; subj.seat = sid;
      const sf = sid ? DATA.furnById[sid] : null;
      const seatH = (sf && sf.seatH) || 0.45;
      const expect = +(seatH + H - 1.03).toFixed(3);
      const mes = +Light.headHeightOf(subj).toFixed(3);
      heights[sid || "generique"] = mes + (Math.abs(mes - expect) < 0.006 ? " ok" : " ATTENDU " + expect);
    }

    /* Phase 2 — plan : assises (delta contre sujet debout nu) */
    subj.pose = "debout"; subj.seat = ""; subj.carried = "";
    await render();
    const baseS = snap();
    const seats = {};
    for (const sid of ["", "chair", "stool", "stool-haut", "sofa2"]) {
      subj.pose = "assis"; subj.seat = sid;
      await render();
      seats[sid || "generique"] = delta(baseS, snap());
    }

    /* Phase 3 — plan : objets portés (debout, delta contre le même nu) */
    subj.pose = "debout"; subj.seat = "";
    await render();
    const baseC = snap();
    const carried = {};
    for (const cid of DATA.CARRIED.map(x => x.id)) {
      subj.carried = cid;
      await render();
      carried[cid] = delta(baseC, snap());
    }

    /* Restauration plan + retour debout nu pour la phase 3D */
    subj.pose = saved.pose; subj.seat = saved.seat; subj.carried = saved.carried;
    subj.carried = ""; subj.seat = ""; subj.pose = "debout";
    await render();
    return JSON.stringify({
      subject: { name: subj.name, h: H, x: subj.x, y: subj.y },
      heights, seats, carried,
    });
  })()`));

  if (main1.ERR) { console.log("RAW: " + main1.ERR); ch.kill(); process.exit(1); }
  console.log("== Sujet : " + main1.subject.name + " stature " + main1.subject.h + " à (" + main1.subject.x + "," + main1.subject.y + ")");
  console.log("-- Hauteurs des yeux (moteur) --");
  for (const [k, v] of Object.entries(main1.heights)) console.log("   " + k + " : " + v);
  console.log("-- Plan : delta pixels par assise (seuil 30) --");
  for (const [k, v] of Object.entries(main1.seats)) console.log("   " + k + " : " + v + " px" + (v < 4 ? "  << FAIBLE" : ""));
  console.log("-- Plan : delta pixels par objet porté --");
  for (const [k, v] of Object.entries(main1.carried)) console.log("   " + k + " : " + v + " px" + (v < 4 ? "  << FAIBLE" : ""));

  /* ── Phase 4 : vue 3D (même canvas #plan) ── */
  await evalJs(`document.getElementById("pv3d").click()`);
  await sleep(600);
  const r3d = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cv = document.getElementById("plan");
    const c = cv.getContext("2d", { willReadFrequently: true });
    const full = () => c.getImageData(0, 0, cv.width, cv.height).data;
    const delta = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const render = async () => { UI.requestRender(); await new Promise(r => setTimeout(r, 200)); };
    subj.pose = "debout"; subj.seat = ""; subj.carried = "";
    await render();
    const base = full();
    const out = {};
    /* objets portés en 3D */
    for (const cid of ["mic-main", "guitare-acou", "violoncelle"]) {
      subj.carried = cid;
      await render();
      out[cid] = delta(base, full());
    }
    subj.carried = "";
    /* assises en 3D : tabouret de bar vs chaise générique vs canapé */
    subj.pose = "assis"; subj.seat = "";
    await render();
    out["assis generique vs debout"] = delta(base, full());
    const gen = full();
    subj.seat = "stool-haut";
    await render();
    out["bar vs generique"] = delta(gen, full());
    subj.seat = "sofa2";
    await render();
    out["canape vs generique"] = delta(gen, full());
    /* restauration */
    subj.pose = "debout"; subj.seat = ""; subj.carried = "";
    await render();
    return JSON.stringify(out);
  })()`));
  console.log("-- 3D : delta pixels (canvas entier) --");
  for (const [k, v] of Object.entries(r3d)) console.log("   " + k + " : " + v + " px" + (v < 20 ? "  << FAIBLE" : ""));

  /* ── Phase 5 : aperçu sujet ── */
  await evalJs(`document.getElementById("pvFace").click()`);
  await sleep(500);
  const prev = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cam = S.elements.find(e => e.id === subj.camId && e.kind === "camera")
             || S.elements.find(e => e.kind === "camera");
    const cv = document.getElementById("subjectPreview");
    const c = cv.getContext("2d", { willReadFrequently: true });
    const full = () => c.getImageData(0, 0, cv.width, cv.height).data;
    const delta = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const render = async () => { UI.requestRender(); await new Promise(r => setTimeout(r, 200)); };
    const deltaLo = (a, b) => {
      let n8 = 0, mx = 0;
      for (let i = 0; i < a.length; i += 4) {
        const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
        if (d > 8) n8++;
        if (d > mx) mx = d;
      }
      return n8 + " px>8, max " + mx;
    };
    const out = {};
    /* 5a — gros plan visage (caméra proche : headFrac >= 0,16) : carP
       dessine mic / lav / small / sax / violin — on ne teste que ces kinds
       (la guitare n'y est pas dessinée par conception, visible en plan
       large / 3D, testée en 5b). */
    subj.pose = "debout"; subj.seat = ""; subj.carried = "";
    await render();
    const base = full();
    for (const cid of ["mic-main", "mic-blouson", "harmonica", "saxophone"]) {
      subj.carried = cid;
      await render();
      out[cid] = delta(base, full());
    }
    /* 5b — bodyMode (sujet petit) : le preview ne cadre que via la caméra
       LIÉE au sujet (ui.js camLink = subj.camId) — on la pose donc sur la
       caméra courante, puis on recule le long de l'axe caméra→sujet
       jusqu'à headFrac < 0,16 (visH > headR·2,3/0,15). carB dessine 9 kinds. */
    const cx0 = cam.x, cy0 = cam.y;
    const camId0 = subj.camId || "";
    subj.camId = cam.id;
    const dx0 = cam.x - subj.x, dy0 = cam.y - subj.y;
    const d0 = Math.hypot(dx0, dy0) || 1;
    const fov = Light.fovOf(cam);
    const need = (subj.headR || 0.105) * 2.3 / 0.15 / (2 * Math.tan(fov.v / 2));
    const dn = Math.max(d0 * 2.6, need);
    cam.x = subj.x + dx0 / d0 * dn;
    cam.y = subj.y + dy0 / d0 * dn;
    out["dist5b"] = Math.round(dn * 10) / 10;
    subj.carried = "";                    /* la boucle 5a leave guitare-acou :
                                              sans reset, baseB serait contaminée */
    await render();
    const baseB = full();
    for (const cid of ["mic-main", "mic-perche", "mic-blouson", "guitare-acou", "guitare-lect", "violon", "violoncelle", "saxophone", "harmonica"]) {
      subj.carried = cid;
      await render();
      out["corp:" + cid] = delta(baseB, full());
      if (cid === "guitare-acou") out["mx:guitare"] = deltaLo(baseB, full());
    }
    subj.carried = ""; cam.x = cx0; cam.y = cy0; subj.camId = camId0;
    await render();
    out["nom"] = (document.getElementById("previewSubjectName") || {}).textContent || "?";
    return JSON.stringify(out);
  })()`));
  console.log("-- Aperçu (#subjectPreview) : delta pixels --");
  for (const [k, v] of Object.entries(prev)) {
    if (k === "nom") { console.log("   " + k + " : " + v); continue; }
    if (typeof v === "string") { console.log("   " + k + " : " + v); continue; }
    console.log("   " + k + " : " + v + " px" + (v < 20 && k !== "dist5b" ? "  << FAIBLE" : ""));
  }

  console.log("-- Erreurs page pendant le run : " + (pageErrors.length ? pageErrors.length : "aucune"));
  for (const e of pageErrors.slice(0, 8)) console.log("   " + e);

  ws.close();
  ch.kill();
  const faibles = Object.entries(main1.seats).filter(([k, v]) => v < 4)
    .concat(Object.entries(main1.carried).filter(([k, v]) => v < 4))
    .concat(Object.entries(r3d).filter(([k, v]) => v < 20))
    .concat(Object.entries(prev).filter(([k, v]) => k !== "nom" && k !== "dist5b" && v < 20));
  const hauteursKO = Object.entries(main1.heights).filter(([k, v]) => typeof v === "string" && v.indexOf("ATTENDU") >= 0);
  if (faibles.length || hauteursKO.length || pageErrors.length) {
    console.log("== AVIS : " + faibles.length + " delta faible(s), " + hauteursKO.length + " hauteur(s) KO, " + pageErrors.length + " erreur(s) page");
  } else {
    console.log("== OK : toutes les assises et portés dessinent, hauteurs conformes");
  }
  process.exit(0);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });