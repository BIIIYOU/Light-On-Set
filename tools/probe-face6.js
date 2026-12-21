/* Sonde 6 : ordre des fill/stroke pendant Render.renderPreview a 0° et -30°.
   Patch du ctx d'apercu : chaque fill journalise son fillStyle + bbox du path
   courant ; suivi des pixels cibles (centres d'yeux, sommet du crane, joue).
   But : l'oeil est-il dessinus puis couvert ? ou jamais dessinus ? */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9340;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeface6"),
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
    } catch (e) { /* pas encore pret */ }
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

  for (const ang of [0, -30]) {
    const out = await evalJs(`(()=>{
      const ANG=${ang};
      const s=UI.scene;
      const subj=s.elements.find(e=>e.kind==="subject");
      const cam=s.elements.find(e=>e.label==="Cam 1")||s.elements.find(e=>e.kind==="camera");
      const prev=subj.camId,prevX=cam.x,prevY=cam.y,prevRot=cam.rot;
      subj.camId=cam.id;
      const camAz=(subj.rot||0)+ANG*Math.PI/180;
      cam.x=subj.x+2.5*Math.cos(camAz);
      cam.y=subj.y+2.5*Math.sin(camAz);
      cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
      const pv=document.getElementById("subjectPreview");
      const ctx=pv.getContext("2d");
      /* --- patch : bbox du path + fillStyle/strokeStyle --- */
      const log=[]; let bb=null, fsx="(init)", stx="(init)";
      const pt=(x,y)=>{ if(!isFinite(x)||!isFinite(y))return;
        if(!bb)bb=[x,y,x,y]; else{ if(x<bb[0])bb[0]=x; if(y<bb[1])bb[1]=y; if(x>bb[2])bb[2]=x; if(y>bb[3])bb[3]=y; } };
      const P=CanvasRenderingContext2D.prototype;
      const orig={};
      for(const n of ["beginPath","moveTo","lineTo","quadraticCurveTo","bezierCurveTo","ellipse","arc","rect","roundRect","fill","fillRect","stroke","closePath","clip","save","restore","translate","scale"]){
        orig[n]=P[n];
      }
      ctx.beginPath=function(){ bb=null; return orig.beginPath.call(this); };
      ctx.moveTo=function(...a){ pt(a[0],a[1]); return orig.moveTo.apply(this,a); };
      ctx.lineTo=function(...a){ pt(a[0],a[1]); return orig.lineTo.apply(this,a); };
      ctx.quadraticCurveTo=function(...a){ pt(a[0],a[1]); pt(a[2],a[3]); return orig.quadraticCurveTo.apply(this,a); };
      ctx.bezierCurveTo=function(...a){ pt(a[0],a[1]); pt(a[2],a[3]); pt(a[4],a[5]); return orig.bezierCurveTo.apply(this,a); };
      ctx.ellipse=function(...a){ pt(a[0]-a[2],a[1]-a[3]); pt(a[0]+a[2],a[1]+a[3]); return orig.ellipse.apply(this,a); };
      ctx.arc=function(...a){ pt(a[0]-a[2],a[1]-a[2]); pt(a[0]+a[2],a[1]+a[2]); return orig.arc.apply(this,a); };
      ctx.rect=function(...a){ pt(a[0],a[1]); pt(a[0]+a[2],a[1]+a[3]); return orig.rect.apply(this,a); };
      if(ctx.roundRect) ctx.roundRect=function(...a){ pt(a[0],a[1]); pt(a[0]+a[2],a[1]+a[3]); return orig.roundRect.apply(this,a); };
      ctx.fill=function(...a){ const b=bb; log.push("F "+String(fsx).slice(0,40)+(b?" ["+b.map(n=>Math.round(n))+"]":"")); return orig.fill.apply(this,a); };
      ctx.fillRect=function(...a){ log.push("FR "+String(fsx).slice(0,40)+" ["+[a[0],a[1],a[2],a[3]].map(n=>Math.round(n))+"]"); return orig.fillRect.apply(this,a); };
      ctx.stroke=function(...a){ const b=bb; log.push("S "+String(stx).slice(0,40)+(b?" ["+b.map(n=>Math.round(n))+"]":"")); return orig.stroke.apply(this,a); };
      ctx.clip=function(...a){ const b=bb; log.push("CLIP"+(b?" ["+b.map(n=>Math.round(n))+"]":"")); return orig.clip.apply(this,a); };
      const proto=Object.getPrototypeOf(ctx);
      const df=Object.getOwnPropertyDescriptor(proto,"fillStyle");
      const ds=Object.getOwnPropertyDescriptor(proto,"strokeStyle");
      Object.defineProperty(ctx,"fillStyle",{ configurable:true, get(){return df.get.call(ctx);}, set(v){ fsx=v; df.set.call(ctx,v); } });
      Object.defineProperty(ctx,"strokeStyle",{ configurable:true, get(){return ds.get.call(ctx);}, set(v){ stx=v; ds.set.call(ctx,v); } });
      /* --- rendu --- */
      const info=Light.faceInfo(s,subj);
      Render.renderPreview(pv,s,subj,info,cam);
      const L=pv._lp3d;
      /* --- pixels cibles --- */
      const dpr=pv.width/(pv.clientWidth||pv.width)||1;
      const at=(x,y)=>{ const d=ctx.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data; return d[0]+","+d[1]+","+d[2]; };
      const eyes=(L.dbg&&L.dbg.eyes||[]).map(e=>({sx:e.sx,x:Math.round(e.x),y:Math.round(e.y),d:+e.d.toFixed(3)}));
      const px={
        oeilMoins: eyes.filter(e=>e.sx<0).map(e=>at(e.x,e.y)),
        oeilPlus: eyes.filter(e=>e.sx>0).map(e=>at(e.x,e.y)),
        crane: at(L.cx,L.cy-L.R*1.0),
        front: at(L.cx,L.cy-L.R*0.55),
        joue: at(L.cx+L.R*0.35,L.cy+L.R*0.3),
        menton: at(L.cx,L.cy+L.R*0.75)
      };
      /* --- deco patch --- */
      for(const n of Object.keys(orig)) ctx[n]=orig[n];
      delete ctx.fillStyle; delete ctx.strokeStyle;
      subj.camId=prev;cam.x=prevX;cam.y=prevY;cam.rot=prevRot;
      return JSON.stringify({ang:ANG,eyes:eyes,px:px,log:log,cx:+L.cx.toFixed(1),cy:+L.cy.toFixed(1),R:+L.R.toFixed(1)});
    })()`);
    let R;
    try { R = JSON.parse(typeof out === "string" ? out : JSON.stringify(out)); }
    catch (e) { console.log("sortie brute:", String(out).slice(0, 800)); chrome.kill(); process.exit(1); }
    console.log("\n========== ANG " + R.ang + "°  cx" + R.cx + " cy" + R.cy + " R" + R.R + " ==========");
    console.log("YEUX:", JSON.stringify(R.eyes));
    console.log("PIXELS:", JSON.stringify(R.px));
    console.log("--- LOG (" + R.log.length + ") ---");
    R.log.forEach((l, i) => console.log(String(i).padStart(3) + "  " + l));
  }
  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });