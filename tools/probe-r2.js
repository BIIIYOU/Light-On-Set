/* probe-r2.js — R2 (2026-12-25) : position solaire par date/heure/lieu
   (DATA.sunPos + inspecteur « Soleil — position réelle ») + autonomie
   étendue au mode auto. Port 9386.
   P0 vm-less (page) : sunPos Paris 25/12 12:00 (az ~168, alt ~16,9),
      midi solaire (alt max ~17,8 à az ~180), lever ~8h49 / coucher ~16h52,
      newScene.sunCalc défauts, sanitize sunCalc (null / partiel / cap).
   P1 inspecteur : clic CDP sur le soleil → sec « Soleil — position réelle »,
      .sun-calc 5 champs + 3 boutons ; date/heure/lieu → Calculer →
      sunAz/sunAlt = (az_vrai − cap − 90) mod 360 ; cap 90 → az 348 ;
      Placer → élément déplacé au cap ; Maintenant → date/heure du jour.
   P2 autonomie : lumière V-mount en AUTO → row Batterie + « ≈ X h à fond »
      (avant : mode « batterie » seulement) ; lumière secteur → pas de row.
   Usage : node tools/probe-r2.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9386;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r2");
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

  /* clic CDP aux coordonnées monde (x, y) d'un élément */
  async function clickWorld(x, y) {
    const geo = await evalJs(`(() => {
      const c = document.getElementById("plan");
      const r = c.getBoundingClientRect();
      return JSON.stringify({ l: r.left, t: r.top, s: UI.view.scale, ox: UI.view.ox, oy: UI.view.oy });
    })()`);
    if (geo.err) return false;
    const o = JSON.parse(geo.val);
    const sx = o.l + x * o.s + o.ox, sy = o.t + y * o.s + o.oy;
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: Math.round(sx), y: Math.round(sy), button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: Math.round(sx), y: Math.round(sy), button: "left", clickCount: 1 });
    await sleep(350);
    return true;
  }

  /* ══ P0 : sunPos + sunCalc (page) ══ */
  {
    const r = await evalJs(`(() => {
      const sp = DATA.sunPos;
      if (typeof sp !== "function") return JSON.stringify({ fn: false });
      const p12 = sp(new Date(2026, 11, 25, 12, 0, 0).getTime(), 48.8566, 2.3522);
      /* midi solaire : scan 10 min */
      let best = null;
      for (let mi = 0; mi < 24 * 60; mi += 10) {
        const p = sp(new Date(2026, 11, 25, 0, 0, 0).getTime() + mi * 60000, 48.8566, 2.3522);
        if (!best || p.alt > best.alt) best = { mi, alt: p.alt, az: p.az };
      }
      /* lever / coucher : bisection sur alt = 0 */
      const altAt = mi => sp(new Date(2026, 11, 25, 0, 0, 0).getTime() + mi * 60000, 48.8566, 2.3522).alt;
      const cross = (lo, hi) => {
        for (let i = 0; i < 40; i++) {
          const mid = (lo + hi) / 2;
          if ((altAt(mid) > 0) === (altAt(lo) > 0)) lo = mid; else hi = mid;
        }
        return (lo + hi) / 2;
      };
      const rise = cross(300, 600), set = cross(900, 1100);
      /* sunCalc : défauts + sanitize */
      const sc0 = Scene.newScene("t");
      const d0 = JSON.parse(JSON.stringify(sc0.sunCalc));
      const sc1 = Scene.newScene("t1"); sc1.sunCalc = null; const s1 = Scene.sanitize(sc1);
      const d1 = JSON.parse(JSON.stringify(s1.sunCalc));
      const sc2 = Scene.newScene("t2"); sc2.sunCalc = { lat: "abc", cap: 400, date: 7 }; const s2 = Scene.sanitize(sc2);
      const d2 = s2.sunCalc;
      const sc3 = Scene.newScene("t3"); sc3.sunCalc = { cap: -30 }; const s3 = Scene.sanitize(sc3);
      const d3 = s3.sunCalc.cap;
      return JSON.stringify({
        fn: true, az12: p12.az, alt12: p12.alt,
        midiMi: best.mi, midiAlt: best.alt, midiAz: best.az,
        rise, set, d0, d1, d2, d3,
      });
    })()`);
    if (r.err) { ok("P0 eval", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P0 DATA.sunPos existe", o.fn === true, "");
      ok("P0 Paris 12:00 az ~168", o.az12 > 166 && o.az12 < 170, o.az12 && o.az12.toFixed(2));
      ok("P0 Paris 12:00 alt ~16,9", o.alt12 > 15.9 && o.alt12 < 17.9, o.alt12 && o.alt12.toFixed(2));
      ok("P0 midi alt max ~17,8", o.midiAlt > 17.3 && o.midiAlt < 18.2, o.midiAlt.toFixed(2) + " à " + Math.floor(o.midiMi / 60) + "h" + String(o.midiMi % 60).padStart(2, "0"));
      ok("P0 midi az ~180", o.midiAz > 178 && o.midiAz < 182, o.midiAz.toFixed(2));
      ok("P0 lever ~8h49", o.rise > 505 && o.rise < 555, Math.floor(o.rise / 60) + "h" + String(Math.round(o.rise % 60)).padStart(2, "0"));
      ok("P0 coucher ~16h52", o.set > 1000 && o.set < 1045, Math.floor(o.set / 60) + "h" + String(Math.round(o.set % 60)).padStart(2, "0"));
      ok("P0 newScene.sunCalc défauts", o.d0 && o.d0.date === "" && o.d0.time === "" && o.d0.lat === 48.86 && o.d0.lon === 2.35 && o.d0.cap === 0, JSON.stringify(o.d0));
      ok("P0 sanitize null → défauts", o.d1 && o.d1.lat === 48.86 && o.d1.cap === 0, JSON.stringify(o.d1));
      ok("P0 sanitize partiel", o.d2.lat === 48.86 && o.d2.cap === 40 && o.d2.date === "", JSON.stringify(o.d2));
      ok("P0 sanitize cap négatif", o.d3 === 330, o.d3);
    }
  }

  /* ══ P1 : inspecteur soleil — calcul + placement ══ */
  {
    const r0 = await evalJs(`(() => {
      const S = UI.scene;
      S.elements = [];
      const sun = DATA.makeElement("light", "soleil", 4.5, 3.25);
      S.elements.push(sun);
      S.settings.beams = true; S.settings.shadows = false; S.settings.grid = false;
      S.settings.angles = false; S.settings.labels = false; S.settings.heat = false;
      S.rot = 0; S.mirrorLine = "";
      UI.requestRender();
      return sun.id;
    })()`);
    if (r0.err) { ok("P1 scène", false, r0.err); }
    await clickWorld(4.5, 3.25);
    const r = await evalJs(`(async () => {
      const S = UI.scene;
      const sun = S.elements.find(e => e.kind === "light");
      const secs = [...document.querySelectorAll("#inspector .insp-sec-title")].map(s => s.textContent);
      const box = document.querySelector("#inspector .sun-calc");
      if (!box) return JSON.stringify({ found: false, secs });
      const inputs = [...box.querySelectorAll("input")];
      const types = inputs.map(i => i.type);
      const btns = [...box.querySelectorAll("button")].map(b => b.textContent);
      const setF = (sel, v) => { const i = box.querySelector(sel); i.value = v; i.dispatchEvent(new Event("change")); };
      /* champs : date, time, lat, lon, cap (ordre DOM) */
      const calcBtn = [...box.querySelectorAll("button")].find(b => b.textContent.indexOf("Calculer") >= 0);
      const placeBtn = [...box.querySelectorAll("button")].find(b => b.textContent.indexOf("Placer") >= 0);
      const nowBtn = [...box.querySelectorAll("button")].find(b => b.textContent.indexOf("Maintenant") >= 0);
      /* 1) calcul Paris 25/12 12:00, cap 0 → az plan = 167,87 − 90 = 77,87 → 78 */
      setF('input[type="date"]', "2026-12-25");
      setF('input[type="time"]', "12:00");
      const nums = [...box.querySelectorAll('input[type="number"]')];
      nums[0].value = "48.86"; nums[0].dispatchEvent(new Event("change"));
      nums[1].value = "2.35"; nums[1].dispatchEvent(new Event("change"));
      nums[2].value = "0"; nums[2].dispatchEvent(new Event("change"));
      calcBtn.click();
      await new Promise(r => setTimeout(r, 250));
      const az1 = sun.sunAz, alt1 = sun.sunAlt;
      /* 2) cap 90 → az plan = 167,87 − 90 − 90 = −12,13 → 348 */
      const box2 = document.querySelector("#inspector .sun-calc");
      const nums2 = [...box2.querySelectorAll('input[type="number"]')];
      nums2[2].value = "90"; nums2[2].dispatchEvent(new Event("change"));
      [...box2.querySelectorAll("button")].find(b => b.textContent.indexOf("Calculer") >= 0).click();
      await new Promise(r => setTimeout(r, 250));
      const az2 = sun.sunAz;
      /* 3) Placer → x/y au cap 348, d = 9×0,6+2 = 7,4 */
      [...document.querySelectorAll("#inspector .sun-calc button")].find(b => b.textContent.indexOf("Placer") >= 0).click();
      await new Promise(r => setTimeout(r, 250));
      const px = sun.x, py = sun.y;
      /* 4) Maintenant → date/heure du jour */
      [...document.querySelectorAll("#inspector .sun-calc button")].find(b => b.textContent.indexOf("Maintenant") >= 0).click();
      await new Promise(r => setTimeout(r, 250));
      const n = new Date(); const z = v => String(v).padStart(2, "0");
      const expDate = n.getFullYear() + "-" + z(n.getMonth() + 1) + "-" + z(n.getDate());
      const expH = n.getHours(), expM = n.getMinutes();
      return JSON.stringify({
        found: true, secs, types, btns,
        az1, alt1, az2, px, py,
        scDate: S.sunCalc.date, scTime: S.sunCalc.time, expDate, expH, expM,
      });
    })()`);
    if (r.err) { ok("P1 eval", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P1 sec « Soleil — position réelle »", o.found === true && (o.secs || []).some(s => s.indexOf("position réelle") >= 0), (o.secs || []).join(" | "));
      ok("P1 5 champs date/time/num×3", o.found && (o.types || []).join(",") === "date,time,number,number,number", (o.types || []).join(","));
      ok("P1 3 boutons", o.found && (o.btns || []).length === 3 && o.btns.some(b => b.indexOf("Calculer") >= 0) && o.btns.some(b => b.indexOf("Placer") >= 0) && o.btns.some(b => b.indexOf("Maintenant") >= 0), (o.btns || []).join(" / "));
      ok("P1 Calculer cap 0 → az 78 / alt 17", o.az1 === 78 && (o.alt1 === 17 || o.alt1 === 16), o.az1 + " / " + o.alt1);
      ok("P1 Calculer cap 90 → az 348", o.az2 === 348, o.az2);
      /* Placer : cap 348 → dir (cos, sin) = (0,978, −0,208) ; x = 4,5+7,24 ; y = 3,25−1,54 */
      ok("P1 Placer au cap 348", Math.abs(o.px - (4.5 + Math.cos(348 * Math.PI / 180) * 7.4)) < 0.05 && Math.abs(o.py - (3.25 + Math.sin(348 * Math.PI / 180) * 7.4)) < 0.05, o.px.toFixed(2) + " ; " + o.py.toFixed(2));
      ok("P1 Maintenant → date du jour", o.scDate === o.expDate, o.scDate + " vs " + o.expDate + " · " + o.scTime);
    }
  }

  /* ══ P2 : autonomie auto V-mount ══ */
  {
    const vId = await evalJs(`DATA.LIGHTS.find(l => DATA.pwrOf(l.id) === "V").id`);
    const vDef = vId.err ? "aputure-ls-300x" : vId.val;
    const r0 = await evalJs(`(() => {
      const S = UI.scene;
      S.elements = [];
      const a = DATA.makeElement("light", "${vDef}", 3, 3);          /* V en auto */
      const b = DATA.makeElement("light", "${vDef}", 7, 3);
      b.pwrMode = "secteur";                                          /* secteur */
      S.elements.push(a, b);
      S.settings.beams = false; S.settings.shadows = false; S.settings.grid = false;
      S.settings.angles = false; S.settings.labels = false; S.settings.heat = false;
      UI.requestRender();
      return JSON.stringify({ a: a.id, b: b.id });
    })()`);
    if (r0.err) { ok("P2 scène", false, r0.err); }
    const o0 = JSON.parse(r0.val || "{}");
    await clickWorld(3, 3);
    const r1 = await evalJs(`(() => {
      const rows = [...document.querySelectorAll("#inspector .insp-row")];
      const bRow = rows.find(r => { const l = r.querySelector("label"); return l && l.textContent === "Batterie"; });
      const info = [...document.querySelectorAll("#inspector .insp-info")].map(d => d.textContent);
      return JSON.stringify({
        hasBatt: !!bRow,
        battVal: bRow ? bRow.querySelector("select").value : null,
        info,
      });
    })()`);
    await clickWorld(7, 3);
    const r2 = await evalJs(`(() => {
      const rows = [...document.querySelectorAll("#inspector .insp-row")];
      const bRow = rows.find(r => { const l = r.querySelector("label"); return l && l.textContent === "Batterie"; });
      return JSON.stringify({ hasBatt: !!bRow });
    })()`);
    if (r1.err) { ok("P2 eval V", false, r1.err); }
    else if (r2.err) { ok("P2 eval secteur", false, r2.err); }
    else {
      const o1 = JSON.parse(r1.val), o2 = JSON.parse(r2.val);
      ok("P2 V auto → row Batterie", o1.hasBatt === true, o1.battVal);
      ok("P2 batterie par défaut vm-98", o1.battVal === "vm-98", o1.battVal);
      const rt = (o1.info || []).find(t => /à fond/.test(t)) || "";
      ok("P2 autonomie « ≈ X h à fond »", /h/.test(rt) && /Wh × 90 %/.test(rt), rt.slice(0, 80));
      ok("P2 secteur → pas de row Batterie", o2.hasBatt === false, "");
    }
  }

  /* ══ P3 : grip tissu — occultation (hauteur + transmission) ══ */
  {
    const r = await evalJs(`(() => {
      const S = UI.scene;
      const mk = (kind, defId, x, y) => { const e = DATA.makeElement(kind, defId, x, y); S.elements.push(e); return e; };
      S.elements = [];
      const subj = mk("subject", "sub-solo", 5, 3.25);
      mk("light", "de-sisti-f20-d", 1, 3.25);
      /* rayon lumière 2,0 m → yeux 1,2 m : hauteur ~1,6 m au milieu (x = 3) */
      const occT = () => {
        const occ = Light.occluders(S, { ignore: new Set([subj.id]) });
        return Light.transmission(S, 1, 3.25, 5, 3.25, occ, 2.0, 1.2);
      };
      const tNone = occT();
      const flag = mk("gear", "flag", 3, 3.25);
      const hFlag = flag.height;                 /* défaut = ph catalogue 1,7 */
      const tFlag = occT();                      /* 1,6 < 1,72 → bloqué */
      flag.height = 2.4; const tFlagHi = occT();
      flag.height = 1.0; const tFlagLo = occT(); /* 1,6 > 1,02 → passe dessus */
      S.elements = S.elements.filter(e => e !== flag);
      const scrim = mk("gear", "scrim", 3, 3.25);
      const tScrim = occT();                     /* soie 0,55 */
      scrim.transmit = 0.2; const tScrim20 = occT();
      const defs = {};
      for (const id of ["flag", "flag-44", "flag-22", "floppy", "scrim", "scrim-full", "scrim-half", "frame-diff"]) {
        defs[id] = DATA.makeElement("gear", id, 0, 0).height;
      }
      return JSON.stringify({ tNone, tFlag, tFlagHi, tFlagLo, tScrim, tScrim20, hFlag, defs });
    })()`);
    if (r.err) { ok("P3 eval", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P3 ph défauts = GEAR_H", o.defs.flag === 1.7 && o.defs["flag-44"] === 1.8 && o.defs["flag-22"] === 1.5 &&
        o.defs.floppy === 1.9 && o.defs.scrim === 1.9 && o.defs["scrim-full"] === 2.6 &&
        o.defs["scrim-half"] === 2 && o.defs["frame-diff"] === 1.6, JSON.stringify(o.defs));
      ok("P3 sans tissu → libre", o.tNone === 1, o.tNone);
      ok("P3 flag 1,7 m bloque (rayon 1,6)", o.tFlag === 0, o.tFlag);
      ok("P3 flag 2,4 m bloque", o.tFlagHi === 0, o.tFlagHi);
      ok("P3 flag 1,0 m → rayon passe", o.tFlagLo === 1, o.tFlagLo);
      ok("P3 soie → 0,55", Math.abs(o.tScrim - 0.55) < 0.001, o.tScrim);
      ok("P3 soie transmit 0,2 → 0,2", Math.abs(o.tScrim20 - 0.2) < 0.001, o.tScrim20);
    }
    /* inspecteur : flag sélectionné → rows Hauteur + Transmission + Largeur */
    await evalJs(`(() => {
      const S = UI.scene;
      S.elements = [];
      const e = DATA.makeElement("gear", "flag", 3, 3.25);
      S.elements.push(e);
      UI.requestRender();
      return e.id;
    })()`);
    await clickWorld(3, 3.25);
    const r2 = await evalJs(`(() => {
      const rows = [...document.querySelectorAll("#inspector .insp-row")];
      const lab = rows.map(r => { const l = r.querySelector("label"); return l ? l.textContent : ""; });
      const hRow = rows.find(r => { const l = r.querySelector("label"); return l && l.textContent === "Hauteur"; });
      const tR = rows.find(r => { const l = r.querySelector("label"); return l && l.textContent === "Transmission"; });
      const lR = rows.find(r => { const l = r.querySelector("label"); return l && l.textContent === "Largeur"; });
      return JSON.stringify({
        lab,
        hasH: !!hRow, hasT: !!tR, hasL: !!lR,
        tVal: tR ? tR.querySelector("input[type=range]").value : null,
      });
    })()`);
    if (r2.err) { ok("P3 inspecteur", false, r2.err); } else {
      const o = JSON.parse(r2.val);
      ok("P3 rows Hauteur/Transmission/Largeur", o.hasH && o.hasT && o.hasL, (o.lab || []).join(" | "));
      ok("P3 transmission drapeau = 0 %", o.tVal === "0", o.tVal);
    }
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR2 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });