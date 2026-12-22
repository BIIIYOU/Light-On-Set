/* probe-tripode.js — trépied ⇄ réflecteur + hauteur du réflecteur (item 15, 2026-12-20)
   Scènes contrôlées sur la scène démo (sujet gardé en window.__subj).
   Phase 0 : fabrique — disque ref-ll-91 : height 0,45+rayon ≈ 0,905 et
             standId "" ; panneau ref-nw-p1520 : height = ph 2,00 ; c-stand :
             holdId "" et height 2,10 ; DATA.STAND_IDS 6 entrées.
   Phase 1 : sanitize — disque sans height/standId → 1,0 / "" ; standId
             orphelin « nope » → "" ; holdId → sandbag (non bounce) → "".
   Phase 2 : inspecteur réflecteur — rows Surface/Diamètre/Hauteur/Trépied,
             sel « — Pied intégré — » + C-stand (2 options, valeur ""),
             insp-info « Pied intégré — centre à … ».
   Phase 3 : montage côté réflecteur — sel → C-stand : disc.x/y = stand,
             standId/holdId croisés, height = 2,10 (tête du pied),
             insp-info « Monté sur ».
   Phase 4 : l'inverse côté pied — clic C-stand : row « Réflecteur »
             (2 options, valeur = disque) → « — Aucun — » : décrochage ;
             → disque : remontage.
   Phase 5 : persistance — debounce 900 ms → localStorage contient holdId.
   Phase 6 : photométrie — bounceContribs suit la hauteur : disque à 0,6 m
             vs 2,2 m (rot face au sujet, subj.rot 0) → lux > 0 aux deux et
             écart > 5 % (loi inverse du carré + angle).
   Erreurs page : Log.enable (level error).
   Port 9391, profil .chrome-probetripode. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9391;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probetripode");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Helper de clic injecté dans la page (phases 2-4) */
const CLICK = `
  window.__clickEl = async function (el) {
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (el.x * v.scale + v.ox);
    const cy = rect.top + (el.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await new Promise(r => setTimeout(r, 160));
  };
  window.__findSel = function (mark) {
    return [...document.querySelectorAll("select")]
      .find(s => [...s.options].some(o => o.textContent === mark));
  };
  window.__rowLabels = function () {
    return [...document.querySelectorAll(".insp-row")].map(r => {
      const l = r.querySelector("label");
      return l ? l.textContent : "";
    });
  };`;

async function main() {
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
  await evalJs("(function () {" + CLICK + "return 1;})()");

  /* ── Phase 0 : fabrique ── */
  const p0 = parseOr(await evalJs(`(function () {
    const disc = DATA.makeElement("gear", "ref-ll-91", 1, 1);
    const panel = DATA.makeElement("gear", "ref-nw-p1520", 2, 1);
    const stand = DATA.makeElement("gear", "c-stand", 3, 1);
    return JSON.stringify({
      discH: disc.height, discStand: disc.standId,
      panelH: panel.height, panelStand: panel.standId,
      standHold: stand.holdId, standH: stand.height,
      nStandIds: DATA.STAND_IDS.length,
    });
  })()`));
  console.log("-- 0 : fabrique — hauteurs réflecteurs + standId/holdId --");
  console.log("   ", JSON.stringify(p0));

  /* ── Phase 1 : migration sanitize ── */
  const p1 = parseOr(await evalJs(`(function () {
    const S = UI.scene;
    window.__subj = S.elements.find(e => e.kind === "subject") || null;
    const disc = DATA.makeElement("gear", "ref-ll-91", 1, 1);
    const disc2 = DATA.makeElement("gear", "ref-ll-91", 2, 1);
    const stand = DATA.makeElement("gear", "c-stand", 3, 1);
    const bag = DATA.makeElement("gear", "sandbag", 4, 1);
    delete disc.standId; delete disc.height;
    disc2.standId = "nope";
    stand.holdId = bag.id;
    S.elements = [disc, disc2, stand, bag];
    Scene.sanitize(S);
    return JSON.stringify({
      hasSubj: !!window.__subj,
      discH: disc.height, discStand: disc.standId,
      disc2Stand: disc2.standId,
      standHold: stand.holdId,
    });
  })()`));
  console.log("-- 1 : sanitize — champs absents, standId orphelin, holdId non bounce --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : inspecteur réflecteur ── */
  const p2 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const disc = DATA.makeElement("gear", "ref-ll-91", 4.2, 2.6);
    const stand = DATA.makeElement("gear", "c-stand", 5.0, 2.0);
    S.elements = [window.__subj, disc, stand];
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    await window.__clickEl(disc);
    const labels = window.__rowLabels();
    const sel = window.__findSel("— Pied intégré —");
    const infos = [...document.querySelectorAll(".insp-info")].map(d => d.textContent).join(" | ");
    return JSON.stringify({
      hasSurface: labels.indexOf("Surface") >= 0,
      hasDiam: labels.indexOf("Diamètre") >= 0,
      hasHaut: labels.indexOf("Hauteur") >= 0,
      hasTrip: labels.indexOf("Trépied") >= 0,
      optCount: sel ? sel.options.length : 0,
      selVal: sel ? sel.value : "",
      standOpt: sel ? [...sel.options].map(o => o.textContent).join(",") : "",
      piedIntegre: infos.indexOf("Pied intégré") >= 0,
      centreA: /centre à/.test(infos),
    });
  })()`));
  console.log("-- 2 : inspecteur réflecteur — rows + sel Trépied --");
  console.log("   ", JSON.stringify(p2));

  /* ── Phase 3 : montage côté réflecteur ── */
  const p3 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const disc = S.elements.find(e => e.defId === "ref-ll-91");
    const stand = S.elements.find(e => e.defId === "c-stand");
    const sel = window.__findSel("— Pied intégré —");
    if (!sel) return JSON.stringify({ err: "select absent" });
    sel.value = stand.id;
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    const infos = [...document.querySelectorAll(".insp-info")].map(d => d.textContent).join(" | ");
    return JSON.stringify({
      snapped: disc.x === stand.x && disc.y === stand.y,
      standId: disc.standId === stand.id,
      holdId: stand.holdId === disc.id,
      height: disc.height,
      montéSur: infos.indexOf("Monté sur") >= 0,
    });
  })()`));
  console.log("-- 3 : montage depuis le réflecteur → C-stand --");
  console.log("   ", JSON.stringify(p3));

  /* ── Phase 4 : l'inverse côté pied (décrocher + remonter) ── */
  const p4 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const disc = S.elements.find(e => e.defId === "ref-ll-91");
    const stand = S.elements.find(e => e.defId === "c-stand");
    await window.__clickEl(stand);
    const labels = window.__rowLabels();
    let sel = window.__findSel("— Aucun —");
    const optCount = sel ? sel.options.length : 0;
    const val0 = sel ? sel.value : "";
    const hasReflRow = labels.indexOf("Réflecteur") >= 0;
    /* décrocher */
    if (sel) { sel.value = ""; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    await new Promise(r => setTimeout(r, 200));
    const un = { holdId: stand.holdId, standId: disc.standId };
    /* remonter depuis le pied */
    sel = window.__findSel("— Aucun —");
    if (sel) { sel.value = disc.id; sel.dispatchEvent(new Event("change", { bubbles: true })); }
    await new Promise(r => setTimeout(r, 200));
    const re = { holdId: stand.holdId === disc.id, standId: disc.standId === stand.id, height: disc.height };
    return JSON.stringify({ hasReflRow, optCount, val0: val0 === disc.id, un, re });
  })()`));
  console.log("-- 4 : côté pied — row Réflecteur, décrochage, remontage --");
  console.log("   ", JSON.stringify(p4));

  /* ── Phase 5 : persistance (debounce 900 ms) ── */
  const p5 = parseOr(await evalJs(`(async function () {
    await new Promise(r => setTimeout(r, 1200));
    const raw = localStorage.getItem("lumaplans:v1") || "";
    return JSON.stringify({ hasPersist: raw.indexOf('"holdId":"') >= 0 });
  })()`));
  console.log("-- 5 : persistance localStorage --");
  console.log("   ", JSON.stringify(p5));

  /* ── Phase 6 : photométrie — bounceContribs suit la hauteur ── */
  const p6 = parseOr(await evalJs(`(function () {
    const S = UI.scene;
    const subj = window.__subj;
    subj.rot = 0;
    const disc = DATA.makeElement("gear", "ref-ll-91", 5.2, 3.35);
    const light = DATA.makeElement("light", "aputure-ls-600d", 3.5, 4.5);
    disc.surface = "blanc";
    disc.rot = Math.atan2(subj.y - disc.y, subj.x - disc.x);
    S.elements = [subj, disc, light];
    const meas = h => {
      disc.height = h;
      const occ = Light.occluders(S);
      const cs = Light.bounceContribs(S, subj, occ);
      return cs.length ? +cs.reduce((a, c) => a + c.lux, 0).toFixed(3) : 0;
    };
    const l1 = meas(0.6), l2 = meas(2.2);
    return JSON.stringify({ l1: l1, l2: l2, diff: l1 > 0 ? +(Math.abs(l1 - l2) / l1).toFixed(3) : 9 });
  })()`));
  console.log("-- 6 : photométrie — renvoi à 0,6 m vs 2,2 m --");
  console.log("   ", JSON.stringify(p6));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    p0.discH >= 0.89 && p0.discH <= 0.92 && p0.discStand === "" &&
    p0.panelH === 2 && p0.panelStand === "" &&
    p0.standHold === "" && p0.standH === 2.1 && p0.nStandIds === 6 &&
    p1.hasSubj === true && p1.discH === 1 && p1.discStand === "" &&
    p1.disc2Stand === "" && p1.standHold === "" &&
    p2.hasSurface && p2.hasDiam && p2.hasHaut && p2.hasTrip &&
    p2.optCount === 2 && p2.selVal === "" && p2.piedIntegre && p2.centreA &&
    p3.snapped === true && p3.standId === true && p3.holdId === true &&
    p3.height === 2.1 && p3.montéSur === true &&
    p4.hasReflRow === true && p4.optCount === 2 && p4.val0 === true &&
    p4.un.holdId === "" && p4.un.standId === "" &&
    p4.re.holdId === true && p4.re.standId === true && p4.re.height === 2.1 &&
    p5.hasPersist === true &&
    p6.l1 > 0 && p6.l2 > 0 && p6.diff > 0.05 &&
    pageErrors.length === 0;
  console.log(ok
    ? "== OK : trépied ⇄ réflecteur — fabrique, migration, inspecteur (hauteur + couplage), montage/décrochage des deux côtés, photométrie, persistance"
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });