/* Sonde it11 côté navigateur (CDP) :
   S1 — checkbox « Allumée » : clic réel, rects avant/après (checkbox, row,
        #inspector, #inspectorPanel, #subjectPreview) + identité du nœud
        (rebuild ?) + computed style. Décalage détecté = rects différents.
   S2 — faisceau : table resolve() (60d+bol+override → 60 ; DLH4 zoom
        clampé ; barndoor ×0,75 ; modificateur prime).
   S3 — champ de vision : pixels dans le wedge vs à l'extérieur (aplats
        bleu retiré → mêmes couleurs que le sol).
   S1b — #lightStats : hauteur naturelle du contenu MAX (4 rows + ratio +
        expo, min-height neutralisée) → caler le min-height CSS.
   S4 — zebres : iso monté pour ev ≈ 0,95 (gain ~1,37) → profil 709, pixels
        du visage au-dessus du seuil (rayures), coins sous le seuil.
   S5 — ombres : shSoft + profil de luminosité sur 9 points du visage,
        key 60d nu (dense) vs 60d+box90 (dissipée).
   S6 — octa-dome-60 : resolve 60d → spread 150, size 0,6.
   Usage : rm -rf tools/.chrome-probeit11 && node tools/probe-it11.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9349;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeit11"),
    "--window-size=1680,1000",
    "--allow-file-access-from-files",
    APP_URL,
  ], { stdio: "ignore" });
  let targets = null;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      targets = await res.json();
      if (targets && targets.length) break;
    } catch (e) { /* pas encore prêt */ }
    await sleep(300);
  }
  if (!targets) { console.error("Chrome introuvable"); chrome.kill(); process.exit(1); }
  const page = targets.find(t => t.type === "page" && (t.url || "").indexOf("index.html") >= 0);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send = (method, params) => new Promise(res => {
    const i = ++id; pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  await new Promise(r => { ws.onopen = r; });
  await send("Runtime.enable");
  await sleep(3200);
  const evalJs = async expr => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
    if (r.result && r.result.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(r.result.exceptionDetails).slice(0, 700);
    return r.result && r.result.result ? r.result.result.value : JSON.stringify(r.result).slice(0, 300);
  };

  /* ══ S1 — checkbox « Allumée » ══ */
  await evalJs(`UI.fitView()`);
  await sleep(150);
  const lp = JSON.parse(await evalJs(`(()=>{
    const l = UI.scene.elements.find(e => e.kind === "light");
    const v = UI.view;
    const st = document.getElementById("stage").getBoundingClientRect();
    return JSON.stringify({ id: l.id, name: l.name, x: l.x, y: l.y,
      sx: l.x * v.scale + v.ox + st.left, sy: l.y * v.scale + v.oy + st.top });
  })()`));
  console.log("== S1 lumière cliquée : " + lp.name + " (" + lp.id + ") à " + lp.sx.toFixed(0) + "," + lp.sy.toFixed(0));
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: lp.sx, y: lp.sy, button: "none", buttons: 0 });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: lp.sx, y: lp.sy, button: "left", buttons: 1, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: lp.sx, y: lp.sy, button: "left", buttons: 0, clickCount: 1 });
  await sleep(250);

  const snap = async tag => {
    const s = JSON.parse(await evalJs(`(()=>{
      const rows = [...document.querySelectorAll("#inspector .insp-row")];
      const r = rows.find(x => { const l = x.querySelector("label"); return l && l.textContent === "Allumée"; });
      if (!r) return JSON.stringify({ err: "row Allumée introuvable (" + rows.length + " rows)" });
      const cb = r.querySelector("input[type=checkbox]");
      if (!cb) return JSON.stringify({ err: "checkbox introuvable dans la row" });
      if (!cb._m) cb._m = 1;
      const rect = e => { const b = e.getBoundingClientRect(); return [Math.round(b.x * 10) / 10, Math.round(b.y * 10) / 10, Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10]; };
      const cs = getComputedStyle(cb);
      const box = document.getElementById("inspector");
      const marked = r._m ? 1 : 0; r._m = 1;
      /* Lignes + titres de section, du haut vers le bas */
      const kids = [...box.children].map(k => {
        const b = k.getBoundingClientRect();
        const l = k.querySelector ? k.querySelector("label") : null;
        return (l ? l.textContent : (k.className || k.tagName)) + " @y" + Math.round(b.top) + " h" + Math.round(b.height);
      });
      return JSON.stringify({
        same: marked === 1 && cb.isConnected,
        checked: cb.checked,
        active: document.activeElement === cb,
        cb: rect(cb), row: rect(r),
        insp: rect(box),
        panel: rect(document.getElementById("inspectorPanel")),
        pv: rect(document.getElementById("subjectPreview")),
        scroll: box.scrollTop,
        style: [cs.borderTopWidth, cs.outlineWidth, cs.appearance, cs.accentColor, cs.marginTop].join("|"),
        ls: rect(document.getElementById("lightStats")),
        kids: kids,
      });
    })()`));
    console.log("  " + tag + " " + JSON.stringify(s));
    if (s.kids) s.kids.forEach((k, i) => console.log("     [" + i + "] " + k));
    return s;
  };
  const b0 = await snap("avant ");
  /* Clic RÉEL sur le centre du checkbox */
  if (!b0.err) {
    const cx = b0.cb[0] + b0.cb[2] / 2, cy = b0.cb[1] + b0.cb[3] / 2;
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: cx, y: cy, button: "none", buttons: 0 });
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: cx, y: cy, button: "left", buttons: 1, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: cx, y: cy, button: "left", buttons: 0, clickCount: 1 });
    await sleep(200);
    const b1 = await snap("clic1 ");
    const cx2 = b1.err ? cx : b1.cb[0] + b1.cb[2] / 2, cy2 = b1.err ? cy : b1.cb[1] + b1.cb[3] / 2;
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: cx2, y: cy2, button: "left", buttons: 1, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: cx2, y: cy2, button: "left", buttons: 0, clickCount: 1 });
    await sleep(200);
    await snap("clic2 ");
    if (!b1.err) {
      const d = (a, b) => a && b ? (b[0] - a[0]).toFixed(1) + "/" + (b[1] - a[1]).toFixed(1) + "/" + (b[2] - a[2]).toFixed(1) + "/" + (b[3] - a[3]).toFixed(1) : "?";
      console.log("  Δ clic1 (x/y/l/h) : cb " + d(b0.cb, b1.cb) + " · row " + d(b0.row, b1.row) + " · insp " + d(b0.insp, b1.insp) + " · panel " + d(b0.panel, b1.panel) + " · pv " + d(b0.pv, b1.pv) + " · ls " + d(b0.ls, b1.ls));
    }
  }

  /* ══ S1b — hauteur naturelle du contenu MAX de #lightStats ══ */
  const lsMax = JSON.parse(await evalJs(`(()=>{
    const el = document.getElementById("lightStats");
    const rows = [...el.querySelectorAll(".ls-row")];
    const ratio = el.querySelector(".ls-ratio");
    const expo = [...el.children].find(c => !c.classList.contains("ls-row") && !c.classList.contains("ls-ratio"));
    const old = el.innerHTML;
    const h = e => e ? +e.getBoundingClientRect().height.toFixed(1) : 0;
    /* Contenu max : 4 lignes (clone) + ratio + expo, min-height neutralisée */
    el.style.minHeight = "0px";
    el.innerHTML = rows.slice(0, 4).map(r => r.outerHTML).join("")
      + (ratio ? ratio.outerHTML : "") + (expo ? expo.outerHTML : "");
    const hMax = el.offsetHeight;
    el.innerHTML = old;
    el.style.minHeight = "";
    return JSON.stringify({ nRows: rows.length, hRow: h(rows[0]), hRatio: h(ratio), hExpo: h(expo), hMax, hNow: el.offsetHeight, minH: getComputedStyle(el).minHeight });
  })()`));
  console.log("== S1b lightStats contenu max (caler min-height CSS) ==");
  console.log("  " + JSON.stringify(lsMax));

  /* ══ S2 — table faisceau resolve() ══ */
  const tb = JSON.parse(await evalJs(`(()=>{
    const mk = (modelId, modifier, beamOverride) => ({ modelId, modifier, beamOverride, power: 80, cct: 5600, gel: "none", silk: false, tilt: 18, rot: 0, height: 1.5, x: 0, y: 0, on: true });
    const R = (modelId, modifier, ov) => +Light.resolve(mk(modelId, modifier, ov)).spread.toFixed(2);
    return JSON.stringify({
      d60_bol_ov45: R("aputure-amaran-60ds", "refl60", 45),
      d60_nu_ov45:  R("aputure-amaran-60ds", "bare", 45),
      d60_nu_ov0:   R("aputure-amaran-60ds", "bare", 0),
      dlh4_ov20:    R("dedolight-dlh4", "bare", 20),
      dlh4_ov60:    R("dedolight-dlh4", "bare", 60),
      dlh4_ov0:     R("dedolight-dlh4", "bare", 0),
      dlh4_snoot30: R("dedolight-dlh4", "snoot", 30),
      d60_barndoor: R("aputure-amaran-60ds", "barndoor", 0),
      d60_grid30:   R("aputure-amaran-60ds", "grid30", 0),
      d60_silk:     R("aputure-amaran-60ds", "bare", 0),
    });
  })()`));
  console.log("== S2 faisceaux (attendu : 60 / 108 / 108 / 20 / 48 / 36 / 12 / 81 / 30 / 108) ==");
  console.log("  " + JSON.stringify(tb));

  /* ══ S3 — pixels dans vs hors wedge FOV ══ */
  const fov = JSON.parse(await evalJs(`(()=>{
    const cv = document.getElementById("plan");
    const c = cv.getContext("2d");
    const dpr = cv.width / (cv.clientWidth || cv.width) || 1;
    const cam = UI.scene.elements.find(e => e.kind === "camera");
    const v = UI.view;
    const px = (wx, wy) => {
      const x = (wx * v.scale + v.ox) * dpr, y = (wy * v.scale + v.oy) * dpr;
      const d = c.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const rot = cam.rot || 0;
    const pt = (dist, ang) => [cam.x + dist * Math.cos(rot + ang), cam.y + dist * Math.sin(rot + ang)];
    const i2 = pt(2, 0), i3 = pt(3, 0), o2 = pt(2, 1.05), o3 = pt(3, -1.05);
    return JSON.stringify({ cam: cam.name, rot: +rot.toFixed(2),
      dans2m: px(i2[0], i2[1]), dans3m: px(i3[0], i3[1]),
      hors2m: px(o2[0], o2[1]), hors3m: px(o3[0], o3[1]) });
  })()`));
  console.log("== S3 wedge FOV (dans ≈ hors attendu, aplats retiré) ==");
  console.log("  " + JSON.stringify(fov));

  /* ══ S4 — zebres : Render.renderPreview APPELÉ DIRECTEMENT deux fois —
        iso 800 (gain 1, passe sautée) vs iso 2600 (gain ~3,1, passe active).
        Attendu : colonnes identiques à iso 800 ; à iso 2600 le visage brûle
        (255) et la zone intermédiaire raye (deux classes (x+y)%5 ≠). ══ */
  const parseOr = raw => { try { return JSON.parse(raw); } catch (e) { console.log("  RAW: " + String(raw).slice(0, 400)); process.exit(1); } };
  const zb = parseOr(await evalJs(`(()=>{
    const cv = document.getElementById("subjectPreview");
    const cam = UI.scene.elements.find(e => e.kind === "camera");
    const subj = Scene.subjects(UI.scene)[0];
    const info = Light.faceInfo(UI.scene, subj);
    const total = info.contribs.reduce((s, c) => s + Math.max(0, c.pct), 0);
    const dpr = cv.width / cv.clientWidth;
    const w = cv.clientWidth, h = cv.clientHeight;
    const colY = () => {
      const c = cv.getContext("2d");
      const out2 = [];
      for (let y = 12; y < h - 6; y += 8) {
        const i = (Math.round(y * dpr) * cv.width + Math.round(w / 2 * dpr)) * 4;
        const d = c.getImageData(Math.round(w / 2 * dpr), Math.round(y * dpr), 1, 1).data;
        out2.push(Math.round(0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2]));
      }
      return out2;
    };
    cam._oIso = cam.iso; cam._oProf = cam.profile;
    cam.profile = "709"; cam.nd = 0;
    cam.iso = 800;
    Render.renderPreview(cv, UI.scene, subj, info, cam);
    const a = colY();
    const ev800 = Light.exposureEV(total, cam);
    cam.iso = 2600;
    Render.renderPreview(cv, UI.scene, subj, info, cam);
    const b = colY();
    const ev2600 = Light.exposureEV(total, cam);
    /* Rayures : dans la colonne iso 2600, compter les alternances > 12 niveaux
       entre échantillons consécutifs (zone rayée) et le coin du cadre */
    let flips = 0;
    for (let i = 1; i < b.length; i++) if (Math.abs(b[i] - b[i - 1]) > 12) flips++;
    const prof = DATA.pictProfileById("709");
    /* Coin sombre (dernier échantillon de colonne + bord cadre) */
    const c2 = cv.getContext("2d");
    const dImg = c2.getImageData(Math.round(0.06 * w * dpr), Math.round(0.5 * h * dpr), 1, 1).data;
    const corner = Math.round(0.2126 * dImg[0] + 0.7152 * dImg[1] + 0.0722 * dImg[2]);
    return JSON.stringify({ total: +total.toFixed(1), ev800: +ev800.toFixed(2), ev2600: +ev2600.toFixed(2), th: +(prof.zebra * 2.55).toFixed(1), col800: a, col2600: b, flips, corner });
  })()`));
  console.log("== S4 zebres (attendu : ev800 0,43 gain 1 / ev2600 ~2,1 gain ~3,1 ; col2600 : 255 + alternance rayures, flips >= 3 ; corner < th) ==");
  console.log("  " + JSON.stringify(zb));

  /* ══ S5 — ombres : shSoft + profil 9 points, key nu vs box90 ══ */
  const shadowRun = async mod => {
    await evalJs(`(()=>{
      const subj = Scene.subjects(UI.scene)[0];
      const L = UI.scene.elements.find(e => e.kind === "light");
      L._oMod = L.modifier; L._oX = L.x; L._oY = L.y; L._oRot = L.rot; L._oPow = L.power;
      L.modifier = ${JSON.stringify(mod)};
      L.x = subj.x + (${mod === "box90" ? 2.0 : 2.5}); L.y = subj.y + 0.2;
      L.rot = Math.atan2(subj.y - L.y, subj.x - L.x);
      L.power = 80; L.on = true; L.tilt = 20;
      UI.requestRender();
    })()`);
    await sleep(450);
    const s = JSON.parse(await evalJs(`(()=>{
      const subj = Scene.subjects(UI.scene)[0];
      const info = Light.faceInfo(UI.scene, subj);
      const cv = document.getElementById("subjectPreview");
      const c = cv.getContext("2d");
      const dpr = cv.width / cv.clientWidth;
      const w = cv.clientWidth, h = cv.clientHeight;
      const dt = c.getImageData(0, 0, cv.width, cv.height).data;
      const Y = (x, y) => { const i = (Math.round(y * dpr) * cv.width + Math.round(x * dpr)) * 4; return Math.round(0.2126 * dt[i] + 0.7152 * dt[i + 1] + 0.0722 * dt[i + 2]); };
      const cam = UI.scene.elements.find(e => e.kind === "camera");
      const av = (DATA.ASPECT_V && DATA.ASPECT_V[cam.aspect]) || 16 / 9;
      let fw = w * 0.94, fh = fw / av;
      if (fh > h * 0.94) { fh = h * 0.94; fw = fh * av; }
      const fr = { x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh };
      const d = Math.max(0.5, Math.hypot(cam.x - subj.x, cam.y - subj.y));
      const fov = Light.fovOf(cam);
      const visH = 2 * d * Math.tan(fov.v / 2);
      const headFrac = Math.min(Math.max((subj.headR || 0.105) * 2.3 / visH, 0.015), 0.7);
      const R = Math.min(Math.max(fh * headFrac / 2, fh * 0.07), fh * 0.31);
      const headH = Light.headHeightOf(subj);
      const cy = Math.min(Math.max(fr.y + fr.h / 2 + (cam.camHeight - headH) * fr.h / (2 * d * Math.tan(fov.v / 2)), fr.y + R * 0.62), fr.y + fr.h - R * 0.62);
      const cx = w / 2;
      const pts = [];
      for (let i = 0; i < 9; i++) pts.push(Y(cx + (i - 4) / 4 * R * 0.7, cy));
      return JSON.stringify({ shSoft: +(info.shSoft || 0).toFixed(3), keySoft: info.key ? +(info.key.soft || 0).toFixed(3) : null, pts, R: Math.round(R), cy: Math.round(cy) });
    })()`));
    return s;
  };
  const shA = await shadowRun("bare");
  const shB = await shadowRun("box90");
  const spread = p => Math.max(...p) - Math.min(...p);
  console.log("== S5 ombres (attendu : shA dense ~0,06 / étal large ; shB box90 ~0,88 / étal réduit) ==");
  console.log("  bare  " + JSON.stringify(shA) + " → étal " + spread(shA.pts));
  console.log("  box90 " + JSON.stringify(shB) + " → étal " + spread(shB.pts));
  /* Restauration caméra */
  await evalJs(`(()=>{
    const cam = UI.scene.elements.find(e => e.kind === "camera");
    if (cam._oIso !== undefined) { cam.iso = cam._oIso; cam.profile = cam._oProf; }
    UI.requestRender();
  })()`);

  /* ══ S6 — Octa Dome 60 ══ */
  const oc = JSON.parse(await evalJs(`(()=>{
    const mk = { modelId: "aputure-amaran-60d", modifier: "octa-dome-60", beamOverride: 0, power: 80, cct: 5600, gel: "none", silk: false, tilt: 18, rot: 0, height: 1.5, x: 0, y: 0, on: true };
    const r = Light.resolve(mk);
    return JSON.stringify({ spread: r.spread, size: r.size, gain: r.gain, nMod: DATA.MODIFIERS.length, inList: DATA.MODIFIERS.some(m => m.id === "octa-dome-60") });
  })()`));
  console.log("== S6 octa-dome-60 (attendu : 150 / 0,6 / 0,45 / 25 / true) ==");
  console.log("  " + JSON.stringify(oc));

  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });