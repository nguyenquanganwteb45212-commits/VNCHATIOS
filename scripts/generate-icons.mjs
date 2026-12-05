// c:\Users\admin\OneDrive\Desktop\APPCHAT\scripts\generate-icons.mjs
// JavaScript / scripts/generate-icons.mjs / Node.js / Pure-JS PNG Store Icon Generator (1024x1024 + Android mipmaps)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function renderNovaIconPng(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const cx = size / 2;
  const cy = size / 2;
  const dotX = size * 0.74;
  const dotY = size * 0.28;
  const dotR = size * 0.068;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const t = (x + y) / (2 * size);
      // Smooth Indigo (#4f46e5) -> Violet (#9333ea) -> Fuchsia (#ec4899)
      let r, g, b;
      if (t < 0.5) {
        const u = t * 2;
        r = Math.round(79 + (147 - 79) * u);
        g = Math.round(70 + (51 - 70) * u);
        b = Math.round(229 + (234 - 229) * u);
      } else {
        const u = (t - 0.5) * 2;
        r = Math.round(147 + (236 - 147) * u);
        g = Math.round(51 + (72 - 51) * u);
        b = Math.round(234 + (153 - 234) * u);
      }

      // 4-point Nova Sparkle Star in center: |dx/s|^0.62 + |dy/s|^0.62 <= 1
      const dx = Math.abs(x - cx) / (size * 0.31);
      const dy = Math.abs(y - cy) / (size * 0.31);
      const starVal = Math.pow(dx, 0.62) + Math.pow(dy, 0.62);
      if (starVal <= 1.0) {
        r = 255;
        g = 255;
        b = 255;
      }

      // Cyan orbit accent dot top-right (#67e8f9)
      const dDot = Math.hypot(x - dotX, y - dotY);
      if (dDot <= dotR) {
        r = 103;
        g = 232;
        b = 249;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const targets = [
  { file: 'resources/icon-1024.png', size: 1024 },
  { file: 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', size: 1024 },
  { file: 'public/icon-512.png', size: 512 },
  { file: 'public/icon-192.png', size: 192 },
  { file: 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', size: 192 },
  { file: 'android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_round.png', size: 192 },
  { file: 'android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png', size: 144 },
  { file: 'android/app/src/main/res/mipmap-xxhdpi/ic_launcher_round.png', size: 144 },
  { file: 'android/app/src/main/res/mipmap-xhdpi/ic_launcher.png', size: 96 },
  { file: 'android/app/src/main/res/mipmap-xhdpi/ic_launcher_round.png', size: 96 },
  { file: 'android/app/src/main/res/mipmap-hdpi/ic_launcher.png', size: 72 },
  { file: 'android/app/src/main/res/mipmap-hdpi/ic_launcher_round.png', size: 72 },
  { file: 'android/app/src/main/res/mipmap-mdpi/ic_launcher.png', size: 48 },
  { file: 'android/app/src/main/res/mipmap-mdpi/ic_launcher_round.png', size: 48 },
];

const cache = new Map();
for (const t of targets) {
  fs.mkdirSync(path.dirname(t.file), { recursive: true });
  if (!cache.has(t.size)) cache.set(t.size, renderNovaIconPng(t.size));
  fs.writeFileSync(t.file, cache.get(t.size));
}
console.log(`Generated ${targets.length} NovaChat store & launcher icons.`);
