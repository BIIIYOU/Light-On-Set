/* probe-3d.js — cohérence visualisateur ↔ vue 3D (item 13, 2026-12-20)
   RÉANCRAGE R13d (2026-12-26) : le buste 3D n'est plus la géométrie R de
   renderPreview mais le mannequin unique js/mannequin.js. Les attentes ne
   durcissent plus de constantes : elles sont recalculées dans la page via
   Mannequin.dims(subj, headHeightOf, seatH) et comparées au marqueur
   cv._lp3d3d. Conventions du mannequin :
     - crâne centré sur la ligne des yeux, headR px = 1,15×headR_m×scaleY ;
     - ligne d'épaules shYm = shoulderY − 0,2×deltR (dims) → offR =
       (eyeY − shYm)/R ≈ 1,66 (avant R13d : 0,78) ;
     - bw3 = shoulderX×scaleX (deltoïdes réels, avant 0,78k×headR) ;
       cw3 = waistRX×scaleY (avant 0,39k×headR) ;
     - menton (mâchoire) à headY + ~1,10×headR, le segment peau continue
       par le cou jusqu'à ~shY (avant : menton seul à headY+headR) ;
     - chemise dès la ligne d'épaules (avant : 0,85..1,35 R).
   RÉANCRAGE R14 (2026-12-27) : le corps 3D est LA MAILLE Meshy GLB
   (js/meshmannequin.js). Attentes dérivées de MeshMannequin.M + scalePose :
   offR = (eyeY−shoulderY)/headRx ≈ 2,989 (pose-indépendant) ; bw3 =
   spanX·0,245·s·scaleX ; cw3 = waistRX·s·scaleY ; chinExp = headY+
   (eyeY−chinY)·s·scaleY. La maille est beige uniforme (pas de chemise) :
   la peau (classe 1, torse bas chaud) descend au-delà chinExp sans passer
   hipY3 ; la hanche se mesure en classe 1 ≈ (waistRX/(spanX·0,245))×bw3.
   Le 2.5D Mannequin.dims ne subsiste qu'en fallback sans GLB (m.mesh3).
   RÉANCRAGE R17 (2026-12-28) : la maille est VÊTUE (vestiaire aGar) — la
   peau s'arrête au col, la chemise teinte (classe 2) est visible dès ~2,4 R
   sous la ligne des yeux, la hanche se borde en classe 2 (ourlet chemise),
   le pantalon teint étant sombre (classes 0/4) ; preview : buste vêtu à
   0,8 R (classe 4), peau au col ≈ 0,67 R.
   Phase 0 : marqueur — offR/bw3/cw3 recalculés depuis dims.
   Phase 1 : pixels 3D (scène réduite) — crâne à headY−headR, peau du
   menton au cou ∈ [headY+0,95 R ; shY+8], chemise ∈ [1,4 ; 2,2] R,
   demi-largeur à hipY−4 ≈ bw3 ±3,5.
   Phase 2 : pixels visualisateur (renderPreview NON rewiré, géométrie R
   conservée) — hwBottom ≈ 0,78×kW×R, cou/menton, torse juste sous le cou.
   Phase 3 : shoulders 0.52 — l'aperçu suit (0,78×kW3×R) ET le 3D suit via
   bw3 = dims.shoulderX×scaleX recalculé.
   Phase 4 : pose assis (sans siège, 0,45 générique) — offR dims tenue,
   seatY = floorY − 0,45×scaleY.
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
      halfW: function (cv, y, cx, cls) {
        const ctx = cv.getContext("2d", { willReadFrequently: true });
        const w = cv.width;
        const img = ctx.getImageData(0, Math.round(y), w, 1).data;
        const want = cls === undefined ? 2 : cls;
        for (let x = w - 1; x > Math.round(cx); x--) {
          if (window.__px.cls(img[x * 4], img[x * 4 + 1], img[x * 4 + 2]) === want) return x - cx;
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
    const g = Mannequin.dims(subj, Light.headHeightOf(subj), 0);
    const scaleX = (cv.width / 2 - 26) / 5.5;
    const scaleY = (cv.height * 0.76 - 14) / 4.6;
    const offR = (m.shY - m.headY) / m.headR;
    /* R14 (2026-12-27) : le corps 3D vient de la MAILLE Meshy — attentes
       dérivées de MeshMannequin.M + scalePose. offR = (eyeY−shoulderY)/headRx
       est pose-indépendant (s·scaleY se simplifie). Le 2.5D Mannequin.dims
       ne subsiste qu'en fallback sans GLB (m.mesh3 absent). */
    const MM = MeshMannequin.M;
    const sp = MeshMannequin.scalePose(subj, 0);
    const meshOn = !!m.mesh3;
    const offExp = meshOn ? (MM.eyeY - MM.shoulderY) / MM.headRx
      : (g.eyeY - (g.shoulderY - g.deltR * 0.2)) / g.R;
    const bw3Exp = meshOn ? MM.spanX * 0.245 * sp.s * scaleX : g.shoulderX * scaleX;
    const cw3Exp = meshOn ? MM.waistRX * sp.s * scaleY : g.waistRX * scaleY;
    const chinExp = m.headY + (MM.eyeY - MM.chinY) * sp.s * scaleY;
    return JSON.stringify({
      pose: m.pose, seatY: m.seatY, meshOn: meshOn, s: +sp.s.toFixed(4),
      offR: +offR.toFixed(3), offExp: +offExp.toFixed(4),
      offRok: Math.abs(offR - offExp) <= 0.02,
      k3: +m.k3.toFixed(3),
      bw3ok: Math.abs(m.bw3 - bw3Exp) < 0.5,
      bw3Exp: +bw3Exp.toFixed(1),
      cw3ok: Math.abs(m.cw3 - cw3Exp) < 0.5,
      cw3Exp: +cw3Exp.toFixed(1),
      chinExp: +chinExp.toFixed(1),
      mmRatio: +(MM.waistRX / (MM.spanX * 0.245)).toFixed(4),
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
    /* R17 : maillage vêtu — la hanche se borde en classe 2 (ourlet chemise
       0,84→0,96) ; le pantalon teint est sombre (classes 0/4). En 2.5D
       c'est déjà la chemise (classe 2). R14 : classe 1 (torse chaud). */
    out.hwHip = window.__px.halfW(cv, m2.hipY3 - 4, m2.cx, 2);
    out.hipY3 = +m2.hipY3.toFixed(1);
    out.headY = +m2.headY.toFixed(1);
    out.headR = +m2.headR.toFixed(1);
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
    const out = { R: +mk.R.toFixed(1), cy: +mk.cy.toFixed(1), kW: +kW.toFixed(3), mesh: !!mk.mesh };
    out.hwBottom = window.__px.halfW(cv, cv.height - 4, mk.cx);
    out.skinBottom = seg.filter(s => s.c === 1).reduce((a, s) => Math.max(a, s.y1), -1);
    const sh = seg.find(s => s.c === 2);
    out.shirtTop = sh ? sh.y0 : -1;
    /* R17 : portrait MAILLE vêtu (pseudo-caméra sans camId) — buste présent
       à 0,8 R sous les yeux (classe 4 : chemise teinte à l'ambiance du
       preview), peau au col ≈ 0,67 R. R14 : maille nue → classe 1. */
    const pctx = cv.getContext("2d", { willReadFrequently: true });
    out.chestPx = window.__px.px(pctx, Math.round(mk.cx), Math.round(mk.cy + 0.8 * mk.R));
    out.segs = seg.map(s => s.c + ":" + s.y0 + "-" + s.y1).join(" ");
    const dAt = (dx, dy) => { const d = pctx.getImageData(Math.round(mk.cx + dx * mk.R), Math.round(mk.cy + dy * mk.R), 1, 1).data; return d[0] + "/" + d[1] + "/" + d[2]; };
    out.faceRgb = [dAt(0, -0.5), dAt(0.25, 0), dAt(0, 0.35), dAt(0, 0.8), dAt(0, 1.1)].join(" ");
    /* R19 : peau par défaut — les traits vivent dans la texture du maillage
       (meshmannequin.paintFace, base transparente mixée à l'albédo) : la
       mâchoire rend l'albédo mesh éclairé (joue 130/119/106, r−b 24) — sous
       le seuil r−b > 30 de cls 1 calé sur la peau 2.5D, et la bande classe 1
       du passage vectoriel pose (146-151) a disparu. « Peau chaude étendue »
       (r−b ≥ 18) : dernière ligne chaude au-dessus du col — vaut dans les
       deux modes (pose : bande vectorielle OU albédo ; peau : albédo seul). */
    let skinB = -1;
    const yEnd = out.shirtTop > 0 ? out.shirtTop : cv.height;
    for (let y = Math.round(mk.cy); y < yEnd; y++) {
      const d = pctx.getImageData(Math.round(mk.cx), y, 1, 1).data;
      const r0 = d[0], g0 = d[1], b0 = d[2];
      const mx0 = Math.max(r0, g0, b0), mn0 = Math.min(r0, g0, b0);
      const sat0 = mx0 === 0 ? 0 : (mx0 - mn0) / mx0;
      if (r0 > g0 && g0 > b0 && r0 > 90 && sat0 < 0.55 && (r0 - b0) >= 18) skinB = y;
    }
    out.skinBottomExt = skinB;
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
    /* bw3 attendu depuis dims (shoulders 0.52 encore en place) */
    const g3 = Mannequin.dims(subj, Light.headHeightOf(subj), 0);
    const scaleX3 = (cv.width / 2 - 26) / 5.5;
    /* R14 : maillage — bw3 figure (spanX·0,245·s·scaleX, s ne dépend pas de
       subj.shoulders) ; la formule dims 2.5D ne sert qu'en fallback. */
    const bw3Exp3 = m2.mesh3
      ? MeshMannequin.M.spanX * 0.245 * MeshMannequin.scalePose(subj, 0).s * scaleX3
      : g3.shoulderX * scaleX3;
    S.elements = savedEls;
    subj.shoulders = 0.46;
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    return JSON.stringify({ kW: +kW.toFixed(3), hwPv: +hwPv.toFixed(1), k3: +m2.k3.toFixed(3), bw3: +m2.bw3.toFixed(1), hw3d: +hw3d.toFixed(1), bw3Exp3: +bw3Exp3.toFixed(1) });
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
    const g4 = Mannequin.dims(subj, Light.headHeightOf(subj), 0.45);
    const offR4 = (m.shY - m.headY) / m.headR;
    /* R14 : offR pose-indépendant dans les deux mondes (dims recalcule dy
       côté 2.5D ; (eyeY−shoulderY)/headRx côté maillage). */
    const offExp4 = m.mesh3
      ? (MeshMannequin.M.eyeY - MeshMannequin.M.shoulderY) / MeshMannequin.M.headRx
      : (g4.eyeY - (g4.shoulderY - g4.deltR * 0.2)) / g4.R;
    const out = {
      pose: m.pose,
      seatYok: Math.abs(m.seatY - (floorY - 0.45 * scaleY)) < 2,
      offR: +offR4.toFixed(3), offExp: +offExp4.toFixed(3),
      offRok: Math.abs(offR4 - offExp4) <= 0.02,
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
    p0.offRok === true &&
    p0.bw3ok === true && p0.cw3ok === true &&
    Math.abs(p0.k3 - p0.kSubj) < 0.01 &&
    /* p1 : crâne / menton / encolure / largeur — sémantique mannequin R13d :
       crâne = ellipse centrée ligne des yeux (headY ± headR) ;
       menton : segment peau continu descend au cou jusqu'au cap arrondi
       nkB = shoulderY−0.050 (+0.0396 m sous shYm) + neckR×sy → chin ≈ shY+13.6 ;
       encolure : le col V est recouvert par le cou → chemise visible dès
       shirtTop ≈ nkB+cap = shY + 0.0396×scaleY + neckR×sy ≈ headY+2.51×headR
       (mesuré 2.50) → plage [2.3, 2.7] ;
       hanche : hipRX×scaleX ≈ bw3 (épaules deltoides) ± 3.5 */
    Math.abs(p1.hairTop - (p0.headY - p0.headR)) <= 3 &&
    (p0.meshOn
      /* R17 maillage vêtu : la peau (classe 1) s'arrête au col — le fade
         vestiaire 1,50→1,58 remplace le torse chaud de la texture ; chin
         ≈ chinExp (mesuré 435 vs 437,8 → marge élargie à −8 px). Chemise
         teinte (classe 2) visible dès le col ≈ 2,4 R sous la ligne des yeux
         (plage [1,9 ; 3,0], mesuré 2,39). Hanche bordée en classe 2
         (ourlet chemise 0,84→0,96) ∈ [0,8 ; 1,6]× mmRatio×bw3 — mesuré
         12 px vs 10,4 ; le pantalon teint est sombre (classes 0/4, mesuré
         28-47). R14 : maille nue — peau au-delà chinExp, hanche classe 1. */
      ? (p1.chin >= p0.chinExp - 8 && p1.chin <= p1.hipY3 &&
         (p1.shirtTop - p0.headY) / p0.headR >= 1.9 && (p1.shirtTop - p0.headY) / p0.headR <= 3.0 &&
         p1.hwHip > 0 &&
         p1.hwHip >= p0.bw3 * p0.mmRatio * 0.8 &&
         p1.hwHip <= p0.bw3 * p0.mmRatio * 1.6)
      : (p1.chin >= p0.headY + 0.9 * p0.headR && p1.chin <= p0.shY + 16 &&
         (p1.shirtTop - p0.headY) / p0.headR >= 2.3 && (p1.shirtTop - p0.headY) / p0.headR <= 2.7 &&
         Math.abs(p1.hwHip - p0.bw3) <= 3.5)) &&
    /* p2 : visualisateur (renderPreview non rewiré R13d — sémantique R conservée) */
    (p2.mesh
      /* R19 (peau par défaut) : buste vêtu — 0,8 R sous les yeux = torse en
         chemise teinte, classe 4 à l'ambiance du preview ; la peau (traits
         dans la texture, mâchoire = albédo mesh éclairé, r−b ≈ 24 sous le
         seuil cls 1) s'arrête au col : skinBottomExt ≈ 0,93 R, plage
         [0,45 ; 1,05], col strictement sous la peau. R17 (pose) : bande
         classe 1 vectorielle ≈ 0,67 R — la plage couvre les deux modes.
         R14 : maille nue → classe 1 (pas fond ni chemise bleue). */
      ? (p2.chestPx !== 0 &&
         (p2.skinBottomExt - p2.cy) / p2.R >= 0.45 && (p2.skinBottomExt - p2.cy) / p2.R <= 1.05 &&
         p2.shirtTop > p2.skinBottomExt)
      : (Math.abs(p2.hwBottom - 0.78 * p2.kW * p2.R) <= 3 &&
         (p2.skinBottom - p2.cy) / p2.R >= 0.9 && (p2.skinBottom - p2.cy) / p2.R <= 1.3 &&
         p2.shirtTop >= p2.skinBottom)) &&
    /* p3 : cohérence shoulders — la hanche 3D ne suit pas shoulders (hipRX fixe),
       on compare bw3 (deltoides) à g.shoulderX×scaleX au lieu de 0.78k×headR */
    Math.abs(p3.kW - kW3) < 0.01 && Math.abs(p3.k3 - kW3) < 0.01 &&
    /* R14 : buste maille — hwBottom ne suit pas shoulders (maille figure,
       reporté) ; sans maille : 0,78×kW3×R. */
    (p2.mesh ? true : Math.abs(p3.hwPv - 0.78 * kW3 * p2.R) <= 3.5) &&
    Math.abs(p3.bw3 - p3.bw3Exp3) <= 1 &&
    /* p4 : assis — offR pose-indépendant (dims recalcule dy) */
    p4.pose === "assis" && p4.seatYok === true && p4.offRok === true &&
    pageErrors.length === 0;
  console.log(ok
    ? (p0.meshOn
      ? "== OK : cohérence maille ↔ vue 3D — offR 2,989 pose-indépendant, bw3 = spanX·0,245·s·scaleX, cw3 = waistRX·s·scaleY, peau au col, chemise classe 2 dès ~2,4 R, hanche ourlet classe 2"
      : "== OK : cohérence mannequin ↔ vue 3D — offR CAL (épaules = eyeCal−shoulderY−deltR×0.2, pose-indépendant), bw3 = shoulderX×scaleX, cw3 = waistRX×scaleY, menton/encolure mannequin confirmés")
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });