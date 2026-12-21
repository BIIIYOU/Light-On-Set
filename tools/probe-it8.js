/* Sonde it8 (node, sans navigateur) : photométrie Ω, rôles faceInfo
   sur la scène démo, hiérarchie des modificateurs, portée utile,
   flou de mise au point manuel, hauteurs de tête debout/assis.
   Usage : node tools/probe-it8.js  (depuis la racine du projet) */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const ctx = vm.createContext({});
for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
}

const out = vm.runInContext(`(() => {
  const rep = {};

  /* 1 — Photométrie Ω : LS 600d nu 100 % à 1 m, axe horizontal */
  const mk = (modelId, extra) => Object.assign({
    id: "t", kind: "light", modelId, power: 100, cct: 5600,
    modifier: "bare", gel: "none", silk: false,
    x: 0, y: 0, height: 2, rot: 0, tilt: 0, beamOverride: 0,
    on: true, r: [1, 1, 1], rgbMode: false,
  }, extra || {});
  const R600 = Light.resolve(mk("aputure-ls-600d"));
  rep.omega600d = R600.omega;                       // attendu 2,4555 (105°)
  rep.lumens600d = R600.lumens;                     // attendu 57 000
  rep.lux1m = Light.intensityAt(R600, 1, 0, 2);     // attendu ~23 200 (Aputure 22 150)

  /* 2 — Scène démo : rôles et pourcentages */
  const s = Scene.demoScene();
  const subj = s.elements.find(e => e.kind === "subject");
  const info = Light.faceInfo(s, subj);
  rep.expoRef = Light.EXPO_REF;
  rep.faces = info.contribs.map(c => ({
    nom: c.el.name, role: c.role, pct: +c.pct.toFixed(1),
    level: Math.round(c.level), cosI: c.cosI !== undefined ? +c.cosI.toFixed(3) : null,
    dist: +c.dist.toFixed(2),
  }));
  rep.ratio = info.ratio;
  rep.totalPct = +info.contribs.reduce((a, c) => a + Math.max(0, c.pct), 0).toFixed(1);
  /* EXPO_REF cible : key ≈ 63,7 % */
  if (info.key) rep.expoRefCible = Math.round(info.key.level / 0.637);
  /* H15 : le contre dépasse-t-il la key en pct ? */
  const contre = info.contribs.find(c => /Contre/.test(c.el.name));
  rep.h15 = contre && info.key ? {
    contrePct: +contre.pct.toFixed(1), keyPct: +info.key.pct.toFixed(1),
    contreGagne: contre.pct > info.key.pct,
    roleKey: info.key.role, nomKey: info.key.el.name,
  } : null;

  /* 3 — Portée utile (100 lx) : LS 600d nu 100 % et 85 % (démo) */
  rep.reach100 = +Light.reachOf(R600, 100).toFixed(2);
  if (info.key) rep.reachDemo = +Light.reachOf(info.key.R, 100).toFixed(2);

  /* 4 — Hiérarchie des modificateurs sur LS 600d (punch I₀ relatif au nu) */
  const hier = {};
  for (const m of DATA.MODIFIERS) {
    const R = Light.resolve(mk("aputure-ls-600d", { modifier: m.id }));
    hier[m.id] = +((R.lumens * R.gain / R.omega) / (R600.lumens * R600.gain / R600.omega)).toFixed(2);
  }
  rep.hierarchie = hier;

  /* 5 — Mise au point manuelle : flou du sujet si focus à 5 m */
  const cam = s.elements.find(e => e.kind === "camera");
  const dSubj = Math.hypot(subj.x - cam.x, subj.y - cam.y);
  rep.cam = { nom: cam.name, lens: cam.lens, dSubj: +dSubj.toFixed(2), camHeight: cam.camHeight, focus: cam.focus };
  rep.blurAuto = +Light.blurPxOf(cam, dSubj, dSubj, 600).toFixed(2);
  rep.blur5m = +Light.blurPxOf(cam, 5, dSubj, 600).toFixed(2);
  rep.blur1m = +Light.blurPxOf(cam, 1, dSubj, 600).toFixed(2);
  rep.focusDistAuto = +Light.focusDistOf(cam, s).toFixed(2);
  cam.focus = 5;
  rep.focusDistManuel = +Light.focusDistOf(cam, s).toFixed(2);

  /* 6 — Hauteurs de tête */
  rep.headDebout = +Light.headHeightOf(subj).toFixed(3);
  subj.pose = "assis";
  rep.headAssis = +Light.headHeightOf(subj).toFixed(3);
  const infoAssis = Light.faceInfo(s, subj);
  rep.keyAssis = infoAssis.key ? { nom: infoAssis.key.el.name, pct: +infoAssis.key.pct.toFixed(1) } : null;

  /* 7 — poolDist démo (bug faisceau) : key hauteur 2.35 tilt 19 */
  const keyEl = s.elements.find(e => e.kind === "light" && /Key/.test(e.name));
  const Rk = Light.resolve(keyEl);
  rep.keyGeom = { h: Rk.h, tilt: keyEl.tilt, poolDist: +Rk.poolDist.toFixed(2), spread: Rk.spread,
    pRad: +Math.max(0.35, Rk.poolDist * Math.tan(Rk.spreadR / 2)).toFixed(2) };
  keyEl.height = 4.5;
  const Rk2 = Light.resolve(keyEl);
  rep.keyGeomH45 = { poolDist: +Rk2.poolDist.toFixed(2),
    pRad: +Math.max(0.35, Rk2.poolDist * Math.tan(Rk2.spreadR / 2)).toFixed(2) };

  return JSON.stringify(rep, null, 1);
})()`, ctx);

console.log(out);