/* probe-p4a.js — Éléments plateau (redo Blushtools P4a, 2026-12-24)
   10 entrées GEAR ajoutées : truss-3, goalpost, track-3, jib, slider-1,
   note-flchee, gen-plant, gen-truck, distro-6, distro-12 (8 shapes dédiés).
   La sonde vérifie :
   Phase 0 (node/vm) : GEAR = 53 (43 + 10), ids uniques, les 10 présents avec
     leur shape, GEAR_H exact, hauteurs makeElement exactes, noteTxt vide sur
     la note, occultateurs (truss 3,6 m trans 0,7 / note jamais occultante),
     pathWarnings épargne la note sur le couloir, palette Matériel +10.
   Phase A  (CDP)    : 10 éléments + sujet + caméra posés → rendu 2D sans
     erreur, diff canvas > 500, palette page 10/10, vue 3D distincte (> 500),
     modale Matériel contient la truss et PAS la note (annotation écartée).
   Port 9378, profil .chrome-probep4a. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9378;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probep4a");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (cond, label, val) => {
  if (!cond) fails++;
  console.log((cond ? "  [OK]   " : "  [FAIL] ") + label + (val !== undefined ? "  → " + val : ""));
};

/* ── Phase 0 : intégrité des 10 nouveaux GEAR (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const NEW = {
      "truss-3":"truss", "goalpost":"goalpost", "track-3":"track", "jib":"jib", "slider-1":"slider",
      "note-flchee":"note", "gen-plant":"generator", "gen-truck":"generator",
      "distro-6":"distro", "distro-12":"distro"
    };
    const GH = { "truss-3":3.6, "goalpost":3.0, "track-3":0.05, "jib":1.8, "slider-1":0.35,
      "note-flchee":0.01, "gen-plant":1.1, "gen-truck":1.8, "distro-6":0.45, "distro-12":0.45 };
    const ids = new Set(DATA.GEAR.map(g => g.id));
    const dupIds = DATA.GEAR.length - ids.size;
    const missing = Object.keys(NEW).filter(id => !ids.has(id));
    const badShape = Object.keys(NEW).filter(id => DATA.GEAR_SHAPE[id] !== NEW[id]);
    const badH = Object.keys(GH).filter(id => Light.GEAR_H[id] !== GH[id]);
    const badME = [];
    for (const id of Object.keys(GH)) {
      const el = DATA.makeElement("gear", id, 5, 5);
      if (Math.abs(el.height - GH[id]) > 1e-9) badME.push(id + ":" + el.height);
    }
    const noteEl = DATA.makeElement("gear", "note-flchee", 5, 5);
    const noteTxtOk = noteEl.noteTxt === "";
    /* Occultateurs : truss = occultateur 3,6 m trans 0,7 ; note = jamais */
    const occT = Light.occluders({ elements: [DATA.makeElement("gear", "truss-3", 5, 5)] });
    const occN = Light.occluders({ elements: [noteEl] });
    /* pathWarnings : note posée sur le couloir cam→subj = épargnée */
    const camP = DATA.makeElement("camera", DATA.CAMERAS[0].id, 10, 12);
    const subjP = DATA.makeElement("subject", DATA.SUBJECTS[0].id, 10, 6);
    const noteOn = DATA.makeElement("gear", "note-flchee", 10, 9);
    const wNote = Light.pathWarnings({ elements: [camP, subjP, noteOn] }, subjP.id);
    /* Palette Matériel : les 10 présents */
    const palMat = DATA.PALETTE.find(p => p.tab === "Matériel").items;
    const palNew = Object.keys(NEW).filter(id => palMat.some(i => i.defId === id));
    JSON.stringify({
      total: DATA.GEAR.length, dupIds, missing, badShape, badH, badME, noteTxtOk,
      occTruss: occT.length, occTrussH: occT[0] && occT[0].topH, occTrussT: occT[0] && occT[0].trans,
      occNote: occN.length, wNote: wNote.length, palNew: palNew.length
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : intégrité GEAR plateau (vm) --");
  console.log("   ", JSON.stringify(p0));
  ok(p0.total === 59, "GEAR = 59 (53 + 5 R1 + cutter R11)", p0.total);
  ok(p0.dupIds === 0, "ids uniques", p0.dupIds);
  ok(p0.missing.length === 0, "10 ids présents", p0.missing.join(",") || "tous");
  ok(p0.badShape.length === 0, "GEAR_SHAPE exacts", p0.badShape.join(",") || "tous");
  ok(p0.badH.length === 0, "GEAR_H exacts", p0.badH.join(",") || "tous");
  ok(p0.badME.length === 0, "hauteurs makeElement exactes", p0.badME.join(",") || "toutes");
  ok(p0.noteTxtOk === true, "note : noteTxt = '' ", p0.noteTxtOk);
  ok(p0.occTruss === 1 && p0.occTrussH === 3.6 && p0.occTrussT === 0.7,
    "occultateur truss 3,6 m / trans 0,7", p0.occTrussH + "/" + p0.occTrussT);
  ok(p0.occNote === 0, "note : jamais occultante (0,01 < 0,02)", p0.occNote);
  ok(p0.wNote === 0, "pathWarnings : note épargnée sur le couloir", p0.wNote);
  /* R1 (2026-12-25) : gen-plant, gen-truck, distro-6, distro-12 (marque
     Élec) ont rejoint l'onglet ⚡ Élec — il reste 6 items plateau dans
     Matériel et 4 dans ⚡ Élec. */
  ok(p0.palNew === 6, "palette Matériel : 6/10 (4 élec → ⚡ Élec)", p0.palNew);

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

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  /* ── Phase A : 10 éléments posés → 2D, 3D, palette, modale matériel ── */
  const raw = await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, cv.width, cv.height).data;
    const diffOf = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
      return n;
    };

    S.elements = [];
    UI.requestRender(); await sleep(400);
    const s0 = snap();

    const put = (id, x, y) => { const e = DATA.makeElement("gear", id, x, y); S.elements.push(e); return e; };
    put("truss-3", 6, 4); put("goalpost", 11, 4); put("track-3", 16, 4);
    put("jib", 5, 7); put("slider-1", 9, 7);
    const note = put("note-flchee", 12, 7); note.noteTxt = "Key 45°";
    put("gen-plant", 16, 7); put("gen-truck", 19, 4);
    put("distro-6", 8, 9); put("distro-12", 12, 9);
    S.elements.push(DATA.makeElement("subject", DATA.SUBJECTS[0].id, 11, 6.5));
    S.elements.push(DATA.makeElement("camera", DATA.CAMERAS[0].id, 11, 10));
    UI.requestRender(); await sleep(600);
    const s1 = snap();
    const diff2d = diffOf(s0, s1);

    /* Palette (page) */
    const NEW_IDS = ["truss-3","goalpost","track-3","jib","slider-1","note-flchee","gen-plant","gen-truck","distro-6","distro-12"];
    const palMat = DATA.PALETTE.find(p => p.tab === "Matériel").items;
    const palNew = NEW_IDS.filter(id => palMat.some(i => i.defId === id)).length;

    /* Vue 3D : les 10 shapes dessinés (chaîne 3D) → rendu distinct du 2D */
    document.getElementById("pv3d").click(); await sleep(700);
    const s2 = snap();
    const diff3d = diffOf(s1, s2);
    document.getElementById("pvFace").click(); await sleep(400);

    /* Modale Matériel : la truss y figure, la note (annotation) non */
    document.getElementById("btnMateriel").click(); await sleep(400);
    const matTxt = (document.getElementById("modalMateriel") || {}).textContent || "";
    const matHasTruss = matTxt.indexOf("Truss aluminium 3 m") >= 0;
    const matHasNote = matTxt.indexOf("Note fléchée") >= 0;

    return JSON.stringify({ diff2d, diff3d, palNew, matHasTruss, matHasNote, matLen: matTxt.length });
  })()`);

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

  console.log("-- A : rendu 2D/3D + palette + modale (CDP) --");
  if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) {
    console.log("   RAW: " + String(raw).slice(0, 500));
    console.log("\nVERDICT : " + (fails === 0 ? "VERT (phase 0 seule)" : fails + " ÉCHEC(S)"));
    process.exit(fails === 0 ? 0 : 1);
  }
  const pA = JSON.parse(raw);
  console.log("   ", JSON.stringify(pA));
  ok(pA.diff2d > 500, "diff 2D > 500 px (10 éléments dessinés)", pA.diff2d);
  ok(pA.palNew === 6, "palette page : 6/10 (4 élec → ⚡ Élec)", pA.palNew);
  ok(pA.diff3d > 500, "diff 3D > 500 px (vue 3D distincte)", pA.diff3d);
  ok(pA.matHasTruss === true, "modale Matériel : truss présente", pA.matHasTruss);
  ok(pA.matHasNote === false, "modale Matériel : note écartée (annotation)", pA.matHasNote);
  ok(pageErrors.length === 0, "0 erreur page", pageErrors.length + (pageErrors.length ? " : " + pageErrors.join(" | ") : ""));

  console.log("\nVERDICT : " + (fails === 0 ? "VERT — éléments plateau P4a intégrés" : fails + " ÉCHEC(S)"));
  process.exit(fails === 0 ? 0 : 1);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });