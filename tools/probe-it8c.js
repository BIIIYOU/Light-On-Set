/* Sonde it8 côté navigateur (CDP) : cadrage camHeight/posture dans
   l'aperçu, flou de mise au point capturé sur ctx.filter, lignes
   inspecteur (Posture / Mise au point / Distorsion / Portée / repère
   tilt), valeurs k1Of + reachOf, et captures PNG aperçu + buste 3D.
   Usage : node tools/probe-it8c.js  →  tools/shot-it8-*.png          */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9346;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeit8"),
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
  const stageOff = JSON.parse(await evalJs(`(()=>{const r=document.getElementById("stage").getBoundingClientRect();return JSON.stringify({left:r.left,top:r.top})})()`));
  const worldToScreen = async (wx, wy) => {
    const v = JSON.parse(await evalJs(`(()=>{const v=UI.view;return JSON.stringify({s:v.scale,ox:v.ox,oy:v.oy})})()`));
    return { x: wx * v.s + v.ox + stageOff.left, y: wy * v.s + v.oy + stageOff.top };
  };
  const click = async (x, y) => {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", buttons: 0, clickCount: 1 });
    await sleep(140);
  };
  const shot = async name => {
    const d = String(await evalJs(`document.getElementById("subjectPreview").toDataURL("image/png")`));
    fs.writeFileSync(path.join(__dirname, name), Buffer.from(d.slice(d.indexOf(",") + 1), "base64"));
  };
  /* Rendu direct de l'aperçu avec état courant + repères */
  const renderPv = () => evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=subj.camId?s.elements.find(e=>e.id===subj.camId):null;
    const info=Light.faceInfo(s,subj);
    Render.renderPreview(document.getElementById("subjectPreview"),s,subj,info,cam);
    const L=document.getElementById("subjectPreview")._lp3d;
    return JSON.stringify({cy:+L.cy.toFixed(1),cx:+L.cx.toFixed(1),R:+L.R.toFixed(1),turn:+L.turn.toFixed(3)});
  })()`);

  /* Liaison caméra → sujet */
  await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    subj.camId=cam.id; subj.pose=subj.pose||"debout";
    return "ok";
  })()`);

  /* ══ 1. cy vs camHeight (debout) ══ */
  const cyByH = {};
  for (const ch of [0.8, 1.35, 1.9, 2.4]) {
    await evalJs(`(()=>{UI.scene.elements.find(e=>e.label==="Cam 1").camHeight=${ch};})()`);
    cyByH[ch] = await renderPv();
  }

  /* ══ 2. posture assis ══ */
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.label==="Cam 1").camHeight=1.35;})()`);
  const cyDebout = await renderPv();
  await shot("shot-it8-debout.png");
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").pose="assis";})()`);
  const headAssis = await evalJs(`(()=>{
    const s=UI.scene;const subj=s.elements.find(e=>e.kind==="subject");
    return JSON.stringify({headH:+Light.headHeightOf(subj).toFixed(3),key:Light.faceInfo(s,subj).key?Light.faceInfo(s,subj).key.el.name:null});
  })()`);
  const cyAssis = await renderPv();
  await shot("shot-it8-assis.png");

  /* ══ 3. flou de mise au point capturé sur ctx.filter ══ */
  await evalJs(`UI.scene.elements.find(e=>e.kind==="subject").pose="debout";`);
  const filt = async focusV => {
    await evalJs(`(()=>{const c=UI.scene.elements.find(e=>e.label==="Cam 1");c.focus=${focusV};})()`);
    return String(await evalJs(`(()=>{
      const pv=document.getElementById("subjectPreview");
      const ctx=pv.getContext("2d");
      const seen=[];
      const proto=Object.getPrototypeOf(ctx);
      const dF=Object.getOwnPropertyDescriptor(proto,"filter");
      Object.defineProperty(ctx,"filter",{configurable:true,get(){return dF.get.call(ctx);},set(v){ if(v&&v!=="none") seen.push(v); dF.set.call(ctx,v); }});
      const s=UI.scene;
      const subj=s.elements.find(e=>e.kind==="subject");
      const cam=s.elements.find(e=>e.id===subj.camId);
      Render.renderPreview(pv,s,subj,Light.faceInfo(s,subj),cam);
      delete ctx.filter;
      return JSON.stringify({seen:seen.slice(0,3),n:seen.length});
    })()`));
  };
  const filtAuto = await filt(0);
  const filt5 = await filt(5);
  await shot("shot-it8-focus5.png");
  await evalJs(`(()=>{const c=UI.scene.elements.find(e=>e.label==="Cam 1");c.focus=0;c.camHeight=1.35;})()`);

  /* ══ 4. valeurs optiques/moteur ══ */
  const vals = await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const info=Light.faceInfo(s,subj);
    const keyEl=s.elements.find(e=>e.kind==="light"&&/Key/.test(e.name));
    const R=Light.resolve(keyEl);
    return JSON.stringify({
      k1_24zoom:Light.k1Of(24,true), k1_24:Light.k1Of(24), k1_50:Light.k1Of(50), k1_120:Light.k1Of(120),
      reachKey:+Light.reachOf(R,100).toFixed(2),
      omega:+R.omega.toFixed(3),
      headDebout:+Light.headHeightOf(subj).toFixed(3),
      focusAuto:+Light.focusDistOf(s.elements.find(e=>e.label==="Cam 1"),s).toFixed(2),
      totalPct:+info.contribs.reduce((a,c)=>a+Math.max(0,c.pct),0).toFixed(1),
    });
  })()`);

  /* ══ 5. inspecteurs : lignes + repère tilt ══ */
  const lp = await worldToScreen(5.55, 1.45);
  await click(lp.x, lp.y);
  const inspLight = String(await evalJs(`(()=>{
    const t=document.getElementById("inspector").innerText;
    const tick=document.querySelector(".tilt-tick");
    let tickPos=null;
    if(tick){ const i=tick.querySelector("i"); const r=i.getBoundingClientRect();
      const wrap=tick.parentElement.getBoundingClientRect();
      tickPos=+((r.left-wrap.left)/wrap.width*100).toFixed(1); }
    return JSON.stringify({
      portee:/Portée utile/.test(t), omega:/Ω/.test(t), retention:/rétention/.test(t),
      inclinaison:/Inclinaison/.test(t), tick:tickPos,
      tickTxt:tick?tick.textContent:null,
    });
  })()`));
  const cp = await worldToScreen(6.55, 3.05);
  await click(cp.x, cp.y);
  const inspCam = String(await evalJs(`(()=>{
    const t=document.getElementById("inspector").innerText;
    return JSON.stringify({
      maf:/Mise au point/.test(t), auto:/auto/.test(t), disto:/Distorsion/.test(t),
      ligne:(t.match(/Mise au point[^\\n]*/)||[""])[0],
      ligneD:(t.match(/Distorsion[^\\n]*/)||[""])[0],
    });
  })()`));
  const sp = await worldToScreen(4.1, 3.35);
  await click(sp.x, sp.y);
  const inspSubj = String(await evalJs(`(()=>{
    const t=document.getElementById("inspector").innerText;
    return JSON.stringify({ posture:/Posture/.test(t), ligne:(t.match(/Posture[^\\n]*/)||[""])[0] });
  })()`));

  /* ══ 6. buste 3D debout + assis ══ */
  const render3d = () => evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const info=Light.faceInfo(s,subj);
    Render.renderScene3D(document.getElementById("subjectPreview"),s,subj,info,{k:1,ox:0,oy:0});
    return "ok";
  })()`);
  await render3d();
  await shot("shot-it8-3d-debout.png");
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").pose="assis";UI.requestRender();})()`);
  await sleep(120);
  await render3d();
  await shot("shot-it8-3d-assis.png");
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").pose="debout";UI.requestRender();})()`);

  console.log("CY camHeight debout :");
  for (const ch of [0.8, 1.35, 1.9, 2.4]) console.log("  " + ch + " m → " + cyByH[ch]);
  console.log("CY debout 1.35 : " + cyDebout);
  console.log("head assis     : " + headAssis);
  console.log("CY assis 1.35  : " + cyAssis);
  console.log("filtre auto    : " + filtAuto);
  console.log("filtre 5 m     : " + filt5);
  console.log("valeurs        : " + vals);
  console.log("inspecteur KEY : " + inspLight);
  console.log("inspecteur CAM : " + inspCam);
  console.log("inspecteur SB  : " + inspSubj);
  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });