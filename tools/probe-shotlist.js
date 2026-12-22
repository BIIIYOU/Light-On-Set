/* probe-shotlist.js — §5.5 Shot list multi-cadrages (2026-12-20)
   Phase 0 (node/vm) : newScene → shots [], sanitize garbage → [],
                       sanitize tableau pourri → ids valides, champs coerceés.
   Phase A  (CDP)    : bouton « 🎬 Cadrages » → modale ; + Ajouter ×2 ;
                       ligne 1 : nom + notes édités, caméra choisie → taille
                       AUTO recalculée (shotSizeOf) ; window.__shots === 2.
   Phase B  (CDP)    : « 🖨 Imprimer » (window.print mocké) → #shotPrint
                       contient la liste (nom, notes, « Cam 1 », scène) ;
                       persistance : rechargement → 2 lignes, nom/notes
                       conservés (sanitize au chargement).
   Erreurs page : Log.enable (level error).
   Port 9372, profil .chrome-probeshotlist. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9372;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeshotlist");

/* Profil neuf à chaque run (2026-12-22, régression reg15) : sans
   rmSync, la scène et les cadrages du run précédent traînent dans le
   localStorage — probe-shotlist comptait 4 cadrages au lieu de 2 et
   probe-arms trouvait sa caméra absente (failures de résidu, pas de
   l'app). Même garde que tools/probe-insp-mobile.js. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : modèle de scène (node/vm) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  for (const f of ["js/data.js", "js/lighting.js", "js/scene.js"]) {
    vm.runInContext(fs.readFileSync(path.join(DIR, f), "utf8"), ctx);
  }
  return vm.runInContext(`
    const s0 = Scene.newScene("t");
    const shotsNew = Array.isArray(s0.shots) && s0.shots.length === 0;
    const g1 = Scene.sanitize({ name: "x", elements: [], shots: "garbage" });
    const g2 = Scene.sanitize({ name: "x", elements: [], shots: [
      { id: "a", nom: 7, camId: 5, taille: null, notes: "ok" },
      { nom: "sans id" },
      { id: "b", nom: "Bon", camId: "c1", taille: "Buste", notes: "" },
    ] });
    JSON.stringify({
      shotsNew,
      g1n: g1 && g1.shots.length,
      g2: g2.shots,
    });
  `, ctx);
}

async function main() {
  const p0 = JSON.parse(phase0());
  console.log("-- 0 : modèle scène (vm) --");
  console.log("   ", JSON.stringify(p0));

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

  /* ── Phase A : modale — ajouter, éditer, taille auto ── */
  const pA = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("btnShots").click();
    await sleep(350);
    const root = document.getElementById("modalRoot");
    const modal = document.getElementById("modalShots");
    const open = !root.classList.contains("hidden") && !modal.classList.contains("hidden");
    /* 2 cadrages */
    document.getElementById("btnShotAdd").click(); await sleep(250);
    document.getElementById("btnShotAdd").click(); await sleep(250);
    const rows = document.querySelectorAll("#shotsBody .shot-row");
    const nRows = rows.length;
    /* ligne 1 : nom + notes + caméra → taille auto */
    const S = UI.scene;
    const r0 = rows[0];
    const nom = r0.querySelector(".shot-nom");
    nom.value = "Plan serré profil";
    nom.dispatchEvent(new Event("change"));
    const notes = r0.querySelector(".shot-notes");
    notes.value = "85 mm, focus manuel";
    notes.dispatchEvent(new Event("change"));
    const camSel = r0.querySelector(".shot-cam");
    const cam = S.elements.find(e => e.kind === "camera");
    camSel.value = cam.id;
    camSel.dispatchEvent(new Event("change"));
    await sleep(150);
    const subj = S.elements.find(e => e.kind === "subject");
    const fov = Light.fovOf(cam);
    const dd = Math.hypot(cam.x - subj.x, cam.y - subj.y);
    const expect = Light.shotSizeOf(2 * dd * Math.tan(fov.v / 2));
    const got = r0.querySelector(".shot-taille").value;
    return JSON.stringify({
      open, nRows,
      nShots: window.__shots,
      camId: cam.id,
      expect, got, tailleOk: got.toLowerCase() === expect.toLowerCase() && expect !== "",
      shot0: S.shots[0],
    });
  })()`));
  console.log("-- A : modale cadrages (ouvrir, ajouter, éditer, taille auto) --");
  console.log("   ", JSON.stringify(pA));

  /* ── Phase B : impression + persistance après rechargement ── */
  const pB = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    /* window.print mocké (no-op en headless) */
    let printCalled = 0;
    const origPrint = window.print;
    window.print = () => { printCalled++; };
    document.getElementById("btnShotPrint").click();
    window.print = origPrint;
    const sp = document.getElementById("shotPrint");
    const spTxt = sp ? sp.textContent : "";
    return JSON.stringify({
      printCalled,
      hasTitle: spTxt.indexOf("Shot list") >= 0,
      hasScene: spTxt.indexOf("Interview") >= 0,
      hasNom: spTxt.indexOf("Plan serré profil") >= 0,
      hasNotes: spTxt.indexOf("85 mm, focus manuel") >= 0,
      hasCam: spTxt.indexOf("Cam 1") >= 0,
    });
  })()`));
  console.log("-- B : impression régie (#shotPrint) --");
  console.log("   ", JSON.stringify(pB));

  /* Persistance : debounce 900 ms → on attend, puis rechargement complet */
  await sleep(1400);
  await send("Page.navigate", { url: URL });
  await sleep(3400);

  const pC = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById("btnShots").click();
    await sleep(350);
    const rows = document.querySelectorAll("#shotsBody .shot-row");
    const r0 = rows[0];
    return JSON.stringify({
      nRows: rows.length,
      nom0: r0 ? r0.querySelector(".shot-nom").value : "",
      notes0: r0 ? r0.querySelector(".shot-notes").value : "",
      cam0: r0 ? r0.querySelector(".shot-cam").value : "",
      taille0: r0 ? r0.querySelector(".shot-taille").value : "",
    });
  })()`));
  console.log("-- C : persistance après rechargement --");
  console.log("   ", JSON.stringify(pC));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const g2ok = p0.g2 && p0.g2.length === 2 &&
    p0.g2[0].id === "a" && p0.g2[0].nom === "" && p0.g2[0].notes === "ok" &&
    p0.g2[1].id === "b" && p0.g2[1].taille === "Buste";
  const ok =
    p0.shotsNew === true && p0.g1n === 0 && g2ok &&
    pA.open === true && pA.nRows === 2 && pA.nShots === 2 && pA.tailleOk === true &&
    pA.shot0 && pA.shot0.nom === "Plan serré profil" && pA.shot0.notes === "85 mm, focus manuel" &&
    pB.printCalled === 1 && pB.hasTitle && pB.hasScene && pB.hasNom && pB.hasNotes && pB.hasCam &&
    pC.nRows === 2 && pC.nom0 === "Plan serré profil" && pC.notes0 === "85 mm, focus manuel" &&
    pC.cam0 === pA.camId && pC.taille0 === pA.got &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : shot list (modèle, modale, impression, persistance)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });