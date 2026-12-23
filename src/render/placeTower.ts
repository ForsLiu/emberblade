// 星塔 (BACKLOG 181, docs/ART.md 场景, 第二章的房间): inside the spire on the sea cliff. Far: the tower's round wall, tall lead
// windows with the night over the sea behind them. Middle: blue stone piers, shelves of star charts, brass armillary
// spheres turning, a great telescope. Ground: dark blue marble inlaid with the rings and lines of a star chart. Its light:
// the cool blue of the windows, small brass lamps. 赛勒斯's room: one wall is the giant astronomical clock.
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import type { Place } from './places';
import { chain, dither, fade, flame, flicker, glow, INK, lancet, moulding, poly } from './scenePix';

const BLUE: Ramp = ['#4a5684', '#2e3760', '#1c2240'], BRASS: Ramp = ['#b8954e', '#80642f', '#4a3a20'], WOOD: Ramp = ['#4c3a34', '#332724', '#201819'], PAPER: Ramp = ['#a89c80', '#7d735e', '#544d42'];
const BOOKS = ['#5a2a34', '#2f4a4e', '#4a4470', '#5e4a2c', '#33305a', '#4a2e44'];

/** A pier of blue stone, a brass collar and a star cut in its head. */
function pier(x: number, y: number, t = 0): void {
  tone(x - 11, t, 22, y - t, BLUE); for (const k of [-6, 4]) { px(x + k, t + 34, 2, y - t - 60, BLUE[2]); px(x + k + 2, t + 34, 1, y - t - 60, BLUE[0]); }
  tone(x - 15, t + 16, 30, 7, BRASS); tone(x - 13, t + 23, 26, 4, BLUE); poly([[x, t + 1], [x + 2, t + 6], [x + 7, t + 8], [x + 2, t + 10], [x, t + 15], [x - 2, t + 10], [x - 7, t + 8], [x - 2, t + 6]], BRASS[1]);
  tone(x - 14, y - 18, 28, 18, BLUE); px(x - 16, y - 20, 32, 3, BRASS[1]); px(x - 16, y - 20, 32, 1, BRASS[0]);
}
/** Shelves of books, rolled charts and jars. */
function shelves(x: number, y: number, w: number, h: number, r: () => number): void {
  tone(x, y - h, w, h, WOOD); px(x - 2, y - h - 3, w + 4, 4, WOOD[0]);
  for (let q = y - h + 4; q < y - 14; q += 19) {
    px(x + 3, q, w - 6, 16, '#120e14'); px(x + 3, q + 15, w - 6, 2, WOOD[0]);
    for (let i = x + 4; i < x + w - 7;) { const k = r(); if (k < 0.12) { ell(i + 4, q + 11, 3, 4, '#3f5a66'); px(i + 3, q + 5, 3, 3, PAPER[1]); i += 10; } else if (k < 0.3) { for (const [a, b] of [[0, 0], [4, 0], [2, -4]]) { ell(i + 3 + a, q + 13 + b, 2, 2, PAPER[1]); px(i + 3 + a, q + 13 + b, 1, 1, PAPER[2]); } i += 11; } else { const bw = 2 + Math.floor(r() * 3), bh = 9 + Math.floor(r() * 5); px(i, q + 15 - bh, bw, bh, BOOKS[Math.floor(r() * 6)]); px(i, q + 17 - bh, bw, 1, k > 0.8 ? BRASS[1] : INK); i += bw + (k > 0.94 ? 4 : 0); } }
  }
}
/** The stand of an armillary sphere (its rings are live). */
function stand(x: number, y: number): void { limb(x, y - 40, x, y - 8, 3, 3, BRASS); for (const s of [-1, 1]) limb(x, y - 14, x + s * 14, y, 3, 2, BRASS); px(x - 6, y - 41, 12, 3, BRASS[1]); px(x - 6, y - 41, 12, 1, BRASS[0]); }
/** The big brass telescope on its mount, pointing up. */
function telescope(x: number, y: number): void {
  for (const s of [-1, 0, 1]) limb(x, y - 42, x + s * 18, y, 3, 3, WOOD); ell(x, y - 43, 5, 5, BRASS[2]);
  limb(x - 34, y - 20, x - 8, y - 38, 7, 9, BRASS); limb(x - 8, y - 38, x + 26, y - 62, 11, 13, BRASS); limb(x + 26, y - 62, x + 44, y - 74, 16, 17, BRASS); for (const [a, b, q] of [[-8, -38, 6], [26, -62, 8]]) { limb(x + a - 2, y + b - q, x + a + 3, y + b + q, 3, 3, BRASS); } limb(x + 46, y - 84, x + 51, y - 70, 2, 2, ['#8fa0c8', '#5a6a98', '#3a4670']);
}
/** The clock's middle on the middle layer, and its size. */
const CLOCK = [294, 100, 74] as const;
/** The astronomical clock's still parts: a stone surround, the hour ring, the zodiac ring, the night on its face. */
function clock(): void {
  const [x, y, R] = CLOCK;
  for (const [d, c] of [[13, BLUE[2]], [11, BLUE[1]], [8, BLUE[0]], [7, BLUE[1]], [4, BRASS[2]], [3, BRASS[0]], [1, BRASS[1]], [-1, BRASS[2]], [-3, '#171d3a']] as const) ell(x, y, R + d, R + d, c);
  for (const [d, c] of [[-17, BRASS[2]], [-18, '#232c54'], [-33, BRASS[2]], [-34, '#101530']] as const) ell(x, y, R + d, R + d, c);
  const r = makeLcg(12), at = (a: number, d: number): [number, number] => [Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d)];
  for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30; if (i % 5) px(...at(a, R - 5), 1, 1, BRASS[1]); else { const [p, q] = at(a, R - 10); limb(...at(a, R - 6), ...at(a, R - 14), 3, 2, BRASS); if (i % 15 === 0) { ell(p, q, 3, 3, BRASS[0]); ell(p, q, 1, 1, BRASS[2]); } } }
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) * Math.PI / 6; limb(...at(i * Math.PI / 6, R - 19), ...at(i * Math.PI / 6, R - 33), 1, 1, [BRASS[2], BRASS[2], BRASS[2]]); const [p, q] = at(a, R - 26); for (let k = 0; k < 4; k++) px(p - 3 + Math.floor(r() * 7), q - 3 + Math.floor(r() * 7), 1, 1, '#8a96c8'); limb(p - 2, q + 1, p + 2, q - 2, 1, 1, ['#53609a', '#53609a', '#53609a']); }
  for (let i = 0; i < 22; i++) { const [p, q] = at(r() * 6.3, r() * (R - 38)); px(p, q, 1, 1, i % 3 ? '#4d588a' : '#8a96c8'); }
  for (const s of [-1, 1]) { chain(x + s * (R + 4), y + 34, y + 62, BRASS[0], BRASS[2]); tone(x + s * (R + 4) - 4, y + 62, 9, 16, BRASS); } // its weights
}
const SPHERES = [[230, 570], [80, 500], [640]] as const, LAMPS = [[150, 360, 500, 710], [150, 360, 570, 780], [150, 430, 570, 780]] as const;

/** The night over the sea through the windows' lead. */
function sea(x: number, i: number): void {
  lancet(x, 156, 40, 128, '#0f1530'); dither(x - 20, 90, 40, 42, '#1f2a54', 0.5); lancet(x, 156, 40, 26, '#141c3a'); for (let k = 0; k < 7; k++) px(x - 17 + ((k * 11 + i * 5) % 30), 132 + k * 3, 6, 1, '#2f3f6e');
  const r = makeLcg(60 + i); for (let k = 0; k < 14; k++) px(x - 18 + Math.floor(r() * 36), 46 + Math.floor(r() * 78), 1, 1, k % 4 ? '#5a669a' : '#a9b4dc');
}
export const tower: Place = {
  open: true, door: ['#8a7040', '#3a4470', '#1e2442'],
  far(w, h, v) {
    fade(0, 0, w, h, ['#0d1022', '#141a34', '#1a2140', '#1d2442']); const r = makeLcg(21 + v);
    for (let y = 0; y < h; y += 13) { px(0, y, w, 1, '#10152b'); for (let x = (y / 13 % 2) * 20 - Math.floor(r() * 9); x < w; x += 40) px(x, y, 1, 13, '#10152b'); }
    for (let x = 34 + v * 22, i = v; x < w; x += 82, i++) { moulding(x, 156, 40, 128, 4, ['#3c4672', '#28305a', '#181e3c']); sea(x, i); for (const k of [-7, 6]) px(x + k, 36, 1, 120, '#28305a'); for (let y = 54; y < 156; y += 17) px(x - 20, y, 40, 1, '#28305a'); ell(x, 48, 6, 6, '#28305a'); ell(x, 48, 4, 4, '#26336a'); px(x - 26, 156, 52, 4, '#34406c'); }
    dither(0, 160, w, h - 160, '#0d1022', 0.5);
  },
  mid(w, h, v) {
    const r = makeLcg(31 + v), y = h - 4;
    if (v === 2) clock();
    for (let x = 80; x < w; x += 140) if (v !== 2 || Math.abs(x - CLOCK[0]) > 92) pier(x, y);
    for (const [x, k] of [[[108, 84], [452, 52], [666, 92]], [[242, 66], [390, 96], [672, 84]], [[98, 70], [526, 84], [668, 60]]][v]) shelves(x, y, k, 84 + (x % 3) * 9, r);
    for (const x of SPHERES[v]) stand(x, y); for (const x of [[372], [580], [450]][v]) telescope(x, y);
    // charts pinned up and rolled out, a stack of books on the floor
    for (const x of [[300, 540], [170, 330], [610]][v]) { tone(x - 17, 62, 34, 44, PAPER); px(x - 19, 60, 38, 3, WOOD[0]); ell(x, 84, 12, 12, PAPER[2]); ell(x, 84, 11, 11, PAPER[1]); ell(x, 84, 6, 6, PAPER[2]); ell(x, 84, 5, 5, PAPER[1]); limb(x - 12, 96, x + 12, 70, 1, 1, [PAPER[2], PAPER[2], PAPER[2]]); for (const [a, b] of [[-8, 78], [3, 74], [7, 90], [-3, 93]]) px(x + a, b, 2, 2, '#3a4470'); }
    for (const x of LAMPS[v]) { chain(x, 0, 82, BRASS[1], BRASS[2]); px(x - 1, 92, 2, 12, BRASS[2]); poly([[x - 6, 92], [x + 6, 92], [x + 3, 85], [x - 3, 85]], BRASS[1]); px(x - 6, 92, 12, 1, BRASS[0]); }
    px(0, y - 3, w, 3, BLUE[2]); px(0, y - 4, w, 1, BRASS[2]);
  },
  floor(w, h, v) {
    const r = makeLcg(170 + v); fade(0, 0, w, h, ['#121629', '#1a2038', '#222945', '#28304e']); px(0, 0, w, 2, '#0a0c18');
    for (let i = 0, y = 6; y < h; i++, y += 7 + i * 3) px(0, y, w, 1, '#141930'); for (let x = -200; x < w + 60; x += 54) limb(x, 2, x + (x - w / 2) * 0.12, h, 1, 1, ['#161b33', '#161b33', '#161b33']);
    const line: Ramp = ['#454f7e', '#454f7e', '#454f7e'], ring = (x: number, y: number, a: number, c: string): void => { for (let k = 0; k < a * 7; k++) { const t = k / (a * 7) * Math.PI * 2; px(x + Math.cos(t) * a, y + Math.sin(t) * a * 0.24, 1, 1, c); } };
    for (const x of v === 2 ? [330, 860] : [220 + v * 160, 760 + v * 90]) { // the chart: rings, their marks, and constellations between
      for (const a of [30, 66, 72, 122, 128, 170]) ring(x, 40, a, a === 72 || a === 128 ? '#6a5a38' : '#434d7c'); for (let i = 0; i < 24; i++) { const t = i * Math.PI / 12; limb(x + Math.cos(t) * 122, 40 + Math.sin(t) * 29, x + Math.cos(t) * 128, 40 + Math.sin(t) * 31, 1, 1, line); }
      for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; limb(x + Math.cos(t) * 30, 40 + Math.sin(t) * 7, x + Math.cos(t) * 66, 40 + Math.sin(t) * 16, 1, 1, line); } ell(x, 40, 7, 2, '#6a5a38');
    }
    for (let i = 0; i < 9; i++) { let x = r() * w, y = 8 + r() * (h - 18); for (let k = 0; k < 4; k++) { const nx = x + 10 + r() * 22, ny = Math.max(5, Math.min(h - 5, y + r() * 16 - 8)); limb(x, y, nx, ny, 1, 1, ['#313a62', '#313a62', '#313a62']); px(x - 1, y, 3, 1, '#6d79ac'); px(x, y - 1, 1, 3, '#6d79ac'); x = nx; y = ny; } }
  },
  live(sx, v, lit) {
    const t = game.atime;
    for (const [i, x0] of SPHERES[v].entries()) { // rings turning one inside another
      const x = Math.round(sx(x0)), y = 122; if (x < -40 || x > 520) continue;
      for (const [k, a, c] of [[0, 24, BRASS[1]], [1, 20, BRASS[0]], [2, 16, BRASS[1]]] as const) { const s = Math.cos(t * (0.35 + k * 0.17) + k * 1.3 + i); for (let n = 0; n < 56; n++) { const q = n / 56 * Math.PI * 2; px(x + Math.cos(q) * a * s, y + Math.sin(q) * a, 2, 2, Math.sin(q) < 0 ? c : BRASS[2]); } }
      ell(x, y, 5, 5, BLUE[1]); ell(x - 1, y - 1, 3, 3, BLUE[0]); const o = t * 0.7 + i; px(x + Math.cos(o) * 11, y + Math.sin(o) * 5, 3, 3, '#a08050');
    }
    if (v === 2) { // the hands: what falls on the hero's spots is this hour hand (render/cyrus.ts)
      const [x0, y, R] = CLOCK, x = Math.round(sx(x0)); if (x > -90 && x < 570) for (const [len, a, w] of [[R * 0.86, t * 0.05, 2], [R * 0.56, -0.9 + t * 0.004, 4]] as const) { const c = Math.sin(a), s = -Math.cos(a); limb(x - c * 10, y - s * 10, x + c * len, y + s * len, w, w, BRASS); ell(x + c * len * 0.72, y + s * len * 0.72, w + 1, w + 1, BRASS[1]); ell(x + c * len * 0.72, y + s * len * 0.72, w - 1, w - 1, '#171d3a'); }
      ell(x, y, 5, 5, BRASS[1]); ell(x - 1, y - 1, 3, 3, BRASS[0]);
    }
    if (lit) for (const [i, x0] of LAMPS[v].entries()) { const x = Math.round(sx(x0)); if (x < -50 || x > 530) continue; glow(x, 82, 40, '224,168,92', 0.3 + 0.05 * flicker(i)); flame(x, 86, 2, i); }
  },
  piece(i) { pier(-20, 0, -132 + i * 10); if (i) telescope(20, 0); else { g.translate(28, 0); ell(0, -76, 27, 27, INK); limb(0, -50, 0, 0, 6, 8, BRASS); } },
};
