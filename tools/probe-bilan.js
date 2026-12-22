/* probe-bilan.js — bilan électrique & checklist plateau (nuit 2026-12-20)
   Phase 1 (node/vm) : les ids des listes PWR_V / PWR_P existent tous au
   catalogue LIGHTS ; points de contrôle d'alimentation (S/V/P).
   Phase 2 (CDP)     : scène contrôlée (4 lumières de watts connus dont une
   éteinte, 3 matériels dont 2 pieds sans lest), clic sur #btnBilan,
   comparaison de window.__bilan aux valeurs calculées à la main et du DOM
   (lignes, ligne éteinte, avertissement lest, sections).
   Erreurs page : Log.enable (level error).
   Port 9359, profil .chrome-probebilan. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9359;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probebilan");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 1 : listes d'alimentation côté node ── */
function phase1() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  const D = vm.runInContext("DATA", ctx);
  const inconnus = D.PWR_V.concat(D.PWR_P).filter(id => !D.lightById[id]);
  const spots = [
    ["aputure-ls-600d", "S"], ["arri-m56", "S"], ["fresnel-1k", "S"], ["amaran-ray-360c", "S"],
    ["aputure-amaran-100x", "V"], ["profoto-d2", "V"], ["nanlite-pavoslim-60c", "V"],
    ["nanlite-pavotube-30c", "P"], ["godox-ml60b", "P"], ["aputure-mc", "P"],
  ];
  const mauvais = spots.filter(([id, w]) => D.pwrOf(id) !== w).map(([id, w]) => id + " attendu " + w + " lu " + D.pwrOf(id));
  const nV = D.LIGHTS.filter(l => D.pwrOf(l.id) === "V").length;
  const nP = D.LIGHTS.filter(l => D.pwrOf(l.id) === "P").length;
  console.log("-- Phase 1 : alimentation --");
  console.log("   catalogue :", D.LIGHTS.length, "lumières · V:", nV, "· P:", nP, "· S:", D.LIGHTS.length - nV - nP);
  console.log("   ids inconnus dans PWR_V/PWR_P :", inconnus.length ? inconnus.join(" ") : "aucun");
  console.log("   points de contrôle :", mauvais.length ? mauvais.join(" | ") : mauvais.length === 0 ? "10/10 ok" : "");
  return { inconnus, mauvais, nV, nP };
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
  const out = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const mkL = (defId, x, y, power, on) => {
      const el = DATA.makeElement("light", defId, x, y);
      el.power = power; el.on = on; return el;
    };
    const mkG = (defId, x, y) => DATA.makeElement("gear", defId, x, y);
    S.elements = [
      mkL("aputure-ls-600d", 3, 2, 100, true),     /* S   600 W × 100 % =  600 */
      mkL("aputure-amaran-100x", 4, 2, 50, true),  /* V   100 W ×  50 % =   50 */
      mkL("fresnel-1k", 5, 2, 100, true),          /* S  1000 W × 100 % = 1000 */
      mkL("fresnel-2k", 6, 2, 80, false),          /* S  1000 W éteinte  =    0 */
      mkG("c-stand", 2, 4), mkG("boom", 2.6, 4), mkG("reflector", 7, 4),
    ];
    UI.requestRender(); await new Promise(r => setTimeout(r, 200));
    const btn = document.getElementById("btnBilan");
    const hasOC = !!(btn && btn.onclick);
    let clickErr = "";
    if (btn) {
      if (hasOC) { try { btn.onclick(); } catch (e) { clickErr = String((e && e.message) || e); } }
      else btn.click();
    }
    await new Promise(r => setTimeout(r, 150));
    const secs = [...document.querySelectorAll("#bilanBody .bil-sec")].map(e => e.textContent);
    return JSON.stringify({
      bilan: window.__bilan || null,
      hasOC, clickErr, btnNull: !btn,
      modalVisible: !document.getElementById("modalRoot").classList.contains("hidden"),
      rows: document.querySelectorAll("#bilanBody .bil-t tbody tr").length,
      offRows: document.querySelectorAll("#bilanBody .bil-t tr.bil-off").length,
      warn: (document.querySelector("#bilanBody .bil-warn") || { textContent: "" }).textContent,
      cards: [...document.querySelectorAll("#bilanBody .bil-tot .card")].map(c => c.textContent.replace(/\\s+/g, " ").trim()),
      secs,
      btn: !!document.getElementById("btnBilan"),
    });
  })()`));

  const EXP = { n: 4, nOn: 3, totS: 1600, totV: 50, totP: 0, tot: 1650,
                amps: 6.96, c16: 0, rest16: 1600, c32: 0, vmH: 1.76, vmDay: 5 };
  console.log("-- Phase 2 : bilan électrique --");
  console.log("   câblage :", out.hasOC ? "onclick posé" : "onclick ABSENT", "· btnNull:", out.btnNull, "· erreur clic:", out.clickErr || "—");
  console.log("   __bilan :", JSON.stringify(out.bilan));
  console.log("   attendu :", JSON.stringify(EXP));
  console.log("-- Erreurs page --", pageErrors.length ? pageErrors.join(" | ") : "aucune");
  const ecarts = Object.keys(EXP).filter(k => (out.bilan || {})[k] !== EXP[k]);
  if (ecarts.length) ecarts.forEach(k => console.log("   ÉCART " + k + " : " + out.bilan[k] + " ≠ " + EXP[k]));
  console.log("   modale :", out.modalVisible, "· bouton :", out.btn, "· lignes :", out.rows, "· éteintes :", out.offRows);
  console.log("   cartes  :", out.cards.join(" | "));
  console.log("   sections:", out.secs.join(" | "));
  console.log("   lest    :", (out.warn || "").trim() || "(aucun)");

  /* fermeture */
  await evalJs(`document.querySelector("#modalBilan .modal-close").click()`);
  await sleep(120);
  const closed = await evalJs(`document.getElementById("modalRoot").classList.contains("hidden")`);

  /* ── Phase 3 : gel → CCT estimé ── */
  const g3 = parseOr(await evalJs(`(async () => {
    const cases = [["cto", 5600, 2900, 3500], ["cto2", 5600, 4000, 4600],
                   ["ctb", 3200, 5200, 6000], ["ctb2", 3200, 4000, 4600],
                   ["216", 4300, 4250, 4350], ["none", 5600, 0, 0]];
    const res = cases.map(c => {
      const est = Light.gelCCT({ cct: c[1], gel: c[0], rgbMode: false });
      return { gel: c[0], cct: c[1], lo: c[2], hi: c[3], est, ok: est >= c[2] && est <= c[3] };
    });
    const S = UI.scene;
    const light = S.elements.find(e => e.kind === "light");
    light.gel = "cto"; light.cct = 5600;
    UI.requestRender(); await new Promise(r => setTimeout(r, 170));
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
    const inspTxt = (document.getElementById("inspector") || { textContent: "" }).textContent;
    return JSON.stringify({ res, hasHint: inspTxt.indexOf("CCT filtré") >= 0,
      hint: (inspTxt.match(/≈ [0-9]+ K [^·]*· flux [0-9]+ %/) || [""])[0] });
  })()`));
  console.log("-- Phase 3 : gel → CCT --");
  for (const r of g3.res) {
    console.log("   " + r.gel + " @" + r.cct + " K → " + r.est + " K  " + (r.ok ? "ok" : "HORS [" + r.lo + " .. " + r.hi + "]"));
  }
  console.log("   inspecteur :", g3.hasHint ? "« CCT filtré » présent — " + g3.hint : "ABSENT");

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");
  console.log("   fermeture modale :", closed === true ? "ok" : "KO");

  const ok =
    p1.inconnus.length === 0 && p1.mauvais.length === 0 &&
    ecarts.length === 0 &&
    out.modalVisible === true && out.btn === true &&
    out.rows === 4 && out.offRows === 1 &&
    /2 pieds/.test(out.warn || "") && /0 en stock/.test(out.warn || "") &&
    out.secs.length === 2 && /3 pièces/.test(out.secs[1] || "") &&
    pageErrors.length === 0 && closed === true &&
    g3.res.every(r => r.ok) && g3.hasHint;
  console.log(ok ? "== OK : bilan électrique et checklist conformes" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });