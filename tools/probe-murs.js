/* probe-murs.js — Rebonds des murs (2026-12-24, intégration Blushtools C)
   wallBounceAt : 4 parois × 3 patchs (25/50/75 %, à 1,4 m), patchs
   lambertiens E = E_inc·ρ·A·cosθ_w·cosθ_P/(π·d²), A = (L/3)×2,5 m ;
   finitions room.fin : blanc 0,55 / gris 0,35 / bois 0,30 (teinte chaude)
   / noir 0,10 ; contribution « bounce » dans faceInfo ; modale Plateau :
   select « Finition des murs ».
   Phase 0 (node/vm) : niveau > 0, ratios ρ (noir/blanc ≈ 0,182,
                       gris/blanc ≈ 0,636), teinte bois, sans lumière 0,
                       contribution faceInfo (rôle bounce, soft 1).
   Phase A  (CDP)    : lumière démo + modale Plateau : select 4 options,
                       noir appliqué → pct des rebonds ÷ ~5,5, modale
                       fermée, 0 erreur page.
   Port 9374, profil .chrome-probemurs. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9374;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probemurs");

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
    const s = Scene.newScene("test murs");
    const subj = DATA.makeElement("subject", "sub-solo", 4.5, 3.25);
    subj.rot = -0.12;
    s.elements.push(subj);
    const key = DATA.makeElement("light", "aputure-ls-600d", 4.5, 1.2);
    key.rot = Math.PI / 2;   /* vers le sud, vers le sujet */
    key.tilt = 18; key.power = 80;
    s.elements.push(key);

    const occ = Light.occluders(s, { ignore: new Set([subj.id]) });
    const hp = Light.headPoint(subj);
    const nrm = { x: Math.cos(subj.rot), y: Math.sin(subj.rot), z: 0 };
    const wb = fin => { s.room.fin = fin; return Light.wallBounceAt(s, hp.x, hp.y, hp.z, nrm, occ); };
    const wbB = wb("blanc");
    const wbN = wb("noir");
    const wbG = wb("grise");
    const wbW = wb("bois");
    s.room.fin = "blanc";

    const info = Light.faceInfo(s, subj);
    const cw = info.contribs.find(k => k.wall);

    key.on = false;
    const wb0 = Light.wallBounceAt(s, hp.x, hp.y, hp.z, nrm, occ);
    key.on = true;

    JSON.stringify({
      lvlB: +wbB.level.toFixed(1), lvlN: +wbN.level.toFixed(1),
      rN: +(wbN.level / wbB.level).toFixed(3), rG: +(wbG.level / wbB.level).toFixed(3),
      lvl0: wb0.level,
      tintB: +wbW.color[2].toFixed(3), tintN: +wbB.color[2].toFixed(3),
      hasCW: !!cw, cwPct: cw && +cw.pct.toFixed(2), cwRole: cw && cw.role, cwSoft: cw && cw.soft,
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : moteur rebonds (vm) --");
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

  /* ── Phase A : scène démo + modale Plateau ── */
  const pA = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    UI.requestRender(); await sleep(400);
    const key = DATA.makeElement("light", "aputure-ls-600d", 4.5, 1.2);
    key.rot = Math.PI / 2; key.tilt = 18; key.power = 80;
    S.elements.push(key);
    UI.requestRender(); await sleep(400);
    const subj = S.elements.find(e => e.kind === "subject");
    const info1 = Light.faceInfo(S, subj);
    const cw1 = info1.contribs.find(k => k.wall);

    document.getElementById("btnRoom").click();
    await sleep(300);
    const selFin = document.getElementById("roomFin");
    const hasFin = !!selFin;
    const nOpts = selFin ? selFin.options.length : 0;
    const val0 = selFin ? selFin.value : "";
    selFin.value = "noir";
    document.getElementById("roomApply").click();
    await sleep(500);
    const fin = S.room.fin;
    const info2 = Light.faceInfo(S, subj);
    const cw2 = info2.contribs.find(k => k.wall);
    return JSON.stringify({
      pct1: cw1 && +cw1.pct.toFixed(2), pct2: cw2 && +cw2.pct.toFixed(2),
      role1: cw1 && cw1.role, soft1: cw1 && cw1.soft,
      hasFin, nOpts, val0, fin,
      ratio: cw1 && cw2 && cw1.pct > 0.3 && +(cw2.pct / cw1.pct).toFixed(3),
      modalHidden: document.getElementById("modalRoot").classList.contains("hidden"),
    });
  })()`));
  console.log("-- A : modale Plateau + finition (CDP) --");
  console.log("   ", JSON.stringify(pA));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    /* Phase 0 : moteur */
    p0.lvlB > 30 && p0.lvlB < 600 &&
    Math.abs(p0.rN - 0.182) < 0.01 &&
    Math.abs(p0.rG - 0.636) < 0.02 &&
    p0.lvl0 === 0 &&
    Math.abs(p0.tintB - p0.tintN) > 0.05 &&   /* teinte bois vs blanc */
    p0.hasCW === true && p0.cwPct > 0.3 && p0.cwPct < 40 &&
    /* le rôle est réattribué par faceInfo : bounce → fill (ou amb) */
    ["bounce", "fill", "amb"].indexOf(p0.cwRole) >= 0 && p0.cwSoft === 1 &&
    /* Phase A : UI */
    pA.pct1 > 0.2 && pA.hasFin === true && pA.nOpts === 4 && pA.val0 === "blanc" &&
    pA.fin === "noir" && pA.modalHidden === true &&
    pA.ratio > 0.15 && pA.ratio < 0.22 &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : rebonds des murs (patchs, finitions, faceInfo, modale)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });