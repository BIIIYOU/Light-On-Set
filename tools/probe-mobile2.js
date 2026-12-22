/* probe-mobile2.js — audit des interactions mobiles (2026-12-22)
   Ce que probe-responsive (layout), probe-tablette (pinch/pan/tiroirs)
   et probe-insp-mobile (inspecteur/badge/P8) ne couvrent pas :
     M0 : base portrait 390×844 — tabbar, statusbar cachée, canvas.
     M1 : GLISSER une lumière au doigt (touchStart→moves→touchEnd) :
          la position change-t-elle, le tiroir s'ouvre-t-il ?
     M2 : SLIDER de l'inspecteur au doigt (input[type=range]) : la
          valeur change-t-elle par un vrai tap tactile ?
     M3 : Annuler / Rétablir au doigt (btnUndo/btnRedo) : la lumière
          revient-elle à sa position d'avant, puis y retourne-t-elle ?
     M4 : Scènes au doigt : btnSave (💾 Sauver) → modale via tabScenes
          (rect dans le viewport) → Dupliquer → Ouvrir sur la carte
          non courante → la scène bascule-t-elle ?
     M5 : Supprimer la lumière au doigt (bouton danger de l'inspecteur)
          → compte d'éléments -1 ; btnUndo → restauration.
     M6 : ROTATION vive 390×844 ↔ 932×390 (setDeviceMetricsOverride) :
          tabbar/toirs actifs, canvas dans le viewport, SUJET re-trouvé
          à l'écran (le plan se-recadre-t-il après rotation ?).
   Vrais événements tactiles (Input.dispatchTouchEvent), dsf 2, page
   errors via Log.enable. Port 9404, profil .chrome-probemob2.
   Usage : node tools/probe-mobile2.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9404;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probemob2");
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Profil neuf à chaque run (même garde que probe-insp-mobile). */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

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
      if (typeof v !== "string") return v;
      try { return JSON.parse(v); } catch (e) { return v; } /* chaîne brute non-JSON */
    }
    return null;
  }
  async function shot(name) {
    const r = await send("Page.captureScreenshot", { format: "png" });
    if (r.result && r.result.data) {
      require("fs").writeFileSync(path.join(DIR, "tools", "shot-mob2-" + name + ".png"),
        Buffer.from(r.result.data, "base64"));
    }
  }
  async function tap(x, y) {
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await sleep(80);
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(450);
  }
  /* Glisser : touchStart + N touchMove + touchEnd */
  async function drag(x0, y0, x1, y1, steps) {
    steps = steps || 6;
    await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
    await sleep(60);
    for (let i = 1; i <= steps; i++) {
      const x = x0 + (x1 - x0) * i / steps;
      const y = y0 + (y1 - y0) * i / steps;
      await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
      await sleep(40);
    }
    await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await sleep(450);
  }
  /* Position écran (clientX/Y) d'un élément de la scène */
  async function elPos(match) {
    return evalJs(`(() => {
      const els = UI.scene.elements;
      const el = els.find(e => ${match}) || els.find(e => e.kind === ${JSON.stringify(match.kind || "")});
      if (!el) return null;
      const r = document.getElementById("plan").getBoundingClientRect();
      const v = UI.view;
      return { id: el.id, name: el.name, kind: el.kind, x: +el.x.toFixed(3), y: +el.y.toFixed(3),
               cx: Math.round(r.left + el.x * v.scale + v.ox),
               cy: Math.round(r.top + el.y * v.scale + v.oy) };
    })()`);
  }
  /* Rect écran d'un sélecteur CSS (+ scrollIntoView si hors viewport) */
  async function selRect(sel, scroll) {
    return evalJs(`(() => {
      const b = document.querySelector(${JSON.stringify(sel)});
      if (!b) return null;
      ${scroll ? "b.scrollIntoView({ block: \"nearest\", inline: \"center\" });" : ""}
      const q = b.getBoundingClientRect();
      return { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height),
               cx: Math.round(q.x + q.width / 2), cy: Math.round(q.y + q.height / 2),
               txt: (b.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 40) };
    })()`);
  }

  const fails = [];
  const ok = (phase, cond, note) => {
    console.log((cond ? "  ✔ " : "  ✘ ") + phase + " — " + note);
    if (!cond) fails.push(phase + " — " + note);
  };

  await send("Page.enable");
  await send("Log.enable");
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
  await sleep(1800);
  await evalJs(`(UI.fitView(), '"ok"')`);
  await sleep(600);

  /* ── M0 : base portrait ── */
  const m0 = await evalJs(`JSON.stringify((() => {
    const disp = s => getComputedStyle(document.querySelector(s)).display;
    const c = document.getElementById("plan").getBoundingClientRect();
    return { tabbar: disp("#tabbar"), statusbar: disp("#statusbar"),
             canvas: { w: Math.round(c.width), h: Math.round(c.height) },
             vw: innerWidth, vh: innerHeight,
             classes: document.body.className || "(aucune)" };
  })())`);
  console.log("M0 base portrait : " + JSON.stringify(m0));
  await shot("0-init");
  ok("M0", m0.tabbar !== "none" && m0.statusbar === "none" && m0.canvas.w > 0 && m0.canvas.w <= m0.vw,
    "tabbar visible, statusbar cachée, canvas " + m0.canvas.w + "×" + m0.canvas.h + " ≤ viewport");

  /* ── M1 : glisser une lumière au doigt ── */
  const light0 = await elPos(`e.kind === "light"`);
  console.log("M1 cible : " + JSON.stringify(light0));
  await drag(light0.cx, light0.cy, light0.cx + 70, light0.cy + 30);
  const light1 = await elPos(`e.kind === "light" && e.id === ${JSON.stringify(light0.id)}`);
  const m1cls = await evalJs(`JSON.stringify({
    classes: document.body.className,
    inspName: (document.querySelector(".it-name") || {}).textContent || "(vide)"
  })`);
  console.log("M1 après : " + JSON.stringify(light1) + "  " + JSON.stringify(m1cls));
  const histM1 = await evalJs(`JSON.stringify({ canUndo: History.canUndo(),
    undoDisabled: document.getElementById("btnUndo").disabled })`);
  console.log("M1 pile : " + JSON.stringify(histM1));
  const lightSnap1 = await evalJs(`JSON.stringify(UI.scene.elements.find(e => e.id === ${JSON.stringify(light0.id)}))`);
  await shot("1-drag");
  const dx = light1 && light0 ? light1.x - light0.x : 0;
  ok("M1 drag doigt", Math.abs(dx) > 0.05,
    "x : " + light0.x + " → " + (light1 && light1.x) + " (Δ " + dx.toFixed(3) + " m) ; inspecteur : " + m1cls.inspName);

  /* ── M2 : slider inspecteur au doigt ── */
  const rng = await selRect("#inspector input[type=range]", true);
  console.log("M2 slider : " + JSON.stringify(rng));
  const rBefore = await evalJs(`JSON.stringify(document.querySelector("#inspector input[type=range]").value)`);
  if (rng && rng.w > 20) {
    await drag(Math.round(rng.x + rng.w * 0.85), rng.cy, Math.round(rng.x + rng.w * 0.15), rng.cy, 8);
  }
  const rAfter = await evalJs(`JSON.stringify(document.querySelector("#inspector input[type=range]").value)`);
  console.log("M2 valeur : " + rBefore + " → " + rAfter);
  const lightSnap2 = await evalJs(`JSON.stringify(UI.scene.elements.find(e => e.id === ${JSON.stringify(light0.id)}))`);
  await shot("2-slider");
  ok("M2 slider tactile", rBefore !== rAfter, "valeur du range : " + rBefore + " → " + rAfter);

  /* ── M3 : annuler / rétablir ──
     Historique : [base, preDrag, preSlider…] — nombre de push du slider
     inconnu → on annule jusqu'à la position d'avant drag (max 4).
     Piège régressé (2026-12-22) : mesurer undo PUIS redo avec
     scrollIntoView déplace la barre horizontale → le rect d'undo est
     périmé, le tap tombe sur le redo adjacent (pile vide, no-op). Un
     rect par tap, mesuré juste avant (tapBtn).
     Audit en plus : doUndo reconstruit-il l'inspecteur ? Si le slider DOM
     garde la valeur posée au doigt pendant que la scène revient en
     arrière, affichage et scène se contredisent (désync). */
  async function tapBtn(sel) {
    const r = await selRect(sel, true);
    await tap(r.cx, r.cy);
    return r;
  }
  const hist0 = await evalJs(`JSON.stringify({ canUndo: History.canUndo(), canRedo: History.canRedo(),
    undoDisabled: document.getElementById("btnUndo").disabled })`);
  console.log("M3 hist (avant) : " + JSON.stringify(hist0));
  let xU = light1.x, nU = 0;
  const idL = JSON.stringify(light0.id);
  while (Math.abs(xU - light0.x) > 0.01 && nU < 4) {
    await tapBtn("#btnUndo"); nU++;
    const lu = await elPos(`e.kind === "light" && e.id === ${idL}`);
    xU = lu ? lu.x : -999;
  }
  ok("M3 annuler → position d'avant drag", Math.abs(xU - light0.x) < 0.01,
    nU + " Annuler, x = " + xU + " (attendu " + light0.x + ")");
  /* Désync DOM/scène : propriété pilotée par le slider = clé dont la valeur
     a changé entre le snap d'après M1 et le snap d'après M2 */
  const stale = await evalJs(`(() => {
    const a = ${JSON.stringify(lightSnap1)}, b = ${JSON.stringify(lightSnap2)};
    let key = null;
    for (const k of Object.keys(a)) if (JSON.stringify(a[k]) !== JSON.stringify(b[k]) && k !== "x" && k !== "y") { key = k; break; }
    if (!key) return { key: null };
    const cur = UI.scene.elements.find(e => e.id === ${idL});
    const dom = document.querySelector("#inspector input[type=range]").value;
    /* rot est stocké en radian, le slider de rotation affiche des degrés */
    const expected = key === "rot" ? String(Math.round(cur.rot * 180 / Math.PI)) : String(cur[key]);
    return { key, scene: cur[key], dom, expected, stale: dom !== expected };
  })()`);
  console.log("M3 slider après annuler : " + JSON.stringify(stale));
  if (stale && stale.key) {
    ok("M3 slider resynchronisé", !stale.stale,
      "propriété « " + stale.key + " » : scène=" + stale.scene + " (attendu DOM=" + stale.expected +
      ") vs slider DOM=" + stale.dom +
      (stale.stale ? "  → DÉSYNC (doUndo ne reconstruit pas l'inspecteur)" : ""));
  }
  await tapBtn("#btnRedo");
  const lightR = await elPos(`e.kind === "light" && e.id === ${idL}`);
  ok("M3 rétablir", lightR && Math.abs(lightR.x - light1.x) < 0.01,
    "x après Rétablir : " + (lightR && lightR.x) + " (attendu " + light1.x + ")");
  await shot("3-undo-redo");

  /* ── M4 : scène Sauver → modale → Dupliquer → Ouvrir ── */
  const sceneId0 = await evalJs(`JSON.stringify(UI.scene.id)`);
  const saveRect = await selRect("#btnSave", true);
  console.log("M4 btnSave : " + JSON.stringify(saveRect) + " ; scène id " + sceneId0);
  await tap(saveRect.cx, saveRect.cy);
  await sleep(400);
  const tabS = await selRect("#tabScenes");
  await tap(tabS.cx, tabS.cy);
  await sleep(500);
  const modal = await evalJs(`JSON.stringify((() => {
    const md = document.getElementById("modalScenes");
    const q = md.getBoundingClientRect();
    const cards = [...document.querySelectorAll("#sceneList .scene-card")].map(c => ({
      name: (c.querySelector(".sc-name") || {}).textContent,
      cur: c.classList.contains("current"),
      btns: [...c.querySelectorAll(".sc-btns button")].map(b => b.textContent.trim())
    }));
    return { open: getComputedStyle(md).display !== "none",
             rect: { x: Math.round(q.x), y: Math.round(q.y), w: Math.round(q.width), h: Math.round(q.height) },
             vw: innerWidth, vh: innerHeight, cards };
  })())`);
  console.log("M4 modale : " + JSON.stringify(modal));
  await shot("4-scenes");
  ok("M4 modale ouverte", modal.open && modal.rect.x >= 0 && modal.rect.y >= 0 &&
    modal.rect.x + modal.rect.w <= modal.vw + 1 && modal.rect.y + modal.rect.h <= modal.vh + 1,
    "display≠none, rect dans le viewport " + JSON.stringify(modal.rect));
  /* Dupliquer : bouton de la carte courante (s'il existe) */
  const dupClicked = await evalJs(`(() => {
    const card = document.querySelector("#sceneList .scene-card.current") || document.querySelector("#sceneList .scene-card");
    if (!card) return "aucune carte";
    const b = [...card.querySelectorAll(".sc-btns button")].find(x => /doublon|dupli/i.test(x.textContent));
    if (!b) return "pas de bouton Doublon : " + [...card.querySelectorAll(".sc-btns button")].map(x => x.textContent).join(",");
    b.click();
    return "clic";
  })()`);
  console.log("M4 duplication : " + dupClicked);
  await sleep(500);
  /* Ouvrir sur la carte NON courante */
  const openRes = await evalJs(`(() => {
    const cards = [...document.querySelectorAll("#sceneList .scene-card")];
    const other = cards.find(c => !c.classList.contains("current"));
    if (!other) return "pas de 2e carte (" + cards.length + ")";
    const b = [...other.querySelectorAll(".sc-btns button")].find(x => /ouvrir/i.test(x.textContent));
    if (!b) return "pas de bouton Ouvrir sur l'autre carte";
    b.click();
    return "clic";
  })()`);
  await sleep(600);
  const sceneId1 = await evalJs(`JSON.stringify(UI.scene.id)`);
  /* La modale se referme via #modalRoot.hidden — PAS via #modalScenes
     (panneau interne, display:flex en permanence). Le premier run a mesuré
     le mauvais élément et cru la modale ouverte. */
  const modalRoot = await evalJs(`JSON.stringify((() => {
    const r = document.getElementById("modalRoot") || document.getElementById("modalScenes").parentElement;
    return { id: r.id, hidden: r.classList.contains("hidden") || getComputedStyle(r).display === "none" };
  })())`);
  console.log("M4 Ouvrir : " + openRes + " ; scène " + sceneId0 + " → " + sceneId1 + " ; racine modale : " + JSON.stringify(modalRoot));
  ok("M4 bascule de scène", openRes === "clic" && sceneId1 !== sceneId0,
    "scène " + sceneId0 + " → " + sceneId1);
  ok("M4 modale refermée après Ouvrir", modalRoot.hidden, "racine #" + modalRoot.id + " hidden=" + modalRoot.hidden);
  await shot("4b-scene-swapped");

  /* ── M5 : Supprimer la lumière + Annuler ──
     Le tiroir droit est ouvert depuis M1 : refermer d'abord, sinon le tap
     sur l'élément (cx≈292, sous le tiroir de 340 px) touche la sidebar. */
  await evalJs(`(document.getElementById("tabInsp").click(), '"ok"')`); /* referme */
  await sleep(400);
  const light2 = await elPos(`e.kind === "light"`);
  console.log("M5 cible : " + JSON.stringify(light2));
  await tap(light2.cx, light2.cy);
  const nBefore = await evalJs(`JSON.stringify(UI.scene.elements.length)`);
  const delRect = await evalJs(`(() => {
    const b = [...document.querySelectorAll("#inspector button")].find(x => /Supprimer/.test(x.textContent));
    if (!b) return null;
    b.scrollIntoView({ block: "nearest" });
    const q = b.getBoundingClientRect();
    return { cx: Math.round(q.x + q.width / 2), cy: Math.round(q.y + q.height / 2), txt: b.textContent.trim() };
  })()`);
  console.log("M5 supprimer : " + JSON.stringify(delRect) + " ; éléments avant : " + nBefore);
  await tap(delRect.cx, delRect.cy);
  await sleep(400);
  const nAfter = await evalJs(`JSON.stringify(UI.scene.elements.length)`);
  ok("M5 supprimer", Number(nAfter) === Number(nBefore) - 1, "éléments : " + nBefore + " → " + nAfter);
  await shot("5-delete");
  await tapBtn("#btnUndo");
  await sleep(400);
  const nUndo = await evalJs(`JSON.stringify(UI.scene.elements.length)`);
  ok("M5 annuler suppression", Number(nUndo) === Number(nBefore), "éléments après Annuler : " + nUndo);

  /* ── M6 : rotation vive ── */
  for (const [w, h, tag] of [[932, 390, "paysage 932×390"], [390, 844, "retour portrait"]]) {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
    await sleep(900);
    const m6 = await evalJs(`JSON.stringify((() => {
      const c = document.getElementById("plan").getBoundingClientRect();
      const subj = UI.scene.elements.find(e => e.kind === "subject");
      const v = UI.view;
      const sx = subj ? subj.x * v.scale + v.ox : -9999;
      const sy = subj ? subj.y * v.scale + v.oy : -9999;
      return { vw: innerWidth, vh: innerHeight,
               canvas: { w: Math.round(c.width), h: Math.round(c.height) },
               tabbar: getComputedStyle(document.getElementById("tabbar")).display,
               statusbar: getComputedStyle(document.getElementById("statusbar")).display,
               scale: +v.scale.toFixed(3),
               sujet: { x: Math.round(sx), y: Math.round(sy),
                        dans: sx >= 0 && sy >= 0 && sx <= innerWidth && sy <= innerHeight } };
    })())`);
    console.log("M6 " + tag + " : " + JSON.stringify(m6));
    await shot("6-" + (w === 932 ? "landscape" : "portrait"));
    ok("M6 " + tag, m6.tabbar !== "none" && m6.canvas.w <= m6.vw && m6.sujet.dans,
      "tabbar " + m6.tabbar + ", canvas " + m6.canvas.w + "px, sujet écran (" +
      m6.sujet.x + "," + m6.sujet.y + ") dans=" + m6.sujet.dans);
  }

  /* Verdict */
  console.log("ERREURS-PAGE=" + pageErrors.length + (pageErrors.length ? " : " + pageErrors.join(" / ") : ""));
  if (pageErrors.length) fails.push("erreurs page : " + pageErrors.join(" / "));
  console.log(fails.length
    ? "== " + fails.length + " ÉCHEC(S) :\n" + fails.map(f => "   - " + f).join("\n")
    : "== OK : toutes les interactions mobiles passent");
  ch.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });