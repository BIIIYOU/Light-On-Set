// R13d — MANNEQUIN : modèle de base unique du sujet (plan 2D + vue 3D).
// Calibration « Tan T-Pose Mannequin » (Meshy, CC0 — R13c, tools/_r13c-sdf.js
// PARAM h/f) : ratios de la stature H repris EXACTEMENT (h ÷1,846, f ÷1,720).
// Conventions moteur CONSERVÉES (le mannequin s'ancrera sur elles, jamais
// l'inverse) :
//   - ligne des yeux = Light.headHeightOf(subj) — moteur lumière intact ;
//   - tête : crâne centré sur la ligne des yeux, ry = R = 1,15×headR,
//     rx = 0,73·R (ratio crâne mannequin 0,72) + mâchoire fuseau au menton ;
//   - épaules : el.shoulders = envergure métrique (m), deltoïdes aux bouts ;
//   - repère local : x droite, y depuis le sol, z avant (visage +z) ;
//   - projection 2,5D : X→scaleX, Y→scaleY, Z→scaleX×0,22 (comme proj()).
// dims()      → squelette métrique (tête, torse, bras/jambes articulés, traits)
// topShapes() → formes du plan (vue de dessus, mètres, +x = avant)
// drawTop()   → dessin du plan (repère tourné du caller)
// draw3d()    → rendu 2,5D oblique du corps + traits (nez/oreilles/yeux/bouche)
'use strict';

const Mannequin = (() => {

  /* ---------- calibration (ratios de H — PARAM _r13c-sdf.js) ----------
     Traits : repère LOCAL TÊTE du SDF (origine au centre du crâne, menton
     −headH/2), converti ici en repère LIGNE DES YEUX : h eyeY +0,010,
     f +0,009 → trait_y(yeux) = PARAM − eyeY. */
  const CAL = {
    homme: {
      headH: 0.1430, headW: 0.0515, headD: 0.0585,
      eyeCal: 0.9339,                // hauteur des yeux du mannequin calibré / H
      chinDrop: 0.0769,              // yeux → menton
      neckR: 0.0369, neckZ: -0.0054,
      shoulderY: 0.8234, chestY: 0.7367, waistY: 0.6284,
      hipY: 0.5525, crotchY: 0.4875, kneeY: 0.2844, ankleY: 0.0731,
      chestRX: 0.0867, chestRZ: 0.0639,
      waistRX: 0.0666, waistRZ: 0.0520,
      hipRX: 0.0953, hipRZ: 0.0639,
      deltR: 0.0303,
      upArm: 0.1706, foreArm: 0.1463, hand: 0.0948,
      upArmR1: 0.0255, upArmR2: 0.0206, foreR1: 0.0222, foreR2: 0.0152,
      hipX: 0.0477, thighR1: 0.0406, thighR2: 0.0298, kneeR: 0.0298,
      calfR: 0.0282, ankleR: 0.0173, calfBulge: 0.0217,
      footL: 0.0894, footW: 0.0227, footH: 0.0206,
      breast: 0, breastX: 0.0358, breastY: 0.0244, breastZ: 0.0498,
      buttR: 0.0336, buttZ: -0.0433,
      armA: 20,                       // pose A par défaut (deg depuis verticale)
      // traits (repère ligne des yeux, ratios H)
      eyeX: 0.0195, eyeR: 0.0079, socketR: 0.0130, eyeZ: 0.0460,
      browY: 0.0141, browR: 0.0065, browZ: 0.0455,
      noseY: -0.0206, noseZ: 0.0661, noseTipR: 0.0089,
      alaX: 0.0079, alaR: 0.0051,
      mouthY: -0.0390, lipW: 0.0108, lipR: 0.0046,
      earY: -0.0098, earH: 0.0152, earX: 0.97,
    },
    femme: {
      headH: 0.1453, headW: 0.0523, headD: 0.0599,
      eyeCal: 0.9325,
      chinDrop: 0.0779,
      neckR: 0.0349, neckZ: -0.0052,
      shoulderY: 0.8244, chestY: 0.7372, waistY: 0.6308,
      hipY: 0.5552, crotchY: 0.4895, kneeY: 0.2860, ankleY: 0.0733,
      chestRX: 0.0872, chestRZ: 0.0640,
      waistRX: 0.0640, waistRZ: 0.0512,
      hipRX: 0.1093, hipRZ: 0.0698,
      deltR: 0.0302,
      upArm: 0.1715, foreArm: 0.1483, hand: 0.0959,
      upArmR1: 0.0250, upArmR2: 0.0203, foreR1: 0.0221, foreR2: 0.0151,
      hipX: 0.0488, thighR1: 0.0477, thighR2: 0.0337, kneeR: 0.0302,
      calfR: 0.0279, ankleR: 0.0174, calfBulge: 0.0221,
      footL: 0.0901, footW: 0.0227, footH: 0.0209,
      breast: 0.0337, breastX: 0.0384, breastY: 0.0262, breastZ: 0.0500,
      buttR: 0.0419, buttZ: -0.0488,
      armA: 20,
      eyeX: 0.0198, eyeR: 0.0081, socketR: 0.0134, eyeZ: 0.0471,
      browY: 0.0145, browR: 0.0064, browZ: 0.0459,
      noseY: -0.0209, noseZ: 0.0657, noseTipR: 0.0087,
      alaX: 0.0079, alaR: 0.0051,
      mouthY: -0.0395, lipW: 0.0105, lipR: 0.0048,
      earY: -0.0093, earH: 0.0151, earX: 0.97,
    },
  };

  const D2R = Math.PI / 180;
  const femOf = subj => (subj && subj.sex === "femme") ? CAL.femme : CAL.homme;

  /* rectangle arrondi (rr interne — render.js a le sien, chargé après) */
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------- squelette métrique ----------
     subj  : { height, shoulders, headR, sex, pose, seat?, arms }
     eyeY  : hauteur des yeux (Light.headHeightOf — appelant la passe)
     seatH : hauteur d'assise (m, 0 si debout)
     R     : convention tête (1,15×headR) — conservée pour les ancrages
             existants (rim, portés, lunettes, m3d) et le crâne. */
  function dims(subj, eyeY, seatH) {
    const C = femOf(subj);
    const H = (subj && subj.height) || 1.72;
    const m = v => v * H;                       // ratio → mètres
    const headR = (subj && subj.headR) || 0.105;
    const R = 1.15 * headR;
    const shSpan = (subj && subj.shoulders) || 0.46;
    const deltR = m(C.deltR);
    // deltoïdes aux bouts de l'envergure (CAL shoulderX = repère silhouette
    // du mannequin calibré ; l'envergure utilisateur prime)
    const shoulderX = Math.max(deltR * 0.8, shSpan / 2 - deltR);

    /* Ancrage vertical du corps : les hauteurs CAL sont absolues (stature),
       la ligne des yeux vient du moteur (headHeightOf — tête « flottante »
       debout, abaissée de seatH+height−1,03 assis). dy fait PENDRE le torse
       sous la tête : épaules = eyeY − chute CAL, bassin ≈ assise en posture
       assise. La tête et les traits restent ancrés sur eyeY. */
    const dy = eyeY - m(C.eyeCal);

    const g = {
      C, H, R, headR, eyeY, dy,
      seatH: seatH || 0,
      fem: C === CAL.femme,
      shSpan, shoulderX, deltR,
      // tête (m) — crâne centré sur la ligne des yeux
      headCy: eyeY,
      headRx: 0.73 * R, headRy: R, headRz: m(C.headD),
      chinY: eyeY - m(C.chinDrop),
      headTopY: eyeY + R,
      neckR: m(C.neckR), neckZ: m(C.neckZ),
      // torse (hauteurs CAL + dy)
      shoulderY: m(C.shoulderY) + dy,
      chestY: m(C.chestY) + dy, chestRX: m(C.chestRX), chestRZ: m(C.chestRZ),
      waistY: m(C.waistY) + dy, waistRX: m(C.waistRX), waistRZ: m(C.waistRZ),
      hipY: m(C.hipY) + dy, hipRX: m(C.hipRX), hipRZ: m(C.hipRZ),
      crotchY: m(C.crotchY) + dy, kneeY: m(C.kneeY) + dy, ankleY: m(C.ankleY) + dy,
      breast: m(C.breast), breastX: m(C.breastX), breastY: m(C.breastY), breastZ: m(C.breastZ),
      buttR: m(C.buttR), buttZ: m(C.buttZ),
      // membres (rayons métriques)
      upArm: m(C.upArm), foreArm: m(C.foreArm), hand: m(C.hand),
      upArmR1: m(C.upArmR1), upArmR2: m(C.upArmR2),
      foreR1: m(C.foreR1), foreR2: m(C.foreR2),
      hipX: m(C.hipX), thighR1: m(C.thighR1), thighR2: m(C.thighR2),
      kneeR: m(C.kneeR), calfR: m(C.calfR), ankleR: m(C.ankleR),
      calfBulge: m(C.calfBulge),
      footL: m(C.footL), footW: m(C.footW), footH: m(C.footH),
    };

    /* bras : articulations (pose bas | leves) × posture (debout | assis) */
    const arms = (subj && subj.arms === "leves") ? "leves" : "bas";
    const assis = (subj && subj.pose === "assis") || seatH > 0;
    g.armsPose = arms;
    g.assis = assis;
    const sa = Math.sin(C.armA * D2R), ca = Math.cos(C.armA * D2R);
    const shX = shoulderX;                      // point d'épaule = centre deltoïde
    const shY = g.shoulderY - deltR * 0.2;
    if (arms === "leves") {
      /* mains devant : coudes écartés, avant-bras avancés et légèrement bas */
      const elZ = g.upArm * 0.42;
      g.arm = {
        sh: [shX, shY, 0],
        el: [shX + sa * g.upArm * 1.05, shY - ca * g.upArm * 0.55, elZ],
        wr: [shX + sa * g.upArm * 0.75, shY - g.upArm * 0.62, elZ + g.foreArm * 0.72],
      };
    } else {
      /* le long du corps, pose A (symétrique comme le SDF body()) */
      const reach = assis ? 0.62 : 1.0;         // assis : mains vers l'assise
      const ex = shX + sa * g.upArm, ey = shY - ca * g.upArm;
      g.arm = {
        sh: [shX, shY, 0],
        el: [ex, ey, 0],
        wr: [ex + sa * g.foreArm * reach, ey - ca * g.foreArm * reach, 0.004],
      };
    }
    // main : palette ovale dans le prolongement du bras (SDF body())
    g.armHand = {
      x: g.arm.wr[0] + sa * g.hand * 0.55,
      y: g.arm.wr[1] - ca * g.hand * 0.55,
      z: g.arm.wr[2] + 0.004,
      rx: g.hand * 0.30, ry: g.hand * 0.55, rz: 0.013,
    };

    /* jambes : debout (chaîne verticale) ou assis (cuisse avant sur l'assise,
       tibia vertical, pieds au sol ou repose-pieds) */
    const legs = [];
    const hipJY = g.hipY + 0.010;
    for (const s of [-1, 1]) {
      if (assis) {
        const seatY = g.seatH || 0.45;
        const kneeZ = 0.30;                     // genoux devant (fesse→genou)
        legs.push({
          s,
          hip: [s * g.hipX, hipJY, 0],
          knee: [s * (g.hipX + 0.008), seatY + g.kneeR * 0.9, kneeZ],
          ankle: [s * (g.hipX + 0.010), g.footH + 0.01, kneeZ + 0.03],
          footZ: kneeZ + 0.03 + g.footL * 0.30,
        });
      } else {
        // debout : cheville plantée au sol (le torse a bougé de dy, les pieds
        // restent au sol — la jambe s'ajuste, imperceptible à l'échelle app)
        legs.push({
          s,
          hip: [s * g.hipX, hipJY, 0],
          knee: [s * (g.hipX + 0.008), g.kneeY, 0.004],
          ankle: [s * (g.hipX + 0.010), g.footH + 0.012, -0.006],
          footZ: 0.038 + g.footL * 0.30,
        });
      }
    }
    g.legs = legs;

    /* traits du visage (ancrés sur la ligne des yeux, mètres) */
    g.face = {
      eyeX: m(C.eyeX), eyeR: m(C.eyeR), socketR: m(C.socketR), eyeZ: m(C.eyeZ),
      browY: eyeY + m(C.browY), browR: m(C.browR), browZ: m(C.browZ),
      noseY: eyeY + m(C.noseY), noseZ: m(C.noseZ), noseTipR: m(C.noseTipR),
      alaX: m(C.alaX), alaR: m(C.alaR),
      mouthY: eyeY + m(C.mouthY), lipW: m(C.lipW), lipR: m(C.lipR),
      earY: eyeY + m(C.earY), earH: m(C.earH), earX: g.headRx * C.earX,
      chinY: g.chinY,
    };
    return g;
  }

  /* ---------- plan : formes du sujet vu de dessus (mètres).
     Repère plan du caller : +x local = AVANT (nez), +y = latéral.
     Méformes dérivées du MÊME squelette que la vue 3D. */
  function topShapes(subj, eyeY, seatH) {
    const g = dims(subj, eyeY, seatH);
    return { g, shapes: topFromG(g) };
  }
  function topFromG(g) {
    const headDz = 0.010;                       // centre crâne 1 cm avant (SDF)
    return {
      // torse : latéral = envergure, avant-arrière = profondeur cage+deltoïdes
      torso: { lat: g.shSpan / 2, dep: g.chestRZ + g.deltR * 0.55 },
      // hanches : débord latéral sous le torse, légèrement arrière
      hips: { lat: g.hipRX, dep: g.hipRZ, dz: -0.004 },
      // tête : ellipse crâne (latéral headRx × profondeur headRz), avant
      head: { lat: g.headRx, dep: g.headRz, dz: headDz },
      // nez : coin saillant avant (base dans la tête, pointe au-delà)
      nose: { z0: headDz + g.headRz * 0.5, z1: headDz + g.face.noseZ + g.face.noseTipR * 0.6, w: g.face.alaX + g.face.alaR },
      // oreilles : deux bosses latérales
      ears: { x: g.face.earX, r: g.face.earH * 0.55, dz: -0.006 },
    };
  }

  /* ---------- dessin du plan (repère déjà tourné par le caller) ----------
     opt : { S (px/m), g, mannequin, shirt, skin }. Retourne hr (rayon tête
     px, ancrage des glyphes portés existants). */
  function drawTop(ctx, opt) {
    const g = opt.g, t = topFromG(g), S = opt.S;
    const man = !!opt.mannequin;
    /* Hanches (derrière, débord latéral) */
    ctx.fillStyle = man ? "#98a0ac" : (opt.shirt || "#5a6472");
    ctx.beginPath();
    ctx.ellipse(t.hips.dz * S, 0, t.hips.dep * S, t.hips.lat * S, 0, 0, Math.PI * 2);
    ctx.fill();
    /* Torse : épaules (latéral y) × cage (avant-arrière x) */
    ctx.fillStyle = man ? "#98a0ac" : (opt.shirt || "#5a6472");
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, t.torso.dep * S, t.torso.lat * S, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    /* Tête : ellipse crâne (profondeur x × largeur y), décalage avant */
    const hx = t.head.dz * S;
    ctx.fillStyle = man ? "#c6ccd7" : (opt.skin || "#c9a284");
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(hx, 0, t.head.dep * S, t.head.lat * S, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    /* Oreilles : deux bosses latérales */
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(hx + t.ears.dz * S, s * t.ears.x * S, Math.max(1.4, t.ears.r * S), 0, Math.PI * 2);
      ctx.fill();
    }
    /* Nez : triangle saillant (+x = avant), comme le plan historique */
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.beginPath();
    ctx.moveTo(t.nose.z0 * S, -t.nose.w * S);
    ctx.lineTo(t.nose.z0 * S, t.nose.w * S);
    ctx.lineTo(t.nose.z1 * S, 0);
    ctx.closePath();
    ctx.fill();
    /* hr : ancrage des glyphes portés (référence historique 1,25×headR) */
    return Math.max(g.headR * 1.25 * S, 6);
  }

  /* ---------- rendu 2,5D (vue 3D de la scène) ----------
     opt : { cx, floorY, scaleX, scaleY, g, amb, shadeFn,
             man3 (argile), skin, shirt, pants, shoe }
     Dessine corps + traits, du plus loin au plus près. Cheveux, rim, barbe,
     lunettes, portés, siège et flèche restent à render.js (ancrages
     headY/headR/m3d inchangés). Retourne les ancrages { headY, headR, shY,
     shW, hipY, seatY, pose } pour m3d. */
  function draw3d(ctx, opt) {
    const g = opt.g;
    const sx = opt.scaleX, sy = opt.scaleY;
    const P = (X, Y, Z) => ({
      x: opt.cx + X * sx,
      y: opt.floorY - Y * sy + (Z || 0) * sx * 0.22,
    });
    const sh = (hex, f) => {
      const s = opt.shadeFn || (typeof Render !== "undefined" && Render.shade);
      return s ? s(hex, f) : hex;
    };
    const amb = opt.amb == null ? 0.7 : opt.amb;
    const skinL = 0.44 + 0.56 * amb, shirtL = 0.40 + 0.60 * amb;
    const man3 = !!opt.man3;
    const skinC = man3 ? "#c6ccd7" : (opt.skin || "#c9a284");
    const shirtC = man3 ? "#98a0ac" : (opt.shirt || "#5a6472");
    const pantsC = man3 ? "#8b93a0" : (opt.pants || "#3a3f4a");
    const shoeC = man3 ? "#7d8492" : (opt.shoe || "#22252c");
    const skinD = sh(skinC, skinL * 0.88);      // cou, oreilles, côté ombré
    const skinF = sh(skinC, skinL);
    const shirtD = sh(shirtC, shirtL * 0.86);
    const shirtF = sh(shirtC, shirtL);
    const pantsD = sh(pantsC, 0.45 + 0.55 * amb);
    const pantsF = sh(pantsC, 0.52 + 0.55 * amb);

    /* capsule : trait épais à bouts arrondis (rayons en px scaleY) */
    const cap = (a, b, r1, r2, col) => {
      const A = P(a[0], a[1], a[2]), B = P(b[0], b[1], b[2]);
      ctx.strokeStyle = col;
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(2, ((r1 + r2) / 2) * sy * 2);
      ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
    };
    const ball = (c, r, col) => {
      const C = P(c[0], c[1], c[2]);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(C.x, C.y, Math.max(1.5, r * sy), 0, Math.PI * 2); ctx.fill();
    };

    /* — jambes (derrière le torse) — */
    for (const L of g.legs) {
      cap(L.hip, L.knee, g.thighR1, g.thighR2, L.s < 0 ? pantsD : pantsF);
      ball(L.knee, g.kneeR, L.s < 0 ? pantsD : pantsF);
      cap(L.knee, L.ankle, g.calfR, g.ankleR, L.s < 0 ? pantsD : pantsF);
      // pied : boîte arrondie (largeur latérale, avant en profondeur)
      const F = P(L.ankle[0], g.footH * 0.55, L.footZ);
      ctx.fillStyle = L.s < 0 ? sh(shoeC, 0.85 + 0.15 * amb) : shoeC;
      rr(ctx, F.x - g.footW * sx * 1.15, F.y - g.footH * sy * 0.5,
        g.footW * sx * 2.3, g.footH * sy + g.footL * sx * 0.11, g.footW * sx * 0.7);
      ctx.fill();
    }

    /* — torse : silhouette lisse épaules→cage→taille→bassin — */
    const shYm = g.shoulderY - g.deltR * 0.2;   // ligne d'épaule (m)
    const armX = g.shoulderX;                   // centre deltoïde (bout = shSpan/2)
    const hipYm = g.assis ? Math.max(g.hipY - 0.06, g.seatH + 0.02) : g.hipY - 0.02;
    const shP = P(0, shYm, 0), chP = P(0, g.chestY, 0), waP = P(0, g.waistY, 0), hiP = P(0, hipYm, 0);
    ctx.fillStyle = shirtF;
    ctx.beginPath();
    ctx.moveTo(shP.x - armX * sx, shP.y);
    // côté gauche : épaule → cage → taille → hanche
    ctx.bezierCurveTo(
      shP.x - (armX + g.deltR * 0.15) * sx, shP.y + (chP.y - shP.y) * 0.25,
      chP.x - g.chestRX * sx * 1.02, chP.y - (chP.y - shP.y) * 0.15,
      chP.x - g.chestRX * sx, chP.y);
    ctx.bezierCurveTo(
      chP.x - g.chestRX * sx, chP.y + (waP.y - chP.y) * 0.55,
      waP.x - g.waistRX * sx * 1.15, waP.y - (waP.y - chP.y) * 0.25,
      waP.x - g.waistRX * sx, waP.y);
    ctx.bezierCurveTo(
      waP.x - g.waistRX * sx, waP.y + (hiP.y - waP.y) * 0.45,
      hiP.x - g.hipRX * sx * 1.05, hiP.y - (hiP.y - waP.y) * 0.30,
      hiP.x - g.hipRX * sx, hiP.y);
    ctx.lineTo(hiP.x + g.hipRX * sx, hiP.y);
    // côté droit (miroir)
    ctx.bezierCurveTo(
      hiP.x + g.hipRX * sx * 1.05, hiP.y - (hiP.y - waP.y) * 0.30,
      waP.x + g.waistRX * sx * 1.15, waP.y - (waP.y - chP.y) * 0.25,
      waP.x + g.waistRX * sx, waP.y);
    ctx.bezierCurveTo(
      waP.x + g.waistRX * sx * 1.15, waP.y + (waP.y - chP.y) * 0.0,
      chP.x + g.chestRX * sx, chP.y + (waP.y - chP.y) * 0.55,
      chP.x + g.chestRX * sx, chP.y);
    ctx.bezierCurveTo(
      chP.x + g.chestRX * sx * 1.02, chP.y - (chP.y - shP.y) * 0.15,
      shP.x + (armX + g.deltR * 0.15) * sx, shP.y + (chP.y - shP.y) * 0.25,
      shP.x + armX * sx, shP.y);
    // encolure : creux central (convention buste R12)
    ctx.quadraticCurveTo(opt.cx, shP.y + g.R * sy * 0.38, shP.x - armX * sx, shP.y);
    ctx.closePath();
    ctx.fill();
    // deltoïdes (boules aux bouts de l'envergure)
    ball([-armX, shYm, 0], g.deltR, shirtD);
    ball([armX, shYm, 0], g.deltR, shirtF);
    // poitrine (femme) : deux formes sur la cage
    if (g.breast > 0) {
      ball([-g.breastX, g.chestY + g.breastY, g.breastZ], g.breast, shirtF);
      ball([g.breastX, g.chestY + g.breastY, g.breastZ], g.breast, sh(shirtC, shirtL * 1.07));
    }
    // col V légèrement éclairci (convention buste R12)
    ctx.fillStyle = sh(shirtC, shirtL * 1.22);
    ctx.beginPath();
    ctx.moveTo(opt.cx - g.R * sx * 0.52, shP.y - g.R * sy * 0.10);
    ctx.lineTo(opt.cx, shP.y + g.R * sy * 0.44);
    ctx.lineTo(opt.cx + g.R * sx * 0.52, shP.y - g.R * sy * 0.10);
    ctx.closePath();
    ctx.fill();

    /* — bras — */
    for (const s of [-1, 1]) {
      const A = {
        sh: [s * g.arm.sh[0], g.arm.sh[1], g.arm.sh[2]],
        el: [s * g.arm.el[0], g.arm.el[1], g.arm.el[2]],
        wr: [s * g.arm.wr[0], g.arm.wr[1], g.arm.wr[2]],
      };
      // haut du bras : manche jusqu'au coude
      cap(A.sh, A.el, g.upArmR1, g.upArmR2, s < 0 ? shirtD : shirtF);
      // avant-bras : peau (avant-bras nu comme le SDF)
      cap(A.el, A.wr, g.foreR1 * 0.92, g.foreR2, s < 0 ? sh(skinC, skinL * 0.92) : skinF);
      // main : palette ovale
      const Hd = P(s * g.armHand.x, g.armHand.y, g.armHand.z);
      ctx.fillStyle = s < 0 ? sh(skinC, skinL * 0.92) : skinF;
      ctx.beginPath();
      ctx.ellipse(Hd.x, Hd.y, Math.max(2, g.armHand.rx * sy), Math.max(2, g.armHand.ry * sy),
        0, 0, Math.PI * 2);
      ctx.fill();
    }

    /* — cou — */
    const nkT = P(0, g.chinY + 0.040, g.neckZ - 0.004);
    const nkB = P(0, g.shoulderY - 0.050, g.neckZ + 0.006);
    ctx.strokeStyle = skinD;
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(3, g.neckR * sy * 2);
    ctx.beginPath(); ctx.moveTo(nkT.x, nkT.y); ctx.lineTo(nkB.x, nkB.y); ctx.stroke();

    /* — tête : oreilles, crâne, mâchoire — */
    const fc = g.face;
    for (const s of [-1, 1]) {                  // oreilles (derrière le crâne)
      const E = P(s * fc.earX, fc.earY, -g.headRz * 0.05);
      ctx.fillStyle = skinD;
      ctx.beginPath();
      ctx.ellipse(E.x, E.y, fc.earH * sy * 0.34, fc.earH * sy, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const HC = P(0, g.headCy, 0);
    ctx.fillStyle = skinF;                      // crâne (ry = R, rx = 0,73·R)
    ctx.beginPath();
    ctx.ellipse(HC.x, HC.y, g.headRx * sy, g.headRy * sy, 0, 0, Math.PI * 2);
    ctx.fill();
    // mâchoire : fuseau du crâne au menton (structure mannequin)
    const jawW = g.headRx * 0.78;
    const chP3 = P(0, fc.chinY, 0);
    ctx.beginPath();
    ctx.moveTo(HC.x - jawW * sy, HC.y + g.headRy * sy * 0.25);
    ctx.quadraticCurveTo(HC.x - jawW * sy * 0.72, chP3.y, HC.x, chP3.y);
    ctx.quadraticCurveTo(HC.x + jawW * sy * 0.72, chP3.y, HC.x + jawW * sy, HC.y + g.headRy * sy * 0.25);
    ctx.closePath();
    ctx.fill();

    /* — traits (TOUS les modèles : nez, oreilles, bouche, yeux) — */
    // sourcils : barres fines
    ctx.strokeStyle = man3 ? "rgba(60,66,78,0.55)" : "rgba(30,22,16," + (0.45 + 0.30 * amb) + ")";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1, fc.browR * sy * 2);
    for (const s of [-1, 1]) {
      const bY = P(0, fc.browY, 0).y;
      ctx.beginPath();
      ctx.moveTo(opt.cx + s * (fc.eyeX - fc.eyeR * 1.4) * sx, bY + fc.browR * sy * 0.4);
      ctx.lineTo(opt.cx + s * (fc.eyeX + fc.eyeR * 1.6) * sx, bY - fc.browR * sy * 0.5);
      ctx.stroke();
    }
    // yeux : orbite + globe + pupille
    for (const s of [-1, 1]) {
      const E = P(s * fc.eyeX, g.eyeY, fc.eyeZ);
      ctx.fillStyle = man3 ? sh(skinC, skinL * 0.90) : sh(skinC, skinL * 0.86);
      ctx.beginPath();
      ctx.ellipse(E.x, E.y, fc.socketR * sy, fc.socketR * sy * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = man3 ? "#dfe4ec" : "rgba(232,228,222," + (0.75 + 0.25 * amb) + ")";
      ctx.beginPath();
      ctx.ellipse(E.x, E.y, fc.eyeR * sy * 1.15, fc.eyeR * sy * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = man3 ? "#565e6e" : "rgba(28,20,15," + (0.6 + 0.4 * amb) + ")";
      ctx.beginPath();
      ctx.arc(E.x, E.y, fc.eyeR * sy * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    // nez : arête lumineuse (saillie) + bout + ailes
    const nT = P(0, fc.browY - 0.010, 0.004);
    const nB = P(0, fc.noseY, fc.noseZ);
    ctx.strokeStyle = sh(skinC, skinL * 1.08);
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1.5, fc.noseTipR * sy * 1.1);
    ctx.beginPath(); ctx.moveTo(nT.x, nT.y); ctx.lineTo(nB.x, nB.y); ctx.stroke();
    ball([0, fc.noseY, fc.noseZ], fc.noseTipR, sh(skinC, skinL * 1.05));
    for (const s of [-1, 1]) ball([s * fc.alaX, fc.noseY - 0.004, fc.noseZ - 0.008], fc.alaR, skinD);
    // bouche : lèvres (stroke arrondi) + pli
    const mY = P(0, fc.mouthY, 0).y;
    ctx.strokeStyle = man3 ? "rgba(88,94,106,0.8)" : sh(skinC, skinL * 0.62);
    ctx.lineWidth = Math.max(1.2, fc.lipR * sy * 1.9);
    ctx.beginPath();
    ctx.moveTo(opt.cx - fc.lipW * sx, mY - fc.lipR * sy * 0.4);
    ctx.quadraticCurveTo(opt.cx, mY + fc.lipR * sy * 0.9, opt.cx + fc.lipW * sx, mY - fc.lipR * sy * 0.4);
    ctx.stroke();

    /* ancrages pour m3d / cheveux / rim (render.js) */
    return {
      headY: HC.y, headR: g.R * sy,
      shY: shP.y, shW: armX * sx,
      hipY: hiP.y, seatY: g.assis ? opt.floorY - g.seatH * sy : null,
      pose: g.assis ? "assis" : "debout",
    };
  }

  return { CAL, dims, topShapes, topFromG, drawTop, draw3d };
})();