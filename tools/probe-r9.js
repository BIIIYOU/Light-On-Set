/* probe-r9.js — Chantier G (2026-12-25) : modèles 2.5D.
   Second sujet dessiné en 3D (branche subject de draw3DEl — avant :
   boîte grise du mobilier), foreshortment des largeurs (f8 = |cos θ8|),
   branches dédiées reel / bank / nappe, rim glow 3D (demi-lune de la
   couleur du contre sur la tête). Sucre window.__f9 {nSubj2, nRot}.
   P1 : __f9 ; pixels 2e sujet debout (tête au-dessus de l'ancienne
      boîte) ; 2e sujet assis (siège + tête) ; cyc foreshortmé ×f8 ;
      reel / bank / nappe (pixels au point projeté) ; rim glow 3D.
   Usage : node tools/probe-r9.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9393;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r9");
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

  /* ══ Helper de scène + rendu offscreen (canvas attaché) ══ */
  await evalJs(`(() => {
    window.__t9 = function () {
      const s = Scene.newScene("T9");
      const subj = DATA.makeElement("subject", "sub-solo", 4.5, 3.2);
      subj.rot = 0; subj.name = "Sujet"; subj.hair = "court"; subj.hairColor = "#8a3b1e";
      s.elements.push(subj);
      const sub2 = DATA.makeElement("subject", "sub-solo", 4.5, 5.2);
      sub2.rot = 0.6; sub2.name = "Sujet B"; sub2.hair = "long"; sub2.hairColor = "#1e2a46";
      sub2.pose = "debout";
      s.elements.push(sub2);
      const key = DATA.makeElement("light", "aputure-ls-600d", 6.9, 3.2);
      key.name = "Key"; key.power = 100; key.on = true;
      s.elements.push(key);
      const rim = DATA.makeElement("light", "aputure-ls-600d", 2.1, 3.2);
      rim.name = "Contre"; rim.power = 100; rim.on = true;
      s.elements.push(rim);
      const cam = DATA.makeElement("camera", "cam-vlog", 6.2, 1.2);
      cam.name = "Cam"; cam.camId = subj.id;
      s.elements.push(cam);
      /* cyc foreshortmé (rot 1,2 vs sujet rot 0 → f8 = cos 1,2 ≈ 0,362) */
      const cyc = DATA.makeElement("furniture", "cyclorama", 1.6, 6.0);
      cyc.name = "Cyc"; cyc.rot = 1.2;
      s.elements.push(cyc);
      /* gear bas : reel, bank, nappe */
      const reel = DATA.makeElement("gear", "reel-50", 7.6, 5.6);
      reel.name = "Reel";
      s.elements.push(reel);
      const bank = DATA.makeElement("gear", "bank-v230", 7.6, 4.4);
      bank.name = "Bank";
      s.elements.push(bank);
      const nappe = DATA.makeElement("gear", "nappe-cables", 2.4, 1.4);
      nappe.name = "Nappe";
      s.elements.push(nappe);
      s.__subj = subj; s.__sub2 = sub2; s.__key = key; s.__rim = rim;
      s.__cam = cam; s.__cyc = cyc; s.__reel = reel; s.__bank = bank; s.__nappe = nappe;
      return s;
    };
    /* Rendu offscreen : canvas attaché (setupCanvas lit le rect) */
    window.__r9 = function (s, w, h) {
      w = w || 900; h = h || 600;
      let cv = document.getElementById("r9cv");
      if (!cv) {
        cv = document.createElement("canvas");
        cv.id = "r9cv";
        cv.style.cssText = "position:fixed;left:-3000px;top:0";
        document.body.appendChild(cv);
      }
      cv.style.width = w + "px"; cv.style.height = h + "px";
      Render.renderScene3D(cv, s, s.__subj, Light.faceInfo(s, s.__subj), { k: 1, ox: 0, oy: 0 });
      return cv;
    };
    /* Géométrie 3D du probe (mêmes formules que renderScene3D, 900×600) */
    window.__g9 = function () {
      const w = 900, h = 600;
      const floorY = h * 0.76;
      const scaleX = (w / 2 - 26) / 5.5, scaleY = (floorY - 14) / 4.6;
      const s = UI.scene, sub = s.__subj;
      const rot = sub.rot || 0;
      const rightX = -Math.sin(rot), rightY = Math.cos(rot);
      const faceX = Math.cos(rot), faceY = Math.sin(rot);
      const pr = (el) => {
        const dx = el.x - sub.x, dy = el.y - sub.y;
        const u = dx * rightX + dy * rightY, v = dx * faceX + dy * faceY;
        return { u: u, v: v, sx: w / 2 - u * scaleX, py: floorY + v * scaleX * 0.22 };
      };
      return { w: w, h: h, floorY: floorY, scaleX: scaleX, scaleY: scaleY,
        headR: (sub.headR || 0.105) * scaleY, headY: floorY - Light.headHeightOf(sub) * scaleY,
        pr: pr };
    };
    /* Échantillon 5×5 : somme + canal dominant */
    window.__s9 = function (cv, px, py) {
      const ctx = cv.getContext("2d");
      const d = ctx.getImageData(Math.round(px) - 2, Math.round(py) - 2, 5, 5).data;
      let sum = 0, r = 0, g = 0, b = 0;
      for (let i = 0; i < d.length; i += 4) { sum += d[i] + d[i + 1] + d[i + 2]; r += d[i]; g += d[i + 1]; b += d[i + 2]; }
      return { sum: sum, r: r, g: g, b: b };
    };
    return "1";
  })()`);

  /* ══ Scène chargée en direct ══ */
  await evalJs(`(() => {
    UI.scene = window.__t9();
    if (UI.fitView) UI.fitView();
    UI.requestRender();
    return "1";
  })()`);
  await sleep(800);

  /* ══ P1 : sucre + pixels 3D ══ */
  {
    /* 1. __f9 */
    const r1 = await evalJs(`(() => {
      window.__r9(UI.scene);
      return JSON.stringify(window.__f9 || null);
    })()`);
    const o1 = JSON.parse(r1.val);
    ok("P1 __f9 : nSubj2 1 + nRot 2", o1 && o1.nSubj2 === 1 && o1.nRot === 2,
      o1 ? JSON.stringify(o1) : "null");
    /* 2. 2e sujet debout : tête au-dessus de l'ancienne boîte grise */
    const r2 = await evalJs(`(() => {
      const cv = window.__r9(UI.scene);
      const G = window.__g9();
      const p2 = G.pr(UI.scene.__sub2);
      const headH2 = Light.headHeightOf(UI.scene.__sub2);
      const headY2 = p2.py - headH2 * G.scaleY;
      const sHead = window.__s9(cv, p2.sx, headY2);
      const boxTop = p2.py - (G.FURNH || 1.0) * G.scaleY;   /* sommet boîte mobilier */
      return JSON.stringify({ sx: Math.round(p2.sx), py: Math.round(p2.py),
        headY2: Math.round(headY2), boxTop: Math.round(boxTop),
        sHead: sHead.sum, rH: sHead.r, bH: sHead.b });
    })()`);
    const o2 = JSON.parse(r2.val);
    ok("P1 2e sujet debout : tête dessinée (chaud, au-dessus boîte)",
      o2.headY2 < o2.boxTop - 20 && o2.sHead > 900 && o2.rH > o2.bH,
      "tête " + o2.headY2 + " < boîte " + o2.boxTop + " · somme " + o2.sHead
      + " · R" + Math.round(o2.rH / 25) + ">B" + Math.round(o2.bH / 25));
    /* 3. 2e sujet assis : siège + tête plus basse, pas de crash */
    const r3 = await evalJs(`(() => {
      const s = UI.scene;
      s.__sub2.pose = "assis"; s.__sub2.seat = "chair";
      try {
        const cv = window.__r9(s);
        const G = window.__g9();
        const p2 = G.pr(s.__sub2);
        const seatY = p2.py - 0.45 * G.scaleY;
        const sSeat = window.__s9(cv, p2.sx, seatY);
        const headH2 = Light.headHeightOf(s.__sub2);
        const headY2 = p2.py - headH2 * G.scaleY;
        const sHead = window.__s9(cv, p2.sx, headY2);
        s.__sub2.pose = "debout"; s.__sub2.seat = "";
        window.__r9(s);
        return JSON.stringify({ sSeat: sSeat.sum, sHead: sHead.sum, seatY: Math.round(seatY), headY2: Math.round(headY2) });
      } catch (e) {
        s.__sub2.pose = "debout"; s.__sub2.seat = "";
        return JSON.stringify({ err: String(e && e.message).slice(0, 120) });
      }
    })()`);
    const o3 = JSON.parse(r3.val);
    ok("P1 2e sujet assis : siège + tête (smoke)", !o3.err && o3.sSeat > 300 && o3.sHead > 500,
      o3.err ? "ERR " + o3.err : "siège " + o3.sSeat + " · tête " + o3.sHead + " (y " + o3.headY2 + ")");
    /* 4. cyc foreshortmé : largeur × f8 ≈ 0,362 */
    const r4 = await evalJs(`(() => {
      const s = UI.scene;
      const measure = () => {
        const cv = window.__r9(s);
        const G = window.__g9();
        const pc = G.pr(s.__cyc);
        const row = Math.round(pc.py - 1.3 * G.scaleY);
        const ctx = cv.getContext("2d");
        const x0 = Math.round(pc.sx) - 200, x1 = Math.round(pc.sx) + 200;
        const d = ctx.getImageData(x0, row, x1 - x0, 1).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i] + d[i + 1] + d[i + 2] > 150) n++;   /* cyc clair sur fond sombre */
        }
        return n;
      };
      s.__cyc.rot = 1.2;
      const nRot = measure();
      s.__cyc.rot = 0;
      const nZero = measure();
      s.__cyc.rot = 1.2;
      window.__r9(s);
      return JSON.stringify({ nRot: nRot, nZero: nZero });
    })()`);
    const o4 = JSON.parse(r4.val);
    const ratio4 = o4.nZero > 0 ? o4.nRot / o4.nZero : 0;
    ok("P1 cyc foreshortmé : largeur ×f8 ≈ 0,36", o4.nZero >= 40 && Math.abs(ratio4 - Math.cos(1.2)) < 0.10,
      o4.nRot + " px vs " + o4.nZero + " px (×" + ratio4.toFixed(3) + ", cos 1,2 = " + Math.cos(1.2).toFixed(3) + ")");
    /* 5. reel / bank / nappe : pixels non fond aux points projetés */
    const r5 = await evalJs(`(() => {
      const cv = window.__r9(UI.scene);
      const G = window.__g9();
      const out = {};
      for (const k of ["__reel", "__bank", "__nappe"]) {
        const p = G.pr(UI.scene[k]);
        const s = window.__s9(cv, p.sx, p.py - 4);
        out[k] = s.sum;
      }
      return JSON.stringify(out);
    })()`);
    const o5 = JSON.parse(r5.val);
    ok("P1 reel+bank+nappe : pixels dessinés", o5.__reel > 500 && o5.__bank > 500 && o5.__nappe > 300,
      "reel " + o5.__reel + " · bank " + o5.__bank + " · nappe " + o5.__nappe);
    /* 6. rim glow 3D : côté rim plus lumineux que le côté opposé, sur la tête */
    const r6 = await evalJs(`(() => {
      const s = UI.scene;
      const G = window.__g9();
      const cv = window.__r9(s);
      const pr = G.pr(s.__rim);
      const sideX = pr.sx >= 450 ? 1 : -1;
      const gx = 450 + sideX * G.headR * 0.62;
      const sGlow = window.__s9(cv, gx, G.headY);
      const sOpp = window.__s9(cv, 450 - sideX * G.headR * 0.62, G.headY);
      /* témoin : contre éteint → glow absent */
      s.__rim.on = false;
      window.__r9(s);
      const sOff = window.__s9(cv, gx, G.headY);
      s.__rim.on = true;
      window.__r9(s);
      return JSON.stringify({ sideX: sideX, sGlow: sGlow.sum, sOpp: sOpp.sum, sOff: sOff.sum,
        rG: sGlow.r, bG: sGlow.b });
    })()`);
    const o6 = JSON.parse(r6.val);
    ok("P1 rim glow 3D : côté rim > opposé et > témoin éteint",
      o6.sGlow > o6.sOpp + 40 && o6.sGlow > o6.sOff + 40,
      "glow " + o6.sGlow + " vs opposé " + o6.sOpp + " vs témoin " + o6.sOff + " (côté " + o6.sideX + ")");
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR9 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.log("CRASH: " + e.message);
  for (const r of R) console.log("  · déjà : " + r[0] + (r[1] ? " OK" : " KO"));
  process.exit(1);
});