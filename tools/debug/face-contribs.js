/* Diagnostic « cercle visage » : reconstruit la scène démo dans un vm,
   appelle Light.faceInfo, prédit les centres/rayons/alphanums des dégradés
   additifs du mode visage (render.js L2120-2140) et les compare aux
   positions mesurées sur shot-visage-face.png (cx=173.5 cy=117.7 R=62.13). */
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path");
const root = path.join(__dirname, "..");
const ctx = vm.createContext({ console, JSON, Math });
for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
}
const res = vm.runInContext(`
  const s = Scene.demoScene();
  const subj = s.elements.find(e => e.kind === "subject");
  const info = Light.faceInfo(s, subj);
  const R = 218 * 0.285, cx = 347 / 2, cy = 218 * 0.54;
  const D2R = Math.PI / 180;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rows = info.contribs.map(c => {
    const el = c.el;
    const r = el.kind === "gear" ? { size: 0 } : Light.resolve(el);
    const soft = el.kind === "gear" ? 1.5 : (r.size * 0.9 + 0.55);
    const rad = R * clamp(soft, 0.6, 1.9);
    const pct = clamp(c.pct / 100, 0, 1.25);
    const a = clamp(pct * 0.62, 0, 0.8);
    const front = c.pct > 1.2;
    return {
      defId: el.defId, kind: el.kind, role: c.role,
      pct: +c.pct.toFixed(1),
      relDeg: +(c.relAngle / D2R).toFixed(1),
      elevDeg: +c.elev.toFixed(1),
      soft: +(c.soft || 0).toFixed(2), size: r.size,
      front: front,
      px: front ? +(cx - Math.sin(c.relAngle) * R * 0.72).toFixed(1) : null,
      py: front ? +(cy - Math.sin(clamp(c.elev, -60, 80) * D2R) * R * 0.55 - R * 0.08).toFixed(1) : null,
      rad: front ? +rad.toFixed(1) : null,
      alpha: front ? +a.toFixed(3) : null,
      color: c.color,
    };
  });
  JSON.stringify({
    nElem: s.elements.length,
    key: info.key && { defId: info.key.el.defId, pct: +info.key.pct.toFixed(1), role: info.key.role },
    fill: info.fill && { defId: info.fill.el.defId, pct: +info.fill.pct.toFixed(1) },
    ratio: info.ratio, shSoft: +info.shSoft.toFixed(2),
    R: +R.toFixed(2), cx, cy: +cy.toFixed(1),
    rows,
  }, null, 1);
`, ctx);
console.log(res);