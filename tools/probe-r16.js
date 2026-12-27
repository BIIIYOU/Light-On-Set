/* probe-r16.js — R16 : objets portés ancrés sur la main du sujet.
   Vérifie que les poignets handL/handR de MeshMannequin.draw3d tombent
   SUR la maille rendue, aux 6 poses (P() corrigé cx − X·s·scaleX, R16).

   draw3d offscreen 500×800 (cx 250, floorY 740, scaleX = scaleY = 200,
   k 1, ox oy 0, dpr 1, amb 0.5, seatH 0,45 pour assis*). Par pose, 4
   checks : mesh rendu ; ancrage handL ET handR sur la maille (alpha > 8
   au point d'ancre) ; dxL/dxR conformes à handOf (−X·s·scaleX — attrape
   le facteur s manquant et le miroir) ; ancre dans l'étendue maille de
   sa rangée. Main droite du sujet = handL (side −1, maille face +Z).
   Port 9417, profil .chrome-r16probe. Usage : node tools/probe-r16.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 9417;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r16probe");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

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
    if (m.exceptionDetails) return "[exc] " + JSON.stringify(m.exceptionDetails).slice(0, 600);
    return m.result ? m.result.value : JSON.stringify(m).slice(0, 300);
  }

  await send("Runtime.enable");
  await sleep(3200);

  await evalJs(`document.getElementById("pv3d").click(); 1`);
  await sleep(800);

  const out = await evalJs(`(() => {
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    const pose0 = subj.pose;
    const CW = 500, CH = 800, CXX = 250, FY = 740, SC = 200;
    const cv2 = document.createElement("canvas");
    cv2.width = CW; cv2.height = CH;
    const ctx2 = cv2.getContext("2d", { willReadFrequently: true });
    const poses = ["debout", "assis", "brasBas", "assisBrasBas", "brasCroises", "allonge"];
    const rows = [];
    for (const p of poses) {
      subj.pose = p;
      const seatFP = (p === "assis" || p === "assisBrasBas") ? 0.45 : 0;
      let sp = null, anch = null, err = null;
      try { sp = MeshMannequin.scalePose(subj, seatFP); }
      catch (e) { err = "sp:" + (e && e.message || e); }
      /* vérité modèle : poignets handOf (validés centroïdes anneaux,
         _r16-hand.js) → dx attendu de P() : −X·s·scaleX */
      let hL = null, hR = null;
      try {
        hL = MeshMannequin.handOf(p, -1);
        hR = MeshMannequin.handOf(p, 1);
      } catch (e) { err = (err ? err + " " : "") + "handOf:" + (e && e.message || e); }
      try {
        ctx2.clearRect(0, 0, CW, CH);
        anch = MeshMannequin.draw3d({
          ctx: ctx2, cx: CXX, floorY: FY, scaleX: SC, scaleY: SC, ox: 0, oy: 0, k: 1,
          el: subj, scene: UI.scene, info: { contribs: [] }, dpr: 1, W: CW, H: CH,
          amb: 0.5, seatH: seatFP,
        });
      } catch (e) { err = (err ? err + " " : "") + "d3d:" + (e && e.message || e); }
      if (!anch) { rows.push({ pose: p, err: err, hL: hL, hR: hR }); continue; }
      const d2 = ctx2.getImageData(0, 0, CW, CH).data;
      const alphaAt = (x, y) => {
        const xi = Math.round(x), yi = Math.round(y);
        if (xi < 0 || yi < 0 || xi >= CW || yi >= CH) return -1;
        return d2[(yi * CW + xi) * 4 + 3];
      };
      const extent = (y) => {
        const yi = Math.round(y);
        let mn = -1, mx = -1;
        if (yi < 0 || yi >= CH) return { mn: mn, mx: mx };
        for (let x = 0; x < CW; x++) {
          if (d2[(yi * CW + x) * 4 + 3] > 8) { if (mn < 0) mn = x; mx = x; }
        }
        return { mn: mn, mx: mx };
      };
      const hl = anch.handL, hr = anch.handR;
      const eL = extent(hl.y), eR = extent(hr.y);
      rows.push({
        pose: p,
        s: +sp.s.toFixed(4), yOff: +sp.yOff.toFixed(4),
        mesh: !!anch.mesh, err: err,
        hL: hL, hR: hR,
        handL: { x: +hl.x.toFixed(1), y: +hl.y.toFixed(1) },
        handR: { x: +hr.x.toFixed(1), y: +hr.y.toFixed(1) },
        dxL: +(hl.x - CXX).toFixed(1),
        dxR: +(hr.x - CXX).toFixed(1),
        expL: hL ? +(-hL[0] * sp.s * SC).toFixed(1) : null,
        expR: hR ? +(-hR[0] * sp.s * SC).toFixed(1) : null,
        aL: alphaAt(hl.x, hl.y), aR: alphaAt(hr.x, hr.y),
        extL: eL, extR: eR,
      });
    }
    subj.pose = pose0;
    return JSON.stringify({ subj: { height: subj.height, pose: pose0 }, rows: rows });
  })()`);

  ws.close();
  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

  if (typeof out !== "string" || out.startsWith("[exc]")) {
    console.log("RAW:", String(out).slice(0, 900));
    process.exit(1);
  }
  const o = JSON.parse(out);
  console.log("sujet", JSON.stringify(o.subj));
  console.log("pose          | s      | dxL    | expL   | dxR    | expR   | aL  aR  | extL        extR");

  const bad = [];
  let nchk = 0;
  for (const r of o.rows) {
    console.log(
      r.pose.padEnd(14), "|",
      String(r.s).padEnd(6), "|",
      String(r.dxL).padStart(6), "|",
      String(r.expL).padStart(6), "|",
      String(r.dxR).padStart(6), "|",
      String(r.expR).padStart(6), "|",
      (r.aL + "").padStart(3), (r.aR + "").padStart(3), " ",
      (r.extL.mn + ".." + r.extL.mx).padEnd(11),
      (r.extR.mn + ".." + r.extR.mx).padEnd(11),
      r.err ? " ERR " + r.err : ""
    );
    nchk++;  /* mesh rendu */
    if (!r.mesh) bad.push(r.pose + ":mesh");
    nchk++;  /* ancrages sur la maille */
    if (!(r.aL > 8 && r.aR > 8)) bad.push(r.pose + ":alpha");
    nchk++;  /* dx conformes à handOf·s·scaleX (facteur s + miroir) */
    if (r.expL == null || Math.abs(r.dxL - r.expL) > 1 || Math.abs(r.dxR - r.expR) > 1)
      bad.push(r.pose + ":dx");
    nchk++;  /* ancre dans l'étendue maille de sa rangée */
    const inL = r.extL.mx >= 0 && r.handL.x >= r.extL.mn - 2 && r.handL.x <= r.extL.mx + 2;
    const inR = r.extR.mx >= 0 && r.handR.x >= r.extR.mn - 2 && r.handR.x <= r.extR.mx + 2;
    if (!(inL && inR)) bad.push(r.pose + ":extent");
  }
  console.log("\nSONDES R16 : " + (nchk - bad.length) + "/" + nchk
    + (bad.length ? "  — KO : " + bad.join(", ") : "  ✓"));
  process.exit(bad.length ? 1 : 0);
}
main().catch((e) => { console.log("[r16] fatal :", e.message); process.exit(1); });