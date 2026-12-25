/* probe-r3.js — Chantier A (2026-12-25) : lux au sujet.
   P0 page : Light.faceInfo sur la scène courante (subj, contribs, totLux > 0,
      ratio numérique ou "∞", EXPO_REF 3224, T-stop cohérent).
   P1 bilan : clic btnBilan → window.__bilan.face (totLux/tStop/ratio/n) +
      section DOM « Sujet — illumination au visage » (4 cards + table Source/
      Rôle/lx) + totLux ≈ recalcul direct faceInfo ; Escape referme.
   P2 aperçu : #lightStats contient la row « Visage · X lx · f/N », même lx.
   P3 radar : clic btnRadar → window.__radar.faceLux/faceT/faceR + pixels
      ambre du badge sous l'en-tête ; retour face → __radar.on false.
   Usage : node tools/probe-r3.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9387;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r3");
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

  /* ══ P0 : faceInfo sur la scène courante ══ */
  let totLuxDirect = 0;
  {
    const r = await evalJs(`(() => {
      const S = UI.view.scene;
      const subj = UI.view.subjP || S.elements.find(e => e.kind === "subject");
      if (!subj) return JSON.stringify({ subj: false });
      const fi = Light.faceInfo(S, subj);
      const tot = fi.contribs.reduce((a, c) => a + (c.lux || 0), 0);
      return JSON.stringify({
        subj: true, fn: typeof Light.faceInfo === "function", expo: Light.EXPO_REF,
        tot, nC: fi.contribs.length,
        roles: fi.contribs.map(c => c.role),
        ratioT: typeof fi.ratio, ratio: fi.ratio === "∞" ? "inf" : +(+fi.ratio).toFixed(2),
        shSoft: +fi.shSoft.toFixed(2),
        tStop: +(2.8 * Math.sqrt(tot / Light.EXPO_REF)).toFixed(2),
      });
    })()`);
    if (r.err) { ok("P0 faceInfo scène", false, r.err); } else {
      const o = JSON.parse(r.val);
      totLuxDirect = o.tot || 0;
      ok("P0 faceInfo fonction + EXPO_REF", o.fn && o.expo === 3224, "EXPO_REF " + o.expo);
      ok("P0 sujet de scène présent", o.subj, "sujet " + (o.subj ? "oui" : "non"));
      ok("P0 contribs + totLux > 0,5", o.nC >= 1 && o.tot > 0.5, "nC " + o.nC + ", tot " + (+o.tot).toFixed(1) + " lx, rôles " + (o.roles || []).join("/"));
      ok("P0 ratio numérique ou ∞", o.ratioT === "number" || o.ratio === "inf", o.ratioT + " " + o.ratio);
      ok("P0 T-stop cohérent (2,8·√lx/réf.)", o.tStop > 0 && Math.abs(o.tStop - 2.8 * Math.sqrt(o.tot / 3224)) < 0.01, "f/" + o.tStop + " · shSoft " + o.shSoft);
    }
  }

  /* ══ P1 : bilan — window.__bilan.face + section DOM ══ */
  let totLuxBilan = 0;
  {
    await evalJs(`(() => { document.getElementById("btnBilan").click(); return "1"; })()`);
    await sleep(500);
    const r = await evalJs(`(() => {
      const f = window.__bilan && window.__bilan.face;
      const body = document.getElementById("bilanBody");
      const txt = body ? body.textContent : "";
      const ks = [...document.querySelectorAll("#bilanBody .bil-k")].map(e => e.textContent);
      const ths = [...document.querySelectorAll("#bilanBody table.bil-t th")].map(e => e.textContent);
      return JSON.stringify({
        open: !document.getElementById("modalRoot").classList.contains("hidden"),
        face: f,
        hasSec: txt.indexOf("Sujet — illumination au visage") >= 0,
        secOrder: txt.indexOf("illumination au visage") < txt.indexOf("Circuits & breakers") || txt.indexOf("Circuits & breakers") < 0,
        cards: ks.filter(k => k === "Visage" || k === "Ratio key : fill" || k === "T-stop · 1/50 s" || k === "Ombres").length,
        hasSrc: ths.indexOf("Source") >= 0 && ths.indexOf("Rôle") >= 0,
        nRows: document.querySelectorAll("#bilanBody table.bil-t tbody tr").length,
      });
    })()`);
    if (r.err) { ok("P1 bilan", false, r.err); } else {
      const o = JSON.parse(r.val);
      const f = o.face || {};
      totLuxBilan = f.totLux || 0;
      ok("P1 modal bilan ouvert", o.open);
      ok("P1 __bilan.face présent", !!f && f.totLux > 0 && f.tStop > 0 && f.n >= 1,
        "totLux " + f.totLux + ", tStop " + f.tStop + ", ratio " + f.ratio + ", n " + f.n);
      ok("P1 totLux ≈ recalcul direct", Math.abs(totLuxBilan - totLuxDirect) < 0.15,
        "bilan " + totLuxBilan + " vs direct " + totLuxDirect.toFixed(1));
      ok("P1 section « Sujet — illumination au visage »", o.hasSec && o.secOrder);
      ok("P1 4 cards (Visage/Ratio/T-stop/Ombres)", o.cards === 4, o.cards + "/4");
      ok("P1 table Source/Rôle", o.hasSrc && o.nRows >= 1, o.nRows + " lignes");
    }
    /* Escape → fermeture */
    await evalJs(`(() => { window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); return "1"; })()`);
    await sleep(300);
    const r2 = await evalJs(`(() => document.getElementById("modalRoot").classList.contains("hidden") ? "closed" : "open")()`);
    ok("P1 Escape referme le modal", r2.val === "closed", r2.val);
  }

  /* ══ P2 : aperçu sujet — row « Visage » ══ */
  {
    const r = await evalJs(`(() => {
      const rows = [...document.querySelectorAll("#lightStats .ls-row")];
      const row = rows.find(r0 => { const n = r0.querySelector(".ls-name"); return n && n.textContent === "Visage"; });
      const v = row ? row.querySelector(".ls-val").textContent : null;
      return JSON.stringify({ found: !!row, v, nRows: rows.length });
    })()`);
    if (r.err) { ok("P2 aperçu Visage", false, r.err); } else {
      const o = JSON.parse(r.val);
      const m = o.v && o.v.match(/^(\d+) lx · f\/([\d.,]+)$/);
      ok("P2 row « Visage » dans #lightStats", o.found && !!m, o.v + " (" + o.nRows + " rows)");
      ok("P2 lx aperçu ≈ bilan", m && Math.abs(+m[1] - totLuxBilan) < 1.5,
        "aperçu " + (m ? m[1] : "?") + " vs bilan " + totLuxBilan);
    }
  }

  /* ══ P3 : radar — badge lux + pixels ambre ══ */
  {
    await evalJs(`(() => { document.getElementById("btnRadar").click(); return "1"; })()`);
    await sleep(600);
    const r = await evalJs(`(() => {
      const rd = window.__radar || {};
      const cv = document.getElementById("plan");
      const ctx = cv.getContext("2d");
      const d = ctx.getImageData(8, 28, 420, 14).data;
      let amber = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i] > 170 && d[i + 1] > 100 && d[i + 2] < 130) amber++;
      }
      return JSON.stringify({ on: rd.on, hasSubj: rd.hasSubj, faceLux: rd.faceLux, faceT: rd.faceT, faceR: rd.faceR, amber });
    })()`);
    if (r.err) { ok("P3 radar", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P3 radar actif + sujet", o.on === true && o.hasSubj === true);
      ok("P3 __radar.faceLux > 0 ≈ bilan", o.faceLux > 0 && Math.abs(o.faceLux - totLuxBilan) < 1.5,
        "radar " + o.faceLux + " vs bilan " + totLuxBilan);
      ok("P3 badge f/N + ratio formatés", /^\d+,\d$/.test(o.faceT || "") && /\d+,\d:1|∞|—/.test(o.faceR || ""),
        "f/" + o.faceT + " · " + o.faceR);
      ok("P3 pixels ambre du badge (y 28-42)", o.amber > 20, o.amber + " px");
    }
    /* retour au plan */
    await evalJs(`(() => { document.getElementById("btnRadar").click(); return "1"; })()`);
    await sleep(400);
    const r2 = await evalJs(`(() => JSON.stringify({ on: (window.__radar || {}).on }))()`);
    ok("P3 retour plan → __radar.on false", JSON.parse(r2.val).on === false, r2.val);
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR3 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });