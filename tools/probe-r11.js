/* probe-r11.js — R11 fond de panier (2026-12-26) : catalogue caméras/
   optiques étendu, cutter bash (drapeau incliné couplé C-stand), soleil
   sur room.pts (ray-cast polygone + fallback).
   P1 catalogues (46/380/59, ids uniques, formes, cutter, GEAR_H, capteurs)
   P2 pixels plan (diff avec/sans cutter)   P3 pixels 3D (vue 3D)
   P4 dropdown inverse Réflecteur (bounce + block)
   P5 couplage setHold cutter ⇄ C-stand
   P6 soleil room.pts rectangle (cap 90 → bord + 2 m)
   P7 soleil triangle + fallback sans pts
   Port 9395, profil .chrome-r11. Usage : node tools/probe-r11.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9395;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r11");
const fs = require("fs");
try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ok = (name, pass, detail) => R.push([name, !!pass, detail === undefined ? "" : String(detail)]);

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
  window.__rowLabels = function () {
    return [...document.querySelectorAll(".insp-row label")].map(l => l.textContent);
  };
  window.__inspBtn = function (txt) {
    const b = [...document.querySelectorAll("button")].find(x => x.textContent.indexOf(txt) >= 0);
    if (!b) return "absent";
    b.click();
    return "ok";
  };
  window.__snapPix = function () {
    const cv = document.getElementById("plan");
    window.__snapA = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
    return 1;
  };
  window.__diffPix = function () {
    const cv = document.getElementById("plan");
    const b = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
    const a = window.__snapA;
    let n = 0;
    for (let i = 0; i < b.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
    }
    return n;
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
  await evalJs(HELPERS);

  /* ══ P1 : catalogues ══ */
  {
    const r = await evalJs(`(() => {
      const D = DATA;
      const dup = a => { const s = new Set(); let n = 0; for (const x of a) { if (s.has(x.id)) n++; s.add(x.id); } return n; };
      const badLens = D.LENSES.filter(l => !(l.mm > 0) || !(l.f > 0)
        || (l.mmMin !== undefined && !(l.mmMin <= l.mm && l.mm <= l.mmMax))).map(l => l.id);
      const badCam = D.CAMERAS.filter(c => !(Array.isArray(c.mounts) && c.mounts.length)
        || !(Array.isArray(c.sensor) && c.sensor.length === 2)).map(c => c.id);
      const cb = D.gearById["cutter-bash"];
      const cam = id => D.CAMERAS.find(c => c.id === id) || {};
      return JSON.stringify({
        cams: D.CAMERAS.length, lenses: D.LENSES.length, gear: D.GEAR.length,
        dupCams: dup(D.CAMERAS), dupLens: dup(D.LENSES),
        badLens: badLens.slice(0, 5), badCam: badCam.slice(0, 5),
        cb: cb && { shape: cb.shape, block: cb.block, cutTilt: !!cb.cutTilt, ph: cb.ph, w: cb.w },
        gh: Light.GEAR_H["cutter-bash"],
        fx2: cam("sony-fx2").sensor, vxl: cam("red-vraptor-xl").sensor,
        c12k: cam("bmm-ursa-cine-12k").lensMount, c80m: cam("canon-c80").lensMount,
        xt5: cam("fuji-x-t5").sensor,
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P1 catalogues : 46 caméras · 380 optiques · 59 gear · ids uniques · formes · cutter-bash · GEAR_H 1,7",
      o.cams === 46 && o.lenses === 380 && o.gear === 59
      && o.dupCams === 0 && o.dupLens === 0
      && o.badLens.length === 0 && o.badCam.length === 0
      && o.cb && o.cb.shape === "rect" && o.cb.block === 1 && o.cb.cutTilt === true && o.cb.ph === 1.7 && o.cb.w === 1.2
      && o.gh === 1.7
      && o.fx2[0] === 35.7 && o.fx2[1] === 23.8
      && o.vxl[0] === 40.96 && o.vxl[1] === 21.6
      && o.c12k === "LPL" && o.c80m === "RF" && o.xt5[0] === 23.5,
      JSON.stringify(o));
  }

  /* ══ Scène T11 : sujet + cutter + C-stand + flag + ombrelle ══ */
  await evalJs(`(() => {
    const s = Scene.newScene("T11-CUT");
    const sub = DATA.makeElement("subject", "sub-solo", 2, 4);
    const cb = DATA.makeElement("gear", "cutter-bash", 4, 3);
    const cs = DATA.makeElement("gear", "c-stand", 5.5, 3);
    const fl = DATA.makeElement("gear", "flag", 6.5, 3);
    const um = DATA.makeElement("gear", "umb-d", 7.5, 3);
    s.elements.push(sub, cb, cs, fl, um);
    UI.scene = s;
    if (UI.fitView) UI.fitView();
    UI.requestRender();
    window.__cb = cb; window.__cs = cs; window.__fl = fl; window.__um = um;
    return "1";
  })()`);
  await sleep(600);

  /* ══ P2 : pixels plan — diff avec/sans cutter ══ */
  {
    await evalJs(`window.__snapPix()`);
    await evalJs(`(() => {
      const s = UI.scene;
      s.elements = s.elements.filter(e => e !== window.__cb);
      UI.requestRender();
      return 1;
    })()`);
    await sleep(450);
    const n = (await evalJs(`window.__diffPix()`)).val;
    await evalJs(`(() => {
      UI.scene.elements.push(window.__cb);
      UI.requestRender();
      return 1;
    })()`);
    await sleep(300);
    ok("P2 plan : le cutter dessine (diff pixels avec/sans > 40)", n > 40, "diff = " + n + " px");
  }

  /* ══ P3 : pixels 3D — vue 3D, diff avec/sans cutter ══ */
  {
    await evalJs(`document.getElementById("pv3d").click(); 1`);
    await sleep(600);
    await evalJs(`window.__snapPix()`);
    await evalJs(`(() => {
      const s = UI.scene;
      s.elements = s.elements.filter(e => e !== window.__cb);
      UI.requestRender();
      return 1;
    })()`);
    await sleep(450);
    const n = (await evalJs(`window.__diffPix()`)).val;
    await evalJs(`(() => {
      UI.scene.elements.push(window.__cb);
      UI.requestRender();
      document.getElementById("pvFace").click();
      return 1;
    })()`);
    await sleep(500);
    ok("P3 3D : le cutter inclinée dessine en vue 3D (diff > 40)", n > 40, "diff = " + n + " px");
  }

  /* ══ P4 : dropdown inverse « Réflecteur » (bounce + block) ══ */
  {
    await evalJs(`window.__clickEl(window.__cs)`);
    await sleep(250);
    const r = await evalJs(`(() => {
      const labels = window.__rowLabels();
      const row = [...document.querySelectorAll(".insp-row")].find(rr => {
        const l = rr.querySelector("label");
        return l && l.textContent === "Réflecteur";
      });
      const opts = row ? [...row.querySelectorAll("select option")].map(o => o.value) : [];
      return JSON.stringify({
        hasRow: labels.indexOf("Réflecteur") >= 0,
        cb: opts.indexOf(window.__cb.id) >= 0,
        fl: opts.indexOf(window.__fl.id) >= 0,
        um: opts.indexOf(window.__um.id) >= 0,
        n: opts.length,
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P4 dropdown inverse : row « Réflecteur » sur C-stand · options = cutter + flag + ombrelle",
      o.hasRow && o.cb && o.fl && o.um, JSON.stringify(o));
  }

  /* ══ P5 : couplage setHold cutter ⇄ C-stand ══ */
  {
    await evalJs(`window.__clickEl(window.__cb)`);
    await sleep(250);
    const labels = (await evalJs(`JSON.stringify(window.__rowLabels())`)).val;
    const hasRow = JSON.parse(labels).indexOf("Trépied") >= 0;
    await evalJs(`window.__setRow("Trépied", window.__cs.id)`);
    const r = await evalJs(`(() => {
      const cb = window.__cb, cs = window.__cs;
      return JSON.stringify({
        sid: cb.standId, hid: cs.holdId, csId: cs.id, cbId: cb.id,
        snap: cb.x === cs.x && cb.y === cs.y,
        h: cb.height,
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P5 couplage : row « Trépied » sur cutter · standId/holdId croisés · snap position · hauteur ph conservée",
      hasRow && o.sid === o.csId && o.hid === o.cbId && o.snap && o.h === 1.7,
      JSON.stringify(o));
  }

  /* ══ Scène soleil : P6/P7 ══ */
  await evalJs(`(() => {
    const s = Scene.newScene("T11-SOLEIL");
    const sun = DATA.makeElement("light", "soleil", 4, 2.5);
    s.elements.push(sun);
    UI.scene = s;
    window.__sun = sun;
    if (UI.fitView) UI.fitView();
    UI.requestRender();
    return "1";
  })()`);
  await sleep(500);

  /* P6 : rectangle 8×5, cap 90 → bord y=5 à t=2,5 → d=4,5 → (4, 7) */
  {
    await evalJs(`(() => {
      UI.scene.room.pts = [[0,0],[8,0],[8,5],[0,5]];
      window.__sun.sunAz = 90;
      return 1;
    })()`);
    await evalJs(`window.__clickEl(window.__sun)`);
    await sleep(250);
    await evalJs(`window.__inspBtn("Placer le soleil")`);
    await sleep(350);
    const r = await evalJs(`JSON.stringify({ x: +window.__sun.x.toFixed(3), y: +window.__sun.y.toFixed(3) })`);
    const o = JSON.parse(r.val);
    ok("P6 soleil room.pts rectangle : cap 90 → centroïde (4;2,5) + bord 2,5 m + 2 m → (4 ; 7)",
      Math.abs(o.x - 4) < 0.05 && Math.abs(o.y - 7) < 0.05, JSON.stringify(o));
  }

  /* P7a : triangle [[0,0],[10,0],[5,4]], cap 0 → t=10/3 → d=16/3 → 5+16/3 = 31/3 */
  {
    await evalJs(`(() => {
      UI.scene.room.pts = [[0,0],[10,0],[5,4]];
      window.__sun.sunAz = 0;
      return 1;
    })()`);
    await evalJs(`window.__clickEl(window.__sun)`);
    await sleep(250);
    await evalJs(`window.__inspBtn("Placer le soleil")`);
    await sleep(350);
    const r = await evalJs(`JSON.stringify({ x: +window.__sun.x.toFixed(3), y: +window.__sun.y.toFixed(3) })`);
    const o = JSON.parse(r.val);
    ok("P7a soleil triangle : cap 0 → arête à 10/3 m + 2 m → (31/3 ; 4/3)",
      Math.abs(o.x - 31 / 3) < 0.05 && Math.abs(o.y - 4 / 3) < 0.05, JSON.stringify(o));
  }

  /* P7b : sans pts → 0,6 × max(l,h) + 2 depuis le centre */
  {
    await evalJs(`(() => {
      UI.scene.room.pts = null;
      window.__sun.sunAz = 90;
      return 1;
    })()`);
    await evalJs(`window.__clickEl(window.__sun)`);
    await sleep(250);
    await evalJs(`window.__inspBtn("Placer le soleil")`);
    await sleep(350);
    const r = await evalJs(`(() => {
      const w = UI.scene.room.w, h = UI.scene.room.h;
      const exp = 0.6 * Math.max(w, h) + 2;
      return JSON.stringify({ x: +window.__sun.x.toFixed(3), y: +window.__sun.y.toFixed(3),
        ex: w / 2, ey: h / 2 + exp });
    })()`);
    const o = JSON.parse(r.val);
    ok("P7b fallback sans pts : 0,6 × max(l,h) + 2 depuis le centre",
      Math.abs(o.x - o.ex) < 0.05 && Math.abs(o.y - o.ey) < 0.05, JSON.stringify(o));
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR11 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.log("CRASH: " + e.message);
  for (const r of R) console.log("  · déjà : " + r[0] + (r[1] ? " OK" : " KO"));
  process.exit(1);
});