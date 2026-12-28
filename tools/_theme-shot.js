/* _theme-shot.js — maquettes visuelles R21 (PROPOSITIONS.md §2) :
   4 captures de l'appli réelle, même scène :
     _theme-nuit.png          nuit telle quelle (référence)
     _theme-jour.png          thème « jour » existant — le CANVAS reste
                              sombre : c'est l'écart que la proposition
                              « le canvas suit le thème » comble
     _theme-jour-papier.png   jour + remap canvas « papier technique »
                              (sol #f1ede4, murs encre) — A2 proposée
     _theme-verre-neon.png    nuit + panneaux verre dépoli (blur) +
                              canvas bleuté — A3 proposée
   Remap canvas : interception des setters fillStyle/strokeStyle du
   prototype 2D (map de couleurs du plan render.js).
   Harness : Chrome headless CDP port 9436, profil .chrome-themes.
   Usage : node tools/_theme-shot.js  (~35 s) */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9436;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-themes");
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));

const CANVAS_MAPS = {
  papier: { "#181b21": "#f1ede4", "#1e222a": "#ded8ca", "#262b34": "#cfc8b8", "#454d5c": "#2a2e36", "#5d6675": "#454b57" },
  verre: { "#181b21": "#0c0e14", "#1e222a": "#151a25", "#262b34": "#1a2130", "#454d5c": "#39435a", "#5d6675": "#4a5570" },
};

const GLASS_CSS = `
#topbar { background: rgba(14,16,23,.55) !important; backdrop-filter: blur(16px) saturate(1.25);
  border-bottom: 1px solid rgba(217,179,106,.18) !important; }
#palette { background: rgba(14,16,23,.5) !important; backdrop-filter: blur(16px);
  border-right: 1px solid rgba(217,179,106,.14) !important; }
#sidebar { background: rgba(14,16,23,.5) !important; backdrop-filter: blur(16px);
  border-left: 1px solid rgba(217,179,106,.14) !important; }
.panel-head { background: rgba(20,23,32,.45) !important; }
.tb-btn.accent { text-shadow: 0 0 8px rgba(240,168,60,.55); }
#modeBadge { box-shadow: 0 0 14px rgba(240,168,60,.25); }
`;

async function main() {
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  const ch = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + PROFILE,
    "--window-size=1400,900",
    "--allow-file-access-from-files",
    URL,
  ], { stdio: "ignore" });

  let ws = null, idc = 0;
  const pending = new Map();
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
        });
        await new Promise(r => ws.addEventListener("open", r));
      }
    } catch (e) { /* pas encore prêt */ }
  }
  if (!ws) { console.log("CHROME-INTROUVABLE"); ch.kill(); process.exit(1); }

  const send = (method, params) => new Promise(res => {
    const id = ++idc;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
  const js = async expr => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    const m = r.result;
    if (m && m.exceptionDetails) return "EVAL-ERROR " + JSON.stringify(m.exceptionDetails).slice(0, 300);
    return m && m.result ? m.result.value : "?";
  };
  const shot = async name => {
    const r = await send("Page.captureScreenshot", { format: "png" });
    const f = path.join(DIR, "tools", "_theme-" + name + ".png");
    fs.writeFileSync(f, Buffer.from(r.result.data, "base64"));
    console.log("  → tools/_theme-" + name + ".png (" + Math.round(fs.statSync(f).size / 1024) + " Ko)");
  };
  /* pixels du sol plan (centre-gauche, hors éléments) pour sanity */
  const floorPix = () => js(`(function(){
    const cv = document.getElementById("plan");
    const d = cv.getContext("2d").getImageData(Math.round(cv.width*0.08), Math.round(cv.height*0.5), 4, 4).data;
    let r=0,g=0,b=0,n=0;
    for (let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];n++;}
    return Math.round(r/n)+" "+Math.round(g/n)+" "+Math.round(b/n);
  })()`);

  await send("Runtime.enable");
  await send("Page.enable");
  await sleep(4200);

  /* Scène de démo : lumières allumées, faisceaux, rendu propre */
  console.log("setup :", await js(`(async function(){
    const S = UI.scene;
    for (const e of S.elements) if (e.kind === "light") e.on = true;
    if (S.settings) S.settings.beams = true;
    UI.requestRender();
    await new Promise(r => setTimeout(r, 700));
    return S.elements.length + " éléments, " + S.elements.filter(e=>e.kind==="light").length + " lumières";
  })()`));

  /* Interception des setters canvas + style de survol des thèmes */
  console.log("map :", await js(`(function(){
    const proto = CanvasRenderingContext2D.prototype;
    const dF = Object.getOwnPropertyDescriptor(proto, "fillStyle");
    const dS = Object.getOwnPropertyDescriptor(proto, "strokeStyle");
    const maps = ${JSON.stringify(CANVAS_MAPS)};
    window.__cmap = null;
    Object.defineProperty(proto, "fillStyle", { configurable: true, get: dF.get,
      set: function (v) { dF.set.call(this, (window.__cmap && window.__cmap[v]) || v); } });
    Object.defineProperty(proto, "strokeStyle", { configurable: true, get: dS.get,
      set: function (v) { dS.set.call(this, (window.__cmap && window.__cmap[v]) || v); } });
    window.__setMap = function (n) { window.__cmap = n ? maps[n] : null; };
    const st = document.createElement("style");
    st.id = "themeMock";
    document.head.appendChild(st);
    window.__setExtra = function (css) { st.textContent = css || ""; };
    return "ok";
  })()`));

  const setShot = async (theme, map, extra, name, expFloor) => {
    const r = await js(`(async function(){
      window.__setMap(${map ? JSON.stringify(map) : "null"});
      window.__setExtra(${extra ? JSON.stringify(extra) : "null"});
      document.documentElement.setAttribute("data-theme", "${theme}");
      UI.requestRender();
      await new Promise(r => setTimeout(r, 600));
      const cv = document.getElementById("plan");
      const rct = cv.getBoundingClientRect();
      const k = cv.width / rct.width;
      /* point de sol DEDANS la pièce (bas-gauche, hors éléments) */
      const pT = window.__w2s(UI.scene.room.w * 0.3, UI.scene.room.h * 0.8);
      const d = cv.getContext("2d").getImageData(Math.round(pT.x * k) - 2, Math.round(pT.y * k) - 2, 5, 5).data;
      let rr=0,gg=0,bb=0,n=0;
      for (let i=0;i<d.length;i+=4){rr+=d[i];gg+=d[i+1];bb+=d[i+2];n++;}
      /* canvas entier : % de pixels proches du sol attendu (±10) + moyenne générale */
      const im = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      const E = ${expFloor ? JSON.stringify(expFloor) : "null"};
      let ar=0,ag=0,ab=0,nn=0,near=0;
      for (let i=0;i<im.length;i+=4){
        ar+=im[i];ag+=im[i+1];ab+=im[i+2];nn++;
        if (E && Math.abs(im[i]-E[0])<=10 && Math.abs(im[i+1]-E[1])<=10 && Math.abs(im[i+2]-E[2])<=10) near++;
      }
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
      return "theme ${theme} (--bg " + bg + ", map " + (${map ? "'oui'" : "'non'"}) + ") — point rgb " + Math.round(rr/n) + " " + Math.round(gg/n) + " " + Math.round(bb/n) + " — canvas : sol attendu " + (100*near/nn).toFixed(1) + "% · moy " + Math.round(ar/nn) + "," + Math.round(ag/nn) + "," + Math.round(ab/nn);
    })()`);
    console.log("  " + r);
    await shot(name);
  };

  /* 1 — nuit telle quelle */
  await setShot("nuit", null, null, "nuit", [24, 27, 33]);
  /* 2 — jour existant (canvas sombre = l'écart) */
  await setShot("jour", null, null, "jour", [24, 27, 33]);
  /* 3 — jour + canvas papier technique (proposition A2) */
  await setShot("jour", "papier", null, "jour-papier", [241, 237, 228]);
  /* 4 — verre & néon (proposition A3) */
  await setShot("nuit", "verre", GLASS_CSS, "verre-neon", [12, 14, 20]);

  ch.kill();
  console.log("THEME-SHOTS OK");
  process.exit(0);
}

main().catch(e => { console.error("FATAL", e); process.exit(1); });