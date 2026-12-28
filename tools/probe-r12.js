/* probe-r12.js — R12 (2026-12-26) : ombres de prises hors floorShadows (F1),
   câble cliquable + masquable (F4/F5), atténuation en mètres absolus (F2),
   pool elliptique mort au bord (F3), a0 ∝ cd, row Modèle 3D/2D + mannequin,
   tête 3D au repère mesurée au pixel (maille R14 : boîte à l'ancre eyeY ;
   repli 2,5D : largeur 2×0,73×headR CAL).
   R19 (2026-12-28) : P2-P4 réancrés câbles tracés — le seed pose le câble
   o1→L1 en S.cables ; P2 clic câble → inspecteur Câble ; P3 row Source du
   câble (« détectée » + 2 prises) ; P4 checkbox « Masquer » — le câble
   masqué reste dessiné tant qu'il est sélectionné (render.js 1856), donc
   désélection par clic plan vide avant diffPix.
   P1 prises hors ombres   P2 clic câble → inspecteur Câble   P3 row Source câble
   P4 Masquer masque le câble (circuits gardent eff)    P5 profil axe décroît
   P6 pool mort au bord (elliptique)                 P7 row Modèle 3D/2D
   P8 tête 3D 27 px ± + diff buste↔mannequin
   Port 9397, profil .chrome-r12. Usage : node tools/probe-r12.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9397;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r12");
const fs = require("fs");
try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];
const ok = (name, pass, detail) => R.push([name, !!pass, detail === undefined ? "" : String(detail)]);

const HELPERS = `
  window.__dev = cv => cv.width / cv.getBoundingClientRect().width;
  window.__w2d = function (wx, wy) {
    const cv = document.getElementById("plan");
    const k = window.__dev(cv);
    const v = UI.view;
    return { x: (wx * v.scale + v.ox) * k, y: (wy * v.scale + v.oy) * k };
  };
  window.__lum = function (wx, wy) {
    const cv = document.getElementById("plan");
    const p = window.__w2d(wx, wy);
    const x = Math.round(p.x) - 2, y = Math.round(p.y) - 2;
    if (x < 0 || y < 0 || x + 5 > cv.width || y + 5 > cv.height) return -1;
    const d = cv.getContext("2d").getImageData(x, y, 5, 5).data;
    let s = 0;
    for (let i = 0; i < 25; i++) s += (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
    return +(s / 25).toFixed(1);
  };
  window.__clickW = async function (wx, wy) {
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (wx * v.scale + v.ox);
    const cy = rect.top + (wy * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await new Promise(r => setTimeout(r, 220));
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
    await new Promise(r => setTimeout(r, 220));
    return "ok";
  };
  window.__setCheck = async function (labelText, val) {
    const row = [...document.querySelectorAll(".insp-row")].find(r => {
      const l = r.querySelector("label");
      return l && l.textContent === labelText;
    });
    const inp = row && row.querySelector("input[type=checkbox]");
    if (!inp) return "row-absent";
    inp.checked = val;
    inp.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 220));
    return "ok";
  };
  window.__rowLabels = function () {
    return [...document.querySelectorAll(".insp-row label")].map(l => l.textContent);
  };
  window.__rowOpts = function (labelText) {
    const row = [...document.querySelectorAll(".insp-row")].find(r => {
      const l = r.querySelector("label");
      return l && l.textContent === labelText;
    });
    const sel = row && row.querySelector("select");
    return sel ? [...sel.querySelectorAll("option")].map(o => o.value) : null;
  };
  window.__selName = function () {
    const rows = [...document.querySelectorAll(".insp-row")];
    for (const r of rows) {
      const lb = r.querySelector("label");
      if (lb && lb.textContent.trim() === "Nom") {
        const i = r.querySelector("input");
        return i ? i.value : "?";
      }
    }
    return null;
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

  /* ══ Scène T12-P : salle 20×10, sujet + 2 LS 600d + 2 prises ══ */
  await evalJs(`(() => {
    const s = Scene.newScene("T12-P");
    s.room.w = 20; s.room.h = 10;
    const sub = DATA.makeElement("subject", "sub-solo", 5, 3.5);
    const L1 = DATA.makeElement("light", "aputure-ls-600d", 2.5, 3.5);
    Object.assign(L1, { rot: 0, tilt: 25, height: 2.2, power: 85, name: "Près", pwrMode: "secteur", on: true });
    const L2 = DATA.makeElement("light", "aputure-ls-600d", 13, 3.5);
    Object.assign(L2, { rot: Math.PI, tilt: 25, height: 2.2, power: 85, name: "Loin", pwrMode: "secteur", on: true });
    const o1 = DATA.makeElement("gear", "outlet-16", 1.8, 0.5);
    const o2 = DATA.makeElement("gear", "outlet-32", 12.3, 0.5);
    s.elements.push(sub, L1, L2, o1, o2);
    /* R19 : le câble est un objet tracé à la main (S.cables) — o1 → L1.
       L2 « Loin » sans câble : assign noSource (circuits inchangés par
       Masquer, seul le câble o1→L1 compte). */
    const cab = { id: DATA.uid(), pts: [[1.8, 0.5], [2.5, 3.5]], from: o1.id, to: L1.id, hide: false, kind: "cord" };
    s.cables = [cab];
    UI.scene = s;
    window.__sub = sub; window.__L1 = L1; window.__L2 = L2; window.__o1 = o1; window.__o2 = o2;
    window.__cab = cab;
    if (UI.fitView) UI.fitView();
    UI.requestRender();
    return "1";
  })()`);
  await sleep(700);

  /* ══ P1 : prises hors ombres portées (F1) ══ */
  {
    const r = await evalJs(`(() => {
      const near = L => Light.floorShadows(UI.scene, L).map(sh => {
        const cx = sh.base.reduce((a, p) => a + p.x, 0) / sh.base.length;
        const cy = sh.base.reduce((a, p) => a + p.y, 0) / sh.base.length;
        return Math.round(cx * 100) / 100 + ";" + Math.round(cy * 100) / 100 + " a" + sh.alpha.toFixed(2);
      });
      const dist = s => {
        const m = s.split(" ")[0].split(";");
        return Math.hypot(+m[0] - 5, +m[1] - 3.5);
      };
      const l1 = near(window.__L1), l2 = near(window.__L2);
      return JSON.stringify({ l1: l1, l2: l2,
        ok1: l1.length >= 1 && l1.every(s => dist(s) < 0.6),
        ok2: l2.length >= 1 && l2.every(s => dist(s) < 0.6) });
    })()`);
    const o = JSON.parse(r.val);
    ok("P1 prises hors ombres : floorShadows(L1/L2) = sujet seul (5 ; 3,5), aucune prise",
      o.ok1 && o.ok2, "L1 " + o.l1.join(" | ") + " — L2 " + o.l2.join(" | "));
  }

  /* ══ P2 : clic au milieu du câble o1→L1 → inspecteur Câble (F5, R19) ══ */
  {
    await evalJs(`window.__clickW(2.15, 2.0)`);
    const r = await evalJs(`JSON.stringify({
      itype: (document.getElementById("inspectorType") || {}).textContent || "",
      name: (document.querySelector(".insp-title-el .it-name") || {}).textContent || "",
      kind: (document.querySelector(".insp-title-el .it-kind") || {}).textContent || "",
    })`);
    const o = JSON.parse(r.val);
    ok("P2 clic câble : milieu o1→L1 (2,15 ; 2,0) → inspecteur Câble « Prise murale 16 A → Près »",
      o.itype === "Câble" && o.name === "🔌 Câble" && /2 points · .*Prise murale 16 A → Près$/.test(o.kind),
      JSON.stringify(o));
  }

  /* ══ P3 : row « Source » sur le CÂBLE — détectée + les 2 prises (R19) ══ */
  {
    const r = await evalJs(`(function () {
      const opts = window.__rowOpts("Source") || [];
      const labels = window.__rowLabels();
      const row = [...document.querySelectorAll(".insp-row")].find(x => {
        const l = x.querySelector("label"); return l && l.textContent === "Source";
      });
      const s = row && row.querySelector("select");
      return JSON.stringify({
        n: opts.length, first: opts[0],
        hasO1: opts.indexOf(window.__o1.id) >= 0,
        hasO2: opts.indexOf(window.__o2.id) >= 0,
        val: s ? s.value : null, o1: window.__o1.id,
        rows: ["Cible", "Type", "Masquer"].every(t => labels.indexOf(t) >= 0),
      });
    })()`);
    const o = JSON.parse(r.val);
    ok("P3 row Source du câble : « détectée » + 2 prises (3 opts), valeur o1 · rows Cible/Type/Masquer",
      o.n === 3 && o.first === "" && o.hasO1 && o.hasO2 && o.val === o.o1 && o.rows === true,
      JSON.stringify(o));
  }

  /* ══ P4 : « Masquer » le câble, circuits gardent eff/run/src (F4, R19) ══ */
  {
    const before = await evalJs(`(() => {
      const cp = DATA.circuits(UI.scene);
      const a = cp.assigns.find(x => x.el === window.__L1);
      const c = cp.circs.find(x => x.src === window.__o1);
      return JSON.stringify({ cord: a.cord, eff: a.eff, run: a.run, src: a.src.id,
        o1: window.__o1.id, load: c ? c.load : -1, hide: window.__cab.hide === true });
    })()`);
    const ob = JSON.parse(before.val);
    await evalJs(`window.__snapPix()`);
    await evalJs(`window.__setCheck("Masquer", true)`);
    await sleep(300);
    /* hide && isSel → le câble reste dessiné (render.js 1856) :
       désélection par clic sur le plan vide (8 ; 8), puis diff. */
    await evalJs(`window.__clickW(8, 8)`);
    await sleep(250);
    const n = (await evalJs(`window.__diffPix()`)).val;
    const after = await evalJs(`(() => {
      const cp = DATA.circuits(UI.scene);
      const a = cp.assigns.find(x => x.el === window.__L1);
      const c = cp.circs.find(x => x.src === window.__o1);
      return JSON.stringify({ cord: a.cord, eff: a.eff, run: a.run, src: a.src ? a.src.id : null,
        o1: window.__o1.id, load: c ? c.load : -1, hide: window.__cab.hide === true });
    })()`);
    const oa = JSON.parse(after.val);
    /* remise en état : re-sélection du câble + décocher Masquer */
    await evalJs(`window.__clickW(2.15, 2.0)`);
    await evalJs(`window.__setCheck("Masquer", false)`);
    await sleep(250);
    ok("P4 Masquer : câble caché après désélection (diff > 60) · circuits inchangés (src o1, eff, run, charge o1)",
      n > 60 && oa.hide === true && oa.cord === false && oa.src === ob.src && ob.src === ob.o1
      && oa.eff === ob.eff && oa.run === ob.run && oa.load === ob.load,
      "diff " + n + " px — avant " + JSON.stringify(ob) + " — après " + JSON.stringify(oa));
  }

  /* ══ P5 : atténuation le long de l'axe (F2b) — L1 seule ══ */
  {
    await evalJs(`(() => {
      UI.scene.elements = UI.scene.elements.filter(e => e !== window.__L2 && e !== window.__o2);
      UI.requestRender();
      return 1;
    })()`);
    await sleep(450);
    const r = await evalJs(`JSON.stringify({
      /* R20 : b déplacé en y 1,2 — à y 2,6 le point ramassait pool ET nappe
         sud (origine 7,5 ; 0,45, throwW 4,5) : ratio 1,236 < 1,25. Plus loin
         du centre du pool (rad 6,8), le renvoi de nappe ne suffit plus. */
      a: window.__lum(4.5, 2.6), b: window.__lum(9.5, 1.2)
    })`);
    const o = JSON.parse(r.val);
    ok("P5 atténuation : lum(4,5 ; 2,6) > lum(9,5 ; 1,2) × 1,25 (L1 seule, hors ombre)",
      o.a > 0 && o.b > 0 && o.a > o.b * 1.25, JSON.stringify(o));
  }

  /* ══ P6 : pool elliptique mort au bord (F3) ══ */
  {
    /* ctrl hors de la bande d'ombre du sujet (y 3,03-3,97 projetée par L1) */
    const r = await evalJs(`JSON.stringify({
      edge: window.__lum(14.5, 8), ctrl: window.__lum(8.5, 2.6)
    })`);
    const o = JSON.parse(r.val);
    ok("P6 pool elliptique : bord (14,5 ; 8) < 42 (≈ ambiante) · contrôle (8,5 ; 2,6) > 70",
      o.edge > 0 && o.edge < 42 && o.ctrl > 70, JSON.stringify(o));
  }

  /* ══ P7 : row « Modèle 3D/2D » sur le sujet (P2 modèle) ══ */
  {
    await evalJs(`window.__clickW(5, 3.5)`);
    const r0 = await evalJs(`JSON.stringify({
      has: window.__rowLabels().indexOf("Modèle 3D/2D") >= 0,
      opts: window.__rowOpts("Modèle 3D/2D"),
      sel: window.__selName(), sid: window.__sub.name
    })`);
    const o0 = JSON.parse(r0.val);
    await evalJs(`window.__setRow("Modèle 3D/2D", "mannequin")`);
    const r1 = await evalJs(`window.__sub.model`);
    ok("P7 row Modèle 3D/2D : sujet sélectionné · options buste/mannequin · setRow → model mannequin",
      o0.has && o0.opts && o0.opts.indexOf("buste") >= 0 && o0.opts.indexOf("mannequin") >= 0
      && o0.sel === o0.sid && r1.val === "mannequin",
      JSON.stringify(o0) + " → " + r1.val);
  }

  /* ══ P8 : tête 3D au pixel + diff buste↔mannequin ══
     R14 : la tête est la MAILLE Meshy — boîte au repère tête (ancre eyeY,
     échelle fixée par les yeux) : la face mesh doit remplir le repère.
     Repli 2,5D (GLB absent) : largeur 2×0,73×headR CAL sur la ligne des
     yeux. Diff buste↔mannequin : > 300 en 2,5D (palettes distinctes),
     < 150 en maille (même GLB, mêmes overlays dans les deux modèles). */
  {
    await evalJs(`document.getElementById("pv3d").click(); 1`);
    await sleep(700);
    const r = await evalJs(`(() => {
      const cv = document.getElementById("plan");
      const ctx = cv.getContext("2d");
      const floorY = cv.height * 0.76;
      const scaleY = (floorY - 14) / 4.6;
      const headY = Math.round(floorY - Light.headHeightOf(window.__sub) * scaleY);
      const cx = Math.round(cv.width / 2);
      const m3 = cv._lp3d3d;
      const mesh3 = !!(m3 && m3.mesh3);
      /* boîte au repère tête (maille) : ±0,5·headR mesh */
      const MM = MeshMannequin.M;
      const sp = MeshMannequin.scalePose(window.__sub, 0);
      const hR = MM.headRx * sp.s * scaleY;
      const hw = Math.max(4, Math.round(hR * 0.5));
      const bw = hw * 2 + 1;
      const d = ctx.getImageData(cx - hw, headY - hw, bw, bw).data;
      let n = 0, sum = 0;
      const np = bw * bw;
      for (let i = 0; i < np; i++) {
        const lum = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
        sum += lum;
        if (lum >= 110) n++;
      }
      /* ancienne ligne 90 px (repli 2,5D) */
      const d9 = ctx.getImageData(cx - 45, headY, 90, 1).data;
      let n9 = 0;
      for (let i = 0; i < 90; i++) {
        const lum = (d9[i * 4] + d9[i * 4 + 1] + d9[i * 4 + 2]) / 3;
        if (lum >= 110) n9++;
      }
      return JSON.stringify({ headY: headY, cx: cx, mesh3: mesh3, hw: hw, np: np,
        n: n, mean: +(sum / np).toFixed(1), n9: n9,
        exp9: +(2 * 0.73 * 0.105 * 1.15 * scaleY).toFixed(1), hR: +hR.toFixed(2) });
    })()`);
    const o = JSON.parse(r.val);
    await evalJs(`window.__snapPix()`);
    await evalJs(`window.__setRow("Modèle 3D/2D", "buste")`);
    await sleep(400);
    const n2 = (await evalJs(`window.__diffPix()`)).val;
    await evalJs(`document.getElementById("pvFace").click(); 1`);
    await sleep(300);
    const headOk = o.mesh3
      ? (o.n >= o.np * 0.4 && o.mean >= 85)
      : (o.n9 >= o.exp9 - 3.5 && o.n9 <= o.exp9 + 3.5);
    const diffOk = o.mesh3 ? n2 < 150 : n2 > 300;
    ok("P8 tête 3D au repère " + (o.mesh3 ? "MAILLE" : "2,5D") + " : boîte ±" + o.hw + " px → " +
       o.n + "/" + o.np + " lum≥110 · mean " + o.mean +
       (o.mesh3 ? "" : " · ligne " + o.n9 + " px (attendu ~" + o.exp9 + " ±3,5)") +
       " · diff buste↔mannequin " + n2 + (o.mesh3 ? " < 150 (maille identique)" : " > 300 (palettes)"),
      headOk && diffOk, JSON.stringify(o) + " — diff " + n2);
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR12 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.log("CRASH: " + e.message);
  for (const r of R) console.log("  · déjà : " + r[0] + (r[1] ? " OK" : " KO"));
  process.exit(1);
});