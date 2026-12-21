/* Sonde it10 côté navigateur (CDP) :
   S1 — vue 3D enrichie : lumières par famille (COB nu, softbox, panel,
        tube, flash+parapluie), matériel (C-stand, drapeaux, scrim,
        chats & taquets, UMB-D, magic leg), mobilier par type.
        Shots 3D debout + assis (chaise) + plan.
   S2 — échantillons pixels : boîtes de la chaise (montants, traverse,
        pieds, assise) et tête de lumière (visée 60d S allumée).
   Usage : rm -rf tools/.chrome-probeit10 && node tools/probe-it10.js
        → tools/shot-it10-3d-debout.png / 3d-assis.png / plan.png */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const PORT = 9348;
const APP_URL = "file:///C:/Users/cecil/Desktop/04_QWEN/05_TEST%20APPLI%201/index.html";
function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  const chrome = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + path.join(__dirname, ".chrome-probeit10"),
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
    if (r.result && r.result.exceptionDetails) return "EVAL-ERROR: " + JSON.stringify(r.result.exceptionDetails).slice(0, 900);
    return r.result && r.result.result ? r.result.result.value : JSON.stringify(r.result).slice(0, 300);
  };
  const shotCv = async (cvId, name) => {
    const d = String(await evalJs(`document.getElementById("${cvId}").toDataURL("image/png")`));
    fs.writeFileSync(path.join(__dirname, name), Buffer.from(d.slice(d.indexOf(",") + 1), "base64"));
    console.log("shot " + name + " (" + fs.statSync(path.join(__dirname, name)).size + " o)");
  };

  const parse = (raw, label) => {
    try { return JSON.parse(raw); }
    catch (e) { console.log("RAW " + label + " : " + String(raw).slice(0, 1200)); process.exit(1); }
  };

  /* ══ Setup — scène enrichie (éléments sonde, taggés _probe) ══ */
  const setup = parse(await evalJs(`(()=>{
    const s = UI.scene;
    s.elements = s.elements.filter(e => !e._probe);
    const subj = s.elements.find(e => e.kind === "subject");
    const sx = subj.x, sy = subj.y;
    const add = (kind, defId, x, y, mut) => {
      const el = DATA.makeElement(kind, defId, x, y);
      el._probe = 1;
      if (mut) mut(el);
      s.elements.push(el);
      return el;
    };
    const faceSubj = el => { el.rot = Math.atan2(sy - el.y, sx - el.x); };
    /* Lumières : une par famille + modificateurs variés */
    const l60 = add("light", "aputure-amaran-60ds", sx - 2.2, sy + 1.8, el => {
      el.height = 1.5; el.power = 80; faceSubj(el);
    });
    add("light", "nanlite-forza-720b", sx + 2.6, sy + 1.2, el => {
      el.height = 1.9; el.modifier = "box90"; el.power = 70; faceSubj(el);
    });
    add("light", "aputure-nova-p300c", sx - 1.6, sy - 2.2, el => {
      el.height = 1.4; el.power = 50; faceSubj(el);
    });
    add("light", "nanlite-pavotube-30c", sx + 2.0, sy - 1.6, el => {
      el.height = 1.2; el.power = 45; faceSubj(el);
    });
    add("light", "profoto-b1x", sx + 1.4, sy + 2.6, el => {
      el.height = 1.6; el.modifier = "umbrella"; el.power = 60; faceSubj(el);
    });
    /* Matériel : perches, drapeaux, scrims, renvois */
    add("gear", "c-stand", sx - 3.0, sy + 0.5);
    add("gear", "flag-44", sx - 1.2, sy + 2.4, faceSubj);
    add("gear", "scrim-full", sx + 3.4, sy - 0.5, faceSubj);
    add("gear", "vflat-44", sx - 3.4, sy - 1.2, faceSubj);
    add("gear", "umb-d", sx + 0.6, sy - 2.6);
    add("gear", "magic-leg", sx - 0.8, sy + 3.0);
    /* Mobilier : un par type de rendu */
    add("furniture", "cyclorama", sx, sy - 4.2);
    add("furniture", "sofa2", sx - 2.6, sy - 3.0);
    add("furniture", "chair", sx + 2.8, sy + 2.4);
    add("furniture", "table", sx + 0.2, sy - 3.4);
    add("furniture", "plant", sx - 3.6, sy + 2.2);
    add("furniture", "bookshelf", sx + 3.8, sy - 2.8);
    add("furniture", "monitor", sx - 2.0, sy - 3.6);
    return JSON.stringify({ n: s.elements.length, l60: { x: l60.x, y: l60.y, h: l60.height } });
  })()`), "setup");
  console.log("== setup scène ==");
  console.log("  " + JSON.stringify(setup));

  /* ══ S1a — vue 3D debout ══ */
  const r3d1 = await evalJs(`(()=>{
    const s = UI.scene;
    const subj = s.elements.find(e => e.kind === "subject");
    Render.renderScene3D(document.getElementById("plan"), s, subj, Light.faceInfo(s, subj), {k:1, ox:0, oy:0});
    return "ok";
  })()`);
  console.log("== S1a 3D debout : " + r3d1);
  await shotCv("plan", "shot-it10-3d-debout.png");

  /* ══ S1b — vue 3D assise (chaise) + échantillons pixels ══ */
  const s2 = parse(await evalJs(`(()=>{
    const s = UI.scene;
    const subj = s.elements.find(e => e.kind === "subject");
    const cv = document.getElementById("plan");
    const c = cv.getContext("2d");
    const dpr = cv.width / (cv.clientWidth || cv.width) || 1;
    const w = cv.clientWidth, h = cv.clientHeight;
    const floorY = h * 0.76;
    const scaleX = (w / 2 - 26) / 5.5, scaleY = (floorY - 14) / 4.6;
    const cx = w / 2;
    const px = (x, y) => {
      const d = c.getImageData(Math.max(0, Math.round(x * dpr)), Math.max(0, Math.round(y * dpr)), 1, 1).data;
      return [d[0], d[1], d[2]];
    };
    const wood = rgb => rgb[0] > rgb[1] && rgb[1] > rgb[2] && rgb[0] > 34 && rgb[0] < 150;
    /* Tête du 60d S : proj (même repère que renderScene3D) */
    const l60 = s.elements.find(e => e._probe && e.modelId === "aputure-amaran-60ds");
    const rot = subj.rot || 0;
    const rightX = -Math.sin(rot), rightY = Math.cos(rot), faceX = Math.cos(rot), faceY = Math.sin(rot);
    const dx = l60.x - subj.x, dy = l60.y - subj.y;
    const u = dx * rightX + dy * rightY, v = dx * faceX + dy * faceY;
    const hx = cx - u * scaleX, hy = floorY + v * scaleX * 0.22 - l60.height * scaleY;
    const headPx = px(hx, hy);
    /* 3D debout d'abord (échantillon tête) */
    Render.renderScene3D(cv, s, subj, Light.faceInfo(s, subj), {k:1, ox:0, oy:0});
    /* Puis assise : chaise */
    subj.pose = "assis";
    Render.renderScene3D(cv, s, subj, Light.faceInfo(s, subj), {k:1, ox:0, oy:0});
    const shW = (subj.shoulders || 0.46) / 2 * scaleX;
    const seatW = shW * 2.6, postX = shW * 1.34;
    const seatY = floorY - 0.45 * scaleY, backTop = floorY - 0.95 * scaleY;
    const pts = {
      montantG: [cx - postX, backTop + 12],
      montantD: [cx + postX, backTop + 12],
      traverse: [cx - postX * 0.96, backTop + 3],
      piedG:    [cx - seatW * 0.44, floorY - 10],
      piedD:    [cx + seatW * 0.44, floorY - 10],
      assiseG:  [cx - seatW * 0.46, seatY + 1],
      sousAssise:[cx, floorY - 0.14 * scaleY],
    };
    const out = { tete60d: headPx, chaise: {} };
    for (const k in pts) {
      const rgb = px(pts[k][0], pts[k][1]);
      out.chaise[k] = rgb.concat([wood(rgb) ? "bois" : "-"]);
    }
    subj.pose = "debout";
    Render.renderScene3D(cv, s, subj, Light.faceInfo(s, subj), {k:1, ox:0, oy:0});
    return JSON.stringify(out);
  })()`), "s2");
  console.log("== S1b 3D assise — échantillons (rgb + bois?) ==");
  console.log("  tête 60d S (allumée, attendu clair) : " + JSON.stringify(s2.tete60d));
  for (const k in s2.chaise) console.log("  " + k.padEnd(11) + " " + JSON.stringify(s2.chaise[k]));

  /* ══ S2 — shots assis + plan ══ */
  await evalJs(`(()=>{
    const s = UI.scene;
    const subj = s.elements.find(e => e.kind === "subject");
    subj.pose = "assis";
    Render.renderScene3D(document.getElementById("plan"), s, subj, Light.faceInfo(s, subj), {k:1, ox:0, oy:0});
    return "ok";
  })()`);
  await shotCv("plan", "shot-it10-3d-assis.png");
  await evalJs(`(()=>{
    const s = UI.scene;
    Render.renderPlan(document.getElementById("plan"), s, UI.view, {selId:null, hoverId:null, ghost:null});
    return "ok";
  })()`);
  await shotCv("plan", "shot-it10-plan.png");

  chrome.kill();
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });