/* _r19-probe.js — sonde R19 (câbles chantier A + reste) :
   1. seed : prise + lunchbox + 2e lumière secteur + 3 câbles tracés
      (cord prise→key, feed prise→distro, cord orphelin) ;
      DATA.circuits (affectations, via, run, vd, feeds, noSource, unused,
      circuits agrégés) et DATA.cordPlan (rallonges 25/10, feeders, mou) ;
   2. UI câble : btnCable → accent ; drag synthétique pointerdown/move/up
      → câble né (pts ≥ 2, ≥ 0,3 m) + inspecteur « Câble » ;
   3. pixels : teinte or/jade des 2 passes R21 sur cord et feed (max r−b / g−r) ;
   4. clic sur le coude → sélection + inspecteur (longueur, rallonge,
      source → cible) ;
   5. re-clic + drag → poignée du point (Edit Cable Path) ;
   6. Delete → câble effacé ;
   7. Escape → mode câble quitté (accent retiré).
   Port 9425, profil .chrome-r19cable. Usage : node tools/_r19-probe.js */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9425;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r19cable");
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
  await sleep(2000);

  let pass = 0, fail = 0;
  const ok = (name, cond, det) => {
    console.log((cond ? "  ✓ " : "  ✗ ") + name + (det ? "  — " + det : ""));
    cond ? pass++ : fail++;
  };

  /* ── Phase 1 : seed + circuits + cordPlan ── */
  const p1 = await evalJs(`(function(){
    const S = UI.scene;
    S.cables = [];
    const out = {};
    const lights = S.elements.filter(e => e.kind === "light");
    const L1 = lights.find(e => e.on !== false) || lights[0];
    const L2 = Object.assign({}, L1, { id: DATA.uid(), name: "Sonde secteur 2", x: 9, y: 7 });
    S.elements.push(L2);
    const A = DATA.makeElement("gear", "outlet-16", 1, 1);
    const D = DATA.makeElement("gear", "distro-6", 2, 6);
    S.elements.push(A, D);
    const mkCab = (from, to, pts, kind) => ({ id: DATA.uid(), pts: pts, from: from, to: to, hide: false, kind: kind || "cord" });
    const cab1 = mkCab(A.id, L1.id, [[1,1],[+L1.x.toFixed(2),1],[+L1.x.toFixed(2),+L1.y.toFixed(2)]], "cord");
    const cab2 = mkCab(A.id, D.id, [[1,1],[2,6]], "feed");
    const cab3 = mkCab("", "", [[5,5],[6,5]], "cord");
    S.cables.push(cab1, cab2, cab3);
    out.ids = { cab1: cab1.id, cab2: cab2.id, cab3: cab3.id, A: A.id, D: D.id, L1: L1.id, L2: L2.id };
    out.L1 = { x: L1.x, y: L1.y, modelId: L1.modelId, power: L1.power, name: L1.name };
    out.expLen = +DATA.cableLen(cab1).toFixed(2);
    const cp = DATA.circuits(S);
    out.noSource = cp.noSource; out.noNames = cp.noNames; out.unused = cp.unused; out.worstVd = cp.worstVd;
    out.nCircs = cp.circs.length;
    out.circ0 = cp.circs[0] ? { name: cp.circs[0].name, kind: cp.circs[0].kind, cap: cp.circs[0].cap,
      capW: cp.circs[0].capW, load: cp.circs[0].load, amps: cp.circs[0].amps, pct: cp.circs[0].pct, n: cp.circs[0].n } : null;
    out.feeds = cp.feeds.map(f => ({ distro: f.distro.name, feed: f.feed ? { name: f.feed.src.name, d: f.feed.d } : null, load: f.load }));
    const a1 = cp.assigns.find(a => a.el.id === L1.id);
    out.a1 = a1 ? { via: a1.via, run: a1.run, eff: a1.eff, vd: a1.vd, src: a1.src ? a1.src.name : null, isCab1: a1.cab === cab1 } : null;
    const a2 = cp.assigns.find(a => a.el.id === L2.id);
    out.a2 = a2 ? { src: a2.src ? a2.src.name : null, cab: !!a2.cab, cord: a2.cord } : "absent";
    const pl = DATA.cordPlan(S);
    out.plan = { cords: Array.from(pl.cords.entries()), runs: pl.runs.map(r => ({ run: r.run, cords: r.cords })),
      feeders: Array.from(pl.feeders.entries()), noOutlet: pl.noOutlet, noNames: pl.noNames, unused: pl.unused, slack: pl.slack };
    return JSON.stringify(out);
  })()`);
  console.log("Phase 1 (seed+calculs):");
  let s1 = {};
  try { s1 = JSON.parse(p1); } catch (e) { console.log("  RAW", String(p1).slice(0, 400)); }
  console.log("  L1", JSON.stringify(s1.L1), "· expLen", s1.expLen, "· a1", JSON.stringify(s1.a1));
  console.log("  circ0", JSON.stringify(s1.circ0), "· feeds", JSON.stringify(s1.feeds));
  console.log("  plan", JSON.stringify(s1.plan), "· noSource", s1.noSource, JSON.stringify(s1.noNames), "· unused", s1.unused);
  const IDS = s1.ids || {};
  ok("a1 : câble tracé → src prise, via cord, run = len+1,5",
    s1.a1 && s1.a1.isCab1 === true && s1.a1.via === "cord" && s1.a1.src !== null && Math.abs(s1.a1.run - (s1.expLen + 1.5)) < 0.11,
    JSON.stringify(s1.a1));
  ok("a1 : eff = watts × power/100", s1.a1 && s1.a1.eff > 0, "eff " + (s1.a1 && s1.a1.eff) + " (power " + (s1.L1 && s1.L1.power) + ")");
  ok("a2 : 2e secteur sans câble → noSource 1 + nom",
    s1.a2 && s1.a2.src === null && s1.a2.cab === false && s1.noSource === 1 && /Sonde secteur 2/.test((s1.noNames || []).join()),
    JSON.stringify(s1.a2) + " · " + JSON.stringify(s1.noNames));
  ok("unused : 1 câble orphelin", s1.unused === 1, "unused " + s1.unused);
  ok("circuits : 1 circuit (prise A), charge = eff", s1.nCircs === 1 && s1.circ0 && s1.circ0.kind === "outlet" && s1.circ0.load === s1.a1.eff,
    JSON.stringify(s1.circ0));
  ok("feed : distro ← prise, d = longueur câble", s1.feeds.some(f => f.feed && Math.abs(f.feed.d - 5.1) < 0.05),
    JSON.stringify(s1.feeds));
  ok("cordPlan : runs 1 (rallonge " + (s1.plan.runs[0] ? s1.plan.runs[0].cords.join("+") : "?") + ")",
    s1.plan.runs.length === 1 && Math.abs(s1.plan.runs[0].run - (s1.expLen + 1.5)) < 0.11, JSON.stringify(s1.plan.runs));
  ok("cordPlan : feeders 7 m (5,1 + 1,5 mou → ceil 7)", s1.plan.feeders.length === 1 && s1.plan.feeders[0][0] === 7 && s1.plan.feeders[0][1] === 1,
    JSON.stringify(s1.plan.feeders));
  ok("cordPlan : slack 1,5 + noOutlet 1 + unused 1", s1.plan.slack === 1.5 && s1.plan.noOutlet === 1 && s1.plan.unused === 1);

  /* ── Phase 2 : mode câble + drag synthétique ── */
  const p2 = await evalJs(`(async function(){
    const S = UI.scene;
    const plan = document.getElementById("plan");
    const r = plan.getBoundingClientRect();
    const n0 = S.cables.length;
    const pe = (type, x, y) => plan.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 7, pointerType: "mouse", bubbles: true, cancelable: true }));
    document.getElementById("btnCable").click();
    const accent = document.getElementById("btnCable").classList.contains("accent");
    await new Promise(res => setTimeout(res, 150));
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    pe("pointerdown", cx, cy);
    pe("pointermove", cx + 50, cy);
    pe("pointermove", cx + 50, cy + 60);
    pe("pointermove", cx + 130, cy + 60);
    pe("pointerup", cx + 130, cy + 60);
    await new Promise(res => setTimeout(res, 300));
    const n1 = S.cables.length;
    const cab = S.cables[n1 - 1];
    const insp = document.getElementById("inspector");
    return JSON.stringify({ accent: accent, n0: n0, n1: n1, pts: cab ? cab.pts : null,
      len: cab ? +DATA.cableLen(cab).toFixed(2) : 0,
      inspType: document.getElementById("inspectorType").textContent,
      inspTxt: (insp ? insp.textContent : "").slice(0, 320) });
  })()`);
  console.log("Phase 2 (drag câble):", p2.slice(0, 420));
  let s2 = {};
  try { s2 = JSON.parse(p2); } catch (e) {}
  ok("btnCable → accent", s2.accent === true);
  ok("drag → +1 câble, pts ≥ 2, len ≥ 0,3", s2.n1 === s2.n0 + 1 && s2.pts && s2.pts.length >= 2 && s2.len >= 0.3,
    s2.n0 + " → " + s2.n1 + " · pts " + JSON.stringify(s2.pts) + " · len " + s2.len);
  ok("inspecteur → « Câble »", s2.inspType === "Câble", String(s2.inspType));
  ok("inspecteur → longueur + rallonge", /le long du tracé/.test(s2.inspTxt) && /rallonge/.test(s2.inspTxt), s2.inspTxt.slice(0, 160));

  /* ── Phase 3 : pixels or / jade ── */
  const p3 = await evalJs(`(async function(){
    const S = UI.scene;
    const plan = document.getElementById("plan");
    UI.requestRender();
    await new Promise(r => setTimeout(r, 500));
    const rct = plan.getBoundingClientRect();
    const dpr = plan.width / rct.width;
    const g = plan.getContext("2d");
    /* R21 réancrage : câbles peints en deux passes semi-transparentes (halo α 0,16
       + cœur α 0,40, cf drawPowerPaths render.js) → plus de pixel à couleur pure ;
       détection de teinte : max dans la boîte 11×11. Mélanges attendus sur sol :
       or cœur ≈ (120,102,69) → r−b ≈ 50, halo seul ≈ 10 ; jade cœur ≈ (46,111,104)
       → g−r ≈ 65, halo seul ≈ 23. Seuil 28. */
    const best = (wx, wy, pred) => {
      const s = window.__w2s(wx, wy);
      const px = Math.round(s.x * dpr), py = Math.round(s.y * dpr);
      const x0 = Math.max(0, px - 5), y0 = Math.max(0, py - 5);
      const d = g.getImageData(x0, y0, Math.min(11, plan.width - x0), Math.min(11, plan.height - y0)).data;
      let v = -999;
      for (let i = 0; i < d.length; i += 4) {
        const t = pred(d[i], d[i + 1], d[i + 2]);
        if (t > v) v = t;
      }
      return v;
    };
    const cab1 = S.cables.find(c => c.id === "${IDS.cab1}");
    const cab2 = S.cables.find(c => c.id === "${IDS.cab2}");
    /* milieux réels des segments (pas de sommet : cab2 finit SUR la lunchbox, dessinée par-dessus) */
    const midSeg = pts => [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2];
    const m1 = midSeg(cab1.pts);
    const m2 = midSeg(cab2.pts);
    const goldV = best(m1[0], m1[1], (r, gg, b) => (r >= gg && gg >= b ? r - b : -999));
    const jadeV = best(m2[0], m2[1], (r, gg, b) => (gg > r ? gg - r : -999));
    /* sortie du mode câble pour les phases suivantes (sinon chaque clic relance cabDraw) */
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await new Promise(r => setTimeout(r, 150));
    const accOff = !document.getElementById("btnCable").classList.contains("accent");
    return JSON.stringify({ goldV: goldV, jadeV: jadeV, m1: m1, m2: m2, dpr: dpr, accOff: accOff });
  })()`);
  console.log("Phase 3 (pixels):", p3);
  let s3 = {};
  try { s3 = JSON.parse(p3); } catch (e) {}
  ok("or #d9b36a 2 passes sur le câble cord (max r−b ≥ 28)", s3.goldV >= 28, "r−b " + s3.goldV + " @ " + JSON.stringify(s3.m1) + " dpr " + s3.dpr);
  ok("jade #45c4b0 2 passes sur le feed (max g−r ≥ 28)", s3.jadeV >= 28, "g−r " + s3.jadeV + " @ " + JSON.stringify(s3.m2));
  ok("Escape → mode câble quitté (fin phase 3)", s3.accOff === true);

  /* ── Phase 4 : clic coude → sélection + inspecteur ── */
  const p4 = await evalJs(`(async function(){
    const S = UI.scene;
    const plan = document.getElementById("plan");
    const rct = plan.getBoundingClientRect();
    const cab1 = S.cables.find(c => c.id === "${IDS.cab1}");
    const mid = cab1.pts[Math.floor(cab1.pts.length / 2)];
    const s = window.__w2s(mid[0], mid[1]);
    const cx = rct.left + s.x, cy = rct.top + s.y;
    const pe = (type, x, y) => plan.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 8, pointerType: "mouse", bubbles: true, cancelable: true }));
    pe("pointerdown", cx, cy);
    pe("pointerup", cx, cy);
    await new Promise(r => setTimeout(r, 250));
    const insp = document.getElementById("inspector");
    return JSON.stringify({ type: document.getElementById("inspectorType").textContent,
      txt: (insp ? insp.textContent : "").slice(0, 420), cx: cx, cy: cy });
  })()`);
  console.log("Phase 4 (sélection):", p4.slice(0, 420));
  let s4 = {};
  try { s4 = JSON.parse(p4); } catch (e) {}
  ok("clic coude → inspecteur « Câble »", s4.type === "Câble", String(s4.type));
  ok("inspecteur câble : tracé + rallonge", /le long du tracé/.test(s4.txt) && /rallonge/.test(s4.txt), s4.txt.slice(0, 180));
  ok("inspecteur = cab1 (titre Prise murale → Key)", /Prise murale 16 A → Key/.test(s4.txt), s4.txt.slice(0, 120));

  /* ── Phase 5 : re-clic + drag → poignée (Edit Cable Path) ── */
  const p5b = await evalJs(`(async function(){
    const S = UI.scene;
    const plan = document.getElementById("plan");
    const cab1 = S.cables.find(c => c.id === "${IDS.cab1}");
    const mid = cab1.pts[Math.floor(cab1.pts.length / 2)];
    const rct = plan.getBoundingClientRect();
    const s = window.__w2s(mid[0], mid[1]);
    const cx = rct.left + s.x, cy = rct.top + s.y;
    const before = cab1.pts.map(q => q.slice());
    const pe = (type, x, y) => plan.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 9, pointerType: "mouse", bubbles: true, cancelable: true }));
    pe("pointerdown", cx, cy);
    pe("pointermove", cx + 10, cy + 12);
    pe("pointermove", cx + 34, cy + 38);
    pe("pointerup", cx + 34, cy + 38);
    await new Promise(r => setTimeout(r, 250));
    const after = cab1.pts.map(q => q.slice());
    let moved = -1;
    for (let i = 0; i < Math.min(before.length, after.length); i++)
      if (Math.abs(before[i][0] - after[i][0]) > 0.01 || Math.abs(before[i][1] - after[i][1]) > 0.01) { moved = i; break; }
    return JSON.stringify({ before: before, after: after, moved: moved, nSame: before.length === after.length });
  })()`);
  console.log("Phase 5 (poignée):", p5b);
  let s5 = {};
  try { s5 = JSON.parse(p5b); } catch (e) {}
  ok("drag poignée → 1 point déplacé", s5.moved >= 0 && s5.nSame === true, "moved idx " + s5.moved + " · " + JSON.stringify(s5.before) + " → " + JSON.stringify(s5.after));

  /* ── Phase 6 : Delete → câble effacé ── */
  const p6 = await evalJs(`(async function(){
    const S = UI.scene;
    const n0 = S.cables.length;
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    await new Promise(r => setTimeout(r, 250));
    return JSON.stringify({ n0: n0, n1: S.cables.length,
      gone: !S.cables.some(c => c.id === "${IDS.cab1}") });
  })()`);
  console.log("Phase 6 (Delete):", p6);
  let s6 = {};
  try { s6 = JSON.parse(p6); } catch (e) {}
  ok("Delete → câble sélectionné effacé", s6.n1 === s6.n0 - 1 && s6.gone === true, s6.n0 + " → " + s6.n1);

  /* ── Phase 7 : Escape → mode câble quitté ── */
  const p7 = await evalJs(`(async function(){
    document.getElementById("btnCable").click();
    await new Promise(r => setTimeout(r, 150));
    const on = document.getElementById("btnCable").classList.contains("accent");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    return JSON.stringify({ on: on, accent: document.getElementById("btnCable").classList.contains("accent"),
      cursor: document.getElementById("plan").style.cursor });
  })()`);
  console.log("Phase 7 (Escape):", p7);
  let s7 = {};
  try { s7 = JSON.parse(p7); } catch (e) {}
  ok("btnCable ré-arme puis Escape → accent retiré + curseur normal",
    s7.on === true && s7.accent === false && s7.cursor === "", JSON.stringify(s7));

  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  ch.kill();
  console.log("\\nPROBE-R19 " + pass + "/" + (pass + fail) + (fail === 0 ? " — R19-OK" : " — R19-KO " + fail));
  process.exit(fail === 0 ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });