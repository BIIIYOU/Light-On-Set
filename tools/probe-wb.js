/* probe-wb.js — balance des blancs caméra + tirage du visualisateur (item 14, 2026-12-20)
   Scène contrôlée : FX6 (35 mm, à ~1,25 m du sujet → mode visage) + LS 600d
   porté à 3200 K + le sujet de la scène démo (gardé en window.__subj par la
   phase 0, qui remplace les éléments pour tester la migration).
   Phase 0 : makeElement caméra → wbK 0 ; sanitize : absent / "abc" / −5 → 0,
             5600 conservé.
   Phase 1 : clic caméra sur le canvas → inspecteur : row « Balance des
             blancs » au réglage fin continu (curseur 2000-10000 pas 10,
             saisie numérique 0-10000, case Auto cochée, lecture « auto »)
             + insp-info « Lumière dominante 3200 K · WB auto → neutre ».
   Phase 2 : caméra liée (subj.camId) → pixels peau du visualisateur
             (somme r ÷ somme b, pixels r>60 && r>g>b — le canal r du tirage
             n'étant jamais réduit, le même ensemble de pixels aux deux états ;
             seuil 60 : la lumière par défaut regarde à côté, le visage rend
             à ~0,29 — diag-wb 2026-12-20, 955 pixels stables) :
             wbK 0 (neutre) vs 3200 (curseur, neutre cast ≈ 1) vs 5550
             (saisie numérique — hors des anciens paliers, prouve la
             continuité) vs 5600 (curseur, tirage chaud r/b × ~1,8)
             + insp-info « tirage chaud ».
   Phase 3 : persistance — debounce 900 ms → localStorage contient "wbK":5600.
   Phase 4 : restauration par la case Auto → wbK 0, r/b de retour au neutre
             + « WB auto → neutre ».
   Erreurs page : Log.enable (level error).
   Port 9389, profil .chrome-probewb. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9389;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probewb");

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

  /* ── Phase 0 : fabrique + migration sanitize ── */
  const p0 = parseOr(await evalJs(`(function () {
    const fresh = DATA.makeElement("camera", "sony-fx6", 9, 9);
    const S = UI.scene;
    window.__subj = S.elements.find(e => e.kind === "subject") || null;
    const mk = (x, y) => DATA.makeElement("camera", "sony-fx6", x, y);
    const c1 = mk(1, 1); delete c1.wbK;
    const c2 = mk(2, 1); c2.wbK = "abc";
    const c3 = mk(3, 1); c3.wbK = 5600;
    const c4 = mk(4, 1); c4.wbK = -5;
    S.elements = [c1, c2, c3, c4];
    Scene.sanitize(S);
    return JSON.stringify({
      hasSubj: !!window.__subj,
      freshWbK: fresh.wbK,
      after: [c1.wbK, c2.wbK, c3.wbK, c4.wbK],
    });
  })()`));
  console.log("-- 0 : fabrique caméra (wbK 0) + migration sanitize --");
  console.log("   ", JSON.stringify(p0));

  /* ── Phase 1 : scène contrôlée + inspecteur caméra ── */
  const p1 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const cam = DATA.makeElement("camera", "sony-fx6", 3.6, 2.2);
    const light = DATA.makeElement("light", "aputure-ls-600d", 5, 2);
    light.cct = 3200;
    S.elements = [window.__subj, cam, light];
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (cam.x * v.scale + v.ox);
    const cy = rect.top + (cam.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await new Promise(r => setTimeout(r, 150));
    const rngWb = [...document.querySelectorAll('input[type="range"]')]
      .find(i => i.min === "2000" && i.max === "10000" && i.step === "10");
    const numWb = [...document.querySelectorAll('input[type="number"]')]
      .find(i => i.min === "0" && i.max === "10000" && i.step === "10");
    const autoWb = numWb ? numWb.closest(".wb-fine").querySelector('input[type="checkbox"]') : null;
    const valWb = rngWb ? rngWb.parentElement.querySelector(".range-val") : null;
    const infos = [...document.querySelectorAll(".insp-info")].map(d => d.textContent).join(" | ");
    const mK = infos.match(/Lumière dominante (\\d+) K/);
    return JSON.stringify({
      hasRng: !!rngWb,
      hasNum: !!numWb,
      autoChecked: autoWb ? autoWb.checked : false,
      valTxt: valWb ? valWb.textContent : "",
      domK: mK ? +mK[1] : 0,
      autoNeutre: infos.indexOf("WB auto → neutre") >= 0,
    });
  })()`));
  console.log("-- 1 : inspecteur — row Balance des blancs + CCT dominante --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : pixels peau du visualisateur (neutre / 3200 / 5600) ── */
  const p2 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const cam = S.elements.find(e => e.kind === "camera");
    const subj = S.elements.find(e => e.kind === "subject");
    subj.camId = cam.id;
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    const cv = document.getElementById("subjectPreview");
    const mark = cv._lp3d;
    const skinRB = () => {
      const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let n = 0, sr = 0, sb = 0;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        if (r > 60 && r > g && g > b) { n++; sr += r; sb += b; }
      }
      return { n: n, rb: n ? +(sr / sb).toFixed(4) : 0 };
    };
    const findRng = () => [...document.querySelectorAll('input[type="range"]')]
      .find(i => i.min === "2000" && i.max === "10000" && i.step === "10");
    const findNum = () => [...document.querySelectorAll('input[type="number"]')]
      .find(i => i.min === "0" && i.max === "10000" && i.step === "10");
    const setWBslider = async v => {
      const rngWb = findRng();
      if (!rngWb) throw new Error("curseur WB absent");
      rngWb.value = String(v);
      rngWb.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(r => setTimeout(r, 220));
    };
    const setWBnum = async v => {
      const numWb = findNum();
      if (!numWb) throw new Error("saisie WB absente");
      numWb.value = String(v);
      numWb.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise(r => setTimeout(r, 220));
    };
    const m0 = skinRB();
    await setWBslider(3200);
    const wb32 = cam.wbK, m32 = skinRB();
    await setWBnum(5550);   /* hors des anciens paliers — prouve la continuité */
    const wb55 = cam.wbK, m55 = skinRB();
    await setWBslider(5600);
    const wb56 = cam.wbK, m56 = skinRB();
    const infos = [...document.querySelectorAll(".insp-info")].map(d => d.textContent).join(" | ");
    return JSON.stringify({
      hasMark: !!mark, R: mark ? +mark.R.toFixed(1) : 0,
      rb0: m0.rb, n0: m0.n,
      wb32: wb32, rb32: m32.rb,
      wb55: wb55, rb55: m55.rb, n55: m55.n,
      wb56: wb56, rb56: m56.rb, n56: m56.n,
      chaud: infos.indexOf("tirage chaud") >= 0,
    });
  })()`));
  console.log("-- 2 : visualisateur — r/b peau selon wbK (0 / 3200 / 5600) --");
  console.log("   ", JSON.stringify(p2));

  /* ── Phase 3 : persistance (debounce 900 ms) ── */
  const p3 = parseOr(await evalJs(`(async function () {
    await new Promise(r => setTimeout(r, 1200));
    const raw = localStorage.getItem("lumaplans:v1") || "";
    return JSON.stringify({ hasPersist: raw.indexOf('"wbK":5600') >= 0 });
  })()`));
  console.log("-- 3 : persistance localStorage --");
  console.log("   ", JSON.stringify(p3));

  /* ── Phase 4 : restauration wbK 0 ── */
  const p4 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const cam = S.elements.find(e => e.kind === "camera");
    const cv = document.getElementById("subjectPreview");
    const numWb = [...document.querySelectorAll('input[type="number"]')]
      .find(i => i.min === "0" && i.max === "10000" && i.step === "10");
    const autoWb = numWb ? numWb.closest(".wb-fine").querySelector('input[type="checkbox"]') : null;
    if (!autoWb) return JSON.stringify({ err: "case Auto absente" });
    autoWb.click();
    await new Promise(r => setTimeout(r, 220));
    const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
    let n = 0, sr = 0, sb = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      if (r > 60 && r > g && g > b) { n++; sr += r; sb += b; }
    }
    const infos = [...document.querySelectorAll(".insp-info")].map(x => x.textContent).join(" | ");
    return JSON.stringify({
      wbK: cam.wbK,
      rb: n ? +(sr / sb).toFixed(4) : 0,
      autoNeutre: infos.indexOf("WB auto → neutre") >= 0,
    });
  })()`));
  console.log("-- 4 : restauration (WB auto) --");
  console.log("   ", JSON.stringify(p4));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const near = (a, b, tol) => Math.abs(a - b) / Math.max(b, 0.001) <= tol;
  const ok =
    p0.hasSubj === true && p0.freshWbK === 0 &&
    p0.after[0] === 0 && p0.after[1] === 0 && p0.after[2] === 5600 && p0.after[3] === 0 &&
    p1.hasRng === true && p1.hasNum === true && p1.autoChecked === true &&
    p1.valTxt === "auto" &&
    p1.domK >= 3150 && p1.domK <= 3250 && p1.autoNeutre === true &&
    p2.hasMark === true && p2.R >= 20 &&
    p2.n0 > 300 && p2.n55 > 300 && p2.n56 > 300 &&
    p2.wb32 === 3200 && near(p2.rb32, p2.rb0, 0.05) &&
    p2.wb55 === 5550 && near(p2.rb55, p2.rb56, 0.03) &&
    p2.wb56 === 5600 && p2.rb56 > p2.rb0 * 1.3 && p2.chaud === true &&
    p3.hasPersist === true &&
    p4.wbK === 0 && near(p4.rb, p2.rb0, 0.05) && p4.autoNeutre === true &&
    pageErrors.length === 0;
  console.log(ok
    ? "== OK : balance des blancs caméra — fabrique, migration, inspecteur à réglage fin continu (curseur + saisie + Auto), tirage chaud du visualisateur (r/b peau), persistance"
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });