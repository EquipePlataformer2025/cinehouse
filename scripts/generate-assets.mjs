import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = process.cwd();
const iconsDir = path.join(root, 'public', 'icons');
const mediaDir = path.join(root, 'public', 'media');
const subsDir = path.join(root, 'public', 'subtitles');

fs.mkdirSync(iconsDir, { recursive: true });
fs.mkdirSync(mediaDir, { recursive: true });
fs.mkdirSync(subsDir, { recursive: true });

// CRC32 para chunks PNG válidos
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function pointInSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function pointInTriangle(px, py, ax, ay, bx, by, cx, cy) {
  const v0x = cx - ax;
  const v0y = cy - ay;
  const v1x = bx - ax;
  const v1y = by - ay;
  const v2x = px - ax;
  const v2y = py - ay;
  const dot00 = v0x * v0x + v0y * v0y;
  const dot01 = v0x * v1x + v0y * v1y;
  const dot02 = v0x * v2x + v0y * v2y;
  const dot11 = v1x * v1x + v1y * v1y;
  const dot12 = v1x * v2x + v1y * v2y;
  const inv = 1 / (dot00 * dot11 - dot01 * dot01);
  const u = (dot11 * dot02 - dot01 * dot12) * inv;
  const v = (dot00 * dot12 - dot01 * dot02) * inv;
  return u >= 0 && v >= 0 && u + v <= 1;
}

function generateCineHouseIcon(size, maskable = false) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const scale = maskable ? 0.68 : 0.86;
  const cx = size / 2;
  const cy = size / 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filtro PNG None

    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      // Fundo radial escuro (#090909 com brilho sutil carmesim no centro)
      const distCenter = Math.hypot(x - cx, y - cy) / (size * 0.55);
      const glow = Math.max(0, 1 - distCenter);
      let r = Math.round(9 + glow * 28);
      let g = Math.round(9 + glow * 3);
      let b = Math.round(9 + glow * 5);
      let a = 255;

      // Coordenadas normalizadas [-1, 1] ajustadas para safe-zone maskable
      const nx = ((x - cx) / (size * 0.5)) / scale;
      const ny = ((y - cy) / (size * 0.5)) / scale;

      // Contorno da "casa de cinema"
      const roofLeft = pointInSegmentDistance(nx, ny, -0.58, -0.14, 0, -0.58);
      const roofRight = pointInSegmentDistance(nx, ny, 0, -0.58, 0.58, -0.14);
      const wallLeft = pointInSegmentDistance(nx, ny, -0.52, -0.16, -0.52, 0.58);
      const wallRight = pointInSegmentDistance(nx, ny, 0.52, -0.16, 0.52, 0.58);
      const floor = pointInSegmentDistance(nx, ny, -0.52, 0.58, 0.52, 0.58);
      const strokeDist = Math.min(roofLeft, roofRight, wallLeft, wallRight, floor);

      const insideHouse =
        nx >= -0.52 &&
        nx <= 0.52 &&
        ny <= 0.58 &&
        ny >= -0.58 + Math.abs(nx) * 0.75;

      if (insideHouse) {
        r = 22;
        g = 22;
        b = 24;
      }

      if (strokeDist < 0.085) {
        r = 229; // #E50914
        g = 9;
        b = 20;
      }

      // Ícone Play central em #FF2638
      if (pointInTriangle(nx, ny, -0.17, -0.14, -0.17, 0.36, 0.27, 0.11)) {
        r = 255;
        g = 38;
        b = 56;
      }

      // Borda discreta não-maskable
      if (!maskable) {
        const rx = Math.abs(x - cx) / (size * 0.5);
        const ry = Math.abs(y - cy) / (size * 0.5);
        if (rx > 0.96 || ry > 0.96) {
          r = 41;
          g = 41;
          b = 41;
        }
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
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

  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.join(iconsDir, 'icon-192x192.png'), generateCineHouseIcon(192, false));
fs.writeFileSync(path.join(iconsDir, 'icon-512x512.png'), generateCineHouseIcon(512, false));
fs.writeFileSync(path.join(iconsDir, 'maskable-512x512.png'), generateCineHouseIcon(512, true));
fs.writeFileSync(path.join(iconsDir, 'apple-touch-icon.png'), generateCineHouseIcon(180, false));

// Legendas WebVTT em Português (Brasil) e Inglês
const vttPtBr = `WEBVTT

00:00:00.000 --> 00:00:03.500
Bem-vindo ao player oficial do CineHouse.

00:00:03.500 --> 00:00:07.000
Reprodução de vídeo autorizado com suporte a legendas WebVTT.

00:00:07.000 --> 00:00:10.500
Seu progresso é salvo automaticamente a cada 10 segundos.

00:00:10.500 --> 00:00:15.000
Aproveite o filme com a família!
`;

const vttEn = `WEBVTT

00:00:00.000 --> 00:00:03.500
Welcome to the official CineHouse player.

00:00:03.500 --> 00:00:07.000
Authorized video playback with WebVTT subtitle support.

00:00:07.000 --> 00:00:10.500
Your progress is saved automatically every 10 seconds.

00:00:10.500 --> 00:00:15.000
Enjoy the movie with your family!
`;

fs.writeFileSync(path.join(subsDir, 'demo-pt-BR.vtt'), vttPtBr, 'utf-8');
fs.writeFileSync(path.join(subsDir, 'demo-en.vtt'), vttEn, 'utf-8');

// Vídeo de teste MP4 autorizado (Creative Commons - Blender Foundation / Big Buck Bunny 10s)
const demoVideoPath = path.join(mediaDir, 'cinehouse-demo.mp4');
const alreadyValid = fs.existsSync(demoVideoPath) && fs.statSync(demoVideoPath).size > 20_000;

async function ensureDemoVideo() {
  if (alreadyValid) return;

  const candidates = [
    'https://www.w3schools.com/html/mov_bbb.mp4',
    'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  ];

  for (const url of candidates) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20_000);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      if (res.ok) {
        const buffer = Buffer.from(await res.arrayBuffer());
        if (buffer.length > 20_000) {
          fs.writeFileSync(demoVideoPath, buffer);
          console.log(`[CineHouse] Vídeo local de demonstração baixado (${Math.round(buffer.length / 1024)} KB)`);
          return;
        }
      }
    } catch {
      // tenta próximo espelho autorizado
    }
  }

  console.warn('[CineHouse] Aviso: não foi possível baixar o MP4 local agora; streams HTTPS Creative Commons continuam ativos no player.');
}

await ensureDemoVideo();
console.log('[CineHouse] Ícones PNG e legendas WebVTT gerados com sucesso.');
