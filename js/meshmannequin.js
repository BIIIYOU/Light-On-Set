/* ═══════════════════════════════════════════════════════════
   Light on set — meshmannequin.js : LE VRAI MODÈLE 3D DU SUJET
   R14 (2026-12-27) — « Tan T-Pose Mannequin » (Meshy, CC0) intégré en
   maille dans les trois vues : plan (top orthographique), vue 3D
   (oblique), visualisateur (portrait perspective).

   Source : js/mesh/mannequin.glb — GLB gltfpack 0.25
   (KHR_mesh_quantization, EXT_texture_webp, KHR_texture_transform),
   83 359 sommets, 138 836 triangles, 4 textures WEBP 2048².
   Déchiffré du conteneur Meshy (.meshy, magic « MESHY.AI ») hors
   navigateur par tools/_r14-decrypt.js : rejeu du loader-worker
   (mesh_loader.wasm) + signature FNV « Meshy_Crypto_Key » reproduite.

   Chargement : parse GLB → déquantification (nœud scale/translation)
   → pieds à Y=0 → buffers Float32 ; pose assise précalculée
   (cuisse rotX −90° autour de la hanche, tibia rotX +90° autour du
   genou repositionné, blend lissé ±0,06 m).

   Rendu WebGL : éclairage par fragment reprenant Light.intensityAt
   (cône gaussien exp(−ln2·s²) + carré inverse Φ·cone/(Ω·d²), phi
   normalisé EXPO_REF, soleil = phi négatif) + ambiance + Reinhard.
   Texture couleur avec KHR_texture_transform. Lumière ≤ 24, triées
   par contribution (info.contribs).

   Échelle : s = Light.headHeightOf(subj) / 1,736 — la ligne des yeux
   du maillage tombe sur l'ancre headY de l'application (la stature
   dérive de ~4 %, sans impact visuel). uModel porte s (w = s·X,
   s·Y+yOff, s·Z) ; les vp mappent le MONDE post-model — R14 bis :
   s retiré des vp de drawTop/draw3d (il était déjà dans uModel,
   sinon s² : corps 10,5 % petit, tête ~21 px sous l'ancre).

   Fallback : ready() === false → render.js conserve Mannequin.drawTop
   / draw3d (R13d) tant que le GLB n'est pas chargé.
   ═══════════════════════════════════════════════════════════ */
"use strict";

const MeshMannequin = (() => {

  /* ── Repères anatomiques du maillage (mètres, pieds à Y=0,
       mesurés sur le décodage — tools/_r14-mesh.js) ── */
  const M = {
    H: 1.8465,        // pieds → sommet du crâne
    eyeY: 1.736,      // ligne des yeux estimée (tête lisse, sans traits)
    headTop: 1.8465,
    chinY: 1.575,     // menton
    neckY: 1.59,      // base du cou
    shoulderY: 1.47,  // ligne d'épaule (tranchée des bras)
    deltY0: 1.40,     // bas deltoïdes
    deltY1: 1.545,    // haut deltoïdes
    chestY: 1.30,
    waistY: 1.15,
    hipY: 0.88,       // hanche (pivot de la pose assise)
    kneeY: 0.52,      // genou (pivot de la pose assise)
    shX: 0.175,       // pivot épaule (R15 mesuré : deltoïde x 0.15-0.20)
    elbowX: 0.42,     // coude (R15 mesuré : rétrécissement section)
    wristX: 0.72,     // poignet (R15 mesuré)
    wristY: 1.471,    // poignet y (R16 mesuré tools/_r16-wrist.js : bras horizontal)
    wristZ: -0.044,   // poignet z (R16 mesuré : bras légèrement arrière)
    spanX: 0.950,     // demi-envergure (T-pose)
    waistRX: 0.1225,  // demi-largeur taille (profil w 0,245 pleine largeur)
    headRx: 0.089,    // demi-largeur du crâne
    headRz: 0.114,    // demi-profondeur du crâne
    bodyRz: 0.166,    // demi-profondeur corps (pieds compris)
  };

  const MAXL = 24;          // lumières simultanées (uniforms)
  /* KHR_texture_transform du GLB : uv' = uv·scale + offset */
  const UV_S = [15.952343, 16.0030041];
  const UV_O = [0.0000785383818, 0.0000178813934];

  /* ── État ── */
  let gl = null, cv = null, prog = null;
  let loc = {};                       // emplacements attrib/uniform
  let uvB = null, idxB = null, idxN = 0;
  let poseBuf = {};                   // "debout"/"assis" → {pos, nrm}
  let curPose = "";
  let bounds = {};                    // pose → {x0,x1,y0,y1,z0,z1} mètres
  let texCol = null;
  let loaded = false, loading = null, loadErr = null;
  let restPos = null;               /* R17 : positions au repos (debout) — masque vestiaire */
  let garB = null, garArr = null;   /* R17 : buffer + tableau du masque aGar (2 floats/sommet) */
  let lastTC = null, lastBC = null; /* R17 : dernières couleurs vestiaire posées (diagnostic) */
  let garKey = "";                  /* R17 : clé du dernier masque uploadé */

  /* ═══════════════ DÉCODAGE GLB ═══════════════ */

  function parseGLB(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546c67) throw Error("magic glTF absent");
    const total = dv.getUint32(8, true);
    let json = null, bin = null;
    let off = 12;
    while (off + 8 <= total) {
      const cl = dv.getUint32(off, true);
      const ct = dv.getUint32(off + 4, true);
      if (ct === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(buf.slice(off + 8, off + 8 + cl)));
      else if (ct === 0x004e4942) bin = { off: off + 8, len: cl };
      off += 8 + cl;
    }
    if (!json || !bin) throw Error("chunks JSON/BIN introuvables");
    return { json, bin, u8: new Uint8Array(buf) };
  }

  /* Décode un accessor (stride entrelacé, normalisation) → Float32Array */
  function decodeAcc(json, bin, u8, acc) {
    const bv = json.bufferViews[acc.bufferView];
    const base = (bv.byteOffset || 0) + bin.off;
    const st = bv.byteStride || 0;
    const n = acc.count;
    const comp = acc.componentType;
    const nc = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
    const size = comp === 5126 || comp === 5125 ? 4 : comp === 5120 || comp === 5121 ? 1 : 2;
    const out = new Float32Array(n * nc);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    for (let v = 0; v < n; v++) {
      for (let c = 0; c < nc; c++) {
        const o = base + v * (st || nc * size) + c * size;
        let val;
        if (comp === 5126) val = dv.getFloat32(o, true);
        else if (comp === 5123) val = dv.getUint16(o, true);
        else if (comp === 5125) val = dv.getUint32(o, true);
        else if (comp === 5122) val = dv.getInt16(o, true);
        else if (comp === 5120) val = dv.getInt8(o, true);
        else val = dv.getUint8(o, true);
        out[v * nc + c] = acc.normalized ? val / (size === 1 ? 127 : 65504) : val;
      }
    }
    return out;
  }

  /* ═══════════════ POSE ASSISE ═══════════════
     Cuisse : rotX −90° autour du pivot hanche (0, hipY, 0) — la cuisse
     passe de verticale à horizontale (avant +Z). Tibia : rotX +90°
     autour du genou repositionné (0, hipY, hipY−kneeY) après rotation
     de la cuisse — le tibia repasse vertical. Blend lisse ±0,06 m ;
     normales tournées comme les positions. */
  function bendSeated(pos, nrm) {
    const P = pos.slice(), N = nrm.slice();
    const hipY = M.hipY, kneeOff = M.kneeY - hipY; // < 0
    const bl = 0.06;
    const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
    const rotYZ = (y, z, th) => {
      const c = Math.cos(th), s = Math.sin(th);
      return [y * c - z * s, y * s + z * c];
    };
    // genou après rotation hanche pleine : (0, hipY, hipY−kneeY) = (0, 0,88, 0,36)
    const kr = rotYZ(kneeOff, 0, -Math.PI / 2);
    const kneeY2 = hipY + kr[0], kneeZ2 = kr[1];
    for (let v = 0; v < pos.length; v += 3) {
      const y = pos[v + 1];
      const wt = sm((hipY + bl - y) / (2 * bl));     // hanche
      const ws = sm((M.kneeY + bl - y) / (2 * bl));  // genou
      if (wt <= 0) continue;
      // rotation 1 : autour hanche (repère relatif hanche)
      let r = rotYZ(y - hipY, pos[v + 2], -Math.PI / 2 * wt);
      let Y = hipY + r[0], Z = r[1];
      let ny = nrm[v + 1], nz = nrm[v + 2];
      if (wt > 0) { const c1 = Math.cos(-Math.PI / 2 * wt), s1 = Math.sin(-Math.PI / 2 * wt); const t = ny * c1 - nz * s1; nz = ny * s1 + nz * c1; ny = t; }
      // rotation 2 : tibia autour du genou (position pleine)
      if (ws > 0) {
        const c2 = Math.cos(Math.PI / 2 * ws), s2 = Math.sin(Math.PI / 2 * ws);
        const dy = Y - kneeY2, dz = Z - kneeZ2;
        Y = kneeY2 + dy * c2 - dz * s2;
        Z = kneeZ2 + dy * s2 + dz * c2;
        const t2 = ny * c2 - nz * s2; nz = ny * s2 + nz * c2; ny = t2;
      }
      P[v] = pos[v]; P[v + 1] = Y; P[v + 2] = Z;
      N[v] = nrm[v]; N[v + 1] = ny; N[v + 2] = nz;
    }
    return { pos: P, nrm: N };
  }

  /* ═══════════════ R15 — POSES (déformations sur positions décodées) ═══════════════
     Repères mesurés (tools/_r15-regions.js → _r15-regions-out.txt) :
       bras — deltoïde x 0.15-0.20 (y 1.30-1.55), coude ≈ 0.42, poignet
       ≈ 0.72, pointes doigts ±0.95 ; ligne d'épaule y 1.40-1.54 ; bras
       centré z ≈ −0.04. Tête — yeux 1.736, menton 1.575, sommet 1.847,
       avant crâne z +0.110 (yeux), front z max 0.114. Corps allongé :
       dos z −0.166, poitrine z +0.163, tête z ±0.116, pieds z −0.111..0.164. */
  const sm = t => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };

  /* rotation plane autour du pivot (px, py), angle th (rad) */
  function rotZP(x, y, px, py, th) {
    const c = Math.cos(th), s = Math.sin(th);
    const dx = x - px, dy = y - py;
    return [px + dx * c - dy * s, py + dx * s + dy * c];
  }

  /* Rodrigues : rotation autour de l'axe UNITAIRE (ax,ay,az) passant par
     (px,py,pz), angle th (rad) — v' = v·c + (a×v)·s + a(a·v)(1−c) */
  function rotAxisP(x, y, z, ax, ay, az, px, py, pz, th) {
    const c = Math.cos(th), s = Math.sin(th);
    const dx = x - px, dy = y - py, dz = z - pz;
    const dot = dx * ax + dy * ay + dz * az;
    const cx = ay * dz - az * dy, cy = az * dx - ax * dz, cz = ax * dy - ay * dx;
    return [
      px + dx * c + cx * s + ax * dot * (1 - c),
      py + dy * c + cy * s + ay * dot * (1 - c),
      pz + dz * c + cz * s + az * dot * (1 - c),
    ];
  }

  /* ═══════════════ BRAS LE LONG DU CORPS (brasBas) ═══════════════
     Chaque bras tourné autour du pivot d'épaule (±shX, shoulderY), axe Z :
     −85°·wt (droit) / +85°·wt (gauche) — le bras pend le long du corps.
     Double gate : |x| 0.135→0.205 (aisselle→deltoïde) ET y 1.34→1.46
     (le flanc du torse sous le bras reste fixe — sans le gate y, les
     sommets du grand dorsal à |x| 0.15, y 1.35 tournaient de 3-4 cm
     et creusaient le torse). */
  function bendArms(pos, nrm, thDeg) {
    const P = pos.slice(), N = nrm.slice();
    const th = (thDeg == null ? 85 : thDeg) * Math.PI / 180;
    const shX = M.shX, shY = M.shoulderY;
    for (let v = 0; v < pos.length; v += 3) {
      const x = pos[v], y = pos[v + 1];
      const ax = Math.abs(x);
      if (ax < 0.135 || y < 1.34) continue;
      const wt = sm((ax - 0.135) / 0.07) * sm((y - 1.34) / 0.12);
      if (wt <= 0) continue;
      const s = x > 0 ? 1 : -1;
      const thv = -s * th * wt;
      const r = rotZP(x, y, s * shX, shY, thv);
      P[v] = r[0]; P[v + 1] = r[1]; P[v + 2] = pos[v + 2];
      const c = Math.cos(thv), sn = Math.sin(thv);
      const nx = nrm[v], ny = nrm[v + 1];
      N[v] = nx * c - ny * sn; N[v + 1] = nx * sn + ny * c; N[v + 2] = nrm[v + 2];
    }
    return { pos: P, nrm: N };
  }

  /* ═══════════════ BRAS CROISÉS (brasCroises) ═══════════════
     Deux étapes par bras :
       1. humerus : rotZ −s·70° autour du pivot d'épaule (bras pend,
          légèrement écarté) — elbow2 = épaule + rotZ(−s·70°)·(s·0.245, 0.005).
       2. avant-bras : rotation de Rodrigues autour du pivot elbow2, axe
          calculé d1×d2 avec d1 = direction avant-bras après étape 1
          (cos70°, −sin70°, 0) et d2 = direction cible traverse poitrine
          (−0.858, 0.101, 0.505) → angle 112,9° ; axe droit
          (−0.5145, −0.1872, −0.8368), gauche mirrored en x... en y,z.
     Sélection : étape 1 sur |x| > 0.135 (gate y comme bendArms) ; étape 2
     sur |x| > 0.38 (avant-bras + main ; les sommets |x| > 0.38 ont déjà
     wt1 = 1, pas de mélange d'étapes). Mains en croisure : jointes devant
     le sternum (x ≈ 0, y ≈ 1.27, z ≈ 0.11-0.14). */
  function bendArmsCrossed(pos, nrm) {
    const P = pos.slice(), N = nrm.slice();
    const shX = M.shX, shY = M.shoulderY;
    const th1 = 70 * Math.PI / 180;
    const th2 = 112.9 * Math.PI / 180;
    for (let v = 0; v < pos.length; v += 3) {
      const x0 = pos[v], y0 = pos[v + 1], z0 = pos[v + 2];
      const ax = Math.abs(x0);
      if (ax < 0.135 || y0 < 1.34) continue;
      const s = x0 > 0 ? 1 : -1;
      // étape 1 — humerus
      const wt1 = sm((ax - 0.135) / 0.07) * sm((y0 - 1.34) / 0.12);
      const thv = -s * th1 * wt1;
      let r = rotZP(x0, y0, s * shX, shY, thv);
      let x = r[0], y = r[1], z = z0;
      let nx = nrm[v], ny = nrm[v + 1], nz = nrm[v + 2];
      { const c = Math.cos(thv), sn = Math.sin(thv);
        const tx = nx * c - ny * sn; ny = nx * sn + ny * c; nx = tx; }
      // étape 2 — avant-bras autour du coude repositionné
      const wt2 = sm((ax - 0.38) / 0.08);
      if (wt2 > 0) {
        // pivot coude après étape 1 pleine
        const e = rotZP(s * (M.elbowX), 1.475, s * shX, shY, -s * th1);
        // axe (d1×d2 normalisé) : droit (−0.5145, −0.1872, −0.8368),
        // gauche (−0.5145, +0.1872, +0.8368)
        const axv = -0.5145, ayv = -s * 0.1872, azv = -s * 0.8368;
        const r2 = rotAxisP(x, y, z, axv, ayv, azv, e[0], e[1], -0.04, th2 * wt2);
        x = r2[0]; y = r2[1]; z = r2[2];
        const c2 = Math.cos(th2 * wt2), s2 = Math.sin(th2 * wt2);
        const dot = nx * axv + ny * ayv + nz * azv;
        // Rodrigues sur la normale (pivot nul) : n' = n·c + (a×n)·s + a(a·n)(1−c)
        const nx2 = axv * dot, ny2 = ayv * dot, nz2 = azv * dot;
        const crx = ayv * nz - azv * ny, cry = azv * nx - axv * nz, crz = axv * ny - ayv * nx;
        nx = nx * c2 + crx * s2 + nx2 * (1 - c2);
        ny = ny * c2 + cry * s2 + ny2 * (1 - c2);
        nz = nz * c2 + crz * s2 + nz2 * (1 - c2);
      }
      P[v] = x; P[v + 1] = y; P[v + 2] = z;
      N[v] = nx; N[v + 1] = ny; N[v + 2] = nz;
    }
    return { pos: P, nrm: N };
  }

  /* ═══════════════ ALLONGÉ SUR LE DOS (allonge) ═══════════════
     rotX −90° RIGIDE autour de l'axe X au sol : la tête part vers −Z,
     le visage vers +Y (decubitus dorsal), les pieds vers +Z. Puis :
       - translation y += 0.166 (le dos, antigoche z −0.166, touche y = 0) ;
       - translation z += 1.605 (la tête, z −1.847, revient à −0.242 :
         0.242 m devant le bord du plateau — l'envers de la pose assise,
         la tête dépasse du plateau comme les pieds en debout).
     Pas de blend : rotation entière (corps rigide — un blend y aurait
     laissé les pieds verticaux décollés des jambes, mesuré z1 1.426
     au lieu de 1.605 dans tools/_r15-poses.js).
     rotX(−90°) : y' = z, z' = −y ; normales tournées comme les positions. */
  function bendLying(pos, nrm) {
    const P = pos.slice(), N = nrm.slice();
    const c = 0, s = -1;   // cos(−π/2), sin(−π/2)
    for (let v = 0; v < pos.length; v += 3) {
      const y = pos[v + 1], z = pos[v + 2];
      P[v] = pos[v];
      P[v + 1] = y * c - z * s + 0.166;   // = z + 0.166
      P[v + 2] = y * s + z * c + 1.605;   // = −y + 1.605
      N[v] = nrm[v];
      N[v + 1] = nrm[v + 1] * c - nrm[v + 2] * s;
      N[v + 2] = nrm[v + 1] * s + nrm[v + 2] * c;
    }
    return { pos: P, nrm: N };
  }

  /* ═══════════════ TEXTURE VISAGE — mode « peau » (R19) ═══════════════
     Les traits du visage (sourcils, yeux, nez, bouche, barbe) sont peints
     dans une texture 1024² en coords LOCALES du maillage :
       fuv.x = (x + headRx) / (2·headRx)      fuv.y = (topY − y) / span
     Le fragment shader les mêle à l'albédo (mix) : ils reçoivent donc
     l'éclairage de la scène comme la peau — plus d'autocollant vectoriel
     posé par-dessus la forme de base. vNZ (normale locale z) efface les
     traits passé le profil. Yeux à FACE_EYE_X = 0,30 × span/1,975 — la
     même abscisse que les traits 2.5D (hx ±0,30), pour que catchlights
     et orbites tombent dessus. Peints SOFT (le shader ajoute la
     définition) : dégradés, alpha modéré, sans contour dur.            */
  const FACE_N = 1024;
  const FACE_EYE_X = 0.0413;
  let faceCv = null, faceTex = null, faceKey = "", faceOn = false;
  let faceBoxA = [0, 0, M.headRx, 0.135];

  function faceFrame(AP) {
    const topY = AP.topY, chinY = AP.topY - AP.span;
    return {
      topY, chinY,
      u: x => (x + M.headRx) / (2 * M.headRx),
      v: y => (topY - y) / (topY - chinY),
    };
  }

  function paintFace(el, AP) {
    if (!faceCv) { faceCv = document.createElement("canvas"); faceCv.width = FACE_N; faceCv.height = FACE_N; }
    const ctx = faceCv.getContext("2d");
    ctx.clearRect(0, 0, FACE_N, FACE_N);
    const F = faceFrame(AP);
    const SX = FACE_N / (2 * M.headRx);          /* px par mètre (x) */
    const SY = FACE_N / AP.span;                 /* px par mètre (y) */
    const X = x => F.u(x) * FACE_N;
    const Y = y => F.v(y) * FACE_N;
    const fem = el.sex === "femme";
    const hc = (el.hairColor && /^#[0-9a-f]{6}$/i.test(el.hairColor)) ? el.hairColor : "#2c2620";
    const hn = parseInt(hc.slice(1), 16);
    const hR = (hn >> 16) & 255, hG = (hn >> 8) & 255, hB = hn & 255;
    const eyeY = AP.eye, eX = FACE_EYE_X, chinY = F.chinY;
    ctx.lineCap = "round";

    /* — Sourcils : arcs doux teints cheveux (assombris) — */
    for (const sx of [-1, 1]) {
      const bx = X(sx * eX), by = Y(eyeY + 0.036);
      const bw = 0.021 * SX * (fem ? 0.9 : 1);
      ctx.strokeStyle = "rgba(" + Math.round(hR * 0.62) + "," + Math.round(hG * 0.62)
        + "," + Math.round(hB * 0.62) + "," + (fem ? 0.70 : 0.88) + ")";
      ctx.lineWidth = 0.0075 * SY * (fem ? 0.85 : 1.1);
      ctx.beginPath();
      ctx.moveTo(bx - bw, by + 0.004 * SY);
      ctx.quadraticCurveTo(bx, by - 0.006 * SY, bx + bw, by + 0.002 * SY);
      ctx.stroke();
    }

    /* — Yeux : amande (sclère douce, iris, pupille, paupière, cil) — */
    for (const sx of [-1, 1]) {
      const ex = X(sx * eX), ey = Y(eyeY);
      const rw = 0.0185 * SX, rh = 0.0090 * SY;
      ctx.beginPath();
      ctx.moveTo(ex - rw, ey);
      ctx.quadraticCurveTo(ex, ey - rh * 1.75, ex + rw, ey);
      ctx.quadraticCurveTo(ex, ey + rh * 1.45, ex - rw, ey);
      ctx.closePath();
      ctx.fillStyle = "rgba(224,220,214,0.92)";
      ctx.fill();
      ctx.fillStyle = "rgba(74,53,36,0.95)";
      ctx.beginPath(); ctx.arc(ex, ey + rh * 0.06, rh * 0.80, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(18,14,11,0.96)";
      ctx.beginPath(); ctx.arc(ex, ey + rh * 0.06, rh * 0.37, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(30,22,18,0.85)";
      ctx.lineWidth = 0.0032 * SY;
      ctx.beginPath();
      ctx.moveTo(ex - rw, ey);
      ctx.quadraticCurveTo(ex, ey - rh * 1.75, ex + rw, ey);
      ctx.stroke();
      if (fem) {
        ctx.beginPath();
        ctx.moveTo(ex + sx * rw * 0.92, ey - rh * 0.25);
        ctx.lineTo(ex + sx * rw * 1.28, ey - rh * 1.15);
        ctx.stroke();
      }
    }

    /* — Nez : pont ombré doux + narines + ailes — */
    const nzTop = Y(eyeY + 0.008), nzTip = Y(eyeY - 0.048);
    const gN = ctx.createLinearGradient(0, nzTop, 0, nzTip);
    gN.addColorStop(0, "rgba(64,42,32,0)");
    gN.addColorStop(1, "rgba(64,42,32,0.17)");
    ctx.fillStyle = gN;
    ctx.beginPath();
    ctx.ellipse(X(0), (nzTop + nzTip) / 2, 0.0115 * SX, (nzTip - nzTop) / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(30,20,16,0.72)";
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(X(sx * 0.011), Y(eyeY - 0.045), 0.0044 * SX, 0.0027 * SY, sx * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(30,20,16,0.28)";
    ctx.lineWidth = 0.0026 * SY;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(X(sx * 0.016), Y(eyeY - 0.041), 0.008 * SX,
        sx > 0 ? -0.6 : Math.PI - 1.4, sx > 0 ? 1.4 : Math.PI + 0.6);
      ctx.stroke();
    }

    /* — Bouche : R20 (2026-12-28) — lèvres anatomiques : arc de Cupidon
       (deux bosses + creux central), lèvre inférieure pleine avec reflet,
       coins ombrés, ombre douce sous la lèvre. Teintes mêlées à la peau du
       sujet (les lèvres tiennent compte de la carnation) et flou léger :
       le trait ne se « pose » plus sur la maille. mY inchangé (eyeY −
       0,099 — ancre R15). — */
    const mY = eyeY - 0.099;
    const mW = 0.0268 * SX, mx = X(0), my = Y(mY);
    const skN = parseInt((el.skin && /^#[0-9a-f]{6}$/i.test(el.skin) ? el.skin : "#c9977a").slice(1), 16);
    const skR = (skN >> 16) & 255, skG = (skN >> 8) & 255, skB = skN & 255;
    /* lèvre = rose mêlé à la peau (t = part de rose, a = alpha) */
    const lipMix = (r0, g0, b0, t, a) => "rgba(" + Math.round(r0 * t + skR * (1 - t)) + ","
      + Math.round(g0 * t + skG * (1 - t)) + "," + Math.round(b0 * t + skB * (1 - t)) + "," + a + ")";
    ctx.save();
    ctx.filter = "blur(3px)";
    /* ombre douce sous la lèvre inférieure */
    ctx.fillStyle = lipMix(74, 42, 34, 0.5, 0.16);
    ctx.beginPath();
    ctx.ellipse(mx, my + 0.0178 * SY, mW * 0.66, 0.0042 * SY, 0, 0, Math.PI * 2);
    ctx.fill();
    /* Lèvre supérieure — arc de Cupidon */
    ctx.fillStyle = lipMix(150, 82, 72, 0.62, 0.82);
    ctx.beginPath();
    ctx.moveTo(mx - mW, my);
    ctx.bezierCurveTo(mx - mW * 0.70, my - 0.0030 * SY, mx - mW * 0.45, my - 0.0062 * SY, mx - mW * 0.28, my - 0.0056 * SY);
    ctx.bezierCurveTo(mx - mW * 0.16, my - 0.0052 * SY, mx - mW * 0.10, my - 0.0030 * SY, mx, my - 0.0036 * SY);
    ctx.bezierCurveTo(mx + mW * 0.10, my - 0.0030 * SY, mx + mW * 0.16, my - 0.0052 * SY, mx + mW * 0.28, my - 0.0056 * SY);
    ctx.bezierCurveTo(mx + mW * 0.45, my - 0.0062 * SY, mx + mW * 0.70, my - 0.0030 * SY, mx + mW, my);
    ctx.quadraticCurveTo(mx, my + 0.0028 * SY, mx - mW, my);
    ctx.closePath();
    ctx.fill();
    /* Lèvre inférieure — plus pleine, légèrement plus claire */
    ctx.fillStyle = lipMix(170, 102, 88, 0.55, 0.82);
    ctx.beginPath();
    ctx.moveTo(mx - mW, my);
    ctx.bezierCurveTo(mx - mW * 0.55, my + 0.0095 * SY, mx - mW * 0.30, my + 0.0138 * SY, mx, my + 0.0132 * SY);
    ctx.bezierCurveTo(mx + mW * 0.30, my + 0.0138 * SY, mx + mW * 0.55, my + 0.0095 * SY, mx + mW, my);
    ctx.quadraticCurveTo(mx, my + 0.0028 * SY, mx - mW, my);
    ctx.closePath();
    ctx.fill();
    /* Ligne de la bouche */
    ctx.strokeStyle = lipMix(46, 26, 22, 0.55, 0.55);
    ctx.lineWidth = 0.0024 * SY;
    ctx.beginPath();
    ctx.moveTo(mx - mW, my);
    ctx.quadraticCurveTo(mx, my + 0.0028 * SY, mx + mW, my);
    ctx.stroke();
    /* Reflet de la lèvre inférieure */
    ctx.fillStyle = "rgba(255,236,226,0.16)";
    ctx.beginPath();
    ctx.ellipse(mx + mW * 0.16, my + 0.0068 * SY, mW * 0.34, 0.0022 * SY, -0.12, 0, Math.PI * 2);
    ctx.fill();
    /* Coins */
    ctx.fillStyle = lipMix(52, 28, 24, 0.5, 0.30);
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(mx + sx * mW * 0.96, my + 0.0008 * SY, 0.0026 * SY, 0.0016 * SY, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    /* — Barbe : mâchoire (duvet / courte / fournie) + moustache — */
    const beard = el.beard || "none";
    if (beard !== "none") {
      const bA = beard === "stubble" ? 0.20 : beard === "courte" ? 0.50 : 0.92;
      const bC = "rgba(" + Math.round(hR * 0.92) + "," + Math.round(hG * 0.92) + "," + Math.round(hB * 0.92) + ",";
      if (beard !== "moustache") {
        ctx.fillStyle = bC + bA + ")";
        ctx.beginPath();
        ctx.moveTo(X(-0.062), Y(eyeY - 0.018));
        ctx.bezierCurveTo(X(-0.058), Y(eyeY - 0.09), X(-0.036), Y(chinY + 0.014), X(0), Y(chinY + 0.007));
        ctx.bezierCurveTo(X(0.036), Y(chinY + 0.014), X(0.058), Y(eyeY - 0.09), X(0.062), Y(eyeY - 0.018));
        ctx.lineTo(X(0.050), Y(eyeY - 0.055));
        ctx.quadraticCurveTo(X(0.028), Y(eyeY - 0.076), X(0), Y(eyeY - 0.083));
        ctx.quadraticCurveTo(X(-0.028), Y(eyeY - 0.076), X(-0.050), Y(eyeY - 0.055));
        ctx.closePath();
        ctx.fill();
        if (beard === "stubble") {
          ctx.fillStyle = bC + "0.13)";
          for (let i = 0; i < 44; i++) {
            const a2 = Math.PI * (0.12 + 0.76 * (i / 43));
            ctx.beginPath();
            ctx.arc(X(Math.cos(a2 + Math.PI / 2) * 0.052 * (i % 2 ? 0.9 : 1)),
              Y(eyeY - 0.03 - Math.abs(Math.sin(a2)) * 0.05), 1.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      /* moustache (tous régimes) — au-dessus de la lèvre */
      ctx.fillStyle = bC + Math.min(0.9, bA + 0.25) + ")";
      ctx.beginPath();
      ctx.moveTo(mx - 0.019 * SX, Y(eyeY - 0.072));
      ctx.quadraticCurveTo(mx - 0.009 * SX, Y(eyeY - 0.079), mx, Y(eyeY - 0.076));
      ctx.quadraticCurveTo(mx + 0.009 * SX, Y(eyeY - 0.079), mx + 0.019 * SX, Y(eyeY - 0.072));
      ctx.quadraticCurveTo(mx + 0.010 * SX, Y(eyeY - 0.086), mx, Y(eyeY - 0.088));
      ctx.quadraticCurveTo(mx - 0.010 * SX, Y(eyeY - 0.086), mx - 0.019 * SX, Y(eyeY - 0.072));
      ctx.closePath();
      ctx.fill();
    }
  }

  /* setFace(el, pose) — appelé avant renderAt par les trois vues. Mode
     « peau » : peint (cache par sujet+pose) + bind l'unité 1 + box locale.
     Pose allongée : la tête est de profil, le plan (x, y) ne capture pas
     le visage → on retombe sur les traits vectoriels (faceActive false). */
  function setFace(el, pose) {
    faceOn = false;
    /* R19 : « peau » est le mode par défaut (demande : les traits ne se
       posent plus par-dessus la forme de base) — repli traits vectoriels
       si la maille n'est pas chargée ou pose allongée. */
    if (!loaded || !gl || !el || (el.faceMode || "peau") !== "peau" || pose === "allonge") return;
    const AP = anchorsOf(pose);
    const key = [el.skin || "", el.hairColor || "", el.hair || "", el.beard || "",
      el.sex || "", pose].join("|");
    if (key !== faceKey || !faceTex) {
      paintFace(el, AP);
      if (!faceTex) faceTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, faceTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, faceCv);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      faceKey = key;
    }
    faceBoxA = [0, (AP.topY + (AP.topY - AP.span)) / 2, M.headRx, AP.span / 2];
    faceOn = true;
  }

  /* ═══════════════ SHADERS ═══════════════ */

  const VS = `
attribute vec3 aPos;
attribute vec3 aNrm;
attribute vec2 aUv;
attribute vec2 aGar;
uniform mat4 uModel;
uniform mat4 uVP;
uniform mat3 uNRM;
varying vec3 vW;
varying vec3 vN;
varying vec2 vT;
varying vec2 vG;
varying vec3 vL;      // R19 : position locale (texture visage « peau »)
varying float vNZ;    // R19 : normale locale z (efface les traits côté nuque)
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vW = w.xyz;
  vN = uNRM * aNrm;
  vT = aUv;
  vG = aGar;
  vL = aPos;
  vNZ = aNrm.z;
  gl_Position = uVP * w;
}`;

  const FS = `
precision mediump float;
varying vec3 vW;
varying vec3 vN;
varying vec2 vT;
varying vec2 vG;
varying vec3 vL;      // R19 : position locale (texture visage « peau »)
varying float vNZ;    // R19 : normale locale z (efface les traits côté nuque)
uniform vec3 uTopC;
uniform vec3 uBotC;
uniform sampler2D uTex;
uniform sampler2D uFace;   // R19 : texture visage « peau » (unités 1)
uniform vec4 uFaceBox;     // R19 : cx, cy, demiX, demiY (coords locales)
uniform float uFaceOn;     // R19 : 0/1
uniform vec2 uUvS;
uniform vec2 uUvO;
uniform float uAmb;
uniform vec3 uAmbC;
uniform float uGain;
uniform int uN;
uniform vec4 uL0[${MAXL}];   // xyz position, w phi (négatif = soleil)
uniform vec4 uL1[${MAXL}];   // xyz axe, w demi-angle (rad)
uniform vec3 uL2[${MAXL}];   // couleur rgb
uniform float uL3[${MAXL}];  // déborder (degrés, 0 = aucun)
void main() {
  vec3 N = normalize(vN);
  vec3 alb = texture2D(uTex, vT * uUvS + uUvO).rgb;
  /* R17 : vestiaire — le masque aGar remplace l'albédo texture par les
     couleurs du haut / du bas ; les lumières de la scène éclaireront ces
     couleurs — c'est ainsi que l'éclairage se simule dessus */
  alb = mix(alb, uTopC, clamp(vG.x, 0.0, 1.0));
  alb = mix(alb, uBotC, clamp(vG.y, 0.0, 1.0));
  /* R19 « peau » : les traits du visage sont peints dans uFace (coords
     locales vL) et mêlés à l'albédo — ils reçoivent l'éclairage de la
     scène comme la peau, au lieu d'être posés par-dessus en vectoriel.
     vNZ (normale locale z) efface les traits passé le profil. */
  if (uFaceOn > 0.5) {
    vec2 fuv = vec2((vL.x - uFaceBox.x) / (2.0 * uFaceBox.z) + 0.5,
                    (uFaceBox.y - vL.y) / (2.0 * uFaceBox.w) + 0.5);
    float inb = step(0.0, fuv.x) * step(fuv.x, 1.0)
              * step(0.0, fuv.y) * step(fuv.y, 1.0);
    float fm = inb * smoothstep(0.02, 0.30, vNZ);
    if (fm > 0.004) {
      vec4 fc = texture2D(uFace, fuv);
      alb = mix(alb, fc.rgb, fc.a * fm);
    }
  }
  vec3 col = alb * uAmbC * uAmb;
  for (int i = 0; i < ${MAXL}; i++) {
    if (i >= uN) break;
    vec4 L0 = uL0[i];
    float phi = L0.w;
    float sun = phi < 0.0 ? 1.0 : 0.0;
    phi = abs(phi);
    vec3 d = L0.xyz - vW;
    float d2 = dot(d, d);
    if (sun < 0.5 && d2 < 0.04) continue;
    float dist = sqrt(d2);
    vec3 Ld = d / dist;          // fragment → lumière
    vec4 L1 = uL1[i];
    vec3 ax = normalize(L1.xyz); // lumière → scène
    float cosA = dot(-Ld, ax);   // ≈ +1 dans le cône (cf. Light.intensityAt)
    float ang = acos(clamp(cosA, -1.0, 1.0));
    float halfR = max(L1.w, 0.0349);
    float s = ang / halfR;
    float cone = s <= 2.0 ? exp(-0.6931472 * s * s) : 0.0;
    float sp1 = uL3[i];
    if (sp1 > 0.5) {
      float spr = sp1 * 0.01745329;
      if (ang < spr) cone = max(cone, 0.008 * (1.0 - ang / spr));
    }
    float E = sun > 0.5 ? phi : phi * cone / d2;
    if (E <= 0.0) continue;
    float nl = max(dot(N, Ld), 0.0);
    col += alb * uL2[i] * (E * nl);
  }
  col *= uGain;
  col = col / (1.0 + col);
  gl_FragColor = vec4(col, 1.0);
}`;

  function compile(gl2, type, src) {
    const sh = gl2.createShader(type);
    gl2.shaderSource(sh, src);
    gl2.compileShader(sh);
    if (!gl2.getShaderParameter(sh, gl2.COMPILE_STATUS))
      throw Error("shader : " + gl2.getShaderInfoLog(sh));
    return sh;
  }

  function initGL() {
    cv = document.createElement("canvas");
    cv.width = 64; cv.height = 64;
    gl = cv.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) throw Error("WebGL indisponible");
    if (!gl.getExtension("OES_element_index_uint")) throw Error("OES_element_index_uint absent");
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
      throw Error("link : " + gl.getProgramInfoLog(prog));
    loc = {
      aPos: gl.getAttribLocation(prog, "aPos"),
      aNrm: gl.getAttribLocation(prog, "aNrm"),
      aUv: gl.getAttribLocation(prog, "aUv"),
      aGar: gl.getAttribLocation(prog, "aGar"),
      uModel: gl.getUniformLocation(prog, "uModel"),
      uVP: gl.getUniformLocation(prog, "uVP"),
      uNRM: gl.getUniformLocation(prog, "uNRM"),
      uTex: gl.getUniformLocation(prog, "uTex"),
      uFace: gl.getUniformLocation(prog, "uFace"),
      uFaceBox: gl.getUniformLocation(prog, "uFaceBox"),
      uFaceOn: gl.getUniformLocation(prog, "uFaceOn"),
      uUvS: gl.getUniformLocation(prog, "uUvS"),
      uUvO: gl.getUniformLocation(prog, "uUvO"),
      uTopC: gl.getUniformLocation(prog, "uTopC"),
      uBotC: gl.getUniformLocation(prog, "uBotC"),
      uAmb: gl.getUniformLocation(prog, "uAmb"),
      uAmbC: gl.getUniformLocation(prog, "uAmbC"),
      uGain: gl.getUniformLocation(prog, "uGain"),
      uN: gl.getUniformLocation(prog, "uN"),
      uL0: gl.getUniformLocation(prog, "uL0[0]"),
      uL1: gl.getUniformLocation(prog, "uL1[0]"),
      uL2: gl.getUniformLocation(prog, "uL2[0]"),
      uL3: gl.getUniformLocation(prog, "uL3[0]"),
    };
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.clearColor(0, 0, 0, 0);
    /* R17 : programme courant AVANT les uniform* ci-dessous — sans
       programme courant, uniform* est silencieusement ignoré : uUvS/uUvO
       restaient à 0 (un seul texel pour toute la maille depuis R14) et le
       premier setGarment — appelé avant son renderAt — perdait uTopC/uBotC
       (torse noir au premier rendu vestiaire). */
    gl.useProgram(prog);
    gl.uniform2f(loc.uUvS, UV_S[0], UV_S[1]);
    gl.uniform2f(loc.uUvO, UV_O[0], UV_O[1]);
    gl.uniform1i(loc.uTex, 0);
    gl.uniform1i(loc.uFace, 1);          /* R19 : texture visage sur l'unité 1 */
    gl.uniform1f(loc.uFaceOn, 0);
  }

  function uploadPose(name, pos, nrm) {
    const b = poseBuf[name] || (poseBuf[name] = { pos: gl.createBuffer(), nrm: gl.createBuffer() });
    gl.bindBuffer(gl.ARRAY_BUFFER, b.pos);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.nrm);
    gl.bufferData(gl.ARRAY_BUFFER, nrm, gl.STATIC_DRAW);
  }

  function bindPose(name) {
    if (curPose === name) return;
    const b = poseBuf[name];
    gl.bindBuffer(gl.ARRAY_BUFFER, b.pos);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.nrm);
    gl.enableVertexAttribArray(loc.aNrm);
    gl.vertexAttribPointer(loc.aNrm, 3, gl.FLOAT, false, 0, 0);
    curPose = name;
  }

  /* ═══════════════ CHARGEMENT ═══════════════ */

  async function load(url) {
    if (loaded) return true;
    if (!loading) loading = (async () => {
      const resp = await fetch(url);
      if (!resp.ok) throw Error("GLB : HTTP " + resp.status);
      const buf = await resp.arrayBuffer();
      const { json, bin, u8 } = parseGLB(buf);
      const A = json.accessors;
      const node = json.nodes[0];

      // positions : ushort bruts × scale nœud + translation, pieds à Y=0
      const pos = decodeAcc(json, bin, u8, A[0]);
      const [nsx, nsy, nsz] = node.scale, [ntx, nty, ntz] = node.translation;
      for (let i = 0; i < pos.length; i += 3) {
        pos[i] = pos[i] * nsx + ntx;
        pos[i + 1] = pos[i + 1] * nsy + nty;
        pos[i + 2] = pos[i + 2] * nsz + ntz;
      }
      let minY = Infinity;
      for (let i = 1; i < pos.length; i += 3) if (pos[i] < minY) minY = pos[i];
      for (let i = 1; i < pos.length; i += 3) pos[i] -= minY;

      const nrm = decodeAcc(json, bin, u8, A[1]);
      const uv = decodeAcc(json, bin, u8, A[2]);
      const idx = decodeAcc(json, bin, u8, A[3]);
      const indices = new Uint32Array(idx.length);
      for (let i = 0; i < idx.length; i++) indices[i] = idx[i];

      const calcBounds = P => {
        const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
        for (let i = 0; i < P.length; i += 3) {
          if (P[i] < b.x0) b.x0 = P[i]; if (P[i] > b.x1) b.x1 = P[i];
          if (P[i + 1] < b.y0) b.y0 = P[i + 1]; if (P[i + 1] > b.y1) b.y1 = P[i + 1];
          if (P[i + 2] < b.z0) b.z0 = P[i + 2]; if (P[i + 2] > b.z1) b.z1 = P[i + 2];
        }
        return b;
      };
      bounds.debout = calcBounds(pos);
      /* R17 : positions au repos gardées pour le masque vestiaire (les
         chaînes de pose ne mutent pas ce copie — slice défensif) */
      restPos = pos.slice();

      // texture baseColor (WEBP embarqué) — byteOffset/byteLength sont sur
      // le bufferView référencé par l'image, pas sur l'image elle-même
      const img = json.images[0];
      const imgBV = json.bufferViews[img.bufferView];
      const tOff = bin.off + (imgBV.byteOffset || 0);
      const blob = new Blob([u8.slice(tOff, tOff + imgBV.byteLength)], { type: img.mimeType || "image/webp" });
      const bmp = await createImageBitmap(blob);

      initGL();
      uvB = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, uvB);
      gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
      idxB = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxB);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      idxN = indices.length;
      garB = gl.createBuffer();
      garArr = new Float32Array((pos.length / 3) * 2);
      garKey = "";

      uploadPose("debout", pos, nrm);
      // R15 : les autres poses — chaîne de déformations (POSE_CHAINS)
      for (const name of Object.keys(POSE_CHAINS)) {
        if (name === "debout") continue;
        let c = { pos: pos, nrm: nrm };
        for (const fn of POSE_CHAINS[name]) c = fn(c.pos, c.nrm);
        bounds[name] = calcBounds(c.pos);
        uploadPose(name, c.pos, c.nrm);
      }

      texCol = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texCol);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

      loaded = true;
      return true;
    })();
    try { await loading; return true; }
    catch (e) { loadErr = e; loading = null; return false; }
  }

  /* ═══════════════ LUMIÈRES (repère salle → repère maillage) ═══════════════
     Descripteur par lumière (mètres maillage : X droite, Y haut, Z avant) :
       px,py,pz position · ax,ay,az axe vers la scène · r,g,b couleur
       phi = lumens×gain/(Ω×EXPO_REF), négatif = soleil (E constante)
       half = demi-angle rad · spill = déborder degrés (0 = aucun)        */
  function lightsFrom(scene, subj, info) {
    const out = [];
    if (!scene || !subj) return out;
    const rot = subj.rot || 0;
    const rx = -Math.sin(rot), ry = Math.cos(rot);   // droite du sujet
    const fx = Math.cos(rot), fy = Math.sin(rot);    // avant du sujet
    const els = scene.elements.filter(e => e.kind === "light" && e.on);
    if (info && info.contribs) {
      const rank = {};
      info.contribs.forEach((c, i) => { if (c.el) rank[c.el.id] = i; });
      els.sort((a, b) => (rank[a.id] != null ? rank[a.id] : 999) - (rank[b.id] != null ? rank[b.id] : 999));
    }
    const EXPO = Light.EXPO_REF;
    for (const el of els) {
      if (out.length >= MAXL) break;
      let R;
      try { R = Light.resolve(el, scene.weather || "none"); } catch { continue; }
      const dx = R.x - subj.x, dy = R.y - subj.y;
      const axw = R.axis;
      let phi = R.lumens * R.gain / (R.omega * EXPO);
      if (R.sun) phi = -phi * (R.sunF || 1);
      let col = R.color;
      if (info && info.contribs) {
        const c = info.contribs.find(c => c.el && c.el.id === el.id);
        if (c && c.color) col = c.color;
      }
      out.push({
        px: dx * rx + dy * ry, py: R.h, pz: dx * fx + dy * fy,
        ax: axw.x * rx + axw.y * ry, ay: axw.z, az: axw.x * fx + axw.y * fy,
        r: col[0], g: col[1], b: col[2],
        phi, half: R.spreadR / 2, spill: R.spill ? R.spill[1] : 0,
      });
    }
    return out;
  }

  function setLights(lights, amb, ambC, gain) {
    const n = Math.min(lights.length, MAXL);
    const L0 = new Float32Array(MAXL * 4), L1 = new Float32Array(MAXL * 4);
    const L2 = new Float32Array(MAXL * 3), L3 = new Float32Array(MAXL);
    for (let i = 0; i < n; i++) {
      const L = lights[i];
      L0[i * 4] = L.px; L0[i * 4 + 1] = L.py; L0[i * 4 + 2] = L.pz; L0[i * 4 + 3] = L.phi;
      L1[i * 4] = L.ax; L1[i * 4 + 1] = L.ay; L1[i * 4 + 2] = L.az; L1[i * 4 + 3] = L.half;
      L2[i * 3] = L.r; L2[i * 3 + 1] = L.g; L2[i * 3 + 2] = L.b;
      L3[i] = L.spill;
    }
    gl.uniform4fv(loc.uL0, L0);
    gl.uniform4fv(loc.uL1, L1);
    gl.uniform3fv(loc.uL2, L2);
    gl.uniform1fv(loc.uL3, L3);
    gl.uniform1i(loc.uN, n);
    // R14 : plancher d'ambiance — le 2.5D a lum = 0,44+0,56·amb (le sujet
    // reste visible sans lumière) ; le FS mesh avec l'amb brut tombait à
    // noir dans les scènes tamisées (tot=3 → uAmb 0,03 → tête [14,11,10]).
    // 0,75+0,25·amb ≈ équivalent Reinhard du plancher 2.5D (calibré captures).
    gl.uniform1f(loc.uAmb, amb == null ? 0.85 : 0.75 + 0.25 * Math.min(1.25, Math.max(0, amb)));
    const ac = ambC || [0.62, 0.66, 0.75];
    gl.uniform3f(loc.uAmbC, ac[0], ac[1], ac[2]);
    gl.uniform1f(loc.uGain, gain == null ? 1 : gain);
  }

  /* ═══════════════ ÉCHELLE + POSE (R15 — généralisé) ═══════════════
     POSE_CHAINS : déformations appliquées au décodage (load), par pose,
     dans l'ordre. bendSeated ne touche que y < hanche+0.06 (jambes) et
     bendArms que |x| > 0.135, y > 1.34 (bras) — régions disjointes,
     chaînes composables (assisBrasBas).
     POSE_ANCHORS (mètres maillage DÉFORMÉ, traduction incluse) :
       eye    — ligne des yeux (y)
       base   — point posé au support : 0 (sol), hipY (hanche assise),
                0 (dos au sol — la traduction de bendLying est dedans)
       anchorZ — z du repère tête (drawTop plan : avant = +Z maillage)
     s est résolu pour que la ligne des yeux tombe sur Light.headHeightOf :
       base_world = 0 (sol) ou seatH+0,02 (assise) ;
       seg·s = Hh − base_world  ;  yOff = base_world − base·s.
     anchorY/anchorZ (repère déformé) : drawTop (y→profondeur plan,
     z→latéral) et draw3d (P(X,Y,Z) : ancrage tête). */
  const POSE_CHAINS = {
    debout: [],
    brasBas: [(p, n) => bendArms(p, n, 85)],
    brasCroises: [(p, n) => bendArmsCrossed(p, n)],
    assis: [(p, n) => bendSeated(p, n)],
    assisBrasBas: [(p, n) => bendSeated(p, n), (p, n) => bendArms(p, n, 85)],
    allonge: [(p, n) => bendLying(p, n)],
  };
  /* topScreen : point le plus HAUT de la tête à l'écran (Y déformé) —
     debout/assis : sommet du crâne ; allonge : le visage (le crâne est
     à flanc, son sommet Y 0.146 passes SOUS la ligne des yeux 0.264).
     span : hauteur de tête verticale (mesh déformé) pour le rayon R. */
  const POSE_ANCHORS = {
    debout:       { eye: M.eyeY, base: 0, seg: M.eyeY,          anchorY: M.eyeY, anchorZ: 0,     eyeZ: M.headRz * 0.86, topY: M.headTop, topZ: 0, topScreen: M.headTop, span: M.headTop - M.chinY },
    brasBas:      { eye: M.eyeY, base: 0, seg: M.eyeY,          anchorY: M.eyeY, anchorZ: 0,     eyeZ: M.headRz * 0.86, topY: M.headTop, topZ: 0, topScreen: M.headTop, span: M.headTop - M.chinY },
    brasCroises:  { eye: M.eyeY, base: 0, seg: M.eyeY,          anchorY: M.eyeY, anchorZ: 0,     eyeZ: M.headRz * 0.86, topY: M.headTop, topZ: 0, topScreen: M.headTop, span: M.headTop - M.chinY },
    assis:        { eye: M.eyeY, base: M.hipY, seg: M.eyeY - M.hipY, anchorY: M.hipY, anchorZ: 0, eyeZ: M.headRz * 0.86, topY: M.headTop, topZ: 0, topScreen: M.headTop, span: M.headTop - M.chinY },
    assisBrasBas: { eye: M.eyeY, base: M.hipY, seg: M.eyeY - M.hipY, anchorY: M.hipY, anchorZ: 0, eyeZ: M.headRz * 0.86, topY: M.headTop, topZ: 0, topScreen: M.headTop, span: M.headTop - M.chinY },
    // allonge : yeux mesh à z +0.098 → rotX −90° + trad : Y = 0.098+0.166
    // = 0.264, dos au sol y = 0 ; tête à z −0.242 (anchorZ) ; sommet du
    // crâne (mesh y 1.8465, z −0.02) → Y 0.146, Z −0.242 ; yeux à Z −0.131 ;
    // visage (plus haut à l'écran) Y ≈ 0.276 ; nuque Y 0.05 → span 0.226
    allonge:      { eye: 0.264, base: 0, seg: 0.264,             anchorY: 0.264, anchorZ: -0.242, eyeZ: -0.131, topY: 0.146, topZ: -0.242, topScreen: 0.276, span: 0.226 },
  };
  function anchorsOf(pose) { return POSE_ANCHORS[pose] || POSE_ANCHORS.debout; }

  /* R16 : poignet déformé d'une pose — rejeu MONO-SOMMET de la chaîne de
     bend depuis le poignet au repos (±wristX, wristY, wristZ ; mesuré
     tools/_r16-wrist.js : bras horizontal à y 1,471, z −0,044). Les gates
     et blends des bends sont par sommet (wt = 1 sur tout le bras : x 0,72
     au-delà du gate 0,205, y 1,471 au-delà de 1,46) → le point mono-sommet
     suit exactement les sommets du maillage (écart max 0,010 m aux 6 poses,
     tools/_r16-hand.js). side −1 / +1 (repère modèle) ; retour [x, y, z]
     en mètres modèle (avant s/yOff). Anatomie : la maille regarde +Z
     (orteils +Z, tools/_r14-face.js) → right = f×u = −X : side −1 = main
     DROITE du sujet (retournée handL), side +1 = main gauche (handR) —
     les noms L/R sont anatomiquement inversés mais identiques dans
     draw3d et drawPreview (tous deux handOf(−1) → handL). */
  function handOf(pose, side) {
    const chain = POSE_CHAINS[pose] || POSE_CHAINS.debout;
    const s = side < 0 ? -1 : 1;
    let p = [s * M.wristX, M.wristY, M.wristZ], n = [s, 0, 0];
    for (const fn of chain) { const r = fn(p, n); p = r.pos; n = r.nrm; }
    return p;
  }

  function scalePose(el, seatH) {
    const Hh = Light.headHeightOf(el);
    const pose = POSE_ANCHORS[el.pose] ? el.pose : "debout";
    const A = POSE_ANCHORS[pose];
    const seated = pose === "assis" || pose === "assisBrasBas";
    const sh = seated ? (seatH || 0.45) : 0;
    const baseW = seated ? sh + 0.02 : A.base;
    const s = Math.max(0.2, (Hh - baseW) / A.seg);
    const yOff = baseW - A.base * s;
    return { s, yOff, assis: seated, pose };
  }

  /* ═══════════════ MATRICES ═══════════════ */

  /* uModel = T(o) · Ry(rotY) · S(s) — colonne-major */
  function modelMat(s, ox, oy, oz, rotY) {
    const c = Math.cos(rotY || 0), sn = Math.sin(rotY || 0);
    return new Float32Array([
      c * s, 0, -sn * s, 0,
      0, s, 0, 0,
      sn * s, 0, c * s, 0,
      ox, oy, oz, 1,
    ]);
  }
  function nrmMat(rotY) {
    const c = Math.cos(rotY || 0), sn = Math.sin(rotY || 0);
    return new Float32Array([c, 0, -sn, 0, 1, 0, sn, 0, c]);
  }

  /* ═══════════════ VESTIAIRE (R17, 2026-12-27) ═══════════════
     Masque par sommet (aGar, vec2 : x = couverture haut, y = bas)
     calculé dans l'espace REPOS (restPos — debout, pieds à Y=0) : le
     même sommet garde sa couverture à travers les déformations de pose
     (ordre de sommets identique), les vêtements « collent » donc aux 6
     postures. uTopC/uBotC remplacent l'albédo texture sous les mêmes
     lumières. Règles ancrées sur M (T-pose : bras horizontaux à
     y 1,471 ; poignet x 0,72 ; pointes x 0,950 ; hanche 0,88 ;
     genou 0,52 ; épaule 1,47 ; cou 1,59).                          */
  function setGarment(el) {
    if (!loaded || !garB) return;
    const e = el || {};
    const topId = e.top || "tee-shirt", botId = e.bottom || "pantalon";
    const key = topId + "|" + botId + "|" + (e.shirt || "") + "|" + (e.bottomColor || "");
    if (key === garKey) return;
    const T = (typeof DATA !== "undefined" && DATA.TOPS) || [];
    const B = (typeof DATA !== "undefined" && DATA.BOTTOMS) || [];
    const tS = (T.find(x => x.id === topId) || T[0] || {}).sleeve || "courte";
    const bS = (B.find(x => x.id === botId) || B[0] || {}).sleeve || "longue";
    garKey = key;
    /* Manche : couverture 1 → 0 en fade entre f0 et f1 (|x| mètres
       maillage) — R18 : fade resserré (4 cm au lieu de 7-8 ; le dégradé
       large peignait le haut du bras en bande boueuse semi-transparente)
       et manche courte descendue à mi-biceps */
    const f0 = tS === "courte" ? 0.38 : 0.71, f1 = tS === "courte" ? 0.42 : 0.745;
    const knee = bS === "courte";   /* short : s'arrête au genou */
    const P = restPos, G = garArr;
    for (let i = 0, v = 0; i < P.length; i += 3, v += 2) {
      const x = P[i], y = P[i + 1];
      const ax = x < 0 ? -x : x;
      /* Haut : bande torse ourlet 0,85→0,885 (pleine à la hanche 0,88)
         → col 1,545→1,59 (cou 1,59) — R18 : l'ancien col (1,50→1,58)
         mangeait le haut des épaules (1,47-1,55) à 32-68 % et la
         poitrine haute ; sur le bras (|x| au-delà de 0,135) la bande
         cède la place à la manche */
      const yBand = sm((y - 0.85) / 0.035) * (1 - sm((y - 1.545) / 0.045));
      const gArm = sm((ax - 0.135) / 0.07);
      const slv = 1 - sm((ax - f0) / (f1 - f0));
      G[v] = yBand * (1 - gArm * (1 - slv));
      /* Bas : pieds nus sous 0,09 ; ceinture pleine sous 0,86, notre à
         0,90 — R18 : le bas monte là où le haut est déjà pleine (plus de
         creux semi-transparent 0,84-0,96 ; les deux masks se chevauchent
         seulement là où le haut est quasi pleine, le bas dominant à la
         ceinture) ; short : fade ourlet croissant 0,46→0,58 (tibias nus) */
      let bot = (1 - sm((y - 0.86) / 0.04)) * sm((y - 0.09) / 0.07);
      if (knee) bot *= sm((y - 0.46) / 0.12);
      G[v + 1] = bot;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, garB);
    gl.bufferData(gl.ARRAY_BUFFER, G, gl.STATIC_DRAW);
    const hex = h => {
      const n = parseInt(String(h || "#888888").slice(1), 16) || 0x888888;
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const tc = hex(e.shirt || "#4a6d8c"), bc = hex(e.bottomColor || "#3a3f4a");
    lastTC = tc; lastBC = bc;
    gl.uniform3f(loc.uTopC, tc[0] / 255, tc[1] / 255, tc[2] / 255);
    gl.uniform3f(loc.uBotC, bc[0] / 255, bc[1] / 255, bc[2] / 255);
  }

  /* Rendu commun : viewport w×h, clear, uniforms, drawElements */
  function renderAt(w, h, vp, model, nrm3, lights, amb, ambC, gain, pose) {
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvB);
    gl.enableVertexAttribArray(loc.aUv);
    gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 0, 0);
    if (garB) {
      gl.bindBuffer(gl.ARRAY_BUFFER, garB);
      gl.enableVertexAttribArray(loc.aGar);
      gl.vertexAttribPointer(loc.aGar, 2, gl.FLOAT, false, 0, 0);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxB);
    bindPose(pose);
    gl.uniformMatrix4fv(loc.uModel, false, model);
    gl.uniformMatrix4fv(loc.uVP, false, vp);
    gl.uniformMatrix3fv(loc.uNRM, false, nrm3);
    setLights(lights, amb, ambC, gain);
    /* R19 : texture visage « peau » sur l'unité 1 (setFace a peint + bindé) */
    if (faceOn && faceTex) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, faceTex);
      gl.uniform4f(loc.uFaceBox, faceBoxA[0], faceBoxA[1], faceBoxA[2], faceBoxA[3]);
      gl.uniform1f(loc.uFaceOn, 1);
    } else {
      gl.uniform1f(loc.uFaceOn, 0);
    }
    gl.drawElements(gl.TRIANGLES, idxN, gl.UNSIGNED_INT, 0);
  }

  /* ═══════════════ VUE DESSUS — PLAN ═══════════════
     opt : { cx, cy, rot, S, el, scene, info, weather, dpr, amb, ambC,
             seatH, baked (bool : le caller a déjà translate+roté) }
     Repère local du caller : +x avant, +y latéral, origine au sujet.
     Le scratch couvre l'emprise du sujet (bbox pose × S × dpr + marge) ;
     drawImage en dest local CSS px (sous le transform du caller).
     Retourne hr (rayon tête px, ancrage des glyphes portés). */
  function drawTop(opt) {
    if (!loaded) return -1;
    const ctx = opt.ctx;
    const el = opt.el, dpr = opt.dpr || 1, S = opt.S;
    const { s, yOff, pose } = scalePose(el, opt.seatH);
    const b = bounds[pose];
    // emprises CSS px (local : x = avant = Z maillage, y = latéral = X maillage)
    const zx0 = b.z0 * s * S, zx1 = b.z1 * s * S;
    const zy0 = b.x0 * s * S, zy1 = b.x1 * s * S;
    const mg = 6;
    const wPx = Math.max(8, Math.ceil((zx1 - zx0) * dpr) + mg * 2);
    const hPx = Math.max(8, Math.ceil((zy1 - zy0) * dpr) + mg * 2);
    const zc = (zx0 + zx1) / 2, yc = (zy0 + zy1) / 2;
    // vp : pxX = (Z·s·S − zc)·dpr + wPx/2 → clip.x = 2(Z·s·S − zc)·dpr/wPx
    //      pxY = (X·s·S − yc)·dpr + hPx/2 → clip.y = −2(X·s·S − yc)·dpr/hPx
    //      clip.z = −(Yw − zMid)·1.9/zSpan  (Yw = Y·s + yOff, au-dessus = proche)
    // R14 bis : uModel portait déjà s (w = s·X, s·Y+yOff, s·Z) — le vp mappe
    // le MONDE post-model, plus de s dans les coefficients (sinon s² deux
    // fois — même correctif que draw3d ; plan 10,5 % petit avant le fix).
    const zMid = yOff + (b.y0 + b.y1) / 2 * s;
    const zSpan = Math.max(0.05, (b.y1 - b.y0) * s);
    const vp = new Float32Array(16);
    vp[8] = 2 * S * dpr / wPx;              // Z → clip.x (w.z = s·Z)
    vp[12] = -2 * zc * dpr / wPx;
    vp[1] = -2 * S * dpr / hPx;             // X → clip.y (w.x = s·X)
    vp[13] = 2 * yc * dpr / hPx;
    vp[6] = -1.9 / zSpan;                   // Y → clip.z (w.y = s·Y+yOff)
    vp[14] = 1.9 * zMid / zSpan;
    vp[15] = 1;
    const model = modelMat(s, 0, yOff, 0, 0);
    const lights = opt._lights || lightsFrom(opt.scene, el, opt.info);
    setGarment(el);
    setFace(el, pose);
    renderAt(wPx, hPx, vp, model, nrmMat(0), lights, opt.amb, opt.ambC, opt.gain, pose);
    // composite sous le transform du caller (dest en unités CSS locales)
    ctx.drawImage(cv, zc - wPx / (2 * dpr), yc - hPx / (2 * dpr), wPx / dpr, hPx / dpr);
    // opt.cx / opt.cy / opt.rot : informatifs — la rotation est encrée par
    // le caller (translate+rotate avant l'appel), le dest est en local CSS.
    return Math.max(M.headRx * s * S * 1.25, 6);
  }

  /* ═══════════════ VUE 3D (oblique) ═══════════════
     opt : { cx, floorY, scaleX, scaleY, ox, oy, k, el, scene, info,
             dpr, amb, ambC, seatH, W, H (backing canvas) }
     Projection du moteur : sx = cx − X·s·scaleX ;
     py = floorY − (Y·s+yOff)·scaleY + Z·s·0,22·scaleX ;
     canvas : px = (base + o)·k·dpr. Scratch = canvas entier ;
     drawImage dest = rectangle complet en unités de base.
     Retourne les ancrages { headY, headR, shY, shW, hipY, seatY, pose,
     handL, handR } — poignets R16 (objets portés ancrés sur la main). */
  function draw3d(opt) {
    if (!loaded) return null;
    const ctx = opt.ctx;
    const el = opt.el, dpr = opt.dpr || 1;
    const W = opt.W, H = opt.H;             // backing store
    const ox = opt.ox || 0, oy = opt.oy || 0, k = opt.k || 1;
    const scaleX = opt.scaleX, scaleY = opt.scaleY;
    const { s, yOff, assis, pose } = scalePose(el, opt.seatH);
    const seatH = opt.seatH || 0;
    const b = bounds[pose];
    const K = k * dpr;
    // clip.x = 2·pxX/W − 1, pxX = (cx − X·s·scaleX + ox)·K
    // clip.y = 1 − 2·pxY/H, pxY = (floorY − (Y·s+yOff)·scaleY + Z·s·0,22·scaleX + oy)·K
    // clip.z = −(Z·s − zmc)·1.8/zSpan
    // R14 bis (2026-12-27) : uModel portait déjà s (w = s·X, s·Y+yOff, s·Z —
    // shader : gl_Position = uVP·(uModel·pos)). Le vp mappe le MONDE
    // post-model : plus de s dans les coefficients, sinon s² deux fois —
    // corps 10,5 % petit et tête ~21 px sous l'ancre (mesuré : sommet mesh
    // à 428 au lieu de 406, app scaleY 132,8). drawPreview était déjà
    // cohérent (vp sans s, ancrages proj en coordonnées passées × s).
    const zmc = (b.z0 + b.z1) / 2 * s;
    const zSpan = Math.max(0.05, (b.z1 - b.z0) * s);
    const vp = new Float32Array(16);
    vp[0] = -2 * scaleX * K / W;            // X → clip.x (w.x = s·X)
    vp[12] = 2 * (opt.cx + ox) * K / W - 1;
    vp[5] = 2 * scaleY * K / H;             // Y → clip.y (w.y = s·Y+yOff)
    vp[9] = -2 * 0.22 * scaleX * K / H;     // Z → clip.y (perspective 0,22)
    vp[13] = 1 - 2 * (opt.floorY + oy) * K / H;
    vp[10] = -1.8 / zSpan;                  // Z → clip.z (avant = proche)
    vp[14] = 1.8 * zmc / zSpan;
    vp[15] = 1;
    const model = modelMat(s, 0, yOff, 0, 0);
    const lights = opt._lights || lightsFrom(opt.scene, el, opt.info);
    setGarment(el);
    setFace(el, pose);
    renderAt(W, H, vp, model, nrmMat(0), lights, opt.amb, opt.ambC, opt.gain, pose);
    // dest : canvas entier en unités de base (sous translate(ox,oy)+scale(k))
    ctx.drawImage(cv, -ox / k, -oy / k, W / (dpr * k), H / (dpr * k));
    // ancrages (unités de base, comme Mannequin.draw3d)
    /* R16 : le terme X doit reproduire la projection moteur (vp[0] < 0 :
       pxX = cx − X·s·scaleX) — avant R16, P était appelé seulement sur
       l'axe (headP/shP/hipP, X = 0) et le terme X (cx + X·scaleX, sans s)
       n'avait jamais servi ; les poignets handL/handR (premiers X ≠ 0)
       tombaient miroirs et sans le facteur s (~10 % pour s 0,894). */
    const P = (X, Y, Z) => ({
      x: opt.cx - X * s * scaleX,
      y: opt.floorY - (Y * s + yOff) * scaleY + (Z || 0) * s * scaleX * 0.22,
    });
    const AP = anchorsOf(pose);
    const headP = P(0, AP.eye, AP.anchorZ);
    const shP = P(0, M.shoulderY, 0);
    const hipP = P(0, M.hipY, 0);
    /* R16 : poignets projetés — ancrage des objets portés sur la main */
    const hL3 = handOf(pose, -1), hR3 = handOf(pose, 1);
    const handL = P(hL3[0], hL3[1], hL3[2]);
    const handR = P(hR3[0], hR3[1], hR3[2]);
    return {
      headY: headP.y, headR: M.headRx * s * scaleY,
      shY: shP.y, shW: M.spanX * 0.245 * s * scaleX,
      waistRX: M.waistRX * s * scaleY,
      hipY: hipP.y,
      seatY: assis ? opt.floorY - seatH * scaleY : null,
      pose: pose,
      stature: M.H * s * scaleY,
      handL: handL, handR: handR,   /* R16 : poignets (objets portés) */
      mesh: true,
    };
  }

  /* ═══════════════ APERÇU (visualisateur, perspective) ═══════════════
     opt : { cx, cy, R, turn, camH, headH, dSubj, fovV, fr (cadre px CSS),
             scene, subj, info, dpr, amb, ambC, gain, pose, seatH, W, H }
     Caméra de niveau à (0, camH, dSubj) dans le repère sujet, regard −Z,
     fov vertical fovV ; le point (0, headH, 0) (yeux) tombe à cy.
     rotY = +turn (R15 : c'était −turn — MIROIR : le nez partait du côté
     opposé au visage overlay et à l'azimuth caméra. Vérité canvas y-down :
     nez Xr = Z·sin(rotY) doit valoir +Z·sin(turn) ; test numérique
     tools/_r15-mirror.js — err 0.1817 à −turn contre 0.0000 à +turn.
     Le pseudo-caméra R14 a turn 0 constant : miroir invisible en R14.)
     Retourne { eyes: [{sx, x, y, d}], handL, handR, headPx, pxm } pour
     dbg3d/sondes et l'ancrage des objets portés sur la main (R16). */
  function drawPreview(opt) {
    if (!loaded) return null;
    const ctx = opt.ctx;
    const dpr = opt.dpr || 1;
    const W = opt.W, H = opt.H;
    const fr = opt.fr || { x: 0, y: 0, w: W / dpr, h: H / dpr };
    const el = opt.el || opt.subj;
    const { s, yOff, assis, pose } = scalePose(el, opt.seatH);
    const Hh = Light.headHeightOf(el);
    const d = Math.max(0.5, opt.dSubj || 3);
    const camH = opt.camH != null ? opt.camH : Hh;
    const fovV = opt.fovV || 0.5;
    // scratch = cadre caméra (px backing)
    const fw = Math.max(8, Math.round(fr.w * dpr)), fh = Math.max(8, Math.round(fr.h * dpr));
    const fCss = (fr.h / 2) / Math.tan(fovV / 2);   // focale en px CSS
    const f = fCss * dpr;                           // focale en px backing (vp)
    const near = Math.max(0.3, d - 4), far = d + 6;
    // caméra : vue = T(0, −camH, −d) ; perspective standard
    // pxX = fw/2 + X·f/(d−Z) ; pxY = fh/2 − (Y−camH)·f/(d−Z)
    // clip.x = 2·pxX/fw − 1 → x_clip = X·2f/fw (w_clip = d−Z)
    // clip.y = 1 − 2·pxY/fh → y_clip = (Y−camH)·2f/fh
    // clip.z = ((far+near)/(far−near))·(d−Z) − 2·far·near/(far−near)
    const A = (far + near) / (far - near), Bc = 2 * far * near / (far - near);
    // w_clip = d − Z : m[11] = −1 (coefficient Z) et m[15] = d (constante —
    // PAS 1 : c'est une w perspective). z_clip = −A·Z + (A·d − Bc)
    // → z_ndc = (A·(d−Z) − Bc)/(d−Z) : −1 à near, +1 à far ✓
    const vp = new Float32Array(16);
    vp[0] = 2 * f / fw;                    // X → clip.x
    vp[5] = 2 * f / fh;                    // Y → clip.y
    vp[13] = -camH * 2 * f / fh;           // caméra à camH
    vp[10] = -A;                           // Z → clip.z
    vp[11] = -1;                           // Z → clip.w
    vp[14] = A * d - Bc;
    vp[15] = d;
    const rotY = (opt.turn || 0);          /* R15 : +turn (miroir corrigé, voir en-tête) */
    const model = modelMat(s, 0, yOff, 0, rotY);
    const nrm3 = nrmMat(rotY);
    const lights = opt._lights || lightsFrom(opt.scene, el, opt.info);
    setGarment(el);
    setFace(el, pose);
    renderAt(fw, fh, vp, model, nrm3, lights, opt.amb, opt.ambC, opt.gain, pose);
    // dest : cadre en px CSS (le caller n'a PAS de transform preview) ;
    // opt.blur = flou de profondeur (DOF) appliqué au composite
    if (opt.blur > 0.35) ctx.filter = "blur(" + opt.blur.toFixed(1) + "px)";
    ctx.drawImage(cv, fr.x, fr.y, fr.w, fr.h);
    if (ctx.filter !== "none") ctx.filter = "none";
    // repèresdbg3d : yeux maillage (±headRx·0,72 à eyeY, z avant) projetés
    // (focale CSS : sx/sy en px CSS du caller)
    const pxm = fCss / d;   // px CSS par mètre au sujet
    const proj = (X, Y, Z) => {
      // rotation rotY autour Y (repère monde maillage)
      const c = Math.cos(rotY), sn = Math.sin(rotY);
      const Xr = X * c + Z * sn, Zr = -X * sn + Z * c;
      const zz = d - Zr;
      return { sx: fr.x + fr.w / 2 + Xr * fCss / zz, sy: fr.y + fr.h / 2 - (Y - camH) * fCss / zz, zz };
    };
    const AP = anchorsOf(pose);
    const eyeL = proj(-M.headRx * 0.72 * s, (AP.eye * s + yOff), AP.eyeZ * s);
    const eyeR = proj(M.headRx * 0.72 * s, (AP.eye * s + yOff), AP.eyeZ * s);
    const headTop = proj(0, AP.topY * s + yOff, AP.topZ * s);
    /* R16 : poignets projetés — ancrage des objets portés sur la main
       (même convention que les yeux : X·s, Y·s+yOff, Z·s, rotY interne) */
    const hL = handOf(pose, -1), hR = handOf(pose, 1);
    const handL = proj(hL[0] * s, hL[1] * s + yOff, hL[2] * s);
    const handR = proj(hR[0] * s, hR[1] * s + yOff, hR[2] * s);
    return {
      eyes: [
        { sx: eyeL.sx, x: eyeL.sx, y: eyeL.sy, d: eyeL.zz },
        { sx: eyeR.sx, x: eyeR.sx, y: eyeR.sy, d: eyeR.zz },
      ],
      headPx: M.headRx * s * pxm, headTopY: headTop.sy, pxm,
      handL: { sx: handL.sx, x: handL.sx, y: handL.sy, d: handL.zz },
      handR: { sx: handR.sx, x: handR.sx, y: handR.sy, d: handR.zz },
    };
  }

  return {
    M, load, ready: () => loaded, error: () => loadErr,
    lightsFrom, scalePose, boundsOf: p => bounds[p], anchorsOf, handOf,
    drawTop, draw3d, drawPreview,
    faceActive: () => faceOn,   /* R19 : le dernier rendu a-t-il peint la texture visage ? */
    /* R17 : diagnostic probe-r17 — état interne du vestiaire : clé en cache,
       contenu du masque (sum > 0 = rempli), erreur GL, localisations. */
    _dbg: () => ({
      key: garKey, loaded: !!loaded, rest: !!restPos,
      n: garArr ? garArr.length : 0,
      sum: garArr ? Math.round(garArr.reduce((a, b) => a + b, 0)) : -1,
      err: gl ? gl.getError() : -9,
      uTop: !!(loc && loc.uTopC), uBot: !!(loc && loc.uBotC),
      aGar: !!(loc && loc.aGar >= 0), cvW: cv ? cv.width : -1,
    }),
    /* R17 : diagnostic probe-r17 — réécriture ciblée : "u" = uniformes
       seuls (dernières couleurs), "b" = bufferData seul, "ub" = les deux.
       Retourne getError() après écriture. */
    _dbgRepose: m => {
      if (!gl || !garB || !lastTC) return -1;
      if (m === "u" || m === "ub") {
        gl.uniform3f(loc.uTopC, lastTC[0] / 255, lastTC[1] / 255, lastTC[2] / 255);
        gl.uniform3f(loc.uBotC, lastBC[0] / 255, lastBC[1] / 255, lastBC[2] / 255);
      }
      if (m === "b" || m === "ub") {
        gl.bindBuffer(gl.ARRAY_BUFFER, garB);
        gl.bufferData(gl.ARRAY_BUFFER, garArr, gl.STATIC_DRAW);
      }
      return gl.getError();
    },
    // R15 : déformations exposées pour les sondes node (tools/_r15-*.js
    // évaluent ce fichier hors navigateur et appliquent POSE_CHAINS)
    sm, rotZP, rotAxisP, bendSeated, bendArms, bendArmsCrossed, bendLying,
    POSE_CHAINS, POSE_ANCHORS,
  };
})();