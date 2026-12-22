/* probe-portes.js — Multi-portés du sujet (2026-12-20)
   Phase 0 (node/vm) : makeElement subject → carried [] (tableau), CARRIED 9.
   Phase A  (CDP)    : migration localStorage — carried STRING « guitare-acou »
                       écrit dans le store puis rechargement (Page.navigate) →
                       sanitize migre en tableau ; puis garbage (doublons, id
                       inconnu, nombre) → ids valides uniques conservés.
   Phase B  (CDP)    : multi-dessins — bodyMode (camLink + recul) [] vs 2 objets
                       vs 3 ; plan 2D 4 objets vs [] ; vue 3D 3 objets vs [].
   Phase C  (CDP)    : inspecteur — clic sujet, ligne « Objets portés »,
                       9 cases .car-chip, état coché reflète carried,
                       cb.click() harmonica → carried scène mis à jour.
   Erreurs page : Log.enable (level error).
   Port 9369, profil .chrome-probeportes. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9369;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probeportes");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 0 : données (node/vm, sans navigateur) ── */
function phase0() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  const D = vm.runInContext("DATA", ctx);
  const el = D.makeElement("subject", "sub-solo", 2, 3);
  return {
    carriedIsArr: Array.isArray(el.carried),
    carriedLen: el.carried.length,
    nCarried: D.CARRIED.length,
    micOk: !!D.carriedById["mic-main"],
  };
}

async function main() {
  const p0 = phase0();
  console.log("-- 0 : data.js (vm) --");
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

  /* ── Phase A : migration string → tableau (localStorage + rechargement) ── */
  const writeCarried = val => `(async () => {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    subj.carried = ${val};
    let store = null;
    try { store = JSON.parse(localStorage.getItem("lumaplans:v1") || "null"); } catch (e) {}
    if (!store || !store.scenes) store = { current: S.id, scenes: {} };
    store.scenes[S.id] = S;
    store.current = S.id;
    localStorage.setItem("lumaplans:v1", JSON.stringify(store));
    return "ecrit:" + String(subj.carried);
  })()`;
  const readCarried = `(() => {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const c = subj.carried;
    return JSON.stringify({
      isArr: Array.isArray(c),
      type: typeof c,
      val: Array.isArray(c) ? c.join(",") : String(c),
    });
  })()`;

  const wA1 = await evalJs(writeCarried(`"guitare-acou"`));
  await send("Page.navigate", { url: URL });
  await sleep(3200);
  const pA1 = parseOr(await evalJs(readCarried));

  const wA2 = await evalJs(writeCarried(`["mic-main", "mic-main", "zzz", 7, "violon"]`));
  await send("Page.navigate", { url: URL });
  await sleep(3200);
  const pA2 = parseOr(await evalJs(readCarried));

  /* ── Phase B : multi-dessins (bodyMode, plan 2D, vue 3D) ── */
  const pB = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cam = S.elements.find(e => e.kind === "camera");
    if (!subj || !cam) return JSON.stringify({ err: "sujet ou caméra manquant" });
    const pv = document.getElementById("subjectPreview");
    const gPv = pv.getContext("2d", { willReadFrequently: true });
    const cv = document.getElementById("plan");
    const gCv = cv.getContext("2d", { willReadFrequently: true });
    const snapPv = () => gPv.getImageData(0, 0, pv.width, pv.height).data;
    const snapCv = () => gCv.getImageData(0, 0, cv.width, cv.height).data;
    const diff = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 16) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    /* B1 — bodyMode : camLink + recul le long de l'axe */
    const camX0 = cam.x, camY0 = cam.y, camId0 = subj.camId || "";
    subj.camId = cam.id;
    subj.carried = [];
    const fov = Light.fovOf(cam);
    const need = (subj.headR || 0.105) * 2.3 / 0.15 / (2 * Math.tan(fov.v / 2));
    const dx = cam.x - subj.x, dy = cam.y - subj.y;
    const d0 = Math.hypot(dx, dy) || 1;
    const dn = Math.max(d0 * 2.6, need);
    cam.x = +(subj.x + dx / d0 * dn).toFixed(2);
    cam.y = +(subj.y + dy / d0 * dn).toFixed(2);
    document.getElementById("pvFace").click();
    UI.requestRender(); await sleep(500);
    const s0 = snapPv();
    subj.carried = ["guitare-acou", "mic-main"]; UI.requestRender(); await sleep(400);
    const s1 = snapPv();
    subj.carried = ["guitare-acou", "mic-main", "violon"]; UI.requestRender(); await sleep(400);
    const s2 = snapPv();
    const dBody1 = diff(s0, s1), dBody2 = diff(s1, s2);
    const headFrac = +((subj.headR * 2.3) / (2 * dn * Math.tan(fov.v / 2))).toFixed(3);
    /* restauration caméra */
    subj.carried = []; subj.camId = camId0;
    cam.x = camX0; cam.y = camY0;
    UI.requestRender(); await sleep(400);
    /* B2 — plan 2D : 4 objets vs aucun */
    const q0 = snapCv();
    subj.carried = ["mic-main", "mic-perche", "guitare-acou", "violon"];
    UI.requestRender(); await sleep(400);
    const q1 = snapCv();
    const dPlan = diff(q0, q1);
    subj.carried = []; UI.requestRender(); await sleep(300);
    /* B3 — vue 3D : 3 objets vs aucun */
    document.getElementById("pv3d").click(); await sleep(500);
    const t0 = snapCv();
    subj.carried = ["guitare-acou", "mic-main", "violon"];
    UI.requestRender(); await sleep(400);
    const t1 = snapCv();
    const d3d = diff(t0, t1);
    subj.carried = []; UI.requestRender(); await sleep(300);
    document.getElementById("pvFace").click(); await sleep(300);
    return JSON.stringify({ dn: +dn.toFixed(2), headFrac, dBody1, dBody2, dPlan, d3d });
  })()`));

  /* ── Phase C : inspecteur — cases à cocher ── */
  const pC = parseOr(await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    subj.carried = ["mic-main", "violon"];
    UI.requestRender(); await sleep(250);
    const cv = document.getElementById("plan");
    const rect = cv.getBoundingClientRect();
    const v = UI.view;
    const cx = rect.left + (subj.x * v.scale + v.ox);
    const cy = rect.top + (subj.y * v.scale + v.oy);
    for (const t of ["pointerdown", "pointerup"]) {
      cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
        button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    }
    await sleep(450);
    const insp = document.getElementById("inspector") || { textContent: "" };
    const chips = Array.from(document.querySelectorAll(".car-chip input"));
    const nChecked = chips.filter(c => c.checked).length;
    const before = subj.carried.join(",");
    let harm = null;
    for (const c of chips) {
      if (c.parentElement.textContent.trim().toLowerCase().indexOf("harmonica") >= 0) harm = c;
    }
    if (harm) harm.click();
    await sleep(450);
    const after = subj.carried.join(",");
    return JSON.stringify({
      type: (document.getElementById("inspectorType") || {}).textContent,
      hasRow: insp.textContent.indexOf("Objets portés") >= 0,
      nChips: chips.length,
      nChecked,
      before,
      after,
      harmFound: !!harm,
    });
  })()`));

  console.log("-- A : migration string → tableau --");
  console.log("    écriture 1:", String(wA1).slice(0, 60));
  console.log("    A1:", JSON.stringify(pA1));
  console.log("    écriture 2:", String(wA2).slice(0, 60));
  console.log("    A2:", JSON.stringify(pA2));
  console.log("-- B : multi-dessins --");
  console.log("   ", JSON.stringify(pB));
  console.log("-- C : inspecteur --");
  console.log("   ", JSON.stringify(pC));
  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const ok =
    p0.carriedIsArr === true && p0.carriedLen === 0 && p0.nCarried === 9 && p0.micOk === true &&
    pA1.isArr === true && pA1.val === "guitare-acou" &&
    pA2.isArr === true && pA2.val === "mic-main,violon" &&
    pB.headFrac < 0.16 && pB.dBody1 > 60 && pB.dBody2 > 40 && pB.dPlan > 12 && pB.d3d > 40 &&
    pC.type === "Sujet" && pC.hasRow && pC.nChips === 9 && pC.harmFound === true &&
    pC.nChecked === 2 && pC.before === "mic-main,violon" &&
    pC.after === "mic-main,violon,harmonica" &&
    pageErrors.length === 0;
  console.log(ok ? "== OK : multi-portés (migration, bodyMode, plan, 3D, inspecteur)" : "== ÉCHEC");
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });