/* Sonde it9 côté navigateur (CDP) :
   S1 — ombre du nez en orbite caméra : le centre de l'ombre suit hx(0,0.78)
        (ancrage nouveau) ou cx (ancien) ? Luminances moyennes 5×5 comparées.
   S2 — bande DoF du plan : réagit à cam.focus ? Arcs ND/DF + tick du plan
        focal sondés au pixel (vert), pour focus auto / 1 m / 5 m.
   Usage : node tools/probe-it9.js  →  tools/shot-it9-*.png */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9347;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeit9"),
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
    } catch (e) { /* pas encore prêt */ }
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
  await sleep(3200);
  const evalJs = async expr => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
    if (r.result && r.result.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(r.result.exceptionDetails).slice(0, 600);
    return r.result && r.result.result ? r.result.result.value : JSON.stringify(r.result).slice(0, 300);
  };
  const shotCv = async (cvId, name) => {
    const d = String(await evalJs(`document.getElementById("${cvId}").toDataURL("image/png")`));
    fs.writeFileSync(path.join(__dirname, name), Buffer.from(d.slice(d.indexOf(",") + 1), "base64"));
    console.log("shot " + name + " (" + fs.statSync(path.join(__dirname, name)).size + " o)");
  };

  /* ══ S1 — ombre du nez en orbite ══ */
  const s1 = JSON.parse(await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    const prev=subj.camId,prevX=cam.x,prevY=cam.y,prevRot=cam.rot,prevF=cam.focus;
    subj.camId=cam.id;
    const pv=document.getElementById("subjectPreview");
    const c=pv.getContext("2d");
    const dpr=pv.width/(pv.clientWidth||pv.width)||1;
    const lum=(px,py)=>{
      const x0=Math.round(px*dpr-2),y0=Math.round(py*dpr-2);
      const d=c.getImageData(Math.max(0,x0),Math.max(0,y0),5,5).data;
      let sum=0,n=0;
      for(let i=0;i<d.length;i+=4){sum+=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];n++;}
      return sum/n;
    };
    const rows=[];
    for(const ang of [0,15,30,45,60,75,-45,-75]){
      const camAz=(subj.rot||0)+ang*Math.PI/180;
      cam.x=subj.x+2.5*Math.cos(camAz);
      cam.y=subj.y+2.5*Math.sin(camAz);
      cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
      const info=Light.faceInfo(s,subj);
      Render.renderPreview(pv,s,subj,info,cam);
      const L=pv._lp3d;
      const dSubj=Math.hypot(cam.x-subj.x,cam.y-subj.y);
      const st=Math.sin(L.turn), zN=0.78;
      const zm=zN*(subj.headR||0.105)/0.655;
      const m=Math.min(2.2,Math.max(0.6,dSubj/Math.max(0.3,dSubj-zm)));
      const u=zN*st*L.R*m;
      const q=(u/(L.R*1.9))*(u/(L.R*1.9));
      const k1=Light.k1Of(cam.lens,false), k2=k1/4;
      const hxE=L.cx+u*(1+k1*q+k2*q*q);
      const key=info.key;
      const nx=key?Math.sin(key.relAngle)*L.R*0.07:0;
      const e=key?Math.min(75,Math.max(0,key.elev))*Math.PI/180:0;
      const ny=Math.sin(e)*L.R*0.10;
      const yS=L.cy+L.R*0.20+ny;
      const lP1=lum(hxE+nx,yS);          /* centre nouveau (suit le nez) */
      const lP2=lum(L.cx+nx+L.R*0.02,yS);/* ancien centre (cx + dérive key) */
      const lCtrl=lum(hxE,L.cy+L.R*0.62);/* jouon/menton sous l'ombre */
      rows.push({ang:ang,turn:+L.turn.toFixed(2),R:+L.R.toFixed(1),
        dHx:+(hxE-L.cx).toFixed(1),
        lP1:+lP1.toFixed(1),lP2:+lP2.toFixed(1),lCtrl:+lCtrl.toFixed(1),
        rel:+(key?key.relAngle:9).toFixed(2),elev:+(key?key.elev:0).toFixed(1)});
    }
    subj.camId=prev;cam.x=prevX;cam.y=prevY;cam.rot=prevRot;cam.focus=prevF;
    return JSON.stringify(rows);
  })()`));
  console.log("== S1 ombre du nez (lP1=nouveau centre, lP2=ancien centre, lCtrl=peau contrôle) ==");
  for (const r of s1) {
    console.log("  ang " + String(r.ang).padStart(3) + "° t" + String(r.turn).padStart(6) +
      " R" + String(r.R).padStart(5) + " dHx" + String(r.dHx).padStart(6) +
      " | lP1 " + String(r.lP1).padStart(5) + " lP2 " + String(r.lP2).padStart(5) +
      " lCtrl " + String(r.lCtrl).padStart(5) + " | rel " + r.rel + " elev " + r.elev);
  }
  /* screenshot aperçu à 45° */
  await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    subj.camId=cam.id;
    const camAz=(subj.rot||0)+45*Math.PI/180;
    cam.x=subj.x+2.5*Math.cos(camAz);
    cam.y=subj.y+2.5*Math.sin(camAz);
    cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
    Render.renderPreview(document.getElementById("subjectPreview"),s,subj,Light.faceInfo(s,subj),cam);
    return "ok";
  })()`);
  await shotCv("subjectPreview", "shot-it9-nose45.png");

  /* ══ S2 — bande DoF du plan vs cam.focus ══ */
  const s2 = JSON.parse(await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    const prevF=cam.focus;
    subj.camId=cam.id;
    const cv=document.getElementById("plan");
    const c=cv.getContext("2d");
    const dpr=cv.width/(cv.clientWidth||cv.width)||1;
    const v=UI.view, S=v.scale;
    const ui={selId:null,hoverId:null,ghost:null};
    const green=(px,py)=>{
      const x0=Math.round(px*dpr-1),y0=Math.round(py*dpr-1);
      const d=c.getImageData(Math.max(0,x0),Math.max(0,y0),3,3).data;
      let n=0;
      for(let i=0;i<d.length;i+=4){
        const r=d[i],g=d[i+1],b=d[i+2];
        if(g>r+13&&g>b+8&&g>40)n++;
      }
      return n;
    };
    const SX=x=>x*S+v.ox, SY=y=>y*S+v.oy;
    const arcHits=(rM)=>{
      const fov=Light.fovOf(cam), h2=fov.h/2;
      let n=0;
      for(let i=0;i<=24;i++){
        const a=cam.rot-h2+(2*h2)*i/24;
        n+=green(SX(cam.x+rM*Math.cos(a)),SY(cam.y+rM*Math.sin(a)));
      }
      return n;
    };
    const tickHits=(fdM)=>{
      const px=-Math.sin(cam.rot), py=Math.cos(cam.rot);
      let n=0;
      for(let k=-3;k<=3;k++){
        n+=green(SX(cam.x+fdM*Math.cos(cam.rot)+k*px/S),SY(cam.y+fdM*Math.sin(cam.rot)+k*py/S));
      }
      return n;
    };
    const rows=[];
    for(const f of [0,1,5]){
      cam.focus=f;
      Render.renderPlan(cv,s,v,ui);
      const fd=Light.focusDistOf(cam,s);
      const dof=Light.dofOf(cam,fd);
      const farC=Math.min(dof.far,30);
      rows.push({f:f,fd:+fd.toFixed(2),near:+dof.near.toFixed(2),far:+farC.toFixed(2),
        nrHits:arcHits(dof.near),frHits:arcHits(farC),tick:tickHits(fd)});
    }
    cam.focus=prevF;
    Render.renderPlan(cv,s,v,ui);
    return JSON.stringify(rows);
  })()`));
  console.log("== S2 bande DoF du plan (vert : arcs ND/DF + tick plan focal) ==");
  for (const r of s2) {
    console.log("  focus " + String(r.f).padStart(3) + " → fd " + String(r.fd).padStart(5) +
      " m | ND " + String(r.near).padStart(5) + " DF " + String(r.far).padStart(5) +
      " | hits arcND " + String(r.nrHits).padStart(2) + "/75 arcDF " + String(r.frHits).padStart(2) +
      "/75 tick " + String(r.tick).padStart(2) + "/7");
  }
  await evalJs(`(()=>{const s=UI.scene;const cam=s.elements.find(e=>e.label==="Cam 1");cam.focus=1;
    Render.renderPlan(document.getElementById("plan"),s,UI.view,{selId:null,hoverId:null,ghost:null});return "ok";})()`);
  await shotCv("plan", "shot-it9-plan-f1.png");
  await evalJs(`(()=>{const s=UI.scene;const cam=s.elements.find(e=>e.label==="Cam 1");cam.focus=5;
    Render.renderPlan(document.getElementById("plan"),s,UI.view,{selId:null,hoverId:null,ghost:null});return "ok";})()`);
  await shotCv("plan", "shot-it9-plan-f5.png");

  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });