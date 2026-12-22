/* probe-3d.js — cohérence visualisateur ↔ vue 3D (item 13, 2026-12-20)
   Le buste 3D reprend la géométrie de renderPreview, en unités R avec
   k = shoulders/(2×headR) : ligne des épaules à 0.78 R sous le centre
   des yeux (avant 0.5 R — tête enfoncée), bords ±0.78k R, coins ±0.39k R,
   encolure creusée. L'aperçu : demi-largeur 0.78×kW×R (défaut 1.70 R).
   Phase 0 : marqueur cv._lp3d3d — ancre épaules 0.78 R, bw3 = 0.78k R.
   Phase 1 : pixels 3D (scène réduite sujet+lumières) — crâne à
   headY−headR, menton à headY+headR, torse dès headY+0.85..1.35 R,
   demi-largeur à hipY−4 ≈ bw3 ±3.5 (l'ancien 1.15×shW = 33.5 px
   donnerait 6.5+ d'écart → discriminant).
   Phase 2 : pixels visualisateur — hwBottom ≈ 0.78×kW×R, cou/menton,
   torse juste sous le cou.
   Phase 3 : shoulders 0.52 → les DEUX vues suivent (k3 2.476, bw3,
   hwBottom preview) — cohérence inter-vues sur donnée sujet.
   Phase 4 : pose assis (sans siège, 0.45 générique) — ancre 0.78 R
   tenue, seatY = floorY − 0.45×scaleY.
   Erreurs page : Log.enable. Port 9388, profil .chrome-probe3d. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9388;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probe3d");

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

  /* ── Helpers pixels injectés (même classificateur que diag-proportions) ── */
  await evalJs(`(function () {
    window.__px = {
      cls: function (r, g, b) {
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        if (mx < 46 && mx - mn < 26) return 0;
        const sat = mx === 0 ? 0 : (mx - mn) / mx;
        if (r > g && g > b && r > 90 && sat < 0.55 && (r - b) > 30) return 1;
        if (b >= g && g >= r - 6 && b > 60 && (b - r) > 12) return 2;
        if (r < 95 && r > g && g >= b && (r - b) < 45) return 3;
        return 4;
      },
      px: function (ctx, x, y) {
        const d = ctx.getImageData(x, y, 1, 1).data;
        return window.__px.cls(d[0], d[1], d[2]);
      },
      colScan: function (cv, x) {
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        const h = cv.height;
        const img = ctx.getImageData(Math.round(x), 0, 1, h).data;
        const seg = [];
        let cur = -1, start = 0;
        for (let y = 0; y < h; y++) {
          const c = window.__px.cls(img[y * 4], img[y * 4 + 1], img[y * 4 + 2]);
          if (c !== cur) { if (cur >= 0) seg.push({ c: cur, y0: start, y1: y - 1 }); cur = c; start = y; }
        }
        seg.push({ c: cur, y0: start, y1: h - 1 });
        return seg.filter(s => s.c !== 0 && s.y1 - s.y0 >= 1);
      },
      halfW: function (cv, y, cx) {
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        const w = cv.width;
        const img = ctx.getImageData(0, Math.round(y), w, 1).data;
        for (let x = w - 1; x > Math.round(cx); x--) {
          if (window.__px.cls(img[x * 4], img[x * 4 + 1], img[x * 4 + 2]) === 2) return x - cx;
        }
        return -1;
      },
    };
    return "ok";
  })()`);

  /* ── Phase 0 : marqueur 3D (scène démo, debout) ── */
  const p0 = parseOr(await evalJs(`(async function () {
    document.getElementById("pv3d").click();
    await new Promise(r => setTimeout(r, 600));
    const cv = document.getElementById("plan");
    const m = cv._lp3d3d;
    if (!m) return JSON.stringify({ err: "marqueur absent" });
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    return JSON.stringify({
      pose: m.pose, seatY: m.seatY,
      offR: +((m.shY - m.headY) / m.headR).toFixed(3),
      k3: +m.k3.toFixed(3),
      bw3ok: Math.abs(m.bw3 - 0.78 * m.k3 * m.headR) < 0.5,
      cw3ok: Math.abs(m.cw3 - 0.39 * m.k3 * m.headR) < 0.5,
      kSubj: +((subj.shoulders || 0.46) / (2 * (subj.headR || 0.105))).toFixed(3),
      headR: +m.headR.toFixed(1), shY: +m.shY.toFixed(1), headY: +m.headY.toFixed(1), bw3: +m.bw3.toFixed(1),
    });
  })()`));
  console.log("-- 0 : marqueur buste 3D --");
  console.log("   ", JSON.stringify(p0));

  /* ── Phase 1 : pixels 3D (scène réduite sujet+lumières) ── */
  const p1 = parseOr(await evalJs(`(async function () {
    const cv = document.getElementById("plan");
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const m = cv._lp3d3d;
    const savedEls = S.elements;
    S.elements = savedEls.filter(e => e.kind === "subject" || e.kind === "light");
    UI.requestRender();
    await new Promise(r => setTimeout(r, 450));
    const m2 = cv._lp3d3d;
    const seg = window.__px.colScan(cv, m2.cx);
    const out = {};
    out.hairTop = seg.filter(s => s.c === 3).reduce((a, s) => Math.min(a, s.y0), 99999);
    out.chin = seg.filter(s => s.c === 1 && s.y1 < m2.hipY3 - 2).reduce((a, s) => Math.max(a, s.y1), -1);
    const sh = seg.find(s => s.c === 2 && s.y0 > m2.headY);
    out.shirtTop = sh ? sh.y0 : -1;
    out.hwHip = window.__px.halfW(cv, m2.hipY3 - 4, m2.cx);
    S.elements = savedEls;
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    return JSON.stringify(out);
  })()`));
  console.log("-- 1 : pixels vue 3D --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : pixels visualisateur (face, sans caméra liée) ── */
  const p2 = parseOr(await evalJs(`(async function () {
    document.getElementById("pvFace").click();
    await new Promise(r => setTimeout(r, 500));
    const cv = document.getElementById("subjectPreview");
    const mk = cv._lp3d;
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    const kW = (subj.shoulders || 0.46) / (2 * (subj.headR || 0.105));
    const seg = window.__px.colScan(cv, mk.cx);
    const out = { R: +mk.R.toFixed(1), cy: +mk.cy.toFixed(1), kW: +kW.toFixed(3) };
    out.hwBottom = window.__px.halfW(cv, cv.height - 4, mk.cx);
    out.skinBottom = seg.filter(s => s.c === 1).reduce((a, s) => Math.max(a, s.y1), -1);
    const sh = seg.find(s => s.c === 2);
    out.shirtTop = sh ? sh.y0 : -1;
    return JSON.stringify(out);
  })()`));
  console.log("-- 2 : pixels visualisateur --");
  console.log("   ", JSON.stringify(p2));

  /* ── Phase 3 : shoulders 0.52 — les deux vues suivent ── */
  const p3 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    subj.shoulders = 0.52;
    UI.requestRender();
    await new Promise(r => setTimeout(r, 300));
    /* visualisateur (mode face courant) */
    const pv = document.getElementById("subjectPreview");
    const mk = pv._lp3d;
    const kW = 0.52 / (2 * (subj.headR || 0.105));
    const hwPv = window.__px.halfW(pv, pv.height - 4, mk.cx);
    /* vue 3D */
    document.getElementById("pv3d").click();
    await new Promise(r => setTimeout(r, 500));
    const cv = document.getElementById("plan");
    const m = cv._lp3d3d;
    const savedEls = S.elements;
    S.elements = savedEls.filter(e => e.kind === "subject" || e.kind === "light");
    UI.requestRender();
    await new Promise(r => setTimeout(r, 400));
    const m2 = cv._lp3d3d;
    const hw3d = window.__px.halfW(cv, m2.hipY3 - 4, m2.cx);
    S.elements = savedEls;
    subj.shoulders = 0.46;
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    return JSON.stringify({ kW: +kW.toFixed(3), hwPv: +hwPv.toFixed(1), k3: +m2.k3.toFixed(3), bw3: +m2.bw3.toFixed(1), hw3d: +hw3d.toFixed(1) });
  })()`));
  console.log("-- 3 : shoulders 0.52 — cohérence des deux vues --");
  console.log("   ", JSON.stringify(p3));

  /* ── Phase 4 : pose assis ── */
  const p4 = parseOr(await evalJs(`(async function () {
    document.getElementById("pv3d").click();
    await new Promise(r => setTimeout(r, 400));
    const cv = document.getElementById("plan");
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const savedPose = subj.pose;
    subj.pose = "assis";
    UI.requestRender();
    await new Promise(r => setTimeout(r, 450));
    const m = cv._lp3d3d;
    const h = cv.height;
    const floorY = h * 0.76;
    const scaleY = (floorY - 14) / 4.6;
    const out = {
      pose: m.pose,
      seatYok: Math.abs(m.seatY - (floorY - 0.45 * scaleY)) < 2,
      offR: +((m.shY - m.headY) / m.headR).toFixed(3),
    };
    subj.pose = savedPose;
    UI.requestRender();
    return JSON.stringify(out);
  })()`));
  console.log("-- 4 : pose assis — ancre 0.78 R tenue --");
  console.log("   ", JSON.stringify(p4));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const kW3 = 0.52 / (2 * 0.105);
  const ok =
    !p0.err && p0.pose === "debout" && p0.seatY === null &&
    Math.abs(p0.offR - 0.78) <= 0.02 &&
    p0.bw3ok === true && p0.cw3ok === true &&
    Math.abs(p0.k3 - p0.kSubj) < 0.01 &&
    /* p1 : crâne / menton / encolure / largeur */
    Math.abs(p1.hairTop - (p0.headY - p0.headR)) <= 3 &&
    Math.abs(p1.chin - (p0.headY + p0.headR)) <= 3 &&
    (p1.shirtTop - p0.headY) / p0.headR >= 0.85 && (p1.shirtTop - p0.headY) / p0.headR <= 1.35 &&
    Math.abs(p1.hwHip - p0.bw3) <= 3.5 &&
    /* p2 : visualisateur */
    Math.abs(p2.hwBottom - 0.78 * p2.kW * p2.R) <= 3 &&
    (p2.skinBottom - p2.cy) / p2.R >= 0.9 && (p2.skinBottom - p2.cy) / p2.R <= 1.3 &&
    p2.shirtTop >= p2.skinBottom &&
    /* p3 : cohérence shoulders */
    Math.abs(p3.kW - kW3) < 0.01 && Math.abs(p3.k3 - kW3) < 0.01 &&
    Math.abs(p3.hwPv - 0.78 * kW3 * p2.R) <= 3.5 &&
    Math.abs(p3.hw3d - 0.78 * kW3 * p0.headR) <= 3.5 &&
    /* p4 : assis */
    p4.pose === "assis" && p4.seatYok === true && Math.abs(p4.offR - 0.78) <= 0.02 &&
    pageErrors.length === 0;
  console.log(ok
    ? "== OK : cohérence visualisateur ↔ vue 3D — buste en unités R (0.78 R épaules, 0.78k R torse), pixels et shoulders confirmés"
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });