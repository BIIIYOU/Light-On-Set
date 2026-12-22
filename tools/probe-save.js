/* probe-save.js — bouton « Sauver » (item 10, 2026-12-20)
   Phase 1 (CDP) : bouton présent dans la toolbar, avant « Scènes », texte
                   « Sauver », titre mentionnant Ctrl+S.
   Phase 2 (CDP) : nom de scène modifié → clic → localStorage écrit
                   immédiatement (le debounce 900 ms n'a pas eu lieu) +
                   toast « Scène sauvegardée » ; restauration.
   Erreurs page : Log.enable (level error).
   Port 9384, profil .chrome-probesave. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9384;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probesave");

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

  const p1 = parseOr(await evalJs(`(function () {
    const btn = document.getElementById("btnSave");
    const scenes = document.getElementById("btnScenes");
    if (!btn || !scenes) return JSON.stringify({ err: "bouton absent", has: !!btn });
    const pos = btn.compareDocumentPosition(scenes);
    return JSON.stringify({
      txt: btn.textContent.trim(),
      ttl: btn.title,
      beforeScenes: !!(pos & Node.DOCUMENT_POSITION_FOLLOWING),
      visible: btn.offsetParent !== null,
    });
  })()`));
  console.log("-- 1 : bouton toolbar --");
  console.log("   ", JSON.stringify(p1));

  const p2 = parseOr(await evalJs(`(function () {
    const S = UI.scene;
    const name0 = S.name;
    const tag = "TSTSAVE" + Date.now();
    S.name = tag;
    document.getElementById("btnSave").click();
    const raw = localStorage.getItem("lumaplans:v1") || "";
    const hasTag = raw.indexOf(tag) >= 0;
    const toastEl = document.getElementById("toast");
    const out = {
      hasTag,
      toastShown: !toastEl.classList.contains("hidden"),
      toastTxt: toastEl.textContent.trim(),
    };
    /* restauration : nom d'origine + ré-écriture immédiate */
    S.name = name0;
    document.getElementById("btnSave").click();
    const raw2 = localStorage.getItem("lumaplans:v1") || "";
    out.restored = raw2.indexOf(tag) < 0;
    return JSON.stringify(out);
  })()`));
  console.log("-- 2 : clic → localStorage immédiat + toast --");
  console.log("   ", JSON.stringify(p2));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    !p1.err && p1.txt.indexOf("Sauver") >= 0 && p1.ttl.indexOf("Ctrl+S") >= 0 &&
    p1.beforeScenes === true && p1.visible === true &&
    p2.hasTag === true && p2.toastShown === true &&
    p2.toastTxt.indexOf("sauvegardée") >= 0 &&
    p2.restored === true &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : bouton Sauver — écriture immédiate + toast" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });