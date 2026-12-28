/* _r19-glare.js — fumée R19 : reflets lunettes (C) + bouton sujet (D).
   Scène de test : sujet à (3,3) rot 0 (regarde +x), caméra à (6,3),
   key (5,2.2) et fill (5,3.8) DEVANT le plan des verres, back (1.5,3)
   DERRIÈRE → aucun reflet. Attentes :
     · glassesGlare : n ≥ 1 (key/fill), le back exclu, ul/vl dans le verre ;
     · les 4 styles tournent sans erreur ;
     · badge « Reflets verres » dans le panneau d'aperçu ;
     · renderScene3D + renderPreview avec lunettes ne lancent pas ;
     · onglet Sujets → clic .pal-add → +1 sujet.
   Port 9428, profil .chrome-r19glare. Usage : node tools/_r19-glare.js */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9428;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r19glare");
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
        });
        await new Promise(r => ws.addEventListener("open", r));
      }
    } catch (e) {}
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
  await sleep(1500);
  for (let i = 0; i < 40; i++) {
    const st = await evalJs(`typeof MeshMannequin !== "undefined" ? MeshMannequin.ready() : "undef"`);
    if (st === "true" || st === true) break;
    await sleep(500);
  }

  let pass = 0, fail = 0;
  const ok = (name, cond, det) => {
    console.log((cond ? "  ✓ " : "  ✗ ") + name + (det ? "  — " + det : ""));
    cond ? pass++ : fail++;
  };

  /* ── Phase 1 : scène de test + glassesGlare ── */
  const p1 = await evalJs(`(function(){
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    if (!subj) return JSON.stringify({ err: "pas de sujet" });
    subj.x = 3; subj.y = 3; subj.rot = 0;
    subj.height = subj.height || 1.75;
    subj.glasses = "classiques";
    let cam = S.elements.find(e => e.kind === "camera");
    if (!cam) return JSON.stringify({ err: "pas de caméra" });
    cam.x = 6; cam.y = 3; cam.camHeight = 1.5;
    subj.camId = cam.id;
    const lights = S.elements.filter(e => e.kind === "light");
    const put = (L, x, y, h) => {
      L.x = x; L.y = y; L.height = h; L.on = true;
      L.rot = Math.atan2(3 - y, 3 - x);           /* vers le sujet */
      L.tilt = Math.atan2(h - 1.6, Math.hypot(3 - x, 3 - y)) * 180 / Math.PI;
    };
    /* Miroir plan frontal : seul un lumière quasi sur l'axe caméra se
       reflète dans le verre → key décalé à (5.6, 3.12) h 1.62 (près de
       l'axe, hauteur yeux) ; contre derrière le plan (1.5, 3) → exclu. */
    if (lights.length >= 2) { put(lights[0], 5.6, 3.12, 1.62); put(lights[1], 1.5, 3, 1.7); }
    return JSON.stringify({ nl: lights.length, subj: subj.name, cam: cam.name });
  })()`);
  console.log("Phase 1 (scène):", p1);
  let s1 = {};
  try { s1 = JSON.parse(p1); } catch (e) {}
  ok("scène de test seedée", !s1.err && s1.nl >= 2, s1.err || (s1.nl + " lumières"));

  const p2 = await evalJs(`(function(){
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cam = S.elements.find(e => e.kind === "camera");
    const res = {};
    for (const st of ["classiques", "solaires", "aviateur", "cadres", ""]) {
      subj.glasses = st;
      try {
        const gl = Render.glassesGlare(S, subj, cam);
        res[st || "aucune"] = { n: gl.n, st: !!gl.st,
          glints: gl.glints.map(g => ({ s: g.s, ul: +g.ul.toFixed(3), vl: +g.vl.toFixed(3), a: +g.a.toFixed(2), name: g.name })) };
      } catch (e) { res[st || "aucune"] = { err: String(e) }; }
    }
    subj.glasses = "classiques";
    return JSON.stringify(res);
  })()`);
  console.log("Phase 2 (styles):", p2);
  let s2 = {};
  try { s2 = JSON.parse(p2); } catch (e) {}
  const cls = s2.classiques || {};
  ok("classiques : n === 1 (key sur l'axe)", cls.n === 1, JSON.stringify(cls.glints));
  ok("classiques : st présent", cls.st === true);
  ok("contre (derrière le plan) exclu", (cls.glints || []).every(g => !/Contre/i.test(g.name)), JSON.stringify(cls.glints));
  ok("glint dans le verre (|ul| ≤ hw+cap, |vl| ≤ hh+cap)",
    (cls.glints || []).every(g => Math.abs(g.ul) <= 0.074 && Math.abs(g.vl) <= 0.04), JSON.stringify(cls.glints));
  for (const st of ["solaires", "aviateur", "cadres"]) ok(st + " : pas d'erreur", !s2[st] || !s2[st].err, JSON.stringify(s2[st] && s2[st].glints || s2[st]));
  ok("aucune : st null + n 0", s2["aucune"] && s2["aucune"].st === false && s2["aucune"].n === 0, JSON.stringify(s2["aucune"]));

  /* ── Phase 3 : rendu app (badge) + renderPreview direct ── */
  const p3 = await evalJs(`(async function(){
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const info = Light.faceInfo(S, subj);
    const cam = S.elements.find(e => e.kind === "camera");
    const out = {};
    UI.requestRender();
    await new Promise(r => setTimeout(r, 450));
    const stEl = document.getElementById("lightStats");
    out.badge = stEl ? /Reflets verres/.test(stEl.innerHTML) : "stats introuvable";
    out.statsTxt = stEl ? stEl.textContent.slice(0, 220) : "?";
    try { Render.renderPreview(document.getElementById("subjectPreview"), S, subj, info, cam); out.pv = "ok"; }
    catch (e) { out.pv = String(e); }
    return JSON.stringify(out);
  })()`);
  console.log("Phase 3 (rendu+badge):", p3);
  let s3 = {};
  try { s3 = JSON.parse(p3); } catch (e) {}
  ok("badge « Reflets verres »", s3.badge === true, String(s3.statsTxt).slice(0, 160));
  ok("renderPreview avec lunettes", s3.pv === "ok", s3.pv);

  /* ── Phase 4 : vue 3D (bustes + lunettes) sans erreur ── */
  const p4 = await evalJs(`(async function(){
    const out = {};
    try {
      document.getElementById("pv3d").click();
      await new Promise(r => setTimeout(r, 600));
      out.mode3d = window.__radar ? "ok" : "?";
      out.glareW = !!window.__glare;
      out.n3 = window.__glare ? window.__glare.n : -1;
      document.getElementById("pvFace").click();
      await new Promise(r => setTimeout(r, 300));
      out.ok = true;
    } catch (e) { out.ok = String(e); }
    return JSON.stringify(out);
  })()`);
  console.log("Phase 4 (3D):", p4);
  let s4 = {};
  try { s4 = JSON.parse(p4); } catch (e) {}
  ok("vue 3D rendue sans erreur", s4.ok === true, String(s4.ok));

  /* ── Phase 5 : bouton ➕ Ajouter un sujet ── */
  const p5 = await evalJs(`(async function(){
    const out = {};
    const n0 = UI.scene.elements.filter(e => e.kind === "subject").length;
    /* ouvrir l'onglet Sujets */
    const tabs = Array.from(document.getElementById("palTabs").children);
    const ti = tabs.findIndex(b => /Sujet/i.test(b.textContent));
    out.tab = ti;
    if (ti >= 0) tabs[ti].click();
    await new Promise(r => setTimeout(r, 120));
    const add = document.querySelector("#palList .pal-add");
    out.hasAdd = !!add;
    if (add) add.click();
    await new Promise(r => setTimeout(r, 250));
    const n1 = UI.scene.elements.filter(e => e.kind === "subject").length;
    out.n0 = n0; out.n1 = n1;
    return JSON.stringify(out);
  })()`);
  console.log("Phase 5 (bouton sujet):", p5);
  let s5 = {};
  try { s5 = JSON.parse(p5); } catch (e) {}
  ok("onglet Sujets trouvé", s5.tab >= 0, "idx " + s5.tab);
  ok("item .pal-add présent", s5.hasAdd === true);
  ok("+1 sujet après clic", s5.n1 === s5.n0 + 1, s5.n0 + " → " + s5.n1);

  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  ch.kill();
  console.log("\\nGLARE " + pass + "/" + (pass + fail) + (fail === 0 ? " — GLARE-OK" : " — GLARE-KO " + fail));
  process.exit(fail === 0 ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });