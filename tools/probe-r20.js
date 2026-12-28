/* probe-r20.js — sonde de reproduction R20 (2026-12-28)
   Reproduit les erreurs signalées par l'utilisateur et tranche H12/H13/H14 :
     P0  état : settings.angles, faceMode du sujet, cables, palette (6 onglets)
     P1  erreur 1 (« la prise reliée au sujet ») : push outlet-16 loin du
         sujet → diff avant/après + BOUNDING BOX du diff + échantillons le
         long du segment prise↔sujet (H12 : bbox spanne les deux = ligne
         drawDistanceLines) ; clic prise → snapC (ambre plein + label)
     P2  erreur 2 (chaîne outlet→multiprise→lumière) : éléments + 2 câbles
         explicites → DATA.circuits (feed strip←outlet, assign lumière via
         stinger) + DATA.cordPlan (rallonges/feeds) + inspecteur strip +
         texte modale Matériel
     P3  câble tracé en MODE CÂBLE par drag synthétique strip→lumière
         (détection from/to par snapElAt ≤ 0,8 m + circuits par extrémité)
     P4  erreur 3 (contour noir du visage) : renderPreview offscreen 960×600
         → tools/_r20-face.png + profil annulaire (luminance par rayon) +
         carte ASCII — anneau sombre ≈ 1,0-1,4 R = contour headPath (H13)
   Port 9432, profil .chrome-r20p (neuf à chaque run), file:///index.html.
   Usage : node tools/probe-r20.js   (~75 s) */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9432;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r20p");
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  const ch = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + PROFILE,
    "--window-size=1400,900",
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
          if (m.method === "Runtime.exceptionThrown") {
            const d = m.params.exceptionDetails;
            pageErrors.push((d.exception && d.exception.description) || d.text || "?");
          }
        });
        await new Promise(r => ws.addEventListener("open", r));
      }
    } catch (e) { /* pas encore prêt */ }
  }
  if (!ws) { console.log("CHROME-INTROUVABLE"); ch.kill(); process.exit(1); }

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
  const js = async expr => {
    const raw = await evalJs(expr);
    if (typeof raw !== "string") return { __raw: raw };
    if (raw.startsWith("EVAL-ERROR")) return { __err: raw.slice(0, 400) };
    try { return JSON.parse(raw); } catch (e) { return { __val: raw }; }
  };

  await send("Runtime.enable");
  await sleep(3600);   /* boot + GLB maille */

  /* ══ P0 — état ══ */
  let o = await js(`(function(){
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    return JSON.stringify({
      angles: S.settings.angles,
      faceModeField: subj ? ("faceMode" in subj ? String(subj.faceMode) : "absent") : "pas-de-sujet",
      subj: subj ? { x: subj.x, y: subj.y, name: subj.name } : null,
      cables: (S.cables || []).length,
      els: S.elements.map(e => e.kind + ":" + (e.defId || "?")),
      palTabs: DATA.PALETTE.map(p => p.tab + "=" + p.items.length),
      palSujets: DATA.PALETTE[0].items.map(i => i.name),
      palElec: DATA.PALETTE[3].items.map(i => i.defId),
      room: S.room ? { keys: Object.keys(S.room), w: S.room.w, h: S.room.h, width: S.room.width, height: S.room.height } : null,
      lights: DATA.PALETTE[2].items.slice(0, 8).map(i => i.name),
    });
  })()`);
  console.log("── P0 état ──");
  console.log("  angles", o.angles, "· faceMode", o.faceModeField, "· cables", o.cables);
  console.log("  sujet", JSON.stringify(o.subj), "· room", JSON.stringify(o.room));
  console.log("  els", (o.els || []).join(" "));
  console.log("  onglets", (o.palTabs || []).join(" "));
  console.log("  Sujets:", (o.palSujets || []).join(" | "));
  console.log("  Élec:", (o.palElec || []).join(" "));
  if (o.__err) console.log("  ERR", o.__err);
  const C0 = o;   /* probe-r20 : captures pour les checks C1-C11 */

  /* ══ P1 — erreur 1 : ligne prise↔sujet ══ */
  o = await js(`(async function(){
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const v = UI.view;
    const k = cv.width / cv.getBoundingClientRect().width;
    const w2s = (wx, wy) => [ (wx * v.scale + v.ox) * k, (wy * v.scale + v.oy) * k ];
    const snap = () => g.getImageData(0, 0, cv.width, cv.height).data;
    /* position de la prise : 3,5 m à droite et 3 m sous le sujet, dans la pièce */
    const rw = (S.room && (S.room.w || S.room.width)) || 10;
    const rh = (S.room && (S.room.h || S.room.height)) || 8;
    const px = Math.min(Math.max(subj.x + 3.5, 1), rw - 1);
    const py = Math.min(Math.max(subj.y + 3.0, 1), rh - 1);
    const a = snap();
    const out = DATA.makeElement("gear", "outlet-16", px, py);
    S.elements.push(out);
    UI.requestRender();
    await sleep(500);
    const b = snap();
    /* diff a→b : total, bounding box, échantillons le long du segment */
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i+1] - b[i+1]) + Math.abs(a[i+2] - b[i+2]) > 24) {
        n++;
        const qx = (i / 4) % cv.width, qy = Math.floor((i / 4) / cv.width);
        if (qx < x0) x0 = qx; if (qx > x1) x1 = qx;
        if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
      }
    }
    const [oxp, oyp] = w2s(px, py);
    const [sx, sy] = w2s(subj.x, subj.y);
    let onLine = 0, lineN = 0;
    for (let t = 0.15; t <= 0.851; t += 0.02) {
      const qx = Math.round(oxp + (sx - oxp) * t), qy = Math.round(oyp + (sy - oyp) * t);
      if (qx < 0 || qy < 0 || qx >= cv.width || qy >= cv.height) continue;
      lineN++;
      const i4 = (qy * cv.width + qx) * 4;
      if (Math.abs(a[i4] - b[i4]) + Math.abs(a[i4+1] - b[i4+1]) + Math.abs(a[i4+2] - b[i4+2]) > 12) onLine++;
    }
    const seg = Math.hypot(sx - oxp, sy - oyp);
    const bboxSpan = (x1 >= 0) ? Math.hypot(x1 - x0, y1 - y0) / seg : 0;
    /* clic sur la prise → sélection (ambre plein + label angle) */
    const rect = cv.getBoundingClientRect();
    for (const t2 of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t2, {
        clientX: rect.left + (px * v.scale + v.ox), clientY: rect.top + (py * v.scale + v.oy),
        bubbles: true, cancelable: true, button: 0, buttons: t2 === "pointerdown" ? 1 : 0,
        pointerId: 3, pointerType: "mouse", isPrimary: true }));
    }
    await sleep(450);
    const c = snap();
    let selDiff = 0;
    for (let i = 0; i < b.length; i += 4) {
      if (Math.abs(b[i] - c[i]) + Math.abs(b[i+1] - c[i+1]) + Math.abs(b[i+2] - c[i+2]) > 24) selDiff++;
    }
    const sel = S.elements.find(e => e.id === UI.scene.elements[UI.scene.elements.length - 1].id);
    return JSON.stringify({
      outletPos: [+px.toFixed(2), +py.toFixed(2)],
      outletId: out.id,
      diff: n, bbox: x1 >= 0 ? [x0, y0, x1, y1] : null,
      outletScreen: [Math.round(oxp), Math.round(oyp)], subjScreen: [Math.round(sx), Math.round(sy)],
      seg: Math.round(seg), bboxSpan: +bboxSpan.toFixed(2),
      onLine: onLine + "/" + lineN,
      selDiff,
      selId: (function(){ /* la prise est-elle sélectionnée ? */
        return out.id; })(),
    });
  })()`);
  console.log("── P1 erreur 1 (ligne prise↔sujet) ──");
  console.log("  prise", JSON.stringify(o.outletPos), "· diff", o.diff, "px · bbox", JSON.stringify(o.bbox));
  console.log("  écran prise", JSON.stringify(o.outletScreen), "sujet", JSON.stringify(o.subjScreen),
              "· segment", o.seg, "px · span bbox/segment", o.bboxSpan);
  console.log("  pixels changés le long du segment", o.onLine, "· selDiff (clic prise)", o.selDiff);
  if (o.__err) console.log("  ERR", o.__err);
  const C1 = o;

  /* ══ P2 — erreur 2 : chaîne outlet→multiprise→lumière ══ */
  o = await js(`(function(){
    const S = UI.scene;
    const o1 = DATA.makeElement("gear", "outlet-16", 1.5, 1.5);
    const st = DATA.makeElement("gear", "strip-4", 2.6, 1.6);
    const lItem = DATA.PALETTE[2].items.find(i => /600/.test(i.name)) || DATA.PALETTE[2].items[0];
    const L = DATA.makeElement("light", lItem.defId, 7, 5);
    L.power = 85;
    const c1 = { id: DATA.uid(), pts: [[1.5, 1.5], [2.05, 1.55], [2.6, 1.6]], from: o1.id, to: st.id, hide: false, kind: "cord" };
    const c2 = { id: DATA.uid(), pts: [[2.6, 1.6], [4.8, 3.4], [7, 5]], from: st.id, to: L.id, hide: false, kind: "cord" };
    S.elements.push(o1, st, L);
    S.cables = [c1, c2];
    UI.requestRender();
    const cp = DATA.circuits(S);
    const aL = cp.assigns.find(a => a.el.id === L.id);
    const feedSt = cp.feeds.find(f => f.distro.id === st.id);
    const pl = DATA.cordPlan(S);
    const runL = pl.runs.find(r => r.el.id === L.id);
    const m = new Map(); pl.feeders.forEach((v, kk) => m.set(kk, v));
    return JSON.stringify({
      ids: { o1: o1.id, st: st.id, L: L.id, lDef: lItem.defId, lName: lItem.name },
      circuitsKeys: Object.keys(cp),
      feed: feedSt ? { feedSrc: feedSt.feed ? feedSt.feed.src.name : null, d: feedSt.feed ? feedSt.feed.d : null, cab: !!feedSt.cab, load: feedSt.load } : "ABSENT",
      assign: aL ? { src: aL.src ? aL.src.name : null, via: aL.via, run: aL.run, eff: aL.eff, vd: aL.vd, cord: aL.cord } : "ABSENT",
      noSource: cp.noSource, noNames: cp.noNames, unused: cp.unused, worstVd: cp.worstVd,
      circs: cp.circs.map(c => ({ name: c.name, kind: c.kind, cap: c.cap, capW: c.capW, load: c.load, pct: c.pct, n: c.n, over: c.over })),
      plan: { runL: runL ? { run: runL.run, cords: runL.cords } : "ABSENT", feeders: [...m.entries()], noOutlet: pl.noOutlet, unused: pl.unused },
    });
  })()`);
  console.log("── P2 erreur 2 (chaîne outlet→multiprise→lumière) ──");
  console.log("  ids", JSON.stringify(o.ids));
  console.log("  circuits keys", (o.circuitsKeys || []).join(","));
  console.log("  feed strip", JSON.stringify(o.feed));
  console.log("  assign lumière", JSON.stringify(o.assign));
  console.log("  noSource", o.noSource, "· unused", o.unused, "· worstVd", o.worstVd, "· noNames", JSON.stringify(o.noNames));
  console.log("  circs", JSON.stringify(o.circs));
  console.log("  plan", JSON.stringify(o.plan));
  if (o.__err) console.log("  ERR", o.__err);
  const C2 = o;

  /* P2b — inspecteur de la multiprise (clic synthétique) */
  o = await js(`(async function(){
    const S = UI.scene;
    const st = S.elements.find(e => e.defId === "strip-4");
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (st.x * v.scale + v.ox), cy = rect.top + (st.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 4, pointerType: "mouse", isPrimary: true }));
    }
    await new Promise(r => setTimeout(r, 300));
    const type = document.getElementById("inspectorType");
    const rows = [...document.querySelectorAll(".insp-row")].map(r => {
      const l = r.querySelector("label");
      const inp = r.querySelector("input,select");
      return (l ? l.textContent : "?") + (inp ? "=" + (inp.type === "checkbox" ? String(inp.checked) : inp.value) : "");
    });
    const title = document.querySelector(".insp-title-el");
    return JSON.stringify({ type: type ? type.textContent : "?", title: title ? title.textContent.replace(/\\s+/g, " ").slice(0, 120) : "?", rows });
  })()`);
  console.log("── P2b inspecteur multiprise ──");
  console.log("  type", o.type, "· titre", o.title);
  console.log("  rows", JSON.stringify(o.rows));
  if (o.__err) console.log("  ERR", o.__err);
  const C2b = o;

  /* P2c — modale Matériel (texte) */
  o = await js(`(async function(){
    document.getElementById("btnMateriel").click();
    await new Promise(r => setTimeout(r, 350));
    const mo = document.getElementById("modalMateriel");
    const txt = mo ? mo.textContent.replace(/\\s+/g, " ").slice(0, 900) : "MODALE ?";
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await new Promise(r => setTimeout(r, 250));
    const stillOpen = mo ? (mo.classList.contains("open") || getComputedStyle(mo).display !== "none") : "?";
    return JSON.stringify({ txt, stillOpen });
  })()`);
  console.log("── P2c modale Matériel ──");
  console.log("  " + String(o.txt || o.__err).slice(0, 880));
  console.log("  encore ouverte après Échap ?", o.stillOpen);

  /* ══ P3 — câble tracé à la main (drag synthétique) strip→lumière ══ */
  o = await js(`(async function(){
    const S = UI.scene;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const st = S.elements.find(e => e.defId === "strip-4");
    const L = S.elements.find(e => e.kind === "light" && e.x === 7 && e.y === 5);
    /* on retire c2 : la lumière ne dépend plus que du tracé à la main */
    S.cables = S.cables.filter(c => c.pts[0][0] !== 2.6 || c.pts[0][1] !== 1.6);
    UI.requestRender();
    await sleep(250);
    /* mode Câble */
    document.getElementById("btnCable").click();
    await sleep(250);
    const cableAccent = document.getElementById("btnCable").classList.contains("accent");
    const w2c = (wx, wy) => [ rect.left + (wx * v.scale + v.ox), rect.top + (wy * v.scale + v.oy) ];
    const pe = (t, cx, cy) => new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
      button: 0, buttons: t === "pointerdown" || t === "pointermove" ? 1 : 0, pointerId: 5, pointerType: "mouse", isPrimary: true });
    /* départ près de la multiprise (0,21 m), arrivée près de la lumière (0,18 m) */
    let [x0, y0] = w2c(st.x + 0.15, st.y + 0.15);
    cv.dispatchEvent(pe("pointerdown", x0, y0));
    /* waypoints intermédiaires (monde) */
    const wps = [[3.5, 2.5], [4.5, 3.3], [5.5, 4.1], [L.x - 0.15, L.y - 0.15]];
    for (const [wx, wy] of wps) {
      const [cx, cy] = w2c(wx, wy);
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        cv.dispatchEvent(pe("pointermove", x0 + (cx - x0) * t, y0 + (cy - y0) * t));
      }
      [x0, y0] = [cx, cy];
    }
    cv.dispatchEvent(pe("pointerup", x0, y0));
    await sleep(450);
    /* sortie du mode Câble */
    document.getElementById("btnCable").click();
    await sleep(250);
    const cab = S.cables[S.cables.length - 1];
    const cp = DATA.circuits(S);
    const aL = cp.assigns.find(a => a.el.id === L.id);
    return JSON.stringify({
      cableAccent,
      nCables: S.cables.length,
      cab: cab ? { pts: cab.pts.length, from: cab.from === st.id ? "strip" : cab.from, to: cab.to === L.id ? "lumière" : cab.to, kind: cab.kind } : "ABSENT",
      assign: aL ? { src: aL.src ? aL.src.name : null, via: aL.via, run: aL.run } : "ABSENT",
      feed: (function(){ const f = cp.feeds.find(x => x.distro.id === st.id); return f ? { src: f.feed ? f.feed.src.name : null, d: f.feed ? f.feed.d : null } : "ABSENT"; })(),
    });
  })()`);
  console.log("── P3 câble tracé à la main (drag) ──");
  console.log("  btnCable accent", o.cableAccent, "· cables", o.nCables);
  console.log("  câble", JSON.stringify(o.cab));
  console.log("  assign", JSON.stringify(o.assign), "· feed strip", JSON.stringify(o.feed));
  if (o.__err) console.log("  ERR", o.__err);
  const C3 = o;

  /* ══ P4 — erreur 3 : capture visage + profil annulaire ══ */
  for (let i = 0; i < 12; i++) {
    const st2 = await js(`(function(){
      return JSON.stringify({ ready: typeof MeshMannequin !== "undefined" ? MeshMannequin.ready() : "undef" });
    })()`);
    if (st2.ready === true) break;
    await sleep(500);
  }
  o = await js(`(async function(){
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    if (!subj) return JSON.stringify({ err: "pas de sujet" });
    const info = Light.faceInfo(UI.scene, subj);
    const camsP = UI.scene.elements.filter(e => e.kind === "camera");
    const camLink = (subj.camId && camsP.find(e => e.id === subj.camId)) || camsP[0] || null;
    const cv2 = document.createElement("canvas");
    cv2.style.cssText = "position:fixed;left:0;top:0;width:960px;height:600px;z-index:-9999;pointer-events:none";
    document.body.appendChild(cv2);
    Render.renderPreview(cv2, UI.scene, subj, info, camLink);
    await new Promise(r => setTimeout(r, 400));
    const url = cv2.toDataURL("image/png");
    const L = cv2._lp3d;
    const dbgEyes = (L && L.dbg && L.dbg.eyes) || null;
    let ring = null, ascii = "";
    if (L && L.cx != null) {
      const g = cv2.getContext("2d");
      const dpr = cv2.width / 960;
      /* profil annulaire : luminance moyenne + proportion sombre par rayon
         (0,30 → 1,26 R : la tête maille ≈ 0,7 R — le contour serait à 0,9-1,2 R) */
      ring = [];
      for (let ri = 0; ri < 17; ri++) {
        const rrM = 0.30 + ri * 0.06;
        const rr = rrM * L.R * dpr;
        let s = 0, n = 0, dark = 0;
        for (let kk = 0; kk < 72; kk++) {
          const a = kk / 72 * Math.PI * 2;
          const qx = Math.round(L.cx * dpr + Math.cos(a) * rr);
          const qy = Math.round(L.cy * dpr + Math.sin(a) * rr);
          if (qx < 0 || qy < 0 || qx >= cv2.width || qy >= cv2.height) continue;
          const d = g.getImageData(qx, qy, 1, 1).data;
          const lum = (d[0] * 0.3 + d[1] * 0.59 + d[2] * 0.11) / 255;
          s += lum; n++; if (lum < 0.14) dark++;
        }
        ring.push({ r: +rrM.toFixed(2), lum: +(s / Math.max(n, 1)).toFixed(3), dark: +(dark / Math.max(n, 1)).toFixed(2) });
      }
      /* carte ASCII (luminance) autour de la tête */
      const COLS = 64, ROWS = 30;
      const RAMP = " .:-=+*#%@";
      const bx = Math.max(0, Math.round((L.cx - L.R * 1.5) * dpr));
      const by = Math.max(0, Math.round((L.cy - L.R * 1.5) * dpr));
      const bw = Math.min(cv2.width - bx, Math.round(L.R * 3.0 * dpr));
      const bh = Math.min(cv2.height - by, Math.round(L.R * 3.0 * dpr));
      if (bw > 8 && bh > 8) {
        const id = g.getImageData(bx, by, bw, bh).data;
        for (let ry = 0; ry < ROWS; ry++) {
          let line = "";
          for (let rx = 0; rx < COLS; rx++) {
            const qx = bx + Math.round((rx + 0.5) * bw / COLS);
            const qy = by + Math.round((ry + 0.5) * bh / ROWS);
            const off = ((qy - by) * bw + (qx - bx)) * 4;
            const lum = (id[off] * 0.3 + id[off + 1] * 0.59 + id[off + 2] * 0.11) / 255;
            line += RAMP[Math.min(9, Math.max(0, Math.round(lum * 9)))];
          }
          ascii += line + "\\n";
        }
      }
    }
    /* profil vertical sous la ligne des yeux : r/g/b moyennés sur ±6 px,
       pas de 2 px, de 0,30 R à 1,05 R — la bouche peinte = bande sombre
       rose (r > g > b) à ~0,6-0,75 R ; repère : ordonnée des yeux */
    let prof = "";
    if (L && L.cx != null) {
      const g3 = cv2.getContext("2d");
      const dpr3 = cv2.width / 960;
      const ey0 = (dbgEyes && dbgEyes[0] && dbgEyes[0].y != null) ? dbgEyes[0].y * dpr3 : L.cy * dpr3;
      const y0 = Math.round(ey0 + L.R * 0.30 * dpr3), y1 = Math.round(ey0 + L.R * 1.05 * dpr3);
      for (let yy = y0; yy <= y1; yy += 2) {
        let s0 = 0, s1 = 0, s2 = 0, n3 = 0;
        for (let dx = -6; dx <= 6; dx += 3) {
          const d = g3.getImageData(Math.round(L.cx * dpr3) + dx, yy, 1, 1).data;
          s0 += d[0]; s1 += d[1]; s2 += d[2]; n3++;
        }
        const yR = ((yy - ey0) / dpr3 / L.R);
        prof += yR.toFixed(2) + "R  " + Math.round(s0 / n3) + "/" + Math.round(s1 / n3) + "/" + Math.round(s2 / n3) + "\\n";
      }
    }
    /* carte bouche : grille de classes RGB autour de (cx, cy + 0,62 R) —
       les lèvres (rosées, plus sombres que la peau) doivent dessiner une
       forme symétrique ; '#' sombre, '+'/, '='/- milieu, '.' peau claire */
    let mouth = "";
    if (L && L.cx != null) {
      const g2 = cv2.getContext("2d");
      const dpr2 = cv2.width / 960;
      const mcy = (L.cy + L.R * 0.62) * dpr2, mcx = L.cx * dpr2;
      const halfW = L.R * 0.45 * dpr2, halfH = L.R * 0.26 * dpr2;
      const MROWS = 11, MCOLS = 26;
      for (let ry = 0; ry < MROWS; ry++) {
        let line = "";
        for (let rx = 0; rx < MCOLS; rx++) {
          const qx = Math.round(mcx - halfW + (rx + 0.5) * 2 * halfW / MCOLS);
          const qy = Math.round(mcy - halfH + (ry + 0.5) * 2 * halfH / MROWS);
          if (qx < 0 || qy < 0 || qx >= cv2.width || qy >= cv2.height) { line += "?"; continue; }
          const d = g2.getImageData(qx, qy, 1, 1).data;
          line += d[0] < 60 ? "#" : d[0] < 100 ? "+" : d[0] < 140 ? "=" : d[0] < 180 ? "-" : ".";
        }
        mouth += line + "\\n";
      }
    }
    cv2.remove();
    return JSON.stringify({ url: url, w: cv2.width, h: cv2.height,
      mesh: !!(L && L.mesh), mmReady: MeshMannequin.ready(),
      faceOn: MeshMannequin.faceActive ? MeshMannequin.faceActive() : "n/a",
      lp: L ? { cx: Math.round(L.cx), cy: Math.round(L.cy), R: Math.round(L.R) } : null,
      ring: ring, ascii: ascii, mouth: mouth, prof: prof });
  })()`);
  console.log("── P4 erreur 3 (visage) ──");
  if (o.url && typeof o.url === "string" && o.url.length > 1000) {
    const b64 = o.url.slice(o.url.indexOf(",") + 1);
    const file = path.join(DIR, "tools", "_r20-face.png");
    fs.writeFileSync(file, Buffer.from(b64, "base64"));
    console.log("  → _r20-face.png", o.w + "×" + o.h, "·", fs.statSync(file).size, "o");
  } else {
    console.log("  PNG ?", String(o.url || "").slice(0, 120), o.__err || "");
  }
  console.log("  mesh", o.mesh, "· mmReady", o.mmReady, "· faceOn", o.faceOn, "· lp", JSON.stringify(o.lp));
  if (o.ring) {
    console.log("  anneau (r/R · lum · frac.sombre) :");
    for (const r of o.ring) console.log("    " + r.r.toFixed(2) + "  " + String(r.lum).padEnd(6) + " " + r.dark);
  }
  if (o.prof) { console.log("  profil vertical (y/R · r/g/b moyennes) :"); console.log(o.prof); }
  if (o.mouth) { console.log("  carte bouche (classes r) :"); console.log(o.mouth); }
  if (o.ascii) console.log(o.ascii);
  const C4 = o;


  /* ══════════ P6 — faisceaux (reprise de _r20-beam.js) ══════════
     APRÈS P4 : P6a filtre les éléments (sujets seuls) — la prise P1,
     la chaîne P2-P3 et la lumière de P2 ne servent plus à rien ici.
     Scène : LS 60d en (3,5 ; 4) rot 0 tilt 10 power 100, sujet au coin. */

  /* ══ P6a — nappe de mur ══ */
  o = await js(`(async function(){
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const rw = S.room.w || 10, rh = S.room.h || 8;
    /* scène minimale : sujets au coin, réglages propres */
    const subj = S.elements.find(e => e.kind === "subject");
    S.elements = S.elements.filter(e => e.kind === "subject");
    if (subj) { subj.x = 1.2; subj.y = rh - 1.2; }
    S.cables = [];
    S.settings.beams = true;
    S.settings.shadows = false;
    S.settings.heat = false;
    S.settings.angles = false;
    const lItem = DATA.PALETTE[2].items.find(i => /LS 60/.test(i.name))
      || DATA.PALETTE[2].items.find(i => /600d/.test(i.name))
      || DATA.PALETTE[2].items.find(i => /600/.test(i.name)) || DATA.PALETTE[2].items[0];
    const L = DATA.makeElement("light", lItem.defId, 3.5, 4);
    L.power = 100; L.rot = 0; L.tilt = 10; L.height = 2; L.modifier = "bare"; L.on = true;
    if ("silk" in L) L.silk = false;
    S.elements.push(L);
    UI.requestRender();
    await sleep(700);
    const v = UI.view;
    const k = cv.width / cv.getBoundingClientRect().width;
    const w2s = (wx, wy) => [ (wx * v.scale + v.ox) * k, (wy * v.scale + v.oy) * k ];
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    const lum = (wx, wy) => {
      const p = w2s(wx, wy);
      const qx = Math.round(p[0]), qy = Math.round(p[1]);
      if (qx < 0 || qy < 0 || qx >= cv.width || qy >= cv.height) return -1;
      const i4 = (qy * cv.width + qx) * 4;
      return (d[i4] * 0.3 + d[i4 + 1] * 0.59 + d[i4 + 2] * 0.11) / 255;
    };
    const avg = pts => +(pts.reduce((s, p) => s + Math.max(0, p), 0) / pts.length).toFixed(4);
    /* axe du faisceau (y=4) de 4 à 9,5 m */
    const axis = [];
    for (let t = 4; t <= 9.51; t += 0.5) axis.push(+Math.max(0, lum(t, 4)).toFixed(3));
    /* bande près du mur est (x = rw−0,4) + références hors nappe */
    const wallPts = []; for (let y = 2.6; y <= 5.41; y += 0.2) wallPts.push(lum(rw - 0.4, y));
    const ref1 = [lum(rw - 0.4, 7.0), lum(rw - 0.4, 7.6), lum(rw - 2.5, 7.0), lum(6.0, 6.8)];
    const ref2 = [lum(5.0, 1.2), lum(7.0, 1.2), lum(2.0, 6.5)];
    return JSON.stringify({
      light: lItem.name, rw, rh, L: { x: L.x, y: L.y, tilt: L.tilt, modelId: L.modelId },
      axis, wall: avg(wallPts), ref1: avg(ref1), ref2: avg(ref2),
    });
  })()`);
  console.log("── P6a nappe de mur ──");
  console.log("  lumière", o.light, "· room", o.rw + "×" + o.rh, "· L", JSON.stringify(o.L));
  console.log("  axe y=4 (t=4→9,5)  ", JSON.stringify(o.axis));
  console.log("  bande mur est", o.wall, "· réf1 (hors nappe)", o.ref1, "· réf2 (loin)", o.ref2);
  console.log("  ratio mur/réf1", o.ref1 > 0 ? +(o.wall / o.ref1).toFixed(2) : "?");
  if (o.__err) console.log("  ERR", o.__err);
  const C6a = o;

  /* ══ P6b — drapeau coupe ══ */
  o = await js(`(async function(){
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const v = UI.view;
    const k = cv.width / cv.getBoundingClientRect().width;
    const w2s = (wx, wy) => [ (wx * v.scale + v.ox) * k, (wy * v.scale + v.oy) * k ];
    const snap = () => { const d = g.getImageData(0, 0, cv.width, cv.height).data;
      return (wx, wy) => { const p = w2s(wx, wy);
        const qx = Math.round(p[0]), qy = Math.round(p[1]);
        if (qx < 0 || qy < 0 || qx >= cv.width || qy >= cv.height) return -1;
        const i4 = (qy * cv.width + qx) * 4;
        return (d[i4] * 0.3 + d[i4 + 1] * 0.59 + d[i4 + 2] * 0.11) / 255; }; };
    const F = DATA.makeElement("gear", "flag-44", 5, 4);
    F.rot = Math.PI / 2;
    S.elements.push(F);
    UI.requestRender();
    await sleep(700);
    const lum = snap();
    const avg = pts => +(pts.reduce((s, p) => s + Math.max(0, p), 0) / pts.length).toFixed(4);
    const aval = avg([lum(5.6, 4), lum(6.2, 4), lum(6.8, 4), lum(7.4, 4)]);
    const aflag = avg([lum(4.6, 4), lum(4.9, 4)]);
    const side = avg([lum(6.2, 3.0), lum(6.2, 5.0)]);
    return JSON.stringify({ aval, aflag, side, flagH: F.height,
      occ: Light.occluders(S).map(x => x.id + ":" + x.trans.toFixed(2) + "/" + x.topH.toFixed(2)) });
  })()`);
  console.log("── P6b drapeau coupe ──");
  console.log("  aval (x 5,6→7,4)", o.aval, "· au drapeau (4,6-4,9)", o.aflag, "· côté (x6,2 y3/5)", o.side);
  console.log("  occulteurs", JSON.stringify(o.occ));
  if (o.__err) console.log("  ERR", o.__err);
  const C6b = o;

  /* ══ P6c — soie transmet ══ */
  o = await js(`(async function(){
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const v = UI.view;
    const k = cv.width / cv.getBoundingClientRect().width;
    const w2s = (wx, wy) => [ (wx * v.scale + v.ox) * k, (wy * v.scale + v.oy) * k ];
    const fl = S.elements.find(e => e.defId === "flag-44");
    if (fl) S.elements = S.elements.filter(e => e.id !== fl.id);
    UI.requestRender();
    await sleep(300);
    const Sc = DATA.makeElement("gear", "scrim-full", 5, 4);
    Sc.rot = Math.PI / 2;
    S.elements.push(Sc);
    UI.requestRender();
    await sleep(700);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    const lum = (wx, wy) => { const p = w2s(wx, wy);
      const qx = Math.round(p[0]), qy = Math.round(p[1]);
      if (qx < 0 || qy < 0 || qx >= cv.width || qy >= cv.height) return -1;
      const i4 = (qy * cv.width + qx) * 4;
      return (d[i4] * 0.3 + d[i4 + 1] * 0.59 + d[i4 + 2] * 0.11) / 255; };
    const avg = pts => +(pts.reduce((s, p) => s + Math.max(0, p), 0) / pts.length).toFixed(4);
    const aval = avg([lum(5.6, 4), lum(6.2, 4), lum(6.8, 4), lum(7.4, 4)]);
    const asc = avg([lum(4.6, 4), lum(4.9, 4)]);
    return JSON.stringify({ aval, asc, transmit: Sc.transmit,
      occ: Light.occluders(S).map(x => x.id + ":" + x.trans.toFixed(2) + "/" + x.topH.toFixed(2)) });
  })()`);
  console.log("── P6c soie transmet ──");
  console.log("  aval", o.aval, "· à la soie (4,6-4,9)", o.asc, "· transmit", o.transmit);
  console.log("  occulteurs", JSON.stringify(o.occ));
  if (o.__err) console.log("  ERR", o.__err);
  const C6c = o;

  /* ══ P6d — réflecteur ══ */
  o = await js(`(async function(){
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const v = UI.view;
    const k = cv.width / cv.getBoundingClientRect().width;
    const w2s = (wx, wy) => [ (wx * v.scale + v.ox) * k, (wy * v.scale + v.oy) * k ];
    const sc = S.elements.find(e => e.defId === "scrim-full");
    if (sc) S.elements = S.elements.filter(e => e.id !== sc.id);
    UI.requestRender();
    await sleep(300);
    const R = DATA.makeElement("gear", "ref-nw-110", 4, 4);
    R.rot = 0;
    R.height = 2.2;   /* disque monté haut — sinon le faisceau (1,8 m à 1 m) le survole */
    if (R.surface === undefined) R.surface = "blanc";
    S.elements.push(R);
    UI.requestRender();
    await sleep(700);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    const lum = (wx, wy) => { const p = w2s(wx, wy);
      const qx = Math.round(p[0]), qy = Math.round(p[1]);
      if (qx < 0 || qy < 0 || qx >= cv.width || qy >= cv.height) return -1;
      const i4 = (qy * cv.width + qx) * 4;
      return (d[i4] * 0.3 + d[i4 + 1] * 0.59 + d[i4 + 2] * 0.11) / 255; };
    const avg = pts => +(pts.reduce((s, p) => s + Math.max(0, p), 0) / pts.length).toFixed(4);
    const aval = avg([lum(5.2, 4), lum(5.8, 4), lum(6.4, 4)]);
    const fanPts = [lum(2.6, 3.3), lum(2.6, 4.7), lum(3.0, 3.1), lum(3.0, 4.9), lum(3.4, 2.9), lum(3.4, 5.1)];
    return JSON.stringify({ aval, fan: fanPts.map(x => +Math.max(0, x).toFixed(3)), fanAvg: avg(fanPts),
      surface: R.surface, rot: R.rot });
  })()`);
  console.log("── P6d réflecteur ──");
  console.log("  aval (x 5,2→6,4)", o.aval, "· éventail renvoi", JSON.stringify(o.fan), "→", o.fanAvg);
  console.log("  surface", o.surface, "· rot", o.rot);
  if (o.__err) console.log("  ERR", o.__err);
  const C6d = o;

  /* ══ P6e — perf 13 lumières (informationnel, pas de check) ══ */
  o = await js(`(async function(){
    const S = UI.scene;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const lItem = DATA.PALETTE[2].items.find(i => /600d|LS 60|600/.test(i.name)) || DATA.PALETTE[2].items[0];
    for (let i = 0; i < 12; i++) {
      const L2 = DATA.makeElement("light", lItem.defId, 2 + (i % 6) * 1.4, 1.5 + Math.floor(i / 6) * 4.5);
      L2.power = 80; L2.rot = (i / 12) * Math.PI * 2; L2.tilt = 20 + (i % 5) * 8; L2.height = 2; L2.on = true;
      S.elements.push(L2);
    }
    UI.requestRender();
    await sleep(800);
    const t0 = performance.now();
    for (let i = 0; i < 12; i++) {
      UI.requestRender();
      await new Promise(r => requestAnimationFrame(r));
    }
    const ms = (performance.now() - t0) / 12;
    return JSON.stringify({ nLights: S.elements.filter(e => e.kind === "light").length, msPerFrame: +ms.toFixed(1) });
  })()`);
  console.log("── P6e perf ──");
  console.log("  lumières", o.nLights, "· ms/frame", o.msPerFrame);
  if (o.__err) console.log("  ERR", o.__err);

  /* ══ exceptions page ══ */
  console.log("── exceptions page ──", pageErrors.length ? pageErrors.slice(0, 4).map(e => e.slice(0, 120)) : "aucune");

  /* ══ CHECKS — C1-C11 (format _reg28 : exit 0/1, dernière ligne = RÉCAP) ══ */
  const results = [];
  const chk = (id, name, ok, detail) => {
    results.push({ id, name, ok: !!ok, detail: String(detail) });
    console.log((ok ? "  OK  " : "  FAIL ") + id + " " + name + (ok ? "" : "  <- " + detail));
  };
  console.log("── CHECKS R20 ──");
  /* C1 : palette Sujets allégée à 1 (l'utilisateur ajoute les autres) */
  chk("C1", "palette Sujets = 1", C0.palSujets && C0.palSujets.length === 1, JSON.stringify(C0.palSujets));
  /* C2 : plus de ligne automatique prise↔sujet */
  chk("C2", "prise sans ligne sujet", C1.onLine && /^0\//.test(C1.onLine),
    "onLine " + C1.onLine + " · bboxSpan " + C1.bboxSpan);
  /* C3 : chaîne élec — feed de la multiprise depuis la prise, lumière assignée */
  const f3 = C2.feed, a3 = C2.assign;
  chk("C3", "feed strip<-prise + assign lumiere",
    f3 !== "ABSENT" && f3.feedSrc != null && a3 !== "ABSENT" && a3.src != null,
    "feed " + JSON.stringify(f3) + " · assign " + JSON.stringify(a3));
  /* C4 : inspecteur — section ⚡ Alimentation */
  const rows4 = C2b.rows || [];
  const need4 = ["Reçoit", "Charge", "Alimente", "Câble"];
  const miss4 = need4.filter(s => !rows4.some(r => r.indexOf(s) >= 0));
  chk("C4", "inspecteur Reçoit/Charge/Alimente/Câble", miss4.length === 0, "manquent " + JSON.stringify(miss4));
  /* C5 : câble tracé à la main strip→lumière */
  const c5 = C3.cab;
  chk("C5", "cable strip->lumiere trace a la main",
    c5 !== "ABSENT" && c5.from === "strip" && c5.to === "lumière", JSON.stringify(c5));
  /* C6 : visage actif + bouche peinte (bande rosée r−g ≥ 15 entre 0,65-0,85 R) */
  let band4 = 0, bandR = "";
  for (const ln of String(C4.prof || "").split("\n")) {
    const mB = ln.match(/^(\d+\.\d+)R\s+(\d+)\/(\d+)\/(\d+)/);
    if (mB && +mB[1] >= 0.65 && +mB[1] <= 0.85 && (+mB[2] - +mB[3]) >= 15) { band4++; if (!bandR) bandR = ln.trim(); }
  }
  chk("C6", "faceOn + bande bouche", C4.faceOn === true && band4 > 0,
    "faceOn " + C4.faceOn + " · lignes rosees " + band4 + " · " + bandR);
  /* C7-C10 : faisceaux (nappes mur, drapeau, soie, réflecteur) */
  const r7 = C6a.ref1 > 0 ? C6a.wall / C6a.ref1 : 0;
  chk("C7", "nappe mur >= 2x ref1", r7 >= 2, "wall " + C6a.wall + " / ref1 " + C6a.ref1 + " = " + r7.toFixed(2));
  chk("C8", "drapeau coupe : aval <= 0,3", C6b.aval <= 0.3, "aval " + C6b.aval);
  const r9 = C6c.aval / Math.max(C6b.aval, 0.01);
  chk("C9", "soie >= 1,8x drapeau", r9 >= 1.8, "aval " + C6c.aval + " / " + C6b.aval + " = " + r9.toFixed(2));
  const r10 = C6a.ref1 > 0 ? C6d.fanAvg / C6a.ref1 : 0;
  chk("C10", "reflecteur aval <= 0,3 + renvoi >= 1,5x ref1", C6d.aval <= 0.3 && r10 >= 1.5,
    "aval " + C6d.aval + " · fan " + C6d.fanAvg + " / ref1 " + C6a.ref1 + " = " + r10.toFixed(2));
  /* C11 : aucune exception page sur tout le run */
  chk("C11", "aucune exception page", pageErrors.length === 0,
    pageErrors.length + " · " + pageErrors.slice(0, 2).join(" | ").slice(0, 200));
  const fail = results.filter(r => !r.ok);

  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  ch.kill();
  console.log("R20-CHECKS " + (results.length - fail.length) + "/" + results.length
    + (fail.length ? " <- " + fail.map(r => r.id).join(",") : " tout passe"));
  process.exit(fail.length ? 1 : 0);
}
main().catch(e => { console.error("FATAL", e); process.exit(1); });
