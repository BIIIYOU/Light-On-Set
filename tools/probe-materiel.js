/* probe-materiel.js — checklist « Matériel à prendre / à ramener » (2026-12-20)
   Phase 1 (node/vm) : sanitize du champ packed (absent/garbage/tableau → {},
   valeurs non numériques retirées, 1 conservé), newScene().packed {}.
   Phase 2 (CDP)     : scène contrôlée (4 lumières dont 1 sur batterie gm-288,
   6 matériels dont 3 supports + 1 sac, table, 2 caméras dont 1 avec ND et
   accessoires, sujet, S.cables vidé — les câbles de démo R19 pointeraien
   des éléments remplacés → « Not in use » fantômes) → modale : 10 sections,
   20 lignes cochables, 2 ⚠ (lest + R19 « 3 lumières secteur sans câble »),
   progression « 0 / 20 », Imprimer / Tout décocher.
   Phase 3 (CDP)     : cases — cocher 2 lignes (classe mat-on, S.packed,
   progression), décocher 1, persistance localStorage, fermeture/réouverture
   de la modale (état conservé).
   Phase 4 (CDP)     : Tout décocher (reset), puis impression #matPrint
   (window.print mocké) : ☐/☑, sections, avertissement.
   Phase 5 (CDP)     : bilan réouvert sur la même scène — battGroupsOf
   extrait ne change rien (totS 1110, totV 50, batts gm-288 50 W / 5,18 h / 2).
   Phase 6 (CDP)     : ?materiel=1 → modale ouverte au chargement.
   Erreurs page : Log.enable (level error).
   Port 9378, profil .chrome-probemateriel. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9378;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probemateriel");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 1 : sanitize packed côté node ── */
function phase1() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "scene.js"), "utf8"), ctx);
  const SC = vm.runInContext("Scene", ctx);

  const sc1 = SC.sanitize({ elements: [] });
  const sc2 = SC.sanitize({ elements: [], packed: { "a§b": 1, "c§d": "x", e: 5, f: null } });
  const sc3 = SC.sanitize({ elements: [], packed: ["a"] });
  const sc4 = SC.sanitize({ elements: [], packed: 42 });
  const ns = SC.newScene("t");
  const ok = JSON.stringify(sc1.packed) === "{}"
    && JSON.stringify(sc2.packed) === JSON.stringify({ "a§b": 1, e: 1 })
    && JSON.stringify(sc3.packed) === "{}"
    && JSON.stringify(sc4.packed) === "{}"
    && JSON.stringify(ns.packed) === "{}";
  console.log("-- Phase 1 : sanitize packed --");
  console.log("   absent/garbage/tableau → {} :", sc1.packed, sc3.packed, sc4.packed);
  console.log("   valeurs mixtes →", JSON.stringify(sc2.packed), "· newScene :", JSON.stringify(ns.packed));
  console.log("  ", ok ? "ok" : "KO");
  return { ok };
}

async function main() {
  const p1 = phase1();

  const ch = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + PROFILE,
    "--window-size=1680,1000",
    "--allow-file-access-from-files",
    URL,
  ], { stdio: "ignore" });

  let ws = null, idc = 0;
  const pending = new Map();
  const pageErrors = [];
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(300);
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      const list = await res.json();
      const page = list.find(t => t.type === "page" && t.webSocketDebuggerUrl && (t.url || "").indexOf("index.html") >= 0);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        ws.addEventListener("message", ev => {
          const m = JSON.parse(ev.data);
          if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
          if (m.method === "Log.entryAdded" && m.params.entry.level === "error") {
            pageErrors.push(m.params.entry.text.slice(0, 160));
          }
        });
        await new Promise(r => ws.addEventListener("open", r));
      }
    } catch (e) { /* pas encore prêt */ }
  }
  if (!ws) { console.log("RAW: CHROME-INTROUVABLE"); ch.kill(); process.exit(1); }

  const send = (method, params) => new Promise(res => {
    const id = ++idc;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
  async function evalJs(expr) {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    const m = r.result;
    if (m.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(m.exceptionDetails).slice(0, 700);
    return m.result ? m.result.value : JSON.stringify(m).slice(0, 300);
  }
  const parseOr = raw => {
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) { console.log("  RAW: " + String(raw).slice(0, 500)); ch.kill(); process.exit(1); }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  /* ── Phase 2 : scène contrôlée + ouverture de la modale ── */
  const out2 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const mkL = (defId, x, y, power, props) => {
      const el = DATA.makeElement("light", defId, x, y);
      el.power = power;
      Object.assign(el, props || {});
      return el;
    };
    const subj = DATA.makeElement("subject", "sub-solo", 4.1, 3.35);
    const cam1 = DATA.makeElement("camera", "alexa-35", 6.55, 3.05);
    cam1.label = "Cam 1"; cam1.lensName = "50 mm f/1.4";
    cam1.acc = ["cfx-b-160", "tripod-video", "batt-fz100"];
    const cam2 = DATA.makeElement("camera", "sony-fx3", 4.55, 5.35);
    cam2.label = "Cam 2"; cam2.lensName = "85 mm f/1.3"; cam2.nd = 2.31;
    cam2.acc = ["sd-v90-256", "batt-npf"];
    S.elements = [
      mkL("aputure-ls-600d", 3, 2, 100),
      mkL("aputure-ls-600d", 4, 2.6, 80, { modifier: "octa-dome-60" }),
      mkL("aputure-amaran-100x", 5, 2, 50, { pwrMode: "batterie", battId: "gm-288" }),
      mkL("nanlite-pavotube-30c", 6, 2, 100, { pwrMode: "secteur" }),
      DATA.makeElement("gear", "c-stand", 2, 4),
      DATA.makeElement("gear", "c-stand", 2.6, 4),
      DATA.makeElement("gear", "boom", 3.2, 4),
      DATA.makeElement("gear", "sandbag", 3.8, 4),
      DATA.makeElement("gear", "reflector", 7, 4),
      DATA.makeElement("gear", "nappe-cables", 5.3, 3.2),
      DATA.makeElement("furniture", "table", 4.3, 4.5),
      subj, cam1, cam2,
    ];
    /* R19 : les câbles de la scène démo survivraient à S.elements (éléments
       remplacés) → 2 « câbles non branchés » fantômes au bilan. On repart
       de zéro : les 3 lumières secteur sont « sans câble » (1 ⚠ Rallonges). */
    S.cables = [];
    S.packed = {};
    UI.requestRender(); await new Promise(r => setTimeout(r, 200));
    document.getElementById("btnMateriel").click();
    await new Promise(r => setTimeout(r, 150));
    const lines = [...document.querySelectorAll("#matBody .mat-line")];
    return JSON.stringify({
      mat: window.__mat || null,
      visible: !document.getElementById("modalRoot").classList.contains("hidden"),
      secs: [...document.querySelectorAll("#matBody .bil-sec")].map(e => e.textContent),
      nLines: lines.length,
      warns: [...document.querySelectorAll("#matBody .bil-warn")].map(e => e.textContent.trim()),
      prog: (document.getElementById("matProg") || { textContent: "" }).textContent,
      hasPrint: !!document.getElementById("btnMatPrint"),
      hasReset: !!document.getElementById("btnMatReset"),
      keys: lines.map(l => l.dataset.k),
      firstTxt: lines.length ? lines[0].querySelector(".mat-txt").textContent : "",
      camRows: lines.filter(l => l.dataset.k.indexOf("cam§") === 0)
        .map(l => l.querySelector(".mat-txt").textContent + " | " + (l.querySelector(".mat-note") || { textContent: "" }).textContent),
      battRow: (lines.find(l => l.dataset.k === "batt§gm-288") || { querySelector: () => ({ textContent: "" }) }).querySelector(".mat-txt").textContent,
      battNote: ((lines.find(l => l.dataset.k === "batt§gm-288") || { querySelector: () => ({ textContent: "" }) }).querySelector(".mat-note") || { textContent: "" }).textContent,
    });
  })()`));

  const EXP_SECS = ["Lumières", "Modification", "Supports", "Matériel plateau", "Rallonges", "Batteries",
    "Caméras", "Objectifs", "Accessoires caméra", "Mobilier"];
  const EXP_KEYS = [
    "lum§Aputure LS 600d", "lum§Aputure Amaran 100x", "lum§Nanlite PavoTube II 30c",
    "mod§Octa Dome 60", "sup§C-stand", "sup§Micro-panicaut", "sup§Sac de lest",
    "mat§Nappe de câbles", "mat§Réflecteur Ø1,1", "batt§gm-288",
    "obj§50 mm f/1.4", "obj§85 mm f/1.3",
    "acc§cfx-b-160", "acc§tripod-video", "acc§batt-fz100", "acc§sd-v90-256", "acc§batt-npf",
    "furn§Table",
  ];
  console.log("-- Phase 2 : modale matériel --");
  console.log("   __mat   :", JSON.stringify(out2.mat));
  console.log("   visible :", out2.visible, "· lignes :", out2.nLines, "· warns :", out2.warns.length, "· prog :", out2.prog);
  console.log("   secs    :", out2.secs.join(" | "));
  console.log("   warn    :", (out2.warns[0] || "").trim());
  console.log("   1re     :", out2.firstTxt);
  console.log("   caméras :", out2.camRows.join("  ///  "));
  console.log("   batt    :", out2.battRow, "|", out2.battNote);
  const camKeysOk = out2.keys.filter(k => k.indexOf("cam§") === 0).length === 2;
  const keysOk = EXP_KEYS.every(k => out2.keys.indexOf(k) >= 0) && camKeysOk
    && out2.keys.length === 20 && out2.keys.filter(k => k.indexOf("cam§") === 0).length === 2;

  /* fermeture */
  await evalJs(`document.querySelector("#modalMateriel .modal-close").click()`);
  await sleep(120);

  /* ── Phase 3 : cases cochées + persistance ── */
  const out3 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const toggle = k => {
      const line = document.querySelector('#matBody .mat-line[data-k="' + k + '"]');
      const cb = line.querySelector("input");
      cb.checked = !cb.checked;
      cb.dispatchEvent(new Event("change", { bubbles: true }));
    };
    document.getElementById("btnMateriel").click();
    await new Promise(r => setTimeout(r, 120));
    toggle("lum§Aputure LS 600d");
    toggle("batt§gm-288");
    const l1 = document.querySelector('#matBody .mat-line[data-k="lum§Aputure LS 600d"]');
    const snapA = {
      packed: JSON.parse(JSON.stringify(S.packed)),
      on: l1.classList.contains("mat-on"),
      prog: document.getElementById("matProg").textContent,
    };
    toggle("lum§Aputure LS 600d");
    const snapB = {
      packed: JSON.parse(JSON.stringify(S.packed)),
      prog: document.getElementById("matProg").textContent,
    };
    const ls = JSON.parse(localStorage.getItem("lumaplans:v1"));
    const stored = ls.scenes[ls.current] && ls.scenes[ls.current].packed;
    document.querySelector("#modalMateriel .modal-close").click();
    await new Promise(r => setTimeout(r, 120));
    document.getElementById("btnMateriel").click();
    await new Promise(r => setTimeout(r, 120));
    const l1b = document.querySelector('#matBody .mat-line[data-k="lum§Aputure LS 600d"]');
    const lb = document.querySelector('#matBody .mat-line[data-k="batt§gm-288"]');
    const snapC = {
      on: l1b.classList.contains("mat-on"),
      checked: l1b.querySelector("input").checked,
      battOn: lb.classList.contains("mat-on"),
      prog: document.getElementById("matProg").textContent,
    };
    return JSON.stringify({ snapA, snapB, stored, snapC });
  })()`));

  console.log("-- Phase 3 : cases --");
  console.log("   après 2 :", JSON.stringify(out3.snapA));
  console.log("   après 1 :", JSON.stringify(out3.snapB));
  console.log("   localStorage :", JSON.stringify(out3.stored));
  console.log("   réouverte :", JSON.stringify(out3.snapC));

  /* ── Phase 4 : reset + impression ── */
  const out4 = parseOr(await evalJs(`(async () => {
    window.__printCalled = 0;
    window.print = () => { window.__printCalled++; };
    document.getElementById("btnMatReset").click();
    await new Promise(r => setTimeout(r, 120));
    const progReset = document.getElementById("matProg").textContent;
    const anyOn = [...document.querySelectorAll("#matBody .mat-line")].some(l => l.classList.contains("mat-on"));
    const line = document.querySelector('#matBody .mat-line[data-k="lum§Aputure LS 600d"]');
    const cb = line.querySelector("input");
    cb.checked = true;
    cb.dispatchEvent(new Event("change", { bubbles: true }));
    document.getElementById("btnMatPrint").click();
    await new Promise(r => setTimeout(r, 150));
    const div = document.getElementById("matPrint");
    const txt = div ? div.textContent.replace(/\\s+/g, " ") : "";
    const nChecked = (txt.match(/☑/g) || []).length;
    const nUnchecked = (txt.match(/☐/g) || []).length;
    return JSON.stringify({
      progReset, anyOn,
      printCalled: window.__printCalled,
      hasDiv: !!div,
      hasTitle: txt.indexOf("Matériel —") >= 0,
      hasWarn: txt.indexOf("2 pieds sans sac de lest") >= 0,
      hasSecs: ["Lumières", "Modification", "Supports", "Matériel plateau", "Batteries", "Caméras",
        "Objectifs", "Accessoires caméra", "Mobilier"].every(s => txt.indexOf(s) >= 0),
      nChecked, nUnchecked,
      hasNote: txt.indexOf("≈ 5,2 h · 2 pour 8 h · 4,4 kg") >= 0,
    });
  })()`));

  console.log("-- Phase 4 : reset + impression --");
  console.log("  ", JSON.stringify(out4));

  /* ── Phase 5 : bilan réouvert (battGroupsOf extrait) ── */
  const out5 = parseOr(await evalJs(`(async () => {
    document.getElementById("btnBilan").click();
    await new Promise(r => setTimeout(r, 150));
    const b = window.__bilan;
    document.querySelector("#modalBilan .modal-close").click();
    return JSON.stringify({ n: b.n, nOn: b.nOn, totS: b.totS, totV: b.totV, totP: b.totP, totB: b.totB,
                             tot: b.tot, amps: b.amps, vmH: b.vmH, vmDay: b.vmDay, batts: b.batts });
  })()`));
  /* Audit (l) : vmH/vmDay utilisent désormais les Wh réels de la
     batterie affectée (gm-288) au lieu de la constante 98 Wh —
     288 × 0.9 ÷ 50 = 5.18 ; ceil(50 × 8 ÷ 259.2) = 2 */
  const EXP5 = { n: 4, nOn: 4, totS: 1110, totV: 50, totP: 0, totB: 0, tot: 1160,
                 amps: 4.83, vmH: 5.18, vmDay: 2,
                 batts: [{ id: "gm-288", name: "Gold-mount 288 Wh", wh: 288, kg: 2.2, w: 50, n: 1, h: 5.18, day: 2 }] };
  console.log("-- Phase 5 : bilan après extraction battGroupsOf --");
  console.log("  ", JSON.stringify(out5));
  const bilanOk = JSON.stringify(out5) === JSON.stringify(EXP5);

  /* ── Phase 6 : ?materiel=1 ── */
  await send("Page.navigate", { url: URL + "?materiel=1" });
  await sleep(3400);
  const out6 = parseOr(await evalJs(`(async () => {
    await new Promise(r => setTimeout(r, 300));
    return JSON.stringify({
      visible: !document.getElementById("modalRoot").classList.contains("hidden"),
      mat: window.__mat || null,
      nLines: document.querySelectorAll("#matBody .mat-line").length,
    });
  })()`));
  console.log("-- Phase 6 : ?materiel=1 --");
  console.log("  ", JSON.stringify(out6));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const p2Ok = out2.visible === true && out2.nLines === 20
    && JSON.stringify(out2.secs) === JSON.stringify(EXP_SECS)
    && out2.mat && out2.mat.nLines === 20 && out2.mat.nChecked === 0 && out2.mat.nWarn === 2
    && keysOk && out2.prog === "0 / 20 lignes cochées"
    && out2.hasPrint && out2.hasReset
    && out2.firstTxt === "2× Aputure LS 600d"
    && /2 pieds sans sac de lest/.test(out2.warns[0] || "")
    && /3 lumières secteur sans câble/.test(out2.warns[1] || "")
    && JSON.stringify(out2.camRows) === JSON.stringify(["Cam 1 · ARRI Alexa 35 | ", "Cam 2 · Sony FX3 | ND 2,31 IL"])
    && out2.battRow === "Gold-mount 288 Wh" && out2.battNote === "≈ 5,2 h · 2 pour 8 h · 4,4 kg";
  const p3Ok = out3.snapA.packed["lum§Aputure LS 600d"] === 1 && out3.snapA.packed["batt§gm-288"] === 1
    && out3.snapA.on === true && out3.snapA.prog === "2 / 20 lignes cochées"
    && out3.snapB.packed["lum§Aputure LS 600d"] === undefined && out3.snapB.prog === "1 / 20 lignes cochées"
    && out3.stored && out3.stored["batt§gm-288"] === 1
    && out3.snapC.on === false && out3.snapC.checked === false && out3.snapC.battOn === true
    && out3.snapC.prog === "1 / 20 lignes cochées";
  const p4Ok = out4.progReset === "0 / 20 lignes cochées" && out4.anyOn === false
    && out4.printCalled === 1 && out4.hasDiv && out4.hasTitle && out4.hasWarn && out4.hasSecs
    && out4.hasNote
    && out4.nChecked === 1 && out4.nUnchecked === 19;
  const p6Ok = out6.visible === true && out6.nLines === 20 && out6.mat && out6.mat.nLines === 20;

  const ok = p1.ok && p2Ok && p3Ok && p4Ok && bilanOk && p6Ok && pageErrors.length === 0;
  console.log(ok ? "== OK : checklist matériel conforme" : "== ÉCHEC"
    + (!p2Ok ? " [p2]" : "") + (!p3Ok ? " [p3]" : "") + (!p4Ok ? " [p4]" : "")
    + (!bilanOk ? " [bilan]" : "") + (!p6Ok ? " [p6]" : ""));
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });