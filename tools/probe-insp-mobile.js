/* probe-insp-mobile.js — reproduction du signalement utilisateur (2026-12-22)
   « Quand je clique sur un élément, le sujet reste ouvert dans la fenêtre
   droite » (téléphone).Viewport 390×844 dsf2 (téléphone), vrais événements
   tactiles via Input.dispatchTouchEvent (pointerType touch, comme un doigt),
   scène démo. Phases :
     P0 : état initial (tiroirs fermés)
     P1 : tap sur une lumière  → le tiroir droit s'ouvre ? Que montre l'inspecteur ?
     P2 : tap sur le sujet     → l'inspecteur bascule-t-il sur le sujet ?
     P3 : tiroir refermé (tap zone vide), re-tap lumière → comportement
   Mesures par phase : classes body, rect #sidebar/#previewPanel/
   #inspectorPanel/#inspector, transform calculé, #inspectorType,
   #previewSubjectName, début du texte inspecteur, défilement.
   Captures : tools/shot-insp-{0,1,2,3}.png (ignorées par git, shot-*.png).
   Port 9402, profil .chrome-inspm.
   Usage : node tools/probe-insp-mobile.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9402;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
/* Viewport paramétrable : node tools/probe-insp-mobile.js [largeur] [hauteur]
   Défaut 390×844 (téléphone portrait). Paysage : 844×390 (≤900, tiroirs)
   ou 932×390 (>900, mise en page bureau sans tabbar — iPhone Pro Max). */
const VW = Number(process.argv[2] || 390);
const VH = Number(process.argv[3] || 844);
const PROFILE = path.join(DIR, "tools", ".chrome-inspm");
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Profil neuf à chaque run : sinon la scène modifiée par le run précédent
   (éléments ajoutés au centre de la vue) traîne dans le localStorage et
   fausse les cibles (fait constaté : P5 du run 2 montrait l'Amaran ajouté
   au run 1 plutôt que le sujet). */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

const MEASURE = `(() => {
  const rect = s => { const b = document.querySelector(s); if (!b) return null;
    const q = b.getBoundingClientRect();
    return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) }; };
  const insp = document.getElementById("inspector");
  const sb = document.getElementById("sidebar");
  const ir = insp.getBoundingClientRect();
  return {
    classes: document.body.className || "(aucune)",
    sidebarTransform: getComputedStyle(sb).transform,
    sidebar: rect("#sidebar"),
    preview: rect("#previewPanel"),
    inspPanel: rect("#inspectorPanel"),
    inspBox: rect("#inspector"),
    inspScrollH: insp.scrollHeight,
    inspVisibleY: ir.top < innerHeight && ir.bottom > 56,
    inspType: document.getElementById("inspectorType").textContent,
    inspName: (document.querySelector(".it-name") || {}).textContent || "(vide)",
    pvName: document.getElementById("previewSubjectName").textContent,
    badge: document.getElementById("modeBadge").textContent + " [" +
      (getComputedStyle(document.getElementById("modeBadge")).display === "none" ? "caché" : "VISIBLE") + "]",
    previewH: Math.round(document.getElementById("previewPanel").getBoundingClientRect().height),
    inspText: insp.innerText.slice(0, 120).replace(/\\n+/g, " | ")
  };
})()`;

async function main() {
  const ch = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + PROFILE,
    "--window-size=900,1000",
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
  if (!ws) { console.log("== ÉCHEC : CHROME-INTROUVABLE"); ch.kill(); process.exit(1); }

  const send = (method, params) => new Promise(res => {
    const id = ++idc;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
  async function evalJs(expr) {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.result) {
      const v = r.result.result.value;
      return typeof v === "string" ? JSON.parse(v) : v;
    }
    return null;
  }
  async function shot(name) {
    const r = await send("Page.captureScreenshot", { format: "png" });
    if (r.result && r.result.data) {
      require("fs").writeFileSync(path.join(DIR, "tools", "shot-insp-" + name + ".png"),
        Buffer.from(r.result.data, "base64"));
    }
  }
  async function tap(x, y) {
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await sleep(80);
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(450);
  }
  /* Position écran (clientX/Y) d'un élément de la scène démo */
  async function elPos(match) {
    return evalJs(`(() => {
      const els = UI.scene.elements;
      const el = els.find(e => ${match}) || els.find(e => e.kind === ${JSON.stringify(match.kind || "")});
      if (!el) return null;
      const r = document.getElementById("plan").getBoundingClientRect();
      const v = UI.view;
      return { id: el.id, name: el.name, kind: el.kind,
               cx: Math.round(r.left + el.x * v.scale + v.ox),
               cy: Math.round(r.top + el.y * v.scale + v.oy) };
    })()`);
  }

  await send("Page.enable");
  await send("Log.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: VW, height: VH, deviceScaleFactor: 2, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
  await sleep(1800);
  /* Le chargement s'est fait en 900 px de large : re-cadrer la vue comme
     un vrai téléphone (fitView au démarrage sur 390 px) */
  await evalJs(`(UI.fitView(), '"ok"')`);
  await sleep(600);

  const scene = await evalJs(`JSON.stringify(UI.scene.elements.map(e => ({ id: e.id, kind: e.kind, name: e.name, x: e.x, y: e.y })))`);
  console.log("SCÈNE : " + JSON.stringify(scene));

  /* P0 — état initial */
  console.log("P0 " + JSON.stringify(await evalJs(MEASURE)));
  await shot("0-init");

  /* P1 — tap sur une lumière */
  const light = await elPos(`e.kind === "light"`);
  console.log("P1 cible : " + JSON.stringify(light));
  await tap(light.cx, light.cy);
  console.log("P1 " + JSON.stringify(await evalJs(MEASURE)));
  await shot("1-light");

  /* P2 — le sujet est-il sous le tiroir ouvert ? (on note sa position) */
  const subject = await elPos(`e.kind === "subject"`);
  console.log("P2 position du sujet : " + JSON.stringify(subject) +
    "  (tiroir ouvert = x ≥ 50 ; sous le tiroir : " + (subject.cx >= 50) + ")");

  /* P3 — fermeture réaliste : tap dans la bande de 50 px (x = 25),
     zone vide en bas à gauche du plan */
  await tap(25, Math.round(VH * 0.8));
  console.log("P3a (tap bande 50 px) " + JSON.stringify(await evalJs(MEASURE)));
  await shot("3-close");

  /* P4 — re-tap lumière avec tiroir fermé → doit rouvrir sur la lumière */
  await tap(light.cx, light.cy);
  console.log("P4 (re-tap lumière) " + JSON.stringify(await evalJs(MEASURE)));
  await shot("4-light2");

  /* P5 — sujet d'abord (tiroir fermé) : tap sujet → tiroir sur le sujet */
  await tap(25, Math.round(VH * 0.8)); /* referme */
  await tap(subject.cx, subject.cy);
  console.log("P5 (tap sujet) " + JSON.stringify(await evalJs(MEASURE)));
  await shot("5-subject");

  /* P8 — tap sur un élément VISIBLE dans la bande pendant que le tiroir
     est ouvert (typique en paysage : 504 px de plan visibles) : la
     sélection bascule-t-elle SANS refermer le tiroir ? (hyp 56 : le
     toggle de setTab le refermait — « ça marche au deuxième clic »).
     Sauté en portrait où l'élément serait sous le tiroir. */
  if (light.cx < VW - 340) {
    await tap(light.cx, light.cy);
    console.log("P8 (tap lumière, tiroir ouvert) " + JSON.stringify(await evalJs(MEASURE)));
    await shot("5b-light-open");
    await tap(25, Math.round(VH * 0.8)); /* referme pour la suite */
    await sleep(300);
  } else {
    console.log("P8 SAUTÉ (lumière sous le tiroir en " + VW + " px)");
  }

  /* P6 — bibliothèque : ouverture, tap sur un item LUMIÈRE (pas le
     premier — c'est un sujet, faux positif), puis tiroir droit */
  await evalJs(`(document.getElementById("tabPal").click(), '"ok"')`);
  await sleep(400);
  /* catégorie Lumières si présente, sinon premier item */
  const palLight = await evalJs(`(() => {
    const tabs = [...document.querySelectorAll("#palTabs button")];
    const t = tabs.find(b => / Lumières|Lumière/i.test(b.textContent));
    if (t) t.click();
    const it = [...document.querySelectorAll("#palList .pal-item")]
      .find(x => /LS 600|Amaran|Lumière|light/i.test(x.innerText)) || document.querySelector("#palList .pal-item");
    if (!it) return null;
    const q = it.getBoundingClientRect();
    return { txt: it.innerText.replace(/\\n+/g, " | ").slice(0, 60), cx: Math.round(q.x + q.width / 2), cy: Math.round(q.y + q.height / 2) };
  })()`);
  await sleep(300);
  console.log("P6 item bibliothèque (lumière visé) : " + JSON.stringify(palLight));
  if (palLight) {
    await tap(palLight.cx, palLight.cy);
    console.log("P6a (tap item bibliothèque) " + JSON.stringify(await evalJs(MEASURE)));
    await shot("6-pal-item");
    await evalJs(`(document.getElementById("tabPal").click(), '"ok"')`);
    await sleep(350);
    await evalJs(`(document.getElementById("tabInsp").click(), '"ok"')`);
    await sleep(400);
    console.log("P6b (tiroir inspecteur après ajout) " + JSON.stringify(await evalJs(MEASURE)));
    await shot("7-pal-insp");
  }

  /* P7 — MODE 3D : on l'active via l'onglet du tiroir, on referme, on
     tape un élément → la sélection bascule-t-elle ? (soupçon : tap = pan,
     indicateur « vue 3D » dans la statusbar cachée ≤ 900 px) */
  await evalJs(`(document.getElementById("tabInsp").click(), '"ok"')`); /* referme */
  await sleep(350);
  await evalJs(`(document.getElementById("tabInsp").click(), '"ok"')`); /* ouvre */
  await sleep(350);
  await evalJs(`(document.getElementById("pv3d").click(), '"ok"')`);
  await sleep(500);
  console.log("P7 mode 3D activé ; statusbar : display=" +
    await evalJs(`JSON.stringify(getComputedStyle(document.getElementById("statusbar")).display)`));
  await evalJs(`(document.getElementById("tabInsp").click(), '"ok"')`); /* referme le tiroir */
  await sleep(400);
  const light2 = await elPos(`e.kind === "light"`);
  await tap(light2.cx, light2.cy);
  console.log("P7a (tap élément en mode 3D) " + JSON.stringify(await evalJs(MEASURE)));
  await shot("8-3d-tap");
  /* P7c — tap sur le BADGE lui-même → doit revenir au plan (mode face) */
  const badgePos = await evalJs(`(() => {
    const q = document.getElementById("modeBadge").getBoundingClientRect();
    return { cx: Math.round(q.x + q.width / 2), cy: Math.round(q.y + q.height / 2) };
  })()`);
  await tap(badgePos.cx, badgePos.cy);
  await sleep(400);
  console.log("P7c (tap badge) radar=" +
    await evalJs(`JSON.stringify(window.__radar)`) + " badge : " +
    await evalJs(`JSON.stringify(document.getElementById("modeBadge").textContent + " [" + (getComputedStyle(document.getElementById("modeBadge")).display === "none" ? "caché" : "VISIBLE") + "]")`));
  /* retour mode face par l'onglet, re-tap élément → doit basculer */
  await evalJs(`(document.getElementById("tabInsp").click(), '"ok"')`);
  await sleep(350);
  await evalJs(`(document.getElementById("pv3d").click(), '"ok"')`);
  await sleep(400);
  await evalJs(`(document.getElementById("tabInsp").click(), '"ok"')`);
  await sleep(350);
  await tap(light2.cx, light2.cy);
  console.log("P7b (tap élément, 3D réactivé) " + JSON.stringify(await evalJs(MEASURE)));
  await shot("9-face-back");

  /* Verdict */
  const fails = [];
  if (pageErrors.length) fails.push("erreurs page : " + pageErrors.join(" / "));
  const m1 = await evalJs(MEASURE);
  console.log("ERREURS-PAGE=" + pageErrors.length);
  console.log(fails.length ? "== ÉCHEC :\n" + fails.join("\n") : "== OK : probe terminé sans erreur page");
  ch.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });