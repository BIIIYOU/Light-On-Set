/* probe-fiche.js — §5.6 Fiche équipe / tech print (2026-12-20)
   Phase 0 (node/vm) : scène démo → valeurs attendues (key 510 W,
                       contre 90 W, 3 matériel, 4 mobilier, 2 caméras).
   Phase A  (CDP)    : bouton « 📋 Fiche » → modale : image du plan
                       (data URL), table lumières (nom, conso, modificateur
                       + grille, hauteur, angle 314° · 2,4 m), total,
                       matériel/mobilier/caméras, boutons.
   Phase B  (CDP)    : « 🖨 Imprimer la fiche » (window.print mocké) →
                       #fichePrint peuplé (titre, scène, 510 W, image).
   Phase C  (CDP)    : « ⬇ PNG du plan » → window.__lastPng
                       (nom lightonset-*.png + longueur data URL).
   Erreurs page : Log.enable (level error).
   Port 9373, profil .chrome-probefsiche. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9373;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probefsiche");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : valeurs attendues depuis la scène démo (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const sc = Scene.demoScene();
    const lights = sc.elements.filter(e => e.kind === "light");
    const rows = lights.map(el => {
      const d = DATA.lightById[el.modelId] || {};
      return { name: el.name, eff: Math.round((d.watts || 0) * (el.power || 80) / 100) };
    });
    JSON.stringify({
      nLights: lights.length,
      nGear: sc.elements.filter(e => e.kind === "gear").length,
      nFurn: sc.elements.filter(e => e.kind === "furniture").length,
      nCams: sc.elements.filter(e => e.kind === "camera").length,
      rows,
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : scène démo (vm) --");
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

  /* ── Phase A : modale fiche (image, tables, boutons) ── */
  const pA = parseOr(await evalJs(`(() => {
    document.getElementById("btnFiche").click();
    const root = document.getElementById("modalRoot");
    const modal = document.getElementById("modalFiche");
    const open = !root.classList.contains("hidden") && !modal.classList.contains("hidden");
    const body = document.getElementById("ficheBody");
    const txt = body.textContent;
    const img = body.querySelector("img.fiche-plan");
    const S = UI.scene;
    const key = S.elements.find(e => e.name === "Key — LS 600d");
    const subj = S.elements.find(e => e.kind === "subject");
    const dx = key.x - subj.x, dy = key.y - subj.y;
    const rel = (Math.atan2(dy, dx) - subj.rot) * 180 / Math.PI;
    const angKey = Math.round(((rel % 360) + 360) % 360) + "° · "
      + Math.hypot(dx, dy).toFixed(1).replace(".", ",") + " m";
    return JSON.stringify({
      open,
      f: window.__fiche,
      imgOk: !!(img && img.src.indexOf("data:image/png") === 0 && img.src.length > 5000),
      hasKey: txt.indexOf("Key — LS 600d") >= 0,
      has510: txt.indexOf("510 W") >= 0,
      has90: txt.indexOf("90 W") >= 0,
      hasNu: txt.indexOf("Nu") >= 0,
      hasGrille: txt.indexOf("Grille 30°") >= 0,
      hasH: txt.indexOf("2,35 m") >= 0,
      angKey, hasAng: txt.indexOf(angKey) >= 0,
      hasTot: txt.indexOf("Total plateau") >= 0,
      hasGear: txt.indexOf("Matériel (3") >= 0,
      hasFurn: txt.indexOf("Mobilier (4") >= 0,
      hasCam: txt.indexOf("Cam 1") >= 0,
      hasPrint: !!document.getElementById("btnFichePrint"),
      hasPng: !!document.getElementById("btnFichePng"),
    });
  })()`));
  console.log("-- A : modale fiche équipe --");
  console.log("   ", JSON.stringify(pA));

  /* ── Phase B : impression (#fichePrint, window.print mocké) ── */
  const pB = parseOr(await evalJs(`(() => {
    let printCalled = 0;
    const origPrint = window.print;
    window.print = () => { printCalled++; };
    document.getElementById("btnFichePrint").click();
    window.print = origPrint;
    const fp = document.getElementById("fichePrint");
    const txt = fp ? fp.textContent : "";
    const img = fp ? fp.querySelector("img.fiche-plan") : null;
    return JSON.stringify({
      printCalled,
      hasTitle: txt.indexOf("Fiche équipe") >= 0,
      hasScene: txt.indexOf("Interview") >= 0,
      has510: txt.indexOf("510 W") >= 0,
      hasNu: txt.indexOf("Nu") >= 0,
      imgOk: !!(img && img.src.indexOf("data:image/png") === 0 && img.src.length > 5000),
    });
  })()`));
  console.log("-- B : impression fiche (#fichePrint) --");
  console.log("   ", JSON.stringify(pB));

  /* ── Phase C : PNG du plan (téléchargement) ── */
  const pC = parseOr(await evalJs(`(() => {
    window.__lastPng = null;
    document.getElementById("btnFichePng").click();
    const p = window.__lastPng;
    return JSON.stringify({ png: p ? { name: p.name, len: p.len } : null });
  })()`));
  console.log("-- C : PNG du plan --");
  console.log("   ", JSON.stringify(pC));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const p0ok = p0.nLights === 2 && p0.nGear === 3 && p0.nFurn === 4 && p0.nCams === 2 &&
    p0.rows.length === 2 &&
    p0.rows[0].name === "Key — LS 600d" && p0.rows[0].eff === 510 &&
    p0.rows[1].name === "Contre — Amaran 300x" && p0.rows[1].eff === 90;
  const ok =
    p0ok &&
    pA.open === true && pA.f && pA.f.nLights === 2 && pA.f.nGear === 3 && pA.f.nRows === 2 &&
    pA.f.hasImg === true && pA.imgOk &&
    pA.hasKey && pA.has510 && pA.has90 && pA.hasNu && pA.hasGrille && pA.hasH &&
    pA.angKey === "314° · 2,4 m" && pA.hasAng === true &&
    pA.hasTot && pA.hasGear && pA.hasFurn && pA.hasCam && pA.hasPrint && pA.hasPng &&
    pB.printCalled === 1 && pB.hasTitle && pB.hasScene && pB.has510 && pB.hasNu && pB.imgOk &&
    pC.png && /^lightonset-.+\.png$/.test(pC.png.name) && pC.png.len > 5000 &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : fiche équipe (démo, modale, impression, PNG)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });