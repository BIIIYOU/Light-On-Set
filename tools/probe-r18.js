/* probe-r18.js — sondes de régression R18 (2026-12-28)
   16 checks sur les 4 chantiers (+ B4 chantier D R19) :
     A  sections repliables (titres cliquables, corps hidden, foldMap LS)
     B  sujets (6 presets DATA, dédup des noms via la palette, bouton
        « ➕ Ajouter un sujet », row Aperçu)
     C  intégration visage (row « Intégration », 4 modes R19, faceMode posé)
     D  sync Gist (modale ☁, fetch mocké GitHub : création, poussée de
        TOUTES les scènes, phoneLink, tirée LWW, tombstone, état)
     E  aucune exception page pendant le run
   Harness : Chrome headless CDP port 9423, profil .chrome-r18 (neuf à
   chaque run), file:///index.html.
   Usage : node tools/probe-r18.js   (~30 s) — exit 0 si tout passe. */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9423;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r18");
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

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
          if (m.method === "Runtime.exceptionThrown") {
            const d = m.params.exceptionDetails;
            pageErrors.push((d.exception && d.exception.description) || d.text || "?");
          }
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
  async function evalJs(expr) {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    const m = r.result;
    if (m.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(m.exceptionDetails).slice(0, 700);
    return m.result ? m.result.value : JSON.stringify(m).slice(0, 300);
  }

  let n = 0, ok = 0;
  const check = (name, pass, detail) => {
    n++;
    if (pass) ok++;
    console.log("  " + (pass ? "✓" : "✗") + " " + name.padEnd(46) + (detail === undefined ? "" : String(detail).slice(0, 90)));
  };
  const js = async expr => {
    const raw = await evalJs(expr);
    if (typeof raw !== "string") return { __raw: raw };
    if (raw.startsWith("EVAL-ERROR")) return { __err: raw.slice(0, 300) };
    try { return JSON.parse(raw); } catch (e) { return { __val: raw }; }
  };

  await send("Runtime.enable");
  await sleep(3600);   /* boot + GLB maille */

  /* ══ B — sujets ══ */
  let o = await js(`(function(){
    return JSON.stringify({ n: DATA.SUBJECTS.length });
  })()`);
  check("B1 catalogue DATA.SUBJECTS = 6 presets", o.n === 6, o.n);

  o = await js(`(async function(){
    const tab = [...document.querySelectorAll("button")].find(b => b.textContent.trim() === "Sujets");
    if (!tab) return JSON.stringify({ err: "onglet Sujets introuvable" });
    tab.click();
    await new Promise(r => setTimeout(r, 150));
    /* R19 : le 1er .pal-item de l'onglet est « ➕ Ajouter un sujet »
       (handler click), pas un preset (handler pointerdown/glisser) —
       cibler les presets pour le test de dédup. */
    const items = [...document.querySelectorAll(".pal-item")].filter(x => !x.classList.contains("pal-add"));
    /* R20 : palette Sujets réduite à 1 preset (fix 4) — le seuil < 2 faisait
       sortir la phase B tôt : aucun sujet ajouté ni sélectionné, inspecteur
       vide en C1/A1 (KO en cascade). Un seul preset suffit au test de dédup. */
    if (items.length < 1) return JSON.stringify({ err: "pal-item " + items.length });
    const it = items[0];
    const click = () => {
      it.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: 120, clientY: 120 }));
      window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: 120, clientY: 120 }));
    };
    const before = UI.scene.elements.filter(e => e.kind === "subject").length;
    click();
    await new Promise(r => setTimeout(r, 120));
    click();
    await new Promise(r => setTimeout(r, 120));
    const subs = UI.scene.elements.filter(e => e.kind === "subject");
    const names = subs.slice(before).map(e => e.name);
    /* R19 chantier D : le bouton « ➕ Ajouter un sujet » en un tap */
    const addIt = document.querySelector(".pal-item.pal-add");
    if (addIt) addIt.click();
    await new Promise(r => setTimeout(r, 150));
    const subs2 = UI.scene.elements.filter(e => e.kind === "subject");
    const allNames = subs2.map(e => e.name);
    const apercu = [...document.querySelectorAll(".insp-row")]
      .some(r => { const l = r.querySelector("label"); return l && l.textContent === "Aperçu"; });
    return JSON.stringify({ names: names, uniq: new Set(allNames).size === allNames.length, apercu: apercu,
                            total: subs2.length, before: before, hasAdd: !!addIt });
  })()`);
  if (o.err) check("B2 dédup des noms (2 ajouts même preset)", false, o.err);
  else {
    const dedup = o.names.length === 2 && o.names.every(x => /^Sujet/.test(x)) && o.uniq;
    check("B2 dédup des noms (2 ajouts même preset)", dedup, o.names.join(" + "));
    check("B3 row « Aperçu » inspecteur (>1 sujet)", o.apercu === true, "total " + o.total);
    check("B4 bouton « ➕ Ajouter un sujet » (R19)",
      o.hasAdd === true && o.total === o.before + 3 && o.uniq,
      "total " + o.total + " (avant " + o.before + ")");
  }

  /* ══ C — intégration visage ══ */
  o = await js(`(function(){
    const row = [...document.querySelectorAll(".insp-row")].find(r => {
      const l = r.querySelector("label"); return l && l.textContent === "Intégration";
    });
    if (!row) return JSON.stringify({ err: "row Intégration absente" });
    const sel = row.querySelector("select");
    if (!sel) return JSON.stringify({ err: "pas de select" });
    const opts = [...sel.options].map(x => x.value);
    sel.value = "fondu";
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    const subj = UI.scene.elements.filter(e => e.kind === "subject").slice(-1)[0];
    return JSON.stringify({ opts: opts, mode: subj.faceMode || "" });
  })()`);
  if (o.err) check("C1 row « Intégration » (4 modes)", false, o.err);
  else {
    check("C1 row « Intégration » (4 modes)",
      o.opts.join(",") === "pose,peau,fondu,estompe", o.opts.join(","));
    check("C2 changement → subj.faceMode = fondu", o.mode === "fondu", o.mode);
  }

  /* ══ A — sections repliables (inspecteur sujet ouvert) ══ */
  o = await js(`(function(){
    const ts = document.querySelectorAll(".insp-sec-title");
    const t = ts[0];
    if (!t) return JSON.stringify({ err: "aucun titre", n: ts.length });
    const b = t.nextElementSibling;
    const isBody = b && b.classList.contains("insp-sec-body");
    t.click();
    const folded = t.classList.contains("folded") && b.hidden;
    const ls1 = localStorage.getItem("lumaplans:secfold") || "";
    t.click();
    const unfolded = !t.classList.contains("folded") && !b.hidden;
    return JSON.stringify({ n: ts.length, isBody: isBody, folded: folded, unfolded: unfolded, ls: ls1.slice(0, 120), title: t.textContent });
  })()`);
  if (o.err) check("A1 titres de sections présents", false, o.err);
  else {
    check("A1 titres de sections présents (≥6, corps)", o.n >= 6 && o.isBody === true, o.n + " titres");
    check("A2 clic → repli (folded+hidden) → déplie", o.folded === true && o.unfolded === true, o.title);
    check("A3 repli persisté lumaplans:secfold", /"true"/.test(o.ls) || o.ls.indexOf("true") >= 0, o.ls.slice(0, 60));
  }

  /* ══ D — sync Gist (fetch mocké) ══ */
  o = await js(`(function(){
    window.__ghLog = [];
    window.__ghDoc = null;
    const of = window.fetch.bind(window);
    window.fetch = async function(url, opt) {
      const u = String(url);
      if (u.indexOf("api.github.com") >= 0) {
        const method = (opt && opt.method) || "GET";
        let body = null;
        try { body = opt && opt.body ? JSON.parse(opt.body) : null; } catch (e) {}
        window.__ghLog.push({ u: u, method: method });
        const J = o => new Response(JSON.stringify(o), { status: 200, headers: { "Content-Type": "application/json" } });
        if (method === "POST") {
          window.__ghDoc = body && body.files ? JSON.parse(body.files["scenes.json"].content) : { scenes: {} };
          return J({ id: "GIST1" });
        }
        if (method === "PATCH") {
          window.__ghDoc = body && body.files ? JSON.parse(body.files["scenes.json"].content) : window.__ghDoc;
          return J({ id: "GIST1" });
        }
        const content = window.__ghDoc ? JSON.stringify(window.__ghDoc) : "";
        return J({ id: "GIST1", files: { "scenes.json": { content: content } } });
      }
      return of(url, opt);
    };
    document.getElementById("btnSync").click();
    const prov = document.getElementById("syncProvider");
    const gb = document.getElementById("syncGistBox");
    const fb = document.getElementById("syncFbBox");
    return JSON.stringify({
      prov: prov ? prov.value : null,
      gvis: gb ? gb.style.display !== "none" : null,
      fvis: fb ? fb.style.display !== "none" : null,
      create: !!document.getElementById("syncCreate"),
    });
  })()`);
  check("D1 modale ☁ : mode Gist, boxes, bouton Créer",
    o.prov === "gist" && o.gvis === true && o.fvis === false && o.create === true, JSON.stringify(o));

  o = await js(`(async function(){
    document.getElementById("syncToken").value = "ghp_test123";
    document.getElementById("syncToken").dispatchEvent(new Event("change", { bubbles: true }));
    document.getElementById("syncCreate").click();
    for (let i = 0; i < 40 && Sync.config().gistId !== "GIST1"; i++) await new Promise(r => setTimeout(r, 150));
    const c = Sync.config();
    const post = (window.__ghLog || []).find(x => x.method === "POST");
    const doc = window.__ghDoc || { scenes: {} };
    const cur = UI.scene.id;
    const hasCur = !!(doc.scenes && doc.scenes[cur] && doc.scenes[cur].scene);
    const nScenes = doc.scenes ? Object.keys(doc.scenes).length : 0;
    return JSON.stringify({ gistId: c.gistId, token: c.token, provider: c.provider,
                            post: !!post, hasCur: hasCur, nScenes: nScenes });
  })()`);
  check("D2 Créer → gist + poussée de toutes les scènes",
    o.gistId === "GIST1" && o.post === true && o.hasCur === true && o.nScenes >= 1,
    "gist " + o.gistId + " · POST " + o.post + " · scènes " + o.nScenes);

  o = await js(`(function(){
    const l = Sync.phoneLink();
    return JSON.stringify({ g: l.indexOf("syncprovider=gist") >= 0, t: l.indexOf("synctoken=ghp_test123") >= 0 });
  })()`);
  check("D3 phoneLink porte provider+token", o.g === true && o.t === true);

  o = await js(`(async function(){
    const cur = UI.scene.id;
    const sc = JSON.parse(JSON.stringify(UI.scene));
    sc.name = "Scène TEST PULL";
    window.__ghDoc.scenes[cur] = { scene: sc, updatedAt: Date.now() + 99999 };
    await Sync.pullNow();
    await new Promise(r => setTimeout(r, 250));
    return JSON.stringify({ name: UI.scene.name });
  })()`);
  check("D4 tirée LWW → scène distante plus récente appliquée", o.name === "Scène TEST PULL", o.name);

  o = await js(`(async function(){
    const cur = UI.scene.id;
    Sync.tombstone(cur);
    for (let i = 0; i < 30 && !(window.__ghDoc.scenes[cur] && window.__ghDoc.scenes[cur].deleted); i++)
      await new Promise(r => setTimeout(r, 150));
    const rec = window.__ghDoc.scenes[cur] || {};
    return JSON.stringify({ deleted: rec.deleted === 1 });
  })()`);
  check("D5 tombstone → deleted:1 dans le gist", o.deleted === true);

  o = await js(`(function(){
    const s = window.__syncState();
    return JSON.stringify({ p: s.provider, r: s.ready, g: s.gistId, push: !!s.lastPush, pull: !!s.lastPull, err: s.lastErr || "" });
  })()`);
  check("D6 __syncState : provider gist, prêt, push+pull",
    o.p === "gist" && o.r === true && o.g === "GIST1" && o.push && o.pull, "err: " + (o.err || "—"));

  /* ══ E — exceptions page ══ */
  check("E1 aucune exception page pendant le run", pageErrors.length === 0,
    pageErrors.length ? pageErrors[0].slice(0, 80) : "0");

  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  ch.kill();
  console.log("SONDES R18 : " + ok + "/" + n + (ok === n ? " ✓" : ""));
  console.log("R18-EXIT " + (ok === n ? 0 : 1));
  process.exit(ok === n ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });