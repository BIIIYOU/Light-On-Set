/* probe-outils.js — outils du jour 2026-12-20 (post lot de nuit)
   A : mode client (touche C, chrome masqué, plan plein écran, sortie)
   B : bouton Installer PWA (présent, masqué sans beforeinstallprompt)
   C : rappel « 180° » dans l'inspecteur caméra
   D : raccourci manifeste ?bilan=1 → modale ouverte au démarrage
   Erreurs page : Log.enable (level error).
   Port 9361, profil .chrome-probeoutils. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9361;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeoutils");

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

  /* ── A : mode client ── */
  const a = parseOr(await evalJs(`(async () => {
    const R = {};
    const cv = document.getElementById("plan");
    R.w0 = cv.width;
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "c", bubbles: true }));
    await new Promise(r => setTimeout(r, 400));
    R.on = document.body.classList.contains("client");
    R.topbarHidden = getComputedStyle(document.getElementById("topbar")).display === "none";
    R.sideHidden = getComputedStyle(document.getElementById("sidebar")).display === "none";
    R.palHidden = getComputedStyle(document.getElementById("palette")).display === "none";
    R.footHidden = getComputedStyle(document.getElementById("statusbar")).display === "none";
    R.stageW = document.getElementById("stage").clientWidth;
    R.winW = window.innerWidth;
    R.exitShown = getComputedStyle(document.getElementById("btnClientExit")).display !== "none";
    R.w1 = cv.width;
    document.getElementById("btnClientExit").click();
    await new Promise(r => setTimeout(r, 400));
    R.off = !document.body.classList.contains("client");
    R.topbarBack = getComputedStyle(document.getElementById("topbar")).display !== "none";
    return JSON.stringify(R);
  })()`));
  console.log("-- A : mode client --");
  console.log("   ", JSON.stringify(a));

  /* ── B : bouton Installer ── */
  const b = parseOr(await evalJs(`(async () => {
    const btn = document.getElementById("btnInstall");
    return JSON.stringify({ exists: !!btn, hidden: btn ? btn.classList.contains("hidden") : false,
      label: btn ? btn.textContent : "" });
  })()`));
  console.log("-- B : bouton Installer --");
  console.log("   ", JSON.stringify(b));

  /* ── C : rappel 180° inspecteur caméra ── */
  const c = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const cam = S.elements.find(e => e.kind === "camera");
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (cam.x * v.scale + v.ox);
    const cy = rect.top + (cam.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await new Promise(r => setTimeout(r, 300));
    const insp = (document.getElementById("inspector") || { textContent: "" }).textContent;
    return JSON.stringify({ camId: cam.id, type: (document.getElementById("inspectorType") || {}).textContent,
      has180: insp.indexOf("180°") >= 0, hasHint: insp.indexOf("1/50 s pour 25 im/s") >= 0 });
  })()`));
  console.log("-- C : rappel 180° --");
  console.log("   ", JSON.stringify(c));

  /* ── D : raccourci manifeste ?bilan=1 ── */
  await send("Page.navigate", { url: URL + "?bilan=1" });
  await sleep(3800);
  const d = parseOr(await evalJs(`(async () => {
    return JSON.stringify({
      visible: !document.getElementById("modalRoot").classList.contains("hidden"),
      title: (document.querySelector("#modalBilan .modal-head span") || {}).textContent,
      rows: document.querySelectorAll("#bilanBody .bil-t tbody tr").length,
      bilan: !!window.__bilan,
    });
  })()`));
  console.log("-- D : ?bilan=1 --");
  console.log("   ", JSON.stringify(d));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    a.on === true && a.topbarHidden && a.sideHidden && a.palHidden && a.footHidden &&
    Math.abs(a.stageW - a.winW) <= 2 && a.exitShown === true && a.w1 > a.w0 &&
    a.off === true && a.topbarBack === true &&
    b.exists === true && b.hidden === true &&
    c.has180 === true && c.hasHint === true &&
    d.visible === true && d.bilan === true && d.rows > 0 &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : mode client, Installer, 180°, raccourcis manifeste" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });