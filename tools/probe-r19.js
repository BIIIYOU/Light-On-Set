/* probe-r19.js — entrée régression R19 : wrapper vers _r19-probe.js
   (câbles tracés à la main — chantier A : circuits/cordPlan, mode câble +
   drag synthétique, pixels or/jade, sélection, poignée, Delete, Escape).
   Port 9425, profil .chrome-r19cable, ~40 s. Usage : node tools/probe-r19.js */
"use strict";
const { spawnSync } = require("child_process");
const path = require("path");
const r = spawnSync(process.execPath, [path.join(__dirname, "_r19-probe.js")], { stdio: "inherit" });
process.exit(r.status === null ? 1 : r.status);