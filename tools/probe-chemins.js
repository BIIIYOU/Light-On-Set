/* probe-chemins.js — §5.10 Chemins/câbles (2026-12-20)
   Phase 0 (node/vm) : pathWarnings — démo sans nappe → 0 ; nappe posée
                       sur le couloir Cam 1 → sujet (rot 1,45 au milieu)
                       → 1 avertissement « Nappe de câbles (Cam 1) » ;
                       nappe loin du couloir → toujours 1 (pas de doublon) ;
                       GEAR_H nappe 0,03 (poser au sol).
   Phase A  (CDP)    : hook __chemins {nWarn 0→1, cams 2} après push d'une
                       nappe ; delta pixels (nappe + ⚠ dessinés) ; bilan →
                       « chemin caméra » + « Nappe de câbles » + « Cam 1 → sujet ».
   Erreurs page : Log.enable (level error).
   Port 9376, profil .chrome-probechemins. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9376;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probechemins");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : géométrie des couloirs (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const sc = Scene.demoScene();
    const n0 = Light.pathWarnings(sc).length;
    const nappe = DATA.makeElement("gear", "nappe-cables", 5.325, 3.2);
    nappe.rot = 1.45;
    sc.elements.push(nappe);
    const w1 = Light.pathWarnings(sc);
    const nappe2 = DATA.makeElement("gear", "nappe-cables", 5.3, 1.2);
    sc.elements.push(nappe2);
    const w2 = Light.pathWarnings(sc);
    JSON.stringify({
      n0,
      n1: w1.length, n2: w2.length,
      name1: w1.length ? w1[0].el.name : "",
      cam1: w1.length ? (w1[0].cam.label || "") : "",
      inGEAR: !!DATA.gearById["nappe-cables"],
      gh: Light.GEAR_H["nappe-cables"],
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : couloirs caméra → sujet (vm) --");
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

  /* ── Phase A : hook, delta pixels, avertissement bilan ── */
  const pA = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const cv = document.getElementById("plan");
    const cx2d = cv.getContext("2d");
    const grab = () => {
      const d = cx2d.getImageData(0, 0, cv.width, cv.height).data;
      const out = [];
      for (let i = 0; i < d.length; i += 64) out.push(d[i]);
      return out;
    };
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 30) n++; return n; };
    await sleep(400);
    const h0 = window.__chemins || {};
    const px1 = grab();
    /* Nappe posée sur le couloir Cam 1 → sujet (milieu du segment) */
    const n1 = DATA.makeElement("gear", "nappe-cables", 5.325, 3.2);
    n1.rot = 1.45;
    UI.scene.elements.push(n1);
    UI.requestRender();
    await sleep(450);
    const h1 = window.__chemins || {};
    const dWarn = diff(px1, grab());
    document.getElementById("btnBilan").click();
    await sleep(350);
    const txt = document.getElementById("bilanBody").textContent;
    const hasWarn = txt.indexOf("chemin caméra") >= 0;
    const hasNappe = txt.indexOf("Nappe de câbles") >= 0;
    const hasCam = txt.indexOf("Cam 1 → sujet") >= 0;
    document.querySelector("#modalBilan .modal-close").click();
    await sleep(250);
    return JSON.stringify({ h0, h1, dWarn, hasWarn, hasNappe, hasCam });
  })()`));
  console.log("-- A : couloir + nappe (hook, pixels, bilan) --");
  console.log("   ", JSON.stringify(pA));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const p0ok = p0.n0 === 0 && p0.n1 === 1 && p0.n2 === 1 &&
    p0.name1 === "Nappe de câbles" && p0.cam1 === "Cam 1" &&
    p0.inGEAR === true && p0.gh === 0.03;
  const ok =
    p0ok &&
    pA.h0 && pA.h0.nWarn === 0 && pA.h0.cams === 2 &&
    pA.h1 && pA.h1.nWarn === 1 && pA.h1.cams === 2 &&
    pA.dWarn > 5 && pA.hasWarn === true && pA.hasNappe === true && pA.hasCam === true &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : chemins/câbles (couloirs, détection, ⚠, bilan)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });