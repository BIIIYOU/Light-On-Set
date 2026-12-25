/* probe-alim.js — alimentation batterie/secteur + catalogue BATTERIES (2026-12-20)
   Phase 1 (node/vm) : catalogue BATTERIES (6 modèles, champs wh/kg), matrice
   pwrEffOf/battOf (S/V/P × auto/secteur/batterie), makeElement (pwrMode/battId
   par défaut), sanitize (pwrMode garbage → auto, battId inconnu → "").
   Phase 2 (CDP)     : scène contrôlée (6 lumières : S auto, V auto, 2× S→batterie
   gm-288, P→secteur, V→batterie vm-230), bilan : __bilan (totB, batts par
   modèle), 5 cartes, checklist « Batteries : », warn kg, hints du tableau.
   Phase 3 (CDP)     : inspecteur lumière — sec « Lumière — alimentation »,
   select Alimentation (3 options), bascule batterie → select Batterie (6) +
   info autonomie, changement de modèle, retour secteur → ligne disparue.
   Phase 4 (CDP)     : bilan réouvert après manipulation → __bilan identique.
   Erreurs page : Log.enable (level error).
   Port 9377, profil .chrome-probealim. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9377;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probealim");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 1 : catalogue et helpers côté node ── */
function phase1() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  const D = vm.runInContext("DATA", ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "scene.js"), "utf8"), ctx);
  const SC = vm.runInContext("Scene", ctx);

  const catOk = D.BATTERIES.length === 6
    && D.BATTERIES.every(b => b.id && b.name && b.wh > 0 && b.kg > 0)
    && D.BATTERIES.map(b => b.id).join(",") === "vm-98,vm-150,vm-230,gm-150,gm-288,npf-72";

  const L = (modelId, pwrMode, battId) => ({ kind: "light", modelId, pwrMode, battId });
  const spots = [
    [L("aputure-ls-600d", "auto", ""), "S", null],
    [L("aputure-ls-600d", "secteur", ""), "S", null],
    [L("aputure-ls-600d", "batterie", ""), "B", "gm-288"],
    [L("aputure-ls-600d", "batterie", "vm-150"), "B", "vm-150"],
    [L("aputure-amaran-100x", "auto", ""), "V", "vm-98"],
    [L("aputure-amaran-100x", "secteur", ""), "S", null],
    [L("aputure-amaran-100x", "batterie", "vm-230"), "V", "vm-230"],
    [L("nanlite-pavotube-30c", "auto", ""), "P", null],
    [L("nanlite-pavotube-30c", "secteur", ""), "S", null],
    [L("nanlite-pavotube-30c", "batterie", ""), "B", "npf-72"],
  ];
  const mauvais = [];
  for (const [el, p, b] of spots) {
    const gotP = D.pwrEffOf(el);
    const gotB = D.battOf(el);
    if (gotP !== p) mauvais.push(el.modelId + "/" + el.pwrMode + " classe " + gotP + " attendu " + p);
    if ((gotB ? gotB.id : null) !== b) mauvais.push(el.modelId + "/" + el.pwrMode + " batt " + (gotB ? gotB.id : null) + " attendu " + b);
  }

  const mk = D.makeElement("light", "aputure-ls-600d", 3, 2);
  const mkOk = mk.pwrMode === "auto" && mk.battId === "";

  const sc = SC.sanitize({ elements: [
    { id: "x1", kind: "light", defId: "aputure-ls-600d", x: 1, y: 1, pwrMode: "batterie", battId: "inconnu" },
    { id: "x2", kind: "light", defId: "fresnel-1k", x: 2, y: 2, pwrMode: "pourri", battId: 42 },
    { id: "x3", kind: "light", defId: "fresnel-2k", x: 3, y: 3 },
  ] });
  const sanOk = JSON.stringify(sc.elements.map(e => [e.pwrMode, e.battId]))
    === JSON.stringify([["batterie", ""], ["auto", ""], ["auto", ""]]);

  console.log("-- Phase 1 : catalogue + helpers --");
  console.log("   BATTERIES :", D.BATTERIES.map(b => b.id + " " + b.wh + "Wh " + b.kg + "kg").join(" · "));
  console.log("   matrice   :", mauvais.length ? mauvais.join(" | ") : mauvais.length === 0 ? "10/10 ok" : "");
  console.log("   makeElement pwrMode/battId défaut :", mkOk ? "ok" : "KO (" + mk.pwrMode + "/" + JSON.stringify(mk.battId) + ")");
  console.log("   sanitize  :", sanOk ? "ok" : "KO " + JSON.stringify(sc.elements.map(e => [e.pwrMode, e.battId])));
  return { catOk, mauvais, mkOk, sanOk };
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

  /* ── Phase 2 : scène contrôlée + bilan ──
     L1 ls-600d 100 % S auto (600) · L2 amaran-100x 50 % V auto (50)
     L3 fresnel-1k 100 % S→batterie gm-288 (1000)
     L4 fresnel-2k 80 % S→batterie gm-288 (1600)
     L5 pavotube-30c 100 % P→secteur (30)
     L6 amaran-60d 100 % V→batterie vm-230 (65) */
  const out2 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const mkL = (defId, x, y, power, on, pwrMode, battId) => {
      const el = DATA.makeElement("light", defId, x, y);
      el.power = power; el.on = on;
      if (pwrMode) el.pwrMode = pwrMode;
      if (battId) el.battId = battId;
      return el;
    };
    S.elements = [
      mkL("aputure-ls-600d", 3, 2, 100, true),
      mkL("aputure-amaran-100x", 4, 2, 50, true),
      mkL("fresnel-1k", 5, 2, 100, true, "batterie", "gm-288"),
      mkL("fresnel-2k", 6, 2, 80, true, "batterie", "gm-288"),
      mkL("nanlite-pavotube-30c", 7, 2, 100, true, "secteur"),
      mkL("aputure-amaran-60d", 8, 2, 100, true, "batterie", "vm-230"),
    ];
    UI.requestRender(); await new Promise(r => setTimeout(r, 200));
    document.getElementById("btnBilan").click();
    await new Promise(r => setTimeout(r, 150));
    const bilan = window.__bilan;
    const cards = [...document.querySelectorAll("#bilanBody .bil-tot .card")].map(c => c.textContent.replace(/\\s+/g, " ").trim());
    const checks = [...document.querySelectorAll("#bilanBody .bil-check > div")].map(d => d.textContent.replace(/\\s+/g, " ").trim());
    const hints = [...document.querySelectorAll("#bilanBody .bil-t tbody .hint")].map(h => h.textContent.trim());
    const secs = [...document.querySelectorAll("#bilanBody .bil-sec")].map(e => e.textContent);
    return JSON.stringify({
      bilan, cards, checks, hints, secs,
      rows: document.querySelectorAll("#bilanBody .bil-t tbody tr").length,
      offRows: document.querySelectorAll("#bilanBody .bil-t tr.bil-off").length,
      bilanJSON: JSON.stringify(bilan),
    });
  })()`));

  /* vmH/vmDay : Wh réels par batterie (audit (l), 2026-12-20 — avant,
     constante 98 Wh : vmH 98·0,9/115 = 0,77 ; vmDay 11). Maintenant
     vmH = (230+98)·0,9/115 = 2,57 et vmDay = Σ ceil(eff·8/(wh·0,9)). */
  const EXP = { n: 6, nOn: 6, totS: 630, totV: 115, totP: 0, totB: 2600, tot: 3345,
                amps: 2.74, c16: 0, rest16: 630, c32: 0, vmH: 2.57, vmDay: 8 };
  const EXP_BATTS = [
    { id: "gm-288", name: "Gold-mount 288 Wh", wh: 288, kg: 2.2, w: 2600, n: 2, h: 0.1, day: 81 },
    { id: "vm-230", name: "V-mount 230 Wh", wh: 230, kg: 1.6, w: 65, n: 1, h: 3.18, day: 3 },
    { id: "vm-98", name: "V-mount 98 Wh", wh: 98, kg: 0.72, w: 50, n: 1, h: 1.76, day: 5 },
  ];
  /* textContent des cartes : les divs .bil-k/.bil-v/.bil-s sont concaténés
     sans séparateur (d'où les valeurs collées — bug de sonde, pas d'app) */
  const EXP_CARDS = [
    "Secteur 230 V630 W2.7 A",
    "Batteries V-mount115 WV-mount 98 Wh ≈ 1,8 h · V-mount 230 Wh ≈ 3,2 h",
    "Batteries intégrées0 W—",
    "Batteries externes2600 WGold-mount 288 Wh ≈ 0,1 h",
    "Total plateau3345 Wtoutes alimentations",
  ];
  const EXP_CHECK_BATT = "Batteries : 2× Gold-mount 288 Wh (81 pour 8 h) · V-mount 230 Wh (3 pour 8 h) · V-mount 98 Wh (5 pour 8 h)";
  const ecarts = Object.keys(EXP).filter(k => (out2.bilan || {})[k] !== EXP[k]);
  const batsOk = JSON.stringify((out2.bilan || {}).batts) === JSON.stringify(EXP_BATTS);

  console.log("-- Phase 2 : bilan --");
  console.log("   __bilan :", JSON.stringify(out2.bilan));
  console.log("   attendu :", JSON.stringify(EXP), "+ batts", batsOk ? "ok" : "KO");
  if (ecarts.length) ecarts.forEach(k => console.log("   ÉCART " + k + " : " + out2.bilan[k] + " ≠ " + EXP[k]));
  console.log("   lignes :", out2.rows, "· éteintes :", out2.offRows, "· sections :", out2.secs.length);
  out2.cards.forEach((c, i) => console.log("   carte" + (i + 1) + (c === EXP_CARDS[i] ? " ok" : " ≠ ATTENDU [" + EXP_CARDS[i] + "]") + " : " + c));
  console.log("   checks :", out2.checks.join(" | "));
  console.log("   hints  :", out2.hints.join(" | "));

  /* fermeture bilan */
  await evalJs(`document.querySelector("#modalBilan .modal-close").click()`);
  await sleep(120);

  /* ── Phase 3 : inspecteur lumière 1 (ls-600d) ── */
  const out3 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const light = S.elements[0];
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (light.x * v.scale + v.ox);
    const cy = rect.top + (light.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await new Promise(r => setTimeout(r, 250));
    const insp = document.getElementById("inspector");
    const rowBy = lab => [...insp.querySelectorAll(".insp-row")].find(r => r.querySelector("label").textContent === lab);
    const secs = [...insp.querySelectorAll(".insp-sec-title")].map(e => e.textContent);
    const rAlim0 = rowBy("Alimentation");
    const selAlim0 = rAlim0 ? rAlim0.querySelector("select") : null;
    const snap0 = {
      hasSecAlim: secs.indexOf("Lumière — alimentation") >= 0,
      hasRow: !!rAlim0,
      opts: selAlim0 ? [...selAlim0.options].map(o => o.value + "=" + o.textContent) : [],
      val: selAlim0 ? selAlim0.value : "",
      hasBattRow0: !!rowBy("Batterie"),
    };
    const setSel = (lab, val) => {
      const r = rowBy(lab);
      const s = r.querySelector("select");
      s.value = val;
      s.dispatchEvent(new Event("change"));
    };
    setSel("Alimentation", "batterie");
    await new Promise(r => setTimeout(r, 120));
    const rBatt = rowBy("Batterie");
    const selBatt = rBatt ? rBatt.querySelector("select") : null;
    const infos = [...insp.querySelectorAll(".insp-info")].map(d => d.textContent.replace(/\\s+/g, " ").trim());
    const snap1 = {
      hasBattRow: !!rBatt,
      opts: selBatt ? [...selBatt.options].map(o => o.value) : [],
      val: selBatt ? selBatt.value : "",
      info: infos.find(t => t.indexOf("Wh") >= 0) || "",
      pwrMode: light.pwrMode, battId: light.battId,
    };
    setSel("Batterie", "vm-150");
    await new Promise(r => setTimeout(r, 120));
    const infos2 = [...insp.querySelectorAll(".insp-info")].map(d => d.textContent.replace(/\\s+/g, " ").trim());
    const snap2 = {
      info: infos2.find(t => t.indexOf("Wh") >= 0) || "",
      pwrMode: light.pwrMode, battId: light.battId,
    };
    setSel("Alimentation", "secteur");
    await new Promise(r => setTimeout(r, 120));
    const snap3 = {
      hasBattRow: !!rowBy("Batterie"),
      valAlim: (rowBy("Alimentation") || { querySelector: () => ({ value: "" }) }).querySelector("select").value,
      pwrMode: light.pwrMode, battId: light.battId,
    };
    return JSON.stringify({ snap0, snap1, snap2, snap3 });
  })()`));

  console.log("-- Phase 3 : inspecteur --");
  console.log("   auto      :", JSON.stringify(out3.snap0));
  console.log("   batterie  :", JSON.stringify(out3.snap1));
  console.log("   vm-150    :", JSON.stringify(out3.snap2));
  console.log("   secteur   :", JSON.stringify(out3.snap3));

  /* ── Phase 4 : bilan réouvert → __bilan identique ── */
  const out4 = parseOr(await evalJs(`(async () => {
    document.getElementById("btnBilan").click();
    await new Promise(r => setTimeout(r, 150));
    const j = JSON.stringify(window.__bilan);
    document.querySelector("#modalBilan .modal-close").click();
    return JSON.stringify({ j, closed: document.getElementById("modalRoot").classList.contains("hidden") });
  })()`));
  const same = out4.j === out2.bilanJSON;
  console.log("-- Phase 4 : bilan après manipulation --");
  console.log("   identique :", same ? "ok" : "KO", "· fermeture :", out4.closed === true ? "ok" : "KO");
  if (!same) { console.log("   avant :", out2.bilanJSON); console.log("   après :", out4.j); }

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const cardsOk = out2.cards.length === 5 && out2.cards.every((c, i) => c === EXP_CARDS[i]);
  const checkOk = out2.checks.some(t => t === EXP_CHECK_BATT)
    && out2.checks.some(t => /6,7 kg de batteries/.test(t));
  const hintsOk = JSON.stringify(out2.hints) === JSON.stringify(["Gold-mount 288 Wh", "Gold-mount 288 Wh", "V-mount 230 Wh"]);
  const inspOk = out3.snap0.hasSecAlim && out3.snap0.hasRow && !out3.snap0.hasBattRow0
    && out3.snap0.opts.length === 3 && out3.snap0.val === "auto"
    && out3.snap1.hasBattRow && out3.snap1.opts.length === 6 && out3.snap1.val === "gm-288"
    && /0,4 h/.test(out3.snap1.info) && /288 Wh × 90 % ÷ 600 W/.test(out3.snap1.info) && /2,2 kg/.test(out3.snap1.info)
    && out3.snap1.pwrMode === "batterie" && out3.snap1.battId === ""
    && /0,2 h/.test(out3.snap2.info) && /150 Wh/.test(out3.snap2.info) && out3.snap2.battId === "vm-150"
    && !out3.snap3.hasBattRow && out3.snap3.valAlim === "secteur" && out3.snap3.pwrMode === "secteur";

  const ok =
    p1.catOk && p1.mauvais.length === 0 && p1.mkOk && p1.sanOk &&
    ecarts.length === 0 && batsOk &&
    out2.rows === 6 && out2.offRows === 0 && out2.secs.length === 3
    && /^Circuits/.test(out2.secs[1] || "") &&
    cardsOk && checkOk && hintsOk &&
    inspOk && same && out4.closed === true &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : alimentation batterie/secteur + catalogue batteries conformes" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });