/* Light on set — sonde 3D : rotation de tête selon l'angle caméra.
   Rendu direct de l'aperçu à plusieurs angles + pixels de repères
   (nez en silhouette, œil proche/loin, épaules) + profondeur save/restore. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9335;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probe3d"),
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
    const px=(x,y)=>{const d=c.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data;return d[0]+"."+d[1]+"."+d[2];};
    const hash=()=>{const d=c.getImageData(0,0,pv.width,pv.height).data;let h=0;for(let i=0;i<d.length;i+=4*211)h=(h*31+d[i]+d[i+1]*7+d[i+2]*13)>>>0;return h;};

    /* Profondeur save/restore sur un rendu complet */
    let depth=0;
    const oS=c.save.bind(c),oR=c.restore.bind(c);
    c.save=function(){depth++;return oS();};
    c.restore=function(){depth--;return oR();};
    const info0=Light.faceInfo(s,subj);
    Render.renderPreview(pv,s,subj,info0,cam);
    c.save=oS;c.restore=oR;
    const depthFinal=depth;

    const rows=[];
    const shots={};
    for(const ang of [0,30,45,90,-45,-90,180]){
      const camAz=(subj.rot||0)+ang*Math.PI/180;
      cam.x=subj.x+2.5*Math.cos(camAz);
      cam.y=subj.y+2.5*Math.sin(camAz);
      cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
      const info=Light.faceInfo(s,subj);
      Render.renderPreview(pv,s,subj,info,cam);
      const L=pv._lp3d;
      const stt=Math.sin(L.turn),ast=Math.abs(stt),ns=stt>=0?1:-1;
      /* Pointe du nez projetée (silhouette) */
      const nx=L.cx+ns*L.R*(0.28+0.57*ast);
      /* Yeux : positions et profondeurs */
      const eA={x:L.cx+(-0.30*L.ct+0.64*stt)*L.R,d:0.64*L.ct+0.30*stt};
      const eB={x:L.cx+( 0.30*L.ct+0.64*stt)*L.R,d:0.64*L.ct-0.30*stt};
      const near=eA.d>=eB.d?eA:eB, far=eA.d>=eB.d?eB:eA;
      /* Le contour de tête contient-il la pointe du nez ? (isPointInPath) */
      L.dbg.headPath();
      const inNose=c.isPointInPath(nx*dpr,(L.cy+L.R*0.20)*dpr);
      const inNose2=c.isPointInPath((nx-ns*L.R*0.08)*dpr,(L.cy+L.R*0.20)*dpr);
      const inEar=c.isPointInPath(near.x>0?nx+ns*L.R*0.3:nx-ns*L.R*0.3,(L.cy)*dpr);
      rows.push({
        ang:ang,
        turn:+L.turn.toFixed(2),
        hs:+L.hs.toFixed(2),
        hash:hash(),
        yeux:(L.dbg&&L.dbg.eyes||[]).map(e=>({sx:e.sx,x:Math.round(e.x),d:+e.d.toFixed(2),px:px(e.x,e.y)})),
        joue:px(L.cx+(0.45*L.ct+0.55*stt)*L.R,L.cy+L.R*0.30),
        nez:px(nx,L.cy+L.R*0.20),
        dansNez:inNose, dansNez2:inNose2,
        epaule:px(L.cx+L.R*1.2,L.cy+L.R*1.3)
      });
      if ([0,45,90,-45].includes(ang)) {
        const durl=pv.toDataURL("image/png");
        shots[ang]=durl.slice(durl.indexOf(",")+1);
      }
    }
    subj.camId=prev;cam.x=prevX;cam.y=prevY;cam.rot=prevRot;
    window.__shots=shots;
    return JSON.stringify({depthFinal:depthFinal,rows:rows},null,1);
  })()`);

  console.log(typeof out === "string" ? out : JSON.stringify(out));

  /* Screenshots de l'aperçu par angle */
  const shotsStr = await evalJs(`JSON.stringify(window.__shots||{})`);
  try {
    const shots = JSON.parse(shotsStr);
    for (const [ang, b64] of Object.entries(shots)) {
      const f = path.join(__dirname, "shot-3d-" + (ang < 0 ? "n" + String(-ang) : String(ang)) + ".png");
      fs.writeFileSync(f, Buffer.from(b64, "base64"));
      console.log("shot " + f + " (" + fs.statSync(f).size + " o)");
    }
  } catch (e) { console.log("shots: " + e.message); }

  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });