/* Micro-sonde ND : DATA.ND (table + libellés) et exposureEV − nd IL.
   Usage : node tools/probe-it9nd.js (< 1 s) */
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path");
const ctx = vm.createContext({ Math, JSON, console, parseInt, parseFloat, String, Number, Array, Object, isNaN, isFinite });
for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"])
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), ctx, { filename: f });
const out = vm.runInContext(`(()=>{
  const s = Scene.demoScene();
  const cam = s.elements.find(e => e.kind === "camera");
  const rows = [];
  for (const nd of [0, 1, 3, 8]) { cam.nd = nd; rows.push({ nd: nd, ev: +Light.exposureEV(100, cam).toFixed(3) }); }
  const base = rows[0].ev;
  return JSON.stringify({
    ndCount: DATA.ND.length,
    labels: DATA.ND.map(n => n.label),
    camNd: cam.nd,
    rows: rows,
    deltas: rows.map(r => +(r.ev - base).toFixed(3))
  });
})()`, ctx);
console.log(JSON.stringify(JSON.parse(out), null, 1));