/* probe-sync.js — synchronisation Firebase RTDB (item 7, 2026-12-20)
   Mock RTDB : serveur http node sur 127.0.0.1:9395 (GET/PUT
   /sync/SEC/scenes/<id>.json, Map en mémoire, CORS *) — la page
   (file://) le joint comme databaseURL. CDP 9394, profil .chrome-probesync.
   Phase 0 : seed localStorage lumaplans:sync {db, secret, on} + reload →
             Sync.state ready, rattrapage au boot sans erreur (distant vide).
   Phase 1 : poussée — rename + btnSave (persist patché, debounce 2 s) →
             le mock contient la scène + updatedAt numérique, lastPush > 0.
   Phase 2 : tirée — le mock renomme « DISTANTE » avec updatedAt +1 s →
             modale ☁ (config : slash final retiré) → « Tirer maintenant »
             → UI.scene.name « DISTANTE », lastPull > 0.
   Phase 3 : LWW — édition locale « LOCALE » + push (horodatage plus
             récent que le distant) → Tirer → le distant plus ancien ne
             remplace PAS : nom toujours « LOCALE ».
   Phase 4 : tombstone appliqué — mock {deleted:1, updatedAt +60 s} →
             Tirer → scène retirée du store, repli sur une nouvelle scène.
   Phase 5 : tombstone poussé — modale Scènes → « Suppr » sur la scène
             courante → le mock contient {deleted:1}.
   Phase 6 : sync simplifiée (2026-12-22) — URL ?syncdb&syncsecret →
             config posée+activée au boot et URL nettoyée ; 🎲 Génère un
             secret ; 📱 Envoyer au téléphone → lien vers l'appli publique.
   Erreurs page : Log.enable (level error). */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const http = require("http");

const PORT = 9394;      /* CDP Chrome */
const RT_PORT = 9395;   /* mock Realtime Database */
const SEC = "SEC";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-probesync");

/* Profil neuf à chaque run (2026-12-22, régression reg16) : sans rmSync, la scène
   du run précédent traîne dans le localStorage — probe-soleil mesurait dAlt 0
   (soleil déjà à la hauteur cible). Même garde que probe-arms/shotlist/insp-mobile. */
try { require("fs").rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ── Mock RTDB ── */
const rt = new Map();
const srv = http.createServer((req, res) => {
  const cors = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };
  const m = req.url.match(/^\/sync\/([^/]+)\/scenes\/([^/]+)\.json$/);
  if (req.method === "OPTIONS") {
    res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,PUT,OPTIONS", "Access-Control-Allow-Headers": "*" });
    res.end(); return;
  }
  /* Fidélité RTDB réelle (2026-12-22, phase 6) : un GET sur un chemin
     inconnu (ou un secret inconnu) renvoie 200 + null, PAS 404 — en mode
     test, Firebase répond null ; le secret généré par le 🎲, inconnu du mock
     produisait sinon une erreur page. Le 404 ne subsiste que pour un PUT
     sur une URL malformée. */
  if (req.method === "GET") {
    res.writeHead(200, cors);
    res.end(m && rt.has(m[2]) ? JSON.stringify(rt.get(m[2])) : "null");
    return;
  }
  if (!m) { res.writeHead(404, cors); res.end("{}"); return; }
  if (req.method === "PUT") {
    let b = "";
    req.on("data", d => { b += d; });
    req.on("end", () => {
      try { rt.set(m[2], JSON.parse(b)); res.writeHead(200, cors); res.end("{}"); }
      catch (e) { res.writeHead(400, cors); res.end("{}"); }
    });
    return;
  }
  res.writeHead(405, cors); res.end("{}");
});
const rtGet = id => rt.get(id) || null;
const rtSet = (id, obj) => rt.set(id, obj);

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
  if (!ws) { console.log("RAW: CHROME-INTROUVABLE"); ch.kill(); srv.close(); process.exit(1); }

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
    if (typeof raw !== "string" || raw.startsWith("EVAL-ERROR")) { console.log("  RAW: " + String(raw).slice(0, 500)); ch.kill(); srv.close(); process.exit(1); }
    return JSON.parse(raw);
  };

  await send("Runtime.enable");
  await send("Log.enable");
  await sleep(3200);

  /* ── Phase 0 : seed + reload ── */
  await evalJs(`localStorage.setItem("lumaplans:sync", JSON.stringify({ db: "http://127.0.0.1:${RT_PORT}", secret: "${SEC}", on: true })); 1`);
  await send("Page.navigate", { url: URL });
  await sleep(3400);
  const p0 = parseOr(await evalJs(`(function () {
    const s = Sync.state();
    return JSON.stringify({ on: s.on, ready: s.ready, db: s.db, secret: s.secret,
      lastPull: s.lastPull, lastErr: s.lastErr, id: UI.scene.id });
  })()`));
  console.log("-- 0 : seed + reload (rattrapage boot, distant vide) --");
  console.log("   ", JSON.stringify(p0));

  /* ── Phase 1 : poussée (persist patché, debounce 2 s) ── */
  await evalJs(`(function () { UI.scene.name = "POUSSÉE"; document.getElementById("btnSave").click(); return 1; })()`);
  await sleep(2700);
  /* Instantané profond : rtGet rend la référence vive de la Map — la
     phase 2 la mute (DISTANTE) et trahirait le verdict sinon */
  const r1raw = rtGet(p0.id);
  const r1 = r1raw ? JSON.parse(JSON.stringify(r1raw)) : null;
  const st1 = parseOr(await evalJs("JSON.stringify(Sync.state())"));
  console.log("-- 1 : poussée après btnSave (debounce 2 s) --");
  console.log("   mock:", JSON.stringify(r1 ? { name: r1.scene.name, upd: typeof r1.updatedAt } : null),
              "· lastPush:", st1.lastPush > 0, "· err:", JSON.stringify(st1.lastErr));

  /* ── Phase 2 : tirée (DISTANTE, updatedAt +1 s) + config slash final ── */
  const e2 = rtGet(p0.id);
  e2.scene.name = "DISTANTE";
  e2.updatedAt = Date.now() + 1000;
  rtSet(p0.id, e2);
  await evalJs(`(function () { document.getElementById("btnSync").click(); return 1; })()`);
  await sleep(300);
  await evalJs(`(function () {
    const i = document.getElementById("syncDb");
    i.value = "http://127.0.0.1:${RT_PORT}/";
    i.dispatchEvent(new Event("change", { bubbles: true }));
    return JSON.stringify(Sync.config());
  })()`);
  await sleep(300);
  const cfg2 = parseOr(await evalJs("JSON.stringify(Sync.config())"));
  await evalJs(`(function () { document.getElementById("btnSyncPull").click(); return 1; })()`);
  await sleep(700);
  const p2 = parseOr(await evalJs(`(function () {
    const s = Sync.state();
    const st = JSON.parse(localStorage.getItem("lumaplans:v1") || "{}");
    return JSON.stringify({ name: UI.scene.name, lastPull: s.lastPull, lastErr: s.lastErr,
      inStore: st.scenes && st.scenes[UI.scene.id] ? st.scenes[UI.scene.id].name : null });
  })()`));
  console.log("-- 2 : tirée (DISTANTE) + config slash retiré --");
  console.log("   ", JSON.stringify(p2), "· cfg.db:", JSON.stringify(cfg2.db));

  /* ── Phase 3 : LWW — édition locale plus récente que le distant ── */
  await evalJs(`(function () { UI.scene.name = "LOCALE"; document.getElementById("btnSave").click(); return 1; })()`);
  await sleep(2700);
  await evalJs(`(function () { document.getElementById("btnSyncPull").click(); return 1; })()`);
  await sleep(700);
  const p3 = parseOr(await evalJs("JSON.stringify({ name: UI.scene.name, err: Sync.state().lastErr })"));
  console.log("-- 3 : LWW — distant plus ancien ne remplace pas --");
  console.log("   ", JSON.stringify(p3));

  /* ── Phase 4 : tombstone appliqué (deleted:1, +60 s) ── */
  rtSet(p0.id, { deleted: 1, updatedAt: Date.now() + 60000 });
  await evalJs(`(function () { document.getElementById("btnSyncPull").click(); return 1; })()`);
  await sleep(700);
  const p4 = parseOr(await evalJs(`(function () {
    const st = JSON.parse(localStorage.getItem("lumaplans:v1") || "{}");
    return JSON.stringify({ now: UI.scene.id, name: UI.scene.name,
      inStore: !!(st.scenes && st.scenes[UI.scene.id]), err: Sync.state().lastErr });
  })()`));
  console.log("-- 4 : tombstone appliqué → repli nouvelle scène --");
  console.log("   ", JSON.stringify(p4));

  /* ── Phase 5 : tombstone poussé (Suppr sur la scène courante) ── */
  await evalJs(`(function () { document.getElementById("btnScenes").click(); return 1; })()`);
  await sleep(300);
  await evalJs(`(function () {
    const b = [...document.querySelectorAll("#sceneList button")].find(x => x.textContent === "Suppr");
    if (!b) return "absent";
    b.click();
    return "ok";
  })()`);
  await sleep(600);
  const r5 = rtGet(p4.now);
  console.log("-- 5 : tombstone poussé (Suppr) --");
  console.log("   mock:", JSON.stringify(r5 ? { deleted: r5.deleted, upd: typeof r5.updatedAt } : null));

  /* ── Phase 6 : sync simplifiée — lien « Envoyer au téléphone » ── */
  await send("Page.navigate", { url: URL + "?syncdb=http://127.0.0.1:" + RT_PORT + "&syncsecret=SEC-P6" });
  await sleep(3400);
  const p6 = parseOr(await evalJs(`(function () {
    const s6 = Sync.state();
    return JSON.stringify({ on: s6.on, ready: s6.ready, db: s6.db, secret: s6.secret,
      search: location.search });
  })()`));
  console.log("-- 6 : ?syncdb&syncsecret → config auto au boot --");
  console.log("   ", JSON.stringify(p6));
  await evalJs(`(function () { document.getElementById("btnSync").click(); return 1; })()`);
  await sleep(300);
  await evalJs(`(function () { document.getElementById("syncGen").click(); return 1; })()`);
  await sleep(300);
  const p6b = parseOr(await evalJs(`(function () {
    return JSON.stringify({ dom: document.getElementById("syncSecret").value, cfg: Sync.config().secret });
  })()`));
  console.log("-- 6b : bouton 🎲 Générer --");
  console.log("   ", JSON.stringify(p6b));
  await evalJs(`(function () { document.getElementById("syncSend").click(); return 1; })()`);
  await sleep(400);
  const p6c = parseOr(await evalJs(`(function () {
    return JSON.stringify({ link: document.getElementById("syncLink").value });
  })()`));
  console.log("-- 6c : lien 📱 Envoyer au téléphone --");
  console.log("   ", JSON.stringify(p6c));
  /* ── Verdict ── */
  const checks = [
    ["0 ready", p0.ready === true && p0.on === true && p0.db === "http://127.0.0.1:" + RT_PORT && p0.secret === SEC],
    ["0 boot pull sans erreur", p0.lastPull > 0 && p0.lastErr === ""],
    ["1 mock a la scène poussée", !!r1 && r1.scene.name === "POUSSÉE" && typeof r1.updatedAt === "number"],
    ["1 lastPush > 0", st1.lastPush > 0],
    ["2 config slash retiré", cfg2.db === "http://127.0.0.1:" + RT_PORT],
    ["2 tirée appliquée (DISTANTE)", p2.name === "DISTANTE"],
    ["2 lastPull > 0 · sans erreur", p2.lastPull > 0 && p2.lastErr === ""],
    ["2 store synchronisé", p2.inStore === "DISTANTE"],
    ["3 LWW : local gardé (LOCALE)", p3.name === "LOCALE"],
    ["4 tombstone → nouvelle scène", p4.now !== p0.id && p4.name.length > 0 && p4.inStore === true],
    ["4 sans erreur", p4.err === ""],
    ["5 tombstone poussé", !!r5 && r5.deleted === 1],
    ["6 lien → config auto (on, ready, SEC-P6)", p6.on === true && p6.ready === true && p6.secret === "SEC-P6" && p6.db === "http://127.0.0.1:" + RT_PORT],
    ["6 URL nettoyée après config", p6.search === ""],
    ["6b 🎲 génère un secret appliqué", p6b.dom.length > 3 && p6b.dom !== "SEC-P6" && p6b.cfg === p6b.dom],
    ["6c lien vers l'appli publique", p6c.link.indexOf("https://biiiyou.github.io/Light-On-Set/index.html?syncdb=") === 0 && p6c.link.indexOf("&syncsecret=") > 0],
    ["aucune erreur page", pageErrors.length === 0],
  ];
  let bad = 0;
  for (const [nom, ok] of checks) {
    if (!ok) { bad++; console.log("   ÉCHEC : " + nom); }
  }
  if (pageErrors.length) console.log("   ERREURS PAGE : " + JSON.stringify(pageErrors.slice(0, 4)));
  console.log(bad === 0
    ? "== OK : sync Firebase RTDB — poussée 2 s, tirée 15 s/bouton, LWW, tombstones, config slash — " + checks.length + " vérifs =="
    : "== ÉCHEC : " + bad + "/" + checks.length + " vérifs ==");
  ch.kill(); srv.close();
  process.exit(bad === 0 ? 0 : 1);
}

srv.listen(RT_PORT, "127.0.0.1", () => {
  main().catch(e => { console.log("FATAL: " + e.message); srv.close(); process.exit(1); });
});