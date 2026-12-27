// R15 — sonde de diagnostic postures + calage visage (Chrome headless CDP).
// Ouvre http://127.0.0.1:8123/index.html et sonde, pour les SIX postures
// (debout, brasBas, brasCroises, assis, assisBrasBas, allonge) :
//   P0  bounds[pose] + POSE_ANCHORS[pose] (meshmannequin.boundsOf/anchorsOf)
//   P1  drawTop offscreen (plan) : silhouette alpha → bbox mèmiques + hr
//   P2  draw3d offscreen (vue 3D) : ancrages retournés vs attendus + bbox
//   P3  renderPreview direct par pose : écart yeux overlay (dbg.eyes) vs
//       yeux maillage (meyes) — tranche l'hyp 90 (écart 0 après calage fy)
//   P4  miroir : turn piloté via subj.rot (turn = camAz − rot) ; le signe de
//       (moyenne meyes.x − cx) doit suivre sign(turn) — rotY = +turn
// Port 9416, profil .chrome-r15. Sortie : tools/probe-r15-out.txt (stdout).
// Adapté de tools/_r14-app.js (boilerplate CDP identique).
'use strict';
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const PORT = 9416;
const PROF = path.join(os.tmpdir(), '.chrome-r15');
const URL0 = 'http://127.0.0.1:8123/index.html';
const POSES = ['debout', 'brasBas', 'brasCroises', 'assis', 'assisBrasBas', 'allonge'];

// ---------- chrome ----------
function killPort(port) {
  try {
    const out = spawnSync('netstat', ['-ano'], { encoding: 'utf8' });
    const re = new RegExp('TCP\\s+\\S+:' + port + '\\s+\\S+\\s+LISTENING\\s+(\\d+)');
    for (const line of (out.stdout || '').split('\n')) {
      const m = line.match(re);
      if (m) {
        spawnSync('taskkill', ['/F', '/T', '/PID', m[1]], { encoding: 'utf8' });
        console.log('[r15] tué pid', m[1], 'sur port', port);
      }
    }
  } catch (e) { console.log('[r15] killPort :', e.message); }
}
killPort(PORT);
try { fs.rmSync(PROF, { recursive: true, force: true }); } catch (e) { /* rien */ }
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const child = spawn(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROF}`,
  '--window-size=1680,1000', '--allow-file-access-from-files', '--no-first-run',
  '--force-device-scale-factor=1',
  'about:blank',
], { detached: true, stdio: 'ignore' });
child.on('error', (e) => console.log('[r15] spawn error :', e.message));
child.unref();
console.log('[r15] chrome spawné pid', child.pid);

// ---------- CDP ----------
function cdpConnect(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    let seq = 0;
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(typeof ev.data === 'string' ? ev.data : String(ev.data)); } catch (e) { return; }
      if (msg.id !== undefined && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    };
    ws.onerror = () => rej(new Error('ws error'));
    ws.onclose = () => { for (const r of pending.values()) r({ result: { result: { value: null }, __closed: true } }); pending.clear(); };
    ws.onopen = () => {
      const send = (method, params) => new Promise((res2) => {
        const id = ++seq; pending.set(id, res2);
        ws.send(JSON.stringify({ id, method, params: params || {} }));
      });
      res({ send, ws });
    };
  });
}

async function getPageWs() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      const list = await r.json();
      const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (page) return page.webSocketDebuggerUrl;
    } catch (e) { /* chrome pas encore levé */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('CDP introuvable');
}

async function evalJson(send, expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  if (r.result && r.result.result) return r.result.result.value;
  return "[exc] " + JSON.stringify(r.exceptionDetails || r).slice(0, 400);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- helpers in-app (injectés une fois) ----------
// __r15 : bbox silhouette (alpha) d'un canvas + rendu preview direct.
const HELPERS = `(function () {
  window.__r15 = {
    // bbox des pixels alpha > 60 d'un canvas (en px canvas)
    bbox: function (cv) {
      var ctx = cv.getContext("2d");
      var W = cv.width, H = cv.height;
      var d = ctx.getImageData(0, 0, W, H).data;
      var x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0;
      for (var y = 0; y < H; y++) {
        for (var x = 0; x < W; x++) {
          if (d[(y * W + x) * 4 + 3] > 60) {
            n++;
            if (x < x0) x0 = x; if (x > x1) x1 = x;
            if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
        }
      }
      return n ? { x0: x0, y0: y0, x1: x1, y1: y1, w: x1 - x0 + 1, h: y1 - y0 + 1, n: n } : null;
    },
    // rendu preview direct du sujet (pose posée sur S2)
    preview: function (pose, rotOff) {
      try {
        var store = Scene.loadStore();
        // boot : rien de persisté (current null) et S vit dans la closure UI
        // → repli sur la scène de démo (sujet + caméra + lumières)
        var S2 = (store && store.current && store.scenes[store.current])
          ? Scene.sanitize(store.scenes[store.current]) : null;
        if (!S2) S2 = Scene.sanitize(Scene.demoScene());
        if (!S2) return { err: "no scene (current=" + (store && store.current) + ")" };
        var subs = S2.elements.filter(function (e) { return e.kind === "subject"; });
        var cams = S2.elements.filter(function (e) { return e.kind === "camera"; });
        if (!subs.length) return { err: "no subject" };
        var s0 = subs[0];
        s0.pose = pose;
        // rot ABSOLU par appel (S2 peut être la scène vivante — sinon cumul)
        if (s0.__r15rot0 == null) s0.__r15rot0 = s0.rot || 0;
        s0.rot = s0.__r15rot0 + (rotOff || 0);
        var info2 = Light.faceInfo(S2, s0);
        var cvP = document.getElementById("subjectPreview");
        var c0 = cams.length ? cams[0] : null;
        if (c0) {
          var dx = c0.x - s0.x, dy = c0.y - s0.y, L = Math.hypot(dx, dy) || 1;
          c0.x = s0.x + dx / L * 1.6;
          c0.y = s0.y + dy / L * 1.6;
        }
        Render.renderPreview(cvP, S2, s0, info2, c0);
        var Lp = cvP._lp3d;
        if (!Lp) return { err: "no _lp3d" };
        // grandeurs dérivées (modèle parallaxe)
        var seatFP = (s0.pose === "assis" || s0.pose === "assisBrasBas")
          ? ((s0.seat && DATA.furnById[s0.seat] && DATA.furnById[s0.seat].seatH) || 0.45) : 0;
        var spP = MeshMannequin.scalePose(s0, seatFP);
        var AP = MeshMannequin.anchorsOf(spP.pose);
        var camH = (c0 && c0.camHeight) || 1.5;
        var Hh = Light.headHeightOf(s0);
        var d = 1.6;
        var fCss = Lp.pxm * d;
        var Zr = AP.eyeZ * spP.s;
        var par = (Hh - camH) * fCss * Zr / (d * (d - Zr));
        return {
          turn: +Lp.turn.toFixed(3),
          cx: Math.round(Lp.cx), cy: Math.round(Lp.cy), R: +Lp.R.toFixed(1),
          dbgY: Lp.dbg && Lp.dbg.eyes && Lp.dbg.eyes.length ? +Lp.dbg.eyes[0].y.toFixed(2) : null,
          dbgX: Lp.dbg && Lp.dbg.eyes && Lp.dbg.eyes.length ? +Lp.dbg.eyes[0].x.toFixed(2) : null,
          meY: Lp.eyes && Lp.eyes.length ? +Lp.eyes[0].y.toFixed(2) : null,
          meX0: Lp.eyes && Lp.eyes.length ? +Lp.eyes[0].x.toFixed(2) : null,
          meX1: Lp.eyes && Lp.eyes[1] ? +Lp.eyes[1].x.toFixed(2) : null,
          headTopY: Lp.headTopY != null ? +Lp.headTopY.toFixed(2) : null,
          headPx: Lp.headPx != null ? +Lp.headPx.toFixed(2) : null,
          pxm: Lp.pxm != null ? +Lp.pxm.toFixed(1) : null,
          mesh: !!Lp.mesh,
          camH: +camH.toFixed(2), Hh: +Hh.toFixed(3), s: +spP.s.toFixed(3),
          Zr: +Zr.toFixed(4), par: +par.toFixed(2),
          shiftP: Lp.cy != null && Lp.dbg && Lp.dbg.eyes && Lp.dbg.eyes.length ? +(Lp.cy - Lp.dbg.eyes[0].y).toFixed(2) : null,
        };
      } catch (e) {
        return { err: (e && e.message) || String(e), stack: (e && e.stack || "").split("\\n").slice(0, 3).join(" | ") };
      }
    },
  };
  return "ok";
})()`;

// ---------- P0/P1/P2 : sondes offscreen par pose ----------
function offscreenProbe(pose) {
  return `(function () {
    var POSE = ${JSON.stringify(pose)};
    var el = { pose: POSE, height: 1.736, headR: 0.105, seat: "" };
    var seated = (POSE === "assis" || POSE === "assisBrasBas");
    var seatH = seated ? 0.45 : 0;
    var out = { pose: POSE };
    // ---- P0 bounds + anchors ----
    var b = MeshMannequin.boundsOf(POSE);
    var AP = MeshMannequin.anchorsOf(POSE);
    out.bounds = b ? { x0: +b.x0.toFixed(3), x1: +b.x1.toFixed(3), y0: +b.y0.toFixed(3), y1: +b.y1.toFixed(3), z0: +b.z0.toFixed(3), z1: +b.z1.toFixed(3) } : null;
    out.anchors = { eye: AP.eye, base: AP.base, seg: +AP.seg.toFixed(3), anchorZ: AP.anchorZ, eyeZ: +AP.eyeZ.toFixed(3), topY: AP.topY, topZ: AP.topZ, topScreen: +AP.topScreen.toFixed(3), span: +AP.span.toFixed(3) };
    var scene = { elements: [] };
    // ---- P1 drawTop offscreen ----
    // drawTop dessine en coords LOCALES sous le transform du caller (cx/cy
    // informatifs) → translate au centre du canvas avant l'appel.
    var S = 200;
    var cvT = document.createElement("canvas");
    cvT.width = 460; cvT.height = 460;
    var ctxT = cvT.getContext("2d");
    ctxT.translate(230, 230);
    var hr = MeshMannequin.drawTop({ ctx: ctxT, cx: 230, cy: 230, rot: 0, S: S, el: el, scene: scene, info: null, dpr: 1, amb: 0.6, seatH: seatH });
    var bt = window.__r15.bbox(cvT);
    out.top = { hr: hr != null ? +hr.toFixed(1) : hr };
    if (bt) out.top.bbox = { wM: +(bt.w / S).toFixed(3), hM: +(bt.h / S).toFixed(3), x0: bt.x0, y0: bt.y0, x1: bt.x1, y1: bt.y1, n: bt.n };
    // ---- P2 draw3d offscreen ----
    var W = 800, H = 800, cx = 400, floorY = 720, scaleX = 130, scaleY = 130;
    var cv3 = document.createElement("canvas");
    cv3.width = W; cv3.height = H;
    var ctx3 = cv3.getContext("2d");
    var anch = MeshMannequin.draw3d({ ctx: ctx3, cx: cx, floorY: floorY, scaleX: scaleX, scaleY: scaleY, ox: 0, oy: 0, k: 1, el: el, scene: scene, info: null, dpr: 1, amb: 0.6, seatH: seatH, W: W, H: H });
    if (anch) {
      out.d3 = { headY: +anch.headY.toFixed(1), headR: +anch.headR.toFixed(1), shY: +anch.shY.toFixed(1), hipY: +anch.hipY.toFixed(1), seatY: anch.seatY != null ? +anch.seatY.toFixed(1) : null, stature: +anch.stature.toFixed(1), pose: anch.pose, mesh: anch.mesh };
      // attendu : headY = floorY − (AP.eye·s + yOff)·scaleY + AP.anchorZ·s·scaleX·0.22
      var sp = MeshMannequin.scalePose(el, seatH);
      var Hh = Light.headHeightOf(el);
      out.d3.eyeWorld = +((AP.eye * sp.s + sp.yOff)).toFixed(3);
      out.d3.Hh = +Hh.toFixed(3);
      out.d3.headYexp = +(floorY - (AP.eye * sp.s + sp.yOff) * scaleY + AP.anchorZ * sp.s * scaleX * 0.22).toFixed(1);
    } else out.d3 = null;
    var b3 = window.__r15.bbox(cv3);
    if (b3) out.d3bbox = { x0: b3.x0, y0: b3.y0, x1: b3.x1, y1: b3.y1, w: b3.w, h: b3.h };
    return JSON.stringify(out);
  })()`;
}

// ---------- P3/P4 : preview par pose ----------
function previewProbe(pose, rotOff) {
  return `window.__r15.preview(${JSON.stringify(pose)}, ${rotOff || 0})`;
}

(async () => {
  const wsUrl = await getPageWs();
  const { send, ws } = await cdpConnect(wsUrl);
  await send('Page.enable', {});
  await send('Page.navigate', { url: URL0 });

  let ready = false;
  for (let i = 0; i < 60; i++) {
    await wait(500);
    try {
      ready = await evalJson(send,
        '!!document.getElementById("plan") && typeof Render !== "undefined" && !!document.getElementById("subjectPreview") && (typeof MeshMannequin === "undefined" || MeshMannequin.ready() || MeshMannequin.error())');
    } catch (e) { /* navigation */ }
    if (ready) break;
  }
  console.log('[r15] ready =', ready);
  await wait(3000);

  const help = await evalJson(send, HELPERS);
  console.log('[r15] helpers :', help);

  // ---- P0/P1/P2 ----
  const res = {};
  for (const pose of POSES) {
    const raw = await evalJson(send, offscreenProbe(pose));
    let o;
    try { o = JSON.parse(raw); } catch (e) { o = { parseErr: String(raw).slice(0, 200) }; }
    res[pose] = o;
    console.log('== ' + pose + ' ==');
    console.log(JSON.stringify(o, null, 1));
  }

  // ---- P3 : écart overlay/mesh par pose (turn 0) ----
  console.log('== P3 ecarts overlay/mesh ==');
  const p3 = {};
  for (const pose of POSES) {
    const r = await evalJson(send, previewProbe(pose, 0));
    let o;
    try { o = typeof r === "string" ? JSON.parse(r) : r; } catch (e) { o = { parseErr: String(r).slice(0, 200) }; }
    p3[pose] = o;
    const ec = (o.dbgY != null && o.meY != null) ? +(o.dbgY - o.meY).toFixed(2) : null;
    console.log(pose + " : turn=" + o.turn + " cy=" + o.cy + " R=" + o.R + " shiftP=" + o.shiftP + " dbgY=" + o.dbgY + " meY=" + o.meY + " ecart=" + ec + " headTopY=" + o.headTopY + " headPx=" + o.headPx + " pxm=" + o.pxm + " camH=" + o.camH + " Hh=" + o.Hh + " s=" + o.s + " Zr=" + o.Zr + " par=" + o.par + (o.err ? " ERR " + o.err : ""));
  }

  // ---- P4 : miroir — turn ±1,1 via rot ----
  // turn = camAz − rot ; rot' = rot + rotOff → turn' = tb − rotOff → rotOff = tb − target.
  // Assertion invariante à cx : meanX(turn +1,1) − meanX(turn −1,1) > 0 avec
  // rotY = +turn (les yeux, à Z avant, migent vers +X quand sin(turn) > 0) ;
  // < 0 en miroir (rotY = −turn).
  console.log('== P4 miroir ==');
  const base = await evalJson(send, previewProbe('debout', 0));
  let bo;
  try { bo = typeof base === "string" ? JSON.parse(base) : base; } catch (e) { bo = { parseErr: String(base).slice(0, 200) }; }
  console.log('base debout : ' + JSON.stringify(bo));
  const tb = bo.turn || 0;
  const means = {};
  for (const target of [1.1, -1.1]) {
    const rotOff = tb - target;
    const r = await evalJson(send, previewProbe('debout', rotOff));
    let o;
    try { o = typeof r === "string" ? JSON.parse(r) : r; } catch (e) { o = { parseErr: String(r).slice(0, 200) }; }
    const meanX = (o.meX0 != null && o.meX1 != null) ? (o.meX0 + o.meX1) / 2 : null;
    means[target] = meanX;
    console.log('turn' + (target > 0 ? '+' : '−') + ' : rotOff=' + rotOff.toFixed(3) + ' turn=' + o.turn + ' meX0=' + o.meX0 + ' meX1=' + o.meX1 + ' meanX=' + (meanX != null ? meanX.toFixed(2) : '?') + ' cx=' + o.cx + ' sign(mean−cx)=' + (meanX != null ? Math.sign(meanX - o.cx) : '?'));
  }
  const delta = (means[1.1] != null && means[-1.1] != null) ? +(means[1.1] - means[-1.1]).toFixed(2) : null;
  console.log('P4 delta meanX(+1,1) − meanX(−1,1) = ' + delta + ' px — ' + (delta == null ? "?" : delta > 0 ? "> 0 : rotY = +turn ✓ (miroir corrigé)" : "< 0 : MIROIR (rotY = −turn) ✗"));

  // ---- ASSERTIONS (régression reg32 — exit 0/1) ----
  // par pose : bounds+anchors, headY = headYexp (< 1 px), eyeWorld = Hh
  // (< 0,01), écart overlay/mesh < 1,5 px (calage camH′) ; P4 : delta > 0.
  const bad = [];
  let nchk = 0;
  for (const pose of POSES) {
    const o = res[pose] || {};
    nchk++;
    if (!o.bounds || !o.anchors) bad.push(pose + ":bounds");
    nchk++;
    if (!o.d3 || Math.abs(o.d3.headY - o.d3.headYexp) > 1) bad.push(pose + ":headY");
    nchk++;
    if (!o.d3 || Math.abs(o.d3.eyeWorld - o.d3.Hh) > 0.01) bad.push(pose + ":eyeWorld");
    nchk++;
    const q = p3[pose] || {};
    if (q.dbgY == null || q.meY == null || Math.abs(q.dbgY - q.meY) > 1.5) bad.push(pose + ":ecart");
  }
  nchk++;
  if (!(delta > 0)) bad.push("P4:miroir");
  console.log("\nSONDES R15 : " + (nchk - bad.length) + "/" + nchk + (bad.length ? "  — KO : " + bad.join(", ") : "  ✓"));

  const errs = await evalJson(send, 'JSON.stringify((window.__appErrs || []).slice(0, 10))');
  console.log('[r15] __appErrs :', errs);

  ws.close();
  killPort(PORT);
  process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.log('[r15] fatal :', e.message); killPort(PORT); process.exit(1); });