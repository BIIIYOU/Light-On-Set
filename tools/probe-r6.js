/* probe-r6.js — Chantier E (2026-12-25) : bibliothèque de light plots.
   Scene.PLOTS (gabarits nommés) + presets utilisateurs (store.presets),
   section « Bibliothèque » du modal Scènes, bouton « Enregistrer la
   scène comme plot… », Appliquer = scène complète (sanitize + nouveau id).
   P0 page : PLOTS exporté (≥ 5, id/name/desc/build), chaque build →
      sanitize : éléments ≥ 5, lumières ≥ 1, caméra/sujet selon le plot,
      positions dans la salle, weather haze pour le plot sociale.
   P1 modal : #plotList rempli (cartes + section), Appliquer gabarit 0 →
      S.name « Interview — 3 points », modal fermé, scène ajoutée au store.
   P2 presets : prompt stub → Enregistrer → store.presets 1 entrée +
      localStorage ; Appliquer preset → scène appliquée ; Suppr → retiré.
   Usage : node tools/probe-r6.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9390;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r6");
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

  /* ══ P0 : Scene.PLOTS — construction et sanitization ══ */
  {
    const r = await evalJs(`(() => {
      const PL = Scene.PLOTS;
      if (!PL || !PL.length) return JSON.stringify({ n: 0 });
      const out = PL.map(p => {
        const sc = Scene.sanitize(p.build());
        const nL = sc.elements.filter(e => e.kind === "light").length;
        const nS = sc.elements.filter(e => e.kind === "subject").length;
        const nC = sc.elements.filter(e => e.kind === "camera").length;
        const bad = sc.elements.filter(e => !isFinite(e.x) || !isFinite(e.y)
          || e.x < -0.5 || e.x > sc.room.w + 0.5 || e.y < -0.5 || e.y > sc.room.h + 0.5).length;
        return { id: p.id, name: p.name, desc: !!p.desc, fn: typeof p.build === "function",
                 n: sc.elements.length, nL, nS, nC, bad, wx: sc.weather };
      });
      return JSON.stringify({ n: PL.length, out });
    })()`);
    if (r.err || JSON.parse(r.val).n < 5) {
      ok("P0 PLOTS ≥ 5", false, r.err || "n " + JSON.parse(r.val).n);
    } else {
      const o = JSON.parse(r.val);
      ok("P0 PLOTS ≥ 5 construits", o.n >= 5 && o.out.every(p => p.fn && p.desc), o.n + " plots");
      ok("P0 chaque plot : ≥ 5 élém. + ≥ 1 lumière", o.out.every(p => p.n >= 5 && p.nL >= 1),
        o.out.map(p => p.id + " " + p.n + "/" + p.nL).join(" · "));
      ok("P0 positions dans la salle", o.out.every(p => p.bad === 0),
        o.out.map(p => p.id + (p.bad ? " ✗" + p.bad : "")).join(" "));
      const byId = Object.fromEntries(o.out.map(p => [p.id, p]));
      ok("P0 interview/noir/deuxcam/sociale : sujet + caméra",
        ["interview3", "noir", "deuxcam", "sociale"].every(k => byId[k] && byId[k].nS >= 1 && byId[k].nC >= 1),
        ["interview3", "noir", "deuxcam", "sociale"].map(k => k + " " + (byId[k] ? byId[k].nS + "s/" + byId[k].nC + "c" : "?")).join(" · "));
      ok("P0 plot sociale : weather haze", byId.sociale && byId.sociale.wx === "haze", byId.sociale ? byId.sociale.wx : "?");
    }
  }

  /* ══ P1 : modal Scènes — section bibliothèque + Appliquer ══ */
  let idAvant = "";
  {
    await evalJs(`(() => { document.getElementById("btnScenes").click(); return "1"; })()`);
    await sleep(400);
    const r = await evalJs(`(() => {
      const pl = document.getElementById("plotList");
      if (!pl) return JSON.stringify({ pl: false });
      const cards = pl.querySelectorAll(".scene-card").length;
      const btns = pl.querySelectorAll("[data-plot]").length;
      return JSON.stringify({ pl: true, cards, btns, idAv: UI.scene.id,
        sec: pl.textContent.indexOf("Bibliothèque de light plots") >= 0,
        nScenes: Object.keys(JSON.parse(localStorage.getItem("lumaplans:v1") || "{}").scenes || {}).length,
        name0: (pl.querySelector(".scene-card .sc-name") || {}).textContent });
    })()`);
    const o = JSON.parse(r.val);
    idAvant = o.idAv;
    ok("P1 #plotList rendu (cartes gabarits)", o.pl && o.cards >= 5 && o.btns >= 5 && o.sec,
      o.cards + " cartes, " + o.btns + " boutons" + (o.name0 ? " · 1er : " + o.name0.trim() : ""));
    /* Appliquer le gabarit 0 (interview3) */
    await evalJs(`(() => { document.querySelector("#plotList [data-plot=\\"0\\"]").click(); return "1"; })()`);
    await sleep(600);
    const r2 = await evalJs(`(() => JSON.stringify({
      name: UI.scene.name, id: UI.scene.id, n: UI.scene.elements.length,
      closed: document.getElementById("modalRoot").classList.contains("hidden"),
      nScenes: Object.keys(JSON.parse(localStorage.getItem("lumaplans:v1") || "{}").scenes || {}).length,
    }))()`);
    const o2 = JSON.parse(r2.val);
    ok("P1 Appliquer gabarit 0 → scène interview3", o2.name === "Interview — 3 points" && o2.n >= 5 && o2.id !== idAvant,
      "« " + o2.name + " » " + o2.n + " élém., id " + idAvant.slice(0, 8) + "→" + o2.id.slice(0, 8));
    ok("P1 modal fermé + scène au store", o2.closed && o2.nScenes >= o.nScenes, "scènes " + o.nScenes + "→" + o2.nScenes);
  }

  /* ══ P2 : presets utilisateur ══ */
  {
    /* prompt stub + Enregistrer */
    await evalJs(`(() => {
      window.prompt = () => "Plot test";
      document.getElementById("btnScenes").click();
      return "1";
    })()`);
    await sleep(300);
    await evalJs(`(() => { document.getElementById("btnPlotSave").click(); return "1"; })()`);
    await sleep(400);
    const r = await evalJs(`(() => {
      const st = JSON.parse(localStorage.getItem("lumaplans:v1") || "{}");
      const pr = st.presets || {};
      const ids = Object.keys(pr);
      return JSON.stringify({ n: ids.length, name: ids.length ? pr[ids[0]].name : null,
        inLS: ids.length > 0,
        cards: document.querySelectorAll("#plotList .scene-card").length,
        hasSuppr: document.querySelectorAll("#plotList [data-pdel]").length });
    })()`);
    const o = JSON.parse(r.val);
    ok("P2 Enregistrer → preset (localStorage)", o.n === 1 && o.name === "Plot test" && o.inLS,
      o.n + " preset(s) : " + o.name);
    ok("P2 carte preset + bouton Suppr", o.cards >= 6 && o.hasSuppr === 1, o.cards + " cartes, " + o.hasSuppr + " suppr");
    /* Appliquer le preset */
    const r2 = await evalJs(`(() => {
      const b = document.querySelector("#plotList [data-preset]");
      const idAv = UI.scene.id;
      b.click();
      return JSON.stringify({ idAv });
    })()`);
    await sleep(600);
    const r3 = await evalJs(`(() => JSON.stringify({ id: UI.scene.id, n: UI.scene.elements.length }))()`);
    const o3 = JSON.parse(r3.val);
    ok("P2 Appliquer preset → scène appliquée", o3.id !== JSON.parse(r2.val).idAv && o3.n >= 5,
      "id " + o3.id.slice(0, 8) + ", " + o3.n + " élém.");
    /* Suppr le preset */
    await evalJs(`(() => { document.getElementById("btnScenes").click(); return "1"; })()`);
    await sleep(300);
    await evalJs(`(() => { document.querySelector("#plotList [data-pdel]").click(); return "1"; })()`);
    await sleep(300);
    const r4 = await evalJs(`(() => {
      const st = JSON.parse(localStorage.getItem("lumaplans:v1") || "{}");
      return JSON.stringify({ n: Object.keys(st.presets || {}).length,
        cards: document.querySelectorAll("#plotList .scene-card").length });
    })()`);
    const o4 = JSON.parse(r4.val);
    ok("P2 Suppr preset → retiré", o4.n === 0 && o4.cards >= 5, o4.n + " preset(s), " + o4.cards + " cartes");
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR6 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });