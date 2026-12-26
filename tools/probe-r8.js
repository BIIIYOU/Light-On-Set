/* probe-r8.js — Chantier F (2026-12-25) : peau & cheveux au contre.
   HAIR_TX (transmission chevelure au rim), teinte colRim par hairColor,
   drawGaze au plan (visées caméra pointillées + losange, tick rot 1,1 m,
   halo cheveux/peau additif), subsurface dermique de l'aperçu, lignes de
   visée 3D caméra → tête. Sucre window.__f8 / window.__f8r.
   P0 photométrie : ratio afro/ras = 1,10/0,94 ; neutralité court/chignon ;
      teinte rouge R>B ; teinte bleue foncée B>R.
   P1 plan : __f8 complet ; pixels halo (témoin rim éteint) ; losange
      caméra ; tick cyan.
   P2 aperçu + 3D : __f8r ; renderScene3D offscreen (smoke + _lp3d3d) ;
      bande de pixels de visée 3D.
   Usage : node tools/probe-r8.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9392;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r8");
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

  /* ══ Helper de scène posé dans la page ══ */
  await evalJs(`(() => {
    window.__t8 = function (opts) {
      opts = opts || {};
      const s = Scene.newScene("T8");
      const subj = DATA.makeElement("subject", "sub-solo", 4.5, 3.2);
      subj.rot = -Math.PI / 2; subj.name = "Sujet";
      subj.hair = opts.hair || "afro";
      subj.hairColor = opts.hc || "#8a3b1e";
      s.elements.push(subj);
      /* key devant (sens -y du sujet), contre derrière */
      const key = DATA.makeElement("light", "aputure-ls-600d", 4.5, 0.8);
      key.name = "Key"; key.power = 100; key.on = true;
      s.elements.push(key);
      const rim = DATA.makeElement("light", "aputure-ls-600d", 4.5, 5.8);
      rim.name = "Contre"; rim.power = 100; rim.on = true;
      s.elements.push(rim);
      const cam = DATA.makeElement("camera", "cam-vlog", 2.5, 1.0);
      cam.name = "Cam"; cam.camId = subj.id;
      s.elements.push(cam);
      s.__subj = subj; s.__key = key; s.__rim = rim; s.__cam = cam;
      return s;
    };
    window.__rimOf = function (s) {
      const fi = Light.faceInfo(s, s.__subj);
      const rim = fi.contribs.find(c => c.role === "rim" && c.el && c.el.name === "Contre");
      return rim ? { level: rim.level, color: rim.color, pct: rim.pct } : null;
    };
    return "1";
  })()`);

  /* ══ P0 : photométrie HAIR_TX + teinte ══ */
  {
    /* 1. ratio afro/ras : 1,10 / 0,94 = 1,170 */
    const r1 = await evalJs(`(() => {
      const a = window.__t8({ hair: "afro" });
      const b = window.__t8({ hair: "ras" });
      const ra = window.__rimOf(a), rb = window.__rimOf(b);
      return JSON.stringify({ ra: ra, rb: rb });
    })()`);
    const o1 = JSON.parse(r1.val);
    const ratio1 = (o1.rb && o1.rb.level > 0) ? o1.ra.level / o1.rb.level : 0;
    ok("P0 HAIR_TX afro/ras = 1,170", o1.ra && o1.rb && Math.abs(ratio1 - 1.10 / 0.94) < 0.005,
      "rim " + (o1.ra ? Math.round(o1.ra.level) : "?") + " / " + (o1.rb ? Math.round(o1.rb.level) : "?")
      + " → ×" + ratio1.toFixed(4));
    /* 2. neutralité court/chignon (1,00 / 1,00) */
    const r2 = await evalJs(`(() => {
      const a = window.__t8({ hair: "court" });
      const b = window.__t8({ hair: "chignon" });
      const ra = window.__rimOf(a), rb = window.__rimOf(b);
      return JSON.stringify({ la: ra ? ra.level : -1, lb: rb ? rb.level : -1 });
    })()`);
    const o2 = JSON.parse(r2.val);
    const ratio2 = o2.lb > 0 ? o2.la / o2.lb : 0;
    ok("P0 neutralité court/chignon ×1,000", Math.abs(ratio2 - 1) < 0.001,
      o2.la.toFixed(1) + " / " + o2.lb.toFixed(1) + " → ×" + ratio2.toFixed(4));
    /* 3. teinte rouge : R > B sur le rim */
    const r3 = await evalJs(`(() => {
      const s = window.__t8({ hc: "#c8321e" });
      const rim = window.__rimOf(s);
      const src = Light.lightColor(s.__rim);
      return JSON.stringify({ rim: rim ? rim.color : null, src: src });
    })()`);
    const o3 = JSON.parse(r3.val);
    ok("P0 teinte rouge #c8321e : R>B", o3.rim && o3.rim[0] > o3.rim[2] + 0.08,
      o3.rim ? "[" + o3.rim.map(v => v.toFixed(2)).join(",") + "] vs src [" + (o3.src || []).map(v => v.toFixed(2)).join(",") + "]" : "?");
    /* 4. teinte bleue foncée : B remonte contre R PAR RAPPORT À LA SOURCE
       (la source chaude a déjà R > B ; la teinte bleue doit renverser) */
    const r4 = await evalJs(`(() => {
      const s = window.__t8({ hc: "#1e2a46" });
      const rim = window.__rimOf(s);
      const src = Light.lightColor(s.__rim);
      return JSON.stringify({ rim: rim ? rim.color : null, src: src });
    })()`);
    const o4 = JSON.parse(r4.val);
    const dRim4 = o4.rim ? o4.rim[2] - o4.rim[0] : 0;
    const dSrc4 = o4.src ? o4.src[2] - o4.src[0] : 0;
    ok("P0 teinte bleue #1e2a46 : B−R > source +0,05", dRim4 > dSrc4 + 0.05,
      "rim [" + (o4.rim || []).map(v => v.toFixed(2)) + "] B−R " + dRim4.toFixed(3)
      + " vs src B−R " + dSrc4.toFixed(3));
  }

  /* ══ P1 : rendu plan (scène chargée en direct) ══ */
  {
    await evalJs(`(() => {
      UI.scene = window.__t8();
      if (UI.fitView) UI.fitView();
      UI.requestRender();
      return "1";
    })()`);
    await sleep(900);
    /* 5. sucre __f8 */
    const r5 = await evalJs(`(() => JSON.stringify(window.__f8 || null))()`);
    const o5 = JSON.parse(r5.val);
    ok("P1 __f8 : tick+cam+nH+rim", o5 && o5.nE && o5.nE.tick === 1 && o5.nE.cam === 1
      && o5.nH === 1 && o5.rim > 0,
      o5 ? JSON.stringify(o5) : "null");
    /* 6. pixels halo : anneau 1 (1,12 hr) avec rim vs témoin rim éteint.
       R12 (2026-12-26) : tête passée de 1,55× à 1,25× → hr suit, et le
       centre du halo est (gx, gy) (centre sujet, render.js:240) : on
       échantillonne au centre de l'anneau 1 (1,12 hrG), additif « lighter »
       dessiné APRÈS les éléments — avant R12 l'échantillon 1,16 × 1,55 hr
       tombait dedans, après R12 il était hors anneaux (bord ext 17,5 px)
       et mesurait le sol ombré par le contre (343) au lieu du halo. */
    const sampleRing = `(() => {
      const cv = document.getElementById("plan");
      const ctx = cv.getContext("2d");
      const v = UI.view, S = v.scale;
      const s = UI.scene, sub = s.__subj;
      const gx = v.ox + sub.x * S, gy = v.oy + sub.y * S;
      const hr = Math.max((sub.headR || 0.105) * 1.25 * S, 6);
      const px = Math.round(gx + hr * 1.12), py = Math.round(gy);
      const d = ctx.getImageData(px - 1, py - 1, 3, 3).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
      return JSON.stringify({ sum: sum, px: px, py: py, hr: Math.round(hr) });
    })()`;
    const r6a = await evalJs(sampleRing);
    await evalJs(`(() => {
      UI.scene.__rim.on = false;
      Render.markHeatDirty(); UI.requestRender();
      return "1";
    })()`);
    await sleep(800);
    const r6b = await evalJs(sampleRing);
    await evalJs(`(() => {
      UI.scene.__rim.on = true;
      Render.markHeatDirty(); UI.requestRender();
      return "1";
    })()`);
    await sleep(500);
    const o6a = JSON.parse(r6a.val), o6b = JSON.parse(r6b.val);
    ok("P1 halo plan : anneau > témoin rim éteint", o6a.sum > o6b.sum + 30,
      "avec " + o6a.sum + " vs témoin " + o6b.sum + " (px " + o6a.px + "," + o6a.py + " hr " + o6a.hr + ")");
    /* 7. losange caméra : pixels bleus au point caméra */
    const r7 = await evalJs(`(() => {
      const cv = document.getElementById("plan");
      const ctx = cv.getContext("2d");
      const v = UI.view, S = v.scale;
      const cam = UI.scene.__cam;
      const px = Math.round(v.ox + cam.x * S), py = Math.round(v.oy + cam.y * S);
      const d = ctx.getImageData(px - 3, py - 3, 7, 7).data;
      let bl = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 2] > 80 && d[i + 2] - d[i] > 30) bl++;
      }
      return JSON.stringify({ bl: bl, px: px, py: py });
    })()`);
    const o7 = JSON.parse(r7.val);
    ok("P1 losange caméra : pixels bleus", o7.bl >= 4,
      o7.bl + " px bleus en 7×7 (" + o7.px + "," + o7.py + ")");
    /* 8. tick cyan : mi-tick à 0,55 m dans rot */
    const r8 = await evalJs(`(() => {
      const cv = document.getElementById("plan");
      const ctx = cv.getContext("2d");
      const v = UI.view, S = v.scale;
      const sub = UI.scene.__subj;
      const rot = sub.rot || 0;
      const gx = v.ox + sub.x * S + Math.cos(rot) * 0.55 * S;
      const gy = v.oy + sub.y * S + Math.sin(rot) * 0.55 * S;
      const d = ctx.getImageData(Math.round(gx) - 2, Math.round(gy) - 2, 5, 5).data;
      let cy = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 1] > d[i] + 15 && d[i + 2] > d[i] + 15 && d[i + 1] > 70) cy++;
      }
      return JSON.stringify({ cy: cy });
    })()`);
    const o8 = JSON.parse(r8.val);
    ok("P1 tick rot : pixel cyan", o8.cy >= 1, o8.cy + " px cyan en 5×5");
  }

  /* ══ P2 : aperçu + 3D offscreen ══ */
  {
    /* 9. __f8r : subsurface aperçu */
    const r9 = await evalJs(`(() => {
      const cv = document.createElement("canvas");
      cv.style.cssText = "position:fixed;left:-3000px;top:0;width:420px;height:520px";
      document.body.appendChild(cv);
      const s = UI.scene;
      Render.renderPreview(cv, s, s.__subj, Light.faceInfo(s, s.__subj), s.__cam);
      return JSON.stringify(window.__f8r || null);
    })()`);
    const o9 = JSON.parse(r9.val);
    ok("P2 __f8r : pct>0 · side±1 · hair · r/b", o9 && o9.pct > 0 && (o9.side === 1 || o9.side === -1)
      && o9.hair === "#8a3b1e" && typeof o9.r === "number" && typeof o9.b === "number",
      o9 ? JSON.stringify(o9) : "null");
    /* 10. renderScene3D offscreen : smoke + _lp3d3d (try/catch page) */
    const r10 = await evalJs(`(() => {
      try {
        const cv = document.createElement("canvas");
        cv.style.cssText = "position:fixed;left:-3000px;top:0;width:900px;height:600px";
        document.body.appendChild(cv);
        const s = UI.scene;
        Render.renderScene3D(cv, s, s.__subj, Light.faceInfo(s, s.__subj), { k: 1, ox: 0, oy: 0 });
        return JSON.stringify({ m3d: !!cv._lp3d3d });
      } catch (e) {
        return JSON.stringify({ m3d: false, err: String(e && e.message).slice(0, 180),
          at: String(((e && e.stack) || "").split("\\n")[1] || "").trim().slice(0, 150) });
      }
    })()`);
    const o10 = JSON.parse(r10.val);
    ok("P2 renderScene3D offscreen : smoke + m3d", o10.m3d === true,
      o10.m3d ? "m3d true" : ("ERR " + o10.err + " @ " + o10.at));
    /* 11. visée 3D : bande de pixels bleus caméra → tête */
    const r11 = await evalJs(`(() => {
      const cv = document.createElement("canvas");
      cv.style.cssText = "position:fixed;left:-3000px;top:0;width:900px;height:600px";
      document.body.appendChild(cv);
      const s = UI.scene;
      try { Render.renderScene3D(cv, s, s.__subj, Light.faceInfo(s, s.__subj), { k: 1, ox: 0, oy: 0 }); }
      catch (e) { return JSON.stringify({ bl: -1, n: 0, err: String(e && e.message).slice(0, 150) }); }
      const ctx = cv.getContext("2d");
      const w = 900, h = 600;
      const floorY = h * 0.76;
      const scaleX = (w / 2 - 26) / 5.5, scaleY = (floorY - 14) / 4.6;
      const sub = s.__subj, cam = s.__cam;
      const rot = sub.rot || 0;
      const rightX = -Math.sin(rot), rightY = Math.cos(rot);
      const faceX = Math.cos(rot), faceY = Math.sin(rot);
      const dx = cam.x - sub.x, dy = cam.y - sub.y;
      const u = dx * rightX + dy * rightY, v = dx * faceX + dy * faceY;
      const camX = w / 2 - u * scaleX, camY = floorY + v * scaleX * 0.22 - (cam.height || 1.5) * scaleY;
      const headY = floorY - Light.headHeightOf(sub) * scaleY;
      let bl = 0, n = 0;
      for (let t = 0.15; t <= 0.86; t += 0.09) {
        const px = Math.round(camX + (w / 2 - camX) * t);
        const py = Math.round(camY + (headY - camY) * t);
        const d = ctx.getImageData(px - 2, py - 2, 5, 5).data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 2] > 60 && d[i + 2] - d[i] > 20) { bl++; break; }
        }
        n++;
      }
      return JSON.stringify({ bl: bl, n: n, camX: Math.round(camX), camY: Math.round(camY), headY: Math.round(headY) });
    })()`);
    const o11 = JSON.parse(r11.val !== undefined ? r11.val : JSON.stringify({ bl: -1, n: 0, err: "evalJs" }));
    ok("P2 visée 3D : ≥2/9 points bleus", o11.bl >= 2,
      o11.err ? "ERR " + o11.err :
      o11.bl + "/" + o11.n + " (cam " + o11.camX + "," + o11.camY + " → tête " + o11.headY + ")");
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR8 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => {
  console.log("CRASH: " + e.message);
  for (const r of R) console.log("  · déjà : " + r[0] + (r[1] ? " OK" : " KO"));
  process.exit(1);
});