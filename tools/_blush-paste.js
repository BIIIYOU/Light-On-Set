/* _blush-paste.js — splice tools/_blush-entries.txt dans js/data.js (LIGHTS)
   Insertion juste avant le « ]; » qui ferme le bloc LIGHTS (après « Soleil »).
   Idempotent : marque « Redo Blushtools (P3) » détectée → ne refait rien. */
"use strict";
const fs = require("fs");
const path = require("path");
const DIR = path.resolve(__dirname, "..");
const dataPath = path.join(DIR, "js", "data.js");
let src = fs.readFileSync(dataPath, "utf8");
if (src.includes("Redo Blushtools (P3)")) { console.log("Déjà splicé — rien fait."); process.exit(0); }
const entries = fs.readFileSync(path.join(DIR, "tools", "_blush-entries.txt"), "utf8").trimEnd();
const nEnt = entries.split("\n").length;
const start = src.indexOf("const LIGHTS = [");
const end = src.indexOf("\n  ];", start);
if (start < 0 || end < 0) { console.error("ÉCHEC : bloc LIGHTS introuvable"); process.exit(1); }
const block = "\n  /* — Redo Blushtools (P3) : catalogue blush — " + nEnt +
  " lumières ajoutées (générateur tools/_blush2los.js, dédup 27) — */\n" + entries;
src = src.slice(0, end) + block + src.slice(end);
fs.writeFileSync(dataPath, src);
console.log("OK : " + nEnt + " entrées splicées avant la fin du bloc LIGHTS (offset " + end + ")");