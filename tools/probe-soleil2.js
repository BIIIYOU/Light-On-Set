/* probe-soleil2.js — Ciel solaire : clair/voilé/couvert + ciel ambiant
   (2026-12-24, intégration Blushtools A)
   SUNF = 1 / 0,5 / 1÷6 (Blushtools 90 000 / 45 000 / 15 000 cd) ;
   skyE = lumens/Ω × 0,222 (ciel 20 000 cd / 90 000 cd clair, 7 500 K) ;
   contribution ciel dans faceInfo (rôle « amb », visage ×0,5) ;
   heatGrid : +skyE ; floorShadows : alpha ×(1−0,45·M), soft = M
   (0,18 / 0,45 / 0,85) ; clés de cache _heatKey/_shKey += sunCond+sunSky ;
   inspecteur : select « Ciel » + case « Ciel ambiant » ; label plan « voilé »
   / « couvert » ; info « Éclairement direct » + « Ciel ambiant ».
   Phase 0 (node/vm) : facteurs E, skyE, contribution ciel (rôle/pct/teinte),
                       ratio overcast, sunSky off, alpha/soft des ombres.
   Phase A  (CDP)    : scène démo + soleil → faceInfo (soleil + ciel), clic
                       soleil : select/case présents, « clair » affiché,
                       overcast → delta canvas + label, case off → skyE 0
                       + info « éteinte ».
   Erreurs page : Log.enable (level error).
   Port 9372, profil .chrome-probesoleil2. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9372;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probesoleil2");

/* Profil neuf à chaque run : la scène du run précédent traînerait dans le
   localStorage (même garde que probe-soleil, régression reg16). */
try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : moteur (node/vm, sans navigateur) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const s = Scene.newScene("test ciel");
    const subj = DATA.makeElement("subject", "sub-solo", 4.1, 3.35);
    subj.rot = -0.12;
    s.elements.push(subj);
    const sun = DATA.makeElement("light", "soleil", 6.9, 5.0);
    sun.sunAz = 30; sun.power = 80;
    s.elements.push(sun);

    const R = Light.resolve(sun);
    const eClear = Light.intensityAt(R, 3, 3, 1);
    sun.sunCond = "hazy";
    const eHazy = Light.intensityAt(Light.resolve(sun), 3, 3, 1);
    sun.sunCond = "overcast";
    const eOver = Light.intensityAt(Light.resolve(sun), 3, 3, 1);
    sun.sunCond = "clear";

    /* faceInfo clair : soleil frontal + contribution ciel */
    const i1 = Light.faceInfo(s, subj);
    const cSun = i1.contribs.find(k => k.el === sun);
    const cSky = i1.contribs.find(k => k.sky);

    /* couvert : direct ÷6, ciel inchangé */
    sun.sunCond = "overcast";
    const i2 = Light.faceInfo(s, subj);
    const cSun2 = i2.contribs.find(k => k.el === sun);
    sun.sunCond = "clear";

    /* ciel ambiant éteint */
    sun.sunSky = false;
    const skyE0 = Light.resolve(sun).skyE;
    const i3 = Light.faceInfo(s, subj);
    sun.sunSky = true;

    /* ombres : alpha/soft par état */
    const shC = Light.floorShadows(s, sun);
    sun.sunCond = "overcast";
    const shO = Light.floorShadows(s, sun);
    sun.sunCond = "clear";

    JSON.stringify({
      sunCond: R.sunCond, skyE: +R.skyE.toFixed(1), eClear: Math.round(eClear),
      rHazy: +(eHazy / eClear).toFixed(3), rOver: +(eOver / eClear).toFixed(3),
      hasSun: !!cSun, sunPct: cSun && +cSun.pct.toFixed(1),
      hasSky: !!cSky, skyRole: cSky && cSky.role, skySoft: cSky && cSky.soft,
      skyPct: cSky && +cSky.pct.toFixed(1),
      skyBlue: cSky && cSky.color[2] > cSky.color[0],
      ratioOver: cSun2 && cSun && +(cSun.level / cSun2.level).toFixed(2),
      skyE0: skyE0, nSky3: i3.contribs.filter(k => k.sky).length,
      nSh: shC.length,
      softC: shC[0] && shC[0].soft, alphaC: shC[0] && +shC[0].alpha.toFixed(3),
      softO: shO[0] && shO[0].soft, alphaO: shO[0] && +shO[0].alpha.toFixed(3),
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : moteur ciel (vm) --");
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

  /* ── Phase A : scène démo + soleil, inspecteur, états ── */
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
    const sun = DATA.makeElement("light", "soleil", 7.5, 5.5);
    sun.sunAz = 30; sun.sunAlt = 35; sun.power = 80;
    S.elements.push(sun);
    UI.requestRender(); await sleep(500);

    /* faceInfo : soleil frontal + ciel ambiant */
    const subj = S.elements.find(e => e.kind === "subject");
    const info1 = Light.faceInfo(S, subj);
    const cS = info1.contribs.find(k => k.el === sun);
    const cK = info1.contribs.find(k => k.sky);

    /* clic sur le soleil → inspecteur */
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (sun.x * v.scale + v.ox);
    const cy = rect.top + (sun.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await sleep(450);
    const insp = document.getElementById("inspector");
    /* Ciblage par label : la lumière a d'autres cases (soie…) avant */
    const rowBy = (root, label) => [...root.querySelectorAll(".insp-row")].find(r => {
      const l = r.querySelector("label");
      return l && l.textContent === label;
    });
    const selCiel = rowBy(insp, "Ciel") && rowBy(insp, "Ciel").querySelector("select");
    const chkSky = rowBy(insp, "Ciel ambiant") && rowBy(insp, "Ciel ambiant").querySelector("input[type=checkbox]");
    const hasSel = !!selCiel, hasChk = !!chkSky;
    const hasCondLab = insp.textContent.indexOf("clair") >= 0;

    /* clair → couvert : ombres plus claires/douces + label plan */
    const s0 = snap();
    selCiel.value = "overcast";
    selCiel.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(500);
    const condAfter = sun.sunCond;
    const s1 = snap();
    const dOver = diff(s0, s1);
    const insp2 = document.getElementById("inspector").textContent;
    const hasCouvert = insp2.indexOf("couvert") >= 0;

    /* case « Ciel ambiant » off → skyE 0 + info « éteint » */
    const inspR = document.getElementById("inspector");
    const rowSky2 = [...inspR.querySelectorAll(".insp-row")].find(r => {
      const l = r.querySelector("label");
      return l && l.textContent === "Ciel ambiant";
    });
    const chk2 = rowSky2 && rowSky2.querySelector("input[type=checkbox]");
    chk2.checked = false;
    chk2.dispatchEvent(new Event("change", { bubbles: true }));
    await sleep(400);
    const skyOff = Light.resolve(sun).skyE;
    const insp3 = document.getElementById("inspector").textContent;
    const hasEteint = insp3.indexOf("éteint") >= 0;

    return JSON.stringify({
      sunPct: cS && +cS.pct.toFixed(1), skyPct: cK && +cK.pct.toFixed(1),
      hasSel, hasChk, hasCondLab, condAfter, dOver, hasCouvert, skyOff, hasEteint,
    });
  })()`));
  console.log("-- A : inspecteur ciel + états (plan, faceInfo) --");
  console.log("   ", JSON.stringify(pA));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    /* Phase 0 : moteur */
    p0.sunCond === "clear" &&
    p0.skyE > 700 && p0.skyE < 715 &&          /* 20 000/6,283 × 0,222 ≈ 706,6 */
    p0.eClear > 3000 && p0.eClear < 3400 &&    /* 3 183 à 80 % */
    Math.abs(p0.rHazy - 0.5) < 0.01 &&
    Math.abs(p0.rOver - 1 / 6) < 0.01 &&
    p0.hasSun === true && p0.sunPct > 40 && p0.sunPct < 80 &&
    p0.hasSky === true && p0.skyRole === "amb" && p0.skySoft === 0.9 &&
    p0.skyPct > 9 && p0.skyPct < 13 &&         /* 353/3224 ≈ 10,96 */
    p0.skyBlue === true &&
    Math.abs(p0.ratioOver - 6) < 0.2 &&
    p0.skyE0 === 0 && p0.nSky3 === 0 &&
    p0.nSh >= 1 &&
    p0.softC === 0.18 && p0.alphaC > 0.34 && p0.alphaC < 0.36 &&
    p0.softO === 0.85 && p0.alphaO > 0.23 && p0.alphaO < 0.24 &&
    /* Phase A : UI */
    pA.hasSel === true && pA.hasChk === true && pA.hasCondLab === true &&
    pA.sunPct > 50 && pA.sunPct < 78 &&        /* frontal az 30, ciel à part */
    pA.skyPct > 9 && pA.skyPct < 13 &&
    pA.condAfter === "overcast" && pA.dOver > 20 && pA.hasCouvert === true &&
    pA.skyOff === 0 && pA.hasEteint === true &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : ciel solaire (facteurs, contribution amb, ombres, inspecteur)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });