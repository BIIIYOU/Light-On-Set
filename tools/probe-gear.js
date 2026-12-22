/* probe-gear.js — dessins matériels détaillés (nuit 2026-12-20, chantier 4)
   Chaque matériel du catalogue est posé près du sujet dans la scène vive,
   puis :
   Plan (#plan, 2D)   : delta de pixels (seuil 30) dans une boîte monde
                        autour de l'objet, contre la baseline sans objet.
   3D (clic #pv3d)    : delta global du canvas contre la baseline 3D.
   Liste : pieds (tripod, magic-leg, c-stand, combo, boom, mic-stand),
   tissus (flag ×3, floppy, scrim ×2, frame-diff, vflat), réflecteurs
   (disque + panneau), objets bas (brique, sac, roulotte).
   Erreurs page : Log.enable (level error).
   Port 9355, profil .chrome-probegear. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9355;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probegear");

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
  const parseOr = raw => {
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) { console.log("  RAW: " + String(raw).slice(0, 500)); ch.kill(); process.exit(1); }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);
  await evalJs(`UI.fitView()`);
  await sleep(250);

  /* ── Phase 1 : plan 2D — delta par matériel ── */
  const plan1 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cv = document.getElementById("plan");
    const c = cv.getContext("2d", { willReadFrequently: true });
    const dpr = cv.width / cv.clientWidth;
    const PX = subj.x + 1.6, PY = subj.y + 2.6;      /* place libre à droite-fond, dégagée */
    const IDS = ["tripod", "magic-leg", "c-stand", "combo-stand", "boom", "mic-stand",
                 "flag", "flag-44", "flag-22", "floppy", "scrim", "scrim-full", "frame-diff",
                 "vflat-44", "ref-nw-110", "ref-nw-p1520", "umb-d",
                 "apple-box", "sandbag", "cart"];
    const boxSnap = (w) => {
      const v = UI.view;
      const hw = w / 2 + 0.35;
      const x0 = Math.max(0, Math.floor(((PX - hw) * v.scale + v.ox) * dpr));
      const y0 = Math.max(0, Math.floor(((PY - 1.0) * v.scale + v.oy) * dpr));
      const x1 = Math.min(cv.width, Math.ceil(((PX + hw) * v.scale + v.ox) * dpr));
      const y1 = Math.min(cv.height, Math.ceil(((PY + 1.0) * v.scale + v.oy) * dpr));
      return c.getImageData(x0, y0, x1 - x0, y1 - y0).data;
    };
    const delta = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const render = async () => { UI.requestRender(); await new Promise(r => setTimeout(r, 170)); };
    const mk = (defId) => {
      const el = DATA.makeElement("gear", defId, PX, PY);
      S.elements.push(el);
      return el;
    };
    /* baseline sans objet (la place est vide au départ) */
    await render();
    const out = {};
    for (const defId of IDS) {
      const el = mk(defId);
      /* delta contre une baseline prise SANS cet objet */
      S.elements.pop();
      await render();
      const base = boxSnap(el.w || 0.6);
      S.elements.push(el);
      await render();
      out[defId] = delta(base, boxSnap(el.w || 0.6));
      S.elements.pop();
      await render();
    }
    return JSON.stringify(out);
  })()`));

  console.log("-- Plan 2D : delta pixels par matériel (seuil 30) --");
  for (const [k, v] of Object.entries(plan1)) console.log("   " + k + " : " + v + " px" + (v < 25 ? "  << FAIBLE" : ""));

  /* ── Phase 2 : 3D — delta canvas entier par matériel ── */
  await evalJs(`document.getElementById("pv3d").click()`);
  await sleep(400);
  const plan3 = parseOr(await evalJs(`(async () => {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cv = document.getElementById("plan");
    const c = cv.getContext("2d", { willReadFrequently: true });
    const PX = subj.x + 1.6, PY = subj.y + 2.6;
    const IDS = ["tripod", "magic-leg", "c-stand", "combo-stand", "boom", "mic-stand",
                 "flag", "flag-44", "flag-22", "floppy", "scrim", "scrim-full", "frame-diff",
                 "vflat-44", "ref-nw-110", "ref-nw-p1520", "umb-d",
                 "apple-box", "sandbag", "cart"];
    const full = () => c.getImageData(0, 0, cv.width, cv.height).data;
    const delta = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.length; i += 4) {
        if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 30) n++;
      }
      return n;
    };
    const render = async () => { UI.requestRender(); await new Promise(r => setTimeout(r, 200)); };
    await render();
    const base = full();
    const out = {};
    for (const defId of IDS) {
      const el = DATA.makeElement("gear", defId, PX, PY);
      S.elements.push(el);
      await render();
      out[defId] = delta(base, full());
      S.elements.pop();
      await render();
    }
    return JSON.stringify(out);
  })()`));

  console.log("-- 3D : delta pixels (canvas entier) --");
  for (const [k, v] of Object.entries(plan3)) console.log("   " + k + " : " + v + " px" + (v < 25 ? "  << FAIBLE" : ""));

  await evalJs(`document.getElementById("pvFace").click()`);
  await sleep(300);

  console.log("-- Erreurs page pendant le run : " + (pageErrors.length ? pageErrors.length : "aucune"));
  for (const e of pageErrors.slice(0, 8)) console.log("   " + e);

  ws.close();
  ch.kill();
  const faibles = Object.entries(plan1).filter(([k, v]) => v < 25)
    .concat(Object.entries(plan3).filter(([k, v]) => v < 25));
  if (faibles.length || pageErrors.length) {
    console.log("== AVIS : " + faibles.length + " delta faible(s), " + pageErrors.length + " erreur(s) page");
    for (const [k, v] of faibles) console.log("   " + k + " : " + v);
  } else {
    console.log("== OK : les 20 matériels dessinent en plan et en 3D");
  }
  process.exit(0);
}
main().catch(e => { console.log("RAW: FATAL " + e.message); process.exit(1); });