/* Sonde visage 4 : ASCII-art de la tête par angle (−60 → +60, pas 15°).
   Luminance → caractères ; les pixels « plats » 147-156 sont marqués ·
   pour repérer le patch uni qui recouvre les yeux. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9339;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeface4"),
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
    subj.camId=cam.id;
    const pv=document.getElementById("subjectPreview");
    const c=pv.getContext("2d");
    const RAMPE=" .,-~:;=!*#$%@@"; const rgbaAt=[];
    const dumps=[];
    for(let ang=-60;ang<=60;ang+=15){
      const camAz=(subj.rot||0)+ang*Math.PI/180;
      cam.x=subj.x+2.5*Math.cos(camAz);
      cam.y=subj.y+2.5*Math.sin(camAz);
      cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
      const info=Light.faceInfo(s,subj);
      Render.renderPreview(pv,s,subj,info,cam);
      const L=pv._lp3d;
      /* boîte : cx ± 1.3R, cy ± 1.15R ; pas 2 px ; dpr */
      const dpr=pv.width/(pv.clientWidth||pv.width)||1;
      const x0=Math.round((L.cx-L.R*1.3)*dpr), y0=Math.round((L.cy-L.R*1.15)*dpr);
      const w=Math.round(L.R*2.6*dpr), h=Math.round(L.R*2.3*dpr);
      const step=2;
      const d=c.getImageData(x0,y0,w,h).data;
      const lines=[];
      for(let yy=0;yy<h;yy+=step){
        let line="";
        for(let xx=0;xx<w;xx+=step){
          const i=((yy)*w+xx)*4;
          const Lv=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];
          const plat=(Lv>=147&&Lv<=156);
          if(plat&&rgbaAt.length<3&&xx>w*0.4&&xx<w*0.6)rgbaAt.push([xx,yy,d[i],d[i+1],d[i+2],d[i+3],(xx*4+yy*w*4)]);
          line+= plat ? "o" : RAMPE[Math.min(15,Math.max(0,Math.round(Lv/255*15)))];
        }
        lines.push(line);
      }
      const eyes=(L.dbg&&L.dbg.eyes||[]).map(e=>({sx:e.sx,d:+e.d.toFixed(2),ex:Math.round((e.x-L.cx)/L.R*10)/10,ey:Math.round((e.y-L.cy)/L.R*10)/10}));
      dumps.push({ang:ang,eyes:eyes,lines:lines,rgba:rgbaAt.slice(),w:w,h:h,dlen:d.length,pvw:pv.width,pvh:pv.height,dpr:dpr,cx:L.cx,cy:L.cy,R:L.R});
    }
    subj.camId=prev;cam.x=prevX;cam.y=prevY;cam.rot=prevRot;
    return JSON.stringify(dumps);
  })()`);

  let dumps;
  try { dumps = JSON.parse(typeof out === "string" ? out : JSON.stringify(out)); }
  catch (e) { console.log("sortie brute:", String(out).slice(0, 800)); chrome.kill(); process.exit(1); }
  for (const dm of dumps) {
    console.log("\n===== " + dm.ang + "° =====  yeux: " + dm.eyes.map(e => "sx" + (e.sx > 0 ? "+" : "-") + " d" + e.d + " @" + e.ex + "," + e.ey).join(" | "));
    console.log("DIAG w"+dm.w+" h"+dm.h+" dlen"+dm.dlen+" pv"+dm.pvw+"x"+dm.pvh+" dpr"+dm.dpr+" cx"+dm.cx.toFixed(1)+" cy"+dm.cy.toFixed(1)+" R"+dm.R.toFixed(1)+" rgba"+JSON.stringify(dm.rgba));
    for (const ln of dm.lines) console.log(ln);
  }
  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });