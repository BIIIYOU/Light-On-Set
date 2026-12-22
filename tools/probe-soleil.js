/* probe-soleil.js — §5.2 Soleil et extérieur (2026-12-20)
   Phase 0 (node/vm) : makeElement soleil (sunAz/sunAlt), resolve (flag sun,
                       Ω 2π, h 8), intensityAt CONSTANTE en 2 points,
                       faceInfo (scène minimale sujet+soleil : rôle, pct,
                       elev = hauteur solaire), floorShadows (décalage
                       parallèle = topH/tan(alt)).
   Phase A  (CDP)    : ajout du soleil à la scène démo — delta pixels plan
                       (flèche + ombres parallèles), faceInfo contient le
                       soleil, palette « Soleil », floorShadows > 0.
   Phase B  (CDP)    : inspecteur — clic sur le soleil : « Azimut » +
                       « Hauteur solaire » présents, « Inclinaison » absent,
                       info « Soleil » ; sunAlt 35→70 → delta plan (ombres
                       raccourcies).
   Erreurs page : Log.enable (level error).
   Port 9370, profil .chrome-probesoleil. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9370;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probesoleil");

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
    const s = Scene.newScene("test soleil");
    const subj = DATA.makeElement("subject", "sub-solo", 4.1, 3.35);
    subj.rot = -0.12;
    s.elements.push(subj);
    const sun = DATA.makeElement("light", "soleil", 6.9, 5.0);
    s.elements.push(sun);
    const R = Light.resolve(sun);
    const eA = Light.intensityAt(R, 3, 3, 1);
    const eB = Light.intensityAt(R, 7.5, 1.2, 1.6);
    const info = Light.faceInfo(s, subj);
    const c = info.contribs.find(k => k.el === sun);
    const sh = Light.floorShadows(s, sun);
    const offs = sh.map(o => +Math.hypot(o.proj[0].x - o.base[0].x,
      o.proj[0].y - o.base[0].y).toFixed(2));
    JSON.stringify({
      sunAz: sun.sunAz, sunAlt: sun.sunAlt,
      sun: R.sun, omega: +R.omega.toFixed(3), h: R.h,
      dirX: +R.dir.x.toFixed(3), dirY: +R.dir.y.toFixed(3),
      axisZ: +R.axis.z.toFixed(3),
      eConst: Math.abs(eA - eB) < 1e-9, eA: Math.round(eA),
      hasSun: !!c,
      role: c && c.role,
      pct: c && +c.pct.toFixed(1),
      elev: c && +c.elev.toFixed(1),
      soft: c && +(c.soft || 0).toFixed(3),
      nShadows: sh.length,
      offs,
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : moteur soleil (vm) --");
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

  /* ── Phase A : ajout du soleil à la scène démo ── */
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
    const s0 = snap();
    const sun = DATA.makeElement("light", "soleil", 7.5, 5.5);
    sun.sunAz = 30; sun.sunAlt = 35; sun.power = 80;
    S.elements.push(sun);
    UI.requestRender(); await sleep(500);
    const s1 = snap();
    const dAdd = diff(s0, s1);
    /* faceInfo : le soleil contribue au visage du sujet */
    const subj = S.elements.find(e => e.kind === "subject");
    const info = Light.faceInfo(S, subj);
    const c = info.contribs.find(k => k.el === sun);
    const sh = Light.floorShadows(S, sun);
    /* palette : l'onglet par défaut est « Sujets » (palTab = 0) ; on clique
       « Lumières » pour que les 91 lumières soient dans le DOM, puis on
       vérifie l'entrée « Soleil ». */
    const tLum = [...document.querySelectorAll("#palTabs button")].find(b => b.textContent === "Lumières");
    if (tLum) tLum.click();
    await sleep(200);
    const pal = document.getElementById("palette");
    const hasPal = pal.textContent.indexOf("Soleil") >= 0;
    return JSON.stringify({
      dAdd,
      hasSun: !!c,
      role: c && c.role,
      pct: c && +c.pct.toFixed(1),
      elev: c && +c.elev.toFixed(1),
      nShadows: sh.length,
      hasPal,
      sunId: sun.id,
    });
  })()`));
  console.log("-- A : ajout soleil (plan, faceInfo, palette) --");
  console.log("   ", JSON.stringify(pA));

  /* ── Phase B : inspecteur + hauteur solaire ── */
  const pB = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const sun = S.elements.find(e => e.defId === "soleil");
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (sun.x * v.scale + v.ox);
    const cy = rect.top + (sun.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await sleep(450);
    const insp = (document.getElementById("inspector") || { textContent: "" }).textContent;
    const type = (document.getElementById("inspectorType") || {}).textContent;
    const hasAz = insp.indexOf("Azimut") >= 0;
    const hasAlt = insp.indexOf("Hauteur solaire") >= 0;
    const noTilt = insp.indexOf("Inclinaison") < 0;
    const hasInfo = insp.indexOf("Soleil") >= 0 && insp.indexOf("parallèle") >= 0;
    /* hauteur 35 → 70 : les ombres parallèles raccourcissent */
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
    sun.sunAlt = 70;
    UI.requestRender(); await sleep(450);
    const s1 = snap();
    const dAlt = diff(s0, s1);
    sun.sunAlt = 35;
    UI.requestRender(); await sleep(300);
    return JSON.stringify({ type, hasAz, hasAlt, noTilt, hasInfo, dAlt });
  })()`));
  console.log("-- B : inspecteur soleil + hauteur --");
  console.log("   ", JSON.stringify(pB));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const offOk = p0.offs.some(o => o > 2.2 && o < 2.8) && p0.offs.every(o => o > 0.1 && o < 4);
  const ok =
    p0.sunAz === 215 && p0.sunAlt === 35 &&
    p0.sun === true && Math.abs(p0.omega - 6.283) < 0.01 && p0.h === 8 &&
    p0.eConst === true && p0.eA > 3000 && p0.eA < 3400 &&
    p0.hasSun === true && (p0.role === "key" || p0.role === "front" || p0.role === "fill") &&
    /* az 215 par défaut : le soleil est DERRIÈRE le sujet (rot −0,12, cap
       vers l'est) → rim : level = 3183 × 0,610 × 0,38 = 737 → 22,9 %.
       Rôle « key » car seul frontal absent (règle faceInfo : sans aucun
       frontal, le plus fort fait office de key). La phase A repasse le
       soleil à l'azimut 30 (frontal) : 64,7 % attendu. */
    p0.pct > 20 && p0.pct < 26 && Math.abs(p0.elev - 35) < 0.5 && p0.soft < 0.25 &&
    p0.nShadows >= 1 && offOk &&
    pA.dAdd > 30 && pA.hasSun === true && pA.elev !== undefined && Math.abs(pA.elev - 35) < 1 &&
    pA.pct > 55 && pA.pct < 75 &&   /* az 30 frontal : 64,7 % mesuré */
    pA.nShadows >= 4 && pA.hasPal === true &&
    pB.hasAz && pB.hasAlt && pB.noTilt && pB.hasInfo && pB.dAlt > 20 &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : soleil parallèle (moteur, plan, ombres, inspecteur)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });