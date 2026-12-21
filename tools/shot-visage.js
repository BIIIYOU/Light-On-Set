/* shot-visage.js — captures PNG pour identifier le « cercle » signalé
   sur le haut du visage (2026-12-20).
   4 PNG dans tools/ : aperçu visage (défaut), aperçu bodyMode (camLink
   + recul), plan 2D, vue 3D. + méta sujet (coiffure, lunettes…).
   Port 9368, profil .chrome-shotvisage. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 9368;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-shotvisage");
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
  async function evalJs(expr) {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    const m = r.result;
    if (m.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(m.exceptionDetails).slice(0, 500);
    return m.result ? m.result.value : undefined;
  }

  await send("Runtime.enable");
  await sleep(3200);

  const meta = JSON.parse(await evalJs(`(() => {
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const pv = document.getElementById("subjectPreview");
    return JSON.stringify({
      defId: subj.defId, sex: subj.sex, hair: subj.hair, hairColor: subj.hairColor,
      glasses: subj.glasses, beard: subj.beard, skin: subj.skin, shirt: subj.shirt,
      camId: subj.camId || "", pvW: pv.width, pvH: pv.height,
      nElem: S.elements.length,
    });
  })()`));
  console.log("méta:", JSON.stringify(meta));

  const shotPng = async (sel, name) => {
    const raw = await evalJs(`document.getElementById("${sel}").toDataURL("image/png")`);
    if (typeof raw !== "string" || raw.indexOf("data:") !== 0) { console.log("SHOT-ERR " + name + ": " + String(raw).slice(0, 200)); return false; }
    fs.writeFileSync(path.join(DIR, "tools", name), Buffer.from(raw.slice(raw.indexOf(",") + 1), "base64"));
    console.log("   " + name + " écrit");
    return true;
  };

  await shotPng("subjectPreview", "shot-visage-face.png");
  await shotPng("plan", "shot-visage-plan2d.png");

  /* bodyMode : camLink + recul le long de l'axe */
  await evalJs(`(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const S = UI.scene;
    const subj = S.elements.find(e => e.kind === "subject");
    const cam = S.elements.find(e => e.kind === "camera");
    subj.camId = cam.id;
    subj.carried = [];
    const fov = Light.fovOf(cam);
    const need = (subj.headR || 0.105) * 2.3 / 0.15 / (2 * Math.tan(fov.v / 2));
    const dx = cam.x - subj.x, dy = cam.y - subj.y;
    const d0 = Math.hypot(dx, dy) || 1;
    const dn = Math.max(d0 * 2.6, need);
    cam.x = +(subj.x + dx / d0 * dn).toFixed(2);
    cam.y = +(subj.y + dy / d0 * dn).toFixed(2);
    document.getElementById("pvFace").click();
    UI.requestRender(); await sleep(500);
    return "ok";
  })()`);
  await shotPng("subjectPreview", "shot-visage-body.png");

  /* vue 3D */
  await evalJs(`document.getElementById("pv3d").click(); "ok"`);
  await sleep(700);
  await shotPng("plan", "shot-visage-3d.png");

  ch.kill();
  process.exit(0);
}
main().catch(e => { console.log("FATAL " + e.message); process.exit(1); });