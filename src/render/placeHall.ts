// 黄铜大厅 (BACKLOG 180, docs/ART.md 场景): the guild's baroque hall in 齿轮港, the one place of the first chapter indoors. Far: the
// back wall, wine-red panels and tall windows with the night behind them. Middle: gilded columns, swagged curtains,
// portraits of the guild's masters, crystal chandeliers. Ground: a polished chequered floor with a carpet. Its light: the
// chandeliers' warm brass (never star gold). 鲍尔's room: the guild's great gear crest over the table.
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import type { Place } from './places';
import { chain, dither, fade, flicker, gear, glow, INK, poly } from './scenePix';

const BRASS: Ramp = ['#b08c4c', '#76592f', '#46341f'], WINE: Ramp = ['#68202d', '#431520', '#2b0e17'], WOOD: Ramp = ['#4a3028', '#31201f', '#1f1518'];
const WARM = '214,160,84';

/** A fluted brass column with a gilded capital and a gear on it, from `t` (the capital's top) down to `y`. */
function column(x: number, y: number, t = 14): void {
  tone(x - 9, t + 8, 18, y - t - 8, ['#8a6c3e', '#5a4428', '#362819']); for (const k of [-5, -1, 3]) { px(x + k, t + 26, 1, y - t - 46, '#40301d'); px(x + k + 1, t + 26, 1, y - t - 46, '#7a5e34'); }
  px(x - 14, t, 28, 8, BRASS[1]); px(x - 14, t, 28, 1, BRASS[0]); px(x - 11, t + 8, 22, 4, BRASS[2]); for (const s of [-1, 1]) { ell(x + s * 11, t + 14, 4, 4, BRASS[1]); ell(x + s * 11, t + 14, 2, 2, BRASS[2]); px(x + s * 11 - 1, t + 10, 2, 1, BRASS[0]); }
  gear(x, t + 18, 6, 8, 0, BRASS, 4);
  px(x - 12, y - 22, 24, 4, BRASS[1]); px(x - 12, y - 22, 24, 1, BRASS[0]); tone(x - 13, y - 14, 26, 14, BRASS); px(x - 10, y - 11, 20, 8, BRASS[2]); px(x - 9, y - 10, 18, 1, BRASS[1]);
}
/** A curtain hung in a swag between two columns, drawn aside to `side`. */
function curtain(x0: number, x1: number, y: number): void {
  const w = x1 - x0;
  for (let x = 0; x < w; x++) { const s = Math.sin(x / w * Math.PI), d = 20 + Math.round(s * 14), f = (x % 9) < 3 ? 0 : (x % 9) < 6 ? 1 : 2; px(x0 + x, 12, 1, d, WINE[f]); px(x0 + x, 12 + d, 1, 2, x % 3 ? BRASS[1] : BRASS[0]); }
  for (const s of [0, 1]) for (let j = 24; j < y - 34; j++) { // the falls either side, gathered by a cord
    const k = Math.abs(j - 104) / 80, wd = Math.round(5 + Math.min(1, k) * 10); for (let i = 0; i < wd; i++) px(s ? x1 - 1 - i : x0 + i, j, 1, 1, WINE[i % 4 === 0 ? 0 : i % 4 === 3 ? 2 : 1]); if (j > 101 && j < 106) px(s ? x1 - wd : x0, j, wd, 1, j === 102 ? BRASS[0] : BRASS[1]);
  }
}
/** A guild master's portrait in a gilt frame: a round belly, a chain of office, no face to know them by. */
function portrait(x: number, y: number, i: number): void {
  tone(x - 15, y - 20, 30, 38, BRASS); px(x - 12, y - 17, 24, 32, '#1c161c'); dither(x - 12, y - 17, 24, 14, '#2c2226', 0.5);
  ell(x, y + 12, 9 + (i % 2) * 2, 10, ['#3a2a3a', '#2a3444', '#3a3226'][i % 3]); px(x - 11, y + 15, 23, 3, BRASS[2]); ell(x, y - 4, 4, 5, '#7a6250'); px(x - 4, y - 10, 9, 3, ['#8a857c', '#3a2c24', '#5a3a26'][i % 3]); if (i % 2) px(x - 3, y - 13, 7, 4, '#1a1418'); for (let k = -4; k <= 4; k += 2) px(x + k, y + 6 + (4 - Math.abs(k)) / 2, 1, 1, BRASS[0]);
  px(x - 3, y - 23, 6, 3, BRASS[0]);
}
/** A chandelier hanging at y: two rings of candles, strings of crystal. */
function chandelier(x: number, y: number, s: number): void {
  const w = Math.round(26 * s);
  chain(x, 0, y - 18, BRASS[0], BRASS[2]); ell(x, y - 16, 4, 4, BRASS[1]);
  for (const k of [-1, 1]) { limb(x, y - 16, x + k * w, y - 3, 2, 1, BRASS); limb(x, y - 14, x + k * w * 0.5, y + 5, 2, 1, BRASS); }
  px(x - w, y - 2, w * 2, 3, BRASS[1]); px(x - w, y - 2, w * 2, 1, BRASS[0]); px(x - w / 2, y + 5, w, 2, BRASS[1]);
  for (let q = -w; q <= w; q += 5) { const d = 3 + Math.round((1 - Math.abs(q) / w) * 9); for (let j = 0; j < d; j += 2) px(x + q, y + 2 + j, 1, 1, j % 4 ? '#6a7488' : '#aab4c4'); } // crystal
  px(x - 1, y + 14, 3, 4, '#8a94a8'); px(x, y + 18, 1, 2, '#c0c8d4');
  for (const [q, j] of candles(s)) { px(x + q - 1, y + j - 4, 2, 4, '#c8bda4'); }
}
const candles = (s: number): [number, number][] => [[-26 * s, -2], [-13 * s, -2], [0, -2], [13 * s, -2], [25 * s, -2]].map(([a, b]) => [Math.round(a), b]);
/** The chandeliers on the middle layer: x, y, size. */
const LIGHTS: readonly (readonly (readonly [number, number, number])[])[] = [[[150, 58, 1], [430, 58, 1], [710, 58, 1]], [[10, 58, 1], [290, 58, 1], [570, 58, 1], [820, 58, 1]], [[150, 58, 1], [500, 56, 1.7], [790, 58, 1]]];

export const hall: Place = {
  open: true, door: ['#a08048', '#5a4428', '#33261b'],
  far(w, h, v) {
    fade(0, 0, w, h, ['#140d14', '#1e1219', '#27161d', '#2c1a1f']);
    for (let x = (v * 37) % 60 - 60, i = 0; x < w; x += 62, i++) {
      if (i % 2) { // a tall window: the night behind lead
        poly([[x + 12, 150], [x + 12, 56], [x + 31, 28], [x + 50, 56], [x + 50, 150]], '#4a3820'); poly([[x + 15, 147], [x + 15, 58], [x + 31, 33], [x + 47, 58], [x + 47, 147]], '#161c34'); dither(x + 15, 100, 32, 47, '#263052', 0.5);
        px(x + 30, 34, 2, 113, '#33281e'); for (let y = 58; y < 147; y += 18) px(x + 15, y, 32, 1, '#33281e'); for (const [a, b] of [[20, 70], [38, 64], [25, 92], [42, 84]]) px(x + a, b, 1, 1, '#8a93bc'); // a few stars
      } else { for (const y of [36, 96]) { px(x + 8, y, 46, 50, '#3a2024'); px(x + 10, y + 2, 42, 46, '#24141b'); px(x + 8, y, 46, 1, '#57402a'); dither(x + 12, y + 4, 38, 42, '#301a21', 0.4); } gear(x + 31, 61, 9, 10, 0, ['#5a4428', '#412f20', '#2a1f1a'], 4); }
      px(x, 20, 4, 160, '#33222a'); px(x, 20, 1, 160, '#4a3430');
    }
    px(0, 16, w, 5, '#4a3824'); px(0, 16, w, 1, '#6e5434'); for (let x = 0; x < w; x += 8) px(x, 21, 4, 3, '#33271d'); px(0, 152, w, 4, '#43321f'); px(0, 156, w, h - 156, '#1c1217'); // cornice and wainscot
  },
  mid(w, h, v) {
    const y = h - 4, step = 140;
    for (let x = 80, i = 0; x < w + step; x += step, i++) { if (v === 2 && x === 500) continue; if (v === 2 && x === 640) curtain(x - step * 2 + 9, x - 9, y); else curtain(x - step + 9, x - 9, y); column(x, y); }
    // between the columns: portraits, a sideboard with silver and a tall clock by turns
    for (let x = 10, i = v; x < w; x += step, i++) {
      if (v === 2 && x > 400 && x < 620) continue;
      if (i % 2) { portrait(x - 24, 92, i); portrait(x + 24, 92, i + 1); }
      else { tone(x - 11, y - 76, 22, 76, WOOD); px(x - 13, y - 80, 26, 5, WOOD[0]); ell(x, y - 62, 8, 8, BRASS[1]); ell(x, y - 62, 6, 6, '#b8ae98'); px(x, y - 67, 1, 6, INK); px(x, y - 62, 4, 1, INK); px(x - 5, y - 46, 10, 34, '#140e12'); px(x, y - 46, 1, 22, BRASS[1]); ell(x, y - 23, 3, 3, BRASS[0]); }
      if (i % 2) { tone(x - 38, y - 24, 76, 24, WOOD); px(x - 40, y - 26, 80, 3, WOOD[0]); for (let k = 0; k < 3; k++) { px(x - 34 + k * 24, y - 19, 20, 14, WOOD[2]); px(x - 25 + k * 24, y - 13, 2, 2, BRASS[0]); } for (const [k, z] of [[-28, 8], [-12, 12], [6, 7], [24, 10]]) { px(x + k, y - 26 - z, 3, z, BRASS[1]); px(x + k - 2, y - 27 - z, 7, 3, BRASS[0]); } }
    }
    for (const [x, q, s] of LIGHTS[v]) chandelier(x, q, s);
    if (v === 2) { gear(500, 112, 32, 18, 0, BRASS, 8); ell(500, 112, 12, 12, WINE[1]); gear(500, 112, 8, 8, 0, BRASS, 4); for (const s of [-1, 1]) { gear(500 + s * 47, 124, 12, 10, 0.5, BRASS, 4); limb(500 + s * 20, 148, 500 + s * 60, 142, 6, 2, WINE); } }
  },
  floor(w, h, v) {
    const r = makeLcg(70 + v), rows = [3, 9, 17, 27, 40, 56, 74, h];
    px(0, 0, w, h, '#241a1e');
    for (let i = 0; i < rows.length - 1; i++) { // chequered marble, bigger toward the viewer
      const y0 = rows[i], y1 = rows[i + 1], tw = 26 + i * 7;
      for (let x = -((i % 2) * tw), k = i; x < w; x += tw, k++) { px(x, y0, tw, y1 - y0, k % 2 ? '#33272a' : '#1e161b'); px(x, y0, tw, 1, k % 2 ? '#463538' : '#2a2025'); if (r() < 0.35) limb(x + 3, y0 + 2, x + tw * 0.6, y1 - 2, 1, 1, k % 2 ? ['#3e3032', '#3e3032', '#3e3032'] : ['#281e23', '#281e23', '#281e23']); }
    }
    px(0, 0, w, 3, '#0e090c');
    // the carpet down the middle: deep wine, dark enough for the red warnings on it, a brass border of cogs, woven dark
    px(0, 27, w, 29, '#2a121c'); dither(0, 29, w, 25, '#331623', 0.4); for (const y of [27, 53]) { px(0, y, w, 3, '#5a4428'); px(0, y, w, 1, '#7a5e34'); for (let x = 0; x < w; x += 6) px(x, y + 1, 3, 1, '#33261b'); }
    for (let x = 30; x < w; x += 64) { ell(x, 41, 7, 5, '#45242c'); ell(x, 41, 4, 3, '#2a121c'); for (const q of [-10, 9]) px(x + q, 40, 2, 2, '#45242c'); }
    for (const [x0] of LIGHTS[v]) { const x = x0 + 112; for (const [y, n] of [[4, 22], [58, 24]]) { g.globalAlpha = 0.04; for (const k of [26, 22, 18, 14, 10, 6]) px(x - k, y, k * 2, n, '#d6a054'); g.globalAlpha = 1; } } // the lights in the polish
  },
  live(sx, v, lit) {
    for (const [i, [x0, y, s]] of LIGHTS[v].entries()) {
      const x = Math.round(sx(x0)); if (x < -120 || x > 600) continue;
      if (lit) { glow(x, y - 4, Math.round(74 * s), WARM, 0.34 + 0.04 * flicker(i)); for (const [k, [q, j]] of candles(s).entries()) { const f = flicker(i * 5 + k); px(x + q - 1, y + j - 6 - Math.round(f), 2, 2 + Math.round(f), '#e8b468'); px(x + q, y + j - 5, 1, 1, '#f4dcae'); } }
      const tw = Math.floor(game.atime * 3 + i * 5) % 11; px(x - 25 + tw * 5, y + 4 + (tw % 3) * 2, 1, 1, '#dfe6ee'); // a crystal catching the light
    }
  },
  piece(i) { column(-24, 0, -116 + i * 14); if (!i) column(28, 0, -116); },
};
