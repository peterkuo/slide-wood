// Original minimal MUJI-inspired wooden sliding tray icon for Slide Wood.
// Pure Node zlib PNG synthesis (zero external dependencies).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function roundedRectSDF(x, y, x0, y0, x1, y1, r) {
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const hx = (x1 - x0) / 2 - r;
  const hy = (y1 - y0) / 2 - r;
  const dx = Math.max(Math.abs(x - cx) - hx, 0);
  const dy = Math.max(Math.abs(y - cy) - hy, 0);
  return Math.hypot(dx, dy) - r;
}

function mix(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k)
  ];
}

function blendOver(dst, src, alpha) {
  return mix(dst, src, alpha);
}

mkdirSync('icons', { recursive: true });

const BG = [0xf2, 0xed, 0xe4];
const FRAME = [0xc2, 0xa3, 0x7d];
const FRAME_EDGE = [0x9b, 0x7e, 0x5a];
const WELL = [0xdf, 0xd3, 0xbf];
const HERO_TOP = [0xc1, 0x60, 0x45];
const HERO_BOT = [0xa1, 0x46, 0x2e];
const WOOD_A = [0xd8, 0xb8, 0x90];
const WOOD_B = [0x9a, 0x80, 0x66];
const WOOD_C = [0xc5, 0xbc, 0x98];
const ARROW = [0xfa, 0xf2, 0xe8];

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1) + 1;
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const v = (y + 0.5) / n;
      let col = BG;

      // Subtle linen background vignette
      col = mix([0xf6, 0xf1, 0xe9], [0xe9, 0xe0, 0xd2], v * 0.85);

      // Outer wooden tray frame
      const frameD = roundedRectSDF(u, v, 0.12, 0.12, 0.88, 0.88, 0.11);
      if (frameD < 0.008) {
        const a = Math.max(0, Math.min(1, (0.004 - frameD) * n * 0.9));
        const fc = mix(FRAME, FRAME_EDGE, Math.max(0, (v - 0.12) / 0.76) * 0.55);
        col = blendOver(col, fc, a);
      }

      // Recessed inner well
      const wellD = roundedRectSDF(u, v, 0.19, 0.19, 0.81, 0.81, 0.06);
      if (wellD < 0.008) {
        const a = Math.max(0, Math.min(1, (0.004 - wellD) * n * 0.9));
        col = blendOver(col, WELL, a);
      }

      // Right exit notch channel aligned with middle-upper row
      if (u >= 0.79 && u <= 0.90 && v >= 0.405 && v <= 0.575) {
        const notchD = roundedRectSDF(u, v, 0.78, 0.405, 0.90, 0.575, 0.02);
        const a = Math.max(0, Math.min(1, (0.004 - notchD) * n * 0.9));
        col = blendOver(col, [0xef, 0xe8, 0xdc], a);
      }

      // Top horizontal muted ash block
      const b1 = roundedRectSDF(u, v, 0.22, 0.22, 0.58, 0.37, 0.035);
      if (b1 < 0.008) {
        const a = Math.max(0, Math.min(1, (0.004 - b1) * n * 0.9));
        col = blendOver(col, mix([0xd4, 0xcc, 0xa8], WOOD_C, (v - 0.22) / 0.15), a);
      }

      // Left vertical maple block
      const b2 = roundedRectSDF(u, v, 0.22, 0.405, 0.37, 0.78, 0.035);
      if (b2 < 0.008) {
        const a = Math.max(0, Math.min(1, (0.004 - b2) * n * 0.9));
        col = blendOver(col, mix([0xde, 0xc0, 0x9b], WOOD_A, (u - 0.22) / 0.15), a);
      }

      // Right vertical smoked cedar blocker (bottom)
      const b3 = roundedRectSDF(u, v, 0.63, 0.605, 0.78, 0.78, 0.035);
      if (b3 < 0.008) {
        const a = Math.max(0, Math.min(1, (0.004 - b3) * n * 0.9));
        col = blendOver(col, mix([0xa6, 0x8b, 0x70], WOOD_B, (v - 0.605) / 0.175), a);
      }

      // Bottom horizontal honey-beech block
      const b4 = roundedRectSDF(u, v, 0.40, 0.61, 0.60, 0.78, 0.035);
      if (b4 < 0.008) {
        const a = Math.max(0, Math.min(1, (0.004 - b4) * n * 0.9));
        col = blendOver(col, WOOD_A, a);
      }

      // Hero terracotta horizontal block pointing right
      const hero = roundedRectSDF(u, v, 0.405, 0.41, 0.78, 0.57, 0.038);
      if (hero < 0.008) {
        const a = Math.max(0, Math.min(1, (0.004 - hero) * n * 0.9));
        col = blendOver(col, mix(HERO_TOP, HERO_BOT, (v - 0.41) / 0.16), a);
      }

      // Clean carved right chevron inside hero block
      if (u >= 0.55 && u <= 0.65 && v >= 0.44 && v <= 0.54) {
        const dy = Math.abs(v - 0.49);
        const lineX = 0.625 - dy;
        const dist = Math.abs(u - lineX);
        if (dist < 0.015 && dy <= 0.042) {
          const a = Math.max(0, Math.min(1, (0.014 - dist) * n * 0.9));
          col = blendOver(col, ARROW, a * 0.92);
        }
      }

      const off = rowStart + x * 3;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated Slide Wood icons (180, 192, 512)');
