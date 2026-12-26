/* probe-r1.js — R1 (2026-12-25) : faisceau estompé + onglet ⚡ Élec +
   matériel élec (multiprise, réels, power banks) + lien manuel
   source→lumière (el.srcId). Port 9385.
   P0 vm-less (page) : DATA.PALETTE 6 onglets dont ⚡ Élec [3], GEAR +5,
      makeElement hauteurs, sanitize srcId.
   P1 DOM : #palTabs 6 boutons dont ⚡ Élec ; clic → #palList items Élec
      (noms + canvas icônes rendus sans exception).
   P2 power paths : D1 (1,1) + D2 (8,2) + lumière secteur (4,5;6,5) ;
      auto → plus proche (D2) ; srcId = D1 → câble vers D1 (diff pixel) ;
      circuits().assigns suit le lien forcé.
   P3 inspecteur : clic CDP sur la lumière → row « Source » (label +
      select : Auto + masqué + les 2 distros, R12) ; sélection D2 via
      change → srcId posé + câble déplacé (diff pixel).
   P4 faisceau : profil 5 points — lum(0,5 m) ≥ 1,08 × lum(7 m) et
      décroissant 2→4→6→7 (profil R12 : pool plat puis cône en d0 8).
   Usage : node tools/probe-r1.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const PORT = 9385;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r1");
const fs = require("fs");
try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";
const sleep = ms => new Promise(r => setTimeout(r, ms));
const R = [];   /* résultats : [nom, ok, détail] */
const ok = (name, pass, detail) => R.push([name, !!pass, detail === undefined ? "" : String(detail)]);

async function main() {
  const ch = spawn(CHROME, [
    "--headless=new", "--disable-gpu",
    "--remote-debugging-port=" + PORT,
    "--user-data-dir=" + PROFILE,
    "--window-size=1680,1000",
    "--allow-file-access-from-files",
    URL,
  ], { stdio: "ignore" });
  let ws = null, idc = 0;
  const pending = new Map();
  for (let i = 0; i < 60 && !ws; i++) {
    await sleep(300);
    try {
      const res = await fetch("http://127.0.0.1:" + PORT + "/json");
      const list = await res.json();
      const page = list.find(t => t.type === "page" && t.webSocketDebuggerUrl && (t.url || "").indexOf("index.html") >= 0);
      if (page) {
        ws = new WebSocket(page.webSocketDebuggerUrl);
        ws.addEventListener("message", ev => {
          const m = JSON.parse(ev.data);
          if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
        });
        await new Promise(r => ws.addEventListener("open", r));
      }
    } catch (e) { /* pas encore prêt */ }
  }
  if (!ws) { console.log("CHROME-INTROUVABLE"); ch.kill(); process.exit(1); }
  const send = (method, params) => new Promise(res => {
    const id = ++idc;
    pending.set(id, res);
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
  async function evalJs(expr) {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    const m = r.result;
    if (m.exceptionDetails) return { err: JSON.stringify(m.exceptionDetails).slice(0, 700) };
    return { val: m.result ? m.result.value : JSON.stringify(m).slice(0, 300) };
  }
  await send("Runtime.enable");
  await sleep(3200);

  /* ── helpers navigateur (réinjectés à chaque phase) ── */
  const HELP = `
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const cv = document.getElementById("plan");
    const g = cv.getContext("2d");
    const grab = () => g.getImageData(0, 0, cv.width, cv.height);
    const diffPix = (a, b) => {
      let n = 0;
      for (let i = 0; i < a.data.length; i += 4) {
        if (Math.abs(a.data[i] - b.data[i]) > 8 || Math.abs(a.data[i + 1] - b.data[i + 1]) > 8 ||
            Math.abs(a.data[i + 2] - b.data[i + 2]) > 8) n++;
      }
      return n;
    };
  `;

  /* ══ P0 : DATA ══ */
  {
    const r = await evalJs(`(() => {
      const P = DATA.PALETTE;
      const tabs = P.map(p => p.tab);
      const elec = P.find(p => p.tab === "⚡ Élec");
      const ids = ["strip-4", "reel-25", "reel-50", "bank-99", "bank-v230"];
      const gear = ids.map(id => DATA.GEAR.find(x => x.id === id));
      const h = id => { const e = DATA.makeElement("gear", id, 1, 1); return e.height; };
      /* sanitize srcId */
      const sc = Scene.newScene("t");
      sc.elements = [DATA.makeElement("light", "de-sisti-f20-d", 1, 1)];
      sc.elements[0].srcId = 42;
      Scene.sanitize(sc);
      const sNum = sc.elements[0].srcId;
      sc.elements[0].srcId = "abc";
      Scene.sanitize(sc);
      const sStr = sc.elements[0].srcId;
      return JSON.stringify({
        nTabs: tabs.length, tabs, elecItems: elec ? elec.items.length : -1,
        elecGear: DATA.GEAR.filter(x => x.brand === "Élec" || x.id === "nappe-cables").length,
        matsItems: P.find(p => p.tab === "Matériel").items.length,
        matsHasElec: P.find(p => p.tab === "Matériel").items.some(i => ["strip-4", "reel-25", "bank-99"].indexOf(i.defId) >= 0),
        gearFound: gear.map(x => !!x),
        shapes: gear.map(x => x && x.shape),
        hStrip: h("strip-4"), hReel: h("reel-25"), hBank: h("bank-99"),
        sNum, sStr,
      });
    })()`);
    if (r.err) { ok("P0 eval", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P0 onglets = 6 + ⚡ Élec [3]", o.nTabs === 6 && o.tabs[3] === "⚡ Élec", o.tabs.join("|"));
      ok("P0 items Élec = GEAR élec", o.elecItems === o.elecGear && o.elecItems >= 9, o.elecItems + "/" + o.elecGear);
      ok("P0 Matériel sans élec", o.matsHasElec === false, o.matsItems + " items");
      ok("P0 GEAR +5 présents", o.gearFound.every(Boolean) && o.shapes.join(",") === "distro,reel,reel,bank,bank", o.shapes.join(","));
      ok("P0 hauteurs 0,45/0,50/0,25", o.hStrip === 0.45 && o.hReel === 0.50 && o.hBank === 0.25, [o.hStrip, o.hReel, o.hBank].join("/"));
      ok("P0 sanitize srcId", o.sNum === "" && o.sStr === "abc", o.sNum + "/" + o.sStr);
    }
  }

  /* ══ P1 : palette DOM ══ */
  {
    const r = await evalJs(`(() => {
      const btns = [...document.querySelectorAll("#palTabs button")];
      const elec = btns.find(b => b.textContent.indexOf("Élec") >= 0);
      if (!elec) return JSON.stringify({ tabs: btns.map(b => b.textContent) });
      elec.click();
      const items = [...document.querySelectorAll("#palList .pal-item")];
      const names = items.map(i => i.querySelector(".pi-name").textContent);
      const icons = items.every(i => i.querySelector("canvas") && i.querySelector("canvas").width > 0);
      return JSON.stringify({
        nTabs: btns.length, tabs: btns.map(b => b.textContent),
        nItems: items.length, icons,
        expected: DATA.PALETTE.find(p => p.tab === "⚡ Élec").items.length,
        hasStrip: names.indexOf("Multiprise 4 postes") >= 0,
        hasReel: names.indexOf("Réal 25 m") >= 0,
        hasBank: names.indexOf("Power bank 99 Wh") >= 0,
      });
    })()`);
    if (r.err) { ok("P1 eval", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P1 6 boutons dont ⚡ Élec", o.nTabs === 6 && (o.tabs || []).indexOf("⚡ Élec") >= 0, (o.tabs || []).join("|"));
      ok("P1 items Élec rendus", o.nItems === o.expected && o.icons, o.nItems + "/" + o.expected + " items, icônes " + o.icons);
      ok("P1 noms nouveaux", o.hasStrip && o.hasReel && o.hasBank, [o.hasStrip, o.hasReel, o.hasBank].join(","));
    }
  }

  /* ══ P2 : power paths + srcId forcé ══ */
  let d1id = null, d2id = null, lightId = null;
  {
    const r = await evalJs(`(async () => {
      ${HELP}
      const S = UI.scene;
      S.elements = [];
      const mk = (kind, defId, x, y) => { const e = DATA.makeElement(kind, defId, x, y); S.elements.push(e); return e; };
      const d1 = mk("gear", "distro-6", 1, 1);
      const d2 = mk("gear", "distro-6", 8, 2);
      const L = mk("light", "de-sisti-f20-d", 4.5, 6.5);
      L.rot = 0; L.power = 100; L.on = true; L.pwrMode = "secteur";
      S.settings.beams = false; S.settings.shadows = false; S.settings.grid = false;
      S.settings.angles = false; S.settings.labels = false; S.settings.heat = false;
      S.settings.power = true;
      S.rot = 0; S.mirrorLine = "";
      UI.requestRender(); await sleep(500);
      const a0 = grab();
      const cp0 = DATA.circuits(S);
      const asg0 = cp0.assigns.filter(a => Math.abs(a.x2 - 4.5) < 0.01 && Math.abs(a.y2 - 6.5) < 0.01)
        .map(a => ({ sx: +a.x1.toFixed(1), sy: +a.y1.toFixed(1) }));
      /* lien forcé vers D1 */
      L.srcId = d1.id;
      UI.requestRender(); await sleep(500);
      const b1 = grab();
      const cp1 = DATA.circuits(S);
      const asg1 = cp1.assigns.filter(a => Math.abs(a.x2 - 4.5) < 0.01 && Math.abs(a.y2 - 6.5) < 0.01)
        .map(a => ({ sx: +a.x1.toFixed(1), sy: +a.y1.toFixed(1) }));
      return JSON.stringify({ d1: d1.id, d2: d2.id, L: L.id, asg0, asg1, diff: diffPix(a0, b1) });
    })()`);
    if (r.err) { ok("P2 eval", false, r.err); } else {
      const o = JSON.parse(r.val);
      d1id = o.d1; d2id = o.d2; lightId = o.L;
      const autoIsD2 = o.asg0.length === 1 && Math.abs(o.asg0[0].sx - 8) < 0.2 && Math.abs(o.asg0[0].sy - 2) < 0.2;
      const forcedIsD1 = o.asg1.length === 1 && Math.abs(o.asg1[0].sx - 1) < 0.2 && Math.abs(o.asg1[0].sy - 1) < 0.2;
      ok("P2 auto = plus proche (D2)", autoIsD2, JSON.stringify(o.asg0));
      ok("P2 forcé = D1", forcedIsD1, JSON.stringify(o.asg1));
      ok("P2 câble déplacé (diff)", o.diff > 40, o.diff + " px");
    }
  }

  /* ══ P3 : inspecteur — clic CDP sur la lumière, row Source ══ */
  {
    const geo = await evalJs(`(() => {
      const c = document.getElementById("plan");
      const r = c.getBoundingClientRect();
      return JSON.stringify({ l: r.left, t: r.top, s: UI.view.scale, ox: UI.view.ox, oy: UI.view.oy });
    })()`);
    if (geo.err) { ok("P3 géométrie", false, geo.err); } else {
      const o = JSON.parse(geo.val);
    const sx = o.l + 4.5 * o.s + o.ox, sy = o.t + 6.5 * o.s + o.oy;
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: Math.round(sx), y: Math.round(sy), button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: Math.round(sx), y: Math.round(sy), button: "left", clickCount: 1 });
    await sleep(350);
    const r = await evalJs(`(async () => {
      ${HELP}
      const S = UI.scene;
      const L = S.elements.find(e => e.kind === "light");
      const rows = [...document.querySelectorAll("#inspector .insp-row")];
      const srcRow = rows.find(r => { const l = r.querySelector("label"); return l && l.textContent === "Source"; });
      if (!srcRow) return JSON.stringify({ found: false, labels: rows.map(r => r.querySelector("label").textContent) });
      const sel = srcRow.querySelector("select");
      const opts = [...sel.options].map(op => op.textContent);
      const before = grab();
      const d2 = S.elements.find(e => e.defId === "distro-6" && e.x > 4);
      sel.value = d2.id;
      sel.dispatchEvent(new Event("change"));
      await sleep(500);
      const after = grab();
      return JSON.stringify({
        found: true, opts, nOpts: sel.options.length,
        srcIdAfter: L.srcId, diff: diffPix(before, after),
      });
    })()`);
    if (r.err) { ok("P3 eval", false, r.err); } else {
      const o = JSON.parse(r.val);
      ok("P3 row Source présente", o.found === true, (o.labels || []).join("|"));
      /* R12 (2026-12-26) : option « none » ajoutée (câbles masquables) →
         4 options : Auto, masqué, puis les sources. */
      ok("P3 options Auto + masqué + 2 sources", o.nOpts === 4
        && o.opts[0] === "Auto — la plus proche" && o.opts[1] === "— Sans câble (masqué) —",
        (o.opts || []).join(" / "));
      ok("P3 srcId posé via select", o.srcIdAfter === d2id, o.srcIdAfter);
      ok("P3 câble déplacé (diff)", o.diff > 40, o.diff + " px");
    }
    }
  }

  /* ══ P4 : faisceau estompé ══ */
  {
    const r = await evalJs(`(async () => {
      ${HELP}
      const S = UI.scene;
      S.elements = [];
      const L = DATA.makeElement("light", "de-sisti-f20-d", 1.2, 3.25);
      L.rot = 0; L.power = 100; L.on = true; L.pwrMode = "secteur";
      S.elements.push(L);
      S.settings.beams = true; S.settings.shadows = false; S.settings.grid = false;
      S.settings.angles = false; S.settings.labels = false; S.settings.heat = false;
      S.rot = 0; S.mirrorLine = "";
      UI.requestRender(); await sleep(500);
      const d = grab().data;
      const v = UI.view;
      const y0 = Math.round(3.25 * v.scale + v.oy);
      const lumAt = xm => {
        const px = Math.round((1.2 + xm) * v.scale + v.ox);
        let s = 0, n = 0;
        for (let dy = -3; dy <= 3; dy++) {
          const i = ((y0 + dy) * cv.width + px) * 4;
          s += (d[i] + d[i + 1] + d[i + 2]) / 3; n++;
        }
        return s / n;
      };
      const l05 = lumAt(0.5), l2 = lumAt(2), l4 = lumAt(4), l6 = lumAt(6), l7 = lumAt(7);
      return JSON.stringify({ l05: +l05.toFixed(1), l2: +l2.toFixed(1), l4: +l4.toFixed(1), l6: +l6.toFixed(1), l7: +l7.toFixed(1) });
    })()`);
    if (r.err) { ok("P4 eval", false, r.err); } else {
      const o = JSON.parse(r.val);
      /* R12 (2026-12-26) : profil recalé — a0 ∝ cd + mètres absolus (d0 8) :
         le pool remplit l'axe jusqu'à ~5,5 m (130,8 → 129,6) puis le cône
         descend (127,5 → 115,7 à 7 m). L'ancien seuil « 1,15× à 4 m » datait
         des arrêts relatifs pré-R12. Mesures dbg8/probe : ON 0,5→7 =
         130,8/130,6/127,5/123/115,7 ; OFF ≈ 28 partout. */
      ok("P4 0,5 m ≥ 1,08 × 7 m", o.l05 >= 1.08 * o.l7, o.l05 + " vs " + o.l7);
      ok("P4 décroissant 2→4→6→7", o.l2 > o.l4 && o.l4 > o.l6 && o.l6 > o.l7, [o.l2, o.l4, o.l6, o.l7].join(" > "));
      ok("P4 7 m encore < 0,5 m", o.l7 < o.l05, o.l7 + " < " + o.l05);
    }
  }

  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
  let pass = 0, fail = 0;
  for (const [name, p, detail] of R) {
    console.log((p ? "  OK  " : "  KO  ") + name + (detail ? "   [" + detail + "]" : ""));
    p ? pass++ : fail++;
  }
  console.log("\nR1 : " + pass + "/" + (pass + fail) + (fail ? "  — " + fail + " KO" : "  ✓"));
  process.exit(fail ? 1 : 0);
}

main().catch(e => { console.log("CRASH: " + e.message); process.exit(1); });