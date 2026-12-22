/* probe-responsive.js — audit layout multi-appareils (2026-12-21)
   Quatre viewports via Emulation.setDeviceMetricsOverride (un seul
   lancement Chrome) : PC 1680×1000 (dsf1), tablette 820×1180 (dsf2),
   tablette paysage 1180×820 (dsf2), téléphone 390×844 (dsf2).
   Par viewport :
   - débordement horizontal (scrollWidth ≤ innerWidth) et dpr appliqué ;
   - tabbar : flex ≤ 900 px, none au-dessus ; boutons ≥ 44 px ;
   - toolbar : hauteur, défilement horizontal (tous les boutons visibles
     OU la barre défile — jamais coupés sans défilement) ;
   - textes tronqués (scrollWidth > clientWidth sur boutons/toggles) ;
   - cibles tactiles : tout <button>/<select> visible de moins de 38 px
     de haut (viewports tactiles seulement) ;
   - canvas #plan : rectangle positif dans le viewport ;
   - modales hub Export et Dossier : ouvertes depuis la toolbar, ajustées
     dans le viewport (top/bottom/left/right), refermées.
   Port 9400, profil .chrome-proberesp.
   Usage : node tools/probe-responsive.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9400;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-proberesp");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

const VIEWS = [
  { name: "pc",    w: 1680, h: 1000, dsf: 1, touch: false },
  { name: "tabP",  w: 820,  h: 1180, dsf: 2, touch: true },
  { name: "tabL",  w: 1180, h: 820,  dsf: 2, touch: true },
  { name: "phone", w: 390,  h: 844,  dsf: 2, touch: true },
];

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
  function parseOr(raw) {
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) {
      console.log("  RAW: " + raw); ch.kill(); process.exit(1);
    }
    return JSON.parse(raw);
  }

  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.enable");
  await sleep(3200);
  await evalJs(`UI.fitView()`);
  await sleep(400);

  const AUDIT = `(() => {
    const out = { iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth, dpr: devicePixelRatio };
    const tb = document.getElementById("topbar");
    out.topH = tb.offsetHeight;
    out.tbScroll = tb.scrollWidth > tb.clientWidth + 1;
    const btns = [...tb.querySelectorAll(".tb-btn")];
    out.tbTotal = btns.length;
    out.tbVis = btns.filter(b => { const r = b.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }).length;
    const tab = document.getElementById("tabbar");
    out.tabDisp = getComputedStyle(tab).display;
    out.tabH = [...tab.querySelectorAll("button")].map(b => Math.round(b.getBoundingClientRect().height));
    const pl = document.getElementById("plan").getBoundingClientRect();
    out.plan = [Math.round(pl.width), Math.round(pl.height)];
    out.trunc = [...document.querySelectorAll("#topbar button, #tabbar button, .mbtn, .tb-toggles .toggle")]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && e.scrollWidth > e.clientWidth + 1; })
      .map(e => (e.id || "?") + "(" + e.scrollWidth + ">" + e.clientWidth + ")").slice(0, 10);
    out.small = [...document.querySelectorAll("button, select")]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 38; })
      .map(e => {
        const r = e.getBoundingClientRect();
        const p = e.parentElement || {};
        return (e.id || String(e.className).split(" ")[0] || "?") + ":" + Math.round(r.height)
          + "«" + (e.textContent.trim().slice(0, 6) || "·") + "@par:"
          + (p.id || String(p.className).split(" ")[0] || "?");
      }).slice(0, 16);
    return JSON.stringify(out);
  })()`;

  const MODAL = btnId => `(() => {
    document.getElementById(${JSON.stringify(btnId)}).click();
    const m = document.querySelector("#modalRoot .modal:not(.hidden)");
    if (!m) return JSON.stringify({ id: null });
    const r = m.getBoundingClientRect();
    return JSON.stringify({
      id: m.id, w: Math.round(r.width), h: Math.round(r.height),
      top: Math.round(r.top), left: Math.round(r.left),
      fits: r.top >= -1 && r.bottom <= innerHeight + 1 && r.left >= -1 && r.right <= innerWidth + 1,
    });
  })()`;
  const CLOSE = `(() => { const b = document.querySelector("#modalRoot .modal:not(.hidden) .modal-close"); if (b) b.click(); return 1; })()`;

  const R = [];
  for (const V of VIEWS) {
    await send("Emulation.setDeviceMetricsOverride", { width: V.w, height: V.h, deviceScaleFactor: V.dsf, mobile: V.w < 900 });
    await sleep(650);
    const aud = parseOr(await evalJs(AUDIT));
    await sleep(150);
    const hub = parseOr(await evalJs(MODAL("btnExport")));
    await sleep(200);
    await evalJs(CLOSE);
    await sleep(300);
    const dos = parseOr(await evalJs(MODAL("btnDossier")));
    await sleep(400);
    await evalJs(CLOSE);
    await sleep(350);
    R.push({ V, aud, hub, dos });
    console.log("-- " + V.name + " (" + V.w + "×" + V.h + " dsf" + V.dsf + (V.touch ? ", tactile" : "") + ") --");
    console.log("   " + JSON.stringify(aud));
    console.log("   hub  : " + JSON.stringify(hub));
    console.log("   dos  : " + JSON.stringify(dos));
  }
  await send("Emulation.clearDeviceMetricsOverride");

  console.log("-- Erreurs page (Log) --");
  console.log("   ", pageErrors.length ? pageErrors.slice(0, 5).join(" | ") : "aucune");

  const v = [];
  const ok = (name, cond) => { v.push((cond ? "ok   " : "FAIL ") + name); return cond; };
  let all = true;
  for (const { V, aud, hub, dos } of R) {
    all = ok(V.name + ".dpr", aud.dpr === V.dsf) && all;
    all = ok(V.name + ".débordement", aud.sw <= aud.iw + 1) && all;
    all = ok(V.name + ".canvas", aud.plan[0] > 100 && aud.plan[1] > 100 && aud.plan[0] <= aud.iw && aud.plan[1] <= aud.ih) && all;
    all = ok(V.name + ".tabbar", (V.w <= 900 ? aud.tabDisp === "flex" : aud.tabDisp === "none")) && all;
    if (V.w <= 900) all = ok(V.name + ".tabbar≥44", aud.tabH.length === 3 && aud.tabH.every(h => h >= 44)) && all;
    all = ok(V.name + ".toolbar", aud.tbVis === aud.tbTotal || aud.tbScroll) && all;
    all = ok(V.name + ".troncature", aud.trunc.length === 0) && all;
    if (V.touch) all = ok(V.name + ".cibles≥38", aud.small.length === 0) && all;
    all = ok(V.name + ".hub", hub.id === "modalExport" && hub.fits === true) && all;
    all = ok(V.name + ".dossier", dos.id === "modalDossier" && dos.fits === true) && all;
  }
  all = pageErrors.length === 0 && all;
  for (const line of v) console.log("   " + line);
  console.log(all
    ? "== OK : layout multi-appareils — 4 viewports sans débordement, tabbar 44 px, toolbar défilante ou complète, zéro troncature, cibles tactiles ≥ 38 px, modales hub/dossier ajustées"
    : "== ÉCHEC");
  ws.close();
  ch.kill();
  process.exit(all ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });