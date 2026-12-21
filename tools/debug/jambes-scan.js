/* jambes-scan.js — diagnostic de l'échec probe-jambes en reg7 (phase 2)
   Reproduit p2 (3D assis chaise 0,45, scène dépouillée sujet+lumières) et
   déverse : géométrie, point gap, scan horizontal (yShin) et vertical
   (gapX), géométrie de chaque faisceau (dir, impact, largeur, pct, alpha,
   test point-dans-le-triangle au gap). Puis lumières éteintes, puis
   lumières retirées de la scène — gap + scans à chaque étape.
   Port 9396, profil .chrome-jambesdbg. Jetable (debug). */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9396;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..", "..");
const PROFILE = path.join(DIR, "tools", ".chrome-jambesdbg");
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
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(300);
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      const list = await res.json();
      const page = list.find(t => t.type === "page" && t.webSocketDebuggerUrl);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        ws.addEventListener("message", ev => {
          const m = JSON.parse(ev.data);
          if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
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

  await send("Runtime.enable");
  await sleep(3200);

  /* ── A : mise en place p2 + api d'échantillonnage ── */
  const setup = await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("pv3d").click();
    await sleep(500);
    const S = UI.scene;
    if (!window.__dbgEls) window.__dbgEls = S.elements.slice();
    const subj = S.elements.find(e => e.kind === "subject");
    subj.pose = "assis"; subj.seat = "";
    S.elements = window.__dbgEls.filter(e => e.kind === "subject" || e.kind === "light");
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
    const seatY = floorY - 0.45 * scaleY;
    const yShin = (seatY + floorY) / 2;
    const gapX = cx - legX * 0.45;

    window.__dbg = {
      S, subj, px, cx, floorY, scaleY, scaleX, shW, legX, seatY, yShin, gapX,
      render: async () => { UI.requestRender(); await sleep(450); },
      sample: () => px(gapX, yShin),
      hscan: () => { const o = []; for (let dx = -48; dx <= 48; dx += 4) o.push([dx, px(gapX + dx, yShin)]); return o; },
      vscan: () => { const o = []; for (let dy = -48; dy <= 24; dy += 4) o.push([dy, px(gapX, yShin + dy)]); return o; },
      setLights: on => { for (const el of S.elements) if (el.kind === "light") el.on = on; },
      stripLights: () => { S.elements = S.elements.filter(e => e.kind === "subject"); },
      restore: () => { S.elements = window.__dbgEls.slice(); },
      beams: () => {
        const info = Light.faceInfo(S, subj);
        const rot = subj.rot || 0;
        const rightX = -Math.sin(rot), rightY = Math.cos(rot);
        const faceX = Math.cos(rot), faceY = Math.sin(rot);
        const proj = el => {
          const dx = el.x - subj.x, dy = el.y - subj.y;
          const u = dx * rightX + dy * rightY, v = dx * faceX + dy * faceY;
          return { u: +u.toFixed(3), v: +v.toFixed(3), sx: cx - u * scaleX, py: floorY + v * scaleX * 0.22 };
        };
        const D2R = Math.PI / 180;
        const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
        const inTri = (pxx, pyy, x1, y1, x2, y2, x3, y3) => {
          const d1 = (pxx - x3) * (y1 - y3) - (x1 - x3) * (pyy - y3);
          const d2 = (pxx - x1) * (y2 - y1) - (x2 - x1) * (pyy - y1);
          const d3 = (pxx - x2) * (y3 - y2) - (x3 - x2) * (pyy - y2);
          const neg = (d1 < 0) || (d2 < 0) || (d3 < 0), pos = (d1 > 0) || (d2 > 0) || (d3 > 0);
          return !(neg && pos);
        };
        const out = [];
        for (const el of S.elements) {
          if (el.kind !== "light") continue;
          const p = proj(el);
          const c = info.contribs.find(q => q.el && q.el.id === el.id);
          const R = Light.resolve(el);
          const hy = p.py - (el.height || 2.2) * scaleY;
          const dAim = Math.min(R.poolDist, 9);
          const pa = proj({ x: el.x + R.dir.x * dAim, y: el.y + R.dir.y * dAim });
          const wAim = clamp(Math.tan(Math.min(R.spreadR / 2, 80 * D2R)) * dAim, 0.22, 2.6) * scaleX * 0.55;
          const a = 0.05 + 0.3 * clamp((c ? c.pct : 4) / 100, 0, 1);
          out.push({
            id: el.id, name: el.name, on: el.on !== false,
            x: el.x, y: el.y, rot: el.rot, height: el.height, modifier: el.modifier,
            pct: c ? +c.pct.toFixed(2) : null, col: c ? c.color : null,
            dir: [+R.dir.x.toFixed(3), +R.dir.y.toFixed(3)],
            pool: +R.poolDist.toFixed(2), spreadDeg: +(R.spreadR / D2R).toFixed(1),
            sx: Math.round(p.sx), hy: Math.round(hy),
            pasx: Math.round(pa.sx), papY: Math.round(pa.py), wAim: Math.round(wAim),
            a: +a.toFixed(3),
            inGap: inTri(gapX, yShin, p.sx, hy, pa.sx - wAim, pa.py, pa.sx + wAim, pa.py),
          });
        }
        return { geom: { w: Math.round(w), h: Math.round(h), dpr: +dpr.toFixed(3), cx: Math.round(cx), floorY: Math.round(floorY), scaleY: +scaleY.toFixed(2), scaleX: +scaleX.toFixed(2), shW: +shW.toFixed(2), legX: +legX.toFixed(2), seatY: Math.round(seatY), yShin: Math.round(yShin), gapX: +gapX.toFixed(2), gapDxLegEdge: +(gapX - (cx - legX + legX * 0.36 / 2)).toFixed(2) }, beams: out, total: +info.contribs.reduce((s, q) => s + Math.max(0, q.pct), 0).toFixed(2) };
      },
    };
    return JSON.stringify(window.__dbg.beams());
  })()`);
  console.log("-- A : setup + faisceaux ( lumières allumées ) --");
  console.log(JSON.parse(setup ? setup : "{}") && setup);

  /* ── B : scans ── */
  const scans = await evalJs(`JSON.stringify({ gap: window.__dbg.sample(), h: window.__dbg.hscan(), v: window.__dbg.vscan() })`);
  console.log("-- A2 : gap + scans --");
  console.log(scans);

  /* ── C : lumières éteintes ── */
  await evalJs(`(async () => { window.__dbg.setLights(false); await window.__dbg.render(); return JSON.stringify({ gap: window.__dbg.sample(), h: window.__dbg.hscan() }); })()`).then(r => {
    console.log("-- B : lumières ÉTEINTES --");
    console.log(r);
  });

  /* ── D : lumières retirées ── */
  await evalJs(`(async () => { window.__dbg.stripLights(); await window.__dbg.render(); return JSON.stringify({ gap: window.__dbg.sample(), h: window.__dbg.hscan(), beams: window.__dbg.beams().beams.length }); })()`).then(r => {
    console.log("-- C : lumières RETIRÉES --");
    console.log(r);
  });

  /* ── E : restauration (sanity) ── */
  await evalJs(`(async () => { window.__dbg.restore(); await window.__dbg.render(); return JSON.stringify({ gap: window.__dbg.sample() }); })()`).then(r => {
    console.log("-- D : restauré (sanity, = A attendu) --");
    console.log(r);
  });

  /* ── F : décomposition par faisceau + base ──
     Remet la scène dépouillée assis, puis échantillonne le gap :
     les deux faisceaux, Key seul, Contre seul, aucun — plus le resolve
     complet des deux lumières et l'élément démo d'origine. */
  const decomp = await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = window.__dbg.S, subj = window.__dbg.subj;
    S.elements = window.__dbgEls.filter(e => e.kind === "subject" || e.kind === "light");
    subj.pose = "assis"; subj.seat = "";
    const lights = S.elements.filter(e => e.kind === "light");
    const key = lights.find(l => /key/i.test(l.name)) || lights[0];
    const cont = lights.find(l => /contre|contrearim|fill/i.test(l.name)) || lights[1];
    const gap = () => window.__dbg.sample();
    const set = (k, c) => { if (key) key.on = !!k; if (cont) cont.on = !!c; };
    const out = {};
    set(true, true);  await window.__dbg.render(); out.both = gap();
    set(true, false); await window.__dbg.render(); out.keyOnly = gap();
    set(false, true); await window.__dbg.render(); out.contOnly = gap();
    set(false, false); await window.__dbg.render(); out.none = gap();
    set(true, true);  await window.__dbg.render();
    /* resolve complet des deux lumières */
    const D2R = Math.PI / 180;
    const res = l => { if (!l) return null; const R = Light.resolve(l);
      return { id: l.id, name: l.name, x: l.x, y: l.y, rot: l.rot, height: l.height,
        modifier: l.modifier, on: l.on, power: l.power, silk: l.silk, gel: l.gel,
        dir: [+R.dir.x.toFixed(4), +R.dir.y.toFixed(4)], poolDist: +R.poolDist.toFixed(3),
        spreadDeg: +(R.spreadR / D2R).toFixed(2), tilt: l.tilt, targetId: l.targetId || null }; };
    out.keyResolve = res(key); out.contResolve = res(cont);
    /* élément démo d'origine (avant dépouillement) pour comparaison */
    out.demoLights = window.__dbgEls.filter(e => e.kind === "light").map(l => ({ id: l.id, name: l.name, x: l.x, y: l.y, rot: l.rot, height: l.height, modifier: l.modifier, on: l.on }));
    return JSON.stringify(out);
  })()`);
  console.log("-- E : décomposition par faisceau --");
  console.log(decomp);

  /* ── G : les trois points gap vs les triangles de faisceau, allumées/éteintes ──
     p1 (debout, cx, hipY3+25), p2 (assis chaise, gapX, yShin), p3 (assis bar,
     gapX, yShinBar). Pour chaque : sample allumé + éteint, et test
     point-dans-triangle des deux lumières. Plus rot/pos du sujet. */
  const tri = await evalJs(`(async () => {
    const S = window.__dbg.S, subj = window.__dbg.subj, d = window.__dbg;
    const cx = d.cx, floorY = d.floorY, scaleY = d.scaleY, scaleX = d.scaleX;
    const shW = d.shW, legX = d.legX, gapX = d.gapX;
    /* headHeightOf dépend de la pose : debout d'abord pour hipY3 correct */
    subj.pose = "debout"; subj.seat = ""; await d.render();
    const headH3 = Light.headHeightOf(subj);
    const hipY3 = floorY - 0.46 * headH3 * scaleY;
    const seatYc = floorY - 0.45 * scaleY, yShinC = (seatYc + floorY) / 2;
    const seatYb = floorY - 0.75 * scaleY, footYb = floorY - 0.30 * scaleY, yShinB = (seatYb + footYb) / 2;
    const pts = { p1: [cx, hipY3 + 25], p2: [gapX, yShinC], p3: [gapX, yShinB] };
    const D2R = Math.PI / 180;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const inTri = (pxx, pyy, x1, y1, x2, y2, x3, y3) => {
      const d1 = (pxx - x3) * (y1 - y3) - (x1 - x3) * (pyy - y3);
      const d2 = (pxx - x1) * (y2 - y1) - (x2 - x1) * (pyy - y1);
      const d3 = (pxx - x2) * (y3 - y2) - (x3 - x2) * (pyy - y2);
      const neg = (d1 < 0) || (d2 < 0) || (d3 < 0), pos = (d1 > 0) || (d2 > 0) || (d3 > 0);
      return !(neg && pos);
    };
    const rot = subj.rot || 0;
    const rightX = -Math.sin(rot), rightY = Math.cos(rot), faceX = Math.cos(rot), faceY = Math.sin(rot);
    const proj = el => { const dx = el.x - subj.x, dy = el.y - subj.y;
      const u = dx * rightX + dy * rightY, v = dx * faceX + dy * faceY;
      return { sx: cx - u * scaleX, py: floorY + v * scaleX * 0.22 }; };
    const lights = S.elements.filter(e => e.kind === "light");
    const beams = lights.map(el => {
      const p = proj(el); const R = Light.resolve(el);
      const hy = p.py - (el.height || 2.2) * scaleY;
      const dAim = Math.min(R.poolDist, 9);
      const pa = proj({ x: el.x + R.dir.x * dAim, y: el.y + R.dir.y * dAim });
      const wAim = clamp(Math.tan(Math.min(R.spreadR / 2, 80 * D2R)) * dAim, 0.22, 2.6) * scaleX * 0.55;
      return { name: el.name, apex: [Math.round(p.sx), Math.round(hy)], impact: [Math.round(pa.sx), Math.round(pa.py)], wAim: Math.round(wAim),
        in: { p1: inTri(pts.p1[0], pts.p1[1], p.sx, hy, pa.sx - wAim, pa.py, pa.sx + wAim, pa.py),
              p2: inTri(pts.gapX, yShinC, p.sx, hy, pa.sx - wAim, pa.py, pa.sx + wAim, pa.py),
              p3: inTri(pts.p3[0], pts.p3[1], p.sx, hy, pa.sx - wAim, pa.py, pa.sx + wAim, pa.py) } };
    });
    /* samples : pose debout pour p1, assis chaise pour p2, assis bar pour p3 */
    const sampleAt = (x, y) => d.px(x, y);
    const setPose = async (pose, seat) => { subj.pose = pose; subj.seat = seat; await d.render(); };
    const out = { subjRot: +rot.toFixed(4), subjX: subj.x, subjY: subj.y, headH3: +headH3.toFixed(3), beams: beams, samples: {} };
    await setPose("debout", ""); out.samples.p1_on = sampleAt(pts.p1[0], pts.p1[1]);
    for (const el of lights) el.on = false; await d.render(); out.samples.p1_off = sampleAt(pts.p1[0], pts.p1[1]);
    for (const el of lights) el.on = true;
    await setPose("assis", ""); out.samples.p2_on = sampleAt(pts.p2[0], pts.p2[1]);
    for (const el of lights) el.on = false; await d.render(); out.samples.p2_off = sampleAt(pts.p2[0], pts.p2[1]);
    for (const el of lights) el.on = true;
    await setPose("assis", "stool-haut"); out.samples.p3_on = sampleAt(pts.p3[0], pts.p3[1]);
    for (const el of lights) el.on = false; await d.render(); out.samples.p3_off = sampleAt(pts.p3[0], pts.p3[1]);
    for (const el of lights) el.on = true; await d.render();
    return JSON.stringify(out);
  })()`);
  console.log("-- G : trois gaps vs triangles --");
  console.log(tri);

  ch.kill();
  process.exit(0);
}
main();