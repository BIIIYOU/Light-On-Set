/* ═══════════════════════════════════════════════════════════
   Light on set — mini serveur statique de test (PWA / http)
   Usage : node tools/serve.js [port]  — aussi joignable en LAN   → http://127.0.0.1:8123
   ═══════════════════════════════════════════════════════════ */
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");

const ROOT = path.resolve(__dirname, "..");
const PORT = +(process.argv[2] || 8123);
const MIME = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon",
};

http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }).end("404"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
}).listen(PORT, "0.0.0.0", () => {
  console.log("Light on set → http://127.0.0.1:" + PORT);
  /* LAN (téléphone sur le même Wi-Fi) — 2026-12-21 */
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of (list || [])) {
      if (a.family === "IPv4" && !a.internal) console.log("   LAN  →  http://" + a.address + ":" + PORT);
    }
  }
});