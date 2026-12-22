/* probe-jambes.js — V3 jambes du sujet (2026-12-20)
   Phase 0 (node/vm) : tabouret de bar seatH 0,75 ; défauts sujet debout.
   Phase 1 (CDP)     : vue 3D debout — deux jambes + entre-jambe + torse
                       + chaussure, échantillonnés au pixel (#plan).
   Phase 2 (CDP)     : vue 3D assis chaise générique 0,45 — cuisse, tibia,
                       entre-jambes, chaussure.
   Phase 3 (CDP)     : vue 3D assis tabouret de bar 0,75 — pieds sur le
                       repose-pieds (0,30 m).
   Phase 4 (CDP)     : aperçu bodyMode — jambes debout + jambes pliées
                       assis, delta debout↔assis (#subjectPreview, scène
                       dépouillée du mobilier pour éviter les billboards).
   Erreurs page : Log.enable (level error).
   Port 9381, profil .chrome-probejambes. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9381;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probejambes");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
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
  const bar = D.furnById["stool-haut"];
  return {
    barSeatH: bar ? bar.seatH : null,
    pose0: el.pose, seat0: el.seat,
    height: el.height, shoulders: el.shoulders, headR: el.headR,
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

  /* ── Phase 1 : vue 3D debout — jambes / entre-jambe / torse / chaussure ── */
  const p1 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("pv3d").click();
    await sleep(500);
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    /* Originals gardés pour la restauration de p4 (avant tout changement). */
    if (!window.__pjEls) window.__pjEls = S.elements.slice();
    if (window.__pjG === undefined) window.__pjG = subj.guides;
    subj.pose = "debout"; subj.seat = ""; subj.guides = false;
    /* Sujet + lumières seuls : la caméra liée (v > 0, u = 0) redessine son
       corps #23262d et son trépied #4a515e par-dessus buste et jambes. */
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
    const shW = (subj.shoulders || 0.46) / 2 * scaleX;
    const headH3 = Light.headHeightOf(subj);
    const hipY3 = floorY - 0.46 * headH3 * scaleY;
    const legX = 0.42 * shW;
    const shY = floorY - headH3 * scaleY + (subj.headR || 0.105) * scaleY * 0.5;
    return JSON.stringify({
      headH3: +headH3.toFixed(3), hipY3: Math.round(hipY3),
      gap: px(cx, hipY3 + 25),
      legL: px(cx - legX, hipY3 + 25), legR: px(cx + legX, hipY3 + 25),
      shoeL: px(cx - legX, floorY - 0.025 * scaleY),
      torso: px(cx, shY + 20),
    });
  })()`));
  /* Restauration de la scène complète (p2/p3 se filtres à leur tour). */
  await evalJs(`(function () { const S = UI.scene; S.elements = window.__pjEls; UI.requestRender(); return "ok"; })()`);
  console.log("-- 1 : vue 3D debout --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : vue 3D assis chaise générique (0,45) ── */
  const p2 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    subj.pose = "assis"; subj.seat = "";
    /* Même dépouillement que p1 : caméra liée et mobilier écartés. */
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
    const shW = (subj.shoulders || 0.46) / 2 * scaleX;
    const headH3 = Light.headHeightOf(subj);
    const legX = 0.42 * shW;
    const seatY = floorY - 0.45 * scaleY;
    const shY = floorY - headH3 * scaleY + (subj.headR || 0.105) * scaleY * 0.5;
    const yShin = (seatY + floorY) / 2;
    /* Entre-jambes : sous l'anneau 1 m (dont le sommet suit 0,22·scaleX —
       la largeur du canvas — alors que yShin suit 0,225·scaleY — la hauteur)
       et sous la traverse de chaise (floorY − 0,14·scaleY), sinon l'échantillon
       tombe sur un bord 1-px et le verdict dépend de la largeur du canvas. */
    const yGap = yShin + 16;
    return JSON.stringify({
      headH3: +headH3.toFixed(3), seatY: Math.round(seatY),
      geom: { w: Math.round(w), h: Math.round(h), dpr: +dpr.toFixed(2),
              ringTop: +(floorY - 0.22 * scaleX).toFixed(1), yGap: Math.round(yGap) },
      thigh: px(cx + legX, seatY - 0.02 * scaleY),
      shin: px(cx + legX, yShin),
      gap: px(cx - legX * 0.35, yGap),
      shoe: px(cx + legX, floorY - 0.025 * scaleY),
      torso: px(cx, shY + 20),
    });
  })()`));
  await evalJs(`(function () { const S = UI.scene; S.elements = window.__pjEls; UI.requestRender(); return "ok"; })()`);
  console.log("-- 2 : vue 3D assis (chaise 0,45) --");
  console.log("   ", JSON.stringify(p2));

  /* ── Phase 3 : vue 3D assis tabouret de bar (0,75) — pieds au repose-pieds ── */
  const p3 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    subj.seat = "stool-haut";
    /* Même dépouillement que p1/p2. */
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
    const shW = (subj.shoulders || 0.46) / 2 * scaleX;
    const legX = 0.42 * shW;
    const seatY = floorY - 0.75 * scaleY;
    const footY = floorY - 0.30 * scaleY;
    const yShin = (seatY + footY) / 2;
    return JSON.stringify({
      seatY: Math.round(seatY), footY: Math.round(footY),
      shin: px(cx + legX, yShin),
      gap: px(cx - legX * 0.45, yShin),
      shoe: px(cx + legX, footY - 0.025 * scaleY),
    });
  })()`));
  await evalJs(`(function () { const S = UI.scene; S.elements = window.__pjEls; UI.requestRender(); return "ok"; })()`);
  console.log("-- 3 : vue 3D assis (bar 0,75) --");
  console.log("   ", JSON.stringify(p3));

  /* ── Phase 4 : aperçu bodyMode — debout + assis (scène dépouillée) ── */
  const p4 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("pvFace").click();
    await sleep(400);
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cam = S.elements.find(e => e.kind === "camera");
    if (!subj || !cam) return JSON.stringify({ err: "sujet ou caméra manquant" });
    const camX0 = cam.x, camY0 = cam.y, camId0 = subj.camId || "";
    subj.camId = cam.id;
    const fov = Light.fovOf(cam);
    const dn = ((subj.headR || 0.105) * 2.3 / 0.145) / (2 * Math.tan(fov.v / 2));
    const dx = cam.x - subj.x, dy = cam.y - subj.y;
    const d0 = Math.hypot(dx, dy) || 1;
    cam.x = +(subj.x + dx / d0 * dn).toFixed(2);
    cam.y = +(subj.y + dy / d0 * dn).toFixed(2);
    const els0 = S.elements.slice();
    S.elements = els0.filter(e => e.kind === "subject" || e.kind === "camera" || e.kind === "light");
    const pv = document.getElementById("subjectPreview");
    const g = pv.getContext("2d", { willReadFrequently: true });
    const rect = pv.getBoundingClientRect();
    const dpr = pv.width / rect.width;
    const px = (x, y) => { const d = g.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data; return [d[0], d[1], d[2]]; };
    const snap = () => g.getImageData(0, 0, pv.width, pv.height).data;
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 16) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const w = rect.width, h = rect.height;
    const cx = w / 2;
    const av = (DATA.ASPECT_V && DATA.ASPECT_V[cam.aspect]) || 16 / 9;
    let fw = w * 0.94, fh = fw / av;
    if (fh > h * 0.94) { fh = h * 0.94; fw = fh * av; }
    const fry = (h - fh) / 2;
    const visH = 2 * dn * Math.tan(fov.v / 2);
    const feetY = fry + fh * 0.95;
    const clamp2 = (v, a, b) => Math.max(a, Math.min(b, v));
    const heightB = subj.height || 1.72;
    /* debout */
    subj.pose = "debout"; subj.seat = "";
    UI.requestRender(); await sleep(450);
    const bodyH = fh * clamp2(heightB / visH, 0.06, 0.92);
    const sB = bodyH / heightB;
    const hipY = feetY - 0.48 * bodyH;
    const shW2 = 0.20 * sB;
    const yMid = (hipY + feetY) / 2;
    const headR2 = Math.max(2.2, 0.124 * sB);
    const cyB = feetY - bodyH + headR2 * 1.12;
    const shYb = cyB + headR2 * 0.9;
    const legB = px(cx - 0.45 * shW2, yMid);
    const gapB = px(cx, yMid);
    const torsoB = px(cx, (shYb + hipY) / 2);
    const s0 = snap();
    /* assis (chaise générique 0,45) */
    subj.pose = "assis"; subj.seat = "";
    UI.requestRender(); await sleep(450);
    const seatFB = 0.45;
    const spanB = seatFB + heightB - 1.03 + (subj.headR || 0.105) * 1.6;
    const bodyH2 = fh * clamp2(spanB / visH, 0.06, 0.92);
    const sB2 = bodyH2 / spanB;
    const hipY2 = feetY - seatFB * sB2;
    const shW22 = 0.20 * sB2;
    const yShin = (hipY2 + feetY) / 2;
    const thighB = px(cx + 0.52 * shW22, hipY2 + 0.005 * sB2);
    const shinB = px(cx + 0.52 * shW22, yShin);
    const shoeB = px(cx + 0.52 * shW22, feetY - 0.025 * sB2);
    const gapB2 = px(cx, yShin);
    const s1 = snap();
    const dBA = diff(s0, s1);
    /* restauration */
    subj.pose = "debout"; subj.seat = ""; subj.camId = camId0;
    subj.guides = window.__pjG !== undefined ? window.__pjG : true;
    delete window.__pjEls; delete window.__pjG;
    cam.x = camX0; cam.y = camY0;
    S.elements = els0;
    if (S.settings) { S.settings.beams = true; S.settings.labels = true; }
    UI.requestRender(); await sleep(300);
    return JSON.stringify({
      dn: +dn.toFixed(2), headFrac: +((subj.headR * 2.3) / visH).toFixed(3),
      sB: +sB.toFixed(1), legB: legB, gapB: gapB, torsoB: torsoB,
      thighB: thighB, shinB: shinB, shoeB: shoeB, gapB2: gapB2, dBA: dBA,
    });
  })()`));
  console.log("-- 4 : aperçu bodyMode (debout + assis) --");
  console.log("   ", JSON.stringify(p4));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    p0.barSeatH === 0.75 && p0.pose0 === "debout" && p0.seat0 === "" &&
    /* p1 debout 3D : deux jambes symétriques, entre-jambe ≠ pantalon ≠ chemise,
       torse ≠ jambes, chaussure plus sombre que la jambe */
    dist(p1.legL, p1.legR) <= 25 &&
    dist(p1.gap, p1.legL) > 45 && dist(p1.gap, p1.torso) > 45 &&
    dist(p1.torso, p1.legL) > 45 &&
    sm(p1.legL) - sm(p1.shoeL) > 20 &&
    /* p2 assis chaise : cuisse ≈ tibia, entre-jambes ≠ pantalon, chaussure sombre */
    dist(p2.thigh, p2.shin) <= 25 &&
    dist(p2.gap, p2.shin) > 45 && dist(p2.gap, p2.torso) > 45 &&
    sm(p2.shin) - sm(p2.shoe) > 20 &&
    /* p3 bar : tibia au repose-pieds, entre-jambes ≠ pantalon, chaussure sombre */
    dist(p3.shin, p3.gap) > 40 &&
    sm(p3.shin) - sm(p3.shoe) > 20 &&
    p3.footY > p2.seatY - 40 &&
    /* p4 bodyMode : jambes debout + pliées assis + delta > 60. Le fond de
       l'aperçu est un gris neutre proche du pantalon en luminance — le
       discriminant est la teinte bleue du pantalon (b − r ≥ 8 ; fond ≈ 0). */
    p4.headFrac < 0.16 &&
    p4.legB[2] - p4.legB[0] >= 8 && dist(p4.legB, p4.gapB) > 12 &&
    dist(p4.torsoB, p4.legB) > 30 &&
    dist(p4.thighB, p4.shinB) <= 25 &&
    p4.shinB[2] - p4.shinB[0] >= 8 && dist(p4.gapB2, p4.shinB) > 8 &&
    sm(p4.shinB) - sm(p4.shoeB) > 18 &&
    p4.dBA > 60 &&
    pageErrors.length === 0;
  console.log(ok
    ? "== OK : jambes V3 (3D debout, 3D assis chaise + bar, bodyMode debout/assis)"
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}

main().catch(e => { console.error(e); process.exit(1); });