/* probe-pratiques.js — §5.3 Pratiques visibles (2026-12-20)
   Phase 0 (node/vm) : GEAR emit (4 entrées), makeElement (emitOn, nom),
                       faceInfo merge practicalContribs — tube-ledo à
                       (5,2/3,35) : pct ≈ 4,2 (E = lm/4πd² = 143,2 ; cosI
                       0,946 ; level 135,4 → 4,2 %), elev −17,7 ; lampe de
                       chevet à (5,6/3,35) : pct ≈ 0,5 ; drapeau entre les
                       deux → contribution coupée (transmission) ;
                       emitOn false → absente.
   Phase A  (CDP)    : tube-ledo poussé à (6,9/2,0) dans la scène démo —
                       delta pixels PLAN (halo chaud), faceInfo contient le
                       tube, palette « Matériel » → « Tube Ledo » + groupe
                       « Décor », vue 3D : emitOn false/true → delta (lueur).
   Phase B  (CDP)    : inspecteur — clic sur le tube : « Allumée », « Pratique »,
                       « source ponctuelle 2400 lm » ; décocher → delta plan
                       (halo éteint) ; recocher → restauration.
   Erreurs page : Log.enable (level error).
   Port 9371, profil .chrome-probepratiques. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9371;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probepratiques");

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
    const gearN = DATA.GEAR.length;
    const emitN = DATA.GEAR.filter(g => g.emit).length;
    const hLampe = Light.GEAR_H["lampe-chevet"];
    const mk = DATA.makeElement("gear", "tube-ledo", 0, 0);
    /* Scène A : sujet + tube-ledo à 1,155 m du point facial */
    const scA = Scene.newScene("t A");
    const subjA = DATA.makeElement("subject", "sub-solo", 4.1, 3.35);
    subjA.rot = -0.12;
    scA.elements.push(subjA);
    const tube = DATA.makeElement("gear", "tube-ledo", 5.2, 3.35);
    scA.elements.push(tube);
    const cA = Light.faceInfo(scA, subjA).contribs.find(k => k.el === tube);
    /* Scène B : + lampe de chevet à 1,804 m */
    const scB = Scene.newScene("t B");
    const subjB = DATA.makeElement("subject", "sub-solo", 4.1, 3.35);
    subjB.rot = -0.12;
    scB.elements.push(subjB);
    const lampe = DATA.makeElement("gear", "lampe-chevet", 5.6, 3.35);
    scB.elements.push(lampe);
    const cB = Light.faceInfo(scB, subjB).contribs.find(k => k.el === lampe);
    /* Scène C : drapeau 2×2 entre la tête et le tube → transmission 0 */
    const scC = Scene.newScene("t C");
    const subjC = DATA.makeElement("subject", "sub-solo", 4.1, 3.35);
    subjC.rot = -0.12;
    scC.elements.push(subjC);
    const tubeC = DATA.makeElement("gear", "tube-ledo", 5.2, 3.35);
    scC.elements.push(tubeC);
    const flag = DATA.makeElement("gear", "flag-22", 4.65, 3.35);
    scC.elements.push(flag);
    const cC = Light.faceInfo(scC, subjC).contribs.find(k => k.el === tubeC);
    /* Scène D : tube éteint (emitOn false) */
    tube.emitOn = false;
    const cD = Light.faceInfo(scA, subjA).contribs.find(k => k.el === tube);
    tube.emitOn = true;
    JSON.stringify({
      gearN, emitN, hLampe,
      mk: { emitOn: mk.emitOn, name: mk.name },
      tubeA: cA ? { role: cA.role, pct: +cA.pct.toFixed(2), dist: +cA.dist.toFixed(3),
                    elev: +cA.elev.toFixed(1), soft: +cA.soft.toFixed(2), trans: cA.trans } : null,
      lampeB: cB ? { pct: +cB.pct.toFixed(2), elev: +cB.elev.toFixed(1) } : null,
      blockedC: !!cC,
      offD: !!cD,
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : moteur pratiques (vm) --");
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

  /* ── Phase A : ajout du tube-ledo à la scène démo ── */
  const pA = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, cv.width, cv.height).data;
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 16) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const S = UI.scene;
    UI.requestRender(); await sleep(400);
    /* Plan : halo chaud au dépôt */
    const s0 = snap();
    const tube = DATA.makeElement("gear", "tube-ledo", 6.9, 2.0);
    S.elements.push(tube);
    UI.requestRender(); await sleep(500);
    const s1 = snap();
    const dHalo = diff(s0, s1);
    /* faceInfo dans la page : le tube contribue au visage */
    const subj = S.elements.find(e => e.kind === "subject");
    const info = Light.faceInfo(S, subj);
    const c = info.contribs.find(k => k.el === tube);
    /* Palette : onglet « Matériel » → « Tube Ledo » + son sous-libellé
       « 2400 lm ». Avant, on vérifiait le groupe « Décor » — les séparateurs
       de marque ont laissé place à la liste plate A→Z (2026-12-20, listings
       alphabétiques) : le sous-libellé prouve que l'entrée est complète. */
    const tMat = [...document.querySelectorAll("#palTabs button")].find(b => b.textContent === "Matériel");
    if (tMat) tMat.click();
    await sleep(250);
    const pal = document.getElementById("palette").textContent;
    const hasPal = pal.indexOf("Tube Ledo") >= 0;
    const hasSub = pal.indexOf("2400 lm") >= 0;
    const tSub = [...document.querySelectorAll("#palTabs button")].find(b => b.textContent === "Sujets");
    if (tSub) tSub.click();
    await sleep(150);
    /* Vue 3D : lueur allumée/éteinte */
    document.getElementById("pv3d").click(); await sleep(500);
    tube.emitOn = false; UI.requestRender(); await sleep(400);
    const t0 = snap();
    tube.emitOn = true; UI.requestRender(); await sleep(400);
    const t1 = snap();
    const d3d = diff(t0, t1);
    document.getElementById("pvFace").click(); await sleep(300);
    return JSON.stringify({
      dHalo,
      hasC: !!c,
      role: c && c.role,
      pct: c && +c.pct.toFixed(2),
      hasPal, hasSub,
      d3d,
    });
  })()`));
  console.log("-- A : ajout tube-ledo (plan, faceInfo, palette, 3D) --");
  console.log("   ", JSON.stringify(pA));

  /* ── Phase B : inspecteur + allumée/éteinte ── */
  const pB = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const tube = S.elements.find(e => e.defId === "tube-ledo");
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (tube.x * v.scale + v.ox);
    const cy = rect.top + (tube.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await sleep(450);
    const insp = document.getElementById("inspector") || { textContent: "" };
    const txt = insp.textContent;
    const type = (document.getElementById("inspectorType") || {}).textContent;
    const hasAllumee = txt.indexOf("Allumée") >= 0;
    const hasPratique = txt.indexOf("Pratique") >= 0 && txt.indexOf("source ponctuelle") >= 0;
    const hasLm = txt.indexOf("2400 lm") >= 0 && txt.indexOf("3200 K") >= 0;
    const cb = insp.querySelector("input[type=checkbox]");
    const wasChecked = cb ? cb.checked : null;
    /* Décocher → halo éteint → delta plan ; recocher → restauration */
    const g = cv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, cv.width, cv.height).data;
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 16) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const s0 = snap();
    if (cb) cb.click();
    UI.requestRender(); await sleep(450);
    const s1 = snap();
    const dOff = diff(s0, s1);
    const emitAfter = tube.emitOn;
    if (cb) cb.click();
    UI.requestRender(); await sleep(300);
    const emitBack = tube.emitOn;
    return JSON.stringify({ type, hasAllumee, hasPratique, hasLm, wasChecked, dOff, emitAfter, emitBack });
  })()`));
  console.log("-- B : inspecteur tube-ledo + allumée --");
  console.log("   ", JSON.stringify(pB));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const tA = p0.tubeA, tB = p0.lampeB;
  const ok =
    p0.gearN === 59 && p0.emitN === 4 && p0.hLampe === 0.62 &&
    p0.mk.emitOn === true && p0.mk.name === "Décor Tube Ledo" &&
    /* tube à 1,155 m : E = 2400/4π·1,334 = 143,2 ; cosI 0,946 ; 4,2 % */
    tA && tA.role === "key" && tA.pct > 3.5 && tA.pct < 5 &&
    tA.dist > 1.0 && tA.dist < 1.3 && Math.abs(tA.elev + 17.7) < 1.5 &&
    tA.soft > 0.7 && tA.soft < 0.95 && tA.trans === 1 &&
    /* lampe à 1,804 m : 800/4π·3,254 = 19,6 ; cosI 0,826 ; 0,5 % */
    tB && tB.pct > 0.4 && tB.pct < 0.6 && Math.abs(tB.elev + 33.7) < 1.5 &&
    p0.blockedC === false &&   /* drapeau 2×2 entre tête et tube */
    p0.offD === false &&       /* emitOn false */
    pA.dHalo > 30 && pA.hasC === true && pA.pct > 0.35 &&
    pA.hasPal === true && pA.hasSub === true && pA.d3d > 3 &&
    pB.type === "Matériel" && pB.hasAllumee && pB.hasPratique && pB.hasLm &&
    pB.wasChecked === true && pB.dOff > 20 &&
    pB.emitAfter === false && pB.emitBack === true &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : pratiques visibles (moteur, halo, 3D, inspecteur)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });