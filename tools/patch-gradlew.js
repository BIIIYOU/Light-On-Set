/* patch-gradlew.js — correctif Windows Bubblewrap (2026-12-20)
   core GradleWrapper.js appelle « gradlew.bat » nu : sous cmd.exe lancé par
   execFile (node, shell:true, cwd), le nom nu n'est PAS résolu dans le cwd
   (« n'est pas reconnu »), alors que la forme préfixée « dot-backslash »
   l'est (vérifié node execFile + cmd + PowerShell). On préfixe le chemin
   dans la branche win32.
   Fichier patché (npm global — à refaire si @bubblewrap/cli est réinstallé) :
   %APPDATA%/npm/node_modules/@bubblewrap/cli/node_modules/@bubblewrap/core
   /dist/lib/GradleWrapper.js
   ASTUCE : aucun backslash littéral dans ce script (l'encodage JSON des
   outils en mange un niveau) — les caractères fabriqués via
   String.fromCharCode(92 = backslash, 10 = saut de ligne).
   Usage : node tools/patch-gradlew.js */
"use strict";
const fs = require("fs");
const B = String.fromCharCode(92);   // backslash
const NL = String.fromCharCode(10);  // newline
const p = "C:/Users/cecil/AppData/Roaming/npm/node_modules/@bubblewrap/cli/node_modules/@bubblewrap/core/dist/lib/GradleWrapper.js";
let s = fs.readFileSync(p, "utf8");
const b = s;
/* motif présent (1 backslash) → motif voulu (2 backslashes dans le fichier) */
const from = "'." + B + "gradlew.bat'";
const to = "'." + B + B + "gradlew.bat'";
if (s.includes(from)) s = s.split(from).join(to);
if (s !== b) fs.writeFileSync(p, s);
console.log(s === b ? "NO-CHANGE (déjà bon ou motif absent)" : "PATCHED");
for (const l of s.split(NL)) if (l.indexOf("gradleCmd") >= 0) console.log("  " + l.trim());
const m = s.match(/gradleCmd = '(.*)';/);
if (m) console.log("  évalue à :", eval("'" + m[1] + "'"));