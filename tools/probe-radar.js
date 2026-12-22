/* probe-radar.js — §5.9 Radar de placement (2026-12-20)
   Phase A (CDP) : bouton « 📡 Radar » → renderRadar sur le canvas :
                   hook window.__radar {on, S, nL:2, nC:2, hasSubj},
                   delta pixels plan↔radar (> 500 échantillons), onglets
                   pvFace/pvRadar ; re-clic → retour plan (delta ~0).
   Phase B (CDP) : chargement direct « ?radar=1 » → radar actif sans clic.
   Erreurs page : Log.enable (level error).
   Port 9374, profil .chrome-proberadar. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9374;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-proberadar");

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

  /* ── Phase A : bascule radar, delta pixels, onglets ── */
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
    const px1 = grab();
    document.getElementById("btnRadar").click();
    await sleep(450);
    const r1 = window.__radar || {};
    const dRad = diff(px1, grab());
    const tabOn = document.getElementById("pvRadar").classList.contains("on");
    const faceOff = !document.getElementById("pvFace").classList.contains("on");
    document.getElementById("btnRadar").click();
    await sleep(450);
    const r2 = window.__radar || {};
    const dBack = diff(px1, grab());
    const faceBack = document.getElementById("pvFace").classList.contains("on");
    return JSON.stringify({
      on1: r1.on, S: r1.S, nL: r1.nL, nC: r1.nC, hasSubj: r1.hasSubj,
      dRad, tabOn, faceOff,
      on2: r2.on, dBack, faceBack,
    });
  })()`));
  console.log("-- A : bascule radar (pixels, hook, onglets) --");
  console.log("   ", JSON.stringify(pA));

  /* ── Phase B : chargement direct ?radar=1 ── */
  await send("Page.navigate", { url: URL + "?radar=1" });
  await sleep(3400);
  const pB = parseOr(await evalJs(`(() => {
    const r = window.__radar || {};
    return JSON.stringify({
      on: r.on, nL: r.nL,
      tabOn: document.getElementById("pvRadar").classList.contains("on"),
    });
  })()`));
  console.log("-- B : chargement ?radar=1 --");
  console.log("   ", JSON.stringify(pB));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    pA.on1 === true && pA.nL === 2 && pA.nC === 2 && pA.hasSubj === true && pA.S > 10 &&
    pA.dRad > 500 && pA.tabOn === true && pA.faceOff === true &&
    pA.on2 === false && pA.dBack < 40 && pA.faceBack === true &&
    pB.on === true && pB.nL === 2 && pB.tabOn === true &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : radar de placement (bascule, pixels, onglets, ?radar=1)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });