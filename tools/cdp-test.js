/* ═══════════════════════════════════════════════════════════
   Light on set — test headless via CDP (DevTools Protocol)
   Lance Chrome headless, évalue l'app dans la page (globaux,
   scène, pixels du canvas, console), capture un screenshot.
   Usage : node tools/cdp-test.js [--shot=sortie.png] [--migrate]
   --migrate : sème un localStorage ancien format (caméra v1
   lensEq, sans sensor) puis recharge → vérifie la migration.
   ═══════════════════════════════════════════════════════════ */
"use strict";
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const APP = path.resolve(__dirname, "..");
const PORT = 9333;
const APP_URL = (process.argv.find(a => a.startsWith("--url=")) || "").slice(6)
  || require("url").pathToFileURL(path.join(APP, "index.html")).href;
const OUT = path.resolve(process.argv.find(a => a.startsWith("--shot="))?.slice(7) || path.join(__dirname, "shot-cdp.png"));

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-test"),
    "--window-size=1680,1000",
    "--allow-file-access-from-files",
    APP_URL,
  ], { stdio: "ignore" });

  /* Attente du debugger */
  let targets = null;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      targets = await res.json();
      if (targets && targets.length) break;
    } catch (e) { /* pas encore prêt */ }
    await sleep(300);
  }
  if (!targets) { console.error("Chrome joignable introuvable"); chrome.kill(); process.exit(1); }
  const page = targets.find(t => t.type === "page" && (t.url || "").indexOf("index.html") >= 0);
  const ws = new WebSocket(page.webSocketDebuggerUrl);

  let id = 0;
  const pending = new Map();
  const logs = [];
  ws.onmessage = ev => {
    const m = JSON.parse(typeof ev.data === "string" ? ev.data : ev.data.toString());
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
    if (m.method === "Runtime.consoleAPICalled") {
      logs.push("console." + m.params.type + ": " + m.params.args.map(a => a.value !== undefined ? a.value : (a.description || a.type)).join(" ").slice(0, 300));
    } else if (m.method === "Log.entryAdded") {
      const e = m.params.entry;
      if (e.level === "error" || e.level === "warning") logs.push("log." + e.level + ": " + e.text.slice(0, 300));
    } else if (m.method === "Runtime.exceptionThrown") {
      const d = m.params.exceptionDetails;
      logs.push("EXCEPTION: " + (d.exception && d.exception.description ? d.exception.description : d.text).slice(0, 500));
    }
  };
  const send = (method, params) => new Promise(res => {
    const i = ++id;
    pending.set(i, res);
    ws.send(JSON.stringify({ id: i, method, params: params || {} }));
  });
  await new Promise(r => { ws.onopen = r; });
  await send("Runtime.enable");
  await send("Log.enable");
  await send("Page.enable");
  await sleep(3000); // démarrage de l'app

  const evalJs = async expr => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
    if (r.result && r.result.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(r.result.exceptionDetails).slice(0, 400);
    return r.result && r.result.result ? r.result.result.value : JSON.stringify(r.result).slice(0, 300);
  };

  const out = {};

  out.globals = await evalJs(`JSON.stringify({DATA:typeof DATA,Scene:typeof Scene,History:typeof History,Light:typeof Light,Render:typeof Render,UI:typeof UI})`);
  out.scene = await evalJs(`(()=>{const s=UI.scene;const k={};s.elements.forEach(e=>k[e.kind]=(k[e.kind]||0)+1);return JSON.stringify({name:s.name,room:s.room,n:s.elements.length,kinds:k,settings:s.settings})})()`);
  out.dom = await evalJs(`JSON.stringify({statusL:document.getElementById("statusLeft").textContent.slice(0,120),statusR:document.getElementById("statusRight").textContent,palTabs:[...document.querySelectorAll("#palTabs button")].map(b=>b.textContent),palItems:document.querySelectorAll(".pal-item").length,previewName:document.getElementById("previewSubjectName").textContent,stats:document.getElementById("lightStats").innerText.replace(/\\n/g," | ").slice(0,500)})`);
  out.pixels = await evalJs(`(()=>{
    const cv=document.getElementById("plan");const ctx=cv.getContext("2d");
    const d=ctx.getImageData(0,0,cv.width,cv.height).data;
    let nonBg=0,amber=0,cyan=0;const colors=new Set();
    for(let i=0;i<d.length;i+=4*89){
      const r=d[i],g=d[i+1],b=d[i+2];
      if(!(r<22&&g<24&&b<28))nonBg++;
      if(r>170&&g>110&&g<200&&b<120)amber++;
      if(b>140&&g>120&&r<130)cyan++;
      colors.add((r>>4)<<8|(g>>4)<<4|(b>>4));
    }
    const pv=document.getElementById("subjectPreview");
    const pc=pv.getContext("2d").getImageData(0,0,pv.width,pv.height).data;
    let pNonBg=0;const pColors=new Set();
    for(let i=0;i<pc.length;i+=4*47){
      const r=pc[i],g=pc[i+1],b=pc[i+2];
      if(!(r<22&&g<24&&b<28))pNonBg++;
      pColors.add((r>>4)<<8|(g>>4)<<4|(b>>4));
    }
    return JSON.stringify({planW:cv.width,planH:cv.height,samples:Math.floor(d.length/(4*89)),planNonBg:nonBg,planAmber:amber,planCyan:cyan,planColors:colors.size,pvW:pv.width,pvH:pv.height,pvNonBg:pNonBg,pvColors:pColors.size});
  })()`);
  out.lighting = await evalJs(`(()=>{
    const s=UI.scene;const subj=s.elements.find(e=>e.kind==="subject");
    const info=Light.faceInfo(s,subj);
    return JSON.stringify({
      subject:subj.name,
      key:info.key?{name:info.key.el.name,pct:+info.key.pct.toFixed(1),dist:+info.key.dist.toFixed(2),elev:+info.key.elev.toFixed(0),trans:info.key.trans,role:info.key.role}:null,
      fill:info.fill?{name:info.fill.el.name,pct:+info.fill.pct.toFixed(1)}:null,
      ratio:info.ratio,
      contribs:info.contribs.map(c=>c.el.name+" "+c.role+" "+c.pct.toFixed(1)+"%").slice(0,6)
    });
  })()`);
  out.shadows = await evalJs(`(()=>{
    const s=UI.scene;const L=s.elements.find(e=>e.kind==="light");
    const sh=Light.floorShadows(s,L);
    return JSON.stringify({light:L.name,shadowCount:sh.length,alphas:sh.map(x=>+x.alpha.toFixed(2)),ks:sh.map(x=>+x.k.toFixed(1))});
  })()`);
  out.it2 = await evalJs(`(()=>{
    const s=UI.scene;const cam=s.elements.find(e=>e.kind==="camera");
    const subj=s.elements.find(e=>e.kind==="subject");
    const info=Light.faceInfo(s,subj);
    const total=info.contribs.reduce((a,c)=>a+Math.max(0,c.pct),0);
    const fov=Light.fovOf(cam);
    return JSON.stringify({
      render3d:typeof Render.renderScene3D,
      fovH:+(fov.h*180/Math.PI).toFixed(1),fovV:+(fov.v*180/Math.PI).toFixed(1),
      fovD:+(fov.d*180/Math.PI).toFixed(1),crop:+fov.crop.toFixed(2),
      cam:cam.name+" "+cam.lens+"mm",sensor:cam.sensor,
      ev:+Light.exposureEV(total,cam).toFixed(2),totalPct:+total.toFixed(1),
      counts:{lights:DATA.LIGHTS.length,mods:DATA.MODIFIERS.length,cams:DATA.CAMERAS.length,lenses:DATA.LENSES.length,gels:DATA.GELS.length},
      angles:s.settings.angles===true,tgAngles:!!document.getElementById("tgAngles"),
      pvTabs:[!!document.getElementById("pvFace"),!!document.getElementById("pv3d")]
    });
  })()`);

  /* ══════════ Phase interaction ══════════ */
  const inter = {};
  const stageOff = JSON.parse(await evalJs(`(()=>{const r=document.getElementById("stage").getBoundingClientRect();return JSON.stringify({left:r.left,top:r.top})})()`));
  const worldToScreen = async (wx, wy) => {
    const v = JSON.parse(await evalJs(`(()=>{const v=UI.view;return JSON.stringify({s:v.scale,ox:v.ox,oy:v.oy})})()`));
    return { x: wx * v.s + v.ox + stageOff.left, y: wy * v.s + v.oy + stageOff.top };
  };
  const click = async (x, y, button) => {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y, button: "none", buttons: 0 });
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: button || "left", buttons: button === "right" ? 2 : 1, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: button || "left", buttons: 0, clickCount: 1 });
    await sleep(120);
  };
  const key = async (k, mods) => {
    await evalJs(`window.dispatchEvent(new KeyboardEvent("keydown",{key:${JSON.stringify(k)},ctrlKey:${!!(mods && mods.ctrl)},shiftKey:${!!(mods && mods.shift)},bubbles:true,cancelable:true}))`);
    await sleep(80);
  };

  /* Clic sur chaque type d'élément → inspecteur */
  const targets2 = {
    subject: [4.1, 3.35, ["Coiffure", "Barbe", "Peau", "Vêtements", "Taille", "Caméra"]],
    light: [5.55, 1.45, ["Modèle", "Modificateur", "Gélatine", "Inclinaison"]],
    camera: [6.55, 3.05, ["Capteur", "Objectif", "Ratio", "Champ", "ISO", "Ouverture", "Obturateur"]],
    furniture: [2.9, 0.75, ["Largeur", "Couleur"]],
    gear: [5.7, 4.9, ["Surface"]],
  };
  for (const [name, [wx, wy, needles]] of Object.entries(targets2)) {
    const p = await worldToScreen(wx, wy);
    await click(p.x, p.y);
    const txt = String(await evalJs(`document.getElementById("inspector").innerText`));
    inter[name] = needles.map(n => txt.includes(n) ? "ok" : "MANQUE:" + n).join(",");
  }

  /* Palette : clic sur le 1er item (Sujets) → ajout au centre */
  const before = await evalJs(`UI.scene.elements.length`);
  const palRect = JSON.parse(await evalJs(`(()=>{const r=document.querySelector(".pal-item").getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`));
  await click(palRect.x, palRect.y);
  const afterAdd = await evalJs(`UI.scene.elements.length`);
  inter.palette = before + "→" + afterAdd;
  await key("z", { ctrl: true });  // annuler l'ajout
  const afterUndo = await evalJs(`UI.scene.elements.length`);
  inter.undo = afterAdd + "→" + afterUndo;

  /* Toggles clavier : h (chaleur), g (grille), o (ombres), t (étiquettes) */
  await key("h");
  const heatOn = await evalJs(`UI.scene.settings.heat`);
  await sleep(400);
  await key("h"); // éteindre (re_render)
  await key("g");
  const gridOff = await evalJs(`UI.scene.settings.grid === false`);
  await key("g");
  await key("o");
  const shOff = await evalJs(`UI.scene.settings.shadows === false`);
  await key("o");
  await key("t");
  const lbOff = await evalJs(`UI.scene.settings.labels === false`);
  await key("t");
  await key("a");
  const angOff = await evalJs(`UI.scene.settings.angles === false`);
  await key("a");
  inter.toggles = "heat:" + heatOn + " grid:" + gridOff + " shadows:" + shOff + " labels:" + lbOff + " angles:" + angOff;

  /* Hache d'un canvas (comparaison de rendu) */
  const hashOf = id => evalJs(`(()=>{
    const cv=document.getElementById("${id}");
    const d=cv.getContext("2d").getImageData(0,0,cv.width,cv.height).data;
    let s=0;for(let i=0;i<d.length;i+=4*211)s=(s*31+d[i]+d[i+1]*7+d[i+2]*13)>>>0;
    return s;
  })()`);

  /* ══════════ Caméra liée → cadrage de l'aperçu ══════════ */
  /* rAF peut ne pas tourner en headless : rendu direct + rendu différé */
  const renderNow = () => evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const info=Light.faceInfo(s,subj);
    const cam=subj.camId?(s.elements.find(e=>e.id===subj.camId)||null):null;
    Render.renderPreview(document.getElementById("subjectPreview"),s,subj,info,cam);
    UI.requestRender();
    return cam?cam.id:"none";
  })()`);
  await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.kind==="camera"&&e.label==="Cam 1");
    subj.camId=cam.id;
  })()`);
  const cl0id = await renderNow();
  await sleep(250);
  const cl0 = await hashOf("subjectPreview");
  const corner = await evalJs(`(()=>{
    const d=document.getElementById("subjectPreview").getContext("2d").getImageData(3,3,1,1).data;
    return d[0]+d[1]+d[2];
  })()`);
  /* Sonde : rendu direct puis relecture après double rAF (le tick écrase-t-il ?) */
  await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const info=Light.faceInfo(s,subj);
    const cam=s.elements.find(e=>e.id===subj.camId)||null;
    const pv=document.getElementById("subjectPreview");
    const rd=()=>{const d=pv.getContext("2d").getImageData(3,3,1,1).data;return d[0]+d[1]+d[2];};
    Render.renderPreview(pv,s,subj,info,cam);
    window.__p1=rd();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__p2=rd();}));
  })()`);
  await sleep(400);
  const probe = await evalJs(`JSON.stringify({direct:window.__p1,afterRaf:window.__p2})`);
  await evalJs(`(()=>{const s=UI.scene;s.elements.find(e=>e.label==="Cam 1").x=12;})()`);
  const cl1id = await renderNow();
  await sleep(250);
  const cl1 = await hashOf("subjectPreview");
  await evalJs(`(()=>{const s=UI.scene;s.elements.find(e=>e.label==="Cam 1").x=22;})()`);
  const cl2id = await renderNow();
  await sleep(250);
  const cl2 = await hashOf("subjectPreview");
  const statsLink = String(await evalJs(`document.getElementById("lightStats").innerText`));
  await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    cam.x=6.55;cam.y=3.05;subj.camId="";
  })()`);
  await renderNow();
  await sleep(200);
  inter.camLink = "rendu:[" + cl0id + "|" + cl1id + "|" + cl2id + "] coin:" + corner + " sonde:" + probe
    + " éloigne:" + (cl1 !== cl0) + " corps:" + (cl2 !== cl1)
    + " stats:" + (statsLink.includes("Cam 1") ? "ok" : "MANQUE");

  /* ══════════ Onglet 3D : la vue prend l'écran principal ══════════ */
  const planBefore = await hashOf("plan");
  await evalJs(`document.getElementById("pv3d").click()`);
  await sleep(350);
  const tab3dOn = await evalJs(`document.getElementById("pv3d").classList.contains("on")`);
  const plan3d = await hashOf("plan");
  /* Déplacement : glisser au centre du canvas */
  const stC = JSON.parse(await evalJs(`(()=>{const r=document.getElementById("stage").getBoundingClientRect();return JSON.stringify({x:r.left+r.width/2,y:r.top+r.height/2})})()`));
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: stC.x, y: stC.y, button: "left", buttons: 1, clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: stC.x + 130, y: stC.y + 70, button: "left", buttons: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: stC.x + 130, y: stC.y + 70, button: "left", buttons: 0, clickCount: 1 });
  await sleep(250);
  const planPan = await hashOf("plan");
  /* Zoom : molette */
  await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: stC.x, y: stC.y, deltaX: 0, deltaY: -240 });
  await sleep(250);
  const planZoom = await hashOf("plan");
  const status3d = String(await evalJs(`document.getElementById("statusRight").textContent`));
  /* Retour au plan */
  await evalJs(`document.getElementById("pvFace").click()`);
  await sleep(250);
  const planBack = await hashOf("plan");
  inter.view3d = "onglet:" + tab3dOn + " rendu3d:" + (plan3d !== planBefore)
    + " pan:" + (planPan !== plan3d) + " zoom:" + (planZoom !== planPan)
    + " retourIdentique:" + (planBack === planBefore) + " status:" + status3d.slice(-12);

  /* Menu contextuel : clic droit sur le sujet */
  const sp = await worldToScreen(4.1, 3.35);
  await click(sp.x, sp.y, "right");
  inter.ctxMenu = await evalJs(`!document.getElementById("ctxMenu").classList.contains("hidden")`);
  await key("Escape");

  /* Encodage partage : aller-retour */
  inter.share = await evalJs(`(()=>{const a=Scene.encode(UI.scene);const b=Scene.decode(a);return b.elements.length+"/"+UI.scene.elements.length})()`);

  /* ══════════ Phase itération 4 : ratios, visages, marques ══════════ */
  const it4 = {};

  /* 4.1 — Sélecteur de ratio dans le visualisateur */
  const ratioInfo = JSON.parse(await evalJs(`(()=>{
    const sel=document.getElementById("pvAspect");
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    subj.camId=cam.id;
    sel.value="9:16"; sel.dispatchEvent(new Event("change"));
    return JSON.stringify({opts:sel.options.length,linked:cam.aspect==="9:16"&&subj.camId===cam.id});
  })()`));
  await renderNow(); await sleep(200);
  const h916 = await hashOf("subjectPreview");
  await evalJs(`(()=>{document.getElementById("pvAspect").value="16:9";document.getElementById("pvAspect").dispatchEvent(new Event("change"));})()`);
  await renderNow(); await sleep(200);
  const h169 = await hashOf("subjectPreview");
  /* Auto-lien : sujet sans caméra → le ratio relie la première caméra */
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").camId="";})()`);
  await evalJs(`(()=>{const sel=document.getElementById("pvAspect");sel.value="4:3";sel.dispatchEvent(new Event("change"));})()`);
  const autoLink = String(await evalJs(`(()=>{
    const s=UI.scene;const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.id===subj.camId);
    return cam?cam.label+"="+cam.aspect:"none";
  })()`));
  await evalJs(`(()=>{
    const s=UI.scene;
    s.elements.find(e=>e.kind==="subject").camId="";
    s.elements.find(e=>e.label==="Cam 1").aspect="16:9";
  })()`);
  it4.ratio = "opts:" + ratioInfo.opts + " liee:" + ratioInfo.linked + " cadreDiff:" + (h916 !== h169) + " autoLien:" + autoLink;

  /* 4.2 — Visages : coiffure, couleur cheveux, barbe (hachages direct) */
  const faceHash = async () => { await renderNow(); await sleep(150); return hashOf("subjectPreview"); };
  await evalJs(`(()=>{
    const s=UI.scene;const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    subj.camId=cam.id; subj.hair="court"; subj.hairColor="#2c2620"; subj.beard="none";
  })()`);
  const hA = await faceHash();
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").hair="afro";})()`);
  const hB = await faceHash();
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").hairColor="#e0c078";})()`);
  const hC = await faceHash();
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").beard="fornie";})()`);
  const hD = await faceHash();
  await evalJs(`(()=>{
    const s=UI.scene;const subj=s.elements.find(e=>e.kind==="subject");
    subj.hair="court"; subj.hairColor="#33291f"; subj.beard="none"; subj.camId="";
  })()`);
  it4.faces = "coiffure:" + (hB !== hA) + " cheveux:" + (hC !== hB) + " barbe:" + (hD !== hC);

  /* 4.3 — Palettes triées par marque (séparateurs) */
  it4.palMarques = String(await evalJs(`(()=>{
    const tabs=[...document.querySelectorAll("#palTabs button")];
    const count=()=>document.querySelectorAll("#palList .pal-cat-sep").length;
    tabs[1].click(); const camSep=count(), camItems=document.querySelectorAll("#palList .pal-item").length;
    tabs[2].click(); const liSep=count(), liItems=document.querySelectorAll("#palList .pal-item").length;
    tabs[0].click();
    return JSON.stringify({camSep,camItems,liSep,liItems});
  })()`));

  /* 4.4 — Inspecteur caméra : optgroup par marque, modèle, zoom objectif */
  const setSel = v => evalJs(`(()=>{
    for(const s of document.querySelectorAll("#inspector select")){
      for(const o of s.options){ if(o.value===${JSON.stringify(v)}){
        s.value=o.value; s.dispatchEvent(new Event("change"));
        return o.parentElement && o.parentElement.tagName==="OPTGROUP" ? "grouped" : "flat";
      }}
    }
    return "absent";
  })()`);
  const cp2 = await worldToScreen(6.55, 3.05);
  await click(cp2.x, cp2.y);
  const camInsp = String(await evalJs(`(()=>{
    const sels=[...document.querySelectorAll("#inspector select")];
    const t=document.getElementById("inspector").innerText;
    return JSON.stringify({
      grouped:sels.map(s=>s.querySelectorAll("optgroup").length).filter(n=>n>1),
      recadrage:t.includes("recadrage"), monture:t.includes("monture"), diag:t.includes("diag")
    });
  })()`));
  const modeleRes = String(await setSel("sony-fx6"));
  const camAfter = String(await evalJs(`(()=>{
    const c=UI.scene.elements.find(e=>e.label==="Cam 1");
    return c.name+" "+JSON.stringify(c.sensor);
  })()`));
  const lensRes = String(await setSel("sa1835"));
  const lensAfter = String(await evalJs(`(()=>{
    const c=UI.scene.elements.find(e=>e.label==="Cam 1");
    return c.lens+"mm "+c.lensName+" id:"+c.lensId;
  })()`));
  await setSel("alexa-35");
  await evalJs(`(()=>{const c=UI.scene.elements.find(e=>e.label==="Cam 1");c.lens=50;c.lensName="50 mm f/1.4";c.lensId="";})()`);
  it4.camInspector = camInsp + " | modèle:" + modeleRes + " " + camAfter + " | zoom:" + lensRes + " " + lensAfter;

  /* 4.5 — Inspecteur lumière : optgroup par marque + changement de modèle */
  const lp2 = await worldToScreen(5.55, 1.45);
  await click(lp2.x, lp2.y);
  const liInsp = String(await evalJs(`(()=>{
    const sels=[...document.querySelectorAll("#inspector select")];
    return JSON.stringify(sels.map(s=>s.querySelectorAll("optgroup").length).filter(n=>n>1));
  })()`));
  const lightRes = String(await setSel("arri-skypanel-s360"));
  const lightAfter = String(await evalJs(`(()=>{
    const l=UI.scene.elements.find(e=>e.kind==="light"&&e.modelId==="arri-skypanel-s360");
    return l?l.name:"?";
  })()`));
  await setSel("aputure-ls-600d");
  await evalJs(`(()=>{const l=UI.scene.elements.find(e=>e.kind==="light"&&e.modelId==="aputure-ls-600d");if(l)l.name="Key — LS 600d";})()`);
  it4.lightInspector = "groupes:" + liInsp + " | modèle:" + lightRes + " " + lightAfter;

  /* 4.6 — Anneaux : pastille 0° présente (pixel sombre ou ambre au centre de l'étiquette) */
  it4.ringChip = String(await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const v=UI.view;
    const cv=document.getElementById("plan");
    const dpr=window.devicePixelRatio||1;
    const cx=subj.x*v.scale+v.ox, cy=subj.y*v.scale+v.oy;
    const lr=1.67*v.scale;   /* étiquette 0° : cadran près du sujet (it7) */
    const rad=subj.rot;
    const px=Math.round((cx+Math.cos(rad)*lr)*dpr), py=Math.round((cy+Math.sin(rad)*lr)*dpr);
    const d=cv.getContext("2d").getImageData(px,py,1,1).data;
    return px+","+py+" rgb("+d[0]+","+d[1]+","+d[2]+")";
  })()`));

  /* ══════════ Phase itération 5 : Sigma, HMI/tungstène/petites LED, liaison caméra→sujet ══════════ */
  const it5 = {};
  it5.counts = String(await evalJs(`(()=>{
    const D=DATA;
    const sig=D.LENSES.filter(l=>l.brand==="Sigma").length;
    const tung=D.LIGHTS.filter(l=>l.kind==="tungsten").length;
    const hmi=D.LIGHTS.filter(l=>/HMI/.test(l.name)).length;
    return "luminaires:"+D.LIGHTS.length+" objectifs:"+D.LENSES.length+" sigma:"+sig
      +" tungstene:"+tung+" hmi:"+hmi
      +" m40:"+D.lightById["arri-m40"].watts+"W"
      +" rm120:"+(D.lightById["smallrig-rm120"]?D.lightById["smallrig-rm120"].name:"?")
      +" ml60b:"+(!!D.lightById["godox-ml60b"])+" amaran100d:"+(!!D.lightById["aputure-amaran-100d"])
      +" litostar:"+(!!D.lightById["nanlite-litostar-5"])
      +" fresnel650:"+(!!D.lightById["fresnel-650"])+" fresnel5k:"+(!!D.lightById["fresnel-5k"])
      +" openface650:"+(!!D.lightById["openface-650"])+" openface2k:"+(!!D.lightById["openface-2k"])
      +" molemini:"+(!!D.lightById["mole-mini-250"])+" dlh2:"+(!!D.lightById["dedolight-dlh2"]);
  })()`));

  /* 5.1 — Ligne « Sujet » dans l'inspecteur caméra + liaison */
  const cp5 = await worldToScreen(6.55, 3.05);
  await click(cp5.x, cp5.y);
  const camTxt5 = String(await evalJs(`document.getElementById("inspector").innerText`));
  it5.needle = camTxt5.includes("Sujet") ? "ok" : "MANQUE:Sujet";
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").camId="";})()`);
  const subjId5 = String(await evalJs(`UI.scene.elements.find(e=>e.kind==="subject").id`));
  const linkRes = String(await setSel(subjId5));
  it5.liaison = linkRes + " " + String(await evalJs(`(()=>{
    const s=UI.scene;
    const subj=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    return subj.camId===cam.id?"camId:"+cam.id:"ECHEC:"+subj.camId;
  })()`));

  /* 5.2 — Impact live : éloigner la caméra puis changer la focale → aperçu modifié */
  const faceH5 = async () => { await renderNow(); await sleep(200); return hashOf("subjectPreview"); };
  const h5a = await faceH5();
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.label==="Cam 1").x=9.5;})()`);
  const h5b = await faceH5();
  await evalJs(`(()=>{const c=UI.scene.elements.find(e=>e.label==="Cam 1");c.lens=85;c.lensName="85 mm";})()`);
  const h5c = await faceH5();
  it5.impact = "eloigne:" + (h5a !== h5b) + " focale:" + (h5b !== h5c);
  /* Restauration position/focale (toujours liée) → le cadre doit redevenir identique à h5a */
  await evalJs(`(()=>{
    const cam=UI.scene.elements.find(e=>e.label==="Cam 1");
    cam.x=6.55;cam.y=3.05;cam.lens=50;cam.lensName="50 mm f/1.4";cam.lensId="";
  })()`);
  const h5r = await faceH5();
  /* Délier → le cadre change (cam=null : pas de letterbox/déco) */
  await evalJs(`(()=>{UI.scene.elements.find(e=>e.kind==="subject").camId="";})()`);
  const h5u = await faceH5();
  it5.restore = "cadreRetour:" + (h5r === h5a ? "identique" : "diff") + " deliee:" + (h5u !== h5r ? "diff" : "identique");

  /* ══════════ Phase itération 6 : aperçu 3D — l'angle caméra tourne la tête ══════════ */
  const it6 = {};
  const pvProbe6 = () => evalJs(`(()=>{
    const pv=document.getElementById("subjectPreview");
    const L=pv._lp3d;
    const c=pv.getContext("2d");
    const dpr=pv.width/(pv.clientWidth||pv.width)||1;
    const stt=Math.sin(L.turn),ast=Math.abs(stt),ns=stt>=0?1:-1;
    const nx=L.cx+ns*L.R*(0.28+0.57*ast);
    L.dbg.headPath();
    const dansNez=c.isPointInPath(nx*dpr,(L.cy+L.R*0.20)*dpr);
    return JSON.stringify({turn:+L.turn.toFixed(2),hs:+L.hs.toFixed(2),yeux:L.dbg.eyes.length,dansNez:dansNez});
  })()`);
  const camAt6 = async angDeg => {
    await evalJs(`(()=>{
      const s=UI.scene;
      const subj=s.elements.find(e=>e.kind==="subject");
      const cam=s.elements.find(e=>e.label==="Cam 1");
      subj.camId=cam.id;
      const az=(subj.rot||0)+(${angDeg})*Math.PI/180;
      cam.x=subj.x+2.5*Math.cos(az);
      cam.y=subj.y+2.5*Math.sin(az);
      cam.rot=Math.atan2(subj.y-cam.y,subj.x-cam.x);
    })()`);
    await renderNow();
    await sleep(150);
    return JSON.parse(await pvProbe6());
  };
  const p0 = await camAt6(0);    const h60 = await hashOf("subjectPreview");
  const p45 = await camAt6(45);  const h645 = await hashOf("subjectPreview");
  const p90 = await camAt6(90);  const h690 = await hashOf("subjectPreview");
  const pm90 = await camAt6(-90); const h6m90 = await hashOf("subjectPreview");
  const p180 = await camAt6(180); const h6180 = await hashOf("subjectPreview");
  it6.angles = "0:t" + p0.turn + "/yeux" + p0.yeux + "/nez" + p0.dansNez
    + " 45:t" + p45.turn + "/yeux" + p45.yeux
    + " 90:t" + p90.turn + "/yeux" + p90.yeux + "/nez" + p90.dansNez
    + " -90:t" + pm90.turn + "/yeux" + pm90.yeux
    + " 180:t" + p180.turn + "/yeux" + p180.yeux;
  it6.hachages = "45:" + (h60 !== h645) + " 90:" + (h645 !== h690) + " m90:" + (h690 !== h6m90) + " 180:" + (h6m90 !== h6180);
  /* Restauration : caméra à sa place (rot recompté sur le sujet comme l'auto-aim), sujet délié */
  await evalJs(`(()=>{
    const s=UI.scene;
    const cam=s.elements.find(e=>e.label==="Cam 1");
    cam.x=6.55;cam.y=3.05;
    const sb=s.elements.find(e=>e.kind==="subject");
    cam.rot=Math.atan2(sb.y-cam.y,sb.x-cam.x);
    sb.camId="";
  })()`);
  await renderNow(); await sleep(150);
  const pRest = JSON.parse(await pvProbe6());
  it6.restore = "t" + pRest.turn + "/yeux" + pRest.yeux;

  /* ══════════ Phase itération 7 : DoF, focale asservie, sexe/lunettes, billboards, réflecteurs, degrés ══════════ */
  const it7 = {};

  /* 7.1 — Profondeur de champ : liaison + inspecteur + valeurs dofOf */
  await evalJs(`(()=>{
    const s=UI.scene;
    const sb=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    sb.camId=cam.id; cam.camId=sb.id;
  })()`);
  const cp7 = await worldToScreen(6.55, 3.05);
  await click(cp7.x, cp7.y);
  const inspCam7 = String(await evalJs(`document.getElementById("inspector").innerText`));
  const dof7 = String(await evalJs(`(()=>{
    const s=UI.scene;
    const cam=s.elements.find(e=>e.label==="Cam 1");
    const f=Light.focusDistOf(cam,s);
    const d=Light.dofOf(cam,f);
    return "f="+f.toFixed(2)+" ND="+d.near.toFixed(2)+" DF="+d.far.toFixed(2)+" hy="+d.hyper.toFixed(1);
  })()`));
  it7.dof = ["Profondeur", "Net de", "Hyperfocale"].map(n => inspCam7.includes(n) ? "ok" : "MANQUE:" + n).join(",") + " | " + dof7;

  /* 7.2 — Focale asservie à l'objectif : zoom borné, défaut slider */
  const focRow7 = () => evalJs(`(()=>{
    const rows=[...document.querySelectorAll("#inspector .insp-row")];
    const r=rows.find(x=>{const l=x.querySelector("label");return l&&l.textContent==="Focale";});
    if(!r)return "absent";
    const rng=r.querySelector("input[type=range]");
    const st=r.querySelector(".range-val");
    return rng?("rng "+rng.min+"-"+rng.max):("fixe:"+(st?st.textContent:"?"));
  })()`);
  await setSel("sa1835");
  const focZoom7 = String(await focRow7());
  const focLens7 = String(await evalJs(`(()=>{const c=UI.scene.elements.find(e=>e.label==="Cam 1");return c.lens+"mm";})()`));
  await evalJs(`(()=>{const c=UI.scene.elements.find(e=>e.label==="Cam 1");c.lens=50;c.lensName="50 mm f/1.4";c.lensId="";})()`);
  const sp7b = await worldToScreen(4.1, 3.35);
  await click(sp7b.x, sp7b.y);
  await click(cp7.x, cp7.y);
  const focDef7 = String(await focRow7());
  it7.focale = "zoom sa1835:" + focZoom7 + " lens:" + focLens7 + " | defaut:" + focDef7;

  /* 7.3 — Sexe + lunettes : inspecteur, rendu aperçu.
     Hash DENSIFIÉ sur la région visage : le hash global échantillonne
     1 px sur 211 et peut rater la mâchoire et les verres. */
  const hashFace7 = () => evalJs(`(()=>{
    const cv=document.getElementById("subjectPreview");
    const x0=Math.round(cv.width*0.28),y0=Math.round(cv.height*0.18);
    const d=cv.getContext("2d").getImageData(x0,y0,Math.round(cv.width*0.44),Math.round(cv.height*0.55)).data;
    let s=0;for(let i=0;i<d.length;i+=4*53)s=(s*31+d[i]+d[i+1]*7+d[i+2]*13)>>>0;
    return s;
  })()`);
  await click(sp7b.x, sp7b.y);
  const inspSb7 = String(await evalJs(`document.getElementById("inspector").innerText`));
  await renderNow(); await sleep(200);
  const hSbA = await hashFace7();
  const sexRes = String(await setSel("femme"));
  const glRes = String(await evalJs(`(()=>{
    const rows=[...document.querySelectorAll("#inspector .insp-row")];
    const r=rows.find(x=>{const l=x.querySelector("label");return l&&l.textContent==="Lunettes";});
    const cb=r&&r.querySelector("input[type=checkbox]");
    if(cb){cb.checked=true;cb.dispatchEvent(new Event("change"));}
    return cb?"coche":"absent";
  })()`));
  const rnSb7 = String(await renderNow());
  await sleep(200);
  const hSbB = await hashFace7();
  const etatSb7 = String(await evalJs(`(()=>{const sb=UI.scene.elements.find(e=>e.kind==="subject");return sb.sex+"/"+sb.glasses})()`));
  await evalJs(`(()=>{const sb=UI.scene.elements.find(e=>e.kind==="subject");sb.sex="homme";sb.glasses=false;})()`);
  it7.sexeLunettes = "needle:" + (inspSb7.includes("Sexe") && inspSb7.includes("Lunettes") ? "ok" : "MANQUE")
    + " set:" + sexRes + " " + glRes + " rendu:" + (hSbA !== hSbB)
    + " rn:" + rnSb7.slice(0, 60) + " etat:" + etatSb7;

  /* 7.4 — Billboards : cyc derrière + plante devant → aperçu modifié, retour identique */
  await renderNow(); await sleep(200);
  const hBbA = await hashOf("subjectPreview");
  await evalJs(`(()=>{
    const s=UI.scene;
    const sb=s.elements.find(e=>e.kind==="subject");
    const cam=s.elements.find(e=>e.label==="Cam 1");
    const dx=sb.x-cam.x, dy=sb.y-cam.y, d=Math.hypot(dx,dy);
    const ux=dx/d, uy=dy/d;
    const cyc=DATA.makeElement("furniture","cyclorama",sb.x+ux*1.4,sb.y+uy*1.4);
    cyc.rot=Math.atan2(cam.y-cyc.y,cam.x-cyc.x); cyc.name="Cyc test";
    const pl=DATA.makeElement("furniture","plant",sb.x-ux*0.85,sb.y-uy*0.85);
    pl.name="Plante test";
    s.elements.push(cyc,pl);
  })()`);
  await renderNow(); await sleep(200);
  const hBbB = await hashOf("subjectPreview");
  await evalJs(`(()=>{const s=UI.scene;s.elements=s.elements.filter(e=>e.name!=="Cyc test"&&e.name!=="Plante test");})()`);
  await renderNow(); await sleep(200);
  const hBbC = await hashOf("subjectPreview");
  it7.billboards = "cyc+plante:" + (hBbB !== hBbA) + " retour:" + (hBbC === hBbA);

  /* 7.5 — Occultation : panneau 150×200 entre key et sujet → pct de la key baisse */
  const kPct7 = () => evalJs(`(()=>{
    const s=UI.scene;
    const sb=s.elements.find(e=>e.kind==="subject");
    const info=Light.faceInfo(s,sb);
    const kl=s.elements.find(e=>e.kind==="light"&&e.defId==="aputure-ls-600d");
    const c=info.contribs.find(c=>c.el&&c.el.id===kl.id);
    return c?+c.pct.toFixed(1):0;
  })()`);
  const pctA7 = Number(await kPct7());
  await evalJs(`(()=>{
    const s=UI.scene;
    const sb=s.elements.find(e=>e.kind==="subject");
    const kl=s.elements.find(e=>e.kind==="light"&&e.defId==="aputure-ls-600d");
    const p=DATA.makeElement("gear","ref-nw-p1520",(sb.x+kl.x)/2,(sb.y+kl.y)/2);
    p.rot=Math.atan2(sb.y-p.y,sb.x-p.x); p.name="Panneau test";
    s.elements.push(p);
  })()`);
  const pctB7 = Number(await kPct7());
  await evalJs(`(()=>{const s=UI.scene;s.elements=s.elements.filter(e=>e.name!=="Panneau test");})()`);
  it7.occultation = "key " + pctA7 + "% → panneau " + pctB7 + "% baisse:" + (pctB7 < pctA7 - 2);

  /* 7.6 — Réflecteur or (Lastolite 110, 5 faces) en vis-à-vis du key → contrib teintée */
  await evalJs(`(()=>{
    const s=UI.scene;
    const sb=s.elements.find(e=>e.kind==="subject");
    const kl=s.elements.find(e=>e.kind==="light"&&e.defId==="aputure-ls-600d");
    /* Miroir du key par rapport à l'axe de la face, à 1,8 m (validé node :
       pct 11,0, teinte chaude) — à 2,6 m le disque sort du cône du key
       (lux 0) et tombe quasi sur le réflecteur argent par défaut, dont il
       bloque le renvoi ; sous ~1,5 m il écrase le renvoi du key lui-même */
    const ak=Math.atan2(kl.y-sb.y,kl.x-sb.x);
    const am=2*(sb.rot||0)-ak;
    const r=DATA.makeElement("gear","ref-ll-110",sb.x+Math.cos(am)*1.8,sb.y+Math.sin(am)*1.8);
    r.rot=Math.atan2(sb.y-r.y,sb.x-r.x); r.surface="or"; r.name="Or test";
    s.elements.push(r);
  })()`);
  it7.reflecOr = String(await evalJs(`(()=>{
    const s=UI.scene;
    const sb=s.elements.find(e=>e.kind==="subject");
    const info=Light.faceInfo(s,sb);
    const rt=s.elements.find(e=>e.name==="Or test");
    const c=info.contribs.find(c=>c.el&&c.el.id===rt.id);
    const gen=s.elements.find(e=>e.kind==="gear"&&e.defId==="reflector");
    const cg=info.contribs.find(c=>c.el&&c.el.id===gen.id);
    const colOk=!!c&&!!c.color&&c.color[0]>c.color[2];
    return "or:"+(c?"pct "+c.pct.toFixed(1)+" col "+c.color:"ABSENT")
      +" ok:"+(!(!c||c.pct<=0.5||!colOk))
      +" gen:"+(cg?cg.pct.toFixed(1):"-")+" faces:"+DATA.gearById["ref-ll-110"].faces.join("/");
  })()`));
  await evalJs(`(()=>{const s=UI.scene;s.elements=s.elements.filter(e=>e.name!=="Or test");})()`);

  /* 7.7 — Degrés près du sujet : ligne Angle face, curseur → 30° pile, cadran au pixel */
  const kx7 = Number(await evalJs(`UI.scene.elements.find(e=>e.defId==="aputure-ls-600d").x`));
  const ky7 = Number(await evalJs(`UI.scene.elements.find(e=>e.defId==="aputure-ls-600d").y`));
  const kp7 = await worldToScreen(kx7, ky7);
  await click(kp7.x, kp7.y);
  const inspKey7 = String(await evalJs(`document.getElementById("inspector").innerText`));
  const af7 = String(await evalJs(`(()=>{
    const rows=[...document.querySelectorAll("#inspector .insp-row")];
    const r=rows.find(x=>{const l=x.querySelector("label");return l&&l.textContent==="Angle face";});
    if(!r)return "absent";
    const rng=r.querySelector("input[type=range]");
    if(!rng)return "sans-range";
    rng.value=30;
    rng.dispatchEvent(new Event("input"));
    return "pos30";
  })()`));
  const angCheck7 = String(await evalJs(`(()=>{
    const s=UI.scene;
    const sb=s.elements.find(e=>e.kind==="subject");
    const kl=s.elements.find(e=>e.defId==="aputure-ls-600d");
    let rel=Math.atan2(kl.y-sb.y,kl.x-sb.x)-(sb.rot||0);
    rel=Math.atan2(Math.sin(rel),Math.cos(rel))*180/Math.PI;
    return rel.toFixed(1);
  })()`));
  /* Désélection (clic dans le vide) : l'étiquette de distance de la key
     sélectionnée chevaucherait la pastille 30° du cadran */
  const empty7 = await worldToScreen(7.3, 5.3);
  await click(empty7.x, empty7.y);
  await sleep(300);
  /* Cadran au pixel : repère 30°, étiquette 0° (orange), étiquette 30° (grise), axe 0° */
  const tick7 = await evalJs(`(()=>{
    const s=UI.scene;const sb=s.elements.find(e=>e.kind==="subject");
    const v=UI.view;const cv=document.getElementById("plan");
    const dpr=window.devicePixelRatio||1;
    const c=cv.getContext("2d");
    const cx=sb.x*v.scale+v.ox, cy=sb.y*v.scale+v.oy;
    const rad=30*Math.PI/180+(sb.rot||0), rr=1.27*v.scale;
    const d=c.getImageData(Math.round((cx+Math.cos(rad)*rr)*dpr),Math.round((cy+Math.sin(rad)*rr)*dpr),1,1).data;
    return d[0]+","+d[1]+","+d[2];
  })()`);
  const pill7 = (aDeg, orange) => evalJs(`(()=>{
    const s=UI.scene;const sb=s.elements.find(e=>e.kind==="subject");
    const v=UI.view;const cv=document.getElementById("plan");
    const dpr=window.devicePixelRatio||1;
    const c=cv.getContext("2d");
    const cx=sb.x*v.scale+v.ox, cy=sb.y*v.scale+v.oy;
    const rad=${aDeg}*Math.PI/180+(sb.rot||0), lr=1.67*v.scale;
    const lx=cx+Math.cos(rad)*lr, ly=cy+Math.sin(rad)*lr;
    const im=c.getImageData(Math.round((lx-22)*dpr),Math.round((ly-9)*dpr),Math.round(44*dpr),Math.round(18*dpr)).data;
    let hit=0;
    for(let i=0;i<im.length;i+=4){
      const r=im[i],g=im[i+1],b=im[i+2];
      ${orange ? "if(r>110&&r-b>45)hit++;" : "if(r>115&&Math.abs(r-g)<32&&Math.abs(g-b)<32)hit++;"}
    }
    return hit;
  })()`);
  const pill07 = Number(await pill7(0, true));
  const pill307 = Number(await pill7(30, false));
  const axe7 = Number(await evalJs(`(()=>{
    const s=UI.scene;const sb=s.elements.find(e=>e.kind==="subject");
    const v=UI.view;const cv=document.getElementById("plan");
    const dpr=window.devicePixelRatio||1;
    const c=cv.getContext("2d");
    const cx=sb.x*v.scale+v.ox, cy=sb.y*v.scale+v.oy;
    let n=0;
    for(let r=1.8;r<=4.8;r+=0.5){
      const d=c.getImageData(Math.round((cx+Math.cos(sb.rot)*r*v.scale)*dpr),Math.round((cy+Math.sin(sb.rot)*r*v.scale)*dpr),1,1).data;
      if(d[0]-d[2]>35&&d[0]>90)n++;
    }
    return n;
  })()`));
  it7.degres = "needle:" + (inspKey7.includes("Angle face") ? "ok" : "MANQUE")
    + " slider:" + af7 + " → angle reel:" + angCheck7 + "°"
    + " | repere30:" + tick7 + " pastille0:" + pill07 + " pastille30:" + pill307 + " axe:" + axe7;
  await evalJs(`(()=>{const kl=UI.scene.elements.find(e=>e.defId==="aputure-ls-600d");kl.x=${kx7};kl.y=${ky7};UI.requestRender();})()`);
  await sleep(200);

  /* 7.8 — Vue 3D : cadran au sol (axe 0° orange, anneau 1 m, label) */
  const plan7 = await hashOf("plan");
  await evalJs(`document.getElementById("pv3d").click()`);
  await sleep(400);
  const plan3d7 = await hashOf("plan");
  it7.vue3dCadran = "rendu:" + (plan3d7 !== plan7) + " | " + String(await evalJs(`(()=>{
    const cv=document.getElementById("plan");
    const c=cv.getContext("2d");
    const dpr=window.devicePixelRatio||1;
    const r=cv.getBoundingClientRect();
    const w=r.width,h=r.height;
    const cx=w/2, floorY=h*0.76, scaleX=(w/2-26)/5.5;
    const rd=(x,y)=>{const d=c.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data;return d[0]+","+d[1]+","+d[2];};
    let orange=0, orangeD=0;
    for(let y=floorY+20;y<Math.min(floorY+210,floorY+4.9*scaleX*0.22);y+=6){
      const d=c.getImageData(Math.round(cx*dpr),Math.round(y*dpr),1,1).data;
      if(d[0]-d[2]>30&&d[0]>80)orange++;
      const d2=c.getImageData(Math.round((cx+5)*dpr),Math.round(y*dpr),1,1).data;
      if(d2[0]-d2[2]>30&&d2[0]>80)orangeD++;
    }
    return "axe0:" + orange + " axe+5:" + orangeD
      + " anneau1m:" + rd(cx-scaleX, floorY) + " label1m:" + rd(cx-scaleX-16, floorY+scaleX*0.22-13);
  })()`));
  await evalJs(`document.getElementById("pvFace").click()`);
  await sleep(300);

  /* Fin de phase : déliaison */
  await evalJs(`(()=>{
    const s=UI.scene;
    s.elements.find(e=>e.kind==="subject").camId="";
    const cam=s.elements.find(e=>e.label==="Cam 1");
    cam.camId="";
  })()`);

  inter.it4 = it4;
  inter.it5 = it5;
  inter.it6 = it6;
  inter.it7 = it7;
  out.interact = inter;

  /* ══════════ Phase migration (--migrate) ══════════ */
  if (process.argv.includes("--migrate")) {
    const OLD = {
      id: "sc-old", name: "Ancienne scène", room: { w: 8, h: 6 },
      settings: { grid: true, shadows: true, beams: true, heat: false, labels: true, snap: true },
      elements: [
        { id: "e-sub", kind: "subject", defId: "sub-solo", x: 4, y: 3, rot: -0.12, name: "Sujet", height: 1.72, shoulders: 0.46, headR: 0.105, skin: "#e9bd9d", shirt: "#4a6d8c" },
        { id: "e-cam", kind: "camera", defId: "cam-cinema", x: 6, y: 3, rot: 3.0, name: "ARRI Alexa 35", label: "Cam 1", lensEq: 50, camHeight: 1.35, mount: "tripode" },
        { id: "e-key", kind: "light", defId: "aputure-ls-600d", x: 5.5, y: 1.5, rot: 2.2, name: "Aputure LS 600d", modelId: "aputure-ls-600d", power: 85, cct: 5600, modifier: "bare", gel: "none", silk: false, height: 2.35, tilt: 19, on: true },
      ],
    };
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: "try{localStorage.setItem(\"lumaplans:v1\",JSON.stringify({current:\"sc-old\",scenes:{\"sc-old\":"
        + JSON.stringify(OLD) + "}}));}catch(e){}",
    });
    const logsBefore = logs.length;
    await send("Page.reload", {});
    await sleep(3500);
    const mig = await evalJs(`(()=>{
      const s=UI.scene;
      const cam=s.elements.find(e=>e.kind==="camera");
      const li=s.elements.find(e=>e.kind==="light");
      const su=s.elements.find(e=>e.kind==="subject");
      return JSON.stringify({name:s.name,n:s.elements.length,defId:cam.defId,sensor:cam.sensor,lens:cam.lens,
        lensName:cam.lensName,aspect:cam.aspect,iso:cam.iso,aperture:cam.aperture,shutter:cam.shutter,
        camHeight:cam.camHeight,mount:cam.mount,lensMount:cam.lensMount,lensEqGone:!("lensEq" in cam),
        angles:s.settings.angles===true,rgbMode:li.rgbMode,r:li.r,
        hair:su.hair,hairColor:su.hairColor,beard:su.beard});
    })()`);
    /* Inspecteur de la caméra migrée */
    const cp = await worldToScreen(6, 3);
    await click(cp.x, cp.y);
    const txt2 = String(await evalJs(`document.getElementById("inspector").innerText`));
    out.migrate = {
      scene: mig,
      camInspector: ["Objectif", "Ratio", "ISO", "Ouverture", "Obturateur"].map(n => txt2.includes(n) ? "ok" : "MANQUE:" + n).join(","),
      logsAfter: logs.slice(logsBefore, logsBefore + 10),
    };
  }

  const shot = await send("Page.captureScreenshot", { format: "png" });
  if (shot.result && shot.result.data) {
    fs.writeFileSync(OUT, Buffer.from(shot.result.data, "base64"));
    out.shot = OUT + " (" + fs.statSync(OUT).size + " o)";
  } else out.shot = "ECHEC: " + JSON.stringify(shot).slice(0, 200);

  out.logs = logs.slice(0, 25);

  console.log(JSON.stringify(out, null, 1));
  ws.close();
  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error("FATAL", e); process.exit(1); });