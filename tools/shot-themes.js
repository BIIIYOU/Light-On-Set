/* shot-themes.js — captures Play Store + sanity thèmes (nuit 2026-12-20, chantier 5)
   1. Sanity thèmes : clic sur chaque pastille (#themeGroup) → data-theme posé,
      lumaplans:theme persisté, meta theme-color synchronisée, pastille .on.
   2. Captures (Page.captureScreenshot, 1680×1000) :
      - icons/screenshot-plan.png  (thème nuit, plan 2D)
      - icons/screenshot-3d.png    (thème nuit, vue 3D)
      - icons/screenshot-jour.png  (thème jour, plan 2D)
   Port 9357, profil .chrome-shotthemes. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 9357;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-shotthemes");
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
  async function shot(name) {
    const r = await send("Page.captureScreenshot", { format: "png" });
    const buf = Buffer.from(r.result.data, "base64");
    fs.writeFileSync(path.join(DIR, "icons", name), buf);
    console.log("   icons/" + name + " (" + buf.length + " o)");
  }

  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.enable");
  await sleep(3200);
  await evalJs(`UI.fitView()`);
  await sleep(400);

  /* ── 1. Sanity thèmes ── */
  const th = JSON.parse(await evalJs(`(() => {
    const out = {};
    for (const t of ["atelier", "jour", "nuit"]) {
      document.querySelector('#themeGroup .theme-dot[data-theme="' + t + '"]').click();
      out[t] = {
        attr: document.documentElement.getAttribute("data-theme"),
        saved: localStorage.getItem("lumaplans:theme"),
        meta: (document.querySelector('meta[name="theme-color"]') || {}).content,
        on: (document.querySelector("#themeGroup .theme-dot.on") || {}).dataset
            ? document.querySelector("#themeGroup .theme-dot.on").dataset.theme : "?",
      };
    }
    return JSON.stringify(out);
  })()`));
  console.log("-- Sanity thèmes --");
  let ko = 0;
  for (const [t, v] of Object.entries(th)) {
    const okAttr = t === "nuit" ? !v.attr : v.attr === t;
    const ok = okAttr && v.saved === t && v.on === t && !!v.meta;
    if (!ok) ko++;
    console.log("   " + t + " : attr=" + v.attr + " saved=" + v.saved + " on=" + v.on + " meta=" + v.meta + (ok ? " ok" : "  << KO"));
  }

  /* ── 2. Captures ── */
  console.log("-- Captures --");
  await shot("screenshot-plan.png");
  await evalJs(`document.getElementById("pv3d").click()`);
  await sleep(500);
  await shot("screenshot-3d.png");
  await evalJs(`document.getElementById("pvFace").click()`);
  await evalJs(`document.querySelector('#themeGroup .theme-dot[data-theme="jour"]').click()`);
  await sleep(400);
  await shot("screenshot-jour.png");
  /* retour thème nuit pour la suite */
  await evalJs(`document.querySelector('#themeGroup .theme-dot[data-theme="nuit"]').click()`);
  await sleep(250);

  console.log("-- Erreurs page : " + (pageErrors.length ? pageErrors.length : "aucune"));
  for (const e of pageErrors.slice(0, 8)) console.log("   " + e);

  ws.close();
  ch.kill();
  console.log(ko || pageErrors.length ? "== AVIS : " + ko + " thème(s) KO" : "== OK : thèmes + 3 captures");
  process.exit(0);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });