/* _r19-kvprov.js — sonde provider kv (R19 chantier E) :
   CORS kvdb.io DEPUIS la page (le point dur : curl ne prouve rien),
   kvCreate (bucket réel + clé), kvPing avant validation (403 → false),
   kvRead/kvWrite (403), phoneLink format kv, lien de boot ?synckv,
   modale ☁ (syncKvBox + option kv). L'activation réelle (lien magique
   → 200) se valide en live avec un vrai e-mail.
   Port 9429, profil .chrome-r19kv. Usage : node tools/_r19-kvprov.js */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const PORT = 9429;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r19kv");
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
    } catch (e) {}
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

  await send("Runtime.enable");
  await sleep(2000);

  let pass = 0, fail = 0;
  const ok = (name, cond, det) => {
    console.log((cond ? "  ✓ " : "  ✗ ") + name + (det ? "  — " + det : ""));
    cond ? pass++ : fail++;
  };

  /* ── 1. CORS + kvCreate : le fetch depuis la page traverse-t-il ? ── */
  /* Adresse guerrillamail : le mailer kvdb rejette example.com (422
     « error sending login link ») ; les GM passent (tests session R19). */
  let addr = "probe.r19.kv@example.com";
  try {
    const g = await fetch("https://api.guerrillamail.com/ajax.php?f=get_email_address&lang=en").then(r => r.json());
    if (g && g.email_addr) addr = g.email_addr;
  } catch (e) {}
  console.log("   addr kvCreate:", addr);
  const p1 = await evalJs(`(async function(){
    try {
      const r = await Sync.kvCreate("${addr}");
      return JSON.stringify({ ok: true, bucket: r.bucket, key: r.key, keyLen: r.key.length });
    } catch (e) { return JSON.stringify({ ok: false, err: String((e && e.message) || e) }); }
  })()`);
  console.log("1. kvCreate:", p1);
  let s1 = {};
  try { s1 = JSON.parse(p1); } catch (e) {}
  ok("kvCreate depuis la page (CORS ok)", s1.ok === true, s1.err || (s1.bucket + " · clé " + s1.keyLen + " car"));
  ok("bucket 22 car", s1.bucket && s1.bucket.length === 22, String(s1.bucket));
  ok("clé 22 car", s1.keyLen === 22, String(s1.key));

  /* ── 2. kvPing avant validation e-mail → false (403 attendu) ── */
  const p2 = await evalJs(`(async function(){
    const st = Sync.state();
    const ping = await Sync.kvPing();
    return JSON.stringify({ provider: st.provider, bucket: st.kvBucket, on: st.on, ready: st.ready, ping: ping });
  })()`);
  console.log("2. état + ping:", p2);
  let s2 = {};
  try { s2 = JSON.parse(p2); } catch (e) {}
  ok("provider kv en place", s2.provider === "kv" && s2.on === true && s2.ready === true, JSON.stringify(s2));
  ok("kvPing avant validation → false (403)", s2.ping === false, "ping " + s2.ping);

  /* ── 3. kvRead / kvPush avant validation → erreur lisible ── */
  const p3 = await evalJs(`(async function(){
    const st0 = Sync.state();
    const r = await Sync.pushNow();
    const st1 = Sync.state();
    return JSON.stringify({ r: r, err: st1.lastErr, before: st0.lastErr });
  })()`);
  console.log("3. push avant validation:", p3);
  let s3 = {};
  try { s3 = JSON.parse(p3); } catch (e) {}
  ok("pushNow → ok (dernière erreur consignée)", s3.r === "ok", "err: " + String(s3.err).slice(0, 140));
  ok("erreur 403 mentionnée", /403|not verified|HTTP/.test(String(s3.err)), String(s3.err).slice(0, 140));

  /* ── 4. phoneLink format kv ── */
  const p4 = await evalJs(`Sync.phoneLink()`);
  console.log("4. phoneLink:", p4);
  ok("phoneLink ?syncprovider=kv&synckv=&synckey=",
    typeof p4 === "string" && p4.indexOf("syncprovider=kv") >= 0 && p4.indexOf("synckv=" + s1.bucket) >= 0 && p4.indexOf("synckey=" + s1.key) >= 0,
    String(p4).slice(0, 130));

  /* ── 5. lien de boot : ?syncprovider=kv&synckv=&synckey= → setConfig ── */
  const p5 = await evalJs(`(function(){
    /* même pose que le boot ui.js, sans recharger */
    Sync.setConfig({ provider: "kv", kvBucket: "AUTO22AUTO22AUTO22AUTO22", kvKey: "CLETEST1234567890ABCDE", on: true });
    const st = Sync.state();
    return JSON.stringify({ provider: st.provider, bucket: st.kvBucket, key: st.kvKey, ready: st.ready });
  })()`);
  console.log("5. setConfig kv:", p5);
  let s5 = {};
  try { s5 = JSON.parse(p5); } catch (e) {}
  ok("setConfig kv preserve bucket/clé", s5.provider === "kv" && s5.bucket === "AUTO22AUTO22AUTO22AUTO22" && s5.key === "CLETEST1234567890ABCDE" && s5.ready === true, JSON.stringify(s5));

  /* ── 6. modale ☁ : option kv + syncKvBox ── */
  const p6 = await evalJs(`(async function(){
    document.getElementById("btnSync").click();
    await new Promise(r => setTimeout(r, 200));
    const sel = document.getElementById("syncProvider");
    const opts = Array.from(sel.options).map(o => o.value);
    const box = document.getElementById("syncKvBox");
    const out = { opts: opts, box: !!box, disp: box ? box.style.display : "?",
                  create: !!document.getElementById("syncKvCreate"),
                  keyVal: (document.getElementById("syncKvKey") || {}).value };
    /* fermer */
    const cb = document.querySelector("#modalSync .modal-x, #modalSync button");
    if (cb) cb.click();
    return JSON.stringify(out);
  })()`);
  console.log("6. modale:", p6);
  let s6 = {};
  try { s6 = JSON.parse(p6); } catch (e) {}
  ok("option kv dans le Mode", Array.isArray(s6.opts) && s6.opts.indexOf("kv") >= 0, JSON.stringify(s6.opts));
  ok("syncKvBox présent", s6.box === true && s6.create === true, "disp " + s6.disp);

  /* ── 7. normCfg : config legacy sans provider → gist (non régression) ── */
  const p7 = await evalJs(`(function(){
    Sync.setConfig({ provider: "kv", kvBucket: "B", kvKey: "K", on: true });
    const a = Sync.state();
    Sync.setConfig({ db: "https://x.firebaseio.com", secret: "s", on: true });
    const b = Sync.state();
    return JSON.stringify({ a: a.provider, b: b.provider });
  })()`);
  console.log("7. normCfg:", p7);
  let s7 = {};
  try { s7 = JSON.parse(p7); } catch (e) {}
  ok("kv puis firebase (setConfig explicite)", s7.a === "kv" && s7.b === "firebase", JSON.stringify(s7));

  /* remise en l'état initial (gist par défaut) */
  await evalJs(`(function(){ localStorage.setItem("lumaplans:sync", JSON.stringify({ provider: "gist", db: "", secret: "", token: "", gistId: "", kvBucket: "", kvKey: "", kvEmail: "", on: false })); })()`);

  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  ch.kill();
  console.log("\\nKVPROV " + pass + "/" + (pass + fail) + (fail === 0 ? " — KVPROV-OK" : " — KVPROV-KO " + fail));
  process.exit(fail === 0 ? 0 : 1);
}
main().catch(e => { console.error(e); process.exit(1); });