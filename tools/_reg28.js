/* _reg28.js — régression complète avant commit (nom d'historique conservé).
   R21 : 38 sondes — + probe-r21 (câbles Blushtools : cœur pointillé
   [6,5] + halo [14,52], teintes ambre/jade aux sommets, offsets animés
   « courant » ~30 i/s, aimant cabpt/cabdraw sur la face du mur, extrémité
   ancrée, anneau mag, 0 exception).
   R20 : 37 sondes — + probe-r20 (correctifs R20 + faisceaux Blushtools :
   palette Sujets 1, prise sans ligne sujet, chaîne élec feed/assign,
   inspecteur ⚡ Alimentation, câble tracé à la main, bouche peinte,
   nappe de mur ×2, drapeau coupe, soie transmet ×1,8, renvois réflecteur,
   checks C1-C11 avec exit 0/1).
   R19 : 36 sondes — + probe-r19 (câbles tracés à la main : circuits/
   cordPlan, mode câble + drag synthétique, pixels or/jade, sélection,
   poignée Edit Cable Path, Delete, Escape).
   R18 : 35 sondes — + probe-r18 (sections repliables, 6 presets sujets +
   dédup des noms, row « Intégration » visage 3 modes, sync Gist mockée :
   création, poussée de toutes les scènes, tirée LWW, tombstone).
   R16 : 33 sondes — + probe-r16 (objets portés ancrés sur la main : poignets
   handL/handR de draw3d sur la maille rendue aux 6 poses, dx conformes
   handOf·s·scaleX, alpha ancre > 8, étendue maille).
   R15 : 32 sondes — + probe-r15 (postures maille : bounds/anchors par pose,
   drawTop/draw3d offscreen, écart overlay/mesh calage camH′, miroir rotY).
   R14 : 31 sondes — + probe-r14 (maille Meshy : chargement, ancrages 3D/assis,
   drawTop plan, visualisateur) ; probe-3d réancré maille (M + scalePose).
   R13d : 30 sondes — + probe-3d (réancré mannequin) et + probe-r13
   (invariants mannequin offscreen). Même format que les runs précédents
   (b90vv3r5t : « probe-x (exit N) :: dernière ligne »).
   Usage : node tools/_reg28.js */
"use strict";
const { spawnSync } = require("child_process");
const path = require("path");
const DIR = path.resolve(__dirname, "..");
const LIST = [
  "faisceau", "faisceau2", "outlets", "catalogue", "p4a", "p4b", "p4c", "p4d",
  "alim", "materiel", "gear", "beam", "ombres", "soleil2", "exposition",
  "pratiques", "r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8", "r9", "r10",
  "r11", "r12", "3d", "r13", "r14", "r15", "r16", "r17", "r18", "r19", "r20",
  "r21",
];
let pass = 0, fail = 0;
const ko = [];
for (const p of LIST) {
  const r = spawnSync("node", [path.join(DIR, "tools", "probe-" + p + ".js")],
    { encoding: "utf8", timeout: 180000 });
  const out = ((r.stdout || "") + (r.stderr || "")).trim().split(/\r?\n/).filter(Boolean);
  const last = out.length ? out[out.length - 1] : "(pas de sortie)";
  const code = r.status === null ? -1 : r.status;
  console.log("probe-" + p + " (exit " + code + ") :: " + last);
  if (code === 0) pass++; else { fail++; ko.push(p); }
}
console.log("\nRÉGRESSION " + LIST.length + " : " + pass + "/" + (pass + fail)
  + (fail ? "  — KO : " + ko.join(", ") : "  ✓"));
process.exit(fail ? 1 : 0);