/* Vérification des catalogues (nuit 2026-12-20) :
   · comptes + ids uniques (lumières, modificateurs, caméras, optiques, profils)
   · cohérence photométrique des lumières au flux mesuré :
       E@1m calculé = watts·lmw / Ω(beam)  vs  lux constructeur
   · champs de forme (watts/lmw/beam/cct/size, sensor, mounts)
   · couverture montures : chaque caméra a-t-elle des optiques ?
   · marques codées en dur hors data.js (groupes palette)
   Usage : node tools/verify-catalogs.js   (depuis la racine ou tools/) */
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path");
const DIR = path.resolve(__dirname, "..");
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
const D = vm.runInContext("DATA", ctx);

const fails = [];
const counts = {
  lights: D.LIGHTS.length, mods: D.MODIFIERS.length, cams: D.CAMERAS.length,
  lenses: D.LENSES.length, pict: D.PICT_PROFILES.length,
};
console.log("COMPTES " + JSON.stringify(counts));

/* — ids uniques par catalogue — */
for (const [name, arr] of [
  ["LIGHTS", D.LIGHTS], ["MODIFIERS", D.MODIFIERS], ["CAMERAS", D.CAMERAS],
  ["LENSES", D.LENSES], ["PICT", D.PICT_PROFILES],
]) {
  const seen = new Set();
  for (const e of arr) {
    if (seen.has(e.id)) fails.push("id duplique " + name + " : " + e.id);
    seen.add(e.id);
  }
}

/* — lumières : forme + E@1m vs mesures constructeur — */
const D2R = Math.PI / 180;
const omega = b => 2 * Math.PI * (1 - Math.cos(b * D2R / 2));
const measured = {
  "amaran-ray-120c": 6850,   // Thomann : jusqu'à 6 850 lx @ 1 m (nu, 70°)
  "amaran-halo-300x": 16200, // datasheet : 16 200 lx @ 1 m (nu, 85°)
  "amaran-halo-100x": 4890,  // fiche : 4 890 lx @ 1 m sans attachment
};
for (const l of D.LIGHTS) {
  if (!(l.watts > 0 && l.lmw > 0 && l.beam > 0 && l.beam <= 180)) fails.push("champs " + l.id);
  if (!(l.cct[0] > 0 && l.cct[0] <= l.cct[1])) fails.push("cct " + l.id);
  if (!Array.isArray(l.size) || l.size.length !== 2 || !(l.size[0] > 0) || !(l.size[1] > 0)) fails.push("size " + l.id);
  if (measured[l.id]) {
    const e1 = l.watts * l.lmw / omega(l.beam);
    const dev = (e1 / measured[l.id] - 1) * 100;
    console.log("E@1m " + l.id + " : " + Math.round(e1) + " lx calcules vs " + measured[l.id] + " mesures (" + (dev >= 0 ? "+" : "") + dev.toFixed(1) + "%)");
    if (Math.abs(dev) > 5) fails.push("E@1m " + l.id + " ecart " + dev.toFixed(1) + "%");
  }
}

/* — caméras : forme + montures couvertes — */
const lensByMount = {};
for (const le of D.LENSES) (lensByMount[le.mount] = lensByMount[le.mount] || []).push(le.id);
for (const c of D.CAMERAS) {
  if (!Array.isArray(c.mounts) || !c.mounts.length) fails.push("mounts " + c.id);
  if (!(c.sensor[0] > 0 && c.sensor[1] > 0)) fails.push("sensor " + c.id);
  if (!(c.height > 0)) fails.push("height " + c.id);
  const n = (lensByMount[c.lensMount] || []).length;
  if (n === 0) console.log("MONTURE SANS OPTIQUE : " + c.lensMount + " (cam " + c.id + ")");
}
console.log("OPTIQUES par monture : " + Object.entries(lensByMount).map(([m, a]) => m + ":" + a.length).join("  "));

/* — optiques : forme — */
for (const le of D.LENSES) {
  if (!(le.mm > 0) || !(le.f > 0)) fails.push("mm/f " + le.id);
  if (le.mmMin && !(le.mmMin > 0 && le.mmMin <= le.mmMax && le.mm >= le.mmMin && le.mm <= le.mmMax)) fails.push("zoom " + le.id);
}

/* — marques éventuellement codées en dur hors data.js — */
for (const f of ["js/scene.js", "js/lighting.js", "js/render.js", "js/ui.js", "js/main.js"]) {
  const src = fs.readFileSync(path.join(DIR, f), "utf8");
  for (const b of ["Voigtlander", "Laowa", "Astera", "Dedolight", "SmallRig", "Tungstène"]) {
    if (src.includes(b)) console.log("MARQUE EN DUR ? " + b + " dans " + f);
  }
}

/* — profils : BRAND_PROFILE couvert (si exporté par DATA) — */
if (D.BRAND_PROFILE) {
  for (const c of D.CAMERAS) {
    if (!D.BRAND_PROFILE[c.brand] && c.brand !== "Générique") console.log("SANS PROFIL DÉFAUT : " + c.brand + " (cam " + c.id + ")");
  }
} else console.log("(BRAND_PROFILE non exporte — test profils ignore)");

if (fails.length) { console.log("ECHECS :\n" + fails.join("\n")); process.exit(1); }
console.log("OK — aucun echec");