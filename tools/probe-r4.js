/* probe-r4.js — Chantier C (2026-12-25) : boussole du plan.
   Rose des vents écran (bas-droite), Nord orienté par sunCalc.cap,
   cliquable : le Nord se pose à l'angle du pointeur, drag = ajustement.
   P0 géométrie : window.__comp présent (bas-droite, r ~24, cap = cap scène),
      pixels ambre (aiguille + N) + anneau blanc, radar → __comp null,
      retour plan → __comp de nouveau posé.
   P1 clics : clic droite de la rose → cap 270 ; Ctrl+Z → cap d'origine ;
      clic bas → 180 ; clic gauche → 90.
   P2 drag : press à droite → move en bas → release → cap 180.
   P3 intégration : clic soleil → inspecteur .sun-calc cap = 180 ;
      champ cap = 45 + change → __comp.cap 45.
   Usage : node tools/probe-r4.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9388;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r4");
const fs = require("fs");
try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];   /* résultats : [nom, ok, détail] */
const ok = (name, pass, detail) => R.push([name, !!pass, detail === undefined ? "" : String(detail)]);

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
  if (!ws) { console.log("CHROME-INTROUVABLE"); ch.kill(); process.exit(1); }
  const send = (method, params) => new Promise(res => {
    const id = ++idc;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
  async function evalJs(expr) {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    const m = r.result;
    if (m.exceptionDetails) return { err: JSON.stringify(m.exceptionDetails).slice(0, 700) };
    return { val: m.result ? m.result.value : JSON.stringify(m).slice(0, 300) };
  }
  await send("Runtime.enable");
  await sleep(3200);

  /* rect du canvas #plan (coordonnées CDP = viewport CSS px) */
  async function planRect() {
    const r = await evalJs(`(() => {
      const b = document.getElementById("plan").getBoundingClientRect();
      return JSON.stringify({ l: b.left, t: b.top });
    })()`);
    return JSON.parse(r.val);
  }
  /* clic souris (viewport CSS px) : press + release */
  async function clickVp(vx, vy) {
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: Math.round(vx), y: Math.round(vy), button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: Math.round(vx), y: Math.round(vy), button: "left", clickCount: 1 });
    await sleep(350);
  }
  const readCap = async () => JSON.parse((await evalJs(`(() => JSON.stringify({
    cap: Math.round(UI.scene.sunCalc.cap), compCap: (window.__comp || {}).cap,
    comp: !!window.__comp,
  }))()`)).val);

  /* ══ P0 : géométrie + rendu ══ */
  const rect0 = await planRect();
  {
    const r = await evalJs(`(() => {
      const c = window.__comp;
      if (!c) return JSON.stringify({ comp: false });
      const cv = document.getElementById("plan");
      const d = cv.getContext("2d").getImageData(c.x - 34, c.y - 34, 68, 68).data;
      let amber = 0, bright = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 170 && d[i + 1] > 100 && d[i + 2] < 130) amber++;
        else if (d[i] > 40 && d[i + 1] > 40 && d[i + 2] > 40) bright++;
      }
      return JSON.stringify({ comp: true, x: c.x, y: c.y, r: c.r, cap: c.cap, amber, bright,
                              cw: cv.clientWidth, ch: cv.clientHeight,
                              sceneCap: Math.round(UI.scene.sunCalc.cap) });
    })()`);
    if (r.err) { ok("P0 __comp", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P0 __comp posé bas-droite", o.comp && o.r >= 20 && o.r <= 28
        && o.x > o.cw - 80 && o.y > o.ch - 80 && o.x < o.cw && o.y < o.ch,
        "x " + o.x + " y " + o.y + " r " + o.r + " (canvas " + o.cw + "×" + o.ch + ")");
      ok("P0 cap rose = cap scène", o.cap === o.sceneCap, "rose " + o.cap + ", scène " + o.sceneCap);
      ok("P0 pixels ambre (aiguille + N)", o.amber > 30, o.amber + " px");
      ok("P0 anneau/graduations claires", o.bright > 40, o.bright + " px");
    }
  }
  /* radar → __comp null ; retour plan → __comp */
  {
    await evalJs(`(() => { document.getElementById("btnRadar").click(); return "1"; })()`);
    await sleep(500);
    const r1 = await evalJs(`(() => JSON.stringify({ comp: !!window.__comp, on: (window.__radar || {}).on }))()`);
    await evalJs(`(() => { document.getElementById("btnRadar").click(); return "1"; })()`);
    await sleep(500);
    const r2 = await evalJs(`(() => JSON.stringify({ comp: !!window.__comp }))()`);
    const a = JSON.parse(r1.val), b = JSON.parse(r2.val);
    ok("P0 radar → __comp null", a.comp === false && a.on === true, JSON.stringify(a));
    ok("P0 retour plan → __comp posé", b.comp === true);
  }

  /* ══ P1 : clics posent le cap ══ */
  const rect = await planRect();
  const cp0 = await readCap();
  const capOrig = cp0.cap;
  {
    /* clic à droite du centre : Nord à θ 0 → cap 270 */
    const c = JSON.parse((await evalJs(`(() => JSON.stringify(window.__comp))()`)).val);
    await clickVp(rect.l + c.x + 12, rect.t + c.y);
    const a = await readCap();
    ok("P1 clic droite → cap 270", a.cap === 270 && a.compCap === 270, "cap " + a.cap + ", rose " + a.compCap);
    /* Ctrl+Z → retour au cap d'origine */
    await evalJs(`(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true })); return "1"; })()`);
    await sleep(400);
    const b = await readCap();
    ok("P1 Ctrl+Z annule le cap", b.cap === capOrig, "cap " + b.cap + " (attendu " + capOrig + ")");
    /* clic en bas → 180, puis clic à gauche → 90 */
    const c2 = JSON.parse((await evalJs(`(() => JSON.stringify(window.__comp))()`)).val);
    await clickVp(rect.l + c2.x, rect.t + c2.y + 12);
    const d = await readCap();
    ok("P1 clic bas → cap 180", d.cap === 180, "cap " + d.cap);
    const c3 = JSON.parse((await evalJs(`(() => JSON.stringify(window.__comp))()`)).val);
    await clickVp(rect.l + c3.x - 12, rect.t + c3.y);
    const e = await readCap();
    ok("P1 clic gauche → cap 90", e.cap === 90, "cap " + e.cap);
  }

  /* ══ P2 : drag press-droite → move-bas → cap 180 ══ */
  {
    const c = JSON.parse((await evalJs(`(() => JSON.stringify(window.__comp))()`)).val);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: Math.round(rect.l + c.x + 12), y: Math.round(rect.t + c.y), button: "left", clickCount: 1 });
    await sleep(200);
    const mid = await readCap();
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: Math.round(rect.l + c.x), y: Math.round(rect.t + c.y + 12), button: "left", buttons: 1 });
    await sleep(200);
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: Math.round(rect.l + c.x), y: Math.round(rect.t + c.y + 12), button: "left", clickCount: 1 });
    await sleep(350);
    const f = await readCap();
    ok("P2 drag : press droite pose 270", mid.cap === 270, "cap après press " + mid.cap);
    ok("P2 drag : move bas → cap 180", f.cap === 180 && f.compCap === 180, "cap " + f.cap);
  }

  /* ══ P3 : intégration inspecteur soleil ══ */
  {
    const r = await evalJs(`(() => {
      const S = UI.scene;
      let sun = S.elements.find(e => e.kind === "light" && DATA.lightById[e.modelId] && DATA.lightById[e.modelId].sun);
      if (!sun) { sun = DATA.makeElement("light", "soleil", 4.5, 3.25); S.elements.push(sun); UI.requestRender(); }
      return JSON.stringify({ sun: true, x: sun.x, y: sun.y });
    })()`);
    const o = JSON.parse(r.val);
    if (!o.sun) { ok("P3 soleil scène", false, "pas de soleil dans la scène"); } else {
      /* clic monde sur le soleil → inspecteur */
      const geo = await evalJs(`(() => {
        const b = document.getElementById("plan").getBoundingClientRect();
        return JSON.stringify({ l: b.left, t: b.top, s: UI.view.scale, ox: UI.view.ox, oy: UI.view.oy });
      })()`);
      const g = JSON.parse(geo.val);
      await clickVp(g.l + o.x * g.s + g.ox, g.t + o.y * g.s + g.oy);
      const r2 = await evalJs(`(() => {
        const ins = [...document.querySelectorAll("#inspector .sun-calc input")];
        return JSON.stringify({ n: ins.length, cap: ins.length ? ins[ins.length - 1].value : null,
                                type: document.getElementById("inspectorType").textContent });
      })()`);
      const o2 = JSON.parse(r2.val);
      ok("P3 inspecteur soleil ouvert", o2.n === 5, o2.n + " champs · " + o2.type);
      ok("P3 champ cap = 180 (boussole → inspecteur)", o2.cap === "180", "cap " + o2.cap);
      /* champ cap = 45 + change → rose suit */
      await evalJs(`(() => {
        const ins = [...document.querySelectorAll("#inspector .sun-calc input")];
        const f = ins[ins.length - 1];
        f.value = "45";
        f.dispatchEvent(new Event("change", { bubbles: true }));
        return "1";
      })()`);
      await sleep(500);
      const r3 = await readCap();
      ok("P3 champ cap 45 → rose suit", r3.cap === 45 && r3.compCap === 45, "cap " + r3.cap + ", rose " + r3.compCap);
    }
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR4 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });