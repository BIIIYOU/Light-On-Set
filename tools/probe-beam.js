/* probe-beam.js — audit faisceau (lot de nuit 2026-12-20, chantier 1)
   Une lumière, modificateur nu, grille hauteur × inclinaison.
   Par combo :
   · analytique : poolDist = h/tan(tilt) ; centre pool ; rad ; stretch ; len cône
   · Light.pool(R) / Light.resolve(L) : même chose côté moteur
   · rendu plan (#plan, UI.view) : profil delta (allumée − éteinte) le long de
     l'axe à 16 distances, moyenne de 3 points perpendiculaires (±0,15 m) ;
     position du renflement de nappe (max du delta entre 0,5 m et min(poolDist+2, 30))
   Port 9351, profil .chrome-probebeam. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9351;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probebeam");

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
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) { console.log("  RAW: " + String(raw).slice(0, 400)); process.exit(1); }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await sleep(3200);
  await evalJs(`UI.fitView()`);
  await sleep(200);

  const grid = await evalJs(`(async () => {
    const S = UI.scene;
    const L = S.elements.find(e => e.kind === "light");
    if (!L) return JSON.stringify({ ERR: "pas de lumière" });
    const saved = { h: L.height, t: L.tilt, mod: L.modifier, on: L.on, model: L.modelId };
    L.modifier = "bare"; L.on = true;
    const cv = document.getElementById("plan");
    const c = cv.getContext("2d", { willReadFrequently: true });
    const dpr = cv.width / cv.clientWidth;
    const DISTS = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30];
    const lumAt = (wx, wy) => {
      const v = UI.view;
      const x = Math.round((wx * v.scale + v.ox) * dpr), y = Math.round((wy * v.scale + v.oy) * dpr);
      if (x < 0 || y < 0 || x >= cv.width || y >= cv.height) return 0;
      const d = c.getImageData(x, y, 1, 1).data;
      return (d[0] + d[1] + d[2]) / 3;
    };
    const profile = () => {
      const rot = L.rot || 0;
      const px = -Math.sin(rot), py = Math.cos(rot);
      return DISTS.map(d => {
        const cx = L.x + Math.cos(rot) * d, cy = L.y + Math.sin(rot) * d;
        return (lumAt(cx, cy) + lumAt(cx + px * 0.15, cy + py * 0.15) + lumAt(cx - px * 0.15, cy - py * 0.15)) / 3;
      });
    };
    const rows = [];
    for (const h of [2.0, 3.5]) {
      for (const t of [5, 20, 40, 60]) {
        L.height = h; L.tilt = t;
        L.on = true; UI.requestRender();
        await new Promise(r => setTimeout(r, 180));
        const on = profile();
        L.on = false; UI.requestRender();
        await new Promise(r => setTimeout(r, 180));
        const off = profile();
        const delta = on.map((v, i) => Math.round((v - off[i]) * 10) / 10);
        /* moteur + analytique */
        const R = Light.resolve(L);
        const P = Light.pool(R);
        const analytPD = h / Math.tan(t * Math.PI / 180);
        /* renflement : max du delta pour d ∈ [0.5, min(poolDist+2, 30)] */
        let bi = 0, bv = -1;
        DISTS.forEach((d, i) => { if (d >= 0.5 && d <= Math.min(analytPD + 2, 30) && delta[i] > bv) { bv = delta[i]; bi = i; } });
        rows.push({
          h, t,
          poolDistEng: +R.poolDist.toFixed(2), poolDistAnalyt: +analytPD.toFixed(2),
          poolC: [+P.cx.toFixed(2), +P.cy.toFixed(2)],
          expectC: [+(L.x + Math.cos(L.rot || 0) * Math.min(analytPD, 60)).toFixed(2), +(L.y + Math.sin(L.rot || 0) * Math.min(analytPD, 60)).toFixed(2)],
          rad: +P.rad.toFixed(2), stretch: +P.stretch.toFixed(2),
          coneLen: +Math.min(R.poolDist * 1.05 + Math.max(0.35, R.poolDist * Math.tan(R.spreadR / 2)), 30).toFixed(2),
          spread: +R.spread.toFixed(1),
          bumpD: DISTS[bi], bumpV: bv,
          delta,
        });
      }
    }
    /* restauration */
    L.height = saved.h; L.tilt = saved.t; L.modifier = saved.mod; L.on = saved.on; L.modelId = saved.model;
    UI.requestRender();
    return JSON.stringify({ light: { name: L.name, model: saved.model, rot: +(L.rot || 0).toFixed(2), x: L.x, y: L.y, beam: Light.resolve(L).spread }, dists: DISTS, rows });
  })()`);

  const g = parseOr(grid);
  if (g.ERR) { console.log("RAW: " + g.ERR); ch.kill(); process.exit(1); }
  console.log("== Lumière : " + g.light.name + " rot " + g.light.rot + " à (" + g.light.x + "," + g.light.y + ") spread nu " + g.light.beam);
  console.log("== DISTS " + g.dists.join(","));
  for (const r of g.rows) {
    console.log("── h=" + r.h + " tilt=" + r.t + "°");
    console.log("   poolDist moteur " + r.poolDistEng + " vs analytique " + r.poolDistAnalyt +
      " | pool=(" + r.poolC + ") attendu=(" + r.expectC + ")" +
      " | rad " + r.rad + " stretch " + r.stretch + " | cône len " + r.coneLen + " spread " + r.spread);
    console.log("   bump delta à " + r.bumpD + " m (valeur " + r.bumpV + ")");
    console.log("   delta: " + r.delta.join(" "));
  }

  ws.close();
  ch.kill();
  process.exit(0);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });