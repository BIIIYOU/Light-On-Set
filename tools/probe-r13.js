// R13d — PROBE MANNEQUIN : invariants du modèle de base unique (js/mannequin.js).
// Le plan 2D et la vue 3D dérivent du MÊME squelette CAL — cette sonde le
// vérifie offscreen (scratch canvas, draw3d/drawTop appelés directement) :
//   P0  eyeY = Light.headHeightOf (debout H−1,6·headR ; assis seatH+H−1,03)
//   P1  dims CAL debout (homme+femme) : offR = (eyeCal−shoulderY+0,2·deltR)·H/R,
//       headRx 0,73R / headRy R, chinY, shoulderX, earX 0,97·headRx
//   P2  dims CAL assis : offR identique au debout (dy se compense),
//       bassin = hipY−seatH = (hipY+1−eyeCal)·H−1,03 ∈ [0,02 ; 0,06]
//   P3  draw3d debout : pose/seatY null/ancre headY headR shY shW
//   P4  draw3d assis (0,45) : pose/seatY = floorY−seatH×sy/hipY = max(hipY−0,06, seatH+0,02)
//   P5  plan ↔ 3D : largeur tête+oreilles mesurée au pixel, mêmes échelles
//       (S = sx = sy = 120) — plan drawTop colonne locale +1 vs 3D rangée
//       oreilles ; les deux dérivent de headRx 0,73R → écart ≤ 2,5 px
//   P6  nez saillant en plan : triangle noir au-delà du bord avant du crâne
//   P7  traits buste (man3 false) : sclères claires (lum ≥ 190, sat ≤ 0,25)
//       ≥ 4 dans la boîte des yeux ; bouche sombre (lum ≤ 100 — le cap du cou
//       skinD lum 121 est exclu) ≥ 2
//   P8  traits mannequin (man3 true) : pupilles sombres (lum ≤ 120) ≥ 3 ;
//       bouche (lum ≤ 125) ≥ 2
// Calibration teinte (amb 0,7, shade ×skinL 0,832) : buste skinF 137 / skinD 121
// / bouche 85 / sclère 220 / pupille 45 ; mannequin skinF 171 / skinD 150 /
// bouche 111 / pupille 97 / sclère 229.
// Usage : node tools/probe-r13.js  (port 9409, profil tools/.chrome-r13probe13)
"use strict";

const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 9409;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r13probe13");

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

  /* ══ P0 : eyeY = Light.headHeightOf (debout + assis) ══ */
  {
    const o = parseOr(await evalJs(`(function () {
      const mk = (sex, pose) => ({ height: 1.72, headR: 0.105, shoulders: 0.46, sex: sex, pose: pose, skin: "#c9a284", shirt: "#5a6472" });
      const sD = mk("homme", "debout"), sA = mk("homme", "assis");
      return JSON.stringify({
        eyeYd: Light.headHeightOf(sD), eyeYa: Light.headHeightOf(sA),
        expD: 1.72 - 0.105 * 1.6, expA: 0.45 + 1.72 - 1.03,
      });
    })()`));
    ok("P0 eyeY moteur : debout " + o.eyeYd.toFixed(4) + " (attendu " + o.expD.toFixed(4) + ") · assis " + o.eyeYa.toFixed(4) + " (attendu " + o.expA.toFixed(4) + ")",
      Math.abs(o.eyeYd - o.expD) <= 0.005 && Math.abs(o.eyeYa - o.expA) <= 0.005,
      JSON.stringify(o));
  }

  /* ══ P1-P2 : dims CAL debout + assis (homme, femme) ══ */
  {
    const o = parseOr(await evalJs(`(function () {
      const out = { err: null, list: [] };
      try {
        const mk = (sex, pose) => ({ height: 1.72, headR: 0.105, shoulders: 0.46, sex: sex, pose: pose });
        const seatH = 0.45, H = 1.72, R = 1.15 * 0.105;
        for (const sex of ["homme", "femme"]) {
          const C = Mannequin.CAL[sex];
          const sD = mk(sex, "debout");
          const gD = Mannequin.dims(sD, Light.headHeightOf(sD), 0);
          const sA = mk(sex, "assis");
          const gA = Mannequin.dims(sA, Light.headHeightOf(sA), seatH);
          const offD = (gD.eyeY - (gD.shoulderY - gD.deltR * 0.2)) / gD.R;
          const offExp = ((C.eyeCal - C.shoulderY) * H + 0.2 * C.deltR * H) / R;
          const offA = (gA.eyeY - (gA.shoulderY - gA.deltR * 0.2)) / gA.R;
          const shXExp = Math.max(C.deltR * H * 0.8, 0.46 / 2 - C.deltR * H);
          const hipGap = gA.hipY - seatH;
          const hipExp = (C.hipY + 1 - C.eyeCal) * H - 1.03;
          out.list.push({
            sex: sex,
            offR: +offD.toFixed(4), offExp: +offExp.toFixed(4), offRok: Math.abs(offD - offExp) <= 0.004,
            offA: +offA.toFixed(4), offAok: Math.abs(offA - offD) <= 0.004,
            skullOk: Math.abs(gD.headRx - 0.73 * R) <= 0.0005 && Math.abs(gD.headRy - R) <= 0.0005,
            chinOk: Math.abs(gD.chinY - (gD.eyeY - C.chinDrop * H)) <= 0.0005,
            shX: +gD.shoulderX.toFixed(4), shXExp: +shXExp.toFixed(4), shXok: Math.abs(gD.shoulderX - shXExp) <= 0.0005,
            earOk: Math.abs(gD.face.earX - 0.73 * R * C.earX) <= 0.0005,
            hipGap: +hipGap.toFixed(4), hipExp: +hipExp.toFixed(4),
            hipOk: Math.abs(hipGap - hipExp) <= 0.004 && hipGap >= 0.02 && hipGap <= 0.06,
          });
        }
      } catch (e) { out.err = String((e && e.message) || e); }
      return JSON.stringify(out);
    })()`));
    const h = o.list.find(x => x.sex === "homme"), f = o.list.find(x => x.sex === "femme");
    if (!h || !f || o.err) { ok("P1-P2 dims CAL", false, "err " + (o.err || "?") + " " + JSON.stringify(o.list)); }
    else {
      const p1 = h.offRok && f.offRok && h.skullOk && f.skullOk && h.chinOk && f.chinOk && h.shXok && f.shXok && h.earOk && f.earOk;
      ok("P1 dims CAL debout (h+f) : offR " + h.offR + "/" + f.offR + " = formule CAL · crâne 0,73R/R · chinY · shoulderX " + h.shX + " · earX 0,97",
        p1, JSON.stringify([h, f]));
      const p2 = h.offAok && f.offAok && h.hipOk && f.hipOk;
      ok("P2 dims CAL assis (h+f) : offR identique au debout (" + h.offA + "/" + f.offA + ") · bassin−assise " + h.hipGap + "/" + f.hipGap + " ∈ [0,02 ; 0,06]",
        p2, JSON.stringify([h, f]));
    }
  }

  /* ══ P3-P4 : draw3d debout + assis (offscreen 620×920, sx=sy=120) ══ */
  {
    const o = parseOr(await evalJs(`(function () {
      const out = { err: null };
      try {
        const cv = document.createElement("canvas");
        cv.width = 620; cv.height = 920;
        const ctx = cv.getContext("2d");
        const sx = 120, sy = 120, cx = 310, floorY = 800;
        const R = 1.15 * 0.105;
        const mk = pose => ({ height: 1.72, headR: 0.105, shoulders: 0.46, sex: "homme", pose: pose });
        /* debout */
        const subj = mk("debout");
        const eyeY = Light.headHeightOf(subj);
        const gD = Mannequin.dims(subj, eyeY, 0);
        const aD = Mannequin.draw3d(ctx, { cx: cx, floorY: floorY, scaleX: sx, scaleY: sy, g: gD, amb: 0.7, man3: true });
        out.d = {
          pose: aD.pose, seatY: aD.seatY, headY: +aD.headY.toFixed(2), headR: +aD.headR.toFixed(2), shY: +aD.shY.toFixed(2), shW: +aD.shW.toFixed(2),
          expHeadY: +(floorY - eyeY * sy).toFixed(2), expHeadR: +(R * sy).toFixed(2),
          expShY: +(floorY - (gD.shoulderY - gD.deltR * 0.2) * sy).toFixed(2), expShW: +(gD.shoulderX * sx).toFixed(2),
        };
        /* assis 0,45 */
        ctx.clearRect(0, 0, 620, 920);
        const subjA = mk("assis");
        const eyeYA = Light.headHeightOf(subjA);
        const gA = Mannequin.dims(subjA, eyeYA, 0.45);
        const aA = Mannequin.draw3d(ctx, { cx: cx, floorY: floorY, scaleX: sx, scaleY: sy, g: gA, amb: 0.7, man3: true });
        out.a = {
          pose: aA.pose, seatY: +aA.seatY.toFixed(2), hipY: +aA.hipY.toFixed(2), headY: +aA.headY.toFixed(2),
          expSeatY: +(floorY - 0.45 * sy).toFixed(2),
          expHipY: +(floorY - Math.max(gA.hipY - 0.06, 0.45 + 0.02) * sy).toFixed(2),
          expHeadY: +(floorY - eyeYA * sy).toFixed(2),
        };
      } catch (e) { out.err = String((e && e.message) || e); }
      return JSON.stringify(out);
    })()`));
    const d = o.d, a = o.a;
    if (o.err || !d || !a) { ok("P3-P4 draw3d", false, "err " + (o.err || "?")); }
    else {
      const p3 = d.pose === "debout" && d.seatY === null &&
        Math.abs(d.headY - d.expHeadY) <= 0.5 && Math.abs(d.headR - d.expHeadR) <= 0.5 &&
        Math.abs(d.shY - d.expShY) <= 0.5 && Math.abs(d.shW - d.expShW) <= 0.5;
      ok("P3 draw3d debout : pose debout · seatY null · headY " + d.headY + " headR " + d.headR + " shY " + d.shY + " shW " + d.shW + " (attendus " + d.expHeadY + "/" + d.expHeadR + "/" + d.expShY + "/" + d.expShW + ")",
        p3, JSON.stringify(d));
      const p4 = a.pose === "assis" &&
        Math.abs(a.seatY - a.expSeatY) <= 0.5 && Math.abs(a.hipY - a.expHipY) <= 0.5 &&
        Math.abs(a.headY - a.expHeadY) <= 0.5;
      ok("P4 draw3d assis 0,45 : pose assis · seatY " + a.seatY + " = floorY−0,45×sy · hipY " + a.hipY + " = max(hipY−0,06 ; assise+0,02) · headY ancré eyeY assise",
        p4, JSON.stringify(a));
    }
  }

  /* ══ P5-P6 : plan drawTop ↔ 3D — largeur tête + nez saillant ══ */
  {
    const o = parseOr(await evalJs(`(function () {
      const out = { err: null };
      try {
        const S = 120;
        const subj = { height: 1.72, headR: 0.105, shoulders: 0.46, sex: "homme", pose: "debout" };
        const g = Mannequin.dims(subj, Light.headHeightOf(subj), 0);
        /* plan : repère +x = avant, origine au centre (100,100) */
        const cvT = document.createElement("canvas");
        cvT.width = 200; cvT.height = 200;
        const cT = cvT.getContext("2d");
        cT.translate(100, 100);
        const hr = Mannequin.drawTop(cT, { S: S, g: g, mannequin: true });
        cT.setTransform(1, 0, 0, 1, 0, 0);
        /* colonne locale x=+1 (centre crâne + oreilles) : tête #c6ccd7 lum ~206,
           torse #98a0ac lum ~160 exclu par le seuil 190 */
        const col = cT.getImageData(101, 0, 1, 200).data;
        let py0 = -1, py1 = -1;
        for (let y = 0; y < 200; y++) {
          const lum = (col[y * 4] + col[y * 4 + 1] + col[y * 4 + 2]) / 3;
          if (lum >= 190) { if (py0 < 0) py0 = y; py1 = y; }
        }
        /* nez : triangle rgba(0,0,0,0.55) sur l'axe avant, au-delà du bord
           avant du crâne — headFront est LOCAL (repère centré 100,100) :
           fenêtre canvas x > 100+headFront−1.5, stroke torse exclu (x < 117) */
        const headFront = (0.010 + g.headRz) * S;
        const row = cT.getImageData(0, 100, 200, 1).data;
        let nNose = 0, xMin = 999, xMax = -1;
        for (let x = 0; x < 200; x++) {
          const lum = (row[x * 4] + row[x * 4 + 1] + row[x * 4 + 2]) / 3;
          if (lum < 110 && x > 100 + headFront - 1.5 && x < 117) { nNose++; if (x < xMin) xMin = x; if (x > xMax) xMax = x; }
        }
        out.plan = { hr: +hr.toFixed(1), py0: py0, py1: py1, wHead: py1 - py0 + 1, headFront: +headFront.toFixed(1), nNose: nNose, xMin: xMin, xMax: xMax };
        /* 3D : même échelle, rangée oreilles (earY = eyeY + m(earY)) */
        const cv3 = document.createElement("canvas");
        cv3.width = 620; cv3.height = 920;
        const c3 = cv3.getContext("2d");
        const eyeY = Light.headHeightOf(subj);
        const a3 = Mannequin.draw3d(c3, { cx: 310, floorY: 800, scaleX: S, scaleY: S, g: g, amb: 0.7, man3: true });
        const earRow = Math.round(800 - g.face.earY * S); /* earY en mètres absolus */
        const r3 = c3.getImageData(280, earRow, 60, 1).data;
        let px0 = -1, px1 = -1;
        for (let x = 0; x < 60; x++) {
          const lum = (r3[x * 4] + r3[x * 4 + 1] + r3[x * 4 + 2]) / 3;
          if (lum >= 110) { if (px0 < 0) px0 = x; px1 = x; }
        }
        out.w3d = { row: earRow, px0: 280 + px0, px1: 280 + px1, wHead: px1 - px0 + 1, headY: +a3.headY.toFixed(2) };
      } catch (e) { out.err = String((e && e.message) || e); }
      return JSON.stringify(out);
    })()`));
    if (o.err || !o.plan || !o.w3d) { ok("P5-P6 plan", false, "err " + (o.err || "?")); }
    else {
      const p5 = o.plan.wHead > 0 && o.w3d.wHead > 0 && Math.abs(o.plan.wHead - o.w3d.wHead) <= 2.5;
      ok("P5 plan ↔ 3D même largeur de tête : plan " + o.plan.wHead + " px (colonne crâne, seuil 190) vs 3D " + o.w3d.wHead + " px (rangée oreilles, seuil 110) — écart ≤ 2,5",
        p5, JSON.stringify([o.plan, o.w3d]));
      const p6 = o.plan.nNose >= 2 && o.plan.xMax > o.plan.headFront - 1.5;
      ok("P6 nez saillant en plan : " + o.plan.nNose + " px sombres au-delà du bord crâne " + o.plan.headFront + " (x " + o.plan.xMin + "-" + o.plan.xMax + ")",
        p6, JSON.stringify(o.plan));
    }
  }

  /* ══ P7-P8 : traits des DEUX modèles (offscreen, scratch 620×920 réutilisé) ══ */
  {
    const o = parseOr(await evalJs(`(function () {
      const out = { err: null };
      try {
        const cv = document.createElement("canvas");
        cv.width = 620; cv.height = 920;
        const ctx = cv.getContext("2d");
        const S = 120, cx = 310, floorY = 800;
        const subj = { height: 1.72, headR: 0.105, shoulders: 0.46, sex: "homme", pose: "debout", skin: "#c9a284", shirt: "#5a6472" };
        const g = Mannequin.dims(subj, Light.headHeightOf(subj), 0);
        const eyePx = floorY - g.eyeY * S + g.face.eyeZ * S * 0.22;   //rangée des globes
        const mouthPx = floorY - g.face.mouthY * S;                   //rangée des lèvres
        const measure = man3 => {
          ctx.clearRect(0, 0, 620, 920);
          Mannequin.draw3d(ctx, { cx: cx, floorY: floorY, scaleX: S, scaleY: S, g: g, amb: 0.7, man3: man3, skin: subj.skin, shirt: subj.shirt });
          /* boîte des yeux : cx±10, eyePx−5..+5 — assez haute pour croisser
             les sourcils (browY ≈ eyePx−5) comme les pupilles */
          const eb = ctx.getImageData(cx - 10, Math.round(eyePx) - 5, 21, 11).data;
          let bright = 0, dark = 0;
          for (let i = 0; i < 21 * 11; i++) {
            const r = eb[i * 4], gg = eb[i * 4 + 1], b = eb[i * 4 + 2];
            const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
            const lum = (r + gg + b) / 3;
            if (mx > 0 && lum >= 190 && (mx - mn) / mx <= 0.25) bright++;
            if (lum <= 125) dark++;
          }
          /* boîte des lèvres : cx±4, mouthPx±1 — seuil par modèle (le cap du
             cou skinD recouvre la zone : buste 121 exclu par ≤ 100, man3 150
             exclu par ≤ 125) */
          const mb = ctx.getImageData(cx - 4, Math.round(mouthPx) - 1, 9, 3).data;
          const mTh = man3 ? 125 : 100;
          let mouth = 0;
          for (let i = 0; i < 9 * 3; i++) {
            const lum = (mb[i * 4] + mb[i * 4 + 1] + mb[i * 4 + 2]) / 3;
            if (lum <= mTh) mouth++;
          }
          return { bright: bright, dark: dark, mouth: mouth };
        };
        out.buste = measure(false);
        out.man = measure(true);
        out.anchors = { eyePx: +eyePx.toFixed(2), mouthPx: +mouthPx.toFixed(2) };
      } catch (e) { out.err = String((e && e.message) || e); }
      return JSON.stringify(out);
    })()`));
    const b = o.buste, m = o.man;
    if (o.err || !b || !m) { ok("P7-P8 traits", false, "err " + (o.err || "?")); }
    else {
      ok("P7 traits buste : sclères claires " + b.bright + " px (≥ 4) · bouche sombre " + b.mouth + " px (≤ 100, ≥ 2) — yeux " + JSON.stringify(o.anchors),
        b.bright >= 4 && b.mouth >= 2, JSON.stringify([b, m]));
      ok("P8 traits mannequin : pupilles+sourcils sombres " + m.dark + " px (≤ 125, ≥ 3) · bouche " + m.mouth + " px (≤ 125, ≥ 2)",
        m.dark >= 3 && m.mouth >= 2, JSON.stringify([b, m]));
    }
  }

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  let pass = 0, fail = 0;
  for (const [name, p] of R) { p ? pass++ : fail++; }
  console.log("\nR13 : " + pass + "/" + R.length + (fail ? "  — " + fail + " KO" : "  ✓"));
  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  process.exit(fail || pageErrors.length ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1); });