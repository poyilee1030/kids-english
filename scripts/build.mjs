// 產生 app 圖示,並把內容雜湊寫進 sw.js 的 VERSION。
// `--check`:只檢查有沒有忘記重跑(給測試用),不寫檔。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';

const app = new URL('../app/', import.meta.url);
const read = (f) => readFileSync(new URL(f, app));

function png(size, pixelAt) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hex = pixelAt(Math.floor((x * 24) / size), Math.floor((y * 24) / size));
      raw.writeUIntBE(parseInt(hex.slice(1), 16), y * (size * 3 + 1) + 1 + x * 3, 3);
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// 24×24 的構圖:天空、草地,中間一張寫著 A 的卡片。
const A = ['...XX...', '..XXXX..', '.XX..XX.', 'XX....XX', 'XX....XX', 'XXXXXXXX', 'XX....XX', 'XX....XX', 'XX....XX'];
const iconPixel = (x, y) => {
  if (A[y - 6]?.[x - 8] === 'X') return '#c8372d';
  if (x >= 4 && x < 20 && y >= 3 && y < 19) return y === 18 ? '#d9bd8b' : '#fff6df';
  if (y >= 22) return '#94673d';
  return y >= 20 ? '#5aad3d' : '#8ed4f5';
};

const check = process.argv.includes('--check');
if (!check) {
  mkdirSync(new URL('icons/', app), { recursive: true });
  for (const size of [192, 512]) writeFileSync(new URL(`icons/icon-${size}.png`, app), png(size, iconPixel));
}

const sw = read('sw.js').toString();
const files = [...sw.match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './');
const hash = createHash('sha256');
hash.update(sw.replace(/const VERSION = '.*'/, ''));
for (const f of files) hash.update(f).update(read(f));
const version = hash.digest('hex').slice(0, 12);

if (check) {
  if (!sw.includes(`const VERSION = '${version}'`)) {
    console.error('app/ 改過但 sw.js 的 VERSION 沒更新,請跑 npm run build');
    process.exit(1);
  }
} else {
  writeFileSync(new URL('sw.js', app), sw.replace(/const VERSION = '.*'/, `const VERSION = '${version}'`));
}
console.log(`sw VERSION ${version}`);
