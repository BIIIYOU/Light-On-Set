/* probe-p4c.js — Plan : rotation canvas, murs courbes, underlay, calques
   (redo Blushtools P4c, 2026-12-25)
   scene.rot (rotation autour du centre de la salle, transform englobant le
   plan + rotation inverse dans s2w/w2s) ; scene.room.pts (polygone tracé à
   la place du rectangle) ; scene.underlay (photo sous-jacente) ; calques
   (el.layer + scene.layersHidden, œil dans la modale Plateau).
   La sonde vérifie :
   Phase 0 (node/vm) : newScene (rot 0, layersHidden []) ; sanitize —
     ancienne scène (défauts), scène complète (rot/calques/pts/underlay
     préservés), underlay sans src → null, room.pts invalide → null.
   Phase A  (CDP)    : sous-jacente dessinée (diff + pixel), murs courbes
     (coin hors polygone = fond, intérieur = sol), rotation 30° (diff +
     CLIC réel CDP sur le sujet tourné → inspecteur), calques masqués
     (diff + pixel sol + clic non sélectif), modale Plateau (rotation /
     murs / photo / calques), tracé fonctionnel (3 clics + Entrée →
     room.pts = 3 points).
   Port 9382, profil .chrome-probep4c. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9382;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probep4c");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (cond, label, val) => {
  if (!cond) fails++;
  console.log((cond ? "  [OK]   " : "  [FAIL] ") + label + (val !== undefined ? "  → " + val : ""));
};

/* ── Phase 0 : modèle de scène (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    /* 1 — scène vierge */
    const ns = Scene.newScene("t");
    const r1 = { rot: ns.rot, lh0: Array.isArray(ns.layersHidden) && ns.layersHidden.length === 0,
                 room: ns.room.w + "x" + ns.room.h };

    /* 2 — ancienne scène (sans rot/calques/underlay/pts) */
    const o = Scene.sanitize({ v: 1, name: "old", elements: [] });
    const r2 = { rot: o.rot, lh: o.layersHidden, ul: !o.underlay, pts: !o.room.pts };

    /* 3 — scène complète : tout est préservé */
    const s3 = Scene.sanitize({ v: 1, name: "n", elements: [], rot: 0.7,
      layersHidden: ["Rig", "Élec"],
      room: { w: 9, h: 6.5, fin: "blanc", pts: [[0, 0], [2, 0], [2, 2]] },
      underlay: { src: "a", x: 1, y: 1, w: 4, rot: 0.2, op: 0.5 } });
    const r3 = { rot: s3.rot, lh: s3.layersHidden.join("+"), pts: JSON.stringify(s3.room.pts),
                 ul: !!(s3.underlay && s3.underlay.src === "a") };

    /* 4 — underlay sans src → null ; room.pts invalide → null ; rot bizarre → 0 */
    const s4 = Scene.sanitize({ v: 1, name: "n2", elements: [], rot: "x",
      underlay: { w: 4 }, room: { w: 9, h: 6.5, pts: "abc" } });
    const r4 = { ul: !s4.underlay, pts: s4.room.pts === null, rot: s4.rot };

    JSON.stringify({ r1, r2, r3, r4 });
  `, ctx);
}

/* ── helpers CDP côté node ── */
async function clickAt(ws, send, x, y) {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}
async function keyAt(send, key, code, vk) {
  await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : modèle de scène (vm) --");
  console.log("   ", JSON.stringify(p0));
  ok(p0.r1.rot === 0 && p0.r1.lh0 === true && p0.r1.room === "9x6.5",
    "1 : newScene → rot 0, layersHidden [], salle 9×6,5", JSON.stringify(p0.r1));
  ok(p0.r2.rot === 0 && Array.isArray(p0.r2.lh) && p0.r2.ul === true && p0.r2.pts === true,
    "2 : ancienne scène → rot 0, layersHidden [], sous-jacente et pts absents", JSON.stringify(p0.r2));
  ok(p0.r3.rot === 0.7 && p0.r3.lh === "Rig+Élec" && p0.r3.pts === "[[0,0],[2,0],[2,2]]" && p0.r3.ul === true,
    "3 : scène complète → rot/calques/pts/underlay préservés", JSON.stringify(p0.r3));
  ok(p0.r4.ul === true && p0.r4.pts === true && p0.r4.rot === 0,
    "4 : underlay sans src → null · pts invalide → null · rot « x » → 0", JSON.stringify(p0.r4));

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

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  /* ── Phase A : plan (CDP) ── */
  const helpers = await evalJs(`(() => {
    const cv = document.getElementById("plan");
    window.__g = cv.getContext("2d", { willReadFrequently: true });
    window.__cv = cv;
    window.__snap = () => window.__g.getImageData(0, 0, cv.width, cv.height).data;
    window.__diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4)
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++;
      return n;
    };
    window.__at = (wx, wy) => {
      const v = UI.view, S = UI.scene;
      const b = { x: wx * v.scale + v.ox, y: wy * v.scale + v.oy };
      const th = S.rot || 0;
      let px = b.x, py = b.y;
      if (th) {
        const c = { x: S.room.w / 2 * v.scale + v.ox, y: S.room.h / 2 * v.scale + v.oy };
        const dx = b.x - c.x, dy = b.y - c.y, cs = Math.cos(th), sn = Math.sin(th);
        px = c.x + dx * cs - dy * sn; py = c.y + dx * sn + dy * cs;
      }
      const d = window.__snap();
      const i = ((Math.round(py) * cv.width) + Math.round(px)) * 4;
      return [d[i], d[i + 1], d[i + 2], Math.round(px), Math.round(py)];
    };
    window.__rect = () => { const r = cv.getBoundingClientRect(); return { l: r.left, t: r.top }; };
    window.__st = {};
    return "OK";
  })()`);
  if (helpers !== "OK") { console.log("RAW helpers: " + helpers); ch.kill(); process.exit(1); }

  /* A1 — scène de base (faisceaux/ombres coupés : pixels propres) */
  const a1 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    S.elements = [];
    const put = (kind, id, x, y) => { const e = DATA.makeElement(kind, id, x, y); S.elements.push(e); return e; };
    put("subject", DATA.SUBJECTS[0].id, 4.5, 3.25);
    const l = put("light", "de-sisti-f20-d", 2.5, 2.5);
    l.pwrMode = "secteur"; l.power = 100;
    S.settings.beams = false; S.settings.shadows = false;
    UI.requestRender(); await sleep(500);
    window.__st.s0 = window.__snap();
    return JSON.stringify({ subjId: DATA.SUBJECTS[0].id });
  })()`));
  const subjId = a1.subjId;

  /* A2 — photo sous-jacente */
  const a2 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const c2 = document.createElement("canvas"); c2.width = 64; c2.height = 64;
    const g2 = c2.getContext("2d"); g2.fillStyle = "#2a4a6a"; g2.fillRect(0, 0, 64, 64);
    S.underlay = { src: c2.toDataURL("image/png"), x: 1, y: 1, w: 7, rot: 0, op: 1 };
    UI.requestRender(); await sleep(700);
    window.__st.s1 = window.__snap();
    return JSON.stringify({
      diff: window.__diff(window.__st.s0, window.__st.s1),
      px: window.__at(6.5, 4.8)
    });
  })()`));

  /* A3 — murs courbes (polygone) */
  const a3 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    S.underlay = null;
    S.settings.grid = false;
    S.room.pts = [[1, 1], [8, 1], [8, 5.5], [1, 5.5]];
    UI.requestRender(); await sleep(450);
    window.__st.s2 = window.__snap();
    return JSON.stringify({
      diff: window.__diff(window.__st.s1, window.__st.s2),
      out: window.__at(0.4, 0.4),
      inn: window.__at(3.1, 2.2)
    });
  })()`));

  /* A4 — rotation 30° */
  const a4 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    S.rot = Math.PI / 6;
    UI.requestRender(); await sleep(450);
    window.__st.s3 = window.__snap();
    const r = window.__cv.getBoundingClientRect();
    const sp = window.__at(4.5, 3.25);
    return JSON.stringify({
      diff: window.__diff(window.__st.s2, window.__st.s3),
      sx: r.left + sp[3], sy: r.top + sp[4]
    });
  })()`));

  /* clic réel CDP sur le sujet TOURNÉ → inspecteur = sujet */
  await clickAt(ws, send, a4.sx, a4.sy);
  await sleep(400);
  const selRot = JSON.parse(await evalJs(`JSON.stringify({
    kind: (document.querySelector(".it-kind") || {}).textContent || ""
  })`));

  /* retour rot 0 + désélection (Échap) */
  await keyAt(send, "Escape", "Escape", 27);
  await sleep(250);
  const a5 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    S.rot = 0;
    UI.requestRender(); await sleep(450);
    window.__st.s3b = window.__snap();
    /* calques : sujet + lumière en « Rig », masqué */
    for (const e of S.elements) if (e.kind === "subject" || e.kind === "light") e.layer = "Rig";
    S.layersHidden = ["Rig"];
    UI.requestRender(); await sleep(450);
    window.__st.s4 = window.__snap();
    const r = window.__cv.getBoundingClientRect();
    const sp = window.__at(4.5, 3.25);
    return JSON.stringify({
      diff: window.__diff(window.__st.s3b, window.__st.s4),
      px: window.__at(4.5, 3.25),
      cx: r.left + sp[3], cy: r.top + sp[4]
    });
  })()`));

  /* clic sur le sujet MASQUÉ → pas de sélection */
  await clickAt(ws, send, a5.cx, a5.cy);
  await sleep(400);
  const selHid = JSON.parse(await evalJs(`JSON.stringify({
    kind: (document.querySelector(".it-kind") || {}).textContent || ""
  })`));

  /* A6 — modale Plateau (rotation / murs / photo / calques) + tracé */
  const a6 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("btnRoom").click(); await sleep(350);
    const t = (document.getElementById("roomBody") || {}).textContent || "";
    const out = {
      rot: t.indexOf("Rotation du plan") >= 0,
      murs: t.indexOf("Murs courbes") >= 0,
      photo: t.indexOf("Photo sous-jacente") >= 0,
      calques: t.indexOf("Calques") >= 0 && t.indexOf("Rig") >= 0
    };
    document.getElementById("roomTrace").click();   /* ferme la modale, mode tracé */
    await sleep(300);
    return JSON.stringify(out);
  })()`));

  /* 3 clics + Entrée → room.pts */
  const rect = JSON.parse(await evalJs(`JSON.stringify(window.__rect())`));
  for (const [px, py] of [[250, 220], [600, 180], [700, 450]]) {
    await clickAt(ws, send, rect.l + px, rect.t + py);
    await sleep(200);
  }
  await keyAt(send, "Enter", "Enter", 13);
  await sleep(450);
  const a7 = JSON.parse(await evalJs(`JSON.stringify({ pts: UI.scene.room.pts })`));

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

  console.log("-- A : plan (CDP) --");
  for (const [nm, o] of [["a1", a1], ["a2", a2], ["a3", a3], ["a4", a4], ["selRot", selRot], ["a5", a5], ["selHid", selHid], ["a6", a6], ["a7", a7]])
    console.log("    " + nm + " : " + JSON.stringify(o));

  ok(a2.diff > 500, "sous-jacente : diff > 500 px", a2.diff);
  ok(Math.abs(a2.px[0] - 42) <= 30 && Math.abs(a2.px[1] - 74) <= 30 && Math.abs(a2.px[2] - 106) <= 30,
    "sous-jacente : pixel (6,5 ; 4,8) ≈ #2a4a6a", a2.px.slice(0, 3).join(","));
  ok(a3.diff > 1000, "murs courbes : diff > 1000 px", a3.diff);
  ok(Math.abs(a3.out[0] - 14) <= 8 && Math.abs(a3.out[1] - 16) <= 8 && Math.abs(a3.out[2] - 19) <= 8,
    "murs courbes : coin (0,4 ; 0,4) hors polygone = fond", a3.out.slice(0, 3).join(","));
  ok(Math.abs(a3.inn[0] - 24) <= 8 && Math.abs(a3.inn[1] - 27) <= 8 && Math.abs(a3.inn[2] - 33) <= 8,
    "murs courbes : (3,1 ; 2,2) dans le polygone = sol", a3.inn.slice(0, 3).join(","));
  ok(a4.diff > 2000, "rotation 30° : diff > 2000 px", a4.diff);
  ok(selRot.kind.indexOf(subjId) >= 0, "rotation : clic réel sur le sujet tourné → sélection", selRot.kind.slice(0, 40));
  ok(a5.diff > 300, "calques masqués : diff > 300 px (sujet + lumière + faisceaux hors) ", a5.diff);
  ok(Math.abs(a5.px[0] - 24) <= 10 && Math.abs(a5.px[1] - 27) <= 10 && Math.abs(a5.px[2] - 33) <= 10,
    "calques masqués : (4,5 ; 3,25) = sol (sujet disparu)", a5.px.slice(0, 3).join(","));
  ok(selHid.kind === "", "calque masqué : clic non sélectif", JSON.stringify(selHid.kind.slice(0, 30)));
  ok(a6.rot === true && a6.murs === true && a6.photo === true && a6.calques === true,
    "modale Plateau : rotation + murs courbes + photo + calques (Rig)", JSON.stringify(a6));
  ok(Array.isArray(a7.pts) && a7.pts.length === 3 && a7.pts.every(p => p.length === 2 && p.every(Number.isFinite)),
    "tracé : 3 clics + Entrée → room.pts 3 points", JSON.stringify(a7.pts));
  ok(pageErrors.length === 0, "0 erreur page", pageErrors.length + (pageErrors.length ? " : " + pageErrors.join(" | ") : ""));

  console.log("\nVERDICT : " + (fails === 0 ? "VERT — plan P4c intégré (rotation, murs courbes, underlay, calques)" : fails + " ÉCHEC(S)"));
  process.exit(fails === 0 ? 0 : 1);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });