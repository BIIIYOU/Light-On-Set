/* probe-faisceau2.js — Faisceau DESSINÉ progressif (redo Blushtools, 2026-12-24)
   probe-faisceau teste le profil photométrique (intensityAt) ; celle-ci teste le
   CONE PEINT (drawCone) : tranches angulaires × dégradé radial de profondeur.
   On isole le faisceau par soustraction (rendu beams ON − beams OFF) dans une
   grande pièce vide (30×20 m), une LS 600d à tilt 0 pointant +x, puis :
   · PROFONDEUR — échantillonnage le long de l'axe (d = 2…20 m) : la luminance
     doit décroître (cœur près de la source, extinction au bout = throw).
   · ANGULAIRE — à d = 6 m, centre (axe) vs bords (L ≈ 0,8) : le centre doit
     dominer (profil cos(L·π/2)^f, bords mous).
   Phase 0 (node/vm) : portée reachOf par type (spot serré loin, lanterne court).
   Port 9374, profil .chrome-probefaisceau2. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9374;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probefaisceau2");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : portée optique par type (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const s = Scene.newScene("t");
    const mk = (defId, mod, bo) => {
      const L = DATA.makeElement("light", defId, 2, 10);
      L.rot = 0; L.tilt = 0; L.power = 100; L.on = true;
      if (mod) L.modifier = mod;
      if (bo) L.beamOverride = bo;
      s.elements.push(L);
      return Light.resolve(L);
    };
    const throw50 = Ra => +Light.reachOf(Ra, 50).toFixed(1);
    const R600 = mk("aputure-ls-600d");
    const Rray = mk("aputure-ls-600d", "fresnel-ray", 15);
    const Rlan = mk("aputure-ls-600d", "lantern-90");
    JSON.stringify({
      ls600: throw50(R600), spread600: R600.spread,
      ray15: throw50(Rray), spreadRay: Rray.spread,
      lantern: throw50(Rlan), spreadLan: Rlan.spread,
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : portée reachOf(50 lx) par type (vm) --");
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

  /* ── Phase A : faisceau dessiné (CDP, diff beams on/off) ── */
  const pA = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });

    /* Scène épurée : grande pièce vide + une LS 600d à tilt 0 pointant +x */
    const L = DATA.makeElement("light", "aputure-ls-600d", 2, 10);
    L.rot = 0; L.tilt = 0; L.power = 100; L.on = true;
    S.elements = [L];
    S.room.w = 30; S.room.h = 20;
    S.settings.beams = true;
    UI.fitView(); UI.requestRender(); await sleep(500);
    const snapOn = g.getImageData(0, 0, cv.width, cv.height).data;

    S.settings.beams = false;
    UI.requestRender(); await sleep(450);
    const snapOff = g.getImageData(0, 0, cv.width, cv.height).data;

    const rect = cv.getBoundingClientRect();
    const dpr = cv.width / rect.width;
    const v = UI.view;
    const B = snapOn, A = snapOff;
    /* Lumière « faisceau » en un point : (ON − OFF) sommée sur RGB, moyennée
       sur une boîte 7×7 px pour lisser les coutures entre tranches. */
    const beamAt = (mx, my) => {
      const X = Math.round((mx * v.scale + v.ox) * dpr);
      const Y = Math.round((my * v.scale + v.oy) * dpr);
      let s = 0, n = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const xx = X + dx, yy = Y + dy;
        if (xx < 0 || yy < 0 || xx >= cv.width || yy >= cv.height) continue;
        const i = (yy * cv.width + xx) * 4;
        s += (B[i] + B[i + 1] + B[i + 2]) - (A[i] + A[i + 1] + A[i + 2]);
        n++;
      }
      return n ? +(s / n).toFixed(1) : 0;
    };

    /* Profondeur le long de l'axe (y = 10, x = 2 + d) */
    const depth = [2, 4, 8, 12, 16, 20].map(d => beamAt(2 + d, 10));
    /* Angulaire à d = 6 m (x = 8) : centre vs bords (L ≈ 0,8 → ±5,46 m) */
    const angC = beamAt(8, 10);
    const angE = (beamAt(8, 10 + 5.46) + beamAt(8, 10 - 5.46)) / 2;
    /* Profil fin travers le faisceau à d = 6 m (coutures entre tranches ?) :
       33 samples à ~0,44 m (≈4°, la largeur d'une tranche) de y = 3 à 17. */
    const prof = [];
    for (let k = 0; k <= 32; k++) prof.push(beamAt(8, 3 + k * (14 / 32)));
    /* Lueur source : à d = 0,4 m (saturée ?) et d = 1 m. */
    const near = beamAt(2.4, 10);
    return JSON.stringify({ depth, angC: +angC.toFixed(1), angE: +angE.toFixed(1), prof: prof.map(v => Math.round(v)), near: +near.toFixed(1) });
  })()`));
  console.log("-- A : faisceau dessiné (CDP) --");
  console.log("   ", JSON.stringify(pA));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  /* Verdicts */
  const dep = pA.depth;
  const mono = dep.every((v, i) => i === 0 || v <= dep[i - 1] * 1.12);   // non croissant
  const fade = dep[0] > dep[dep.length - 1] * 2;                          // cœur > bout
  const present = Math.max(...dep) > 20;                                  // faisceau visible
  const angRatio = pA.angC / Math.max(1, pA.angE);
  const angular = pA.angC > pA.angE * 1.8;                                // axe > bord
  const throwOk = p0.ray15 > p0.ls600 && p0.ls600 > p0.lantern && p0.lantern > 3;
  /* Coutures : 2ᵉ différence du profil fin, rapport à l'étendue — un faisceau
     lisse (cosinus) a de petites oscillations ; une couture = un pic. */
  const pr = pA.prof;
  let sd2 = 0;
  for (let i = 1; i < pr.length - 1; i++) sd2 += Math.abs(pr[i + 1] - 2 * pr[i] + pr[i - 1]);
  const range = Math.max(...pr) - Math.min(...pr);
  const smooth = (sd2 / (pr.length - 2)) / Math.max(1, range) < 0.16;
  const noBlow = pA.near < 700;                                          // glow non saturé

  console.log("-- Verdicts --");
  console.log("   profondeur décroissante :", mono, JSON.stringify(dep));
  console.log("   cœur > bout (×2)        :", fade);
  console.log("   faisceau visible        :", present);
  console.log("   angulaire axe/bord      :", angular, "ratio", angRatio.toFixed(2));
  console.log("   throw spot>nu>lanterne  :", throwOk);
  console.log("   profil lisse (coutures) :", smooth, "sd2/range", ((sd2 / (pr.length - 2)) / Math.max(1, range)).toFixed(3));
  console.log("   profil fin              :", JSON.stringify(pr));
  console.log("   glow source non brûlé   :", noBlow, "near", pA.near);

  const ok = mono && fade && present && angular && throwOk && smooth && noBlow && pageErrors.length === 0;
  console.log(ok ? "== OK : faisceau dessiné progressif (profondeur + angulaire)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });