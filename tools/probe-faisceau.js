/* probe-faisceau.js — Faisceau gaussien + déborder + rendement zoom
   (2026-12-24, intégration Blushtools B)
   Xs Blushtools : gaussienne exp(−ln2·s²), s = écart/demi-angle — mi-hauteur
   au bord, 6 % à 2×, nulle au-delà ; lobe de déborder linéaire [0,008, 60°]
   sous la gaussienne (fresnel/flash/tungsten) ; faisceaux ≥ 170° plats.
   Rendement zoom : Φ_eff = Φ × (Ω_zoom/Ω_base)^0,33 — calé sur LS 1200x
   (725 200 cd @15° / 157 290 cd @45° → ×4,35 au lieu de ×8,9).
   Phase 0 (node/vm) : profils angulaires LS 600d (0,5 à 52,5°, 0,0625 à
                       105°, 0 à 150°), déborder grid30 (0,0033 à 35°, 0 à
                       70°), ratio zoom 15/45, lanterne plate.
   Phase A  (CDP)    : LS 600d + Fresnel Ray dans la scène démo — ligne
                       « Faisceau (zoom) » présente, beamOverride 15 via le
                       slider, delta canvas, 0 erreur page.
   Port 9373, profil .chrome-probefaisceau. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9373;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probefaisceau");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : profils angulaires (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const s = Scene.newScene("test faisceau");
    const L = DATA.makeElement("light", "aputure-ls-600d", 5, 3);
    L.rot = 0; L.tilt = 0;               /* axe horizontal +x, d = 3 m */
    s.elements.push(L);
    const R = Light.resolve(L);
    const at = (Ra, a) => Light.intensityAt(Ra,
      5 + 3 * Math.cos(a * Math.PI / 180), 3,
      2.2 - 3 * Math.sin(a * Math.PI / 180));

    /* LS 600d nu 105° : demi-angle 52,5° */
    const e0 = at(R, 0), e525 = at(R, 52.5), e105 = at(R, 105), e150 = at(R, 150);

    /* Grille 30° : déborder (s > 2 au-delà de 30°, lobe jusqu'à 60°) */
    L.modifier = "grid30";
    const R2 = Light.resolve(L);
    const g0 = at(R2, 0), g35 = at(R2, 35), g70 = at(R2, 70);

    /* Fresnel Ray 15-45° : rendement zoom */
    L.modifier = "fresnel-ray";
    L.beamOverride = 15;
    const R15 = Light.resolve(L);
    L.beamOverride = 45;
    const R45 = Light.resolve(L);
    const e15 = Light.intensityAt(R15, 8, 3, 2.2);
    const e45 = Light.intensityAt(R45, 8, 3, 2.2);

    /* Lanterne 90 (340°) : profil plat */
    L.modifier = "lantern-90"; L.beamOverride = 0;
    const R3 = Light.resolve(L);
    const l0 = at(R3, 0), l100 = at(R3, 100);

    JSON.stringify({
      r525: +(e525 / e0).toFixed(4), r105: +(e105 / e0).toFixed(4),
      r150: +(e150 / e0).toFixed(4), e0: Math.round(e0),
      spill35: +(g35 / g0).toFixed(5), spill70: +(g70 / g0).toFixed(5),
      zoomRatio: +(e15 / e45).toFixed(2),
      flat: +(l100 / l0).toFixed(4),
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : profils faisceau (vm) --");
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

  /* ── Phase A : ligne zoom + canvas ── */
  const pA = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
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
    UI.requestRender(); await sleep(400);
    const L = DATA.makeElement("light", "aputure-ls-600d", 3.2, 4.8);
    L.modifier = "fresnel-ray";
    S.elements.push(L);
    UI.requestRender(); await sleep(500);

    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (L.x * v.scale + v.ox);
    const cy = rect.top + (L.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await sleep(450);
    const insp = document.getElementById("inspector");
    const rowZoom = [...insp.querySelectorAll(".insp-row")].find(r => {
      const l = r.querySelector("label");
      return l && l.textContent === "Faisceau (zoom)";
    });
    const hasZoomRow = !!rowZoom;
    const s0 = snap();
    const rngI = rowZoom && rowZoom.querySelector("input[type=range]");
    if (rngI) { rngI.value = 15; rngI.dispatchEvent(new Event("input", { bubbles: true })); }
    await sleep(500);
    const s1 = snap();
    const dZoom = diff(s0, s1);
    return JSON.stringify({ hasZoomRow, bo: L.beamOverride, dZoom });
  })()`));
  console.log("-- A : ligne zoom + canvas (CDP) --");
  console.log("   ", JSON.stringify(pA));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    /* Gaussienne LS 600d 105° */
    p0.e0 > 1900 && p0.e0 < 2200 &&          /* 2 059 lm/Ω/9m */
    Math.abs(p0.r525 - 0.5) < 0.01 &&
    Math.abs(p0.r105 - 0.0625) < 0.003 &&
    p0.r150 === 0 &&
    /* Déborder grid 30 : 0,008 × (1 − 35/60) = 0,00333 ; 70° > 60 → 0 */
    Math.abs(p0.spill35 - 0.00333) < 0.0005 &&
    p0.spill70 === 0 &&
    /* Rendement zoom : ×4,35 (Blush 4,61) au lieu de ×8,9 */
    p0.zoomRatio > 3.8 && p0.zoomRatio < 5.0 &&
    /* Lanterne plate */
    p0.flat === 1 &&
    /* UI */
    pA.hasZoomRow === true && pA.bo === 15 && pA.dZoom > 20 &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : faisceau gaussien + déborder + rendement zoom" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });