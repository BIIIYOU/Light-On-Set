/* probe-p4d.js — Export & UI : photométrie, ligne miroir, échelle matériel,
   thèmes +4, polices, feuilles 1/2/4-up (redo Blushtools P4d, 2026-12-25)
   DATA.PHOTO (table candela Blushtools) + photoOf ; scene.mirrorLine
   (""|lr|ud|shot, drawMirrorLine renderPlan) ; scene.fixtureScale (0.5-2,
   scale drawElement gear/light) ; thèmes graphite/tungsten/blueprint/menthol
   + select 14 polices système ; feuilles d'export composites (dlSheet).
   La sonde vérifie :
   Phase 0 (node/vm) : PHOTO 224 entrées + photoOf (match/def/null) ;
     newScene (mirrorLine "", fixtureScale 1) ; sanitize ancienne scène
     (défauts) ; sanitize complète (shot préservé, 9 → 2, "zz" → "", 0.1 → 0.5).
   Phase A  (CDP)    : ligne miroir lr/ud/shot (diff + pixels bleus des
     pointillés) + extinction ; fixtureScale 2× (diff) ; inspecteur lumière
     (section Photométrie) ; thème graphite (data-theme + meta + --bg +
     localStorage) ; police mono (14 options + --font + localStorage) ;
     modale Plateau (Ligne miroir + Échelle matériel) ; feuilles 1-up et
     4-up (window.__lastSheet) ; 0 erreur page.
   Port 9383, profil .chrome-probep4d. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9383;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probep4d");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0;
const ok = (cond, label, val) => {
  if (!cond) fails++;
  console.log((cond ? "  [OK]   " : "  [FAIL] ") + label + (val !== undefined ? "  → " + val : ""));
};

/* ── Phase 0 : données + modèle (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    /* 1 — table photométrique + recherche */
    const p1 = {
      n: DATA.PHOTO.length,
      storm: (() => { const e = DATA.photoOf("IdeaStorm 1200x"); return e ? e.def + ":" + e.open.cd : "null"; })(),
      inconnu: DATA.photoOf("n importe quoi"),
      vide: DATA.photoOf(""),
    };

    /* 2 — scène vierge */
    const ns = Scene.newScene("t");
    const p2 = { ml: ns.mirrorLine, fs: ns.fixtureScale };

    /* 3 — ancienne scène (sans mirrorLine/fixtureScale) */
    const o = Scene.sanitize({ v: 1, name: "old", elements: [] });
    const p3 = { ml: o.mirrorLine, fs: o.fixtureScale };

    /* 4 — complète : valeurs valides préservées, bornes appliquées */
    const s4a = Scene.sanitize({ v: 1, name: "n", elements: [], mirrorLine: "shot", fixtureScale: 1.5 });
    const s4b = Scene.sanitize({ v: 1, name: "n2", elements: [], mirrorLine: "zz", fixtureScale: 9 });
    const s4c = Scene.sanitize({ v: 1, name: "n3", elements: [], mirrorLine: "lr", fixtureScale: 0.1 });
    const p4 = { a: s4a.mirrorLine + ":" + s4a.fixtureScale, b: s4b.mirrorLine + ":" + s4b.fixtureScale,
                 c: s4c.mirrorLine + ":" + s4c.fixtureScale };

    JSON.stringify({ p1, p2, p3, p4 });
  `, ctx);
}

/* ── helpers CDP côté node ── */
async function clickAt(ws, send, x, y) {
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : données + modèle (vm) --");
  console.log("   ", JSON.stringify(p0));
  ok(p0.p1.n === 224 && p0.p1.storm === "refl45:80360" && p0.p1.inconnu === null && p0.p1.vide === null,
    "1 : PHOTO 224 entrées · photoOf storm → refl45 80360 · inconnu/vide → null", JSON.stringify(p0.p1));
  ok(p0.p2.ml === "" && p0.p2.fs === 1,
    "2 : newScene → mirrorLine \"\", fixtureScale 1", JSON.stringify(p0.p2));
  ok(p0.p3.ml === "" && p0.p3.fs === 1,
    "3 : ancienne scène → mirrorLine \"\", fixtureScale 1", JSON.stringify(p0.p3));
  ok(p0.p4.a === "shot:1.5" && p0.p4.b === ":2" && p0.p4.c === "lr:0.5",
    "4 : sanitize → shot:1.5 préservé · zz:9 → :2 · lr:0.1 → lr:0.5", JSON.stringify(p0.p4));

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

  /* ── Phase A : plan + chrome (CDP) ── */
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
      const v = UI.view;
      const px = Math.round(wx * v.scale + v.ox), py = Math.round(wy * v.scale + v.oy);
      const d = window.__snap();
      const i = (py * cv.width + px) * 4;
      return [d[i], d[i + 1], d[i + 2], px, py];
    };
    /* pixels « bleus miroir » (pointillés rgba(122,158,214)) dans une boîte
       rad px autour d'un point monde — le sol (24,27,33) et le sujet
       (rouge > bleu) sont exclus par b > r+25 && b > 90. */
    window.__blueBox = (wx, wy, rad) => {
      const v = UI.view;
      const px = Math.round(wx * v.scale + v.ox), py = Math.round(wy * v.scale + v.oy);
      const d = window.__snap();
      let n = 0;
      for (let yy = py - rad; yy <= py + rad; yy++) {
        for (let xx = px - rad; xx <= px + rad; xx++) {
          if (xx < 0 || yy < 0 || xx >= cv.width || yy >= cv.height) continue;
          const i = (yy * cv.width + xx) * 4;
          if (d[i + 2] > d[i] + 25 && d[i + 2] > 90) n++;
        }
      }
      return n;
    };
    window.__rect = () => { const r = cv.getBoundingClientRect(); return { l: r.left, t: r.top }; };
    window.__st = {};
    return "OK";
  })()`);
  if (helpers !== "OK") { console.log("RAW helpers: " + helpers); ch.kill(); process.exit(1); }

  /* A1 — scène de base : sujet + caméra + lumière secteur, faisceaux coupés */
  const a1 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    S.elements = [];
    const put = (kind, id, x, y) => { const e = DATA.makeElement(kind, id, x, y); S.elements.push(e); return e; };
    put("subject", DATA.SUBJECTS[0].id, 4.5, 3.25);
    put("camera", "alexa-35", 6.55, 3.05);
    const l = put("light", "de-sisti-f20-d", 2.5, 2.5);
    l.pwrMode = "secteur"; l.power = 100;
    S.settings.beams = false; S.settings.shadows = false; S.settings.grid = false;
    S.settings.angles = false;
    S.mirrorLine = "";
    UI.requestRender(); await sleep(500);
    window.__st.s0 = window.__snap();
    const r = window.__rect();
    const lp = window.__at(2.5, 2.5);
    return JSON.stringify({ lightName: l.name, lx: r.l + lp[3], ly: r.t + lp[4] });
  })()`));

  /* A2 — ligne miroir : lr (verticale au sujet), ud, shot, extinction */
  const a2 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const out = {};
    S.mirrorLine = "lr";
    UI.requestRender(); await sleep(450);
    window.__st.s1 = window.__snap();
    out.lr = { diff: window.__diff(window.__st.s0, window.__st.s1), blue: window.__blueBox(4.5, 1.0, 8) };
    S.mirrorLine = "ud";
    UI.requestRender(); await sleep(450);
    window.__st.s2 = window.__snap();
    out.ud = { diff: window.__diff(window.__st.s1, window.__st.s2), blue: window.__blueBox(2.0, 3.25, 8) };
    S.mirrorLine = "shot";
    UI.requestRender(); await sleep(450);
    window.__st.s3 = window.__snap();
    /* axe caméra (6.55,3.05) → sujet (4.5,3.25) prolongé : point à +2 m du sujet */
    out.shot = { diff: window.__diff(window.__st.s2, window.__st.s3), blue: window.__blueBox(2.51, 3.44, 10) };
    S.mirrorLine = "";
    UI.requestRender(); await sleep(450);
    window.__st.s3b = window.__snap();
    out.off = { diff: window.__diff(window.__st.s3, window.__st.s3b) };
    return JSON.stringify(out);
  })()`));

  /* A3 — échelle matériel 2× (la lumière agrandit, le faisceau non) */
  const a3 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    S.fixtureScale = 2;
    UI.requestRender(); await sleep(450);
    window.__st.s4 = window.__snap();
    const d2 = window.__diff(window.__st.s3b, window.__st.s4);
    S.fixtureScale = 1;
    UI.requestRender(); await sleep(450);
    window.__st.s4b = window.__snap();
    const d1 = window.__diff(window.__st.s4, window.__st.s4b);
    return JSON.stringify({ up: d2, back: d1 });
  })()`));

  /* A4 — inspecteur lumière : clic réel sur la lumière → Photométrie */
  await clickAt(ws, send, a1.lx, a1.ly);
  await sleep(450);
  const a4 = JSON.parse(await evalJs(`JSON.stringify({
    kind: (document.querySelector(".it-kind") || {}).textContent || "",
    text: (document.getElementById("inspector") || {}).textContent || "",
    ph: DATA.photoOf((UI.scene.elements.find(e => e.kind === "light") || {}).name || "") ? 1 : 0
  })`));

  /* A5 — thème graphite (pastille) → data-theme + meta + --bg + localStorage */
  const a5 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.querySelector('.theme-dot[data-theme="graphite"]').click();
    await sleep(300);
    const out = {
      attr: document.documentElement.getAttribute("data-theme"),
      meta: (document.querySelector('meta[name="theme-color"]') || {}).content,
      bg: getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
      ls: localStorage.getItem("lumaplans:theme"),
    };
    document.querySelector('.theme-dot[data-theme="nuit"]').click();
    await sleep(200);
    out.back = document.documentElement.hasAttribute("data-theme");
    return JSON.stringify(out);
  })()`));

  /* A6 — police : 14 options, mono → --font inline + localStorage */
  const a6 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const sel = document.getElementById("fontSel");
    const n = sel.options.length;
    sel.value = "mono";
    sel.dispatchEvent(new Event("change"));
    await sleep(200);
    const out = {
      n,
      font: document.documentElement.style.getPropertyValue("--font"),
      id: localStorage.getItem("lumaplans:font"),
      stack: localStorage.getItem("lumaplans:fontStack"),
    };
    sel.value = "sys";
    sel.dispatchEvent(new Event("change"));
    await sleep(200);
    out.back = document.documentElement.style.getPropertyValue("--font");
    return JSON.stringify(out);
  })()`));

  /* A7 — modale Plateau : Ligne miroir + Échelle matériel */
  const a7 = JSON.parse(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("btnRoom").click(); await sleep(350);
    const t = (document.getElementById("roomBody") || {}).textContent || "";
    const out = {
      miroir: t.indexOf("Ligne miroir") >= 0,
      echelle: t.indexOf("Échelle matériel") >= 0,
      fsVal: (document.getElementById("roomFs") || {}).value,
      mlVal: (document.getElementById("roomMirror") || {}).value,
    };
    document.querySelector("#modalRoom .modal-close").click();
    await sleep(250);
    return JSON.stringify(out);
  })()`));

  /* A8 — feuilles d'export 1-up puis 4-up */
  await evalJs(`document.getElementById("btnExport").click()`);
  await sleep(300);
  await evalJs(`document.getElementById("btnExpSheet1").click()`);
  await sleep(1400);
  const a8 = JSON.parse(await evalJs(`JSON.stringify(window.__lastSheet || null)`));
  await evalJs(`document.getElementById("btnExpSheet4").click()`);
  await sleep(2200);
  const a9 = JSON.parse(await evalJs(`JSON.stringify(window.__lastSheet || null)`));

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

  console.log("-- A : plan + chrome (CDP) --");
  for (const [nm, o] of [["a1", a1], ["a2", a2], ["a3", a3], ["a4", a4], ["a5", a5], ["a6", a6], ["a7", a7], ["a8", a8], ["a9", a9]])
    console.log("    " + nm + " : " + JSON.stringify(o));

  ok(a2.lr.diff > 200 && a2.lr.blue >= 8, "miroir lr : diff > 200 + ≥ 8 px bleus (4,5 ; 1,0)", a2.lr.diff + " / " + a2.lr.blue);
  ok(a2.ud.diff > 200 && a2.ud.blue >= 8, "miroir ud : diff > 200 + ≥ 8 px bleus (2,0 ; 3,25)", a2.ud.diff + " / " + a2.ud.blue);
  ok(a2.shot.diff > 200 && a2.shot.blue >= 5, "miroir shot : diff > 200 + ≥ 5 px bleus (2,51 ; 3,44)", a2.shot.diff + " / " + a2.shot.blue);
  ok(a2.off.diff > 200, "miroir éteint : diff > 200 (ligne disparue)", a2.off.diff);
  ok(a3.up > 300 && a3.back > 300, "fixtureScale 2× : diff > 300 à l'aller et au retour", a3.up + " / " + a3.back);
  ok(a4.kind.indexOf("Lumière") >= 0 && a4.text.indexOf("Photométrie (cd)") >= 0
    && (a4.ph === 0 || a4.text.indexOf(" cd") >= 0 || a4.text.indexOf("Aucune entrée") >= 0),
    "inspecteur : clic lumière → section Photométrie (cd)", a4.kind.slice(0, 30) + " · ph=" + a4.ph);
  ok(a5.attr === "graphite" && a5.meta === "#101214" && a5.bg === "#101214" && a5.ls === "graphite" && a5.back === false,
    "thème graphite : data-theme + meta + --bg + localStorage, retour nuit", JSON.stringify(a5));
  ok(a6.n === 14 && a6.font.indexOf("Cascadia") >= 0 && a6.id === "mono"
    && (a6.stack || "").indexOf("Cascadia") >= 0 && a6.back === "",
    "polices : 14 options · mono → --font inline + lumaplans:font/Stack, retour sys", JSON.stringify(a6));
  ok(a7.miroir === true && a7.echelle === true && a7.fsVal === "100" && a7.mlVal === "",
    "modale Plateau : Ligne miroir + Échelle matériel 100 %", JSON.stringify(a7));
  ok(a8 && /-feuille1\.png$/.test(a8.name) && a8.len > 50000,
    "feuille 1-up : nom + taille PNG > 50 k", a8 ? a8.name + " · " + a8.len : "null");
  ok(a9 && /-feuille4\.png$/.test(a9.name) && a9.len > 100000,
    "feuille 4-up : nom + taille PNG > 100 k", a9 ? a9.name + " · " + a9.len : "null");
  ok(pageErrors.length === 0, "0 erreur page", pageErrors.length + (pageErrors.length ? " : " + pageErrors.join(" | ") : ""));

  console.log("\nVERDICT : " + (fails === 0 ? "VERT — export & UI P4d intégrés (photométrie, miroir, échelle, thèmes, polices, feuilles)" : fails + " ÉCHEC(S)"));
  process.exit(fails === 0 ? 0 : 1);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });