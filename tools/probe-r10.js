/* probe-r10.js — Chantier H (2026-12-26) : previz DMX, planche de patch.
   Profils génériques par famille (dim 1 ch / bi-color 2 ch / full-color
   5 ch), auto-patch groupé 512 slots/univers, planche CSV + JSON
   los-dmx-v1 dans le hub Export. window.__dmx {patch, rows, json} =
   dernière planche calculée (dmxCompute côté ui.js).
   Usage : node tools/probe-r10.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9394;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r10");
const fs = require("fs");
try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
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

  /* ══ Scène synthétique : 3 dim + 2 bic + 2 fc ══ */
  await evalJs(`(() => {
    const s = Scene.newScene("T10-DMX");
    const add = (id, name, i) => {
      const e = DATA.makeElement("light", id, 2 + i * 0.7, 1.5);
      e.name = name; e.on = true; e.power = 100;
      s.elements.push(e);
      return e;
    };
    add("arri-m18", "Dim1", 0);
    add("arri-m18", "Dim2", 1);
    add("arri-m18", "Dim3", 2);
    add("aputure-ls-600x", "Bi1", 3);
    add("aputure-ls-600x", "Bi2", 4);
    add("arri-skypanel-s60c", "Fc1", 5);
    add("arri-skypanel-s60c", "Fc2", 6);
    UI.scene = s;
    if (UI.fitView) UI.fitView();
    UI.requestRender();
    return "1";
  })()`);
  await sleep(600);

  /* ══ P1 : profils par famille ══ */
  {
    const r = await evalJs(`(() => {
      const p = id => { const q = Light.dmxProfileOf(id); return q ? q.name + "|" + q.ch.join(",") : "NULL"; };
      return JSON.stringify({
        m18: p("arri-m18"), ls600x: p("aputure-ls-600x"),
        sky: p("arri-skypanel-s60c"), unk: p("zz-inconnu"),
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P1 profils : M 18 → 1 ch · LS 600x → 2 ch · SkyPanel S60-C → 5 ch · inconnu → 1 ch",
      o.m18 === "Dimmable 1 ch|Dimmer" && o.ls600x === "Bi-color 2 ch|Dimmer,CCT"
      && o.sky === "Full-color 5 ch|Dimmer,CCT,Rouge,Vert,Bleu" && o.unk === "Dimmable 1 ch|Dimmer",
      JSON.stringify(o));
  }

  /* ══ P2 : patch synthétique 3+2+2 = 17 ch, 1 univers, groupes ordonnés ══ */
  {
    const r = await evalJs(`(() => {
      const p = Light.dmxPatch(UI.scene);
      return JSON.stringify({
        totals: p.totals, nUni: p.universes.length,
        dim: p.fixtures.slice(0, 3).map(f => f.name + "@" + f.addr + ":" + f.nch + ":" + f.model),
        bic: p.fixtures.slice(3, 5).map(f => f.name + "@" + f.addr + ":" + f.nch),
        fc: p.fixtures.slice(5).map(f => f.name + "@" + f.addr + ":" + f.nch + ":" + f.channels.join("/")),
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P2 patch 3+2+2 : 17 ch · 1 univers · dim 1-3 → bic 4,6 → fc 8,13 · modèles résolus",
      o.totals.fixtures === 7 && o.totals.channels === 17 && o.totals.universes === 1 && o.nUni === 1
      && o.dim.join(" ") === "Dim1@1:1:M 18 (HMI) Dim2@2:1:M 18 (HMI) Dim3@3:1:M 18 (HMI)"
      && o.bic.join(" ") === "Bi1@4:2 Bi2@6:2"
      && o.fc[0] === "Fc1@8:5:Dimmer/CCT/Rouge/Vert/Bleu" && o.fc[1] === "Fc2@13:5:Dimmer/CCT/Rouge/Vert/Bleu",
      JSON.stringify(o));
  }

  /* ══ P3 : débordement 110 full-color = 550 ch → 2 univers (510 + 40) ══ */
  {
    const r = await evalJs(`(() => {
      const els = [];
      for (let i = 0; i < 110; i++) {
        els.push({ kind: "light", id: "fc" + i, modelId: "arri-skypanel-s60c", name: "F" + i });
      }
      const p = Light.dmxPatch({ elements: els });
      const u2 = p.universes[1] || {};
      const f2 = p.fixtures.filter(f => f.uni === 2);
      return JSON.stringify({
        totals: p.totals,
        u1: p.universes[0], u2: { id: u2.id, slots: u2.slots, fixtures: u2.fixtures },
        first2: f2[0] ? f2[0].addr : -1, last2: f2.length ? f2[f2.length - 1].addr : -1,
        lastU1: p.fixtures.filter(f => f.uni === 1).slice(-1)[0].addr,
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P3 débordement : 110 fc → 550 ch → U1 510 slots (102) + U2 40 slots (8, addr 1-36)",
      o.totals.channels === 550 && o.totals.universes === 2
      && o.u1.slots === 510 && o.u1.fixtures === 102
      && o.u2.id === 2 && o.u2.slots === 40 && o.u2.fixtures === 8
      && o.first2 === 1 && o.last2 === 36 && o.lastU1 === 506,
      JSON.stringify(o));
  }

  /* ══ P6a : hub Export — groupe DMX + résumé live ══ */
  {
    const r = await evalJs(`(() => {
      document.getElementById("btnExport").click();
      const root = document.getElementById("modalRoot");
      const hub = document.getElementById("modalExport");
      const info = document.getElementById("expDmxInfo");
      return JSON.stringify({
        open: !root.classList.contains("hidden") && !hub.classList.contains("hidden"),
        sheet: !!document.getElementById("btnExpDmxSheet"),
        json: !!document.getElementById("btnExpDmxJson"),
        info: info ? info.textContent : "",
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P6 hub : modale ouverte · boutons DMX présents · résumé « 7 luminaires · 17 canaux · 1 univers »",
      o.open && o.sheet && o.json && o.info.indexOf("7 luminaires") === 0
      && o.info.indexOf("17 canaux") > 0 && o.info.indexOf("1 univers") > 0,
      JSON.stringify(o));
  }

  /* ══ P4 : clic CSV → __dmx.rows (planche) ══ */
  {
    const r = await evalJs(`(() => {
      document.getElementById("btnExpDmxSheet").click();
      const d = window.__dmx;
      return JSON.stringify(d ? { n: d.rows.length, head: d.rows[0], row1: d.rows[1], rowFc: d.rows[6] } : null);
    })()`);
    const o = JSON.parse(r.val);
    ok("P4 CSV planche : en-tête + 7 rangées · dim « 1:Dimmer » · fc « 8:Dimmer 9:CCT 10:Rouge 11:Vert 12:Bleu »",
      o && o.n === 8
      && o.head.join("|") === "Uni|Adresse|Fixture|Modèle|Profil|Canaux"
      && o.row1.join("|") === "1|1|Dim1|M 18 (HMI)|Dimmable 1 ch|1:Dimmer"
      && o.rowFc.join("|") === "1|8|Fc1|SkyPanel S60-C|Full-color 5 ch|8:Dimmer 9:CCT 10:Rouge 11:Vert 12:Bleu",
      JSON.stringify(o));
  }

  /* ══ P5 : clic JSON → los-dmx-v1 cohérent ══ */
  {
    const r = await evalJs(`(() => {
      document.getElementById("btnExpDmxJson").click();
      const j = window.__dmx && window.__dmx.json;
      if (!j) return JSON.stringify(null);
      let rt = false;
      try { rt = JSON.parse(JSON.stringify(j)).format === "los-dmx-v1"; } catch (e) {}
      return JSON.stringify({
        format: j.format, scene: j.scene, rt: rt,
        totals: j.totals, nFx: j.fixtures.length, nUni: j.universes.length,
        slots: j.universes[0] ? j.universes[0].slots : -1, note: !!j.note,
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P5 JSON los-dmx-v1 : format · scène T10-DMX · round-trip · 7 fixtures · 17 slots U1",
      o && o.format === "los-dmx-v1" && o.scene === "T10-DMX" && o.rt === true
      && o.totals.fixtures === 7 && o.totals.channels === 17 && o.nFx === 7
      && o.nUni === 1 && o.slots === 17 && o.note === true,
      JSON.stringify(o));
  }

  /* ══ P7 : scène démo — patch ≥ 1 fixture, bornes 1-512, déterminisme ══ */
  {
    const r = await evalJs(`(() => {
      const s = Scene.demoScene();
      const a = Light.dmxPatch(s), b = Light.dmxPatch(s);
      let bounded = true, chSum = 0;
      for (const f of a.fixtures) {
        if (f.uni < 1 || f.addr < 1 || f.addr + f.nch - 1 > 512) bounded = false;
        chSum += f.nch;
      }
      return JSON.stringify({
        n: a.fixtures.length, bounded: bounded, det: JSON.stringify(a) === JSON.stringify(b),
        chSum: chSum, totals: a.totals, names: a.fixtures.map(f => f.profile).slice(0, 4),
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P7 scène démo : fixtures patchées · addr 1-512 bornés · déterministe · somme = total",
      o.n >= 1 && o.bounded && o.det && o.chSum === o.totals.channels
      && o.totals.fixtures === o.n,
      JSON.stringify(o));
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR10 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.log("CRASH: " + e.message);
  for (const r of R) console.log("  · déjà : " + r[0] + (r[1] ? " OK" : " KO"));
  process.exit(1);
});