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

  /* ═══════════════ SHADERS ═══════════════ */

  const VS = `
attribute vec3 aPos;
attribute vec3 aNrm;
attribute vec2 aUv;
uniform mat4 uModel;
uniform mat4 uVP;
uniform mat3 uNRM;
varying vec3 vW;
varying vec3 vN;
varying vec2 vT;
void main() {
  vec4 w = uModel * vec4(aPos, 1.0);
  vW = w.xyz;
  vN = uNRM * aNrm;
  vT = aUv;
  gl_Position = uVP * w;
}`;

  const FS = `
precision mediump float;
varying vec3 vW;
varying vec3 vN;
varying vec2 vT;
uniform sampler2D uTex;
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
      uModel: gl.getUniformLocation(prog, "uModel"),
      uVP: gl.getUniformLocation(prog, "uVP"),
      uNRM: gl.getUniformLocation(prog, "uNRM"),
      uTex: gl.getUniformLocation(prog, "uTex"),
      uUvS: gl.getUniformLocation(prog, "uUvS"),
      uUvO: gl.getUniformLocation(prog, "uUvO"),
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
    gl.uniform2f(loc.uUvS, UV_S[0], UV_S[1]);
    gl.uniform2f(loc.uUvO, UV_O[0], UV_O[1]);
    gl.uniform1i(loc.uTex, 0);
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
      const bent = bendSeated(pos, nrm);
      bounds.assis = calcBounds(bent.pos);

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

      uploadPose("debout", pos, nrm);
      uploadPose("assis", bent.pos, bent.nrm);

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

  /* ═══════════════ ÉCHELLE + POSE ═══════════════
     s est résolu pour que la ligne des yeux du maillage tombe sur
     Light.headHeightOf(el) :
       debout : pieds à 0, yeux à eyeY·s = Hh        → s = Hh/eyeY
       assis  : hanche à seatH+0,02, yeux à Hh       → s = (Hh−seatH−0,02)/(eyeY−hipY)
     (debout, yOff = 0 ; assis, yOff descend toute la maille de
      hipY·s — d'où la résolution sur le segment hanche→yeux.)      */
  function scalePose(el, seatH) {
    const Hh = Light.headHeightOf(el);
    const assis = el.pose === "assis";
    const sh = assis ? (seatH || 0.45) : 0;
    const s = assis
      ? Math.max(0.2, (Hh - sh - 0.02) / (M.eyeY - M.hipY))
      : Math.max(0.2, Hh / M.eyeY);
    const yOff = assis ? (sh + 0.02) - M.hipY * s : 0;
    return { s, yOff, assis, pose: assis ? "assis" : "debout" };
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

  /* Rendu commun : viewport w×h, clear, uniforms, drawElements */
  function renderAt(w, h, vp, model, nrm3, lights, amb, ambC, gain, pose) {
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, uvB);
    gl.enableVertexAttribArray(loc.aUv);
    gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxB);
    bindPose(pose);
    gl.uniformMatrix4fv(loc.uModel, false, model);
    gl.uniformMatrix4fv(loc.uVP, false, vp);
    gl.uniformMatrix3fv(loc.uNRM, false, nrm3);
    setLights(lights, amb, ambC, gain);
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
     Retourne les ancrages { headY, headR, shY, shW, hipY, seatY, pose }. */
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
    renderAt(W, H, vp, model, nrmMat(0), lights, opt.amb, opt.ambC, opt.gain, pose);
    // dest : canvas entier en unités de base (sous translate(ox,oy)+scale(k))
    ctx.drawImage(cv, -ox / k, -oy / k, W / (dpr * k), H / (dpr * k));
    // ancrages (unités de base, comme Mannequin.draw3d)
    const P = (X, Y, Z) => ({
      x: opt.cx + X * scaleX,
      y: opt.floorY - (Y * s + yOff) * scaleY + (Z || 0) * s * scaleX * 0.22,
    });
    const headP = P(0, M.eyeY, 0);
    const shP = P(0, M.shoulderY, 0);
    const hipP = P(0, M.hipY, 0);
    return {
      headY: headP.y, headR: M.headRx * s * scaleY,
      shY: shP.y, shW: M.spanX * 0.245 * s * scaleX,
      waistRX: M.waistRX * s * scaleY,
      hipY: hipP.y,
      seatY: assis ? opt.floorY - seatH * scaleY : null,
      pose: assis ? "assis" : "debout",
      stature: M.H * s * scaleY,
      mesh: true,
    };
  }

  /* ═══════════════ APERÇU (visualisateur, perspective) ═══════════════
     opt : { cx, cy, R, turn, camH, headH, dSubj, fovV, fr (cadre px CSS),
             scene, subj, info, dpr, amb, ambC, gain, pose, seatH, W, H }
     Caméra de niveau à (0, camH, dSubj) dans le repère sujet, regard −Z,
     fov vertical fovV ; le point (0, headH, 0) (yeux) tombe à cy.
     rotY = −turn (le maillage tourne avec l'azimuth caméra).
     Retourne { eyes: [{sx, x, y, d}], headPx, pxm } pour dbg3d/sondes. */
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
    const rotY = -(opt.turn || 0);
    const model = modelMat(s, 0, yOff, 0, rotY);
    const nrm3 = nrmMat(rotY);
    const lights = opt._lights || lightsFrom(opt.scene, el, opt.info);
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
    const eyeL = proj(-M.headRx * 0.72 * s, (M.eyeY * s + yOff), M.headRz * 0.86 * s);
    const eyeR = proj(M.headRx * 0.72 * s, (M.eyeY * s + yOff), M.headRz * 0.86 * s);
    const headTop = proj(0, M.headTop * s + yOff, 0);
    return {
      eyes: [
        { sx: eyeL.sx, x: eyeL.sx, y: eyeL.sy, d: eyeL.zz },
        { sx: eyeR.sx, x: eyeR.sx, y: eyeR.sy, d: eyeR.zz },
      ],
      headPx: M.headRx * s * pxm, headTopY: headTop.sy, pxm,
    };
  }

  return {
    M, load, ready: () => loaded, error: () => loadErr,
    lightsFrom, scalePose, boundsOf: p => bounds[p],
    drawTop, draw3d, drawPreview,
  };
})();