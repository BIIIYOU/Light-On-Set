/* probe-exposition.js — exposition du sujet selon le profil d'image (item 16, 2026-12-20)
   Scène contrôlée : sujet démo + FX6 (liée) + LS 600d. Les deux indicateurs
   (panneau de stats « Expo · » et inspecteur caméra) verdictent désormais
   avec une bande dérivée du profil : band = clamp((stops − 2.2) × 0.3,
   0.5, 1.5).
   Phase 0 : Light.exposureBandOf — null/709/scineto 0.50, hlg 0.63,
             dlog 0.84, slog2 0.99, vlog 1.14, slog3 1.23, logc4 1.29,
             pq 1.50, none 0.50.
   Phase 1 : calibration — ISO choisis pour amener |EV| dans (0.55-1.2]
             (isoA) puis (1.35-2.4] (isoB) ; puis les transitions de
             verdict lues dans le DOM :
             isoA + 709 → hors bande (±0.50) ;
             isoA + S-Log3 → correcte (±1.23) ;
             isoB + S-Log3 → hors bande ;
             isoB + Pas de profil → même verdict que S-Log3 (bande 0.50)
             et ligne « Profil : » masquée ;
             le panneau de stats suit le même verdict à chaque étape ;
             l'EV affiché correspond au EV calculé (±0.06).
   Phase 2 : persistance — debounce 900 ms → localStorage contient le
             profil « none » et l'ISO.
   Erreurs page : Log.enable (level error).
   Port 9392, profil .chrome-probeexpo. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9392;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeexpo");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

const HELPERS = `
  window.__clickEl = async function (el) {
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (el.x * v.scale + v.ox);
    const cy = rect.top + (el.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await new Promise(r => setTimeout(r, 160));
  };
  window.__setRow = async function (labelText, value) {
    const row = [...document.querySelectorAll(".insp-row")].find(r => {
      const l = r.querySelector("label");
      return l && l.textContent === labelText;
    });
    const sel = row && row.querySelector("select");
    if (!sel) return "row-absent";
    sel.value = String(value);
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    return "ok";
  };
  window.__setProfile = async function (optText) {
    const sel = [...document.querySelectorAll("select")]
      .find(s => [...s.options].some(o => o.textContent === "Rec.709 / Standard"));
    if (!sel) return "sel-absent";
    const opt = [...sel.options].find(o => o.textContent === optText);
    if (!opt) return "opt-absent";
    sel.value = opt.value;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    return "ok";
  };
  window.__expoInfo = function () {
    const d = [...document.querySelectorAll(".insp-info")].find(x => x.textContent.indexOf("Exposition :") >= 0);
    return d ? d.textContent : "";
  };
  window.__statsExpo = function () {
    const r = [...document.querySelectorAll(".ls-row")].find(x => x.textContent.indexOf("Expo ·") >= 0);
    return r ? r.textContent : "";
  };
  window.__verdict = function (t, long) {
    if (long) {
      if (t.indexOf("surexposée") >= 0) return "surexpo";
      if (t.indexOf("sous-exposée") >= 0) return "sous";
      if (t.indexOf("correcte") >= 0) return "ok";
    } else {
      if (t.indexOf("surexpo") >= 0) return "surexpo";
      if (t.indexOf("sous-expo") >= 0) return "sous";
      if (t.indexOf("correcte") >= 0) return "ok";
    }
    return "?";
  };`;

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
  const parseOr = raw => {
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) { console.log("  RAW: " + String(raw).slice(0, 500)); ch.kill(); process.exit(1); }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);
  await evalJs("(function () {" + HELPERS + "return 1;})()");

  /* ── Phase 0 : bandes par profil ── */
  const p0 = parseOr(await evalJs(`(function () {
    const ids = [null, "709", "scineto", "hlg", "slog2", "dlog", "vlog", "slog3", "logc4", "pq", "none"];
    const bands = ids.map(id => Light.exposureBandOf(DATA.pictProfileById(id)));
    return JSON.stringify({ bands: bands });
  })()`));
  console.log("-- 0 : exposureBandOf par profil --");
  console.log("   ", JSON.stringify(p0));

  /* ── Phase 1 : calibration + transitions de verdict ── */
  const p1 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cam = DATA.makeElement("camera", "sony-fx6", 3.6, 2.2);
    const light = DATA.makeElement("light", "aputure-ls-600d", 5, 2);
    subj.camId = cam.id;
    S.elements = [subj, cam, light];
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    await window.__clickEl(cam);

    /* Orientation de la lumière : le rot par défaut de makeElement regarde
       à côté — on essaie la direction du sujet puis les quart ±90°, et on
       garde le rot qui maximise l'éclairement du visage */
    const dirA = Math.atan2(subj.y - light.y, subj.x - light.x);
    let best = null;
    for (const cand of [dirA, dirA + Math.PI, dirA + Math.PI / 2, dirA - Math.PI / 2, 0]) {
      light.rot = cand;
      const tp = Light.faceInfo(S, subj).contribs.reduce((s2, c) => s2 + Math.max(0, c.pct), 0);
      if (!best || tp > best.tp) best = { rot: cand, tp: tp };
    }
    light.rot = best.rot;
    const totalPct = best.tp;
    const evOf = iso => Light.exposureEV(totalPct, Object.assign({}, cam, { iso: iso }));
    const pick = (lo, hi, target) => {
      let best = 0, bestD = 1e9;
      for (const i of DATA.ISOS) {
        const a = Math.abs(evOf(i));
        if (a >= lo && a <= hi && Math.abs(a - target) < bestD) { bestD = Math.abs(a - target); best = i; }
      }
      return best;
    };
    const isoA = pick(0.55, 1.2, 0.85);
    const isoB = pick(1.35, 2.4, 1.7);
    if (!isoA || !isoB) return JSON.stringify({ err: "calibration", isoA: isoA, isoB: isoB, totalPct: totalPct });
    const evA = evOf(isoA), evB = evOf(isoB);

    const out = { isoA: isoA, isoB: isoB, evA: +evA.toFixed(3), evB: +evB.toFixed(3), totalPct: +totalPct.toFixed(1) };
    const r1 = await window.__setRow("ISO", isoA);
    let p = await window.__setProfile("Rec.709 / Standard");
    if (r1 !== "ok" || p !== "ok") return JSON.stringify(Object.assign(out, { err: r1 + "/" + p }));
    let t = window.__expoInfo();
    out.v709 = window.__verdict(t, true);
    out.s709 = window.__verdict(window.__statsExpo(), false);
    const mEv = t.match(/([+-]?\\d+\\.\\d) EV/);
    out.evShown = mEv ? +mEv[1] : null;
    out.hasTol = t.indexOf("EV correcte ± 0,50") >= 0;

    p = await window.__setProfile("S-Log3");
    if (p !== "ok") return JSON.stringify(Object.assign(out, { err: "p2/" + p }));
    t = window.__expoInfo();
    out.v3A = window.__verdict(t, true);
    out.s3A = window.__verdict(window.__statsExpo(), false);
    out.hasTol3 = t.indexOf("EV correcte ± 1,23") >= 0;

    const r2 = await window.__setRow("ISO", isoB);
    if (r2 !== "ok") return JSON.stringify(Object.assign(out, { err: "isoB/" + r2 }));
    t = window.__expoInfo();
    out.vB3 = window.__verdict(t, true);
    out.sB3 = window.__verdict(window.__statsExpo(), false);

    p = await window.__setProfile("Pas de profil");
    if (p !== "ok") return JSON.stringify(Object.assign(out, { err: "none/" + p }));
    t = window.__expoInfo();
    out.vNone = window.__verdict(t, true);
    out.sNone = window.__verdict(window.__statsExpo(), false);
    out.noProfilLine = t.indexOf("Profil :") < 0;
    return JSON.stringify(out);
  })()`));
  console.log("-- 1 : transitions de verdict (709 / S-Log3 / Pas de profil) --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : persistance (debounce 900 ms) ── */
  const p2 = parseOr(await evalJs(`(async function () {
    await new Promise(r => setTimeout(r, 1200));
    const raw = localStorage.getItem("lumaplans:v1") || "";
    return JSON.stringify({
      hasProfil: raw.indexOf('"profile":"none"') >= 0,
      hasIso: raw.indexOf('"iso":' + ${p1.isoB}) >= 0,
    });
  })()`));
  console.log("-- 2 : persistance localStorage --");
  console.log("   ", JSON.stringify(p2));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const bandsExp = [0.5, 0.5, 0.5, 0.63, 0.99, 0.84, 1.14, 1.23, 1.29, 1.5, 0.5];
  const okBands = p0.bands.length === 11 && p0.bands.every((b, i) => Math.abs(b - bandsExp[i]) < 1e-9);
  const ok =
    okBands &&
    !p1.err && p1.isoA > 0 && p1.isoB > 0 &&
    Math.abs(p1.evA) >= 0.55 && Math.abs(p1.evA) <= 1.2 &&
    Math.abs(p1.evB) > 1.35 && Math.abs(p1.evB) <= 2.4 &&
    p1.evShown !== null && Math.abs(p1.evShown - p1.evA) < 0.06 &&
    p1.hasTol === true && p1.hasTol3 === true &&
    p1.v709 !== "ok" && p1.s709 === p1.v709 &&
    p1.v3A === "ok" && p1.s3A === "ok" &&
    p1.vB3 !== "ok" && p1.sB3 === p1.vB3 &&
    p1.vNone === p1.vB3 && p1.sNone === p1.vB3 && p1.noProfilLine === true &&
    p2.hasProfil === true && p2.hasIso === true &&
    pageErrors.length === 0;
  console.log(ok
    ? "== OK : exposition selon le profil d'image — bandes dérivées des stops, verdicts 709/S-Log3/Pas de profil aux deux indicateurs, persistance"
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });