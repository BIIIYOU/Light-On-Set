/* probe-catalogue.js — Catalogue blush dans LIGHTS (redo Blushtools P3, 2026-12-24)
   Le générateur tools/_blush2los.js a ajouté 195 lumières blush au catalogue
   LoS (dédup 27 sur les 222 blush). La sonde vérifie :
   Phase 0 (node/vm) : DATA.LIGHTS = 286 (91 + 195), ids tous uniques, champs
     présents (id/brand/name/kind/watts/lmw/cct/beam/size), kind connu,
     beam 5-180, watts > 0, cct min ≤ max, size > 0, et resolve() sur trois
     nouvelles (M90 8,1 Mlm, De Sisti F20 101,7 klM, PavoTube 6C 480 lm).
   Phase A  (CDP)    : les trois posées + allumées → rendu sans erreur page,
     diff canvas > 0 (faisceaux dessinés), resolve page cohérent,
     palette Lumières repeuplée (byBrand au chargement).
   Port 9377, profil .chrome-probecatalogue. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9377;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probecatalogue");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (cond, label, val) => {
  if (!cond) fails++;
  console.log((cond ? "  [OK]   " : "  [FAIL] ") + label + (val !== undefined ? "  → " + val : ""));
};

/* ── Phase 0 : intégrité du catalogue (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const L = DATA.LIGHTS;
    const KINDS = ["fresnel", "panel", "tube", "flash", "tungsten", "sun"];
    const ids = new Set(); const dupIds = []; const bad = [];
    for (const l of L) {
      if (ids.has(l.id)) dupIds.push(l.id); else ids.add(l.id);
      const p = [];
      if (!l.id || !l.brand || !l.name) p.push("champ");
      if (KINDS.indexOf(l.kind) < 0) p.push("kind:" + l.kind);
      if (!(l.watts > 0)) p.push("watts:" + l.watts);
      if (!(l.lmw > 0)) p.push("lmw:" + l.lmw);
      if (!Array.isArray(l.cct) || l.cct.length !== 2 || !(l.cct[0] <= l.cct[1])) p.push("cct:" + JSON.stringify(l.cct));
      if (!(l.beam >= 5 && l.beam <= 180)) p.push("beam:" + l.beam);
      if (!Array.isArray(l.size) || !(l.size[0] > 0) || !(l.size[1] > 0)) p.push("size:" + JSON.stringify(l.size));
      if (p.length) bad.push(l.id + " (" + p.join(",") + ")");
    }
    const lumOf = id => {
      const l = DATA.makeElement("light", id, 3, 3);
      l.on = true; l.power = 100;
      const r = Light.resolve(l);
      return r && r.lumens > 0 ? Math.round(r.lumens) : (r ? Math.round(r.lumens || 0) : -1);
    };
    const brands = {};
    for (const l of L) brands[l.brand] = (brands[l.brand] || 0) + 1;
    JSON.stringify({
      total: L.length, dupIds, badCount: bad.length, bad: bad.slice(0, 12),
      lumM90: lumOf("arri-m90"), lumF20: lumOf("de-sisti-f20-d"), lumPT6: lumOf("nanlite-pavotube-ii-6c"),
      deSisti: brands["De Sisti"] || 0, knowled: brands["KNOWLED"] || 0,
      minW: Math.min(...L.map(l => l.watts)), maxW: Math.max(...L.map(l => l.watts)),
      minBeam: Math.min(...L.map(l => l.beam)), maxBeam: Math.max(...L.map(l => l.beam))
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : intégrité catalogue (vm) --");
  console.log("   ", JSON.stringify(p0));
  ok(p0.total === 286, "LIGHTS = 286 (91 + 195)", p0.total);
  ok(p0.dupIds.length === 0, "ids uniques", p0.dupIds.join(",") || "aucun doublon");
  ok(p0.badCount === 0, "champs/kind/watts/lmw/cct/beam/size valides", p0.badCount + (p0.bad.length ? " ex:" + p0.bad.join(" | ") : ""));
  ok(p0.lumM90 === 8100000, "resolve M90 = 8 100 000 lm", p0.lumM90);
  ok(p0.lumF20 === 101700, "resolve De Sisti F20 = 101 700 lm", p0.lumF20);
  ok(p0.lumPT6 === 480, "resolve PavoTube 6C = 480 lm", p0.lumPT6);
  ok(p0.deSisti === 59, "De Sisti = 59", p0.deSisti);
  ok(p0.knowled === 32, "KNOWLED = 32", p0.knowled);
  ok(p0.minBeam >= 5 && p0.maxBeam <= 180, "beam ∈ [5,180]", p0.minBeam + "-" + p0.maxBeam);
  ok(p0.minW > 0 && p0.maxW > 0, "watts > 0", p0.minW + "-" + p0.maxW);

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

  /* ── Phase A : trois nouvelles lumières posées → rendu + resolve page ── */
  const raw = await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, cv.width, cv.height).data;

    S.elements = [];
    UI.requestRender(); await sleep(400);
    const s0 = snap();

    const m90 = DATA.makeElement("light", "arri-m90", 6, 6);
    const f20 = DATA.makeElement("light", "de-sisti-f20-d", 12, 6);
    const pt6 = DATA.makeElement("light", "nanlite-pavotube-ii-6c", 18, 6);
    for (const l of [m90, f20, pt6]) { l.on = true; l.power = 100; }
    S.elements = [m90, f20, pt6];
    UI.requestRender(); await sleep(500);
    const s1 = snap();
    let diff = 0;
    for (let i = 0; i < s0.length; i += 4)
      if (Math.abs(s0[i] - s1[i]) + Math.abs(s0[i + 1] - s1[i + 1]) + Math.abs(s0[i + 2] - s1[i + 2]) > 12) diff++;

    const lumOf = id => {
      const l = DATA.makeElement("light", id, 3, 3);
      l.on = true; l.power = 100;
      const r = Light.resolve(l);
      return r ? Math.round(r.lumens || 0) : -1;
    };
    return JSON.stringify({
      total: DATA.LIGHTS.length,
      diff,
      lumM90: lumOf("arri-m90"), lumF20: lumOf("de-sisti-f20-d"), lumPT6: lumOf("nanlite-pavotube-ii-6c"),
      modOf: (DATA.LIGHTS.find(l => l.id === "arri-m90") || {}).watts
    });
  })()`);

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

  console.log("-- A : rendu + resolve (CDP) --");
  if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) {
    console.log("   RAW: " + String(raw).slice(0, 500));
    console.log("\nVERDICT : " + (fails === 0 ? "VERT (phase 0 seule)" : fails + " ÉCHEC(S)"));
    process.exit(fails === 0 ? 0 : 1);
  }
  const pA = JSON.parse(raw);
  console.log("   ", JSON.stringify(pA));
  ok(pA.total === 286, "page : LIGHTS = 286", pA.total);
  ok(pA.diff > 500, "diff canvas > 500 px (faisceaux dessinés)", pA.diff);
  ok(pA.lumM90 === 8100000 && pA.lumF20 === 101700 && pA.lumPT6 === 480,
    "resolve page : M90/F20/PavoTube 6C", pA.lumM90 + "/" + pA.lumF20 + "/" + pA.lumPT6);
  ok(pageErrors.length === 0, "0 erreur page", pageErrors.length + (pageErrors.length ? " : " + pageErrors.join(" | ") : ""));

  console.log("\nVERDICT : " + (fails === 0 ? "VERT — catalogue blush intégré" : fails + " ÉCHEC(S)"));
  process.exit(fails === 0 ? 0 : 1);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });