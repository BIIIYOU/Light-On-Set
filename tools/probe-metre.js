/* probe-metre.js — Mètre lux libre (2026-12-24, intégration Blushtools D)
   meterAt : point libre à 1,5 m — éclairement horizontal (cosélévation),
   occlusion par source (sujet ignoré), ciel ambiant, rebonds murs,
   parts triées, ratio 1re/2e, T-stop = 2,8·√(total/EXPO_REF).
   UI : bouton 📏 Mètre (toolbar, classe .on), clic plan = poser le point,
   carte #meterCard (total, T, ratio, parts, ciel, murs, ✕), réticule
   drawMeter + étiquette de lux sur le canvas.
   Phase 0 (node/vm) : total/parts/ratio/T, closer = plus fort, soleil →
   sky ≈ 706, scrim entre key et mètre → part key ÷ ~0,55, murs noirs →
   total en baisse.
   Phase A  (CDP)    : bouton .on + crosshair, clic → carte visible
   (lx, Ratio, coordonnées), delta canvas (réticule), second clic →
   coordonnées différentes, ✕ → carte cachée + bouton off.
   Port 9375, profil .chrome-probemetre. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9375;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probemetre");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : moteur (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const s = Scene.newScene("test mètre");
    const subj = DATA.makeElement("subject", "sub-solo", 4.5, 3.25);
    s.elements.push(subj);
    const key = DATA.makeElement("light", "aputure-ls-600d", 4.5, 1.2);
    key.rot = Math.PI / 2; key.tilt = 18; key.power = 80;
    const fill = DATA.makeElement("light", "aputure-amaran-300x", 4.5, 5.6);
    fill.rot = -Math.PI / 2; fill.tilt = 18; fill.power = 30;
    s.elements.push(key, fill);
    const ig = new Set([subj.id]);
    const occ0 = Light.occluders(s, { ignore: ig });

    const m1 = Light.meterAt(s, 4.5, 3.25, occ0);
    const m2 = Light.meterAt(s, 4.5, 2.2, occ0);   /* à 1 m de la key */
    const keyLux1 = (m1.parts.find(p => p.name.indexOf("LS 600d") >= 0) || {}).lux || 0;
    const fillLux1 = (m1.parts.find(p => p.name.indexOf("300x") >= 0) || {}).lux || 0;

    /* soleil → ciel ambiant */
    const sun = DATA.makeElement("light", "soleil", 7, 5.5);
    sun.sunAz = 30; sun.power = 80;
    s.elements.push(sun);
    const m3 = Light.meterAt(s, 4.5, 3.25, Light.occluders(s, { ignore: ig }));
    s.elements.pop();

    /* scrim-full (transmit 0,55) entre la key et le mètre */
    const scr = DATA.makeElement("gear", "scrim-full", 4.5, 2.0);
    s.elements.push(scr);
    const m4 = Light.meterAt(s, 4.5, 3.25, Light.occluders(s, { ignore: ig }));
    s.elements.pop();
    const keyLux4 = (m4.parts.find(p => p.name.indexOf("LS 600d") >= 0) || {}).lux || 0;

    /* murs noirs : les rebonds baissent */
    s.room.fin = "noir";
    const m5 = Light.meterAt(s, 4.5, 3.25, Light.occluders(s, { ignore: ig }));

    JSON.stringify({
      tot1: Math.round(m1.total), nParts: m1.parts.length,
      ratio: +m1.ratio.toFixed(2),
      tStop: +m1.tStop.toFixed(2), tExpect: +(2.8 * Math.sqrt(m1.total / 3224)).toFixed(2),
      wall1: +m1.wall.toFixed(1), sky1: m1.sky,
      tot2: Math.round(m2.total),
      closer: m2.total > m1.total,
      sky3: +m3.sky.toFixed(1), hasSun3: m3.parts.some(p => p.name.indexOf("Soleil") >= 0),
      keyR: +(keyLux4 / keyLux1).toFixed(2),
      tot5: Math.round(m5.total), wall5: +m5.wall.toFixed(1),
      keyLux1: Math.round(keyLux1), fillLux1: Math.round(fillLux1),
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : moteur mètre (vm) --");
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

  /* ── Phase A : bouton, pose, carte, réticule, fermeture ── */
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
    const click = (x, y) => {
      for (const t of ["pointerdown", "pointerup"]) {
        cv.dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, bubbles: true, cancelable: true,
          button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
      }
    };
    UI.requestRender(); await sleep(400);
    const rect = cv.getBoundingClientRect();
    const s0 = snap();

    /* bouton mètre */
    document.getElementById("btnMeter").click();
    await sleep(250);
    const btnOn = document.getElementById("btnMeter").classList.contains("on");
    const cursor = cv.style.cursor;

    /* premier clic au centre */
    click(rect.left + rect.width / 2, rect.top + rect.height / 2);
    await sleep(450);
    const card = document.getElementById("meterCard");
    const shown1 = !card.classList.contains("hidden");
    const txt1 = card.textContent;
    const s1 = snap();
    const dMark = diff(s0, s1);
    const coord1 = (txt1.match(/[0-9]+,[0-9]+ × [0-9]+,[0-9]+/) || [""])[0];

    /* second clic décalé */
    click(rect.left + rect.width / 2 - 120, rect.top + rect.height / 2 + 60);
    await sleep(450);
    const coord2 = (card.textContent.match(/[0-9]+,[0-9]+ × [0-9]+,[0-9]+/) || [""])[0];

    /* fermeture ✕ */
    document.getElementById("meterClose").click();
    await sleep(350);
    const hidden2 = card.classList.contains("hidden");
    const btnOff = !document.getElementById("btnMeter").classList.contains("on");

    return JSON.stringify({
      btnOn, cursor, shown1, dMark, coord1, coord2,
      moved: coord1 !== "" && coord2 !== "" && coord1 !== coord2,
      hasLx: txt1.indexOf("lx") >= 0, hasRatio: txt1.indexOf("Ratio") >= 0,
      hidden2, btnOff,
    });
  })()`));
  console.log("-- A : bouton + carte + réticule (CDP) --");
  console.log("   ", JSON.stringify(pA));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    /* Phase 0 : moteur */
    p0.tot1 > 100 && p0.nParts === 2 &&
    p0.ratio > 1.2 && p0.ratio < 4 &&
    Math.abs(p0.tStop - p0.tExpect) < 0.02 &&
    p0.wall1 > 0 && p0.sky1 === 0 &&
    p0.closer === true &&
    p0.sky3 > 690 && p0.sky3 < 725 && p0.hasSun3 === true &&
    p0.keyR > 0.3 && p0.keyR < 0.75 &&       /* scrim 0,55 (ou occultation) */
    p0.tot5 < p0.tot1 && p0.wall5 < p0.wall1 &&
    /* Phase A : UI */
    pA.btnOn === true && pA.cursor === "crosshair" &&
    pA.shown1 === true && pA.dMark > 10 &&
    pA.hasLx === true && pA.hasRatio === true &&
    pA.coord1 !== "" && pA.moved === true &&
    pA.hidden2 === true && pA.btnOff === true &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : mètre lux libre (moteur, carte, réticule, fermeture)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });