/* ═══════════════════════════════════════════════════════════
   Light on set — main.js : amorçage
   ═══════════════════════════════════════════════════════════ */
"use strict";

(function () {
  function boot() {
    UI.start();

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