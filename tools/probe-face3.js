/* Sonde visage ter : région 11×11 autour de chaque œil (pas 1 px) —
   min/mean luminance + nombre de pixels sombres (<100) = cœur iris présent ?
   Angles −60..60 par pas de 15 + screenshots aux 6 angles. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9338;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeface3"),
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
    const dpr=pv.width/(pv.clientWidth||pv.width)||1;
    /* région h×h centrée : min, mean, nb px < 100, nb px > 215 */
    const region=(x,y,h)=>{
      const x0=Math.round((x-h/2)*dpr),y0=Math.round((y-h/2)*dpr);
      const d=c.getImageData(Math.max(0,x0),Math.max(0,y0),Math.round(h*dpr),Math.round(h*dpr)).data;
      let mn=999,mx=0,sum=0,n=0,dk=0,lt=0;
      for(let i=0;i<d.length;i+=4){const L=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];
        if(L<mn)mn=L;if(L>mx)mx=L;sum+=L;n++;if(L<100)dk++;if(L>215)lt++;}
      return {mn:Math.round(mn),mx:Math.round(mx),mean:Math.round(sum/n),dk:dk,lt:lt,n:n};
    };
    const rows=[];const shots={};
    for(let ang=-60;ang<=60;ang+=15){
      const camAz=(subj.rot||0)+ang*Math.PI/180;
      cam.x=subj.x+2.5*Math.cos(camAz);
      cam.y=subj.y+2.5*Math.sin(camAz);
      cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
      const info=Light.faceInfo(s,subj);
      Render.renderPreview(pv,s,subj,info,cam);
      const L=pv._lp3d;
      const eyes=(L.dbg&&L.dbg.eyes||[]);
      const hh=Math.max(7,Math.round(L.R*0.30));
      rows.push({ang:ang,turn:+L.turn.toFixed(2),R:+L.R.toFixed(1),hh:hh,
        eyes:eyes.map(e=>({sx:e.sx,d:+e.d.toFixed(2),reg:region(e.x,e.y,hh)}))});
      if([-60,-45,-15,0,15,45,60].includes(ang)){
        const durl=pv.toDataURL("image/png");
        shots[ang]=durl.slice(durl.indexOf(",")+1);
      }
    }
    subj.camId=prev;cam.x=prevX;cam.y=prevY;cam.rot=prevRot;
    window.__shots2=shots;
    return JSON.stringify(rows);
  })()`);

  let rows;
  try { rows = JSON.parse(typeof out === "string" ? out : JSON.stringify(out)); }
  catch (e) { console.log("sortie brute:", out); chrome.kill(); process.exit(1); }
  for (const r of rows) {
    console.log("== " + r.ang + "° t" + r.turn + " R" + r.R + " hh" + r.hh + " ==");
    for (const e of r.eyes)
      console.log("  oeil sx" + (e.sx > 0 ? "+" : "-") + " d" + e.d + " min" + e.reg.mn + " mean" + e.reg.mean + " max" + e.reg.mx + " sombres:" + e.reg.dk + "/" + e.reg.n + " clairs:" + e.reg.lt);
    if (!r.eyes.length) console.log("  (aucun oeil)");
  }
  /* screenshots */
  const shotsStr = await evalJs(`JSON.stringify(window.__shots2||{})`);
  try {
    const shots = JSON.parse(shotsStr);
    for (const [ang, b64] of Object.entries(shots)) {
      const f = path.join(__dirname, "shot-face-" + (ang < 0 ? "n" + String(-ang) : String(ang)) + ".png");
      fs.writeFileSync(f, Buffer.from(b64, "base64"));
      console.log("shot " + f + " (" + fs.statSync(f).size + " o)");
    }
  } catch (e) { console.log("shots: " + e.message); }
  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });