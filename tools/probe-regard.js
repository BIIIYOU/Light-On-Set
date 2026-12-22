/* probe-regard.js — audit « regard extérieur » (2026-12-21)
   Couverture des correctifs de l'audit agent relecteur (32 trouvailles) :
   Phase 0 (node/vm) : ASPECTS 17:9 = 17/9 (#3, avant 16/9 → option no-op),
                       STAND_BAG_IDS sous-ensemble de STAND_IDS (#30),
                       focusDistOf : sujet lié (subject.camId === cam.id) et
                       non (#2, avant : cam.camId jamais écrit → sujet #1),
                       occluders cyclorama : la profondeur de l'éléMENT
                       (#6, avant : d.d catalogue).
   Phase C  (CDP)    : undo après changement de ratio (#1) — pvAspect 4:3
                       puis btnUndo → aspect ET lien camId restaurés
                       (avant : History.push après mutation → undo no-op).
   Phase D  (CDP)    : garde clavier modale (#14) — « g » avec la modale
                       Bilan ouverte ne bascule plus la grille ; Échap ferme,
                       « g » repasse bascule (le 2e toggle prouve la fermeture).
   Phase E  (CDP)    : fiche équipe en vue 3D (#4) — __ficheImg ≠ capture 3D
                       brute (grabPlanPNG redessine le plan avant capture).
   Phase F  (CDP)    : zones d'impression (#5) — body.dataset.pz suit le
                       dernier document, compteur window.print, règle CSSOM
                       data-pz présente, les deux zones peuplées.
   Phase B  (CDP)    : balayage console — console.error/warn + error +
                       unhandledrejection relevés pendant l'ouverture de
                       toutes les modales, les vues 3D/radar, les thèmes,
                       le zoom, le mode client et l'export JSON.
   Erreurs page : Log.enable (level error) + hook page.
   Port 9398, profil .chrome-regard. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9398;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-regard");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : moteur (node/vm, sans navigateur) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    /* #3 — ratio 17:9 */
    const a17 = DATA.ASPECT_V["17:9"];
    /* #30 — pieds lestables */
    const sbag = DATA.STAND_BAG_IDS || [];
    const bagOk = sbag.length === 4 && sbag.every(id => DATA.STAND_IDS.indexOf(id) >= 0);

    /* #6 — occluders cyclorama : profondeur de l'élément */
    const scCyc = { room: { w: 9, h: 6.5 }, elements: [] };
    const cyc = DATA.makeElement("furniture", "cyclorama", 3, 1);
    cyc.rot = Math.PI / 2; cyc.d = 0.6;
    scCyc.elements.push(cyc);
    const o1 = JSON.stringify(Light.occluders(scCyc, {}));
    cyc.d = 3;
    const o2 = JSON.stringify(Light.occluders(scCyc, {}));

    /* #2 — focusDistOf : lien sujet→caméra (subject.camId) */
    const s = { room: { w: 9, h: 6.5 }, elements: [] };
    const cam = DATA.makeElement("camera", "alexa-35", 6.55, 3.05);
    const s1 = DATA.makeElement("subject", "sub-solo", 4.1, 3.35);
    const s2 = DATA.makeElement("subject", "sub-solo", 7.5, 5.5);
    s2.camId = cam.id;
    s.elements.push(cam, s1, s2);
    cam.focus = 0; /* auto */
    const fd = Light.focusDistOf(cam, s);
    const d1 = Math.hypot(s1.x - cam.x, s1.y - cam.y);
    const d2 = Math.hypot(s2.x - cam.x, s2.y - cam.y);
    s2.camId = ""; /* repli : premier sujet */
    const fd2 = Light.focusDistOf(cam, s);

    JSON.stringify({
      a17: +a17.toFixed(6), a17ok: Math.abs(a17 - 17 / 9) < 1e-9,
      bagOk, nBag: sbag.length,
      cycDiff: o1 !== o2,
      fd: +fd.toFixed(3), d1: +d1.toFixed(3), d2: +d2.toFixed(3),
      fdLinked: Math.abs(fd - d2) < 0.01 && Math.abs(fd - d1) > 0.1,
      fdFallback: Math.abs(fd2 - d1) < 0.01,
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : moteur (vm) --");
  console.log("   ", JSON.stringify(p0));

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

  /* ── Phase A : catalogue + DOM (ratio, pieds, export sync) ── */
  const pA = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    /* hook console/erreurs (phase B lue en dernier) */
    window.__errs = [];
    const push = t => { if (window.__errs.length < 40) window.__errs.push(t.slice(0, 200)); };
    const _ce = console.error, _cw = console.warn;
    console.error = function () { push("E:" + [].map.call(arguments, String).join(" ")); _ce.apply(console, arguments); };
    console.warn = function () { push("W:" + [].map.call(arguments, String).join(" ")); _cw.apply(console, arguments); };
    window.addEventListener("error", e => push("X:" + (e.message || e)));
    window.addEventListener("unhandledrejection", e => push("R:" + ((e.reason && e.reason.message) || e.reason)));

    const sel = document.getElementById("pvAspect");
    const opt17 = sel && sel.querySelector('option[value="17:9"]');
    return JSON.stringify({
      a17: DATA.ASPECT_V["17:9"],
      nOpt: sel ? sel.options.length : 0,
      opt17: opt17 ? opt17.textContent : "",
      bag: (DATA.STAND_BAG_IDS || []).length,
      pushScene: typeof Sync.pushScene,
      undo: typeof document.getElementById("btnUndo").click,
    });
  })()`));
  console.log("-- A : catalogue/DOM --");
  console.log("   ", JSON.stringify(pA));

  /* ── Phase C : undo après changement de ratio (#1) ── */
  const pC = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const camOf = s => s.elements.find(e => e.kind === "camera");
    const subjOf = s => s.elements.find(e => e.kind === "subject");
    const S0 = UI.scene;
    const a0 = camOf(S0).aspect;
    const sel = document.getElementById("pvAspect");
    sel.value = "4:3";
    sel.dispatchEvent(new Event("change"));
    await sleep(150);
    const aMid = camOf(UI.scene).aspect;
    const linkedMid = subjOf(UI.scene).camId === camOf(UI.scene).id;
    document.getElementById("btnUndo").click();
    await sleep(200);
    const S1 = UI.scene;
    return JSON.stringify({
      a0, aMid, linkedMid,
      a2: camOf(S1).aspect,
      linked2: !!subjOf(S1).camId,
      /* remise en état : le redo n'est pas testé, on re-passe en 16:9 */
      selBack: sel.value,
    });
  })()`));
  console.log("-- C : undo ratio (#1) --");
  console.log("   ", JSON.stringify(pC));

  /* ── Phase D : garde clavier modale (#14) ── */
  const pD = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const key = k => window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
    const g0 = UI.scene.settings.grid;
    document.getElementById("btnBilan").click();
    await sleep(250);
    key("g");
    await sleep(120);
    const gMid = UI.scene.settings.grid;      /* doit rester = g0 */
    key("Escape");
    await sleep(250);
    key("g");
    await sleep(120);
    const g1 = UI.scene.settings.grid;        /* doit basculer (modale fermée) */
    key("g");                                  /* remise en état */
    await sleep(80);
    return JSON.stringify({ g0, gMid, g1 });
  })()`));
  console.log("-- D : garde clavier (#14) --");
  console.log("   ", JSON.stringify(pD));

  /* ── Phase E : fiche équipe en vue 3D (#4) ── */
  const pE = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const cv = document.getElementById("plan");
    document.getElementById("pv3d").click();
    await sleep(500);
    const snap3d = cv.toDataURL("image/png");
    document.getElementById("btnFiche").click();
    await sleep(300);
    const img = window.__ficheImg || "";
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await sleep(250);
    document.getElementById("pvFace").click();
    await sleep(300);
    return JSON.stringify({
      n3d: snap3d.length, imgLen: img.length,
      same: img === snap3d,
      hasImg: !!(window.__fiche || {}).hasImg,
    });
  })()`));
  console.log("-- E : fiche 3D (#4) --");
  console.log("   ", JSON.stringify(pE));

  /* ── Phase F : zones d'impression (#5) ── */
  const pF = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const key = k => window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
    window.__printCount = 0;
    window.print = function () { window.__printCount++; };
    document.getElementById("btnBilan").click();
    await sleep(250);
    document.getElementById("btnBilanPrint").click();
    await sleep(250);
    const pz1 = document.body.dataset.pz || "";
    key("Escape");
    await sleep(250);
    document.getElementById("btnShots").click();
    await sleep(250);
    document.getElementById("btnShotPrint").click();
    await sleep(250);
    const pz2 = document.body.dataset.pz || "";
    let cssHits = 0;
    for (const ss of document.styleSheets) {
      try {
        for (const r of ss.cssRules) {
          if (r.selectorText && r.selectorText.indexOf('data-pz="shotPrint"') >= 0) cssHits++;
          if (r.cssRules) for (const r2 of r.cssRules) {
            if (r2.selectorText && r2.selectorText.indexOf('data-pz="shotPrint"') >= 0) cssHits++;
          }
        }
      } catch (e) {}
    }
    const bilanLen = (document.getElementById("bilanPrint") || { innerHTML: "" }).innerHTML.length;
    const shotLen = (document.getElementById("shotPrint") || { innerHTML: "" }).innerHTML.length;
    key("Escape");
    await sleep(200);
    return JSON.stringify({ pz1, pz2, n: window.__printCount, cssHits, bilanLen, shotLen });
  })()`));
  console.log("-- F : zones d'impression (#5) --");
  console.log("   ", JSON.stringify(pF));

  /* ── Phase B : balayage console (modales, vues, thèmes, zoom, client, export) ── */
  const pB = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const key = k => window.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
    const openClose = async id => {
      const b = document.getElementById(id);
      if (!b) return false;
      b.click(); await sleep(220); key("Escape"); await sleep(180);
      return true;
    };
    const opened = [];
    for (const id of ["btnFiche", "btnDossier", "btnMateriel", "btnSync", "btnScenes", "btnRoom", "btnShare"]) {
      if (await openClose(id)) opened.push(id);
    }
    /* vues */
    document.getElementById("pvRadar").click(); await sleep(300);
    document.getElementById("pvFace").click(); await sleep(250);
    /* thèmes : jour → atelier → nuit (retour au défaut du profil neuf) */
    for (const t of ["jour", "atelier", "nuit"]) {
      const d = document.querySelector('.theme-dot[data-theme="' + t + '"]');
      if (d) { d.click(); await sleep(150); }
    }
    /* zoom */
    document.getElementById("btnZoomIn").click(); await sleep(80);
    document.getElementById("btnZoomOut").click(); await sleep(80);
    document.getElementById("btnZoomFit").click(); await sleep(150);
    /* mode client */
    key("c"); await sleep(200);
    key("c"); await sleep(200);
    /* export JSON (#16 : slug sceneSlug) */
    document.getElementById("btnExport").click(); await sleep(250);
    return JSON.stringify({ opened, errs: window.__errs.slice(0, 12), nErrs: window.__errs.length });
  })()`));
  console.log("-- B : balayage console --");
  console.log("   modales:", pB.opened.join(","));
  console.log("    errs  :", pB.nErrs, JSON.stringify(pB.errs));

  console.log("-- erreurs page (Log) --");
  console.log("   ", pageErrors.length, JSON.stringify(pageErrors.slice(0, 5)));

  /* ── Verdicts ── */
  const v = [];
  const ok = (name, cond) => { v.push((cond ? "ok   " : "FAIL ") + name); return cond; };
  ok("0.a17 = 17/9", p0.a17ok === true);
  ok("0.standBag ⊆ stands (4)", p0.bagOk === true);
  ok("0.cyc occluder suit el.d (#6)", p0.cycDiff === true);
  ok("0.focusDist lié (#2)", p0.fdLinked === true);
  ok("0.focusDist repli", p0.fdFallback === true);
  ok("A.ratio 17:9 dans pvAspect (#11)", Math.abs(pA.a17 - 17 / 9) < 1e-9 && pA.opt17 === "17:9 (DCI)" && pA.nOpt === 11);
  ok("A.pushScene exporté (#8)", pA.pushScene === "function");
  ok("C.undo restaure aspect+lien (#1)", pC.a0 === "16:9" && pC.aMid === "4:3" && pC.linkedMid === true && pC.a2 === "16:9" && pC.linked2 === false);
  ok("D.garde clavier modale (#14)", pD.gMid === pD.g0 && pD.g1 !== pD.g0);
  ok("E.fiche ≠ capture 3D (#4)", pE.same === false && pE.imgLen > 5000 && pE.hasImg === true);
  ok("F.pz suit + CSSOM + zones (#5)", pF.pz1 === "bilanPrint" && pF.pz2 === "shotPrint" && pF.n === 2 && pF.cssHits >= 1 && pF.bilanLen > 200 && pF.shotLen > 100);
  ok("B.modales ouvertes (7)", pB.opened.length === 7);
  ok("B.erreurs console = 0", pB.nErrs === 0);
  ok("Log page = 0", pageErrors.length === 0);

  const fails = v.filter(x => x.startsWith("FAIL"));
  console.log("-- verdicts --");
  for (const x of v) console.log("   " + x);
  console.log(fails.length ? "== " + fails.length + " ÉCHEC(S)" : "== OK");

  ch.kill();
  process.exit(fails.length ? 1 : 0);
}

main().catch(e => { console.log("RAW: " + (e && e.stack || e)); process.exit(1); });