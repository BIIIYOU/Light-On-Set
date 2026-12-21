/* Light on set — sonde letterbox v2 : transforms, clip, état du ctx au point deco. */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9334;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probe"),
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
    const cam=s.elements.find(e=>e.kind==="camera");
    const prev=subj.camId;
    subj.camId=cam.id;
    const pv=document.getElementById("subjectPreview");
    const c=pv.getContext("2d");
    const info=Light.faceInfo(s,subj);
    const px=(x,y)=>{const d=c.getImageData(Math.round(x),Math.round(y),1,1).data;return d[0]+"."+d[1]+"."+d[2];};
    const W=pv.width,H=pv.height;

    /* Hook sur save/restore/setTransform/getTransform/clip : état au point deco */
    const ev=[];
    let depth=0;
    const wrap=(name,fn,note)=>{const o=c[name].bind(c);c[name]=function(){if(note)ev.push(name+(note?":"+note(this):"")+" d"+depth);return fn(o,arguments);};};
    const oS=c.save.bind(c),oR=c.restore.bind(c),oT=c.setTransform.bind(c),oG=c.getTransform.bind(c),oC=c.clip.bind(c);
    const oB=c.beginPath.bind(c);
    c.save=function(){depth++;return oS();};
    c.restore=function(){depth--;return oR();};
    c.setTransform=function(){ev.push("setTransform d"+depth);return oT.apply(c,arguments);};
    c.getTransform=function(){const t=oG();ev.push("getTransform d"+depth+" ["+t.a+","+t.b+","+t.c+","+t.d+","+t.e+","+t.f+"]");return t;};
    c.clip=function(){ev.push("clip d"+depth);return oC.apply(c,arguments);};

    Render.renderPreview(pv,s,subj,info,cam);

    /* restore toutes les fonctions */
    c.save=oS;c.restore=oR;c.setTransform=oT;c.getTransform=oG;c.clip=oC;
    const tail=ev.slice(-24);

    /* Pixels après rendu (deco incluse) */
    const pix={coin:px(3,3),shirtBas:px(W/2,H-3),recZone:px(22,28)};

    /* Test B : re-render + deco manuelle IMMEDIATE avec transform reset */
    Render.renderPreview(pv,s,subj,info,cam);
    c.setTransform(1,0,0,1,0,0);
    c.save();
    c.globalCompositeOperation="source-over";
    c.fillStyle="rgba(8,9,12,0.55)";
    c.beginPath();c.rect(0,0,W,H);c.rect(10.4,17.3,326.2,183.5);c.fill("evenodd");
    c.restore();
    const pixB={coin:px(3,3),shirtBas:px(W/2,H-3),recZone:px(22,28)};

    /* Test C : test brut sur canvas vierge (le fill evenodd marche-t-il ici ?) */
    const oc=document.createElement("canvas");oc.width=W;oc.height=H;
    const octx=oc.getContext("2d");
    octx.fillStyle="#808080";octx.fillRect(0,0,W,H);
    octx.fillStyle="rgba(8,9,12,0.55)";
    octx.beginPath();octx.rect(0,0,W,H);octx.rect(10,17,326,183);octx.fill("evenodd");
    const d1=octx.getImageData(3,3,1,1).data, d2=octx.getImageData(W/2,100,1,1).data;
    const testC={dehors:d1[0]+"."+d1[1]+"."+d1[2],dedans:d2[0]+"."+d2[1]+"."+d2[2]};

    subj.camId=prev;
    return JSON.stringify({depthFinal:depth,pix,pixB,testC,tail},null,1);
  })()`);

  console.log(out);
  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });