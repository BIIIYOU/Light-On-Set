/* probe-arms.js — V2 bras articulés du sujet (2026-12-20)
   Phase 0 (node/vm) : DATA.ARMS exporté, makeElement subject → arms "bas".
   Phase 1 (CDP)     : vue 3D — delta pixels canvas #plan bas vs leves.
   Phase 2 (CDP)     : aperçu bodyMode (camLink + recul) — delta #subjectPreview
                       bas vs leves, puis contribution carried (guitare).
   Phase 3 (CDP)     : inspecteur sujet — ligne « Bras » présente.
   Phase 4 (CDP)     : visibilité 3D — manche nettement plus sombre que le
                      buste, avant-bras peau plus clair que la manche
                      (scène dépouillée sujet + lumières).
   Erreurs page : Log.enable (level error).
   Port 9363, profil .chrome-probearms. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9363;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probearms");

/* Profil neuf à chaque run (2026-12-22, régression reg15) : sans
   rmSync, la scène et les cadrages du run précédent traînent dans le
   localStorage — probe-shotlist comptait 4 cadrages au lieu de 2 et
   probe-arms trouvait sa caméra absente (failures de résidu, pas de
   l'app). Même garde que tools/probe-insp-mobile.js. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));
const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
const sm = a => a[0] + a[1] + a[2];

/* ── Phase 0 : données (node/vm, sans navigateur) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  const D = vm.runInContext("DATA", ctx);
  const el = D.makeElement("subject", "sub-solo", 2, 3);
  return {
    armsLen: D.ARMS.length,
    ids: D.ARMS.map(a => a.id).join(","),
    elArms: el.arms,
    exported: Array.isArray(D.ARMS),
  };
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

  /* ── Phase 1 : vue 3D — delta bras bas vs levés ── */
  const p1 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("pv3d").click();
    await sleep(500);
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, cv.width, cv.height).data;
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 16) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    if (!subj) return JSON.stringify({ err: "pas de sujet" });
    UI.requestRender(); await sleep(300);
    const s0 = snap();
    subj.arms = "leves"; UI.requestRender(); await sleep(300);
    const s1 = snap();
    subj.arms = "bas"; UI.requestRender(); await sleep(300);
    const s2 = snap();
    const d1 = diff(s0, s1), d2 = diff(s1, s2);
    document.getElementById("pvFace").click();
    await sleep(300);
    return JSON.stringify({ subjId: subj.id, dBasLeves: d1, dRetour: d2 });
  })()`));
  console.log("-- 1 : vue 3D (delta pixels) --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : aperçu bodyMode — delta bas/levés + carried ── */
  const p2 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cam = S.elements.find(e => e.kind === "camera");
    if (!subj || !cam) return JSON.stringify({ err: "sujet ou caméra manquant" });
    const camX0 = cam.x, camY0 = cam.y, camId0 = subj.camId || "";
    /* lien caméra → bodyMode ; recul le long de l'axe pour sortir du gros plan */
    subj.camId = cam.id;
    subj.carried = "";
    subj.arms = "bas";
    const fov = Light.fovOf(cam);
    const need = (subj.headR || 0.105) * 2.3 / 0.15 / (2 * Math.tan(fov.v / 2));
    const dx = cam.x - subj.x, dy = cam.y - subj.y;
    const d0 = Math.hypot(dx, dy) || 1;
    const dn = Math.max(d0 * 2.6, need);
    cam.x = +(subj.x + dx / d0 * dn).toFixed(2);
    cam.y = +(subj.y + dy / d0 * dn).toFixed(2);
    UI.requestRender(); await sleep(500);
    const pv = document.getElementById("subjectPreview");
    const g = pv.getContext("2d", { willReadFrequently: true });
    const snap = () => g.getImageData(0, 0, pv.width, pv.height).data;
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 16) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    document.getElementById("pvFace").click();
    UI.requestRender(); await sleep(400);
    const s0 = snap();
    subj.arms = "leves"; UI.requestRender(); await sleep(400);
    const s1 = snap();
    subj.carried = "guitare-acou"; UI.requestRender(); await sleep(400);
    const s2 = snap();
    const dArms = diff(s0, s1), dGuitar = diff(s1, s2);
    /* restauration */
    subj.arms = "bas"; subj.carried = ""; subj.camId = camId0;
    cam.x = camX0; cam.y = camY0;
    UI.requestRender(); await sleep(300);
    return JSON.stringify({ dn: +dn.toFixed(2), headFrac: +((subj.headR * 2.3) / (2 * dn * Math.tan(fov.v / 2))).toFixed(3), dArms: dArms, dGuitar: dGuitar });
  })()`));
  console.log("-- 2 : aperçu bodyMode (delta pixels) --");
  console.log("   ", JSON.stringify(p2));

  /* ── Phase 3 : inspecteur — ligne « Bras » ── */
  const p3 = parseOr(await evalJs(`(async () => {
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
      hasBras: insp.indexOf("Bras") >= 0,
      hasBas: insp.indexOf("Le long du corps") >= 0,
      hasLeves: insp.indexOf("Levés, mains devant") >= 0,
    });
  })()`));
  console.log("-- 3 : inspecteur sujet --");
  console.log("   ", JSON.stringify(p3));

  console.log("-- 3 : inspecteur sujet --");
  console.log("   ", JSON.stringify(p3));

  /* ── Phase 4 : visibilité 3D — manche / buste / avant-bras ── */
  const p4 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("pv3d").click();
    await sleep(450);
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    subj.arms = "bas";
    /* Sujet + lumières seuls : la caméra liée (u = 0) redessinerait son
       corps et son trépied par-dessus le buste. */
    const els0 = S.elements.slice();
    S.elements = els0.filter(e => e.kind === "subject" || e.kind === "light");
    UI.requestRender(); await sleep(400);
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const rect = cv.getBoundingClientRect();
    const dpr = cv.width / rect.width;
    const px = (x, y) => { const d = g.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data; return [d[0], d[1], d[2]]; };
    const w = rect.width, h = rect.height;
    const cx = w / 2, floorY = h * 0.76;
    const scaleY = (floorY - 14) / 4.6;
    const scaleX = (w / 2 - 26) / 5.5;
    const headH3 = Light.headHeightOf(subj);
    const headR3 = (subj.headR || 0.105) * scaleY;
    /* item 13 (2026-12-20) : le bras s'ancre sur bw3 = 0.78 k R et
       shY = yeux + 0.78 R — même géométrie que renderScene3D */
    const k3 = (subj.shoulders || 0.46) / (2 * (subj.headR || 0.105));
    const bw3 = 0.78 * k3 * headR3;
    const shY = floorY - headH3 * scaleY + headR3 * 0.78;
    const hipY3 = floorY - 0.46 * headH3 * scaleY;
    const armLen = hipY3 - shY + 0.10 * scaleY;
    const sx = cx + bw3 * 1.02, sy = shY + bw3 * 0.24;
    const ex = cx + bw3 * 1.20, ey = shY + armLen * 0.52;
    const wx = cx + bw3 * 1.14, wy = shY + armLen * 0.92;
    const out = {
      shW: +bw3.toFixed(1),
      torso: px(cx, shY + 20),
      sleeve: px((sx + ex) / 2, (sy + ey) / 2),
      fore: px((ex + wx) / 2, (ey + wy) / 2),
    };
    S.elements = els0;
    UI.requestRender(); await sleep(250);
    return JSON.stringify(out);
  })()`));
  console.log("-- 4 : visibilité 3D (manche / buste / avant-bras) --");
  console.log("   ", JSON.stringify(p4));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    p0.armsLen === 2 && p0.ids === "bas,leves" && p0.elArms === "bas" && p0.exported === true &&
    p1.dBasLeves > 100 && p1.dRetour > 100 &&
    p2.dArms > 60 && p2.dGuitar > 60 && p2.headFrac < 0.16 &&
    p3.type === "Sujet" && p3.hasBras && p3.hasBas && p3.hasLeves &&
    /* p4 visibilité : manche ≥ 50 plus sombre que le buste, avant-bras
       peau plus clair que la manche, deux segments distincts */
    sm(p4.torso) - sm(p4.sleeve) >= 50 &&
    sm(p4.fore) - sm(p4.sleeve) >= 15 &&
    dist(p4.sleeve, p4.fore) > 30 && dist(p4.torso, p4.sleeve) > 20 &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : bras articulés V2 + lisibilité (data, vue3D, bodyMode, carried, inspecteur, contraste)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });