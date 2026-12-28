/* ═══════════════════════════════════════════════════════════
   Light on set — render.js : rendu Canvas
   · plan de vue de dessus (pièce, ombres, nappes, icônes)
   · aperçu sujet éclairé (face)
   · icônes de palette
   ═══════════════════════════════════════════════════════════ */
"use strict";

const Render = (() => {

  const D2R = Math.PI / 180;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  let heatCache = null;   // { key, canvas }
  let heatDirty = true;

  /* Chaîne rgba à partir d'un tableau [r,g,b] 0..1 */
  function ca(col, a) {
    return "rgba(" + Math.round(col[0] * 255) + "," + Math.round(col[1] * 255) + "," + Math.round(col[2] * 255) + "," + a + ")";
  }

  /* ─────────── Utilitaires ─────────── */
  function setupCanvas(cv) {
    const dpr = window.devicePixelRatio || 1;
    const r = cv.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ─────────── Bras du sujet (2026-12-20, lisibilité) ───────────
     Deux poses : « bas » (suspendu le long du corps) et « leves »
     (levés, mains devant la poitrine). Deux segments par côté :
     manche haut-bras (chemise), avant-bras (peau), main en disque.
     Lisibilité (2026-12-20) : chaque segment est doublé d'un liseré
     sombre (stroke épaissi tracé dessous), une casquette d'épaule
     détoure le bras du buste, et la manche est nettement plus foncée
     que la chemise du torse — avant, la manche à shirtL·0,80 se
     fondait dans le buste. Bras légèrement écartés du corps, mains
     épaissies. Partagés par l'aperçu bodyMode et la vue 3D.
     shY = ligne des épaules (px), armLen = épaule→main (px). */
  function drawArms(ctx, cx, shY, shW, armLen, pose, skin, shirt, skinL, shirtL, sleeve) {
    const lv = pose === "leves";
    /* R17 : sleeve = longueur de manche du haut (DATA.TOPS) — « longue »
       habille aussi l'avant-bras, « courte » laisse la peau dessous. */
    const longS = sleeve === "longue";
    ctx.save();
    ctx.lineCap = "round";
    const wSl = Math.max(2.5, shW * 0.40);
    const wFo = Math.max(2, shW * 0.30);
    const seg = (x1, y1, x2, y2, w, col) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };
    for (const ax of [-1, 1]) {
      const sx = cx + ax * shW * 1.02;
      const sy = shY + shW * 0.24;
      let ex, ey, wx, wy;
      if (lv) {
        ex = cx + ax * shW * 1.26; ey = shY + armLen * 0.46;
        wx = cx + ax * shW * 0.52; wy = shY + armLen * 0.40;
      } else {
        ex = cx + ax * shW * 1.20; ey = shY + armLen * 0.52;
        wx = cx + ax * shW * 1.14; wy = shY + armLen * 0.92;
      }
      /* Liserés sombres sous les segments */
      seg(sx, sy, ex, ey, wSl + 2.4, shade(shirt, shirtL * 0.42));
      seg(ex, ey, wx, wy, wFo + 2.0, shade(longS ? shirt : skin, (longS ? shirtL : skinL) * 0.48));
      /* Casquette d'épaule : masselande détourant le bras du buste */
      ctx.fillStyle = shade(shirt, shirtL * 0.50);
      ctx.beginPath();
      ctx.arc(sx, sy, wSl * 0.72, 0, Math.PI * 2);
      ctx.fill();
      /* Haut du bras : tissu de manche, plus foncé que le buste */
      seg(sx, sy, ex, ey, wSl, shade(shirt, shirtL * 0.62));
      /* Manche courte : peau au-dessous du mi-haut-bras (R17) */
      if (!longS) {
        seg(sx + (ex - sx) * 0.45, sy + (ey - sy) * 0.45, ex, ey, wSl, shade(skin, skinL * 0.88));
      }
      /* Avant-bras : peau — ou manche longue (R17) */
      seg(ex, ey, wx, wy, wFo, longS ? shade(shirt, shirtL * 0.78) : shade(skin, skinL * 0.92));
      /* Main : disque peau cerclé */
      const rH = Math.max(1.8, shW * 0.20);
      ctx.fillStyle = shade(skin, skinL * 0.50);
      ctx.beginPath();
      ctx.arc(wx, wy, rH + 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade(skin, skinL * 0.95);
      ctx.beginPath();
      ctx.arc(wx, wy, rH, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  }

  /* ─────────── Rendu du plan ─────────── */
  function renderPlan(cv, scene, view, ui) {
    const { ctx, w, h } = setupCanvas(cv);
    const S = view.scale, ox = view.ox, oy = view.oy;
    const X = x => x * S + ox, Y = y => y * S + oy;

    ctx.fillStyle = "#0e1013";
    ctx.fillRect(0, 0, w, h);

    /* — P4c : rotation du canvas autour du centre de la salle. Le
       transform englobe tout le contenu du plan (pièce, underlay, faisceaux,
       éléments, étiquettes) ; l'échelle reste en écran, hors transform.
       ui.js porte la rotation inverse dans s2w/w2s (clics, drag, pinch). — */
    const th = scene.rot || 0;
    if (th) {
      const cx = X(scene.room.w / 2), cy = Y(scene.room.h / 2);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(th); ctx.translate(-cx, -cy);
    }

    /* — P4c : calques masqués — */
    const hidL = new Set(scene.layersHidden || []);
    const visOf = el => !el.layer || !hidL.has(el.layer);

    drawRoom(ctx, scene, view);

    /* — P4c : photo sous-jacente (underlay), au-dessus du sol — */
    if (scene.underlay && scene.underlay.src) drawUnderlay(ctx, scene, view);

    /* — Carte de chaleur — */
    if (scene.settings.heat) {
      drawHeat(ctx, scene, view);
    }

    /* — Anneaux de distance + graduations d'angles autour du sujet — */
    if (scene.settings.angles) {
      drawAngleRings(ctx, scene, view);
    }

    /* — Cônes champ caméra — */
    for (const el of scene.elements) {
      if (el.kind === "camera" && visOf(el)) drawFov(ctx, el, view);
    }

    /* — Nappes de lumière (additives) — */
    if (scene.settings.beams) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      /* R20 : occulteurs une fois par frame — les faisceaux sont projetés
         tranche par tranche (Light.beamCast) contre murs, drapeaux, scrims,
         réflecteurs, sujets, à la Blushtools (Gd/Gh). */
      const occB = Light.occluders(scene);
      for (const el of scene.elements) {
        if (el.kind !== "light" || !el.on || !visOf(el)) continue;
        drawPool(ctx, el, view, occB);
        drawCone(ctx, el, view, occB);
      }
      ctx.restore();
    }

    /* — Ombres portées — */
    if (scene.settings.shadows) {
      for (const el of scene.elements) {
        if (el.kind !== "light" || !el.on || !visOf(el)) continue;
        drawShadows(ctx, el, view);
      }
    }

    /* — Lignes de distance sujet → éléments — */
    if (scene.settings.angles) {
      drawDistanceLines(ctx, scene, view, ui.selId);
    }

    /* — Chemins caméra → sujet (§5.10) : couloir de passage + ⚠ sur le
       matériel posé au sol qui le traverse — */
    const warnsC = pathWarnCached(scene, view);
    drawPaths(ctx, scene, view, warnsC);
    /* — Câbles tracés (R19, ex-P4b) : polylignes scene.cables, sous les éléments — */
    drawPowerPaths(ctx, scene, view, ui);
    /* — Ligne miroir (P4d) : axe lr / ud / shot, sous les éléments — */
    if (scene.mirrorLine) drawMirrorLine(ctx, scene, view);
    window.__chemins = {
      nWarn: warnsC.length,
      cams: scene.elements.filter(e => e.kind === "camera").length,
    };

    /* — Éléments (du fond vers l'avant), calques masqués écartés — */
    const order = { furniture: 0, gear: 1, subject: 2, camera: 3, light: 4 };
    const els = [...scene.elements].filter(visOf).sort((a, b) => (order[a.kind] ?? 1) - (order[b.kind] ?? 1));
    for (const el of els) {
      ctx.save();
      drawElement(ctx, el, view, ui);
      ctx.restore();
    }

    /* — Chantier F (2026-12-25) : regard & contre au plan — ligne de
       visée caméra → sujet (pointillés + losange côté caméra), tick de
       direction (le sujet regarde vers rot, 1,1 m) et halo de contre
       dans la chevelure : arc cheveux (teint de la masse) + arc peau
       chaude, additifs, alpha ∝ Σ niveaux rim. Le liseré de l'aperçu
       et la table du bilan lisent déjà c.color : la teinte F circule. — */
    const subjG = (view.subjP && view.subjP.kind === "subject")
      ? view.subjP : scene.elements.find(e => e.kind === "subject");
    let nCamG = 0, nHaloG = 0, tickG = 0, rimG = 0;
    if (subjG) {
      const infoG = Light.faceInfo(scene, subjG);
      const gx = X(subjG.x), gy = Y(subjG.y);
      const hrG = Math.max((subjG.headR || 0.105) * 1.25 * S, 6); /* R12 : même échelle que drawSubject */
      for (const c of infoG.contribs) if (c.role === "rim") rimG += Math.max(0, c.level);
      if (rimG > 0) {
        const aG = clamp(rimG / 3200, 0.14, 0.6);
        const hbG = (subjG.hairColor && /^#[0-9a-f]{6}$/i.test(subjG.hairColor))
          ? Light.hexRGB(subjG.hairColor) : [122, 98, 74];
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = Light.cssRGB(hbG, aG * 0.8);
        ctx.lineWidth = Math.max(1.5, hrG * 0.20);
        ctx.beginPath(); ctx.arc(gx, gy, hrG * 1.12, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(226,124,90," + (aG * 0.45).toFixed(3) + ")";
        ctx.lineWidth = Math.max(1, hrG * 0.14);
        ctx.beginPath(); ctx.arc(gx, gy, hrG * 1.20, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        nHaloG = 1;
      }
      /* Tick de direction : rot en radians, 1,1 m vers l'avant du sujet */
      const rotG = subjG.rot || 0;
      ctx.save();
      ctx.strokeStyle = "rgba(88,183,214,0.65)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(rotG) * 1.1 * S, gy + Math.sin(rotG) * 1.1 * S);
      ctx.stroke();
      ctx.restore();
      tickG = 1;
      /* Lignes de visée : caméras → tête du sujet, losange côté caméra */
      ctx.save();
      ctx.strokeStyle = "rgba(150,190,235,0.5)";
      ctx.fillStyle = "rgba(150,190,235,0.75)";
      ctx.lineWidth = 1.1;
      ctx.setLineDash([5, 4]);
      for (const el of scene.elements) {
        if (el.kind !== "camera" || !visOf(el)) continue;
        const camX = X(el.x), camY = Y(el.y);
        ctx.beginPath(); ctx.moveTo(camX, camY); ctx.lineTo(gx, gy); ctx.stroke();
        ctx.save();
        ctx.setLineDash([]);
        ctx.translate(camX, camY); ctx.rotate(Math.PI / 4);
        ctx.fillRect(-2.6, -2.6, 5.2, 5.2);
        ctx.restore();
        nCamG++;
      }
      ctx.setLineDash([]);
      ctx.restore();
    }
    window.__f8 = { nE: { cam: nCamG, tick: tickG }, nH: nHaloG, rim: Math.round(rimG) };

    /* — Étiquettes — */
    if (scene.settings.labels) {
      ctx.font = "10.5px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      for (const el of els) {
        if (el.kind === "furniture" && el.defId === "rug") continue;
        drawLabel(ctx, el, view, ui);
      }
    }

    /* — Étiquettes de distance — */
    if (scene.settings.angles) {
      drawDistanceLabels(ctx, scene, view, ui.selId);
    }

    /* — Surbrillance sélection — */
    if (ui.selId) {
      const el = scene.elements.find(e => e.id === ui.selId);
      if (el) drawSelection(ctx, el, view, ui);
    }
    if (ui.hoverId && ui.hoverId !== ui.selId) {
      const el = scene.elements.find(e => e.id === ui.hoverId);
      if (el) drawHover(ctx, el, view);
    }

    /* — Murs courbes (P4c) : tracé en cours, au-dessus des éléments — */
    if (ui.trace && ui.trace.length) drawTrace(ctx, ui.trace, view);

    /* — Mètre lux (2026-12-24) : point de mesure libre — */
    if (ui.meter) drawMeter(ctx, ui.meter, view);

    /* — Fantôme (glisser-déposer depuis la palette) — */
    if (ui.ghost) {
      ctx.save();
      ctx.globalAlpha = 0.75;
      drawElement(ctx, ui.ghost, view, ui);
      ctx.restore();
    }

    if (th) ctx.restore();

    /* — Échelle (écran, hors rotation) — */
    drawScaleBar(ctx, view, w, h);
    /* — Boussole (écran, chantier C) : Nord orienté par sunCalc.cap — */
    drawCompass(ctx, w, h, (scene.sunCalc && +scene.sunCalc.cap) || 0);
    /* — Météo (écran, chantier B) : état courant pour les sondes — */
    window.__wx = { w: scene.weather || "none",
                    beam: (Light.WXF[scene.weather] || Light.WXF.none).beam };
  }

  /* ── P4c : photo sous-jacente + tracé de murs ─────────────────────
     underlayImg : cache d'images (dataURL → Image) ; au chargement,
     le callback enregistré par ui.js redemande un rendu (sinon le
     premier dessin verrait une image pas encore décodée). */
  const _ulImgs = new Map();
  let _ulRefresh = null;
  function underlayImg(src) {
    let im = _ulImgs.get(src);
    if (!im) {
      im = new Image();
      im.onload = () => { if (_ulRefresh) _ulRefresh(); };
      im.src = src;
      _ulImgs.set(src, im);
    }
    return im;
  }
  function drawUnderlay(ctx, scene, view) {
    const u = scene.underlay;
    const im = underlayImg(u.src);
    if (!im.complete || !im.naturalWidth) return;
    const S = view.scale;
    const wM = Math.max(0.5, u.w || 4);
    const hM = wM * im.naturalHeight / im.naturalWidth;
    ctx.save();
    ctx.globalAlpha = typeof u.op === "number" ? u.op : 0.55;
    ctx.translate(((u.x || 0) + wM / 2) * S + view.ox, ((u.y || 0) + hM / 2) * S + view.oy);
    if (u.rot) ctx.rotate(u.rot);
    ctx.drawImage(im, (-wM / 2) * S, (-hM / 2) * S, wM * S, hM * S);
    ctx.restore();
  }
  function drawTrace(ctx, trace, view) {
    const S = view.scale, X = x => x * S + view.ox, Y = y => y * S + view.oy;
    ctx.save();
    ctx.strokeStyle = "#f0a83c";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    trace.forEach((p, i) => { i ? ctx.lineTo(X(p[0]), Y(p[1])) : ctx.moveTo(X(p[0]), Y(p[1])); });
    if (trace.length >= 2) ctx.lineTo(X(trace[0][0]), Y(trace[0][1])); /* pré-fermeture */
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#f0a83c";
    for (let i = 0; i < trace.length; i++) {
      ctx.beginPath(); ctx.arc(X(trace[i][0]), Y(trace[i][1]), i === 0 ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
    }
    const last = trace[trace.length - 1];
    ctx.font = "10.5px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(trace.length + " pts — Entrée : valide · clic 1er point : ferme · Échap : annule",
      X(last[0]) + 10, Y(last[1]) - 8);
    ctx.restore();
  }

  /* ── P4d : ligne miroir ─────────────────────────────────────────
     Reprend la sémantique Blushtools : "lr" → verticale (x = centre),
     "ud" → horizontale (y = centre), "shot" → axe caméra → sujet.
     Centre = premier sujet, sinon centre de la salle (ou de l'enveloppe
     du polygone de murs). Pointillés bleus + pastille au centre. */
  function drawMirrorLine(ctx, scene, view) {
    const S = view.scale, X = x => x * S + view.ox, Y = y => y * S + view.oy;
    let cxM = scene.room.w / 2, cyM = scene.room.h / 2;
    const pts = Array.isArray(scene.room.pts) ? scene.room.pts : null;
    if (pts && pts.length >= 3) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of pts) {
        if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1];
        if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1];
      }
      cxM = (x0 + x1) / 2; cyM = (y0 + y1) / 2;
    }
    const sub = scene.elements.find(e => e.kind === "subject");
    if (sub) { cxM = sub.x; cyM = sub.y; }
    /* Direction monde (ux,uy) — défaut lr = verticale */
    let ux = 0, uy = 1;
    if (scene.mirrorLine === "ud") { ux = 1; uy = 0; }
    else if (scene.mirrorLine === "shot") {
      const cam = scene.elements.find(e => e.kind === "camera");
      if (cam) {
        const dx = cxM - cam.x, dy = cyM - cam.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01) { ux = dx / d; uy = dy / d; }
      }
    }
    /* Segment long débordant la salle (tronqué par le canvas) */
    const L = Math.max(scene.room.w, scene.room.h) * 1.5;
    ctx.save();
    ctx.strokeStyle = "rgba(122,158,214,0.55)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(X(cxM - ux * L), Y(cyM - uy * L));
    ctx.lineTo(X(cxM + ux * L), Y(cyM + uy * L));
    ctx.stroke();
    ctx.setLineDash([]);
    /* Pastille au centre + étiquette */
    ctx.fillStyle = "rgba(122,158,214,0.9)";
    ctx.beginPath(); ctx.arc(X(cxM), Y(cyM), 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.font = "10px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    const lbl = scene.mirrorLine === "shot" ? "miroir — axe caméra → sujet"
      : scene.mirrorLine === "ud" ? "miroir — horizontale (ud)" : "miroir — verticale (lr)";
    ctx.fillText(lbl, X(cxM) + 10, Y(cyM) - 9);
    ctx.restore();
  }

  /* ── Pièce ── */
  function drawRoom(ctx, scene, view) {
    const { w: rw, h: rh } = scene.room;
    const S = view.scale, X = x => x * S + view.ox, Y = y => y * S + view.oy;
    const x0 = X(0), y0 = Y(0), x1 = X(rw), y1 = Y(rh);

    /* P4c : murs courbes — room.pts (≥ 3 points, mètres monde) remplace
       le rectangle. Sol et grille se découpent dans le polygone ; les
       rebonds murs et la carte de chaleur gardent l'emprise rectangle
       (enveloppe du tracé, documenté README). */
    const pts = Array.isArray(scene.room.pts) ? scene.room.pts : null;
    const poly = pts && pts.length >= 3;
    const tracePath = () => {
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) { i ? ctx.lineTo(X(pts[i][0]), Y(pts[i][1])) : ctx.moveTo(X(pts[i][0]), Y(pts[i][1])); }
      ctx.closePath();
    };

    /* Sol */
    ctx.fillStyle = "#181b21";
    if (poly) { tracePath(); ctx.fill(); }
    else ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

    /* Grille */
    if (scene.settings.grid) {
      ctx.save();
      if (poly) { tracePath(); ctx.clip(); }
      const step = 0.5;
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= rw + 1e-6; gx += step) {
        const major = Math.abs(gx % 1) < 1e-6;
        ctx.strokeStyle = major ? "#262b34" : "#1e222a";
        ctx.beginPath(); ctx.moveTo(X(gx), y0); ctx.lineTo(X(gx), y1); ctx.stroke();
      }
      for (let gy = 0; gy <= rh + 1e-6; gy += step) {
        const major = Math.abs(gy % 1) < 1e-6;
        ctx.strokeStyle = major ? "#262b34" : "#1e222a";
        ctx.beginPath(); ctx.moveTo(x0, Y(gy)); ctx.lineTo(x1, Y(gy)); ctx.stroke();
      }
      ctx.restore();
    }

    if (poly) {
      /* Murs tracés : double trait + points aux sommets */
      tracePath();
      ctx.strokeStyle = "#454d5c";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "#5d6675";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#5d6675";
      for (let i = 0; i < pts.length; i++) {
        ctx.beginPath(); ctx.arc(X(pts[i][0]), Y(pts[i][1]), 2.5, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }

    /* Murs */
    ctx.strokeStyle = "#454d5c";
    ctx.lineWidth = 5;
    ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    ctx.strokeStyle = "#5d6675";
    ctx.lineWidth = 1;
    ctx.strokeRect(x0 - 2.5, y0 - 2.5, x1 - x0 + 5, y1 - y0 + 5);

    /* Chantier D : ouvertures — encoche sol dans le mur, symbole
       (fenêtre : double trait bleu ; porte : arc de battant) et halo de
       jour décoratif à l'intérieur. Rectangle uniquement (poly = pts). */
    const ovsD = scene.room.ouvertures;
    if (ovsD && ovsD.length && !poly) {
      const DAY = [0.75, 0.82, 0.95];
      for (const o of ovsD) {
        const sp = Light.winSpan(scene, o);
        const horiz = o.mur === "n" || o.mur === "s";
        /* Encoche : bande au sol sur la largeur de l'ouverture */
        ctx.fillStyle = "#181b21";
        if (horiz) ctx.fillRect(X(sp.a0), (o.mur === "n" ? y0 : y1) - 4, X(sp.a1) - X(sp.a0), 8);
        else ctx.fillRect((o.mur === "o" ? x0 : x1) - 4, Y(sp.a0), 8, Y(sp.a1) - Y(sp.a0));
        /* Symbole */
        if (o.type === "porte") {
          /* Charnière à a0, battant fermé le long du mur, arc vers l'intérieur */
          let hx0, hy0, aS, aE, ccw;
          if (o.mur === "n") { hx0 = X(sp.a0); hy0 = y0; aS = 0; aE = Math.PI / 2; ccw = false; }
          else if (o.mur === "s") { hx0 = X(sp.a0); hy0 = y1; aS = 0; aE = -Math.PI / 2; ccw = true; }
          else if (o.mur === "o") { hx0 = x0; hy0 = Y(sp.a0); aS = Math.PI / 2; aE = 0; ccw = true; }
          else { hx0 = x1; hy0 = Y(sp.a0); aS = Math.PI / 2; aE = Math.PI; ccw = false; }
          const r0 = o.larg * S;
          ctx.strokeStyle = "rgba(154,164,181,0.85)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(hx0 + Math.cos(aS) * r0, hy0 + Math.sin(aS) * r0);
          ctx.arc(hx0, hy0, r0, aS, aE, ccw);
          ctx.lineTo(hx0, hy0);
          ctx.stroke();
        } else {
          ctx.strokeStyle = "rgba(122,167,221,0.9)";
          ctx.lineWidth = 1.3;
          const off = 2;
          ctx.beginPath();
          if (horiz) {
            const wy = o.mur === "n" ? y0 : y1;
            ctx.moveTo(X(sp.a0), wy - off); ctx.lineTo(X(sp.a1), wy - off);
            ctx.moveTo(X(sp.a0), wy + off); ctx.lineTo(X(sp.a1), wy + off);
            ctx.moveTo(X(sp.a0), wy - off - 2); ctx.lineTo(X(sp.a0), wy + off + 2);
            ctx.moveTo(X(sp.a1), wy - off - 2); ctx.lineTo(X(sp.a1), wy + off + 2);
          } else {
            const wx = o.mur === "o" ? x0 : x1;
            ctx.moveTo(wx - off, Y(sp.a0)); ctx.lineTo(wx - off, Y(sp.a1));
            ctx.moveTo(wx + off, Y(sp.a0)); ctx.lineTo(wx + off, Y(sp.a1));
            ctx.moveTo(wx - off - 2, Y(sp.a0)); ctx.lineTo(wx + off + 2, Y(sp.a0));
            ctx.moveTo(wx - off - 2, Y(sp.a1)); ctx.lineTo(wx + off + 2, Y(sp.a1));
          }
          ctx.stroke();
        }
        /* Halo de jour : nappe claire à l'intérieur, axe perpendiculaire au mur */
        const cMid = (sp.a0 + sp.a1) / 2;
        const inx = o.mur === "o" ? 1 : o.mur === "e" ? -1 : 0;
        const iny = o.mur === "n" ? 1 : o.mur === "s" ? -1 : 0;
        const cxH = (horiz ? X(cMid) : (o.mur === "o" ? x0 : x1)) + inx * 1.3 * S;
        const cyH = (horiz ? (o.mur === "n" ? y0 : y1) : Y(cMid)) + iny * 1.3 * S;
        const rOut = Math.max(0.9 * S, o.larg * 0.85 * S);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x0, y0, x1 - x0, y1 - y0);
        ctx.clip();
        const gH = ctx.createRadialGradient(cxH, cyH, 0, cxH, cyH, rOut);
        gH.addColorStop(0, ca(DAY, 0.13));
        gH.addColorStop(0.5, ca(DAY, 0.05));
        gH.addColorStop(1, ca(DAY, 0));
        ctx.fillStyle = gH;
        ctx.beginPath();
        ctx.arc(cxH, cyH, rOut, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    /* Dimensions */
    ctx.fillStyle = "#5c6472";
    ctx.font = "10px 'Cascadia Code', monospace";
    ctx.textAlign = "center";
    ctx.fillText(rw.toFixed(1) + " m", (x0 + x1) / 2, y1 + 16);
    ctx.save();
    ctx.translate(x0 - 14, (y0 + y1) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(rh.toFixed(1) + " m", 0, 0);
    ctx.restore();
  }

  /* ── Carte de chaleur ── */
  /* (#21) signature de scène (comme _shKey + room + defId/w/d) : après un
     markHeatDirty sans changement photo-géométrique (rename, caméra
     déplacée — elle n'émet ni n'occulte), la grille cachée est réutilisée
     au lieu d'être recalculée (1 485 cellules × lumières × occulteurs). */
  function _heatKey(scene) {
    let s = scene.room.w + "x" + scene.room.h + "|" + String(scene.elements.length);
    for (const e of scene.elements) {
      s += "|" + e.kind + e.id + (e.defId || "") + _r2(e.x) + "," + _r2(e.y) + "," + _r2(e.rot)
        + "," + _r2(e.height) + "," + _r2(e.w) + "," + _r2(e.d);
      if (e.kind === "light") {
        s += "," + (e.on === false ? 0 : Math.round(e.power || 0))
          + "," + (e.modifier || "") + (e.silk ? "*" : "") + (e.gel || "")
          + (e.rgbMode ? "rgb" : "") + "," + _r2(e.sunAz) + "," + _r2(e.sunAlt)
          + (e.sunCond || "") + (e.sunSky === false ? "-sky0" : "");
      }
    }
    return s;
  }
  function drawHeat(ctx, scene, view) {
    const hk = _heatKey(scene);
    if (heatDirty || !heatCache) {
      if (heatCache && hk === _throttle.heatKey) { heatDirty = false; }
      else {
      const grid = Light.heatGrid(scene, 0.2);
      const cv2 = document.createElement("canvas");
      cv2.width = grid.gw; cv2.height = grid.gh;
      const c2 = cv2.getContext("2d");
      const img = c2.createImageData(grid.gw, grid.gh);
      const mx = Math.max(grid.max, 1);
      for (let i = 0; i < grid.data.length; i++) {
        const v = grid.data[i] / mx;
        const [r, g, b, a] = heatColor(Math.pow(v, 0.55));
        img.data[i * 4] = r; img.data[i * 4 + 1] = g; img.data[i * 4 + 2] = b; img.data[i * 4 + 3] = a;
      }
      c2.putImageData(img, 0, 0);
      heatCache = cv2;
      _throttle.heatKey = hk;
      heatDirty = false;
      }
    }
    const S = view.scale;
    ctx.save();
    ctx.globalAlpha = 0.62;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(heatCache, view.ox, view.oy, scene.room.w * S, scene.room.h * S);
    ctx.restore();
  }
  function heatColor(t) {
    /* transparent → bleu → cyan → vert → jaune → rouge */
    t = clamp(t, 0, 1);
    if (t < 0.02) return [0, 0, 0, 0];
    let r, g, b;
    if (t < 0.3) { const u = t / 0.3; r = 20; g = 60 + 120 * u; b = 140 + 90 * u; }
    else if (t < 0.55) { const u = (t - 0.3) / 0.25; r = 20 + 60 * u; g = 180 + 40 * u; b = 230 - 130 * u; }
    else if (t < 0.78) { const u = (t - 0.55) / 0.23; r = 80 + 160 * u; g = 220 - 30 * u; b = 100 - 60 * u; }
    else { const u = (t - 0.78) / 0.22; r = 240; g = 190 - 130 * u; b = 40 + 10 * u; }
    return [r, g, b, clamp(t * 3, 0, 1) * 235];
  }

  /* ── Cône champ caméra (capteur × focale × ratio) ── */
  function drawFov(ctx, el, view) {
    const S = view.scale;
    const fov = Light.fovOf(el);
    const len = 7 * S;
    const cx = X(view, el.x), cy = Y(view, el.y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(el.rot);
    /* Champ de vision : bords seuls (it11) — l'aplats bleu translucide
       passait sur les pools des lumières installées et en colorait
       la colorimétrie. Le contour + le cadre pointillé suffisent. */
    ctx.strokeStyle = "rgba(88,183,214,0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(len * Math.cos(-fov.h / 2), len * Math.sin(-fov.h / 2));
    ctx.moveTo(0, 0); ctx.lineTo(len * Math.cos(fov.h / 2), len * Math.sin(fov.h / 2));
    ctx.stroke();
    /* Cadre du ratio d'image à 1,5 m dans l'axe */
    const dFrame = 1.5;
    const fw = 2 * dFrame * Math.tan(fov.h / 2) * S;
    const fh = fw / ((DATA.ASPECT_V && DATA.ASPECT_V[el.aspect]) || 16 / 9);
    ctx.strokeStyle = "rgba(88,183,214,0.3)";
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(dFrame * S - fh / 2, -fw / 2, fh, fw);
    ctx.setLineDash([]);
    /* — Profondeur de champ : bande nette entre ND et DF — */
    const sc = view.scene;
    if (sc) {
      /* (#2) le lien vit sur le SUJET (subject.camId = id d'une caméra) :
         avant, el.camId (côté caméra, jamais écrit) ciblait le sujet #1 */
      let sb = sc.elements.find(e => e.kind === "subject" && e.camId === el.id)
            || sc.elements.find(e => e.kind === "subject");
      if (sb) {
        /* Mise au point : manuelle (cam.focus) ou distance au sujet —
           focusDistOf, sinon la bande verte ne réagit plus au réglage MF */
        const fd = Light.focusDistOf(el, sc) || Math.hypot(sb.x - el.x, sb.y - el.y);
        const dof = Light.dofOf(el, fd);
        const nr = dof.near * S, frw = Math.min(dof.far, 30) * S;
        /* Tick du plan focal (axe caméra, en mètres) */
        const fdp = fd * S;
        if (fdp > 10) {
          ctx.strokeStyle = "rgba(126,191,127,0.55)";
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(fdp, -4); ctx.lineTo(fdp, 4); ctx.stroke();
        }
        const h2 = fov.h / 2;
        if (frw > nr + 3) {
          ctx.beginPath();
          ctx.arc(0, 0, frw, -h2, h2);
          ctx.arc(0, 0, nr, h2, -h2, true);
          ctx.closePath();
          ctx.fillStyle = "rgba(126,191,127,0.09)";
          ctx.fill();
          ctx.strokeStyle = "rgba(126,191,127,0.38)";
          ctx.lineWidth = 1;
          ctx.setLineDash([5, 4]);
          ctx.beginPath(); ctx.arc(0, 0, nr, -h2, h2); ctx.stroke();
          ctx.beginPath(); ctx.arc(0, 0, frw, -h2, h2); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
    }
    ctx.restore();
  }

  /* ── Anneaux de distance + graduations d'angles autour du sujet ── */
  function drawAngleRings(ctx, scene, view) {
    const subj = scene.elements.find(e => e.kind === "subject");
    if (!subj) return;
    const S = view.scale;
    const R2D = 180 / Math.PI;
    const cx = X(view, subj.x), cy = Y(view, subj.y);
    ctx.save();
    ctx.font = "9.5px 'Cascadia Code', monospace";
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    /* Cercles 1 → 5 m */
    for (let m = 1; m <= 5; m++) {
      ctx.strokeStyle = "rgba(139,147,161," + (m === 1 ? 0.17 : 0.10) + ")";
      ctx.lineWidth = 1;
      ctx.setLineDash(m % 2 ? [] : [4, 5]);
      ctx.beginPath(); ctx.arc(cx, cy, m * S, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      const lx = cx + Math.cos(-1.05) * m * S, ly = cy + Math.sin(-1.05) * m * S;
      ctx.fillStyle = "rgba(139,147,161,0.55)";
      ctx.fillText(m + " m", lx + 3, ly - 3);
    }
    /* Cadran d'angles près du sujet — repères 15°, étiquettes 30°
       (0° = face du sujet ; croissant vers la droite du sujet) */
    const rIn = 1.12 * S;
    for (let a = 0; a < 360; a += 15) {
      const rad = (a + subj.rot * R2D) * Math.PI / 180;
      const major = a % 30 === 0;
      const t1 = rIn + (major ? 0.30 : 0.16) * S;
      ctx.strokeStyle = major ? "rgba(139,147,161,0.5)" : "rgba(139,147,161,0.24)";
      ctx.lineWidth = major ? 1.3 : 1;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rad) * rIn, cy + Math.sin(rad) * rIn);
      ctx.lineTo(cx + Math.cos(rad) * t1, cy + Math.sin(rad) * t1);
      ctx.stroke();
      if (major) {
        /* Étiquette 30° dans une pastille lisible, juste après le repère */
        const lr = rIn + 0.55 * S;
        const txt = a + "°";
        const lx = cx + Math.cos(rad) * lr, ly = cy + Math.sin(rad) * lr;
        const zero = a === 0;
        ctx.font = (zero ? "bold " : "") + "10px 'Cascadia Code', monospace";
        const tw = ctx.measureText(txt).width;
        ctx.fillStyle = "rgba(14,16,19,0.88)";
        rr(ctx, lx - tw / 2 - 4.5, ly - 8, tw + 9, 16, 5);
        ctx.fill();
        ctx.strokeStyle = zero ? "rgba(240,168,60,0.45)" : "rgba(139,147,161,0.22)";
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = zero ? "rgba(240,168,60,0.95)" : "rgba(173,181,195,0.9)";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(txt, lx, ly + 0.5);
      }
    }
    /* Axe de orientation (0°) : du sujet jusqu'au cercle 5 m */
    ctx.strokeStyle = "rgba(240,168,60,0.45)";
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(subj.rot) * (5 * S + 6), cy + Math.sin(subj.rot) * (5 * S + 6));
    ctx.stroke();
    ctx.restore();
  }

  /* ── Lignes de distance sujet → éléments ── */
  function drawDistanceLines(ctx, scene, view, selId) {
    const subj = scene.elements.find(e => e.kind === "subject");
    if (!subj) return;
    const S = view.scale;
    const cx = X(view, subj.x), cy = Y(view, subj.y);
    ctx.save();
    for (const el of scene.elements) {
      if (el.id === subj.id) continue;
      if (el.kind === "furniture" && el.defId === "rug") continue;
      /* R20 : le matériel Élec ne se relie plus au sujet — sa distance ne
         sert à rien, son lien se voit dans les câbles tracés (Blushtools :
         la mesure est un outil explicite, pas une ligne automatique). */
      if (el.kind === "gear" && DATA.isElecDef(el.defId)) continue;
      const d = Math.hypot(el.x - subj.x, el.y - subj.y);
      if (d < 0.35) continue;
      const ex = X(view, el.x), ey = Y(view, el.y);
      const sel = el.id === selId;
      ctx.strokeStyle = sel ? "rgba(240,168,60,0.55)" : "rgba(139,147,161,0.17)";
      ctx.lineWidth = sel ? 1.3 : 1;
      ctx.setLineDash(sel ? [] : [3, 4]);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(ex, ey); ctx.stroke();
    }
    ctx.restore();
  }
  function drawDistanceLabels(ctx, scene, view, selId) {
    const subj = scene.elements.find(e => e.kind === "subject");
    if (!subj) return;
    const S = view.scale;
    const cx = X(view, subj.x), cy = Y(view, subj.y);
    ctx.save();
    ctx.font = "10px 'Cascadia Code', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const el of scene.elements) {
      if (el.id === subj.id) continue;
      if (el.kind === "furniture" && el.defId === "rug") continue;
      if (el.kind === "gear" && DATA.isElecDef(el.defId)) continue;   /* R20 : idem lignes de distance */
      const d = Math.hypot(el.x - subj.x, el.y - subj.y);
      if (d < 0.35) continue;
      const ex = X(view, el.x), ey = Y(view, el.y);
      const sel = el.id === selId;
      const lx = cx + (ex - cx) * 0.58, ly = cy + (ey - cy) * 0.58;
      let txt = d.toFixed(1).replace(".", ",") + " m";
      if (sel) {
        /* Angle par rapport à la face du sujet (0° = face, + = droite) */
        let rel = Math.atan2(ey - cy, ex - cx) - subj.rot;
        rel = Math.atan2(Math.sin(rel), Math.cos(rel));
        const deg = Math.round(rel * 180 / Math.PI);
        txt += "  ·  " + (deg === 0 ? "0° face" : Math.abs(deg) + "° " + (deg > 0 ? "D" : "G"));
      }
      const w = ctx.measureText(txt).width;
      ctx.fillStyle = "rgba(14,16,19,0.82)";
      rr(ctx, lx - w / 2 - 3.5, ly - 8, w + 7, 14, 4);
      ctx.fill();
      ctx.fillStyle = sel ? "#f0a83c" : "rgba(158,166,178,0.9)";
      ctx.fillText(txt, lx, ly + 0.5);
    }
    ctx.restore();
  }

  /* ── Nappe + faisceau d'une lumière ──
     Bug it8 : poolDist = height/tan(tilt) explose quand on monte la
     lumière ou qu'on redresse le tilt (51 m à h 4,5 tilt 5°) — la nappe
     débordait de tout cadre (clamp 60 m) et l'éventail du cône montait
     à 40 m. Correction : les deux sont PEINTS sous clip pièce (le mur
     coupe ce que la pièce coupe), la nappe au-delà d'un mur passe en
     « lavage rasant » atténué, et l'éventail s'arrête peu après le
     point d'impact au sol. */
  function drawPool(ctx, el, view, occ) {
    const R = Light.resolve(el, view.scene.weather);
    if (R.sun) return;   /* soleil (§5.2) : pas de nappe — il éclaire tout */
    const P = Light.pool(R);
    const S = view.scale;
    const rw = view.scene.room.w, rh = view.scene.room.h;
    const cx = P.cx * S + view.ox, cy = P.cy * S + view.oy;
    let floorLux = Light.intensityAt(R, P.cx, P.cy, 0);   /* R20 : let — atténué par les occulteurs */
    /* R20 (Yo blush) : la nappe est le receptacle des impacts au sol —
       un drapeau qui coupe le faisceau doit éteindre la nappe derrière.
       Transmission du centre de nappe (hauteur source → sol), puis des
       deux normales ±90° à 0,6 rad (le drapeau ne coupe jamais que le
       centre) — moyenne des deux : 0 en face d'un obstacle plein,
       ½ si la voûte est seulement partiellement couverte. */
    if (occ && occ.length) {
      const h0p = Math.max(0.3, R.h || 2);
      const tC = Light.transmission(view.scene, R.x, R.y, P.cx, P.cy, occ, h0p, 0);
      const nx2 = -Math.sin(P.rot), ny2 = Math.cos(P.rot);
      const tA = Light.transmission(view.scene, R.x, R.y,
        P.cx + nx2 * P.rad * 0.6, P.cy + ny2 * P.rad * 0.6, occ, h0p, 0);
      const tB = Light.transmission(view.scene, R.x, R.y,
        P.cx - nx2 * P.rad * 0.6, P.cy - ny2 * P.rad * 0.6, occ, h0p, 0);
      floorLux *= (tC + (tA + tB) / 2) / 2;
    }
    /* Sortie de pièce : atténuation CONTINUE avec la distance du centre au
       rectangle — le ×0,55 binaire faisait sauter la nappe au franchissement
       du mur (audit faisceau, nuit 2026-12-20). */
    const dOut = Math.hypot(Math.max(0, -P.cx, P.cx - rw), Math.max(0, -P.cy, P.cy - rh));
    /* R1 (2026-12-25) : plafond 0,42 → 0,30 — la nappe dominait le cône
       (mesure _beam-profile : faisceau PLUS bright au bout qu'auprès de la
       source). R1 bis : 0,30 → 0,24 ET chute rapide depuis le centre —
       l'ellipse de nappe fait 6,8 m de long (faisceau incliné, stretch
       = 1/sin(élévation)) et son dégradé (0,55 → 0,45·a) baignait TOUT le
       faisceau : l'axe du cône sombrait de 0,29 → 0,06 pendant que le pool
       montait de 0,002 → 0,30 — somme plate. Le cœur lumineux reste à
       l'impact, le milieu du faisceau n'est plus lavé. */
    const a = clamp(Math.pow(floorLux / Light.EXPO_REF, 0.5) * 0.4, 0.03, 0.24) / (1 + dOut / 12);
    const radMaj = P.rad * P.stretch * S, radMin = P.rad * S;
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.ox, view.oy, rw * S, rh * S);
    ctx.clip();
    ctx.translate(cx, cy);
    ctx.rotate(P.rot);
    /* R12 (2026-12-26, signalement 3) : le dégradé suit l'ELLIPSE — avant,
       circulaire de rayon radMaj (jusqu'à 21,7 m avec stretch 3,2), l'ellipse
       n'en utilisait que 31 % : bord de nappe à 55 % de son alpha → calque
       plat sur toute la pièce. Échelle locale (radMaj/radMin, 1) + dégradé
       circulaire de rayon radMin = dégradé fidèle à l'ellipse, mort à zéro
       sur son bord. */
    const gs = Math.max(1.001, radMaj / Math.max(radMin, 0.001));
    ctx.scale(gs, 1);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(radMin, 1));
    grad.addColorStop(0, ca(R.color, a));
    grad.addColorStop(0.35, ca(R.color, a * 0.5));
    grad.addColorStop(0.7, ca(R.color, a * 0.12));
    grad.addColorStop(1, ca(R.color, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, radMin * gs, radMin, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ── Faisceau progressif (R20, redo Blushtools 2026-12-28) ──
     Tour de comparaison Blushtools, bundle déminé (Gd/Gh/fn/un/Jo/Yo) :
     · SUB-VENTILATEURS par géométrie (Gd) : panel 2 le long de la
       largeur, tube 3 le long de la longueur, dôme/octa 3 décalés —
       la source n'est plus un point ;
     · PROFIL ANGULAIRE par type (un : aS$) : fresnel nu ÉTROIT
       (≤ 45° — le « spot nu » blush, ae$:false, bord net) → PLAT,
       fresnel large / dôme / grille → cos^0,65 (« autre spot »
       blush, ae$:true), softbox → 0,5, soie/diffusion → 0,45,
       panel/tube → 0,65, ≥ 170° → 0,35 ;
     · PORTE RÉELLE (Gh) : chaque tranche est projetée (Light.beamCast) —
       murs (rect ou room.pts) et occultateurs avec leur hauteur : un
       drapeau coupe le faisceau, une soie le divise, un sujet l'arrête ;
       la tranche s'éteint avant l'obstacle au lieu du clip rect vif ;
     · NAPPES D'IMPACT (Jo/Yo) : hits murs groupés par mur (max 3) →
       éventail 165° redessiné depuis le mur, α × rendement du ENDUIT
       de pièce (WALL_FIN) — la lumière lave le mur ;
     · RENVOI RÉFLECTEUR : hit sur un gear bounce → éventail dans la
       direction de réflexion (formule invariant par le signe de la
       normale), α × rendement de la FACE (argent/blanc/or/noir).
     Conservés de R12 : chute en mètres absolus (d0), a0 ∝ log cd,
     clip pièce, composite « lighter », lueur source ∝ taille. */
  function drawCone(ctx, el, view, occ) {
    const R = Light.resolve(el, view.scene.weather);
    /* Soleil (§5.2, 2026-12-20) : flèche de direction + petit disque —
       les rays sont parallèles, pas de cône. */
    if (R.sun) {
      const Sx = view.scale;
      const cx = R.x * Sx + view.ox, cy = R.y * Sx + view.oy;
      const len = Math.max(30, 1.7 * Sx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(R.dir.y, R.dir.x));
      ctx.strokeStyle = ca(R.color, 0.7);
      ctx.fillStyle = ca(R.color, 0.7);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-len * 0.5, 0);
      ctx.lineTo(len * 0.5, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(len * 0.5 + 8, 0);
      ctx.lineTo(len * 0.5 - 2, -5);
      ctx.lineTo(len * 0.5 - 2, 5);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-len * 0.5 - 6, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    const S = view.scale;
    const sc = view.scene;
    const P = Light.pool(R);
    /* Étendue GÉOMÉTRIQUE : impact au sol + rayon de nappe, plafonné 30 m. */
    const geoLen = Math.min(R.poolDist * 1.05 + P.rad, 30);
    /* Portée OPTIQUE (throw) : où le faisceau retombe sous ~50 lx
       (reachOf = √(Φ·gain/(Ω·lx))). Bornée par la géométrie mais jamais
       sous 4 m — c'est elle qui donne la longueur « réaliste » par type. */
    const throwM = Light.reachOf(R, 50);
    const lenM = Math.min(geoLen, Math.max(throwM, Math.min(geoLen, 4)));
    /* Demi-angle VU DE DESSUS : un cône incliné s'élargit au sol —
       tan(β) = tan(half)/cos(tilt) (audit faisceau, nuit 2026-12-20).
       ≥ 90° (lanterne, dôme 330°) : le cône enveloppe, pas de correction. */
    let half = Math.max(R.spreadR / 2, 6 * D2R);
    if (R.spreadR < Math.PI) half = Math.atan(Math.tan(half) / Math.max(0.2, Math.cos(el.tilt * D2R)));

    /* Alpha de base ∝ puissance. R1 (2026-12-25) : 0,09 → 0,16 par watt —
       le cœur du faisceau près de la source doit l'emporter sur la nappe.
       R12 (2026-12-26, signalement 3) : ∝ intensité RÉELLE cd =
       lumens×gain/omega (resolve inclut déjà le rhéostat), échelle log —
       2 000 cd → 0,08 ; 12 000 cd → 0,30. Avant : a0 ne dépendait que du
       rhéostat — une lanterne 100 W et un fresnel 1 kW à 100 % avaient le
       même faisceau, et rien ne baissait en approchant du bout du throw.
       Chantier B : haze/fog → faisceaux plus virés (× beam). */
    const wfB = (sc.weather && Light.WXF[sc.weather]) ? Light.WXF[sc.weather].beam : 1;
    const cd = (R.lumens || 0) * (R.gain || 1) / Math.max(0.2, R.omega || 2.4);
    const a0 = clamp(0.08 + 0.22 * clamp(Math.log10(Math.max(1, cd / 2000)) / Math.log10(6), 0, 1), 0.05, 0.30) * wfB;
    /* Profil angulaire — mapping Blushtools (un : cos(L·π/2)^aS$) :
       Gd distingue le « spot nu » étroit (ae$:false — PLAT, bord net du
       fresnel) de l'« autre spot » large (ae$:true — cos^0,65) : un LS 600d
       à 105° garde donc son cœur dominant (probe-faisceau2, axe/bord).
       softbox → 0,5 ; soie/diffusion → 0,45 ; dôme/grille/PAR/panel/tube →
       0,65 ; ≥ 170° → 0,35 (enveloppe). Avant R20 : 1,15 partout atténué. */
    const mod = el.modifier || "bare";
    const soft = !!(R.mod && R.mod.diffusion) || !!el.silk;
    const isDome = /^(dome|octa)/.test(mod);
    let f;
    if (mod === "bare" && R.model.kind === "fresnel" && !soft) f = R.spread <= 45 ? 0 : 0.65;
    else if (soft) f = 0.45;
    else if (/^box(60|90|120|150)$/.test(mod)) f = 0.5;
    else f = 0.65;
    if (R.spread >= 170) f = 0.35;

    /* Clip pièce (hérité R12) : le mur coupe ce que la pièce coupe —
       les éventails se TRANSLATENT d'eux-mêmes (fan), plus de CTM
       partagée lampe→tranches. */
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.ox, view.oy, sc.room.w * S, sc.room.h * S);
    ctx.clip();

    /* Lueur à la source : le corps de lumière brille (blobe radial doux).
       R20 : rayon ∝ taille du luminaire (Blush : glow α ∝ intensité,
       rayon ∝ taille) + translate propre (plus de CTM partagée). */
    const fxSz = R.model.size || [0.3, 0.3];
    const gr = Math.max(0.5 * S, 12) * clamp(0.7 + Math.hypot(fxSz[0], fxSz[1]) * 0.8, 0.7, 2.2);
    ctx.save();
    ctx.translate(R.x * S + view.ox, R.y * S + view.oy);
    const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, gr);
    gg.addColorStop(0, ca(R.color, a0 * 0.55));
    gg.addColorStop(1, ca(R.color, 0));
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(0, 0, gr, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    /* ── Éventail projeté (R20, Gh blush) ──
       nRays tranches sur spreadR (rad), origine monde (oX, oY) m, axe
       wRot rad, portée optique throwFan m. α = aBase·angF·chute·trans.
       taper : extinction douce au bout (rien de heurté) ; une tranche
       qui s'arrête à un obstacle reste BRIGHT — c'est la nappe de mur
       qui adoucit. collect : ramasse {w, r} (murs / réflecteurs).
       occUse : occulteurs projetés (vide = plan seul). */
    const h0 = Math.max(0.3, R.h || 2);
    const poolD = Math.max(0.5, R.poolDist || 8);
    function fan(oX, oY, wRot, spreadR, nRays, aBase, fExp, throwFan, taper, col, d0Fan, collect, occUse) {
      const halfF = Math.max(spreadR / 2, 4 * D2R);
      const d0F = clamp(d0Fan, 1, 8);
      ctx.save();
      ctx.translate(oX * S + view.ox, oY * S + view.oy);
      ctx.rotate(wRot);
      for (let i = 0; i < nRays; i++) {
        const aA = -halfF + (i / nRays) * 2 * halfF;
        const aB = -halfF + ((i + 1) / nRays) * 2 * halfF;
        const L = Math.abs((aA + aB) / 2) / halfF;      // 0 axe → 1 bord
        const angF = fExp > 0.001 ? Math.pow(Math.cos(Math.min(1, L) * Math.PI / 2), fExp) : 1;
        const A = aBase * angF;
        if (A < 0.004) continue;
        const wAng = wRot + (aA + aB) / 2;
        const dx = Math.cos(wAng), dy = Math.sin(wAng);
        const cast = Light.beamCast(sc, occUse, oX, oY, dx, dy, throwFan, h0, poolD);
        const zm = cast.z$;
        if (zm * S < 2) continue;
        if (collect && cast.wall) collect.w.push({ x: oX + dx * zm, y: oY + dy * zm, nx: cast.wall.nx, ny: cast.wall.ny, w: A * cast.trans });
        else if (collect && cast.hitEl) collect.r.push({ x: oX + dx * zm, y: oY + dy * zm, el: cast.hitEl.el, dx: dx, dy: dy, w: A * cast.trans,
          ang: Math.abs(L), kind: cast.hitEl.el.kind });
        /* Dégradé de profondeur — chute EN MÈTRES ABSOLUS (R12) ×
           traversée des occulteurs (Rs blush). */
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, zm * S);
        for (const tt of [0, 0.12, 0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
          const dd = tt * zm;
          let fall = Math.pow(1 + (dd / d0F) * (dd / d0F), -0.75);
          if (taper) fall *= 1 - Math.pow(tt, 2.2);
          g.addColorStop(tt, ca(col, A * 1.45 * Math.max(0, fall) * cast.trans));
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, zm * S, aA, aB);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    /* Sous-ventilateurs (Gd) : panel le long de la largeur (2), tube le
       long de la longueur (3), dôme/octa décalés (3) — α répartis ×1,35
       (1,2 tube), le recouvrement recompose en « lighter ». Décalage en
       y local (⊥ faisceau). */
    const kind = R.model.kind;
    let subsN = 1, subsAmp = 0, subsBoost = 1;
    const bodyLen = Math.max(el.w || fxSz[0] || 0.3, 0.2);
    if (kind === "panel") { subsN = clamp(Math.round(bodyLen * 3.28 / 7), 2, 4); subsAmp = 0.8; subsBoost = 1.35; }
    else if (kind === "tube") { subsN = 3; subsAmp = 0.8; subsBoost = 1.2; }
    else if (isDome) { subsN = 3; subsAmp = 0.5; subsBoost = 1.35; }
    const perpX = -Math.sin(el.rot), perpY = Math.cos(el.rot);
    const N = clamp(Math.round(R.spread / 4), 16, 40);
    const collect = { w: [], r: [] };
    const d0 = clamp(throwM / 2, 2, 8);
    for (let k = 0; k < subsN; k++) {
      const off = subsN > 1 ? (k / (subsN - 1) - 0.5) * subsAmp * bodyLen : 0;
      fan(R.x + perpX * off, R.y + perpY * off, el.rot, half * 2, N,
        a0 * (subsN > 1 ? subsBoost / subsN : 1), f, lenM, true, R.color, d0, collect, occ || []);
    }

    /* ── Nappes d'impact (Jo/Yo) ──
       Hits murs groupés par mur (secteur de normale, max 3) → éventail
       165° redessiné depuis le mur (0,45 m selon la normale intérieure),
       portée ∝ emprise, α = a0 × 0,95 × rendement du ENDUIT de pièce
       (WALL_FIN : blanc 0,55 → noir 0,10) × sa teinte (bois réchauffe) —
       même forme que Yo blush (α·0,95·g.r·B) : la nappe reste un
       renvoi, jamais plus forte que le faisceau qui la nourrit
       (probe-r1 P4 / probe-r12 P5 : sans ce cap, le bout d'axe près du
       mur s'embrasait — 216 vs 130 au lieu de décroître). */
    const fin = Light.WALL_FIN[sc.room.fin] || Light.WALL_FIN.blanc;
    const groups = new Map();
    for (const h of collect.w) {
      const key = Math.round(Math.atan2(h.ny, h.nx) / (Math.PI / 4));
      let g = groups.get(key);
      if (!g) { g = []; groups.set(key, g); }
      g.push(h);
    }
    const washCol = [clamp(R.color[0] * fin.tint[0], 0, 1), clamp(R.color[1] * fin.tint[1], 0, 1), clamp(R.color[2] * fin.tint[2], 0, 1)];
    let nWall = 0;
    for (const g of groups.values()) {
      if (nWall >= 3) break;
      const M = g.reduce((s, h) => s + h.w, 0);
      if (M < a0 * 0.5) continue;
      let nx = 0, ny = 0, cxw = 0, cyw = 0;
      for (const h of g) { nx += h.nx * h.w; ny += h.ny * h.w; cxw += h.x * h.w; cyw += h.y * h.w; }
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      cxw /= M; cyw /= M;
      const tx = -ny, ty = nx;
      let s0 = Infinity, s1 = -Infinity;
      for (const h of g) { const s = h.x * tx + h.y * ty; if (s < s0) s0 = s; if (s > s1) s1 = s; }
      const span = clamp(s1 - s0, 0.8, 8);
      const throwW = clamp(span * 0.9 + 0.8, 1.2, 4.5);
      const B = clamp(M / (a0 * 10), 0.25, 1) * clamp(g.length / 5, 0.45, 1);
      fan(cxw + nx * 0.45, cyw + ny * 0.45, Math.atan2(ny, nx), 165 * D2R,
        clamp(Math.round(6 + span), 6, 12), a0 * 0.95 * fin.r * B, 0.65, throwW, true, washCol, throwW / 2, null, []);
      nWall++;
    }

    /* ── Renvoi réflecteur (Yo, hits bounce) ──
       Un éventail par réflecteur heurté, direction = réflexion du rayon
       incident (d − 2(d·n)n — invariant par le signe de n), α ×
       rendement de la FACE (même table que bounceContribs). */
    const byRefl = new Map();
    for (const h of collect.r) {
      const gdR = DATA.gearById[h.el.defId];
      if (!gdR || !gdR.bounce) continue;
      /* R20 : seuls les rayons centraux (face pleine du disque) — un
         sujet ou un meuble posé devant le réflecteur ne doit pas
         déclencher de renvoi. */
      if (h.kind !== "gear" || h.ang > 0.6) continue;
      let g = byRefl.get(h.el.id);
      if (!g) { g = []; byRefl.set(h.el.id, g); }
      g.push(h);
    }
    const SURF_GAIN = { argent: 0.45, blanc: 0.42, or: 0.33, noir: 0.024, diffusion: 0.22 };
    for (const g of byRefl.values()) {
      const elR = g[0].el, gdR = DATA.gearById[elR.defId];
      const gain = SURF_GAIN[elR.surface] !== undefined ? SURF_GAIN[elR.surface] : 0.45;
      if (gain < 0.05) continue;
      const M = g.reduce((s, h) => s + h.w, 0);
      const B = clamp(M / (a0 * 4), 0.3, 1);
      const rnx = Math.cos(elR.rot || 0), rny = Math.sin(elR.rot || 0);
      let ix = 0, iy = 0;
      for (const h of g) { ix += h.dx; iy += h.dy; }
      const il = Math.hypot(ix, iy) || 1;
      ix /= il; iy /= il;
      const dot = ix * rnx + iy * rny;
      const rdx = ix - 2 * dot * rnx, rdy = iy - 2 * dot * rny;
      let cxr = 0, cyr = 0;
      for (const h of g) { cxr += h.x; cyr += h.y; }
      cxr /= g.length; cyr /= g.length;
      fan(cxr, cyr, Math.atan2(rdy, rdx), 120 * D2R, 10,
        a0 * 0.55 * (gain / 0.45) * B, 0.65, 2.5, true, R.color, 1.2, null, []);
    }
    ctx.restore();
  }
  /* ── Audit (j) : cache pathWarnings / floorShadows ──
     Recalculés uniquement quand ce qui les influence change — sans
     fenêtre temporelle (jamais de valeur périmée entre deux frames) :
     chemins caméra = signature caméras/sujets/matériel (positions
     arrondies au cm) ; ombres = signature de TOUS les éléments
     (position, rot, hauteur — les occulteurs portent aussi des ombres,
     les dragger doit les faire bouger) + pour les lumières (puissance,
     modificateur, soie, gel) et le soleil (azimut, hauteur — le slider
     « Hauteur solaire » change la longueur des ombres parallèles).
     + cache par élément clée sur SA position/hauteur/rotation.
     markShadowsDirty (afterChange structurel) vide les deux caches. */
  const _throttle = { sh: new Map(), shKey: "", pwKey: "", pw: null, heatKey: "" };
  function _r2(v) { return Math.round((v || 0) * 100); }
  function _pwKey(scene, subjId) {
    /* (#28) le sujet ciblé entre dans la signature : deux sujets, preview
       commutée → signatures distinctes → avertissements recalculés */
    let s = String(scene.elements.length) + "#" + (subjId || "");
    for (const e of scene.elements) {
      if (e.kind === "camera" || e.kind === "subject" || e.kind === "gear") {
        s += "|" + e.kind + e.id + _r2(e.x) + "," + _r2(e.y) + "," + _r2(e.height) + "," + _r2(e.rot);
      }
    }
    return s;
  }
  function _shKey(scene) {
    let s = String(scene.elements.length);
    for (const e of scene.elements) {
      s += "|" + e.kind + e.id + _r2(e.x) + "," + _r2(e.y) + "," + _r2(e.rot) + "," + _r2(e.height);
      if (e.kind === "light") {
        s += "," + (e.on === false ? 0 : Math.round(e.power || 0))
          + "," + (e.modifier || "") + (e.silk ? "*" : "") + (e.gel || "")
          + "," + _r2(e.sunAz) + "," + _r2(e.sunAlt)
          + (e.sunCond || "") + (e.sunSky === false ? "-sky0" : "");
      }
    }
    return s;
  }
  function pathWarnCached(scene, view) {
    const sid = view && view.subjP && view.subjP.kind === "subject" ? view.subjP.id : "";
    const k = _pwKey(scene, sid);
    if (k !== _throttle.pwKey) { _throttle.pwKey = k; _throttle.pw = Light.pathWarnings(scene, sid); }
    return _throttle.pw;
  }
  function shadowsCached(el, view) {
    const lk = _shKey(view.scene);
    if (lk !== _throttle.shKey) { _throttle.shKey = lk; _throttle.sh.clear(); }
    const key = el.id + "|" + _r2(el.x) + "," + _r2(el.y) + "," + _r2(el.height) + "," + _r2(el.rot);
    let v = _throttle.sh.get(key);
    if (!v) { v = Light.floorShadows(view.scene, el); _throttle.sh.set(key, v); }
    return v;
  }

  /* ── Ombres portées ── */
  function drawShadows(ctx, el, view) {
    const shadows = shadowsCached(el, view);
    const S = view.scale;
    for (const sh of shadows) {
      const toS = p => ({ x: p.x * S + view.ox, y: p.y * S + view.oy });
      const base = sh.base.map(toS), proj = sh.proj.map(toS);
      ctx.fillStyle = "rgba(5,6,9," + sh.alpha + ")";
      /* Base + projetée + jupe de raccord point par point */
      for (let i = 0; i < base.length; i++) {
        const j = (i + 1) % base.length;
        poly(ctx, [base[i], base[j], proj[j], proj[i]]);
        ctx.fill();
      }
      poly(ctx, base); ctx.fill();
      poly(ctx, proj); ctx.fill();
      /* Pénombre : 2e passe légèrement agrandie et plus claire */
      if (sh.soft > 0.25) {
        let cx = 0, cy = 0;
        for (const p of proj) { cx += p.x; cy += p.y; }
        cx /= proj.length; cy /= proj.length;
        const grow = 1 + sh.soft * 0.16;
        ctx.fillStyle = "rgba(5,6,9," + sh.alpha * 0.4 + ")";
        const proj2 = proj.map(p => ({ x: cx + (p.x - cx) * grow, y: cy + (p.y - cy) * grow }));
        poly(ctx, proj2); ctx.fill();
      }
    }
  }

  /* ─────────── Éléments ─────────── */
  function drawElement(ctx, el, view, ui) {
    /* P4d : échelle du matériel (fixtureScale) — gear + light uniquement,
       autour du point de pose (faisceaux/cones restent à l'échelle monde).
       Pas de save ici : tous les callers (renderPlan éléments + fantôme,
       drawElementIcon) englobent l'appel d'un save/restore qui remet la
       CTM. view.scene absent = icônes palette/inspecteur → échelle 1. */
    if (el.kind === "light" || el.kind === "gear") {
      const k = Math.min(2, Math.max(0.5, (view.scene && view.scene.fixtureScale) || 1)) * (el.fxSize || 1);
      if (k !== 1) {
        const cx = X(view, el.x), cy = Y(view, el.y);
        ctx.translate(cx, cy);
        ctx.scale(k, k);
        ctx.translate(-cx, -cy);
      }
    }
    switch (el.kind) {
      case "subject":  return drawSubject(ctx, el, view);
      case "camera":   return drawCamera(ctx, el, view);
      case "light":    return drawLight(ctx, el, view);
      case "furniture":return drawFurniture(ctx, el, view);
      case "gear":     return drawGear(ctx, el, view);
    }
  }
  const X = (view, x) => x * view.scale + view.ox;
  const Y = (view, y) => y * view.scale + view.oy;

  function drawSubject(ctx, el, view) {
    const S = view.scale;
    const cx = X(view, el.x), cy = Y(view, el.y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(el.rot);
    /* Assise (nuit 2026-12-20) : emprise du siège sous le buste —
       rectangle (chaise, fauteuil, canapé) ou cercle (tabouret).
       Dessinée avant : le buste recouvre l'avant de l'emprise. */
    if (el.pose === "assis" || el.pose === "assisBrasBas") {
      const sf = el.seat ? DATA.furnById[el.seat] : null;
      const sw = (sf ? sf.w : 0.46) * S, sd = (sf ? sf.d : 0.52) * S;
      ctx.fillStyle = "rgba(96,78,58,0.30)";
      ctx.strokeStyle = "rgba(0,0,0,0.35)";
      ctx.lineWidth = 1;
      if (sf && sf.shape === "circle") {
        ctx.beginPath(); ctx.arc(-sd * 0.18, 0, Math.max(sw, sd) * 0.5, 0, Math.PI * 2);
      } else {
        rr(ctx, -sd * 0.62, -sw * 0.5, sd * 0.85, sw, 2);
      }
      ctx.fill(); ctx.stroke();
    }
    /* R13d (2026-12-26) : formes du plan dérivées du modèle de base unique
       (js/mannequin.js) — mêmes ratios que la vue 3D : épaules = envergure
       latérale × profondeur cage, tête = ellipse crâne (0,73·R latéral ×
       headD profondeur, 1 cm avant), oreilles, nez saillant. Avant : ellipse
       épaules 0,5×0,31·shoulders (axes inversés) + tête ronde 1,25×headR. */
    const seatHp = (el.pose === "assis" || el.pose === "assisBrasBas")
      ? ((el.seat && DATA.furnById[el.seat] && DATA.furnById[el.seat].seatH) || 0.45) : 0;
    /* R14 (2026-12-27) : LE VRAI MODÈLE 3D Meshy au plan — maille GLB
       rendue en top orthographique (js/meshmannequin.js), lumières de la
       scène via lightsFrom. Rotation encrée par le translate+rotate ci-dessus
       (+x local = avant = nez). Fallback : formes 2.5D R13d si GLB absent. */
    let hr = -1;
    if (MeshMannequin.ready()) {
      hr = MeshMannequin.drawTop({
        ctx, cx, cy, rot: el.rot, S, el,
        scene: view.scene, info: null,
        dpr: window.devicePixelRatio || 1,
        amb: 0.5, seatH: seatHp,
      });
    }
    if (hr < 0) {
      const mgP = Mannequin.dims(el, Light.headHeightOf(el), seatHp);
      hr = Mannequin.drawTop(ctx, {
        S, g: mgP,
        mannequin: el.model === "mannequin",
        shirt: el.shirt, skin: el.skin,
      });
    }
    ctx.restore();
  }

  function drawCamera(ctx, el, view) {
    const S = view.scale;
    const cx = X(view, el.x), cy = Y(view, el.y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(el.rot);
    /* Support */
    ctx.strokeStyle = "#4a515e";
    ctx.lineWidth = 1.6;
    if (el.mount === "tripode") {
      for (const a of [2.4, Math.PI, -2.4]) {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 0.34 * S, Math.sin(a) * 0.34 * S);
        ctx.stroke();
      }
    } else if (el.mount === "slider" || el.mount === "dolly") {
      ctx.beginPath();
      ctx.moveTo(-0.4 * S, -0.05 * S); ctx.lineTo(0.4 * S, -0.05 * S);
      ctx.moveTo(-0.4 * S, 0.05 * S);  ctx.lineTo(0.4 * S, 0.05 * S);
      ctx.stroke();
    } else if (el.mount === "gimbal") {
      ctx.beginPath(); ctx.arc(0, 0, 0.16 * S, 0.6, Math.PI * 2 - 0.6); ctx.stroke();
    }
    /* Corps */
    ctx.fillStyle = "#23262d";
    ctx.strokeStyle = el.mount === "epaule" || el.mount === "main" ? "#58b7d6" : "#4a515e";
    ctx.lineWidth = 1.4;
    rr(ctx, -0.16 * S, -0.09 * S, 0.30 * S, 0.18 * S, 3);
    ctx.fill(); ctx.stroke();
    /* Objectif */
    ctx.fillStyle = "#14161a";
    ctx.beginPath();
    ctx.arc(0.20 * S, 0, 0.062 * S, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#58b7d6";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    /* Témoin enregistrement */
    ctx.fillStyle = "#e06555";
    ctx.beginPath(); ctx.arc(-0.11 * S, -0.05 * S, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawLight(ctx, el, view) {
    const S = view.scale;
    /* view.scene absent = icônes palette/inspecteur → météo none */
    const R = Light.resolve(el, view.scene && view.scene.weather);
    const cx = X(view, el.x), cy = Y(view, el.y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(el.rot);

    /* Pied / trépied */
    ctx.strokeStyle = el.on ? "#565e6d" : "#3a414c";
    ctx.lineWidth = 1.5;
    for (const a of [2.35, Math.PI, -2.35]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 0.22 * S, Math.sin(a) * 0.22 * S);
      ctx.stroke();
    }

    /* Modificateur (devant la tête, dans +x local) */
    const ms = R.size * S;
    ctx.fillStyle = el.on ? "#2b303a" : "#22252c";
    ctx.strokeStyle = el.on ? "#6a7383" : "#454c58";
    ctx.lineWidth = 1.3;
    const mid = el.modifier;
    if (mid === "bare") {
      ctx.beginPath();
      ctx.arc(0.10 * S, 0, ms * 0.55, -Math.PI / 2, Math.PI / 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (mid === "barndoor") {
      const w = ms * 1.1;
      rr(ctx, 0.12 * S, -w / 2, w * 0.5, w, 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      const bx = 0.12 * S + w * 0.5;
      ctx.moveTo(bx, -w / 2); ctx.lineTo(bx + w * 0.34, -w * 0.72);
      ctx.moveTo(bx,  w / 2); ctx.lineTo(bx + w * 0.34,  w * 0.72);
      ctx.moveTo(bx, -w / 6); ctx.lineTo(bx + w * 0.3, -w * 0.3);
      ctx.moveTo(bx,  w / 6); ctx.lineTo(bx + w * 0.3,  w * 0.3);
      ctx.stroke();
    } else if (mid.startsWith("grid")) {
      const w = ms * 1.15;
      rr(ctx, 0.12 * S, -w / 2, w * 0.62, w, 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      for (let i = 1; i < 3; i++) {
        ctx.moveTo(0.12 * S + w * 0.62 * i / 3, -w / 2);
        ctx.lineTo(0.12 * S + w * 0.62 * i / 3,  w / 2);
        ctx.moveTo(0.12 * S, -w / 2 + w * i / 3);
        ctx.lineTo(0.12 * S + w * 0.62, -w / 2 + w * i / 3);
      }
      ctx.stroke();
    } else if (mid.startsWith("box") || mid.startsWith("light-box")) {
      rr(ctx, 0.12 * S, -ms / 2, ms * 0.72, ms, 2);
      ctx.fill(); ctx.stroke();
    } else if (mid === "nsight") {
      rr(ctx, 0.12 * S, -ms * 0.26, ms * 0.95, ms * 0.52, 2);
      ctx.fill(); ctx.stroke();
    } else if (mid === "silk") {
      const w = ms * 1.1;
      rr(ctx, 0.12 * S, -w / 2, w * 0.55, w, 2);
      ctx.fill();
      ctx.fillStyle = "rgba(230,235,240,0.16)"; ctx.fill();
      ctx.stroke();
    } else if (mid.startsWith("dome") || mid === "light-dome-60" || mid === "light-dome-90") {
      const r = ms * 0.55;
      ctx.beginPath();
      ctx.arc(0.10 * S + r * 0.6, 0, r, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0.10 * S + r * 0.6, 0, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
    } else if (mid.startsWith("octa-dome") || mid === "light-dome-mini-se") {
      /* Octa Dome / Mini SE (it11→it12) : octogonal — 8 côtés, double membrane */
      const r = ms * 0.62, cx2 = 0.10 * S + r * 0.62;
      for (const k of [1, 0.5]) {
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = Math.PI / 8 + i * Math.PI / 4;
          const px2 = cx2 + Math.cos(a) * r * k, py2 = Math.sin(a) * r * k;
          i ? ctx.lineTo(px2, py2) : ctx.moveTo(px2, py2);
        }
        ctx.closePath();
        if (k === 1) ctx.fill();
        ctx.stroke();
      }
    } else if (mid.startsWith("lantern")) {
      ctx.beginPath();
      ctx.arc(0.10 * S + ms * 0.45, 0, ms * 0.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0.10 * S + ms * 0.45, -ms * 0.5);
      ctx.lineTo(0.10 * S + ms * 0.45, ms * 0.5);
      ctx.stroke();
    } else if (mid === "beauty") {
      ctx.beginPath();
      ctx.arc(0.12 * S + ms * 0.3, 0, ms * 0.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(0.12 * S + ms * 0.3, 0, ms * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (mid === "umbrella") {
      ctx.beginPath();
      ctx.moveTo(0.1 * S, 0);
      ctx.arc(0.1 * S, 0, ms * 0.75, -1.05, 1.05);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (mid === "refl60") {
      ctx.beginPath();
      ctx.moveTo(0.1 * S, 0);
      ctx.arc(0.1 * S, 0, ms * 0.85, -0.62, 0.62);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (mid === "snoot") {
      ctx.beginPath();
      ctx.moveTo(0.10 * S, -ms * 0.28);
      ctx.lineTo(0.10 * S + ms * 1.7, -ms * 0.14);
      ctx.lineTo(0.10 * S + ms * 1.7,  ms * 0.14);
      ctx.lineTo(0.10 * S,  ms * 0.28);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (mid.startsWith("spotlight") || mid.startsWith("fresnel") || mid.startsWith("mini-fresnel") || mid.startsWith("reflector") || mid.startsWith("mini-reflector")) {
      /* Optique (Spotlight SE, Fresnel, Réflecteur — it12) : lentille */
      const r3 = ms * 0.55, cx3 = 0.10 * S + r3 * 0.5;
      ctx.beginPath();
      ctx.arc(cx3, 0, r3, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx3, 0, r3 * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    }

    /* Tête de la lumière */
    const hr = Math.max(0.085 * S, 5);
    if (el.on) {
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, hr * 2.6);
      glow.addColorStop(0, ca(R.color, 0.5));
      glow.addColorStop(1, ca(R.color, 0));
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, 0, hr * 2.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = el.on ? Light.cssRGB(R.color, 0.92) : "#3a3f49";
    ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#0e1013";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawFurniture(ctx, el, view) {
    const S = view.scale;
    const d = DATA.furnById[el.defId] || {};
    const cx = X(view, el.x), cy = Y(view, el.y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(el.rot);
    const alpha = d.alpha || 1;
    ctx.globalAlpha = alpha;
    if (d.shape === "circle") {
      ctx.fillStyle = el.color;
      ctx.beginPath(); ctx.arc(0, 0, el.w / 2 * S, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath(); ctx.arc(0, 0, el.w / 2 * S - 4, 0, Math.PI * 2); ctx.stroke();
    } else if (d.shape === "cyc") {
      ctx.fillStyle = el.color;
      rr(ctx, -el.w / 2 * S, -el.d / 2 * S, el.w * S, el.d * S, 6);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1.4; ctx.stroke();
      /* courbe du cyclorama */
      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.beginPath();
      ctx.moveTo(-el.w / 2 * S + 8, el.d / 2 * S - 6);
      ctx.quadraticCurveTo(-el.w / 2 * S + 26, el.d / 2 * S - 6, -el.w / 2 * S + 26, el.d / 2 * S - 24);
      ctx.stroke();
    } else {
      ctx.fillStyle = el.color;
      rr(ctx, -el.w / 2 * S, -el.d / 2 * S, el.w * S, el.d * S, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.42)"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.09)"; ctx.lineWidth = 1;
      rr(ctx, -el.w / 2 * S + 3, -el.d / 2 * S + 3, el.w * S - 6, el.d * S - 6, 3);
      ctx.stroke();
      /* Coussins de canapé / fauteuil */
      if (el.defId === "sofa2" || el.defId === "armchair") {
        ctx.strokeStyle = "rgba(0,0,0,0.3)";
        ctx.beginPath();
        ctx.moveTo(0, -el.d / 2 * S + 5); ctx.lineTo(0, el.d / 2 * S - 5);
        ctx.stroke();
      }
      if (d.screen) {
        ctx.fillStyle = "#2e3a4a";
        rr(ctx, -el.w / 2 * S + 5, -el.d / 2 * S + 4, el.w * S - 10, el.d * S - 12, 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawGear(ctx, el, view) {
    const S = view.scale;
    const shape = DATA.GEAR_SHAPE[el.defId];
    const gdD = DATA.gearById[el.defId];
    const cx = X(view, el.x), cy = Y(view, el.y);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(el.rot);
    ctx.lineWidth = 1.4;

    /* Panneau réflecteur rectangulaire debout : fine tranche colorée */
    if (gdD && gdD.bounce && gdD.ph) {
      const surfP = { argent: "#c6ccd6", blanc: "#e6e6e2", or: "#d2a94f", noir: "#2a2d33", diffusion: "#dfe3e8" }[el.surface] || "#c6ccd6";
      const wP = el.w * S, dP = Math.max(el.d * S, 5);
      ctx.fillStyle = surfP;
      rr(ctx, -wP / 2, -dP / 2, wP, dP, 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,0.30)";
      ctx.beginPath(); ctx.moveTo(-wP / 2 + 3, 0); ctx.lineTo(wP / 2 - 3, 0); ctx.stroke();
      ctx.restore();
      return;
    }

    /* Tissu (nuit 2026-12-20 — shape GEAR = rect, les cas « flag » du
       switch étaient morts) : drapeau, floppy, soie/scrims, cadre
       diffusion — tranche de toile + extrémités du pied */
    if (gdD && gdD.block === 1 && !gdD.bounce) {
      const w = el.w * S, dpt = Math.max(el.d * S, 5);
      const isSoie = gdD.transmit !== undefined;
      ctx.fillStyle = isSoie ? "rgba(226,230,236,0.5)" : "#191b20";
      rr(ctx, -w / 2, -dpt / 2, w, dpt, 2);
      ctx.fill();
      ctx.strokeStyle = isSoie ? "#8b93a1" : "#3d434e";
      ctx.stroke();
      /* Pied (tête grip vue de dessus) */
      ctx.fillStyle = "#3d434e";
      ctx.beginPath(); ctx.arc(-w / 2 + 6, 0, 3.4, 0, Math.PI * 2); ctx.fill();
      if (gdD.cutTilt) {
        /* Cutter bash (R11) : barre d'inclinaison depuis la tête grip */
        ctx.strokeStyle = "#565d6b"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-w / 2 + 6, 0);
        ctx.lineTo(-w / 2 + 6 + w * 0.2, -dpt * 0.9); ctx.stroke();
        ctx.lineWidth = 1;
      }
      ctx.restore();
      return;
    }

    /* Pratique visible (§5.3, 2026-12-20) : corps + halo chaud —
       l'essentiel est la lueur ; éteint = corps gris sans halo */
    if (gdD && gdD.emit) {
      const onP = el.emitOn !== false;
      const colP = Light.hexRGB(gdD.emit.color || "#ffd9a8");
      if (onP) {
        const grP = Math.max(14, 0.9 * S);
        const gH = ctx.createRadialGradient(0, 0, 0, 0, 0, grP);
        gH.addColorStop(0, ca(colP, 0.32));
        gH.addColorStop(0.55, ca(colP, 0.12));
        gH.addColorStop(1, ca(colP, 0));
        ctx.fillStyle = gH;
        ctx.beginPath(); ctx.arc(0, 0, grP, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = onP ? ca(colP, 0.95) : "#4a4f58";
      ctx.beginPath(); ctx.arc(0, 0, Math.max(3.2, el.w * 0.32 * S), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.stroke();
      ctx.restore();
      return;
    }

    /* Prise murale (redo Blushtools, 2026-12-24) : petite plaque claire +
       deux contacts — repère d'alimentation posé au plan ; les rallonges des
       lumières secteur en découlent (DATA.cordPlan). */
    if (gdD && gdD.shape === "outlet") {
      const w = el.w * S, dpt = Math.max(el.d * S, 7);
      ctx.fillStyle = "#dfe3e8";
      rr(ctx, -w / 2, -dpt / 2, w, dpt, 2.5);
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.55)"; ctx.stroke();
      ctx.fillStyle = "#23262d";
      const r = Math.min(w, dpt) * 0.17;
      ctx.beginPath(); ctx.arc(-w * 0.19, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w * 0.19, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    switch (shape) {
      case "circle": { /* (#17) l'ancien case "reflector" était mort : le
                          5-en-1 a shape "circle" (data.js) — chute identique */
        const r = el.w / 2 * S;
        const surf = { argent: "#c6ccd6", blanc: "#e6e6e2", or: "#d2a94f", noir: "#2a2d33", diffusion: "#dfe3e8" }[el.surface] || "#c6ccd6";
        ctx.fillStyle = surf;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.28, r, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.18, r * 0.8, 0, 0, Math.PI * 2); ctx.stroke();
        break;
      }
      case "tripod": {
        /* Trépied / magic leg (nuit 2026-12-20) : 3 jambes, moyeu, tête ;
           poignée de pan en biais pour le trépied standard */
        ctx.strokeStyle = "#565e6d";
        for (const a of [Math.PI / 2, Math.PI / 2 + 2.09, Math.PI / 2 - 2.09]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * el.w / 2 * S, Math.sin(a) * el.w / 2 * S);
          ctx.stroke();
        }
        ctx.fillStyle = "#2b303a";
        ctx.beginPath(); ctx.arc(0, 0, 0.07 * S, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#565e6d"; ctx.stroke();
        if (el.defId !== "magic-leg") {
          ctx.strokeStyle = "#454c58"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(el.w * 0.34 * S, el.w * 0.22 * S); ctx.stroke();
        }
        break;
      }
      case "cstand": {
        /* C-stand / combo : 3 jambes, moyeu, bras grip (axe +x après
           rotation) + contrepoids — la rotation oriente le bras */
        ctx.strokeStyle = "#565e6d";
        for (const a of [Math.PI / 2, Math.PI / 2 + 2.09, Math.PI / 2 - 2.09]) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * el.w / 2 * S, Math.sin(a) * el.w / 2 * S);
          ctx.stroke();
        }
        ctx.fillStyle = "#2b303a";
        ctx.beginPath(); ctx.arc(0, 0, 0.075 * S, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#565e6d"; ctx.stroke();
        ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(-el.w * 0.30 * S, 0); ctx.lineTo(el.w * 0.55 * S, 0); ctx.stroke();
        ctx.fillStyle = "#3d434e";
        ctx.beginPath(); ctx.arc(-el.w * 0.30 * S, 0, 0.055 * S, 0, Math.PI * 2); ctx.fill();
        break;
      }
      case "boom": {
        const arm = el.arm * S;
        ctx.strokeStyle = "#565e6d";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(arm, 0); ctx.stroke();
        /* Contrepoids */
        ctx.beginPath(); ctx.moveTo(-arm * 0.22, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.fillStyle = "#3d434e";
        ctx.beginPath(); ctx.arc(-arm * 0.22, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        /* Micro */
        ctx.fillStyle = "#23262d";
        rr(ctx, arm - 4, -4, 16, 8, 4);
        ctx.fill();
        ctx.strokeStyle = "#6a7383"; ctx.stroke();
        break;
      }
      case "micstand": {
        ctx.strokeStyle = "#565e6d";
        ctx.beginPath(); ctx.arc(0, 0, 0.2 * S, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#23262d";
        ctx.beginPath(); ctx.arc(0, 0, 0.055 * S, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#6a7383"; ctx.stroke();
        break;
      }
      /* ── redo Blushtools P4a (2026-12-24) : shapes plateau ── */
      case "truss": {
        /* Truss vue de dessus : 2 longerons + croisillons en zigzag */
        const wT = el.w * S, dT = Math.max(el.d * S, 6);
        ctx.fillStyle = "rgba(86,94,109,0.28)";
        rr(ctx, -wT / 2, -dT / 2, wT, dT, 2);
        ctx.fill();
        ctx.strokeStyle = "#8b93a1"; ctx.lineWidth = 1.4;
        rr(ctx, -wT / 2, -dT / 2, wT, dT, 2);
        ctx.stroke();
        ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1;
        ctx.beginPath();
        const nT = Math.max(3, Math.round(el.w / 0.5));
        for (let i = 0; i < nT; i++) {
          const x0 = -wT / 2 + (wT * i) / nT, x1 = -wT / 2 + (wT * (i + 1)) / nT;
          ctx.moveTo(x0, i % 2 ? -dT / 2 : dT / 2);
          ctx.lineTo(x1, i % 2 ? dT / 2 : -dT / 2);
        }
        ctx.stroke();
        break;
      }
      case "goalpost": {
        /* Goalpost : perche horizontale épaisse + 2 bases de pieds */
        const wG = el.w * S, dG = Math.max(el.d * S, 6);
        ctx.strokeStyle = "#8b93a1"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-wG / 2, 0); ctx.lineTo(wG / 2, 0); ctx.stroke();
        ctx.fillStyle = "#3d434e";
        for (const sg of [-1, 1]) {
          rr(ctx, sg * wG / 2 - 5, -dG / 2, 10, dG, 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1; ctx.stroke();
        }
        break;
      }
      case "track": {
        /* Voie dolly : 2 rails + traverses */
        const wR = el.w * S, dR = Math.max(el.d * S, 6);
        ctx.strokeStyle = "#8b93a1"; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-wR / 2, -dR / 2); ctx.lineTo(wR / 2, -dR / 2);
        ctx.moveTo(-wR / 2, dR / 2); ctx.lineTo(wR / 2, dR / 2);
        ctx.stroke();
        ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1;
        ctx.beginPath();
        const nR = Math.max(3, Math.round(el.w / 0.4));
        for (let i = 0; i <= nR; i++) {
          const xR = -wR / 2 + (wR * i) / nR;
          ctx.moveTo(xR, -dR / 2); ctx.lineTo(xR, dR / 2);
        }
        ctx.stroke();
        break;
      }
      case "jib": {
        /* Jib : pivot (moyeu), bras avant, contrepoids à disques arrière */
        ctx.fillStyle = "#2b303a";
        ctx.beginPath(); ctx.arc(0, 0, 0.08 * S, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
        ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-el.w * 0.30 * S, 0); ctx.lineTo(el.w * 0.62 * S, 0);
        ctx.stroke();
        ctx.fillStyle = "#3d434e";
        ctx.beginPath(); ctx.arc(-el.w * 0.30 * S, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-el.w * 0.22 * S, 0, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
        /* tête caméra (plaque) à l'extrémité */
        ctx.fillStyle = "#23262d";
        rr(ctx, el.w * 0.62 * S - 3, -4, 8, 8, 2);
        ctx.fill();
        break;
      }
      case "slider": {
        /* Slider : rail fin + carrosse */
        const wS = el.w * S, dS = Math.max(el.d * S, 5);
        ctx.fillStyle = "#3d434e";
        rr(ctx, -wS / 2, -dS / 2, wS, dS, dS / 2);
        ctx.fill();
        ctx.strokeStyle = "#8b93a1"; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = "#23262d";
        rr(ctx, -wS * 0.12, -dS, wS * 0.24, dS * 2, 2);
        ctx.fill();
        ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
        break;
      }
      case "note": {
        /* Note fléchée : étiquette texte + flèche vers l'axe +x (la
           rotation oriente la flèche). Texte = noteTxt sinon le nom. */
        const wN = el.w * S, hN = Math.max(el.d * S, 14);
        ctx.fillStyle = "rgba(240,168,60,0.14)";
        rr(ctx, -wN / 2, -hN / 2, wN, hN, 4);
        ctx.fill();
        ctx.strokeStyle = "#f0a83c"; ctx.lineWidth = 1.2;
        rr(ctx, -wN / 2, -hN / 2, wN, hN, 4);
        ctx.stroke();
        ctx.fillStyle = "#f0c88a";
        ctx.font = "600 " + Math.max(8, hN * 0.42) + "px 'Segoe UI', sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const txtN = (el.noteTxt || el.name || "").slice(0, 22);
        ctx.fillText(txtN, 0, 0.5);
        /* Flèche : hampe + pointe, côté +x */
        ctx.strokeStyle = "#f0a83c"; ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(wN / 2, 0); ctx.lineTo(wN / 2 + 12, 0);
        ctx.moveTo(wN / 2 + 12, 0); ctx.lineTo(wN / 2 + 7, -4);
        ctx.moveTo(wN / 2 + 12, 0); ctx.lineTo(wN / 2 + 7, 4);
        ctx.stroke();
        break;
      }
      case "generator": {
        /* Groupe électrogène : châssis + capot + échappement + roue */
        const wP = el.w * S, dP = Math.max(el.d * S, 8);
        ctx.fillStyle = "#4a515e";
        rr(ctx, -wP / 2, -dP / 2, wP, dP, 3);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = "#3d434e";
        rr(ctx, -wP / 2 + 3, -dP / 2 + 3, wP * 0.42, dP - 6, 2);
        ctx.fill();                                   /* capot moteur */
        ctx.fillStyle = "#23262d";
        ctx.beginPath(); ctx.arc(wP * 0.28, -dP * 0.2, Math.min(3, dP * 0.16), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();   /* bourreleur/départeur */
        ctx.fillStyle = "#2b303a";
        ctx.beginPath(); ctx.arc(-wP * 0.36, dP / 2, Math.min(4, dP * 0.2), 0, Math.PI * 2); ctx.fill();  /* roue */
        break;
      }
      case "distro": {
        /* Lunchbox : coffret + rangée de breakers/sorties */
        const wD = el.w * S, dD = Math.max(el.d * S, 8);
        ctx.fillStyle = "#3d434e";
        rr(ctx, -wD / 2, -dD / 2, wD, dD, 2.5);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.fillStyle = "#dfe3e8";
        const nD = (gdD && gdD.outs) || (gdD && gdD.cap === 125 ? 12 : 6);
        const rD = Math.min(2.2, dD * 0.22);
        for (let i = 0; i < nD; i++) {
          const xD = -wD / 2 + wD * (i + 0.5) / nD;
          ctx.beginPath(); ctx.arc(xD, 0, rD, 0, Math.PI * 2); ctx.fill();
        }
        break;
      }
      case "reel": {
        /* Réal / enrouleur (R1, 2026-12-25) : tambour + flasque + poignée */
        const wRe = el.w * S, dRe = Math.max(el.d * S, 8);
        const rRe = Math.min(wRe, dRe) / 2;
        ctx.fillStyle = "#2b303a";
        ctx.beginPath(); ctx.arc(0, 0, rRe, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.strokeStyle = "#8b93a1";
        ctx.beginPath(); ctx.arc(0, 0, rRe * 0.55, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#f0a83c";
        ctx.beginPath(); ctx.arc(0, 0, Math.max(2, rRe * 0.14), 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(rRe * 0.7, -rRe * 0.7); ctx.lineTo(wRe / 2 + 4, -dRe / 2 - 4); ctx.stroke();
        break;
      }
      case "bank": {
        /* Power bank (R1, 2026-12-25) : bloc + LED de charge + poignée */
        const wB = el.w * S, dB = Math.max(el.d * S, 8);
        ctx.fillStyle = "#33363d";
        rr(ctx, -wB / 2, -dB / 2, wB, dB, 3);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.fillStyle = "#7dc98f";
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(-wB * 0.28 + wB * 0.14 * i, -dB * 0.22, Math.min(1.8, dB * 0.1), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(-wB * 0.2, dB * 0.24); ctx.lineTo(wB * 0.2, dB * 0.24); ctx.stroke();
        break;
      }
      default: {
        /* Apple box, sac de lest, roulotte */
        const w = el.w * S, dpt = el.d * S;
        ctx.fillStyle = el.defId === "sandbag" ? "#33363d" : (el.color || (gdD && gdD.color) || "#7a5f3e");
        rr(ctx, -w / 2, -dpt / 2, w, dpt, el.defId === "sandbag" ? dpt / 2 : 3);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.stroke();
        break;
      }
    }
    ctx.restore();
  }

  /* ── Étiquette ── */
  function drawLabel(ctx, el, view, ui) {
    const S = view.scale;
    let lx = X(view, el.x), ly = Y(view, el.y);
    let txt = el.name || "";
    if (el.kind === "light" && el.on) txt += "  " + Math.round(el.power) + "%";
    if (el.kind === "camera" && el.label) txt = el.label;
    if (el.kind === "light") ly += 0.30 * S;
    else ly += 0.34 * S;
    ctx.fillStyle = "rgba(10,11,14,0.72)";
    const wTxt = ctx.measureText(txt).width;
    rr(ctx, lx - wTxt / 2 - 4, ly - 9, wTxt + 8, 13, 4);
    ctx.fill();
    ctx.fillStyle = el.kind === "light" ? "#e8c07a" : "#9aa2b0";
    ctx.fillText(txt, lx, ly + 1);
  }

  /* ── Sélection / survol ── */
  /* Mètre lux (2026-12-24) : réticule + étiquette de lux au point mesuré. */
  function drawMeter(ctx, m, view) {
    const x = m.x * view.scale + view.ox, y = m.y * view.scale + view.oy;
    ctx.save();
    ctx.strokeStyle = "#ffd54a";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 15, y); ctx.lineTo(x - 4, y);
    ctx.moveTo(x + 4, y); ctx.lineTo(x + 15, y);
    ctx.moveTo(x, y - 15); ctx.lineTo(x, y - 4);
    ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 15);
    ctx.stroke();
    if (m.lux != null) {
      const txt = Math.round(m.lux).toLocaleString("fr-FR") + " lx";
      ctx.font = "600 11px 'Segoe UI', sans-serif";
      ctx.textAlign = "left";
      const w = ctx.measureText(txt).width;
      ctx.fillStyle = "rgba(10,12,18,0.85)";
      ctx.fillRect(x + 13, y - 21, w + 10, 16);
      ctx.fillStyle = "#ffd54a";
      ctx.fillText(txt, x + 18, y - 9);
    }
    ctx.restore();
  }

  function drawSelection(ctx, el, view, ui) {
    const S = view.scale;
    const cx = X(view, el.x), cy = Y(view, el.y);
    const r = selRadius(el, S) + 9;
    ctx.save();
    ctx.strokeStyle = "#f0a83c";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    /* Poignée de rotation */
    const hx = cx + Math.cos(el.rot) * (r + 16), hy = cy + Math.sin(el.rot) * (r + 16);
    ctx.strokeStyle = "rgba(240,168,60,0.55)";
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.fillStyle = "#f0a83c";
    ctx.beginPath(); ctx.arc(hx, hy, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#0e1013"; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  }
  function selRadius(el, S) {
    switch (el.kind) {
      case "subject": return el.shoulders * 0.5 * S;
      case "camera": return 0.2 * S;
      case "light": return 0.24 * S;
      case "furniture": return Math.max(el.w, el.d) / 2 * S;
      case "gear": return Math.max(el.w, el.d) / 2 * S;
    }
    return 0.3 * S;
  }
  function drawHover(ctx, el, view) {
    const S = view.scale;
    const cx = X(view, el.x), cy = Y(view, el.y);
    ctx.save();
    ctx.strokeStyle = "rgba(240,168,60,0.4)";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, selRadius(el, S) + 9, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  /* ── Câbles tracés (R19, redo Blushtools R21 — fonction Zh du bundle) ──
     Polylignes de scene.cables sous les éléments, système DEUX PASSES :
     halo large pointillé long [14,52] alpha 0,16 (0,30 sélectionné), puis
     cœur fin [6,5] alpha 0,40 (0,95) — offsets ANIMÉS (t·0,014 px/ms,
     module du motif : 11 et 66 px) → le « courant » circule de la fiche
     (p[0], point de fiche arrondi) vers la charge. Or « cable » (#d9b36a)
     rallonges/stingers, jade « feed » (#45c4b0) feeders ×1,7 de largeur
     (bates blush). Sélectionné : poignées à chaque point (Edit Cable Path)
     + longueur au milieu du PLUS LONG segment (Blush yp). Tracé en cours
     (ui.cabDraw) : pointillés ambre + longueur courante + anneau aimant
     (cd.mag = point du mur où s'accroche le dernier point tracé). */
  function drawPowerPaths(ctx, scene, view, ui) {
    if (scene.settings && scene.settings.power === false) return;
    const cables = scene.cables || [];
    const selCab = (ui && ui.selCable) || "";
    const cd = ui && ui.cabDraw;
    if (!cables.length && !(cd && cd.pts && cd.pts.length >= 2)) return;
    ctx.save();
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    const lenOf = p => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };
    /* milieu du plus long segment (Blush yp) — ancre du label de longueur */
    const midOf = p => {
      let t = -1, n = 1;
      for (let i = 1; i < p.length; i++) {
        const s = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
        if (s > t) { t = s; n = i; }
      }
      return [(p[n - 1][0] + p[n][0]) / 2, (p[n - 1][1] + p[n][1]) / 2];
    };
    /* offsets animés — cadence Blush (cf·0,014 % motif) */
    const tNow = (typeof performance !== "undefined" && performance.now) ? performance.now() : Date.now();
    const offI = (tNow * 0.014) % 11, offL = (tNow * 0.014) % 66;
    for (const c of cables) {
      const p = c.pts || [];
      if (p.length < 2) continue;
      const isSel = c.id === selCab;
      if (c.hide === true && !isSel) continue;
      const feed = c.kind === "feed";
      const m = feed ? 1.7 : 1;
      const col = feed ? "69,196,176" : "217,179,106";
      const trace = (style, w, dash, off) => {
        ctx.strokeStyle = style; ctx.lineWidth = w;
        ctx.setLineDash(dash); ctx.lineDashOffset = off;
        ctx.beginPath();
        ctx.moveTo(X(view, p[0][0]), Y(view, p[0][1]));
        for (let i = 1; i < p.length; i++) ctx.lineTo(X(view, p[i][0]), Y(view, p[i][1]));
        ctx.stroke();
      };
      /* passe 1 — halo : espacements longs, quasi transparent */
      trace("rgba(" + col + "," + (isSel ? 0.30 : 0.16) + ")", (isSel ? 4.5 : 3.4) * m, [14, 52], -offL);
      /* passe 2 — cœur : la gaine du câble */
      trace("rgba(" + col + "," + (isSel ? 0.95 : 0.40) + ")", (isSel ? 1.6 : 1.05) * m, [6, 5], -offI);
      ctx.setLineDash([]); ctx.lineDashOffset = 0;
      /* point de fiche à l'origine */
      ctx.fillStyle = feed ? "#45c4b0" : "#d9b36a";
      ctx.beginPath();
      ctx.arc(X(view, p[0][0]), Y(view, p[0][1]), (feed ? 3.6 : 2.8) * (isSel ? 1.15 : 1), 0, Math.PI * 2);
      ctx.fill();
      if (isSel) {
        /* poignées d'édition (Blushtools « Edit Cable Path ») */
        for (let i = 0; i < p.length; i++) {
          ctx.beginPath();
          ctx.arc(X(view, p[i][0]), Y(view, p[i][1]), 4.2, 0, Math.PI * 2);
          ctx.fillStyle = "#0e1013"; ctx.fill();
          ctx.strokeStyle = feed ? "#45c4b0" : "#d9b36a"; ctx.lineWidth = 1.6; ctx.stroke();
        }
        /* longueur le long du tracé, au milieu du plus long segment */
        const d = lenOf(p);
        const mid = midOf(p);
        const mx = X(view, mid[0]), my = Y(view, mid[1]);
        ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
        const txt = d.toFixed(1).replace(".", ",") + " m";
        const tw = ctx.measureText(txt).width;
        ctx.fillStyle = "rgba(14,16,19,0.85)";
        ctx.fillRect(mx - tw / 2 - 4, my - 20, tw + 8, 16);
        ctx.fillStyle = feed ? "#45c4b0" : "#d9b36a";
        ctx.fillText(txt, mx - tw / 2, my - 8);
      }
    }
    /* tracé en cours (dessin à la main, mode Câble) */
    if (cd && cd.pts && cd.pts.length >= 2) {
      const d = lenOf(cd.pts);
      ctx.strokeStyle = "rgba(240,168,60,0.9)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(X(view, cd.pts[0][0]), Y(view, cd.pts[0][1]));
      for (let i = 1; i < cd.pts.length; i++) ctx.lineTo(X(view, cd.pts[i][0]), Y(view, cd.pts[i][1]));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(X(view, cd.pts[0][0]), Y(view, cd.pts[0][1]), 3.4, 0, Math.PI * 2);
      ctx.fillStyle = "#f0a83c"; ctx.fill();
      /* anneau aimant (R21) : le dernier point s'est collé au mur */
      if (cd.mag) {
        ctx.beginPath();
        ctx.arc(X(view, cd.mag[0]), Y(view, cd.mag[1]), 5.2, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(240,168,60,0.95)"; ctx.lineWidth = 1.4; ctx.stroke();
      }
      const mid = cd.pts[cd.pts.length - 1];
      const mx = X(view, mid[0]), my = Y(view, mid[1]);
      ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
      const txt = d.toFixed(1).replace(".", ",") + " m";
      const tw = ctx.measureText(txt).width;
      ctx.fillStyle = "rgba(14,16,19,0.85)";
      ctx.fillRect(mx + 8, my - 8, tw + 8, 16);
      ctx.fillStyle = "#f0a83c";
      ctx.fillText(txt, mx + 12, my + 4);
    }
    ctx.restore();
  }

  /* ── Chemins caméra → sujet (§5.10, 2026-12-20) ──
     Couloir de 0,9 m entre chaque caméra et le sujet (bande ambre faufilée
     + axe pointillé) ; ⚠ambre sur le matériel au sol qui le croise. */
  function drawPaths(ctx, scene, view, warns) {
    /* (#28) le couloir suit le sujet prévisualisé (view.subjP posé par tick) */
    const subj = (view.subjP && view.subjP.kind === "subject" ? view.subjP : null)
              || scene.elements.find(e => e.kind === "subject");
    if (!subj) return;
    const S = view.scale, X = x => x * S + view.ox, Y = y => y * S + view.oy;
    for (const cam of scene.elements) {
      if (cam.kind !== "camera") continue;
      const ax = X(cam.x), ay = Y(cam.y), bx = X(subj.x), by = Y(subj.y);
      const dx = bx - ax, dy = by - ay;
      const dd = Math.hypot(dx, dy) || 1;
      const nx = -dy / dd * (0.45 * S), ny = dx / dd * (0.45 * S);
      ctx.fillStyle = "rgba(240,168,60,0.045)";
      ctx.beginPath();
      ctx.moveTo(ax + nx, ay + ny); ctx.lineTo(bx + nx, by + ny);
      ctx.lineTo(bx - nx, by - ny); ctx.lineTo(ax - nx, ay - ny);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(240,168,60,0.16)";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 5]);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.setLineDash([]);
    }
    /* (#27) save/restore : le « center » des triangles d'alerte ne fuit
       plus — aucun consumer n'en dépendait (chacun fixe son alignement) */
    ctx.save();
    ctx.textAlign = "center";
    for (const wn of warns) {
      const x = X(wn.el.x), y = Y(wn.el.y);
      ctx.fillStyle = "rgba(240,168,60,0.92)";
      ctx.beginPath();
      ctx.moveTo(x, y - 10); ctx.lineTo(x + 7.5, y + 4); ctx.lineTo(x - 7.5, y + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#0e1013";
      ctx.font = "bold 9px 'Segoe UI', sans-serif";
      ctx.fillText("!", x, y + 2.5);
    }
    ctx.restore();
  }

  /* ── Barre d'échelle ── */
  function drawScaleBar(ctx, view, w, h) {
    const m = view.scale >= 55 ? 1 : view.scale >= 28 ? 2 : 5;
    const px = m * view.scale;
    const x = 16, y = h - 16;
    ctx.strokeStyle = "#5c6472";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + px, y);
    ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4);
    ctx.moveTo(x + px, y - 4); ctx.lineTo(x + px, y + 4);
    ctx.stroke();
    ctx.fillStyle = "#5c6472";
    ctx.font = "10px 'Cascadia Code', monospace";
    ctx.textAlign = "left";
    ctx.fillText(m + " m", x + px + 7, y + 3.5);
  }

  /* ── Boussole du plan (chantier C, 2026-12-25) ──
     Rose des vents écran (bas-droite) : le Nord est orienté par
     sunCalc.cap (cap = cap boussole du haut du plan, 0 = Nord en haut).
     Cliquable (ui.js) : le Nord se pose à l'angle du pointeur, glisser
     = ajuster. window.__comp = géométrie écran (px CSS du canvas). */
  function drawCompass(ctx, w, h, cap) {
    const cx = w - 46, cy = h - 46, r = 24;
    cap = ((Math.round(cap) % 360) + 360) % 360;
    const thN = (-cap - 90) * Math.PI / 180;      /* angle écran du Nord (y bas) */
    const ax = Math.cos(thN), ay = Math.sin(thN);
    const qx = -ay, qy = ax;                      /* perpendiculaire */
    /* Anneau + graduations (fortes aux caps cardinaux) */
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    for (let a = 0; a < 360; a += 30) {
      const t = (a - cap - 90) * Math.PI / 180;
      const lg = a % 90 === 0;
      ctx.strokeStyle = lg ? "rgba(255,255,255,0.38)" : "rgba(255,255,255,0.18)";
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(t) * (r - (lg ? 5 : 3)), cy + Math.sin(t) * (r - (lg ? 5 : 3)));
      ctx.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r);
      ctx.stroke();
    }
    /* Aiguille : demi-Nord ambre, demi-Sud gris */
    ctx.fillStyle = "#f0a83c";
    ctx.beginPath();
    ctx.moveTo(cx + ax * (r - 6), cy + ay * (r - 6));
    ctx.lineTo(cx + qx * 4.5, cy + qy * 4.5);
    ctx.lineTo(cx - qx * 4.5, cy - qy * 4.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(148,155,170,0.40)";
    ctx.beginPath();
    ctx.moveTo(cx - ax * (r - 10), cy - ay * (r - 10));
    ctx.lineTo(cx + qx * 4.5, cy + qy * 4.5);
    ctx.lineTo(cx - qx * 4.5, cy - qy * 4.5);
    ctx.closePath(); ctx.fill();
    /* Lettre N (au bout du Nord) + cap — le cap passe au-dessus de la
       rose quand le Nord pointe vers le bas (évite la collision) */
    ctx.textAlign = "center";
    ctx.font = "700 10px 'Segoe UI', sans-serif";
    ctx.fillStyle = "#f0a83c";
    ctx.fillText("N", cx + ax * (r + 9), cy + ay * (r + 9) + 3.5);
    ctx.font = "9px 'Cascadia Code', monospace";
    ctx.fillStyle = "rgba(255,255,255,0.42)";
    ctx.fillText("cap " + cap + "°", cx, ay > 0.55 ? cy - r - 8 : cy + r + 13);
    window.__comp = { x: cx, y: cy, r: r, cap: cap };
  }

  /* ─────────── Icônes (palette, inspecteur, marque) ─────────── */
  /* Rend un élément miniature centré dans un canvas de `size` px. */
  function drawElementIcon(cv, el, size) {
    const dpr = window.devicePixelRatio || 1;
    cv.width = size * dpr; cv.height = size * dpr;
    cv.style.width = size + "px"; cv.style.height = size + "px";
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const view = { scale: 1, ox: size / 2, oy: size / 2 };
    /* Échelle pour que l'élément tienne dans l'icône */
    let span = 1;
    if (el.kind === "furniture" || el.kind === "gear") span = Math.max(el.w, el.d) * 1.25;
    else if (el.kind === "subject") span = el.shoulders * 1.7;
    else if (el.kind === "camera") span = 0.85;
    else if (el.kind === "light") span = 1.1;
    view.scale = (size - 10) / span;
    ctx.save();
    drawElement(ctx, el, view, {});
    ctx.restore();
  }

  function drawBrand(cv) {
    const ctx = cv.getContext("2d");
    const s = cv.width;
    ctx.clearRect(0, 0, s, s);
    /* Ampoule stylisée dans un cadre de plan */
    ctx.strokeStyle = "#f0a83c";
    ctx.lineWidth = 1.6;
    rr(ctx, 3, 3, s - 6, s - 6, 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(s / 2, s / 2 - 2, 6.5, Math.PI * 0.85, Math.PI * 0.15);
    ctx.lineTo(s / 2 + 3.4, s / 2 + 6);
    ctx.lineTo(s / 2 - 3.4, s / 2 + 6);
    ctx.closePath();
    ctx.fillStyle = "#f0a83c";
    ctx.fill();
    ctx.strokeStyle = "#f0a83c";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(s / 2 - 3.4, s / 2 + 8.4); ctx.lineTo(s / 2 + 3.4, s / 2 + 8.4);
    ctx.stroke();
    /* Rayons */
    ctx.lineWidth = 1.2;
    for (const a of [-2.5, -Math.PI / 2, -0.64]) {
      ctx.beginPath();
      ctx.moveTo(s / 2 + Math.cos(a) * 9.5, s / 2 - 2 + Math.sin(a) * 9.5);
      ctx.lineTo(s / 2 + Math.cos(a) * 12, s / 2 - 2 + Math.sin(a) * 12);
      ctx.stroke();
    }
  }

  /* ─────────── Radar de placement (§5.9, 2026-12-20) ───────────
     Vue simplifiée pour le téléphone pendant le montage du plateau :
     sujet au centre, cercles de distance 1-4 m, lumières (couleur CCT,
     halo, trait vers le sujet), caméras (cône de FOV), matériel et
     mobilier en points gris. Auto-cadré, vue figée (sans interaction). */
  function renderRadar(cv, scene, subj, info) {
    const { ctx, w, h } = setupCanvas(cv);
    ctx.fillStyle = "#101216";
    ctx.fillRect(0, 0, w, h);
    const all = scene.elements;
    const s0 = subj || all.find(e => e.kind === "subject") || null;
    const ox0 = s0 ? s0.x : 0, oy0 = s0 ? s0.y : 0;
    const cx = w / 2, cy = h / 2 + 6;
    let maxD = 3.5;
    for (const e of all) maxD = Math.max(maxD, Math.hypot(e.x - ox0, e.y - oy0));
    const S = (Math.min(w, h) / 2 - 64) / maxD;
    const P = e => [cx + (e.x - ox0) * S, cy + (e.y - oy0) * S];
    const label = (x, y, txt, col) => {
      if (!txt) return;
      ctx.font = "10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = col || "rgba(255,255,255,0.72)";
      ctx.fillText(txt, x, y);
    };
    /* Chantier A (2026-12-25) : lux au visage — faceInfo passé par ui
       (même calcul que l'aperçu sujet) : badge sous l'en-tête + sonde. */
    let faceLux = 0, faceT = "", faceR = "";
    if (s0 && info && info.contribs) {
      faceLux = info.contribs.reduce((a, c) => a + (c.lux || 0), 0);
      if (faceLux > 0.5) {
        faceT = (2.8 * Math.sqrt(faceLux / Light.EXPO_REF)).toFixed(1).replace(".", ",");
        faceR = typeof info.ratio === "number"
          ? (info.ratio > 0 ? info.ratio.toFixed(1).replace(".", ",") + ":1" : "—") : "∞";
      }
    }
    window.__radar = {
      on: true, S: +S.toFixed(2), hasSubj: !!s0,
      nL: all.filter(e => e.kind === "light").length,
      nC: all.filter(e => e.kind === "camera").length,
      faceLux: Math.round(faceLux), faceT, faceR,
    };

    /* Plateau (faufilé) + cercles de distance */
    const rw = scene.room.w * S, rh = scene.room.h * S;
    ctx.fillStyle = "rgba(255,255,255,0.02)";
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 1;
    ctx.fillRect(cx - ox0 * S, cy - oy0 * S, rw, rh);
    ctx.strokeRect(cx - ox0 * S, cy - oy0 * S, rw, rh);
    ctx.setLineDash([3, 5]);
    for (let r = 1; r <= 4; r++) {
      if (r * S > Math.min(w, h) / 2 - 24) break;
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.beginPath(); ctx.arc(cx, cy, r * S, 0, Math.PI * 2); ctx.stroke();
      ctx.font = "9px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillText(r + " m", cx + 4, cy - r * S - 3);
    }
    ctx.setLineDash([]);

    /* Couloirs caméra → sujet (§5.10) */
    if (s0) {
      for (const e of all) if (e.kind === "camera") {
        const [ax, ay] = P(e);
        const ddx = cx - ax, ddy = cy - ay;
        const dd = Math.hypot(ddx, ddy) || 1;
        const hw = 0.45 * S;
        const nx = -ddy / dd * hw, ny = ddx / dd * hw;
        ctx.fillStyle = "rgba(240,168,60,0.05)";
        ctx.beginPath();
        ctx.moveTo(ax + nx, ay + ny); ctx.lineTo(cx + nx, cy + ny);
        ctx.lineTo(cx - nx, cy - ny); ctx.lineTo(ax - nx, ay - ny);
        ctx.closePath(); ctx.fill();
      }
    }

    /* Mobilier puis matériel : points gris */
    for (const e of all) if (e.kind === "furniture") {
      const [x, y] = P(e);
      ctx.fillStyle = "rgba(148,155,170,0.35)";
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      label(x, y + 14, e.name || "");
    }
    for (const e of all) if (e.kind === "gear") {
      const [x, y] = P(e);
      ctx.fillStyle = "rgba(148,155,170,0.60)";
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
      label(x, y + 13, e.name || "");
    }

    /* Lumières : halo couleur CCT, trait vers le sujet, nom + intensité */
    for (const e of all) if (e.kind === "light") {
      const [x, y] = P(e);
      const dL = DATA.lightById[e.modelId] || {};
      const on = e.on !== false;
      const col = on ? Light.lightColor(e) : [0.30, 0.32, 0.36];
      if (on && !dL.sun && s0) {
        /* Direction d'éclairement : vers le sujet, arrêté avant le centre */
        const dx = cx - x, dy = cy - y, dd = Math.hypot(dx, dy) || 1;
        const reach = Math.max(dd - 16, 0);
        ctx.strokeStyle = ca(col, 0.30);
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y);
        ctx.lineTo(x + dx / dd * reach, y + dy / dd * reach);
        ctx.stroke();
      }
      if (on) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, 16);
        g.addColorStop(0, ca(col, 0.40));
        g.addColorStop(1, ca(col, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = on ? ca(col, 0.95) : "#4a4f58";
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; ctx.stroke();
      label(x, y + 18, dL.sun
        ? "Soleil · az " + (e.sunAz === undefined ? 215 : e.sunAz) + "°"
          + (e.sunCond === "hazy" ? " · voilé" : e.sunCond === "overcast" ? " · couvert" : "")
        : (e.name || "") + (on ? " · " + (e.power || 80) + " %" : " · éteinte"));
    }

    /* Caméras : cône de FOV + point ambre */
    for (const e of all) if (e.kind === "camera") {
      const [x, y] = P(e);
      const fov = Light.fovOf(e);
      const len = Math.min(2.6 * S, 90);
      const a0 = e.rot - fov.h / 2, a1 = e.rot + fov.h / 2;
      ctx.fillStyle = "rgba(240,168,60,0.10)";
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, len, a0, a1);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(240,168,60,0.30)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a0) * len, y + Math.sin(a0) * len); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a1) * len, y + Math.sin(a1) * len); ctx.stroke();
      ctx.fillStyle = "#f0a83c";
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
      label(x, y + 17, e.label || e.name || "Caméra", "rgba(240,168,60,0.85)");
    }

    /* Sujet : dernier dessiné, orientation incluse */
    if (s0) {
      const [x, y] = P(s0);
      ctx.strokeStyle = "rgba(255,255,255,0.50)";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(s0.rot) * 0.55 * S, y + Math.sin(s0.rot) * 0.55 * S);
      ctx.stroke();
      ctx.fillStyle = "#f0a83c";
      ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; ctx.stroke();
      label(x, y + 23, s0.name || "Sujet", "rgba(255,255,255,0.85)");
    }

    /* En-tête */
    ctx.textAlign = "left";
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillText("RADAR — " + scene.name, 12, 20);
    /* Chantier A : lecture lux au visage sous l'en-tête */
    if (faceT) {
      ctx.fillStyle = "rgba(240,168,60,0.90)";
      ctx.fillText("Sujet · " + Math.round(faceLux) + " lx · f/" + faceT + " · ratio " + faceR, 12, 36);
    }
  }

  /* ─────────── Aperçu sujet (face réaliste, cadrage caméra) ─────────── */
  /* ═══════════ R19 (chantier C) : reflets des lumières dans les verres ═══════════
     Le verre est modélisé en MIROIR PLAN : plan vertical passant par les
     yeux, normale = avant du sujet (rot). Une lumière dont l'image dans ce
     plan, vue de la caméra, retombe sur un verre produit un reflet. Point
     d'intersection p par réflexion d'image (L' = L − 2(L·n)n puis
     p = L' + t(C − L')), offsets dans le verre (ul latéral, vl vertical,
     mètres), intensité = même éclairage que le shader du maillage (cône
     gaussien, lobe de déborder, soleil sans distance², division par d²).
     Les dessineurs (aperçu + buste 3D) reportent ul/vl en pixels sur les
     verres qu'ils connaissent déjà. Retour :
       { glints:[{s, ul, vl, a, col, name}], lights:[{name, a}], n, st }
     s = côté du verre (+1 = droite du sujet = côté écran hx > 0). */
  const GLARE_STYLE = {
    classiques: { hw: 0.062, hh: 0.028, cap: 0.012 },
    solaires:   { hw: 0.066, hh: 0.031, cap: 0.020 },
    aviateur:   { hw: 0.064, hh: 0.036, cap: 0.024 },
    cadres:     { hw: 0.060, hh: 0.026, cap: 0.010 },
  };
  function glassesGlare(scene, subj, camEl) {
    const out = glassesGlareCalc(scene, subj, camEl);
    window.__glare = out;                              /* sucre sondes */
    return out;
  }
  function glassesGlareCalc(scene, subj, camEl) {
    const st = GLARE_STYLE[subj && subj.glasses] || null;
    const out = { glints: [], lights: [], n: 0, st: st };
    if (!st) return out;
    const rot = subj.rot || 0;
    const fx = Math.cos(rot), fy = Math.sin(rot);      /* avant du sujet */
    const rx = -Math.sin(rot), ry = Math.cos(rot);     /* droite du sujet */
    const hp = Light.headPoint(subj);
    const eyeZ = hp.z;
    const lx = hp.x + fx * 0.095, ly = hp.y + fy * 0.095;   /* plan des verres */
    let cx2, cy2, cz2;
    if (camEl) { cx2 = camEl.x; cy2 = camEl.y; cz2 = camEl.camHeight || 1.5; }
    else { cx2 = lx + fx * 3.2; cy2 = ly + fy * 3.2; cz2 = eyeZ + 0.2; }
    const dC = (cx2 - lx) * fx + (cy2 - ly) * fy;
    if (dC <= 0.2) return out;                         /* caméra derrière le plan */
    const EXPO = Light.EXPO_REF;
    const Es = [];
    for (const el of scene.elements) {
      if (el.kind !== "light" || !el.on) continue;
      let R;
      try { R = Light.resolve(el, scene.weather || "none"); } catch { continue; }
      const vx = R.x - lx, vy = R.y - ly;
      const vn = vx * fx + vy * fy;
      if (vn < 0.15) continue;                         /* derrière le plan des verres */
      const dL = -vn;                                  /* L' : distance signée au plan */
      const t = dL / (dL - dC);
      const Lx = R.x - 2 * vn * fx, Ly = R.y - 2 * vn * fy;
      const px = Lx + t * (cx2 - Lx), py = Ly + t * (cy2 - Ly), pz = R.h + t * (cz2 - R.h);
      const u = (px - lx) * rx + (py - ly) * ry;       /* latéral dans le plan */
      const vl = pz - eyeZ;
      const side = u >= 0 ? 1 : -1;
      const ul = u - side * 0.041;                     /* yeux à ±0,041 m */
      const hwE = st.hw + st.cap, hhE = st.hh + st.cap;
      if (Math.abs(ul) > hwE || Math.abs(vl) > hhE) continue;
      const dx = px - R.x, dy = py - R.y, dz = pz - R.h;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      let phi = R.lumens * R.gain / (R.omega * EXPO);
      let cone = 1;
      if (R.sun) {
        phi = Math.abs(phi) * (R.sunF || 1);
      } else {
        phi = Math.abs(phi);
        const cosA = ((px - R.x) * R.axis.x + (py - R.y) * R.axis.y + (pz - R.h) * R.axis.z) / dist;
        const ang = Math.acos(Math.max(-1, Math.min(1, cosA)));
        const halfR = Math.max(R.spreadR / 2, 0.0349);
        const s2 = ang / halfR;
        cone = s2 <= 2 ? Math.exp(-0.6931472 * s2 * s2) : 0;
        const sp = R.spill ? R.spill[1] : 0;
        if (sp > 0.5) {
          const spr = sp * 0.01745329;
          if (ang < spr) cone = Math.max(cone, 0.008 * (1 - ang / spr));
        }
      }
      const E = R.sun ? phi : phi * cone / (dist * dist);
      if (E > 0) Es.push({ el: el, E: E, ul: ul, vl: vl, side: side, col: R.color });
    }
    if (!Es.length) return out;
    let Emax = 0;
    for (const q of Es) if (q.E > Emax) Emax = q.E;
    if (Emax <= 0) return out;
    Es.sort((a, b) => b.E - a.E);
    for (const q of Es) {
      const a = q.E / Emax;
      if (a < 0.05) continue;
      out.glints.push({ s: q.side, ul: q.ul, vl: q.vl, a: a, col: q.col, name: q.el.name });
      out.lights.push({ name: q.el.name, a: a });
    }
    out.n = out.glints.length;
    return out;
  }

  function renderPreview(cv, scene, subj, info, cam) {
    const { ctx, w, h } = setupCanvas(cv);
    ctx.fillStyle = "#101216";
    ctx.fillRect(0, 0, w, h);
    if (!subj) {
      ctx.fillStyle = "#5c6472";
      ctx.font = "12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Aucun sujet dans la scène", w / 2, h / 2);
      return;
    }

    /* R14 (2026-12-27) : PSEUDO-CAMÉRA sans liaison — le visualisateur d'un
       sujet sans camId rendait le buste 2.5D (portée maille : ready() && cam).
       Caméra synthétique au cadrage classique : 85 mm à 1,5 m (R mesh ≈
       0,285·h), caméra de niveau aux yeux du sujet (tête centrée), en face
       (turn 0). Avant R14 ce cas retombait sur le buste 2.5D. */
    if (!cam && MeshMannequin.ready()) {
      const rotS = subj.rot || 0;
      cam = {
        x: subj.x + 1.5 * Math.cos(rotS), y: subj.y + 1.5 * Math.sin(rotS),
        rot: rotS + Math.PI, aspect: "16/9", lens: 85, focus: -1, nd: 0,
        camHeight: Light.headHeightOf(subj), profile: "709",
      };
    }

    /* Caméra liée : cadre d'image au ratio + cadrage focale × distance */
    let fr = null, bodyMode = false, camInfo = "", visHm = 0, dof = null, focusD = 0, dSubj = 0, faceBlur = 0;
    let cx = w / 2, cy = h * 0.54;
    let R = h * 0.285;                        // rayon de référence tête
    if (cam) {
      const av = (DATA.ASPECT_V && DATA.ASPECT_V[cam.aspect]) || 16 / 9;
      let fw = w * 0.94, fh = fw / av;
      if (fh > h * 0.94) { fh = h * 0.94; fw = fh * av; }
      fr = { x: (w - fw) / 2, y: (h - fh) / 2, w: fw, h: fh };
      dSubj = Math.max(0.5, Math.hypot(cam.x - subj.x, cam.y - subj.y));
      const d = dSubj;
      const fov = Light.fovOf(cam);
      const visH = 2 * d * Math.tan(fov.v / 2);          // hauteur visible au sujet
      visHm = visH;
      const headFrac = clamp((subj.headR || 0.105) * 2.3 / visH, 0.015, 0.7);
      bodyMode = headFrac < 0.16;
      if (!bodyMode) {
        R = clamp(fh * headFrac / 2, fh * 0.07, fh * 0.31);
        /* Cadrage vertical (it8) : les yeux (headHeightOf) tombent à leur
           hauteur VRAIE dans le cadre d'une caméra de niveau (sans tilt) —
           la hauteur de trépied (camHeight) et la posture (assis/debout)
           déplacent le sujet verticalement en direct. Clamp : la tête
           reste au moins à demi visible dans le cadre. */
        const headH = Light.headHeightOf(subj);
        cy = clamp(fr.y + fr.h / 2 + (cam.camHeight - headH) * fr.h / (2 * d * Math.tan(fov.v / 2)),
                   fr.y + R * 0.62, fr.y + fr.h - R * 0.62);
      }
      focusD = cam.focus >= 0.4 ? cam.focus : d;   /* manuelle (m) ou auto sujet */
      dof = Light.dofOf(cam, focusD);
      faceBlur = Light.blurPxOf(cam, focusD, d, fr.w);
      camInfo = cam.lens + " mm · " + d.toFixed(1).replace(".", ",") + " m · " + cam.aspect;
      if (cam.nd > 0) camInfo += " · ND " + (cam.nd * 0.3).toFixed(1).replace(".", ",");
      /* V6 : taille de plan déduite de la hauteur visible au sujet */
      camInfo += " · " + Light.shotSizeOf(visH);
    }
    const total = info.contribs.reduce((s, c) => s + Math.max(0, c.pct), 0);
    const amb = clamp(total / 130, 0, 1);     // exposition ambiante 0..1
    const lum = 0.44 + 0.56 * amb;            // luminance de la peau — R12 : plancher 0,44 (avant 0,34 : l'aperçu sans lumière était une silhouette noire)

    /* Profil d'image (it11) : au-delà du genou (latitude − 2,2 IL sous le
       seuil de brûlage), le gain double par IL — l'aperçu continue de brûler
       là où amb est plafonné à 130. Les zebres signalent le seuil du profil. */
    const prof = cam ? DATA.pictProfileById(cam.profile || "709") : null;
    const evC = cam ? Light.exposureEV(total, cam) : 0;
    const knee = prof ? prof.stops - 2.2 : 2.2;
    const gain = prof ? Math.pow(2, Math.max(0, (evC || 0) - knee)) : 1;

    /* ── Rotation 3D de la tête : angle caméra vu du sujet ──
       turn = azimuth(caméra − sujet) − rot(sujet) ; 0 = le sujet regarde la caméra.
       Repère tête : x = latéral (+ vers la droite de l'écran de face), z = avant.
       Projection : écran x·ct + z·st, profondeur z·ct − x·st (> 0 = côté caméra). */
    let turn = 0;
    if (cam) {
      /* Basé sur la visée de la caméra (rot) : direction caméra→sujet vue du
         sujet = rot + π. Équivalent à l'azimuth quand la caméra vise le sujet ;
         exact aussi quand elle vise ailleurs (l'angle du sujet suit sa visée). */
      const camAz = (typeof cam.rot === "number") ? cam.rot + Math.PI : Math.atan2(cam.y - subj.y, cam.x - subj.x);
      turn = camAz - (subj.rot || 0);
      while (turn > Math.PI) turn -= 2 * Math.PI;
      while (turn < -Math.PI) turn += 2 * Math.PI;
    }
    const ct = Math.cos(turn), st = Math.sin(turn);
    const act = Math.abs(ct), ast = Math.abs(st);
    /* Perspective du visage (it8) : un trait à la profondeur locale z
       saillit z·headR/0,655 m vers la caméra → grossissement latéral
       d/(d−z_m). Le nez (z 0,72 → 0,115 m) gagne +4,9 % à 2,5 m,
       +10,6 % à 1,2 m ; négligeable à 8 m (téléobjectif aplati). */
    const mOf = z => {
      if (!dSubj) return 1;
      const zm = z * (subj.headR || 0.105) / 0.655;
      return clamp(dSubj / Math.max(0.3, dSubj - zm), 0.6, 2.2);
    };
    /* Distorsion d'objectif (it8) : boulet/coussinet r' = r(1+k1r²+k2r⁴),
       r normalisé à 1,9×R (demi-visage) ; k1 vient de la focale
       (grand-angle boulet → télé léger coussinet). Latéral seulement :
       les verticales restent en multiples de R (warp doux). */
    const lens3d = cam && cam.lensId ? DATA.lensById[cam.lensId] : null;
    const k1 = cam ? Light.k1Of(cam.lens, !!(lens3d && lens3d.mmMin)) : 0;
    const k2 = k1 / 4;
    const distW = u => {
      if (!k1) return u;
      const q = (u / (R * 1.9)) * (u / (R * 1.9));
      return u * (1 + k1 * q + k2 * q * q);
    };
    const hx = (x, z) => cx + distW((x * ct + z * st) * R * mOf(z));
    const dep = (x, z) => z * ct - x * st;
    const dbg3d = { eyes: [] };               /* repères de rendu (sondes) */
    /* Facteur de silhouette : demi-largeur apparente du crâne (a=0.655, profondeur=0.72) */
    const hs = Math.hypot(0.655 * ct, 0.72 * st) / 0.655;
    /* Angle d'une lumière dans le repère du viewer (la tête tourne de −turn) */
    const lAng = a => a - turn;
    if (cam && fr) {
      const angDeg = Math.abs(turn) * 180 / Math.PI;
      if (angDeg > 4) camInfo += " · " + Math.round(angDeg) + "°";
    }

    /* Fond : vignette teintée par la lumière dominante */
    const domCol = info.key ? info.key.color : [0.5, 0.5, 0.55];
    const bgGrad = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, w * 0.75);
    bgGrad.addColorStop(0, "rgba(" + Math.round(domCol[0] * 60 * amb + 16) + "," + Math.round(domCol[1] * 60 * amb + 18) + "," + Math.round(domCol[2] * 60 * amb + 22) + ",1)");
    bgGrad.addColorStop(1, "#0c0e11");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    /* ── Billboards : objets du décor projetés dans le cadre ──
       Projection pincage ancrée sur la tête du sujet (yH = horizon qui
       laisse la tête en cy). Arrière (D ≥ d sujet) : avant le sujet.
       Avant-plan (D < d sujet) : après, flou selon la profondeur de champ. */
    let bbBack = null, bbFore = null;
    const drawBB = b => {
      const e3 = b.e3;
      ctx.save();
      ctx.beginPath();
      ctx.rect(fr.x, fr.y, fr.w, fr.h);
      ctx.clip();
      if (b.blur > 0.35) ctx.filter = "blur(" + b.blur.toFixed(1) + "px)";
      const fog = clamp(1 - (b.D - focusD) / 16, 0.5, 1);
      const lumB = (0.38 + 0.5 * amb) * fog;
      const hp = Math.max(2, b.yBot - b.yTop);
      const x0 = b.sx - b.wpx / 2;
      const defF = e3.kind === "furniture";
      const shape = defF ? (DATA.FURN_SHAPE || {})[e3.defId] : (DATA.GEAR_SHAPE || {})[e3.defId];
      let col = e3.color || (defF ? "#5a5f68" : "#3f4550");
      const gdBB = DATA.gearById[e3.defId];
      if (!defF) {
        if (gdBB && gdBB.bounce) col = e3.surface === "or" ? "#d8b25e" : e3.surface === "blanc" ? "#e8e6df" : e3.surface === "noir" ? "#2a2d33" : e3.surface === "diffusion" ? "#dfe3e8" : "#c8ccd4";
        else if (e3.defId === "scrim") col = "#b9bcc4";
        else if (e3.defId === "flag" || e3.defId === "floppy" || e3.defId === "cutter-bash") col = "#1d1f25";
        else if (e3.defId === "tripod" || e3.defId === "boom" || e3.defId === "mic-stand") col = "#31363f";
      }
      if (shape === "circle") {
        if (e3.defId === "plant") {
          ctx.fillStyle = shade(col, lumB);
          ctx.beginPath();
          ctx.ellipse(b.sx, b.yTop + hp * 0.32, b.wpx * 0.5, hp * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = shade("#6b573f", lumB * 0.9);        /* pot */
          rr(ctx, b.sx - b.wpx * 0.16, b.yBot - hp * 0.30, b.wpx * 0.32, hp * 0.30, 2);
          ctx.fill();
        } else if (gdBB && gdBB.bounce) {
          ctx.strokeStyle = shade("#2b303a", lumB);            /* pied */
          ctx.lineWidth = Math.max(1, b.wpx * 0.03);
          ctx.beginPath(); ctx.moveTo(b.sx, b.yBot); ctx.lineTo(b.sx, b.yTop + hp * 0.55); ctx.stroke();
          ctx.fillStyle = shade(col, lumB * 1.15);
          ctx.beginPath();
          ctx.ellipse(b.sx, b.yTop + hp * 0.38, b.wpx * 0.5, hp * 0.38, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = shade(col, lumB);
          ctx.beginPath();
          ctx.ellipse(b.sx, (b.yTop + b.yBot) / 2, b.wpx / 2, hp / 2, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (shape === "tripod" || shape === "boom" || shape === "micstand") {
        ctx.strokeStyle = shade(col, lumB);
        ctx.lineWidth = Math.max(1.2, b.wpx * 0.05);
        ctx.beginPath(); ctx.moveTo(b.sx, b.yBot); ctx.lineTo(b.sx, b.yTop); ctx.stroke();
        if (shape === "boom") {                                /* perche */
          ctx.beginPath();
          ctx.moveTo(b.sx - b.wpx * 0.5, b.yTop + hp * 0.06);
          ctx.lineTo(b.sx + b.wpx * 0.35, b.yTop - hp * 0.04);
          ctx.stroke();
        }
        if (shape === "micstand") {
          ctx.fillStyle = shade("#22252c", lumB);
          ctx.beginPath(); ctx.arc(b.sx, b.yTop + hp * 0.04, Math.max(1.5, b.wpx * 0.10), 0, Math.PI * 2); ctx.fill();
        }
      } else if (shape === "cyc") {
        const g = ctx.createLinearGradient(0, b.yTop, 0, b.yBot);
        g.addColorStop(0, shade(col, lumB * 1.1));
        g.addColorStop(1, shade(col, lumB * 0.72));
        ctx.fillStyle = g;
        ctx.fillRect(x0, b.yTop, b.wpx, hp);
      } else {
        /* Panneaux et meubles : rectangle arrondi + arête haute */
        ctx.fillStyle = shade(col, lumB);
        rr(ctx, x0, b.yTop, b.wpx, hp, Math.min(6, b.wpx * 0.06));
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.10)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0 + 2, b.yTop + 1); ctx.lineTo(x0 + b.wpx - 2, b.yTop + 1); ctx.stroke();
        if (e3.defId === "monitor") {                          /* écran allumé */
          ctx.fillStyle = "rgba(90,140,190," + (0.35 + 0.3 * amb) + ")";
          rr(ctx, x0 + b.wpx * 0.10, b.yTop + hp * 0.14, b.wpx * 0.80, hp * 0.52, 2);
          ctx.fill();
        }
        if (e3.defId === "scrim") {                            /* soie : voile clair */
          ctx.fillStyle = "rgba(235,238,244,0.25)";
          rr(ctx, x0, b.yTop, b.wpx, hp, 2);
          ctx.fill();
        }
      }
      ctx.filter = "none";
      ctx.restore();
    };
    if (cam && fr && focusD > 0) {
      const fovB = Light.fovOf(cam);
      const tV = Math.tan(fovB.v / 2);
      const kOf = D => fr.h / (2 * Math.max(0.3, D) * tV);
      const ux = (subj.x - cam.x) / focusD, uy = (subj.y - cam.y) / focusD;
      const Zs = (subj.height || 1.72) - (subj.headR || 0.105) * 1.2;
      const yH = cy - (cam.camHeight - Zs) * kOf(focusD);      /* horizon ancré sur la tête */
      const syOf = (Z, D) => yH + (cam.camHeight - Z) * kOf(D);
      const all = [];
      for (const e3 of scene.elements) {
        if (e3.kind !== "furniture" && e3.kind !== "gear") continue;
        if (e3.defId === "rug") continue;
        const rx = e3.x - cam.x, ry = e3.y - cam.y;
        const D = rx * ux + ry * uy;
        if (D < 0.45) continue;
        const kD = kOf(D);
        const perp = Math.abs(Math.cos(e3.rot || 0) * -uy + Math.sin(e3.rot || 0) * ux);
        const wpx = ((e3.w || 0.6) * perp + (e3.d || 0.6) * Math.sqrt(Math.max(0.05, 1 - perp * perp))) * kD;
        const sx = cx + (rx * -uy + ry * ux) * kD;
        if (sx + wpx / 2 < fr.x - 4 || sx - wpx / 2 > fr.x + fr.w + 4) continue;
        const gdL = DATA.gearById[e3.defId];
        const hh = e3.kind === "furniture"
          ? (Light.FURN_H[e3.defId] !== undefined ? Light.FURN_H[e3.defId] : 0.8)
          : (gdL && gdL.ph ? gdL.ph : (Light.GEAR_H[e3.defId] || e3.height || 1.5));
        if (hh < 0.05) continue;                               /* tapis : à plat */
        all.push({ e3: e3, D: D, sx: sx, wpx: wpx, yTop: syOf(hh, D), yBot: syOf(0, D), blur: Light.blurPxOf(cam, focusD, D, fr.w) });
      }
      all.sort((a, b2) => b2.D - a.D);
      bbBack = all.filter(b2 => b2.D >= focusD - 0.2);
      bbFore = all.filter(b2 => b2.D < focusD - 0.2);
      for (const b2 of bbBack) drawBB(b2);
    }

    /* R14 (2026-12-27) : sortie drawPreview (ancrages maille : eyes,
       headPx, headTopY, pxm) — portée corps entier + portrait pour _lp3d. */
    let meshOut = null;

    /* ── Corps entier (plan large : sujet petit dans le cadre) ── */
    if (bodyMode) {
      const feetY = fr.y + fr.h * 0.95;
      /* V3 jambes (2026-12-20) : assis, l'étendue pieds→sommet n'est plus
         la stature pleine mais assise + buste (headHeightOf) + calotte ;
         sB = pixels par mètre — largeurs du corps en mètres. */
      const heightB = subj.height || 1.72;
      const seatFB = (subj.pose === "assis" || subj.pose === "assisBrasBas")
        ? ((subj.seat && DATA.furnById[subj.seat] && DATA.furnById[subj.seat].seatH) || 0.45) : 0;
      const spanB = seatFB ? seatFB + heightB - 1.03 + (subj.headR || 0.105) * 1.6 : heightB;
      /* Le sujet occupe sa hauteur réelle dans le champ de la caméra */
      const bodyH = fr.h * clamp(spanB / (visHm || 1), 0.06, 0.92);
      const topY = feetY - bodyH;
      const sB = bodyH / spanB;
      let headR2 = Math.max(2.2, (subj.headR || 0.105) * 1.15 * sB); /* R12 : même tête 1,15× que le portrait et la 3D — R14 : réancré sur headPx mesh */
      let cyB = topY + headR2 * 1.12;
      const shW2 = 0.20 * sB;
      const hipY = seatFB ? feetY - seatFB * sB : topY + bodyH * 0.52;
      const skinB = 0.44 + 0.56 * amb, shirtB = 0.40 + 0.60 * amb; /* R12 : planchers lisibles sans lumière */
      /* R14 (2026-12-27) : le corps vient de la VRAIE MAILLE Meshy —
         perspective caméra (fCssB = focale de la frame = sB : même échelle
         px/m que le 2.5D) ; anchorY pose les pieds à feetY, camH annule
         (caméra de niveau). Cheveux + portés conservés par-dessus.
         Fallback : corps 2.5D R12. */
      let meshB = null;
      if (MeshMannequin.ready() && cam) {
        const fovB = Light.fovOf(cam);
        const camHB = cam.camHeight || 1.5;
        const fCssB = fr.h / (2 * Math.tan(fovB.v / 2));
        const anchorY = feetY - camHB * fCssB / dSubj;
        meshB = MeshMannequin.drawPreview({
          ctx, fr: { x: fr.x, y: anchorY - fr.h / 2, w: fr.w, h: fr.h },
          cx, cy: anchorY, dSubj, fovV: fovB.v, camH: camHB, turn,
          el: subj, scene, info, dpr: window.devicePixelRatio || 1,
          amb, gain, seatH: seatFB, blur: faceBlur,
        });
        if (meshB && meshB.eyes && meshB.eyes.length) {
          cyB = meshB.eyes[0].y;
          headR2 = Math.max(2.2, meshB.headPx);
        }
        meshOut = meshB;
      }
      if (!meshB) {
      /* Torse */
      ctx.fillStyle = shade(subj.shirt, shirtB);
      rr(ctx, cx - shW2, cyB + headR2 * 0.9, shW2 * 2, hipY - (cyB + headR2 * 0.9) + 3, 5);
      ctx.fill();
      /* Jambes (V3) : debout → deux jambes du bassin au sol ; assis →
         cuisses sur l'assise puis tibias verticaux, chaussures aux pieds.
         R17 : couleur du bas (subj.bottomColor) ; short → tibias/jambes
         basses en peau sous le genou. */
      const botB = subj.bottomColor || "#3a3f4a";
      const shortB = ((DATA.BOTTOMS.find(b => b.id === (subj.bottom || "pantalon")) || {}).sleeve) === "courte";
      const kneeY = hipY + (feetY - hipY) * 0.52;
      ctx.fillStyle = shade(botB, 0.45 + 0.55 * amb);
      if (seatFB) {
        for (const lx of [-1, 1]) {
          rr(ctx, cx + lx * shW2 * 0.52 - shW2 * 0.34, hipY - 0.04 * sB,
            shW2 * 0.68, 0.10 * sB, 0.03 * sB);
          ctx.fill();                                     /* cuisse */
          rr(ctx, cx + lx * shW2 * 0.52 - shW2 * 0.17, hipY + 0.04 * sB,
            shW2 * 0.34, feetY - hipY - 0.09 * sB, shW2 * 0.15);
          ctx.fill();                                     /* tibia */
        }
        if (shortB) {
          ctx.fillStyle = shade(subj.skin, skinB);
          for (const lx of [-1, 1]) {
            rr(ctx, cx + lx * shW2 * 0.52 - shW2 * 0.15, hipY + (feetY - hipY) * 0.45,
              shW2 * 0.30, feetY - hipY - 0.09 * sB - (feetY - hipY) * 0.45, shW2 * 0.13);
            ctx.fill();                                   /* tibia nu */
          }
        }
        ctx.fillStyle = shade("#22252c", 0.5 + 0.5 * amb);
        for (const lx of [-1, 1]) {
          rr(ctx, cx + lx * shW2 * 0.52 - shW2 * 0.24, feetY - 0.05 * sB,
            shW2 * 0.48, 0.06 * sB, 0.02 * sB);
          ctx.fill();                                     /* chaussure */
        }
      } else {
        rr(ctx, cx - shW2 * 0.80, hipY, shW2 * 0.70, feetY - hipY, 3);
        ctx.fill();
        rr(ctx, cx + shW2 * 0.10, hipY, shW2 * 0.70, feetY - hipY, 3);
        ctx.fill();
        if (shortB) {
          ctx.fillStyle = shade(subj.skin, skinB);
          rr(ctx, cx - shW2 * 0.78, kneeY, shW2 * 0.66, feetY - kneeY, 3);
          ctx.fill();
          rr(ctx, cx + shW2 * 0.12, kneeY, shW2 * 0.66, feetY - kneeY, 3);
          ctx.fill();
        }
      }
      /* Bras (2026-12-20) : articulés, pose subj.arms ; R17 : manche du haut */
      drawArms(ctx, cx, cyB + headR2 * 0.9, shW2,
        (hipY - cyB - headR2 * 0.9) + (feetY - hipY) * 0.30,
        subj.arms || "bas", subj.skin, subj.shirt, skinB, shirtB,
        (DATA.TOPS.find(t => t.id === (subj.top || "tee-shirt")) || {}).sleeve);
      } /* fin R14 : corps 2.5D (torse/jambes/bras) si maille absente */
      /* Tête + cheveux (couleur et longueur du sujet) */
      const hcB = subj.hairColor || "#2c2620";
      const stB = subj.hair || "court";
      if (stB !== "court" && stB !== "ras" && stB !== "pixie") {
        const lenB = stB === "long" ? bodyH * 0.30 : stB === "mi-long" ? bodyH * 0.20 : bodyH * 0.13;
        ctx.save();
        if (meshB) {
          /* R14 : masse arrière seulement dehors la tête du maillage
             (sinon elle peindrait le visage) — clip even-odd. */
          ctx.beginPath();
          ctx.rect(0, 0, w, h);
          ctx.ellipse(cx, cyB + headR2 * 0.28, headR2 * 1.05, headR2 * 1.55, 0, 0, Math.PI * 2);
          ctx.clip("evenodd");
        }
        ctx.fillStyle = shade(hcB, 0.30 + 0.46 * amb);
        rr(ctx, cx - headR2 * 1.2, cyB - headR2 * 0.5, headR2 * 2.4, headR2 * 1.2 + lenB, headR2 * 0.6);
        ctx.fill();
        ctx.restore();
      }
      if (!meshB) {
        ctx.fillStyle = shade(subj.skin, skinB);
        ctx.beginPath();
        ctx.ellipse(cx, cyB, headR2 * 0.88, headR2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = shade(hcB, 0.4 + 0.6 * amb);
      ctx.beginPath();
      ctx.ellipse(cx, cyB - headR2 * 0.3, headR2 * 0.94, headR2 * 0.78, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      /* Lavage lumineux global (direction de la key) — « screen » :
         même écrêtage que le visage avant le 2026-12-20, la tête claire
         blanchissait dans le lavage. */
      if (info.key && info.key.pct > 1) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const px = cx - Math.sin(lAng(info.key.relAngle)) * bodyH * 0.3;
        const py = cyB - Math.sin(clamp(info.key.elev, -60, 80) * D2R) * bodyH * 0.2;
        const g = ctx.createRadialGradient(px, py, 0, px, py, bodyH * 0.75);
        const a = clamp(info.key.pct / 100, 0, 1) * 0.4;
        g.addColorStop(0, Light.cssRGB(info.key.color, a));
        g.addColorStop(1, Light.cssRGB(info.key.color, 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - bodyH * 0.6, cyB - headR2 * 3, bodyH * 1.2, feetY - cyB + headR2 * 3);
        ctx.restore();
      }
      /* ── V6 (2026-12-20) : repères de cadrage corporel ──
         Lignes pointillées ambrées aux repères du corps (tête, poitrine,
         taille, genoux) dans le cadre : on voit où tombe le buste selon
         le ratio et la distance caméra. Libellés si le corps est assez
         grand. Masquables par l'inspecteur sujet (« Repères cadrage »). */
      if (subj.guides !== false) {
        const shY2 = cyB + headR2 * 0.9;
        const reps = [
          ["Tête", cyB],
          ["Poitrine", shY2 + (hipY - shY2) * 0.35],
          ["Taille", hipY],
          ["Genoux", hipY + (feetY - hipY) * 0.52],
        ];
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(240,168,60,.45)";
        ctx.lineWidth = 1;
        ctx.font = "9px 'Segoe UI', sans-serif";
        ctx.textAlign = "right";
        ctx.fillStyle = "rgba(240,168,60,.8)";
        const lab = bodyH >= 110;
        for (const rep of reps) {
          ctx.beginPath();
          ctx.moveTo(fr.x + 6, rep[1]);
          ctx.lineTo(fr.x + fr.w - 6, rep[1]);
          ctx.stroke();
          if (lab) ctx.fillText(rep[0], fr.x + fr.w - 10, rep[1] - 3);
        }
        ctx.restore();
      }
    } else {
    /* R14 (2026-12-27) : portrait — la tête et le buste viennent de la
       VRAIE MAILLE Meshy. La maille est projetée à l'échelle physique
       (pieds à 0, yeux à headHeightOf) ; R est réancré sur la hauteur de
       tête du maillage (hauteur 2.5D = 1,975 R) et fr est remonté de
       (R − sommet-au-dessus-des-yeux) pour que le contour 2.5D (headPath,
       clip, cheveux, traits, lumières) épouse la tête du maillage.
       Buste/cou 2.5D et dégradé de peau : fallback si maille absente. */
    let meshP = null, shiftP = 0;
    if (MeshMannequin.ready() && cam) {
      const fovP = Light.fovOf(cam);
      const fCssP = fr.h / (2 * Math.tan(fovP.v / 2));
      const pxmP = fCssP / dSubj;
      const seatFP = (subj.pose === "assis" || subj.pose === "assisBrasBas")
        ? ((subj.seat && DATA.furnById[subj.seat] && DATA.furnById[subj.seat].seatH) || 0.45) : 0;
      const spP = MeshMannequin.scalePose(subj, seatFP);
      const MM = MeshMannequin.M;
      const AP = MeshMannequin.anchorsOf(spP.pose);
      /* R15 : hauteur de tête et distance yeux→haut de tête PAR POSE —
         allonge, la tête est à flanc (span 0.226 vertical, le haut de
         l'écran est le visage topScreen 0.276, pas le crâne 0.146) */
      const headHPx = AP.span * spP.s * pxmP;
      R = clamp(headHPx / 1.975, fr.h * 0.05, fr.h * 0.34);
      const topEyes = (AP.topScreen * spP.s + spP.yOff - Light.headHeightOf(subj)) * pxmP;
      shiftP = Math.max(0, Math.min(R * 0.6, R - topEyes));
      /* R15 (calage maille) : hauteur de caméra du RENDU MAILLE recalée —
         camH′ = Hh − (C′−cy)·zz/fCss (C′ = centre du cadre, zz = d−Zr) —
         pour que la ligne des yeux du maillage tombe à cy − shiftP,
         l'ancre des traits fy, posture et hauteur de trépied quelles
         soient. Sans elle les yeux mesh projettent à C′ − shiftP −
         (Hh−camH)·fCss/zz : le clamp de cy (2290) et la parallaxe Z (yeux
         à Zr devant l'axe optique) ne sont pas compensés. Mesuré probe-r15
         P3 : écart 12,4 px debout (clamp 7,9 + parallaxe 4,2), 14,9 assis,
         305 allonge — un sujet allongé projetait sa tête HORS du scratch
         (scratch-y 463 pour un cadre de 185 : la caméra de niveau à 1,35 m
         ne voit même pas le corps au sol). camH′ recadre le frustum sur la
         tête : meY = cy − shiftP aux six poses et le corps reste dans le
         champ (debout camH′ ≈ camH — le recadrage est minime). */
      const HhP = Light.headHeightOf(subj);
      const ZrM = AP.eyeZ * spP.s * Math.cos(turn);
      const zzM = Math.max(0.3, dSubj - ZrM);
      const camHP2 = HhP - (fr.y + fr.h / 2 - cy) * zzM / fCssP;
      meshP = MeshMannequin.drawPreview({
        ctx, fr: { x: fr.x, y: fr.y - shiftP, w: fr.w, h: fr.h },
        cx, cy, dSubj, fovV: fovP.v, camH: camHP2, turn,
        el: subj, scene, info, dpr: window.devicePixelRatio || 1,
        amb, gain, seatH: seatFP, blur: faceBlur,
      });
      meshOut = meshP;
    }
    /* R15 (calage visage) : fy = LIGNE DES YEUX à l'écran. Mode maille :
       camH′ cale le rendu sur cy − shiftP (cf. ci-dessus) ; fy réancdre
       les traits (sourcils, yeux, nez, bouche, moustache, lunettes) sur
       cette ligne. 2.5D : fy = cy (inchangé). La silhouette headPath, les
       cheveux, les oreilles restent ancrées sur cy (cadre tête = cadre
       maille : la couronne mesh tombe à cy − R). */
    const fy = meshP ? cy - shiftP + R * 0.10 : cy;
    /* Hors-focus (it8) : le sujet est à dSubj, le plan net à focusD —
       tout le buste se floute comme à la caméra (filtre canvas par
       opération de dessin, remis à « none » en fin de visage). */
    if (faceBlur > 0.35) ctx.filter = "blur(" + faceBlur.toFixed(1) + "px)";

    /* Épaules / haut du torse — le buste pivot avec la tête :
       demi-largeur projetée du buste (1.7 R de large, 0.85 R de profond).
       Item 13 (2026-12-20) : la largeur suit les épaules du sujet —
       demi-largeur = 0.78 × k × R avec k = shoulders/(2×headR)
       (défaut 2.19 → 1.70 R, comme avant ; mêmes unités que la vue 3D) */
    const kW = (subj.shoulders || 0.46) / (2 * (subj.headR || 0.105));
    const shW = R * 1.56 * kW;
    const shirtLum = 0.38 + 0.62 * amb;       /* R12 : plancher 0,38 */
    const hsB = Math.hypot(1.7 * ct, 0.85 * st) / 1.7;
    if (!meshP) {
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(hsB, 1); ctx.translate(-cx, -cy);
    ctx.beginPath();
    ctx.moveTo(cx - shW / 2, h);
    ctx.quadraticCurveTo(cx - shW / 2, cy + R * 0.86, cx - R * 0.85, cy + R * 0.78);
    ctx.quadraticCurveTo(cx, cy + R * 1.16, cx + R * 0.85, cy + R * 0.78);
    ctx.quadraticCurveTo(cx + shW / 2, cy + R * 0.86, cx + shW / 2, h);
    ctx.closePath();
    ctx.fillStyle = shade(subj.shirt, shirtLum);
    ctx.fill();
    ctx.restore();

    /* Cou + ombre sous le menton */
    ctx.fillStyle = shade(subj.skin, shirtLum * 0.8);
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.30, cy + R * 0.55);
    ctx.lineTo(cx - R * 0.34, cy + R * 1.05);
    ctx.quadraticCurveTo(cx, cy + R * 1.18, cx + R * 0.34, cy + R * 1.05);
    ctx.lineTo(cx + R * 0.30, cy + R * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(10,8,12,0.30)";
    ctx.beginPath();
    ctx.ellipse(cx, cy + R * 0.88, R * 0.30, R * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
    /* R17 : col / revers selon le style du haut (vestiaire 2.5D buste) */
    const topP = (DATA.TOPS.find(t => t.id === (subj.top || "tee-shirt")) || {}).id || "tee-shirt";
    if (topP === "veste" || topP === "costume") {
      /* Revers : triangle clair (chemise dessous) + deux pans sombres en V */
      ctx.fillStyle = shade(subj.shirt, shirtLum * 1.18);
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.20, cy + R * 1.00);
      ctx.lineTo(cx + R * 0.20, cy + R * 1.00);
      ctx.lineTo(cx, cy + R * 1.62);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shade(subj.shirt, shirtLum * 0.66);
      for (const sx3 of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx3 * R * 0.34, cy + R * 0.94);
        ctx.lineTo(cx + sx3 * R * 0.74, cy + R * 1.06);
        ctx.lineTo(cx + sx3 * R * 0.14, cy + R * 1.92);
        ctx.lineTo(cx + sx3 * R * 0.05, cy + R * 1.34);
        ctx.closePath();
        ctx.fill();
      }
    } else if (topP === "pull") {
      /* Col rond côtelé : arc épais à la base du cou */
      ctx.strokeStyle = shade(subj.shirt, shirtLum * 0.62);
      ctx.lineWidth = R * 0.09;
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.42, cy + R * 0.98);
      ctx.quadraticCurveTo(cx, cy + R * 1.36, cx + R * 0.42, cy + R * 0.98);
      ctx.stroke();
    } else if (topP !== "tee-shirt") {
      /* Chemise / polo : pointes de col + patte de boutonnage */
      ctx.fillStyle = shade(subj.shirt, shirtLum * 0.68);
      for (const sx3 of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + sx3 * R * 0.05, cy + R * 1.02);
        ctx.lineTo(cx + sx3 * R * 0.42, cy + R * 0.90);
        ctx.lineTo(cx + sx3 * R * 0.30, cy + R * 1.36);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = shade(subj.shirt, shirtLum * 0.74);
      ctx.lineWidth = Math.max(1, R * 0.02);
      ctx.beginPath();
      ctx.moveTo(cx, cy + R * 1.24);
      ctx.lineTo(cx, h);
      ctx.stroke();
      if (topP === "chemise") {
        ctx.fillStyle = shade(subj.shirt, shirtLum * 0.55);
        for (let by = cy + R * 1.55; by < h; by += R * 0.42) {
          ctx.beginPath(); ctx.arc(cx, by, Math.max(1, R * 0.022), 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    } /* fin R14 : buste + cou 2.5D si maille absente */

    /* Oreilles (derrière la tête — l'oreille lointaine sera couverte par le crâne ;
       l'oreille proche est redessinée après le fill de la peau) */
    const earShape = (ex, tilt) => {
      ctx.beginPath();
      ctx.ellipse(ex, cy + R * 0.06, R * 0.085, R * 0.155, tilt, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(10,8,10,0.25)";
      ctx.lineWidth = R * 0.012;
      ctx.beginPath();
      ctx.ellipse(ex, cy + R * 0.06, R * 0.045, R * 0.09, tilt, 0, Math.PI * 2);
      ctx.stroke();
    };
    ctx.fillStyle = shade(subj.skin, lum * 0.92);
    for (const sx of [-1, 1]) earShape(hx(sx * 0.715, -0.05), sx * 0.12);

    /* Contour de la tête : crâne, tempes, zygomatiques, mâchoire, menton.
       Largeur pilotée par la silhouette (hs) ; au-delà de ~20° de rotation,
       le côté du visage devient le côté de st et le nez forme sa saillie. */
    const fem = subj.sex === "femme";
    const jw = fem ? 0.90 : 1.04;                    /* mâchoire : femme plus fine, homme plus ample */
    const headPath = () => {
      const X = k2 => cx + k2 * R * hs;
      ctx.beginPath();
      ctx.moveTo(cx, cy - R);
      if (ast > 0.35) {
        const ns = st >= 0 ? 1 : -1;                 /* côté du nez */
        const nx = cx + ns * R * (0.28 + 0.57 * ast);
        /* Côté visage : haut du crâne → front → pont → nez → lèvres → menton */
        ctx.bezierCurveTo(cx + ns * R * 0.44 * hs, cy - R, nx - ns * R * 0.16, cy - R * 0.58, nx - ns * R * 0.11, cy - R * 0.18);
        ctx.bezierCurveTo(nx - ns * R * 0.07, cy - R * 0.04, nx - ns * R * 0.02, cy + R * 0.05, nx, cy + R * 0.20);
        ctx.bezierCurveTo(nx + ns * R * 0.02, cy + R * 0.33, cx + ns * R * 0.44 * hs * jw, cy + R * 0.44, cx + ns * R * 0.46 * hs * jw, cy + R * 0.60);
        ctx.bezierCurveTo(cx + ns * R * 0.36 * hs * jw, cy + R * 0.80, cx + ns * R * 0.20 * hs * jw, cy + R * 0.94, cx + ns * R * 0.14 * jw, cy + R * 0.96);
        /* Côté nuque : menton → joue → oreille → occiput → haut du crâne */
        ctx.bezierCurveTo(cx - ns * R * 0.10 * hs, cy + R * 0.96, cx - ns * R * 0.30 * hs, cy + R * 0.82, cx - ns * R * 0.42 * hs, cy + R * 0.58);
        ctx.bezierCurveTo(cx - ns * R * 0.56 * hs, cy + R * 0.34, X(-ns * 0.655), cy + R * 0.10, X(-ns * 0.655), cy - R * 0.20);
        ctx.bezierCurveTo(X(-ns * 0.65), cy - R * 0.64, cx - ns * R * 0.48 * hs, cy - R, cx, cy - R);
      } else {
        ctx.bezierCurveTo(X(0.52), cy - R, X(0.66), cy - R * 0.62, X(0.655), cy - R * 0.18);
        ctx.bezierCurveTo(X(0.65), cy + R * 0.14, X(0.57 * (fem ? 0.95 : 1)), cy + R * 0.36, X(0.43 * jw), cy + R * 0.58);
        ctx.bezierCurveTo(X(0.33 * jw), cy + R * 0.76, X(0.19 * jw), cy + R * 0.93, cx, cy + R * (fem ? 0.945 : 0.975));
        ctx.bezierCurveTo(X(-0.19 * jw), cy + R * 0.93, X(-0.33 * jw), cy + R * 0.76, X(-0.43 * jw), cy + R * 0.58);
        ctx.bezierCurveTo(X(-0.57 * (fem ? 0.95 : 1)), cy + R * 0.36, X(-0.65), cy + R * 0.14, X(-0.655), cy - R * 0.18);
        ctx.bezierCurveTo(X(-0.66), cy - R * 0.62, X(-0.52), cy - R, cx, cy - R);
      }
      ctx.closePath();
    };
    dbg3d.headPath = headPath;

    /* Cheveux — couche arrière : longueurs, volume, chignon, queue.
       Dessinée AVANT la peau (hors clip) pour déborder la tête. */
    const hc = subj.hairColor || "#2c2620";
    const style = subj.hair || "court";
    if (style !== "court" && style !== "ras" && style !== "pixie") {
      ctx.save();
      if (meshP) {
        /* R14 : la masse arrière ne peint que DEHORS la silhouette du
           crâne — sans le fill peau 2.5D qui masquait l'intérieur, elle
           recouvrirait le visage du maillage (clip even-odd). */
        ctx.beginPath();
        ctx.rect(0, 0, w, h);
        headPath();
        ctx.clip("evenodd");
      }
      ctx.translate(cx, cy); ctx.scale(hs, 1); ctx.translate(-cx, -cy);
      ctx.fillStyle = shade(hc, 0.30 + 0.48 * amb);
      if (style === "afro") {
        ctx.beginPath();
        ctx.arc(cx, cy - R * 0.30, R * 1.24, 0, Math.PI * 2);
        ctx.fill();
      } else if (style === "boucle") {
        ctx.beginPath();
        ctx.ellipse(cx, cy - R * 0.02, R * 1.04, R * 1.14, 0, 0, Math.PI * 2);
        ctx.fill();
        for (const sx of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(cx + sx * R * (0.88 + i * 0.06), cy - R * 0.35 + i * R * 0.45, R * 0.21, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (style === "chignon") {
        ctx.beginPath();
        ctx.arc(cx, cy - R * 1.22, R * 0.36, 0, Math.PI * 2);   /* chignon */
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(cx, cy - R * 0.42, R * 0.88, R * 0.88, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      } else if (style === "queue") {
        ctx.beginPath();
        ctx.ellipse(cx, cy - R * 0.46, R * 0.84, R * 0.80, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        /* Mèche qui tombe sur l'épaule */
        ctx.beginPath();
        ctx.moveTo(cx + R * 0.58, cy - R * 0.74);
        ctx.bezierCurveTo(cx + R * 1.18, cy - R * 0.5, cx + R * 1.08, cy + R * 0.55, cx + R * 0.80, cy + R * 1.15);
        ctx.lineTo(cx + R * 0.56, cy + R * 1.02);
        ctx.bezierCurveTo(cx + R * 0.80, cy + R * 0.45, cx + R * 0.86, cy - R * 0.28, cx + R * 0.46, cy - R * 0.56);
        ctx.closePath();
        ctx.fill();
      } else {
        /* Mi-long, long, carré : masse derrière tête puis épaules */
        const lenY = style === "long" ? R * 1.60 : style === "mi-long" ? R * 0.98 : R * 0.66;
        const flare = style === "carre" ? 1.14 : 1.0;
        ctx.beginPath();
        ctx.moveTo(cx - R * 0.86, cy - R * 0.55);
        ctx.bezierCurveTo(cx - R * 1.00, cy + R * 0.15, cx - R * 0.94 * flare, cy + lenY * 0.62, cx - R * 0.92 * flare, cy + lenY);
        ctx.quadraticCurveTo(cx, cy + lenY + R * 0.14, cx + R * 0.92 * flare, cy + lenY);
        ctx.bezierCurveTo(cx + R * 0.94 * flare, cy + lenY * 0.62, cx + R * 1.00, cy + R * 0.15, cx + R * 0.86, cy - R * 0.55);
        ctx.bezierCurveTo(cx + R * 0.66, cy - R * 1.04, cx - R * 0.66, cy - R * 1.04, cx - R * 0.86, cy - R * 0.55);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    /* Peau : dégradé vertical (front plus clair, menton plus sombre) —
       R14 : avec la maille, la peau vient du maillage (texture + ombres
       FS) ; le dégradé 2.5D ne reste qu'en fallback. Le clip de silhouette
       (headPath) est conservé dans les deux cas. */
    ctx.save();
    if (!meshP) {
      headPath();
      const skinGrad = ctx.createLinearGradient(0, cy - R, 0, cy + R);
      skinGrad.addColorStop(0, shade(subj.skin, Math.min(lum * 1.08, 1.3)));
      skinGrad.addColorStop(0.55, shade(subj.skin, lum));
      skinGrad.addColorStop(1, shade(subj.skin, lum * 0.88));
      ctx.fillStyle = skinGrad;
      ctx.fill();
    }
    /* Oreille proche : redessinée par-dessus le crâne (avant le clip,
       elle déborde librement de la silhouette) */
    for (const sx of [-1, 1]) {
      if (dep(sx * 0.715, -0.05) > 0.08) {
        ctx.fillStyle = shade(subj.skin, lum * 0.96);
        earShape(hx(sx * 0.715, -0.05), sx * 0.12);
      }
    }
    /* earShape() reconstruit le path courant (beginPath) : quand une oreille
       proche passe son gate (|rotation| ≳ 12°), le clip de la silhouette
       tomberait sur l'ellipse de l'oreille (~5 px) et ÉPINGLERAIT tout le
       reste de la face — calotte, yeux, nez, bouche — sous le seul dégradé
       de peau. On rétablit headPath() avant de cliper. */
    headPath();
    ctx.clip();

    /* Cheveux : calotte selon la coiffure + racines + mèches teintées */
    const hairBase = shade(hc, 0.4 + 0.6 * amb);
    const hairRoot = shade(hc, 0.16 + 0.22 * amb);
    const hairHi = shade(hc, 1.05 + 0.35 * amb);
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(hs, 1); ctx.translate(-cx, -cy);
    ctx.fillStyle = hairBase;
    if (style === "pixie" || style === "ras") {
      /* Pixie / ras : calotte haute, front dégagé, peu de volume */
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.70, cy - R * 0.34);
      ctx.bezierCurveTo(cx - R * 0.76, cy - R * 0.86, cx - R * 0.44, cy - R * 1.10, cx, cy - R * 1.07);
      ctx.bezierCurveTo(cx + R * 0.44, cy - R * 1.10, cx + R * 0.76, cy - R * 0.86, cx + R * 0.70, cy - R * 0.34);
      ctx.bezierCurveTo(cx + R * 0.56, cy - R * 0.50, cx + R * 0.34, cy - R * 0.56, cx + R * 0.10, cy - R * 0.54);
      ctx.quadraticCurveTo(cx - R * 0.20, cy - R * 0.50, cx - R * 0.44, cy - R * 0.56);
      ctx.bezierCurveTo(cx - R * 0.56, cy - R * 0.52, cx - R * 0.64, cy - R * 0.44, cx - R * 0.70, cy - R * 0.34);
      ctx.closePath();
      ctx.fill();
    } else if (style === "chignon" || style === "queue") {
      /* Cheveux tirés : raie centrale fine, lisses */
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.70, cy - R * 0.26);
      ctx.bezierCurveTo(cx - R * 0.75, cy - R * 0.82, cx - R * 0.44, cy - R * 1.08, cx, cy - R * 1.06);
      ctx.bezierCurveTo(cx + R * 0.44, cy - R * 1.08, cx + R * 0.75, cy - R * 0.82, cx + R * 0.70, cy - R * 0.26);
      ctx.bezierCurveTo(cx + R * 0.56, cy - R * 0.40, cx + R * 0.30, cy - R * 0.46, cx, cy - R * 0.46);
      ctx.bezierCurveTo(cx - R * 0.30, cy - R * 0.46, cx - R * 0.56, cy - R * 0.40, cx - R * 0.70, cy - R * 0.26);
      ctx.closePath();
      ctx.fill();
    } else {
      /* Court / mi-long / long / carré / boucles / afro : calotte avec raie */
      ctx.beginPath();
      ctx.moveTo(cx - R * 0.70, cy - R * 0.22);
      ctx.bezierCurveTo(cx - R * 0.74, cy - R * 0.78, cx - R * 0.44, cy - R * 1.06, cx, cy - R * 1.04);
      ctx.bezierCurveTo(cx + R * 0.44, cy - R * 1.06, cx + R * 0.74, cy - R * 0.78, cx + R * 0.70, cy - R * 0.22);
      ctx.bezierCurveTo(cx + R * 0.56, cy - R * 0.36, cx + R * 0.42, cy - R * 0.44, cx + R * 0.18, cy - R * 0.46);
      ctx.quadraticCurveTo(cx, cy - R * 0.40, cx - R * 0.18, cy - R * 0.46);
      ctx.bezierCurveTo(cx - R * 0.42, cy - R * 0.44, cx - R * 0.56, cy - R * 0.36, cx - R * 0.70, cy - R * 0.22);
      ctx.closePath();
      ctx.fill();
    }
    /* Racines assombries à la naissance des cheveux */
    ctx.fillStyle = hairRoot;
    ctx.beginPath();
    ctx.moveTo(cx - R * 0.66, cy - R * 0.30);
    ctx.bezierCurveTo(cx - R * 0.55, cy - R * 0.46, cx - R * 0.30, cy - R * 0.52, cx, cy - R * 0.52);
    ctx.bezierCurveTo(cx + R * 0.30, cy - R * 0.52, cx + R * 0.55, cy - R * 0.46, cx + R * 0.66, cy - R * 0.30);
    ctx.bezierCurveTo(cx + R * 0.50, cy - R * 0.40, cx + R * 0.26, cy - R * 0.44, cx, cy - R * 0.44);
    ctx.bezierCurveTo(cx - R * 0.26, cy - R * 0.44, cx - R * 0.50, cy - R * 0.40, cx - R * 0.66, cy - R * 0.30);
    ctx.closePath();
    ctx.fill();
    /* Mèches : traits clairs sur toute la calotte */
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.strokeStyle = hairHi;
    ctx.lineWidth = R * 0.018;
    const nStrands = style === "afro" || style === "boucle" ? 7 : 5;
    for (let i = 0; i < nStrands; i++) {
      const t = i / (nStrands - 1);                 /* 0..1 gauche→droite */
      const ox = (t - 0.5) * R * 1.1;
      const topY = cy - R * (0.98 - Math.abs(t - 0.5) * 0.5);
      ctx.beginPath();
      ctx.moveTo(cx + ox * 0.45, cy - R * 0.46);
      ctx.quadraticCurveTo(cx + ox * 0.8 + R * 0.06, cy - R * 0.78, cx + ox, topY);
      ctx.stroke();
    }
    if (style === "afro" || style === "boucle") {
      /* Boucles : petits arcs */
      for (let i = 0; i < 9; i++) {
        const a2 = Math.PI + (i / 8) * Math.PI;
        const bx = cx + Math.cos(a2) * R * 0.78, by = cy - R * 0.30 + Math.sin(a2) * R * 0.72;
        ctx.beginPath();
        ctx.arc(bx, by, R * 0.09, 0.4, Math.PI * 1.7);
        ctx.stroke();
      }
    }
    ctx.restore();               /* mèches */
    ctx.restore();               /* engulfage hs de la calotte */

    /* Occiput : quand la caméra regarde l'arrière du crâne, masse de cheveux
       (toutes coiffures, pas seulement les longues) couvrant la nuque.
       En fondu au-delà de ~37° de rotation ; clipée dans la silhouette. */
    const oFade = clamp((ast - 0.60) / 0.40, 0, 1);
    if (oFade > 0.02) {
      ctx.save();
      ctx.globalAlpha = oFade;
      ctx.fillStyle = shade(hc, 0.32 + 0.46 * amb);
      const ox2 = hx(0, -0.42);
      const napRy = style === "ras" ? 0.72 : style === "pixie" ? 0.76 : 0.79;
      ctx.beginPath();
      ctx.ellipse(ox2, cy - R * 0.14, R * 0.58 * Math.max(hs, 0.8), R * napRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade(hc, 0.24 + 0.40 * amb);
      ctx.beginPath();
      ctx.ellipse(ox2, cy + R * (napRy - 0.34), R * 0.46 * Math.max(hs, 0.8), R * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    /* R18 (2026-12-28, chantier 4) : intégration du VISAGE sur la maille —
       trois modes (subj.faceMode, ligne « Intégration » de l'inspecteur) :
       « pose » — traits vectoriels à plat (historique) ; « fondu » — flou
       doux + alpha 0,92 : les contours épousent l'ombrage du maillage au
       lieu de le recouper ; « estompe » — composite multiply : les traits
       TEINTENT l'ombrage mesh (relief gravé dans la peau) au lieu de le
       poser dessus. L'enveloppe court des sourcils à la barbe ; les passes
       lumière (orbites, dégradés screen, côté sombre, rim, sousurface,
       catchlights) restent par-dessus en mode normal. */
    /* R19 : défaut « peau » (traits dans la texture du maillage) ; les
       scènes sans champ gardent le comportement peau quand la maille est
       là, et retombent en traits vectoriels sinon. */
    const faceMode = subj.faceMode || "peau";
    if (faceMode !== "pose") {
      ctx.save();
      if (faceMode === "fondu") ctx.filter = "blur(" + Math.max(0.8, R * 0.014).toFixed(2) + "px)";
      if (faceMode === "estompe") ctx.globalCompositeOperation = "multiply";
      if (faceMode === "fondu") ctx.globalAlpha = 0.92;
    }

    /* R19 : ancres hoistées — les passes lumière (orbites, ombre du nez,
       catchlights) les utilisent même quand les traits vectoriels vivent
       dans la texture du maillage (mode « peau »). */
    const eyeY = fy - R * 0.10;
    const dNz = dep(0, 0.72);
    const nFade = clamp((dNz + 0.10) / 0.25, 0, 1);
    const hn2 = parseInt(hc.slice(1), 16);
    /* R19 « peau » : traits dans la texture (MeshMannequin.faceActive) —
       on ne dessine plus les traits vectoriels, seulement les ancres des
       yeux (catchlights + orbites retombent dessus). */
    const facePeau = !!(meshP && MeshMannequin.faceActive && MeshMannequin.faceActive());
    if (facePeau) {
      for (const sx of [-1, 1]) {
        const dE = dep(sx * 0.30, 0.64);
        if (dE < 0.04) continue;
        dbg3d.eyes.push({ sx: sx, x: hx(sx * 0.30, 0.64), y: eyeY, d: dE });
      }
    }

    /* Sourcils (teintés comme les cheveux, assombris) */
    if (!facePeau) {
    const browCol = "rgba(" + Math.round(((hn2 >> 16) & 255) * 0.62) + ","
      + Math.round(((hn2 >> 8) & 255) * 0.62) + "," + Math.round((hn2 & 255) * 0.62) + ",0.9)";
    for (const sx of [-1, 1]) {
      const dB = dep(sx * 0.30, 0.66);
      if (dB < 0.06) continue;                       /* sourcil caché (côté lointain) */
      const bx2 = hx(sx * 0.30, 0.66);
      const bw = R * 0.145 * (fem ? 0.92 : 1) * clamp(dB / 0.66, 0.3, 1);
      ctx.strokeStyle = browCol;
      ctx.lineWidth = R * (fem ? 0.027 : 0.040);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bx2 - bw, fy - R * 0.235);
      ctx.quadraticCurveTo(bx2, fy - R * 0.30, bx2 + bw, fy - R * 0.235);
      ctx.stroke();
    }

    /* Yeux en amande : sclère, iris, pupille, paupière — R15 : ancrés sur
       fy (ligne des yeux mesh en mode maille, cy − R·0,10 en 2.5D) */
    for (const sx of [-1, 1]) {
      const dE = dep(sx * 0.30, 0.64);
      if (dE < 0.04) continue;                       /* œil caché (profil lointain) */
      const ex = hx(sx * 0.30, 0.64);
      dbg3d.eyes.push({ sx: sx, x: ex, y: eyeY, d: dE });
      const sq = clamp(dE / 0.64, 0.3, 1);           /* compression de perspective */
      const eW = R * 0.135 * sq, eH = R * 0.062;
      ctx.beginPath();
      ctx.moveTo(ex - eW, eyeY);
      ctx.quadraticCurveTo(ex, eyeY - eH * 1.7, ex + eW, eyeY);
      ctx.quadraticCurveTo(ex, eyeY + eH * 1.5, ex - eW, eyeY);
      ctx.closePath();
      ctx.fillStyle = "rgba(232,228,222," + (0.75 + 0.25 * amb) + ")";
      ctx.fill();
      /* Iris + pupille */
      ctx.fillStyle = shade("#4a3524", 0.6 + 0.4 * amb);
      ctx.beginPath();
      ctx.arc(ex, eyeY + R * 0.004, R * 0.047, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#14100c";
      ctx.beginPath();
      ctx.arc(ex, eyeY + R * 0.004, R * 0.021, 0, Math.PI * 2);
      ctx.fill();
      /* Paupière supérieure */
      ctx.strokeStyle = "rgba(30,22,18,0.8)";
      ctx.lineWidth = R * 0.016;
      ctx.beginPath();
      ctx.moveTo(ex - eW, eyeY);
      ctx.quadraticCurveTo(ex, eyeY - eH * 1.7, ex + eW, eyeY);
      ctx.stroke();
    }

    /* Cils (femme) : trait court au coin externe de chaque œil dessiné */
    if (fem) {
      ctx.strokeStyle = "rgba(24,18,14,0.85)";
      ctx.lineWidth = R * 0.012;
      ctx.lineCap = "round";
      for (const e2 of dbg3d.eyes) {
        const sqL = clamp(e2.d / 0.64, 0.3, 1);
        const oxL = e2.x + e2.sx * R * 0.135 * sqL;
        ctx.beginPath();
        ctx.moveTo(oxL, eyeY - R * 0.004);
        ctx.lineTo(oxL + e2.sx * R * 0.032, eyeY - R * 0.032);
        ctx.stroke();
      }
    }
    } /* fin R19 : traits vectoriels — sourcils, yeux, cils */

    /* Nez : pont, bout, narines, philtrum (projetés avec la tête).
       nFade : fondu vers 0 quand le nez passe derrière le terminateur
       (évite les traits dessinés sur la nuque pendant l'orbite). */
    if (!facePeau) {
    /* (l'ombre du nez est dessinée plus bas, ancrée sur hx après le
       dégradé du côté sombre — une seule ombre, pas deux) */
    /* Highlight du bout du nez (côté key) */
    if (info.key && info.key.pct > 2 && nFade > 0.02) {
      const hxN = hx(0, 0.85) - Math.sin(lAng(info.key.relAngle)) * R * 0.02;
      const g = ctx.createRadialGradient(hxN, fy + R * 0.28, 0, hxN, fy + R * 0.28, R * 0.07);
      g.addColorStop(0, "rgba(255,250,240," + ((0.25 * clamp(info.key.pct / 60, 0, 1) + 0.08) * nFade) + ")");
      g.addColorStop(1, "rgba(255,250,240,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(hxN, fy + R * 0.28, R * 0.07, 0, Math.PI * 2);
      ctx.fill();
    }
    /* Narines */
    ctx.fillStyle = "rgba(30,20,16,0.7)";
    for (const sx of [-1, 1]) {
      if (dep(sx * 0.048, 0.78) < 0.05) continue;
      ctx.beginPath();
      ctx.ellipse(hx(sx * 0.048, 0.78), fy + R * 0.325, R * 0.022, R * 0.013, sx * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    /* Ailes du nez */
    ctx.strokeStyle = "rgba(30,20,16,0.28)";
    ctx.lineWidth = R * 0.014;
    for (const sx of [-1, 1]) {
      const dW = dep(sx * 0.075, 0.74);
      if (dW < 0.08) continue;
      ctx.beginPath();
      ctx.arc(hx(sx * 0.075, 0.74), fy + R * 0.30, R * 0.045 * clamp(dW / 0.74, 0.4, 1), sx > 0 ? -0.6 : Math.PI - 1.4, sx > 0 ? 1.4 : Math.PI + 0.6);
      ctx.stroke();
    }
    /* Philtrum */
    const dP = dep(0, 0.62);
    if (dP > 0.0) {
      ctx.strokeStyle = "rgba(30,20,16," + (0.18 * clamp(dP / 0.2, 0, 1)) + ")";
      ctx.lineWidth = R * 0.02;
      ctx.beginPath();
      ctx.moveTo(hx(0, 0.62), fy + R * 0.36);
      ctx.lineTo(hx(0, 0.62), fy + R * 0.47);
      ctx.stroke();
    }
    } /* fin R19 : traits vectoriels — nez */

    /* Lunettes : monture projetée avec la tête — verres aux yeux (gate de
       profondeur), pont sur le nez, branches vers les oreilles (la branche
       part de l'oreille visible même quand le verre est passé derrière). */
    if (subj.glasses) {
      /* R17 : monture dorée si aviateur (verres plus bas) */
      const glP = subj.glasses;
      const frCol = glP === "aviateur" ? "rgba(140,116,64,0.92)" : "rgba(38,30,24,0.92)";
      const dBr = dep(0, 0.72);
      if (dBr > -0.15) {                                   /* pont */
        ctx.strokeStyle = frCol;
        ctx.lineWidth = R * 0.022;
        ctx.beginPath();
        ctx.moveTo(hx(-0.145, 0.70), fy - R * 0.145);
        ctx.quadraticCurveTo(hx(0, 0.72), fy - R * 0.180, hx(0.145, 0.70), fy - R * 0.145);
        ctx.stroke();
      }
      /* R19-C : reflets lumière→verre→caméra (miroir plan aux yeux) */
      const glareG = GLARE_STYLE[glP] ? glassesGlare(scene, subj, cam) : null;
      for (const sx of [-1, 1]) {
        const dG = dep(sx * 0.30, 0.66);
        const dEa = dep(sx * 0.715, -0.05);
        const earX = hx(sx * 0.715, -0.05);
        if (dG >= 0.04) {                                  /* verre */
          const gxs = hx(sx * 0.30, 0.68);
          const sqG = clamp(dG / 0.66, 0.35, 1);
          const rw = R * 0.175 * sqG, rh = R * 0.150;
          /* R17 : forme + teinte du verre par style (DATA.GLASSES) */
          const darkG = glP === "solaires" || glP === "aviateur";
          ctx.beginPath();
          if (glP === "cadres") {
            rr(ctx, gxs - rw, fy - R * 0.10 - rh, rw * 2, rh * 2, R * 0.035);
          } else if (glP === "aviateur") {
            ctx.moveTo(gxs - rw, fy - R * 0.17);
            ctx.bezierCurveTo(gxs - rw * 1.06, fy - R * 0.01, gxs - rw * 0.42, fy - R * 0.10 + rh * 1.30, gxs, fy - R * 0.10 + rh * 1.18);
            ctx.bezierCurveTo(gxs + rw * 0.42, fy - R * 0.10 + rh * 1.30, gxs + rw * 1.06, fy - R * 0.01, gxs + rw, fy - R * 0.17);
            ctx.bezierCurveTo(gxs + rw * 0.55, fy - R * 0.10 - rh * 1.15, gxs - rw * 0.55, fy - R * 0.10 - rh * 1.15, gxs - rw, fy - R * 0.17);
            ctx.closePath();
          } else {
            ctx.ellipse(gxs, fy - R * 0.10, rw, rh, 0, 0, Math.PI * 2);
          }
          ctx.fillStyle = darkG
            ? "rgba(30,26,36," + (0.60 + 0.22 * amb) + ")"
            : "rgba(190,214,230," + (0.07 + 0.05 * amb) + ")";
          ctx.fill();
          ctx.strokeStyle = frCol;
          ctx.lineWidth = R * 0.024;
          ctx.stroke();
          ctx.strokeStyle = "rgba(220,235,245," + ((darkG ? 0.09 : 0.16) * sqG + (darkG ? 0.03 : 0.06)) + ")";   /* reflet */
          ctx.lineWidth = R * 0.014;
          ctx.beginPath();
          ctx.moveTo(gxs - rw * 0.45, fy - R * 0.10 + rh * 0.40);
          ctx.lineTo(gxs + rw * 0.15, fy - R * 0.10 - rh * 0.55);
          ctx.stroke();
          /* R19-C : glint — reflet d'une lumière du plateau dans le verre
             (dégradé radial « lighter », clippé au verre ; étoile si fort) */
          if (glareG) {
            for (const g2 of glareG.glints) {
              if (g2.s !== sx) continue;
              const gxp = gxs + (g2.ul / glareG.st.hw) * rw * 0.85;
              const gyp = fy - R * 0.10 - (g2.vl / glareG.st.hh) * rh * 0.85;
              const gr = R * (0.09 + 0.17 * g2.a) * (darkG ? 1.2 : 1);
              const al = Math.min(1, (0.30 + 0.62 * g2.a) * (darkG ? 1.15 : 1));
              const cr = Math.round(255 * Math.min(1, g2.col[0]));
              const cg = Math.round(255 * Math.min(1, g2.col[1]));
              const cb = Math.round(255 * Math.min(1, g2.col[2]));
              ctx.save();
              ctx.beginPath();
              ctx.ellipse(gxs, fy - R * 0.10, rw * 1.04, rh * 1.04, 0, 0, Math.PI * 2);
              ctx.clip();
              ctx.globalCompositeOperation = "lighter";
              const gd = ctx.createRadialGradient(gxp, gyp, 0, gxp, gyp, gr);
              gd.addColorStop(0, "rgba(" + cr + "," + cg + "," + cb + "," + al.toFixed(3) + ")");
              gd.addColorStop(0.4, "rgba(" + cr + "," + cg + "," + cb + "," + (al * 0.4).toFixed(3) + ")");
              gd.addColorStop(1, "rgba(" + cr + "," + cg + "," + cb + ",0)");
              ctx.fillStyle = gd;
              ctx.beginPath();
              ctx.arc(gxp, gyp, gr, 0, Math.PI * 2);
              ctx.fill();
              if (g2.a > 0.5) {                            /* étoile 4 branches */
                ctx.strokeStyle = "rgba(" + cr + "," + cg + "," + cb + "," + (al * 0.5).toFixed(3) + ")";
                ctx.lineWidth = Math.max(1, R * 0.008);
                ctx.beginPath();
                ctx.moveTo(gxp - gr * 0.95, gyp);
                ctx.lineTo(gxp + gr * 0.95, gyp);
                ctx.moveTo(gxp, gyp - gr * 0.95);
                ctx.lineTo(gxp, gyp + gr * 0.95);
                ctx.stroke();
              }
              ctx.restore();
            }
          }
        }
        if (dEa > 0.02) {                                  /* branche vers l'oreille */
          const lensEdge = dG >= 0.04 ? hx(sx * 0.30, 0.68) + sx * R * 0.175 * clamp(dG / 0.66, 0.35, 1) * 0.92 : earX;
          ctx.strokeStyle = frCol;
          ctx.lineWidth = R * 0.020;
          ctx.beginPath();
          ctx.moveTo(lensEdge, fy - R * 0.135);
          ctx.quadraticCurveTo((lensEdge + earX) / 2, fy - R * 0.115, earX, fy - R * 0.015);
          ctx.stroke();
        }
      }
    }

    /* Bouche : arc de Cupidon, lèvres, ligne (projetée avec la tête).
       mFade : fondu quand la bouche passe derrière le terminateur. */
    if (!facePeau) {
    const dM = dep(0, 0.69);
    const mFade = clamp((dM + 0.12) / 0.24, 0, 1);
    /* R15 : bouche à fy + 0,72 R (0,82 R sous la ligne d'yeux = proportion
       du visage mesh — yeux 1.736, menton 1.575 : la bouche mesh ≈ 0,69 de
       la distance yeux→menton ; l'ancienne ancre cy + 0,56 R la mettait
       0,66 R sous les yeux, visage inférieur trop court de ~10 %). */
    const mY = fy + R * 0.72;
    const MX = o => cx + (o * ct + 0.69 * st) * R;   /* coins ±0.185, centre 0 */
    const sn = parseInt(subj.skin.slice(1), 16);
    const mixR = Math.round((((sn >> 16) & 255) * 0.75 + 150 * 0.25) * lum);
    const mixG = Math.round((((sn >> 8) & 255) * 0.75 + 70 * 0.25) * lum);
    const mixB = Math.round(((sn & 255) * 0.75 + 60 * 0.25) * lum);
    ctx.save();
    ctx.globalAlpha = mFade;
    /* Lèvre supérieure */
    ctx.fillStyle = "rgb(" + mixR + "," + mixG + "," + mixB + ")";
    ctx.beginPath();
    ctx.moveTo(MX(-0.185), mY);
    ctx.quadraticCurveTo(MX(-0.102), mY - R * 0.055, MX(-0.055), mY - R * 0.022);
    ctx.quadraticCurveTo(MX(0), mY - R * 0.048, MX(0.055), mY - R * 0.022);
    ctx.quadraticCurveTo(MX(0.102), mY - R * 0.055, MX(0.185), mY);
    ctx.closePath();
    ctx.fill();
    /* Lèvre inférieure (légèrement plus claire) */
    ctx.fillStyle = "rgb(" + Math.min(mixR + 18, 255) + "," + Math.min(mixG + 12, 255) + "," + Math.min(mixB + 12, 255) + ")";
    ctx.beginPath();
    ctx.moveTo(MX(-0.185), mY);
    ctx.quadraticCurveTo(MX(0), mY + R * 0.095, MX(0.185), mY);
    ctx.closePath();
    ctx.fill();
    /* Ligne de la bouche */
    ctx.strokeStyle = "rgba(40,22,20,0.55)";
    ctx.lineWidth = R * 0.013;
    ctx.beginPath();
    ctx.moveTo(MX(-0.185), mY);
    ctx.quadraticCurveTo(MX(0), mY + R * 0.016, MX(0.185), mY);
    ctx.stroke();
    ctx.restore();             /* fondu mFade de la bouche */
    } /* fin R19 : traits vectoriels — bouche */

    /* Barbe : duvet, courte, fournie ou moustache (teinte cheveux).
       mtF : fondu de la moustache derrière le terminateur. */
    if (!facePeau) {
    const mtF = clamp((dep(0, 0.62) + 0.10) / 0.25, 0, 1);
    if (subj.beard && subj.beard !== "none") {
      const bA = subj.beard === "stubble" ? 0.16 : subj.beard === "courte" ? 0.42 : 0.88;
      const bF = subj.beard === "stubble" ? 0.75 : 0.92;
      const beardCol = "rgba(" + Math.round(((hn2 >> 16) & 255) * bF) + ","
        + Math.round(((hn2 >> 8) & 255) * bF) + "," + Math.round((hn2 & 255) * bF) + "," + bA + ")";
      /* Projection tête→écran : moustache sur la lèvre (z≈0.62),
         mâchoire projetée point par point (BX) */
      const MXB = o => cx + (o * ct + 0.62 * st) * R;
      const jawPath = (out, inn) => {
        const BX = (o, z) => cx + (o * ct + z * st) * R;
        ctx.beginPath();
        ctx.moveTo(BX(-(0.60 + out), -0.05), cy + R * 0.02);
        ctx.bezierCurveTo(BX(-(0.57 + out), 0.10), cy + R * 0.44, BX(-(0.35 + out * 0.6), 0.34), cy + R * (0.80 + out * 0.45), BX(0, 0.55), cy + R * (0.97 + out * 0.55));
        ctx.bezierCurveTo(BX(0.35 + out * 0.6, 0.34), cy + R * (0.80 + out * 0.45), BX(0.57 + out, 0.10), cy + R * 0.44, BX(0.60 + out, -0.05), cy + R * 0.02);
        ctx.lineTo(BX(0.50 + inn, 0.18), cy + R * 0.32);
        ctx.quadraticCurveTo(BX(0.28, 0.45), cy + R * (0.50 + inn * 0.3), BX(0, 0.58), cy + R * (0.54 + inn * 0.3));
        ctx.quadraticCurveTo(BX(-0.28, 0.45), cy + R * (0.50 + inn * 0.3), BX(-(0.50 + inn), 0.18), cy + R * 0.32);
        ctx.closePath();
      };
      if (subj.beard === "moustache") {
        ctx.save();
        ctx.globalAlpha = mtF;
        ctx.fillStyle = beardCol;
        ctx.beginPath();
        ctx.moveTo(MXB(-0.19), fy + R * 0.545);
        ctx.quadraticCurveTo(MXB(-0.09), fy + R * 0.505, MXB(0), fy + R * 0.53);
        ctx.quadraticCurveTo(MXB(0.09), fy + R * 0.505, MXB(0.19), fy + R * 0.545);
        ctx.quadraticCurveTo(MXB(0.10), fy + R * 0.615, MXB(0), fy + R * 0.63);
        ctx.quadraticCurveTo(MXB(-0.10), fy + R * 0.615, MXB(-0.19), fy + R * 0.545);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = beardCol;
        jawPath(subj.beard === "fornie" ? 0.10 : subj.beard === "courte" ? 0.03 : 0,
                 subj.beard === "fornie" ? -0.05 : 0.02);
        ctx.fill();
        /* Moustache sur les trois régimes */
        ctx.save();
        ctx.globalAlpha = mtF;
        ctx.beginPath();
        ctx.moveTo(MXB(-0.19), fy + R * 0.545);
        ctx.quadraticCurveTo(MXB(-0.09), fy + R * 0.505, MXB(0), fy + R * 0.53);
        ctx.quadraticCurveTo(MXB(0.09), fy + R * 0.505, MXB(0.19), fy + R * 0.545);
        ctx.quadraticCurveTo(MXB(0.10), fy + R * 0.615, MXB(0), fy + R * 0.63);
        ctx.quadraticCurveTo(MXB(-0.10), fy + R * 0.615, MXB(-0.19), fy + R * 0.545);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (subj.beard === "stubble" && ast < 0.6) {
          /* Duvet sur les joues : pointillés */
          ctx.fillStyle = "rgba(" + Math.round(((hn2 >> 16) & 255) * bF) + ","
            + Math.round(((hn2 >> 8) & 255) * bF) + "," + Math.round((hn2 & 255) * bF) + ",0.10)";
          for (let i = 0; i < 26; i++) {
            const a2 = Math.PI * (0.15 + 0.7 * (i / 25));
            const rx = R * 0.62, ry = R * 0.88;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a2 + Math.PI / 2) * rx * (i % 2 ? 0.92 : 1), cy + Math.sin(a2 + Math.PI / 2) * ry * 0.9 + R * 0.1, R * 0.012, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    } /* fin R19 : traits vectoriels — barbe */

    if (faceMode !== "pose") ctx.restore();   /* fin R18 : enveloppe du visage */

    /* Ombres des orbites (lumière haute → orbites sombres) */
    if (info.key) {
      const e = clamp(info.key.elev, 0, 75) * D2R;
      const browA = Math.sin(e) * 0.45;
      if (browA > 0.06) {
        for (const sx of [-1, 1]) {
          const dO = dep(sx * 0.30, 0.64);
          if (dO < 0.04) continue;
          const ox = hx(sx * 0.30, 0.64);
          const sqO = clamp(dO / 0.64, 0.35, 1);
          const g = ctx.createRadialGradient(ox, fy - R * 0.145, 0, ox, fy - R * 0.145, R * 0.19);
          g.addColorStop(0, "rgba(12,9,13," + browA + ")");
          g.addColorStop(1, "rgba(12,9,13,0)");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(ox, fy - R * 0.145, R * 0.185 * sqO, R * 0.10, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    /* — Éclairages : dégradés selon position/élévation —
       « screen » et non « lighter » (2026-12-20) : la peau déjà claire
       (R≈233) écrêtait l'addition en disque blanc dur (« cercle » signalé
       par l'utilisateur) ; screen tends vers le blanc sans écrêtage.
       Le contre-jour (rim, derrière le sujet) ne peint plus de disque
       frontal — son rôle est le liseré de bord plus bas — sauf s'il fait
       office de key (aucun frontal dans la scène). */
    const fronts = info.contribs.filter(c => c.pct > 1.2 && (c.role !== "rim" || c === info.key));
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (const c of fronts) {
      const pct = clamp(c.pct / 100, 0, 1.25);
      /* Angle de la lumière dans le repère du viewer (la tête tourne de −turn) :
         son côté gauche (relAngle < 0) apparaît à DROITE de face → px = cx − sin(relAngle − turn) */
      const px = cx - Math.sin(lAng(c.relAngle)) * R * 0.72;
      const py = fy - Math.sin(clamp(c.elev, -60, 80) * D2R) * R * 0.55 - R * 0.08;
      /* Ciel (hémisphère) et rebonds murs (patches 2,5 m) n'ont pas
         d'élément : douceur propre — 1,9 le ciel (maximum), 1,5 les murs. */
      const soft = c.el ? (c.el.kind === "gear" ? 1.5 : Light.resolve(c.el).size * 0.9 + 0.55)
        : (c.sky ? 1.9 : 1.5);
      const rad = R * clamp(soft, 0.6, 1.9);
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      const a = clamp(pct * 0.62, 0, 0.8);
      g.addColorStop(0, Light.cssRGB(c.color, a));
      g.addColorStop(0.6, Light.cssRGB(c.color, a * 0.4));
      g.addColorStop(1, Light.cssRGB(c.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, fy - R, R * 2, R * 2);
    }
    ctx.restore();

    /* — Ombre du côté opposé à la key —
       Dissipation (it11) : la dureté shSoft (taille angulaire des sources,
       voir faceInfo) éclaircit l'ombre et élargit sa pénombre — une box 90
       ou un réflecteur la effacent, un COB nu à 3 m la creuse. À shSoft = 0,
       rendu identique à l'ancienne version. */
    if (info.key) {
      const kx = Math.sin(lAng(info.key.relAngle));  // -1..1 (repère viewer)
      const side = kx >= 0 ? 1 : -1;                 // côté sombre (opposé de la key)
      const fillRatio = info.fill ? clamp(info.fill.pct / Math.max(info.key.pct, 1), 0, 1) : 0;
      const sSoft = info.shSoft || 0;
      const shA = clamp(0.62 - fillRatio * 0.4, 0.15, 0.62) * (1 - 0.42 * sSoft);
      const g = ctx.createLinearGradient(
        cx + side * R * 0.9, fy, cx - side * R * (0.25 + 0.45 * sSoft), fy);
      g.addColorStop(0, "rgba(8,8,14," + shA + ")");
      g.addColorStop(1, "rgba(8,8,14,0)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, fy - R, R * 2, R * 2);
    }

    /* — Ombre du nez : ancrée sur le bout du nez (hx suit l'orbite de la
       caméra), poussée du côté sombre et vers le bas selon l'élévation.
       Key douce (it11) : ombre plus large et moins dense — le pénombre
       géométrique du nez dépend de la taille apparente de la source. — */
    if (info.key && nFade > 0.05) {
      const e = clamp(info.key.elev, 0, 75) * D2R;
      const kSoft = info.key.soft || 0;
      const nx = Math.sin(lAng(info.key.relAngle)) * R * 0.07;
      const ny = Math.sin(e) * R * 0.10;
      ctx.fillStyle = "rgba(10,8,12," + ((0.16 + 0.26 * Math.sin(e)) * nFade * (1 - 0.45 * kSoft)) + ")";
      ctx.beginPath();
      ctx.ellipse(hx(0, 0.78) + nx, fy + R * 0.20 + ny,
                  R * (0.08 + 0.055 * kSoft), R * (0.18 + 0.10 * kSoft), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    /* — Rim : liseré coloré du côté des contre-jours — */
    ctx.save();
    headPath();
    ctx.clip();
    ctx.globalCompositeOperation = "lighter";
    for (const c of info.contribs) {
      if (c.role !== "rim" || c.pct < 1.5) continue;
      const side = Math.sin(lAng(c.relAngle)) >= 0 ? -1 : 1; // liseré du côté du rim
      const a = clamp(c.pct / 90, 0, 0.5);
      const g = ctx.createLinearGradient(cx + side * R * 0.85, cy, cx + side * R * 0.3, cy);
      g.addColorStop(0, Light.cssRGB(c.color, a));
      g.addColorStop(1, Light.cssRGB(c.color, 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
    }
    ctx.restore();

    /* — Chantier F : subsurface dermique du contre — la lumière qui
       traverse la joue ressort en teinte chaude ; dans la chevelure,
       elle prend sa couleur (le niveau porte déjà HAIR_TX). Disque
       radial additif du côté du contre le plus fort, sous le liseré. — */
    {
      let rimPctG = 0, rimCG = null;
      for (const c of info.contribs) {
        if (c.role === "rim" && c.pct >= 1.5) {
          rimPctG += c.pct;
          if (!rimCG || c.pct > rimCG.pct) rimCG = c;
        }
      }
      let sideG = 0;
      if (rimCG) {
        sideG = Math.sin(lAng(rimCG.relAngle)) >= 0 ? -1 : 1;
        const hbG = (subj.hairColor && /^#[0-9a-f]{6}$/i.test(subj.hairColor))
          ? Light.hexRGB(subj.hairColor) : [226, 124, 90];
        const aG = clamp(rimPctG / 150, 0.08, 0.30);
        const sxG = cx + sideG * R * 0.52;
        const gG = ctx.createRadialGradient(sxG, cy, R * 0.08, sxG, cy, R * 0.85);
        gG.addColorStop(0, Light.cssRGB(hbG, aG));
        gG.addColorStop(0.55, Light.cssRGB(hbG, aG * 0.42));
        gG.addColorStop(1, Light.cssRGB(hbG, 0));
        ctx.save();
        headPath();
        ctx.clip();
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = gG;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
        ctx.restore();
      }
      window.__f8r = {
        pct: Math.round(rimPctG * 10) / 10,
        r: rimCG ? Math.round(rimCG.color[0]) : 0,
        b: rimCG ? Math.round(rimCG.color[2]) : 0,
        hair: subj.hairColor || null,
        side: sideG,
      };
    }

    /* Catchlights : reflet de la key dans les yeux dessinés
       (positions réelles de dbg3d.eyes — plus de reflet sur la nuque) */
    if (info.key && info.key.pct > 2) {
      const dirX = -Math.sin(lAng(info.key.relAngle));
      const dirY = -Math.sin(clamp(info.key.elev, 0, 80) * D2R);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (const e2 of dbg3d.eyes) {
        const aC = clamp(e2.d / 0.25, 0, 1);          /* œil de plus en plus de profil → reflet atténué */
        if (aC < 0.05) continue;
        ctx.fillStyle = "rgba(255,252,245," + (clamp(0.5 + info.key.pct / 120, 0.5, 0.95) * aC) + ")";
        ctx.beginPath();
        ctx.arc(e2.x + dirX * R * 0.026, eyeY + dirY * R * 0.02, R * 0.016, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    /* Contour tête — R20 : retiré quand la tête vient de la maille (le
       liseré noir de 1,5 px se lisait comme « le contour noir autour du
       visage ») ; conservé en repli 2,5D sans maille, où il dessine la
       silhouette. */
    if (!meshP) {
      headPath();
      ctx.strokeStyle = "rgba(0,0,0,0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.restore();               /* referme le save du clip « tête » (L~1063) */
    } /* fin du visage */
    ctx.filter = "none";

    /* Avant-plan : objets plus près que le sujet (flous selon la DoF) */
    if (bbFore) for (const b3 of bbFore) drawBB(b3);

    /* Balance des blancs caméra (item 14, 2026-12-20) : tirage perçu =
       couleur de la lumière dominante ÷ référence WB, normalisée sur son
       canal max (le « multiply » ne peut qu'assombrir). Auto (wbK 0) ou
       aucune lumière = neutre. Toute l'image (sujet, avant-plans, fond),
       AVANT zebres, cadre et HUD. */
    if (cam && fr && cam.wbK > 0 && info.contribs.length) {
      const cL = Light.cctToRGB(Light.cctOfRGB(info.contribs[0].color));
      const cW = Light.cctToRGB(cam.wbK);
      const mxL = Math.max(cL[0], cL[1], cL[2]) || 1;
      const mxW = Math.max(cW[0], cW[1], cW[2]) || 1;
      const cast = [cL[0] / mxL / (cW[0] / mxW), cL[1] / mxL / (cW[1] / mxW), cL[2] / mxL / (cW[2] / mxW)];
      const mx = Math.max(cast[0], cast[1], cast[2]) || 1;
      const gg = [cast[0] / mx, cast[1] / mx, cast[2] / mx].map(v => clamp(v, 0.45, 1));
      if (gg[0] < 0.995 || gg[1] < 0.995 || gg[2] < 0.995) {
        ctx.save();
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = "rgb(" + Math.round(gg[0] * 255) + "," + Math.round(gg[1] * 255) + "," + Math.round(gg[2] * 255) + ")";
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }

    /* Zebres (it11) : pixels au-dessus du seuil de brûlage du profil d'image,
       après application du gain de courbe. Rayures diagonales blanches. */
    if (cam && fr && prof && gain > 1.001) {
      const dpr = cv.width / w;
      const x0 = Math.max(0, Math.floor(fr.x * dpr));
      const y0 = Math.max(0, Math.floor(fr.y * dpr));
      const ww = Math.min(cv.width - x0, Math.ceil(fr.w * dpr));
      const hh = Math.min(cv.height - y0, Math.ceil(fr.h * dpr));
      if (ww > 2 && hh > 2) {
        const img = ctx.getImageData(x0, y0, ww, hh);
        const dt = img.data;
        const th = prof.zebra * 2.55;
        const P = Math.max(4, Math.round(5 * dpr));
        const half = P >> 1;
        for (let yy = 0; yy < hh; yy++) {
          for (let xx = 0; xx < ww; xx++) {
            const i = (yy * ww + xx) * 4;
            const r0 = dt[i] * gain, g0 = dt[i + 1] * gain, b0 = dt[i + 2] * gain;
            const Y = 0.2126 * r0 + 0.7152 * g0 + 0.0722 * b0;
            let R0 = r0, G0 = g0, B0 = b0;
            if (Y >= th) {
              /* Rayures zebres hautes contrastes (façon ARRI) : une classe
                 tire vers le blanc, l'autre s'assombrit — le motif ressort
                 même sur des pixels déjà proches de 255. */
              if (((xx + yy) % P) < half) {
                R0 += (255 - R0) * 0.85; G0 += (255 - G0) * 0.85; B0 += (255 - B0) * 0.85;
              } else {
                R0 *= 0.72; G0 *= 0.72; B0 *= 0.72;
              }
            }
            dt[i] = R0 > 255 ? 255 : R0; dt[i + 1] = G0 > 255 ? 255 : G0; dt[i + 2] = B0 > 255 ? 255 : B0;
          }
        }
        ctx.putImageData(img, x0, y0);
      }
    }

    /* Cadre caméra (liée) : letterbox + REC + infos */
    if (fr) {
      ctx.save();
      ctx.fillStyle = "rgba(8,9,12,0.55)";
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.rect(fr.x, fr.y, fr.w, fr.h);
      ctx.fill("evenodd");
      ctx.strokeStyle = "rgba(200,210,225,0.28)";
      ctx.lineWidth = 1;
      ctx.strokeRect(fr.x + 0.5, fr.y + 0.5, fr.w - 1, fr.h - 1);
      /* Marqueur REC */
      ctx.fillStyle = "#e06555";
      ctx.beginPath(); ctx.arc(fr.x + 12, fr.y + 11, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.font = "8.5px 'Cascadia Code', monospace";
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(200,206,216,0.85)";
      ctx.fillText("REC", fr.x + 19, fr.y + 11.5);
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(154,162,176,0.9)";
      ctx.fillText(camInfo, fr.x + fr.w - 8, fr.y + 11.5);
      /* Profondeur de champ : limites de netteté */
      if (dof) {
        const fD = v => v.toFixed(2).replace(".", ",");
        const mf = cam && cam.focus >= 0.4 ? " — MF " + fD(cam.focus) + " m" : "";
        ctx.fillStyle = "rgba(126,191,127,0.75)";
        /* (#12) « Net » (limite de netteté) — « ND » désignait aussi le
           filtre OD dans camInfo, même cadre ; l'inspecteur dit déjà « Net de » */
        ctx.fillText("Net " + fD(dof.near) + " m" + mf + " — DF " + (dof.far === Infinity ? "∞" : fD(dof.far) + " m"), fr.x + fr.w - 8, fr.y + fr.h - 11);
      }
      ctx.restore();
    }

    /* Indicateur de direction des lumières (boussole discrète) */
    ctx.save();
    ctx.globalAlpha = 0.5;
    const bx = w - 26, by = h - 26, br = 13;
    ctx.strokeStyle = "#3a4150";
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
    for (const c of info.contribs) {
      if (c.pct < 2) continue;
      const a = Math.PI / 2 + lAng(c.relAngle);  // angle viewer : relAngle 0 = face → bas
      ctx.strokeStyle = Light.cssRGB(c.color, 0.9);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(bx + Math.cos(a) * br * 0.35, by + Math.sin(a) * br * 0.35);
      ctx.lineTo(bx + Math.cos(a) * br, by + Math.sin(a) * br);
      ctx.stroke();
    }
    ctx.restore();

    /* Repères de la rotation 3D (lecture par les sondes/tests) — R14 :
       ancrages maille (meshOut) pour probe-r14. */
    cv._lp3d = { cx: cx, cy: cy, R: R, turn: turn, ct: ct, st: st, hs: hs, dbg: dbg3d,
      mesh: !!meshOut, eyes: meshOut ? meshOut.eyes : null,
      headPx: meshOut ? meshOut.headPx : null,
      headTopY: meshOut ? meshOut.headTopY : null,
      pxm: meshOut ? meshOut.pxm : null };
  }

  /* ─────────── Vue 3D de face (élévation, pan/zoom) ─────────── */
  function renderScene3D(cv, scene, subj, info, v3) {
    v3 = v3 || { k: 1, ox: 0, oy: 0 };
    const { ctx, w, h } = setupCanvas(cv);
    const k = v3.k || 1;
    const cx = w / 2;
    const floorY = h * 0.76;
    const scaleX = (w / 2 - 26) / 5.5;      /* px par mètre en latéral */
    const scaleY = (floorY - 14) / 4.6;     /* px par mètre en hauteur */

    ctx.save();
    ctx.translate(v3.ox || 0, v3.oy || 0);
    ctx.scale(k, k);

    /* Emprise visible, en coordonnées de base */
    const vx0 = -(v3.ox || 0) / k, vy0 = -(v3.oy || 0) / k;
    const vx1 = (w - (v3.ox || 0)) / k, vy1 = (h - (v3.oy || 0)) / k;
    const vw = vx1 - vx0;

    /* Fond + sol étendus (le pan ne découvre jamais le vide) */
    const skyBot = clamp(floorY, vy0, vy1);
    if (skyBot > vy0) {
      const bg = ctx.createLinearGradient(0, vy0, 0, floorY);
      bg.addColorStop(0, "#191c25");
      bg.addColorStop(1, "#12141b");
      ctx.fillStyle = bg;
      ctx.fillRect(vx0 - 2, vy0 - 2, vw + 4, skyBot - vy0 + 2);
    }
    if (vy1 > floorY) {
      const fg = ctx.createLinearGradient(0, floorY, 0, vy1);
      fg.addColorStop(0, "#15171e");
      fg.addColorStop(1, "#0c0e12");
      ctx.fillStyle = fg;
      ctx.fillRect(vx0 - 2, floorY, vw + 4, vy1 - floorY + 2);
    }
    /* Lignes de profondeur au sol (1 m) */
    ctx.strokeStyle = "rgba(105,115,132,0.07)";
    ctx.lineWidth = 1 / k;
    const vStep = scaleX * 0.22;
    const vMin = Math.floor((vy0 - floorY) / vStep) - 1;
    const vMax = Math.ceil((vy1 - floorY) / vStep) + 1;
    for (let vm = vMin; vm <= vMax; vm++) {
      const py = floorY + vm * vStep;
      if (py < vy0 || py > vy1) continue;
      ctx.beginPath(); ctx.moveTo(vx0, py); ctx.lineTo(vx1, py); ctx.stroke();
    }
    /* Horizon */
    if (floorY > vy0 && floorY < vy1) {
      ctx.strokeStyle = "rgba(105,115,132,0.4)";
      ctx.lineWidth = 1 / k;
      ctx.beginPath(); ctx.moveTo(vx0, floorY + 0.5); ctx.lineTo(vx1, floorY + 0.5); ctx.stroke();
    }

    if (!subj) {
      ctx.restore();
      ctx.fillStyle = "#5c6472";
      ctx.font = "12px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Aucun sujet dans la scène", w / 2, h / 2);
      return;
    }

    /* Repère sujet : u = latéral (droite), v = profondeur (avant = côté caméra) */
    const rot = subj.rot || 0;
    const rightX = -Math.sin(rot), rightY = Math.cos(rot);
    const faceX = Math.cos(rot), faceY = Math.sin(rot);
    const proj = (el) => {
      const dx = el.x - subj.x, dy = el.y - subj.y;
      const u = dx * rightX + dy * rightY;
      const v = dx * faceX + dy * faceY;
      return { u, v, sx: cx - u * scaleX, py: floorY + v * scaleX * 0.22 };
    };

    const total = info.contribs.reduce((s, c) => s + Math.max(0, c.pct), 0);
    const amb = clamp(total / 130, 0, 1);
    const pctById = {};
    for (const c of info.contribs) if (c.el) pctById[c.el.id] = c;

    /* R12 (2026-12-26, signalement 4) : tête unifiée à 1,15×headR — même
       ratio que le portrait de l'aperçu (headFrac = headR×2,3/visH → R =
       1,15×headR, Ø 0,24 m) ; avant : headR brut (Ø 0,21 m) et le plan à
       1,55× (Ø 0,33 m) — trois têtes pour un sujet. */
    let headR = (subj.headR || 0.105) * 1.15 * scaleY;   /* R14 : réancré sur la tête mesh */
    const shW = (subj.shoulders || 0.46) / 2 * scaleX;
    /* Ancre tête : hauteur VRAIE des yeux (headHeightOf) — posture
       (assis/debout), buste et faisceaux 3D alignés sur la même
       référence. (Avant : sommet − headR, la posture était ignorée.) */
    const headY = floorY - Light.headHeightOf(subj) * scaleY;
    /* Repères du buste pour les sondes (remplis dans la branche sujet) */
    let m3d = null;

    /* Anneaux de distance 1→5 m au sol + cadran 30° près du sujet
       (même lecture que le plan de dessus ; le repère sujet est déjà
       tourné : u = droite du sujet, v = avant → a=0 tombe vers le viewer) */
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "top";
    for (let m = 1; m <= 5; m++) {
      ctx.strokeStyle = "rgba(139,147,161," + (m === 1 ? 0.16 : 0.09) + ")";
      ctx.lineWidth = 1 / k;
      ctx.setLineDash(m % 2 ? [] : [4, 5]);
      ctx.beginPath();
      ctx.ellipse(cx, floorY, m * scaleX, m * scaleX * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = (9.5 / k) + "px 'Cascadia Code', monospace";
      ctx.fillStyle = "rgba(139,147,161,0.5)";
      ctx.fillText(m + " m", cx - m * scaleX, floorY + m * scaleX * 0.22 - 12 / k);
    }
    /* Repères 15°, étiquettes 30° (0° = face, croissant vers la droite du sujet) */
    for (let a = 0; a < 360; a += 15) {
      const rad = a * Math.PI / 180;
      const sa = Math.sin(rad), ca = Math.cos(rad);
      const major = a % 30 === 0;
      const r0 = 1.12, r1 = r0 + (major ? 0.30 : 0.16);
      ctx.strokeStyle = major ? "rgba(139,147,161,0.45)" : "rgba(139,147,161,0.2)";
      ctx.lineWidth = (major ? 1.3 : 1) / k;
      ctx.beginPath();
      ctx.moveTo(cx - r0 * sa * scaleX, floorY + r0 * ca * scaleX * 0.22);
      ctx.lineTo(cx - r1 * sa * scaleX, floorY + r1 * ca * scaleX * 0.22);
      ctx.stroke();
      if (major && a > 0) {
        ctx.font = "bold " + (9 / k) + "px 'Cascadia Code', monospace";
        ctx.fillStyle = "rgba(173,181,195,0.75)";
        ctx.fillText(a + "°", cx - 1.68 * sa * scaleX, floorY + 1.68 * ca * scaleX * 0.22 - 4 / k);
      }
    }
    /* Ligne de visée : chaque caméra → le sujet (sous l'axe 0°). (#2) une
       caméra filmant UN AUTRE sujet (q.camId === el.id, q ≠ subj) est tuée ;
       sans lien écrit, toutes visent le sujet prévisualisé (comportement d'avant) */
    for (const el of scene.elements) {
      if (el.kind !== "camera") continue;
      if (scene.elements.some(q => q.kind === "subject" && q.id !== subj.id && q.camId === el.id)) continue;
      const pc = proj(el);
      ctx.strokeStyle = "rgba(126,160,220,0.30)";
      ctx.lineWidth = 1.2 / k;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(pc.sx, pc.py); ctx.lineTo(cx, floorY);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    /* Axe 0° (face du sujet) : tout vers le viewer, en orange, par-dessus */
    ctx.strokeStyle = "rgba(240,168,60,0.45)";
    ctx.lineWidth = 1.4 / k;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(cx, floorY);
    ctx.lineTo(cx, floorY + 5.15 * scaleX * 0.22);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = "bold " + (9.5 / k) + "px 'Cascadia Code', monospace";
    ctx.fillStyle = "rgba(240,168,60,0.85)";
    ctx.fillText("0° face", cx, floorY + 5.15 * scaleX * 0.22 + 2 / k);
    ctx.restore();

    /* Faisceaux : tête lumineuse → impact de l'AXE au sol (rot + tilt réels
       — avant : triangle décoratif tête→tête du sujet, l'inclinaison n'y
       changeait rien). Impact visualisé plafonné à 9 m (au-delà, le
       faisceau sort du cadre comme dans la vie). Largeur ∝ pied de cône. */
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const el of scene.elements) {
      if (el.kind !== "light" || !el.on) continue;
      const p = proj(el);
      const hy = p.py - (el.height || 2.2) * scaleY;
      const c = pctById[el.id];
      const col = c ? c.color : Light.lightColor(el);
      /* Chantier B : météo → faisceaux 3D plus virés (haze/fog) */
      const wfB3 = (scene.weather && Light.WXF[scene.weather]) ? Light.WXF[scene.weather].beam : 1;
      const a = (0.05 + 0.3 * clamp((c ? c.pct : 4) / 100, 0, 1)) * wfB3;
      const R = Light.resolve(el, scene.weather);
      const dAim = Math.min(R.poolDist, 9);
      const pa = proj({ x: el.x + R.dir.x * dAim, y: el.y + R.dir.y * dAim });
      const wAim = clamp(Math.tan(Math.min(R.spreadR / 2, 80 * D2R)) * dAim, 0.22, 2.6) * scaleX * 0.55;
      const g = ctx.createLinearGradient(p.sx, hy, pa.sx, pa.py);
      g.addColorStop(0, Light.cssRGB(col, a));
      g.addColorStop(1, Light.cssRGB(col, a * 0.25));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(p.sx, hy);
      ctx.lineTo(pa.sx - wAim, pa.py);
      ctx.lineTo(pa.sx + wAim, pa.py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    /* Chantier F : lignes de visée 3D — axe optique caméra → tête du
       sujet projeté (la visée sol existante montre le couloir au pied ;
       celle-ci l'axe réel, à hauteur de tête). Caméras filmant un AUTRE
       sujet écartées (même garde que la visée sol). */
    ctx.save();
    ctx.strokeStyle = "rgba(150,190,235,0.5)";
    ctx.lineWidth = 1.1 / k;
    ctx.setLineDash([5, 4]);
    for (const el of scene.elements) {
      if (el.kind !== "camera") continue;
      if (scene.elements.some(q => q.kind === "subject" && q.id !== subj.id && q.camId === el.id)) continue;
      const pcE = proj(el);
      const hyE = pcE.py - (el.height || 1.5) * scaleY;
      ctx.beginPath();
      ctx.moveTo(pcE.sx, hyE);
      ctx.lineTo(cx, headY);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    /* Éléments triés en profondeur (loin → près) */
    const items = [{ el: subj, p: proj(subj), isSubj: true }]
      .concat(scene.elements.filter(e => e.id !== subj.id).map(e => ({ el: e, p: proj(e) })))
      .sort((a, b) => a.p.v - b.p.v);

    const labels = [];
    const mDist = d => d.toFixed(1).replace(".", ",") + " m";
    const FURN_H3 = { assise: 0.5, table: 0.75, decor: 1.6 };

    /* Dessin d'un élément (hors sujet), dans le repère projeté */
    const draw3DEl = (el, p) => {
      if (el.kind === "light") {
        const hy = p.py - (el.height || 2.2) * scaleY;
        const c = pctById[el.id];
        const col = c ? c.color : Light.lightColor(el);
        const model = DATA.lightById[el.modelId] || {};
        const mod = DATA.modById[el.modifier] || DATA.modById.bare;
        const kind3 = model.kind || "fresnel";
        /* Tête à l'échelle du modèle (it10) : un COB 60d S est minuscule,
           un Evoke 2400B une grosse tête — size[0] en mètres */
        const r = Math.max(3.5, (model.size ? model.size[0] : 0.16) * 0.8 * scaleY);
        const dir = cx >= p.sx ? 1 : -1;   /* la tête regarde le sujet */
        /* Trépied (nuit 2026-12-20) : jambes en deux tronçons — cuisse
           puis tibia — verrous au genou, entretoises, embouts, moyeu et
           court-colonne : le pied de lumière se reconnaît. */
        const legC = el.on ? "#565e6d" : "#3a414c";
        const legW = 0.2 * scaleX;
        const apX = p.sx, apY = hy + r * 0.5;
        for (const [lgx, lgy] of [[-legW, 0], [legW, 0], [legW * 0.25, -legW * 0.6]]) {
          const fx = apX + lgx, fy = apY + lgy;
          const kx = apX + lgx * 0.55, ky = apY + (fy - apY) * 0.5;
          ctx.strokeStyle = legC; ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(apX, apY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy);
          ctx.stroke();
          /* Verrou (levier) au genou + embout de pied */
          ctx.fillStyle = "#23262d";
          ctx.beginPath(); ctx.arc(kx, ky, 1.3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(fx, fy, 1.5, 0, Math.PI * 2); ctx.fill();
          /* Entretoise : mi-colonne → mi-cuisse */
          ctx.strokeStyle = "#454c58"; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(apX, apY + (p.py - apY) * 0.45);
          ctx.lineTo(apX + lgx * 0.34, apY + (fy - apY) * 0.42);
          ctx.stroke();
        }
        /* Moyeu + courte colonne sous le moyeu */
        ctx.fillStyle = "#2b303a";
        ctx.beginPath(); ctx.arc(apX, apY, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = legC; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(apX, apY); ctx.lineTo(apX, apY + (p.py - apY) * 0.14); ctx.stroke();
        /* Halo (derrière la tête) */
        if (el.on) {
          const gA = 0.2 + 0.45 * clamp((c ? c.pct : 5) / 80, 0, 1);
          const g = ctx.createRadialGradient(p.sx, hy, 0, p.sx, hy, r * 3.6);
          g.addColorStop(0, Light.cssRGB(col, gA));
          g.addColorStop(1, Light.cssRGB(col, 0));
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(p.sx, hy, r * 3.6, 0, Math.PI * 2); ctx.fill();
        }
        /* — Tête par famille (it10), orientée vers le sujet — */
        const faceOn = el.on ? Light.cssRGB(col, 0.92) : "#3a3f49";
        const bodyC = el.on ? "#2b303a" : "#23262c";
        if (kind3 === "panel") {
          /* Panneau LED : face rectangulaire (foreshortment ×0,55) */
          const pw = Math.max(7, (model.size ? model.size[0] : 0.3) * scaleX * 0.55);
          const ph3 = Math.max(6, (model.size ? model.size[1] : 0.3) * scaleY * 0.55);
          ctx.fillStyle = bodyC;
          rr(ctx, p.sx - pw / 2, hy - ph3 / 2, pw, ph3, 2);
          ctx.fill();
          ctx.strokeStyle = "#14161a"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = faceOn;
          rr(ctx, p.sx - pw / 2 + 1.5, hy - ph3 / 2 + 1.5, pw - 3, ph3 - 3, 1.5);
          ctx.fill();
        } else if (kind3 === "tube") {
          /* Tube LED : barre verticale à l'échelle de la longueur */
          const tl = Math.max(14, (model.size ? model.size[0] : 0.5) * scaleY * 0.6);
          const tw = Math.max(3.5, 0.05 * scaleY);
          ctx.fillStyle = bodyC;
          rr(ctx, p.sx - tw / 2, hy - tl / 2, tw, tl, tw / 2);
          ctx.fill();
          ctx.strokeStyle = "#14161a"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = faceOn;
          rr(ctx, p.sx - tw / 2 + 1, hy - tl / 2 + 1, tw - 2, tl - 2, tw / 2);
          ctx.fill();
        } else {
          /* Fresnel / tungstène / flash : yoke + corps + face lentille */
          ctx.strokeStyle = el.on ? "#6a7383" : "#454c58";
          ctx.lineWidth = Math.max(1.1, r * 0.14);
          ctx.beginPath();
          ctx.arc(p.sx, hy, r * 1.3, Math.PI * 0.18, Math.PI * 0.82);
          ctx.stroke();
          ctx.fillStyle = bodyC;
          const bx3 = p.sx - dir * r * 0.75;
          rr(ctx, bx3 - r * 0.55, hy - r * 0.8, r * 1.1, r * 1.6, r * 0.22);
          ctx.fill();
          ctx.strokeStyle = "#14161a"; ctx.lineWidth = 1; ctx.stroke();
          /* Face lentille (côté sujet) */
          ctx.fillStyle = faceOn;
          ctx.beginPath(); ctx.arc(p.sx + dir * r * 0.42, hy, r * 0.72, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#14161a"; ctx.stroke();
        }
        /* — Modificateur devant la face (it10) — */
        const ms = mod.size * scaleY * 0.85;
        const mid = el.modifier;
        if (mid !== "bare" && ms >= 4) {
          const mx = p.sx + dir * (r * 1.15 + ms * 0.5);
          ctx.lineWidth = 1.1;
          if (mid.startsWith("box") || mid.startsWith("light-box") || mid === "strip" || mid === "nsight" || mid === "silk") {
            /* Softbox / Light Box / strip / soie : rectangle, membrane claire côté sujet */
            const tall = mid === "strip" || mid === "nsight" || mid === "light-box-30120";
            const mw = tall ? ms * 0.55 : ms * (mid === "silk" ? 1.05 : 0.85);
            const mh = tall ? ms * 1.5 : ms * (mid === "silk" ? 1.05 : 0.85);
            ctx.fillStyle = mid === "silk" ? "rgba(230,235,240,0.30)" : bodyC;
            rr(ctx, mx - mw / 2, hy - mh / 2, mw, mh, 2);
            ctx.fill();
            ctx.strokeStyle = el.on ? "#6a7383" : "#454c58"; ctx.stroke();
            if ((mid.startsWith("box") || mid.startsWith("light-box")) && el.on) {
              ctx.fillStyle = Light.cssRGB(col, 0.5);
              rr(ctx, mx + dir * mw * 0.22 - mw * 0.13, hy - mh / 2 + 1.5, mw * 0.26, mh - 3, 1.5);
              ctx.fill();
            }
          } else if (mid.startsWith("grid") || mid === "barndoor") {
            /* Grille / battons : rectangle + nervures (+ battants écartés) */
            const gw = ms * 0.9, gh = ms * 0.9;
            ctx.fillStyle = "#22252c";
            rr(ctx, mx - gw / 2, hy - gh / 2, gw, gh, 1.5);
            ctx.fill();
            ctx.strokeStyle = "#565e6d"; ctx.stroke();
            ctx.beginPath();
            for (let i = 1; i < 3; i++) {
              ctx.moveTo(mx - gw / 2 + gw * i / 3, hy - gh / 2);
              ctx.lineTo(mx - gw / 2 + gw * i / 3, hy + gh / 2);
              ctx.moveTo(mx - gw / 2, hy - gh / 2 + gh * i / 3);
              ctx.lineTo(mx + gw / 2, hy - gh / 2 + gh * i / 3);
            }
            if (mid === "barndoor") {
              ctx.moveTo(mx - gw / 2, hy - gh / 2); ctx.lineTo(mx - gw / 2 - gw * 0.24, hy - gh * 0.75);
              ctx.moveTo(mx - gw / 2, hy + gh / 2); ctx.lineTo(mx - gw / 2 - gw * 0.24, hy + gh * 0.75);
              ctx.moveTo(mx + gw / 2, hy - gh / 2); ctx.lineTo(mx + gw / 2 + gw * 0.24, hy - gh * 0.75);
              ctx.moveTo(mx + gw / 2, hy + gh / 2); ctx.lineTo(mx + gw / 2 + gw * 0.24, hy + gh * 0.75);
            }
            ctx.stroke();
          } else if (mid.startsWith("dome") || mid === "beauty" || mid === "refl60" || mid === "light-dome-60" || mid === "light-dome-90" || mid === "light-dome-mini-se" || mid.startsWith("lantern") || mid.startsWith("octa-dome") || mid.startsWith("spotlight") || mid.startsWith("fresnel") || mid.startsWith("mini-fresnel") || mid.startsWith("reflector") || mid.startsWith("mini-reflector")) {
            /* Dôme / Light Dome / beauty / réflecteur / lanterne / octa / optique : disque, capsule ou octogone */
            const dr = ms * (mid.startsWith("lantern") ? 0.55 : 0.5);
            ctx.fillStyle = el.on ? "#3a414c" : "#2b303a";
            if (mid.startsWith("lantern")) {
              rr(ctx, mx - dr * 0.7, hy - dr, dr * 1.4, dr * 2, dr * 0.6);
              ctx.fill();
              ctx.strokeStyle = "#6a7383"; ctx.stroke();
            } else if (mid.startsWith("octa-dome") || mid === "light-dome-mini-se") {
              /* Octa Dome / Mini SE (it11→it12) : octogonal 8 côtés */
              ctx.beginPath();
              for (let i = 0; i < 8; i++) {
                const a = Math.PI / 8 + i * Math.PI / 4;
                const px2 = mx + Math.cos(a) * dr * 1.15, py2 = hy + Math.sin(a) * dr * 1.15;
                i ? ctx.lineTo(px2, py2) : ctx.moveTo(px2, py2);
              }
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = "#6a7383"; ctx.stroke();
              if (el.on) {
                ctx.fillStyle = Light.cssRGB(col, 0.4);
                ctx.beginPath(); ctx.arc(mx, hy, dr * 0.6, 0, Math.PI * 2); ctx.fill();
              }
            } else {
              ctx.beginPath(); ctx.arc(mx, hy, dr, 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = "#6a7383"; ctx.stroke();
              if (mid.startsWith("spotlight") || mid.startsWith("fresnel") || mid.startsWith("mini-fresnel") || mid.startsWith("reflector") || mid.startsWith("mini-reflector")) {
                /* Optique (it12) : anneau de lentille */
                ctx.beginPath(); ctx.arc(mx, hy, dr * 0.62, 0, Math.PI * 2); ctx.stroke();
              }
              if (el.on) {
                ctx.fillStyle = Light.cssRGB(col, 0.4);
                ctx.beginPath(); ctx.arc(mx, hy, dr * 0.6, 0, Math.PI * 2); ctx.fill();
              }
            }
          } else if (mid === "umbrella" || mid === "umbrella-w") {
            /* Parapluie : éventail orienté vers le sujet */
            const ur = ms * 0.62;
            ctx.fillStyle = el.on ? "#3a414c" : "#2b303a";
            ctx.beginPath();
            ctx.moveTo(mx, hy);
            ctx.arc(mx, hy, ur, dir > 0 ? -1.05 : Math.PI - 1.05, dir > 0 ? 1.05 : Math.PI + 1.05);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = "#6a7383"; ctx.stroke();
            ctx.beginPath(); ctx.moveTo(mx - dir * ur * 0.4, hy); ctx.lineTo(mx, hy); ctx.stroke();
          } else if (mid === "snoot") {
            /* Snoot : entonnoir */
            ctx.fillStyle = "#22252c";
            ctx.beginPath();
            ctx.moveTo(mx - dir * ms * 0.3, hy - ms * 0.18);
            ctx.lineTo(mx + dir * ms * 0.3, hy - ms * 0.42);
            ctx.lineTo(mx + dir * ms * 0.3, hy + ms * 0.42);
            ctx.lineTo(mx - dir * ms * 0.3, hy + ms * 0.18);
            ctx.closePath();
            ctx.fill();
            ctx.strokeStyle = "#565e6d"; ctx.stroke();
          }
        }
        labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5),
          txt: el.name + (el.on && c ? "  " + Math.round(c.pct) + " %" : "") + "  ·  " + mDist(Math.hypot(el.x - subj.x, el.y - subj.y)) });
        return;
      }

      if (el.kind === "camera") {
        const chY = p.py - (el.camHeight || 1.4) * scaleY;
        /* Trépied + colonne (it10) */
        ctx.strokeStyle = "#4a515e";
        ctx.lineWidth = 1.3;
        const legW = 0.18 * scaleX;
        ctx.beginPath();
        ctx.moveTo(p.sx, chY + 0.08 * scaleY); ctx.lineTo(p.sx - legW, p.py);
        ctx.moveTo(p.sx, chY + 0.08 * scaleY); ctx.lineTo(p.sx + legW, p.py);
        ctx.moveTo(p.sx, chY + 0.08 * scaleY); ctx.lineTo(p.sx + legW * 0.25, p.py - legW * 0.6);
        ctx.stroke();
        const bw = 0.26 * scaleX, bh = 0.17 * scaleY;
        /* Corps + molette (it10) */
        ctx.fillStyle = "#23262d";
        ctx.strokeStyle = "#58b7d6";
        ctx.lineWidth = 1.2;
        rr(ctx, p.sx - bw / 2, chY - bh / 2, bw, bh, 3);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#3d434e";
        rr(ctx, p.sx - bw * 0.30, chY - bh / 2 - 2.5, bw * 0.34, 3, 1);
        ctx.fill();
        /* Objectif : barillet vers le sujet + anneau avant (it10) */
        const ld = cx >= p.sx ? 1 : -1;
        const lrw = Math.max(5, 0.09 * scaleX), lrh = Math.max(4, 0.075 * scaleY);
        ctx.fillStyle = "#1b1e24";
        rr(ctx, p.sx + (ld > 0 ? bw / 2 - 1 : -bw / 2 + 1 - lrw), chY - lrh / 2, lrw, lrh, 2);
        ctx.fill();
        ctx.strokeStyle = "#58b7d6"; ctx.lineWidth = 1.1; ctx.stroke();
        ctx.fillStyle = "#0e1013";
        ctx.beginPath();
        ctx.arc(p.sx + ld * (bw / 2 + lrw - 1), chY, Math.max(2.2, lrh * 0.34), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#58b7d6"; ctx.lineWidth = 1; ctx.stroke();
        /* Matrice (matte box) si grand angle (it10) */
        if (el.lens <= 28) {
          ctx.fillStyle = "#191b20";
          rr(ctx, p.sx + ld * (bw / 2 + lrw) - (ld > 0 ? 0 : 5), chY - lrh * 0.85, 5, lrh * 1.7, 1);
          ctx.fill();
          ctx.strokeStyle = "#3d434e"; ctx.stroke();
        }
        /* Témoin enregistrement */
        ctx.fillStyle = "#e06555";
        ctx.beginPath(); ctx.arc(p.sx - ld * bw * 0.32, chY - bh * 0.26, 1.8, 0, Math.PI * 2); ctx.fill();
        labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5),
          txt: (el.label || el.name) + (el.nd > 0 ? "  ND" : "") + "  ·  " + mDist(Math.hypot(el.x - subj.x, el.y - subj.y)) });
        return;
      }

      if (el.kind === "gear") {
        const shape = DATA.GEAR_SHAPE[el.defId];
        const gd3 = DATA.gearById[el.defId];
        const d = Math.hypot(el.x - subj.x, el.y - subj.y);
        if (gd3 && gd3.bounce) {
          const surf = { argent: "#c6ccd6", blanc: "#e6e6e2", or: "#d2a94f", noir: "#2a2d33", diffusion: "#dfe3e8" }[el.surface] || "#c6ccd6";
          const c = pctById[el.id];
          const glow3 = (gx, gy, gr) => {
            if (c && c.pct > 0.5) {
              const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
              g.addColorStop(0, Light.cssRGB(c.color, clamp(c.pct / 40, 0.08, 0.4)));
              g.addColorStop(1, Light.cssRGB(c.color, 0));
              ctx.fillStyle = g;
              ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill();
            }
          };
          if (gd3.ph) {
            /* Panneau debout : tranche fine sur pieds — hauteur réglable
               au visualisateur (item 15), défaut produit gd3.ph */
            const pw3 = Math.max(4, el.w * 0.42 * scaleX);
            const ph3 = (el.height || gd3.ph) * scaleY;
            ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(p.sx - pw3 * 0.45, p.py); ctx.lineTo(p.sx, p.py - ph3 * 0.10);
            ctx.moveTo(p.sx + pw3 * 0.45, p.py); ctx.lineTo(p.sx, p.py - ph3 * 0.10);
            ctx.stroke();
            ctx.fillStyle = surf;
            rr(ctx, p.sx - pw3 / 2, p.py - ph3, pw3, ph3, 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; ctx.stroke();
            glow3(p.sx, p.py - ph3 * 0.5, ph3 * 0.75);
          } else {
            const rM = (el.w || 1.1) / 2;
            /* Item 15 (2026-12-20) : le centre du disque est à el.height
               (réglable à l'inspecteur) — au lieu du fixe 0,45 + rayon */
            const cyR = p.py - (el.height || (0.45 + rM)) * scaleY;
            const rx = Math.max(3, rM * 0.36 * scaleX), ry = rM * scaleY;
            /* Pied 3 jambes + spigot (nuit 2026-12-20) — tu quand le
               disque est monté sur un pied de la scène (celui-ci dessine
               sa colonne) ; item 15 */
            if (!el.standId) {
              ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.3;
              ctx.beginPath();
              ctx.moveTo(p.sx, p.py - 0.06 * scaleY); ctx.lineTo(p.sx, cyR + ry * 0.5);
              ctx.moveTo(p.sx, p.py - 0.06 * scaleY); ctx.lineTo(p.sx - 0.17 * scaleX, p.py);
              ctx.moveTo(p.sx, p.py - 0.06 * scaleY); ctx.lineTo(p.sx + 0.17 * scaleX, p.py);
              ctx.moveTo(p.sx, p.py - 0.06 * scaleY); ctx.lineTo(p.sx + 0.05 * scaleX, p.py - 0.03 * scaleY);
              ctx.stroke();
            }
            ctx.fillStyle = surf;
            ctx.beginPath(); ctx.ellipse(p.sx, cyR, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; ctx.stroke();
            /* Rim intérieur : le disque a une épaisseur */
            ctx.strokeStyle = "rgba(0,0,0,0.28)";
            ctx.beginPath(); ctx.ellipse(p.sx, cyR, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2); ctx.stroke();
            glow3(p.sx, cyR, ry * 1.8);
          }
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (gd3 && gd3.block === 1) {
          /* Tissu (nuit 2026-12-20 — l'ancienne branche « flag » était
             morte : shape GEAR = rect) : drapeau, floppy, soie/scrims,
             cadre diffusion. Hauteur el.height (R2 : row Hauteur de
             l'inspecteur, défaut ph catalogue 1,5 à 2,6 m), pied
             3 jambes, tête grip, trame visible sur les soies. */
          const gh3 = el.height || ((Light.GEAR_H && Light.GEAR_H[el.defId]) || 1.8);
          /* Chantier G : foreshortment du block vu de côté */
          const f8g = Math.max(0.25, Math.abs(Math.cos((el.rot || 0) - rot)));
          const pw = (el.w || 1.2) * scaleX * f8g;
          const top = p.py - gh3 * scaleY, bot = p.py - gh3 * 0.42 * scaleY;
          const isSoie = gd3.transmit !== undefined;
          ctx.strokeStyle = "#4a515e"; ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(p.sx, p.py - 0.05 * scaleY); ctx.lineTo(p.sx - 0.16 * scaleX, p.py);
          ctx.moveTo(p.sx, p.py - 0.05 * scaleY); ctx.lineTo(p.sx + 0.16 * scaleX, p.py);
          ctx.moveTo(p.sx, p.py - 0.05 * scaleY); ctx.lineTo(p.sx + 0.05 * scaleX, p.py - 0.03 * scaleY);
          ctx.moveTo(p.sx, p.py - 0.04 * scaleY); ctx.lineTo(p.sx, bot + 3);
          ctx.stroke();
          /* Tête grip (molette) */
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx, bot + 3, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
          /* Toile + cadre — cutter bash (R11) : quad incliné depuis la
             tête grip (cutTilt), sinon rectangle vertical */
          ctx.fillStyle = isSoie ? "rgba(226,230,236,0.42)" : "#191b20";
          ctx.strokeStyle = isSoie ? "#8b93a1" : "#3d434e"; ctx.lineWidth = 1.3;
          if (gd3.cutTilt) {
            const sh = (bot - top) * 0.42;
            ctx.beginPath();
            ctx.moveTo(p.sx - pw / 2, top);
            ctx.lineTo(p.sx + pw / 2, top);
            ctx.lineTo(p.sx + pw / 2 + sh, bot + 2);
            ctx.lineTo(p.sx - pw / 2 + sh, bot + 2);
            ctx.closePath();
            ctx.fill(); ctx.stroke();
            /* Clip bash sur la tête grip */
            ctx.fillStyle = "#6a7383";
            ctx.fillRect(p.sx - 2.5, bot, 5, 4);
          } else {
            rr(ctx, p.sx - pw / 2, top, pw, bot - top, 2);
            ctx.fill(); ctx.stroke();
          }
          if (isSoie) {
            /* Trame : deux reflets horizontaux */
            ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.sx - pw / 2 + 2, top + (bot - top) * 0.34); ctx.lineTo(p.sx + pw / 2 - 2, top + (bot - top) * 0.34);
            ctx.moveTo(p.sx - pw / 2 + 2, top + (bot - top) * 0.67); ctx.lineTo(p.sx + pw / 2 - 2, top + (bot - top) * 0.67);
            ctx.stroke();
          } else {
            ctx.strokeStyle = "rgba(255,255,255,0.10)"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.sx - pw / 2 + 2, top + 1); ctx.lineTo(p.sx + pw / 2 - 2, top + 1); ctx.stroke();
          }
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (gd3 && gd3.emit) {
          /* Pratique visible (§5.3) : pied fin, corps lumineux à sa
             hauteur d'émission, lueur chaude — éteint = corps gris */
          const on3 = el.emitOn !== false;
          const col3 = Light.hexRGB(gd3.emit.color || "#ffd9a8");
          const eH3 = (gd3.emit.h || 1.2) * scaleY;
          const topY3 = p.py - eH3;
          ctx.strokeStyle = "#4a515e"; ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(p.sx, p.py - 0.04 * scaleY); ctx.lineTo(p.sx - 0.13 * scaleX, p.py);
          ctx.moveTo(p.sx, p.py - 0.04 * scaleY); ctx.lineTo(p.sx + 0.13 * scaleX, p.py);
          ctx.moveTo(p.sx, p.py - 0.04 * scaleY); ctx.lineTo(p.sx, topY3 + 4);
          ctx.stroke();
          if (on3) {
            const gr3 = Math.max(12, 0.8 * scaleY);
            const g3 = ctx.createRadialGradient(p.sx, topY3, 0, p.sx, topY3, gr3);
            g3.addColorStop(0, ca(col3, 0.40));
            g3.addColorStop(0.5, ca(col3, 0.14));
            g3.addColorStop(1, ca(col3, 0));
            ctx.fillStyle = g3;
            ctx.beginPath(); ctx.arc(p.sx, topY3, gr3, 0, Math.PI * 2); ctx.fill();
          }
          const bwP = Math.max(5, (gd3.w || 0.3) * 0.5 * scaleX);
          ctx.fillStyle = on3 ? ca(col3, 0.95) : "#4a4f58";
          rr(ctx, p.sx - bwP / 2, topY3 - 3, bwP, 6, 3);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1; ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "boom") {
          /* Micro-panicaut (nuit 2026-12-20) : base 3 jambes, colonne 2
             étages + molette, contrepoids à disques, perche, pince, micro */
          const H4 = (el.height || 1.3) * scaleY;
          const armY = p.py - H4;
          const armL = (el.arm || 0.95) * scaleX;
          const dir = cx >= p.sx ? 1 : -1;
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(p.sx, p.py - 0.04 * scaleY); ctx.lineTo(p.sx - 0.15 * scaleX, p.py);
          ctx.moveTo(p.sx, p.py - 0.04 * scaleY); ctx.lineTo(p.sx + 0.15 * scaleX, p.py);
          ctx.moveTo(p.sx, p.py - 0.04 * scaleY); ctx.lineTo(p.sx + 0.05 * scaleX, p.py - 0.03 * scaleY);
          ctx.stroke();
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(p.sx, p.py - 0.03 * scaleY); ctx.lineTo(p.sx, armY + H4 * 0.42); ctx.stroke();
          ctx.lineWidth = 1.7;
          ctx.beginPath(); ctx.moveTo(p.sx, armY + H4 * 0.42); ctx.lineTo(p.sx, armY); ctx.stroke();
          /* Molette de friction */
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx + 2.6, armY + H4 * 0.44, 2, 0, Math.PI * 2); ctx.fill();
          /* Bras arrière + 2 disques de contrepoids */
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.sx - dir * armL * 0.24, armY); ctx.lineTo(p.sx, armY);
          ctx.stroke();
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx - dir * armL * 0.24, armY, 3.6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx - dir * armL * 0.17, armY, 2.7, 0, Math.PI * 2); ctx.fill();
          /* Perche avant + pince + micro */
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(p.sx, armY); ctx.lineTo(p.sx + dir * armL, armY - 3); ctx.stroke();
          ctx.fillStyle = "#23262d";
          rr(ctx, p.sx + dir * armL - (dir > 0 ? 1 : 9), armY - 6.5, 10, 6, 3);
          ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "micstand") {
          /* Pied de micro (nuit 2026-12-20) : socle rond en perspective,
             colonne, collier de serrage, pince + micro (grille + corps) */
          const H5 = (el.height || 1.45) * scaleY;
          const topY = p.py - H5;
          ctx.fillStyle = "#23262d";
          ctx.beginPath(); ctx.ellipse(p.sx, p.py, 0.16 * scaleX, 0.05 * scaleX, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#4a515e"; ctx.lineWidth = 1; ctx.stroke();
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(p.sx, p.py - 0.02 * scaleY); ctx.lineTo(p.sx, topY + 7); ctx.stroke();
          /* Collier (molette) */
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx + 2.2, p.py - H5 * 0.55, 1.8, 0, Math.PI * 2); ctx.fill();
          /* Pince + micro incliné */
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(p.sx, topY + 7); ctx.lineTo(p.sx + 4, topY + 2); ctx.stroke();
          ctx.save();
          ctx.translate(p.sx + 4, topY + 2); ctx.rotate(-0.5);
          ctx.fillStyle = "#23262d";
          rr(ctx, -7, -2.6, 11, 5.2, 2.6);
          ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
          /* Grille (côté libre) */
          ctx.fillStyle = "#4a515e";
          ctx.beginPath(); ctx.arc(4.4, 0, 2.6, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "tripod") {
          /* Trépied (nuit 2026-12-20) — deux variantes qui se lisent :
             trépied : tige montante, entretoises, tête + poignée de pan ;
             magic leg : jambes courtes écartées, bol + plaque, sans tige. */
          const ml = el.defId === "magic-leg";
          const H6 = (ml ? Math.min(el.height || 1.5, 1.0) : (el.height || 1.5)) * scaleY;
          const topY = p.py - H6;
          const apY = topY + H6 * (ml ? 0.30 : 0.42);   /* convergence des jambes */
          const spread = (ml ? 0.24 : 0.19) * scaleX;
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.4;
          for (const [lgx, lgy] of [[-spread, 0], [spread, 0], [spread * 0.3, -spread * 0.4]]) {
            const fx = p.sx + lgx, fy = p.py + lgy;
            const kx = p.sx + lgx * 0.55, ky = apY + (fy - apY) * 0.5;
            ctx.beginPath();
            ctx.moveTo(p.sx, apY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy);
            ctx.stroke();
            /* Verrou au genou + embout de pied */
            ctx.fillStyle = "#3d434e";
            ctx.beginPath(); ctx.arc(kx, ky, 1.4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#23262d";
            ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, Math.PI * 2); ctx.fill();
            /* Entretoise : mi-colonne → mi-cuisse (trépied seulement) */
            if (!ml) {
              ctx.strokeStyle = "#454c58"; ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(p.sx, p.py - H6 * 0.16);
              ctx.lineTo(p.sx + lgx * 0.32, apY + (fy - apY) * 0.40);
              ctx.stroke();
              ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.4;
            }
          }
          /* Colonne */
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(p.sx, apY); ctx.lineTo(p.sx, topY + 4); ctx.stroke();
          if (!ml) {
            /* Molette de tige montante */
            ctx.fillStyle = "#3d434e";
            ctx.beginPath(); ctx.arc(p.sx + 2.4, p.py - H6 * 0.30, 1.8, 0, Math.PI * 2); ctx.fill();
          }
          /* Tête : bol + (poignée de pan | plaque à molette) */
          ctx.fillStyle = "#2b303a";
          rr(ctx, p.sx - 3.5, topY - 1, 7, 4.5, 1.5);
          ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
          if (ml) {
            ctx.fillStyle = "#3d434e";
            ctx.beginPath(); ctx.arc(p.sx, topY - 2.4, 2.1, 0, Math.PI * 2); ctx.fill();
          } else {
            /* Poignée de pan inclinée + poignée grip */
            ctx.strokeStyle = "#454c58"; ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(p.sx + 2, topY + 1.5);
            ctx.lineTo(p.sx + 0.16 * scaleX, topY + H6 * 0.16 + 6);
            ctx.stroke();
            ctx.fillStyle = "#23262d";
            ctx.beginPath(); ctx.arc(p.sx + 0.16 * scaleX, topY + H6 * 0.16 + 6, 1.7, 0, Math.PI * 2); ctx.fill();
          }
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "cstand") {
          /* C-stand / combo (it10, redessiné nuit 2026-12-20) : jambes à
             verrous, colonne 2 étages (récepteur + fût), tête grip à
             molettes, bras + disques contrepoids, plaque baby — le combo
             est plus haut et son contrepoids doublé */
          const combo = el.defId === "combo-stand";
          const H7 = (el.height || (combo ? 2.6 : 2.1)) * scaleY;
          const topY = p.py - H7;
          const dir3 = cx >= p.sx ? 1 : -1;
          const apY7 = p.py - 0.10 * scaleY;
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.5;
          for (const [lgx, lgy] of [[-0.21 * scaleX, 0], [0.21 * scaleX, 0], [dir3 * 0.16 * scaleX, -0.05 * scaleY]]) {
            const fx = p.sx + lgx, fy = apY7 + lgy;
            const kx = p.sx + lgx * 0.55, ky = apY7 + (fy - apY7) * 0.5;
            ctx.beginPath();
            ctx.moveTo(p.sx, apY7); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy);
            ctx.stroke();
            ctx.fillStyle = "#3d434e";
            ctx.beginPath(); ctx.arc(kx, ky, 1.4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#23262d";
            ctx.beginPath(); ctx.arc(fx, fy, 1.6, 0, Math.PI * 2); ctx.fill();
          }
          /* Colonne : récepteur (épais) puis fût */
          ctx.strokeStyle = "#565e6d";
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(p.sx, apY7); ctx.lineTo(p.sx, p.py - H7 * 0.45); ctx.stroke();
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(p.sx, p.py - H7 * 0.45); ctx.lineTo(p.sx, topY + 5); ctx.stroke();
          /* Tête grip : rotule + 2 molettes */
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx, topY + 5, 2.8, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
          ctx.strokeStyle = "#454c58"; ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.sx, topY + 5); ctx.lineTo(p.sx - dir3 * 0.09 * scaleX, topY + 5 + H7 * 0.07);
          ctx.moveTo(p.sx, topY + 5); ctx.lineTo(p.sx - dir3 * 0.05 * scaleX, topY + 5 - H7 * 0.05);
          ctx.stroke();
          /* Bras : arrière (contrepoids) + avant (plaque baby) */
          const armL3 = (combo ? 0.72 : 0.55) * scaleX;
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.sx - dir3 * armL3 * 0.30, topY + 0.05 * scaleY); ctx.lineTo(p.sx, topY + 0.05 * scaleY);
          ctx.moveTo(p.sx, topY + 0.05 * scaleY); ctx.lineTo(p.sx + dir3 * armL3, topY);
          ctx.stroke();
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx - dir3 * armL3 * 0.30, topY + 0.05 * scaleY, combo ? 4 : 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
          if (combo) {
            ctx.fillStyle = "#3d434e";
            ctx.beginPath(); ctx.arc(p.sx - dir3 * armL3 * 0.22, topY + 0.05 * scaleY, 3, 0, Math.PI * 2); ctx.fill();
          }
          ctx.fillStyle = "#23262d";
          rr(ctx, p.sx + dir3 * armL3 - 3, topY - 2.5, 6, 4, 1.5);
          ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "outlet") {
          /* Prise murale (redo Blushtools) : petite plaque claire au ras du sol */
          const bwO = Math.max(6, (el.w || 0.16) * scaleX);
          const bhO = Math.max(3, 0.10 * scaleY);
          ctx.fillStyle = "#dfe3e8";
          rr(ctx, p.sx - bwO / 2, p.py - bhO, bwO, bhO, 1.5);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = "#23262d";
          ctx.beginPath(); ctx.arc(p.sx - bwO * 0.2, p.py - bhO * 0.5, 1.1, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(p.sx + bwO * 0.2, p.py - bhO * 0.5, 1.1, 0, Math.PI * 2); ctx.fill();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "truss") {
          /* Truss overhead (redo Blushtools P4a) : treillis à hauteur —
             2 cordes + zigzag, montants aux extrémités */
          const HT8 = (el.height || 3.6) * scaleY;
          const wT8 = el.w * scaleX, dT8 = Math.max(4, el.d * 0.35 * scaleY);
          const yT8 = p.py - HT8;
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.sx - wT8 / 2, yT8); ctx.lineTo(p.sx + wT8 / 2, yT8);
          ctx.moveTo(p.sx - wT8 / 2, yT8 + dT8); ctx.lineTo(p.sx + wT8 / 2, yT8 + dT8);
          ctx.stroke();
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1;
          ctx.beginPath();
          const nT8 = Math.max(3, Math.round(el.w / 0.5));
          for (let i = 0; i < nT8; i++) {
            const x0 = p.sx - wT8 / 2 + (wT8 * i) / nT8, x1 = p.sx - wT8 / 2 + (wT8 * (i + 1)) / nT8;
            ctx.moveTo(x0, i % 2 ? yT8 : yT8 + dT8);
            ctx.lineTo(x1, i % 2 ? yT8 + dT8 : yT8);
          }
          ctx.stroke();
          ctx.strokeStyle = "#454c58"; ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(p.sx - wT8 / 2, yT8 + dT8); ctx.lineTo(p.sx - wT8 / 2, p.py);
          ctx.moveTo(p.sx + wT8 / 2, yT8 + dT8); ctx.lineTo(p.sx + wT8 / 2, p.py);
          ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "goalpost") {
          /* Goalpost : 2 pieds + perche horizontale à hauteur */
          const HG8 = (el.height || 3.0) * scaleY;
          const wG8 = el.w * scaleX;
          const yG8 = p.py - HG8;
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.sx - wG8 / 2, p.py); ctx.lineTo(p.sx - wG8 / 2, yG8);
          ctx.moveTo(p.sx + wG8 / 2, p.py); ctx.lineTo(p.sx + wG8 / 2, yG8);
          ctx.moveTo(p.sx - wG8 / 2 - 4, p.py); ctx.lineTo(p.sx - wG8 / 2 + 4, p.py);
          ctx.moveTo(p.sx + wG8 / 2 - 4, p.py); ctx.lineTo(p.sx + wG8 / 2 + 4, p.py);
          ctx.stroke();
          ctx.strokeStyle = "#8b93a1"; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(p.sx - wG8 / 2 - 3, yG8); ctx.lineTo(p.sx + wG8 / 2 + 3, yG8); ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "track") {
          /* Voie dolly à plat : 2 rails + traverses */
          const wR8 = el.w * scaleX;
          const gapR8 = Math.max(3, el.d * 0.5 * scaleX);
          ctx.strokeStyle = "#8b93a1"; ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(p.sx - wR8 / 2, p.py - gapR8 / 2); ctx.lineTo(p.sx + wR8 / 2, p.py - gapR8 / 2);
          ctx.moveTo(p.sx - wR8 / 2, p.py + gapR8 / 2); ctx.lineTo(p.sx + wR8 / 2, p.py + gapR8 / 2);
          ctx.stroke();
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1;
          ctx.beginPath();
          const nR8 = Math.max(3, Math.round(el.w / 0.4));
          for (let i = 0; i <= nR8; i++) {
            const xR8 = p.sx - wR8 / 2 + (wR8 * i) / nR8;
            ctx.moveTo(xR8, p.py - gapR8 / 2); ctx.lineTo(xR8, p.py + gapR8 / 2);
          }
          ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "jib") {
          /* Jib : base trépied, colonne, pivot, bras + contrepoids, tête */
          const HJ8 = (el.height || 1.8) * scaleY;
          const yJ8 = p.py - HJ8;
          const dirJ8 = cx >= p.sx ? 1 : -1;
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(p.sx, p.py - HJ8 * 0.55); ctx.lineTo(p.sx - 0.14 * scaleX, p.py);
          ctx.moveTo(p.sx, p.py - HJ8 * 0.55); ctx.lineTo(p.sx + 0.14 * scaleX, p.py);
          ctx.moveTo(p.sx, p.py - HJ8 * 0.55); ctx.lineTo(p.sx, p.py - 0.02 * scaleY);
          ctx.stroke();
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(p.sx, p.py - HJ8 * 0.5); ctx.lineTo(p.sx, yJ8); ctx.stroke();
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx, yJ8, 2.6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.sx - dirJ8 * el.w * 0.28 * scaleX, yJ8 + 3); ctx.lineTo(p.sx, yJ8);
          ctx.moveTo(p.sx, yJ8); ctx.lineTo(p.sx + dirJ8 * el.w * 0.62 * scaleX, yJ8 - 3);
          ctx.stroke();
          ctx.fillStyle = "#3d434e";
          ctx.beginPath(); ctx.arc(p.sx - dirJ8 * el.w * 0.28 * scaleX, yJ8 + 3, 3.6, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = "#23262d";
          rr(ctx, p.sx + dirJ8 * el.w * 0.62 * scaleX - (dirJ8 > 0 ? 2 : 8), yJ8 - 6, 10, 6, 2);
          ctx.fill();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "slider") {
          /* Slider : rail sur 2 pieds + carrosse */
          const HS8 = (el.height || 0.35) * scaleY;
          const wS8 = el.w * scaleX;
          const yS8 = p.py - HS8;
          ctx.strokeStyle = "#565e6d"; ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(p.sx - wS8 * 0.36, yS8); ctx.lineTo(p.sx - wS8 * 0.42, p.py);
          ctx.moveTo(p.sx - wS8 * 0.36, yS8); ctx.lineTo(p.sx - wS8 * 0.30, p.py);
          ctx.moveTo(p.sx + wS8 * 0.36, yS8); ctx.lineTo(p.sx + wS8 * 0.42, p.py);
          ctx.moveTo(p.sx + wS8 * 0.36, yS8); ctx.lineTo(p.sx + wS8 * 0.30, p.py);
          ctx.stroke();
          ctx.strokeStyle = "#8b93a1"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(p.sx - wS8 / 2, yS8); ctx.lineTo(p.sx + wS8 / 2, yS8); ctx.stroke();
          ctx.fillStyle = "#23262d";
          rr(ctx, p.sx - wS8 * 0.12, yS8 - 3.5, wS8 * 0.24, 3.5, 1.5);
          ctx.fill();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "note") {
          /* Note fléchée : fanion sur tige (le label porte le texte) */
          const HN8 = 0.5 * scaleY;
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(p.sx, p.py); ctx.lineTo(p.sx, p.py - HN8); ctx.stroke();
          ctx.fillStyle = "rgba(240,168,60,0.85)";
          rr(ctx, p.sx, p.py - HN8, 13, 8, 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1; ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: (el.noteTxt || el.name) + "  ·  " + mDist(d) });
        } else if (shape === "generator") {
          /* Groupe électrogène : coffret + capot + échappement + roue */
          const HP8 = (el.height || 1.1) * scaleY;
          const wP8 = el.w * scaleX;
          ctx.fillStyle = "#4a515e";
          rr(ctx, p.sx - wP8 / 2, p.py - HP8, wP8, HP8, 2.5);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.1; ctx.stroke();
          ctx.fillStyle = "#3d434e";
          rr(ctx, p.sx - wP8 / 2 + 2, p.py - HP8 + 2, wP8 * 0.4, HP8 - 4, 2);
          ctx.fill();
          ctx.strokeStyle = "#23262d"; ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p.sx - wP8 * 0.32, p.py - HP8); ctx.lineTo(p.sx - wP8 * 0.32, p.py - HP8 - 5);
          ctx.stroke();
          ctx.fillStyle = "#2b303a";
          ctx.beginPath(); ctx.arc(p.sx + wP8 * 0.32, p.py - 2.5, 2.5, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1; ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else if (shape === "distro") {
          /* Lunchbox : coffret au sol + rangée de sorties + poignée */
          const HD8 = (el.height || 0.45) * scaleY;
          const wD8 = el.w * scaleX;
          ctx.fillStyle = "#3d434e";
          rr(ctx, p.sx - wD8 / 2, p.py - HD8, wD8, HD8, 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; ctx.stroke();
          ctx.fillStyle = "#dfe3e8";
          const nD8 = (DATA.gearById[el.defId] || {}).cap === 125 ? 6 : 4;
          for (let i = 0; i < nD8; i++) {
            const xD8 = p.sx - wD8 / 2 + wD8 * (i + 0.5) / nD8;
            ctx.beginPath(); ctx.arc(xD8, p.py - HD8 * 0.5, Math.min(1.6, HD8 * 0.18), 0, Math.PI * 2); ctx.fill();
          }
          ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(p.sx - wD8 * 0.15, p.py - HD8); ctx.lineTo(p.sx + wD8 * 0.15, p.py - HD8);
          ctx.stroke();
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        } else {
          /* Objets bas (nuit 2026-12-20) : brique (bois + couture couvercle),
             sac de lest (bourré + sangle), table roulotte (plateau + pieds
             + roulettes) */
          const bw3 = (el.w || 0.5) * scaleX;
          if (el.defId === "cart") {
            const ghC = (Light.GEAR_H && Light.GEAR_H.cart) || 0.95;
            const topC = p.py - ghC * scaleY;
            ctx.strokeStyle = "#3f4a55"; ctx.lineWidth = 1.4;
            ctx.beginPath();
            for (const lx of [-0.42, 0.42]) {
              ctx.moveTo(p.sx + bw3 * lx, topC + 2);
              ctx.lineTo(p.sx + bw3 * lx * 1.05, p.py - 2);
            }
            ctx.stroke();
            ctx.fillStyle = "#23262d";
            for (const lx of [-0.42, 0.42]) {
              ctx.beginPath(); ctx.arc(p.sx + bw3 * lx * 1.05, p.py - 1.4, 1.8, 0, Math.PI * 2); ctx.fill();
            }
            ctx.fillStyle = el.color || "#3f4a55";
            rr(ctx, p.sx - bw3 / 2, topC, bw3, Math.max(3.5, 0.07 * scaleY), 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1; ctx.stroke();
          } else if (el.defId === "sandbag") {
            const bh3 = Math.max(4, 0.16 * scaleY);
            ctx.fillStyle = "#33363d";
            rr(ctx, p.sx - bw3 / 2, p.py - bh3, bw3, bh3, bh3 / 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1; ctx.stroke();
            /* Sangles de portage */
            ctx.strokeStyle = "#22252c"; ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(p.sx - bw3 * 0.18, p.py - bh3); ctx.lineTo(p.sx - bw3 * 0.18, p.py);
            ctx.moveTo(p.sx + bw3 * 0.18, p.py - bh3); ctx.lineTo(p.sx + bw3 * 0.18, p.py);
            ctx.stroke();
          } else if (shape === "reel" || /^reel-/.test(el.defId)) {
            /* Chantier G : câble au reel — disque posé à plat, moyeu,
               axe et poignée ; une partie de câble déroulé au sol */
            const rrR = Math.max(5, (el.w || 0.6) * scaleX * 0.5);
            const ryR = rrR * 0.34;
            ctx.fillStyle = "#2b2e35";
            ctx.beginPath();
            ctx.ellipse(p.sx, p.py - ryR * 0.6, rrR, ryR, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 1; ctx.stroke();
            /* flanc du disque (épaisseur) */
            ctx.fillStyle = "#33363d";
            rr(ctx, p.sx - rrR, p.py - ryR * 0.6, rrR * 2, ryR * 0.9, ryR * 0.4);
            ctx.fill();
            ctx.fillStyle = "#454c58";
            ctx.beginPath();
            ctx.ellipse(p.sx, p.py - ryR * 0.6, rrR * 0.30, ryR * 0.30, 0, 0, Math.PI * 2);
            ctx.fill();
            /* câble déroulé : boucle plate au sol */
            ctx.strokeStyle = "#191b20"; ctx.lineWidth = Math.max(1.4, ryR * 0.22);
            ctx.beginPath();
            ctx.ellipse(p.sx + rrR * 0.9, p.py + ryR * 0.35, rrR * 0.55, ryR * 0.30, 0.2, 0, Math.PI * 2);
            ctx.stroke();
          } else if (shape === "bank" || /^bank-/.test(el.defId)) {
            /* Chantier G : générateur/banque d'alim — boîte posée, facade
               de prises, LED verte allumée, anse */
            const wB = (el.w || 0.7) * scaleX;
            const hB = Math.max(6, (el.height || 0.5) * scaleY);
            ctx.fillStyle = "#3d434e";
            rr(ctx, p.sx - wB / 2, p.py - hB, wB, hB, 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; ctx.stroke();
            ctx.fillStyle = "#23262d";
            rr(ctx, p.sx - wB * 0.38, p.py - hB * 0.78, wB * 0.76, hB * 0.5, 1.5);
            ctx.fill();
            for (let i = 0; i < 3; i++) {
              ctx.fillStyle = "#454c58";
              ctx.beginPath();
              ctx.arc(p.sx - wB * 0.22 + i * wB * 0.22, p.py - hB * 0.53, Math.min(1.7, hB * 0.14), 0, Math.PI * 2);
              ctx.fill();
            }
            /* LED verte */
            ctx.fillStyle = "#5fd08a";
            ctx.beginPath();
            ctx.arc(p.sx + wB * 0.36, p.py - hB * 0.86, Math.min(1.8, hB * 0.13), 0, Math.PI * 2);
            ctx.fill();
            /* anse */
            ctx.strokeStyle = "#6a7383"; ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(p.sx - wB * 0.14, p.py - hB);
            ctx.lineTo(p.sx - wB * 0.10, p.py - hB - 3);
            ctx.lineTo(p.sx + wB * 0.10, p.py - hB - 3);
            ctx.lineTo(p.sx + wB * 0.14, p.py - hB);
            ctx.stroke();
          } else if (/^nappe/.test(el.defId)) {
            /* Chantier G : nappe de câbles — bande plate posée au sol,
               nervures transversales, deux passe-câbles aux extrémités */
            const wN = (el.w || 1.5) * scaleX;
            const hN = Math.max(3, 0.05 * scaleY);
            ctx.fillStyle = "#1d2026";
            rr(ctx, p.sx - wN / 2, p.py - hN, wN, hN, hN / 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1; ctx.stroke();
            ctx.strokeStyle = "rgba(255,255,255,0.10)"; ctx.lineWidth = 1;
            ctx.beginPath();
            const nN = Math.max(3, Math.round(wN / 14));
            for (let i = 1; i < nN; i++) {
              const xN = p.sx - wN / 2 + wN * i / nN;
              ctx.moveTo(xN, p.py - hN + 0.5);
              ctx.lineTo(xN, p.py - 0.5);
            }
            ctx.stroke();
          } else {
            /* Brique (apple box) */
            const bh3 = Math.max(5, 0.3 * scaleY);
            ctx.fillStyle = "#7a5f3e";
            rr(ctx, p.sx - bw3 / 2, p.py - bh3, bw3, bh3, 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 1; ctx.stroke();
            /* Couture du couvercle + arête haute */
            ctx.strokeStyle = "rgba(0,0,0,0.30)";
            ctx.beginPath();
            ctx.moveTo(p.sx - bw3 / 2 + 1.5, p.py - bh3 * 0.68); ctx.lineTo(p.sx + bw3 / 2 - 1.5, p.py - bh3 * 0.68);
            ctx.stroke();
            ctx.strokeStyle = "rgba(255,255,255,0.12)";
            ctx.beginPath();
            ctx.moveTo(p.sx - bw3 / 2 + 2, p.py - bh3 + 1); ctx.lineTo(p.sx + bw3 / 2 - 2, p.py - bh3 + 1);
            ctx.stroke();
          }
          labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5), txt: el.name + "  ·  " + mDist(d) });
        }
        return;
      }

      /* Chantier G (2026-12-25) : second sujet — R13d : même modèle de base
         unique (js/mannequin.js) que le buste de référence, SANS lunettes ni
         objets portés. Avant : sans branche, il tombait dans le mobilier
         ci-dessous — furnById sans sa defId → f = {} → boîte grise générique. */
      if (el.kind === "subject") {
        const s2 = el;
        /* R12 : mêmes planchers ambiants et même tête 1,15× que le buste de
           référence (cohérence 3 vues) ; option mannequin 2,5D (model). */
        const headH2 = Light.headHeightOf(s2);
        let headR2 = (s2.headR || 0.105) * 1.15 * scaleY;   /* R14 : réancré sur la tête mesh */
        const man2 = s2.model === "mannequin";
        const shW2 = (s2.shoulders || 0.46) / 2 * scaleX;
        const hc2 = s2.hairColor || "#2c2620";
        const st2 = s2.hair || "court";
        const assis2 = s2.pose === "assis" || s2.pose === "assisBrasBas";
        const seatF2 = assis2 && s2.seat ? DATA.furnById[s2.seat] : null;
        const seatH2 = assis2 ? ((seatF2 && seatF2.seatH) || 0.45) : 0;
        const seatY2 = p.py - seatH2 * scaleY;
        const bx = p.sx;                    /* axe du buste, ancré au sol projeté */
        const d2 = Math.hypot(s2.x - subj.x, s2.y - subj.y);
        if (assis2) {
          /* Siège simple : plateau ellipse + 3 pieds écartés */
          const stR2 = Math.max(shW2 * 0.75, ((seatF2 && seatF2.w) || 0.36) * scaleX * 0.5);
          ctx.fillStyle = shade(seatF2 ? (seatF2.color || "#6b5138") : "#6b5138", 0.42 + 0.58 * amb);
          ctx.beginPath();
          ctx.ellipse(bx, seatY2, stR2, Math.max(3, stR2 * 0.32), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(28,22,16,0.5)"; ctx.lineWidth = 1; ctx.stroke();
          ctx.strokeStyle = shade("#4a3826", 0.42 + 0.58 * amb);
          ctx.lineWidth = Math.max(1.6, headR2 * 0.10);
          ctx.beginPath();
          for (const a2 of [Math.PI * 0.5, Math.PI * 1.15, Math.PI * 1.85]) {
            ctx.moveTo(bx + Math.cos(a2) * stR2 * 0.5, seatY2 + 2);
            ctx.lineTo(bx + Math.cos(a2) * stR2 * 1.05, p.py);
          }
          ctx.stroke();
        }
        /* R13d : même modèle de base unique (js/mannequin.js) que le sujet
           de référence — mêmes ratios, mêmes traits, même posture. Cheveux :
           masse arrière avant, retombée poitrine après (long/mi-long). */
        const headY2 = p.py - headH2 * scaleY;
        /* R14 : vraie maille Meshy pour le second sujet ; fallback 2.5D */
        let anch2 = null;
        if (MeshMannequin.ready()) {
          anch2 = MeshMannequin.draw3d({
            ctx, cx: bx, floorY: p.py, scaleX, scaleY,
            ox: v3.ox || 0, oy: v3.oy || 0, k,
            el: s2, scene, info,
            dpr: window.devicePixelRatio || 1,
            W: cv.width, H: cv.height,
            amb, seatH: seatH2,
          });
        }
        const mesh2 = !!(anch2 && anch2.mesh);
        const hideHair2 = man2 && !mesh2;
        if (mesh2) headR2 = anch2.headR;
        let mg2 = null;
        if (!anch2) {
          mg2 = Mannequin.dims(s2, headH2, seatH2);
          if (!hideHair2 && st2 !== "court" && st2 !== "ras" && st2 !== "pixie") {
            const len2 = st2 === "long" ? headR2 * 2.6 : st2 === "mi-long" ? headR2 * 1.7 : headR2 * 1.2;
            ctx.fillStyle = shade(hc2, 0.30 + 0.48 * amb);
            rr(ctx, bx - headR2 * 1.15, headY2 - headR2 * 0.4, headR2 * 2.3,
              headR2 * 1.1 + len2 * 0.35, headR2 * 0.55);
            ctx.fill();
          }
          anch2 = Mannequin.draw3d(ctx, {
            cx: bx, floorY: p.py, scaleX, scaleY, g: mg2, amb, shadeFn: shade,
            man3: man2, skin: s2.skin, shirt: s2.shirt,
            pants: s2.bottomColor || "#3a3f4a",   /* R17 : couleur du bas */
          });
        }
        if (!hideHair2 && (st2 === "long" || st2 === "mi-long")) {
          const len2 = st2 === "long" ? headR2 * 2.6 : headR2 * 1.7;
          ctx.fillStyle = shade(hc2, 0.30 + 0.48 * amb);
          rr(ctx, bx - headR2 * 0.95, anch2.shY - headR2 * 0.15, headR2 * 1.9,
            len2 * 0.75, headR2 * 0.4);
          ctx.fill();
        }
        /* Calotte + pattes (court/ras/pixie) — mannequin 2.5D : tête lisse */
        if (!hideHair2) {
        ctx.fillStyle = shade(hc2, 0.4 + 0.6 * amb);
        ctx.beginPath();
        ctx.ellipse(bx, headY2 - headR2 * 0.32, headR2 * 0.92, headR2 * 0.75, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        if (st2 === "ras" || st2 === "pixie" || st2 === "court") {
          ctx.beginPath();
          ctx.ellipse(bx, headY2 - headR2 * 0.42, headR2 * 0.88, headR2 * 0.52, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          for (const ex of [-1, 1]) {
            rr(ctx, bx + ex * headR2 * 0.80 - headR2 * 0.07, headY2 - headR2 * 0.38,
              headR2 * 0.14, headR2 * 0.42, headR2 * 0.06);
            ctx.fill();
          }
        }
        } /* fin R12 : calotte + pattes second sujet (mannequin : tête lisse) */
        labels.push({ x: p.sx, y: Math.min(p.py + 12, h - 5),
          txt: (s2.name || "Sujet") + "  ·  " + mDist(d2) });
        return;
      }

      /* Mobilier : volumes lisibles par type (it10) — hauteurs réelles
         via Light.FURN_H (celles de l'occlusion), retombées au sol */
      const f = DATA.furnById[el.defId] || {};
      /* Chantier G : foreshortment — la largeur d'un meuble vu de côté
         (rotation propre vs regard du sujet) se contracte comme en vrai */
      const f8 = Math.max(0.25, Math.abs(Math.cos((el.rot || 0) - rot)));
      const fw3 = (el.w || f.w || 1) * scaleX * f8;
      const fh3 = (Light.FURN_H && Light.FURN_H[el.defId] !== undefined
        ? Light.FURN_H[el.defId] : (f.h || FURN_H3[f.cat] || 1.0)) * scaleY;
      if (el.defId === "rug") {
        ctx.fillStyle = "rgba(110,90,110,0.25)";
        ctx.beginPath();
        ctx.ellipse(p.sx, p.py, fw3 / 2, (el.d || 1.6) / 2 * scaleX * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      if (f.shape === "cyc") {
        ctx.fillStyle = "rgba(201,204,210," + (0.16 + 0.1 * amb) + ")";
        rr(ctx, p.sx - fw3 / 2, p.py - 2.6 * scaleY, fw3, 2.6 * scaleY, 3);
        ctx.fill();
        return;
      }
      const colF = shade(f.color || "#4d5560", 0.5 + 0.5 * amb);
      const colF2 = shade(f.color || "#4d5560", 0.34 + 0.42 * amb);
      const outF = () => { ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1; ctx.stroke(); };
      if (f.cat === "assise") {
        /* Dossier + coussin + pieds ; accoudoirs si canapé/fauteuil */
        ctx.fillStyle = colF2;
        rr(ctx, p.sx - fw3 / 2, p.py - fh3, fw3, fh3 * 0.56, 3);
        ctx.fill(); outF();
        ctx.fillStyle = colF;
        rr(ctx, p.sx - fw3 / 2, p.py - fh3 * 0.50, fw3, fh3 * 0.26, 3);
        ctx.fill(); outF();
        if (el.defId === "sofa2" || el.defId === "armchair") {
          for (const ax of [-1, 1]) {
            ctx.fillStyle = colF2;
            rr(ctx, p.sx + ax * fw3 * 0.445 - fw3 * 0.055, p.py - fh3 * 0.74, fw3 * 0.11, fh3 * 0.50, 2);
            ctx.fill(); outF();
          }
          if (el.defId === "sofa2") {
            ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.sx, p.py - fh3 * 0.50); ctx.lineTo(p.sx, p.py - fh3 * 0.24); ctx.stroke();
          }
        }
        ctx.strokeStyle = colF2; ctx.lineWidth = Math.max(1.6, fw3 * 0.03);
        ctx.beginPath();
        for (const lx of [-0.40, 0.40]) {
          ctx.moveTo(p.sx + fw3 * lx, p.py - fh3 * 0.24);
          ctx.lineTo(p.sx + fw3 * lx * 1.06, p.py);
        }
        ctx.stroke();
        return;
      }
      if (f.cat === "table") {
        if (f.shape === "circle") {
          /* Table ronde : plateau ellipse + pied central + patte */
          const topR = Math.max(3.5, fw3 * 0.085);
          ctx.fillStyle = colF2;
          ctx.beginPath(); ctx.ellipse(p.sx, p.py - topR, fw3 * 0.09, topR * 1.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = colF;
          ctx.beginPath(); ctx.ellipse(p.sx, p.py - topR * 2.2, fw3 * 0.22, topR * 0.8, 0, 0, Math.PI * 2); ctx.fill(); outF();
          ctx.beginPath(); ctx.ellipse(p.sx, p.py - fh3, fw3 / 2, topR, 0, 0, Math.PI * 2); ctx.fill(); outF();
        } else if (el.defId === "desk") {
          /* Bureau : plateau + 2 panneaux latéraux */
          ctx.fillStyle = colF2;
          for (const ax of [-1, 1]) {
            rr(ctx, p.sx + ax * fw3 * 0.42 - fw3 * 0.045, p.py - fh3 * 0.90, fw3 * 0.09, fh3 * 0.90, 2);
            ctx.fill(); outF();
          }
          ctx.fillStyle = colF;
          rr(ctx, p.sx - fw3 / 2, p.py - fh3, fw3, Math.max(4, fh3 * 0.10), 2);
          ctx.fill(); outF();
        } else if (el.defId === "podium") {
          /* Commodo : caisson + 2 tiroirs */
          ctx.fillStyle = colF;
          rr(ctx, p.sx - fw3 / 2, p.py - fh3, fw3, fh3 * 0.92, 2);
          ctx.fill(); outF();
          ctx.strokeStyle = "rgba(0,0,0,0.3)"; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.sx - fw3 / 2 + 2, p.py - fh3 * 0.62); ctx.lineTo(p.sx + fw3 / 2 - 2, p.py - fh3 * 0.62);
          ctx.moveTo(p.sx - fw3 / 2 + 2, p.py - fh3 * 0.32); ctx.lineTo(p.sx + fw3 / 2 - 2, p.py - fh3 * 0.32);
          ctx.stroke();
        } else {
          /* Table : plateau + 4 pieds */
          ctx.fillStyle = colF;
          rr(ctx, p.sx - fw3 / 2, p.py - fh3, fw3, Math.max(4, fh3 * 0.10), 2);
          ctx.fill(); outF();
          ctx.strokeStyle = colF2; ctx.lineWidth = Math.max(1.8, fw3 * 0.028);
          ctx.beginPath();
          for (const lx of [-0.42, 0.42]) {
            ctx.moveTo(p.sx + fw3 * lx, p.py - fh3 * 0.90);
            ctx.lineTo(p.sx + fw3 * lx * 1.05, p.py);
          }
          ctx.stroke();
        }
        return;
      }
      /* decor */
      if (el.defId === "bookshelf") {
        /* Bibliothèque : caisson + étagères */
        ctx.fillStyle = colF;
        rr(ctx, p.sx - fw3 / 2, p.py - fh3, fw3, fh3, 2);
        ctx.fill(); outF();
        ctx.strokeStyle = "rgba(0,0,0,0.32)"; ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 1; i <= 3; i++) {
          ctx.moveTo(p.sx - fw3 / 2 + 2, p.py - fh3 * i / 4);
          ctx.lineTo(p.sx + fw3 / 2 - 2, p.py - fh3 * i / 4);
        }
        ctx.stroke();
        return;
      }
      if (el.defId === "plant") {
        /* Plante : pot + feuillage (3 masses) */
        const potH = fh3 * 0.24, potW = fw3 * 0.42;
        ctx.fillStyle = shade("#6b573f", 0.5 + 0.5 * amb);
        ctx.beginPath();
        ctx.moveTo(p.sx - potW / 2, p.py - potH);
        ctx.lineTo(p.sx + potW / 2, p.py - potH);
        ctx.lineTo(p.sx + potW * 0.38, p.py);
        ctx.lineTo(p.sx - potW * 0.38, p.py);
        ctx.closePath();
        ctx.fill(); outF();
        const leafC = shade(f.color || "#4a7a4f", 0.55 + 0.45 * amb);
        ctx.fillStyle = leafC;
        for (const [ox, oy, orf] of [[0, 0.62, 0.34], [-0.26, 0.50, 0.26], [0.26, 0.52, 0.27]]) {
          ctx.beginPath();
          ctx.arc(p.sx + fw3 * ox, p.py - fh3 * oy, Math.max(3, fw3 * orf), 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }
      if (el.defId === "monitor") {
        /* Moniteur : pied + colonne + écran */
        const scrH = Math.max(10, fh3 * 0.42), scrW = fw3;
        ctx.fillStyle = "#2b303a";
        ctx.beginPath(); ctx.ellipse(p.sx, p.py, fw3 * 0.28, Math.max(2.5, fw3 * 0.05), 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(p.sx - 2, p.py - (fh3 - scrH) - 4, 4, fh3 - scrH - 4 + 2);
        ctx.fillStyle = "#191b20";
        rr(ctx, p.sx - scrW / 2, p.py - fh3, scrW, scrH, 2);
        ctx.fill(); outF();
        ctx.fillStyle = "rgba(88,183,214," + (0.3 + 0.3 * amb) + ")";
        rr(ctx, p.sx - scrW * 0.44, p.py - fh3 + 2, scrW * 0.88, scrH - 4, 1.5);
        ctx.fill();
        return;
      }
      /* Rideau noir et reste : volume simple (meilleur cas) */
      ctx.fillStyle = colF;
      rr(ctx, p.sx - fw3 / 2, p.py - fh3, fw3, fh3, 2);
      ctx.fill(); outF();
      if (f.screen) {
        ctx.fillStyle = "rgba(88,183,214," + (0.3 + 0.3 * amb) + ")";
        rr(ctx, p.sx - fw3 * 0.36, p.py - fh3 * 0.85, fw3 * 0.72, fh3 * 0.5, 2);
        ctx.fill();
      }
    };

    /* Boucle : sujet (référence) + éléments triés en profondeur.
       Perspective : un élément plus près de la caméra que le sujet est
       dessiné plus grand (facteur ancré à son point desol). */
    for (const it of items) {
      const el = it.el, p = it.p;
      if (it.isSubj) {
        /* — Buste du sujet (référence) — */
        const assis3 = subj.pose === "assis" || subj.pose === "assisBrasBas";
        const headH3 = Light.headHeightOf(subj);
        const hc3 = subj.hairColor || "#2c2620";
        const st3 = subj.hair || "court";
        const hnv = parseInt(hc3.slice(1), 16) || 0x2c2620;
        /* R12 (signalement 4) : mannequin 2,5D — palette neutre argile,
           pas de cheveux/barbe/lunettes ; le rim glow et les objets portés
           restent. R13d : le corps vient de js/mannequin.js (modèle de base
           unique) ET les traits du visage (nez/oreilles/yeux/bouche) sont
           dessinés pour tous les modèles, mannequin compris. */
        const man3 = subj.model === "mannequin";
        /* Assis (it10 + nuit 2026-12-20) : la hauteur d'assise vient du
           mobilier choisi (DATA.seatH — tabouret de bar 0,75, canapé
           0,42…) ou de la chaise générique 0,45 ; les yeux suivent déjà
           via Light.headHeightOf. Dessinée AVANT le buste : le dossier
           passe derrière le dos ; montants écartés plus que les épaules
           pour rester lisibles. Debout : le buste descend au sol. */
        const seatF3 = assis3 && subj.seat ? DATA.furnById[subj.seat] : null;
        const seatH3 = assis3 ? ((seatF3 && seatF3.seatH) || 0.45) : 0;
        const seatY = floorY - seatH3 * scaleY;
        if (assis3) {
          const woodC = shade("#6b5138", 0.42 + 0.58 * amb);
          const woodD = shade("#4a3826", 0.42 + 0.58 * amb);
          const legLw = Math.max(1.6, headR * 0.10);
          if (seatF3 && seatF3.shape === "circle") {
            /* Tabouret : plateau ellipse + 3 pieds écartés (+ repose-pieds
               circulaire si bar) */
            const stR = Math.max(shW * 0.75, (seatF3.w || 0.36) * scaleX * 0.5);
            ctx.fillStyle = shade(seatF3.color || "#6b5138", 0.42 + 0.58 * amb);
            ctx.beginPath();
            ctx.ellipse(cx, seatY, stR, Math.max(3, stR * 0.32), 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(28,22,16,0.5)"; ctx.lineWidth = 1; ctx.stroke();
            ctx.strokeStyle = woodD; ctx.lineWidth = legLw;
            ctx.beginPath();
            for (const a3 of [Math.PI * 0.5, Math.PI * 1.15, Math.PI * 1.85]) {
              ctx.moveTo(cx + Math.cos(a3) * stR * 0.5, seatY + 2);
              ctx.lineTo(cx + Math.cos(a3) * stR * 1.05, floorY);
            }
            ctx.stroke();
            if (seatH3 > 0.6) { /* bar : cercle repose-pieds */
              ctx.strokeStyle = woodC; ctx.lineWidth = legLw * 0.7;
              ctx.beginPath();
              ctx.ellipse(cx, floorY - 0.3 * scaleY, stR * 0.85, stR * 0.28, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
          } else {
            /* Chaise / fauteuil / canapé : largeur = w du mobilier
               (jamais moins de 2,2 × les épaules) */
            const seatW = seatF3 ? Math.max(shW * 2.2, (seatF3.w || 0.5) * scaleX) : shW * 2.6;
            const backTop = floorY - (seatH3 + 0.50) * scaleY;
            /* 4 pieds : 2 avant nets, 2 arrière légèrement reculés */
            ctx.strokeStyle = woodD;
            ctx.lineWidth = legLw;
            ctx.beginPath();
            for (const lx2 of [-1, 1]) {
              ctx.moveTo(cx + seatW / 2 * lx2 * 0.82, seatY + 3);
              ctx.lineTo(cx + seatW / 2 * lx2 * 0.98, floorY);
              ctx.moveTo(cx + seatW / 2 * lx2 * 0.62, seatY + 3);
              ctx.lineTo(cx + seatW / 2 * lx2 * 0.72, floorY - 0.035 * scaleY);
            }
            ctx.stroke();
            /* Traverse avant sous l'assise */
            ctx.strokeStyle = woodC;
            ctx.lineWidth = legLw * 0.8;
            ctx.beginPath();
            ctx.moveTo(cx - seatW * 0.36, floorY - 0.14 * scaleY);
            ctx.lineTo(cx + seatW * 0.36, floorY - 0.14 * scaleY);
            ctx.stroke();
            /* Dossier : 2 montants + 2 traverses */
            const postX = seatF3 ? seatW * 0.40 : shW * 1.34;
            ctx.strokeStyle = woodC;
            ctx.lineWidth = legLw * 1.15;
            ctx.beginPath();
            ctx.moveTo(cx - postX, seatY + 2); ctx.lineTo(cx - postX, backTop);
            ctx.moveTo(cx + postX, seatY + 2); ctx.lineTo(cx + postX, backTop);
            ctx.stroke();
            ctx.lineWidth = legLw * 0.9;
            ctx.beginPath();
            ctx.moveTo(cx - postX, backTop + 2); ctx.lineTo(cx + postX, backTop + 2);
            ctx.moveTo(cx - postX, backTop + 0.17 * scaleY); ctx.lineTo(cx + postX, backTop + 0.17 * scaleY);
            ctx.stroke();
            /* Accoudoirs (fauteuil / canapé 2 places) */
            if (seatF3 && (seatF3.id === "sofa2" || seatF3.id === "armchair")) {
              ctx.fillStyle = shade(seatF3.color || "#5a4a63", 0.38 + 0.5 * amb);
              for (const ax of [-1, 1]) {
                rr(ctx, cx + ax * seatW * 0.47 - seatW * 0.045, seatY - 0.22 * scaleY, seatW * 0.09, 0.26 * scaleY, 2);
                ctx.fill();
              }
            }
            /* Assise : plateau (teinte du mobilier) */
            ctx.fillStyle = seatF3 ? shade(seatF3.color || "#4d5560", 0.42 + 0.58 * amb) : woodC;
            rr(ctx, cx - seatW / 2, seatY - 1, seatW, Math.max(4, 0.045 * scaleY), 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(28,22,16,0.55)";
            ctx.lineWidth = 1; ctx.stroke();
          }
        }
        /* R14 (2026-12-27) : le corps vient de la VRAIE MAILLE Meshy
           (js/meshmannequin.js — GLB gltfpack, textures WEBP, lumières de
           la scène via lightsFrom). Fallback si GLB absent : modèle 2.5D
           R13d (js/mannequin.js). Cheveux : masse arrière avant (derrière
           le corps), retombée poitrine après (long/mi-long) — conservés
           par-dessus la maille (texture neutre sans cheveux). */
        let anch3 = null;
        if (MeshMannequin.ready()) {
          anch3 = MeshMannequin.draw3d({
            ctx, cx, floorY, scaleX, scaleY,
            ox: v3.ox || 0, oy: v3.oy || 0, k,
            el: subj, scene, info,
            dpr: window.devicePixelRatio || 1,
            W: cv.width, H: cv.height,
            amb, seatH: seatH3,
          });
        }
        const mesh3 = !!(anch3 && anch3.mesh);
        /* Overlays tête : cachés seulement en mode mannequin 2.5D pur */
        const hideHair3 = man3 && !mesh3;
        let mg3 = null;
        if (!anch3) {
          mg3 = Mannequin.dims(subj, headH3, seatH3);
          if (!hideHair3 && st3 !== "court" && st3 !== "ras" && st3 !== "pixie") {
            const len3 = st3 === "long" ? headR * 2.6 : st3 === "mi-long" ? headR * 1.7 : headR * 1.2;
            ctx.fillStyle = shade(hc3, 0.30 + 0.48 * amb);
            rr(ctx, cx - headR * 1.15, headY - headR * 0.4, headR * 2.3, headR * 1.1 + len3 * 0.35, headR * 0.55);
            ctx.fill();
          }
          anch3 = Mannequin.draw3d(ctx, {
            cx, floorY, scaleX, scaleY, g: mg3, amb, shadeFn: shade,
            man3, skin: subj.skin, shirt: subj.shirt,
            pants: subj.bottomColor || "#3a3f4a",   /* R17 : couleur du bas */
          });
        }
        /* Ancrages overlays sur la tête RÉELLE de la maille */
        if (mesh3) headR = anch3.headR;
        if (!hideHair3 && (st3 === "long" || st3 === "mi-long")) {
          const len3 = st3 === "long" ? headR * 2.6 : headR * 1.7;
          ctx.fillStyle = shade(hc3, 0.30 + 0.48 * amb);
          rr(ctx, cx - headR * 0.95, anch3.shY - headR * 0.15, headR * 1.9, len3 * 0.75, headR * 0.4);
          ctx.fill();
        }
        const shY = anch3.shY;
        /* Repères du buste pour les sondes (m3d — item 13), ancrés R14 */
        const k3 = (subj.shoulders || 0.46) / (2 * (subj.headR || 0.105));
        m3d = { cx: cx, headY: headY, shY: shY, headR: headR, shW: shW, k3: k3,
          bw3: anch3.shW, cw3: mesh3 ? anch3.waistRX : mg3.waistRX * scaleY,
          hipY3: anch3.hipY, mesh3: mesh3,
          seatY: assis3 ? seatY : null, pose: subj.pose || "debout" };
        /* Calotte (couleur du sujet) — demi-haute seulement : l'ancien
           « raffut court/ras/pixie » (arc 0,15→π−0,15) remplissait la
           MOITIÉ BASSE du visage en couleur cheveux. Remplacé par une
           ligne de cheveux haute + pattes. */
        if (!hideHair3) {
        ctx.fillStyle = shade(hc3, 0.4 + 0.6 * amb);
        ctx.beginPath();
        ctx.ellipse(cx, headY - headR * 0.32, headR * 0.92, headR * 0.75, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        if (st3 === "ras" || st3 === "pixie" || st3 === "court") {
          ctx.beginPath();
          ctx.ellipse(cx, headY - headR * 0.42, headR * 0.88, headR * 0.52, 0, Math.PI, Math.PI * 2);
          ctx.fill();
          for (const ex of [-1, 1]) {
            rr(ctx, cx + ex * headR * 0.80 - headR * 0.07, headY - headR * 0.38, headR * 0.14, headR * 0.42, headR * 0.06);
            ctx.fill();
          }
        }
        } /* fin R12 : calotte + pattes (mannequin : tête lisse) */
        /* Reflet du sommet du crâne (le « hairHi » de l'aperçu) : la
           calotte plate (0,4 + 0,6·amb) sombre quand l'exposition baisse
           (le gaussien Blushtools a fait chuter le contre de ~50° hors
           axe : tot 111,6 → 94,3) ; le liseré clair ancre le crâne et
           le rend lisible au pixel — cohérence visualisateur ↔ vue 3D. */
        ctx.fillStyle = shade(hideHair3 ? "#dfe4ec" : hc3, hideHair3 ? 0.95 + 0.35 * amb : 1.05 + 0.35 * amb);
        ctx.beginPath();
        ctx.ellipse(cx - headR * 0.16, headY - headR * 0.62, headR * 0.40, headR * 0.24, -0.35, 0, Math.PI * 2);
        ctx.fill();
        /* Rim glow 3D (chantier G — v2 du liseré F en aperçu) : demi-lune
           de la couleur du contre sur le bord de la tête côté lumière.
           Côté = position projetée de la lumière (pas de convention de
           signe à deviner) ; les 3 plus forts contribs rim ≥ 4 %. */
        {
          const rims3 = info.contribs.filter(c => c.role === "rim" && c.pct >= 4 && c.el)
            .sort((a, b) => b.pct - a.pct).slice(0, 3);
          for (const cR of rims3) {
            const pR = proj(cR.el);
            const sideX = pR.sx >= cx ? 1 : -1;
            const gx = cx + sideX * headR * 0.62;
            const gr = headR * 1.10;
            const gRim = ctx.createRadialGradient(gx, headY, gr * 0.12, gx, headY, gr);
            gRim.addColorStop(0, Light.cssRGB(cR.color, 0.32));
            gRim.addColorStop(1, Light.cssRGB(cR.color, 0));
            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            ctx.fillStyle = gRim;
            ctx.beginPath();
            ctx.ellipse(gx, headY, gr * 0.52, gr, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        /* Barbe (teinte cheveux) : menton + moustache — ancrée sur le
           menton R13d (eyeY − 0,077H ≈ 1,09 R sous headY). Mannequin : non */
        if (!hideHair3 && subj.beard && subj.beard !== "none") {
          const bA3 = subj.beard === "stubble" ? 0.22 : subj.beard === "courte" ? 0.45 : 0.80;
          ctx.fillStyle = "rgba(" + ((hnv >> 16) & 255) + "," + ((hnv >> 8) & 255) + "," + (hnv & 255) + "," + bA3 + ")";
          ctx.beginPath();
          ctx.ellipse(cx, headY + headR * 0.45, headR * 0.76, headR * 0.70, 0, 0, Math.PI);
          ctx.fill();
          if (subj.beard !== "stubble") {
            rr(ctx, cx - headR * 0.30, headY + headR * 0.40, headR * 0.60, headR * 0.15, headR * 0.07);
            ctx.fill();
          }
        }
        /* R13d : traits du visage (sourcils, yeux, nez, bouche) dessinés par
           Mannequin.draw3d pour TOUS les modèles — mannequin compris
           (consigne R13d : « rajoute nez, oreilles, bouche, yeux »).
           Avant R12 : traits rgba par-dessus la tête, effacés si mannequin. */
        /* Lunettes du buste — R17 : par style (DATA.GLASSES) : montage,
           teinte des verres (solaires/aviateur), forme (cadrés/aviateur). */
        if (subj.glasses && !hideHair3) {
          const gls3 = subj.glasses;
          const dark3 = gls3 === "solaires" || gls3 === "aviateur";
          ctx.strokeStyle = gls3 === "aviateur" ? "rgba(140,116,64,0.92)" : "rgba(38,30,24,0.9)";
          ctx.lineWidth = Math.max(1, headR * 0.09);
          /* R19-C : reflets dans les verres (caméra liée, sinon 1re du plateau) */
          const glare3 = GLARE_STYLE[gls3]
            ? glassesGlare(scene, subj,
                scene.elements.find(e => e.kind === "camera" && e.id === subj.camId)
                || scene.elements.find(e => e.kind === "camera") || null)
            : null;
          for (const sx3 of [-1, 1]) {
            const ex3 = cx + sx3 * headR * 0.34, ey3 = headY + headR * 0.02;
            const rw3 = headR * 0.24 * (gls3 === "aviateur" ? 1.08 : 1), rh3 = headR * 0.18;
            if (gls3 === "cadres") rr(ctx, ex3 - rw3, ey3 - rh3, rw3 * 2, rh3 * 2, headR * 0.05);
            else {
              ctx.beginPath();
              ctx.ellipse(ex3, ey3, rw3, rh3, 0, 0, Math.PI * 2);
            }
            if (dark3) {
              ctx.fillStyle = "rgba(32,27,38," + (0.55 + 0.25 * amb) + ")";
              ctx.fill();
            }
            ctx.stroke();
            /* R19-C : glint radial clippé au verre */
            if (glare3) {
              for (const g2 of glare3.glints) {
                if (g2.s !== sx3) continue;
                const gxp = ex3 + (g2.ul / glare3.st.hw) * rw3 * 0.85;
                const gyp = ey3 - (g2.vl / glare3.st.hh) * rh3 * 0.85;
                const gr = headR * (0.13 + 0.22 * g2.a);
                const al = Math.min(1, 0.30 + 0.62 * g2.a);
                const cr = Math.round(255 * Math.min(1, g2.col[0]));
                const cg = Math.round(255 * Math.min(1, g2.col[1]));
                const cb = Math.round(255 * Math.min(1, g2.col[2]));
                ctx.save();
                ctx.beginPath();
                ctx.ellipse(ex3, ey3, rw3 * 1.05, rh3 * 1.05, 0, 0, Math.PI * 2);
                ctx.clip();
                ctx.globalCompositeOperation = "lighter";
                const gd = ctx.createRadialGradient(gxp, gyp, 0, gxp, gyp, gr);
                gd.addColorStop(0, "rgba(" + cr + "," + cg + "," + cb + "," + al.toFixed(3) + ")");
                gd.addColorStop(0.4, "rgba(" + cr + "," + cg + "," + cb + "," + (al * 0.4).toFixed(3) + ")");
                gd.addColorStop(1, "rgba(" + cr + "," + cg + "," + cb + ",0)");
                ctx.fillStyle = gd;
                ctx.beginPath();
                ctx.arc(gxp, gyp, gr, 0, Math.PI * 2);
                ctx.fill();
                if (g2.a > 0.5) {
                  ctx.strokeStyle = "rgba(" + cr + "," + cg + "," + cb + "," + (al * 0.5).toFixed(3) + ")";
                  ctx.lineWidth = 1;
                  ctx.beginPath();
                  ctx.moveTo(gxp - gr * 0.95, gyp);
                  ctx.lineTo(gxp + gr * 0.95, gyp);
                  ctx.moveTo(gxp, gyp - gr * 0.95);
                  ctx.lineTo(gxp, gyp + gr * 0.95);
                  ctx.stroke();
                }
                ctx.restore();
              }
            }
          }
          /* Pont */
          ctx.beginPath();
          ctx.moveTo(cx - headR * 0.11, headY - headR * 0.02);
          ctx.lineTo(cx + headR * 0.11, headY - headR * 0.02);
          ctx.stroke();
        }
        /* Flèche d'orientation : le sujet regarde vers la caméra (bas) */
        ctx.strokeStyle = "rgba(88,183,214,0.55)";
        ctx.fillStyle = "rgba(88,183,214,0.55)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx, floorY + 4);
        ctx.lineTo(cx, floorY + 15);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx - 3.5, floorY + 12);
        ctx.lineTo(cx + 3.5, floorY + 12);
        ctx.lineTo(cx, floorY + 18);
        ctx.closePath();
        ctx.fill();
        labels.push({ x: cx, y: floorY + 13, txt: "Sujet" });
        continue;
      }
      /* Perspective : plus près de la caméra = plus grand (ancré au sol) */
      const pS = clamp(1 + p.v * 0.085, 0.6, 2.0);
      ctx.save();
      if (Math.abs(pS - 1) > 0.01) {
        ctx.translate(p.sx, p.py); ctx.scale(pS, pS); ctx.translate(-p.sx, -p.py);
      }
      draw3DEl(el, p);
      ctx.restore();
    }

    /* Étiquettes (au-dessus de tout) */
    ctx.font = "8.5px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    for (const lb of labels) {
      const lx = clamp(lb.x, 40, w - 40);
      const tw = ctx.measureText(lb.txt).width;
      ctx.fillStyle = "rgba(10,11,14,0.66)";
      rr(ctx, lx - tw / 2 - 3, lb.y - 8, tw + 6, 11, 3);
      ctx.fill();
      ctx.fillStyle = "#9aa2b0";
      ctx.fillText(lb.txt, lx, lb.y);
    }
    /* Sucre sondes (chantier G) : combien de seconds sujets la scène
       contient + combien d'éléments sont foreshorttés (rotation propre
       nettement différente du regard du sujet) */
    let nSubj2 = 0, nRot = 0;
    for (const q of scene.elements) {
      if (q.id === subj.id) continue;
      if (q.kind === "subject") nSubj2++;
      if (Math.abs(Math.cos((q.rot || 0) - rot)) < 0.995) nRot++;
    }
    window.__f9 = { nSubj2: nSubj2, nRot: nRot };
    /* Repères géométriques du buste 3D (sondes probe-3d — item 13) */
    cv._lp3d3d = m3d;
    ctx.restore();
  }

  /* Assombrir/éclairer une couleur hexa par un facteur de luminance */
  function shade(hex, f) {
    f = clamp(f, 0, 1.3);
    const n = parseInt(hex.slice(1), 16);
    const r = Math.round(clamp(((n >> 16) & 255) * f, 0, 255));
    const g = Math.round(clamp(((n >> 8) & 255) * f, 0, 255));
    const b = Math.round(clamp((n & 255) * f, 0, 255));
    return "rgb(" + r + "," + g + "," + b + ")";
  }

  return {
    renderPlan, renderPreview, renderScene3D, renderRadar, drawElementIcon, drawBrand, shade,
    glassesGlare, GLARE_STYLE,   /* R19-C : reflets lumière→verre→caméra */
    markHeatDirty() { heatDirty = true; },
    markShadowsDirty() { _throttle.shKey = ""; _throttle.pwKey = ""; _throttle.sh.clear(); _throttle.pw = null; }, /* audit (j) */
    setUnderlayRefresh(cb) { _ulRefresh = cb; }, /* P4c : re-rendu à l'image décodée */
  };
})();