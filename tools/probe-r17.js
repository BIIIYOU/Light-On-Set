/* probe-r17.js — R17 : vestiaire (retrait des objets portés + habits).
   Vérifie, sur la page ouverte (Chrome headless CDP) :
   A. DATA — catalogues TOPS/BOTTOMS/GLASSES/BOT_COLORS ; CARRIED et
      carriedById disparus ; makeElement émet top/bottom/bottomColor et
      glasses string (pas de champ carried) ; Scene.sanitize migre
      glasses true → « classiques », retire carried, replace les styles
      invalides et bottomColor invalide.
   B. Inspecteur — clic sur le sujet au plan (PointerEvent synthétique
      sur #plan) : rows Haut/Bas/Lunettes présentes, « Objets portés »
      absente ; sections Visage/Haut/Bas ; selects 6/4/5 options ;
      couleur du bas = input color sur bottomColor.
   C. Maille — draw3d offscreen 500×800 (cx 250, floorY 740, scaleX =
      scaleY = 200, amb 0.5, ambC [1,1,1], gain 1, contribs []) : pixel
      torse teint par la couleur du haut (bleu #4a6d8c → b>r ; rouge
      #c03030 → r>b) ; pixel cuisse teint par bottomColor (#3a3f4a →
      sombre bleuté) ; manche : chemise (longue) → tissu au point bras,
      tee-shirt (courte) → peau ; short → cuisse couverte (Y 0,62), tibia peau.
      Projection : pxX = cx − X·s·scaleX ; pxY = floorY − (Y·s+yOff)·scaleY
      + Z·s·0,22·scaleX (P() de draw3d, R16).
   D. 2.5D — Mannequin.draw3d hors écran avec pants #c03030 : comptage
      de pixels rouge vif (r−b > 100 && r > 100) > 30 (jambes teintes).
   Port 9418, profil .chrome-r17probe. Usage : node tools/probe-r17.js */
"use strict";
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const PORT = 9418;
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const DIR = path.resolve(__dirname, "..");
const PROFILE = path.join(DIR, "tools", ".chrome-r17probe");

try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}
const URL = "file:///" + DIR.replace(/\\/g, "/") + "/index.html";

const sleep = ms => new Promise(r => setTimeout(r, ms));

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
    if (m.exceptionDetails) return "[exc] " + JSON.stringify(m.exceptionDetails).slice(0, 900);
    return m.result ? m.result.value : JSON.stringify(m).slice(0, 300);
  }

  await send("Runtime.enable");
  /* pas de clic pv3d : B clique sur #plan (visible en vue plan par défaut)
     et C/D rendent offscreen ; 4 s = chargement du GLB js/mesh/mannequin.glb */
  await sleep(4000);

  const out = await evalJs(`(() => {
    const R = { checks: [], dbg: {} };
    const ok = (id, cond, info) => R.checks.push({ id, pass: !!cond, info: info === undefined ? null : info });
    const subj = UI.scene.elements.find(e => e.kind === "subject");
    const pose0 = subj.pose, shirt0 = subj.shirt, skin0 = subj.skin,
          top0 = subj.top, bot0 = subj.bottom, bc0 = subj.bottomColor, gl0 = subj.glasses;

    /* ── A. DATA / makeElement / sanitize ── */
    ok("A1-catalogues", DATA.TOPS.length === 6 && DATA.BOTTOMS.length === 4 &&
      DATA.GLASSES.length === 5 && DATA.BOT_COLORS.length === 8 &&
      DATA.CARRIED === undefined && DATA.carriedById === undefined,
      { tops: DATA.TOPS.length, bots: DATA.BOTTOMS.length, gl: DATA.GLASSES.length,
        bc: DATA.BOT_COLORS.length, carried: typeof DATA.CARRIED });
    const ne = DATA.makeElement("subject", "sub-solo", 0, 0);
    ok("A2-makeElement", ne.top === "tee-shirt" && ne.bottom === "pantalon" &&
      ne.bottomColor === DATA.BOT_COLORS[0] && ne.glasses === "" &&
      typeof ne.glasses === "string" && !("carried" in ne),
      { top: ne.top, bottom: ne.bottom, bc: ne.bottomColor, gl: ne.glasses, carried: "carried" in ne });
    const sc = JSON.parse(JSON.stringify(UI.scene));
    const sb = sc.elements.find(e => e.kind === "subject");
    sb.glasses = true; sb.carried = ["mic-main", "violon"]; sb.top = "magique"; sb.bottom = 42;
    sb.bottomColor = "pas une couleur";
    Scene.sanitize(sc);
    ok("A3-sanitize-lunettes", sb.glasses === "classiques" && !("carried" in sb),
      { gl: sb.glasses, carried: "carried" in sb });
    ok("A4-sanitize-styles", sb.top === "tee-shirt" && sb.bottom === "pantalon",
      { top: sb.top, bottom: sb.bottom });
    ok("A5-sanitize-couleur", sb.bottomColor === DATA.BOT_COLORS[0], { bc: sb.bottomColor });

    /* ── B. Inspecteur (clic synthétique sur le sujet au plan) ── */
    const cvP = document.getElementById("plan");
    const rect = cvP.getBoundingClientRect();
    const v = UI.view;
    const sx = subj.x * v.scale + v.ox, sy = subj.y * v.scale + v.oy;
    cvP.dispatchEvent(new PointerEvent("pointerdown", {
      clientX: rect.left + sx, clientY: rect.top + sy,
      button: 0, buttons: 1, pointerType: "mouse", pointerId: 1,
      bubbles: true, cancelable: true,
    }));
    const box = document.getElementById("inspector");
    const rows = [...box.querySelectorAll(".insp-row")];
    const labOf = r => (r.querySelector("label") || {}).textContent || "";
    const labels = rows.map(labOf);
    const secs = [...box.querySelectorAll(".insp-sec-title")].map(d => d.textContent);
    const rowOf = t => rows.find(r => labOf(r) === t);
    R.dbg.B = { rect: [Math.round(rect.width), Math.round(rect.height)], sx: Math.round(sx), sy: Math.round(sy), html: box.innerHTML.slice(0, 160) };
    /* sec() crée des TITRES de section (B2) ; les rows du vestiaire sont
       Style ×2 + Couleur ×2 + Lunettes ; « Objets portés » (R16) absente */
    ok("B1-rows", labels.filter(l => l === "Style").length === 2 &&
      labels.indexOf("Lunettes") >= 0 && labels.indexOf("Objets portés") < 0,
      { n: labels.length, portees: labels.indexOf("Objets portés"), styles: labels.filter(l => l === "Style").length });
    ok("B2-sections", secs.indexOf("Visage") >= 0 && secs.indexOf("Haut") >= 0 && secs.indexOf("Bas") >= 0,
      { secs: secs.join("/") });
    const selGl = rowOf("Lunettes") && rowOf("Lunettes").querySelector("select");
    ok("B3-lunettes-select", !!selGl && selGl.options.length === 5 &&
      selGl.options[0].value === "" && selGl.options[0].textContent === "Aucune",
      selGl ? { n: selGl.options.length, v0: selGl.options[0].value } : null);
    const selTop = rowOf("Style") && rowOf("Style").querySelector("select");
    const selBot = rows.filter(r => labOf(r) === "Style")[1];
    const selBotS = selBot && selBot.querySelector("select");
    ok("B4-haut-select", !!selTop && selTop.options.length === 6 && selTop.value === (subj.top || "tee-shirt"),
      selTop ? { n: selTop.options.length, v: selTop.value } : null);
    ok("B5-bas-select", !!selBotS && selBotS.options.length === 4 && selBotS.value === (subj.bottom || "pantalon"),
      selBotS ? { n: selBotS.options.length, v: selBotS.value } : null);
    const cols = rows.filter(r => labOf(r) === "Couleur");
    const colBas = cols[1] && cols[1].querySelector("input[type=color]");
    ok("B6-couleur-bas", !!colBas && colBas.value === (subj.bottomColor || DATA.BOT_COLORS[0]),
      colBas ? { v: colBas.value } : { nCols: cols.length });

    /* ── C. Maille : couleurs vestiaire (draw3d offscreen) ── */
    const CW = 500, CH = 800, CXX = 250, FY = 740, SC = 200;
    const cv2 = document.createElement("canvas");
    cv2.width = CW; cv2.height = CH;
    const ctx2 = cv2.getContext("2d", { willReadFrequently: true });
    subj.pose = "debout";
    const sp = MeshMannequin.scalePose(subj, 0);
    const pxX = X2 => CXX - X2 * sp.s * SC;
    const pxY = (Y2, Z2) => FY - (Y2 * sp.s + sp.yOff) * SC + (Z2 || 0) * sp.s * SC * 0.22;
    const drawM = () => {
      ctx2.clearRect(0, 0, CW, CH);
      return MeshMannequin.draw3d({
        ctx: ctx2, cx: CXX, floorY: FY, scaleX: SC, scaleY: SC, ox: 0, oy: 0, k: 1,
        el: subj, scene: UI.scene, info: { contribs: [] }, dpr: 1, W: CW, H: CH,
        amb: 0.5, ambC: [1, 1, 1], gain: 1, seatH: 0,
      });
    };
    const pixAt = (x, y) => {
      const xi = Math.round(x), yi = Math.round(y);
      if (xi < 0 || yi < 0 || xi >= CW || yi >= CH) return null;
      const d2 = ctx2.getImageData(xi, yi, 1, 1).data;
      return { r: d2[0], g: d2[1], b: d2[2], a: d2[3] };
    };
    subj.skin = DATA.SKINS[0];
    const pChest = { x: pxX(0), y: pxY(1.30, 0.12) };
    /* cuisse à Y 0,62 : au-dessus de l'ourlet du short (fade 0,46→0,58
       croissant, couverture 1 à 0,62) ; pantalon : couvert */
    const pLeg = { x: pxX(0.10), y: pxY(0.62, 0.08) };
    const pShin = { x: pxX(0.10), y: pxY(0.30, 0.07) };
    const pArm = { x: pxX(0.50), y: pxY(1.471, -0.044) };
    const pFace = { x: pxX(0), y: pxY(1.736, 0.10) };
    R.dbg.pts = { chest: pChest, leg: pLeg, shin: pShin, arm: pArm, face: pFace, s: +sp.s.toFixed(4), yOff: +sp.yOff.toFixed(4) };

    /* état AVANT tout drawM du probe : key "" = l'app n'a jamais appelé
       setGarment ; key non vide = appelée au démarrage (plan drawTop) */
    R.dbg.preWarm = MeshMannequin._dbg ? MeshMannequin._dbg() : null;

    /* C1/C2 : haut bleu + pantalon gris-bleu foncé — état uploadé par
       l'app au démarrage (early-return) : doit déjà colorer (fix R17
       useProgram dans initGL — uniform3f du premier setGarment tenu) */
    subj.top = "tee-shirt"; subj.shirt = "#4a6d8c";
    subj.bottom = "pantalon"; subj.bottomColor = "#3a3f4a";
    let anch = drawM();
    let p = pixAt(pChest.x, pChest.y), pl = pixAt(pLeg.x, pLeg.y);
    R.dbg.C12 = { chest: p, leg: pl, face: pixAt(pFace.x, pFace.y), mesh: !!anch };
    ok("C1-torse-bleu", p && p.a > 8 && p.b - p.r > 8, p);
    /* tissu foncé : r < 90 et b ≥ r−10 (peau mesurée r ≈ 127, b−r ≈ −35) */
    ok("C2-cuisse-sombre", pl && pl.a > 8 && pl.r < 90 && pl.b - pl.r > -10, pl);
    R.dbg.postC1 = MeshMannequin._dbg ? MeshMannequin._dbg() : null;

    /* C3 : haut rouge → torse r>b */
    subj.shirt = "#c03030";
    drawM();
    p = pixAt(pChest.x, pChest.y);
    R.dbg.C3 = p;
    ok("C3-torse-rouge", p && p.a > 8 && p.r - p.b > 25, p);

    /* C4/C5 : manches — chemise (longue) tissu au point bras ; tee-shirt peau */
    subj.shirt = "#4a6d8c"; subj.top = "chemise";
    drawM();
    let pa = pixAt(pArm.x, pArm.y);
    R.dbg.C4 = pa;
    ok("C4-manche-longue", pa && pa.a > 8 && pa.b - pa.r > 8, pa);
    subj.top = "tee-shirt";
    drawM();
    pa = pixAt(pArm.x, pArm.y);
    R.dbg.C5 = pa;
    ok("C5-manche-courte", pa && pa.a > 8 && pa.r - pa.b > 8, pa);

    /* C6/C7 : short → cuisse couverte (sombre à 0,62), tibia peau (0,30) */
    subj.bottom = "short";
    drawM();
    const pk = pixAt(pLeg.x, pLeg.y), ps = pixAt(pShin.x, pShin.y);
    R.dbg.C67 = { knee: pk, shin: ps };
    ok("C6-short-cuisse", pk && pk.a > 8 && pk.r < 90 && pk.b - pk.r > -10, pk);
    ok("C7-short-tibia", ps && ps.a > 8 && ps.r - ps.b > 8, ps);

    /* ── D. 2.5D : Mannequin.draw3d avec pants rouge ── */
    subj.top = top0; subj.shirt = "#4a6d8c"; subj.bottom = "pantalon"; subj.bottomColor = "#3a3f4a";
    const gD = Mannequin.dims(subj, Light.headHeightOf(subj), 0);
    ctx2.clearRect(0, 0, CW, CH);
    Mannequin.draw3d(ctx2, {
      cx: CXX, floorY: FY, scaleX: SC, scaleY: SC, g: gD, amb: 0.5,
      shadeFn: (h) => h, man3: false, skin: DATA.SKINS[0], shirt: "#4a6d8c", pants: "#c03030",
    });
    const dD = ctx2.getImageData(0, 0, CW, CH).data;
    let nRed = 0;
    for (let i = 0; i < dD.length; i += 4) {
      if (dD[i + 3] > 8 && dD[i] - dD[i + 2] > 100 && dD[i] > 100) nRed++;
    }
    R.dbg.D = { nRed: nRed };
    ok("D1-pants-2d5", nRed > 30, { nRed: nRed });

    /* restauration */
    subj.pose = pose0; subj.shirt = shirt0; subj.skin = skin0;
    subj.top = top0; subj.bottom = bot0; subj.bottomColor = bc0; subj.glasses = gl0;
    return JSON.stringify(R);
  })()`);

  /* texture baseColor du GLB (WEBP) : carte 16×16 de hex RGB moyennes —
     le patch vert vu à la hanche gauche du sujet en vue 3D vient-il de la
     texture (tuilée 16× par le KHR_texture_transform UV_S ≈ 16) ? */
  const tex = await evalJs(`(async () => {
    const buf = await (await fetch("js/mesh/mannequin.glb")).arrayBuffer();
    const u8 = new Uint8Array(buf);
    const dv = new DataView(buf);
    let json = null, bin = null, off = 12;
    while (off + 8 <= buf.byteLength) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
      if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(u8.subarray(off + 8, off + 8 + len)));
      if (type === 0x004E4942) bin = { off: off + 8, len };
      off += 8 + len;
    }
    const img = json.images[0];
    const bv = json.bufferViews[img.bufferView];
    const o = bin.off + (bv.byteOffset || 0);
    const blob = new Blob([u8.slice(o, o + bv.byteLength)], { type: img.mimeType || "image/webp" });
    const bmp = await createImageBitmap(blob);
    const N = 192;
    const c = document.createElement("canvas"); c.width = N; c.height = N;
    const x2 = c.getContext("2d"); x2.drawImage(bmp, 0, 0, N, N);
    const d = x2.getImageData(0, 0, N, N).data;
    const G = 16, rows = [];
    for (let gy = 0; gy < G; gy++) {
      let line = "";
      for (let gx = 0; gx < G; gx++) {
        let sr = 0, sg = 0, sb = 0, n = 0;
        const y0 = Math.floor(gy * N / G), y1 = Math.floor((gy + 1) * N / G);
        const x0 = Math.floor(gx * N / G), x1 = Math.floor((gx + 1) * N / G);
        for (let y = y0; y < y1; y++) for (let xx = x0; xx < x1; xx++) {
          const i = (y * N + xx) * 4; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; n++;
        }
        line += [sr / n, sg / n, sb / n].map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
      }
      rows.push(line);
    }
    return JSON.stringify({ w: bmp.width, h: bmp.height, mime: img.mimeType, rows });
  })()`);
  if (typeof tex === "string" && tex.charAt(0) === "{") {
    const t = JSON.parse(tex);
    console.log("tex :", t.w + "×" + t.h, t.mime);
    t.rows.forEach(r => console.log("  " + r));
  } else console.log("tex :", String(tex).slice(0, 200));

  /* capture 3D : vue pv3d après restauration des champs subj →
     tools/_r17-shot.png (contrôle visuel vestiaire + texture atlas) */
  await evalJs(`document.getElementById("pv3d").click(); 1`);
  await sleep(1400);
  const shot = await send("Page.captureScreenshot", { format: "png" });
  if (shot.result && shot.result.data) {
    fs.writeFileSync(path.join(DIR, "tools", "_r17-shot.png"), Buffer.from(shot.result.data, "base64"));
    console.log("shot : tools/_r17-shot.png");
  }

  ws.close();
  ch.kill();
  try { fs.rmSync(PROFILE, { recursive: true, force: true }); } catch (e) {}

  if (typeof out !== "string" || out.startsWith("[exc]")) {
    console.log("RAW:", String(out).slice(0, 1400));
    process.exit(1);
  }
  const o = JSON.parse(out);
  console.log("dbg:", JSON.stringify(o.dbg));
  let nchk = 0;
  const bad = [];
  for (const c of o.checks) {
    nchk++;
    console.log((c.pass ? "  ✓ " : "  ✗ ") + c.id + (c.info !== null ? "  " + JSON.stringify(c.info) : ""));
    if (!c.pass) bad.push(c.id);
  }
  console.log("\nSONDES R17 : " + (nchk - bad.length) + "/" + nchk
    + (bad.length ? "  — KO : " + bad.join(", ") : "  ✓"));
  process.exit(bad.length ? 1 : 0);
}
main().catch((e) => { console.log("[r17] fatal :", e.message); process.exit(1); });