/* probe-r5.js — Chantier B (2026-12-25) : ciel & météo de scène.
   scene.weather none/haze/fog/rain/snow — facteurs WXF (sun/sky/beam/ground),
   renvoi du sol (pluie/neige), sélecteur « Ciel & météo » du modal Salle.
   P0 vm-less (page) : newScene/sanitize weather, WXF exporté,
      resolve(sun) sunF/skyE × facteurs, non-soleil non affecté,
      meterAt wall fog < none < rain < snow (le mur voit le soleil —
      lessivé par la météo), soleil direct × 0,65, faceInfo ciel × 0,9.
   P1 modal Salle : #roomWx 5 options, haze → S.weather + window.__wx.beam 1,9.
   P2 rendu : diff pixels plan haze vs none > 150 (faisceaux plus virés).
   Usage : node tools/probe-r5.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9389;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r5");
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

  /* ══ P0 : scène + photométrie (page) ══ */
  {
    const r = await evalJs(`(() => {
      /* défauts + sanitize */
      const w0 = Scene.newScene("t0").weather;
      const sc1 = Scene.newScene("t1"); sc1.weather = "abc";
      const w1 = Scene.sanitize(sc1).weather;
      const sc2 = Scene.newScene("t2"); delete sc2.weather;
      const w2 = Scene.sanitize(sc2).weather;
      const sc3 = Scene.newScene("t3"); sc3.weather = "fog";
      const w3 = Scene.sanitize(sc3).weather;
      /* WXF exporté */
      const W = Light.WXF || {};
      const wKeys = Object.keys(W).sort().join(",");
      /* soleil de scène (créé si absent) */
      const S = UI.scene;
      let sun = S.elements.find(e => e.kind === "light" && DATA.lightById[e.modelId] && DATA.lightById[e.modelId].sun);
      if (!sun) { sun = DATA.makeElement("light", "soleil", 4.5, 3.25); S.elements.push(sun); }
      const rN = Light.resolve(sun), rF = Light.resolve(sun, "fog"), rS = Light.resolve(sun, "snow");
      const key = S.elements.find(e => e.kind === "light" && e.on && !(DATA.lightById[e.modelId] || {}).sun);
      const rKF = key ? Light.resolve(key, "fog") : null;
      /* meterAt : renvoi du sol */
      const occ = [];
      const mA = Light.meterAt(S, 4.5, 3.25, occ);
      S.weather = "snow";
      const mB = Light.meterAt(S, 4.5, 3.25, occ);
      S.weather = "rain";
      const mC = Light.meterAt(S, 4.5, 3.25, occ);
      S.weather = "fog";
      const mD = Light.meterAt(S, 4.5, 3.25, occ);
      S.weather = "none";
      /* faceInfo : ciel ambiant × 0,9 (snow) */
      const subj = S.elements.find(e => e.kind === "subject");
      const fN = Light.faceInfo(S, subj);
      const skyN = fN.contribs.find(c => c.sky);
      S.weather = "snow";
      const fS = Light.faceInfo(S, subj);
      const skyS = fS.contribs.find(c => c.sky);
      S.weather = "none";
      const pA = mA.parts.find(p => /soleil/i.test(p.name)) || null;
      const pB = mB.parts.find(p => /soleil/i.test(p.name)) || null;
      return JSON.stringify({
        w0, w1, w2, w3, wKeys,
        sunNF: rN.sunF, sunFF: rF.sunF, sunSF: rS.sunF,
        skyNE: +rN.skyE.toFixed(2), skyFE: +rF.skyE.toFixed(2),
        keyFogSunF: rKF ? rKF.sunF : null,
        wallA: +mA.wall.toFixed(2), wallB: +mB.wall.toFixed(2),
        wallC: +mC.wall.toFixed(2), wallD: +mD.wall.toFixed(2),
        sunLuxA: pA ? +pA.lux.toFixed(1) : 0,
        sunLuxB: pB ? +pB.lux.toFixed(1) : 0,
        skyNL: skyN ? +skyN.lux.toFixed(2) : null, skySL: skyS ? +skyS.lux.toFixed(2) : null,
      });
    })()`);
    if (r.err) { ok("P0 météo page", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P0 newScene/sanitize weather", o.w0 === "none" && o.w1 === "none" && o.w2 === "none" && o.w3 === "fog",
        "défaut " + o.w0 + ", abc→" + o.w1 + ", absent→" + o.w2 + ", fog→" + o.w3);
      ok("P0 WXF exporté (5 clés)", o.wKeys === "fog,haze,none,rain,snow", o.wKeys);
      ok("P0 resolve soleil : sunF/skyE × wf", Math.abs(o.sunNF - 1) < 1e-6 && Math.abs(o.sunFF - 0.5) < 1e-6
        && Math.abs(o.sunSF - 0.65) < 1e-6 && Math.abs(o.skyFE / o.skyNE - 0.7) < 0.01,
        "sunF " + o.sunNF + "/" + o.sunFF + "/" + o.sunSF + ", skyE " + o.skyNE + "→" + o.skyFE);
      ok("P0 non-soleil : fog sans effet", o.keyFogSunF === 1, "sunF key fog " + o.keyFogSunF);
      ok("P0 renvoi sol : fog < none < rain < snow",
        o.wallD < o.wallA && o.wallC > o.wallA && o.wallB > o.wallC,
        "wall fog " + o.wallD + ", none " + o.wallA + ", rain " + o.wallC + ", snow " + o.wallB);
      ok("P0 soleil direct snow × 0,65", o.sunLuxA > 0 && Math.abs(o.sunLuxB / o.sunLuxA - 0.65) < 0.02,
        "soleil " + o.sunLuxA + " → " + o.sunLuxB);
      ok("P0 ciel ambiant snow × 0,9", o.skyNL > 0 && Math.abs(o.skySL / o.skyNL - 0.9) < 0.01,
        o.skyNL + " → " + o.skySL);
    }
  }

  /* ══ P1 : modal Salle — sélecteur « Ciel & météo » ══ */
  {
    await evalJs(`(() => { document.getElementById("btnRoom").click(); return "1"; })()`);
    await sleep(400);
    const r = await evalJs(`(() => {
      const sel = document.getElementById("roomWx");
      if (!sel) return JSON.stringify({ sel: false });
      const opts = [...sel.options].map(o => o.value);
      const v0 = sel.value;
      sel.value = "haze";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
      return JSON.stringify({ sel: true, opts, v0, wx: UI.scene.weather });
    })()`);
    await sleep(500);
    const r2 = await evalJs(`(() => JSON.stringify(window.__wx || null))()`);
    if (r.err) { ok("P1 modal Salle", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P1 sélecteur #roomWx (5 options, none)", o.sel && o.opts.join(",") === "none,haze,fog,rain,snow" && o.v0 === "none",
        (o.opts || []).join(",") + " · val " + o.v0);
      ok("P1 change → S.weather haze", o.wx === "haze", o.wx);
      const w = JSON.parse(r2.val || "null");
      ok("P1 window.__wx {haze, beam 1,9}", w && w.w === "haze" && Math.abs(w.beam - 1.9) < 1e-6, JSON.stringify(w));
    }
    await evalJs(`(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); return "1"; })()`);
    await sleep(300);
  }

  /* ══ P2 : rendu — diff pixels haze vs none ══ */
  {
    /* snap en haze (état courant) puis bascule none + diff */
    await evalJs(`(() => {
      const cv = document.getElementById("plan");
      window.__snap = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data.slice(0);
      UI.scene.weather = "none";
      UI.requestRender();
      return "1";
    })()`);
    await sleep(500);
    const r = await evalJs(`(() => {
      const cv = document.getElementById("plan");
      const d2 = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let n = 0;
      for (let i = 0; i < d2.length; i += 4) {
        if (Math.abs(d2[i] - window.__snap[i]) + Math.abs(d2[i + 1] - window.__snap[i + 1])
          + Math.abs(d2[i + 2] - window.__snap[i + 2]) > 12) n++;
      }
      return JSON.stringify({ n });
    })()`);
    const o = JSON.parse(r.val);
    ok("P2 diff pixels haze → none > 150", o.n > 150, o.n + " px changés");
    /* remise en haze pour la suite */
    await evalJs(`(() => { UI.scene.weather = "haze"; UI.requestRender(); return "1"; })()`);
    await sleep(300);
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR5 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });