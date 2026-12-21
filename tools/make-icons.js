/* ═══════════════════════════════════════════════════════════
   Light on set — générateur d'icônes PWA (PNG sans dépendance)
   Usage : node tools/make-icons.js  (depuis la racine de l'app)
   Dessine : cadre de plan + ampoule ambrée + rayons.
   ═══════════════════════════════════════════════════════════ */
"use strict";
const zlib = require("zlib");
const fs = require("fs");
const path = require("path");

/* ── Encodeur PNG minimal (RGB 8 bits, filtre 0) ── */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePNG(w, h, rgb) {
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0; // filtre None
    rgb.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/* ── Formes ── */
const AMBER = [240, 168, 60];
const BG = [25, 28, 34];

function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - (hw - r);
  const qy = Math.abs(py - cy) - (hh - r);
  const ax = Math.max(qx, 0), ay = Math.max(qy, 0);
  return Math.hypot(ax, ay) + Math.min(Math.max(qx, qy), 0) - r;
}
function segDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function drawIcon(N) {
  const rgb = Buffer.alloc(N * N * 3);
  const u = N / 512;                       // unités : rapporté à 512
  const c = N / 2;

  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let col = BG;
      /* Léger dégradé vertical de fond */
      const g = 1 + (y / N - 0.5) * 0.16;
      col = [BG[0] * g, BG[1] * g, BG[2] * g];

      /* Cadre de plan (rectangle arrondi, bord ambre) */
      const dFrame = Math.abs(sdRoundRect(x, y, c, c, 218 * u, 218 * u, 44 * u)) - 4 * u;
      if (dFrame < 1.2 * u) col = AMBER;

      /* Ampoule : globe */
      const bulbX = c, bulbY = 236 * u, bulbR = 88 * u;
      const dCircle = Math.hypot(x - bulbX, y - bulbY) - bulbR;
      if (dCircle < 1 * u) col = AMBER;

      /* Col + culot (deux barres) */
      if (Math.abs(x - bulbX) < 34 * u && y > bulbY + bulbR * 0.72 && y < bulbY + bulbR * 0.72 + 26 * u) col = AMBER;
      if (Math.abs(x - bulbX) < 26 * u && y >= bulbY + bulbR * 0.72 + 32 * u && y < bulbY + bulbR * 0.72 + 52 * u) col = AMBER;

      /* Filament : S dans le globe (fond sombre) */
      const fy = (y - (bulbY - 10 * u)) / (34 * u);
      const fx = (x - bulbX) / (30 * u);
      if (Math.abs(fy - Math.sin(fx * 2.2) * 0.8) < 0.16 && Math.abs(fx) < 1.35 && dCircle < -6 * u) {
        col = [BG[0] * 1.4, BG[1] * 1.4, BG[2] * 1.4];
      }

      /* Rayons (3, au-dessus) */
      const rays = [
        [bulbX, bulbY - bulbR - 16 * u, bulbX, bulbY - bulbR - 44 * u],
        [bulbX - 66 * u, bulbY - bulbR + 8 * u, bulbX - 88 * u, bulbY - bulbR - 16 * u],
        [bulbX + 66 * u, bulbY - bulbR + 8 * u, bulbX + 88 * u, bulbY - bulbR - 16 * u],
      ];
      for (const [x1, y1, x2, y2] of rays) {
        if (segDist(x, y, x1, y1, x2, y2) < 5 * u) col = AMBER;
      }

      const i = (y * N + x) * 3;
      rgb[i] = Math.max(0, Math.min(255, col[0]));
      rgb[i + 1] = Math.max(0, Math.min(255, col[1]));
      rgb[i + 2] = Math.max(0, Math.min(255, col[2]));
    }
  }
  return rgb;
}

/* ── Production ── */
const outDir = path.join(__dirname, "..", "icons");
fs.mkdirSync(outDir, { recursive: true });
for (const size of [192, 512]) {
  const png = encodePNG(size, size, drawIcon(size));
  const f = path.join(outDir, "icon-" + size + ".png");
  fs.writeFileSync(f, png);
  console.log(f + "  (" + png.length + " o)");
}