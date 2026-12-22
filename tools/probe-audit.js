/* probe-audit.js — audit utilisateur points a→l + correctifs Gemini (item 17, 2026-12-20)
   Phase 0 : données/encodage — pwrOf("amaran-ace-25c") = "P" (g),
             pwrOf("amaran-halo-300x") = "S" (e, secteur documenté),
             Render.markShadowsDirty existe (j), vm-98 = 98 Wh,
             encode/decode round-trip accents + emoji (k), encode neuf
             = octets legacy btoa(unescape(...)) (compatibilité liens),
             decode d'un lien legacy neuf = même scène.
   Phase 1 : (a) select Modèle lumière → el.defId suit el.modelId.
   Phase 2 : (b) C-stand → row « Hauteur » (l'id « cstand » ne matchait
             jamais) + row « Réflecteur » ; (d) trépied → row « Étiquette »
             sans espace de trop.
   Phase 3 : (c) deleteEl — caméra supprimée → subj.camId "" + shots de
             la caméra filterés ; pied supprimé → refl.standId "" ; sujet
             prévisualisé (menu contextuel « Afficher dans l'aperçu » —
             previewSubjectId ne se pose que au dépôt ou via ce menu)
             supprimé → __previewId null ; undo → sujet de retour, preview
             toujours null (i) — UI.scene relue car doUndo réassigne S.
   Phase 4 : (l) bilan vmH/vmDay avec les Wh réels du catalogue (2×
             Amaran 300x à 50 % → totV 300, vmWh 196, vmH 0,59, vmDay 28)
             + (h) checklist bilan échappée (defId importé « <i id=xss> »
             → &lt;i dans le HTML, aucun élément injecté).
   Phase 5 : (j) __chemins.nWarn suit un déplacement de matériel sans
             attendre 300 ms (invalidation par signature, pas de fenêtre).
   Erreurs page : Log.enable (level error).
   Port 9393, profil .chrome-probeaudit. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9393;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeaudit");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

const HELPERS = `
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
  window.__setRow = async function (labelText, value) {
    const row = [...document.querySelectorAll(".insp-row")].find(r => {
      const l = r.querySelector("label");
      return l && l.textContent === labelText;
    });
    const sel = row && row.querySelector("select");
    if (!sel) return "row-absent";
    sel.value = String(value);
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    return "ok";
  };
  window.__rowLabels = function () {
    return [...document.querySelectorAll(".insp-row label")].map(l => l.textContent);
  };
  window.__delKey = async function () {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "Delete", key: "Delete", bubbles: true }));
    await new Promise(r => setTimeout(r, 250));
  };
  window.__undoKey = async function () {
    window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyZ", key: "z", ctrlKey: true, bubbles: true }));
    await new Promise(r => setTimeout(r, 250));
  };
  window.__ctxBtn = async function (el, txt) {
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (el.x * v.scale + v.ox);
    const cy = rect.top + (el.y * v.scale + v.oy);
    cv.dispatchEvent(new MouseEvent("contextmenu", { clientX: cx, clientY: cy, bubbles: true, cancelable: true, button: 2 }));
    await new Promise(r => setTimeout(r, 150));
    const b = [...document.querySelectorAll("button")].find(x => x.textContent.indexOf(txt) >= 0);
    if (!b) return "btn-absent";
    b.click();
    await new Promise(r => setTimeout(r, 160));
    return "ok";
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
  await evalJs("(function () {" + HELPERS + "return 1;})()");
  await evalJs("window.__subj0 = UI.scene.elements.find(e => e.kind === \"subject\"); 1");

  /* ── Phase 0 : données + encodage URL ── */
  const p0 = parseOr(await evalJs(`(function () {
    const s = { id: "audit", name: "Étagère ÿ ½ — ☂ 🎬 « test »", elements: [{ id: "e1", name: "côté à çà" }] };
    const json = JSON.stringify(s);
    const enc = Scene.encode(s);
    const legacyRaw = btoa(unescape(encodeURIComponent(json)));
    const legacyT = legacyRaw.replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/, "");
    const rt = JSON.stringify(Scene.decode(enc));
    const ld = JSON.stringify(Scene.decode(legacyRaw));
    return JSON.stringify({
      ace: DATA.pwrOf("amaran-ace-25c"),
      halo: DATA.pwrOf("amaran-halo-300x"),
      markShadows: typeof Render.markShadowsDirty === "function",
      vm98wh: DATA.battById[DATA.BATT_DEF.V] ? DATA.battById[DATA.BATT_DEF.V].wh : null,
      roundtrip: rt === JSON.stringify(s),
      legacySame: enc === legacyT,
      legacyDecode: ld === JSON.stringify(s),
    });
  })()`));
  console.log("-- 0 : données (g/e/j/batt) + encodage URL (k) --");
  console.log("   ", JSON.stringify(p0));

  /* ── Phase 1 : (a) defId suit le modèle ── */
  const p1 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const subj = window.__subj0;
    const light = DATA.makeElement("light", "aputure-ls-600d", 5, 2);
    S.elements = [subj, light];
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    await window.__clickEl(light);
    const defAvant = light.defId;
    const r = await window.__setRow("Modèle", "aputure-amaran-60d");
    return JSON.stringify({ r: r, defAvant: defAvant, defApres: light.defId,
      modelApres: light.modelId, name: light.name });
  })()`));
  console.log("-- 1 : (a) select Modèle → defId --");
  console.log("   ", JSON.stringify(p1));

  /* ── Phase 2 : (b) C-stand Hauteur + (d) Étiquette ── */
  const p2 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const cs = DATA.makeElement("gear", "c-stand", 2, 2);
    const tp = DATA.makeElement("gear", "tripod", 3, 2);
    S.elements = [window.__subj0, cs, tp];
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    await window.__clickEl(cs);
    const csRows = window.__rowLabels();
    await window.__clickEl(tp);
    const tpRows = window.__rowLabels();
    return JSON.stringify({
      csHauteur: csRows.indexOf("Hauteur") >= 0,
      csRefl: csRows.indexOf("Réflecteur") >= 0,
      csRows: csRows.join("|"),
      tpEtiq: tpRows.indexOf("Étiquette") >= 0,
      tpRows: tpRows.join("|"),
    });
  })()`));
  console.log("-- 2 : (b) C-stand Hauteur/Réflecteur + (d) Étiquette --");
  console.log("   ", JSON.stringify(p2));

  /* ── Phase 3 : (c) deleteEl références orphelines + (i) undo ── */
  const p3 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const subj = window.__subj0;
    const cam1 = DATA.makeElement("camera", "sony-fx6", 3.6, 2.2);
    const cam2 = DATA.makeElement("camera", "sony-fx6", 4.6, 2.4);
    subj.camId = cam1.id;
    const cs = DATA.makeElement("gear", "c-stand", 2, 2);
    const refl = DATA.makeElement("gear", "ref-ll-91", 2, 2.6);
    cs.holdId = refl.id; refl.standId = cs.id;
    S.shots = [
      { id: "sh-a", nom: "Plan A", camId: cam1.id, taille: "", notes: "" },
      { id: "sh-b", nom: "Plan B", camId: cam2.id, taille: "", notes: "" },
    ];
    S.elements = [subj, cam1, cam2, cs, refl];
    UI.requestRender();
    await new Promise(r => setTimeout(r, 250));
    /* aperçu : clic sur le sujet + menu contextuel « Afficher dans l'aperçu » */
    await window.__clickEl(subj);
    const btnR = await window.__ctxBtn(subj, "Afficher dans l'aperçu");
    const prevSet = window.__previewId() === subj.id;
    /* suppression caméra 1 */
    await window.__clickEl(cam1);
    await window.__delKey();
    const camDel = { subjCamId: subj.camId, shots: S.shots.length, n: S.elements.length };
    /* suppression du pied → décrochage du réflecteur */
    await window.__clickEl(cs);
    await window.__delKey();
    const standDel = { reflStandId: refl.standId, reflHold: S.elements.find(e => e.id === refl.id) ? "present" : "gone", n: S.elements.length };
    /* suppression du sujet prévisualisé */
    await window.__clickEl(subj);
    const btnR2 = await window.__ctxBtn(subj, "Afficher dans l'aperçu");
    const prevSet2 = window.__previewId() === subj.id;
    await window.__delKey();
    const subjDel = { preview: window.__previewId(), n: S.elements.length };
    /* undo : le sujet revient, preview reste null (i) — UI.scene relue
       (doUndo réassigne S = JSON.parse(...), la closure change d'objet) */
    await window.__undoKey();
    const S2 = UI.scene;
    const undone = { n: S2.elements.length, subjBack: S2.elements.some(e => e.id === subj.id),
      preview: window.__previewId() };
    return JSON.stringify({ prevSet: prevSet, btnR: btnR, camDel: camDel, standDel: standDel,
      prevSet2: prevSet2, btnR2: btnR2, subjDel: subjDel, undone: undone });
  })()`));
  console.log("-- 3 : (c) deleteEl orphelins + (i) undo preview --");
  console.log("   ", JSON.stringify(p3));

  /* ── Phase 4 : (l) bilan Wh réels + (h) esc checklist ── */
  const p4 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const wh = DATA.battById[DATA.BATT_DEF.V].wh;
    const l1 = DATA.makeElement("light", "aputure-amaran-300x", 5, 2);
    const l2 = DATA.makeElement("light", "aputure-amaran-300x", 5.5, 2.5);
    l1.power = 50; l2.power = 50;
    const fake = { id: "fake-xss", kind: "gear", defId: '<i id="xss-a">z</i>', name: "t",
      x: 1.5, y: 1.5, w: 0.5, d: 0.5, h: 0.5, height: 1, rot: 0 };
    S.elements = [l1, l2, fake];
    document.getElementById("btnBilan").click();
    await new Promise(r => setTimeout(r, 250));
    const B = window.__bilan || {};
    const html = document.getElementById("bilanBody").innerHTML;
    const out = {
      totV: B.totV, vmH: B.vmH, vmDay: B.vmDay, wh: wh,
      vmHAttente: +(2 * wh * 0.9 / 300).toFixed(2),
      vmDayAttente: 2 * Math.ceil(150 * 8 / (wh * 0.9)),
      xssEsc: html.indexOf("&lt;i") >= 0,
      xssRaw: !!document.querySelector('#bilanBody i#xss-a'),
    };
    S.elements = [l1, l2]; /* fake retiré avant tout rendu */
    return JSON.stringify(out);
  })()`));
  console.log("-- 4 : (l) vmH/vmDay Wh réels + (h) esc checklist --");
  console.log("   ", JSON.stringify(p4));

  /* ── Phase 5 : (j) __chemins suit le déplacement sans fenêtre ── */
  const p5 = parseOr(await evalJs(`(async function () {
    const S = UI.scene;
    const subj = window.__subj0;
    const cam = DATA.makeElement("camera", "sony-fx6", 4, 0.8);
    const bag = DATA.makeElement("gear", "ref-ll-91", 4, 2);
    bag.height = 0.1; /* matériel au sol (GEAR_H absent → el.height) */
    S.elements = [subj, cam, bag];
    UI.requestRender();
    await new Promise(r => setTimeout(r, 300));
    const n1 = window.__chemins ? window.__chemins.nWarn : null;
    bag.x = 1.5; /* hors couloir — deux rendus sans attente de 300 ms */
    UI.requestRender();
    await new Promise(r => setTimeout(r, 60));
    UI.requestRender();
    await new Promise(r => setTimeout(r, 200));
    const n2 = window.__chemins ? window.__chemins.nWarn : null;
    return JSON.stringify({ n1: n1, n2: n2 });
  })()`));
  console.log("-- 5 : (j) __chemins.nWarn suit le déplacement (cache à signatures) --");
  console.log("   ", JSON.stringify(p5));

  /* ── Verdict ── */
  const checks = [
    ["0 ace-25c en P (g)", p0.ace === "P"],
    ["0 halo-300x en S (e)", p0.halo === "S"],
    ["0 markShadowsDirty existe (j)", p0.markShadows === true],
    ["0 vm-98 = 98 Wh", p0.vm98wh === 98],
    ["0 round-trip accents+emoji (k)", p0.roundtrip === true],
    ["0 encode neuf = octets legacy (k)", p0.legacySame === true],
    ["0 decode lien legacy (k)", p0.legacyDecode === true],
    ["1 (a) setRow ok", p1.r === "ok"],
    ["1 (a) defId avant ls-600d", p1.defAvant === "aputure-ls-600d"],
    ["1 (a) defId suit le modèle", p1.defApres === "aputure-amaran-60d" && p1.modelApres === "aputure-amaran-60d"],
    ["2 (b) C-stand row Hauteur", p2.csHauteur === true],
    ["2 (b) C-stand row Réflecteur", p2.csRefl === true],
    ["2 (d) trépied row Étiquette exacte", p2.tpEtiq === true],
    ["3 (c) preview posée au clic", p3.prevSet === true],
    ["3 (c) cam → subj.camId vidé", p3.camDel.subjCamId === ""],
    ["3 (c) cam → shot filtré", p3.camDel.shots === 1],
    ["3 (c) cam → 4 éléments", p3.camDel.n === 4],
    ["3 (c) pied → refl.standId vidé", p3.standDel.reflStandId === ""],
    ["3 (c) pied → 3 éléments", p3.standDel.n === 3],
    ["3 (c) preview2 posée", p3.prevSet2 === true],
    ["3 (c)/(i) sujet → preview null", p3.subjDel.preview === null],
    ["3 (c)/(i) sujet → 2 éléments", p3.subjDel.n === 2],
    ["3 (i) undo → 3 éléments + sujet", p3.undone.n === 3 && p3.undone.subjBack === true],
    ["3 (i) undo → preview toujours null", p3.undone.preview === null],
    ["4 (l) totV = 300", p4.totV === 300],
    ["4 (l) vmH = Wh réels", p4.vmH === p4.vmHAttente],
    ["4 (l) vmH ≠ ancienne constante", p4.vmH !== +(98 * 0.9 / 300).toFixed(2)],
    ["4 (l) vmDay par lumière", p4.vmDay === p4.vmDayAttente],
    ["4 (h) checklist échappée", p4.xssEsc === true],
    ["4 (h) aucun élément injecté", p4.xssRaw === false],
    ["5 (j) nWarn ≥ 1 dans le couloir", p5.n1 >= 1],
    ["5 (j) nWarn = 0 après déplacement", p5.n2 === 0],
    ["5 (j) aucune erreur page", pageErrors.length === 0],
  ];
  let bad = 0;
  for (const [nom, ok] of checks) {
    if (!ok) { bad++; console.log("   ÉCHEC : " + nom); }
  }
  if (pageErrors.length) console.log("   ERREURS PAGE : " + JSON.stringify(pageErrors.slice(0, 4)));
  console.log(bad === 0
    ? "== OK : audit a→l — defId modèle, C-stand/Étiquette, deleteEl orphelins + undo, bilan Wh réels + esc, encodage URL compatible, chemins à signatures — " + checks.length + " vérifs =="
    : "== ÉCHEC : " + bad + "/" + checks.length + " vérifs ==");
  ch.kill();
  process.exit(bad === 0 ? 0 : 1);
}

main().catch(e => { console.log("FATAL: " + e.message); process.exit(1); });