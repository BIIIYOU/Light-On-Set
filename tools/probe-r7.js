/* probe-r7.js — Chantier D (2026-12-25) : ouvertures du plateau
   (fenêtres/portes) + jour qui entre. room.ouvertures, winPass/winSpan,
   daylightAt/daylightContribs (faceInfo), injection meterAt, modal Salle
   (Ajouter / mur / type / Suppr), rendu plan (encoche + symbole + halo).
   P0 photométrie : sanitize, winPass (3 cas), faceInfo soleil+fenêtre
      (ciel + patch), faceInfo sans soleil (ciel seul), météo fog ×0,7.
   P1 modal : 2 ouvertures ajoutées, mur changé, type porte (bas 0),
      suppression.
   P2 rendu : bande de pixels bleus sur le mur bas (fenêtre) vs témoin
      sans ouverture ; meterAt contient « Fenêtre N ».
   Usage : node tools/probe-r7.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9391;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r7");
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

  /* ══ P0 : modèle + photométrie directe ══ */
  {
    /* Scène de test : fenêtre mur n (haut), soleil az 270 (propagation +y),
       sujet près du mur face à la fenêtre. Helper posé dans la page. */
    const r0 = await evalJs(`(() => {
      window.__t7 = function (opts) {
        opts = opts || {};
        const s = Scene.newScene("T7");
        s.room.ouvertures = [Object.assign({ id: "o1", mur: "n", pos: 0.5, larg: 2.4,
          type: "fenetre", haut: 2.6, bas: 0.6 }, opts.ov || {})];
        const subj = DATA.makeElement("subject", "sub-solo", 4.5, opts.sy || 1.2);
        subj.rot = -Math.PI / 2; subj.name = "Sujet";
        s.elements.push(subj);
        if (opts.sun !== false) {
          const sun = DATA.makeElement("light", "soleil", 4.5, 3.25);
          sun.sunAz = 270; sun.sunAlt = opts.alt || 15; sun.sunCond = "clear";
          sun.sunSky = true; sun.power = 80; sun.name = "Soleil"; sun.on = true;
          s.elements.push(sun);
        }
        s.__subj = subj;
        return s;
      };
      return "1";
    })()`);
    /* 1. sanitize : ouvertures saletés → 1 entrée coercée */
    const r1 = await evalJs(`(() => {
      const s = Scene.sanitize({ v: 1, id: "x", name: "T", elements: [],
        room: { w: 9, h: 6.5, ouvertures: [
          { mur: "zz", larg: "x", pos: 5, type: "porte", haut: 9, bas: 3 }, 42, null,
          { id: "ok1", mur: "e", pos: 0.2, larg: 1.8, type: "fenetre" }] } });
      const o = s.room.ouvertures;
      return JSON.stringify({ n: o.length, first: o[0], second: o[1] });
    })()`);
    const o1 = JSON.parse(r1.val);
    ok("P0 sanitize ouvertures (junk filtré + coercés)",
      o1.n === 2 && o1.first.mur === "n" && o1.first.type === "porte"
      && o1.first.larg === 1.4 && o1.first.pos === 1 && o1.second.id === "ok1"
      && o1.second.mur === "e" && o1.second.haut === 2.2 && o1.second.bas === 0.9,
      o1.n + " entrée(s) · 1re : mur " + o1.first.mur + " larg " + o1.first.larg + " pos " + o1.first.pos);
    /* 2. winPass direct : dans l'ouverture / côté raté / au-dessus */
    const r2 = await evalJs(`(() => {
      const s = window.__t7();
      const o = s.room.ouvertures[0];
      const D2R = Math.PI / 180;
      const dir = (az, alt) => { const d = { x: -Math.cos(az * D2R), y: -Math.sin(az * D2R) };
        return { x: d.x * Math.cos(alt * D2R), y: d.y * Math.cos(alt * D2R), z: -Math.sin(alt * D2R) }; };
      const a = dir(270, 15);                       /* vers le soleil : traverse */
      const inside = Light.winPass(s, o, 4.5, 2.5, 1.2, -a.x, -a.y, -a.z);
      const side = Light.winPass(s, o, 8.2, 2.5, 1.2, -a.x, -a.y, -a.z);   /* latéral horsouverture */
      const up = Light.winPass(s, o, 4.5, 2.5, 1.2, 0, -0.5, 0.866);       /* z trop haut */
      return JSON.stringify({ inside, side, up });
    })()`);
    const o2 = JSON.parse(r2.val);
    ok("P0 winPass :dedans/vrai · côté/faux · dessus/faux",
      o2.inside === true && o2.side === false && o2.up === false,
      "dedans " + o2.inside + " · côté " + o2.side + " · dessus " + o2.up);
    /* 3. faceInfo avec soleil : patch soleil gated = key, ciel fenêtre,
       et le direct de l'élément soleil mis à 0 au visage (anti double) */
    const r3 = await evalJs(`(() => {
      const s = window.__t7();
      const fi = Light.faceInfo(s, s.__subj);
      const win = fi.contribs.filter(c => c.win);
      const sunEl = fi.contribs.find(c => c.el && c.el.name === "Soleil");
      return JSON.stringify({ n: win.length,
        names: win.map(c => c.winName), lux: win.map(c => Math.round(c.lux)),
        roles: win.map(c => c.role), keyWin: fi.key ? (fi.key.winName || null) : null,
        sunLv: sunEl ? Math.round(sunEl.level) : -1 });
    })()`);
    const o3 = JSON.parse(r3.val);
    ok("P0 faceInfo soleil+fenêtre : patch key, direct élément 0",
      o3.names.includes("Fenêtre N") && o3.names.includes("Soleil · Fenêtre N")
      && o3.lux.every(v => v > 0.5) && o3.keyWin === "Soleil · Fenêtre N" && o3.sunLv === 0,
      o3.names.join(" + ") + " · " + o3.lux.join("/") + " lx · key " + o3.keyWin + " · soleil élément lv " + o3.sunLv);
    /* 4. faceInfo sans soleil : ciel seul (normale murale, 35°) → key */
    const r4 = await evalJs(`(() => {
      const s = window.__t7({ sun: false });
      const fi = Light.faceInfo(s, s.__subj);
      const win = fi.contribs.filter(c => c.win);
      return JSON.stringify({ n: win.length, names: win.map(c => c.winName),
        lux: win.map(c => Math.round(c.lux)), role: win[0] ? win[0].role : null });
    })()`);
    const o4 = JSON.parse(r4.val);
    ok("P0 faceInfo sans soleil : ciel seul → key",
      o4.n === 1 && o4.names[0] === "Fenêtre N" && o4.lux[0] > 0.5 && o4.role === "key",
      o4.names.join(",") + " · " + o4.lux.join("/") + " lx · " + o4.role);
    /* 5. météo : skyBase fog = none × 0,7 (ciel porté par le soleil) */
    const r5 = await evalJs(`(() => {
      const a = window.__t7();
      const b = window.__t7(); b.weather = "fog";
      const fa = Light.faceInfo(a, a.__subj).contribs.filter(c => c.win && !c.winName.startsWith("Soleil"));
      const fb = Light.faceInfo(b, b.__subj).contribs.filter(c => c.win && !c.winName.startsWith("Soleil"));
      return JSON.stringify({ a: fa[0] ? fa[0].lux : 0, b: fb[0] ? fb[0].lux : 0 });
    })()`);
    const o5 = JSON.parse(r5.val);
    const ratio5 = o5.a > 0 ? o5.b / o5.a : 0;
    ok("P0 météo fog : ciel ×0,7", Math.abs(ratio5 - 0.7) < 0.02,
      Math.round(o5.a) + " → " + Math.round(o5.b) + " lx (×" + ratio5.toFixed(3) + ")");
  }

  /* ══ P1 : modal Salle — éditeur d'ouvertures ══ */
  {
    await evalJs(`(() => { document.getElementById("btnRoom").click(); return "1"; })()`);
    await sleep(400);
    const r1 = await evalJs(`(() => JSON.stringify({
      add: !!document.getElementById("roomWinAdd"),
      rows0: document.querySelectorAll("#roomBody [data-wf]").length }))()`);
    const o1 = JSON.parse(r1.val);
    ok("P1 modal : bouton Ajouter + liste vide", o1.add === true && o1.rows0 === 0,
      "bouton " + o1.add + ", " + o1.rows0 + " champ(s)");
    await evalJs(`(() => {
      document.getElementById("roomWinAdd").click();
      document.getElementById("roomWinAdd").click();
      return "1";
    })()`);
    await sleep(400);
    const r2 = await evalJs(`(() => JSON.stringify({
      wfs: document.querySelectorAll("#roomBody [data-wf]").length,
      dels: document.querySelectorAll("#roomBody [data-wdel]").length,
      n: (UI.scene.room.ouvertures || []).length }))()`);
    const o2 = JSON.parse(r2.val);
    ok("P1 2 ouvertures : 8 champs + 2 Suppr", o2.wfs === 8 && o2.dels === 2 && o2.n === 2,
      o2.wfs + " champs, " + o2.dels + " suppr, " + o2.n + " ouvertures");
    /* Changement de mur (ligne 0 → e) + type porte (ligne 1) */
    const r3 = await evalJs(`(() => {
      const sel = document.querySelectorAll('#roomBody [data-wf="mur"]');
      sel[0].value = "e"; sel[0].dispatchEvent(new Event("change", { bubbles: true }));
      return "1";
    })()`);
    await sleep(350);
    const r4 = await evalJs(`(() => {
      const sel = document.querySelectorAll('#roomBody [data-wf="type"]');
      sel[1].value = "porte"; sel[1].dispatchEvent(new Event("change", { bubbles: true }));
      return "1";
    })()`);
    await sleep(350);
    const r5 = await evalJs(`(() => JSON.stringify({
      o: UI.scene.room.ouvertures.map(q => q.mur + "/" + q.type + "/" + q.bas + "/" + q.haut) }))()`);
    const o5 = JSON.parse(r5.val);
    ok("P1 mur → e + type → porte (bas 0, haut 2,1)",
      o5.o[0] === "e/fenetre/0.9/2.2" && o5.o[1] === "n/porte/0/2.1", o5.o.join(" · "));
    /* Suppression ligne 0 */
    await evalJs(`(() => {
      document.querySelectorAll("#roomBody [data-wdel]")[0].click();
      return "1";
    })()`);
    await sleep(350);
    const r6 = await evalJs(`(() => JSON.stringify({
      n: UI.scene.room.ouvertures.length,
      dels: document.querySelectorAll("#roomBody [data-wdel]").length }))()`);
    const o6 = JSON.parse(r6.val);
    ok("P1 Suppr → 1 ouverture", o6.n === 1 && o6.dels === 1, o6.n + " ouverte(s), " + o6.dels + " bouton(s)");
    await evalJs(`(() => { document.querySelector('#modalRoom .modal-close').click(); return "1"; })()`);
    await sleep(250);
  }

  /* ══ P2 : rendu plan + meterAt ══ */
  {
    /* Scène démo + fenêtre mur s (bas du plan), pos 0.5, larg 2.4 —
       mutation directe de la scène courante (UI.scene = référence) */
    const r1 = await evalJs(`(() => {
      UI.scene.room.ouvertures = [{ id: "oT", mur: "s", pos: 0.5, larg: 2.4, type: "fenetre", haut: 2.2, bas: 0.9 }];
      Render.markHeatDirty(); UI.requestRender();
      return "1";
    })()`);
    await sleep(700);
    const r2 = await evalJs(`(() => {
      const cv = document.getElementById("plan");
      const ctx = cv.getContext("2d");
      const v = UI.view;
      const S = v.scale;
      const yB = Math.round(v.oy + UI.scene.room.h * S);      /* mur bas, px */
      const xA = Math.round(v.ox + 3.0 * S), xB = Math.round(v.ox + 6.0 * S);
      const y0 = Math.max(0, yB - 9), hgt = Math.min(18, cv.height - y0);
      const d = ctx.getImageData(xA, y0, xB - xA, hgt).data;
      let blue = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 2] > 110 && d[i + 2] - d[i] > 35 && d[i + 1] > d[i]) blue++;
      }
      return JSON.stringify({ blue, yB, xA, xB, hgt, cw: cv.width, ch: cv.height });
    })()`);
    const o2 = JSON.parse(r2.val);
    /* Témoin : même scène sans ouverture */
    await evalJs(`(() => {
      UI.scene.room.ouvertures = [];
      Render.markHeatDirty(); UI.requestRender();
      return "1";
    })()`);
    await sleep(700);
    const r3 = await evalJs(`(() => {
      const cv = document.getElementById("plan");
      const ctx = cv.getContext("2d");
      const v = UI.view;
      const S = v.scale;
      const yB = Math.round(v.oy + UI.scene.room.h * S);
      const xA = Math.round(v.ox + 3.0 * S), xB = Math.round(v.ox + 6.0 * S);
      const y0 = Math.max(0, yB - 9), hgt = Math.min(18, cv.height - y0);
      const d = ctx.getImageData(xA, y0, xB - xA, hgt).data;
      let blue = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 2] > 110 && d[i + 2] - d[i] > 35 && d[i + 1] > d[i]) blue++;
      }
      return JSON.stringify({ blue });
    })()`);
    const o3 = JSON.parse(r3.val);
    ok("P2 plan : fenêtre mur bas (pixels bleus)", o2.blue >= 40 && o3.blue < 15,
      "avec " + o2.blue + " px bleus · témoin " + o3.blue + " px (bande y " + o2.yB + ")");
    /* meterAt : parts contiennent « Fenêtre S » (point près du mur bas,
       sous l'ouverture : rayon normale+35° franchit z 1,99 < 2,2) */
    const r4 = await evalJs(`(() => {
      const s = UI.scene;
      s.room.ouvertures = [{ id: "oT", mur: "s", pos: 0.5, larg: 2.4, type: "fenetre", haut: 2.2, bas: 0.9 }];
      const m = Light.meterAt(s, 4.5, 5.8, Light.occluders(s));
      const names = m.parts.map(p => p.name);
      return JSON.stringify({ names, total: Math.round(m.total) });
    })()`);
    const o4 = JSON.parse(r4.val);
    ok("P2 meterAt : part « Fenêtre S »", o4.names.includes("Fenêtre S"),
      o4.names.join(" · ") + " · tot " + o4.total + " lx");
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR7 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.log("CRASH: " + e.message);
  for (const r of R) console.log("  · déjà : " + r[0] + (r[1] ? " OK" : " KO"));
  process.exit(1);
});