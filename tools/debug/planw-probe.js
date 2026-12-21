/* planw-probe — jetable : où vivent les 61 px de canvas entre
   « ☁ Sync visible » (planW 1505) et « ☁ Sync masqué » (planW 1444) ?
   Une seule passe : mesure les rects avec le bouton visible, puis bascule
   la classe .hidden en page, force le reflow et re-mesure.
   Port 9397, profil .chrome-planwdbg. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");

const PORT = 9397;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..", "..");
const PROFILE = path.join(DIR, "tools", ".chrome-planwdbg");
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
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(300);
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      const list = await res.json();
      const page = list.find(t => t.type === "page" && t.webSocketDebuggerUrl);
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

  await send("Runtime.enable");
  await sleep(3200);

  const out = await evalJs(`(function () {
    const r = el => { const b = el.getBoundingClientRect();
      return [Math.round(b.width * 10) / 10, Math.round(b.height * 10) / 10, Math.round(b.left * 10) / 10]; };
    const de = document.documentElement;
    const btn = document.getElementById("btnSync");
    const bar = document.getElementById("topbar");
    const main = document.getElementById("main");
    const snap = tag => JSON.stringify({
      tag: tag,
      inner: [window.innerWidth, window.innerHeight],
      client: [de.clientWidth, de.clientHeight],
      bar: r(bar) , barScroll: bar.scrollWidth, barWrap: getComputedStyle(bar).flexWrap,
      main: r(main),
      stage: r(document.getElementById("stage")),
      pal: r(document.getElementById("palette")),
      side: r(document.getElementById("sidebar")),
      btn: r(btn),
      cols: getComputedStyle(main).gridTemplateColumns,
    });
    const a0 = snap("etat-initial");
    btn.classList.remove("hidden");
    void bar.offsetWidth;
    const a = snap("visible");
    btn.classList.add("hidden");
    void bar.offsetWidth; /* reflow force */
    const b = snap("masque");
    return a0 + "\\n" + a + "\\n" + b;
  })()`);
  console.log(out);

  ws.close(); ch.kill();
  process.exit(0);
}

main().catch(e => { console.error(e); process.exit(1); });