/* shot-dev.js — captures d'audit multi-appareils (2026-12-21)
   Un lancement Chrome (1680×1000), puis pour chaque capture :
   Emulation.setDeviceMetricsOverride (w×h×dsf) → action JS optionnelle
   → Page.captureScreenshot → tools/shot-dev-<nom>.png (ignorés par git
   via la règle tools/shot-*.png). Métriques de layout par capture :
   débordement horizontal, hauteurs topbar/tabbar, rect du canvas,
   rect de la modale ouverte, devicePixelRatio.
   Port 9399, profil .chrome-shotdev.
   Usage : node tools/shot-dev.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 9399;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-shotdev");
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Les captures : viewport CSS + deviceScaleFactor + action optionnelle
   (exécutée avant la prise de vue). phone-hub referme d'abord les
   tiroirs ouverts par phone-pal (openModal masque de toute façon les
   autres modales — dossier remplace hub). */
const CAPS = [
  { name: "pc-plan",      w: 1680, h: 1000, dsf: 1 },
  { name: "tab-plan",     w: 820,  h: 1180, dsf: 2 },
  { name: "tab-land",     w: 1180, h: 820,  dsf: 2 },
  { name: "phone-plan",   w: 390,  h: 844,  dsf: 2 },
  { name: "phone-pal",    w: 390,  h: 844,  dsf: 2,
    action: `document.getElementById("tabPal").click()` },
  { name: "phone-hub",    w: 390,  h: 844,  dsf: 2,
    action: `document.body.classList.remove("pal-open", "insp-open"); document.getElementById("btnExport").click()` },
  { name: "phone-dossier", w: 390, h: 844,  dsf: 2,
    action: `document.getElementById("btnDossier").click()` },
];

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

  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.enable");
  await sleep(3200);
  await evalJs(`UI.fitView()`);
  await sleep(400);

  for (const c of CAPS) {
    await send("Emulation.setDeviceMetricsOverride", {
      width: c.w, height: c.h, deviceScaleFactor: c.dsf, mobile: c.w < 900,
    });
    await sleep(500);
    if (c.action) { await evalJs(`(() => { ${c.action}; return 1; })()`); await sleep(700); }
    let met = "?";
    try {
      met = await evalJs(`JSON.stringify({
        sw: document.documentElement.scrollWidth, iw: window.innerWidth,
        dpr: window.devicePixelRatio,
        topH: document.getElementById("topbar").offsetHeight,
        tabDisp: getComputedStyle(document.getElementById("tabbar")).display,
        plan: (() => { const r = document.getElementById("plan").getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; })(),
        modal: (() => { const m = document.querySelector("#modalRoot .modal:not(.hidden)"); if (!m) return null; const r = m.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), Math.round(r.top), Math.round(r.left)]; })(),
      })`);
    } catch (e) { /* métriques best-effort */ }
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(path.join(DIR, "tools", "shot-dev-" + c.name + ".png"), Buffer.from(r.result.data, "base64"));
    console.log("   " + c.name.padEnd(14) + " " + String(c.w).padStart(4) + "×" + String(c.h).padEnd(5) + " dsf" + c.dsf + "  " + met);
  }
  await send("Emulation.clearDeviceMetricsOverride");

  console.log("-- Erreurs page : " + (pageErrors.length ? pageErrors.length : "aucune"));
  for (const e of pageErrors.slice(0, 8)) console.log("   " + e);

  ws.close();
  ch.kill();
  console.log(pageErrors.length ? "== AVIS : " + pageErrors.length + " erreur(s) page" : "== OK : " + CAPS.length + " captures");
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });