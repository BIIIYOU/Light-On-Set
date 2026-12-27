/* probe-r14.js — R14 : la MAILLE Meshy dans les trois vues (2026-12-27)
   Le corps sujet (plan 2D, vue 3D, visualisateur) vient du GLB
   « Tan T-Pose Mannequin » (CC0) décodé par js/meshmannequin.js, en
   remplacement des modèles 2.5D R13d (fallback si GLB absent). Attentes
   dérivées dans la page de MeshMannequin.M + scalePose (aucune constante
   durcie côté node) :
     P0  chargement — ready(), M (H/eyeY/chinY/shoulderY/headRx/spanX/
         waistRX/hipY), scalePose debout s = Hh/eyeY, yOff 0 ; assis
         s = (Hh−seatH−0,02)/(eyeY−hipY), yOff = seatH+0,02−hipY·s.
     P1  vue 3D debout — marqueur _lp3d3d : mesh3, pose, seatY null,
         headY = floorY−(eyeY·s+yOff)·scaleY, headR = headRx·s·scaleY,
         shY = floorY−(shoulderY·s+yOff)·scaleY, shW = spanX·0,245·s·scaleX,
         cw3 = waistRX·s·scaleY, hipY3 = floorY−(hipY·s+yOff)·scaleY.
     P2  vue 3D assis (0,45 générique) — seatY = floorY−0,45·scaleY,
         ancre yeux tenue : headY = floorY−Hh·scaleY (yOff compense).
     P3  plan drawTop offscreen — hr = max(headRx·s·S·1,25 ; 6) et
         silhouette non vide (> 500 px alpha > 8, T-pose de dessus).
     P4  visualisateur — _lp3d : 2 yeux, headPx = headRx·s·pxm,
         headTopY = eyes[0].y − (headTop−eyeY)·s·pxm.
   Erreurs page : Log.enable. Port 9412, profil .chrome-r14probe.
   Usage : node tools/probe-r14.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 9412;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r14probe");

/* Profil neuf à chaque run (garde probe-3d/reg28 : le localStorage traîne la
   scène du run précédent sinon). */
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
    if (m.exceptionDetails) return "[exc] " + JSON.stringify(m.exceptionDetails).slice(0, 500);
    return m.result ? m.result.value : JSON.stringify(m).slice(0, 300);
  }
  const parseOr = raw => {
    if (typeof raw !== "string" || raw.startsWith("[exc]")) { console.log("  RAW: " + String(raw).slice(0, 600)); ch.kill(); process.exit(1); }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  const R = [];
  const ok = (name, pass, detail) => {
    R.push([name, pass, detail]);
    console.log((pass ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
  };

  /* ── P0 : chargement + scalePose ── */
  const p0 = parseOr(await evalJs(`(function () {
    if (!MeshMannequin.ready()) return JSON.stringify({ ready: false });
    const MM = MeshMannequin.M;
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    const Hh = Light.headHeightOf(subj);
    const spD = MeshMannequin.scalePose(subj, 0);
    /* scalePose dérive assis/debout de subj.pose (seatH que valant pose
       assis) et headHeightOf suit la pose — bascule temporaire pour la
       sonde assise (HhA = hauteur de trépied assise). */
    const savedPose0 = subj.pose;
    subj.pose = "assis";
    const HhA = Light.headHeightOf(subj);
    const spA = MeshMannequin.scalePose(subj, 0.45);
    subj.pose = savedPose0;
    return JSON.stringify({
      ready: true, Hh: +Hh.toFixed(4), HhA: +HhA.toFixed(4),
      M: { H: MM.H, eyeY: MM.eyeY, chinY: MM.chinY, shoulderY: MM.shoulderY,
           headRx: MM.headRx, headRz: MM.headRz, spanX: MM.spanX,
           waistRX: MM.waistRX, hipY: MM.hipY },
      spD: { s: +spD.s.toFixed(4), yOff: +spD.yOff.toFixed(4), pose: spD.pose },
      spA: { s: +spA.s.toFixed(4), yOff: +spA.yOff.toFixed(4), pose: spA.pose },
      expD: { s: +(Hh / MM.eyeY).toFixed(4), yOff: 0 },
      expA: { s: +((HhA - 0.47) / (MM.eyeY - MM.hipY)).toFixed(4),
              yOff: +(0.47 - MM.hipY * spA.s).toFixed(4) },
    });
  })()`));
  ok("P0 chargement maille + scalePose : ready " + p0.ready + " · debout s " + p0.spD.s +
     " (attendu " + p0.expD.s + ") · assis s " + p0.spA.s + " yOff " + p0.spA.yOff +
     " (attendus " + p0.expA.s + " / " + p0.expA.yOff + ")",
    p0.ready === true &&
    Math.abs(p0.spD.s - p0.expD.s) <= 0.001 && Math.abs(p0.spD.yOff) <= 0.001 && p0.spD.pose === "debout" &&
    Math.abs(p0.spA.s - p0.expA.s) <= 0.001 && Math.abs(p0.spA.yOff - p0.expA.yOff) <= 0.001 && p0.spA.pose === "assis",
    JSON.stringify(p0));

  /* ── P1 : vue 3D debout — ancrages _lp3d3d ── */
  const p1 = parseOr(await evalJs(`(async function () {
    document.getElementById("pv3d").click();
    await new Promise(r => setTimeout(r, 600));
    const cv = document.getElementById("plan");
    const m = cv._lp3d3d;
    if (!m) return JSON.stringify({ err: "marqueur absent" });
    const MM = MeshMannequin.M;
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    const sp = MeshMannequin.scalePose(subj, 0);
    const floorY = cv.height * 0.76;
    const scaleY = (floorY - 14) / 4.6;
    const scaleX = (cv.width / 2 - 26) / 5.5;
    const s = sp.s, yOff = sp.yOff;
    const P = Y => floorY - (Y * s + yOff) * scaleY;
    return JSON.stringify({
      mesh3: !!m.mesh3, pose: m.pose, seatY: m.seatY,
      headY: +m.headY.toFixed(2), headYExp: +P(MM.eyeY).toFixed(2),
      headR: +m.headR.toFixed(2), headRExp: +(MM.headRx * s * scaleY).toFixed(2),
      shY: +m.shY.toFixed(2), shYExp: +P(MM.shoulderY).toFixed(2),
      shW: +m.bw3.toFixed(2), shWExp: +(MM.spanX * 0.245 * s * scaleX).toFixed(2),
      cw3: +m.cw3.toFixed(2), cw3Exp: +(MM.waistRX * s * scaleY).toFixed(2),
      hipY3: +m.hipY3.toFixed(2), hipY3Exp: +P(MM.hipY).toFixed(2),
      stature: +(MM.H * s * scaleY).toFixed(2),
      scaleY: +scaleY.toFixed(2), s: +s.toFixed(4),
    });
  })()`));
  ok("P1 3D debout : mesh3 " + p1.mesh3 + " · headY " + p1.headY + " (attendu " + p1.headYExp +
     ") · headR " + p1.headR + " (attendu " + p1.headRExp + ") · shY " + p1.shY + " (attendu " + p1.shYExp +
     ") · shW " + p1.shW + " (attendu " + p1.shWExp + ") · cw3 " + p1.cw3 + " (attendu " + p1.cw3Exp +
     ") · hipY3 " + p1.hipY3 + " (attendu " + p1.hipY3Exp + ") · stature " + p1.stature + " px",
    p1.mesh3 === true && p1.pose === "debout" && p1.seatY === null &&
    Math.abs(p1.headY - p1.headYExp) <= 1 && Math.abs(p1.headR - p1.headRExp) <= 0.5 &&
    Math.abs(p1.shY - p1.shYExp) <= 2.5 && Math.abs(p1.shW - p1.shWExp) <= 0.5 &&
    Math.abs(p1.cw3 - p1.cw3Exp) <= 0.5 && Math.abs(p1.hipY3 - p1.hipY3Exp) <= 2.5,
    JSON.stringify(p1));

  /* ── P2 : vue 3D assis — seatY + ancre yeux tenue ── */
  const p2 = parseOr(await evalJs(`(async function () {
    const cv = document.getElementById("plan");
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const savedPose = subj.pose;
    subj.pose = "assis";
    UI.requestRender();
    await new Promise(r => setTimeout(r, 500));
    const m = cv._lp3d3d;
    const MM = MeshMannequin.M;
    const sp = MeshMannequin.scalePose(subj, 0.45);
    const floorY = cv.height * 0.76;
    const scaleY = (floorY - 14) / 4.6;
    const s = sp.s, yOff = sp.yOff;
    const P = Y => floorY - (Y * s + yOff) * scaleY;
    const out = {
      pose: m.pose, mesh3: !!m.mesh3,
      seatY: +m.seatY.toFixed(2), seatYExp: +(floorY - 0.45 * scaleY).toFixed(2),
      headY: +m.headY.toFixed(2), headYExp: +P(MM.eyeY).toFixed(2),
      HhAnchor: +(floorY - Light.headHeightOf(subj) * scaleY).toFixed(2),
      hipY3: +m.hipY3.toFixed(2), hipY3Exp: +P(MM.hipY).toFixed(2),
    };
    subj.pose = savedPose;
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    return JSON.stringify(out);
  })()`));
  ok("P2 3D assis 0,45 : pose " + p2.pose + " mesh3 " + p2.mesh3 + " · seatY " + p2.seatY +
     " (attendu " + p2.seatYExp + ") · headY " + p2.headY + " (attendu " + p2.headYExp +
     " ; ancre Hh " + p2.HhAnchor + ") · hipY3 " + p2.hipY3 + " (attendu " + p2.hipY3Exp + ")",
    p2.pose === "assis" && p2.mesh3 === true &&
    Math.abs(p2.seatY - p2.seatYExp) <= 2 && Math.abs(p2.headY - p2.headYExp) <= 1.5 &&
    Math.abs(p2.headY - p2.HhAnchor) <= 1.5 && Math.abs(p2.hipY3 - p2.hipY3Exp) <= 2.5,
    JSON.stringify(p2));

  /* ── P3 : plan drawTop offscreen — hr + silhouette ── */
  const p3 = parseOr(await evalJs(`(function () {
    const MM = MeshMannequin.M;
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    const sp = MeshMannequin.scalePose(subj, 0);
    const scv = document.createElement("canvas");
    scv.width = 400; scv.height = 300;
    const sctx = scv.getContext("2d", { willReadFrequently: true });
    sctx.translate(200, 150);
    const hr = MeshMannequin.drawTop({
      ctx: sctx, cx: 200, cy: 150, rot: 0, S: 100, el: subj,
      scene: UI.scene, info: null, dpr: 1, amb: 0.5, seatH: 0,
    });
    const img = sctx.getImageData(0, 0, 400, 300).data;
    let n = 0;
    for (let i = 3; i < img.length; i += 4) if (img[i] > 8) n++;
    return JSON.stringify({
      hr: +hr.toFixed(2), hrExp: +(MM.headRx * sp.s * 100 * 1.25).toFixed(2),
      nPix: n, s: +sp.s.toFixed(4),
    });
  })()`));
  ok("P3 plan drawTop : hr " + p3.hr + " (attendu " + p3.hrExp + ") · silhouette " + p3.nPix +
     " px ≥ 500",
    p3.hr > 0 && Math.abs(p3.hr - p3.hrExp) <= 0.3 && p3.nPix >= 500,
    JSON.stringify(p3));

  /* ── P4 : visualisateur — maille via PSEUDO-CAMÉRA (sujet sans camId) ──
     Attendus dérivés de la projection drawPreview (Z = 0 pour le sommet,
     zz = d) et du cadrage : camH = ligne des yeux → cy = centre du cadre ;
     le cadre est remonté de shiftP = clamp(R−topEyes, 0, R·0,6) pour que le
     sommet mesh tombe à cy−R → les yeux mesh (Y = camH) tombent à
     cy−shiftP et headTopY = cy−shiftP−topEyes ; headPx = headRx·s·pxm.
     (Écart yeux-mesh/overlay ≈ shiftP — la maille n'a pas de yeux peints,
     documenté R14 run 4 : « 7,6 px ».) */
  const p4 = parseOr(await evalJs(`(async function () {
    document.getElementById("pvFace").click();
    await new Promise(r => setTimeout(r, 500));
    const pv = document.getElementById("subjectPreview");
    const mk = pv._lp3d;
    if (!mk) return JSON.stringify({ err: "_lp3d absent" });
    if (!mk.eyes) return JSON.stringify({ err: "eyes absents (maille absente ?)" });
    const MM = MeshMannequin.M;
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    const savedP = subj.pose;
    subj.pose = "assis";
    const spA = MeshMannequin.scalePose(subj, 0.45);
    subj.pose = savedP;
    const sp = savedP === "assis" ? spA : MeshMannequin.scalePose(subj, 0);
    const Hh = Light.headHeightOf(subj);
    const topEyes = (MM.headTop * sp.s + sp.yOff - Hh) * mk.pxm;
    const shiftP = Math.max(0, Math.min(mk.R * 0.6, mk.R - topEyes));
    /* R14 bis : pixel — boîte au repère yeux mesh (la face doit remplir le
       repère) vs témoin fond à la même hauteur (2,6·headPx plus loin) :
       la face maille est plus claire que le fond. */
    const pvCtx = pv.getContext("2d");
    const ex = Math.round((mk.eyes[0].x + mk.eyes[1].x) / 2);
    const hw = Math.max(4, Math.round(mk.headPx * 0.45));
    const bw = hw * 2 + 1;
    const boxAt = (x0, y0) => {
      const dd = pvCtx.getImageData(x0, y0, bw, bw).data;
      let sm = 0, nn = 0;
      for (let i = 0; i < bw * bw; i++) {
        const lum = (dd[i * 4] + dd[i * 4 + 1] + dd[i * 4 + 2]) / 3;
        sm += lum; if (lum >= 90) nn++;
      }
      return { mean: +(sm / (bw * bw)).toFixed(1), n: nn, np: bw * bw };
    };
    const fy = Math.round(mk.eyes[0].y);
    const faceBox = boxAt(ex - hw, fy - hw);
    const bgX = Math.min(pv.width - bw - 1, ex + hw + Math.round(mk.headPx * 2.6));
    const bgBox = boxAt(bgX, fy - hw);
    return JSON.stringify({
      mesh: !!mk.mesh, nEyes: mk.eyes.length,
      eyeY: +mk.eyes[0].y.toFixed(2), eyeYExp: +(mk.cy - shiftP).toFixed(2),
      headPx: +mk.headPx.toFixed(2), headPxExp: +(MM.headRx * sp.s * mk.pxm).toFixed(2),
      headTopY: +mk.headTopY.toFixed(2),
      headTopYExp: +(mk.cy - shiftP - topEyes).toFixed(2),
      shiftP: +shiftP.toFixed(2), topEyes: +topEyes.toFixed(2),
      pxm: +mk.pxm.toFixed(1), s: +sp.s.toFixed(4), pose: savedP,
      hw: hw, ex: ex, fy: fy, bgX: bgX, face: faceBox, bg: bgBox,
    });
  })()`));
  ok("P4 visualisateur (pseudo-caméra sans camId) : mesh " + p4.mesh + " · yeux " + p4.nEyes +
     " à y " + p4.eyeY + " (cy−shiftP " + p4.eyeYExp + " ; shiftP " + p4.shiftP + ") · headPx " + p4.headPx +
     " (attendu " + p4.headPxExp + ") · headTopY " + p4.headTopY + " (attendu " + p4.headTopYExp +
     ") · face " + p4.face.n + "/" + p4.face.np + " mean " + p4.face.mean +
     " vs fond " + p4.bg.mean + " · pxm " + p4.pxm + " · pose " + p4.pose,
    p4.mesh === true && p4.nEyes === 2 &&
    Math.abs(p4.eyeY - p4.eyeYExp) <= 1.5 &&
    Math.abs(p4.headPx - p4.headPxExp) <= 0.6 &&
    Math.abs(p4.headTopY - p4.headTopYExp) <= 1.5 &&
    p4.face.mean >= p4.bg.mean + 20 && p4.face.n >= p4.face.np * 0.4,
    JSON.stringify(p4));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const pass = R.filter(r => r[1]).length;
  const ko = R.filter(r => !r[1]).map(r => r.name.split(" ")[0]);
  console.log("\nR14 : " + pass + "/" + R.length + (pass === R.length && !pageErrors.length ? "  ✓" : "  — KO : " + (ko.join(", ") || "erreurs page")));
  ch.kill();
  process.exit(pass === R.length && !pageErrors.length ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });