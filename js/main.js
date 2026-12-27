/* ═══════════════════════════════════════════════════════════
   Light on set — main.js : amorçage
   ═══════════════════════════════════════════════════════════ */
"use strict";

(function () {
  function boot() {
    UI.start();

    /* R14 (2026-12-27) : le sujet est une VRAIE MAILLE 3D (GLB Meshy,
       js/meshmannequin.js) — chargement asynchrone ; les vues tombent en
       fallback 2.5D (js/mannequin.js) tant que le GLB n'est pas prêt,
       puis un redessin unique suffit à tout passer en maille. */
    if (typeof MeshMannequin !== "undefined") {   // const de script classic : PAS sur window
      MeshMannequin.load("js/mesh/mannequin.glb")
        .then(ok => { if (ok) UI.requestRender(); })
        .catch(() => {});
    }

    /* Redimensionnement → re-rendu */
    const ro = new ResizeObserver(() => UI.requestRender());
    ro.observe(document.getElementById("stage"));
    ro.observe(document.getElementById("sidebar"));
    window.addEventListener("resize", () => UI.requestRender());

    /* PWA : service worker (http/https uniquement ; file:// l'ignore) */
    if ("serviceWorker" in navigator && ["http:", "https:"].includes(location.protocol)) {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }

    /* Raccourci : double-clic sur le plan = recadrer */
    document.getElementById("plan").addEventListener("dblclick", () => UI.fitView());
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();