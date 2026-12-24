// BACKLOG 192 (SPEC M7 验收·图标): the PNGs in public/icons/ are what scripts/icon.mjs draws, in the card's colours only, and the
// manifest and the page point at them without a leading slash. The sub-path itself is opened in tests/e2e/icon192.spec.ts.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { inflateSync } from 'node:zlib';
// @ts-expect-error a plain script, no types
import * as script from '../../scripts/icon.mjs';
import text from '../../data/text.json';

interface Icon { file: string; size: number; cell: number; mask?: boolean }
const { ICONS, GRID, COLORS, pixels } = script as { ICONS: Icon[]; GRID: string[]; COLORS: Record<string, string>; pixels: (i: Icon) => Buffer };
const card = fs.readFileSync('docs/ART.md', 'utf8').split('### 图标（192）')[1].split('\n### ')[0];

/** Our own PNGs only: 8-bit RGB, one IDAT, no row filters. */
function read(file: string): { w: number; h: number; rgb: Buffer } {
  const b = fs.readFileSync(`public/icons/${file}`); expect(b.toString('latin1', 1, 4)).toBe('PNG');
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20); expect([...b.subarray(24, 29)]).toEqual([8, 2, 0, 0, 0]);
  const at = b.indexOf('IDAT'), raw = inflateSync(b.subarray(at + 4, at + 4 + b.readUInt32BE(at - 4))), rows: Buffer[] = [];
  for (let y = 0; y < h; y++) { expect(raw[y * (w * 3 + 1)]).toBe(0); rows.push(raw.subarray(y * (w * 3 + 1) + 1, (y + 1) * (w * 3 + 1))); }
  return { w, h, rgb: Buffer.concat(rows) };
}

describe('the icon', () => {
  it('every size on the card is there, and is what the script draws', () => {
    const sizes = ICONS.filter((i) => !i.mask).map((i) => i.size).sort((a, b) => b - a); expect(sizes).toEqual([512, 192, 180, 64, 32]); expect(card).toContain(sizes.join('、'));
    expect(fs.readdirSync('public/icons').sort()).toEqual(ICONS.map((i) => i.file).sort());
    for (const i of ICONS) { const p = read(i.file); expect([p.w, p.h], i.file).toEqual([i.size, i.size]); expect(p.rgb.equals(pixels(i)), `${i.file}: run node scripts/icon.mjs`).toBe(true); }
  });
  it('the colours are the palette’s, and no others', () => {
    const palette = fs.readFileSync('docs/ART.md', 'utf8').split('## 调色板')[1].split('\n## ')[0], of = (name: string): string => palette.match(new RegExp(`\\| ${name} \\| \`(#[0-9a-f]{6})\``))![1];
    const want = ['深靛', '暗金', '星光白', '星光金', '灯火橙'].map(of).sort(); expect(Object.values(COLORS).sort()).toEqual(want);
    for (const i of ICONS) { const { rgb } = read(i.file), seen = new Set<string>(); for (let k = 0; k < rgb.length; k += 3) seen.add(`#${rgb.toString('hex', k, k + 3)}`); expect([...seen].sort(), i.file).toEqual(want); }
  });
  it('32 cells a side, three empty ones inside the rim; cropped to a circle, the star and the windows are whole', () => {
    expect(GRID.length).toBe(32); const mask = ICONS.find((i) => i.mask)!;
    GRID.forEach((r, y) => { expect(r.length).toBe(32); [...r].forEach((c, x) => {
      const d = Math.min(x, y, 31 - x, 31 - y); if (d === 0) expect(c).toBe('b'); else if (d < 4) expect(c, `${x},${y}`).toBe('.');
      if (d === 0 || c === '.') return;
      const far = Math.hypot(Math.abs(x - 15.5) + 0.5, Math.abs(y - 15.5) + 0.5) * mask.cell / mask.size;
      expect(far, `${x},${y}`).toBeLessThanOrEqual('wg'.includes(c) ? 0.4 : 0.5); // the star inside the middle 80% every phone keeps
    }); });
  });
});

it('the manifest: the game’s name, full screen, icons that exist, nothing from the site’s root', () => {
  const m = JSON.parse(fs.readFileSync('public/manifest.webmanifest', 'utf8')) as Record<string, string> & { icons: { src: string; sizes: string; purpose: string }[] };
  expect([m.name, m.short_name]).toEqual([text.title, text.title]); expect([m.start_url, m.scope, m.display]).toEqual(['./', './', 'fullscreen']);
  expect(m.icons.map((i) => i.purpose)).toEqual(['any', 'any', 'maskable']);
  for (const i of m.icons) { expect(i.src).toMatch(/^icons\//); const p = read(i.src.slice(6)); expect(i.sizes).toBe(`${p.w}x${p.h}`); }
});
