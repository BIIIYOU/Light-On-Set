/* ═══════════════════════════════════════════════════════════
   Light on set — ui.js : interactions
   · vue (zoom/pan), sélection, déplacement, rotation
   · palette (glisser-déposer), inspecteur, aperçu sujet
   · barre d'outils, modales, raccourcis, persistance
   ═══════════════════════════════════════════════════════════ */
"use strict";

const UI = (() => {

  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  /* Listings alphabétiques (2026-12-20) : comparaison FR, naturelle sur
     les nombres (98 avant 150). Pour les paires [valeur, libellé] : x[1]. */
  const byLabel = (a, b) => String(a).localeCompare(String(b), "fr", { numeric: true });
  const $ = id => document.getElementById(id);

  let S = null;                       // scène courante
  let store = null;                   // { current, scenes }
  let view = { scale: 70, ox: 0, oy: 0, scene: null };
  let selId = null, hoverId = null;
  /* Mètre lux (2026-12-24, Blushtools) : point de mesure libre */
  let meterOn = false, meterPt = null, meterM = null;
  let drag = null;                    // état de glissement
  let palTab = 0;
  let ghostEl = null;                 // élément fantôme (drag palette)
  let gesturePushed = false;          // undo par geste (sliders)
  let persistTimer = 0;
  let els = {};                       // références DOM
  let previewSubjectId = null;        // sujet affiché dans l'aperçu
  window.__previewId = () => previewSubjectId; /* audit (c)/(i) : sonde */
  let mode3d = false;                 // écran principal : plan 2D ou vue 3D
  let modeRadar = false;              // §5.9 : radar de placement (téléphone, montage)
  let v3 = { k: 1, ox: 0, oy: 0 };    // vue 3D : zoom + déplacement

  /* ══════════ Démarrage ══════════ */
  function start() {
    els = {
      plan: $("plan"), stage: $("stage"), hint: $("stageHint"), modeBadge: $("modeBadge"),
      preview: $("subjectPreview"), previewName: $("previewSubjectName"),
      pvAspect: $("pvAspect"),
      stats: $("lightStats"), inspector: $("inspector"), inspType: $("inspectorType"),
      palTabs: $("palTabs"), palList: $("palList"),
      sceneName: $("sceneName"), statusL: $("statusLeft"), statusR: $("statusRight"),
      zoomVal: $("zoomVal"), modalRoot: $("modalRoot"),
      ctxMenu: $("ctxMenu"), toast: $("toast"),
    };

    store = Scene.loadStore();
    const fromURL = Scene.fromURL();
    if (fromURL) {
      S = Scene.sanitize(fromURL);
      store.scenes[S.id] = S;
      store.current = S.id;
      toast("Scène chargée depuis le lien partagé");
    } else if (store.current && store.scenes[store.current]) {
      S = Scene.sanitize(store.scenes[store.current]);
      store.scenes[S.id] = S;
      store.current = S.id;
    } else {
      S = Scene.demoScene();
      store.scenes[S.id] = S;
      store.current = S.id;
    }

    Render.drawBrand($("brandIco"));
    buildPalette();
    bindToolbar();
    bindPlan();
    bindKeyboard();
    bindModals();
    els.sceneName.value = S.name;
    History.reset(S);

    fitView();
    Render.setUnderlayRefresh(requestRender); /* P4c : re-rendu quand la photo sous-jacente est décodée */
    /* Masquer l'indice après quelques secondes */
    setTimeout(() => els.hint.classList.add("fade"), 9000);

    requestRender();
  }

  /* ══════════ Vue ══════════ */
  function fitView() {
    const r = els.stage.getBoundingClientRect();
    const pad = 70;
    /* P4c : emprise de la salle TOURNÉE (la rotation pivote autour du
       centre — l'origine ox/oy reste calée sur la salle non tournée) */
    const thR = Math.abs(S.rot || 0);
    const rwR = S.room.w * Math.abs(Math.cos(thR)) + S.room.h * Math.abs(Math.sin(thR));
    const rhR = S.room.w * Math.abs(Math.sin(thR)) + S.room.h * Math.abs(Math.cos(thR));
    view.scale = clamp(Math.min((r.width - pad * 2) / rwR, (r.height - pad * 2) / rhR), 12, 260);
    view.ox = (r.width - S.room.w * view.scale) / 2;
    view.oy = (r.height - S.room.h * view.scale) / 2;
    updateZoomLabel();
    requestRender();
  }
  function zoomAt(px, py, f) {
    const ns = clamp(view.scale * f, 12, 260);
    const k = ns / view.scale;
    view.ox = px - (px - view.ox) * k;
    view.oy = py - (py - view.oy) * k;
    view.scale = ns;
    updateZoomLabel();
    requestRender();
  }
  function updateZoomLabel() { els.zoomVal.textContent = Math.round(view.scale / 70 * 100) + "%"; }
  /* P4c : la rotation du canvas (S.rot) pivote autour du centre de la salle,
     en écran. w2s/s2w portent la rotation directe et inverse — hitTest,
     drag, pinch, palette et mètre suivent sans autre changement. Le centre
     de render.js (X(room.w/2), Y(room.h/2)) est le même point. */
  function rotC() { return { x: (S.room.w / 2) * view.scale + view.ox, y: (S.room.h / 2) * view.scale + view.oy }; }
  function w2s(x, y) {
    const b = { x: x * view.scale + view.ox, y: y * view.scale + view.oy };
    const th = S.rot || 0;
    if (!th) return b;
    const c = rotC(), dx = b.x - c.x, dy = b.y - c.y;
    const cs = Math.cos(th), sn = Math.sin(th);
    return { x: c.x + dx * cs - dy * sn, y: c.y + dx * sn + dy * cs };
  }
  function s2w(px, py) {
    const th = S.rot || 0;
    if (!th) return { x: (px - view.ox) / view.scale, y: (py - view.oy) / view.scale };
    const c = rotC(), dx = px - c.x, dy = py - c.y;
    const cs = Math.cos(-th), sn = Math.sin(-th);
    return {
      x: (c.x + dx * cs - dy * sn - view.ox) / view.scale,
      y: (c.y + dx * sn + dy * cs - view.oy) / view.scale,
    };
  }
  /* R19 : sucre de sondes — coords écran (CSS px du canvas) d'un point monde */
  window.__w2s = function (x, y) { return w2s(x, y); };
  /* R21 : sucre de sondes — lecture du tracé câble en cours (anneau aimant mag) */
  window.__cabDrawGet = function () { return cabDraw; };

  /* ══════════ Rendu ══════════ */
  let raf = 0;
  function requestRender() {
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick() {
    raf = 0;
    view.scene = S;
    const subjP = currentSubject();
    view.subjP = subjP; /* (#28) couloirs et avertissements ciblent le sujet prévisualisé */
    const infoP = subjP ? Light.faceInfo(S, subjP) : { contribs: [], key: null, fill: null, ratio: 0 };
    if (mode3d) Render.renderScene3D(els.plan, S, subjP, infoP, v3);
    else if (modeRadar) Render.renderRadar(els.plan, S, subjP, infoP);
    else {
      /* Mètre : recalculé à chaque rendu quand le point est posé —
         la carte suit les changements de scène (drag, puissance…) */
      if (meterPt) { meterCompute(); updateMeterPanel(); }
      Render.renderPlan(els.plan, S, view, {
        selId, hoverId, ghost: ghostEl, selCable, cabDraw,   /* R19 */
        meter: meterPt ? { x: meterPt.x, y: meterPt.y, lux: meterM ? meterM.total : 0 } : null,
        trace: traceOn ? tracePts : null, /* P4c : tracé de murs en cours */
      });
    }
    renderPreviewPanel(subjP, infoP);
    updateStatus();
    kickCableAnim();
  }

  /* R21 : anim « courant » des câbles — les tirets circulent en continu
     (cadence Blush cf·0,014 px/ms). Boucle dédiée ~30 i/s tant que des
     câbles sont visibles en plan ; elle s'éteint seule quand plus aucun. */
  let cabAnim = 0, cabAnimT = 0;
  function cableAnim(ts) {
    cabAnim = 0;
    const on = (S.cables || []).length > 0
      && !(S.settings && S.settings.power === false)
      && !mode3d && !modeRadar;
    if (!on) return;
    if (ts - cabAnimT >= 33) { cabAnimT = ts; requestRender(); }
    cabAnim = requestAnimationFrame(cableAnim);
  }
  function kickCableAnim() { if (!cabAnim) cabAnim = requestAnimationFrame(cableAnim); }

  /* ── Mètre lux (2026-12-24) : calcul + carte de lecture ── */
  function meterCompute() {
    if (!meterPt) { meterM = null; return null; }
    /* Le sujet prévisualisé est ignoré (comme faceContrib) : un mètre posé
       sur le visage ne doit pas être occulté par le visage lui-même. */
    const subjM = currentSubject();
    meterM = Light.meterAt(S, meterPt.x, meterPt.y,
      Light.occluders(S, { ignore: new Set(subjM ? [subjM.id] : []) }));
    return meterM;
  }
  function updateMeterPanel() {
    const card = $("meterCard");
    if (!card) return;
    if (!meterOn || !meterPt || !meterM) { card.classList.add("hidden"); return; }
    const m = meterM;
    card.classList.remove("hidden");
    let html = '<div class="meter-head"><b>📏 Mètre</b> — '
      + meterPt.x.toFixed(2).replace(".", ",") + " × " + meterPt.y.toFixed(2).replace(".", ",") + " m"
      + '<button id="meterClose" title="Fermer le mètre">✕</button></div>';
    html += '<div class="meter-total">' + Math.round(m.total).toLocaleString("fr-FR") + " lx"
      + ' · T <span class="mono">' + m.tStop.toFixed(1).replace(".", ",") + "</span>"
      + ' <span class="meter-sub">(1/50 s · ISO 800)</span></div>';
    html += '<div class="meter-ratio">Ratio 1re/2e : <span class="mono">'
      + (m.ratio === "∞" ? "∞" : m.ratio.toFixed(1).replace(".", ",") + " : 1") + "</span></div>";
    for (const p of m.parts.slice(0, 6)) {
      const pct = m.total > 0 ? Math.round(p.lux / m.total * 100) : 0;
      html += '<div class="meter-part"><span class="meter-dot" style="background:'
        + Light.cssRGB(p.color) + '"></span>' + esc(p.name)
        + " <b>" + Math.round(p.lux).toLocaleString("fr-FR") + " lx</b> (" + pct + " %)</div>";
    }
    if (m.sky > 0) html += '<div class="meter-part"><span class="meter-dot" style="background:#7fb4ff"></span>Ciel ambiant <b>' + Math.round(m.sky).toLocaleString("fr-FR") + " lx</b></div>";
    if (m.wall > 0) html += '<div class="meter-part"><span class="meter-dot" style="background:#b9a27c"></span>Rebonds murs <b>' + Math.round(m.wall).toLocaleString("fr-FR") + " lx</b></div>";
    card.innerHTML = html;
    $("meterClose").onclick = () => {
      meterOn = false; meterPt = null; meterM = null;
      $("btnMeter").classList.remove("on");
      els.plan.style.cursor = "";
      card.classList.add("hidden");
      requestRender();
    };
  }

  function renderPreviewPanel(subj, info) {
    els.previewName.textContent = subj ? subj.name : "—";
    /* Caméra liée au sujet → cadrage de l'aperçu */
    const camLink = subj && subj.camId
      ? (S.elements.find(e => e.id === subj.camId && e.kind === "camera") || null)
      : null;
    /* Sync du sélecteur de ratio (caméra liée, sinon première du plateau) */
    const camsP = S.elements.filter(e => e.kind === "camera");
    const camRef = camLink || camsP[0];
    els.pvAspect.disabled = !camRef;
    if (camRef && els.pvAspect.value !== camRef.aspect) els.pvAspect.value = camRef.aspect;
    Render.renderPreview(els.preview, S, subj, info, camLink);
    /* Statistiques */
    let html = "";
    const top = info.contribs.filter(c => c.pct > 0.8).slice(0, 4);
    const roleLabel = { key: "Key", fill: "Fill", rim: "Rim", bounce: "Renvoi", amb: "Amb.", front: "" };
    for (const c of top) {
      const col = Light.cssRGB(c.color);
      const shadowed = c.trans < 0.99;
      /* Ciel et rebonds murs : contributions sans élément (el null) */
      const nm = c.el ? (c.el.name || "?") : (c.sky ? "Ciel ambiant" : (c.wall ? "Rebonds murs" : "?"));
      html += '<div class="ls-row">'
        + '<span class="ls-dot" style="background:' + col + ';color:' + col + '"></span>'
        + '<span class="ls-name">' + esc(nm) + (shadowed ? " <span title=\"ombré\" style=\"opacity:.6\">◐</span>" : "") + "</span>"
        + '<span class="ls-role">' + (roleLabel[c.role] || "") + "</span>"
        + '<span class="ls-val">' + c.pct.toFixed(0) + "% · " + c.dist.toFixed(1) + " m</span>"
        + "</div>";
    }
    if (!top.length) html = '<div class="ls-row"><span class="ls-name" style="color:var(--txt-faint)">Aucune lumière active</span></div>';
    if (info.key && info.ratio) {
      const rr = info.ratio === "∞" ? "∞" : info.ratio.toFixed(1) + ":1";
      html += '<div class="ls-ratio">Ratio key : fill — ' + rr + (info.fill ? "" : " (pas de fill)") + "</div>";
    }
    /* Chantier A (2026-12-25) : éclairement total au visage (lx + T-stop) */
    const totLuxF = info.contribs.reduce((s2, c) => s2 + (c.lux || 0), 0);
    if (totLuxF > 0.5) {
      html += '<div class="ls-row"><span class="ls-name" style="color:var(--txt-faint)">Visage</span>'
        + '<span class="ls-role"></span>'
        + '<span class="ls-val">' + Math.round(totLuxF) + " lx · f/"
        + (2.8 * Math.sqrt(totLuxF / Light.EXPO_REF)).toFixed(1) + "</span></div>";
    }
    /* Mesure d'exposition : caméra liée, puis sélectionnée, puis première */
    const cams = S.elements.filter(e => e.kind === "camera");
    const cam = camLink || cams.find(c => c.id === selId) || cams[0];
    if (cam) {
      const totalPct = info.contribs.reduce((s2, c) => s2 + Math.max(0, c.pct), 0);
      const ev = Light.exposureEV(totalPct, cam);
      /* Bande selon le profil d'image (item 16) — même verdict qu'à
         l'inspecteur caméra */
      const bandS = Light.exposureBandOf(DATA.pictProfileById(cam.profile || "709"));
      const st = ev > bandS ? ["#e2a55a", "surexpo"] : ev < -bandS ? ["#7fb2d6", "sous-expo"] : ["#8fbf7f", "correcte"];
      html += '<div class="ls-row"><span class="ls-name" style="color:var(--txt-faint)">Expo · ' + esc(cam.label || cam.name) + "</span>"
        + '<span class="ls-role" style="color:' + st[0] + '">' + st[1] + "</span>"
        + '<span class="ls-val" style="color:' + st[0] + '">' + (ev >= 0 ? "+" : "") + ev.toFixed(1) + " EV</span></div>";
    }
    /* R19-C : reflets des lumières dans les verres du sujet — alerte
       tournage (éviter de poser une lumière qui retombe dans les lunettes) */
    if (subj && subj.glasses) {
      const gl = Render.glassesGlare(S, subj, camRef || null);
      if (gl.n > 0) {
        const nm = gl.lights.map(l => l.name + " · " + Math.round(l.a * 100) + " %").join("\n");
        html += '<div class="ls-row"><span class="ls-name" style="color:#e2a55a">👓 Reflets verres</span>'
          + '<span class="ls-role" style="color:#e2a55a">' + gl.n + " lum.</span>"
          + '<span class="ls-val" style="color:var(--txt-faint)" title="' + esc(nm) + '">'
          + esc(gl.lights.slice(0, 2).map(l => l.name).join(", ")) + (gl.n > 2 ? " …" : "") + "</span></div>";
      }
    }
    els.stats.innerHTML = html;
  }

  function currentSubject() {
    if (previewSubjectId) {
      const s = S.elements.find(e => e.id === previewSubjectId && e.kind === "subject");
      if (s) return s;
    }
    return S.elements.find(e => e.kind === "subject") || null;
  }

  function updateStatus() {
    const el = selId && S.elements.find(e => e.id === selId);
    if (el) {
      els.statusL.textContent = DATA.KIND_LABEL[el.kind] + " — " + (el.name || "")
        + "  ·  x " + el.x.toFixed(2) + " m   y " + el.y.toFixed(2) + " m   ∠ " + Math.round(el.rot * R2D) + "°"
        + (el.height !== undefined ? "   h " + el.height.toFixed(2) + " m" : "");
    } else {
      els.statusL.textContent = S.name;
    }
    const nl = S.elements.filter(e => e.kind === "light").length;
    const na = S.elements.length;
    els.statusR.textContent = na + " éléments · " + nl + " lumières · " + S.room.w + "×" + S.room.h + " m"
      + (mode3d ? " · vue 3D" : modeRadar ? " · radar" : "");
  }

  /* ══════════ Palette ══════════ */
  function buildPalette() {
    els.palTabs.innerHTML = "";
    DATA.PALETTE.forEach((cat, i) => {
      const b = document.createElement("button");
      b.textContent = cat.tab;
      b.className = i === palTab ? "on" : "";
      b.onclick = () => { palTab = i; buildPalette(); };
      els.palTabs.appendChild(b);
    });
    els.palList.innerHTML = "";
    /* Listings alphabétiques (2026-12-20) : les items des onglets sont
       triés par nom (data.js) ; rendu plat — les séparateurs de marque
       laissent place à l'ordre A→Z. */
    const cat = DATA.PALETTE[palTab];
    /* R19 (chantier D) : « ➕ Ajouter un sujet » en tête de l'onglet Sujets */
    if (cat.tab === "Sujets") els.palList.appendChild(addSubjectItem());
    for (const it of cat.items) els.palList.appendChild(paletteItem(it));
  }

  function paletteItem(it) {
    const div = document.createElement("div");
    div.className = "pal-item";
    div.title = it.name + (it.sub ? " — " + it.sub : "") + "\n(glisser sur le plan, ou clic pour ajouter au centre)";
    const tmp = DATA.makeElement(it.kind, it.defId, 0, 0);
    if (it.kind === "light") tmp.rot = -Math.PI / 2;
    const cv = document.createElement("canvas");
    div.appendChild(cv);
    Render.drawElementIcon(cv, tmp, 40);
    const nm = document.createElement("div");
    nm.className = "pi-name"; nm.textContent = it.name;
    div.appendChild(nm);
    if (it.sub) {
      const sb = document.createElement("div");
      sb.className = "pi-sub"; sb.textContent = it.sub;
      div.appendChild(sb);
    }
    div.addEventListener("pointerdown", ev => {
      ev.preventDefault();
      drag = { mode: "pal", item: it, sx: ev.clientX, sy: ev.clientY, moved: false };
      window.addEventListener("pointermove", palDragMove);
      window.addEventListener("pointerup", palDragUp);
    });
    return div;
  }

  /* R19 (chantier D, 2026-12-28) : « ➕ Ajouter un sujet » en un tap —
     le prochain preset non encore utilisé (sinon rotation dans les 6),
     ajouté au centre de la vue ; addElement déduplique le nom. */
  function addSubjectItem() {
    const div = document.createElement("div");
    div.className = "pal-item pal-add";
    div.title = "Ajouter un sujet au centre de la vue";
    const gl = document.createElement("div");
    gl.className = "pi-ico"; gl.textContent = "➕";
    div.appendChild(gl);
    const nm = document.createElement("div");
    nm.className = "pi-name"; nm.textContent = "Ajouter un sujet";
    div.appendChild(nm);
    div.addEventListener("click", () => addSubjectQuick());
    return div;
  }
  function addSubjectQuick() {
    const subs = S.elements.filter(e => e.kind === "subject");
    const used = new Set(subs.map(e => e.defId));
    const next = DATA.SUBJECTS.find(s => !used.has(s.id))
      || DATA.SUBJECTS[subs.length % DATA.SUBJECTS.length];
    const r = els.stage.getBoundingClientRect();
    const c = s2w(r.width / 2, r.height / 2);
    addElement("subject", next.id, c.x, c.y);
    requestRender();
  }

  function palDragMove(ev) {
    if (!drag || drag.mode !== "pal") return;
    if (Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) > 5) drag.moved = true;
    const r = els.stage.getBoundingClientRect();
    if (drag.moved && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
      const p = s2w(ev.clientX - r.left, ev.clientY - r.top);
      ghostEl = DATA.makeElement(drag.item.kind, drag.item.defId, p.x, p.y);
      if (drag.item.kind === "light") ghostEl.rot = -Math.PI / 2;
      if (drag.item.kind === "camera") {
        const sbG = currentSubject();
        if (sbG) ghostEl.rot = Math.atan2(sbG.y - p.y, sbG.x - p.x);
      }
      requestRender();
    } else {
      ghostEl = null;
      requestRender();
    }
  }

  function palDragUp(ev) {
    window.removeEventListener("pointermove", palDragMove);
    window.removeEventListener("pointerup", palDragUp);
    const d = drag; drag = null;
    const g = ghostEl; ghostEl = null;
    if (!d) return;
    const r = els.stage.getBoundingClientRect();
    let wx, wy;
    if (!d.moved) {
      /* Clic simple : ajout au centre de la vue */
      const c = s2w(r.width / 2, r.height / 2);
      wx = c.x; wy = c.y;
    } else if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
      const p = s2w(ev.clientX - r.left, ev.clientY - r.top);
      wx = p.x; wy = p.y;
    } else { requestRender(); return; }
    addElement(d.item.kind, d.item.defId, wx, wy);
    requestRender();
  }

  function addElement(kind, defId, wx, wy) {
    History.push(S);
    const el = DATA.makeElement(kind, defId, wx, wy);
    /* R18 (2026-12-28) : nom unique pour les sujets — le même preset tiré
       deux fois ne doit pas produire deux « Sujet (2) » ; on suffixe
       (3), (4)… (les autres kinds gardent le nom du modèle) */
    if (kind === "subject") {
      const base = el.name.replace(/ \(\d+\)$/, "");
      if (S.elements.some(e => e.name === el.name)) {
        let n = 2;
        while (S.elements.some(e => e.name === base + " (" + n + ")")) n++;
        el.name = base + " (" + n + ")";
      }
    }
    if (kind === "light") el.rot = Math.atan2(wy - (currentSubject() || { y: wy }).y, wx - (currentSubject() || { x: wx }).x) + Math.PI;
    if (kind === "camera") {
      /* Auto-aim : la caméra vise le sujet au dépôt. (#2) une caméra
         fraîchement déposée n'a aucun lien (le lien vit sur le sujet) →
         le sujet prévisualisé ; l'inspecteur « Sujet » pourra le lier */
      const sbT = currentSubject();
      if (sbT) el.rot = Math.atan2(sbT.y - wy, sbT.x - wx);
    }
    S.elements.push(el);
    selId = el.id;
    if (kind === "subject") previewSubjectId = el.id;
    afterChange(true);
    buildInspector();
    /* Mobile (2026-12-22) : le tap sur un item de la bibliothèque ne
       fermait que la palette — l'inspecteur restait sur l'élément
       précédent (« le sujet reste ouvert dans la fenêtre droite »).
       L'ajout bascule désormais le tiroir vers l'inspecteur. */
    if (isTablet()) setTab("insp");
    toast(el.name + " ajouté");
  }

  /* ── Onglets terrain (D6, ≤ 900 px) ──
     Barre basse : Bibliothèque (palette en tiroir), Scènes (modale),
     Inspecteur (sidebar en tiroir). Un seul tiroir ouvert à la fois ;
     re-tap sur l'onglet ouvert = fermeture. */
  /* Seuil aligné sur les media queries CSS (2026-12-22) : ≤ 900 px de
     large OU paysage court (hauteur ≤ 500 px) — un téléphone en paysage
     à 932 px (Pro Max) doit obtenir les tiroirs et la tabbar. */
  function isTablet() {
    return matchMedia("(max-width: 900px)").matches
      || matchMedia("(orientation: landscape) and (max-height: 500px)").matches;
  }

  /* force = true : ouvrir même si le tiroir est déjà ouvert (tap sur un
     élément du plan, 2026-12-22 — sans ça le toggle wasOpen le refermait
     et le résultat du premier clic restait caché : « ça marche au
     deuxième clic »). Le toggle ne sert qu'au bouton d'onglet. */
  function setTab(which, force) {
    if (!isTablet()) return;
    if (which === "scenes") { $("btnScenes").click(); return; }
    const cls = which === "pal" ? "pal-open" : "insp-open";
    const other = which === "pal" ? "insp-open" : "pal-open";
    const wasOpen = document.body.classList.contains(cls);
    document.body.classList.remove(cls, other);
    if (!wasOpen || force) document.body.classList.add(cls);
    syncTabs();
    requestRender();
  }

  function syncTabs() {
    $("tabPal").classList.toggle("on", document.body.classList.contains("pal-open"));
    $("tabInsp").classList.toggle("on", document.body.classList.contains("insp-open"));
  }

  /* ── Pinch tactile (D6) ──
     Deux doigts sur le plan : pincer/étirer = zoom, glisser à deux =
     déplacement. Le premier doigt a peut-être déclenché un drag capturé :
     on annule le drag (garde « if (!drag) return » dans onPlanMove) et
     on passe en pinch. Après lever d'un doigt, le doigt restant n'agit
     plus jusqu'à son lever (comportement volontairement simple). */
  const tPointers = new Map();          // pointerId → { x, y } (repère canvas)
  let pinch = null;                     // { dPrev, mx, my }

  function startPinch() {
    const [a, b] = [...tPointers.values()].slice(0, 2);
    pinch = {
      dPrev: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2,
    };
  }

  function pinchStep() {
    const [a, b] = [...tPointers.values()].slice(0, 2);
    const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const f = d / pinch.dPrev;
    if (mode3d) {
      zoom3d(mx, my, f);
      v3.ox += mx - pinch.mx; v3.oy += my - pinch.my;
    } else {
      zoomAt(mx, my, f);
      view.ox += mx - pinch.mx; view.oy += my - pinch.my;
    }
    pinch.dPrev = d; pinch.mx = mx; pinch.my = my;
    requestRender();
  }

  /* ══════════ Interactions plan ══════════ */
  function bindPlan() {
    const cv = els.plan;
    cv.addEventListener("pointerdown", onPlanDown);
    cv.addEventListener("wheel", ev => {
      ev.preventDefault();
      const r = cv.getBoundingClientRect();
      const f = ev.deltaY < 0 ? 1.12 : 1 / 1.12;
      if (modeRadar) return;          /* §5.9 radar : vue figée */
      if (mode3d) { zoom3d(ev.clientX - r.left, ev.clientY - r.top, f); return; }
      zoomAt(ev.clientX - r.left, ev.clientY - r.top, f);
    }, { passive: false });
    cv.addEventListener("contextmenu", onPlanContext);
    /* Suivi multi-touch permanent (D6) : positions des doigts + pinch.
       Les listeners restent posés pour la session ; le doigt capturé a
       de toute façon ses évènements redirigés vers le canvas. */
    cv.addEventListener("pointermove", ev => {
      if (!tPointers.has(ev.pointerId)) return;
      const r = cv.getBoundingClientRect();
      const tp = tPointers.get(ev.pointerId);
      tp.x = ev.clientX - r.left; tp.y = ev.clientY - r.top;
      if (pinch && tPointers.size >= 2) pinchStep();
    });
    const endTouch = ev => {
      tPointers.delete(ev.pointerId);
      if (tPointers.size < 2) pinch = null;
    };
    cv.addEventListener("pointerup", endTouch);
    cv.addEventListener("pointercancel", endTouch);
    cv.addEventListener("pointermove", ev => {
      if (drag || pinch) return;
      if (modeRadar) { cv.style.cursor = "default"; return; }
      if (mode3d) { cv.style.cursor = "grab"; return; }
      const r = cv.getBoundingClientRect();
      /* Chantier C : survol de la boussole → curseur pointer */
      const cpH = window.__comp;
      if (cpH && Math.hypot(ev.clientX - r.left - cpH.x, ev.clientY - r.top - cpH.y) <= cpH.r + 8) {
        cv.style.cursor = "pointer"; return;
      }
      const hpx = ev.clientX - r.left, hpy = ev.clientY - r.top;
      const hit = hitTest(hpx, hpy) || cableHit(hpx, hpy);
      const id = hit ? hit.id : null;
      if (id !== hoverId) { hoverId = id; requestRender(); }
      cv.style.cursor = id ? "pointer" : (spaceDown ? "grab" : "default");
    });
  }

  /* Zoom de la vue 3D (au curseur) */
  function zoom3d(px, py, f) {
    const nk = clamp(v3.k * f, 0.4, 8);
    const kk = nk / v3.k;
    v3.ox = px - (px - v3.ox) * kk;
    v3.oy = py - (py - v3.oy) * kk;
    v3.k = nk;
    requestRender();
  }

  function hitTest(px, py) {
    const prio = ["light", "camera", "subject", "gear", "furniture"];
    const hid = S.layersHidden || [];
    for (const kind of prio) {
      for (let i = S.elements.length - 1; i >= 0; i--) {
        const el = S.elements[i];
        if (el.kind !== kind) continue;
        if (el.layer && hid.indexOf(el.layer) >= 0) continue; /* P4c : calque masqué = non cliquable */
        const c = w2s(el.x, el.y);
        const r = Math.max(selRadiusPx(el), 14);
        if (Math.hypot(px - c.x, py - c.y) <= r) return el;
      }
    }
    return null;
  }
  /* R19 (2026-12-28) : hit-test CÂBLE tracé — les câbles sont devenus des
     objets (scene.cables, polylignes) : clic à ≤ 9 px d'un segment → le
     câble est sélectionné (inspecteur Câble, poignées d'édition). Ex-R12 :
     le clic sélectionnait la lumière alimentée pour masquer son câble. */
  function cableHit(px, py) {
    if (mode3d || modeRadar) return null;
    if (S.settings && S.settings.power === false) return null;
    let best = null, bd = 9;
    for (const c of (S.cables || [])) {
      if (c.hide === true && c.id !== selCable) continue;
      const p = c.pts || [];
      for (let i = 1; i < p.length; i++) {
        const q1 = w2s(p[i - 1][0], p[i - 1][1]), q2 = w2s(p[i][0], p[i][1]);
        const dx = q2.x - q1.x, dy = q2.y - q1.y;
        const L2 = dx * dx + dy * dy;
        const t = L2 ? clamp(((px - q1.x) * dx + (py - q1.y) * dy) / L2, 0, 1) : 0;
        const d = Math.hypot(px - (q1.x + t * dx), py - (q1.y + t * dy));
        if (d < bd) { bd = d; best = c; }
      }
    }
    return best;
  }
  function selRadiusPx(el) {
    switch (el.kind) {
      case "subject": return el.shoulders * 0.5 * view.scale;
      case "camera": return 0.22 * view.scale;
      case "light": return 0.26 * view.scale;
      default: return Math.max(el.w || 0.5, el.d || 0.5) / 2 * view.scale;
    }
  }

  function rotHandlePos(el) {
    const c = w2s(el.x, el.y);
    const r = selRadiusPx(el) + 25;
    const a = el.rot + (S.rot || 0); /* P4c : la poignée suit la rotation du canvas */
    return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
  }

  let spaceDown = false;

  /* Chantier C : cap du plan depuis un angle écran autour de la boussole.
     θ = atan2(y−cy, x−cx) (y vers le bas) ; le Nord posé à θ donne
     cap = (−θ° − 90) mod 360 (θ = −90 → Nord en haut → cap 0). */
  function compCap(cx0, cy0, px, py) {
    const th = Math.atan2(py - cy0, px - cx0) * 180 / Math.PI;
    return ((Math.round(-th - 90) % 360) + 360) % 360;
  }

  function onPlanDown(ev) {
    if (modeRadar) return;            /* §5.9 radar : vue figée, sans sélection */
    closeCtx();
    const r = els.plan.getBoundingClientRect();
    const px = ev.clientX - r.left, py = ev.clientY - r.top;

    /* Murs courbes (P4c) : mode tracé — chaque clic pose un point ;
       clic sur le 1er point (≥ 3 points posés) = ferme et valide. */
    if (traceOn && ev.button === 0) {
      if (tracePts.length >= 3) {
        const f0 = w2s(tracePts[0][0], tracePts[0][1]);
        if (Math.hypot(px - f0.x, py - f0.y) <= 12) { finishTrace(); return; }
      }
      const pT = s2w(px, py);
      tracePts.push([+pT.x.toFixed(2), +pT.y.toFixed(2)]);
      requestRender();
      return;
    }

    /* Boussole (chantier C) : clic ou drag dans la rose — le Nord se pose
       à l'angle du pointeur (cap = (−θ − 90) mod 360), on ajuste en glissant. */
    const cpC = window.__comp;
    if (cpC && !mode3d && ev.button === 0) {
      const dC = Math.hypot(px - cpC.x, py - cpC.y);
      if (dC <= cpC.r + 8 && dC >= 5) {
        const sccC = S.sunCalc || (S.sunCalc = { date: "", time: "", lat: 48.86, lon: 2.35, cap: 0 });
        const capN = compCap(cpC.x, cpC.y, px, py);
        if (capN !== Math.round(sccC.cap)) { History.push(S); sccC.cap = capN; }
        drag = { mode: "cap", cx: cpC.x, cy: cpC.y };
        capture(ev);
        requestRender();
        return;
      }
    }

    /* Tactile : suivi des pointeurs ; 2e doigt = pinch (D6).
       Avant tout branche : le 1er doigt a pu démarrer un drag, on
       l'annule proprement (garde drag null dans onPlanMove). */
    if (ev.pointerType !== "mouse") {
      tPointers.set(ev.pointerId, { x: px, y: py });
      if (tPointers.size >= 2) {
        drag = null;
        if (!pinch) startPinch();
        return;
      }
    }

    /* Vue 3D : n'importe quel bouton déplace la vue */
    if (mode3d) {
      drag = { mode: "pan3", sx: ev.clientX, sy: ev.clientY, ox: v3.ox, oy: v3.oy };
      capture(ev);
      els.plan.style.cursor = "grabbing";
      return;
    }

    /* Mètre lux : clic = poser le point de mesure (pas de sélection) */
    if (meterOn && ev.button === 0) {
      const pm = s2w(px, py); /* P4c : s2w porte la rotation du canvas */
      meterPt = { x: pm.x, y: pm.y };
      meterCompute(); updateMeterPanel(); requestRender();
      return;
    }

    /* R19 : mode Câble — glisser = tracer un câble à la main */
    if (cableOn && ev.button === 0) {
      const pc = s2w(px, py);
      cabDraw = { pts: [[+pc.x.toFixed(2), +pc.y.toFixed(2)]] };
      drag = { mode: "cabdraw" };
      capture(ev);
      requestRender();
      return;
    }

    /* Poignée de rotation */
    const sel = selId && S.elements.find(e => e.id === selId);
    if (sel && ev.button === 0) {
      const hp = rotHandlePos(sel);
      if (Math.hypot(px - hp.x, py - hp.y) <= 10) {
        drag = { mode: "rot", el: sel, pushed: false };
        capture(ev);
        return;
      }
    }

    if (ev.button === 1 || spaceDown || ev.button === 2) {
      drag = { mode: "pan", sx: ev.clientX, sy: ev.clientY, ox: view.ox, oy: view.oy };
      capture(ev);
      return;
    }

    const hitEl = hitTest(px, py);
    const hitCab = hitEl ? null : cableHit(px, py);
    if (hitCab) {
      /* R19 : câble cliqué — sélection ; si déjà sélectionné, une poignée
         sous le pointeur déplace CE point (Edit Cable Path), sinon tout
         le tracé se translate. */
      const wasSel = selCable === hitCab.id;
      selCable = hitCab.id; selId = "";
      buildInspector();
      if (ev.pointerType !== "mouse" && isTablet()) setTab("insp", true);
      const hi = wasSel ? cabHandleHit(px, py, hitCab) : -1;
      const p = s2w(px, py);
      drag = hi >= 0
        ? { mode: "cabpt", cab: hitCab, i: hi, pushed: false }
        : { mode: "cabmove", cab: hitCab, gx: p.x, gy: p.y, pts0: hitCab.pts.map(q => q.slice()), pushed: false };
      capture(ev);
      requestRender();
    } else if (hitEl) {
      const hadCab = !!selCable;
      selCable = "";
      if (selId !== hitEl.id || hadCab) { selId = hitEl.id; buildInspector(); }
      /* Tablette : le tap sur un élément ouvre l'inspecteur (D6) —
         force : un tap sur élément visible pendant que le tiroir est
         déjà ouvert doit le LAISSER ouvert sur l'élément (2026-12-22) */
      if (ev.pointerType !== "mouse" && isTablet()) setTab("insp", true);
      const p = s2w(px, py);
      drag = { mode: "move", el: hitEl, gx: p.x - hitEl.x, gy: p.y - hitEl.y, pushed: false };
      capture(ev);
      requestRender();
    } else {
      if (selId !== null || selCable) { selId = null; selCable = ""; buildInspector(); }
      drag = { mode: "pan", sx: ev.clientX, sy: ev.clientY, ox: view.ox, oy: view.oy,
               touch: ev.pointerType !== "mouse", moved: false };
      capture(ev);
      requestRender();
    }
  }

  function capture(ev) {
    /* try : les pointeurs synthétiques (sondes, automates) n'activent pas
       setPointerCapture (NotFoundError) — les écouteurs doivent passer */
    try { els.plan.setPointerCapture(ev.pointerId); } catch (e) {}
    els.plan.addEventListener("pointermove", onPlanMove);
    els.plan.addEventListener("pointerup", onPlanUp);
  }

  function onPlanMove(ev) {
    if (!drag) return;              // pinch en cours (drag annulé au 2e doigt)
    const r = els.plan.getBoundingClientRect();
    const px = ev.clientX - r.left, py = ev.clientY - r.top;
    if (drag.mode === "pan3") {
      v3.ox = drag.ox + (ev.clientX - drag.sx);
      v3.oy = drag.oy + (ev.clientY - drag.sy);
      requestRender();
    } else if (drag.mode === "pan") {
      /* Au-delà de 6 px cumulés, ce n'est plus un tap (D6) */
      if (Math.abs(ev.clientX - drag.sx) + Math.abs(ev.clientY - drag.sy) > 6) drag.moved = true;
      view.ox = drag.ox + (ev.clientX - drag.sx);
      view.oy = drag.oy + (ev.clientY - drag.sy);
      requestRender();
    } else if (drag.mode === "move") {
      const p = s2w(px, py);
      let nx = p.x - drag.gx, ny = p.y - drag.gy;
      if (S.settings.snap) { nx = Math.round(nx * 4) / 4; ny = Math.round(ny * 4) / 4; }
      /* Accroche d'angle : lumière / matériel / caméra calés sur les repères
         15° autour de la face du sujet — à ±2,5° près, distance conservée */
      if (drag.el.kind === "light" || drag.el.kind === "gear" || drag.el.kind === "camera") {
        /* (#2) le lien vit sur le SUJET : subject.camId === id traîné */
        const sbS = S.elements.find(e => e.kind === "subject" && e.camId === drag.el.id)
               || S.elements.find(e => e.kind === "subject");
        if (sbS) {
          const dS = Math.hypot(nx - sbS.x, ny - sbS.y);
          if (dS > 0.4) {
            const stepS = 15 * D2R;
            let relS = Math.atan2(ny - sbS.y, nx - sbS.x) - sbS.rot;
            relS = Math.atan2(Math.sin(relS), Math.cos(relS));
            const nearS = Math.round(relS / stepS) * stepS;
            if (Math.abs(relS - nearS) < 2.5 * D2R) {
              const aS = sbS.rot + nearS;
              nx = +(sbS.x + Math.cos(aS) * dS).toFixed(3);
              ny = +(sbS.y + Math.sin(aS) * dS).toFixed(3);
            }
          }
        }
      }
      if (!drag.pushed && (Math.abs(nx - drag.el.x) > 1e-6 || Math.abs(ny - drag.el.y) > 1e-6)) {
        History.push(S); drag.pushed = true;
      }
      drag.el.x = +nx.toFixed(3); drag.el.y = +ny.toFixed(3);
      if (drag.el.kind === "camera") {
        /* La caméra reste sur le sujet pendant qu'on la déplace (orbite) :
           le rot suit → l'angle de tête du sujet tourne en direct */
        const sbD = S.elements.find(e => e.kind === "subject" && e.camId === drag.el.id) || currentSubject(); /* (#2) */
        if (sbD) drag.el.rot = Math.atan2(sbD.y - drag.el.y, sbD.x - drag.el.x);
      }
      requestRender();
    } else if (drag.mode === "rot") {
      const c = w2s(drag.el.x, drag.el.y);
      /* P4c : l'angle écran inclut la rotation du canvas → on la retire */
      let a = Math.atan2(py - c.y, px - c.x) - (S.rot || 0);
      if (ev.shiftKey) a = Math.round(a / (15 * D2R)) * 15 * D2R;
      if (!drag.pushed) { History.push(S); drag.pushed = true; }
      drag.el.rot = a;
      requestRender();
    } else if (drag.mode === "cap") {
      /* Chantier C : la rose suit le pointeur — cap = (−θ − 90) mod 360 */
      const capN = compCap(drag.cx, drag.cy, px, py);
      if (capN !== Math.round(S.sunCalc.cap)) { S.sunCalc.cap = capN; requestRender(); }
    } else if (drag.mode === "cabdraw") {
      /* R19 : tracé à la main — un point tous les 0,12 m de tracé ;
         R21 : point aimanté au mur le plus proche (Maj = aimant coupé) */
      const p = s2w(px, py);
      const last = cabDraw.pts[cabDraw.pts.length - 1];
      if (Math.hypot(p.x - last[0], p.y - last[1]) >= 0.12) {
        const sn = wallSnap(p.x, p.y, ev.shiftKey);
        cabDraw.pts.push(sn ? [sn.x, sn.y] : [+p.x.toFixed(2), +p.y.toFixed(2)]);
        if (sn) cabDraw.mag = [sn.wx, sn.wy];
        requestRender();
      }
    } else if (drag.mode === "cabpt") {
      /* R19 : poignée d'un point du tracé (Edit Cable Path) ;
         R21 : le point glisse sur le mur le plus proche (Blush runPt→bp,
         Maj = aimant coupé) */
      const p = s2w(px, py);
      if (!drag.pushed) { History.push(S); drag.pushed = true; }
      const sn = wallSnap(p.x, p.y, ev.shiftKey);
      drag.cab.pts[drag.i] = sn ? [sn.x, sn.y] : [+p.x.toFixed(2), +p.y.toFixed(2)];
      requestRender();
    } else if (drag.mode === "cabmove") {
      /* R19 : tout le tracé se translate */
      const p = s2w(px, py);
      if (!drag.pushed) { History.push(S); drag.pushed = true; }
      const dx = p.x - drag.gx, dy = p.y - drag.gy;
      drag.cab.pts = drag.pts0.map(q => [+(q[0] + dx).toFixed(2), +(q[1] + dy).toFixed(2)]);
      requestRender();
    }
  }

  function onPlanUp(ev) {
    els.plan.removeEventListener("pointermove", onPlanMove);
    els.plan.removeEventListener("pointerup", onPlanUp);
    /* R19 : fin du tracé câble (le câble naît ici, afterChange inclus) */
    if (drag && drag.mode === "cabdraw") finishCabDraw();
    if (drag && drag.mode !== "pan" && drag.mode !== "pan3" && drag.mode !== "cabdraw") afterChange(true);
    /* Tap sans glissement sur zone vide, tablette : referme les
       tiroirs ouverts (D6) */
    if (drag && drag.mode === "pan" && drag.touch && !drag.moved && isTablet()) {
      document.body.classList.remove("pal-open", "insp-open");
      syncTabs();
    }
    if (mode3d) els.plan.style.cursor = "grab";
    drag = null;
  }

  /* ── R19 (2026-12-28) : câbles tracés à la main ─────────────────────
     Mode « Câble » (toolbar) : glisser sur le plan = tracer un câble
     polyligne (échantillonné tous les 0,12 m, simplifié RDP), extrémités
     accrochées aux objets (prise → lumière, lunchbox → lumière, groupe →
     lunchbox…). La longueur suit le tracé ; les rallonges nécessaires
     viennent de DATA.cordPlan. Sélection : clic à ≤ 9 px d'un segment ;
     poignées = points du tracé (Blushtools « Edit Cable Path »).
     Suppr efface, Échap quitte le mode. */
  let cableOn = false, cabDraw = null, selCable = "";
  /* Simplification RDP (ε en mètres) — garde la forme, allège les points */
  function rdpSimplify(pts, eps) {
    if (pts.length < 3) return pts;
    const dSeg = (p, a, b) => {
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const L2 = dx * dx + dy * dy;
      let t = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
      t = Math.max(0, Math.min(1, t));
      return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
    };
    let best = 0, bi = 0;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = dSeg(pts[i], pts[0], pts[pts.length - 1]);
      if (d > best) { best = d; bi = i; }
    }
    if (best > eps) {
      const l = rdpSimplify(pts.slice(0, bi + 1), eps);
      const r = rdpSimplify(pts.slice(bi), eps);
      return l.slice(0, -1).concat(r);
    }
    return [pts[0], pts[pts.length - 1]];
  }
  /* Accrochage d'une extrémité à un objet (≤ 0,8 m) : l'élément */
  function snapElAt(x, y) {
    let best = null, bd = 0.8;
    for (const e of S.elements) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= bd) { bd = d; best = e; }
    }
    return best;
  }
  /* R21 (2026-12-28) : aimant à mur — port du bp/ba blush. Projette le
     point sur le mur le plus proche (polygone room.pts ou rectangle) à
     ≤ max(0,2 m ; 16 px écran) et renvoie la FACE intérieure : normale
     vers le côté du point, décalage 4 px écran (demi-bande de mur 2,5 px
     + jeu), comme ba (épaisseur/2 + 1,5). {x,y} = point aimanté,
     {wx,wy} = pied sur le nu du mur (anneau d'aimant). noSnap = Maj. */
  function wallSnap(x, y, noSnap) {
    if (noSnap) return null;
    const rm = S.room || {};
    const poly = (Array.isArray(rm.pts) && rm.pts.length >= 3)
      ? rm.pts
      : [[0, 0], [rm.w || 0, 0], [rm.w || 0, rm.h || 0], [0, rm.h || 0]];
    const thr = Math.max(0.2, 16 / (view.scale || 60));
    let best = null, bd = thr;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ex = b[0] - a[0], ey = b[1] - a[1];
      const L2 = ex * ex + ey * ey;
      if (L2 < 1e-9) continue;
      let t = ((x - a[0]) * ex + (y - a[1]) * ey) / L2;
      if (t < -0.02 || t > 1.02) continue;
      t = Math.max(0, Math.min(1, t));
      const qx = a[0] + ex * t, qy = a[1] + ey * t;
      const d = Math.hypot(x - qx, y - qy);
      if (d >= bd) continue;
      let nx = ey, ny = -ex;
      const nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      if ((x - qx) * nx + (y - qy) * ny < 0) { nx = -nx; ny = -ny; }
      bd = d;
      best = { qx: qx, qy: qy, nx: nx, ny: ny };
    }
    if (!best) return null;
    const gap = 4 / (view.scale || 60);
    return {
      x: +(best.qx + best.nx * gap).toFixed(2),
      y: +(best.qy + best.ny * gap).toFixed(2),
      wx: +best.qx.toFixed(2), wy: +best.qy.toFixed(2),
    };
  }
  function toggleCableMode(force) {
    cableOn = force !== undefined ? force : !cableOn;
    const bcB = $("btnCable");
    if (bcB) bcB.classList.toggle("accent", cableOn);
    if (cableOn) {
      selCable = ""; selId = null; cabDraw = null;
      buildInspector();
      els.plan.style.cursor = "crosshair";
      toast("🔌 Câble : glissez pour tracer — les points s'aimantent aux murs (Maj = hors aimant) — Échap ou 🔌 pour quitter");
    } else {
      cabDraw = null;
      els.plan.style.cursor = "";
    }
    requestRender();
  }
  function finishCabDraw() {
    const cd = cabDraw;
    cabDraw = null;
    if (!cd || cd.pts.length < 2) { requestRender(); return; }
    const pts = rdpSimplify(cd.pts, 0.12).map(p => [+p[0].toFixed(2), +p[1].toFixed(2)]);
    let d = 0;
    for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d < 0.3) { requestRender(); return; }   /* trop court : annulé */
    /* R21 : extrémités ancrées sur la face du mur (Blush ba) — la fiche
       se pose contre le mur quand elle est tracée près de celui-ci */
    const w0 = wallSnap(pts[0][0], pts[0][1]);
    if (w0) pts[0] = [w0.x, w0.y];
    const w1 = wallSnap(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    if (w1) pts[pts.length - 1] = [w1.x, w1.y];
    const e0 = snapElAt(pts[0][0], pts[0][1]);
    const e1 = snapElAt(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    History.push(S);
    const cab = {
      id: DATA.uid(), pts,
      from: e0 ? e0.id : "",
      to: e1 && (!e0 || e1.id !== e0.id) ? e1.id : "",
      hide: false, kind: "cord",
    };
    S.cables.push(cab);
    selCable = cab.id; selId = "";
    afterChange(true); buildInspector(); requestRender();
    const cp = DATA.cordPlan(S);
    const run = cp.runs.find(r => r.el.id === (e1 && e1.kind === "light" ? e1.id : ""));
    toast("Câble tracé : " + d.toFixed(1).replace(".", ",") + " m"
      + (run ? " → " + run.cords.map(n => n + " m").join(" + ") + " de rallonge" : "")
      + (e1 && e1 !== e0 ? " → " + e1.name : ""));
  }
  function deleteCable(c) {
    History.push(S);
    S.cables = S.cables.filter(k => k.id !== c.id);
    if (selCable === c.id) { selCable = ""; buildInspector(); }
    afterChange(true); requestRender();
    toast("Câble supprimé");
  }
  /* Poignée sous le pointeur (≤ 10 px) : index du point, sinon −1 */
  function cabHandleHit(px, py, cab) {
    for (let i = 0; i < cab.pts.length; i++) {
      const q = w2s(cab.pts[i][0], cab.pts[i][1]);
      if (Math.hypot(px - q.x, py - q.y) <= 10) return i;
    }
    return -1;
  }

  /* ── Murs courbes (P4c) : mode tracé ───────────────────────────────
     Lancé depuis la modale Plateau ; les clics sur le plan empilent des
     points (monde), Entrée valide, Échap annule, clic sur le 1er point
     ferme. room.pts ≥ 3 → drawRoom dessine le polygone. */
  let traceOn = false, tracePts = [];
  function startTrace() {
    traceOn = true; tracePts = [];
    closeModal();
    els.plan.style.cursor = "crosshair";
    toast("Tracé des murs : cliquez pour poser les points — Entrée valide, Échap annule");
    requestRender();
  }
  function finishTrace() {
    traceOn = false;
    els.plan.style.cursor = "";
    if (tracePts.length >= 3) {
      History.push(S);
      S.room.pts = tracePts.map(p => [p[0], p[1]]);
      afterChange(true);
      toast("Murs tracés : " + tracePts.length + " points");
    } else {
      toast("Tracé annulé (3 points minimum)");
    }
    tracePts = [];
    requestRender();
  }
  function cancelTrace() {
    traceOn = false; tracePts = [];
    els.plan.style.cursor = "";
    requestRender();
  }

  /* ── Menu contextuel ── */
  function onPlanContext(ev) {
    ev.preventDefault();
    if (mode3d || modeRadar) return;
    const r = els.plan.getBoundingClientRect();
    const px = ev.clientX - r.left, py = ev.clientY - r.top;
    const hit = hitTest(px, py) || (selId && S.elements.find(e => e.id === selId));
    if (!hit) { drag = null; return; }
    selId = hit.id; buildInspector(); requestRender();
    showCtx(ev.clientX, ev.clientY, hit);
  }
  function showCtx(mx, my, el) {
    const m = els.ctxMenu;
    m.innerHTML = "";
    const btn = (label, fn, cls) => {
      const b = document.createElement("button");
      b.textContent = label;
      if (cls) b.className = cls;
      b.onclick = () => { closeCtx(); fn(); };
      m.appendChild(b);
    };
    btn("Dupliquer  (Ctrl+D)", () => duplicateEl(el));
    btn("Pivoter −15°", () => { History.push(S); el.rot -= 15 * D2R; afterChange(true); requestRender(); });
    btn("Pivoter +15°", () => { History.push(S); el.rot += 15 * D2R; afterChange(true); requestRender(); });
    if (el.kind === "subject") {
      btn("Afficher dans l'aperçu", () => { previewSubjectId = el.id; requestRender(); });
    }
    const sep = document.createElement("div"); sep.className = "sep"; m.appendChild(sep);
    btn("Supprimer  (Suppr)", () => deleteEl(el), "danger");
    m.classList.remove("hidden");
    const mw = m.offsetWidth, mh = m.offsetHeight;
    m.style.left = Math.min(mx, innerWidth - mw - 8) + "px";
    m.style.top = Math.min(my, innerHeight - mh - 8) + "px";
  }
  function closeCtx() { els.ctxMenu.classList.add("hidden"); }
  document.addEventListener("pointerdown", ev => {
    if (!els.ctxMenu.classList.contains("hidden") && !els.ctxMenu.contains(ev.target)) closeCtx();
  }, true);

  function duplicateEl(el) {
    History.push(S);
    const copy = JSON.parse(JSON.stringify(el));
    copy.id = DATA.uid();
    copy.x = +(el.x + 0.45).toFixed(2);
    copy.y = +(el.y + 0.45).toFixed(2);
    S.elements.push(copy);
    selId = copy.id;
    afterChange(true); buildInspector(); requestRender();
    toast("Dupliqué");
  }
  function deleteEl(el) {
    History.push(S);
    S.elements = S.elements.filter(e => e.id !== el.id);
    /* Audit (c) : références orphelines — liaison sujet→caméra,
       cadrages (shots) de la caméra supprimée, couplage pied⇄
       réflecteur, sujet affiché dans l'aperçu */
    if (el.kind === "camera") {
      for (const sb of S.elements) if (sb.kind === "subject" && sb.camId === el.id) sb.camId = "";
      if (Array.isArray(S.shots)) S.shots = S.shots.filter(q => q.camId !== el.id);
    }
    if (el.kind === "gear") {
      for (const o of S.elements) {
        if (o.standId === el.id) o.standId = "";
        if (o.holdId === el.id) o.holdId = "";
      }
    }
    if (previewSubjectId === el.id) previewSubjectId = null;
    if (selId === el.id) { selId = null; buildInspector(); }
    afterChange(true); requestRender();
    toast(el.name + " supprimé");
  }

  /* ══════════ Mode client (2026-12-20) ══════════
     Masque tout le chrome, ne laisse que le plan en plein écran pour
     présenter au client. Touche C ou bouton flottant pour sortir. */
  let clientMode = false;
  function setClient(on) {
    clientMode = on === undefined ? !clientMode : !!on;
    document.body.classList.toggle("client", clientMode);
    requestRender();
    toast(clientMode ? "Mode client — C pour quitter" : "Mode édition");
  }

  /* ══════════ Clavier ══════════ */
  function bindKeyboard() {
    window.addEventListener("keydown", ev => {
      const tag = document.activeElement && document.activeElement.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (ev.code === "Space" && !typing) { spaceDown = true; els.plan.style.cursor = "grab"; ev.preventDefault(); }
      if (typing) {
        if (ev.key === "Escape") document.activeElement.blur();
        return;
      }
      /* P4c : tracé de murs en cours — Entrée valide, Échap annule,
         le reste des raccourcis est mis en attente */
      if (traceOn) {
        if (ev.key === "Enter") { ev.preventDefault(); finishTrace(); }
        else if (ev.key === "Escape") { ev.preventDefault(); cancelTrace(); }
        return;
      }
      /* Audit regard extérieur (#14) : modale ouverte → seuls Échap (fermer)
         et la saisie dans ses champs passent ; sans ça, Suppr/R/flèches/G…H
         agissaient sur l'élément sélectionné DERRIÈRE la modale. */
      if (!els.modalRoot.classList.contains("hidden") && ev.key !== "Escape") return;

      const ctrl = ev.ctrlKey || ev.metaKey;

      if (ctrl && ev.key.toLowerCase() === "z") { ev.preventDefault(); doUndo(ev.shiftKey); return; }
      if (ctrl && (ev.key.toLowerCase() === "y" || (ev.shiftKey && ev.key.toLowerCase() === "z"))) { ev.preventDefault(); doRedo(); return; }
      if (ctrl && ev.key.toLowerCase() === "s") { ev.preventDefault(); saveNow(); toast("Scène sauvegardée"); return; }
      if (ctrl && ev.key.toLowerCase() === "d") {
        const el = selId && S.elements.find(e => e.id === selId);
        if (el) { ev.preventDefault(); duplicateEl(el); }
        return;
      }

      const el = selId && S.elements.find(e => e.id === selId);
      switch (ev.key) {
        case "Delete": case "Backspace":
          /* R19 : câble sélectionné → on l'efface ; sinon l'élément */
          if (selCable) {
            const cabK = (S.cables || []).find(k => k.id === selCable);
            if (cabK) { ev.preventDefault(); deleteCable(cabK); break; }
          }
          if (el) deleteEl(el);
          break;
        case "Escape":
          if (!els.ctxMenu.classList.contains("hidden")) closeCtx();
          else if (!els.modalRoot.classList.contains("hidden")) closeModal();
          else if (cableOn) toggleCableMode(false);
          else if (selCable || selId !== null) { selId = null; selCable = ""; buildInspector(); requestRender(); }
          break;
        case "ArrowLeft": case "ArrowRight": case "ArrowUp": case "ArrowDown": {
          if (!el) break;
          ev.preventDefault();
          const st = ev.shiftKey ? 0.5 : 0.1;
          History.push(S);
          if (ev.key === "ArrowLeft") el.x -= st;
          if (ev.key === "ArrowRight") el.x += st;
          if (ev.key === "ArrowUp") el.y -= st;
          if (ev.key === "ArrowDown") el.y += st;
          el.x = +el.x.toFixed(3); el.y = +el.y.toFixed(3);
          afterChange(true); requestRender();
          break;
        }
        case "r": case "R": {
          if (!el) break;
          History.push(S);
          el.rot += (ev.shiftKey ? -1 : 1) * 15 * D2R;
          afterChange(true); requestRender();
          break;
        }
        case "g": case "G": toggleSetting("grid"); break;
        case "o": case "O": toggleSetting("shadows"); break;
        case "l": case "L": toggleSetting("beams"); break;
        case "h": case "H": toggleSetting("heat"); break;
        case "t": case "T": toggleSetting("labels"); break;
        case "a": case "A": toggleSetting("angles"); break;
        case "s": case "S": if (!ctrl) toggleSetting("snap"); break;
        case "f": case "F":
          if (mode3d) { v3 = { k: 1, ox: 0, oy: 0 }; requestRender(); }
          else fitView();
          break;
        case "c": case "C": setClient(); break;
      }
    });
    window.addEventListener("keyup", ev => {
      if (ev.code === "Space") { spaceDown = false; els.plan.style.cursor = "default"; }
    });
  }

  function doUndo(forRedo) {
    const prev = forRedo ? History.redo(S) : History.undo(S);
    if (!prev) return;
    S = prev;
    /* (#9) persist (et non saveStore seul) : updatedAt + marquage sync →
       l'annulation voyage vers l'autre appareil (persist patché → markDirty) */
    Scene.persist(S, store);
    els.sceneName.value = S.name;
    /* Resynchroniser l'inspecteur après annulation/rétablir : l'élément
       sélectionné existe encore → le reconstruire. Sans ça, sliders et
       champs gardaient les valeurs d'avant l'undo alors que le canvas
       rendait déjà la scène restaurée (constaté par probe-mobile2 M3 :
       slider de rotation resté à -141° avec la lumière revenue à 127°). */
    if (selId) {
      if (S.elements.find(e => e.id === selId)) buildInspector();
      else { selId = null; buildInspector(); }
    }
    /* Audit (i) : sujet prévisualisé supprimé par l'undo → retour au repli */
    if (previewSubjectId && !S.elements.find(e => e.id === previewSubjectId && e.kind === "subject")) previewSubjectId = null;
    Render.markHeatDirty();
    syncToggles();
    requestRender();
  }
  function doRedo() { doUndo(true); }

  function toggleSetting(key) {
    S.settings[key] = !S.settings[key];
    if (key === "heat" && S.settings.heat) Render.markHeatDirty();
    syncToggles();
    afterChange(true);
    requestRender(); /* (P4b) aprèsChange ne redessine pas : sans ceci le
                        canvas ne suit le toggle qu'au prochain survol/geste */
  }
  function syncToggles() {
    $("tgGrid").classList.toggle("on", S.settings.grid);
    $("tgShadows").classList.toggle("on", S.settings.shadows);
    $("tgBeams").classList.toggle("on", S.settings.beams);
    $("tgPower").classList.toggle("on", S.settings.power);
    $("tgHeat").classList.toggle("on", S.settings.heat);
    $("tgLabels").classList.toggle("on", S.settings.labels);
    $("tgSnap").classList.toggle("on", S.settings.snap);
    $("tgAngles").classList.toggle("on", !!S.settings.angles);
    $("btnUndo").disabled = !History.canUndo();
    $("btnRedo").disabled = !History.canRedo();
  }

  /* ══════════ Barre d'outils ══════════ */
  function bindToolbar() {
    $("tgGrid").onclick = () => toggleSetting("grid");
    $("tgShadows").onclick = () => toggleSetting("shadows");
    $("tgBeams").onclick = () => toggleSetting("beams");
    $("tgPower").onclick = () => toggleSetting("power");
    $("tgHeat").onclick = () => toggleSetting("heat");
    $("tgLabels").onclick = () => toggleSetting("labels");
    $("tgSnap").onclick = () => toggleSetting("snap");
    $("tgAngles").onclick = () => toggleSetting("angles");
    $("pvFace").onclick = () => setPvMode("face");
    $("pv3d").onclick = () => setPvMode("3d");
    $("pvRadar").onclick = () => setPvMode("radar");
    $("btnRadar").onclick = () => setPvMode(modeRadar ? "face" : "radar");
    /* Badge mobile (2026-12-22) : en mode 3D/radar le plan ne sélectionne
       plus rien (panorer / vue figée) et la statusbar qui l'indiquait sur
       bureau est cachée ≤ 900 px — le badge rappelle le mode et remet
       le plan d'un tap. */
    els.modeBadge.onclick = () => setPvMode("face");
    /* Ratio d'image dans le visualisateur : pilote la caméra liée
       (ou relie la première caméra du plateau si aucune n'est liée) */
    const pvA = els.pvAspect;
    for (const a of DATA.ASPECTS) {
      const o = document.createElement("option");
      o.value = a.id; o.textContent = a.name; /* (#11) le nom lisible, comme à l'inspecteur */
      pvA.appendChild(o);
    }
    pvA.onchange = () => {
      const subj = currentSubject();
      let cam = subj && subj.camId
        ? S.elements.find(e => e.id === subj.camId && e.kind === "camera") : null;
      if (!cam) {
        const cams = S.elements.filter(e => e.kind === "camera");
        if (!cams.length) return;
        cam = cams[0];
      }
      /* (#1) History.push AVANT les mutations (contrat scene.js:277) —
         avant, le push suivant subj.camId laissait un undo no-op */
      History.push(S);
      if (subj && subj.camId !== cam.id) subj.camId = cam.id;
      cam.aspect = pvA.value;
      afterChange(true); buildInspector(); requestRender();
    };
    $("btnUndo").onclick = () => doUndo(false);
    $("btnRedo").onclick = () => doRedo();
    $("btnZoomIn").onclick = () => { const r = els.stage.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1.25); };
    $("btnZoomOut").onclick = () => { const r = els.stage.getBoundingClientRect(); zoomAt(r.width / 2, r.height / 2, 1 / 1.25); };
    $("btnZoomFit").onclick = fitView;
    /* Sauvegarde immédiate (2026-12-20) : le persist automatique passe par
       un debounce de 900 ms ; le bouton (et Ctrl+S) écrit sans attendre. */
    $("btnSave").onclick = () => { saveNow(); toast("Scène sauvegardée"); };
    /* ☁ Sync Firebase (item 7) : la scène courante est poussée (persist
       patché, debounce 2 s) et tirée (sondage 15 s + boot + boutons) */
    $("btnSync").onclick = () => { renderSyncModal(); openModal("modalSync"); };
    Sync.bind({
      currentScene: () => S,
      currentId: () => S.id,
      sceneById: id => store.scenes[id],
      scenes: () => store.scenes,   /* R18 : le Gist fait voyager TOUTES les scènes */
      applyRemote: applyRemoteScene,
    });
    Sync.start();
    $("btnScenes").onclick = () => { renderSceneList(); renderPlotList(); openModal("modalScenes"); };
    $("btnRoom").onclick = () => { renderRoomModal(); openModal("modalRoom"); };
    $("btnMeter").onclick = () => {
      meterOn = !meterOn;
      $("btnMeter").classList.toggle("on", meterOn);
      els.plan.style.cursor = meterOn ? "crosshair" : "";
      if (meterOn) { meterCompute(); updateMeterPanel(); }
      else { meterPt = null; meterM = null; $("meterCard").classList.add("hidden"); }
      requestRender();
    };
    $("btnShare").onclick = () => { renderShareModal(); openModal("modalShare"); };
    $("btnBilan").onclick = () => { renderBilanModal(); openModal("modalBilan"); };
    $("btnCable").onclick = () => toggleCableMode();   /* R19 : câbles tracés */
    $("btnShots").onclick = () => { renderShotsModal(); openModal("modalShots"); };
    $("btnFiche").onclick = () => { renderFicheModal(); openModal("modalFiche"); };
    $("btnDossier").onclick = () => { renderDossierModal(); openModal("modalDossier"); };
    $("btnMateriel").onclick = () => { renderMaterielModal(); openModal("modalMateriel"); };
    /* Hub Export (2026-12-21) : « Export » ouvre la modale modalExport —
       PDF, JPG/PNG, JSON et CSV au même endroit (avant : JSON seul ici,
       le reste dispersé dans cinq modales). */
    $("btnExport").onclick = () => { renderExportHub(); openModal("modalExport"); };
    $("btnExpDossierPdf").onclick = printDossier;
    $("btnExpBilanPdf").onclick = printBilan;
    $("btnExpJpgPlan").onclick = dlPlanJPG;
    $("btnExpPngPlan").onclick = dlPlanPNG;
    $("btnExpPngRadar").onclick = dlRadarPNG;
    $("btnExpJson").onclick = exportJSON;
    $("btnExpCsvPos").onclick = () => dlCSV(dlName("-positions.csv"), posCSVRows(positionRows()));
    /* Previz DMX (chantier H) : planche de patch CSV + JSON */
    $("btnExpDmxSheet").onclick = () => { const d = dmxCompute(); dlCSV(dlName("-dmx.csv"), d.rows); };
    $("btnExpDmxJson").onclick = () => { const d = dmxCompute(); dlBlob(dlName("-dmx.json"),
      new Blob([JSON.stringify(d.json, null, 1)], { type: "application/json" })); };
    /* Feuilles d'export 1/2/4-up (P4d) — planches composites PNG */
    $("btnExpSheet1").onclick = () => dlSheet(1);
    $("btnExpSheet2").onclick = () => dlSheet(2);
    $("btnExpSheet4").onclick = () => dlSheet(4);
    $("btnImport").onclick = () => $("fileImport").click();
    $("fileImport").addEventListener("change", importJSON);
    els.sceneName.addEventListener("change", () => {
      const nm = els.sceneName.value.trim() || "Sans nom";
      if (nm === S.name) return;
      History.push(S); /* (#29) le renommage s'annule comme les autres champs */
      S.name = nm;
      afterChange(true);
    });

    /* Thèmes (nuit 2026-12-20, chantier 5) : trois variantes du chrome
       persistées dans lumaplans:theme — le script inline du head a déjà
       posé data-theme avant le paint, on resynchronise pastilles + meta. */
    const THEME_BG = {
      nuit: "#131519", atelier: "#16130f", jour: "#e8eaee",
      /* P4d : palettes Blushtools — graphite (acier neutre), tungsten
         (brun-orange profond), blueprint (bleu plan, accent #5fa8ff),
         menthol (vert menthe) */
      graphite: "#101214", tungsten: "#140f0a", blueprint: "#0d1520", menthol: "#0f1512",
    };
    const applyTheme = name => {
      const t = THEME_BG[name] ? name : "nuit";
      if (t === "nuit") document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", t);
      try { localStorage.setItem("lumaplans:theme", t); } catch (e) {}
      const metaT = document.querySelector('meta[name="theme-color"]');
      if (metaT) metaT.content = THEME_BG[t];
      document.querySelectorAll("#themeGroup .theme-dot").forEach(b => b.classList.toggle("on", b.dataset.theme === t));
    };
    let thSaved = "nuit";
    try { thSaved = localStorage.getItem("lumaplans:theme") || "nuit"; } catch (e) {}
    applyTheme(thSaved);
    document.querySelectorAll("#themeGroup .theme-dot").forEach(b => { b.onclick = () => applyTheme(b.dataset.theme); });

    /* Polices (P4d) : 14 stacks système — équivalent hors-ligne des web
       fonts Blushtools (rotary/Saira, eurobeat/Michroma, vfd/Doto…).
       Posées en inline sur <html> : la variable --font de app.css les
       consomme partout. Persistées lumaplans:font (id) + lumaplans:fontStack
       (valeur, relue par le script inline du head avant le paint). */
    const FONTS = [
      ["sys", "Système (défaut)", ""],
      ["grotesk", "Grotesque", "system-ui, 'Segoe UI', Roboto, sans-serif"],
      ["humanist", "Humaniste", "'Segoe UI', Optima, Candara, 'Trebuchet MS', sans-serif"],
      ["cond", "Condensée", "'Arial Narrow', 'Segoe UI', sans-serif"],
      ["round", "Arrondie", "'Arial Rounded MT Bold', 'Segoe UI', system-ui, sans-serif"],
      ["slab", "Slab", "Rockwell, 'Roboto Slab', Georgia, serif"],
      ["serif", "Sérif", "Georgia, 'Times New Roman', serif"],
      ["mono", "Monospace", "'Cascadia Code', Consolas, 'Courier New', monospace"],
      ["rotary", "Rotary (Saira)", "'Saira', 'Oswald', 'Arial Narrow', sans-serif"],
      ["eurobeat", "Eurobeat (Michroma)", "Michroma, 'Barlow Semi Condensed', 'Segoe UI', sans-serif"],
      ["vfd", "VFD (Doto)", "'Doto', 'Chakra Petch', 'Share Tech Mono', monospace"],
      ["emotion", "Émotion (Jura)", "Jura, 'Azeret Mono', 'Segoe UI', sans-serif"],
      ["vmu", "VMU (Pixelify)", "'Pixelify Sans', Silkscreen, monospace"],
      ["pc98", "PC-98 (DotGothic)", "'DotGothic16', 'MS Gothic', monospace"],
    ];
    const fontSel = $("fontSel");
    if (fontSel) {
      fontSel.innerHTML = FONTS.map(f => '<option value="' + f[0] + '">' + esc(f[1]) + "</option>").join("");
      let fSaved = "";
      try { fSaved = localStorage.getItem("lumaplans:font") || ""; } catch (e) {}
      if (!FONTS.some(f => f[0] === fSaved)) fSaved = "sys";
      const applyFont = id => {
        const f = FONTS.find(x => x[0] === id);
        if (f && f[2]) document.documentElement.style.setProperty("--font", f[2]);
        else document.documentElement.style.removeProperty("--font");
        try {
          localStorage.setItem("lumaplans:font", id);
          localStorage.setItem("lumaplans:fontStack", f && f[2] ? f[2] : "");
        } catch (e) {}
      };
      applyFont(fSaved);
      fontSel.value = fSaved;
      fontSel.onchange = () => applyFont(fontSel.value);
    }

    /* Mode client (2026-12-20) */
    $("btnClient").onclick = () => setClient(true);
    $("btnClientExit").onclick = () => setClient(false);
    /* Onglets terrain (D6) */
    $("tabPal").onclick = () => setTab("pal");
    $("tabScenes").onclick = () => setTab("scenes");
    $("tabInsp").onclick = () => setTab("insp");

    /* Bouton d'installation PWA (2026-12-20) : n'apparaît que si le
       navigateur signale beforeinstallprompt (Chrome/Edge, HTTPS). */
    let deferredPrompt = null;
    window.addEventListener("beforeinstallprompt", ev => {
      ev.preventDefault();
      deferredPrompt = ev;
      $("btnInstall").classList.remove("hidden");
    });
    $("btnInstall").onclick = () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      Promise.resolve(deferredPrompt.userChoice).catch(() => {});
      deferredPrompt = null;
      $("btnInstall").classList.add("hidden");
    };

    /* Raccourcis du manifeste → paramètres d'URL (2026-12-20) */
    try {
      const qp = new URLSearchParams(location.search);
      if (qp.get("new") === "1") $("btnNewScene").click();
      else if (qp.get("scenes") === "1") $("btnScenes").click();
      else if (qp.get("bilan") === "1") $("btnBilan").click();
      else if (qp.get("shots") === "1") $("btnShots").click();
      else if (qp.get("fiche") === "1") $("btnFiche").click();
      else if (qp.get("materiel") === "1") $("btnMateriel").click();
      else if (qp.get("radar") === "1") setPvMode("radar");
      /* ?syncdb= & syncsecret= : config envoyée par l'autre appareil via le
         bouton « 📱 Envoyer au téléphone » de la modale ☁ (sync simplifiée,
         2026-12-22) — posée, activée, puis l'URL est nettoyée.
         R18 : provider Gist — ?syncprovider=gist&synctoken=&syncgist=. */
      const pdb = qp.get("syncdb"), psc = qp.get("syncsecret");
      const ptok = qp.get("synctoken"), pgist = qp.get("syncgist");
      const pkv = qp.get("synckv"), pkey = qp.get("synckey");
      if (qp.get("syncprovider") === "kv" && pkv && pkey) {
        /* R19 : clé simple kvdb — bucket + clé saisis tout seuls */
        Sync.setConfig({ provider: "kv", kvBucket: pkv, kvKey: pkey, on: true });
        history.replaceState(null, "", location.pathname);
        toast("☁ Sync clé configurée depuis le lien");
      } else if (qp.get("syncprovider") === "gist" && ptok) {
        Sync.setConfig({ provider: "gist", token: ptok, gistId: pgist || "", on: true });
        history.replaceState(null, "", location.pathname);
        toast("☁ Sync Gist configurée depuis le lien");
      } else if (pdb && psc) {
        Sync.setConfig({ db: pdb, secret: psc, on: true });
        history.replaceState(null, "", location.pathname);
        toast("☁ Sync configurée depuis le lien");
      }
    } catch (e) {}

    syncToggles();
  }

  /* Onglets Sujet / 3D / Radar : la vue 3D et le radar (§5.9) prennent
     l'écran principal ; le radar est figé (auto-cadré, sans interaction) */
  function setPvMode(m) {
    mode3d = m === "3d";
    modeRadar = m === "radar";
    $("pvFace").classList.toggle("on", !mode3d && !modeRadar);
    $("pv3d").classList.toggle("on", mode3d);
    $("pvRadar").classList.toggle("on", modeRadar);
    if (mode3d) {
      v3 = { k: 1, ox: 0, oy: 0 };
      els.plan.style.cursor = "grab";
      els.hint.classList.add("fade");
    } else {
      els.plan.style.cursor = "default";
    }
    els.modeBadge.textContent = mode3d ? "↩ Vue 3D — revenir au plan"
      : modeRadar ? "↩ Radar — revenir au plan" : "";
    els.modeBadge.classList.toggle("show", mode3d || modeRadar);
    window.__radar = { on: modeRadar };   // sonde (§5.9)
    if (mode3d || modeRadar) window.__comp = null;   // boussole = plan 2D (chantier C)
    requestRender();
  }

  function saveNow() { Scene.persist(S, store); }

  function afterChange(structural) {
    if (structural) { Render.markHeatDirty(); Render.markShadowsDirty(); } /* audit (j) */
    syncToggles();
    clearTimeout(persistTimer);
    persistTimer = setTimeout(() => Scene.persist(S, store), 900);
  }

  /* ── Exports multi-formats (2026-12-20) ────────────────────────────
     dlBlob / dlText / dlCSV : téléchargements (CSV = BOM UTF-8 + séparateur
     « ; » pour Excel FR) ; dlPlanPNG / dlRadarPNG : captures du canvas
     #plan ; printZone : remplit une zone @media print puis window.print()
     → « Imprimer » / « Enregistrer au format PDF » du navigateur.
     Onglets exportables : Bilan (PDF + CSV), Cadrages (PDF + CSV),
     Fiche (PDF + PNG), Matériel (PDF + CSV), Radar (PNG), Dossier
     technique (PDF + PNG plan + PNG radar + CSV positions), Scènes (JSON).
     Hub « Export » (toolbar, 2026-12-21) : la modale modalExport regroupe
     PDF Dossier/Bilan, JPG+PNG plan, PNG radar, JSON scène, CSV positions. */
  function dlBlob(name, blob) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast("Export : " + name);
  }
  const sceneSlug = () => (S.name.toLowerCase().replace(/[^\w\-]+/gi, "-")
    .replace(/^-+|-+$/g, "") || "scene");
  /* Nom des fichiers exportés (2026-12-21, chantier nommage) : préfixe
     « lightonset- » — le nom de l'appli (avant : « lumaplan- », l'ancien
     nom du projet) — + slug de la scène + suffixe de type. */
  const dlName = sfx => "lightonset-" + sceneSlug() + sfx;
  function dlText(name, text, mime) {
    /* BOM U+FEFF : compatible Excel FR (séparateur « ; ») */
    dlBlob(name, new Blob(["﻿" + text], { type: (mime || "text/csv") + ";charset=utf-8" }));
  }
  const csvCell = v => {
    const s = String(v == null ? "" : v);
    return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  function dlCSV(name, rows) {
    dlText(name, rows.map(r => r.map(csvCell).join(";")).join("\r\n"));
  }
  /* id passé SANS « # » (ex. « shotPrint ») — les ids sont dérivés du nom */
  function printZone(id, html) {
    let div = $(id);
    if (!div) { div = document.createElement("div"); div.id = id; document.body.appendChild(div); }
    div.innerHTML = html;
    /* (#5) body[data-pz] cible LA zone à imprimer : sans ça, @media print
       affichait les cinq zones d'un coup — les documents imprimés
       précédents se réimprimaient empilés derrière le nouveau. */
    document.body.dataset.pz = id;
    window.print();
  }
  /* Captures PNG du canvas — le plan est redessiné d'abord (le canvas peut
     afficher la vue 3D ou le radar) ; le radar redessine puis rend la main
     à la vue courante au prochain frame. */
  function grabPlanPNG(fmt, q) {
    const cv = $("plan");
    if (!cv) return "";
    Render.renderPlan(cv, S, view, { selId, hoverId: null, ghost: null });
    try { return cv.toDataURL(fmt || "image/png", q); } catch (e) { return ""; }
  }
  function dlPlanPNG() {
    const cv = $("plan");
    if (!cv) return;
    const img = grabPlanPNG();
    if (!img) return;
    const a = document.createElement("a");
    a.download = dlName(".png");
    a.href = img;
    window.__lastPng = { name: a.download, len: a.href.length };
    a.click();
    toast("Export : " + a.download);
    requestRender();
  }
  /* JPG (2026-12-21, hub Export) : renderPlan peint le fond du canvas
     (#0e1013) → canvas opaque, toDataURL("image/jpeg") direct sans
     composition. Qualité 0,92 : envoi message/mail sans perte visible. */
  function dlPlanJPG() {
    const cv = $("plan");
    if (!cv) return;
    const img = grabPlanPNG("image/jpeg", 0.92);
    if (!img) return;
    const a = document.createElement("a");
    a.download = dlName(".jpg");
    a.href = img;
    window.__lastJpg = { name: a.download, len: img.length };
    a.click();
    toast("Export : " + a.download);
    requestRender();
  }
  function grabRadarPNG() {
    const cv = $("plan");
    if (!cv) return "";
    const subjP = currentSubject();
    const infoP = subjP ? Light.faceInfo(S, subjP) : { contribs: [], key: null, fill: null, ratio: 0 };
    Render.renderRadar(cv, S, subjP, infoP);
    try { return cv.toDataURL("image/png"); } catch (e) { return ""; }
  }
  function dlRadarPNG() {
    const cv = $("plan");
    if (!cv) return;
    const img = grabRadarPNG();
    if (!img) return;
    const a = document.createElement("a");
    a.download = dlName("-radar.png");
    a.href = img;
    window.__lastRadarPng = { name: a.download, len: a.href.length };
    a.click();
    toast("Export : " + a.download);
    requestRender();
  }

  /* ── Feuilles d'export 1/2/4-up (P4d) ──
     Planches PNG composites (sémantique batch Blushtools) : chaque tuile
     est capturée depuis le canvas principal — redessinée juste avant sa
     capture — puis composée sur un canvas hors écran avec bandeau
     (scène + date) et en-tête de tuile. 1 = plan ; 2 = plan + radar ;
     4 = plan + radar + 3D + fiche texte. */
  function grab3DPNG() {
    const cv = $("plan");
    if (!cv) return "";
    const subjP = currentSubject();
    const infoP = subjP ? Light.faceInfo(S, subjP) : { contribs: [], key: null, fill: null, ratio: 0 };
    Render.renderScene3D(cv, S, subjP, infoP, v3);
    try { return cv.toDataURL("image/png"); } catch (e) { return ""; }
  }
  function sheetImg(dataUrl) {
    return new Promise(res => {
      if (!dataUrl) { res(null); return; }
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => res(null);
      im.src = dataUrl;
    });
  }
  function sheetTileFrame(ctx, x, y, w, h, title) {
    ctx.fillStyle = "#191c22";
    ctx.fillRect(x, y - 26, w, 26);
    ctx.strokeStyle = "#2c313b";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "#d7dbe2";
    ctx.font = "600 13px 'Segoe UI', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(title, x + 8, y - 8);
  }
  function sheetFiche(ctx, x, y, w, h) {
    /* Fiche texte : récapitulatif scène — salle, éléments positionnés. */
    ctx.fillStyle = "#12141a";
    ctx.fillRect(x, y, w, h);
    ctx.textAlign = "left";
    let ty = y + 28;
    const line = (s, head) => {
      if (ty > y + h - 12) return false;
      ctx.fillStyle = head ? "#d7dbe2" : "#8b93a1";
      ctx.font = (head ? "600 " : "") + "12px 'Segoe UI', sans-serif";
      ctx.fillText(s, x + 12, ty);
      ty += head ? 22 : 18;
      return true;
    };
    line("Fiche scène", true);
    line(S.name + " — " + new Date().toLocaleDateString("fr-FR"));
    line("Salle " + S.room.w + " × " + S.room.h + " m · miroir " + (S.mirrorLine || "—")
      + " · matériel × " + Math.round((S.fixtureScale || 1) * 100) + " %");
    const order = { furniture: 0, gear: 1, subject: 2, camera: 3, light: 4 };
    const elsS = [...S.elements].sort((a, b) => (order[a.kind] ?? 1) - (order[b.kind] ?? 1));
    for (let i = 0; i < elsS.length; i++) {
      const e = elsS[i];
      if (!line(DATA.KIND_LABEL[e.kind] + " · " + (e.name || e.defId)
        + " — " + e.x.toFixed(1) + ", " + e.y.toFixed(1) + " m")) {
        line("… " + (elsS.length - i) + " éléments de plus", true);
        break;
      }
    }
  }
  function dlSheet(n) {
    const TW = 1024, TH = 768, GAP = 18, PAD = 26, HEAD = 96;
    const cols = n === 1 ? 1 : 2;
    const rows = n === 4 ? 2 : 1;
    /* Captures successives depuis le canvas principal — chaque grab
       redessine avant toDataURL ; le rendu courant revient au frame suivant. */
    const planD = grabPlanPNG();
    const radarD = n >= 2 ? grabRadarPNG() : "";
    const threeD = n >= 4 ? grab3DPNG() : "";
    requestRender();
    const W = PAD * 2 + cols * TW + (cols - 1) * GAP;
    const H = HEAD + rows * (TH + 30) - 30 + PAD;
    Promise.all([sheetImg(planD), sheetImg(radarD), sheetImg(threeD)]).then(imgs => {
      const cv = document.createElement("canvas");
      cv.width = W; cv.height = H;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#0e1013";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "left";
      ctx.fillStyle = "#f0a83c";
      ctx.font = "700 20px 'Segoe UI', sans-serif";
      ctx.fillText(S.name, PAD, 32);
      ctx.fillStyle = "#8b93a1";
      ctx.font = "12px 'Segoe UI', sans-serif";
      ctx.fillText("Light on set — feuille " + n + "-up · " + new Date().toLocaleDateString("fr-FR")
        + " · salle " + S.room.w + " × " + S.room.h + " m", PAD, 52);
      const tiles = [["Plan", imgs[0]], ["Radar", imgs[1]], ["Vue 3D", imgs[2]], ["Fiche", null]];
      for (let i = 0; i < n; i++) {
        const col = i % 2, row = (i - col) / 2;
        const x = PAD + col * (TW + GAP);
        const y = HEAD + row * (TH + 30);
        sheetTileFrame(ctx, x, y, TW, TH, tiles[i][0]);
        const im = tiles[i][1];
        if (im) {
          const k = Math.min(TW / im.width, TH / im.height);
          const iw = im.width * k, ih = im.height * k;
          ctx.drawImage(im, x + (TW - iw) / 2, y + (TH - ih) / 2, iw, ih);
        } else {
          sheetFiche(ctx, x, y, TW, TH);
        }
      }
      const url = cv.toDataURL("image/png");
      const a = document.createElement("a");
      a.download = dlName("-feuille" + n + ".png");
      a.href = url;
      window.__lastSheet = { name: a.download, len: url.length };
      a.click();
      toast("Export : " + a.download);
    });
  }

  /* ── Export / Import / Partage ── */
  function exportJSON() {
    /* (#16) même slug que les PNG/CSV : sceneSlug() */
    dlBlob(dlName(".json"),
      new Blob([JSON.stringify(S, null, 1)], { type: "application/json" }));
  }
  function importJSON(ev) {
    const f = ev.target.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const sc = Scene.sanitize(JSON.parse(rd.result));
        if (!sc) throw new Error("format");
        History.reset(sc);
        S = sc;
        store.scenes[S.id] = S;
        store.current = S.id;
        Scene.persist(S, store);
        els.sceneName.value = S.name;
        selId = null;
        Render.markHeatDirty();
        syncToggles(); buildInspector(); fitView(); requestRender();
        toast("Scène importée : " + S.name);
      } catch (e) { toast("Import impossible — JSON invalide"); }
    };
    rd.readAsText(f);
    ev.target.value = "";
  }
  function renderShareModal() {
    const link = location.href.split("#")[0] + "#d=" + Scene.encode(S);
    $("shareLink").value = link;
    $("shareMsg").textContent = "";
  }

  /* ══════════ Modales ══════════ */
  let openModalId = null;
  function openModal(id) {
    els.modalRoot.classList.remove("hidden");
    els.modalRoot.querySelectorAll(".modal").forEach(m => m.classList.add("hidden"));
    $(id).classList.remove("hidden");
    openModalId = id;
  }
  function closeModal() { els.modalRoot.classList.add("hidden"); openModalId = null; }
  function bindModals() {
    els.modalRoot.addEventListener("pointerdown", ev => { if (ev.target === els.modalRoot) closeModal(); });
    document.querySelectorAll(".modal-close").forEach(b => b.onclick = closeModal);
    $("btnNewScene").onclick = () => {
      const ns = Scene.newScene("Scène " + (Object.keys(store.scenes).length + 1));
      History.reset(ns);
      S = ns;
      store.scenes[ns.id] = ns; store.current = ns.id;
      Scene.persist(S, store);
      els.sceneName.value = S.name;
      selId = null; previewSubjectId = null;
      Render.markHeatDirty(); syncToggles(); buildInspector(); fitView(); requestRender();
      closeModal(); toast("Nouvelle scène");
    };
    $("btnCopyLink").onclick = () => copyText($("shareLink").value, "Lien copié");
    $("btnCopyJson").onclick = () => copyText(JSON.stringify(S), "JSON copié");
    $("btnPlotSave").onclick = savePlotPreset; /* chantier E : bibliothèque */
  }
  function copyText(t, msg) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
      .then(() => toast(msg))
      .catch(() => {
        const ta = document.createElement("textarea");
        ta.value = t; document.body.appendChild(ta); ta.select();
        document.execCommand("copy"); ta.remove();
        toast(msg);
      });
  }

  function renderSceneList() {
    const list = $("sceneList");
    list.innerHTML = "";
    const scenes = Object.values(store.scenes).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (!scenes.length) {
      list.innerHTML = '<div class="hint">Aucune scène enregistrée.</div>';
      return;
    }
    for (const sc of scenes) {
      const card = document.createElement("div");
      card.className = "scene-card" + (sc.id === S.id ? " current" : "");
      const nl = sc.elements.filter(e => e.kind === "light").length;
      const date = new Date(sc.updatedAt || sc.createdAt || Date.now());
      card.innerHTML =
        '<div class="sc-info"><div class="sc-name">' + esc(sc.name) + (sc.id === S.id ? "  <span class='hint'>(ouverte)</span>" : "") + "</div>"
        + '<div class="sc-meta">' + sc.elements.length + " élém. · " + nl + " lumières · " + sc.room.w + "×" + sc.room.h + " m · "
        + date.toLocaleDateString("fr-FR") + " " + date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) + "</div></div>"
        + '<div class="sc-btns"></div>';
      const btns = card.querySelector(".sc-btns");
      const mk = (label, fn, cls) => {
        const b = document.createElement("button");
        b.textContent = label;
        if (cls) b.className = cls;
        b.onclick = fn;
        btns.appendChild(b);
      };
      if (sc.id !== S.id) mk("Ouvrir", () => {
        S = sc; store.current = sc.id; Scene.saveStore(store);
        els.sceneName.value = S.name; selId = null; previewSubjectId = null;
        Render.markHeatDirty(); syncToggles(); buildInspector(); fitView(); requestRender(); closeModal();
        Sync.pullScene(S.id, true); /* item 7 : rattrapage si l'autre appareil a bougé */
      });
      mk("Doublon", () => {
        const cp = JSON.parse(JSON.stringify(sc));
        cp.id = "sc-" + Date.now().toString(36); cp.name = sc.name + " (copie)";
        cp.updatedAt = Date.now();
        store.scenes[cp.id] = cp; Scene.saveStore(store);
        /* (#8) la copie voyage aussi : push direct (pas persist — la scène
           courante ne change pas, seul le doublon est nouveau) */
        Sync.pushScene(cp);
        renderSceneList(); toast("Scène dupliquée");
      });
      mk("JSON", () => {
        const keep = S; S = sc; exportJSON(); S = keep;
      });
      mk("Suppr", () => {
        delete store.scenes[sc.id];
        if (store.current === sc.id) store.current = null;
        Scene.saveStore(store); renderSceneList();
        Sync.tombstone(sc.id); /* item 7 : la suppression voyage aussi */
      }, "danger");
      list.appendChild(card);
    }
  }

  /* ── Bibliothèque de light plots (chantier E, 2026-12-25) ──
     Gabarits intégrés (Scene.PLOTS) + presets utilisateurs
     (store.presets, LOCALS : pas de Sync Firebase — l'export JSON de la
     scène reste le canal d'échange entre appareils). */
  function renderPlotList() {
    const list = $("plotList");
    list.innerHTML = "";
    store.presets = store.presets || {};
    const mkBtn = (label, fn, cls, attrKey, attrV) => {
      const b = document.createElement("button");
      b.textContent = label;
      if (cls) b.className = cls;
      if (attrKey) b.dataset[attrKey] = attrV;
      b.onclick = fn;
      return b;
    };
    const card = (title, meta, btns) => {
      const c = document.createElement("div");
      c.className = "scene-card";
      c.innerHTML = '<div class="sc-info"><div class="sc-name">' + esc(title) + "</div>"
        + '<div class="sc-meta">' + esc(meta) + "</div></div><div class=\"sc-btns\"></div>";
      const bs = c.querySelector(".sc-btns");
      btns.forEach(b => bs.appendChild(b));
      list.appendChild(c);
    };
    const sec = txt => {
      const h = document.createElement("div");
      h.className = "bil-sec";
      h.textContent = txt;
      list.appendChild(h);
    };
    sec("Bibliothèque de light plots");
    for (let i = 0; i < Scene.PLOTS.length; i++) {
      const p = Scene.PLOTS[i];
      const n = p.build().elements.length;
      card(p.name, p.desc + " · " + n + " élém.", [
        mkBtn("Appliquer", () => applyPlotScene(p.build(), "Plot appliqué : " + p.name), "mbtn", "plot", String(i)),
      ]);
    }
    const prs = Object.values(store.presets).sort((a, b) => (b.at || 0) - (a.at || 0));
    sec("Vos presets (" + prs.length + ")");
    if (!prs.length) {
      const h = document.createElement("div");
      h.className = "hint";
      h.textContent = "Aucun preset — ouvrez une scène puis « Enregistrer la scène comme plot… ».";
      list.appendChild(h);
    }
    for (const pr of prs) {
      const d = new Date(pr.at || Date.now());
      card(pr.name, pr.scene.elements.length + " élém. · "
        + d.toLocaleDateString("fr-FR") + " " + d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }), [
        mkBtn("Appliquer", () => applyPlotScene(pr.scene, "Preset appliqué : " + pr.name), "mbtn", "preset", pr.id),
        mkBtn("Suppr", () => {
          delete store.presets[pr.id];
          Scene.saveStore(store);
          renderPlotList();
        }, "mbtn danger", "pdel", pr.id),
      ]);
    }
  }

  /* Applique un gabarit/preset : la scène courante est REMPLACÉE
     (nouvel id, historique réinitialisé) — idiom btnNewScene/importJSON. */
  function applyPlotScene(sc0, msg) {
    const sc = Scene.sanitize(sc0);
    if (!sc) { toast("Plot invalide"); return; }
    sc.id = "sc-" + Date.now().toString(36);
    sc.createdAt = Date.now();
    sc.updatedAt = Date.now();
    History.reset(sc);
    S = sc;
    store.scenes[S.id] = S;
    store.current = S.id;
    Scene.persist(S, store);
    els.sceneName.value = S.name;
    selId = null; previewSubjectId = null;
    Render.markHeatDirty(); syncToggles(); buildInspector(); fitView(); requestRender();
    closeModal(); toast(msg);
  }

  function savePlotPreset() {
    const nm = (prompt("Nom du plot", S.name) || "").trim();
    if (!nm) return;
    store.presets = store.presets || {};
    const id = "pr-" + Date.now().toString(36);
    store.presets[id] = { id, name: nm, at: Date.now(), scene: JSON.parse(JSON.stringify(S)) };
    Scene.saveStore(store);
    renderPlotList();
    toast("Plot enregistré : " + nm);
  }

  /* ══════════ Synchronisation Firebase (item 7, 2026-12-20) ══════════
     Application d'une scène distante (LWW décidé dans sync.js) :
     scene → sanitize → store ; si c'est la scène courante, reconstruction
     complète. saveStore (pas persist) : l'horodatage distant est conservé
     tel quel — aucun PUSH de retour, pas de boucle. Tombstone → retrait
     (repli sur la scène la plus récente, sinon nouvelle scène). */
  function applyRemoteScene(id, remoteScene) {
    if (remoteScene === null) {
      delete store.scenes[id];
      if (store.current === id) {
        const rest = Object.values(store.scenes).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        if (rest.length) { S = rest[0]; store.current = S.id; }
        else { S = Scene.newScene("Scène 1"); store.scenes[S.id] = S; store.current = S.id; }
        els.sceneName.value = S.name; selId = null; previewSubjectId = null;
        History.reset(S);
        Render.markHeatDirty(); syncToggles(); buildInspector(); fitView(); requestRender();
      }
      Scene.saveStore(store);
      if (openModalId === "modalScenes") renderSceneList();
      toast("☁ Scène supprimée (synchronisation)");
      return;
    }
    const sc = Scene.sanitize(remoteScene);
    sc.id = id;
    store.scenes[id] = sc;
    Scene.saveStore(store);
    if (id === S.id) {
      S = sc;
      History.reset(S);
      els.sceneName.value = S.name; selId = null; previewSubjectId = null;
      Render.markHeatDirty(); syncToggles(); buildInspector(); fitView(); requestRender();
    }
    if (openModalId === "modalScenes") renderSceneList();
    toast("☁ Scène synchronisée");
  }

  function renderSyncModal() {
    const body = $("syncBody");
    const st = Sync.state();
    const hhmmss = ms => (ms ? new Date(ms).toLocaleTimeString("fr-FR") : "—");
    body.innerHTML =
      '<p class="hint">Synchronise <b>toutes vos scènes</b> entre PC et téléphone. <b>Clé simple</b> (recommandé) : votre e-mail, l’appli crée une clé de sync et vous envoie un lien de validation — cliquez-le depuis votre boîte mail, l’activation est détectée toute seule, puis copiez la clé sur l’autre appareil (ou « 📱 Envoyer au téléphone » — rien à ressaisir). <b>GitHub Gist</b> : un token de jeton personnel (scope « gist »). <b>Firebase</b> (ancienne voie) : URL de la base + secret. La synchro part dès qu’une scène est <b>sauvegardée</b> et revient toutes les 15 s.</p>'
      + '<div class="insp-row"><label>Mode</label><select id="syncProvider">'
      + '<option value="kv">Clé simple — e-mail → clé (kvdb.io)</option>'
      + '<option value="gist">GitHub Gist — token personnel</option>'
      + '<option value="firebase">Firebase (URL + secret)</option></select></div>'
      + '<div id="syncKvBox">'
      + '<div class="insp-row"><label>Votre e-mail</label><input type="email" id="syncKvEmail" autocomplete="off" placeholder="vous@exemple.com"></div>'
      + '<div class="insp-row"><label>Clé de sync</label><input type="text" id="syncKvKey" readonly placeholder="— (créée puis validée par e-mail)"></div>'
      + '<div class="insp-row"><label>Bucket</label><input type="text" id="syncKvBucket" readonly placeholder="—"></div>'
      + '<div class="insp-row"><label></label><button id="syncKvCreate" class="mbtn">☁ Créer ma clé de sync</button></div>'
      + '</div>'
      + '<div id="syncGistBox">'
      + '<div class="insp-row"><label>Token GitHub</label><input type="password" id="syncToken" autocomplete="off" placeholder="ghp_… ou github_pat_… (scope « gist »)"></div>'
      + '<div class="insp-row"><label>Gist</label><input type="text" id="syncGistId" readonly placeholder="— (créé à la première connexion)"></div>'
      + '</div>'
      + '<div id="syncFbBox">'
      + '<div class="insp-row"><label>URL de la base</label><input type="text" id="syncDb" placeholder="https://mon-projet-default-rtdb.firebaseio.com"></div>'
      + '<div class="insp-row"><label>Secret de sync</label><input type="text" id="syncSecret" placeholder="ex. ma-cle-de-sync"></div>'
      + '</div>'
      + '<div class="insp-row"><label>Envoyer au téléphone</label><input type="text" id="syncLink" readonly placeholder="Lien de configuration à ouvrir sur le téléphone"></div>'
      + '<div class="insp-row"><label>Activer</label><input type="checkbox" id="syncOn"></div>'
      + '<div id="syncState" class="insp-info"></div>'
      + '<div class="modal-actions" style="margin-top:12px">'
      + '<button id="syncCreate" class="mbtn">☁ Créer / connecter</button>'
      + '<button id="syncNew" class="mbtn">✚ Nouveau gist</button>'
      + '<button id="syncGen" class="mbtn">🎲 Générer</button>'
      + '<button id="syncSend" class="mbtn">📱 Envoyer au téléphone</button>'
      + '<button id="btnSyncPush" class="mbtn">⬆ Pousser maintenant</button>'
      + '<button id="btnSyncPull" class="mbtn">⬇ Tirer maintenant</button>'
      + '<span id="syncMsg" class="hint"></span></div>';
    $("syncProvider").value = st.provider === "firebase" ? "firebase" : st.provider === "kv" ? "kv" : "gist";
    $("syncToken").value = st.token || "";
    $("syncGistId").value = st.gistId || "";
    $("syncDb").value = st.db || "";
    $("syncSecret").value = st.secret || "";
    $("syncKvKey").value = st.kvKey || "";
    $("syncKvBucket").value = st.kvBucket || "";
    $("syncKvEmail").value = st.kvEmail || "";
    $("syncOn").checked = !!st.on;
    const boxes = () => {
      const pv = $("syncProvider").value;
      $("syncKvBox").style.display = pv === "kv" ? "" : "none";
      $("syncGistBox").style.display = pv === "gist" ? "" : "none";
      $("syncFbBox").style.display = pv === "firebase" ? "" : "none";
      $("syncGen").style.display = pv === "firebase" ? "" : "none";
    };
    const line = () => {
      const s2 = Sync.state();
      const pv = s2.provider;
      $("syncState").innerHTML = (s2.ready
          ? pv === "kv" ? "☁ actif — clé " + esc(s2.kvKey.slice(0, 6)) + "… (bucket " + esc(s2.kvBucket) + ")"
          : pv === "gist" && s2.gistId ? "☁ actif — gist " + esc(s2.gistId) : "☁ actif"
          : pv === "kv" ? (s2.kvKey ? "☁ en pause (cochez Activer)" : "☁ saisissez votre e-mail, puis « Créer ma clé »")
            : pv === "gist" ? (s2.token ? "☁ en pause (cochez Activer)" : "☁ token GitHub à coller")
            : (s2.db && s2.secret) ? "☁ en pause (cochez Activer)" : "☁ non configuré")
        + (s2.lastPush ? " · poussé à " + hhmmss(s2.lastPush) : "")
        + (s2.lastPull ? " · tiré à " + hhmmss(s2.lastPull) : "")
        + (s2.lastErr ? " · <span class=\"bil-warn\">⚠ " + esc(s2.lastErr) + "</span>" : "");
    };
    const applyCfg = () => {
      const c3 = Sync.config();
      Sync.setConfig({
        provider: $("syncProvider").value,
        db: $("syncDb").value, secret: $("syncSecret").value,
        token: $("syncToken").value, gistId: $("syncGistId").value,
        kvBucket: c3.kvBucket, kvKey: c3.kvKey, kvEmail: c3.kvEmail,
        on: $("syncOn").checked,
      });
      line();
    };
    boxes();
    $("syncProvider").addEventListener("change", () => { boxes(); applyCfg(); });
    $("syncDb").addEventListener("change", applyCfg);
    $("syncSecret").addEventListener("change", applyCfg);
    $("syncToken").addEventListener("change", applyCfg);
    $("syncOn").addEventListener("change", applyCfg);
    /* ☁ Créer ma clé (R19, provider kv) : bucket kvdb.io + clé de write
       aléatoire + lien magique déclenché ; sondage d'activation toutes
       les 5 s (60 essais) — l'utilisateur clique le lien de son mail. */
    $("syncKvCreate").onclick = async () => {
      const em = $("syncKvEmail").value.trim();
      if (!em || em.indexOf("@") < 1) { $("syncMsg").textContent = "saisissez votre e-mail d'abord"; return; }
      $("syncProvider").value = "kv"; boxes();
      $("syncOn").checked = true;
      applyCfg();
      $("syncMsg").textContent = "création de la clé…";
      let r;
      try { r = await Sync.kvCreate(em); }
      catch (e) { $("syncMsg").textContent = "⚠ " + ((e && e.message) || e); line(); return; }
      $("syncKvKey").value = r.key;
      $("syncKvBucket").value = r.bucket;
      applyCfg();
      $("syncMsg").textContent = "clé créée — un lien de validation part vers " + em
        + " ; cliquez-le, l'activation sera détectée automatiquement…";
      let tries = 0;
      const iv = setInterval(async () => {
        tries++;
        if (await Sync.kvPing()) {
          clearInterval(iv);
          $("syncMsg").textContent = "clé activée ✓ — copiez-la sur votre autre appareil (ou « 📱 Envoyer au téléphone »)";
          toast("☁ Clé de sync activée");
          line();
        } else if (tries >= 60) {
          clearInterval(iv);
          $("syncMsg").textContent = "⚠ pas encore activée après 5 min — recliquez le lien du mail";
          line();
        }
      }, 5000);
      line();
    };
    /* ☁ Créer / connecter (R18) : pose le token, crée le gist secret
       (toutes les scènes locales dedans) ou vérifie une connexion. */
    $("syncCreate").onclick = async () => {
      $("syncProvider").value = "gist"; boxes();
      $("syncOn").checked = true;
      applyCfg();
      const before = Sync.config().gistId;
      $("syncMsg").textContent = "connexion au gist…";
      const r = await Sync.gistConnect($("syncToken").value);
      const after = Sync.config().gistId;
      $("syncGistId").value = after;
      $("syncMsg").textContent = r === "off"
        ? "collez d'abord un token GitHub (scope « gist »)"
        : (!before && after) ? "gist créé ✓ — toutes les scènes ont été poussées"
        : after ? "gist connecté ✓" : "…";
      line();
    };
    /* ✚ Nouveau gist : détache l'identifiant courant (le token reste) */
    $("syncNew").onclick = () => {
      $("syncGistId").value = "";
      applyCfg();
      $("syncMsg").textContent = "gist déconnecté — « Créer / connecter » en créera un nouveau";
      line();
    };
    /* 🎲 Générer un secret (Firebase, 2026-12-22) */
    $("syncGen").onclick = () => {
      $("syncSecret").value = "cle-" + Math.random().toString(36).slice(2, 10);
      applyCfg();
      line();
    };
    /* 📱 Envoyer au téléphone : lien copié dans le presse-papiers (repli :
       champ sélectionnable à copier à la main) */
    $("syncSend").onclick = async () => {
      applyCfg();
      const c2 = Sync.config();
      const okSend = c2.provider === "kv" ? !!(c2.kvBucket && c2.kvKey)
        : c2.provider === "firebase" ? !!(c2.db && c2.secret) : !!c2.token;
      if (!okSend) {
        $("syncMsg").textContent = c2.provider === "kv"
          ? "créez d'abord la clé (e-mail + « Créer ma clé »)"
          : c2.provider === "firebase"
            ? "renseignez l'URL de la base et un secret d'abord"
            : "collez le token GitHub d'abord";
        return;
      }
      const link = Sync.phoneLink();
      $("syncLink").value = link;
      $("syncLink").select();
      let copied = false;
      try { await navigator.clipboard.writeText(link); copied = true; } catch (e) {}
      $("syncMsg").textContent = copied
        ? "lien copié — envoyez-le au téléphone et ouvrez-le"
        : "lien prêt — sélectionnez-le, copiez-le, envoyez-le au téléphone";
      toast(copied ? "📱 Lien de sync copié" : "📱 Lien de sync prêt");
      line();
    };
    $("btnSyncPush").onclick = async () => {
      applyCfg();
      $("syncMsg").textContent = "poussée…";
      const r = await Sync.pushNow();
      $("syncMsg").textContent = r === "off" ? "sync éteinte ou non configurée" : "poussée ✓";
      line();
    };
    $("btnSyncPull").onclick = async () => {
      applyCfg();
      $("syncMsg").textContent = "tirée…";
      const r = await Sync.pullNow();
      $("syncMsg").textContent = r === "off" ? "sync éteinte ou non configurée" : "tirée ✓";
      line();
    };
    line();
  }

  /* Modale Plateau (P4c) : dimensions + finition, rotation du canvas,
     tracé de murs, photo sous-jacente (underlay) et calques. */
  function renderRoomModal() {
    const body = $("roomBody");
    const ul = S.underlay || null;
    const layNames = [];
    const layCount = new Map();
    for (const e of S.elements) {
      if (!e.layer) continue;
      if (!layCount.has(e.layer)) { layCount.set(e.layer, 0); layNames.push(e.layer); }
      layCount.set(e.layer, layCount.get(e.layer) + 1);
    }
    const hid = S.layersHidden || [];
    const deg = Math.round((S.rot || 0) * R2D);
    let layHtml = "";
    layNames.forEach((nm, i) => {
      const isHid = hid.indexOf(nm) >= 0;
      layHtml += '<div class="insp-row"><label style="flex:1">' + esc(nm) +
        ' <span class="hint">(' + layCount.get(nm) + ')</span></label>' +
        '<button class="mbtn" data-ly="' + i + '">' + (isHid ? "afficher" : "masquer") + '</button></div>';
    });
    /* Chantier D : lignes d'ouvertures (fenêtres/portes) */
    const ovList = S.room.ouvertures || [];
    const ovRows = ovList.map(o => {
      const sel = (fld, cur, opts) => '<select data-wf="' + fld + '" data-wid="' + o.id + '">'
        + opts.map(op => '<option value="' + op[0] + '"' + (op[0] === cur ? " selected" : "") + ">" + op[1] + "</option>").join("")
        + "</select>";
      return '<div class="insp-row">'
        + sel("mur", o.mur, [["n", "Haut (N)"], ["e", "Droite (E)"], ["s", "Bas (S)"], ["o", "Gauche (O)"]])
        + '<input type="range" data-wf="pos" data-wid="' + o.id + '" min="0" max="1" step="0.01" value="' + o.pos + '" style="flex:1" title="Position le long du mur">'
        + '<input type="number" data-wf="larg" data-wid="' + o.id + '" min="0.6" max="6" step="0.1" value="' + o.larg + '" style="width:56px" title="Largeur (m)">'
        + sel("type", o.type, [["fenetre", "Fenêtre"], ["porte", "Porte"]])
        + '<button class="mbtn danger" data-wdel="' + o.id + '">×</button>'
        + "</div>";
    }).join("");
    body.innerHTML =
      '<div class="insp-row"><label>Largeur (m)</label><input type="number" id="roomW" min="3" max="40" step="0.5" value="' + S.room.w + '"></div>' +
      '<div class="insp-row"><label>Profondeur (m)</label><input type="number" id="roomH" min="3" max="40" step="0.5" value="' + S.room.h + '"></div>' +
      '<div class="insp-row"><label>Finition des murs</label><select id="roomFin">' +
      '<option value="blanc">Blanc studio (ρ 0,55)</option>' +
      '<option value="grise">Gris (ρ 0,35)</option>' +
      '<option value="bois">Bois clair (ρ 0,30)</option>' +
      '<option value="noir">Noir (ρ 0,10)</option>' +
      '</select></div>' +
      '<div class="insp-row"><label>Ciel &amp; météo</label><select id="roomWx">' +
      '<option value="none">Dégagé</option>' +
      '<option value="haze">Voiles (haze)</option>' +
      '<option value="fog">Brouillard</option>' +
      '<option value="rain">Pluie (sol réfléchissant)</option>' +
      '<option value="snow">Neige (sol albédo 0,8)</option>' +
      '</select></div>' +
      '<div class="insp-row"><label>Ouvertures</label><span class="hint">fenêtres &amp; portes — jour qui entre (rectangle uniquement)</span></div>' +
      (ovRows || '<div class="insp-row"><label></label><span class="hint">Aucune ouverture.</span></div>') +
      '<div class="insp-row"><label></label><button class="mbtn" id="roomWinAdd">+ Ajouter une ouverture</button></div>' +
      '<div class="insp-row"><label>Rotation du plan</label><input type="range" id="roomRot" min="-180" max="180" step="1" value="' + deg + '" style="flex:1"><span class="hint" id="roomRotVal" style="min-width:42px;text-align:right">' + deg + '°</span></div>' +
      '<div class="insp-row"><label>Murs courbes</label><button class="mbtn" id="roomTrace">Tracer</button>' +
      (S.room.pts ? '<button class="mbtn" id="roomPtsClear">Rectangle</button>' : '') +
      '<span class="hint">' + (S.room.pts ? S.room.pts.length + " points tracés" : "polygone à la place du rectangle") + '</span></div>' +
      '<div class="insp-row"><label>Ligne miroir</label><select id="roomMirror">' +
      '<option value="">— masquée</option>' +
      '<option value="lr">Verticale (lr)</option>' +
      '<option value="ud">Horizontale (ud)</option>' +
      '<option value="shot">Axe caméra → sujet</option>' +
      '</select></div>' +
      '<div class="insp-row"><label>Échelle matériel</label><input type="range" id="roomFs" min="50" max="200" step="5" value="' + Math.round((S.fixtureScale || 1) * 100) + '" style="flex:1"><span class="hint" id="roomFsVal" style="min-width:42px;text-align:right">' + Math.round((S.fixtureScale || 1) * 100) + ' %</span></div>' +
      '<div class="insp-row"><label>Photo sous-jacente</label><input type="file" id="ulFile" accept="image/*"></div>' +
      (ul ?
        '<div class="insp-row"><label>Largeur (m)</label><input type="number" id="ulW" min="0.5" max="60" step="0.25" value="' + (ul.w || 4) + '"></div>' +
        '<div class="insp-row"><label>Opacité</label><input type="range" id="ulOp" min="10" max="100" step="5" value="' + Math.round((typeof ul.op === "number" ? ul.op : 0.55) * 100) + '" style="flex:1"></div>' +
        '<div class="insp-row"><label>Rotation (°)</label><input type="range" id="ulRot" min="-180" max="180" step="1" value="' + Math.round((ul.rot || 0) * R2D) + '" style="flex:1"></div>' +
        '<div class="insp-row"><label>Position X/Y (m)</label><input type="number" id="ulX" step="0.25" value="' + (ul.x || 0) + '"><input type="number" id="ulY" step="0.25" value="' + (ul.y || 0) + '"></div>' +
        '<div class="insp-row"><label></label><button class="mbtn" id="ulDel">Supprimer la photo</button></div>'
        : '') +
      (layNames.length ? '<div class="insp-row"><label>Calques</label><span class="hint">nom · nb · masquer/afficher (ligne « Calque » dans l\'inspecteur)</span></div>' + layHtml : '') +
      '<div class="modal-actions" style="margin-top:12px"><button class="mbtn" id="roomApply">Appliquer</button><span class="hint">Le plan est recadré après application. La finition nourrit les rebonds des murs.</span></div>';
    $("roomFin").value = S.room.fin || "blanc";
    $("roomMirror").value = S.mirrorLine || "";
    $("roomWx").value = S.weather || "none";

    /* Ciel & météo (chantier B) — immédiat : facteurs soleil/ciel,
       faisceaux rendus, renvoi du sol (pluie/neige) */
    $("roomWx").onchange = () => {
      History.push(S);
      S.weather = $("roomWx").value;
      afterChange(true); requestRender();
    };

    /* Ouvertures (chantier D) — ajout/édition/suppression ; la modale
       se re-rend pour refléter l'état (même idiom que roomPtsClear) */
    $("roomWinAdd").onclick = () => {
      History.push(S);
      if (!Array.isArray(S.room.ouvertures)) S.room.ouvertures = [];
      /* id unique même à la milliseconde près (deux clics d'affilée) */
      let nid = "o-" + Date.now().toString(36);
      while (S.room.ouvertures.some(q => q.id === nid)) nid += "x";
      S.room.ouvertures.push({ id: nid, mur: "n", pos: 0.5,
        larg: 1.4, type: "fenetre", haut: 2.2, bas: 0.9 });
      afterChange(true); renderRoomModal(); requestRender();
    };
    body.querySelectorAll("[data-wf]").forEach(el2 => {
      const fld = el2.dataset.wf, wid = el2.dataset.wid;
      const o = (S.room.ouvertures || []).find(q => q.id === wid);
      if (!o) return;
      if (el2.type === "range") {
        let pushed = false;
        el2.addEventListener("input", () => {
          if (!pushed) { History.push(S); pushed = true; }
          o.pos = +el2.value;
          requestRender();
        });
        el2.addEventListener("change", () => { pushed = false; afterChange(true); });
      } else {
        el2.addEventListener("change", () => {
          History.push(S);
          if (fld === "mur") o.mur = el2.value;
          else if (fld === "larg") o.larg = clamp(+el2.value || 1.4, 0.6, 6);
          else if (fld === "type") {
            o.type = el2.value;
            o.bas = o.type === "porte" ? 0 : 0.9;
            o.haut = o.type === "porte" ? 2.1 : 2.2;
          }
          afterChange(true); renderRoomModal(); requestRender();
        });
      }
    });
    body.querySelectorAll("[data-wdel]").forEach(b => {
      b.onclick = () => {
        History.push(S);
        S.room.ouvertures = (S.room.ouvertures || []).filter(q => q.id !== b.dataset.wdel);
        afterChange(true); renderRoomModal(); requestRender();
      };
    });

    /* Ligne miroir (P4d) */
    $("roomMirror").onchange = () => {
      History.push(S);
      S.mirrorLine = $("roomMirror").value;
      afterChange(true); requestRender();
    };

    /* Échelle matériel (P4d) — live au glissement (50 à 200 %) */
    let fsPushed = false;
    const fsEl = $("roomFs");
    fsEl.addEventListener("input", () => {
      if (!fsPushed) { History.push(S); fsPushed = true; }
      S.fixtureScale = +fsEl.value / 100;
      $("roomFsVal").textContent = fsEl.value + " %";
      requestRender();
    });
    fsEl.addEventListener("change", () => { fsPushed = false; afterChange(true); });

    /* Dimensions + recadrage */
    $("roomApply").onclick = () => {
      History.push(S);
      S.room.w = clamp(+$("roomW").value || 9, 3, 40);
      S.room.h = clamp(+$("roomH").value || 6.5, 3, 40);
      S.room.fin = $("roomFin").value;
      afterChange(true); closeModal(); fitView(); requestRender();
      toast("Plateau : " + S.room.w + " × " + S.room.h + " m");
    };

    /* Rotation du canvas — live au glissement, recadrage au relâchement */
    let rotPushed = false;
    const rrEl = $("roomRot");
    rrEl.addEventListener("input", () => {
      if (!rotPushed) { History.push(S); rotPushed = true; }
      S.rot = +rrEl.value * D2R;
      $("roomRotVal").textContent = rrEl.value + "°";
      requestRender();
    });
    rrEl.addEventListener("change", () => { rotPushed = false; afterChange(true); fitView(); });

    /* Tracé de murs */
    $("roomTrace").onclick = () => startTrace();
    if ($("roomPtsClear")) {
      $("roomPtsClear").onclick = () => {
        History.push(S);
        S.room.pts = null;
        afterChange(true); renderRoomModal(); requestRender();
        toast("Murs : rectangle");
      };
    }

    /* Photo sous-jacente — fichier → dataURL redimensionnée (1200 px max,
       localStorage + JSON scène), posée centrée dans la salle */
    $("ulFile").onchange = ev => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        const im0 = new Image();
        im0.onload = () => {
          const k = Math.min(1, 1200 / Math.max(im0.naturalWidth, im0.naturalHeight));
          const cvs = document.createElement("canvas");
          cvs.width = Math.max(1, Math.round(im0.naturalWidth * k));
          cvs.height = Math.max(1, Math.round(im0.naturalHeight * k));
          cvs.getContext("2d").drawImage(im0, 0, 0, cvs.width, cvs.height);
          History.push(S);
          const wM = +(Math.min(S.room.w, S.room.h) * 1.2).toFixed(2);
          S.underlay = {
            src: cvs.toDataURL("image/jpeg", 0.82),
            x: +((S.room.w - wM) / 2).toFixed(2), y: +((S.room.h - wM) / 2).toFixed(2),
            w: wM, rot: 0, op: 0.55,
          };
          afterChange(true); renderRoomModal(); requestRender();
          toast("Photo sous-jacente posée (centrée)");
        };
        im0.src = rd.result;
      };
      rd.readAsDataURL(f);
    };
    if (ul) {
      let ulPushed = false;
      const ulUpd = () => {
        if (!ulPushed) { History.push(S); ulPushed = true; }
        S.underlay.w = clamp(+$("ulW").value || 4, 0.5, 60);
        S.underlay.op = +$("ulOp").value / 100;
        S.underlay.rot = +$("ulRot").value * D2R;
        S.underlay.x = +$("ulX").value; S.underlay.y = +$("ulY").value;
        requestRender();
      };
      for (const id of ["ulW", "ulOp", "ulRot", "ulX", "ulY"]) {
        $(id).addEventListener("input", ulUpd);
        $(id).addEventListener("change", () => { ulPushed = false; afterChange(true); });
      }
      $("ulDel").onclick = () => {
        History.push(S);
        S.underlay = null;
        afterChange(true); renderRoomModal(); requestRender();
        toast("Photo sous-jacente supprimée");
      };
    }

    /* Calques : œil masquer/afficher */
    for (const b of body.querySelectorAll("[data-ly]")) {
      b.onclick = () => {
        const nm = layNames[+b.getAttribute("data-ly")];
        const h = S.layersHidden || (S.layersHidden = []);
        const iH = h.indexOf(nm);
        if (iH >= 0) h.splice(iH, 1); else h.push(nm);
        b.textContent = iH >= 0 ? "masquer" : "afficher";
        afterChange(true); requestRender();
      };
    }
  }

  /* Batteries en jeu (V-mount auto ou forcée, externe) par modèle :
     autonomie ≈ Wh × 90 % ÷ W, nombre pour une journée de 8 h.
     Partagées par le bilan électrique et la liste matériel. */
  function battGroupsOf(scene) {
    const m = new Map();
    for (const el of scene.elements) {
      /* Caméras (item 12) : batterie comptée seulement si choisie
         explicitement — les groupes des lumières restent inchangés
         quand aucune caméra n'a de batterie. */
      if (el.kind === "camera") {
        const dc = DATA.camById[el.defId];
        const bc = el.battId ? DATA.battById[el.battId] : null;
        if (!dc || !dc.watts || !bc) continue;
        const gc = m.get(bc.id) || { id: bc.id, name: bc.name, wh: bc.wh, kg: bc.kg, w: 0, n: 0 };
        gc.w += dc.watts; gc.n += 1;
        m.set(bc.id, gc);
        continue;
      }
      if (el.kind !== "light") continue;
      const d = DATA.lightById[el.modelId];
      const on = el.on !== false;
      const eff = on && d ? Math.round(d.watts * (el.power || 80) / 100) : 0;
      if (!eff) continue;
      const p = DATA.pwrEffOf(el);
      if (p !== "V" && p !== "B") continue;
      const b = DATA.battOf(el);
      if (!b) continue;
      const g = m.get(b.id) || { id: b.id, name: b.name, wh: b.wh, kg: b.kg, w: 0, n: 0 };
      g.w += eff; g.n += 1;
      m.set(b.id, g);
    }
    return [...m.values()].sort((a, b) => b.w - a.w).map(g => ({
      id: g.id, name: g.name, wh: g.wh, kg: g.kg, w: g.w, n: g.n,
      h: +(g.wh * 0.9 / g.w).toFixed(2), day: Math.ceil(g.w * 8 / (g.wh * 0.9)),
    }));
  }

  /* ══════════ Bilan électrique & plateau (nuit 2026-12-20) ══════════
     Secteur → ampères 230 V et circuits 16/32 A ; batterie V-mount
     98 Wh → autonomie et nombre de batteries pour une journée de 8 h.
     Checklist plateau dérivée de la scène (matériel, mobilier, lest). */
  /* Bilan électrique : calculs partagés par la modale, l'impression PDF,
     le CSV et le dossier technique (window.__bilan conservé pour les sondes).
     Batteries en jeu (V-mount auto ou forcée, externe) : par modèle,
     autonomie ≈ Wh × 90 % ÷ W et nombre pour une journée de 8 h. */
  function bilanData() {
    const lights = S.elements.filter(e => e.kind === "light");
    const rows = lights.map(el => {
      const d = DATA.lightById[el.modelId];
      const p = DATA.pwrEffOf(el);
      const nominal = d ? d.watts : 0;
      const on = el.on !== false;
      return { el, p, nominal, on, batt: DATA.battOf(el),
               eff: on ? Math.round(nominal * (el.power || 80) / 100) : 0 };
    });
    const onR = rows.filter(r => r.eff > 0);
    const sum = f => onR.filter(f).reduce((a, r) => a + r.eff, 0);
    const totS = sum(r => r.p === "S"), totV = sum(r => r.p === "V"), totP = sum(r => r.p === "P");
    const totB = sum(r => r.p === "B");
    const tot = totS + totV + totP + totB;
    const amps = totS / 230;
    const c16 = Math.floor(totS / 2944), rest16 = totS % 2944;
    const c32 = Math.floor(totS / 5888);
    /* Audit (l) : Wh réels des batteries V-mount affectées aux lumières
       (catalogue via battOf) au lieu de la constante 98 Wh ; vmDay =
       nombre de batteries pour une journée de 8 h, par lumière */
    const vmRows = onR.filter(r => r.p === "V" && r.batt);
    const vmWh = vmRows.reduce((a, r) => a + r.batt.wh, 0);
    const vmH = vmWh && totV ? vmWh * 0.9 / totV : 0;
    const vmDay = vmWh && totV ? vmRows.reduce((a, r) => a + Math.ceil(r.eff * 8 / (r.batt.wh * 0.9)), 0) : 0;
    /* Batteries caméras (item 12) : conso corps + autonomie. __bilan des
       lumières reste inchangé — le total caméras est affiché à part. */
    const camRows = S.elements
      .filter(e => e.kind === "camera" && e.battId && DATA.battById[e.battId])
      .map(el => {
        const d = DATA.camById[el.defId] || {};
        const b = DATA.battById[el.battId];
        const w = d.watts || 0;
        return { el, d, b, w, h: w ? +(b.wh * 0.9 / w).toFixed(2) : 0 };
      });
    const battGroups = battGroupsOf(S);
    /* P4b : circuits réels par source (prise, lunchbox, groupe) + chutes
       de tension + breakers — DATA.circuits */
    const circ = DATA.circuits(S);
    /* Chantier A (2026-12-25) : lux au sujet — total + rôles + T-stop depuis
       faceInfo (mêmes formules que le mètre lux : N = 2,8·√(lx/EXPO_REF) au
       1/50 s · ISO 800). Premier sujet de la scène. */
    const subj0 = S.elements.find(e => e.kind === "subject");
    let face = null;
    if (subj0) {
      const fi = Light.faceInfo(S, subj0);
      const totLux = fi.contribs.reduce((a, c) => a + (c.lux || 0), 0);
      face = {
        name: subj0.name || "Sujet", totLux,
        pct: totLux / Light.EXPO_REF * 100,
        tStop: totLux > 0 ? 2.8 * Math.sqrt(totLux / Light.EXPO_REF) : 0,
        ratio: fi.ratio, shSoft: fi.shSoft,
        parts: fi.contribs.filter(c => (c.lux || 0) > 0.05)
          .sort((a, b) => b.lux - a.lux)
          .map(c => ({
            name: c.el ? (c.el.name || "?") : (c.sky ? "Ciel ambiant" : (c.wall ? "Rebonds murs" : (c.winName || "?"))),
            role: c.role, lux: c.lux, pct: c.pct,
          })),
      };
    }
    window.__bilan = { n: rows.length, nOn: onR.length, totS, totV, totP, totB, tot,
                       amps: +amps.toFixed(2), c16, rest16, c32, vmH: +vmH.toFixed(2), vmDay,
                       batts: battGroups,
                       face: face ? { name: face.name, totLux: +face.totLux.toFixed(1), tStop: +face.tStop.toFixed(2),
                                      ratio: face.ratio === "∞" ? "∞" : +face.ratio.toFixed(2), n: face.parts.length } : null,
                       circ: { n: circ.circs.length, over: circ.circs.filter(c => c.over).length,
                               worstVd: circ.worstVd, noSource: circ.noSource } };
    return { rows, onR, totS, totV, totP, totB, tot, amps, c16, rest16, c32, vmH, vmDay, battGroups, camRows, circ, face };
  }

  function bilanContentHTML(B) {
    const { rows, onR, totS, totV, totP, totB, tot, amps, c16, rest16, c32, battGroups, camRows, circ, face } = B;
    const P_FR = { S: "Secteur 230 V", V: "V-mount", P: "Batterie intégrée", B: "Batterie externe" };
    let html = '<div class="bil-sec">Lumières — ' + onR.length + " allumée" + (onR.length > 1 ? "s" : "") + " sur " + rows.length + "</div>";
    if (!rows.length) {
      html += '<div class="hint">Aucune lumière sur le plateau.</div>';
    } else {
      html += '<table class="bil-t"><thead><tr><th>Lumière</th><th>Alimentation</th><th class="num">Nominale</th><th class="num">Intensité</th><th class="num">Conso</th></tr></thead><tbody>';
      for (const r of rows) {
        /* Modèle de batterie affiché si choisi explicitement ou si externe */
        const alim = r.batt && (r.p === "B" || r.el.battId)
          ? P_FR[r.p] + '<br><span class="hint">' + esc(r.batt.name) + "</span>"
          : P_FR[r.p];
        html += "<tr" + (r.on ? "" : ' class="bil-off"') + '><td>' + esc(r.el.name) + "</td><td>" + alim
          + '</td><td class="num">' + r.nominal + " W</td><td class=\"num\">" + (r.on ? r.el.power + " %" : "éteinte")
          + '</td><td class="num"><b>' + r.eff + " W</b></td></tr>";
      }
      html += "</tbody></table>";
    }
    html += '<div class="bil-tot">';
    /* (#32) c16 = 0 ⟹ totS < 2944 ⟹ pas de reste : branche morte retirée */
    const reste16 = c16 ? " + " + rest16 + " W de reste" : "";
    html += '<div class="card"><div class="bil-k">Secteur 230 V</div><div class="bil-v">' + totS + " W</div>"
      + '<div class="bil-s">' + (totS ? amps.toFixed(1) + " A" + (c16 ? " · " + c16 + " circuit" + (c16 > 1 ? "s" : "") + " 16 A" + reste16 : "") + (totS > 5888 ? " · " + c32 + " × 32 A" : "") : "—") + "</div></div>";
    /* Autonomie par carte : classe V-mount puis classe externe,
       groupées par modèle de batterie (Wh × 90 % ÷ W) */
    const hintOf = cls => {
      const m = new Map();
      for (const r of onR) {
        if (!r.batt || r.p !== cls) continue;
        const g = m.get(r.batt.id) || { name: r.batt.name, wh: r.batt.wh, w: 0 };
        g.w += r.eff;
        m.set(r.batt.id, g);
      }
      return [...m.values()]
        .map(g => g.name + " ≈ " + (g.wh * 0.9 / g.w).toFixed(1).replace(".", ",") + " h")
        .join(" · ");
    };
    html += '<div class="card"><div class="bil-k">Batteries V-mount</div><div class="bil-v">' + totV + " W</div>"
      + '<div class="bil-s">' + (totV ? hintOf("V") : "—") + "</div></div>";
    html += '<div class="card"><div class="bil-k">Batteries intégrées</div><div class="bil-v">' + totP + " W</div>"
      + '<div class="bil-s">' + (totP ? "sur batteries propres" : "—") + "</div></div>";
    html += '<div class="card"><div class="bil-k">Batteries externes</div><div class="bil-v">' + totB + " W</div>"
      + '<div class="bil-s">' + (totB ? hintOf("B") : "—") + "</div></div>";
    html += '<div class="card"><div class="bil-k">Total plateau</div><div class="bil-v">' + tot + " W</div>"
      + '<div class="bil-s">' + (tot ? "toutes alimentations" : "—") + "</div></div>";
    html += "</div>";
    html += '<div class="hint" style="margin-top:8px">Conso estimée = puissance constructeur × intensité. Circuits : 16 A utilisables à 80 % (2 944 W), 32 A (5 888 W). Batteries : autonomie ≈ Wh × 90 % utiles ÷ W, journée de 8 h.</div>';

    /* Chantier A (2026-12-25) : lux au sujet — éclairage du visage (total,
       ratio, T-stop, dureté des ombres + détail par source) */
    if (face) {
      const fr2 = v => String(v).replace(".", ",");
      html += '<div class="bil-sec">Sujet — illumination au visage · ' + esc(face.name) + "</div>";
      html += '<div class="bil-tot">';
      html += '<div class="card"><div class="bil-k">Visage</div><div class="bil-v">' + Math.round(face.totLux) + " lx</div>"
        + '<div class="bil-s">' + fr2(face.pct.toFixed(1)) + " % d'expo (réf. " + Light.EXPO_REF + " lx)</div></div>";
      const rrF = face.ratio === "∞" ? "∞" : face.ratio ? face.ratio.toFixed(1) + ":1" : "—";
      html += '<div class="card"><div class="bil-k">Ratio key : fill</div><div class="bil-v">' + rrF + "</div>"
        + '<div class="bil-s">' + (face.ratio === "∞" ? "pas de fill" : !face.ratio ? "pas de key" : "key " + Math.round(face.ratio) + " × fill") + "</div></div>";
      html += '<div class="card"><div class="bil-k">T-stop · 1/50 s</div><div class="bil-v">f/' + fr2(face.tStop.toFixed(1)) + "</div>"
        + '<div class="bil-s">ISO 800 · N = 2,8·√(lx/réf.)</div></div>';
      const softL = face.shSoft > 0.6 ? "douces" : face.shSoft > 0.35 ? "mi-douces" : "dures";
      html += '<div class="card"><div class="bil-k">Ombres</div><div class="bil-v">' + softL + "</div>"
        + '<div class="bil-s">dureté moy. ' + fr2(face.shSoft.toFixed(2)) + "</div></div>";
      html += "</div>";
      if (face.parts.length) {
        const ROLE = { key: "Key", fill: "Fill", rim: "Rim", bounce: "Renvoi", amb: "Amb.", front: "" };
        html += '<table class="bil-t"><thead><tr><th>Source</th><th>Rôle</th><th class="num">lx</th><th class="num">%</th></tr></thead><tbody>';
        for (const p of face.parts) {
          html += "<tr><td>" + esc(p.name) + "</td><td>" + (ROLE[p.role] || p.role || "") + '</td><td class="num">'
            + Math.round(p.lux) + '</td><td class="num">' + Math.round(p.pct) + " %</td></tr>";
        }
        html += "</tbody></table>";
      }
    }

    /* redo Blushtools P4b (2026-12-24) : circuits RÉELS par source posée —
       prise / lunchbox / groupe, charge, breaker (règle 80 %), chutes de
       tension > 3 %, sorties lunchbox > 16 A, lumières sans source */
    if (circ && (circ.circs.length || circ.noSource)) {
      const SRC_FR = { outlet: "Prise", distro: "Lunchbox", gen: "Groupe" };
      const fr = v => String(v).replace(".", ",");
      html += '<div class="bil-sec">Circuits & breakers — ' + circ.circs.length + " circuit" + (circ.circs.length > 1 ? "s" : "") + "</div>";
      if (circ.circs.length) {
        html += '<table class="bil-t"><thead><tr><th>Source</th><th class="num">Capacité</th>'
          + '<th class="num">Charge</th><th class="num">A</th><th class="num">%</th><th>Breaker</th></tr></thead><tbody>';
        for (const c of circ.circs) {
          const st = c.over ? '<b style="color:#e2725c">⚠ sauté</b>' : c.full ? "chargé" : "✓";
          html += "<tr><td>" + SRC_FR[c.kind] + " · " + esc(c.name) + "</td><td class=\"num\">" + c.cap + " A</td>"
            + '<td class="num"><b>' + c.load + " W</b></td><td class=\"num\">" + fr(c.amps) + "</td>"
            + '<td class="num">' + c.pct + " %</td><td>" + st + "</td></tr>";
        }
        html += "</tbody></table>";
      }
      for (const c of circ.circs.filter(c => c.over))
        html += '<div class="bil-warn">⚠ ' + esc(c.name) + " : " + c.load + " W (" + fr(c.amps) + " A) au-delà de "
          + c.capW + " W — breaker " + c.cap + " A sauté : répartir sur un autre circuit</div>";
      const vdW = circ.assigns.filter(a => a.vd > 3);
      if (vdW.length)
        html += '<div class="bil-warn">⚠ chute de tension > 3 % sur ' + vdW.length + " course" + (vdW.length > 1 ? "s" : "") + " : "
          + vdW.map(a => esc(a.el.name) + " (" + fr(a.run) + " m → " + fr(a.vd) + " %)").join(" · ")
          + " — rapprocher la source ou partager la charge</div>";
      const outO = circ.assigns.filter(a => a.outOver);
      if (outO.length)
        html += '<div class="bil-warn">⚠ ' + outO.length + " lumière" + (outO.length > 1 ? "s" : "")
          + " au-delà de 16 A sur une sortie de lunchbox : " + outO.map(a => esc(a.el.name)).join(" · ") + "</div>";
      if (circ.noSource)
        html += '<div class="bil-warn">⚠ ' + circ.noSource + " lumière" + (circ.noSource > 1 ? "s" : "")
          + " secteur sans câble — tracer un câble depuis une prise, un lunchbox ou un groupe (bouton 🔌 Câble)"
          + ((circ.noNames && circ.noNames.length) ? " : " + esc(circ.noNames.join(", ")) : "") + "</div>";
      const gensC = circ.circs.filter(c => c.kind === "gen");
      if (gensC.length)
        html += '<div class="hint">Groupes : ' + gensC.map(c => esc(c.name) + " · " + fr(c.amps) + " A / " + c.cap + " A").join(" · ") + "</div>";
      html += '<div class="hint" style="margin-top:6px">Capacité = règle des 80 % (cap × 230 V × 0,8). Chute de tension : 2·L·I·ρ/A (ρ cuivre 0,0175 — 2,5 mm² en rallonge, 16 mm² en feeder).</div>';
    }

    /* Batteries caméras (item 12, 2026-12-20) : affichées seulement si au
       moins une caméra a une batterie choisie — le bilan des lumières et
       ses sondes (secs.length === 2) restent inchangés sinon. */
    if (camRows.length) {
      html += '<div class="bil-sec">Caméras — batteries</div>';
      html += '<table class="bil-t"><thead><tr><th>Caméra</th><th>Batterie</th>'
        + '<th class="num">Conso corps</th><th class="num">Autonomie</th></tr></thead><tbody>';
      for (const cr of camRows) {
        html += "<tr><td>" + esc((cr.el.label ? cr.el.label + " — " : "") + (cr.d.name || cr.el.defId))
          + "</td><td>" + esc(cr.b.name) + '</td><td class="num"><b>' + cr.w + " W</b></td><td class=\"num\">"
          + cr.h.toFixed(1).replace(".", ",") + " h</td></tr>";
      }
      html += "</tbody></table>";
      html += '<div class="hint">Conso corps typique du catalogue · autonomie ≈ Wh × 90 % ÷ W.</div>';
    }

    /* Checklist plateau dérivée de la scène */
    const gear = S.elements.filter(e => e.kind === "gear");
    const furn = S.elements.filter(e => e.kind === "furniture");
    const cams = S.elements.filter(e => e.kind === "camera");
    const cnt = arr => {
      const m = new Map();
      for (const e of arr) { const k = (DATA.gearById[e.defId] || DATA.furnById[e.defId] || {}).name || e.defId; m.set(k, (m.get(k) || 0) + 1); }
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const line = arr => arr.map(([n, c]) => (c > 1 ? c + "× " : "") + esc(n)).join(" · "); /* audit (h) : esc — noms catalogue ou defId importé */
    const gearN = cnt(gear), furnN = cnt(furn);
    const STANDS = DATA.STAND_BAG_IDS; /* (#30) source unique : data.js */
    const nStand = gear.filter(e => STANDS.includes(e.defId)).length;
    const nBag = gear.filter(e => e.defId === "sandbag").length;
    html += '<div class="bil-sec">Checklist plateau — ' + gear.length + " pièce" + (gear.length > 1 ? "s" : "")
      + " de matériel, " + furn.length + " meuble" + (furn.length > 1 ? "s" : "") + ", " + cams.length + " caméra" + (cams.length > 1 ? "s" : "") + "</div>";
    html += '<div class="bil-check">';
    if (gearN.length) html += "<div><b>Matériel :</b> " + line(gearN) + "</div>";
    /* Batteries choisies sur les lumières : listing du matériel global */
    if (battGroups.length) {
      html += "<div><b>Batteries :</b> " + battGroups.map(g => (g.n > 1 ? g.n + "× " : "") + g.name
        + (g.day > 1 ? " (" + g.day + " pour 8 h)" : "")).join(" · ") + "</div>";
      const kgB = battGroups.reduce((a, g) => a + g.kg * g.n, 0);
      if (kgB > 6) html += '<div class="bil-warn">⚠ ' + kgB.toFixed(1).replace(".", ",")
        + " kg de batteries à transporter — prévoir un kit sac / répartir sur le plateau</div>";
    }
    if (furnN.length) html += "<div><b>Mobilier :</b> " + line(furnN) + "</div>";
    if (nStand && nBag < nStand) html += '<div class="bil-warn">⚠ ' + (nStand - nBag) + " pied" + (nStand - nBag > 1 ? "s" : "")
      + " sur " + nStand + " sans sac de lest (rappel : un par pied) — " + nBag + " en stock</div>";
    /* §5.10 chemins/câbles : matériel au sol qui croise un couloir caméra */
    const warnsP = Light.pathWarnings(S, (currentSubject() || {}).id || ""); /* (#28) */
    if (warnsP.length) html += '<div class="bil-warn">⚠ ' + warnsP.length + " élément" + (warnsP.length > 1 ? "s" : "")
      + " au sol sur un chemin caméra" + (warnsP.length > 1 ? "s" : "") + " : "
      + warnsP.map(wn => esc(wn.el.name) + " (" + esc(wn.cam.label || wn.cam.name || "caméra") + " → sujet)").join(" · ")
      + " — risque de marche : gaffer à plat ou longer le couloir</div>";
    if (!gearN.length && !furnN.length) html += '<div class="hint">Plateau vide à côté des lumières.</div>';
    html += "</div>";
    return html;
  }

  function bilanCSVRows(B) {
    const PF = { S: "Secteur 230 V", V: "V-mount", P: "Batterie intégrée", B: "Batterie externe" };
    const rows = [["Lumière", "Alimentation", "Nominale (W)", "Intensité", "Conso (W)"]];
    for (const r of B.rows) {
      const alim = r.batt && (r.p === "B" || r.el.battId)
        ? PF[r.p] + " (" + r.batt.name + ")" : PF[r.p];
      rows.push([r.el.name, alim, r.nominal, r.on ? r.el.power + " %" : "éteinte", r.eff]);
    }
    rows.push([]);
    rows.push(["Total secteur 230 V (W)", B.totS, B.totS ? B.amps.toFixed(1).replace(".", ",") + " A" : ""]);
    rows.push(["Batteries V-mount (W)", B.totV]);
    rows.push(["Batteries intégrées (W)", B.totP]);
    rows.push(["Batteries externes (W)", B.totB]);
    rows.push(["Total plateau (W)", B.tot]);
    for (const g of B.battGroups) {
      rows.push(["Batterie " + g.name, g.n + "×",
        "≈ " + g.h.toFixed(1).replace(".", ",") + " h", g.day + " pour 8 h"]);
    }
    for (const cr of B.camRows || []) {
      rows.push(["Caméra " + (cr.el.label || cr.d.name || cr.el.defId), cr.b.name, cr.w + " W", "",
        cr.h.toFixed(1).replace(".", ",") + " h"]);
    }
    return rows;
  }

  /* Bilan papier : zone #bilanPrint + @media print (app.css) */
  function printBilan() {
    const B = bilanData();
    let html = "<h1>Bilan électrique — " + esc(S.name) + "</h1>";
    html += '<p class="sp-meta">' + new Date().toLocaleDateString("fr-FR")
      + " · plateau " + S.room.w + " × " + S.room.h + " m · Light on set</p>";
    html += bilanContentHTML(B);
    printZone("bilanPrint", html);
  }

  function renderBilanModal() {
    const body = $("bilanBody");
    const B = bilanData();
    body.innerHTML = '<div class="modal-actions">'
      + '<button id="btnBilanPrint" class="mbtn">🖨 PDF / imprimer</button>'
      + '<button id="btnBilanCsv" class="mbtn">⬇ CSV</button>'
      + '<span class="hint">PDF : « Imprimer » puis « Enregistrer au format PDF ».</span></div>'
      + bilanContentHTML(B);
    $("btnBilanPrint").onclick = printBilan;
    $("btnBilanCsv").onclick = () => dlCSV(dlName("-bilan.csv"), bilanCSVRows(B));
  }

  /* ══════════ Shot list (§5.5, 2026-12-20) ══════════
     Cadrages par scène : nom, caméra, taille de plan, notes.
     Stockés dans la scène (S.shots) → persistés, partagés, annulables.
     « Imprimer » remplit #shotPrint (zone @media print) pour la régie. */
  const TAILLES = ["", "Gros plan", "Tête-épaules", "Buste", "Plan taille", "Américain", "Plan grand"];
  function renderShotsModal() {
    const body = $("shotsBody");
    const cams = S.elements.filter(e => e.kind === "camera");
    const subj = S.elements.find(e => e.kind === "subject");
    if (!Array.isArray(S.shots)) S.shots = [];
    window.__shots = S.shots.length;
    let html = '<div class="bil-sec">Cadrages de « ' + esc(S.name) + " » — " + S.shots.length
      + " prise" + (S.shots.length > 1 ? "s" : "") + "</div>";
    if (!S.shots.length) html += '<div class="hint">Aucun cadrage pour l\'instant — cliquez sur « + Ajouter un cadrage ».</div>';
    S.shots.forEach((q, i) => {
      html += '<div class="shot-row" data-i="' + i + '">';
      html += '<div class="shot-line"><input class="shot-nom" type="text" value="' + esc(q.nom) + '" placeholder="Prise ' + (i + 1) + ' — nom">';
      html += '<select class="shot-cam"><option value="">— Caméra —</option>';
      for (const c of cams) {
        html += '<option value="' + c.id + '"' + (c.id === q.camId ? " selected" : "") + ">"
          + esc((c.label ? c.label + " · " : "") + (c.name || "Caméra")) + "</option>";
      }
      html += "</select>";
      html += '<select class="shot-taille">';
      for (const t of TAILLES) {
        html += '<option value="' + t + '"' + (t === q.taille ? " selected" : "") + ">" + (t || "Cadrage…") + "</option>";
      }
      html += "</select>";
      html += '<button class="mbtn shot-del" title="Supprimer ce cadrage">✕</button></div>';
      html += '<input class="shot-notes" type="text" value="' + esc(q.notes) + '" placeholder="Notes (optique, mouvement, point…)">';
      html += "</div>";
    });
    html += '<div class="modal-actions" style="margin-top:10px"><button id="btnShotAdd" class="mbtn">+ Ajouter un cadrage</button>'
      + '<button id="btnShotPrint" class="mbtn">🖨 Imprimer la liste</button>'
      + '<button id="btnShotCsv" class="mbtn">⬇ CSV</button>'
      + '<span class="hint">Enregistré avec la scène · imprimable pour l\'équipe</span></div>';
    body.innerHTML = html;
    body.querySelectorAll(".shot-row").forEach(rowEl => {
      const i = +rowEl.dataset.i;
      const q = S.shots[i];
      rowEl.querySelector(".shot-nom").addEventListener("change", ev => { History.push(S); q.nom = ev.target.value; afterChange(true); });
      rowEl.querySelector(".shot-notes").addEventListener("change", ev => { History.push(S); q.notes = ev.target.value; afterChange(true); });
      rowEl.querySelector(".shot-taille").addEventListener("change", ev => { History.push(S); q.taille = ev.target.value; afterChange(true); });
      rowEl.querySelector(".shot-cam").addEventListener("change", ev => {
        History.push(S);
        q.camId = ev.target.value;
        /* Taille auto : hauteur visible au sujet pour cette caméra */
        const cam = S.elements.find(e => e.id === q.camId);
        if (cam && subj) {
          const fov = Light.fovOf(cam);
          const dd = Math.hypot(cam.x - subj.x, cam.y - subj.y);
          const auto = Light.shotSizeOf(2 * dd * Math.tan(fov.v / 2));
          /* shotSizeOf rend du minuscule ; TAILLES s'affiche en capitale —
             on normalise sur l'entrée TAILLES pour que le select matche */
          q.taille = TAILLES.find(t => t && t.toLowerCase() === auto.toLowerCase()) || auto;
          rowEl.querySelector(".shot-taille").value = q.taille;
        }
        afterChange(true);
      });
      rowEl.querySelector(".shot-del").onclick = () => { History.push(S); S.shots.splice(i, 1); afterChange(true); renderShotsModal(); };
    });
    $("btnShotAdd").onclick = () => {
      History.push(S);
      S.shots.push({
        id: "sh-" + Date.now().toString(36) + "-" + S.shots.length,
        nom: "", camId: cams.length ? cams[0].id : "", taille: "", notes: "",
      });
      afterChange(true);
      renderShotsModal();
    };
    $("btnShotPrint").onclick = printShotList;
    $("btnShotCsv").onclick = () => dlCSV(dlName("-shotlist.csv"), shotsCSVRows());
  }

  /* Shot list : table et lignes CSV partagées (impression #shotPrint,
     export CSV, dossier technique) */
  function shotsTableHTML() {
    const cams = S.elements.filter(e => e.kind === "camera");
    let html = '<table class="sp-t"><thead><tr><th>#</th><th>Prise</th><th>Caméra</th><th>Taille</th><th>Notes</th></tr></thead><tbody>';
    S.shots.forEach((q, i) => {
      const cam = S.elements.find(e => e.id === q.camId);
      html += "<tr><td>" + (i + 1) + "</td><td><b>" + esc(q.nom || "Prise " + (i + 1)) + "</b></td><td>"
        + esc(cam ? (cam.label ? cam.label + " — " + (cam.name || "") : (cam.name || "")) : "—")
        + "</td><td>" + esc(q.taille || "—") + "</td><td>" + esc(q.notes || "") + "</td></tr>";
    });
    html += "</tbody></table>";
    return html;
  }
  function shotsCSVRows() {
    const cams = S.elements.filter(e => e.kind === "camera");
    const rows = [["#", "Prise", "Caméra", "Taille", "Notes"]];
    S.shots.forEach((q, i) => {
      const cam = S.elements.find(e => e.id === q.camId);
      rows.push([i + 1, q.nom || "Prise " + (i + 1),
        cam ? (cam.label ? cam.label + " — " + (cam.name || "") : (cam.name || "")) : "—",
        q.taille || "", q.notes || ""]);
    });
    return rows;
  }
  /* Liste papier « régie » : zone #shotPrint + @media print (app.css) */
  function printShotList() {
    const cams = S.elements.filter(e => e.kind === "camera");
    let html = "<h1>Shot list — " + esc(S.name) + "</h1>";
    html += '<p class="sp-meta">' + cams.length + " caméra" + (cams.length > 1 ? "s" : "")
      + " · " + new Date().toLocaleDateString("fr-FR") + " · Light on set</p>";
    html += shotsTableHTML();
    printZone("shotPrint", html);
  }

  /* ══════════ Fiche équipe (§5.6, 2026-12-20) ══════════
     Tech print du chef électricien : vue de dessus (capture du canvas),
     table des lumières (nom, alimentation, puissance effective,
     modificateur + gel/soie, hauteur, angle au sujet + distance),
     caméras / matériel / mobilier. Impression via #fichePrint
     (@media print, app.css) ; PNG du plan en téléchargement. */
  const P_FR = { S: "230 V", V: "V-mount", P: "Batterie", B: "Batterie ext." };

  function ficheRows() {
    const lights = S.elements.filter(e => e.kind === "light");
    const subj = S.elements.find(e => e.kind === "subject");
    return lights.map(el => {
      const d = DATA.lightById[el.modelId] || {};
      const on = el.on !== false;
      const eff = on ? Math.round((d.watts || 0) * (el.power || 80) / 100) : 0;
      const mod = DATA.modById[el.modifier] || {};
      let modTxt = esc(mod.name || el.modifier || "—");
      if (el.silk) modTxt += " + soie";
      if (el.gel && el.gel !== "none") modTxt += " · " + esc((DATA.gelById[el.gel] || {}).name || el.gel);
      let hgt, ang;
      if (d.sun) {
        hgt = "az " + (el.sunAz === undefined ? 215 : el.sunAz) + "° · alt "
          + (el.sunAlt === undefined ? 35 : el.sunAlt) + "°";
        ang = "parallèle";
      } else {
        hgt = (el.height != null ? el.height : 0).toFixed(2).replace(".", ",") + " m";
        if (subj) {
          /* Angle au sujet : 0° = devant le sujet (comme relAngle faceContrib) */
          const dx = el.x - subj.x, dy = el.y - subj.y;
          const rel = (Math.atan2(dy, dx) - subj.rot) * 180 / Math.PI;
          ang = Math.round(((rel % 360) + 360) % 360) + "° · "
            + Math.hypot(dx, dy).toFixed(1).replace(".", ",") + " m";
        } else {
          ang = "—";
        }
      }
      return { el, d, on, eff, modTxt, hgt, ang, p: DATA.pwrEffOf(el), batt: DATA.battOf(el) };
    });
  }

  function ficheTableHTML(rows) {
    let html = '<table class="sp-t"><thead><tr><th>#</th><th>Lumière</th><th>Alim</th>'
      + "<th>Puissance</th><th>Modificateur</th><th>Hauteur</th><th>Angle / Dist.</th></tr></thead><tbody>";
    rows.forEach((r, i) => {
      const alim = r.batt && (r.p === "B" || r.el.battId)
        ? P_FR[r.p] + ' <span class="hint">(' + esc(r.batt.name) + ")</span>"
        : P_FR[r.p];
      html += "<tr><td>" + (i + 1) + "</td><td><b>" + esc(r.el.name) + "</b></td><td>"
        + alim
        + "</td><td>" + (r.on ? "<b>" + r.eff + " W</b> · " + r.el.power + " %" : "éteinte")
        + "</td><td>" + r.modTxt + "</td><td>" + r.hgt + "</td><td>" + r.ang + "</td></tr>";
    });
    html += "</tbody></table>";
    const onN = rows.filter(r => r.on);
    const tot = onN.reduce((a, r) => a + r.eff, 0);
    html += '<div class="hint">Total plateau : <b>' + tot + " W</b> — " + onN.length
      + " lumière" + (onN.length > 1 ? "s" : "") + " allumée" + (onN.length > 1 ? "s" : "")
      + " sur " + rows.length + ". Angle au sujet : 0° = devant.</div>";
    return html;
  }

  function ficheGearHTML() {
    const gear = S.elements.filter(e => e.kind === "gear");
    const furn = S.elements.filter(e => e.kind === "furniture");
    const cams = S.elements.filter(e => e.kind === "camera");
    const cnt = arr => {
      const m = new Map();
      for (const e of arr) {
        const k = (DATA.gearById[e.defId] || DATA.furnById[e.defId] || {}).name || e.defId;
        m.set(k, (m.get(k) || 0) + 1);
      }
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const line = arr => arr.map(([n, c]) => (c > 1 ? c + "× " : "") + esc(n)).join(" · "); /* audit (h) : esc — noms catalogue ou defId importé */
    let html = "";
    if (cams.length) {
      html += "<div><b>Caméras :</b> "
        + cams.map(c => esc((c.label ? c.label + " — " : "") + (c.name || ""))).join(" · ") + "</div>";
    }
    if (gear.length) html += "<div><b>Matériel (" + gear.length + ") :</b> " + line(cnt(gear)) + "</div>";
    /* Batteries choisies sur les lumières (catalogue BATTERIES) */
    const battM = new Map();
    for (const el of S.elements) {
      if (el.kind !== "light") continue;
      const b = DATA.battOf(el);
      if (!b) continue;
      battM.set(b.name, (battM.get(b.name) || 0) + 1);
    }
    if (battM.size) {
      html += "<div><b>Batteries :</b> " + [...battM.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([n, c]) => (c > 1 ? c + "× " : "") + n).join(" · ") + "</div>";
    }
    if (furn.length) html += "<div><b>Mobilier (" + furn.length + ") :</b> " + line(cnt(furn)) + "</div>";
    return html ? '<div class="bil-check" style="margin-top:6px">' + html + "</div>" : "";
  }

  function ficheHTML() {
    /* (#4) grabPlanPNG redessine le plan avant capture — sans ça, la fiche
       (aperçu, PDF, PNG) embarquait la vue 3D ou le radar affiché ; le tick
       suivant rend la main à la vue courante */
    let img = grabPlanPNG();
    requestRender();
    window.__ficheImg = img;
    let html = "<h1>Fiche équipe — " + esc(S.name) + "</h1>";
    html += '<p class="sp-meta">' + new Date().toLocaleDateString("fr-FR") + " · plateau "
      + S.room.w + " × " + S.room.h + " m · Light on set</p>";
    if (img) html += '<img class="fiche-plan" src="' + img + '" alt="Plan de lumière">';
    html += ficheTableHTML(ficheRows());
    html += ficheGearHTML();
    return html;
  }

  function renderFicheModal() {
    const body = $("ficheBody");
    const rows = ficheRows();
    const lights = S.elements.filter(e => e.kind === "light");
    const gear = S.elements.filter(e => e.kind === "gear");
    const html = ficheHTML();
    window.__fiche = {
      nLights: lights.length, nGear: gear.length, nRows: rows.length,
      hasImg: !!window.__ficheImg, imgLen: (window.__ficheImg || "").length,
    };
    body.innerHTML = html + '<div class="fiche-actions">'
      + '<button id="btnFichePrint" class="mbtn">🖨 Imprimer la fiche</button>'
      + '<button id="btnFichePng" class="mbtn">⬇ PNG du plan</button>'
      + '<span class="hint">Tech print : vue de dessus, lumières, matériel.</span></div>';
    $("btnFichePrint").onclick = printFiche;
    $("btnFichePng").onclick = () => {
      /* (#4) plan redessiné d'abord ; (#16) sceneSlug comme les autres exports */
      const img = grabPlanPNG();
      requestRender();
      if (!img) return;
      const a = document.createElement("a");
      a.download = dlName(".png");
      a.href = img;
      window.__lastPng = { name: a.download, len: a.href.length };
      a.click();
    };
  }

  /* Fiche papier : zone #fichePrint + @media print (app.css) */
  function printFiche() {
    let div = $("fichePrint");
    if (!div) {
      div = document.createElement("div");
      div.id = "fichePrint";
      document.body.appendChild(div);
    }
    div.innerHTML = ficheHTML();
    window.print();
  }

  /* ══════════ Matériel à prendre / à ramener (2026-12-20) ══════════
     Checklist consolidée de la scène : lumières, modification et
     gélatines, supports et lest, matériel plateau, batteries, caméras
     et optiques, mobilier. Cases cochées mémorisées
     dans la scène (S.packed, clés « section§nom »). Impression papier
     via #matPrint. */
  function matLines() {
    const out = [];
    const add = (sec, key, txt, note, warn) => out.push({ sec, key, txt, note: note || "", warn: !!warn });
    const lights = S.elements.filter(e => e.kind === "light");
    const gear = S.elements.filter(e => e.kind === "gear");
    const furn = S.elements.filter(e => e.kind === "furniture");
    const cams = S.elements.filter(e => e.kind === "camera");
    const cntOf = (arr, nameOf) => {
      const m = new Map();
      for (const e of arr) { const k = nameOf(e); m.set(k, (m.get(k) || 0) + 1); }
      return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const line = (n, name) => (n > 1 ? n + "× " : "") + name;
    const gearName = e => (DATA.gearById[e.defId] || {}).name || e.defId;

    /* Lumières (par modèle) */
    for (const [nm, n] of cntOf(lights, e => e.name)) add("Lumières", "lum§" + nm, line(n, nm));
    /* Modification & gélatines (lumières équipées) */
    const modM = new Map();
    for (const el of lights) {
      const gel = el.gel && el.gel !== "none" ? DATA.gelById[el.gel] : null;
      if (el.modifier === "bare" && !el.silk && !gel) continue;
      const parts = [(DATA.modById[el.modifier] || {}).name || el.modifier || "—"];
      if (el.silk) parts.push("soie 216");
      if (gel) parts.push(gel.name);
      const k = parts.join(" + ");
      modM.set(k, (modM.get(k) || 0) + 1);
    }
    for (const [nm, n] of [...modM.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])))
      add("Modification", "mod§" + nm, line(n, nm));
    /* Supports & lest */
    const STANDS = DATA.STAND_BAG_IDS; /* (#30) source unique : data.js */
    const stands = gear.filter(e => STANDS.includes(e.defId));
    const bags = gear.filter(e => e.defId === "sandbag");
    for (const [nm, n] of cntOf(stands, gearName)) add("Supports", "sup§" + nm, line(n, nm));
    if (bags.length) add("Supports", "sup§Sac de lest", line(bags.length, "Sac de lest"), "1 par pied");
    if (stands.length && bags.length < stands.length)
      add("Supports", "sup§warn", (stands.length - bags.length) + " pied" + (stands.length - bags.length > 1 ? "s" : "")
        + " sans sac de lest", "rappel : un par pied", true);
    /* Matériel plateau (le reste du matériel — les prises murales sont une
       infra, pas du transport : écartées, ce sont leurs RALLONGES qui se plient ;
       idem la note fléchée (P4a) : annotation, pas un objet) */
    const rest = gear.filter(e => !STANDS.includes(e.defId) && e.defId !== "sandbag"
      && e.defId.indexOf("outlet") !== 0 && (DATA.GEAR_SHAPE[e.defId] || "") !== "note");
    for (const [nm, n] of cntOf(rest, gearName)) add("Matériel plateau", "mat§" + nm, line(n, nm));
    /* Rallonges secteur (R19 : câbles tracés, redo Blushtools) : chaque
       lumière secteur tire sa rallonge du CÂBLE tracé jusqu'à elle (longueur
       le long du tracé + 1,5 m de mou) → cordes standard (25 m empilées,
       dernière 10 ou 25 m) ; feeders des lunchbox (câble tracé depuis une
       prise ou un groupe) ; audit Blushtools : « no clear cable path » /
       « Not in use ». */
    const cp = DATA.cordPlan(S);
    if (cp.runs.length || cp.noOutlet || cp.feeders.size || cp.unused) {
      for (const [len, n] of [...cp.cords.entries()].sort((a, b) => b[0] - a[0]))
        add("Rallonges", "cord§" + len, line(n, "Rallonge " + len + " m"),
          "câble tracé + 1,5 m de mou");
      for (const [len, n] of [...cp.feeders.entries()].sort((a, b) => b[0] - a[0]))
        add("Rallonges", "feed§" + len, line(n, "Feeder " + len + " m"),
          "câble tracé : lunchbox ← prise ou groupe");
      if (cp.noOutlet)
        add("Rallonges", "cord§warn", cp.noOutlet + " lumière" + (cp.noOutlet > 1 ? "s" : "") + " secteur sans câble",
          ((cp.noNames && cp.noNames.length) ? cp.noNames.join(", ") + " — " : "")
          + "tracer un câble depuis une prise, un lunchbox ou un groupe (bouton 🔌 Câble)", true);
      if (cp.unused)
        add("Rallonges", "cord§unused", cp.unused + " câble" + (cp.unused > 1 ? "s" : "") + " non branché" + (cp.unused > 1 ? "s" : ""),
          "aucune extrémité accrochée à un objet (Blushtools : « Not in use »)", true);
    }
    /* Batteries (V-mount + externes) */
    for (const g of battGroupsOf(S))
      add("Batteries", "batt§" + g.id, line(g.n, g.name),
        "≈ " + g.h.toFixed(1).replace(".", ",") + " h · " + g.day + " pour 8 h · "
        + (g.kg * g.day).toFixed(1).replace(".", ",") + " kg");
    /* Caméras (une ligne par caméra — l'objectif a sa propre ligne) */
    for (const c of cams) {
      const d = DATA.camById[c.defId] || {};
      const nm = (c.label ? c.label + " · " : "") + (d.brand ? d.brand + " " : "") + (d.name || c.defId);
      /* Batterie caméra (item 12) : nom + autonomie sur la ligne */
      let noteC = c.nd > 0 ? "ND " + String(c.nd).replace(".", ",") + " IL" : "";
      const cbM = c.battId ? DATA.battById[c.battId] : null;
      const wM = d.watts || 0;
      if (cbM && wM) {
        noteC += (noteC ? " · " : "") + cbM.name + " ≈ "
          + (cbM.wh * 0.9 / wM).toFixed(1).replace(".", ",") + " h";
      }
      add("Caméras", "cam§" + c.id, nm, noteC);
    }
    /* Objectifs (par focale, avec les repères des caméras qui les montent) */
    const lensM = new Map();
    for (const c of cams) {
      const k = c.lensName || "—";
      const g = lensM.get(k) || { n: 0, where: [] };
      g.n++; if (c.label) g.where.push(c.label);
      lensM.set(k, g);
    }
    for (const [nm, g] of [...lensM.entries()].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])))
      add("Objectifs", "obj§" + nm, (g.n > 1 ? g.n + "× " : "") + nm, g.where.join(", "));
    /* Accessoires caméra (cartes, trépieds vidéo, micros, batteries…) */
    const accM = new Map();
    for (const c of cams) {
      if (!Array.isArray(c.acc)) continue;
      for (const aid of c.acc) {
        const a = DATA.accById[aid];
        if (!a) continue;
        const g = accM.get(aid) || { n: 0, name: a.name, kg: a.kg || 0, where: [] };
        /* n = quantité (doublons), where = caméras sans doublon */
        g.n++; if (c.label && g.where.indexOf(c.label) < 0) g.where.push(c.label);
        accM.set(aid, g);
      }
    }
    for (const [aid, g] of [...accM.entries()].sort((a, b) => b[1].n - a[1].n || a[1].name.localeCompare(b[1].name))) {
      const kgT = g.kg * g.n; /* cartes SD à 0,01 kg → 2 décimales, pas « 0,0 kg » */
      add("Accessoires caméra", "acc§" + aid, (g.n > 1 ? g.n + "× " : "") + g.name,
        g.where.join(", ") + (kgT > 0 ? " · " + (kgT < 0.1 ? kgT.toFixed(2) : kgT.toFixed(1)).replace(".", ",") + " kg" : ""));
    }
    /* Mobilier */
    for (const [nm, n] of cntOf(furn, e => (DATA.furnById[e.defId] || {}).name || e.defId))
      add("Mobilier", "furn§" + nm, line(n, nm));
    return out;
  }

  function matHTML() {
    const lines = matLines();
    const packed = S.packed || {};
    let html = "", sec = "";
    for (const ln of lines) {
      if (ln.sec !== sec) { sec = ln.sec; html += '<div class="bil-sec">' + sec + "</div>"; }
      if (ln.warn) {
        html += '<div class="bil-warn">⚠ ' + esc(ln.txt) + (ln.note ? " — " + esc(ln.note) : "") + "</div>";
        continue;
      }
      const on = !!packed[ln.key];
      html += '<div class="mat-line' + (on ? " mat-on" : "") + '" data-k="' + esc(ln.key) + '">'
        + '<input type="checkbox"' + (on ? " checked" : "") + ">"
        + '<span class="mat-txt">' + esc(ln.txt) + "</span>"
        + (ln.note ? '<span class="mat-note">' + esc(ln.note) + "</span>" : "")
        + "</div>";
    }
    return html;
  }

  function renderMaterielModal() {
    const body = $("matBody");
    S.packed = S.packed || {};
    const lines = matLines();
    const checkable = lines.filter(l => !l.warn);
    const nOn = checkable.filter(l => S.packed[l.key]).length;
    window.__mat = {
      nLines: checkable.length, nChecked: nOn, nWarn: lines.length - checkable.length,
      secs: [...new Set(lines.map(l => l.sec))],
      keys: checkable.map(l => l.key),
    };
    body.innerHTML = '<div class="modal-actions"><button id="btnMatPrint" class="mbtn">🖨 Imprimer la liste</button>'
      + '<button id="btnMatCsv" class="mbtn">⬇ CSV</button>'
      + '<button id="btnMatReset" class="mbtn">Tout décocher</button>'
      + '<span class="hint" id="matProg">' + nOn + " / " + checkable.length + " lignes cochées</span></div>"
      + matHTML();
    $("btnMatPrint").onclick = printMat;
    $("btnMatCsv").onclick = () => dlCSV(dlName("-materiel.csv"), matCSVRows());
    $("btnMatReset").onclick = () => { S.packed = {}; saveNow(); renderMaterielModal(); };
    body.onchange = ev => {
      const t = ev.target;
      if (!t || t.type !== "checkbox" || !t.parentElement || !t.parentElement.dataset.k) return;
      const k = t.parentElement.dataset.k;
      if (t.checked) S.packed[k] = 1; else delete S.packed[k];
      t.parentElement.classList.toggle("mat-on", t.checked);
      saveNow();
      const cl = matLines().filter(l => !l.warn);
      const on = cl.filter(l => S.packed[l.key]).length;
      const pr = $("matProg");
      if (pr) pr.textContent = on + " / " + cl.length + " lignes cochées";
    };
  }

  /* Liste partagée (impression #matPrint, CSV, dossier technique) — ☐/☑ */
  function matRowsHTML() {
    const lines = matLines();
    const packed = S.packed || {};
    let html = "", sec = "";
    for (const ln of lines) {
      if (ln.sec !== sec) { sec = ln.sec; html += '<div class="bil-sec">' + sec + "</div>"; }
      html += ln.warn
        ? '<div class="bil-warn">⚠ ' + esc(ln.txt) + (ln.note ? " — " + esc(ln.note) : "") + "</div>"
        : '<div class="mat-print-line">' + (packed[ln.key] ? "☑" : "☐") + " " + esc(ln.txt)
          + (ln.note ? ' <span class="hint">(' + esc(ln.note) + ")</span>" : "") + "</div>";
    }
    return html;
  }
  function matCSVRows() {
    const lines = matLines();
    const packed = S.packed || {};
    const rows = [["Section", "Article", "Notes", "Pris"]];
    for (const ln of lines) {
      rows.push([ln.sec, (ln.warn ? "⚠ " : "") + ln.txt, ln.note || "",
        ln.warn ? "" : (packed[ln.key] ? "☑" : "☐")]);
    }
    return rows;
  }
  /* Liste papier : zone #matPrint + @media print (app.css) — cases ☐/☑ */
  function printMat() {
    let html = "<h1>Matériel — " + esc(S.name) + "</h1>";
    html += '<p class="sp-meta">' + new Date().toLocaleDateString("fr-FR")
      + " · à prendre / à ramener · Light on set</p>";
    html += matRowsHTML();
    printZone("matPrint", html);
  }

  /* ══════════ Dossier technique (2026-12-20) ══════════
     Document complet remis aux techniciens qui installent : plan et radar
     capturés, table des positions de tous les éléments, mise en place pas
     à pas (lumières puis caméras), alimentation, cadrages, checklist.
     Impression PDF via #dossierPrint ; PNG plan / radar ; CSV positions. */
  const KIND_ORD = { subject: 0, camera: 1, light: 2, furniture: 3, gear: 4 };
  const f2 = v => (Math.round(v * 100) / 100).toFixed(2).replace(".", ",");
  const rotDeg = el => Math.round((((el.rot || 0) * 180 / Math.PI) % 360) + 360) % 360;

  /* Une ligne par élément, triées par famille (sujet, caméras, lumières,
     mobilier, matériel) puis par nom. h = hauteur de la lumière (m). */
  function positionRows() {
    const rows = [];
    for (const el of S.elements) {
      const r = { kind: el.kind, el, nom: "", x: el.x || 0, y: el.y || 0, h: "", det: "" };
      if (el.kind === "light") {
        const d = DATA.lightById[el.modelId] || {};
        const mod = (DATA.modById[el.modifier] || {}).name || el.modifier || "";
        r.nom = el.name || d.name || "Lumière";
        r.h = el.height != null ? el.height : 0;
        r.det = (d.name ? d.name + " · " : "") + (mod || "nu")
          + (el.silk ? " + soie" : "")
          + (el.gel && el.gel !== "none" ? " · " + esc((DATA.gelById[el.gel] || {}).name || el.gel) : "");
      } else if (el.kind === "camera") {
        const d = DATA.camById[el.defId] || {};
        r.nom = (el.label ? el.label + " — " : "") + (d.brand ? d.brand + " " : "") + (d.name || el.defId);
        r.det = esc(el.lensName || "objectif —")
          + (el.nd > 0 ? " · ND " + String(el.nd).replace(".", ",") : "");
      } else if (el.kind === "furniture") {
        const d = DATA.furnById[el.defId] || {};
        r.nom = d.name || el.defId;
        r.det = (d.w ? f2(d.w) + " × " + f2(d.d) + " m" : "")
          + (d.seatH ? " · assise à " + f2(d.seatH) + " m" : "");
      } else if (el.kind === "subject") {
        r.nom = el.name || "Sujet";
        r.det = ((DATA.POSES.find(p => p.id === el.pose) || {}).name || "")
          + (el.seat ? " · " + esc((DATA.furnById[el.seat] || {}).name || el.seat) : "");
      } else if (el.kind === "gear") {
        r.nom = (DATA.gearById[el.defId] || {}).name || el.defId;
      }
      rows.push(r);
    }
    rows.sort((a, b) => (KIND_ORD[a.kind] - KIND_ORD[b.kind])
      || String(a.nom).localeCompare(String(b.nom), "fr"));
    rows.forEach((r, i) => { r.num = i + 1; });
    return rows;
  }

  function posTableHTML(rows) {
    let html = '<table class="sp-t"><thead><tr><th>#</th><th>Type</th><th>Élément</th>'
      + "<th>X (m)</th><th>Y (m)</th><th>Rot (°)</th><th>Hauteur (m)</th><th>Détails</th></tr></thead><tbody>";
    for (const r of rows) {
      html += "<tr><td>" + r.num + "</td><td>" + (DATA.KIND_LABEL[r.kind] || r.kind) + "</td><td><b>"
        + esc(r.nom) + "</b></td><td>" + f2(r.x) + "</td><td>" + f2(r.y) + "</td><td>" + rotDeg(r.el)
        + "</td><td>" + (r.h !== "" ? f2(r.h) : "—") + "</td><td>" + r.det + "</td></tr>";
    }
    html += "</tbody></table>";
    return html;
  }

  function posCSVRows(rows) {
    const out = [["N°", "Type", "Élément", "X (m)", "Y (m)", "Rot (°)", "Hauteur (m)", "Détails"]];
    for (const r of rows) {
      out.push([r.num, DATA.KIND_LABEL[r.kind] || r.kind, r.nom, f2(r.x), f2(r.y), rotDeg(r.el),
        r.h !== "" ? f2(r.h) : "", String(r.det).replace(/<[^>]+>/g, "")]);
    }
    return out;
  }

  /* ── Previz DMX (chantier H, 2026-12-26) : planche de patch ──
     Le navigateur ne parle pas UDP (ArtNet/sACN = pont natif), donc la
     sortie DMX est une planche — univers, adresses, canaux par fixture —
     exportée CSV (planche imprimable, « ; » Excel FR) ou JSON
     (los-dmx-v1, réimportable). window.__dmx : dernière planche
     calculée (sondes probe-r10). Le résumé du hub se met à jour à
     l'ouverture (renderExportHub depuis btnExport). */
  function dmxCompute() {
    const patch = Light.dmxPatch(S);
    const rows = [["Uni", "Adresse", "Fixture", "Modèle", "Profil", "Canaux"]];
    for (const f of patch.fixtures) {
      rows.push([f.uni, f.addr, f.name || f.model, f.model, f.profile,
        f.channels.map((c, i) => (f.addr + i) + ":" + c).join(" ")]);
    }
    const json = {
      format: "los-dmx-v1", scene: S.name, generated: new Date().toISOString(),
      note: "Profils génériques par famille (dim 1 ch / bi-color 2 ch / "
        + "full-color 5 ch) — affiner aux canaux réels de la fixture à "
        + "l'import console.",
      universes: patch.universes, fixtures: patch.fixtures, totals: patch.totals,
    };
    window.__dmx = { patch: patch, rows: rows, json: json };
    return window.__dmx;
  }
  function renderExportHub() {
    const el = $("expDmxInfo");
    if (!el) return;
    const t = Light.dmxPatch(S).totals;
    el.textContent = t.fixtures
      ? t.fixtures + " luminaires · " + t.channels + " canaux · " + t.universes
        + " univers" + (t.universes > 1 ? " — 512 slots par univers" : "")
      : "Aucune lumière dans la scène — rien à patcher.";
  }

  /* Mise en place pas à pas : les lumières allumées d'abord (pas numérotés),
     support le plus proche (pied ≤ 2,5 m), puis hauteur/visée/intensité/alim,
     et les avertissements de chemins câbles (§5.10). */
  function setupStepsHTML() {
    const lights = S.elements.filter(e => e.kind === "light");
    const subj = S.elements.find(e => e.kind === "subject");
    const gear = S.elements.filter(e => e.kind === "gear");
    const PF = { S: "secteur 230 V", V: "V-mount", P: "batterie intégrée", B: "batterie externe" };
    let html = "";
    if (subj) {
      html += '<div class="ds-step"><b>★ Sujet</b> — placer à <b>X ' + f2(subj.x) + " m · Y "
        + f2(subj.y) + " m</b>, orientation " + rotDeg(subj) + "°"
        + (subj.pose && subj.pose !== "debout"
          ? ", " + ((DATA.POSES.find(p => p.id === subj.pose) || {}).name || subj.pose).toLowerCase()
          : "") + ".</div>";
    }
    if (!lights.length) html += '<div class="hint">Aucune lumière sur le plateau.</div>';
    const sorted = ficheRows().slice()
      .sort((a, b) => ((b.on ? 1 : 0) - (a.on ? 1 : 0))
        || String(a.el.name).localeCompare(String(b.el.name), "fr"));
    let n = 0;
    for (const r of sorted) {
      const el = r.el;
      n++;
      const d = DATA.lightById[el.modelId] || {};
      html += '<div class="ds-step"><b>' + n + ". " + esc(el.name) + "</b> — "
        + esc(d.name || el.modelId || "lumière")
        + (r.modTxt && r.modTxt !== "—" ? " · " + r.modTxt : " · nu");
      if (d.sun) {
        html += "<br>Soleil : " + r.hgt + " — projection parallèle, aucun pied à régler.</div>";
      } else {
        /* (#13) le « pied » = un support qui se leste (STAND_BAG_IDS) —
           avant, un drapeau ou un sac de lest à 2 m était nommé « pied » */
        let sup = null, best = 2.5;
        for (const g of gear) {
          if (DATA.STAND_BAG_IDS.indexOf(g.defId) < 0) continue;
          const dd = Math.hypot((g.x || 0) - (el.x || 0), (g.y || 0) - (el.y || 0));
          if (dd < best) { best = dd; sup = g; }
        }
        const supName = sup ? (DATA.gearById[sup.defId] || {}).name || sup.defId : "";
        html += "<br>Poser le pied" + (supName ? " (" + esc(supName) + ")" : "")
          + " à <b>X " + f2(el.x) + " m · Y " + f2(el.y) + " m</b>, tête à <b>" + r.hgt + "</b>,"
          + " visée sujet : <b>" + r.ang + "</b> (0° = devant le sujet)";
        html += ", intensité <b>" + (r.on ? el.power + " % (" + r.eff + " W)" : "éteinte") + "</b>";
        html += ", alimentation " + (PF[r.p] || "—")
          + (r.batt && (r.p === "B" || el.battId) ? " (" + esc(r.batt.name) + ")" : "") + ".</div>";
      }
    }
    const warns = Light.pathWarnings(S, (currentSubject() || {}).id || ""); /* (#28) */
    if (warns.length) {
      html += '<div class="bil-warn">⚠ Chemins câbles : '
        + warns.map(wn => esc(wn.el.name) + " (" + esc(wn.cam.label || wn.cam.name || "caméra") + " → sujet)").join(" · ")
        + " — matériel au sol sur un couloir caméra : gaffer à plat ou longer le couloir.</div>";
    }
    return html;
  }

  function camSectionHTML() {
    const cams = S.elements.filter(e => e.kind === "camera");
    if (!cams.length) return '<div class="hint">Pas de caméra sur le plateau.</div>';
    let html = "";
    for (const c of cams) {
      const d = DATA.camById[c.defId] || {};
      html += '<div class="ds-step"><b>' + esc((c.label ? c.label + " — " : "")
        + (d.brand ? d.brand + " " : "") + (d.name || c.defId)) + "</b>";
      html += "<br>Poser la caméra à <b>X " + f2(c.x) + " m · Y " + f2(c.y) + " m</b>, axe "
        + rotDeg(c) + "° vers le plateau";
      html += ", objectif <b>" + esc(c.lensName || "—") + "</b>";
      if (c.nd > 0) html += ", ND " + String(c.nd).replace(".", ",");
      const acc = (c.acc || []).map(a => (DATA.accById[a] || {}).name).filter(Boolean);
      if (acc.length) html += ", accessoires : " + esc(acc.join(" · "));
      const qs = (S.shots || []).filter(q => q.camId === c.id);
      if (qs.length) html += ". Cadrages : " + esc(qs.map((q, i) => q.nom || "Prise " + (i + 1)).join(" · "));
      html += ".</div>";
    }
    return html;
  }

  function alimSectionHTML(B) {
    let html = '<div class="bil-check">';
    html += "<div><b>Secteur 230 V :</b> " + B.totS + " W"
      + (B.totS ? " ≈ " + B.amps.toFixed(1).replace(".", ",") + " A"
        + (B.c16 ? " · " + B.c16 + " circuit" + (B.c16 > 1 ? "s" : "") + " 16 A" : "") : "") + "</div>";
    html += "<div><b>Batteries V-mount :</b> " + B.totV + " W"
      + (B.totV ? " · autonomie ≈ " + B.vmH.toFixed(1).replace(".", ",") + " h" : "") + "</div>";
    html += "<div><b>Batteries intégrées / externes :</b> " + (B.totP + B.totB) + " W</div>";
    html += "<div><b>Total plateau :</b> " + B.tot + " W</div>";
    if (B.battGroups.length) {
      html += "<div><b>Batteries à transporter :</b> "
        + B.battGroups.map(g => (g.n > 1 ? g.n + "× " : "") + g.name).join(" · ") + "</div>";
    }
    html += "</div>";
    html += '<div class="hint">Circuits : 16 A utilisables à 80 % (2 944 W), 32 A (5 888 W).'
      + " Batteries : autonomie ≈ Wh × 90 % utiles ÷ W.</div>";
    return html;
  }

  function dossierHTML() {
    const pos = positionRows();
    const imgPlan = grabPlanPNG();
    const imgRadar = grabRadarPNG();
    requestRender();   /* la vue courante revient au prochain frame */
    window.__dossier = {
      nEls: S.elements.length, nRows: pos.length,
      nLights: S.elements.filter(e => e.kind === "light").length,
      nCams: S.elements.filter(e => e.kind === "camera").length,
      hasPlan: !!imgPlan, hasRadar: !!imgRadar,
      planLen: imgPlan.length, radarLen: imgRadar.length,
    };
    const B = bilanData();
    let html = "<h1>Dossier technique — " + esc(S.name) + "</h1>";
    html += '<p class="sp-meta">' + new Date().toLocaleDateString("fr-FR")
      + " · plateau " + S.room.w + " × " + S.room.h + " m · " + S.elements.length + " éléments"
      + " · Light on set</p>";
    html += '<div class="bil-sec">Plan de plateau</div>';
    if (imgPlan) html += '<img class="fiche-plan" src="' + imgPlan + '" alt="Plan de lumière">';
    html += '<div class="bil-sec">Radar de placement</div>';
    if (imgRadar) html += '<img class="fiche-plan" src="' + imgRadar + '" alt="Radar de placement">';
    html += '<div class="bil-sec">Repères</div>';
    html += '<div class="hint">Coordonnées en mètres depuis le coin haut-gauche du plateau'
      + " (X le long de la largeur, Y le long de la profondeur). Rotation en degrés trigonométriques"
      + " (0° = axe +X du plateau). Angle au sujet : 0° = devant le sujet, sens horaire."
      + " Les hauteurs de lumières se mesurent du sol à la tête (source).</div>";
    html += '<div class="bil-sec">Position du matériel — ' + pos.length + " élément"
      + (pos.length > 1 ? "s" : "") + "</div>";
    html += posTableHTML(pos);
    html += '<div class="bil-sec">Mise en place — lumières</div>';
    html += setupStepsHTML();
    html += '<div class="bil-sec">Caméras</div>';
    html += camSectionHTML();
    html += '<div class="bil-sec">Alimentation</div>';
    html += alimSectionHTML(B);
    html += '<div class="bil-sec">Cadrages</div>';
    html += (S.shots && S.shots.length) ? shotsTableHTML() : '<div class="hint">Aucun cadrage défini.</div>';
    html += '<div class="bil-sec">Checklist plateau — à prendre / à ramener</div>';
    html += matRowsHTML();
    html += '<p class="hint" style="margin-top:10px">Document généré par Light on set — scène « '
      + esc(S.name) + ' » · le fichier JSON de la scène s\'importe via le bouton Import.</p>';
    return html;
  }

  /* Dossier papier : zone #dossierPrint + @media print (app.css) */
  function printDossier() {
    printZone("dossierPrint", dossierHTML());
  }

  function renderDossierModal() {
    const body = $("dossierBody");
    body.innerHTML = '<div class="modal-actions">'
      + '<button id="btnDossierPdf" class="mbtn">🖨 PDF / imprimer</button>'
      + '<button id="btnDossierPlan" class="mbtn">🖼 PNG du plan</button>'
      + '<button id="btnDossierRadar" class="mbtn">🖼 PNG du radar</button>'
      + '<button id="btnDossierCsv" class="mbtn">⬇ CSV positions</button>'
      + '<span class="hint">Document complet pour l\'équipe : positions, mise en place,'
      + " alimentation, cadrages, checklist.</span></div>"
      + dossierHTML();
    $("btnDossierPdf").onclick = printDossier;
    $("btnDossierPlan").onclick = dlPlanPNG;
    $("btnDossierRadar").onclick = dlRadarPNG;
    $("btnDossierCsv").onclick = () => dlCSV(dlName("-positions.csv"), posCSVRows(positionRows()));
  }

  /* ══════════ Inspecteur ══════════ */

  /* R19 (2026-12-28) : inspecteur du CÂBLE tracé sélectionné — longueur
     le long du tracé, rallonge nécessaire (coupes Blushtools), source,
     cible (« jusqu'à l'objet que l'on veut »), type, masquage, suppression.
     Les poignées sur le plan éditent le tracé (Edit Cable Path). */
  function buildCableInspector(box, cab) {
    els.inspType.textContent = "Câble";
    const nameOf = id => { const e = S.elements.find(k => k.id === id); return e ? e.name : ""; };
    const row = (label, control) => {
      const r = document.createElement("div");
      r.className = "insp-row";
      const l = document.createElement("label"); l.textContent = label;
      r.appendChild(l); r.appendChild(control);
      box.appendChild(r);
      return r;
    };
    const info = s => {
      const d = document.createElement("div");
      d.className = "insp-info"; d.textContent = s;
      box.appendChild(d);
      return d;
    };
    /* Titre */
    const head = document.createElement("div");
    head.className = "insp-title-el";
    head.innerHTML = '<div class="it-name">🔌 Câble</div><div class="it-kind">tracé à la main · '
      + cab.pts.length + " points · " + esc(nameOf(cab.from) || "extrémité libre") + " → "
      + esc(nameOf(cab.to) || "objet libre") + "</div>";
    box.appendChild(head);
    /* Longueur + rallonge nécessaire */
    const len = DATA.cableLen(cab);
    const slack = 1.5;
    const need = len + slack;
    const list = [];
    let rem = need;
    while (rem > 25) { list.push(25); rem -= 25; }
    list.push(rem <= 10 ? 10 : 25);
    info(len.toFixed(1).replace(".", ",") + " m le long du tracé + "
      + String(slack).replace(".", ",") + " m de mou → "
      + list.map(n => "1 × " + n + " m").join(" + ") + " de rallonge");
    /* Source (prise, lunchbox, groupe) */
    const srcsE = S.elements.filter(e => e.kind === "gear" && e.defId &&
      (e.defId.indexOf("outlet") === 0 || e.defId.indexOf("distro") === 0 ||
       e.defId.indexOf("strip") === 0 || e.defId.indexOf("gen-") === 0));
    const selSrc = document.createElement("select");
    selSrc.innerHTML = '<option value="">— détectée sur le tracé —</option>'
      + srcsE.map(s => '<option value="' + s.id + '">' + esc(s.name) + " — " + s.x.toFixed(1) + " ; " + s.y.toFixed(1) + " m</option>").join("");
    selSrc.value = srcsE.some(s => s.id === cab.from) ? cab.from : "";
    selSrc.addEventListener("change", () => { History.push(S); cab.from = selSrc.value; afterChange(true); buildInspector(); requestRender(); });
    row("Source", selSrc);
    /* Cible — n'importe quel objet */
    const selTo = document.createElement("select");
    selTo.innerHTML = '<option value="">— aucune (câble libre) —</option>'
      + S.elements.map(s => '<option value="' + s.id + '">' + esc(s.name || DATA.KIND_LABEL[s.kind] || s.kind) + " — " + s.x.toFixed(1) + " ; " + s.y.toFixed(1) + " m</option>").join("");
    selTo.value = S.elements.some(s => s.id === cab.to) ? cab.to : "";
    selTo.addEventListener("change", () => { History.push(S); cab.to = selTo.value; afterChange(true); buildInspector(); requestRender(); });
    row("Cible", selTo);
    /* Type (visuel : or rallonge / jade feeder) */
    const selKind = document.createElement("select");
    selKind.innerHTML = '<option value="cord">Rallonge / stinger (or)</option><option value="feed">Feeder (jade)</option>';
    selKind.value = cab.kind === "feed" ? "feed" : "cord";
    selKind.addEventListener("change", () => { History.push(S); cab.kind = selKind.value; afterChange(true); requestRender(); });
    row("Type", selKind);
    /* Masquer (compté au bilan quand même — ex-R12) */
    const cbHide = document.createElement("input");
    cbHide.type = "checkbox"; cbHide.checked = cab.hide === true;
    cbHide.addEventListener("change", () => { History.push(S); cab.hide = cbHide.checked; afterChange(true); requestRender(); });
    row("Masquer", cbHide);
    /* Supprimer */
    const btnDel = document.createElement("button");
    btnDel.className = "mbtn";
    btnDel.textContent = "🗑 Supprimer le câble";
    btnDel.style.marginTop = "8px";
    btnDel.onclick = () => deleteCable(cab);
    box.appendChild(btnDel);
    info("Poignées sur le plan : glisser un point courbe le câble, glisser un segment le translate. "
      + "Une extrémité accrochée à un objet (≤ 0,8 m) le alimente : lumière secteur = sa rallonge, "
      + "lunchbox = son feeder.");
  }

  function buildInspector() {
    const box = els.inspector;
    const el = selId && S.elements.find(e => e.id === selId);
    /* Mobile ≤ 900 px (2026-12-22) : élément non-sujet sélectionné →
       l'aperçu Sujet (404 px) cède sa place au formulaire dans le
       tiroir ; le retour au plan / au sujet le fait réapparaître. */
    document.body.classList.toggle("insp-el", !!(el && el.kind !== "subject"));
    box.innerHTML = "";
    /* R19 : câble sélectionné → inspecteur Câble dédié (avant le panneau
       vide ; le câble n'est pas un élément du plan) */
    const cab0 = !el && selCable ? (S.cables || []).find(k => k.id === selCable) : null;
    if (cab0) { buildCableInspector(box, cab0); return; }
    if (!el) {
      els.inspType.textContent = "";
      box.innerHTML = '<div class="insp-empty">Cliquez sur un élément du plan pour régler ses propriétés.<br><br>'
        + "· Glissez depuis la bibliothèque pour ajouter<br>"
        + "· <b>R</b> pivoter, <b>Suppr</b> effacer, flèches déplacer<br>"
        + "· Clic droit : menu de l'élément<br><br>"
        + "Molette : zoom · Espace/clic milieu : déplacer la vue</div>";
      return;
    }
    els.inspType.textContent = DATA.KIND_LABEL[el.kind];

    /* Titre */
    const head = document.createElement("div");
    head.className = "insp-title-el";
    const icoCv = document.createElement("canvas");
    icoCv.className = "it-ico";
    head.appendChild(icoCv);
    const tt = document.createElement("div");
    tt.innerHTML = '<div class="it-name">' + esc(el.name) + '</div><div class="it-kind">' + DATA.KIND_LABEL[el.kind] + " · " + esc(el.defId) + "</div>";
    head.appendChild(tt);
    box.appendChild(head);
    Render.drawElementIcon(icoCv, el, 34);

    /* R18 (2026-12-28) : sections repliables — sec(title) pose un titre
       CLIQUABLE (chevron en CSS ::before, textContent reste le titre nu
       pour les sondes) suivi d'un corps div.insp-sec-body qui reçoit tout
       ce qui est construit ensuite : row() et les appendChild directs de
       section passent par « cur ». L'état de repli par titre persiste en
       localStorage (lumaplans:secfold) et survit aux rebuilds. */
    let foldMap;
    try { foldMap = JSON.parse(localStorage.getItem("lumaplans:secfold") || "{}") || {}; }
    catch (e) { foldMap = {}; }
    let cur = box;
    const row = (label, control) => {
      const r = document.createElement("div");
      r.className = "insp-row";
      const l = document.createElement("label"); l.textContent = label;
      r.appendChild(l); r.appendChild(control);
      cur.appendChild(r);
      return r;
    };
    const sec = title => {
      const d = document.createElement("div");
      d.className = "insp-sec-title";
      d.textContent = title;
      const b = document.createElement("div");
      b.className = "insp-sec-body";
      const apply = folded => {
        d.classList.toggle("folded", folded);
        d.title = folded ? "Déplier « " + title + " »" : "Replier « " + title + " »";
        b.hidden = folded;
      };
      apply(!!foldMap[title]);
      d.addEventListener("click", () => {
        foldMap[title] = !d.classList.contains("folded");
        try { localStorage.setItem("lumaplans:secfold", JSON.stringify(foldMap)); } catch (e) {}
        apply(!!foldMap[title]);
      });
      box.appendChild(d);
      box.appendChild(b);
      cur = b;
    };
    const num = (val, min, max, step, fn) => {
      const i = document.createElement("input");
      i.type = "number"; i.value = val; i.min = min; i.max = max; i.step = step;
      i.addEventListener("change", () => { History.push(S); fn(+i.value); afterChange(true); requestRender(); });
      return i;
    };
    const rng = (val, min, max, step, fn, fmt) => {
      const wrap = document.createElement("div");
      wrap.className = "range-wrap";
      const i = document.createElement("input");
      i.type = "range"; i.min = min; i.max = max; i.step = step; i.value = val;
      const v = document.createElement("span");
      v.className = "range-val";
      v.textContent = fmt ? fmt(val) : val;
      i.addEventListener("pointerdown", () => { gesturePushed = false; });
      i.addEventListener("input", () => {
        if (!gesturePushed) { History.push(S); gesturePushed = true; }
        fn(+i.value);
        v.textContent = fmt ? fmt(+i.value) : +i.value;
        afterChange(true); requestRender();
      });
      wrap.appendChild(i); wrap.appendChild(v);
      return wrap;
    };
    const sel = (opts, cur, fn) => {
      const s = document.createElement("select");
      for (const [v, t] of opts) {
        const o = document.createElement("option");
        o.value = v; o.textContent = t;
        if (v === cur) o.selected = true;
        s.appendChild(o);
      }
      s.addEventListener("change", () => { History.push(S); fn(s.value); afterChange(true); buildInspector(); requestRender(); });
      return s;
    };
    const txt = (val, fn) => {
      const i = document.createElement("input");
      i.type = "text"; i.value = val;
      i.addEventListener("change", () => { History.push(S); fn(i.value); afterChange(true); requestRender(); });
      return i;
    };
    const check = (val, fn) => {
      const i = document.createElement("input");
      i.type = "checkbox"; i.checked = !!val;
      i.addEventListener("change", () => { History.push(S); fn(i.checked); afterChange(true); requestRender(); });
      return i;
    };
    const swatches = (colors, cur, fn) => {
      const wrap = document.createElement("div");
      wrap.className = "swatches";
      for (const c of colors) {
        const b = document.createElement("div");
        b.className = "swatch" + (c === cur ? " on" : "");
        b.style.background = c;
        b.onclick = () => { History.push(S); fn(c); afterChange(true); buildInspector(); requestRender(); };
        wrap.appendChild(b);
      }
      return wrap;
    };
    /* Select groupé par marque (optgroup) */
    const selG = (groups, cur, fn) => {
      const s = document.createElement("select");
      for (const [label, opts] of groups) {
        const og = document.createElement("optgroup");
        og.label = label;
        for (const [v, t] of opts) {
          const o = document.createElement("option");
          o.value = v; o.textContent = t;
          if (v === cur) o.selected = true;
          og.appendChild(o);
        }
        s.appendChild(og);
      }
      s.addEventListener("change", () => { History.push(S); fn(s.value); afterChange(true); buildInspector(); requestRender(); });
      return s;
    };
    /* Nuancier + couleur libre */
    const colorRow = (colors, cur, fn) => {
      const wrap = document.createElement("div");
      wrap.className = "color-row";
      wrap.appendChild(swatches(colors, cur, fn));
      const i = document.createElement("input");
      i.type = "color"; i.value = cur; i.className = "color-pick";
      i.title = "Couleur libre";
      i.addEventListener("pointerdown", () => { gesturePushed = false; });
      i.addEventListener("input", () => {
        if (!gesturePushed) { History.push(S); gesturePushed = true; }
        fn(i.value); afterChange(true); requestRender();
      });
      i.addEventListener("change", () => { gesturePushed = false; });
      wrap.appendChild(i);
      return wrap;
    };

    /* — Commun — */
    sec("Général");
    row("Nom", txt(el.name, v => { el.name = v; }));
    row("Position X", num(el.x, -20, 60, 0.05, v => { el.x = v; }));
    row("Position Y", num(el.y, -20, 60, 0.05, v => { el.y = v; }));
    row("Orientation", rng(Math.round(el.rot * R2D), -180, 180, 1, v => { el.rot = v * D2R; }, v => v + "°"));
    /* P4c : calque — masquer/afficher un groupe entier depuis la modale Plateau */
    row("Calque", txt(el.layer || "", v => { el.layer = v.trim(); }));

    /* Angle par rapport à la face du sujet — repositionne sur l'arc (distance conservée) */
    if (el.kind !== "subject") {
      /* (#2) le lien vit sur le SUJET : subject.camId === id de la caméra */
      const sbA = (el.kind === "camera" && S.elements.find(e => e.kind === "subject" && e.camId === el.id))
               || S.elements.find(e => e.kind === "subject");
      if (sbA) {
        let relA = Math.atan2(el.y - sbA.y, el.x - sbA.x) - sbA.rot;
        relA = Math.atan2(Math.sin(relA), Math.cos(relA)) * R2D;
        row("Angle face", rng(Math.round(relA), -180, 180, 1, v => {
          const dA = Math.hypot(el.x - sbA.x, el.y - sbA.y);
          const aA = sbA.rot + v * D2R;
          el.x = +(sbA.x + Math.cos(aA) * dA).toFixed(3);
          el.y = +(sbA.y + Math.sin(aA) * dA).toFixed(3);
        }, v => v === 0 ? "0° face" : Math.abs(v) + "° " + (v > 0 ? "droite" : "gauche")));
      }
    }

    /* — Spécialités — */
    /* R20 (2026-12-28) : section « ⚡ Alimentation » des sources élec —
       à la Blushtools (Power) : ce que l'objet reçoit, sa charge, ce
       qu'il alimente, et départ de câble tracé depuis l'objet. */
    if (el.kind === "gear" && el.defId !== "nappe-cables" && DATA.isElecDef(el.defId)) {
      const infoE = t2 => {
        const d = document.createElement("div");
        d.textContent = t2;
        d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
        return d;
      };
      sec("⚡ Alimentation");
      const cpE = DATA.circuits(S);
      const kE = el.defId.indexOf("distro") === 0 || el.defId.indexOf("strip") === 0 ? "distro"
        : el.defId.indexOf("gen-") === 0 ? "gen" : "outlet";
      const defE = DATA.gearById[el.defId] || {};
      if (kE === "distro") {
        const fE = cpE.feeds.find(f => f.distro.id === el.id);
        row("Reçoit", fE && fE.feed
          ? infoE("Câble depuis « " + fE.feed.src.name + " » · " + String(fE.feed.d).replace(".", ",") + " m")
          : infoE("Rien — tracer un câble depuis une prise, un groupe ou une rallonge (bouton ci-dessous)"));
      } else {
        row("Reçoit", infoE(kE === "gen"
          ? "Source directe — groupe (feeder 16 mm²)"
          : "Source directe — " + (defE.sub || "230 V")));
      }
      const cE = cpE.circs.find(c => c.src.id === el.id);
      const outsE = defE.outs ? " · " + defE.outs + " postes" : "";
      row("Charge", infoE(cE
        ? cE.load + " W / " + cE.capW + " W (" + cE.pct + " %) — " + cE.n + " branché" + (cE.n > 1 ? "s" : "") + outsE
        : "Libre" + outsE));
      const lE = cpE.assigns.filter(a => a.src && a.src.id === el.id);
      row("Alimente", infoE(lE.length
        ? lE.map(a => a.el.name || "lumière").join(" · ")
        : "Rien pour l'instant"));
      row("Câble", (() => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "insp-btn";
        b.textContent = "🔌 Tracer un câble depuis ici";
        b.addEventListener("click", () => {
          toggleCableMode(true);
          toast("🔌 Câble : partez de « " + el.name + " » et glissez jusqu'à l'objet à alimenter");
        });
        return b;
      })());
    }

    if (el.kind === "subject") {
      sec("Sujet");
      row("Taille", rng(el.height, 1.3, 2.15, 0.01, v => { el.height = v; }, v => v.toFixed(2) + " m"));
      row("Épaules", rng(el.shoulders, 0.3, 0.62, 0.01, v => { el.shoulders = v; }, v => (v * 100).toFixed(0) + " cm"));
      /* Posture (it8/R15) : la hauteur des yeux nourrit le moteur lumière
         (élévation des contributions), le cadrage de l'aperçu et le buste 3D ;
         R15 : six postures (DATA.POSES) déformant la maille Meshy. */
      row("Posture", sel(DATA.POSES.map(p => [p.id, p.name]), el.pose || "debout", v => { el.pose = v; }));
      /* Nuit 2026-12-20 : assise au choix (la hauteur d'assise alimente
         la hauteur des yeux du moteur). */
      if (el.pose === "assis" || el.pose === "assisBrasBas") {
        const seats = DATA.FURNITURE.filter(x => x.cat === "assise");
        row("Assise", sel([["", "Chaise générique (0,45 m)"]].concat(
          seats.map(x => [x.id, x.name + " (" + String(x.seatH).replace(".", ",") + " m)"])
            .sort((a, b) => byLabel(a[1], b[1]))),
          el.seat || "", v => { el.seat = v; }));
      }
      row("Bras", sel(DATA.ARMS.map(a => [a.id, a.name]).sort((a, b) => byLabel(a[1], b[1])),
        el.arms || "bas", v => { el.arms = v; }));
      /* V6 : repères de cadrage corporel dans l'aperçu corps entier */
      row("Repères cadrage", sel([["1", "Affichés"], ["0", "Masqués"]],
        el.guides === false ? "0" : "1", v => { el.guides = v === "1"; }));
      /* R12 (2026-12-26, signalement 4) : modèle des trois vues — buste
         détaillé (défaut) ou mannequin 2,5D neutre au plan et en vue 3D
         (même tête 1,15×headR partout ; l'aperçu garde le portrait :
         c'est le point de vue caméra). */
      row("Modèle 3D/2D", sel([["buste", "Buste détaillé"], ["mannequin", "Mannequin 2,5D"]],
        el.model || "buste", v => { el.model = v; }));
      /* R18 : avec plusieurs sujets, basculer l'aperçu depuis l'inspecteur
         (le menu contextuel l'a déjà ; la bibliothèque ne montre que le
         sujet déposé en dernier) */
      if (S.elements.filter(e => e.kind === "subject").length > 1) {
        row("Aperçu", (() => {
          const b = document.createElement("button");
          b.type = "button"; b.className = "insp-btn";
          b.textContent = "Afficher dans l'aperçu";
          b.addEventListener("click", () => { previewSubjectId = el.id; requestRender(); });
          return b;
        })());
      }

      sec("Visage");
      row("Sexe", sel(DATA.SEXES.map(x => [x.id, x.name]).sort((a, b) => byLabel(a[1], b[1])),
        el.sex || "homme", v => { el.sex = v; }));
      row("Coiffure", sel(DATA.HAIRS.map(h => [h.id, h.name]).sort((a, b) => byLabel(a[1], b[1])),
        el.hair || "court", v => { el.hair = v; }));
      row("Cheveux", colorRow(DATA.HAIR_COLORS, el.hairColor || "#2c2620", v => { el.hairColor = v; }));
      row("Barbe", sel(DATA.BEARDS.map(b => [b.id, b.name]).sort((a, b) => byLabel(a[1], b[1])),
        el.beard || "none", v => { el.beard = v; }));
      /* R17 : lunettes par style (DATA.GLASSES — le bool des scènes
         antérieures migre en « classiques » au sanitize) */
      row("Lunettes", sel(DATA.GLASSES.map(g => [g.id, g.name]),
        el.glasses || "", v => { el.glasses = v; }));
      row("Peau", colorRow(DATA.SKINS, el.skin || DATA.SKINS[0], v => { el.skin = v; }));
      /* R18 (chantier 4) : intégration du visage sur la maille (portrait) —
         traits posés à plat, contours fondus ou relief multiply dans
         l'ombrage du maillage. */
      row("Intégration", sel([["pose", "Posée — traits vectoriels"],
        ["peau", "Peau — traits dans la maille"],
        ["fondu", "Fondu — contours adoucis"],
        ["estompe", "Estompée — relief lumière"]],
        el.faceMode || "peau", v => { el.faceMode = v; }));

      /* R17 (2026-12-27) : vestiaire — menus déroulants Haut / Bas.
         Chaque style a sa couleur libre (colorRow) : l'éclairage de la
         scène se simule sur ces couleurs. Le style pilote aussi la
         longueur des manches (maille + silhouettes 2,5D). */
      sec("Haut");
      row("Style", sel(DATA.TOPS.map(t => [t.id, t.name]).sort((a, b) => byLabel(a[1], b[1])),
        el.top || "tee-shirt", v => { el.top = v; }));
      row("Couleur", colorRow(DATA.SHIRTS, el.shirt || DATA.SHIRTS[0], v => { el.shirt = v; }));
      sec("Bas");
      row("Style", sel(DATA.BOTTOMS.map(b => [b.id, b.name]).sort((a, b) => byLabel(a[1], b[1])),
        el.bottom || "pantalon", v => { el.bottom = v; }));
      row("Couleur", colorRow(DATA.BOT_COLORS, el.bottomColor || DATA.BOT_COLORS[0], v => { el.bottomColor = v; }));

      sec("Caméra liée");
      const cams = S.elements.filter(e => e.kind === "camera");
      row("Caméra", sel([["", "— aucune —"]].concat(
        cams.map(c => [c.id, (c.label || c.name) + " — " + c.lens + " mm"])
          .sort((a, b) => byLabel(a[1], b[1]))),
        el.camId || "", v => { el.camId = v || ""; }));
    }

    if (el.kind === "camera") {
      sec("Caméra");
      row("Modèle", selG(DATA.camGroups, el.defId, v => {
        el.defId = v;
        const c = DATA.camById[v];
        el.name = c.brand + " " + c.name;
        el.sensor = c.sensor.slice();
        el.lens = c.lens; el.lensName = c.lensName; el.lensId = "";
        el.camHeight = c.height; el.mount = c.mounts[0];
        el.lensMount = c.lensMount || "—";
        delete el.lensEq;
      }));
      row("Repère", txt(el.label || "", v => { el.label = v; }));
      row("Sujet", (() => {
        const subsC = S.elements.filter(e => e.kind === "subject");
        const linkedSubj = subsC.find(sb => sb.camId === el.id);
        return sel([["", "— aucune —"]].concat(subsC.map(sb => [sb.id, (sb.label || sb.name) + (sb.camId ? " · liée" : "")])), linkedSubj ? linkedSubj.id : "", v => {
          for (const sb of subsC) if (sb.camId === el.id) sb.camId = "";
          if (v) {
            const sb = subsC.find(x => x.id === v);
            if (sb) { sb.camId = el.id; previewSubjectId = sb.id; }
          }
        });
      })());
      row("Capteur", (() => {
        const d = document.createElement("div");
        d.textContent = el.sensor[0].toFixed(2).replace(".", ",") + " × " + el.sensor[1].toFixed(2).replace(".", ",") + " mm · monture " + (el.lensMount || "—");
        d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
        return d;
      })());
      const selLens = DATA.lensById[el.lensId] || null;
      const curLens = selLens || DATA.LENSES.find(l => l.mm === el.lens);
      row("Objectif", selG(DATA.lensGroups, curLens ? curLens.id : "", v => {
        const l = DATA.lensById[v];
        el.lensId = l.id;
        /* Zoom : la focale actuelle reste dans la plage réelle ; fixe : verrouillée */
        el.lens = l.mmMin ? clamp(el.lens, l.mmMin, l.mmMax) : l.mm;
        el.lensName = l.name;
      }));
      if (selLens && selLens.mmMin) {
        /* Zoom : curseur borné par la plage réelle de l'objectif */
        row("Focale", rng(clamp(el.lens, selLens.mmMin, selLens.mmMax), selLens.mmMin, selLens.mmMax, 1, v => { el.lens = v; }, v => v + " mm"));
      } else if (selLens) {
        /* Fixe : focale verrouillée à celle de l'objectif */
        row("Focale", (() => {
          const d = document.createElement("div");
          d.textContent = el.lens + " mm · fixe";
          d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
          return d;
        })());
      } else {
        row("Focale", rng(clamp(el.lens, 8, 300), 8, 300, 1, v => { el.lens = v; }, v => v + " mm"));
      }
      row("Ratio", sel(DATA.ASPECTS.map(a => [a.id, a.name]), el.aspect, v => { el.aspect = v; }));
      const fov = Light.fovOf(el);
      row("Champ", (() => {
        const d = document.createElement("div");
        d.innerHTML = (fov.h * R2D).toFixed(1).replace(".", ",") + "° × " + (fov.v * R2D).toFixed(1).replace(".", ",") + "° (h × v)<br>"
          + "diag " + (fov.d * R2D).toFixed(1).replace(".", ",") + "° · recadrage ×" + fov.crop.toFixed(2).replace(".", ",");
        d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
        return d;
      })());
      row("Hauteur", rng(el.camHeight, 0.3, 2.6, 0.05, v => { el.camHeight = v; }, v => v.toFixed(2) + " m"));
      row("Support", sel([["tripode", "Trépied"], ["slider", "Slider"], ["dolly", "Dolly"], ["gimbal", "Gimbal"], ["steadicam", "Steadicam"], ["epaule", "Épaule"], ["main", "Main"], ["platine", "Platine"]], el.mount, v => { el.mount = v; }));
      /* Alimentation caméra (item 12, 2026-12-20) : batterie V-lock /
         Gold-mount / NP-F du catalogue BATTERIES — conso corps typique +
         autonomie. Sans choix : batterie interne ou plaque NP-F du modèle. */
      sec("Caméra — alimentation");
      const camW = (DATA.camById[el.defId] || {}).watts || 0;
      const battsC = DATA.BATTERIES.map(x => [x.id, x.name]).sort((a, b) => byLabel(a[1], b[1]));
      row("Batterie", sel([["", "— interne / plaque —"]].concat(battsC),
        el.battId || "", v => { el.battId = v; }));
      const cbC = el.battId ? DATA.battById[el.battId] : null;
      const diC = document.createElement("div");
      diC.className = "insp-info";
      diC.innerHTML = camW
        ? "Conso corps ≈ <span class='mono'>" + camW + " W</span>"
          + (cbC
            ? " · ≈ <span class='mono'>" + (cbC.wh * 0.9 / camW).toFixed(1).replace(".", ",") + " h</span> ("
              + cbC.wh + " Wh × 90 % ÷ " + camW + " W) · " + String(cbC.kg).replace(".", ",") + " kg · " + cbC.mount
            : "")
        : "—";
      cur.appendChild(diC);
      /* Mise au point (it8) : 0 = auto sur le sujet lié, sinon distance
         manuelle en mètres — le flou de l'aperçu suit le cercle de confusion. */
      row("Mise au point", rng(el.focus || 0, 0, 20, 0.05, v => { el.focus = v; },
        v => v < 0.4 ? "auto · sujet" : v.toFixed(2).replace(".", ",") + " m"));
      /* Distorsion d'objectif (it8) : boulet grand-angle → coussinet télé */
      const lnsD = el.lensId ? DATA.lensById[el.lensId] : null;
      const k1d = Light.k1Of(el.lens, !!(lnsD && lnsD.mmMin));
      row("Distorsion", (() => {
        const d = document.createElement("div");
        const nomD = k1d < -0.0015 ? "boulet" : k1d > 0.0015 ? "coussinet" : "neutre";
        d.innerHTML = nomD + " <span class='mono'>" + Math.abs(k1d * 100).toFixed(1).replace(".", ",") + " %</span> · k2 " + (k1d / 4).toFixed(3).replace(".", ",");
        d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
        return d;
      })());
      /* Profondeur de champ pour le sujet visé */
      const focusD = Light.focusDistOf(el, S);
      if (focusD > 0) {
        const dof = Light.dofOf(el, focusD);
        const fr2D = v => v.toFixed(2).replace(".", ",");
        row("Profondeur", (() => {
          const d = document.createElement("div");
          const farS = dof.far === Infinity ? "∞" : fr2D(dof.far);
          const etend = dof.far === Infinity ? "≥ " + fr2D(dof.far - dof.near) : fr2D(dof.far - dof.near);
          d.innerHTML = "Net de <span class='mono'>" + fr2D(dof.near) + " m</span> à <span class='mono'>" + farS + "</span><br>"
            + "Étendue <span class='mono'>" + etend + " m</span> · MD <span class='mono'>" + fr2D(focusD) + " m</span><br>"
            + "Hyperfocale <span class='mono'>" + dof.hyper.toFixed(1).replace(".", ",") + " m</span>";
          d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
          return d;
        })());
      }

      /* Accessoires caméra (2026-12-20, puis listes déroulantes +
         quantités) : select groupé par catégorie (alphabétique) pour
         ajouter, puis une ligne par accessoire posé avec compteurs
         − / + (plusieurs cartes SD identiques = id répété dans el.acc).
         Repris dans la checklist « 🎒 Matériel ». */
      row("Accessoires", (() => {
        const wrap = document.createElement("div");
        const list = document.createElement("div");
        const renderList = () => {
          list.innerHTML = "";
          const counts = new Map();
          for (const aid of (el.acc || [])) counts.set(aid, (counts.get(aid) || 0) + 1);
          const ids = [...counts.keys()].sort((x, y) => byLabel(DATA.accById[x].name, DATA.accById[y].name));
          for (const aid of ids) {
            const a = DATA.accById[aid];
            const n = counts.get(aid);
            const line = document.createElement("div");
            line.className = "acc-line";
            const nm = document.createElement("span");
            nm.className = "acc-nm";
            nm.textContent = (n > 1 ? n + "× " : "") + a.name;
            nm.title = a.cat + (a.kg ? " · " + String(a.kg).replace(".", ",") + " kg l'unité" : "");
            line.appendChild(nm);
            const btns = document.createElement("span");
            btns.className = "acc-btns";
            const mk = (lab, title, fn) => {
              const b = document.createElement("button");
              b.type = "button"; b.className = "mbtn acc-b"; b.textContent = lab; b.title = title;
              b.onclick = fn; btns.appendChild(b);
            };
            mk("−", "Retirer un", () => {
              History.push(S); /* (#1) AVANT la mutation */
              const i = el.acc.indexOf(aid);
              if (i >= 0) el.acc.splice(i, 1);
              afterChange(true); renderList(); requestRender();
            });
            mk("+", "Ajouter un", () => {
              History.push(S); /* (#1) AVANT la mutation */
              el.acc.push(aid);
              afterChange(true); renderList(); requestRender();
            });
            line.appendChild(btns);
            list.appendChild(line);
          }
          if (!ids.length) {
            const h = document.createElement("div");
            h.className = "hint";
            h.textContent = "Aucun accessoire — choisissez-en un ci-dessous.";
            list.appendChild(h);
          }
        };
        const s = document.createElement("select");
        const ph = document.createElement("option");
        ph.value = ""; ph.textContent = "Ajouter un accessoire…";
        s.appendChild(ph);
        const cats = [...new Set(DATA.ACCESSORIES.map(a => a.cat))].sort(byLabel);
        for (const c of cats) {
          const og = document.createElement("optgroup");
          og.label = c;
          for (const a of DATA.ACCESSORIES.filter(x => x.cat === c).sort((x, y) => byLabel(x.name, y.name))) {
            const o = document.createElement("option");
            o.value = a.id; o.textContent = a.name;
            og.appendChild(o);
          }
          s.appendChild(og);
        }
        s.addEventListener("change", () => {
          if (!s.value) return;
          History.push(S); /* (#1) AVANT la mutation (le garde « valeur vide » d'abord) */
          if (!Array.isArray(el.acc)) el.acc = [];
          el.acc.push(s.value);
          afterChange(true); renderList(); requestRender();
          s.value = "";
        });
        const top = document.createElement("div");
        top.className = "acc-add";
        top.appendChild(s);
        wrap.appendChild(top);
        wrap.appendChild(list);
        renderList();
        return wrap;
      })());

      sec("Exposition");
      row("ISO", sel(DATA.ISOS.map(i => [String(i), String(i)]), String(el.iso), v => { el.iso = +v; }));
      row("Ouverture", sel(DATA.APERTURES.map(a => [String(a), "f/" + String(a).replace(".", ",")]), String(el.aperture), v => { el.aperture = +v; }));
      row("Obturateur", sel(DATA.SHUTTERS.map(s => [s, s]), el.shutter, v => { el.shutter = v; }));
      /* Règle du 180° (2026-12-20) : rappel sous l'obturateur */
      row("180°", (() => {
        const d = document.createElement("div");
        d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
        d.textContent = "1/(2 × im/s) — 1/50 s pour 25 im/s";
        return d;
      })());
      row("Filtre ND", sel(DATA.ND.map(n => [String(n.il), n.label]), String(el.nd || 0), v => { el.nd = +v; }));
      /* Profil d'image (it11) : courbe + zebres du visualisateur */
      const profC = DATA.pictProfileById(el.profile || "709");
      row("Profil d'image", selG(DATA.profileGroups, el.profile || "709", v => { el.profile = v; }));
      /* Balance des blancs (item 14, réglage fin 2026-12-21) : continu,
       plus de paliers — curseur 2 000 → 10 000 K (pas de 10 K), saisie
       numérique exacte (0 = Auto), case Auto. Le tirage du visualisateur
       (Light.cctToRGB) était déjà continu ; c'était le menu à 8 options
       qui sautait de 800 K en 800 K. */
      const lOn = S.elements.filter(e => e.kind === "light" && e.on !== false && (e.power || 0) > 0)
        .sort((a, b) => (b.power || 0) - (a.power || 0));
      const domK = lOn.length ? Light.cctOfRGB(Light.lightColor(lOn[0])) : 0;
      let wbDw = null;
      const wbSync = () => {
        if (!wbDw) return;
        wbDw.innerHTML = domK
          ? "Lumière dominante <span class='mono'>" + domK + " K</span>"
            + (el.wbK
              ? " · WB " + el.wbK + " K → " + (el.wbK > domK + 300 ? "tirage chaud" : el.wbK < domK - 300 ? "tirage froid" : "quasi neutre")
              : " · WB auto → neutre")
          : "— aucune lumière allumée —";
      };
      const wbBox = document.createElement("div");
      wbBox.className = "wb-fine";
      const wbL1 = document.createElement("div");
      wbL1.className = "range-wrap";
      const wbI = document.createElement("input");
      wbI.type = "range"; wbI.min = 2000; wbI.max = 10000; wbI.step = 10;
      wbI.value = el.wbK || (domK >= 2000 && domK <= 10000 ? Math.round(domK / 10) * 10 : 5600);
      const wbV = document.createElement("span");
      wbV.className = "range-val";
      wbV.textContent = el.wbK ? el.wbK + " K" : "auto";
      wbL1.appendChild(wbI); wbL1.appendChild(wbV);
      const wbL2 = document.createElement("div");
      wbL2.className = "wb-line";
      const wbN = document.createElement("input");
      wbN.type = "number"; wbN.min = 0; wbN.max = 10000; wbN.step = 10;
      wbN.value = el.wbK || 0;
      const wbK2 = document.createElement("span");
      wbK2.className = "wb-k";
      wbK2.textContent = "K";
      const wbAutoLab = document.createElement("label");
      wbAutoLab.className = "wb-auto";
      const wbA = document.createElement("input");
      wbA.type = "checkbox"; wbA.checked = !el.wbK;
      wbAutoLab.appendChild(wbA);
      wbAutoLab.appendChild(document.createTextNode(" Auto"));
      wbL2.appendChild(wbN); wbL2.appendChild(wbK2); wbL2.appendChild(wbAutoLab);
      wbBox.appendChild(wbL1); wbBox.appendChild(wbL2);
      wbI.addEventListener("pointerdown", () => { gesturePushed = false; });
      wbI.addEventListener("input", () => {
        if (!gesturePushed) { History.push(S); gesturePushed = true; }
        el.wbK = Math.round(+wbI.value);
        wbN.value = el.wbK;
        wbA.checked = false;
        wbV.textContent = el.wbK + " K";
        wbSync();
        afterChange(true); requestRender();
      });
      wbN.addEventListener("change", () => {
        let v = Math.round(+wbN.value);
        if (!(v >= 0)) v = 0;
        if (v > 10000) v = 10000;
        History.push(S);
        el.wbK = v;
        wbN.value = v;
        if (v > 0) {
          wbI.value = Math.max(2000, Math.min(10000, v));
          wbA.checked = false;
        } else {
          wbA.checked = true;
        }
        wbV.textContent = v ? v + " K" : "auto";
        wbSync();
        afterChange(true); requestRender();
      });
      wbA.addEventListener("change", () => {
        History.push(S);
        el.wbK = wbA.checked ? 0 : Math.max(2000, Math.min(10000, Math.round(+wbI.value)));
        wbN.value = el.wbK;
        if (el.wbK) wbI.value = el.wbK;
        wbV.textContent = el.wbK ? el.wbK + " K" : "auto";
        wbSync();
        afterChange(true); requestRender();
      });
      row("Balance des blancs", wbBox);
      {
        const dw = document.createElement("div");
        dw.className = "insp-info";
        wbDw = dw;
        cur.appendChild(dw);
        wbSync();
      }
      /* Mesure d'exposition face au sujet */
      const subjEl = S.elements.find(e => e.kind === "subject");
      if (subjEl) {
        const finfo = Light.faceInfo(S, subjEl);
        const totalPct = finfo.contribs.reduce((s2, c) => s2 + Math.max(0, c.pct), 0);
        const ev = Light.exposureEV(totalPct, el);
        /* Bande de verdict selon le profil d'image (item 16, 2026-12-20) :
           les courbes log/HDR gardent de la latitude — le verdict « correcte »
           s'élargit avec les stops (cf. Light.exposureBandOf) */
        const bandI = Light.exposureBandOf(profC);
        const st = ev > bandI ? ["#e2a55a", "surexposée"] : ev < -bandI ? ["#7fb2d6", "sous-exposée"] : ["#8fbf7f", "correcte"];
        const d = document.createElement("div");
        d.className = "insp-info";
        d.innerHTML = "Éclairement sujet : <span class='mono'>" + totalPct.toFixed(0) + " %</span><br>"
          + "Exposition : <span class='mono' style='color:" + st[0] + "'>" + (ev >= 0 ? "+" : "") + ev.toFixed(1) + " EV</span> · " + st[1]
          + (profC ? "<br>Profil : " + profC.name + " · latitude " + profC.stops.toFixed(1).replace(".", ",")
            + " IL avant brûlage · EV correcte ± " + bandI.toFixed(2).replace(".", ",")
            + " IL · zebres ≥ " + profC.zebra + " %" : "");
        cur.appendChild(d);
      }
    }

    if (el.kind === "light") {
      const model = DATA.lightById[el.modelId];
      sec("Lumière");
      row("Modèle", selG(DATA.lightBrandGroups, el.modelId, v => {
        el.modelId = v;
        el.defId = v; /* audit (a) : defId suit le modèle (lien #d=, photométrie) */
        const m = DATA.lightById[v];
        el.name = m.brand + " " + m.name;
        el.cct = clamp(el.cct, m.cct[0], m.cct[1]);
        /* modificateur compatible ? */
        const mod = DATA.modById[el.modifier];
        if (mod && !mod.kinds.includes(m.kind)) el.modifier = "bare";
      }));
      row("Intensité", rng(el.power, 1, 100, 1, v => { el.power = v; }, v => v + " %"));
      row("Allumée", check(el.on, v => { el.on = v; }));

      sec("Lumière — couleur");
      const cctMin = model.cct[0], cctMax = model.cct[1];
      if (cctMin === cctMax) {
        /* R18 : la cible est la row renvoyée par row() — l'ancien
           box.lastChild.lastChild visait la row elle-même depuis que
           les rows vivent dans .insp-sec-body (et son textContent
           effaçait le label). */
        const rT = row("Température", document.createElement("div"));
        const d = rT.lastChild;
        d.textContent = model.cct[0] + " K (fixe)";
        d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
      } else {
        row("CCT", rng(el.cct, cctMin, cctMax, 50, v => { el.cct = v; }, v => v + " K"));
      }
      row("Gélatine", sel(DATA.GELS.map(g => [g.id, g.name]).sort((a, b) => byLabel(a[1], b[1])),
        el.gel, v => { el.gel = v; }));
      /* CCT filtré par la gélatine (2026-12-20) : balayage du locus de Planck */
      const gEst = Light.gelCCT(el);
      if (gEst) {
        const gDef = DATA.gelById[el.gel];
        const dm = Math.round(1e6 / el.cct - 1e6 / gEst);
        row("CCT filtré", (() => {
          const d = document.createElement("div");
          d.style.cssText = "font-family:var(--mono);font-size:11.5px;color:var(--txt-dim)";
          d.textContent = "≈ " + gEst + " K (" + (dm > 0 ? "+" : "") + dm + " mired) · flux "
            + Math.round((gDef ? gDef.trans : 1) * 100) + " %";
          return d;
        })());
      }
      const col = Light.lightColor(el);
      row("Couleur", (() => {
        const d = document.createElement("div");
        d.style.cssText = "height:22px;border-radius:5px;border:1px solid var(--line);background:" + Light.cssRGB(col);
        return d;
      })());
      /* Couleur RVB : modèles bi-color / RGB (PavoTube, Titan, SkyPanel…) */
      if (model && model.color) {
        row("Couleur RVB", check(el.rgbMode, v => { el.rgbMode = v; }));
        if (el.rgbMode) {
          const hx = n => Math.round(clamp(n, 0, 1) * 255).toString(16).padStart(2, "0");
          const i = document.createElement("input");
          i.type = "color";
          i.value = "#" + hx(el.r[0]) + hx(el.r[1]) + hx(el.r[2]);
          i.style.cssText = "width:100%;height:28px;background:var(--bg);border:1px solid var(--line);border-radius:5px;padding:2px";
          i.addEventListener("input", () => {
            if (!gesturePushed) { History.push(S); gesturePushed = true; }
            el.r = [parseInt(i.value.slice(1, 3), 16) / 255, parseInt(i.value.slice(3, 5), 16) / 255, parseInt(i.value.slice(5, 7), 16) / 255];
            afterChange(true); requestRender();
          });
          i.addEventListener("pointerdown", () => { gesturePushed = false; });
          i.addEventListener("change", () => { gesturePushed = false; });
          row("Teinte RVB", i);
        }
      }

      sec("Lumière — équipement");
      const mods = DATA.MODIFIERS.filter(m => m.kinds.includes(model.kind));
      row("Modificateur", sel(mods.map(m => [m.id, m.name + (m.spread ? " · " + m.spread + "°" : "")])
        .sort((a, b) => byLabel(a[1], b[1])), el.modifier, v => { el.modifier = v; }));
      row("Soie 216", check(el.silk, v => { el.silk = v; }));
      /* Faisceau : curseur seulement si l'optic du luminaire est zoomable
         (it11 — model.zoom) ou le modificateur équipé (it12 — mod.zoom,
         ex. Fresnel Ray 15–45°, Mini Fresnel 15–30°). Sinon le faisceau
         est une propriété figée du modèle ou du modificateur. */
      const modZ = DATA.modById[el.modifier];
      const zr = model.zoom || (modZ && modZ.zoom);
      if (zr) {
        row("Faisceau (zoom)", rng(el.beamOverride || (model.zoom ? model.beam : modZ.spread), zr[0], zr[1], 0.5,
          v => { el.beamOverride = v; }, v => (+v).toString().replace(".", ",") + "°"));
      }

      /* ── Photométrie constructeur (P4d) : table Blushtools (DATA.PHOTO)
         — intensités en candela : nu ouvert + accessoires par angle.
         src « est » = valeur estimée par Blushtools (pas mesurée). ── */
      sec("Photométrie (cd)");
      const phName = el.name || (model ? model.brand + " " + model.name : "");
      const ph = DATA.photoOf(phName);
      const fmtCd = n => Math.round(n).toLocaleString("fr-FR") + " cd";
      const phFlag = x => (x === "est" ? " <i>(est.)</i>" : "");
      const phBox = document.createElement("div");
      phBox.className = "insp-info";
      if (!ph) {
        phBox.innerHTML = "Aucune entrée constructeur pour « " + esc(phName) + " » (table Blushtools).";
      } else {
        let phH = "";
        if (ph.open) {
          if (ph.open.focus && ph.open.focus.length) {
            phH += "Zoom : " + ph.open.focus.map(f => f[0] + "° " + fmtCd(f[1])).join(" · ");
          } else {
            phH += "Nu ouvert " + (ph.open.deg != null ? ph.open.deg + "°" : "") + " → " + fmtCd(ph.open.cd) + phFlag(ph.open.src);
          }
        }
        if (ph.soft) phH += " · diffusion douce";
        if (ph.lamp) phH += " · " + esc(ph.lamp);
        if (ph.fixed) phH += " · faisceau figé";
        if (ph.def) phH += " · réflecteur par défaut « " + esc(ph.def) + " »";
        for (const a of ph.a$ || []) {
          if (a.focus && a.focus.length) {
            phH += "<br>" + esc(a.id) + " — zoom : " + a.focus.map(f => f[0] + "° " + fmtCd(f[1])).join(" · ") + phFlag(a.src);
          } else {
            phH += "<br>" + esc(a.id) + (a.deg != null ? " " + a.deg + "°" : "") + " → " + fmtCd(a.cd)
              + phFlag(a.src) + (a.opt ? " · " + esc(a.opt) : "");
          }
        }
        phBox.innerHTML = phH || "Entrée trouvée — pas de valeur cd.";
      }
      row("Candela", phBox);

      /* ── Alimentation (2026-12-20) : auto (par défaut du modèle),
         forcée secteur ou batterie (catalogue BATTERIES). La batterie
         choisie rejoint la checklist plateau du bilan électrique. ── */
      sec("Lumière — alimentation");
      const pwrAuto = DATA.pwrOf(el.modelId);
      const PWR_LAB = { S: "Secteur 230 V", V: "V-mount", P: "Batterie intégrée" };
      row("Alimentation", sel([["auto", "Auto — " + PWR_LAB[pwrAuto]],
        ["secteur", "Secteur 230 V"], ["batterie", "Batterie"]],
        el.pwrMode || "auto", v => { el.pwrMode = v; }));
      /* R19 (2026-12-28) : la source ne se choisit plus ici — le câble se
         TRACE sur le plan (bouton 🔌 Câble) et alimente la lumière dont la
         cible est ce câble. Ex-R1 (row Source « auto la plus proche » /
         manuelle) et R12 (srcId « none » masqué) remplacés par scene.cables
         (cab.hide = câble masqué, compté au bilan). */
      if (DATA.pwrEffOf(el) === "S") {
        const diS = document.createElement("div");
        diS.className = "insp-info";
        diS.textContent = "Secteur : tracez un câble jusqu'à cette lumière (bouton 🔌 Câble) — "
          + "sa longueur le long du tracé devient la rallonge nécessaire.";
        row("Câble", diS);
      }
      /* R2 (2026-12-25) : autonomie affichée dès que la batterie EFFECTIVE
         existe (mode « batterie », ou V-mount en auto) — avant : mode
         « batterie » seulement. */
      const bAtt = DATA.battOf(el);
      if (bAtt) {
        row("Batterie", sel(DATA.BATTERIES.map(x => [x.id, x.name]).sort((a, c) => byLabel(a[1], c[1])),
          bAtt.id, v => { el.battId = v; }));
        const wEff = el.on !== false && model ? Math.round(model.watts * (el.power || 80) / 100) : 0;
        const di = document.createElement("div");
        di.className = "insp-info";
        di.innerHTML = wEff
          ? "≈ <span class='mono'>" + (bAtt.wh * 0.9 / wEff).toFixed(1).replace(".", ",") + " h</span> à fond ("
            + bAtt.wh + " Wh × 90 % ÷ " + wEff + " W) · " + String(bAtt.kg).replace(".", ",") + " kg"
          : "Éteinte — autonomie à recalculer à l'allumage";
        cur.appendChild(di);
      }

      sec("Lumière — position");
      if (model.sun) {
        /* Soleil (§5.2, 2026-12-20) : azimut (cap où il SE TROUVE) +
           hauteur solaire, au lieu de hauteur/rotation/inclinaison. */
        row("Azimut", rng(el.sunAz === undefined ? 215 : el.sunAz, 0, 360, 1,
          v => { el.sunAz = Math.round(v); }, v => Math.round(v) + "°"));
        row("Hauteur solaire", rng(el.sunAlt === undefined ? 35 : el.sunAlt, 2, 89, 1,
          v => { el.sunAlt = Math.round(v); }, v => Math.round(v) + "°"));
        /* Ciel (2026-12-24, étude Blushtools) : état clair/voilé/couvert —
           direct ÷2 / ÷6, ombres plus douces (M 0,18/0,45/0,85) — et ciel
           ambiant 7 500 K (22 % du plein soleil). */
        row("Ciel", sel([["clear", "Clair"], ["hazy", "Voilé"], ["overcast", "Couvert"]],
          el.sunCond || "clear", v => { el.sunCond = v; }));
        row("Ciel ambiant", (() => {
          const c = document.createElement("input");
          c.type = "checkbox"; c.checked = el.sunSky !== false;
          c.addEventListener("change", () => { History.push(S); el.sunSky = c.checked; afterChange(true); buildInspector(); requestRender(); });
          return c;
        })());
        /* Position solaire par date/heure/lieu (R2, 2026-12-25 — inspire
           Helios) : azimut vrai + hauteur → sunAz/sunAlt. Mapping plan :
           az_plan = (az_vrai − cap − 90) mod 360 (cap = boussole du haut du
           plan, 0 = Nord en haut ; plan : x → droite écran, y → bas écran). */
        sec("Soleil — position réelle");
        const SC = S.sunCalc || (S.sunCalc = { date: "", time: "", lat: 48.86, lon: 2.35, cap: 0 });
        const calcBox = document.createElement("div");
        calcBox.className = "sun-calc";
        const sunFld = (tag, type, val, fn, attrs) => {
          const w = document.createElement("label");
          const sp = document.createElement("span"); sp.textContent = tag;
          const i = document.createElement("input");
          i.type = type; i.value = val;
          if (attrs) for (const k in attrs) i[k] = attrs[k];
          i.addEventListener("change", () => { History.push(S); fn(i.value); afterChange(false); });
          w.appendChild(sp); w.appendChild(i);
          return w;
        };
        calcBox.appendChild(sunFld("Date", "date", SC.date || "", v => { SC.date = v; }));
        calcBox.appendChild(sunFld("Heure", "time", SC.time || "", v => { SC.time = v; }));
        calcBox.appendChild(sunFld("Latitude", "number", SC.lat, v => { SC.lat = +v; }, { min: -90, max: 90, step: 0.01 }));
        calcBox.appendChild(sunFld("Longitude", "number", SC.lon, v => { SC.lon = +v; }, { min: -180, max: 180, step: 0.01 }));
        calcBox.appendChild(sunFld("Cap haut du plan", "number", SC.cap,
          v => { SC.cap = ((+v % 360) + 360) % 360; requestRender(); }, { min: 0, max: 359, step: 1 }));
        const doCalc = () => {
          const dv = SC.date || "";
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dv)) { toast("Position solaire : indiquer une date (AAAA-MM-JJ)"); return; }
          const tv = /^\d{2}:\d{2}$/.test(SC.time || "") ? SC.time : "12:00";
          const p = dv.split("-").map(Number);
          const t = tv.split(":").map(Number);
          const pos = DATA.sunPos(new Date(p[0], p[1] - 1, p[2], t[0], t[1], 0).getTime(), +SC.lat, +SC.lon);
          History.push(S);
          el.sunAz = Math.round(((pos.az - (+SC.cap || 0) - 90) % 360 + 360) % 360);
          const night = pos.alt < 2;
          el.sunAlt = Math.round(Math.min(89, Math.max(2, pos.alt)));
          afterChange(true); buildInspector(); requestRender();
          toast(night
            ? "☀ Soleil sous l'horizon (" + pos.alt.toFixed(1) + "°) — hauteur bridée à 2°"
            : "☀ " + p[2] + "/" + p[1] + " " + tv + " — azimut vrai " + Math.round(pos.az) +
              "° · hauteur " + pos.alt.toFixed(1) + "° → azimut plan " + el.sunAz + "°");
        };
        const bRow = document.createElement("div");
        bRow.className = "sc-full sc-btns";
        const bCalc = document.createElement("button");
        bCalc.type = "button"; bCalc.className = "insp-btn primary"; bCalc.textContent = "☀ Calculer";
        bCalc.addEventListener("click", doCalc);
        const bPlace = document.createElement("button");
        bPlace.type = "button"; bPlace.className = "insp-btn"; bPlace.textContent = "Placer le soleil";
        bPlace.addEventListener("click", () => {
          const azR = (el.sunAz === undefined ? 215 : el.sunAz) * Math.PI / 180;
          const dx = Math.cos(azR), dy = Math.sin(azR);
          /* R11 : room.pts tracé (P4c) → distance réelle du centroïde au
             polygone dans le cap (+ 2 m de marge) ; sinon l'ancienne
             formule 0,6 × la plus grande dimension + 2 m */
          let cx = S.room.w / 2, cy = S.room.h / 2, d = Math.max(S.room.w, S.room.h) * 0.6 + 2;
          const pts = S.room.pts;
          if (Array.isArray(pts) && pts.length >= 3) {
            let bx = 0, by = 0;
            for (const p of pts) { bx += p[0]; by += p[1]; }
            cx = bx / pts.length; cy = by / pts.length;
            let best = Infinity;
            for (let i = 0; i < pts.length; i++) {
              const a = pts[i], b = pts[(i + 1) % pts.length];
              const ex = b[0] - a[0], ey = b[1] - a[1];
              const den = dx * ey - dy * ex;
              if (Math.abs(den) < 1e-9) continue;
              const wx = a[0] - cx, wy = a[1] - cy;
              const t = (wx * ey - wy * ex) / den;
              const u = (wx * dy - wy * dx) / den;
              if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
            }
            if (best < Infinity) d = best + 2;
          }
          History.push(S);
          el.x = cx + dx * d;
          el.y = cy + dy * d;
          afterChange(true); buildInspector(); requestRender();
          toast("Soleil placé au cap " + (el.sunAz === undefined ? 215 : el.sunAz) + "° — " + d.toFixed(1) + " m du centre");
        });
        const bNow = document.createElement("button");
        bNow.type = "button"; bNow.className = "insp-btn"; bNow.textContent = "Maintenant";
        bNow.addEventListener("click", () => {
          const n = new Date(); const z = v => String(v).padStart(2, "0");
          History.push(S);
          SC.date = n.getFullYear() + "-" + z(n.getMonth() + 1) + "-" + z(n.getDate());
          SC.time = z(n.getHours()) + ":" + z(n.getMinutes());
          afterChange(true); buildInspector(); requestRender();
        });
        bRow.appendChild(bCalc); bRow.appendChild(bPlace); bRow.appendChild(bNow);
        calcBox.appendChild(bRow);
        cur.appendChild(calcBox);
        const sunHint = document.createElement("div");
        sunHint.className = "insp-info";
        sunHint.innerHTML = "Azimut vrai depuis le Nord pour la date/heure et le lieu "
          + "donnés — <b>cap</b> = boussole du haut du plan (0 = Nord en haut). "
          + "« Placer » déplace la lumière soleil au-delà de la paroi visée "
          + "(polygone tracé : bord + 2 m ; sinon " + (Math.max(S.room.w, S.room.h) * 0.6 + 2).toFixed(1) + " m du centre).";
        cur.appendChild(sunHint);
      } else {
        row("Hauteur", rng(el.height, 0.4, 4.5, 0.05, v => { el.height = v; }, v => v.toFixed(2) + " m"));
        /* Inclinaison + repère 0° (it8) : trait et légende sous la piste à
           l'extrémité gauche — 0° = lumière droite, axe horizontal sur le
           trépied (au-delà, le tilt baisse l'axe vers le sol). */
        const tiltW = document.createElement("div");
        tiltW.className = "range-wrap tilt-wrap";
        const tiltI = document.createElement("input");
        tiltI.type = "range"; tiltI.min = 0; tiltI.max = 70; tiltI.step = 1; tiltI.value = el.tilt;
        const tiltV = document.createElement("span");
        tiltV.className = "range-val";
        tiltV.textContent = el.tilt + "°";
        tiltI.addEventListener("pointerdown", () => { gesturePushed = false; });
        tiltI.addEventListener("input", () => {
          if (!gesturePushed) { History.push(S); gesturePushed = true; }
          el.tilt = +tiltI.value;
          tiltV.textContent = tiltI.value + "°";
          afterChange(true); requestRender();
        });
        const tiltTick = document.createElement("div");
        tiltTick.className = "tilt-tick";
        tiltTick.innerHTML = "<i></i><em>0° · lumière droite</em>";
        tiltW.appendChild(tiltI); tiltW.appendChild(tiltV); tiltW.appendChild(tiltTick);
        row("Inclinaison", tiltW);
      }

      /* Infos calculées */
      const R = Light.resolve(el, S.weather);
      sec("Évaluation");
      const info = document.createElement("div");
      info.className = "insp-info";
      const condLab = { clear: "clair", hazy: "voilé", overcast: "couvert" };
      info.innerHTML = model.sun
        ? "<b>Soleil</b> · parallèle — " + (condLab[el.sunCond] || "clair") + ", sans loi inverse du carré<br>"
          + "Éclairement direct : <span class='mono'>" + Math.round(Light.intensityAt(R, R.x, R.y, 1)).toLocaleString("fr-FR") + "</span> lux (relatifs)<br>"
          + (R.skyE
            ? "Ciel ambiant 7 500 K : <span class='mono'>" + Math.round(R.skyE).toLocaleString("fr-FR") + "</span> lux<br>"
            : "Ciel ambiant : éteint<br>")
          + "Réglage courant : 15-30 % (100 % ≈ 123 % de référence)"
        : "<b>" + model.watts + " W</b> · " + Math.round(R.lumens).toLocaleString("fr-FR") + " lm effectifs<br>"
          + "Faisceau : <span class='mono'>" + R.spread.toFixed(0) + "°</span> · Ω <span class='mono'>" + R.omega.toFixed(2) + " sr</span> · rétention <span class='mono'>×" + R.gain.toFixed(2) + "</span><br>"
          + "Éclairement à 2 m : <span class='mono'>" + Math.round(Light.intensityAt(R, R.x + R.dir.x * 2, R.y + R.dir.y * 2, 0.8)).toLocaleString("fr-FR") + "</span> lux (relatifs)<br>"
          + "Portée utile (100 lx) : <span class='mono'>" + Light.reachOf(R, 100).toFixed(1).replace(".", ",") + " m</span>";
      cur.appendChild(info);
    }

    if (el.kind === "furniture") {
      sec("Mobilier");
      const d = DATA.furnById[el.defId];
      row("Largeur", num(el.w, 0.2, 8, 0.05, v => { el.w = v; }));
      row("Profondeur", num(el.d, 0.1, 8, 0.05, v => { el.d = v; }));
      if (!d || d.shape !== "circle") row("Couleur", (() => {
        const i = document.createElement("input");
        i.type = "color"; i.value = el.color;
        i.style.cssText = "width:100%;height:28px;background:var(--bg);border:1px solid var(--line);border-radius:5px;padding:2px";
        i.addEventListener("input", () => {
          if (!gesturePushed) { History.push(S); gesturePushed = true; }
          el.color = i.value; afterChange(true); requestRender();
        });
        i.addEventListener("pointerdown", () => { gesturePushed = false; });
        i.addEventListener("change", () => { gesturePushed = false; });
        return i;
      })());
    }

    if (el.kind === "gear") {
      sec("Matériel");
      const gdI = DATA.gearById[el.defId];
      if (gdI && gdI.bounce) {
        /* Faces offertes par le modèle (ex. 5-en-1) */
        const facesI = gdI.faces || ["argent", "blanc", "or", "noir"];
        if (facesI.indexOf(el.surface) < 0) el.surface = facesI[0];
        row("Surface", sel(facesI.map(f => [f, DATA.SURFACE_FR[f] || f]), el.surface, v => { el.surface = v; }));
        row(gdI.ph ? "Largeur" : "Diamètre", num(el.w, 0.3, 3, 0.05, v => { el.w = v; if (!gdI.ph) el.d = v; }));
        /* Item 15 (2026-12-20) : hauteur réglable (disque : centre,
           panneau : haut) + couplage avec un pied de la scène */
        row("Hauteur", rng(el.height, gdI.ph ? 0.5 : 0.35, gdI.ph ? 3.0 : 2.8, 0.05,
          v => { el.height = v; }, v => v.toFixed(2) + " m" + (gdI.ph ? " (haut)" : " (centre)")));
        const standsI = S.elements
          .filter(q => q.kind === "gear" && DATA.STAND_IDS.indexOf(q.defId) >= 0)
          .sort((a, b) => a.name.localeCompare(b.name, "fr"));
        row("Trépied", sel([["", "— Pied intégré —"]].concat(standsI.map(q => [q.id, q.name])),
          el.standId || "", v => { setHold(el, v ? S.elements.find(q => q.id === v) || null : null); }));
        const stI = el.standId ? S.elements.find(q => q.id === el.standId) : null;
        const infT = document.createElement("div");
        infT.className = "insp-info";
        infT.innerHTML = (stI ? "Monté sur <b>" + esc(stI.name) + "</b>" : "Pied intégré")
          + " — " + (gdI.ph ? "haut" : "centre") + " à <span class='mono'>"
          + (+el.height).toFixed(2).replace(".", ",") + " m</span>";
        cur.appendChild(infT);
      }
      if (gdI && gdI.cutTilt) {
        /* R11 : cutter bash — toile inclinée, montage sur un pied de la
           scène (C-stand) comme les réflecteurs */
        const standsC = S.elements
          .filter(q => q.kind === "gear" && DATA.STAND_IDS.indexOf(q.defId) >= 0)
          .sort((a, b) => a.name.localeCompare(b.name, "fr"));
        row("Trépied", sel([["", "— Pied intégré —"]].concat(standsC.map(q => [q.id, q.name])),
          el.standId || "", v => { setHold(el, v ? S.elements.find(q => q.id === v) || null : null); }));
        const stC = el.standId ? S.elements.find(q => q.id === el.standId) : null;
        const infC = document.createElement("div");
        infC.className = "insp-info";
        infC.innerHTML = (stC ? "Monté sur <b>" + esc(stC.name) + "</b>" : "Pied intégré")
          + " — toile inclinée (cut bas)";
        cur.appendChild(infC);
      }
      if (el.defId === "boom") {
        row("Bras", rng(el.arm, 0.4, 1.6, 0.05, v => { el.arm = v; }, v => v.toFixed(2) + " m"));
        row("Hauteur", rng(el.height, 0.8, 2.6, 0.05, v => { el.height = v; }, v => v.toFixed(2) + " m"));
      }
      /* Nuit 2026-12-20 : hauteur pour tous les pieds (magic leg bas,
         C-stand / combo perche grip) + largeur de tout tissu */
      if (el.defId === "tripod" || el.defId === "magic-leg") {
        const mlI = el.defId === "magic-leg";
        row("Hauteur", rng(el.height, mlI ? 0.3 : 0.5, mlI ? 1.2 : 3, 0.05, v => { el.height = v; }, v => v.toFixed(2) + " m"));
        if (!mlI) row("Étiquette", txt(el.payload || "", v => { el.payload = v; }));
      }
      if (el.defId === "c-stand" || el.defId === "combo-stand") { /* audit (b) : id catalogue « c-stand » */
        row("Hauteur", rng(el.height, 1.2, 3.6, 0.05, v => { el.height = v; }, v => v.toFixed(2) + " m"));
      }
      if (el.defId === "mic-stand") {
        row("Hauteur", rng(el.height, 0.6, 2.2, 0.05, v => { el.height = v; }, v => v.toFixed(2) + " m"));
      }
      /* redo Blushtools P4a : hauteur du rigging (truss/goalpost/jib) +
         texte libre de la note fléchée */
      if (gdI && ["truss", "goalpost", "jib"].indexOf(gdI.shape) >= 0) {
        row("Hauteur", rng(el.height, 0.5, 5, 0.05, v => { el.height = v; }, v => v.toFixed(2) + " m"));
      }
      if (gdI && gdI.shape === "note") {
        row("Texte", txt(el.noteTxt || "", v => { el.noteTxt = v; }));
      }
      /* L'inverse (item 15) : monter un réflecteur de la scène sur ce pied */
      if (DATA.STAND_IDS.indexOf(el.defId) >= 0) {
        const reflsI = S.elements
          .filter(q => q.kind === "gear"
            && ((DATA.gearById[q.defId] || {}).bounce || (DATA.gearById[q.defId] || {}).block === 1))
          .sort((a, b) => a.name.localeCompare(b.name, "fr"));
        row("Réflecteur", sel([["", "— Aucun —"]].concat(reflsI.map(q => [q.id, q.name])),
          el.holdId || "", v => { setHold(v ? S.elements.find(q => q.id === v) || null : null, el); }));
      }
      if (gdI && gdI.emit) {
        /* §5.3 pratiques visibles : allumée/éteinte + repère photométrique */
        row("Allumée", check(el.emitOn !== false, v => { el.emitOn = v; }));
        const infP = document.createElement("div");
        infP.className = "insp-info";
        const pct1M = gdI.emit.lm / (4 * Math.PI) / Light.EXPO_REF * 100;
        infP.innerHTML = "<b>Pratique</b> · source ponctuelle " + gdI.emit.lm + " lm · " + gdI.emit.cct + " K<br>"
          + "Émission à " + (gdI.emit.h || 1.2) + " m — ≈ " + pct1M.toFixed(1).replace(".", ",") + " % d'exposition à 1 m (face)<br>"
          + "E = lm / 4π·d² — sans faisceau, sans orientation";
        cur.appendChild(infP);
      }
      if (gdI && gdI.block === 1 && !gdI.bounce) {
        /* R2 (2026-12-25) : grip tissu — hauteur sur pied (pilote l'occultation
           lumière→sujet) + transmission de la toile (0 = opaque, 100 = libre) */
        row("Hauteur", rng(el.height, 0.4, 3.2, 0.05, v => { el.height = v; }, v => v.toFixed(2) + " m"));
        const tr0 = el.transmit !== undefined ? el.transmit : (gdI.transmit || 0);
        row("Transmission", rng(Math.round(tr0 * 100), 0, 100, 5,
          v => { el.transmit = v / 100; }, v => v + " %"));
        row("Largeur", num(el.w, 0.3, 4, 0.05, v => { el.w = v; }));
      } else if (Light.GEAR_H[el.defId] === null) {
        row("Largeur", num(el.w, 0.3, 4, 0.05, v => { el.w = v; }));
      }
    }

    /* Boutons d'action */
    const acts = document.createElement("div");
    acts.className = "modal-actions";
    acts.style.marginTop = "12px";
    const bDup = document.createElement("button"); bDup.className = "mbtn"; bDup.textContent = "Dupliquer";
    bDup.onclick = () => duplicateEl(el);
    const bDel = document.createElement("button"); bDel.className = "mbtn"; bDel.textContent = "Supprimer";
    bDel.onclick = () => deleteEl(el);
    acts.appendChild(bDup); acts.appendChild(bDel);
    box.appendChild(acts);
  }

  /* Couplage trépied ⇄ réflecteur (item 15, 2026-12-20) : refl = le
     réflecteur, stand = le pied de la scène (null = retirer). Les deux
     références se désignent ; le disque est ramené à la position du pied
     et centré sur sa tête (disques seuls — les panneaux ont leurs pieds). */
  function setHold(refl, stand) {
    if (refl && refl.standId) {
      const old = S.elements.find(q => q.id === refl.standId);
      if (old && old.holdId === refl.id) old.holdId = "";
      refl.standId = "";
    }
    if (stand && stand.holdId) {
      const oldR = S.elements.find(q => q.id === stand.holdId);
      if (oldR && oldR.standId === stand.id) oldR.standId = "";
      stand.holdId = "";
    }
    if (refl && stand) {
      refl.standId = stand.id;
      stand.holdId = refl.id;
      refl.x = stand.x;
      refl.y = stand.y;
      const gdR = DATA.gearById[refl.defId];
      if (!(gdR && gdR.ph)) {
        refl.height = Math.round(Math.min(Math.max(stand.height || 1.5, 0.35), 2.8) * 20) / 20;
      }
    }
  }

  /* ══════════ Divers ══════════ */
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }
  let toastTimer = 0;
  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.add("hidden"), 2200);
  }

  return { start, fitView, requestRender, toast,
    get scene() { return S; }, set scene(v) { S = v; },
    get view() { return view; },
    drawGhost() { return ghostEl; },
  };
})();