/* probe-acc.js — accessoires caméra (2026-12-20, puis listes déroulantes)
   Phase 1 (node/vm) : ACCESSORIES 17 entrées (ids uniques, champs name/cat/kg>0),
   makeElement("camera").acc = [], sanitize acc (garbage/inconnu/non-string
   filtrés ; DOUBLONS CONSERVÉS = quantités), demoScene (cam1 4 accessoires,
   cam2 3).
   Phase 2 (CDP)     : scène contrôlée (sujet + 2 caméras, cam1 sans accessoire,
   cam2 avec carte SD) → clic caméra au canvas → inspecteur row « Accessoires »
   (select « Ajouter un accessoire… » 17 options + 5 optgroup cats, liste vide)
   → ajout Trépied vidéo, Batterie FZ100, Trépied vidéo (doublon → ligne
   « 2× … »), − puis + sur la ligne → el.acc piloté ; modale Matériel :
   3 sections (Caméras, Objectifs, Accessoires caméra), 6 lignes, notes
   repères + poids (kg < 0,1 à 2 décimales ; 2× trépied = 6,4 kg).
   Phase 3 (CDP)     : localStorage vidé → navigation → scène démo rechargée →
   modale Matériel : 7 lignes accessoires démo (4 cam1 + 3 cam2), 2 objectifs,
   notes poids exactes (gimbal 1,3 kg, micro canon 0,3 kg, trépied 3,2 kg).
   Erreurs page : Log.enable (level error).
   Port 9379, profil .chrome-probeacc. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9379;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeacc");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 1 : catalogue + sanitize acc côté node ── */
function phase1() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "scene.js"), "utf8"), ctx);
  const DATA = vm.runInContext("DATA", ctx);
  const SC = vm.runInContext("Scene", ctx);

  const ids = new Set(DATA.ACCESSORIES.map(a => a.id));
  const fieldsOk = DATA.ACCESSORIES.every(a => a.name && a.cat && a.kg > 0);
  const cam = DATA.makeElement("camera", "sony-a7s3", 2, 2);
  const mkCam = acc => {
    const el = DATA.makeElement("camera", "sony-a7s3", 2, 2);
    el.acc = acc;
    return SC.sanitize({ elements: [el] }).elements[0].acc;
  };
  const rA = mkCam(["sd-v90-128"]);
  const rB = mkCam(["sd-v90-128", "sd-v90-128", "inconnu-xyz", 42, null]);
  const rC = mkCam("garbage");
  const rD = mkCam(undefined);
  const demo = SC.demoScene();
  const demoAcc = demo.elements.filter(e => e.kind === "camera").map(e => e.acc);
  const EXP_DEMO = [["cfx-b-160", "tripod-video", "micro-canon", "batt-fz100"],
                    ["sd-v90-256", "batt-npf", "gimbal-rs3"]];

  const ok = DATA.ACCESSORIES.length === 17 && ids.size === 17 && fieldsOk
    && Array.isArray(cam.acc) && cam.acc.length === 0
    && JSON.stringify(rA) === JSON.stringify(["sd-v90-128"])
    && JSON.stringify(rB) === JSON.stringify(["sd-v90-128", "sd-v90-128"])
    && JSON.stringify(rC) === JSON.stringify([])
    && JSON.stringify(rD) === JSON.stringify([])
    && JSON.stringify(demoAcc) === JSON.stringify(EXP_DEMO);
  console.log("-- Phase 1 : catalogue + sanitize acc (doublons = quantités) --");
  console.log("   ACCESSORIES :", DATA.ACCESSORIES.length, "· ids uniques :", ids.size, "· champs ok :", fieldsOk);
  console.log("   makeElement acc :", JSON.stringify(cam.acc));
  console.log("   sanitize :", JSON.stringify(rA), JSON.stringify(rB), JSON.stringify(rC), JSON.stringify(rD));
  console.log("   démo acc :", JSON.stringify(demoAcc));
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

  /* ── Phase 2a : scène contrôlée + clic caméra → row Accessoires (select) ── */
  const out2 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const subj = DATA.makeElement("subject", "sub-solo", 4.1, 3.35);
    const cam1 = DATA.makeElement("camera", "alexa-35", 6.55, 3.05);
    cam1.label = "Cam 1"; cam1.lensName = "50 mm f/1.4"; cam1.acc = [];
    const cam2 = DATA.makeElement("camera", "sony-a7s3", 4.55, 5.35);
    cam2.label = "A7S3"; cam2.lensName = "24 mm f/1.4"; cam2.acc = ["sd-v90-256"];
    S.elements = [subj, cam1, cam2];
    S.packed = {};
    UI.requestRender(); await new Promise(r => setTimeout(r, 250));
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (cam1.x * v.scale + v.ox);
    const cy = rect.top + (cam1.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await new Promise(r => setTimeout(r, 300));
    const insp = document.getElementById("inspector");
    const rAcc = [...insp.querySelectorAll(".insp-row")]
      .find(r => r.querySelector("label").textContent === "Accessoires");
    const s = rAcc ? rAcc.querySelector(".acc-add select") : null;
    const opts = s ? [...s.querySelectorAll("option")] : [];
    const ph = opts.length ? opts[0] : null;
    const groups = s ? [...s.querySelectorAll("optgroup")] : [];
    const lines = rAcc ? [...rAcc.querySelectorAll(".acc-line")] : [];
    const hint = rAcc ? [...rAcc.querySelectorAll(".hint")].map(h => h.textContent) : [];
    return JSON.stringify({
      type: (document.getElementById("inspectorType") || {}).textContent,
      hasSelect: !!s,
      nOpts: opts.filter(o => o.value).length,
      ph: ph ? ph.textContent : null,
      nGroups: groups.length,
      groups: groups.map(g => g.label),
      nLines0: lines.length,
      hint0: hint,
      nChips0: rAcc ? rAcc.querySelectorAll(".car-chip").length : -1,
    });
  })()`));
  console.log("-- Phase 2a : inspecteur caméra, row Accessoires (select) --");
  console.log("  ", JSON.stringify(out2));

  /* ── Phase 2b : select + compteurs −/+ → el.acc (doublon = quantité) ── */
  const out2b = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const camOf = lab => S.elements.find(e => e.kind === "camera" && e.label === lab);
    const accRow = () => [...document.getElementById("inspector").querySelectorAll(".insp-row")]
      .find(r => r.querySelector("label").textContent === "Accessoires");
    const add = id => {
      const s = accRow().querySelector(".acc-add select");
      s.value = id;
      s.dispatchEvent(new Event("change", { bubbles: true }));
    };
    const lineOf = nm => [...accRow().querySelectorAll(".acc-line")]
      .find(l => l.querySelector(".acc-nm").textContent.indexOf(nm) >= 0);
    const clickB = (nm, which) => {
      const bs = lineOf(nm).querySelectorAll(".acc-b");
      (which === "+" ? bs[1] : bs[0]).click();
    };
    const snaps = [];
    add("tripod-video");
    snaps.push(JSON.parse(JSON.stringify(camOf("Cam 1").acc)));
    add("batt-fz100");
    snaps.push(JSON.parse(JSON.stringify(camOf("Cam 1").acc)));
    add("tripod-video");                       /* doublon volontaire : quantité */
    snaps.push(JSON.parse(JSON.stringify(camOf("Cam 1").acc)));
    const line2x = lineOf("Trépied vidéo").querySelector(".acc-nm").textContent;
    clickB("Trépied vidéo", "-");
    snaps.push(JSON.parse(JSON.stringify(camOf("Cam 1").acc)));
    clickB("Trépied vidéo", "+");
    snaps.push(JSON.parse(JSON.stringify(camOf("Cam 1").acc)));
    const lineNames = [...accRow().querySelectorAll(".acc-nm")].map(n => n.textContent);
    return JSON.stringify({ snaps, line2x, lineNames,
      cam2acc: JSON.parse(JSON.stringify(camOf("A7S3").acc)) });
  })()`));
  console.log("-- Phase 2b : select + compteurs --");
  console.log("  ", JSON.stringify(out2b));

  /* ── Phase 2c : modale Matériel sur la scène contrôlée ── */
  const out2c = parseOr(await evalJs(`(async () => {
    document.getElementById("btnMateriel").click();
    await new Promise(r => setTimeout(r, 150));
    const lines = [...document.querySelectorAll("#matBody .mat-line")];
    const pick = k => {
      const l = lines.find(x => x.dataset.k === k);
      return l ? { txt: l.querySelector(".mat-txt").textContent,
                   note: (l.querySelector(".mat-note") || { textContent: "" }).textContent } : null;
    };
    const out = {
      secs: [...document.querySelectorAll("#matBody .bil-sec")].map(e => e.textContent),
      nLines: lines.length,
      keys: lines.map(l => l.dataset.k),
      obj50: pick("obj§50 mm f/1.4"), obj24: pick("obj§24 mm f/1.4"),
      accBatt: pick("acc§batt-fz100"), accSd: pick("acc§sd-v90-256"),
      accTripod: pick("acc§tripod-video"),
      camRows: lines.filter(l => l.dataset.k.indexOf("cam§") === 0)
        .map(l => l.querySelector(".mat-txt").textContent),
    };
    document.querySelector("#modalMateriel .modal-close").click();
    return JSON.stringify(out);
  })()`));
  console.log("-- Phase 2c : modale matériel (scène contrôlée) --");
  console.log("  ", JSON.stringify(out2c));

  /* ── Phase 3 : localStorage vidé → scène démo → modale Matériel ── */
  await evalJs(`localStorage.removeItem("lumaplans:v1")`);
  await send("Page.navigate", { url: URL });
  await sleep(3400);
  const out3 = parseOr(await evalJs(`(async () => {
    await new Promise(r => setTimeout(r, 300));
    document.getElementById("btnMateriel").click();
    await new Promise(r => setTimeout(r, 150));
    const lines = [...document.querySelectorAll("#matBody .mat-line")];
    const noteOf = k => {
      const l = lines.find(x => x.dataset.k === k);
      return l ? (l.querySelector(".mat-note") || { textContent: "" }).textContent : null;
    };
    return JSON.stringify({
      secs: [...document.querySelectorAll("#matBody .bil-sec")].map(e => e.textContent),
      nLines: lines.length,
      keys: lines.map(l => l.dataset.k),
      obj50: noteOf("obj§50 mm f/1.4"), obj85: noteOf("obj§85 mm f/1.3"),
      nGimbal: noteOf("acc§gimbal-rs3"), nMicro: noteOf("acc§micro-canon"), nTripod: noteOf("acc§tripod-video"),
    });
  })()`));
  console.log("-- Phase 3 : scène démo --");
  console.log("  ", JSON.stringify(out3));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const EXP_ACC3 = ["acc§batt-fz100", "acc§batt-npf", "acc§cfx-b-160", "acc§gimbal-rs3",
    "acc§micro-canon", "acc§sd-v90-256", "acc§tripod-video"];
  const p2Ok = out2.hasSelect && out2.nOpts === 17 && out2.ph === "Ajouter un accessoire…"
    && out2.nGroups === 5 && out2.nLines0 === 0 && out2.nChips0 === 0
    && out2.hint0.length === 1
    && JSON.stringify(out2b.snaps) === JSON.stringify([
        ["tripod-video"],
        ["tripod-video", "batt-fz100"],
        ["tripod-video", "batt-fz100", "tripod-video"],
        ["batt-fz100", "tripod-video"],
        ["batt-fz100", "tripod-video", "tripod-video"],
      ])
    && out2b.line2x === "2× Trépied vidéo (tête fluide)"
    && JSON.stringify(out2b.lineNames) === JSON.stringify(["Batterie Sony FZ100", "2× Trépied vidéo (tête fluide)"])
    && JSON.stringify(out2b.cam2acc) === JSON.stringify(["sd-v90-256"])
    && JSON.stringify(out2c.secs) === JSON.stringify(["Caméras", "Objectifs", "Accessoires caméra"])
    && out2c.nLines === 7 && out2c.keys.filter(k => k.indexOf("cam§") === 0).length === 2
    && JSON.stringify(out2c.obj50) === JSON.stringify({ txt: "50 mm f/1.4", note: "Cam 1" })
    && JSON.stringify(out2c.obj24) === JSON.stringify({ txt: "24 mm f/1.4", note: "A7S3" })
    && JSON.stringify(out2c.accBatt) === JSON.stringify({ txt: "Batterie Sony FZ100", note: "Cam 1 · 0,4 kg" })
    && JSON.stringify(out2c.accSd) === JSON.stringify({ txt: "Carte SD U3 V90 256 Go", note: "A7S3 · 0,01 kg" })
    && JSON.stringify(out2c.accTripod) === JSON.stringify({ txt: "2× Trépied vidéo (tête fluide)", note: "Cam 1 · 6,4 kg" });
  const p3Ok = EXP_ACC3.every(k => out3.keys.indexOf(k) >= 0)
    && out3.keys.filter(k => k.indexOf("acc§") === 0).length === 7
    && out3.keys.filter(k => k.indexOf("cam§") === 0).length === 2
    && out3.obj50 === "Cam 1" && out3.obj85 === "Cam 2"
    && out3.nGimbal === "Cam 2 · 1,3 kg" && out3.nMicro === "Cam 1 · 0,3 kg"
    && out3.nTripod === "Cam 1 · 3,2 kg"
    && out3.secs.indexOf("Objectifs") >= 0 && out3.secs.indexOf("Accessoires caméra") >= 0;

  const ok = p1.ok && p2Ok && p3Ok && pageErrors.length === 0;
  console.log(ok ? "== OK : accessoires caméra conforme" : "== ÉCHEC"
    + (!p1.ok ? " [p1]" : "") + (!p2Ok ? " [p2]" : "") + (!p3Ok ? " [p3]" : ""));
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });