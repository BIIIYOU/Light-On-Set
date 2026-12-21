/* Light on set — sonde visage : balayage fin des axes caméra (−180 → 180, pas 15°).
   Pour chaque angle : turn, nombre d'yeux dessinés (dbg.eyes), profondeur et
   pixel de chaque œil, pointe du nez dans le contour, pixels nez/joue.
   But : trouver les axes où yeux/nez s'éteignent alors qu'ils devraient être là. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9336;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeface"),
    "--window-size=1680,1000",
    "--allow-file-access-from-files",
    APP_URL,
  ], { stdio: "ignore" });
  let targets = null;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      targets = await res.json();
      if (targets && targets.length) break;
    } catch (e) { /* prêt */ }
    await sleep(300);
  }
  if (!targets) { console.error("Chrome introuvable"); chrome.kill(); process.exit(1); }
  const page = targets.find(t => t.type === "page" && (t.url || "").indexOf("index.html") >= 0);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  ws.onmessage = ev => {
    const m = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  };
  const send = (method, params) => new Promise(res => {
    const i = ++id; pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  await new Promise(r => { ws.onopen = r; });
  await send("Runtime.enable");
  await sleep(3000);
  const evalJs = async expr => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
    if (r.result && r.result.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(r.result.exceptionDetails).slice(0, 600);
    return r.result && r.result.result ? r.result.result.value : JSON.stringify(r.result).slice(0, 300);
  };

  /* Angles à photographier en plus du tableau (rempli après coup via __shotAngs) */
  const out = await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1")||s.elements.find(e=>e.kind==="camera");
    const prev=subj.camId,prevX=cam.x,prevY=cam.y,prevRot=cam.rot;
    subj.camId=cam.id;
    const pv=document.getElementById("subjectPreview");
    const c=pv.getContext("2d");
    const dpr=pv.width/(pv.clientWidth||pv.width)||1;
    const px=(x,y)=>{const d=c.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data;return d[0]+"."+d[1]+"."+d[2];};
    const rows=[];
    for(let ang=-180;ang<=180;ang+=15){
      const camAz=(subj.rot||0)+ang*Math.PI/180;
      cam.x=subj.x+2.5*Math.cos(camAz);
      cam.y=subj.y+2.5*Math.sin(camAz);
      cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
      const info=Light.faceInfo(s,subj);
      Render.renderPreview(pv,s,subj,info,cam);
      const L=pv._lp3d;
      const stt=Math.sin(L.turn),ast=Math.abs(stt),ns=stt>=0?1:-1;
      const nx=L.cx+ns*L.R*(0.28+0.57*ast);
      const eA={x:L.cx+(-0.30*L.ct+0.64*stt)*L.R,d:0.64*L.ct+0.30*stt};
      const eB={x:L.cx+( 0.30*L.ct+0.64*stt)*L.R,d:0.64*L.ct-0.30*stt};
      const near=eA.d>=eB.d?eA:eB, far=eA.d>=eB.d?eB:eA;
      L.dbg.headPath();
      const inNose=c.isPointInPath(nx*dpr,(L.cy+L.R*0.20)*dpr);
      const eyes=(L.dbg&&L.dbg.eyes||[]);
      rows.push({
        ang:ang, turn:+L.turn.toFixed(2),
        nY:eyes.length,
        eyes:eyes.map(e=>({x:Math.round(e.x),d:+e.d.toFixed(2),px:px(e.x,e.y)})),
        dansNez:inNose,
        nez:px(nx,L.cy+L.R*0.20),
        joue:px(L.cx+(0.45*L.ct+0.55*stt)*L.R,L.cy+L.R*0.30)
      });
    }
    subj.camId=prev;cam.x=prevX;cam.y=prevY;cam.rot=prevRot;
    return JSON.stringify(rows);
  })()`);

  let rows;
  try { rows = JSON.parse(typeof out === "string" ? out : JSON.stringify(out)); }
  catch (e) { console.log("sortie brute:", out); chrome.kill(); process.exit(1); }
  for (const r of rows) {
    console.log(
      String(r.ang).padStart(4) + "° t" + String(r.turn).padStart(5) +
      " yeux:" + r.nY +
      (r.eyes.length ? " [" + r.eyes.map(e => e.d + "@" + e.px).join(" | ") + "]" : "") +
      " nez:" + (r.dansNez ? "D " : ". ") + r.nez + " joue:" + r.joue
    );
  }
  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });