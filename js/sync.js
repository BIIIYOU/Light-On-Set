/* ═══════════════════════════════════════════════════════════
   Light on set — sync.js : synchronisation Firebase RTDB (item 7)
   PC ⇄ téléphone, REST pur sans SDK :
     GET/PUT ${databaseURL}/sync/${secret}/scenes/${id}.json
   ─ réglages : modale « ☁ Sync » (URL de la base + secret + Activer),
     persistés dans lumaplans:sync ; le secret fait office de clé de
     passage (même couple sur les deux appareils) ;
   ─ poussée : Scene.persist est monkey-patché (l'app persiste après un
     debounce 900 ms ; Sauver/Ctrl+S sans attendre) → debounce 2 s →
     PUT { scene, updatedAt } + « Pousser maintenant » immédiat ;
   ─ tirée : sondage 15 s + rattrapage au boot + « Tirer maintenant » ;
     updatedAt distant STRICTEMENT plus récent que scene.updatedAt
     local → remplacement (LWW, à égalité le local gagne — pas de
     ré-application à chaque sondage) via hooks.applyRemote (ui.js) ;
   ─ tombstone : scène supprimée → PUT { deleted: 1, updatedAt } ;
     tiré « deleted » → applyRemote(id, null) : la scène est retirée
     (repli sur la plus récente, sinon nouvelle scène) ;
   ─ anti-boucle : applyRemote passe par saveStore (pas persist) —
     l'horodatage distant est conservé tel quel, aucun renvoi ;
   ─ window.__syncState() : instantané d'état pour les sondes.
   ═══════════════════════════════════════════════════════════ */
"use strict";

const Sync = (() => {
  const LS_KEY = "lumaplans:sync";
  const POLL_MS = 15000;
  const PUSH_MS = 2000;
  /* URL de la base par défaut (sync simplifiée, 2026-12-22) : une fois le
     projet Firebase créé, on cuit son databaseURL ici — la modale ☁ n'a
     plus de URL à coller. "" → saisie manuelle comme avant. */
  const DEFAULT_DB = "";
  /* Adresse publique de l'appli : le lien « 📱 Envoyer au téléphone »
     pointe toujours là (le téléphone est en PWA en ligne). */
  const PUBLIC_APP = "https://biiiyou.github.io/Light-On-Set/index.html";

  let cfg = loadCfg();
  let hooks = null;
  let pushTimer = null, pollTimer = null;
  let lastPush = 0, lastPull = 0, lastErr = "", pushing = false, pulling = false;

  function loadCfg() {
    try {
      const c = JSON.parse(localStorage.getItem(LS_KEY) || "null");
      if (!c || typeof c !== "object") return { db: "", secret: "", on: false };
      return {
        db: (typeof c.db === "string" ? c.db.trim().replace(/\/+$/, "") : "") || DEFAULT_DB,
        secret: typeof c.secret === "string" ? c.secret.trim() : "",
        on: c.on === true,
      };
    } catch (e) { return { db: "", secret: "", on: false }; }
  }
  function saveCfg() { try { localStorage.setItem(LS_KEY, JSON.stringify(cfg)); } catch (e) {} }
  function ready() { return cfg.on && !!cfg.db && !!cfg.secret; }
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

  /* ── Poussée ── */
  async function pushScene(scene) {
    if (!scene || !ready()) return "off";
    pushing = true; lastErr = "";
    try {
      await api("PUT", scene.id, { scene: scene, updatedAt: scene.updatedAt || Date.now() });
      lastPush = Date.now();
    } catch (e) { lastErr = String((e && e.message) || e); }
    pushing = false;
    return "ok";
  }
  function pushNow() { return pushScene(hooks ? hooks.currentScene() : null); }
  /* Appelée par Scene.persist (patché plus bas) — debounce 2 s */
  function markDirty(scene) {
    if (!scene || !ready()) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushScene(scene); }, PUSH_MS);
  }
  function tombstone(id) {
    if (!id || !ready()) return;
    api("PUT", id, { deleted: 1, updatedAt: Date.now() }).catch(function (e) {
      lastErr = String((e && e.message) || e);
    });
  }

  /* ── Tirée ── */
  async function pullScene(id) {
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
  function pullNow() { return pullScene(hooks ? hooks.currentId() : null); }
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
    cfg = {
      db: (typeof c.db === "string" ? c.db.trim().replace(/\/+$/, "") : "") || DEFAULT_DB,
      secret: typeof c.secret === "string" ? c.secret.trim() : "",
      on: c.on === true,
    };
    saveCfg();
    refreshPoll();
    if (ready()) pullScene(hooks ? hooks.currentId() : null);
  }
  function config() { return { db: cfg.db, secret: cfg.secret, on: cfg.on }; }
  /* Lien de configuration « 📱 Envoyer au téléphone » (sync simplifiée) :
     ouvert sur le téléphone, il pose la config (?syncdb & syncsecret, lus
     au boot par ui.js) et active la synchro — rien à ressaisir. */
  function phoneLink() {
    const c = config();
    return PUBLIC_APP + "?syncdb=" + encodeURIComponent(c.db || DEFAULT_DB)
      + "&syncsecret=" + encodeURIComponent(c.secret);
  }
  function state() {
    return { db: cfg.db, secret: cfg.secret, on: cfg.on, ready: ready(),
             lastPush: lastPush, lastPull: lastPull, lastErr: lastErr,
             pushing: pushing, pulling: pulling };
  }

  window.__syncState = function () { return state(); };

  return { bind: bind, start: start, stop: stop, pushNow: pushNow, pullNow: pullNow,
           pushScene: pushScene, pullScene: pullScene, tombstone: tombstone,
           config: config, setConfig: setConfig, state: state, phoneLink: phoneLink };
})();