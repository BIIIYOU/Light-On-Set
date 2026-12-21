/* Sonde node : bounceContribs pas à pas sur la scène par défaut + panneau test */
const fs = require("fs");
eval(fs.readFileSync("js/data.js", "utf8") + "\n;globalThis.DATA=DATA;");
eval(fs.readFileSync("js/lighting.js", "utf8") + "\n;globalThis.Light=Light;");

const D2R = Math.PI / 180;
const subj = { id: "s", kind: "subject", defId: "sub-solo", x: 4.1, y: 3.35, rot: -0.12, name: "Sujet", height: 1.72, shoulders: 0.46, headR: 0.105, skin: "#e9bd9d", shirt: "#4a6d8c", sex: "homme", glasses: false };
const key = DATA.makeElement("light", "aputure-ls-600d", 5.55, 1.45);
Object.assign(key, { rot: 2.22, height: 2.35, tilt: 19, power: 85, name: "Key — LS 600d", on: true });
const contre = DATA.makeElement("light", "aputure-amaran-300x", 1.9, 4.3);
Object.assign(contre, { rot: -0.41, height: 2.3, tilt: 30, power: 45, modifier: "grid30", on: true });
const gen = DATA.makeElement("gear", "reflector", 5.7, 4.9);
Object.assign(gen, { rot: -2.36, surface: "argent", name: "Réflecteur argent" });
const scene = { id: "t", name: "t", room: { w: 9, h: 6.5 }, settings: {}, elements: [subj, key, contre, gen] };

const R = Light.resolve(key);
console.log("resolve key:", JSON.stringify({ x: +R.x.toFixed(2), y: +R.y.toFixed(2), h: +R.h.toFixed(2), size: R.size }));
console.log("GEAR_H.flag:", Light.GEAR_H.flag, "FURN_H.plant:", Light.FURN_H.plant);

const report = tag => {
  const occ = Light.occluders(scene, { ignore: new Set([subj.id]) });
  console.log("\n== " + tag + " ==");
  console.log("occ:", occ.map(o => o.id.slice(0, 10) + "@" + o.cx.toFixed(1) + "," + o.cy.toFixed(1) + " top" + o.topH.toFixed(2) + " tr" + o.trans).join(" | "));
  const t = Light.transmission(scene, gen.x, gen.y, key.x, key.y, occ, 0.85, R.h);
  console.log("transmission gen→key (za 0,85 zb " + R.h + "):", t);
  /* sans test de hauteur */
  const t2 = Light.transmission(scene, gen.x, gen.y, key.x, key.y, occ);
  console.log("transmission gen→key (2D pur):", t2);
  const info = Light.faceInfo(scene, subj);
  for (const c of info.contribs) {
    console.log("contrib:", c.el.name, c.el.kind, "role", c.role, "pct", c.pct.toFixed(1), "trans", c.trans !== undefined ? c.trans : "-", "cosI", c.cosI !== undefined ? c.cosI.toFixed(2) : "-");
  }
};
report("scène de base");

/* Panneau test au milieu key↔sujet (comme cdp 7.5) */
const mid = { x: (subj.x + key.x) / 2, y: (subj.y + key.y) / 2 };
const p = DATA.makeElement("gear", "ref-nw-p1520", mid.x, mid.y);
p.rot = Math.atan2(subj.y - p.y, subj.x - p.x); p.name = "Panneau test";
scene.elements.push(p);
report("avec panneau");
console.log("\ntransmission gen→key AVEC panneau:", Light.transmission(scene, gen.x, gen.y, key.x, key.y, Light.occluders(scene, { ignore: new Set([subj.id]) }), 0.85, R.h));
/* Le segment gen→key passe-t-il par le panneau ? */
console.log("panneau:", p.x.toFixed(2), p.y.toFixed(2), "rot", p.rot.toFixed(2), "milieu gen-key:", mid.x.toFixed(2), mid.y.toFixed(2));