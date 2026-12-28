/* _r19-facedemo.js — démos « Intégration visage » R19 : pose / peau /
   fondu / estompe. Render.renderPreview OFFSCREEN 960×600 (canvas ajouté
   au DOM), pseudo-caméra 85 mm, scène par défaut (key 85 % + contre),
   dans les 4 modes subj.faceMode :
     pose   → tools/_r19-face-A.png   (traits vectoriels à plat)
     peau   → tools/_r19-face-P.png   (traits dans la texture du maillage)
     fondu  → tools/_r19-face-B.png   (flou doux + alpha 0,92)
     estompe→ tools/_r19-face-C.png   (composite multiply)
   + carte ASCII du visage (luminance, cv._lp3d) pour chaque mode.
   Port 9422, profil .chrome-r19face (neuf à chaque run).
   Usage : node tools/_r19-facedemo.js   (~20 s) */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9422;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r19face");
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
  await sleep(1500);   /* boot */
  /* R19 : poll de la maille — le GLB se charge en asynchrone (main.js) ;
     sans ready(), meshP reste null et les 4 modes rendent du 2.5D pur. */
  let mmSt = "?";
  for (let i = 0; i < 40; i++) {
    mmSt = await evalJs(`JSON.stringify({
      ready: typeof MeshMannequin !== "undefined" ? MeshMannequin.ready() : "undef",
      err: typeof MeshMannequin !== "undefined" && MeshMannequin.error ? String(MeshMannequin.error() || "") : "?" })`);
    try { if (JSON.parse(mmSt).ready === true) break; } catch (e) { /* eval pas prête */ }
    await sleep(500);
  }
  console.log("MeshMannequin après boot:", mmSt);

  const modes = [["pose", "A"], ["peau", "P"], ["fondu", "B"], ["estompe", "C"]];
  let bad = 0;
  for (const [mode, tag] of modes) {
    const raw = await evalJs(`(async function(){
      const subj = UI.scene.elements.find(e => e.kind === "subject");
      if (!subj) return JSON.stringify({ err: "pas de sujet" });
      subj.faceMode = "${mode}";
      const info = Light.faceInfo(UI.scene, subj);
      /* Caméra comme l'app (renderPreviewPanel) : camId du sujet, sinon
         première du plateau — sans caméra, meshP reste null (pas de maille). */
      const camsP = UI.scene.elements.filter(e => e.kind === "camera");
      const camLink = (subj.camId && camsP.find(e => e.id === subj.camId)) || camsP[0] || null;
      const cv2 = document.createElement("canvas");
      cv2.style.cssText = "position:fixed;left:0;top:0;width:960px;height:600px;z-index:-9999;pointer-events:none";
      document.body.appendChild(cv2);
      Render.renderPreview(cv2, UI.scene, subj, info, camLink);
      await new Promise(r => setTimeout(r, 300));
      const url = cv2.toDataURL("image/png");
      /* carte ASCII du visage (luminance) */
      let ascii = "";
      const L = cv2._lp3d;
      if (L && L.cx != null) {
        const g = cv2.getContext("2d");
        const dpr = cv2.width / 960;
        const bx = Math.max(0, Math.round((L.cx - L.R * 1.35) * dpr));
        const by = Math.max(0, Math.round((L.cy - L.R * 1.35) * dpr));
        const bw = Math.min(cv2.width - bx, Math.round(L.R * 2.7 * dpr));
        const bh = Math.min(cv2.height - by, Math.round(L.R * 2.7 * dpr));
        if (bw > 8 && bh > 8) {
          const id = g.getImageData(bx, by, bw, bh).data;
          const COLS = 64, ROWS = 30;
          const RAMP = " .:-=+*#%@";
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
        }
      }
      cv2.remove();
      return JSON.stringify({ url: url, w: cv2.width, h: cv2.height, ascii: ascii,
        cam: camLink ? camLink.name || "cam" : "AUCUNE", mesh: !!(L && L.mesh),
        mmReady: typeof MeshMannequin !== "undefined" ? MeshMannequin.ready() : "undef",
        faceOn: typeof MeshMannequin !== "undefined" && MeshMannequin.faceActive ? MeshMannequin.faceActive() : "n/a",
        lp: L ? { cx: Math.round(L.cx), cy: Math.round(L.cy), R: Math.round(L.R),
                  eyes: (L.dbg && L.dbg.eyes || []).map(e => ({ x: Math.round(e.x), y: Math.round(e.y), d: +e.d.toFixed(2) })) } : null });
    })()`);
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) {
      console.log(mode + " : RAW " + String(raw).slice(0, 400)); bad++; continue;
    }
    const o = JSON.parse(raw);
    if (o.err) { console.log(mode + " : ERR " + o.err); bad++; continue; }
    const b64 = o.url.slice(o.url.indexOf(",") + 1);
    const file = path.join(DIR, "tools", "_r19-face-" + tag + ".png");
    fs.writeFileSync(file, Buffer.from(b64, "base64"));
    console.log("  " + mode.padEnd(8), "→", path.basename(file), "·", o.w + "×" + o.h, "·", fs.statSync(file).size, "o");
    console.log("  cam", o.cam, "· mesh", o.mesh, "· mmReady", o.mmReady, "· faceOn", o.faceOn);
    if (o.lp) console.log("  lp3d cx", o.lp.cx, "cy", o.lp.cy, "R", o.lp.R, "eyes", JSON.stringify(o.lp.eyes));
    if (o.ascii) console.log(o.ascii);
  }

  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  ch.kill();
  console.log(bad === 0 ? "FACEDEMO-OK 4/4" : "FACEDEMO-KO " + bad);
  process.exit(bad === 0 ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });