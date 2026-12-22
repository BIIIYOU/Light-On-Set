/* probe-vlock.js — batteries V-lock caméra (item 12, 2026-12-20)
   Scène contrôlée : FX6 (13 W) + LS 600d, comme probe-alim.
   Phase 0 : DATA — les 33 caméras ont watts > 0, BATTERIES ≥ 6.
   Phase 1 : clic caméra sur le canvas → inspecteur : sec « Caméra —
             alimentation », select « — interne / plaque — » + batteries,
             insp-info « Conso corps ≈ 13 W ».
   Phase 2 : select → vm-98 → el.battId, insp-info « 98 Wh », « 6,8 h »
             (88,2 ÷ 13), « V-mount ».
   Phase 3 : bilan — 3 sections (Lumières + Caméras — batteries +
             Checklist), table caméras 1 ligne 13 W, checklist contient
             « V-mount 98 Wh ».
   Phase 4 : persistance — debounce 900 ms → localStorage contient vm-98.
   Phase 5 : matériel — ligne caméra avec « V-mount 98 Wh ≈ 6,8 h ».
   Phase 6 : restauration select "" → battId "" → bilan 2 sections.
   Erreurs page : Log.enable (level error).
   Port 9386, profil .chrome-probevlock. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9386;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probevlock");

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

  /* ── Phase 0 : catalogues ── */
  const p0 = parseOr(await evalJs(`(function () {
    const cams = Object.values(DATA.camById);
    const w = cams.map(c => c.watts);
    return JSON.stringify({
      n: cams.length,
      allWatts: cams.every(c => typeof c.watts === "number" && c.watts > 0),
      wMin: Math.min.apply(null, w), wMax: Math.max.apply(null, w),
      nBatt: DATA.BATTERIES.length,
    });
  })()`));
  console.log("-- 0 : catalogues caméras (watts) + batteries --");
  console.log("   ", JSON.stringify(p0));

  /* ── Phase 1 : scène contrôlée + inspecteur caméra ── */
  const p1 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    S.elements = [
      DATA.makeElement("camera", "sony-fx6", 3, 2),
      DATA.makeElement("light", "aputure-ls-600d", 5, 2),
    ];
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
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
    await new Promise(r => setTimeout(r, 150));
    const out = {};
    const secs = [...document.querySelectorAll(".insp-sec-title")].map(e => e.textContent);
    out.hasAlimSec = secs.some(t => t.indexOf("Caméra — alimentation") >= 0);
    const selEl = [...document.querySelectorAll("select")]
      .find(s => [...s.options].some(o => o.textContent.indexOf("interne / plaque") >= 0));
    out.hasSel = !!selEl;
    out.optCount = selEl ? selEl.options.length : 0;
    out.info = [...document.querySelectorAll(".insp-info")].map(d => d.textContent).join(" | ");
    out.hasWatts = out.info.indexOf("13 W") >= 0;
    return JSON.stringify(out);
  })()`));
  console.log("-- 1 : inspecteur caméra — section alimentation --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : choix V-mount 98 Wh ── */
  const p2 = parseOr(await evalJs(`(async function () {
    const findSel = () => [...document.querySelectorAll("select")]
      .find(s => [...s.options].some(o => o.textContent.indexOf("interne / plaque") >= 0));
    const selEl = findSel();
    if (!selEl) return JSON.stringify({ err: "select absent" });
    selEl.value = "vm-98";
    selEl.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 150));
    const cam = UI.scene.elements.find(e => e.kind === "camera");
    const info2 = [...document.querySelectorAll(".insp-info")].map(d => d.textContent).join(" | ");
    return JSON.stringify({
      battId: cam.battId,
      info2: info2,
      has98: info2.indexOf("98 Wh") >= 0,
      has68: info2.indexOf("6,8 h") >= 0,
      hasVm: info2.indexOf("V-mount") >= 0,
    });
  })()`));
  console.log("-- 2 : batterie vm-98 → battId + autonomie --");
  console.log("   ", JSON.stringify(p2));

  /* ── Phase 3 : bilan — section caméras ── */
  const p3 = parseOr(await evalJs(`(async function () {
    document.getElementById("btnBilan").click();
    await new Promise(r => setTimeout(r, 200));
    const out = {};
    const secs = [...document.querySelectorAll("#bilanBody .bil-sec")].map(e => e.textContent);
    out.secsN = secs.length;
    out.secs = secs.map(s => s.slice(0, 30));
    out.hasCamSec = secs.some(t => t.indexOf("Caméras — batteries") >= 0);
    const tables = [...document.querySelectorAll("#bilanBody table.bil-t")];
    out.nTables = tables.length;
    const camTab = tables.find(t => t.textContent.indexOf("Conso corps") >= 0);
    const tr = camTab ? camTab.querySelector("tbody tr") : null;
    out.camRow = tr ? tr.textContent.replace(/\\s+/g, " ").trim() : "";
    out.has13 = out.camRow.indexOf("13 W") >= 0;
    out.checkBatt = document.getElementById("bilanBody").textContent.indexOf("V-mount 98 Wh") >= 0;
    document.querySelector("#modalBilan .modal-close").click();
    await new Promise(r => setTimeout(r, 150));
    return JSON.stringify(out);
  })()`));
  console.log("-- 3 : bilan — section Caméras — batteries --");
  console.log("   ", JSON.stringify(p3));

  /* ── Phase 4 : persistance (debounce 900 ms) ── */
  const p4 = parseOr(await evalJs(`(async function () {
    await new Promise(r => setTimeout(r, 1200));
    const raw = localStorage.getItem("lumaplans:v1") || "";
    return JSON.stringify({ hasPersist: raw.indexOf("vm-98") >= 0 });
  })()`));
  console.log("-- 4 : persistance localStorage --");
  console.log("   ", JSON.stringify(p4));

  /* ── Phase 5 : checklist matériel ── */
  const p5 = parseOr(await evalJs(`(async function () {
    document.getElementById("btnMateriel").click();
    await new Promise(r => setTimeout(r, 200));
    const txt = document.getElementById("matBody").textContent;
    const out = { matTxt: txt.indexOf("V-mount 98 Wh ≈ 6,8 h") >= 0 };
    document.querySelector("#modalMateriel .modal-close").click();
    await new Promise(r => setTimeout(r, 150));
    return JSON.stringify(out);
  })()`));
  console.log("-- 5 : matériel — ligne caméra avec batterie --");
  console.log("   ", JSON.stringify(p5));

  /* ── Phase 6 : restauration ── */
  const p6 = parseOr(await evalJs(`(async function () {
    const selEl = [...document.querySelectorAll("select")]
      .find(s => [...s.options].some(o => o.textContent.indexOf("interne / plaque") >= 0));
    if (!selEl) return JSON.stringify({ err: "select absent" });
    selEl.value = "";
    selEl.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 150));
    const out = {};
    out.battIdRestored = UI.scene.elements.find(e => e.kind === "camera").battId === "";
    document.getElementById("btnBilan").click();
    await new Promise(r => setTimeout(r, 200));
    out.secsFinal = document.querySelectorAll("#bilanBody .bil-sec").length;
    document.querySelector("#modalBilan .modal-close").click();
    return JSON.stringify(out);
  })()`));
  console.log("-- 6 : restauration (batterie retirée) --");
  console.log("   ", JSON.stringify(p6));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    p0.n === 33 && p0.allWatts === true && p0.nBatt >= 6 &&
    p1.hasAlimSec === true && p1.hasSel === true && p1.optCount >= 7 && p1.hasWatts === true &&
    p2.battId === "vm-98" && p2.has98 === true && p2.has68 === true && p2.hasVm === true &&
    p3.secsN === 3 && p3.hasCamSec === true && p3.nTables === 2 && p3.has13 === true && p3.checkBatt === true &&
    p4.hasPersist === true &&
    p5.matTxt === true &&
    p6.battIdRestored === true && p6.secsFinal === 2 &&
    pageErrors.length === 0;
  console.log(ok
    ? "== OK : batteries V-lock caméra — watts catalogue, inspecteur, bilan caméras, checklist, persistance"
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });