/* probe-tablette.js — D6 tablette terrain (2026-12-20)
   Phase A (CDP, bureau 1680×1000) : tabbar cachée ; pinch OUT/IN via
     Input.dispatchTouchEvent (vrais pointeurs actifs → setPointerCapture
     légal) ; lever d'un doigt → plus de zoom ; pan 1 doigt tactile vide.
   Phase B (émulation 834×1112 mobile) : tabbar flex, statusbar cachée,
     cibles ≥ 44 px ; tiroirs palette/inspecteur escamotables (rects) ;
     tap tactile sur élément → insp-open auto ; onglet Scènes → modale ;
     tap vide → fermeture des tiroirs.
   Phase C : clearDeviceMetricsOverride → tabbar cachée de nouveau.
   Erreurs : Log.enable (level error) + window.onerror collecté.
   Port 9365, profil .chrome-probetablette. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9365;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probetablette");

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
  /* Touches réelles (pipeline d'input Chrome → pointeurs actifs) */
  const T = (type, pts) => send("Input.dispatchTouchEvent", {
    type,
    touchPoints: pts.map(p => ({ x: Math.round(p.x), y: Math.round(p.y), id: p.id })),
  });

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  /* ── Journal des pointeurs vus par le canvas (diagnostic) ── */
  parseOr(await evalJs(`(() => {
    window.__errs = [];
    window.addEventListener("error", e => window.__errs.push(String(e.message).slice(0, 120)));
    const cv = document.getElementById("plan");
    window.__pe = [];
    for (const t of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) {
      cv.addEventListener(t, e => {
        if (window.__pe.length < 300) window.__pe.push(t.slice(7).toUpperCase() + ":" + (e.pointerType === "mouse" ? "m" : "t") + e.pointerId);
      }, true);
    }
    return JSON.stringify({ ok: true });
  })()`));

  /* ══════════ Phase A : bureau 1680×1000 ══════════ */
  const A0 = parseOr(await evalJs(`(() => {
    const r = document.getElementById("plan").getBoundingClientRect();
    const v = UI.view;
    return JSON.stringify({
      tabbar: getComputedStyle(document.getElementById("tabbar")).display,
      rl: r.left, rt: r.top, rw: r.width, rh: r.height,
      s: v.scale, ox: v.ox, oy: v.oy,
    });
  })()`));
  console.log("-- A0 : état bureau --");
  console.log("   ", JSON.stringify(A0));

  const cx = A0.rl + A0.rw / 2, cy = A0.rt + A0.rh / 2 + 250;
  const x1a = cx - 180, x2a = cx - 60;          // d0 = 120, midpoint cx−120
  const x1b = cx - 300, x2b = cx + 60;          // d1 = 360 (×3), même midpoint
  /* Pinch OUT : 3 pas d'écartement */
  await T("touchStart", [{ x: x1a, y: cy, id: 1 }]); await sleep(80);
  await T("touchStart", [{ x: x1a, y: cy, id: 1 }, { x: x2a, y: cy, id: 2 }]); await sleep(80);
  for (const f of [1 / 3, 2 / 3, 1]) {
    await T("touchMove", [
      { x: x1a + (x1b - x1a) * f, y: cy, id: 1 },
      { x: x2a + (x2b - x2a) * f, y: cy, id: 2 },
    ]);
    await sleep(60);
  }
  const A1 = parseOr(await evalJs(`JSON.stringify({ s: UI.view.scale, ox: UI.view.ox, oy: UI.view.oy })`));
  /* Pinch IN : 3 pas de rapprochement */
  for (const f of [1 / 3, 2 / 3, 1]) {
    await T("touchMove", [
      { x: x1b + (x1a - x1b) * f, y: cy, id: 1 },
      { x: x2b + (x2a - x2b) * f, y: cy, id: 2 },
    ]);
    await sleep(60);
  }
  const A2 = parseOr(await evalJs(`JSON.stringify({ s: UI.view.scale })`));
  /* Lever les deux doigts : touchEnd [] = plus aucun point actif
     (sémantique CDP : touchPoints = état ACTIF après l'évènement) */
  await T("touchEnd", []); await sleep(100);
  /* Doigt seul : bouger sans pincer ne zoome plus.
     ox/oy relevés ici = baseline du pan (le doigt seul peut paner) */
  await T("touchStart", [{ x: x1a, y: cy, id: 1 }]); await sleep(80);
  await T("touchMove", [{ x: x1a + 80, y: cy, id: 1 }]); await sleep(80);
  const A3 = parseOr(await evalJs(`JSON.stringify({ s: UI.view.scale, ox: UI.view.ox, oy: UI.view.oy })`));
  await T("touchEnd", []); await sleep(100);
  /* Pan 1 doigt tactile sur zone vide (coin haut-gauche) */
  const px0 = A0.rl + 90, py0 = A0.rt + 90;
  await T("touchStart", [{ x: px0, y: py0, id: 1 }]); await sleep(80);
  await T("touchMove", [{ x: px0 + 40, y: py0 + 30, id: 1 }]); await sleep(80);
  await T("touchEnd", []); await sleep(120);
  const A4 = parseOr(await evalJs(`(() => {
    const v = UI.view;
    const pe = window.__pe.reduce((m, s) => { const k = s.slice(0, s.length - 1); m[k] = (m[k] || 0) + 1; return m; }, {});
    return JSON.stringify({ ox: v.ox, oy: v.oy, s: v.scale, pe, errs: window.__errs });
  })()`));
  const A = {
    tabbar: A0.tabbar,
    s0: A0.s, sOut: A1.s, sIn: A2.s, sAlone: A3.s,
    panDx: +(A4.ox - A3.ox).toFixed(1), panDy: +(A4.oy - A3.oy).toFixed(1),
    panZoomKept: A4.s === A3.s,
    pe: A4.pe, errsA: A4.errs,
  };
  console.log("-- A : bureau (pinch + pan tactile) --");
  console.log("   ", JSON.stringify(A));

  /* ══════════ Phase B : émulation tablette 834×1112 ══════════ */
  await send("Emulation.setDeviceMetricsOverride", { width: 834, height: 1112, deviceScaleFactor: 1, mobile: true });
  await sleep(700);

  const B1 = parseOr(await evalJs(`(() => {
    const tb = document.getElementById("tabbar"), st = document.getElementById("statusbar");
    const tp = document.getElementById("tabPal");
    const r = tb.getBoundingClientRect(), rp = tp.getBoundingClientRect();
    const pal = document.getElementById("palette").getBoundingClientRect();
    return JSON.stringify({
      tabbar: getComputedStyle(tb).display,
      status: getComputedStyle(st).display,
      tbH: +r.height.toFixed(1), tbBottom: +r.bottom.toFixed(1),
      btnH: +rp.height.toFixed(1),
      palLeft: +pal.left.toFixed(1), palW: +pal.width.toFixed(1),
      winH: window.innerHeight,
    });
  })()`));
  console.log("-- B1 : chrome tablette --");
  console.log("   ", JSON.stringify(B1));

  /* Tiroir palette : ouvrir (rect à l'écran + classe on), re-tap = fermer */
  await evalJs(`document.getElementById("tabPal").click(); JSON.stringify(1)`); await sleep(450);
  const B2 = parseOr(await evalJs(`(() => {
    const pal = document.getElementById("palette").getBoundingClientRect();
    return JSON.stringify({
      cls: document.body.classList.contains("pal-open"),
      on: document.getElementById("tabPal").classList.contains("on"),
      left: +pal.left.toFixed(1), w: +pal.width.toFixed(1),
    });
  })()`));
  await evalJs(`document.getElementById("tabPal").click(); JSON.stringify(1)`); await sleep(450);
  const B3 = parseOr(await evalJs(`JSON.stringify({ palOpen: document.body.classList.contains("pal-open") })`));
  console.log("-- B2/B3 : tiroir palette ouvrir/fermer --");
  console.log("   ", JSON.stringify({ ...B2, closedAgain: !B3.palOpen }));

  /* Tiroir inspecteur, puis exclusivité pal ↔ insp */
  await evalJs(`document.getElementById("tabInsp").click(); JSON.stringify(1)`); await sleep(450);
  const B4 = parseOr(await evalJs(`(() => {
    const sb = document.getElementById("sidebar").getBoundingClientRect();
    return JSON.stringify({
      cls: document.body.classList.contains("insp-open"),
      left: +sb.left.toFixed(1), right: +sb.right.toFixed(1), w: +sb.width.toFixed(1),
    });
  })()`));
  await evalJs(`document.getElementById("tabPal").click(); JSON.stringify(1)`); await sleep(450);
  const B5 = parseOr(await evalJs(`JSON.stringify({ pal: document.body.classList.contains("pal-open"), insp: document.body.classList.contains("insp-open") })`));
  console.log("-- B4/B5 : tiroir inspecteur + exclusivité --");
  console.log("   ", JSON.stringify({ ...B4, thenPal: B5 }));

  /* Fermer le tiroir palette laissé ouvert par B5 : sinon il recouvre
     le sujet (z-35, 320 px) et le tap tomberait à côté du canvas */
  await evalJs(`document.getElementById("tabPal").click(); JSON.stringify(1)`); await sleep(450);

  /* Tap tactile sur le sujet → insp-open auto + inspecteur rempli */
  const B6 = parseOr(await evalJs(`(() => {
    const cv = document.getElementById("plan");
    const r = cv.getBoundingClientRect();
    const v = UI.view;
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    if (!subj) return JSON.stringify({ err: "pas de sujet" });
    return JSON.stringify({ x: subj.x * v.scale + v.ox + r.left, y: subj.y * v.scale + v.oy + r.top });
  })()`));
  if (B6.err) { console.log("RAW: " + JSON.stringify(B6)); ch.kill(); process.exit(1); }
  await T("touchStart", [{ x: B6.x, y: B6.y, id: 1 }]); await sleep(90);
  await T("touchEnd", [{ x: B6.x, y: B6.y, id: 1 }]); await sleep(400);
  const B7 = parseOr(await evalJs(`JSON.stringify({
    insp: document.body.classList.contains("insp-open"),
    pal: document.body.classList.contains("pal-open"),
    type: (document.getElementById("inspectorType") || {}).textContent || "",
  })`));
  console.log("-- B6/B7 : tap sujet → inspecteur --");
  console.log("   ", JSON.stringify(B7));

  /* Onglet Scènes → modale, puis fermeture par [data-close] */
  await evalJs(`document.getElementById("tabScenes").click(); JSON.stringify(1)`); await sleep(400);
  const B8a = parseOr(await evalJs(`JSON.stringify({
    root: !document.getElementById("modalRoot").classList.contains("hidden"),
    modal: getComputedStyle(document.getElementById("modalScenes")).display !== "none",
  })`));
  await evalJs(`document.querySelector("#modalScenes [data-close]").click(); JSON.stringify(1)`); await sleep(350);
  const B8b = parseOr(await evalJs(`JSON.stringify({ hidden: document.getElementById("modalRoot").classList.contains("hidden") })`));
  console.log("-- B8 : onglet Scènes → modale --");
  console.log("   ", JSON.stringify({ ...B8a, closed: B8b.hidden }));

  /* Tiroir ouvert + tap vide (coin) → fermeture.
     État avant : insp-open (depuis B7) → tabPal bascule sur pal-open */
  await evalJs(`document.getElementById("tabPal").click(); JSON.stringify(1)`); await sleep(450);
  const B9a = parseOr(await evalJs(`JSON.stringify({ pal: document.body.classList.contains("pal-open"), insp: document.body.classList.contains("insp-open") })`));
  const rB = parseOr(await evalJs(`(() => { const r = document.getElementById("plan").getBoundingClientRect(); return JSON.stringify({ rl: r.left, rt: r.top, rw: r.width }); })()`));
  /* Coin HAUT-DROIT : le tiroir palette ouvert recouvre x 0-320,
     le tap doit tomber sur le canvas visible (et loin des éléments) */
  await T("touchStart", [{ x: rB.rl + rB.rw - 60, y: rB.rt + 60, id: 1 }]); await sleep(90);
  await T("touchEnd", []); await sleep(400);
  const B9 = parseOr(await evalJs(`JSON.stringify({
    pal: document.body.classList.contains("pal-open"),
    insp: document.body.classList.contains("insp-open"),
    type: (document.getElementById("inspectorType") || {}).textContent || "",
    pe: window.__pe.length, errs: window.__errs,
  })`));
  console.log("-- B9 : tap vide → tiroirs fermés --");
  console.log("   ", JSON.stringify({ b9a: B9a, ...B9 }));

  /* ══════════ Phase C : retour bureau ══════════ */
  await send("Emulation.clearDeviceMetricsOverride");
  await sleep(700);
  const C1 = parseOr(await evalJs(`JSON.stringify({ tabbar: getComputedStyle(document.getElementById("tabbar")).display })`));
  console.log("-- C : retour bureau --");
  console.log("   ", JSON.stringify(C1));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const expOut = Math.min(260, A.s0 * 3);          // pinch ×3, borné par zoomAt
  const ok =
    A.tabbar === "none" &&
    Math.abs(A.sOut - expOut) < 2 && Math.abs(A.sIn - A.sOut / 3) < 2 && Math.abs(A.sAlone - A.sIn) < 1e-9 &&
    Math.abs(A.panDx - 40) < 3 && Math.abs(A.panDy - 30) < 3 && A.panZoomKept &&
    A.errsA.length === 0 &&
    B1.tabbar === "flex" && B1.status === "none" && B1.btnH >= 44 && B1.tbH >= 44 && B1.tbBottom <= B1.winH + 1 &&
    B1.palLeft < 0 &&
    B2.cls === true && B2.on === true && B2.left >= -1 && B2.w >= 300 && B2.w <= 340 &&
    B3.palOpen === false &&
    B4.cls === true && B4.left > 400 && B4.right <= 835 && B4.w >= 300 &&
    B5.pal === true && B5.insp === false &&
    B7.insp === true && B7.pal === false && B7.type.indexOf("Sujet") === 0 &&
    B8a.root === true && B8a.modal === true && B8b.hidden === true &&
    B9a.pal === true && B9a.insp === false &&
    B9.pal === false && B9.insp === false && B9.type === "" && B9.errs.length === 0 &&
    C1.tabbar === "none" &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : tablette terrain D6 (tabbar, tiroirs, tap, pinch, pan, modale)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });