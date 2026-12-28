/* _r19-facezoom.js — zoom diagnostic du visage R19 : ASCII fin (96×44)
   sur la tête + profils de luminance :
     · ligne des yeux (y = ancre dbg) — localise les pupilles ;
     · colonne centrale x=cx — localise sourcils/nez/bouche en ordonnée.
   4 modes faceMode (pose/peau/fondu/estompe), maille WebGL réelle.
   Port 9427, profil .chrome-r19zoom (neuf à chaque run).
   Usage : node tools/_r19-facezoom.js   (~30 s) */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9427;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r19zoom");
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  const ch = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + PROFILE,
    "--window-size=1400,900",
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
    if (m.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(m.exceptionDetails).slice(0, 700);
    return m.result ? m.result.value : JSON.stringify(m).slice(0, 300);
  }

  await send("Runtime.enable");
  await sleep(1500);
  let mmSt = "?";
  for (let i = 0; i < 40; i++) {
    mmSt = await evalJs(`JSON.stringify({ ready: typeof MeshMannequin !== "undefined" ? MeshMannequin.ready() : "undef", err: typeof MeshMannequin !== "undefined" && MeshMannequin.error ? String(MeshMannequin.error() || "") : "?" })`);
    try { if (JSON.parse(mmSt).ready === true) break; } catch (e) {}
    await sleep(500);
  }
  console.log("MeshMannequin:", mmSt);

  const modes = ["pose", "peau", "fondu", "estompe"];
  for (const mode of modes) {
    const raw = await evalJs(`(async function(){
      const subj = UI.scene.elements.find(e => e.kind === "subject");
      if (!subj) return JSON.stringify({ err: "pas de sujet" });
      subj.faceMode = "${mode}";
      const info = Light.faceInfo(UI.scene, subj);
      const camsP = UI.scene.elements.filter(e => e.kind === "camera");
      const camLink = (subj.camId && camsP.find(e => e.id === subj.camId)) || camsP[0] || null;
      const cv2 = document.createElement("canvas");
      cv2.style.cssText = "position:fixed;left:0;top:0;width:960px;height:600px;z-index:-9999;pointer-events:none";
      document.body.appendChild(cv2);
      Render.renderPreview(cv2, UI.scene, subj, info, camLink);
      await new Promise(r => setTimeout(r, 300));
      const L = cv2._lp3d;
      const g = cv2.getContext("2d");
      const dpr = cv2.width / 960;
      const out = { mesh: !!(L && L.mesh), faceOn: MeshMannequin.faceActive() };
      if (!L || L.cx == null) return JSON.stringify(out);
      const cx = L.cx * dpr, cy = L.cy * dpr, R = L.R * dpr;
      const eyes = (L.dbg && L.dbg.eyes) || [];
      /* ASCII fin : boîte tête ×1.15R, 96×44 */
      const bw2 = Math.round(R * 1.15), bh2 = Math.round(R * 1.15);
      const bx = Math.max(0, Math.round(cx - bw2)), by = Math.max(0, Math.round(cy - bh2));
      const bw = Math.min(cv2.width - bx, bw2 * 2), bh = Math.min(cv2.height - by, bh2 * 2);
      const id = g.getImageData(bx, by, bw, bh).data;
      const COLS = 96, ROWS = 44, RAMP = " .:-=+*#%@";
      let ascii = "";
      for (let ry = 0; ry < ROWS; ry++) {
        let line = "";
        for (let rx = 0; rx < COLS; rx++) {
          const px = bx + Math.round((rx + 0.5) * bw / COLS);
          const py = by + Math.round((ry + 0.5) * bh / ROWS);
          const o = ((py - by) * bw + (px - bx)) * 4;
          const lum = (id[o] * 0.3 + id[o + 1] * 0.59 + id[o + 2] * 0.11) / 255;
          line += RAMP[Math.min(9, Math.max(0, Math.round(lum * 9)))];
        }
        ascii += line + "\\n";
      }
      out.ascii = ascii;
      out.box = { bx: bx, by: by, bw: bw, bh: bh, cx: Math.round(cx), cy: Math.round(cy), R: Math.round(R) };
      out.eyes = eyes.map(e => ({ x: Math.round(e.x * dpr), y: Math.round(e.y * dpr) }));
      /* Profil horizontal : ligne des yeux (y ancre), x de cx−R à cx+R, pas 2 px */
      if (eyes.length) {
        const ey = Math.round(eyes[0].y);
        let prof = "";
        for (let x = Math.round(cx - R); x <= Math.round(cx + R); x += 2) {
          const o = ((ey * bw2 * 0 + ey - by) * bw + (x - bx)) * 4; /* garde x dans la boîte */
          if (x - bx < 0 || x - bx >= bw) { prof += "?"; continue; }
          const lum = (id[o] * 0.3 + id[o + 1] * 0.59 + id[o + 2] * 0.11) / 255;
          prof += RAMP[Math.min(9, Math.max(0, Math.round(lum * 9)))];
        }
        out.eyeProf = { y: ey, x0: Math.round(cx - R), s: prof };
      }
      /* Profil vertical : colonne centrale x=cx, y de cy−R à cy+1.4R, pas 2 px */
      let vprof = "";
      const xm = Math.round(cx);
      for (let y = Math.round(cy - R); y <= Math.round(cy + R * 1.4); y += 2) {
        if (y - by < 0 || y - by >= bh) { vprof += "?"; continue; }
        const o = ((y - by) * bw + (xm - bx)) * 4;
        const lum = (id[o] * 0.3 + id[o + 1] * 0.59 + id[o + 2] * 0.11) / 255;
        vprof += RAMP[Math.min(9, Math.max(0, Math.round(lum * 9)))];
      }
      out.vProf = { x: xm, y0: Math.round(cy - R), s: vprof };
      cv2.remove();
      return JSON.stringify(out);
    })()`);
    console.log("\\n════ " + mode + " ════");
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) { console.log("RAW", String(raw).slice(0, 400)); continue; }
    const o = JSON.parse(raw);
    if (o.err) { console.log("ERR", o.err); continue; }
    console.log("mesh", o.mesh, "· faceOn", o.faceOn, "· box", JSON.stringify(o.box), "· eyes", JSON.stringify(o.eyes));
    if (o.ascii) console.log(o.ascii);
    if (o.eyeProf) console.log("yeux y=" + o.eyeProf.y + " x0=" + o.eyeProf.x0 + " pas2px :\\n" + o.eyeProf.s);
    if (o.vProf) console.log("vert x=" + o.vProf.x + " y0=" + o.vProf.y0 + " pas2px :\\n" + o.vProf.s);
  }

  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  ch.kill();
  console.log("\\nFACEZOOM-OK");
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });