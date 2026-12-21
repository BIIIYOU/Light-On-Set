/* shot-feature.js — feature graphic Play Store 1024×500 (2026-12-21)
   Chrome headless sur tools/feature-graphic.html (file://, comme
   shot-dev) → Page.captureScreenshot → tools/shot-feature.png (ignoré
   par git via tools/shot-*.png). Vérifie innerWidth/innerHeight =
   1024×500 avant la prise de vue. Port 9401, profil .chrome-shotfeature.
   Usage : node tools/shot-feature.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 9401;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-shotfeature");
const PAGE = "file:///" + DIR.replace(/\\/g, "/") + "/tools/feature-graphic.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  const ch = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + PROFILE,
    "--window-size=1024,500",
    "--allow-file-access-from-files",
    PAGE,
  ], { stdio: "ignore" });

  let ws = null, idc = 0;
  const pending = new Map();
  const pageErrors = [];
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(300);
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      const list = await res.json();
      const page = list.find(t => t.type === "page" && t.webSocketDebuggerUrl && (t.url || "").indexOf("feature-graphic") >= 0);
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
  // --window-size=1024,500 = fenêtre EXTÉRIEURE (bords + barre : premier
  // run mesuré 1002×402) — l'override de métriques force le viewport
  // exact, comme shot-dev.
  await send("Emulation.setDeviceMetricsOverride", { width: 1024, height: 500, deviceScaleFactor: 1, mobile: false });
  await sleep(1600); // images locales (icône + capture téléphone)

  const dim = await evalJs(`window.innerWidth + "×" + window.innerHeight`);
  console.log("   viewport : " + dim);
  const r = await send("Page.captureScreenshot", { format: "png" });
  const out = path.join(DIR, "tools", "shot-feature.png");
  fs.writeFileSync(out, Buffer.from(r.result.data, "base64"));
  console.log("   fichier : " + out + " (" + fs.statSync(out).size + " o)");

  console.log("-- Erreurs page : " + (pageErrors.length ? pageErrors.length : "aucune"));
  for (const e of pageErrors.slice(0, 4)) console.log("   " + e);

  ws.close();
  ch.kill();
  const ok = dim === "1024×500" && pageErrors.length === 0;
  console.log(ok ? "== OK : feature graphic 1024×500" : "== AVIS : viewport " + dim + ", erreurs " + pageErrors.length);
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });