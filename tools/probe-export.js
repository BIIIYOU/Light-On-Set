/* probe-export.js — exports multi-formats (item 11, 2026-12-20)
   Espions installés après le boot : URL.createObjectURL (blob capturé),
   HTMLAnchorElement.prototype.click (fichiers download capturés),
   window.print (compteur ; printZone remplit la zone avant l'appel).
   Phase 1 : bouton Dossier dans la toolbar (après Fiche) + modale Bilan
             (boutons PDF/CSV, contenu, __bilan).
   Phase 2 : CSV bilan — nom, BOM, en-tête, nombre de lignes.
   Phase 3 : Cadrages — boutons CSV/PDF, CSV shot list, #shotPrint rempli.
   Phase 4 : Matériel — boutons CSV/PDF, CSV checklist, #matPrint rempli.
   Phase 5 : Dossier technique — __dossier (captures plan+radar), sections,
             table des positions, pas-à-pas, PDF (#dossierPrint), CSV
             positions, PNG plan, PNG radar.
   Phase 6 : hub Export (2026-12-21) — btnExport ouvre modalExport (7
             boutons), JPG plan (dataURL image/jpeg), JSON scène, CSV
             positions.
   Erreurs page : Log.enable (level error).
   Port 9385, profil .chrome-probeexport. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9385;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeexport");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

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
  const parseOr = async raw => {
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) {
      console.log("  RAW: " + String(raw).slice(0, 500));
      try {
        const st = await evalJs(`JSON.stringify({ expErr: window.__expErr || [], printed: (window.__exp || {}).printed, dls: ((window.__exp || {}).dls || []).map(d => d.name) })`);
        console.log("  ÉTAT: " + String(st).slice(0, 700));
      } catch (e) { /* profil mort */ }
      ch.kill(); process.exit(1);
    }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  /* Espions : blobs, fichiers téléchargés, window.print */
  const p0 = await parseOr(await evalJs(`(function () {
    window.__exp = { blobs: [], dls: [], printed: 0 };
    URL.createObjectURL = function (b) { window.__exp.blobs.push(b); return "blob:spy/" + window.__exp.blobs.length; };
    URL.revokeObjectURL = function () {};
    const origClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.download) { window.__exp.dls.push({ name: this.download, href: String(this.href) }); return; }
      return origClick.apply(this, arguments);
    };
    window.print = function () { window.__exp.printed++; };
    window.__expRead = function (i) { return window.__exp.blobs[i].text(); };
    window.__expBuf = function (i) { return window.__exp.blobs[i].arrayBuffer(); };
    window.__expErr = [];
    window.addEventListener("error", ev => { window.__expErr.push(String(ev.message).slice(0, 200)); });
    return JSON.stringify({ installed: true });
  })()`));
  console.log("-- 0 : espions --");
  console.log("   ", JSON.stringify(p0));

  const p1 = await parseOr(await evalJs(`(function () {
    const btn = document.getElementById("btnDossier");
    const out = { dossierTxt: btn ? btn.textContent.trim() : null, afterFiche: false };
    if (btn) {
      const fiche = document.getElementById("btnFiche");
      out.afterFiche = !!(btn.compareDocumentPosition(fiche) & Node.DOCUMENT_POSITION_PRECEDING);
    }
    document.getElementById("btnBilan").click();
    out.bilanOpen = !document.getElementById("modalRoot").classList.contains("hidden");
    out.hasPrint = !!document.getElementById("btnBilanPrint");
    out.hasCsv = !!document.getElementById("btnBilanCsv");
    out.secs = document.querySelectorAll("#bilanBody .bil-sec").length;
    out.hasTable = !!document.querySelector("#bilanBody .bil-t");
    out.bilanN = window.__bilan ? window.__bilan.n : -1;
    return JSON.stringify(out);
  })()`));
  console.log("-- 1 : toolbar Dossier + modale Bilan --");
  console.log("   ", JSON.stringify(p1));

  const p2 = await parseOr(await evalJs(`(async function () {
    window.__exp.dls.length = 0;
    document.getElementById("btnBilanCsv").click();
    const dl = window.__exp.dls[0] || {};
    const idx = parseInt(String(dl.href).replace("blob:spy/", ""), 10);
    /* BOM lu en octets : blob.text() décode en UTF-8 et avale le BOM */
    const buf = idx > 0 ? new Uint8Array(await window.__expBuf(idx - 1)) : new Uint8Array();
    const txt = idx > 0 ? await window.__expRead(idx - 1) : "";
    return JSON.stringify({
      name: dl.name || "",
      bom: buf[0] === 0xEF && buf[1] === 0xBB && buf[2] === 0xBF,
      head: txt.slice(0, 80),
      lines: txt.split("\\r\\n").length,
      len: txt.length,
    });
  })()`));
  console.log("-- 2 : CSV bilan (BOM, en-tête, lignes) --");
  console.log("   ", JSON.stringify(p2));

  const p3 = await parseOr(await evalJs(`(async function () {
    const out = {};
    document.getElementById("btnShots").click();
    out.open = !document.getElementById("modalRoot").classList.contains("hidden");
    out.hasCsv = !!document.getElementById("btnShotCsv");
    out.hasPrint = !!document.getElementById("btnShotPrint");
    window.__exp.dls.length = 0;
    document.getElementById("btnShotCsv").click();
    const dl = window.__exp.dls[0] || {};
    out.csvName = dl.name || "";
    const idx = parseInt(String(dl.href).replace("blob:spy/", ""), 10);
    const txt = idx > 0 ? await window.__expRead(idx - 1) : "";
    out.csvHead = txt.slice(0, 60);
    const before = window.__exp.printed;
    document.getElementById("btnShotPrint").click();
    out.printed = window.__exp.printed - before;
    const sp = document.getElementById("shotPrint");
    out.hasShotList = !!sp && sp.innerHTML.indexOf("Shot list") >= 0;
    return JSON.stringify(out);
  })()`));
  console.log("-- 3 : Cadrages — CSV + impression --");
  console.log("   ", JSON.stringify(p3));

  const p4 = await parseOr(await evalJs(`(async function () {
    const out = {};
    document.getElementById("btnMateriel").click();
    out.open = !document.getElementById("modalRoot").classList.contains("hidden");
    out.hasCsv = !!document.getElementById("btnMatCsv");
    out.hasPrint = !!document.getElementById("btnMatPrint");
    window.__exp.dls.length = 0;
    document.getElementById("btnMatCsv").click();
    const dl = window.__exp.dls[0] || {};
    out.csvName = dl.name || "";
    const idx = parseInt(String(dl.href).replace("blob:spy/", ""), 10);
    const txt = idx > 0 ? await window.__expRead(idx - 1) : "";
    out.csvHead = txt.slice(0, 60);
    const before = window.__exp.printed;
    document.getElementById("btnMatPrint").click();
    out.printed = window.__exp.printed - before;
    const mp = document.getElementById("matPrint");
    out.hasBoxes = !!mp && (mp.innerHTML.indexOf("☐") >= 0 || mp.innerHTML.indexOf("☑") >= 0);
    return JSON.stringify(out);
  })()`));
  console.log("-- 4 : Matériel — CSV + impression --");
  console.log("   ", JSON.stringify(p4));

  const p5 = await parseOr(await evalJs(`(async function () {
    const out = {};
    document.getElementById("btnDossier").click();
    out.open = !document.getElementById("modalRoot").classList.contains("hidden");
    const D = window.__dossier || {};
    out.nEls = D.nEls; out.nRows = D.nRows; out.nLights = D.nLights; out.nCams = D.nCams;
    out.hasPlan = D.hasPlan; out.hasRadar = D.hasRadar;
    out.planLen = D.planLen; out.radarLen = D.radarLen;
    const body = document.getElementById("dossierBody");
    out.secs = body.querySelectorAll(".bil-sec").length;
    out.steps = body.querySelectorAll(".ds-step").length;
    out.imgs = body.querySelectorAll("img.fiche-plan").length;
    out.rows = body.querySelectorAll(".sp-t tbody tr").length;
    out.hasPdf = !!document.getElementById("btnDossierPdf");
    out.hasPlanBtn = !!document.getElementById("btnDossierPlan");
    out.hasRadarBtn = !!document.getElementById("btnDossierRadar");
    out.hasCsvBtn = !!document.getElementById("btnDossierCsv");
    const before = window.__exp.printed;
    document.getElementById("btnDossierPdf").click();
    out.printed = window.__exp.printed - before;
    const dp = document.getElementById("dossierPrint");
    out.printTxt = !!dp && dp.innerHTML.indexOf("Dossier technique") >= 0;
    window.__exp.dls.length = 0;
    document.getElementById("btnDossierCsv").click();
    const dl = window.__exp.dls[0] || {};
    out.csvName = dl.name || "";
    const idx = parseInt(String(dl.href).replace("blob:spy/", ""), 10);
    const txt = idx > 0 ? await window.__expRead(idx - 1) : "";
    out.csvLines = txt.split("\\r\\n").length;
    out.csvHead = txt.slice(0, 60);
    window.__lastPng = null; window.__lastRadarPng = null;
    document.getElementById("btnDossierPlan").click();
    out.pngName = (window.__lastPng || {}).name || "";
    out.pngLen = (window.__lastPng || {}).len || 0;
    document.getElementById("btnDossierRadar").click();
    out.radarPngName = (window.__lastRadarPng || {}).name || "";
    out.radarPngLen = (window.__lastRadarPng || {}).len || 0;
    return JSON.stringify(out);
  })()`));
  console.log("-- 5 : Dossier technique (captures, sections, PDF, CSV, PNG) --");
  console.log("   ", JSON.stringify(p5));

  const p6 = await parseOr(await evalJs(`(async function () {
    const out = {};
    document.getElementById("btnExport").click();
    out.open = !document.getElementById("modalRoot").classList.contains("hidden");
    out.expOpen = !document.getElementById("modalExport").classList.contains("hidden");
    out.nBtns = document.querySelectorAll("#modalExport .mbtn").length;
    window.__lastJpg = null;
    document.getElementById("btnExpJpgPlan").click();
    out.jpgName = (window.__lastJpg || {}).name || "";
    out.jpgLen = (window.__lastJpg || {}).len || 0;
    window.__exp.dls.length = 0;
    document.getElementById("btnExpJson").click();
    const dl = window.__exp.dls[0] || {};
    out.jsonName = dl.name || "";
    const idx = parseInt(String(dl.href).replace("blob:spy/", ""), 10);
    out.jsonHead = idx > 0 ? (await window.__expRead(idx - 1)).slice(0, 1) : "";
    window.__exp.dls.length = 0;
    document.getElementById("btnExpCsvPos").click();
    out.csvName = (window.__exp.dls[0] || {}).name || "";
    return JSON.stringify(out);
  })()`));
  console.log("-- 6 : hub Export (modale, JPG plan, JSON, CSV) --");
  console.log("   ", JSON.stringify(p6));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");
  const expErrRaw = await evalJs(`JSON.stringify(window.__expErr || [])`);
  const expErrs = typeof expErrRaw === "string" && !expErrRaw.startsWith("EVAL-ERROR")
    ? JSON.parse(expErrRaw) : ["<erreur de lecture>"];
  console.log("   window.onerror:", expErrs.length ? expErrs.join(" | ") : "aucune");

  const ok =
    p0.installed === true &&
    p1.dossierTxt && p1.dossierTxt.indexOf("Dossier") >= 0 &&
    p1.afterFiche === true && p1.bilanOpen === true &&
    p1.hasPrint === true && p1.hasCsv === true &&
    p1.secs >= 2 && p1.hasTable === true && p1.bilanN >= 1 &&
    p2.name.endsWith("-bilan.csv") && p2.bom === true &&
    p2.head.indexOf("Lumière;Alimentation") >= 0 &&
    p2.lines >= p1.bilanN + 1 &&
    p3.open === true && p3.hasCsv === true && p3.hasPrint === true &&
    p3.csvName.endsWith("-shotlist.csv") && p3.csvHead.indexOf("Prise;Caméra") >= 0 &&
    p3.printed >= 1 && p3.hasShotList === true &&
    p4.open === true && p4.hasCsv === true && p4.hasPrint === true &&
    p4.csvName.endsWith("-materiel.csv") && p4.csvHead.indexOf("Section;Article") >= 0 &&
    p4.printed >= 1 && p4.hasBoxes === true &&
    p5.open === true && p5.nEls > 0 && p5.nRows === p5.nEls &&
    p5.hasPlan === true && p5.hasRadar === true &&
    p5.planLen > 20000 && p5.radarLen > 20000 &&
    p5.secs >= 8 && p5.steps >= 1 && p5.imgs === 2 && p5.rows === p5.nRows &&
    p5.hasPdf === true && p5.hasPlanBtn === true && p5.hasRadarBtn === true && p5.hasCsvBtn === true &&
    p5.printed === 1 && p5.printTxt === true &&
    p5.csvName.endsWith("-positions.csv") && p5.csvHead.indexOf("N°;Type;Élément") >= 0 &&
    p5.csvLines === p5.nRows + 1 &&
    p5.pngName.endsWith(".png") && p5.pngLen > 20000 &&
    p5.radarPngName.endsWith("-radar.png") && p5.radarPngLen > 20000 &&
    p6.open === true && p6.expOpen === true && p6.nBtns === 7 &&
    p6.jpgName.endsWith(".jpg") && p6.jpgLen > 10000 &&
    p6.jsonName.endsWith(".json") && p6.jsonHead === "{" &&
    p6.csvName.endsWith("-positions.csv") &&
    pageErrors.length === 0 && expErrs.length === 0;
  console.log(ok
    ? "== OK : exports multi-formats — Bilan/Cadrages/Matériel (PDF+CSV), Dossier technique (PDF+PNG plan+PNG radar+CSV), Radar PNG, hub Export (modale, JPG plan, JSON, CSV)"
    : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });