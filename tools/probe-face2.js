/* Sonde visage bis : géométrie vs luminosité.
   (a) positions réelles des yeux depuis _lp3d.dbg.eyes vs positions théoriques ;
   (b) pixels des yeux AVEC éclairage puis SANS (faceInfo → aucune lumière)
       pour séparer « l'œil n'est pas dessiné » de « l'œil est dans l'ombre ». */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9337;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeface2"),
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

  const out = await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1")||s.elements.find(e=>e.kind==="camera");
    const prev=subj.camId,prevX=cam.x,prevY=cam.y,prevRot=cam.rot;
    const prevOn=s.elements.filter(e=>e.kind==="light").map(e=>({e:e,on:e.on}));
    subj.camId=cam.id;
    const pv=document.getElementById("subjectPreview");
    const c=pv.getContext("2d");
    const dpr=pv.width/(pv.clientWidth||pv.width)||1;
    const px=(x,y)=>{const d=c.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data;return d[0]+"."+d[1]+"."+d[2];};
    const rows=[];
    for(const ang of [-60,-45,-30,-15,0,15,30,45,60]){
      const camAz=(subj.rot||0)+ang*Math.PI/180;
      cam.x=subj.x+2.5*Math.cos(camAz);
      cam.y=subj.y+2.5*Math.sin(camAz);
      cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
      /* Passes : éclairée puis sans lumière */
      const passes={};
      let L=null;
      for(const mode of ["lum","sans"]) {
        if(mode==="sans") for(const p of prevOn) p.e.on=false;
        const info=Light.faceInfo(s,subj);
        Render.renderPreview(pv,s,subj,info,cam);
        L=pv._lp3d;
        const eyes=(L.dbg&&L.dbg.eyes||[]);
        const stt=Math.sin(L.turn),ct=Math.cos(L.turn);
        passes[mode]=eyes.map(e=>({sx:e.sx,x:+e.x.toFixed(1),d:+e.d.toFixed(2),
          /* théorique (même formule que hx(sx·0.30, 0.64)) */
          th:+(L.cx+(0.30*e.sx*ct+0.64*stt)*L.R).toFixed(1),
          px:px(e.x,e.y)}));
        if(mode==="sans") for(const p of prevOn) p.e.on=p.on;
      }
      rows.push({ang:ang,turn:+L.turn.toFixed(2),eyes:passes});
    }
    subj.camId=prev;cam.x=prevX;cam.y=prevY;cam.rot=prevRot;
    for(const p of prevOn) p.e.on=p.on;
    return JSON.stringify(rows);
  })()`);

  let rows;
  try { rows = JSON.parse(typeof out === "string" ? out : JSON.stringify(out)); }
  catch (e) { console.log("sortie brute:", out); chrome.kill(); process.exit(1); }
  for (const r of rows) {
    console.log("== " + r.ang + "° t" + r.turn + " ==");
    for (const e of r.eyes.lum) {
      const es = r.eyes.sans.find(x => x.sx === e.sx);
      console.log("  oeil sx" + (e.sx > 0 ? "+" : "-") + " x" + e.x + " (th " + e.th + ") d" + e.d + " | lum " + e.px + " | sans " + (es ? es.px : "?"));
    }
    if (!r.eyes.lum.length) console.log("  (aucun oeil)");
  }
  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });