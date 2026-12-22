/* probe-alpha.js — listings alphabétiques + profils d'image (2026-12-20)
   Phase 1 (node/vm) : data.js seul — PALETTE 5 onglets triés par nom,
   lensGroups/camGroups/lightBrandGroups/profileGroups : marques triées
   + options triées dans chaque groupe ; profils 21 entrées (ids neufs
   log3g10/flog2/dlogm/gblog/ilog/pq), pictProfileById("none") → null,
   « Pas de profil » en tête de profileGroups.
   Phase 2a (CDP)    : chaque onglet de palette → .pi-name en ordre
   croissant (localeCompare fr numérique) + zéro séparateur .pal-cat-sep.
   Phase 2b (CDP)    : clic lumière → row Modèle (optgroups triés, opts
   triés), Modificateur, Gélatine (plats triés) ; Alimentation → batterie
   → row Batterie triée.
   Phase 2c (CDP)    : clic caméra → row Modèle (camGroups), Objectif
   (lensGroups), Profil d'image (profileGroups — groupe « — » ignoré).
   Phase 2d (CDP)    : clic sujet → Sexe, Coiffure, Barbe, Bras (plats
   triés) + chips Objets portés triées.
   Phase 2e (CDP)    : caméra → row Profil d'image : 1re option « Pas de
   profil » → value none → el.profile none, ligne « Profil : » masquée à
   l'inspecteur ; retour logc3 → ligne de nouveau présente.
   Erreurs page : Log.enable (level error).
   Port 9380, profil .chrome-probealpha. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const PORT = 9380;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probealpha");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Phase 1 : catalogue trié côté node ── */
function phase1() {
  const ctx = vm.createContext({ console });
  vm.runInContext(fs.readFileSync(path.join(DIR, "js", "data.js"), "utf8"), ctx);
  const DATA = vm.runInContext("DATA", ctx);

  const sorted = arr => arr.every((v, i) => !i
    || String(arr[i - 1]).localeCompare(String(v), "fr", { numeric: true }) <= 0);

  const pal = DATA.PALETTE.map(p => ({
    tab: p.tab, n: p.items.length, sorted: sorted(p.items.map(it => it.name)),
  }));
  const groups = {};
  for (const k of ["lensGroups", "camGroups", "lightBrandGroups", "profileGroups"]) {
    const g = DATA[k];
    groups[k] = {
      n: g.length,
      brands: g.map(x => x[0]),
      brandsSorted: sorted(g.map(x => x[0]).filter(l => l !== "—")),
      optsSorted: g.every(x => sorted(x[1].map(o => o[1]))),
    };
  }
  /* Profils (items 4-5) : 21 entrées, ids neufs, « none » → null,
     « Pas de profil » en tête de profileGroups. */
  const profIds = ["log3g10", "flog2", "dlogm", "gblog", "ilog", "pq"];
  const nPict = DATA.PICT_PROFILES.length;
  const profOk = nPict === 21
    && profIds.every(id => DATA.pictProfileById(id) && DATA.pictProfileById(id).id === id)
    && DATA.pictProfileById("none") === null
    && DATA.pictProfileById("") === null
    && DATA.pictProfileById("inconnu-xyz") === DATA.pictProfileById("709")
    && DATA.profileGroups[0][0] === "—"
    && DATA.profileGroups[0][1][0][0] === "none"
    && DATA.profileGroups[0][1][0][1] === "Pas de profil";
  const ok = pal.every(p => p.sorted && p.n > 0)
    && Object.values(groups).every(g => g.brandsSorted && g.optsSorted)
    && profOk;
  console.log("-- Phase 1 : catalogues triés (vm) --");
  for (const p of pal) console.log("   palette", p.tab + " :", p.n, "items ·", p.sorted ? "triés" : "NON TRIÉS");
  for (const k of Object.keys(groups)) {
    const g = groups[k];
    console.log("  ", k + " :", g.n, "groupes · marques", g.brandsSorted ? "triées" : "NON TRIÉES",
      "· opts", g.optsSorted ? "triés" : "NON TRIÉS", "·", g.brands.join(", "));
  }
  console.log("   profils :", nPict, "· ids neufs + none→null + tête « Pas de profil » :", profOk ? "ok" : "KO");
  console.log("  ", ok ? "ok" : "KO");
  return { ok, pal, groups };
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

  /* Helpers injectés dans la page (une fois) */
  await evalJs(`window.__alpha = {
    isSorted: arr => arr.every((v, i) => !i || String(arr[i - 1]).localeCompare(String(v), "fr", { numeric: true }) <= 0),
    rowSel: lab => {
      const r = [...document.getElementById("inspector").querySelectorAll(".insp-row")]
        .find(x => x.querySelector("label").textContent === lab);
      return r ? r.querySelector("select") : null;
    },
    grpCheck: s => {
      const gs = [...s.querySelectorAll("optgroup")];
      const labels = gs.map(g => g.label).filter(l => l !== "—");
      const A = window.__alpha;
      return { nGroups: gs.length, groupsSorted: A.isSorted(labels),
               optsSorted: gs.every(g => A.isSorted([...g.querySelectorAll("option")].map(o => o.textContent))) };
    },
    flatCheck: s => window.__alpha.isSorted([...s.options].map(o => o.textContent)),
    clickEl: async kind => {
      const S = UI.scene;
      const el = S.elements.find(e => e.kind === kind);
      if (!el) return false;
      const cv = document.getElementById("plan");
      const rect = cv.getBoundingClientRect();
      const v = UI.view;
      const cx = rect.left + (el.x * v.scale + v.ox);
      const cy = rect.top + (el.y * v.scale + v.oy);
      for (const t of ["pointerdown", "pointerup"]) {
        cv.dispatchEvent(new PointerEvent(t, { clientX: cx, clientY: cy, bubbles: true, cancelable: true,
          button: 0, buttons: t === "pointerdown" ? 1 : 0, pointerId: 1, pointerType: "mouse", isPrimary: true }));
      }
      await new Promise(r => setTimeout(r, 300));
      return true;
    },
  }; "ok"`);

  /* ── Phase 2a : palette, 5 onglets ── */
  const out2a = parseOr(await evalJs(`(async () => {
    const out = [];
    for (const b of [...document.querySelectorAll("#palTabs button")]) {
      b.click();
      await new Promise(r => setTimeout(r, 60));
      const names = [...document.querySelectorAll("#palList .pi-name")].map(n => n.textContent);
      out.push({
        tab: b.textContent,
        n: names.length,
        sorted: window.__alpha.isSorted(names),
        seps: document.querySelectorAll("#palList .pal-cat-sep").length,
        first3: names.slice(0, 3),
      });
    }
    return JSON.stringify(out);
  })()`));
  console.log("-- Phase 2a : palette (5 onglets) --");
  for (const t of out2a) console.log("  ", t.tab + " :", t.n, "·", t.sorted ? "triés" : "NON TRIÉS",
    "· séparateurs", t.seps, "·", JSON.stringify(t.first3));

  /* ── Phase 2b : inspecteur lumière ── */
  const out2b = parseOr(await evalJs(`(async () => {
    await window.__alpha.clickEl("light");
    const A = window.__alpha;
    const mod = A.rowSel("Modèle"), mif = A.rowSel("Modificateur"), gel = A.rowSel("Gélatine");
    const pwr = A.rowSel("Alimentation");
    let batt = null;
    if (pwr) {
      pwr.value = "batterie";
      pwr.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise(r => setTimeout(r, 120));
      batt = A.rowSel("Batterie");
    }
    return JSON.stringify({
      clicked: true,
      modele: mod ? A.grpCheck(mod) : null,
      modificateur: mif ? A.flatCheck(mif) : null,
      gelatine: gel ? A.flatCheck(gel) : null,
      batterie: batt ? A.flatCheck(batt) : null,
      modeleFirst: mod ? [...mod.querySelectorAll("option")].slice(0, 2).map(o => o.textContent) : null,
    });
  })()`));
  console.log("-- Phase 2b : inspecteur lumière --");
  console.log("  ", JSON.stringify(out2b));

  /* ── Phase 2c : inspecteur caméra ── */
  const out2c = parseOr(await evalJs(`(async () => {
    await window.__alpha.clickEl("camera");
    const A = window.__alpha;
    const def = A.rowSel("Modèle"), lens = A.rowSel("Objectif"), prof = A.rowSel("Profil d'image");
    return JSON.stringify({
      modele: def ? A.grpCheck(def) : null,
      objectif: lens ? A.grpCheck(lens) : null,
      profil: prof ? A.grpCheck(prof) : null,
      profGroups: prof ? [...prof.querySelectorAll("optgroup")].map(g => g.label) : null,
    });
  })()`));
  console.log("-- Phase 2c : inspecteur caméra --");
  console.log("  ", JSON.stringify(out2c));

  /* ── Phase 2d : inspecteur sujet ── */
  const out2d = parseOr(await evalJs(`(async () => {
    await window.__alpha.clickEl("subject");
    const A = window.__alpha;
    const rowOf = lab => [...document.getElementById("inspector").querySelectorAll(".insp-row")]
      .find(x => x.querySelector("label").textContent === lab);
    const flat = lab => { const s = A.rowSel(lab); return s ? A.flatCheck(s) : null; };
    const chipsRow = rowOf("Objets portés");
    const chips = chipsRow ? [...chipsRow.querySelectorAll(".car-chip")].map(c => c.textContent.trim()) : null;
    return JSON.stringify({
      sexe: flat("Sexe"), coiffure: flat("Coiffure"), barbe: flat("Barbe"), bras: flat("Bras"),
      nChips: chips ? chips.length : -1,
      chipsSorted: chips ? A.isSorted(chips) : null,
      chipsFirst3: chips ? chips.slice(0, 3) : null,
    });
  })()`));
  console.log("-- Phase 2d : inspecteur sujet --");
  console.log("  ", JSON.stringify(out2d));

  /* ── Phase 2e : « Pas de profil » (none) → image neutre ── */
  const out2e = parseOr(await evalJs(`(async () => {
    await window.__alpha.clickEl("camera");
    const A = window.__alpha;
    const camOf = () => UI.scene.elements.find(e => e.kind === "camera");
    const infoTxt = () => [...document.querySelectorAll("#inspector .insp-info")].map(d => d.textContent).join(" ");
    const prof = A.rowSel("Profil d'image");
    const ph = prof ? prof.options[0].textContent : null;
    prof.value = "none";
    prof.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    const after = {
      val: camOf().profile,
      selVal: A.rowSel("Profil d'image").value,
      infoProfil: /Profil :/.test(infoTxt()),
    };
    const p2 = A.rowSel("Profil d'image");
    p2.value = "logc3";
    p2.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise(r => setTimeout(r, 200));
    const rest = { val: camOf().profile, infoProfil: /Profil :/.test(infoTxt()) };
    return JSON.stringify({ ph, after, rest });
  })()`));
  console.log("-- Phase 2e : Pas de profil --");
  console.log("  ", JSON.stringify(out2e));

  console.log("-- Erreurs page pendant le run --");
  console.log("  ", pageErrors.length ? pageErrors.join(" | ") : "aucune");

  const p2aOk = out2a.length === 5 && out2a.every(t => t.sorted && t.seps === 0 && t.n > 0);
  const p2bOk = out2b.modele && out2b.modele.groupsSorted && out2b.modele.optsSorted
    && out2b.modificateur === true && out2b.gelatine === true && out2b.batterie === true;
  const p2cOk = out2c.modele && out2c.modele.groupsSorted && out2c.modele.optsSorted
    && out2c.objectif && out2c.objectif.groupsSorted && out2c.objectif.optsSorted
    && out2c.profil && out2c.profil.groupsSorted && out2c.profil.optsSorted;
  const p2dOk = out2d.sexe === true && out2d.coiffure === true && out2d.barbe === true
    && out2d.bras === true && out2d.nChips > 0 && out2d.chipsSorted === true;
  const p2eOk = out2e.ph === "Pas de profil"
    && out2e.after.val === "none" && out2e.after.selVal === "none" && out2e.after.infoProfil === false
    && out2e.rest.val === "logc3" && out2e.rest.infoProfil === true;

  const ok = p1.ok && p2aOk && p2bOk && p2cOk && p2dOk && p2eOk && pageErrors.length === 0;
  console.log(ok ? "== OK : listings alphabétiques + profils conformes" : "== ÉCHEC"
    + (!p1.ok ? " [p1]" : "") + (!p2aOk ? " [p2a]" : "") + (!p2bOk ? " [p2b]" : "")
    + (!p2cOk ? " [p2c]" : "") + (!p2dOk ? " [p2d]" : "") + (!p2eOk ? " [p2e]" : ""));
  ch.kill();
  process.exit(ok ? 0 : 1);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });