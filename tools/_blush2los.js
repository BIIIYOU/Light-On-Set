/* _blush2los.js — générateur catalogue blush → LIGHTS LoS (redo Blushtools P3)
   Lit tools/_blush-catalog-readable.txt (222 : group|name|kind|spread|b$|cct|rgb)
   + les noms des 78 LIGHTS LoS (js/data.js), déduplique par nom normalisé, et
   émet les entrées manquantes au format LoS {id,brand,name,kind,watts,lmw,
   cct:[min,max],beam,size:[w,h],color?}. Watts : numéro du nom d'abord, puis
   classes (tubes par longueur, De Sisti/SoftLED/KNOWLED par famille, omni).
   Sortie : le rapport de doublons + les entrées JS (à coller dans data.js). */
"use strict";
const fs = require("fs");
const path = require("path");
const DIR = path.resolve(__dirname, "..");

/* ── Lecture du catalogue blush ── */
const blush = fs.readFileSync(path.join(DIR, "tools", "_blush-catalog-readable.txt"), "utf8")
  .split("\n").filter(l => l.trim()).map(l => {
    const [group, name, kind, spread, b, cct, rgb] = l.split("|").map(s => s.trim());
    return { group, name, kind, spread: spread ? +spread : 0, b: +b, cct: +cct, rgb: rgb === "rgb" };
  });

/* ── Lecture des noms LoS ── */
const dataSrc = fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8");
const block = dataSrc.match(/const LIGHTS = \[([\s\S]*?)\n  \];/)[1];
const losNames = [];
{ const re = /name:"([^"]+)"/g; let m; while ((m = re.exec(block))) losNames.push(m[1]); }
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/\(.*?\)/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
/* dédup par TOKENS + cœur numérique (pas de sous-chaîne : « storm 400x »
   contenait « m 40 » → faux doublon avec « M 40 (HMI) » ; « evoke 5000b »
   contenait « evoke 500 »). Suffixes de génération pro/ii retirés. */
const SUFFIX = new Set(["pro", "ii"]);
const toks = s => norm(s).split(" ").filter(t => t && !SUFFIX.has(t));
/* scinder les tokens alphanumériques : « m18 » → m+18, « 1200b » → 1200+b */
const runsOf = ts => ts.flatMap(t => t.match(/[a-z]+|\d+/g) || [t]);
/* cœur numérique : chaque token à chiffre → {n: partie chiffres, s: suffixe lettres}
   (« 1200b » → n 1200 s b ; « 600d » → n 600 s d) */
const partsOf = ts => ts.filter(t => /\d/.test(t))
  .map(t => { const m = t.match(/^(\d+)([a-z]*)$/); return m ? { n: m[1], s: m[2] } : { n: t, s: "" }; });
const losToks = losNames.map(toks);
const losRuns = losToks.map(runsOf);
/* mots génériques : un « shared » fait uniquement de ces mots ne suffit pas
   (« Helios Tube 2' » ≈ « Titan Tube 2 » via « tube » seul → faux doublon) */
const GENERIC = new Set(["tube", "panel", "fresnel", "led", "rgb", "hmi", "strip", "tapis",
  "poche", "eclair", "jr", "parallele", "nanopanel", "pinspot", "hard", "bi", "color", "soft", "compact", "sun"]);
const isDup = bt => {
  const bp = partsOf(bt), bn = bt.filter(t => !/\d/.test(t));
  const br = runsOf(bt);
  return losToks.some((lt, i) => {
    const lr = losRuns[i];
    /* sous-ensemble : brut, ou runs côté blush ⊆ runs LoS (« M18 » ⊆ « M 18 HMI »).
       Pas l'inverse : « D2 (éclair) » → runs {d,2} ⊂ {softled,2,d} → faux doublon. */
    const sub = lt.every(t => bt.includes(t)) || bt.every(t => lt.includes(t))
      || br.every(t => lr.includes(t));
    if (sub) return true;
    const lp = partsOf(lt), ln = lt.filter(t => !/\d/.test(t));
    if (bp.length !== lp.length || !bp.length) return false;
    if (bp.some((p, j) => p.n !== lp[j].n || (p.s && lp[j].s && p.s !== lp[j].s))) return false;
    const shared = bn.filter(t => ln.includes(t));
    return shared.some(t => !GENERIC.has(t)) || (!bn.length && !ln.length);  // « Evoke 1200B » ≈ « Evoke 1200 »
  });
};

/* ── Classification technique ── */
const HMI_RE = /^(arri )?(m ?\d|m8|arri\s?max|arrisen|d\d|vortex|joker)/i;
const TUNG_RE = /(plus|fresnel \d|t\d+ \d|t\d+$|tweenie|baby \d|junior|maxi-brute|source four)/i;
function techOf(b) {
  const n = b.name.toLowerCase();
  if (b.group === "ARRI" && /^m ?\d|^m8|^maxima|^arrimax|^arrisu|^d\d/.test(n)) return "hmi";
  if (/vortex|joker/.test(n)) return "hmi";
  if (b.group === "Mole-Richardson" || b.group === "ETC") return "tungsten";
  if (b.group === "ARRI" && /(plus|fresnel|^t\d)/.test(n)) return "tungsten";
  return "led";
}

/* ── Watts ── */
function wattsOf(b) {
  const n = b.name;
  const t = techOf(b);
  // 1) numéro explicite dans le nom
  let k = n.match(/\b(\d+(?:[.,]\d+)?)\s*[kK]\b/);                 // « 24K », « 4K »
  if (k && t !== "led") return Math.round(+k[1].replace(",", ".") * 1000);
  k = n.match(/\b(T\d+|M\d{1,2}|Junior|Baby)\b/i);
  // Storm Electro : CS15→1500, XT26→2600, XT52→5200 (numéro×100)
  const es = n.match(/Storm (?:CS|XT)\s?(\d+)/i);
  if (es) return +es[1] * 100;
  // ARRI sans numéro au format K : ARRIMAX 18/12→18000, ARRISUN 40/25→40000
  const am = n.match(/ARRIMAX\s+(\d+)/i); if (am) return +am[1] * 1000;
  const as = n.match(/ARRISUN\s+(\d+)/i); if (as) return +as[1] * 1000;
  // ARRI D-series HMI : D12→1200, D25→2500 (numéro×100, b$110 = grosse classe)
  const dd = n.match(/^D(\d+)\b/i); if (dd && b.group === "ARRI") return +dd[1] * 100;
  // ARRI Orbiter : b$38 spread 30 → compact (~80 W, ancrés LS 60d / F4.7), pas un 1200
  if (/orbiter/i.test(n)) return 80;
  if (t === "tungsten" || t === "hmi") {
    const t1 = n.match(/\bT(\d+)\b/i); if (t1) return +t1[1] * 1000;          // T12 → 12000
    const m1 = n.match(/\bM\s?(\d+)\b/i); if (m1) return +m1[1] * 1000;        // M40 → 40000
    if (/maxi-brute/i.test(n)) return 9000;
    if (/junior/i.test(n)) return 2000;
    if (/baby/i.test(n)) return 1000;
    if (/tweenie/i.test(n)) return 650;
    if (/source four/i.test(n)) return 750;
    const pl = n.match(/\b(\d{3,4})\s*Plus\b/i); if (pl) return +pl[1];
    const fr = n.match(/Fresnel\s+(\d{3})/i); if (fr) return +fr[1];
  }
  // 2) numéro « puissance » générique (LS 600, MG2400, Evoke 1200, Forza 720…)
  k = n.match(/\b(\d{2,4})\s?(?:[a-zA-Z]|$)/);
  if (k) {
    const v = +k[1];
    if (v >= 5 && v <= 30000) {
      // éliminer les faux positives (tailles : S60, 4ft, 2x1, 8x8, 20x20, PB6…)
      if (!/s\d|ft|\dx\d|pb\d|tp\d|f\d\.\d|lite \d/i.test(n)) return v;
    }
  }
  // 3) classes sans numéro
  if (b.kind === "tube") {
    const ft = n.match(/(\d+)\s?(?:ft|')/i); if (ft) return +ft[1] <= 2 ? 12 : 24;
    const pb = n.match(/PB(\d+)/i); if (pb) return +pb[1] * 4;                 // PB6→24, PB12→48
    const tp = n.match(/TP(\d+)/i); if (tp) return +tp[1] * 5;                 // TP2→10…
    const pt = n.match(/^PavoTube.*?(\d+)/i); if (pt) return +pt[1];           // 6C→6, 15C→15, 60XR→60
    const at = n.match(/^(?:PT|T)(\d+)/i); if (at && b.group === "amaran") return +at[1] * 15;  // T2c→30, PT4c→60
    return 20;
  }
  if (b.kind === "omni") {
    if (/candle/i.test(n)) return 5;
    if (/60w/i.test(n)) return 60;
    if (/china/i.test(n)) return 200;
    if (/lamp/i.test(n)) return 60;
    return 12;                                                                  // bulbs
  }
  if (b.kind === "panel") {
    // De Sisti SoftLED 1/2/4/8 (+ Lite, XL : XL = un cran au-dessus, b$16/23/33)
    const sl = n.match(/SoftLED\s+(\d+)/i);
    if (sl) return +sl[1] * 90 * (/XL/i.test(n) ? 1.5 : 1);                    // 1→90, 1XL→135, 2→180…
    // KNOWLED P/F/AM/TP/C series
    const kf = n.match(/^([A-Z]+)\s?(\d+)/); if (kf && b.group === "KNOWLED") {
      const v = +kf[2];
      if (/^P/.test(kf[1])) return v;            // P1200R → 1200
      if (/^F/.test(kf[1])) return v;            // F800R → 800
      if (/^AM/.test(kf[1])) return v;           // AM1600R → 1600
      if (/^C/.test(kf[1])) return Math.round(v * 1.6); // C5R → 8 (b$8 = mini classe)
    }
    // LiteGear LiteMat Spectrum 1/2/4/8
    const lm = n.match(/Spectrum\s+(\d+)/i); if (lm) return +lm[1] * 45;       // 1→45…8→360
    // Litepanels Gemini 2x1 / Astra 6X
    if (/gemini/i.test(n)) return 120;
    if (/astra/i.test(n)) return 150;
    // Creamsource Vortex 4/8/24
    const vx = n.match(/Vortex\s?(\d+)/i); if (vx) return +vx[1] * 100;        // 4→400…
    // SkyPanel S30/S60/S120/S360 — calé sur LoS (S30 200, S60 400, S360 1600)
    const sp = n.match(/S(\d+)/i);
    if (sp) { const s = +sp[1]; return s <= 30 ? 200 : s <= 60 ? 400 : s <= 120 ? 800 : 1600; }
    // INFINIMAT 8x8 / 20x20 (b$66/81 → gros mats)
    const im = n.match(/INFINIMAT\s+(\d+)/i); if (im) return +im[1] === 8 ? 800 : 2000;
    // Nanlite LitoLite 5C (b$8 = mini classe)
    if (/litolite/i.test(n)) return 8;
    // amaran P60c (numéro = watts)
    if (b.group === "amaran") { const pp = n.match(/^P(\d+)/i); if (pp) return +pp[1]; }
    // Nova II 2x1 / 1x1
    if (/2x1/i.test(n)) return 600;
    if (/1x1/i.test(n)) return 300;
    if (/9°/i.test(n)) return 600;
    // Kino Flo 4Bank / Diva / Celeb / FreeStyle
    if (/4bank/i.test(n)) return /2ft/i.test(n) ? 60 : 120;
    if (/diva/i.test(n)) return 120;
    if (/celeb/i.test(n)) return 130;
    if (/freestyle/i.test(n)) return 100;
    // F22c / F21c (amaran tapis)
    const f2 = n.match(/F(\d+)/i); if (f2) return +f2[1] * 10;                 // F22→220
    return 100;
  }
  // spot sans numéro (De Sisti F…, KNOWLED M…)
  if (b.kind === "spot") {
    // KNOWLED M-series (numéros collés : mg1200bi, m1000r, ms60bi)
    if (b.group === "KNOWLED") {
      const kg = n.match(/^MG(\d+)K/i); if (kg) return +kg[1] * 1000;          // MG4K→4000, MG6K→6000
      const km = n.match(/^M(?:S|G)?(\d+)/i); if (km) return +km[1];           // MG1200→1200, M1000R→1000, MS60→60
    }
    const df = n.match(/^F(\d+\.?\d*)/i); if (df && b.group === "De Sisti") {
      const v = +df[1];
      let w = Math.round(30 + v * 55);           // F4.7→~290, F6→~360, F10→~580, F20→~1130
      if (/HP/.test(n) && !/SHP/.test(n)) w = Math.round(w * 1.4);   // HP = high power (b$88-93)
      if (/SHP/.test(n)) w = Math.round(w * 1.6);                     // SHP = spread large + power
      if (/Lite/.test(n)) w = Math.round(w * 0.5);                    // Lite = version légère (b$33 vs 54)
      return w;
    }
    if (/orbiter/i.test(n)) return 1200;
    if (/^l\d+-c/i.test(n)) return +n.match(/L(\d+)/)[1] * 10;  // L7-C→70, L10-C→100
    return 300;
  }
  return 100;
}

/* ── lmW par technique/kind ── */
function lmwOf(b) {
  const t = techOf(b);
  if (t === "hmi") return 90;
  if (t === "tungsten") return 17;
  if (b.kind === "tube") return 80;
  if (b.kind === "panel") return 82;
  if (b.kind === "omni") return 80;
  return 90;                                        // fresnel/spot LED
}

/* ── beam ── */
function beamOf(b) {
  if (b.spread > 0) return b.spread;
  if (b.kind === "tube") return 160;
  if (b.kind === "omni") return 170;
  if (b.kind === "panel") return 110;
  return 45;
}

/* ── cct ── */
function cctOf(b) {
  if (b.rgb) return [2700, 7500];
  const c = b.cct;
  return [c, c];
}

/* ── size [w,h] ── */
function sizeOf(b) {
  const w = wattsOf(b);
  if (b.kind === "tube") {
    const ft = b.name.match(/(\d+)\s?(?:ft|')/i);
    const len = ft ? (+ft[1] <= 2 ? 0.60 : 1.20) : (b.kind === "tube" ? 0.90 : 0.90);
    return [len, 0.05];
  }
  if (b.kind === "omni") return [0.12, 0.12];
  if (b.kind === "panel") {
    if (/2x1/i.test(b.name)) return [0.62, 0.32];
    if (/1x1/i.test(b.name)) return [0.32, 0.32];
    if (/8x8|20x20/i.test(b.name)) return [0.90, 0.90];
    if (/S360|Vortex24|AM1600/i.test(b.name)) return [1.15, 0.92];
    if (/S120|Vortex8|SoftLED 8|Spectrum 8/i.test(b.name)) return [0.90, 0.62];
    if (/S60|Vortex4|SoftLED 4|Spectrum 4/i.test(b.name)) return [0.62, 0.52];
    if (/S30|SoftLED 2|Spectrum 2/i.test(b.name)) return [0.44, 0.36];
    return [0.40, 0.40];
  }
  // fresnel/spot
  if (w <= 100) return [0.12, 0.12];
  if (w <= 300) return [0.16, 0.16];
  if (w <= 600) return [0.20, 0.20];
  if (w <= 1200) return [0.24, 0.24];
  if (w <= 2500) return [0.28, 0.28];
  if (w <= 5000) return [0.34, 0.34];
  return [0.40, 0.40];
}

/* ── id ── */
function idOf(b) {
  const br = b.group.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const nm = b.name.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return br + "-" + nm;
}

/* ── Génération ── */
const dups = [], news = [], seenIds = new Set();
for (const b of blush) {
  if (isDup(toks(b.name))) { dups.push(b.group + " " + b.name); continue; }
  let id = idOf(b);
  while (seenIds.has(id)) id += "-2";
  seenIds.add(id);
  const kind = b.kind === "spot" ? "fresnel" : b.kind === "omni" ? "fresnel" : b.kind;
  const beam = beamOf(b);
  const [cmin, cmax] = cctOf(b);
  const [sw, sh] = sizeOf(b);
  const color = b.rgb ? ", color:true" : "";
  news.push({ b, id, kind, watts: wattsOf(b), lmw: lmwOf(b), beam, cct: [cmin, cmax], size: [sw, sh], color: b.rgb });
}

/* ── Rapport ── */
console.log("=== DOUBLONS (" + dups.length + ") — déjà dans LoS ===");
for (const d of dups) console.log("  · " + d);
console.log("\n=== NOUVEAUX (" + news.length + ") ===");
const byGroup = new Map();
for (const e of news) { if (!byGroup.has(e.b.group)) byGroup.set(e.b.group, []); byGroup.get(e.b.group).push(e); }
for (const [g, arr] of byGroup) {
  console.log("— " + g + " (" + arr.length + ") —");
  for (const e of arr) console.log("   " + e.id.padEnd(34) + e.kind.padEnd(8) + String(e.watts).padStart(6) + "W lmw" + e.lmw + " beam" + String(e.beam).padStart(4) + " " + e.cct.join("-") + (e.color ? " RGB" : "") + "  [" + e.b.name + "]");
}

/* ── Entrées JS (colllables) ── */
const entriesJS = news.map(e =>
  '    { id:"' + e.id + '",' +
  ' brand:"' + e.b.group + '",' +
  ' name:"' + e.b.name + '",' +
  ' kind:"' + e.kind + '",' +
  ' watts:' + String(e.watts).padEnd(5) + ',' +
  ' lmw:' + e.lmw + ',' +
  ' cct:[' + e.cct[0] + "," + e.cct[1] + "]," +
  ' beam:' + String(e.beam).padEnd(4) + ',' +
  ' size:[' + e.size[0] + "," + e.size[1] + "]" +
  (e.color ? ", color:true" : "") + " },");
fs.writeFileSync(path.join(DIR, "tools", "_blush-entries.txt"), entriesJS.join("\n") + "\n");
console.log("\n=== ENTRÉES JS (" + entriesJS.length + ", aussi dans tools/_blush-entries.txt) ===");
for (const line of entriesJS) console.log(line);