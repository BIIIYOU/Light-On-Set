/* ═══════════════════════════════════════════════════════════
   Light on set — sync.js : synchronisation des scènes (R18, item 7)
   PC ⇄ téléphone, REST pur sans SDK, DEUX providers au choix
   dans la modale « ☁ Sync » :

   ─ GITHUB GIST (recommandé, zéro configuration) ─
     un token de jeton personnel (scope « gist ») collé une seule
     fois ; l'appli crée elle-même un gist secret contenant
     scenes.json = { v, at, scenes: { id: {scene,updatedAt} } }.
     TOUTES les scènes du store voyagent (fusion LWW par scène au
     push : le distant le plus récent gagne) — « mes scènes
     sauvegardées » sont accessibles des deux appareils.
     POST api.github.com/gists (création), PATCH (mise à jour),
     GET (lecture) — CORS ouvert par GitHub, token en en-tête.

   ─ FIREBASE RTDB (historique, conservé) ─
     GET/PUT ${databaseURL}/sync/${secret}/scenes/${id}.json,
     une scène à la fois (courante).

   ─ commun aux deux providers ─
   ─ poussée : Scene.persist est monkey-patché (l'app persiste après
     un debounce 900 ms ; Sauver/Ctrl+S sans attendre) → debounce
     2 s → poussée + « Pousser maintenant » immédiat : DÈS QUE LA
     SCÈNE EST SAUVEGARDÉE, l'autre appareil la reçoit ;
   ─ tirée : sondage 15 s + rattrapage au boot + « Tirer maintenant » ;
     updatedAt distant STRICTEMENT plus récent que le local →
     application (LWW, à égalité le local gagne — pas de
     ré-application à chaque sondage) via hooks.applyRemote (ui.js) ;
   ─ tombstone : scène supprimée → { deleted: 1, updatedAt } ; tirée
     « deleted » → applyRemote(id, null) : la scène est retirée
     (repli sur la plus récente, sinon nouvelle scène) ;
   ─ anti-boucle : applyRemote passe par saveStore (pas persist) —
     l'horodatage est conservé tel quel, aucun renvoi ;
   ─ window.__syncState() : instantané d'état pour les sondes.
   ═══════════════════════════════════════════════════════════ */
"use strict";

const Sync = (() => {
  const LS_KEY = "lumaplans:sync";
  const POLL_MS = 15000;
  const PUSH_MS = 2000;
  /* URL de la base Firebase par défaut (sync simplifiée, 2026-12-22) :
     une fois le projet créé, on cuit son databaseURL ici — la modale ☁
     n'a plus de URL à coller. "" → saisie manuelle. */
  const DEFAULT_DB = "";
  /* Adresse publique de l'appli : le lien « 📱 Envoyer au téléphone »
     pointe toujours là (le téléphone est en PWA en ligne). */
  const PUBLIC_APP = "https://biiiyou.github.io/Light-On-Set/index.html";
  const GH_API = "https://api.github.com";

  let cfg = loadCfg();
  let hooks = null;
  let pushTimer = null, pollTimer = null;
  let lastPush = 0, lastPull = 0, lastErr = "", pushing = false, pulling = false;

  function loadCfg() {
    try {
      const c = JSON.parse(localStorage.getItem(LS_KEY) || "null");
      if (!c || typeof c !== "object") return defCfg();
      return normCfg(c);
    } catch (e) { return defCfg(); }
  }
  function defCfg() {
    return { provider: "gist", db: "", secret: "", token: "", gistId: "", on: false };
  }
  function normCfg(c) {
    /* Ancienne config sans « provider » (Firebase seul, 2026-12-22) :
       si une base était cuite, on reste en firebase — sinon gist. */
    const legacy = c.provider !== "firebase" && c.provider !== "gist";
    return {
      provider: legacy ? ((typeof c.db === "string" && c.db.trim()) || DEFAULT_DB ? "firebase" : "gist")
                       : c.provider,
      db: (typeof c.db === "string" ? c.db.trim().replace(/\/+$/, "") : "") || DEFAULT_DB,
      secret: typeof c.secret === "string" ? c.secret.trim() : "",
      token: typeof c.token === "string" ? c.token.trim() : "",
      gistId: typeof c.gistId === "string" ? c.gistId.trim() : "",
      on: c.on === true,
    };
  }
  function saveCfg() { try { localStorage.setItem(LS_KEY, JSON.stringify(cfg)); } catch (e) {} }
  function isGist() { return cfg.provider === "gist"; }
  /* Provider gist : le token suffit (le gist est créé à la première
     poussée) ; Firebase : URL de base + secret comme avant. */
  function ready() { return cfg.on && (isGist() ? !!cfg.token : (!!cfg.db && !!cfg.secret)); }
  function urlOf(id) {
    return cfg.db + "/sync/" + encodeURIComponent(cfg.secret) + "/scenes/" + encodeURIComponent(id) + ".json";
  }
  async function api(method, id, body) {
    /* Pas d'en-tête Content-Type : requête « simple » côté CORS (file://
       et http://) — la Realtime Database de Firebase l'accepte comme le
       mock des sondes. */
    const r = await fetch(urlOf(id), { method: method, body: body ? JSON.stringify(body) : undefined });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }

  /* ══════════ Provider GitHub Gist (R18) ══════════
     Un gist secret « scenes.json » = { v:1, at, scenes:{ id: {scene,
     updatedAt} | {deleted:1, updatedAt} } }. Création automatique à la
     première poussée si gistId absent ; PATCH ensuite. */
  async function gh(method, path, body) {
    const r = await fetch(GH_API + path, {
      method: method,
      headers: {
        Authorization: "Bearer " + cfg.token,
        Accept: "application/vnd.github+json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) {
      let msg = "HTTP " + r.status;
      try { const j = await r.json(); if (j && j.message) msg += " — " + j.message; } catch (e) {}
      throw new Error(msg);
    }
    return r.json();
  }
  async function gistRead() {
    const g = await gh("GET", "/gists/" + encodeURIComponent(cfg.gistId));
    const f = g && g.files ? g.files["scenes.json"] : null;
    if (!f || typeof f.content !== "string") return { v: 1, scenes: {} };
    try {
      const d = JSON.parse(f.content);
      if (d && typeof d === "object" && d.scenes && typeof d.scenes === "object") return d;
    } catch (e) {}
    return { v: 1, scenes: {} };
  }
  /* Fusion LWW : chaque scène locale plus récente que la distante (ou
     absente du gist) remplace l'entrée distante ; les tombstones et
     scènes distantes plus récents sont conservés tels quels. */
  function mergeScenes(doc, all) {
    if (!doc.scenes || typeof doc.scenes !== "object") doc.scenes = {};
    const now = Date.now();
    for (const id in all) {
      const sc = all[id];
      if (!sc) continue;
      const upd = sc.updatedAt || now;
      const cur = doc.scenes[id];
      if (!cur || (cur.updatedAt || 0) <= upd) doc.scenes[id] = { scene: sc, updatedAt: upd };
    }
    doc.v = 1; doc.at = now;
    return doc;
  }
  async function gistWrite(doc) {
    const content = JSON.stringify(doc);
    if (cfg.gistId) {
      await gh("PATCH", "/gists/" + encodeURIComponent(cfg.gistId),
        { files: { "scenes.json": { content: content } } });
    } else {
      const g = await gh("POST", "/gists", {
        description: "Light on set — scènes synchronisées (ne pas modifier)",
        public: false,
        files: { "scenes.json": { content: content } },
      });
      if (!g || !g.id) throw new Error("gist créé sans identifiant");
      cfg.gistId = g.id; saveCfg();
    }
  }
  async function gistPush() {
    if (!ready() || !isGist()) return "off";
    pushing = true; lastErr = "";
    try {
      let doc = { v: 1, scenes: {} };
      if (cfg.gistId) {
        try { doc = await gistRead(); } catch (e) {
          /* gist illisible (supprimé côté GitHub ?) → on repart de zéro */
          doc = { v: 1, scenes: {} };
          lastErr = "lecture du gist : " + String((e && e.message) || e);
        }
      }
      const all = hooks && hooks.scenes ? hooks.scenes() : null;
      await gistWrite(mergeScenes(doc, all || {}));
      lastPush = Date.now();
    } catch (e) { lastErr = String((e && e.message) || e); }
    pushing = false;
    return "ok";
  }
  async function gistPull() {
    if (!ready() || !isGist() || !cfg.gistId) return "off";
    pulling = true; lastErr = "";
    try {
      const doc = await gistRead();
      lastPull = Date.now();
      for (const id in doc.scenes) {
        const rec = doc.scenes[id];
        if (!rec) continue;
        const local = hooks ? hooks.sceneById(id) : null;
        if ((rec.updatedAt || 0) <= ((local && local.updatedAt) || 0)) continue; /* LWW */
        if (rec.deleted && !local) continue; /* tombstone d'une scène jamais vue localement */
        hooks.applyRemote(id, rec.deleted ? null : (rec.scene || null));
      }
    } catch (e) { lastErr = String((e && e.message) || e); }
    pulling = false;
    return "ok";
  }
  async function gistTombstone(id) {
    if (!id) return;
    try {
      let doc = { v: 1, scenes: {} };
      if (cfg.gistId) { try { doc = await gistRead(); } catch (e) {} }
      doc.scenes[id] = { deleted: 1, updatedAt: Date.now() };
      doc.v = 1; doc.at = Date.now();
      await gistWrite(doc);
    } catch (e) { lastErr = String((e && e.message) || e); }
  }
  /* Bouton « ☁ Créer / connecter le gist » : pose le token, crée le gist
     (toutes les scènes locales dedans) ou vérifie la connexion. */
  async function gistConnect(token) {
    cfg.provider = "gist";
    if (typeof token === "string" && token.trim()) cfg.token = token.trim();
    saveCfg();
    if (!cfg.token) { lastErr = "token GitHub manquant"; return "off"; }
    if (!cfg.gistId) return gistPush();          /* crée le gist + pousse tout */
    return gistPull();                            /* connexion existante : vérifie */
  }

  /* ── Poussée (dispatch provider) ── */
  async function pushScene(scene) {
    if (isGist()) return gistPush();
    if (!scene || !ready()) return "off";
    pushing = true; lastErr = "";
    try {
      await api("PUT", scene.id, { scene: scene, updatedAt: scene.updatedAt || Date.now() });
      lastPush = Date.now();
    } catch (e) { lastErr = String((e && e.message) || e); }
    pushing = false;
    return "ok";
  }
  function pushNow() { return isGist() ? gistPush() : pushScene(hooks ? hooks.currentScene() : null); }
  /* Appelée par Scene.persist (patché plus bas) — debounce 2 s */
  function markDirty(scene) {
    if (!ready()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushScene(scene); }, PUSH_MS);
  }
  function tombstone(id) {
    if (!id) return;
    if (isGist()) { if (cfg.gistId) gistTombstone(id); return; }
    if (!ready()) return;
    api("PUT", id, { deleted: 1, updatedAt: Date.now() }).catch(function (e) {
      lastErr = String((e && e.message) || e);
    });
  }

  /* ── Tirée (dispatch provider) ── */
  async function pullScene(id) {
    if (isGist()) return gistPull();
    if (!id || !ready()) return "off";
    pulling = true; lastErr = "";
    try {
      const remote = await api("GET", id);
      lastPull = Date.now();
      if (remote && typeof remote === "object") {
        const local = hooks ? hooks.sceneById(id) : null;
        const newer = (remote.updatedAt || 0) > ((local && local.updatedAt) || 0);
        if (newer) hooks.applyRemote(id, remote.deleted ? null : (remote.scene || null));
      }
    } catch (e) { lastErr = String((e && e.message) || e); }
    pulling = false;
    return "ok";
  }
  function pullNow() { return isGist() ? gistPull() : pullScene(hooks ? hooks.currentId() : null); }
  function refreshPoll() {
    clearInterval(pollTimer); pollTimer = null;
    if (ready()) {
      pollTimer = setInterval(function () {
        if (!pushing && !pulling) pullScene(hooks ? hooks.currentId() : null);
      }, POLL_MS);
    }
  }

  /* ── Monkey-patch : Scene.persist → marquage push (debounce 2 s) ──
     scene.js exporte un objet littéral : persist réassignable. Le patch
     pose en place au chargement (sync.js suit scene.js dans index.html). */
  const _persist = Scene.persist;
  Scene.persist = function () {
    const r = _persist.apply(this, arguments);
    markDirty(arguments[0]);
    return r;
  };

  /* ── Cycle de vie / réglages ── */
  function bind(h) { hooks = h; }
  function start() {
    if (!ready()) return;
    refreshPoll();
    pullScene(hooks ? hooks.currentId() : null); /* rattrapage au boot */
  }
  function stop() { clearInterval(pollTimer); pollTimer = null; clearTimeout(pushTimer); }
  function setConfig(c) {
    cfg = normCfg(c);
    saveCfg();
    refreshPoll();
    if (ready()) pullScene(hooks ? hooks.currentId() : null);
  }
  function config() {
    return { provider: cfg.provider, db: cfg.db, secret: cfg.secret,
             token: cfg.token, gistId: cfg.gistId, on: cfg.on };
  }
  /* Lien de configuration « 📱 Envoyer au téléphone » : ouvert sur le
     téléphone, il pose la config (paramètres lus au boot par ui.js) et
     active la synchro — rien à ressaisir. Le lien gist contient le
     token : à s'envoyer à soi-même uniquement. */
  function phoneLink() {
    if (isGist()) {
      return PUBLIC_APP + "?syncprovider=gist&synctoken=" + encodeURIComponent(cfg.token)
        + (cfg.gistId ? "&syncgist=" + encodeURIComponent(cfg.gistId) : "");
    }
    return PUBLIC_APP + "?syncdb=" + encodeURIComponent(cdb()) + "&syncsecret=" + encodeURIComponent(cfg.secret);
  }
  function cdb() { return cfg.db || DEFAULT_DB; }
  function state() {
    return { provider: cfg.provider, db: cfg.db, secret: cfg.secret,
             token: cfg.token, gistId: cfg.gistId, on: cfg.on, ready: ready(),
             lastPush: lastPush, lastPull: lastPull, lastErr: lastErr,
             pushing: pushing, pulling: pulling };
  }

  window.__syncState = function () { return state(); };

  return { bind: bind, start: start, stop: stop, pushNow: pushNow, pullNow: pullNow,
           pushScene: pushScene, pullScene: pullScene, tombstone: tombstone,
           gistConnect: gistConnect,
           config: config, setConfig: setConfig, state: state, phoneLink: phoneLink };
})();