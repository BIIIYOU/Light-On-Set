/* ═══════════════════════════════════════════════════════════
   Light on set — lighting.js : moteur lumière
   · CCT → RGB, intensité (loi inverse du carré)
   · cônes de faisceau, occultation (segments / polygones)
   · ombres portées projetées au sol (homothétie 3D→sol)
   · contributions sur le visage (key / fill / rim)
   · réflecteurs passifs, carte de chaleur
   ═══════════════════════════════════════════════════════════ */
"use strict";

const Light = (() => {

  const D2R = Math.PI / 180;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* ─────────── Couleur ─────────── */
  /* Approximation de Tanner Helland : CCT (K) → RGB [0..1] */
  function cctToRGB(k) {
    const t = clamp(k, 1000, 40000) / 100;
    let r, g, b;
    if (t <= 66) { r = 255; } else { r = 329.6987 * Math.pow(t - 60, -0.1332); }
    if (t <= 66) { g = 99.4708 * Math.log(t) - 161.1196; }
    else { g = 288.1221 * Math.pow(t - 60, -0.0755); }
    if (t >= 66) { b = 255; }
    else if (t <= 19) { b = 0; }
    else { b = 138.5177 * Math.log(t - 10) - 305.0448; }
    return [clamp(r, 0, 255) / 255, clamp(g, 0, 255) / 255, clamp(b, 0, 255) / 255];
  }

  /* Couleur effective d'une lumière : CCT × gélatine × couleur RVB (modèles color) */
  function lightColor(el) {
    const model = DATA.lightById[el.modelId];
    let rgb = cctToRGB(el.cct);
    const gel = DATA.gelById[el.gel];
    if (gel) rgb = [rgb[0] * gel.rgb[0], rgb[1] * gel.rgb[1], rgb[2] * gel.rgb[2]];
    if (model && model.color && el.rgbMode) {
      rgb = [el.r[0], el.r[1], el.r[2]];
    }
    return rgb;
  }

  /* ─────────── Gel → CCT estimé (2026-12-20) ───────────
     Balaye le locus de Planck (cctToRGB, normalisés) et retient la
     température la plus proche de la couleur filtrée. 0 = pas de gel. */
  function cctOfRGB(rgb) {
    const mx = Math.max(rgb[0], rgb[1], rgb[2]);
    if (mx <= 0) return 0;
    const n = [rgb[0] / mx, rgb[1] / mx, rgb[2] / mx];
    let best = 5600, bd = 1e9;
    for (let t = 1800; t <= 12000; t += 25) {
      const c = cctToRGB(t);
      const cm = Math.max(c[0], c[1], c[2]) || 1;
      const d = Math.abs(n[0] - c[0] / cm) + Math.abs(n[1] - c[1] / cm) + Math.abs(n[2] - c[2] / cm);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }
  function gelCCT(el) {
    const g = DATA.gelById[el.gel];
    if (!g || g.id === "none" || el.rgbMode) return 0;
    const src = cctToRGB(el.cct);
    return cctOfRGB([src[0] * g.rgb[0], src[1] * g.rgb[1], src[2] * g.rgb[2]]);
  }
  function cssRGB(rgb, a) {
    return "rgba(" + Math.round(rgb[0] * 255) + "," + Math.round(rgb[1] * 255) + "," + Math.round(rgb[2] * 255) + "," + (a === undefined ? 1 : a) + ")";
  }
  /* "#rrggbb" → [r,g,b] 0..1 (couleurs des pratiques §5.3) */
  function hexRGB(h) {
    return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  }

  /* ─────────── Ciel solaire (2026-12-24, étude Blushtools) ───────────
     Blushtools photométrie du soleil : 90 000 cd clair, 45 000 voilé,
     15 000 couvert → facteur direct 1 / 0,5 / 1/6. Ciel ambiant 7 500 K :
     20 000 cd contre 90 000 en plein soleil → 22 % du clair. M (dureté
     d'ombre) : 0,18 clair, 0,45 voilé, 0,85 couvert. */
  const SUNF = { clear: 1, hazy: 0.5, overcast: 1 / 6 };
  const SUNM = { clear: 0.18, hazy: 0.45, overcast: 0.85 };

  /* Chantier B (2026-12-25) : ciel & météo de scène (scene.weather).
     sun = facteur direct soleil · sky = coupole ambiante · beam =
     lisibilité des faisceaux au rendu (virées de lumière dans les
     voiles) · ground = albédo du sol pour le renvoi vers le sujet
     (pluie : sol détrempé réfléchissant 0,28, neige 0,8 ; 0 = pas de
     renvoi sol). Réglage « Salle » (modal room). */
  const WXF = {
    none: { sun: 1,    sky: 1,    beam: 1,    ground: 0 },
    haze: { sun: 0.72, sky: 0.85, beam: 1.9,  ground: 0 },
    fog:  { sun: 0.5,  sky: 0.7,  beam: 2.8,  ground: 0 },
    rain: { sun: 0.55, sky: 0.8,  beam: 1.5,  ground: 0.28 },
    snow: { sun: 0.65, sky: 0.9,  beam: 1.35, ground: 0.8 },
  };

  /* ─────────── Paramètres résolus d'une lumière ─────────── */
  function resolve(el, weather) {
    const wf = WXF[weather] || WXF.none;
    const model = DATA.lightById[el.modelId];
    const mod = DATA.modById[el.modifier] || DATA.modById.bare;
    const gel = DATA.gelById[el.gel] || DATA.gelById.none;

    /* Faisceau (it11) : le modificateur à spread défini prime (bol 60°,
       snoot 12°, grille…) ; sinon l'optic du luminaire. Le curseur ne
       règle que les optiques zoomables — model.zoom (DLH4 4,5–48°) ou
       mod.zoom (it12 : Fresnel Ray 15–45°, Mini Fresnel 15–30°) : un 60d
       équipé d'un bol de réflexion a un faisceau figé, pas un curseur.
       Battons : narrow ×0,75 (champ déclaré jusque-là jamais lu). */
    let spread = mod.spread > 0 ? mod.spread : model.beam;
    const spreadBase = spread;   /* avant override zoom — pour le rendement */
    if (el.beamOverride > 0 && (model.zoom || mod.zoom)) {
      const zr = model.zoom || mod.zoom;
      spread = clamp(el.beamOverride, zr[0], zr[1]);
    }
    if (mod.narrow) spread *= mod.narrow;
    if (mod.diffusion) spread = Math.min(spread * 1.5, 350);

    const gain = mod.gain; // la soie absorbe de moitié : voir lumens
    let lumens = model.watts * model.lmw * (el.power / 100) * gel.trans * (el.silk ? 0.5 : 1);

    const tiltR = el.tilt * D2R;
    let dir, axis;
    if (model.sun) {
      /* Soleil (§5.2, 2026-12-20) : azimut (cap où le soleil SE TROUVE)
         + hauteur → direction de propagation ; rot/tilt inutiles. */
      const az = (+el.sunAz || 0) * D2R;
      const alt = Math.min(89, Math.max(2, +el.sunAlt || 35)) * D2R;
      dir = { x: -Math.cos(az), y: -Math.sin(az) };
      axis = { x: dir.x * Math.cos(alt), y: dir.y * Math.cos(alt), z: -Math.sin(alt) };
    } else {
      dir = { x: Math.cos(el.rot), y: Math.sin(el.rot) };
      /* Axe 3D du faisceau (z vers le haut) */
      axis = { x: dir.x * Math.cos(tiltR), y: dir.y * Math.cos(tiltR), z: -Math.sin(tiltR) };
    }

    /* Ω : angle solide du cône (stéradians) — la concentration
       angulaire est portée par Ω, PLUS par le gain du modificateur
       (qui ne porte que la rétention de flux). Calibré constructeur :
       LS 600d nu 105° 100 % → 23 187 lx@1m vs 22 150 Aputure (+4,7 %). */
    const omega = Math.max(0.02, 2 * Math.PI * (1 - Math.cos(spread * D2R / 2)));

    /* Rendement zoom (2026-12-24, étude Blushtools) : les cd mesurés d'un
       fresnel zoomable montent ×4,6 entre 45° et 15° (LS 1200x : 725 200 /
       157 290 cd), pas ×8,9 que donnerait la seule conservation du flux —
       l'optique perd au focus serré. Exposant 0,33 sur le rapport Ω (calé
       sur ces deux points) : Φ_eff = Φ × (Ω_zoom/Ω_base)^0,33. */
    if (el.beamOverride > 0 && (model.zoom || mod.zoom)) {
      const omBase = Math.max(0.02, 2 * Math.PI * (1 - Math.cos(spreadBase * D2R / 2)));
      lumens *= Math.pow(omega / omBase, 0.33);
    }

    return {
      el, model, mod, gel,
      x: el.x, y: el.y, h: model.sun ? 8 : el.height,   /* h virtuel du soleil */
      lumens, spread, spreadR: spread * D2R,
      gain, size: mod.size, omega,
      color: lightColor(el),
      dir, axis, sun: !!model.sun,
      /* Ciel (2026-12-24) : état + facteur direct + éclairement ambiant.
         skyE proportionnel à la puissance (le « power » du soleil est son
         rhéostat) ; 0,222 = ciel Blushtools 20 000 cd / 90 000 cd clair. */
      sunCond: model.sun ? (SUNF[el.sunCond] ? el.sunCond : "clear") : "",
      sunF: model.sun ? (SUNF[el.sunCond] || 1) * wf.sun : 1,
      skyE: model.sun && el.sunSky !== false ? lumens / omega * 0.222 * wf.sky : 0,
      /* Lobe de déborder (2026-12-24, Blushtools Sd) : têtes à lentille
         (fresnel, flash, tungsten — Dedolight) → 0,8 % linéaire jusqu'à
         60°. Panneaux et tubes (demi-angle ≥ 45°) : couverts par la
         gaussienne elle-même, pas de lobe. */
      spill: (model.kind === "fresnel" || model.kind === "flash" || model.kind === "tungsten")
        ? [0.008, 60] : null,
      /* Point d'impact au sol de l'axe */
      poolDist: model.sun ? 400 : (tiltR > 0.02 ? el.height / Math.tan(tiltR) : 400),
    };
  }

  /* Intensité lumineuse (lux « relatifs ») en un point 3D. */
  function intensityAt(R, px, py, pz) {
    /* Soleil parallèle (§5.2) : E constante, pas de loi inverse du carré */
    if (R.sun) return R.lumens * R.gain / R.omega * (R.sunF || 1);
    const dx = px - R.x, dy = py - R.y, dz = pz - R.h;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < 0.04) return 0;
    const d = Math.sqrt(d2);
    /* Facteur hors-axe (2026-12-24, Blushtools Xs) : gaussienne — mi-hauteur
       au bord du faisceau (s = écart/demi-angle), 6 % à 2×, nulle au-delà ;
       lobe de déborder linéaire dessous (0,8 % à l'axe, 0 à 60°). Avant :
       1 plein dans le cône, rampe linéaire sur 25°, rien au-delà.
       Faisceaux ≥ 170° (lanterne) : plat à 1, comme Blush. */
    const cosA = (dx * R.axis.x + dy * R.axis.y + dz * R.axis.z) / d;
    const ang = Math.acos(clamp(cosA, -1, 1));
    const half = R.spreadR / 2;
    let cone;
    if (R.spread >= 170) cone = 1;
    else {
      const s = ang / Math.max(half, 2 * D2R);
      cone = s <= 2 ? Math.exp(-Math.LN2 * s * s) : 0;
      const sp = R.spill;
      if (sp && ang < sp[1] * D2R) cone = Math.max(cone, sp[0] * (1 - ang / (sp[1] * D2R)));
    }
    if (cone <= 0) return 0;
    /* Loi inverse du carré dans le cône : E = Φ·gain·cone/(Ω·d²).
       (Avant it8 : 2π hémisphérique — un faisceau de 10° était dilué
       comme une lanterne 330° et les grilles paraissaient faibles.) */
    return R.lumens * R.gain * cone / (R.omega * d2);
  }

  /* ─────────── Géométrie des occultateurs ───────────
     Polygone d'emprise au sol + hauteur du sommet.        */
  const FURN_H = {
    "sofa2":0.82, "armchair":0.85, "chair":0.9, "coffee-table":0.45, "table":0.75,
    "round-table":0.75, "desk":0.75, "podium":0.95, "bookshelf":1.9, "plant":1.3,
    "rug":0.015, "cyclorama":2.5, "black-wall":2.5, "monitor":1.35,
    "stool":0.55, "stool-haut":0.9,
  };
  const GEAR_H = {
    "reflector":1.15, "flag":1.7, "floppy":1.9, "scrim":1.9, "tripod":null /* hauteur variable */,
    "boom":null, "mic-stand":1.45, "apple-box":0.3, "sandbag":0.16, "cart":0.95,
    /* it10 : drapeaux, scrims et cadres diffusion */
    "flag-44":1.8, "flag-22":1.5, "scrim-full":2.6, "scrim-half":2.0, "frame-diff":1.6,
    /* R11 : cutter bash — drapeau incliné sur C-stand (coupe basse) */
    "cutter-bash":1.7,
    /* §5.3 pratiques : hauteur du corps (le pied ne bloque pas la tête) */
    "lampe-chevet":0.62, "neon":1.80, "tube-ledo":1.35, "guirlande":1.05,
    /* §5.10 chemins/câbles : nappe plate, posée au sol */
    "nappe-cables":0.03,
    /* redo Blushtools : prise murale (plaque basse, n'occulte rien) */
    "outlet-16":0.30, "outlet-32":0.30,
    /* redo Blushtools P4a : rigging (truss/goalpost overhead, obstruction
       partielle via transmit), mouvement au sol, note = annotation (0,01 :
       sous le seuil 0,02 → n'occulte jamais), élec lourde opaque */
    "truss-3":3.60, "goalpost":3.00, "track-3":0.05, "jib":1.80, "slider-1":0.35,
    "note-flchee":0.01, "gen-plant":1.10, "gen-truck":1.80, "distro-6":0.45, "distro-12":0.45,
  };

  function rotPts(pts, cx, cy, rot) {
    const c = Math.cos(rot), s = Math.sin(rot);
    return pts.map(p => ({ x: cx + p.x * c - p.y * s, y: cy + p.x * s + p.y * c }));
  }
  function rectPts(w, d) {
    return [{ x:-w/2, y:-d/2 }, { x:w/2, y:-d/2 }, { x:w/2, y:d/2 }, { x:-w/2, y:d/2 }];
  }
  function circlePts(r, n) {
    const out = [];
    for (let i = 0; i < (n || 20); i++) {
      const a = i / (n || 20) * Math.PI * 2;
      out.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return out;
  }

  /* Liste des occultateurs de la scène.
     opts : { ignore:Set(ids), forFace:bool }               */
  function occluders(scene, opts) {
    opts = opts || {};
    const ignore = opts.ignore || new Set();
    const list = [];
    for (const el of scene.elements) {
      if (ignore.has(el.id)) continue;
      let pts = null, topH = 0, trans = 1;
      switch (el.kind) {
        case "subject": {
          const r = el.shoulders * 0.5;
          pts = rotPts(circlePts(r * 0.92, 18), el.x, el.y, el.rot);
          topH = el.height * 0.97;
          trans = 0;
          break;
        }
        case "furniture": {
          const d = DATA.furnById[el.defId];
          if (!d) break;
          if (d.shape === "circle") {
            pts = rotPts(circlePts(el.w / 2, 18), el.x, el.y, el.rot);
          } else if (d.shape === "cyc") {
            /* (#6) la profondeur de l'ÉLÉMENT (el.d — l'inspecteur la propose
               pour tout le mobilier et le rendu 2D l'utilise), pas du catalogue */
            pts = rotPts(rectPts(el.w, el.d), el.x, el.y, el.rot);
          } else {
            pts = rotPts(rectPts(el.w, el.d), el.x, el.y, el.rot);
          }
          topH = FURN_H[el.defId] !== undefined ? FURN_H[el.defId] : 0.8;
          if (d.alpha) topH = 0.015;
          /* Tapis à plat : transmet ; plante : feuillage partiel ; reste opaque */
          trans = d.alpha ? 1 : (el.defId === "plant" ? 0.7 : 0);
          break;
        }
        case "gear": {
          const shape = DATA.GEAR_SHAPE[el.defId];
          if (shape === "boom") {
            /* Bras orienté : segment épais de `arm` m */
            const a = el.rot;
            const tip = { x: el.x + Math.cos(a) * el.arm, y: el.y + Math.sin(a) * el.arm };
            const nx = -Math.sin(a) * 0.05, ny = Math.cos(a) * 0.05;
            pts = [
              { x: el.x + nx, y: el.y + ny }, { x: tip.x + nx, y: tip.y + ny },
              { x: tip.x - nx, y: tip.y - ny }, { x: el.x - nx, y: el.y - ny },
            ];
            topH = el.height;
            trans = 0.85;              /* tube fin : obstruction partielle */
            break;
          }
          if (shape === "tripod") {
            pts = rotPts(circlePts(el.w / 2, 12), el.x, el.y, el.rot);
            topH = el.height;
            trans = 0.85;
            break;
          }
          if (shape === "micstand") {
            pts = rotPts(circlePts(0.22, 12), el.x, el.y, el.rot);
            topH = el.height;
            trans = 0.85;
            break;
          }
          if (shape === "cstand") {
            /* it10 : C-stand / combo — base au sol, tube presque transparent */
            pts = rotPts(circlePts(0.16, 10), el.x, el.y, el.rot);
            topH = el.height || 2.1;
            trans = 0.85;
            break;
          }
          /* Réflecteur (disque ou panneau) : tranche fine orientée */
          const gdO = DATA.gearById[el.defId];
          const isReflO = gdO && gdO.bounce;
          const w = el.w, dpt = isReflO ? (gdO.ph ? Math.min(el.d, 0.14) : 0.14) : el.d;
          pts = rotPts(rectPts(w, dpt), el.x, el.y, el.rot);
          /* R2 : le tissu block suit el.height (row Hauteur de l'inspecteur,
             défaut = ph du catalogue) ; le reste garde GEAR_H */
          topH = isReflO ? (el.height || gdO.ph || 1.3)
            : ((gdO && gdO.block === 1 && !gdO.bounce && el.height) ? el.height : (GEAR_H[el.defId] || 1.5));
          trans = 0;                   /* opaque : drapeau, panneau, réflecteur, boîte… */
          /* it10 : transmission lue sur la DÉF (soies, scrims, cadres diffusion),
             plus seulement l'ancien id « scrim » codé en dur */
          if (gdO && gdO.transmit !== undefined) trans = el.transmit !== undefined ? el.transmit : gdO.transmit;
          break;
        }
      }
      if (pts && topH > 0.02) {
        let ox = 0, oy = 0;
        for (const p of pts) { ox += p.x; oy += p.y; }
        list.push({ id: el.id, el, pts, topH, trans, cx: ox / pts.length, cy: oy / pts.length });
      }
    }
    return list;
  }

  /* ─────────── Occlusion par segment ───────────
     Renvoie la transmission le long du segment (1 = libre,
     0.55 = traversée d'une soie, 0 = plein obstacle).
     za/zb : hauteurs aux deux bouts du segment — si fournies,
     un rayon qui passe AU-DESSUS du sommet ne bloque pas.  */
  function segIntersectsPoly(a, b, poly) {
    /* Test segment–polygone : une arête coupe, ou un bout est dedans */
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      if (segSeg(a.x, a.y, b.x, b.y, p.x, p.y, q.x, q.y)) return true;
    }
    return pointInPoly(b, poly) || pointInPoly(a, poly);
  }
  function segSeg(ax, ay, bx, by, cx, cy, dx, dy) {
    const o1 = sgn(ax, ay, bx, by, cx, cy);
    const o2 = sgn(ax, ay, bx, by, dx, dy);
    const o3 = sgn(cx, cy, dx, dy, ax, ay);
    const o4 = sgn(cx, cy, dx, dy, bx, by);
    return o1 !== o2 && o3 !== o4;
  }
  function sgn(ax, ay, bx, by, px, py) {
    const v = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    return v > 1e-9 ? 1 : v < -1e-9 ? -1 : 0;
  }
  function pointInPoly(p, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
      if ((yi > p.y) !== (yj > p.y) && p.x < (xj - xi) * (p.y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function transmission(scene, ax, ay, bx, by, occ, za, zb) {
    let trans = 1;
    const ex = bx - ax, ey = by - ay;
    const len2 = ex * ex + ey * ey || 1;
    for (const o of occ) {
      if (!segIntersectsPoly({ x: ax, y: ay }, { x: bx, y: by }, o.pts)) continue;
      /* Test de hauteur : le rayon passe-t-il au-dessus du sommet ? */
      if (za !== undefined && zb !== undefined) {
        let t = ((o.cx - ax) * ex + (o.cy - ay) * ey) / len2;
        t = clamp(t, 0, 1);
        if (za + (zb - za) * t > o.topH + 0.02) continue;
      }
      trans = Math.min(trans, o.trans);
      if (trans <= 0) return 0;
    }
    return trans;
  }

  /* ─────────── Contributions sur le visage ─────────── */
  /* Hauteur des yeux : debout = stature − 1,6×headR ; assis =
     assise 0,45 + buste → yeux ~1,14 m pour 1,72 m de stature
     (sommet ~1,35 m). La posture change TOUTE la géométrie
     lumière→visage (élévation, incidence, occultation).
     R15 : allongé sur le dos — les yeux à 0,264 m dans la maille
     déformée (bendLying), échelle naturelle s = stature/1,8465 →
     yeux ≈ 0,143×stature (≈ 0,25 m pour 1,72 m). Bras bas / bras
     croisés : tête debout, même valeur que debout.            */
  function headHeightOf(subj) {
    if (subj.pose === "assis" || subj.pose === "assisBrasBas") {
      /* Nuit 2026-12-20 : hauteur d'assise au choix (seatH du mobilier :
         tabouret 0,46 — bar 0,75 — canapé 0,42…) ou chaise générique
         0,45. Yeux = assise + buste : seatH + stature − 1,03 — la chaise
         0,45 conserve la valeur it8 (1,72 − 0,58 = 1,14 m). */
      const sf = subj.seat ? DATA.furnById[subj.seat] : null;
      return ((sf && sf.seatH) || 0.45) + subj.height - 1.03;
    }
    if (subj.pose === "allonge") return subj.height * (0.264 / 1.8465);
    return subj.height - subj.headR * 1.6;
  }
  function headPoint(subj) {
    return { x: subj.x, y: subj.y, z: headHeightOf(subj) };
  }

  /* ─────────── Ouvertures du plateau (chantier D, 2026-12-25) ──
     Fenêtres et portes dans les murs du rectangle : le jour qui entre.
     Chaque ouverture donne deux contributions — le CIEL vu à travers
     (dome filtré par la vitre, directionnelle) et le PATCH DE SOLEIL
     direct quand le rayon tête→soleil traverse l'ouverture (portée par
     le premier soleil allumé de la scène). Rectangle uniquement : un
     plan importé (room.pts) masque les ouvertures (README). */
  const WIN_N = { n: [0, -1], e: [1, 0], s: [0, 1], o: [-1, 0] };  /* normales extérieures */
  const WIN_LBL = { n: "N", e: "E", s: "S", o: "O" };               /* N = haut du plan (cap 0) */

  /* Chantier F (2026-12-25) : transmission des cheveux au contre-jour.
     Une masse chevelue capte une partie de la lumière (absorption +
     diffusion) : le rim qui la traverse est atténué ou amplifié selon la
     coupe — ras (cuir chevelu, 0,94) aux boucles/afro volumineuses
     (1,06-1,10, la lumière rebondit dans la masse). V1 : table figée
     par style (ids DATA.HAIRS), modulation ±6 % autour de 1. */
  const HAIR_TX = {
    court: 1, "mi-long": 1.04, long: 1.08, carre: 1.02, pixie: 0.98,
    boucle: 1.06, afro: 1.10, chignon: 1, queue: 1, ras: 0.94,
  };

  /* Étendue latérale [a0,a1] (mètres) le long du mur + coordonnée du mur. */
  function winSpan(scene, o) {
    const { w, h } = scene.room;
    const horiz = o.mur === "n" || o.mur === "s";
    const c = o.pos * (horiz ? w : h);
    const half = o.larg / 2;
    return { a0: c - half, a1: c + half, ax: horiz ? "x" : "y",
             wall: horiz ? (o.mur === "n" ? 0 : h) : (o.mur === "o" ? 0 : w) };
  }

  /* Le rayon (origine → direction, vers l'extérieur) franchit-il le mur
     DANS l'ouverture ? Point de franchissement = plan du mur, latéral
     dans [a0,a1], z dans [bas, haut]. */
  function winPass(scene, o, hx, hy, hz, dx, dy, dz) {
    const sp = winSpan(scene, o);
    let t, lat;
    if (o.mur === "n") { if (dy >= -1e-9) return false; t = -hy / dy; lat = hx + dx * t; }
    else if (o.mur === "s") { if (dy <= 1e-9) return false; t = (scene.room.h - hy) / dy; lat = hx + dx * t; }
    else if (o.mur === "o") { if (dx >= -1e-9) return false; t = -hx / dx; lat = hy + dy * t; }
    else { if (dx <= 1e-9) return false; t = (scene.room.w - hx) / dx; lat = hy + dy * t; }
    if (t <= 0) return false;
    const z = hz + dz * t;
    return lat >= sp.a0 && lat <= sp.a1 && z >= o.bas - 1e-9 && z <= o.haut + 1e-9;
  }

  /* Résolveur du soleil de la scène (premier allumé), partagé. */
  function sunResolver(scene) {
    for (const L of scene.elements) {
      if (L.kind !== "light" || !L.on) continue;
      const R0 = resolve(L, scene.weather);
      if (R0.sun) return R0;
    }
    return null;
  }

  /* Jour d'UNE ouverture au point (x,y,z) :
     { o, skyLux, sunLux, trans, dx, dy, dz } — direction TÊTE→SOURCE
     (normalisée), sunLux > 0 seulement si le rayon vers le soleil sort
     par l'ouverture. trans = occultation ameublement le long du rayon. */
  function daylightAt(scene, o, RL, x, y, z, occ) {
    const wf = WXF[scene.weather] || WXF.none;
    const glass = o.type === "porte" ? 1 : 0.88;
    const areaF = clamp((o.larg * Math.max(0.3, o.haut - o.bas)) / 1.8, 0.25, 2.2);
    const skyBase = (RL && RL.skyE > 0) ? RL.skyE : 800 * wf.sky;
    const skyLux = skyBase * 0.6 * areaF;
    let dx, dy, dz;
    if (RL) {
      dx = -RL.axis.x; dy = -RL.axis.y; dz = -RL.axis.z;   /* vers le soleil */
    } else {
      const nn = WIN_N[o.mur] || WIN_N.n;
      dx = nn[0]; dy = nn[1]; dz = Math.tan(35 * D2R);     /* normale, hauteur 35° */
      const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    }
    const pass = winPass(scene, o, x, y, z, dx, dy, dz);
    const trans = pass ? transmission(scene, x, y, x + dx * 4, y + dy * 4, occ, z, z + dz * 4) : 0;
    let sunLux = 0;
    if (pass && RL) sunLux = RL.lumens * RL.gain / RL.omega * (RL.sunF || 1) * glass;
    return { o, skyLux, sunLux, trans, dx, dy, dz };
  }

  /* Contributions jour → visage : ciel (mou, 6 500 K) + patch soleil
     (dureté du soleil, 5 600 K). Incidence horizontale comme le soleil
     (rayon parallèle, virtual point à 4 m) ; derrière le sujet → rim 0,38. */
  function daylightContribs(scene, subj, occ) {
    const out = [];
    const rm = scene.room;
    if (!rm.ouvertures || !rm.ouvertures.length) return out;
    if (Array.isArray(rm.pts) && rm.pts.length >= 3) return out;
    const RL = sunResolver(scene);
    const hp = headPoint(subj);
    const n = { x: Math.cos(subj.rot), y: Math.sin(subj.rot) };
    for (const o of rm.ouvertures) {
      const d = daylightAt(scene, o, RL, hp.x, hp.y, hp.z, occ);
      if (d.trans <= 0.01) continue;
      const lbl = (o.type === "porte" ? "Porte " : "Fenêtre ") + (WIN_LBL[o.mur] || "?");
      const cosI = (d.dx * 4 * n.x + d.dy * 4 * n.y) / 4;
      const front = cosI > 0.05;
      const kInc = front ? cosI : -cosI * 0.38;
      if (kInc <= 0.01) continue;
      const softSun = RL ? (SUNM[RL.sunCond] != null ? SUNM[RL.sunCond] : 0.18) : 0.85;
      if (d.skyLux * kInc * d.trans > 0.5) {
        out.push({
          el: null, win: o, winName: lbl, lux: d.skyLux,
          level: d.skyLux * kInc * d.trans, trans: d.trans,
          role: front ? "front" : "rim", soft: 0.92,
          cosI: 0.5, elev: 35, dist: 4, relAngle: 0, color: cctToRGB(6500),
        });
      }
      if (d.sunLux * kInc * d.trans > 0.5) {
        out.push({
          el: null, win: o, winName: "Soleil · " + lbl, lux: d.sunLux,
          level: d.sunLux * kInc * d.trans, trans: d.trans,
          role: front ? "front" : "rim", soft: softSun,
          cosI: 0.5, elev: Math.asin(clamp(d.dz, -1, 1)) / D2R, dist: 4, relAngle: 0,
          color: cctToRGB(5600),
        });
      }
    }
    return out;
  }

  function faceContrib(scene, subj, lightEl, occ) {
    const R = resolve(lightEl, scene.weather);
    const hp = headPoint(subj);
    /* Normale du visage (orientation du sujet, horizontale) */
    const n = { x: Math.cos(subj.rot), y: Math.sin(subj.rot) };
    let dx, dy, dz, d3, trans;
    if (R.sun) {
      /* Soleil parallèle : point virtuel à 4 m le long de l'axe —
         incidence, élévation et rayon d'occultation parallèles à l'axe. */
      dx = -R.axis.x * 4; dy = -R.axis.y * 4; dz = -R.axis.z * 4;
      d3 = 4;
      trans = transmission(scene, hp.x, hp.y,
        hp.x - R.axis.x * 4, hp.y - R.axis.y * 4, occ,
        hp.z, hp.z - R.axis.z * 4);
      /* Chantier D : ouvertures — murs obturateurs : le direct du soleil
         n'atteint plus le visage en ciel ouvert, c'est le patch « Soleil ·
         Fenêtre » de daylightContribs (gated par winPass, × vitre) qui le
         porte — sans double comptage. Sol/murs/chaleur gardent le soleil
         « ciel ouvert » (approximation v1, README). Sans ouverture,
         comportement inchangé. */
      const ovsF = scene.room.ouvertures;
      if (ovsF && ovsF.length
          && !(Array.isArray(scene.room.pts) && scene.room.pts.length >= 3)) trans = 0;
    } else {
      dx = R.x - hp.x; dy = R.y - hp.y; dz = R.h - hp.z;
      d3 = Math.sqrt(dx * dx + dy * dy + dz * dz);
      trans = transmission(scene, hp.x, hp.y, R.x, R.y, occ, hp.z, R.h);
    }
    if (d3 < 0.05) return null;
    const cosI = (dx * n.x + dy * n.y) / d3;          ///incidence horizontale
    const sinE = dz / d3;                              //élévation
    const lux = intensityAt(R, hp.x, hp.y, hp.z);

    let level, role;
    if (cosI > 0.05) {
      level = lux * cosI * trans;
      role = "front";
    } else {
      /* Derrière le sujet → contre/rim atténué ; le rim traverse la
         chevelure : transmission de la coupe (Chantier F, HAIR_TX) */
      level = lux * (-cosI) * 0.38 * trans * (HAIR_TX[subj.hair] || 1);
      role = "rim";
    }
    /* Dureté d'ombre (it11) : taille angulaire apparente de la source vue
       de la tête. θ ≈ 2° (COB nu loin) → ombre nette ; θ ≥ 24° (box 90,
       lantern, réflecteur près) → ombre dissoute. C'est la géométrie réelle
       source/objet : le modificateur porte sa taille apparente (R.size).
       Soleil (2026-12-24) : son disque fait 0,5° — la dureté vient du CIEL
       (Blushtools M) : 0,18 clair, 0,45 voilé, 0,85 couvert. */
    const thDeg = 2 * Math.atan((R.size * 0.5) / Math.max(d3, 0.4)) / D2R;
    const soft = R.sun ? (SUNM[R.sunCond] != null ? SUNM[R.sunCond] : 0.18)
                       : clamp((thDeg - 2) / 22, 0, 1);
    /* Chantier F : teinte du rim par la chevelure. La lumière qui traverse
       des cheveux prend leur couleur — d'autant que la masse est foncée
       (elle rabote l'intensité, la teinte ressort). Blended sur la couleur
       de la source ; le liseré de l'aperçu et la table du bilan lisent
       déjà c.color, la teinte flow sans les toucher. */
    let colRim = R.color;
    if (role === "rim" && subj.hairColor && /^#[0-9a-f]{6}$/i.test(subj.hairColor)) {
      const hb = hexRGB(subj.hairColor);
      const lumH = clamp(0.3 * hb[0] + 0.59 * hb[1] + 0.11 * hb[2], 0, 1);
      const k = 0.30 + 0.35 * (1 - lumH);
      colRim = [R.color[0] * (1 - k) + hb[0] * k,
                R.color[1] * (1 - k) + hb[1] * k,
                R.color[2] * (1 - k) + hb[2] * k];
    }
    return {
      el: lightEl, R, lux, level, trans, role, soft,
      cosI, elev: Math.asin(clamp(sinE, -1, 1)) / D2R,
      /* Angle horizontal de la lumière vu du sujet, relatif à son orientation */
      relAngle: Math.atan2(dy, dx) - subj.rot,
      dist: d3,
      color: colRim,
    };
  }

  /* Réflecteurs passifs : reçoivent la lumière, renvoyent vers leur orientation. */
  function bounceContribs(scene, subj, occ) {
    const out = [];
    const heads = scene.elements.filter(e => e.kind === "light" && e.on);
    const resolvers = heads.map(L => resolve(L, scene.weather));
    for (const g of scene.elements) {
      const gdB = DATA.gearById[g.defId];
      if (g.kind !== "gear" || !gdB || !gdB.bounce) continue;
      /* Rendance réelle × 0,489 (ancre argent) : argent 0,92 → 0,45 ;
         blanc 0,85 → 0,42 ; or 0,68 → 0,33 ; diffusion 0,45 → 0,22 ;
         noir 0,05 → 0,024. L'or était PUNCHÉ (0,50) : un miroir doré
         renvoie moins que l'argent, il ne fait que teinter. */
      const surfGain = { argent: 0.45, blanc: 0.42, or: 0.33, noir: 0.024, diffusion: 0.22 }[g.surface] || 0.45;
      /* Teinte de la face : l'or réchauffe, les autres sont neutres */
      const surfTint = g.surface === "or" ? [1.0, 0.84, 0.64] : [1, 1, 1];
      /* Point de réception : centre du réflecteur à sa hauteur réelle
         (item 15, 2026-12-20) — disque : el.height (centre) ; panneau :
         la moitié de sa hauteur ; défaut ancien : 0,85 */
      const rp = { x: g.x, y: g.y, z: gdB.ph ? (g.height || gdB.ph) * 0.5 : (g.height || 0.85) };
      /* Le point de réception est AU CENTRE du réflecteur : il faut l'écarter
         de sa propre emprise, sinon son polygone bloque son propre renvoi */
      const occG = occ.filter(o => o.id !== g.id);
      let incident = 0, colSum = [0, 0, 0];
      for (const L of resolvers) {
        const lux = intensityAt(L, rp.x, rp.y, rp.z);
        if (lux <= 0) continue;
        /* Le réflecteur doit être éclairé dans sa face : la direction
           vers la lumière doit concorder avec son orientation rot */
        const fdx = L.x - rp.x, fdy = L.y - rp.y;
        const fd = Math.sqrt(fdx * fdx + fdy * fdy) || 1;
        const facing = (fdx / fd) * Math.cos(g.rot) + (fdy / fd) * Math.sin(g.rot);
        if (facing < -0.1) continue; // face arrière
        const t = transmission(scene, rp.x, rp.y, L.x, L.y, occG, rp.z, L.h);
        const c = lux * Math.max(0.3, facing) * t * surfGain;
        incident += c;
        colSum[0] += L.color[0] * c * surfTint[0];
        colSum[1] += L.color[1] * c * surfTint[1];
        colSum[2] += L.color[2] * c * surfTint[2];
      }
      if (incident <= 0) continue;
      /* Renvoi vers le sujet */
      const hp = headPoint(subj);
      /* Vecteur réflecteur → sujet (cône de renvoi) */
      const adx = hp.x - g.x, ady = hp.y - g.y, adz = hp.z - rp.z;
      const sd = Math.sqrt(adx * adx + ady * ady + adz * adz) || 1;
      const aim = (adx / sd) * Math.cos(g.rot) + (ady / sd) * Math.sin(g.rot);
      if (aim < 0) continue;
      /* Vecteur sujet → réflecteur (incidence sur le visage) */
      const sdx = g.x - hp.x, sdy = g.y - hp.y;
      const n = { x: Math.cos(subj.rot), y: Math.sin(subj.rot) };
      const sh = Math.sqrt(sdx * sdx + sdy * sdy) || 1;
      const cosI = (sdx / sh) * n.x + (sdy / sh) * n.y;
      if (cosI <= 0.02) continue;
      /* Renvoi calibré : un réflecteur argent bien placé dans le
         déborde d'une key doit donner ~20–40 % de fill.
         ×120 (avant it8) → ×64 : la physique Lambertienne donne
         ρ·A/(π·d²) ≈ 0,033-0,089 selon la taille du réflecteur —
         le facteur 120 gonflait le fill à ~2× la key (sonde it8 :
         réflecteur 94,7 % contre key 141,6 % à EXPO_REF 1450). */
      const level = incident * cosI * Math.pow(aim, 2) / (2 * Math.PI * sd * sd) * 64;
      /* Dureté d'ombre (it11) : la surface renvoyante EST la source —
         un réflecteur 1,1 m à 2 m (θ ≈ 31°) dissout complètement l'ombre. */
      const srcW = gdB.w || 1.0;
      const thB = 2 * Math.atan((srcW * 0.5) / Math.max(sd, 0.4)) / D2R;
      const softB = clamp((thB - 2) / 22, 0, 1);
      out.push({
        el: g, lux: incident, level, role: cosI > 0.2 ? "bounce" : "rim", soft: softB,
        color: [colSum[0] / incident, colSum[1] / incident, colSum[2] / incident],
        dist: sd, relAngle: Math.atan2(sdy, sdx) - subj.rot, elev: Math.asin(clamp(-adz / sd, -1, 1)) / D2R,
        bounceOf: g,
      });
    }
    return out;
  }

  /* ─────────── Rebonds des murs (2026-12-24, Blushtools) ───────────
     Chaque paroi du plateau donne 3 points d'échantillonnage (25/50/75 %
     de sa longueur, à 1,4 m de haut) : des patchs lambertiens éclairés
     par les lumières, qui renvoient vers la cible. Renvoi d'un patch :
     E = E_inc·ρ·A·cosθ_w·cosθ_P/(π·d²) avec A = (L/3)×2,5 m — la même
     physique que les réflecteurs mais le patch est explicite en m²
     (pas de facteur de calibration). Finitions (Blushtools gi) :
     blanc studio 0,55, gris 0,35, bois 0,30 (teinte chaude), noir 0,10. */
  const WALL_FIN = {
    blanc: { r: 0.55, tint: [1, 1, 1] },
    grise: { r: 0.35, tint: [1, 1, 1] },
    bois:  { r: 0.30, tint: [1.0, 0.93, 0.84] },
    noir:  { r: 0.10, tint: [1, 1, 1] },
  };
  const WALL_H = 1.4;    /* hauteur des points d'échantillonnage */
  const WALL_PH = 2.5;   /* hauteur du patch représenté */
  function wallBounceAt(scene, px, py, pz, nrm, occ) {
    const room = scene.room;
    const fin = WALL_FIN[room.fin] || WALL_FIN.blanc;
    const lights = scene.elements.filter(e => e.kind === "light" && e.on).map(L => resolve(L, scene.weather));
    if (!lights.length) return { level: 0, color: [0, 0, 0] };
    const walls = [
      { ax: 0, ay: 0, bx: room.w, by: 0, nx: 0, ny: 1 },
      { ax: 0, ay: room.h, bx: room.w, by: room.h, nx: 0, ny: -1 },
      { ax: 0, ay: 0, bx: 0, by: room.h, nx: 1, ny: 0 },
      { ax: room.w, ay: 0, bx: room.w, by: room.h, nx: -1, ny: 0 },
    ];
    let sum = 0;
    const col = [0, 0, 0];
    for (const wl of walls) {
      const Lw = Math.hypot(wl.bx - wl.ax, wl.by - wl.ay);
      for (let k = 1; k <= 3; k++) {
        const t = k / 4;
        const wx = wl.ax + (wl.bx - wl.ax) * t, wy = wl.ay + (wl.by - wl.ay) * t;
        /* mur → cible */
        const tx = px - wx, ty = py - wy, tz = pz - WALL_H;
        const d2 = tx * tx + ty * ty + tz * tz;
        if (d2 < 0.4) continue;
        const d = Math.sqrt(d2);
        /* le mur doit donner vers la cible (normale intérieure) */
        const cosW = (tx * wl.nx + ty * wl.ny) / d;
        if (cosW <= 0.05) continue;
        /* incidence sur la normale de la cible (visage) ; sans normale
           (mètre, sol) : hémisphère → 0,5 */
        const cosP = nrm ? -(tx * nrm.x + ty * nrm.y + tz * (nrm.z || 0)) / d : 0.5;
        if (cosP <= 0.02) continue;
        /* éclairement incident sur le patch (lumières + occlusion) */
        let eInc = 0;
        const cInc = [0, 0, 0];
        for (const L of lights) {
          const lux = intensityAt(L, wx, wy, WALL_H);
          if (lux <= 0) continue;
          const tr = transmission(scene, wx, wy, L.x, L.y, occ, WALL_H, L.h);
          if (tr <= 0) continue;
          const c = lux * tr;
          eInc += c;
          cInc[0] += L.color[0] * c; cInc[1] += L.color[1] * c; cInc[2] += L.color[2] * c;
        }
        if (eInc <= 0) continue;
        /* occlusion patch → cible */
        const tr2 = transmission(scene, wx, wy, px, py, occ, WALL_H, pz);
        if (tr2 <= 0) continue;
        const A = (Lw / 3) * WALL_PH;
        const e = eInc * fin.r * A * cosW * cosP / (Math.PI * d2);
        sum += e;
        /* Teinte de la finition appliquée au renvoi (bois chaud…) */
        col[0] += cInc[0] / eInc * e * fin.tint[0];
        col[1] += cInc[1] / eInc * e * fin.tint[1];
        col[2] += cInc[2] / eInc * e * fin.tint[2];
      }
    }
    /* Chantier B : renvoi du SOL (météo pluie / neige) — patches au sol,
       normale vers le haut, albédo WF.ground (0,28 détrempé / 0,8 neige).
       Météo « none » = pas de terme (références des sondes inchangées).
       Soleil : incidence sur le sol = sin(hauteur) comme le mètre. */
    const wfG = WXF[scene.weather];
    if (wfG && wfG.ground > 0) {
      const gp = [[room.w * 0.25, room.h * 0.25], [room.w * 0.75, room.h * 0.25],
                  [room.w * 0.25, room.h * 0.75], [room.w * 0.75, room.h * 0.75],
                  [room.w * 0.5, room.h * 0.5]];
      for (const [gx, gy] of gp) {
        const tx = px - gx, ty = py - gy, tz = pz;
        const d2 = tx * tx + ty * ty + tz * tz;
        if (d2 < 0.5) continue;
        const d = Math.sqrt(d2);
        const cosW = tz / d;                       /* le sol renvoie vers le haut */
        if (cosW <= 0.05) continue;
        const cosP = nrm ? -(tx * nrm.x + ty * nrm.y + tz * (nrm.z || 0)) / d : 0.5;
        if (cosP <= 0.02) continue;
        let eInc = 0;
        const cInc = [0, 0, 0];
        for (const L of lights) {
          let lux = intensityAt(L, gx, gy, 0);
          if (lux <= 0) continue;
          const tr = transmission(scene, gx, gy, L.x, L.y, occ, 0, L.h);
          if (tr <= 0) continue;
          if (L.sun) lux *= Math.abs(L.axis.z);
          const c = lux * tr;
          eInc += c;
          cInc[0] += L.color[0] * c; cInc[1] += L.color[1] * c; cInc[2] += L.color[2] * c;
        }
        if (eInc <= 0) continue;
        const tr2 = transmission(scene, gx, gy, px, py, occ, 0, pz);
        if (tr2 <= 0) continue;
        const A = (room.w * room.h) / gp.length;   /* patch = quint du sol */
        const e = eInc * wfG.ground * A * cosW * cosP / (Math.PI * d2);
        sum += e;
        col[0] += cInc[0] / eInc * e;
        col[1] += cInc[1] / eInc * e;
        col[2] += cInc[2] / eInc * e;              /* sol neutre (pas de teinte) */
      }
    }
    if (sum <= 0) return { level: 0, color: [0, 0, 0] };
    return { level: sum, color: [col[0] / sum, col[1] / sum, col[2] / sum] };
  }

  /* ─────────── Pratiques visibles (§5.3, 2026-12-20) ───────────
     Lampes de décor posées au plateau (GEAR avec champ emit) : source
     ponctuelle ISOTROPE — E = lm/(4π·d²), pas de faisceau ni de rot.
     « Petite contribution » comme le veut l'idée : 800 lm à 1,5 m
     ≈ 2,8 % d'exposition ; à 0,8 m ≈ 9,9 %. Les pratiques sont au
     centre de leur propre emprise : occP les retire de leur propre
     rayon (comme bounceContribs pour les réflecteurs).              */
  function practicalContribs(scene, subj, occ) {
    const out = [];
    const hp = headPoint(subj);
    const n = { x: Math.cos(subj.rot), y: Math.sin(subj.rot) };
    for (const g of scene.elements) {
      const gdP = DATA.gearById[g.defId];
      if (g.kind !== "gear" || !gdP || !gdP.emit || g.emitOn === false) continue;
      const eH = gdP.emit.h || 1.2;
      const dx = g.x - hp.x, dy = g.y - hp.y, dz = eH - hp.z;
      const d3 = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d3 < 0.3) continue;
      const occP = occ.filter(o => o.id !== g.id);
      const trans = transmission(scene, hp.x, hp.y, g.x, g.y, occP, hp.z, eH);
      if (trans <= 0) continue;
      const cosI = (dx * n.x + dy * n.y) / d3;
      const lux = gdP.emit.lm / (4 * Math.PI * d3 * d3);
      let level, role;
      if (cosI > 0.05) { level = lux * cosI * trans; role = "front"; }
      else { level = lux * (-cosI) * 0.38 * trans; role = "rim"; }
      const thDeg = 2 * Math.atan((gdP.w * 0.5) / Math.max(d3, 0.4)) / D2R;
      const col = hexRGB(gdP.emit.color || "#ffd9a8");
      out.push({
        el: g, R: { size: gdP.w, x: g.x, y: g.y, color: col },
        lux, level, trans, role, soft: clamp((thDeg - 2) / 22, 0, 1),
        cosI, elev: Math.asin(clamp(dz / d3, -1, 1)) / D2R,
        relAngle: Math.atan2(dy, dx) - subj.rot, dist: d3,
        color: col,
      });
    }
    return out;
  }

  /* ── Chemins/câbles (§5.10, 2026-12-20) ──
     Couloir caméra → sujet (0,9 m de large). Un élément de matériel POSÉ
     AU SOL (hauteur ≤ 0,35 m : nappe de câbles, sac de lest, apple-box…)
     dont un coin ou un milieu de bord croise le couloir → avertissement
     « risque de marche ». Le matériel sur pied est épargné (GEAR_H > 0,35) ;
     boom/trépied (GEAR_H null) retombent sur el.height. */
  const PATH_HALF = 0.45;
  function segDist(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const L2 = dx * dx + dy * dy || 1e-9;
    const t = clamp(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1);
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  }
  function pathWarnings(scene, subjId) {
    /* (#28) le couloir suit le sujet prévisualisé (subjId), sinon le premier */
    const subj = (subjId && scene.elements.find(e => e.kind === "subject" && e.id === subjId))
              || scene.elements.find(e => e.kind === "subject");
    const cams = scene.elements.filter(e => e.kind === "camera");
    const out = [];
    if (!subj || !cams.length) return out;
    for (const g of scene.elements) {
      if (g.kind !== "gear") continue;
      /* P4a : la note fléchée est une annotation posée au sol (0,01 m) —
         pas un obstacle, épargnée comme le matériel sur pied */
      if (DATA.GEAR_SHAPE[g.defId] === "note") continue;
      /* GEAR_H null (boom, trépied : hauteur variable) → el.height */
      const hRaw = GEAR_H[g.defId];
      const hgt = hRaw != null ? hRaw : (g.height != null ? g.height : 1.3);
      if (hgt > 0.35) continue;
      const pts = rotPts(rectPts(g.w || 0.5, g.d || 0.5), g.x, g.y, g.rot || 0);
      const mid = [
        { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
        { x: (pts[1].x + pts[2].x) / 2, y: (pts[1].y + pts[2].y) / 2 },
        { x: (pts[2].x + pts[3].x) / 2, y: (pts[2].y + pts[3].y) / 2 },
        { x: (pts[3].x + pts[0].x) / 2, y: (pts[3].y + pts[0].y) / 2 },
      ];
      for (const cam of cams) {
        let hit = false;
        for (const p of pts.concat(mid)) {
          if (segDist(p.x, p.y, cam.x, cam.y, subj.x, subj.y) < PATH_HALF) { hit = true; break; }
        }
        if (hit) { out.push({ el: g, cam }); break; }
      }
    }
    return out;
  }

  /* Normalisation : niveau → % d'exposition (calibré ~100 pour une key classique à 2,5 m).
     Recalé it8 avec la photométrie Ω : sonde node probe-it8, key démo
     (LS 600d 85 %, 2,52 m, cosI 0,662) à niveau 2 054 → 2 054/0,637 = 3 224
     pour viser 63,7 % (badge « correcte » conservé).                    */
  const EXPO_REF = 3224; // lux « unités » pour 100 %
  function toPct(level) { return level / EXPO_REF * 100; }

  /* Analyse complète d'un sujet : key / fill / rim / ratio. */
  function faceInfo(scene, subj) {
    const occ = occluders(scene, { ignore: new Set([subj.id]) });
    const contribs = [];
    for (const L of scene.elements) {
      if (L.kind !== "light" || !L.on) continue;
      const c = faceContrib(scene, subj, L, occ);
      if (c) contribs.push(c);
    }
    for (const c of bounceContribs(scene, subj, occ)) contribs.push(c);
    for (const c of practicalContribs(scene, subj, occ)) contribs.push(c);
    /* Chantier D : jour des ouvertures (ciel + patch soleil) */
    for (const c of daylightContribs(scene, subj, occ)) contribs.push(c);

    /* Ciel ambiant (2026-12-24, Blushtools) : hémisphère 7 500 K uniforme
       quand un soleil allumé porte skyE > 0. Plan vertical (le visage) :
       facteur de vue 0,5 ; plateau à ciel ouvert, pas de toit → pas
       d'occlusion. Contribution indépendante (rôle « amb ») : ne vole
       ni la key ni le fill. Un seul soleil pris en compte. */
    for (const L of scene.elements) {
      if (L.kind !== "light" || !L.on) continue;
      const RL = resolve(L, scene.weather);
      if (!RL.sun || !RL.skyE) continue;
      const hpS = headPoint(subj);
      const lvl = RL.skyE * 0.5;
      contribs.push({
        el: null, sky: true, R: RL, lux: RL.skyE, level: lvl, trans: 1,
        role: "amb", soft: 0.9, cosI: 0.5, elev: 90, dist: 4,
        relAngle: 0, color: cctToRGB(7500),
      });
      break;
    }

    /* Rebonds des murs (2026-12-24, Blushtools) : contribution fusionnée
       vers le visage (rôle « bounce » = frontish → fill possible). Patchs
       de 2,5 m à 2-4 m → ombres très douces. */
    const hpW = headPoint(subj);
    const nW = { x: Math.cos(subj.rot), y: Math.sin(subj.rot), z: 0 };
    const wb = wallBounceAt(scene, hpW.x, hpW.y, hpW.z, nW, occ);
    if (wb.level > 0) {
      contribs.push({
        el: null, wall: true, lux: wb.level, level: wb.level, trans: 1,
        role: "bounce", soft: 1, cosI: 0.5, elev: 0, dist: 3,
        relAngle: 0, color: wb.color,
      });
    }

    for (const c of contribs) c.pct = toPct(c.level);

    /* Rôles : la key est la contribution FRONTALLE la plus forte — un
       contre, si gros soit-il, découpe un rim et ne devient jamais la
       key (avec Ω, un contre au grid30 peut largement surpasser la key
       en pourcentage : l'ancien « tri = rôles » les inversait). Un front
       ≥ 8 % de la key = fill ; les autres = rim/ambiance. Sans aucun
       frontal, le plus fort fait office de key. */
    contribs.sort((a, b) => b.pct - a.pct);
    /* La key est une contribution FRONTALE (un contre ne devient jamais
       la key) ; à défaut, la plus forte. Les rebonds des murs ne sont
       candidats au FILL que s'ils pèsent ≥ 8 % — jamais key : à l'azimut
       215 le soleil seul renvoie ~15 % des murs et volait la key au rim
       (probe-soleil, reg19/reg20). Sous 8 % le renvoi garde son rôle
       « bounce » (ambiance). */
    const keyish = c => c.role === "front";
    const fillish = c => c.role === "front" || (c.role === "bounce" && c.pct >= 8);
    let key = contribs.find(keyish) || contribs[0] || null;
    let fill = null;
    for (const c of contribs) {
      if (c === key) { c.role = "key"; continue; }
      if (fillish(c)) {
        if (!fill && c.pct >= key.pct * 0.08) { fill = c; c.role = "fill"; }
        else c.role = "amb";
      }
    }
    const ratio = (key && fill && fill.pct > 0.5) ? key.pct / fill.pct : (key ? "∞" : 0);

    /* Dureté moyenne des ombres (it11) : pondérée par la contribution de
       chaque source — plusieurs lumières douces dissipent les ombres les
       unes des autres, une seule source dure les creuse. */
    let shW = 0, shSum = 0;
    for (const c of contribs) {
      if (c.pct <= 0.5 || typeof c.soft !== "number") continue;
      shW += c.pct; shSum += c.soft * c.pct;
    }
    const shSoft = shW > 0 ? shSum / shW : 0;
    return { key, fill, contribs, ratio, occ, shSoft };
  }

  /* ─────────── Mètre lux (2026-12-24, Blushtools) ───────────
     Point de mesure libre (outil 📏) : éclairement sur un plan
     horizontal (cos de l'élévation de chaque source), occlusion par
     source, ciel ambiant (hémisphère complet, facteur 1), rebonds des
     murs (cosP 0,5 sans normale), parts triées, ratio 1re/2e et
     T-stop au 1/50 s · ISO 800 (N = 2,8·√(total/EXPO_REF), même
     modèle qu'exposureEV). */
  function meterAt(scene, px, py, occ) {
    const MZ = 1.5;
    const rmoM = scene.room;
    const winGate = (rmoM.ouvertures && rmoM.ouvertures.length
        && !(Array.isArray(rmoM.pts) && rmoM.pts.length >= 3)) ? rmoM.ouvertures : null;
    const lights = scene.elements.filter(e => e.kind === "light" && e.on).map(L => resolve(L, scene.weather));
    const parts = [];
    let skyE = 0;
    for (const L of lights) {
      const lux = intensityAt(L, px, py, MZ);
      if (lux <= 0) continue;
      const dx = px - L.x, dy = py - L.y, dz = MZ - L.h;
      const d3 = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d3 < 0.2) continue;
      const tr = transmission(scene, px, py, L.x, L.y, occ, MZ, L.h);
      if (tr <= 0) continue;
      /* Chantier D : ouvertures — le direct du soleil au point de mesure
         passe par les ouvertures (parts « Soleil · Fenêtre », même règle
         que faceContrib : pas de double comptage) */
      if (L.sun && winGate) continue;
      /* Plan horizontal : cos d'incidence. Soleil parallèle = |axis.z|
         (sin de la hauteur) — pas le rapport au point virtuel h 8. */
      const cosH = L.sun ? Math.abs(L.axis.z) : Math.sqrt(dx * dx + dy * dy) / d3;
      const e = lux * cosH * tr;
      if (e <= 0) continue;
      parts.push({ name: L.el.name, lux: e, color: L.color });
      if (L.sun && L.skyE) skyE = L.skyE;
    }
    /* Chantier D : ouvertures — jour (plan horizontal, cos d'élévation) */
    const rmo = scene.room;
    if (rmo.ouvertures && rmo.ouvertures.length
        && !(Array.isArray(rmo.pts) && rmo.pts.length >= 3)) {
      const RLm = sunResolver(scene);
      for (const o of rmo.ouvertures) {
        const d = daylightAt(scene, o, RLm, px, py, MZ, occ);
        if (d.trans <= 0.01) continue;
        const cosH = Math.abs(d.dz);
        const lbl = (o.type === "porte" ? "Porte " : "Fenêtre ") + (WIN_LBL[o.mur] || "?");
        if (d.skyLux * cosH * d.trans > 0.5)
          parts.push({ name: lbl, lux: d.skyLux * cosH * d.trans, color: cctToRGB(6500) });
        if (d.sunLux > 0 && d.sunLux * cosH * d.trans > 0.5)
          parts.push({ name: "Soleil · " + lbl, lux: d.sunLux * cosH * d.trans, color: cctToRGB(5600) });
      }
    }
    parts.sort((a, b) => b.lux - a.lux);
    const wall = wallBounceAt(scene, px, py, MZ, null, occ);
    const total = parts.reduce((s, p) => s + p.lux, 0) + skyE + wall.level;
    const ratio = (parts.length > 1 && parts[1].lux > 0.01)
      ? parts[0].lux / parts[1].lux : (parts.length ? "∞" : 0);
    const tStop = total > 0 ? 2.8 * Math.sqrt(total / EXPO_REF) : 0;
    return { total, parts, sky: skyE, wall: wall.level, ratio, tStop };
  }

  /* ─────────── Ombres portées au sol ───────────
     Pour chaque lumière : projection homothétique de l'emprise
     de chaque occultateur (sommet à topH) sur le sol z=0.    */
  function floorShadows(scene, lightEl) {
    const R = resolve(lightEl, scene.weather);
    if (R.h <= 0.25) return [];
    const occ = occluders(scene, { ignore: new Set([lightEl.id]) });
    const out = [];
    for (const o of occ) {
      if (o.topH >= R.h - 0.05) continue; // sommet au-dessus de la source
      /* Matériel de RENVOI (réflecteurs, panneaux) : pas d'ombre au sol —
         c'est un retour de lumière, et son ombre tomberait justement sur la
         zone qu'il renvoie vers (le sujet). L'occlusion reste dans
         faceContrib/heatGrid (lumière → visage/sol), pas dans l'ombre portée. */
      const gdS = o.el && o.el.defId ? DATA.gearById[o.el.defId] : null;
      if (gdS && gdS.bounce) continue;
      /* R12 (2026-12-26, signalement 1) : plaques d'alimentation — prises,
         lunchbox, strips (topH ≤ 0,30 m, plaquées mur/sol) : pas d'ombre
         portée. Avant, TOUTES les lumières du plan en projetaient une corne
         disproportionnée (α ≈ 0,4 mesurée), même hors faisceau — une prise
         à 10,25 m de la lumière, dans le dos, en gardait une. */
      if (gdS && /^(outlet|distro|strip)/.test(o.el.defId)) continue;
      if (R.sun) {
        /* Projection parallèle (§5.2) : l'ombre mesure topH/tan(hauteur
           soleil) dans le sens de propagation (éloigne du soleil). */
        const altR = Math.asin(Math.min(1, Math.max(0.035, -R.axis.z)));
        const off = o.topH / Math.tan(altR);
        const projS = o.pts.map(p => ({ x: p.x + R.dir.x * off, y: p.y + R.dir.y * off }));
        /* Ciel (2026-12-24, Blushtools M) : couvert = soleil diffusé →
           ombre plus claire et plus douce : alpha ×(1−0,45·M), M = 0,18
           clair / 0,45 voilé / 0,85 couvert (avant : 0,38 et 0,06). */
        const Msun = SUNM[R.sunCond] != null ? SUNM[R.sunCond] : 0.18;
        const aBase = (o.trans > 0.4 && o.trans < 1) ? 0.21 : 0.38;
        out.push({ base: o.pts, proj: projS, alpha: aBase * (1 - 0.45 * Msun), k: 1, soft: Msun });
        continue;
      }
      const k = R.h / (R.h - o.topH);     // rapport d'agrandissement
      if (k > 14) continue;               // ombre démesurée (lumière rasante)
      const proj = o.pts.map(p => ({
        x: R.x + (p.x - R.x) * k,
        y: R.y + (p.y - R.y) * k,
      }));
      /* Opacité : liée à la distance et à la taille de la source
         (pénombre), puis amortie par la DIFFUSION (2026-12-20, item 8) :
         la taille angulaire de la source vue de l'occultateur (θ it11)
         dissout l'ombre — dôme 60, box, lanterne, soie — quand le COB nu
         la creuse. Les hauteurs entrent deux fois : k rapetisse l'ombre
         quand le pied monte ; dObs (distance 3D lumière → sommet de
         l'élément) module la taille angulaire de la source. */
      const cx = o.pts.reduce((s, p) => s + p.x, 0) / o.pts.length;
      const cy = o.pts.reduce((s, p) => s + p.y, 0) / o.pts.length;
      const dist = Math.hypot(cx - R.x, cy - R.y);
      const penumbra = (R.size * 0.5 + R.h * 0.12) / Math.max(dist, 0.5);
      const dObs = Math.hypot(dist, Math.max(0.3, R.h - o.topH));
      const thDeg = 2 * Math.atan((R.size * 0.5) / Math.max(dObs, 0.4)) / D2R;
      const softSrc = clamp((thDeg - 2) / 22, 0, 1);
      const alpha = clamp(0.42 - penumbra * 0.30, 0.06, 0.42)
                  * (1 - 0.55 * softSrc)
                  * (o.trans > 0.4 && o.trans < 1 ? 0.55 : 1);
      out.push({ base: o.pts, proj, alpha, k, soft: clamp(Math.max(penumbra, softSrc), 0, 1) });
    }
    return out;
  }

  /* ─────────── Nappe de lumière au sol ─────────── */
  function pool(R) {
    /* Centre : impact de l'axe au sol. Rayon mineur : LE PIED DU CÔNE —
       la distance OBLIQUE du front au sol L = dist/cos(tilt) commande le
       rayon (audit faisceau, nuit 2026-12-20 : dist·tan(half) sous-estimait
       le pied d'un facteur cos(tilt), nappe trop petite aux tilts raides).
       L'élongation major vient de l'incidence rasante. */
    const dist = Math.min(R.poolDist, 60);
    const tiltR = R.el.tilt * D2R;
    const cx = R.x + R.dir.x * dist, cy = R.y + R.dir.y * dist;
    const rad = Math.max(0.35, dist * Math.tan(R.spreadR / 2) / Math.max(0.2, Math.cos(tiltR)));
    /* Élongation le long de l'axe (l'incidence étire la tache) */
    const stretch = 1 / Math.max(0.35, Math.sin(Math.atan2(R.h, dist)));
    return { cx, cy, rad, rot: R.el.rot, stretch: clamp(stretch, 1, 3.2), R };
  }

  /* ─────────── Caméra : champ de vision, exposition ─────────── */
  /* Champ horizontal/vertical selon capteur, focale et ratio. */
  function fovOf(cam) {
    const sw = (Array.isArray(cam.sensor) && cam.sensor[0]) || 36;
    const sh = (Array.isArray(cam.sensor) && cam.sensor[1]) || sw / 1.78;
    const av = (DATA.ASPECT_V && DATA.ASPECT_V[cam.aspect]) || 16 / 9;
    const lens = cam.lens > 0 ? cam.lens : 35;
    const diag = Math.hypot(sw, sh);            // diagonale du capteur réel
    return {
      h: 2 * Math.atan(sw / (2 * lens)),
      v: 2 * Math.atan((sw / av) / (2 * lens)),
      d: 2 * Math.atan(diag / (2 * lens)),      // champ diagonal (capteur entier)
      crop: 43.27 / diag,                       // recadrage vs plein format 36×24
    };
  }

  /* Taille de plan déduite de la hauteur visible au sujet (V6, 2026-12-20) :
     focale × distance fixent le cadrage, quel que soit le ratio du cadre. */
  function shotSizeOf(visH) {
    return visH < 0.35 ? "gros plan"
         : visH < 0.55 ? "tête-épaules"
         : visH < 0.8 ? "buste"
         : visH < 1.05 ? "plan taille"
         : visH < 1.5 ? "américain"
         : "plan grand";
  }

  /* Mesure d'exposition : 0 = pose correcte.
     M = log2( E/E₀ × t/(1/50 s) × (2,8/N)² × ISO/800 )
     L'exposition perçue est ∝ E·t·ISO/N² : ISO HAUSSE = image PLUS claire,
     donc ISO/800 au numérateur (800/ISO inversait : baisser les ISO annoncait
     « surexpo » alors que l'image devrait foncer).        */
  function exposureEV(totalPct, cam) {
    if (!cam) return null;
    const t = 1 / (parseInt(String(cam.shutter).split("/")[1], 10) || 50);
    const m = (totalPct / 100) * (t * 50) * Math.pow(2.8 / (cam.aperture || 2.8), 2) * ((cam.iso || 800) / 800);
    if (m <= 0) return -12;
    return Math.log2(m) - (cam.nd || 0);   /* ND : 1 IL par 0,3 de densité */
  }

  /* Bande de verdict « correcte » selon le profil d'image (item 16,
     2026-12-20) : les courbes log/HDR gardent de la latitude — la bande
     s'élargit avec les stops, même logique que le knee du visualisateur
     (stops − 2.2). band = clamp((stops − 2.2) × 0.3, 0.5, 1.5) —
     709 / S-Cinetone : ±0.50 (inchangé), HLG : ±0.63, D-Log : ±0.84,
     S-Log2 : ±0.99, V-Log : ±1.14, S-Log3 : ±1.23, LogC4 : ±1.29,
     PQ : ±1.50. Sans profil (« none ») = 709. */
  function exposureBandOf(prof) {
    const s = prof && prof.stops ? prof.stops : 2.7;
    return clamp(Math.round((s - 2.2) * 0.3 * 100) / 100, 0.5, 1.5);
  }

  /* ─────────── Profondeur de champ ───────────
     Limites de netteté selon ouverture, focale et distance de mise au point.
     Cercle de confusion de référence : c = diagonale capteur / 1500 mm.   */
  function dofOf(cam, focusDist) {
    const f = cam.lens > 0 ? cam.lens : 35;                 // mm
    const N = cam.aperture || 2.8;
    const sw = (Array.isArray(cam.sensor) && cam.sensor[0]) || 36;
    const sh = (Array.isArray(cam.sensor) && cam.sensor[1]) || sw / 1.78;
    const c = Math.hypot(sw, sh) / 1500;                    // mm
    const H = (f * f) / (N * c) + f;                        // hyperfocale (mm)
    const s = Math.max(0.3, focusDist) * 1000;              // distance (mm)
    const near = s * (H - f) / (H + (s - f));
    const den = H - f - (s - f);
    const far = den > 0.5 ? s * (H - f) / den : Infinity;
    return { hyper: H / 1000, near: near / 1000, far: far / 1000 };
  }

  /* Distance de mise au point : manuelle si cam.focus > 0 (mètres),
     sinon sujet lié à la caméra, sinon premier sujet. */
  function focusDistOf(cam, scene) {
    if (!cam || !scene) return 0;
    if (cam.focus >= 0.4) return cam.focus;   /* < 0,4 m = « auto » du slider */
    /* (#2) le lien vit sur le SUJET : subject.camId === id d'une caméra */
    let sb = scene.elements.find(e => e.kind === "subject" && e.camId === cam.id);
    if (!sb) sb = scene.elements.find(e => e.kind === "subject");
    if (!sb) return 0;
    return Math.hypot(sb.x - cam.x, sb.y - cam.y);
  }

  /* Portée utile (m) : distance à laquelle l'axe du faisceau rend
     encore l'éclairement cible — 100 lx par défaut, seuil de key
     classique sur un visage. LS 600d nu 105° 100 % → ~15 m. */
  function reachOf(R, lx) {
    lx = lx > 0 ? lx : 100;
    return Math.sqrt(R.lumens * R.gain / (R.omega * lx));
  }

  /* ─────────── Distorsion d'objectif ───────────
     Coefficient boulet/coussinet k1 (Brown-Conrady normalisé, r' =
     r(1+k1r²+k2r⁴), k2 = k1/4) par bande de focale. Grand-angle :
     boulet (les bords se resserrent) ; télé : coussinet léger.
     Zooms artistiques grand-angle : nettement plus bouletés. */
  function k1Of(mm, zoom) {
    const m = mm > 0 ? mm : 35;
    let k1;
    if (m <= 21) k1 = -0.055;
    else if (m <= 35) k1 = -0.030;
    else if (m <= 55) k1 = -0.012;
    else if (m <= 85) k1 = -0.004;
    else k1 = 0.004;
    if (zoom && m <= 21) k1 = -0.075;
    return k1;
  }

  /* Flou (px) d'un objet à la distance D dans l'aperçu cadré.
     Diametre du cercle de confusion sur le capteur, mis à l'échelle cadre. */
  function blurPxOf(cam, focusDist, D, frameWpx) {
    const f = cam.lens > 0 ? cam.lens : 35;
    const N = cam.aperture || 2.8;
    const sw = (Array.isArray(cam.sensor) && cam.sensor[0]) || 36;
    const s = Math.max(0.3, focusDist) * 1000, Dm = Math.max(0.25, D) * 1000;
    const coc = (f / N) * f * Math.abs(Dm - s) / (Dm * Math.max(1, s - f)); // mm
    return Math.min(26, coc * frameWpx / sw);
  }

  /* ─────────── Carte de chaleur ─────────── */
  function heatGrid(scene, res) {
    res = res || 0.25;
    const { w, h } = scene.room;
    const gw = Math.ceil(w / res), gh = Math.ceil(h / res);
    const data = new Float32Array(gw * gh);
    const lights = scene.elements.filter(e => e.kind === "light" && e.on).map(L => resolve(L, scene.weather));
    if (!lights.length) return { gw, gh, res, data, max: 0 };
    /* Ciel ambiant (2026-12-24) : hémisphère uniforme sur le sol —
       le plancher voit tout l'hémisphère (facteur 1, contrairement
       au visage ×0,5). Plateau ouvert, pas d'occlusion. */
    let skyE = 0;
    for (const R of lights) if (R.sun && R.skyE) { skyE = R.skyE; break; }
    const occ = occluders(scene, {});
    let max = 0;
    for (let gy = 0; gy < gh; gy++) {
      for (let gx = 0; gx < gw; gx++) {
        const px = (gx + 0.5) * res, py = (gy + 0.5) * res;
        let sum = skyE;
        for (const R of lights) {
          const dx = px - R.x, dy = py - R.y;
          if (Math.hypot(dx, dy) > 30) continue;
          /* Test d'occlusion 2D */
          const t = transmission(scene, px, py, R.x, R.y, occ, 0.4, R.h);
          if (t <= 0) continue;
          const lux = intensityAt(R, px, py, 0.8);
          sum += lux * (0.4 + 0.6 * t);
        }
        data[gy * gw + gx] = sum;
        if (sum > max) max = sum;
      }
    }
    return { gw, gh, res, data, max };
  }

  /* ─────────── Previz DMX (chantier H, 2026-12-26) ───────────
     Gabarits de patch. Le navigateur ne parle pas UDP : ArtNet/sACN
     exige un pont natif (ou une console qui tire la scène), donc la
     sortie DMX de Light-On-Set est une PLANCHE DE PATCH — univers,
     adresses, canaux — exportée CSV/JSON pour se charger dans une
     console ou un pont. Profils génériques par famille (la planche
     précise ensuite les canaux réels de la fixture) :
       · dim  1 ch  Dimmer              — mono (cct min = max)
       · bic  2 ch  Dimmer, CCT         — bi-color (cct min ≠ max)
       · fc   5 ch  Dimmer, CCT, R, G, B — full-color (color:true)
     Auto-patch : fixtures groupées par profil (dim → bic → fc), puis
     modèle, puis ordre de scène ; adresses séquentielles, 512 slots
     par univers, retour à l'adresse 1 à l'univers suivant. Les éléments
     soleil restent au gabarit dim (canalisé séparément en console). */
  const DMX_PROFILES = [
    { id: "dim", name: "Dimmable 1 ch",   ch: ["Dimmer"] },
    { id: "bic", name: "Bi-color 2 ch",   ch: ["Dimmer", "CCT"] },
    { id: "fc",  name: "Full-color 5 ch", ch: ["Dimmer", "CCT", "Rouge", "Vert", "Bleu"] },
  ];
  function dmxProfileOf(modelId) {
    const m = DATA.lightById[modelId];
    if (!m) return DMX_PROFILES[0]; /* modèle inconnu → dimmer */
    if (m.color) return DMX_PROFILES[2];
    if (Array.isArray(m.cct) && m.cct[0] !== m.cct[1]) return DMX_PROFILES[1];
    return DMX_PROFILES[0];
  }
  function dmxPatch(scene) {
    const els = ((scene || {}).elements || []).filter(e => e.kind === "light");
    const rank = p => DMX_PROFILES.indexOf(p);
    const list = els.map((e, i) => ({ e: e, i: i, p: dmxProfileOf(e.modelId) }))
      .sort((a, b) => rank(a.p) - rank(b.p)
        || String(a.e.modelId).localeCompare(String(b.e.modelId)) || a.i - b.i);
    const fixtures = [];
    let uni = 1, addr = 0;
    for (const it of list) {
      const e = it.e, p = it.p;
      if (addr + p.ch.length > 512) { uni++; addr = 0; }
      const first = addr + 1;
      addr += p.ch.length;
      fixtures.push({
        uni: uni, addr: first, elId: e.id, name: e.name || "",
        modelId: e.modelId, model: (DATA.lightById[e.modelId] || {}).name || e.modelId,
        profile: p.name, nch: p.ch.length, channels: p.ch.slice(),
      });
    }
    const universes = [];
    for (const f of fixtures) {
      let u = null;
      for (const x of universes) if (x.id === f.uni) { u = x; break; }
      if (!u) { u = { id: f.uni, slots: 0, fixtures: 0 }; universes.push(u); }
      u.slots += f.nch; u.fixtures++;
    }
    return {
      fixtures: fixtures, universes: universes,
      totals: {
        fixtures: fixtures.length,
        channels: fixtures.reduce((a, f) => a + f.nch, 0),
        universes: universes.length,
      },
    };
  }

  /* ─────────── R20 : raycast de faisceau (redo Blushtools Gd/Gh) ──
     Où un rayon de faisceau s'arrête-t-il, et que traverse-t-il ?
     · murs : rectangle de la pièce ou room.pts (tracé libre) — opaque,
       normale intérieure rendue pour la nappe d'impact (Yo) ;
     · occultateurs (occluders) : test de HAUTEUR comme transmission() —
       le rayon passe au-dessus du sommet = libre ; trans ≤ 0,02 = arrêt
       plein, sinon atténuation au passage (deux scrims se multiplient :
       Rs blush ; min ici, comme transmission()).
     h0 : hauteur de la source (m) ; poolD : distance à l'impact au sol —
     le rayon descend linéairement de h0 à 0 entre 0 et poolD.          */
  function rayPolyT(x, y, dx, dy, maxT, poly) {
    let best = -1;
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length];
      const ex = q.x - p.x, ey = q.y - p.y;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const rx = p.x - x, ry = p.y - y;
      const t = (rx * ey - ry * ex) / den;
      const u = (rx * dy - ry * dx) / den;
      if (t >= 0 && t <= maxT && u >= -1e-9 && u <= 1 + 1e-9 && (best < 0 || t < best)) best = t;
    }
    return best;
  }

  /* Premier mur touché, ou null : { t, nx, ny } — normale intérieure. */
  function wallCast(x, y, dx, dy, maxT, scene) {
    const rm = (scene && scene.room) || {};
    const rw = rm.w || 0, rh = rm.h || 0;
    const pts = (Array.isArray(rm.pts) && rm.pts.length >= 3)
      ? rm.pts.map(p => ({ x: p[0], y: p[1] }))
      : [{ x: 0, y: 0 }, { x: rw, y: 0 }, { x: rw, y: rh }, { x: 0, y: rh }];
    let best = null;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      const ex = q.x - p.x, ey = q.y - p.y;
      const den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-12) continue;
      const rx = p.x - x, ry = p.y - y;
      const t = (rx * ey - ry * ex) / den;
      const u = (rx * dy - ry * dx) / den;
      if (t < 0.01 || t > maxT || u < -1e-9 || u > 1 + 1e-9) continue;
      if (!best || t < best.t) {
        let nx = ey, ny = -ex;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;
        const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        if (nx * (rw / 2 - mx) + ny * (rh / 2 - my) < 0) { nx = -nx; ny = -ny; }
        best = { t: t, nx: nx, ny: ny };
      }
    }
    return best;
  }

  /* Raycast complet d'un rayon de faisceau →
     { z$ : m au premier obstacle, trans : traversée retenue,
       wall : {nx, ny}|null, hitEl : occulteur opaque qui arrête|null,
       att : [{t, tr}] }. occ vide = raycast plan seul (nappes de mur,
       renvois réflecteur — courts et décoratifs).                      */
  function beamCast(scene, occ, x, y, dx, dy, maxT, h0, poolD) {
    const w = wallCast(x, y, dx, dy, maxT, scene);
    let z$ = w ? w.t : maxT;
    let hitEl = null;
    const att = [];
    for (const o of (occ || [])) {
      const t = rayPolyT(x, y, dx, dy, z$ + 1e-6, o.pts);
      if (t < 0) continue;
      const h = h0 * Math.max(0.02, 1 - t / Math.max(0.5, poolD));
      if (h > o.topH + 0.02) continue;            /* passe au-dessus */
      if (o.trans <= 0.02) { z$ = Math.max(0.05, t); hitEl = o; }
      else att.push({ t: t, tr: o.trans });
    }
    let trans = 1;
    for (const a of att) if (a.t < z$) trans = Math.min(trans, a.tr);
    return { z$: z$, trans: trans, wall: w ? { nx: w.nx, ny: w.ny } : null, hitEl: hitEl, att: att };
  }

  return {
    D2R, clamp, cctToRGB, lightColor, cssRGB, cctOfRGB, gelCCT, resolve, intensityAt,
    occluders, transmission, beamCast, faceContrib, bounceContribs, faceInfo, pathWarnings,
    floorShadows, pool, heatGrid, headPoint, headHeightOf, toPct, EXPO_REF, WXF,
    fovOf, shotSizeOf, exposureEV, exposureBandOf, dofOf, focusDistOf, blurPxOf, reachOf, k1Of,
    wallBounceAt, WALL_FIN, WALL_H, meterAt,
    FURN_H, GEAR_H, rotPts, rectPts, circlePts, hexRGB,
    /* Chantier D : ouvertures (jour) */
    daylightAt, winPass, winSpan, WIN_LBL,
    /* Chantier H : previz DMX (planche de patch) */
    DMX_PROFILES, dmxProfileOf, dmxPatch,
  };
})();