/* probe-p4b.js — Circuits & breakers (redo Blushtools P4b, 2026-12-24)
   DATA.circuits(S) : affectation des lumières secteur à la source la plus
   proche (lunchbox ≤ 15 m « stinger », prise « rallonge », groupe ≤ 40 m
   « feeder »), feeder des lunchbox, agrégation par circuit (capacité règle
   80 %, breaker), chute de tension par course, cordPlan refactoré dessus.
   La sonde vérifie :
   Phase 0 (node/vm) : A — régression P2 (3 courses 4,5/20,5/33 → cordes
     identiques, circuit 16 A sans surcharge) ; B — surcharge + chute
     (5200 W sur 16 A → breaker sauté, vd > 5 %) ; C — lunchbox + groupe
     (stinger ×2 dont sortie > 16 A, feeder 6,5 m, lumière sans source).
   Phase A  (CDP)    : scène avec prise + lunchbox + groupe → power paths
     dessinés (bascule tgPower : diff > 100), modale Bilan « Circuits &
     breakers » + __bilan.circ, modale Matériel « Feeder ».
   Port 9379, profil .chrome-probep4b. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9379;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probep4b");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (cond, label, val) => {
  if (!cond) fails++;
  console.log((cond ? "  [OK]   " : "  [FAIL] ") + label + (val !== undefined ? "  → " + val : ""));
};

/* ── Phase 0 : circuits (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const mk = (kind, defId, x, y) => DATA.makeElement(kind, defId, x, y);
    const sc = els => ({ elements: els });
    const sect = l => { l.pwrMode = "secteur"; l.power = 100; return l; };
    const PT = "nanlite-pavotube-ii-6c", F20 = "de-sisti-f20-d";

    /* A — prises seules : régression P2 (cordes) + circuit 16 A */
    const oA = mk("gear", "outlet-16", 5, 10);
    const elsA = [oA, sect(mk("light", PT, 5, 7)), sect(mk("light", PT, 24, 10)), sect(mk("light", PT, 36.5, 10))];
    const cpA = DATA.cordPlan(sc(elsA));
    const ciA = DATA.circuits(sc(elsA));

    /* B — surcharge + chute : 5200 W sur un circuit 16 A, course 41,5 m */
    const oB = mk("gear", "outlet-16", 5, 10);
    const lB = sect(mk("light", "aputure-storm-xt52", 5, 50));
    const ciB = DATA.circuits(sc([oB, lB]));

    /* C — lunchbox + groupe (sans prise) : stingers, feeder, sans source */
    const gC = mk("gear", "gen-truck", 30, 20);
    const dC = mk("gear", "distro-6", 25, 20);
    const elsC = [gC, dC,
      sect(mk("light", F20, 26, 21)),   /* stinger 2,9 m */
      sect(mk("light", "arri-m90", 24, 21)), /* stinger 2,9 m — 391 A > sortie 16 A */
      sect(mk("light", F20, 5, 60))];   /* distro 44,7 > 15 · groupe 47,2 > 40 → sans source */
    const cpC = DATA.cordPlan(sc(elsC));
    const ciC = DATA.circuits(sc(elsC));

    JSON.stringify({
      A: { runs: cpA.runs.map(r => [r.run, r.cords]), noOutlet: cpA.noOutlet,
           n: ciA.circs.length, cap: ciA.circs[0] && ciA.circs[0].cap, capW: ciA.circs[0] && ciA.circs[0].capW,
           load: ciA.circs[0] && ciA.circs[0].load, over: ciA.circs[0] && ciA.circs[0].over },
      B: { over: ciB.circs[0].over, load: ciB.circs[0].load, vd: ciB.assigns[0].vd, worst: ciB.worstVd,
           pct: ciB.circs[0].pct },
      C: { feedSrc: ciC.feeds[0].feed && ciC.feeds[0].feed.src.defId, feedRun: ciC.feeds[0].feed && +(ciC.feeds[0].feed.d + 1.5).toFixed(1),
           feedLoad: ciC.feeds[0].load,
           vias: ciC.assigns.map(a => a.via || "none"), noSource: ciC.noSource,
           outOver: ciC.assigns.filter(a => a.outOver).length,
           circs: ciC.circs.map(c => [c.kind, c.load, c.cap, c.pct, c.over]),
           cordsC: [...cpC.cords.entries()], feedersC: [...cpC.feeders.entries()], noOutletC: cpC.noOutlet }
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : circuits (vm) --");
  console.log("   ", JSON.stringify(p0));
  ok(JSON.stringify(p0.A.runs) === JSON.stringify([[4.5, [10]], [20.5, [25]], [33, [25, 10]]]),
    "A : cordes P2 identiques (4,5→10 · 20,5→25 · 33→25+10)", JSON.stringify(p0.A.runs));
  ok(p0.A.noOutlet === 0 && p0.A.n === 1 && p0.A.cap === 16 && p0.A.capW === 2944 && p0.A.load === 18 && p0.A.over === false,
    "A : circuit 16 A / 2944 W, charge 18 W, pas de surcharge", JSON.stringify([p0.A.n, p0.A.capW, p0.A.load, p0.A.over]));
  ok(p0.B.over === true && p0.B.load === 5200 && p0.B.pct === 177,
    "B : 5200 W > 2944 W → breaker sauté (177 %)", p0.B.load + " W / " + p0.B.pct + " %");
  ok(p0.B.vd > 5 && p0.B.vd < 6.5 && p0.B.worst === p0.B.vd,
    "B : chute de tension 5,67 % (course 41,5 m, 2,5 mm²)", p0.B.vd + " %");
  ok(p0.C.feedSrc === "gen-truck" && p0.C.feedRun === 6.5 && p0.C.feedLoad === 91130,
    "C : feeder lunchbox ← groupe, 6,5 m, charge 91 130 W", p0.C.feedSrc + "/" + p0.C.feedRun + "/" + p0.C.feedLoad);
  ok(JSON.stringify(p0.C.vias) === JSON.stringify(["stinger", "stinger", "none"]) && p0.C.noSource === 1,
    "C : vias stinger/stinger/sans-source", p0.C.vias.join(","));
  ok(p0.C.outOver === 1, "C : sortie lunchbox > 16 A (M90)", p0.C.outOver);
  ok(p0.C.circs.length === 2 && p0.C.circs[0][0] === "distro" && p0.C.circs[0][4] === true
    && p0.C.circs[1][0] === "gen" && p0.C.circs[1][3] === 35,
    "C : circuits distro (sauté) + groupe (35 %)", JSON.stringify(p0.C.circs));
  ok(JSON.stringify(p0.C.cordsC) === JSON.stringify([[10, 2]]) && JSON.stringify(p0.C.feedersC) === JSON.stringify([[7, 1]]) && p0.C.noOutletC === 1,
    "C : cordes {10×2} + feeder {7×1} + 1 sans source", JSON.stringify([p0.C.cordsC, p0.C.feedersC, p0.C.noOutletC]));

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

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  /* ── Phase A : power paths + bilan + matériel (CDP) ── */
  const raw = await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, cv.width, cv.height).data;
    const diffOf = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
      return n;
    };

    S.elements = [];
    UI.requestRender(); await sleep(400);
    const s0 = snap();

    const put = (kind, id, x, y) => { const e = DATA.makeElement(kind, id, x, y); S.elements.push(e); return e; };
    /* tout dans la zone visible (salle 9×6,5 m : x ≤ 9,7 · y ≤ 7,2) */
    put("subject", DATA.SUBJECTS[0].id, 4.5, 3.25);
    put("camera", DATA.CAMERAS[0].id, 4.5, 5.5);
    put("gear", "outlet-16", 1.5, 2);
    put("gear", "distro-6", 3, 5.5);
    put("gear", "gen-truck", 7.5, 1.5);
    for (const [x, y] of [[2.5, 2.5], [4, 4.5], [6.5, 2.5]]) {
      const l = put("light", "de-sisti-f20-d", x, y);
      l.pwrMode = "secteur"; l.power = 100;
    }
    UI.requestRender(); await sleep(600);
    const s1 = snap();
    const diff2d = diffOf(s0, s1);

    /* Power paths : bascule tgPower → les câbles disparaissent */
    document.getElementById("tgPower").click(); await sleep(500);
    const sOff = snap();
    const diffPower = diffOf(s1, sOff);
    document.getElementById("tgPower").click(); await sleep(400);

    /* Modale Matériel : feeder du lunchbox */
    document.getElementById("btnMateriel").click(); await sleep(400);
    const matTxt = (document.getElementById("modalMateriel") || {}).textContent || "";

    /* Modale Bilan : section Circuits & breakers + __bilan.circ */
    document.getElementById("btnBilan").click(); await sleep(500);
    const bilTxt = (document.getElementById("bilanBody") || {}).textContent || "";
    const bc = (window.__bilan || {}).circ || {};

    return JSON.stringify({
      diff2d, diffPower,
      matFeeder: matTxt.indexOf("Feeder 6 m") >= 0,   /* lunchbox ← prise, course 5,31 m */
      matCord: matTxt.indexOf("Rallonge 10 m") >= 0,
      bilSec: bilTxt.indexOf("Circuits & breakers") >= 0,
      bilDistro: bilTxt.indexOf("Lunchbox · Élec Lunchbox 6 sorties") >= 0,
      bilGen: bilTxt.indexOf("Groupe · Élec Groupe sur camion") >= 0,
      bilCirc: bc
    });
  })()`);

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

  console.log("-- A : power paths + bilan + matériel (CDP) --");
  if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) {
    console.log("   RAW: " + String(raw).slice(0, 500));
    console.log("\nVERDICT : " + (fails === 0 ? "VERT (phase 0 seule)" : fails + " ÉCHEC(S)"));
    process.exit(fails === 0 ? 0 : 1);
  }
  const pA = JSON.parse(raw);
  console.log("   ", JSON.stringify(pA));
  ok(pA.diff2d > 500, "diff 2D > 500 px (scène + câbles dessinés)", pA.diff2d);
  ok(pA.diffPower > 100, "bascule tgPower : câbles disparaissent (diff > 100)", pA.diffPower);
  ok(pA.matFeeder === true, "matériel : « Feeder 6 m » (lunchbox ← prise)", pA.matFeeder);
  ok(pA.matCord === true, "matériel : « Rallonge 10 m »", pA.matCord);
  ok(pA.bilSec === true && pA.bilDistro === true && pA.bilGen === true,
    "bilan : section Circuits & breakers + lunchbox + groupe", [pA.bilSec, pA.bilDistro, pA.bilGen].join("/"));
  ok(pA.bilCirc.n === 3 && pA.bilCirc.over === 0 && pA.bilCirc.noSource === 0,
    "__bilan.circ : 3 circuits, 0 sauté, 0 sans source", JSON.stringify(pA.bilCirc));
  ok(pageErrors.length === 0, "0 erreur page", pageErrors.length + (pageErrors.length ? " : " + pageErrors.join(" | ") : ""));

  console.log("\nVERDICT : " + (fails === 0 ? "VERT — circuits & power paths P4b intégrés" : fails + " ÉCHEC(S)"));
  process.exit(fails === 0 ? 0 : 1);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });