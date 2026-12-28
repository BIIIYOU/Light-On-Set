/* probe-outlets.js — Prises + rallonges (redo Blushtools P2, 2026-12-24,
   réancré R19 : la course vient du CÂBLE TRACÉ de la prise à la lumière —
   plus de raccordement automatique « prise la plus proche »).
   DATA.cordPlan(S) : chaque lumière SUR SECTEUR (pwrEffOf « S ») reliée par
   un câble tracé tire sa course (longueur du tracé + 1,5 m de mou), découpée
   en cordes standard (25 m empilées, dernière 10 ou 25 m — logique
   Blushtools Yd). Les cordes rejoignent la checklist « 🎒 Matériel »
   (section « Rallonges »).
   Phase 0 (node/vm) : cordPlan — découpes 4,5→10 / 20,5→25 / 31,5→25+10,
   lumière batterie dispensée, lumière sans câble comptée.
   Phase A  (CDP)    : prise + LS 600d secteur reliés par un câble tracé →
   rendu sans erreur, modale Matériel contient la section « Rallonges » +
   « Rallonge 10 m ».
   Port 9376, profil .chrome-probeoutlets. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9376;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeoutlets");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : cordPlan (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const s = Scene.newScene("t");
    const outlet = (x, y) => { const o = DATA.makeElement("gear", "outlet-16", x, y); s.elements.push(o); return o; };
    const light = (id, x, y, pwr) => { const L = DATA.makeElement("light", id, x, y); L.on = true; L.pwrMode = pwr || "secteur"; s.elements.push(L); return L; };
    /* R19 : le câble tracé prise → lumière porte la course */
    const cab = (o, L) => s.cables.push({ id: DATA.uid(), pts: [[o.x, o.y], [L.x, L.y]], from: o.id, to: L.id, hide: false, kind: "cord" });
    const mapOf = cp => { const o = {}; for (const [k, v] of cp.cords) o[k] = v; return o; };

    /* A : une prise (1,1), deux lumières secteur à 3 m et 19 m, câblées */
    const oA = outlet(1, 1);
    const lA = light("aputure-ls-600d", 4, 1);     /* 3 m + 1,5 = 4,5 → 10 */
    const lB = light("aputure-ls-600d", 20, 1);    /* 19 + 1,5 = 20,5 → 25 */
    cab(oA, lA); cab(oA, lB);
    const cpA = DATA.cordPlan(s);
    const A = { cords: mapOf(cpA), runs: cpA.runs.length, noOutlet: cpA.noOutlet };

    /* B : + une lumière à 30 m câblée → 25 + 10 */
    cab(oA, light("aputure-ls-600d", 31, 1));
    const B = mapOf(DATA.cordPlan(s));

    /* C : la lumière de 3 m passe sur batterie → dispensée (son câble
       tracé reste au bilan « Not in use », ses cordes disparaissent) */
    lA.pwrMode = "batterie";
    const C = { cords: mapOf(DATA.cordPlan(s)), runs: DATA.cordPlan(s).runs.length };

    /* D : aucune prise, aucun câble → les deux lumières secteur restantes
       (20 m, 31 m) sont comptées « sans prise » (runs 0). */
    const s2 = Scene.newScene("t2");
    s2.elements.push(s.elements.find(e => e.kind === "light" && Math.abs(e.x - 20) < 0.01));
    s2.elements.push(s.elements.find(e => e.kind === "light" && Math.abs(e.x - 31) < 0.01));
    const cpD = DATA.cordPlan(s2);
    const D = { noOutlet: cpD.noOutlet, runs: cpD.runs.length };

    JSON.stringify({ A, B, C, D });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : cordPlan (vm) --");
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

  /* ── Phase A : modale Matériel → section Rallonges (CDP) ── */
  const pA = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, cv.width, cv.height).data;

    /* Prise (2,2) + LS 600d secteur à 3 m, câble tracé → rallonge 10 m */
    const o = DATA.makeElement("gear", "outlet-16", 2, 2);
    const L = DATA.makeElement("light", "aputure-ls-600d", 5, 2);
    L.on = true; L.pwrMode = "secteur";
    S.elements = [o, L];
    S.cables = [{ id: DATA.uid(), pts: [[2, 2], [5, 2]], from: o.id, to: L.id, hide: false, kind: "cord" }];
    UI.requestRender(); await sleep(450);
    const sOn = snap();
    /* la prise seule (lumière ôtée) → diff de rendu (le symbol s'affiche) */
    S.elements = [o];
    UI.requestRender(); await sleep(400);
    const sOutlet = snap();
    let dOutlet = 0;
    for (let i = 0; i < sOn.length; i += 16) {
      if (Math.abs(sOn[i] - sOutlet[i]) + Math.abs(sOn[i+1] - sOutlet[i+1]) + Math.abs(sOn[i+2] - sOutlet[i+2]) > 24) dOutlet++;
    }

    /* Modale Matériel */
    S.elements = [o, L];
    UI.requestRender(); await sleep(300);
    document.getElementById("btnMateriel").click();
    await sleep(400);
    const mat = window.__mat || {};
    const body = document.getElementById("matBody");
    const txt = body ? body.textContent : "";
    const hasSec = (mat.secs || []).indexOf("Rallonges") >= 0;
    const hasCord = txt.indexOf("Rallonge 10 m") >= 0;
    return JSON.stringify({ dOutlet, hasSec, hasCord, secs: mat.secs || [] });
  })()`));
  console.log("-- A : modale Matériel Rallonges (CDP) --");
  console.log("   ", JSON.stringify(pA));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  /* Verdicts */
  const A = p0.A, B = p0.B, C = p0.C, D = p0.D;
  /* A : 3 m→10, 19 m→25            B : +30 m→25+10 (donc 10:2, 25:2)
     C : la lumière 3 m passe batterie → son 10 m disparaît (runs 3→2)
     D : sans prise → 2 lumières secteur comptées, runs 0 */
  const cordA = A.cords[10] === 1 && A.cords[25] === 1 && A.runs === 2 && A.noOutlet === 0;
  const cordB = B[10] === 2 && B[25] === 2;
  const cordC = C.runs === 2 && C.cords[10] === 1 && C.cords[25] === 2;
  const cordD = D.noOutlet === 2 && D.runs === 0;
  const vmOk = cordA && cordB && cordC && cordD;
  const uiOk = pA.hasSec && pA.hasCord && pA.dOutlet > 4;

  console.log("-- Verdicts --");
  console.log("   A 3m→10 / 19m→25      :", cordA, JSON.stringify(A.cords));
  console.log("   B 31,5m→25+10         :", cordB, JSON.stringify(B));
  console.log("   C batterie dispensée   :", cordC, JSON.stringify(C));
  console.log("   D sans prise comptée   :", cordD, JSON.stringify(D));
  console.log("   section Rallonges      :", pA.hasSec, pA.secs.join(" / "));
  console.log("   « Rallonge 10 m »      :", pA.hasCord);
  console.log("   prise rendue (diff)    :", pA.dOutlet);

  const ok = vmOk && uiOk && pageErrors.length === 0;
  console.log(ok ? "== OK : prises + rallonges + liste matériel" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });