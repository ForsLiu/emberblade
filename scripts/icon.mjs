// The game's icon (docs/ART.md "图标"): one 32×32 grid, blown up by whole pixels into every size a page, a phone or
// the desktop build asks for. `node scripts/icon.mjs` writes them to public/icons/; tests/unit/icon192 redraws and compares.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

/** The only colours on the card: indigo, antique gold rim, starlight white and gold, lamp orange. */
export const COLORS = { '.': '#232a4a', b: '#b08d57', w: '#fff6d8', g: '#ffd36b', o: '#ff8a2a' };

export const GRID = `
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
b..............................b
b..............................b
b..............................b
b.........................g....b
b...............g........g.....b
b...............g......gg......b
b...............g.....gwg......b
b...............w....gwg.......b
b..............gwg..gwg........b
b..............gwg.gwg.........b
b.............ggwggwg..........b
b............ggwwwgg...........b
b..........gggwwwwwggg.........b
b......gggwwwwwwwwwwwwwggg.....b
b..........gggwwwwwggg.........b
b............ggwwwgg...........b
b.............ggwgg............b
b..............gwg.............b
b.....b.....b..gwg.............b
b....bob...bob..w..............b
b...booob.booob.g..............b
b...booob.booob.g..............b
b...booob.booob.g..............b
b...bbbbb.bbbbb................b
b...booob.booob................b
b...booob.booob................b
b...bbbbb.bbbbb................b
b..............................b
b..............................b
b..............................b
bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
`.trim().split('\n');

/**
 * The files: the picture's side in pixels and how big one cell is; what is left over is an indigo margin.
 * `mask` is for phones that crop to a circle: no rim (it would be cut), and the star inside the middle 80%.
 */
export const ICONS = [
  { file: 'icon-32.png', size: 32, cell: 1 },
  { file: 'icon-64.png', size: 64, cell: 2 },
  { file: 'icon-180.png', size: 180, cell: 5 },
  { file: 'icon-192.png', size: 192, cell: 6 },
  { file: 'icon-512.png', size: 512, cell: 16 },
  { file: 'icon-mask-512.png', size: 512, cell: 12, mask: true },
];

/** The picture as rows of RGB bytes. */
export function pixels({ size, cell, mask = false }) {
  const pad = (size - GRID.length * cell) / 2;
  const out = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const row = Math.floor((y - pad) / cell), col = Math.floor((x - pad) / cell), edge = GRID.length - 1;
    const rim = row === 0 || col === 0 || row === edge || col === edge;
    const c = (mask && rim ? undefined : GRID[row]?.[col]) ?? '.';
    out.writeUIntBE(parseInt(COLORS[c].slice(1), 16), (y * size + x) * 3, 3);
  }
  return out;
}

const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  let crc = 0xffffffff;
  for (const b of body) crc = CRC[(crc ^ b) & 255] ^ (crc >>> 8);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

/** An 8-bit RGB PNG, every row stored as it is (filter 0). */
export function png(icon) {
  const { size } = icon, rgb = pixels(icon);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const rows = [];
  for (let y = 0; y < size; y++) rows.push(Buffer.from([0]), rgb.subarray(y * size * 3, (y + 1) * size * 3));
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.concat(rows), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = fileURLToPath(new URL('../public/icons/', import.meta.url));
  mkdirSync(dir, { recursive: true });
  for (const icon of ICONS) writeFileSync(dir + icon.file, png(icon));
  console.log(`icons: ${ICONS.length} files in public/icons/`);
}
