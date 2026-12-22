/* probe-cadrage.js — V6 repères de cadrage corporel (2026-12-20)
   Phase 0 (node/vm) : makeElement subject → guides true.
   Phase 1 (CDP)     : camLink + recul caméra → bodyMode ; delta pixels
                       #subjectPreview repères affichés vs masqués (×2 sens) ;
                       Light.shotSizeOf testé directement sur 6 hauteurs.
   Phase 2 (CDP)     : inspecteur sujet — ligne « Repères cadrage » présente.
   Erreurs page : Log.enable (level error).
   Port 9367, profil .chrome-probecadrage. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9367;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probecadrage");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : données (node/vm, sans navigateur) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  const D = vm.runInContext("DATA", ctx);
  const el = D.makeElement("subject", "sub-solo", 2, 3);
  return { elGuides: el.guides };
}

async function main() {
  const p0 = phase0();
  console.log("-- 0 : data.js (vm) --");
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

  /* ── Phase 1 : bodyMode — delta repères on/off + shotSizeOf ── */
  const p1 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cam = S.elements.find(e => e.kind === "camera");
    if (!subj || !cam) return JSON.stringify({ err: "sujet ou caméra manquant" });
    const camX0 = cam.x, camY0 = cam.y, camId0 = subj.camId || "";
    /* lien caméra → aperçu ; recul le long de l'axe pour sortir du gros plan */
    subj.camId = cam.id;
    subj.carried = "";
    subj.guides = true;
    const fov = Light.fovOf(cam);
    const need = (subj.headR || 0.105) * 2.3 / 0.15 / (2 * Math.tan(fov.v / 2));
    const dx = cam.x - subj.x, dy = cam.y - subj.y;
    const d0 = Math.hypot(dx, dy) || 1;
    const dn = Math.max(d0 * 2.6, need);
    cam.x = +(subj.x + dx / d0 * dn).toFixed(2);
    cam.y = +(subj.y + dy / d0 * dn).toFixed(2);
    document.getElementById("pvFace").click();
    UI.requestRender(); await sleep(500);
    const pv = document.getElementById("subjectPreview");
    const g = pv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, pv.width, pv.height).data;
    /* échantillonnage tous les 2 px : les pointillés 4/4 ne ratent jamais
       la grille d'échantillonnage quelle que soit leur phase */
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 8) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const s0 = snap();
    subj.guides = false; UI.requestRender(); await sleep(400);
    const s1 = snap();
    subj.guides = true; UI.requestRender(); await sleep(400);
    const s2 = snap();
    const dOff = diff(s0, s1), dOn = diff(s1, s2);
    /* tailles de plan : hauteurs visible → libellé */
    const sizes = [0.3, 0.45, 0.7, 0.95, 1.3, 2.1].map(v => v + ":" + Light.shotSizeOf(v)).join(" | ");
    /* headFrac pendant le test (dn), PAS après restauration */
    const headFrac = +((subj.headR || 0.105) * 2.3 / (2 * dn * Math.tan(fov.v / 2))).toFixed(3);
    /* restauration */
    subj.camId = camId0; subj.carried = ""; subj.guides = true;
    cam.x = camX0; cam.y = camY0;
    UI.requestRender(); await sleep(300);
    return JSON.stringify({
      dn: +dn.toFixed(2),
      headFrac: headFrac,
      dOff: dOff, dOn: dOn, sizes: sizes,
    });
  })()`));
  console.log("-- 1 : bodyMode (repères on/off + shotSizeOf) --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : inspecteur — ligne « Repères cadrage » ── */
  const p2 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (subj.x * v.scale + v.ox);
    const cy = rect.top + (subj.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await sleep(350);
    const insp = (document.getElementById("inspector") || { textContent: "" }).textContent;
    return JSON.stringify({
      type: (document.getElementById("inspectorType") || {}).textContent,
      hasRep: insp.indexOf("Repères cadrage") >= 0,
      hasAff: insp.indexOf("Affichés") >= 0,
      hasMas: insp.indexOf("Masqués") >= 0,
    });
  })()`));
  console.log("-- 2 : inspecteur sujet --");
  console.log("   ", JSON.stringify(p2));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    p0.elGuides === true &&
    p1.headFrac < 0.16 && p1.dOff > 80 && p1.dOn > 80 &&
    p1.sizes === "0.3:gros plan | 0.45:tête-épaules | 0.7:buste | 0.95:plan taille | 1.3:américain | 2.1:plan grand" &&
    p2.type === "Sujet" && p2.hasRep && p2.hasAff && p2.hasMas &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : repères de cadrage V6 (data, bodyMode on/off, shotSizeOf, inspecteur)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });