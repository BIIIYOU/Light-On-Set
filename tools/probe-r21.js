/* probe-r21.js — sondes de régression R21 câbles Blushtools (2026-12-28)
   9 checks :
     P1  scène de test posée (room 10×8, 2 câbles droits : cord + feed)
     P2  profil pointillé du cœur [6,5] (alternances + contraste halo/cœur)
     P3  teinte ambre « cable » (#d9b36a : r > g > b aux sommets)
     P4  teinte jade « feed » (#45c4b0 : g > r aux sommets)
     P5  anim « courant » — les tirets bougent en ~220 ms (offsets Blush)
     P6  aimant cabpt — point traîné à 0,15 m du sud → face mur ±0,04
     P7  aimant cabdraw — tracé le long du mur est → pts sur la face,
         extrémité ancrée (Blush ba), anneau mag pendant le tracé
     P8  aucune exception page pendant le run
   Harness : Chrome headless CDP port 9435, profil .chrome-r21 (neuf à
   chaque run), file:///index.html.
   Usage : node tools/probe-r21.js   (~25 s) — exit 0 si tout passe. */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9435;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r21");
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

  let n = 0, ok = 0;
  const check = (name, pass, detail) => {
    n++;
    if (pass) ok++;
    console.log("  " + (pass ? "✓" : "✗") + " " + name.padEnd(52) + (detail === undefined ? "" : String(detail).slice(0, 90)));
  };
  const js = async expr => {
    const raw = await evalJs(expr);
    if (typeof raw !== "string") return { __raw: raw };
    if (raw.startsWith("EVAL-ERROR")) return { __err: raw.slice(0, 300) };
    try { return JSON.parse(raw); } catch (e) { return { __val: raw }; }
  };

  await send("Runtime.enable");
  await sleep(3600);   /* boot + GLB maille */

  /* ══ P1 : scène de test — room 10×8, câbles droits ══ */
  const o1 = await js(`(async function(){
    const S = UI.scene;
    S.room = Object.assign({}, S.room, { w: 10, h: 8, pts: null });
    S.elements = [];
    S.cables = [
      { id: "t1", pts: [[1,2],[4.5,2],[8,2]], from: "", to: "", hide: false, kind: "cord" },
      { id: "t2", pts: [[1,5],[8,5]], from: "", to: "", hide: false, kind: "feed" }
    ];
    if (S.settings) { S.settings.grid = false; S.settings.power = true; }
    UI.requestRender();
    await new Promise(r => setTimeout(r, 450));
    const cv = document.getElementById("plan");
    const rct = cv.getBoundingClientRect();
    return JSON.stringify({ k: cv.width / rct.width, cw: cv.width, scale: UI.view.scale,
      y2: +window.__w2s(4.5, 2).y.toFixed(1), n: S.cables.length });
  })()`);
  check("P1 scène posée (room 10×8, 2 câbles)", !o1.__err && o1.k > 0 && o1.scale > 20 && o1.n === 2,
    o1.__err || ("k " + o1.k + " scale " + o1.scale + " y2 " + o1.y2));

  /* ══ P2-P5 : profil pointillé, teintes, anim ══ */
  const o2 = await js(`(async function(){
    const cv = document.getElementById("plan");
    const rct = cv.getBoundingClientRect();
    const k = cv.width / rct.width;
    const ctx2 = cv.getContext("2d");
    const rowProf = (wy, wx0, wx1) => {
      const q0 = window.__w2s(wx0, wy), q1 = window.__w2s(wx1, wy);
      const y = Math.round(q0.y * k);
      const x0 = Math.round(q0.x * k), x1 = Math.round(q1.x * k);
      const w = x1 - x0 + 1;
      const d = ctx2.getImageData(x0, y - 1, w, 3).data;
      const out = [];
      for (let i = 0; i < w; i++) {
        let r = 0, g = 0, b = 0;
        for (let j = 0; j < 3; j++) { const o = (j * w + i) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2]; }
        out.push([r / 3, g / 3, b / 3]);
      }
      return out;
    };
    const stats = pr => {
      let mn = 1e9, mx = -1e9, sum = 0;
      for (const c of pr) { sum += c[0]; if (c[0] < mn) mn = c[0]; if (c[0] > mx) mx = c[0]; }
      const mean = sum / pr.length;
      let trans = 0, side = 0;
      for (const c of pr) { const s = c[0] > mean ? 1 : -1; if (side && s !== side) trans++; side = s; }
      const peaks = pr.map((c, i) => [i, +c[0].toFixed(1), +c[1].toFixed(1), +c[2].toFixed(1)])
        .sort((a, b) => b[1] - a[1]).slice(0, 12);
      return { mn: +mn.toFixed(1), mx: +mx.toFixed(1), mean: +mean.toFixed(1), trans: trans, peaks: peaks, n: pr.length };
    };
    const p1 = rowProf(2, 1.15, 7.85);
    const p2 = rowProf(5, 1.15, 7.85);
    /* P5 : les tirets circulent — re-mesure 220 ms plus tard */
    await new Promise(r => setTimeout(r, 220));
    const p1b = rowProf(2, 1.15, 7.85);
    let moved = 0;
    for (let i = 0; i < p1.length; i++) if (Math.abs(p1[i][0] - p1b[i][0]) >= 8) moved++;
    return JSON.stringify({ s1: stats(p1), s2: stats(p2), moved: moved });
  })()`);
  const s1 = o2.s1 || {}, s2 = o2.s2 || {};
  check("P2 cœur pointillé : alternances ≥ 25", s1.trans >= 25, "trans " + s1.trans + " sur " + s1.n + " px");
  check("P2 contraste cœur/halo : max/min ≥ 1,5", s1.mx >= 1.5 * Math.max(s1.mn, 1), s1.mn + " → " + s1.mx);
  const t1p = s1.peaks && s1.peaks[0];
  check("P3 teinte ambre cord : r > g > b au sommet", t1p && t1p[1] > t1p[2] && t1p[2] > t1p[3] && (t1p[1] - t1p[3]) >= 15,
    t1p ? ("rgb " + t1p[1] + "/" + t1p[2] + "/" + t1p[3]) : "?");
  const t2p = s2.peaks && s2.peaks[0];
  check("P4 teinte jade feed : g > r + 15 au sommet", t2p && (t2p[2] - t2p[1]) >= 15,
    t2p ? ("rgb " + t2p[1] + "/" + t2p[2] + "/" + t2p[3]) : "?");
  check("P5 anim courant : ≥ 20 % des px changent en 220 ms", o2.moved >= 0.2 * (s1.n || 1),
    o2.moved + "/" + s1.n + " px");

  /* ══ P6 : aimant cabpt — poignée traînée vers le mur sud ══ */
  const o6 = await js(`(async function(){
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const rct = cv.getBoundingClientRect();
    const pe = (type, x, y) => new PointerEvent(type, { bubbles: true, cancelable: true,
      clientX: rct.left + x, clientY: rct.top + y, button: 0, buttons: 1,
      pointerType: "mouse", pointerId: 1, isPrimary: true });
    const q = window.__w2s(4.5, 2);
    cv.dispatchEvent(pe("pointerdown", q.x, q.y));
    cv.dispatchEvent(pe("pointerup", q.x, q.y));
    await new Promise(r => setTimeout(r, 150));
    cv.dispatchEvent(pe("pointerdown", q.x, q.y));
    const t = window.__w2s(4.5, 0.15);
    cv.dispatchEvent(pe("pointermove", t.x, t.y));
    cv.dispatchEvent(pe("pointerup", t.x, t.y));
    await new Promise(r => setTimeout(r, 250));
    const cab = S.cables.find(c => c.id === "t1");
    return JSON.stringify({ p1: cab.pts[1], gap: +(4 / UI.view.scale).toFixed(3), scale: UI.view.scale });
  })()`);
  check("P6 aimant cabpt : point sur la face sud (y ≈ gap)", !o6.__err && Math.abs(o6.p1[1] - o6.gap) <= 0.04 && Math.abs(o6.p1[0] - 4.5) <= 0.03,
    o6.__err || ("p1 " + JSON.stringify(o6.p1) + " gap " + o6.gap));

  /* ══ P7 : aimant cabdraw — tracé le long du mur est ══ */
  const o7 = await js(`(async function(){
    const S = UI.scene;
    const cv = document.getElementById("plan");
    const rct = cv.getBoundingClientRect();
    const pe = (type, x, y) => new PointerEvent(type, { bubbles: true, cancelable: true,
      clientX: rct.left + x, clientY: rct.top + y, button: 0, buttons: 1,
      pointerType: "mouse", pointerId: 2, isPrimary: true });
    const btn = document.getElementById("btnCable");
    if (!btn) return JSON.stringify({ err: "btnCable absent" });
    btn.click();
    await new Promise(r => setTimeout(r, 200));
    const q0 = window.__w2s(9.85, 3);
    cv.dispatchEvent(pe("pointerdown", q0.x, q0.y));
    await new Promise(r => setTimeout(r, 60));
    /* anneau aimant pendant le tracé (cd.mag) */
    let magSeen = false;
    const q1 = window.__w2s(9.85, 3.4);
    cv.dispatchEvent(pe("pointermove", q1.x, q1.y));
    await new Promise(r => setTimeout(r, 80));
    const cdNow = window.__cabDrawGet ? window.__cabDrawGet() : null;
    magSeen = !!(cdNow && cdNow.mag);
    for (const yy of [3.8, 4.2]) {
      const q = window.__w2s(9.85, yy);
      cv.dispatchEvent(pe("pointermove", q.x, q.y));
      await new Promise(r => setTimeout(r, 60));
    }
    const ql = window.__w2s(9.85, 4.2);
    cv.dispatchEvent(pe("pointerup", ql.x, ql.y));
    await new Promise(r => setTimeout(r, 300));
    const t3 = S.cables.find(c => c.id !== "t1" && c.id !== "t2");
    return JSON.stringify({ pts: t3 ? t3.pts : null, gap: +(4 / UI.view.scale).toFixed(3), magSeen: magSeen });
  })()`);
  const xf = o7.pts ? 10 - o7.gap : 0;
  const allOnFace = o7.pts && o7.pts.every(p => Math.abs(p[0] - xf) <= 0.04 && p[1] >= 2.9 && p[1] <= 4.35);
  check("P7 aimant cabdraw : tracé entier sur la face est", !o7.err && !o7.__err && !!o7.pts && allOnFace,
    o7.err || o7.__err || JSON.stringify(o7.pts));
  check("P7b anneau aimant vu pendant le tracé", o7.magSeen === true, "mag " + o7.magSeen);

  /* ══ P8 : aucune exception page ══ */
  check("P8 aucune exception page", pageErrors.length === 0,
    pageErrors.length + " : " + pageErrors.slice(0, 2).join(" | ").slice(0, 80));

  console.log("");
  console.log("R21-SONDES : " + ok + "/" + n + (ok === n ? "  ✓" : "  ✗"));
  ch.kill();
  process.exit(ok === n ? 0 : 1);
}

main().catch(e => { console.error("FATAL", e); process.exit(1); });