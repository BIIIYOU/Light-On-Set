/* probe-ombres.js — ombres portées et diffusion (item 8, 2026-12-20)
   Phase 0 (vm) : sizes des mods (bare 0.15, light-dome-60 0.60) + θ/soft
                  théorique vu de l'occultateur (dôme ~0.7, nu ~0.1).
   Phase 1 (CDP): Light.floorShadows sur la scène démo — même lumière en
                  « bare » vs « light-dome-60 », hauteurs 2.0 et 2.6 m :
                  alpha amorti par la diffusion (×0.85 max), soft élargi,
                  k rapetissé quand le pied monte.
   Phase 2 (CDP): pixels — scène dépouillée sujet + lumière, faisceaux et
                  labels coupés ; point échantillonné sur la jupe de
                  l'ombre du sujet (15 % du trajet sujet→centroïde, le
                  centroïde tombant hors canvas à k = 6) : le sol est plus
                  clair au dôme qu'au nu.
   Erreurs page : Log.enable (level error).
   Port 9383, profil .chrome-probeombres. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9383;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeombres");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));
const sm = a => a[0] + a[1] + a[2];

/* ── Phase 0 : données (node/vm, sans navigateur) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  const D = vm.runInContext("DATA", ctx);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* θ vu de l'occultateur : dôme à 1,95 m de distance 3D (formule it11) */
  const softAt = size => {
    const th = 2 * Math.atan((size * 0.5) / 1.953) * 180 / Math.PI;
    return clamp((th - 2) / 22, 0, 1);
  };
  const dome = D.modById["light-dome-60"], bare = D.modById.bare;
  return {
    domeSize: dome.size, bareSize: bare.size,
    softDome: +softAt(dome.size).toFixed(3), softBare: +softAt(bare.size).toFixed(3),
  };
}

async function main() {
  const p0 = phase0();
  console.log("-- 0 : data.js (vm) --");
  console.log("   ", JSON.stringify(p0));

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
    if (m.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(m.exceptionDetails).slice(0, 700);
    return m.result ? m.result.value : JSON.stringify(m).slice(0, 300);
  }
  const parseOr = raw => {
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) { console.log("  RAW: " + String(raw).slice(0, 500)); ch.kill(); process.exit(1); }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  /* ── Phase 1 : floorShadows démo — bare vs dôme, hauteurs 2.0 / 2.6 ── */
  const p1 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const light = S.elements.find(e => e.kind === "light");
    if (!light) return JSON.stringify({ err: "pas de lumière" });
    const mod0 = light.modifier, h0 = light.height;
    /* map clé (centroïde de la base) → [alpha, soft, k] ; les occultateurs
       sont identiques d'une config à l'autre, mais le saut « sommet ≥ h »
       peut en retirer certains quand la hauteur change → appariement par
       clé, pas par index. */
    const snap = () => {
      const out = {};
      for (const s of Light.floorShadows(S, light)) {
        const cx = s.base.reduce((a, p) => a + p.x, 0) / s.base.length;
        const cy = s.base.reduce((a, p) => a + p.y, 0) / s.base.length;
        out[cx.toFixed(2) + "," + cy.toFixed(2)] =
          [+s.alpha.toFixed(4), +s.soft.toFixed(4), +s.k.toFixed(4)];
      }
      return out;
    };
    const cfg = {};
    light.modifier = "bare"; light.height = 2.0;           cfg.bare20 = snap();
    light.modifier = "light-dome-60";                       cfg.dome20 = snap();
    light.modifier = "bare"; light.height = 2.6;            cfg.bare26 = snap();
    light.height = 2.0;                                     cfg.dome20b = snap();
    light.modifier = mod0; light.height = h0;
    UI.requestRender();
    return JSON.stringify(cfg);
  })()`));
  console.log("-- 1 : floorShadows (bare vs light-dome-60, h 2.0 / 2.6) --");
  console.log("   ", JSON.stringify(p1).slice(0, 900));

  /* ── Phase 2 : pixels — ombre du sujet, sol nu vs dôme ── */
  const p2 = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const light = S.elements.find(e => e.kind === "light");
    const mod0 = light.modifier, h0 = light.height;
    const els0 = S.elements.slice();
    const set0 = S.settings ? { beams: S.settings.beams, labels: S.settings.labels } : null;
    S.elements = els0.filter(e => e === subj || e === light);
    if (S.settings) { S.settings.beams = false; S.settings.labels = false; }
    light.height = 2.0;
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d", { willReadFrequently: true });
    const rect = cv.getBoundingClientRect();
    const dpr = cv.width / rect.width;
    const px = (x, y) => { const d = g.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data; return [d[0], d[1], d[2]]; };
    const shot = async mod => {
      light.modifier = mod;
      UI.requestRender(); await sleep(450);
      const shs = Light.floorShadows(S, light);
      if (!shs.length) return null;
      /* jupe de l'ombre à 15 % du trajet sujet → centroïde projeté :
         le centroïde seul tombe hors canvas quand k est grand. La jupe est
         un éventail de quads base→proj ; le point central est sur l'arête
         d'un quad → décalage latéral de 0,04 m pour être à l'intérieur. */
      const s = shs[0];
      let cx = 0, cy = 0;
      for (const p of s.proj) { cx += p.x; cy += p.y; }
      cx /= s.proj.length; cy /= s.proj.length;
      let ux = cx - subj.x, uy = cy - subj.y;
      const ul = Math.hypot(ux, uy) || 1;
      ux /= ul; uy /= ul;
      const wx = subj.x + ux * ul * 0.15 - uy * 0.04;
      const wy = subj.y + uy * ul * 0.15 + ux * 0.04;
      const v = UI.view;
      const sx = (wx * v.scale + v.ox), sy = (wy * v.scale + v.oy);
      return { rgb: px(sx, sy), k: +s.k.toFixed(2), alpha: +s.alpha.toFixed(3), soft: +s.soft.toFixed(3) };
    };
    const bare = await shot("bare");
    const dome = await shot("light-dome-60");
    /* restauration */
    S.elements = els0; light.modifier = mod0; light.height = h0;
    if (set0) { S.settings.beams = set0.beams; S.settings.labels = set0.labels; }
    UI.requestRender(); await sleep(300);
    return JSON.stringify({ bare, dome });
  })()`));
  console.log("-- 2 : pixels (ombre du sujet, jupe 15 %) --");
  console.log("   ", JSON.stringify(p2));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  /* ── Verdicts ── */
  const common20 = Object.keys(p1.bare20).filter(k => p1.dome20[k]);
  const common26 = Object.keys(p1.bare20).filter(k => p1.bare26[k]);
  let softOk = common20.length > 0, alphaOk = false, kOk = common26.length > 0, minAlpha = 9;
  for (const k of common20) {
    if (p1.dome20[k][1] < p1.bare20[k][1] - 0.01) softOk = false;
    if (p1.dome20[k][0] <= p1.bare20[k][0] * 0.85) alphaOk = true;
  }
  for (const k of common26) if (p1.bare26[k][2] >= p1.bare20[k][2]) kOk = false;
  for (const k of Object.keys(p1.bare20)) minAlpha = Math.min(minAlpha, p1.bare20[k][0]);

  const ok =
    p0.domeSize === 0.60 && p0.bareSize === 0.15 &&
    p0.softDome >= 0.6 && p0.softBare <= 0.15 &&
    softOk && alphaOk && kOk && minAlpha >= 0.12 &&
    p2.bare && p2.dome &&
    sm(p2.dome.rgb) - sm(p2.bare.rgb) >= 6 &&
    pageErrors.length === 0;
  console.log("   common20 " + common20.length + " · softOk " + softOk + " · alphaOk " + alphaOk +
    " · kOk " + kOk + " · minAlpha " + minAlpha +
    " · Δsm pixels " + (p2.bare && p2.dome ? sm(p2.dome.rgb) - sm(p2.bare.rgb) : "?"));
  console.log(ok
    ? "== OK : ombres portées — diffusion amortie (θ it11), pied en hauteur = k réduit, sol plus clair au dôme"
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });