// 黑泥洼 (BACKLOG 180, docs/ART.md 场景): a hollow rotted soft by the long night. Far: the night sky with a hole dripping ink,
// low hills, a leaning steeple. Middle: dead trees with drooping twigs, crooked gravestones, a fence sinking in the mud.
// Ground: black mud with standing water and half-sunk planks. Its light: cold cyan will-o'-wisps. 老霍克's room: the
// collapsed chapel, its bell in the mud.
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import type { Place } from './places';
import { deadTree, dither, fade, glow, INK, nightSky, poly, ridge } from './scenePix';

const BARK: Ramp = ['#363c50', '#1f2333', '#141724'], MUD: Ramp = ['#2a2d3c', '#191b27', '#10111a'], STONE: Ramp = ['#4c5264', '#343848', '#23263a'], WOOD: Ramp = ['#4a4038', '#302a28', '#1e1b1e'];
const WISP = '95,208,224';

/** A gravestone leaning over, `h` high: a round top or the church's sun on a post. */
function grave(x: number, y: number, h: number, lean: number, sun: boolean): void {
  g.save(); g.translate(x, y); g.rotate(lean);
  if (sun) { px(-1, -h, 3, h, STONE[1]); px(-1, -h, 1, h, STONE[0]); ell(0.5, -h, 4, 4, STONE[1]); ell(0.5, -h, 2, 2, STONE[2]); for (const [a, b] of [[-6, -1], [6, -1], [0, -6]]) px(a, -h + b, 2, 2, STONE[1]); }
  else { px(-5, -h + 3, 10, h - 3, STONE[1]); ell(0, -h + 4, 5, 4, STONE[1]); px(-5, -h + 3, 1, h - 3, STONE[0]); px(3, -h + 4, 2, h - 4, STONE[2]); px(-2, -h + 6, 4, 1, STONE[2]); px(-2, -h + 9, 3, 1, STONE[2]); }
  g.restore();
}
/** Fence posts on a sagging rail. */
function fence(x: number, y: number, n: number, r: () => number): void {
  for (let i = 0; i < n; i++) { const h = 14 + Math.floor(r() * 8), q = x + i * 13; px(q, y - h, 3, h, WOOD[1]); px(q, y - h, 1, h, WOOD[0]); if (i) limb(q - 12, y - 9 - (i % 2) * 2, q, y - 10 + (i % 3), 2, 2, WOOD); }
}
/** Reeds. */
function reeds(x: number, y: number, r: () => number): void { for (let i = 0; i < 7; i++) { const h = 7 + Math.floor(r() * 10); px(x + i * 3, y - h, 1, h, '#232a30'); if (i % 3 === 0) px(x + i * 3 - 1, y - h - 2, 2, 4, '#38302c'); } }

/** The chapel that fell in: one wall with pointed windows still up, the roof slid off it, the bell in the mud. */
function chapel(x: number, y: number): void {
  poly([[x, y], [x, y - 92], [x + 16, y - 104], [x + 34, y - 88], [x + 62, y - 96], [x + 92, y - 74], [x + 104, y - 48], [x + 128, y - 40], [x + 138, y]], STONE[2]);
  poly([[x + 3, y], [x + 3, y - 88], [x + 16, y - 99], [x + 33, y - 84], [x + 60, y - 91], [x + 88, y - 71], [x + 98, y - 45], [x + 124, y - 36], [x + 132, y]], '#2a2e40');
  // courses of stone, some fallen out
  for (let j = 0; j < 11; j++) for (let i = 0; i < 9; i++) { const q = x + 5 + i * 14 + (j % 2) * 7, t = y - 8 - j * 8, top = i * 14 < 30 ? 86 : i * 14 < 84 ? 70 : 34; if (y - t < top && (i * 7 + j * 5) % 6) { px(q, t, 11, 1, STONE[1]); if ((i + j) % 4 === 0) px(q, t + 1, 1, 6, STONE[2]); } }
  for (const [q, h] of [[x + 14, 58], [x + 46, 54], [x + 76, 40]] as const) { // the windows, empty
    poly([[q - 2, y - 12], [q - 2, y - h + 12], [q + 7, y - h - 3], [q + 16, y - h + 12], [q + 16, y - 12]], STONE[0]);
    poly([[q, y - 12], [q, y - h + 13], [q + 7, y - h], [q + 14, y - h + 13], [q + 14, y - 12]], INK);
    px(q + 6, y - h + 6, 2, h - 18, STONE[2]); px(q, y - h + 20, 14, 1, STONE[2]);
  }
  // the roof slid down on its side: beams and a few slates
  for (let i = 0; i < 6; i++) limb(x + 96 + i * 13, y - 58 + i * 7, x + 134 + i * 11, y - 4, 3, 3, WOOD);
  limb(x + 84, y - 70, x + 196, y - 14, 5, 4, WOOD);
  for (let i = 0; i < 9; i++) { const q = x + 100 + i * 9; px(q, y - 58 + i * 6, 8, 3, '#262a3c'); px(q, y - 58 + i * 6, 8, 1, '#3a4056'); }
  // the bell, half sunk
  const b = x + 176; ell(b, y - 8, 14, 13, '#3a3530'); px(b - 16, y - 7, 32, 8, '#3a3530'); px(b - 16, y - 7, 32, 1, '#6a5c48'); dither(b - 10, y - 19, 8, 12, '#6a5c48', 0.45); px(b - 3, y - 24, 6, 4, '#4a4238');
}

/** Wisps: [x on the middle layer, y, size]. */
const WISPS: readonly (readonly [number, number, number])[] = [[86, 132, 1], [232, 150, 2], [322, 118, 1], [470, 144, 2], [588, 126, 1], [700, 152, 2], [796, 130, 1]];

export const hollow: Place = {
  open: true, door: ['#454b5e', '#2c3040', '#1c1f2c'],
  far(w, h, v) {
    nightSky(w, h, 31 + v, [INK, '#10152a', '#171f38', '#20304a', '#2a4354'], [284, 370, 355][v], 38, 34);
    const r = makeLcg(5 + v);
    ridge(w, h, (x) => 128 + Math.sin(x * 0.017 + v) * 10 + Math.sin(x * 0.06) * 3, '#172336', '#22364a');
    const s = 150 + v * 120; poly([[s, 128], [s + 3, 96], [s + 11, 66], [s + 13, 97], [s + 14, 128]], '#121a2a'); px(s + 14, 112, 24, 18, '#121a2a'); poly([[s + 12, 113], [s + 26, 102], [s + 40, 113]], '#121a2a'); // a steeple leaning, far off
    ridge(w, h, (x) => 146 + Math.sin(x * 0.03 + 2) * 6, '#111828', '#1c2b3a');
    for (let x = 12; x < w; x += 26 + Math.floor(r() * 22)) deadTree(x, 152, 34 + r() * 20, 2, (r() - 0.5) * 0.5, 0.8, r, ['#0f1524', '#0f1524', '#0f1524']);
    // ground mist: long banks lying one over another, thick in the middle and frayed at the ends, clear between them
    for (let i = 0; i < 34; i++) { const y = 150 + Math.floor(i * (h - 152) / 34), x = r() * w, a = 34 + r() * 60; for (const [k, c, f] of [[0, '#1b2f40', 0.75], [1, '#22384a', 0.5]] as const) for (let j = 0; j < 3 - k; j++) { const e = a * (1 - j * 0.24 - k * 0.3), q = Math.round(x - e + Math.sin(i * 2.1 + j) * 9); dither(q, y + j, Math.round(e * 0.35), 1, c, f * 0.4); dither(q + Math.round(e * 0.35), y + j, Math.round(e * 1.3), 1, c, f); dither(q + Math.round(e * 1.65), y + j, Math.round(e * 0.35), 1, c, f * 0.4); } }
  },
  mid(w, h, v) {
    const r = makeLcg(70 + v * 9), y = h - 4;
    for (let x = 24 + v * 14; x < w; x += 104 + Math.floor(r() * 40)) if (v < 2 || x < 300 || x > 540) deadTree(x, y, 116 + r() * 36, 9 + Math.floor(r() * 4), (r() - 0.5) * 0.4, 0.9, r, BARK);
    if (v === 2) chapel(326, y);
    for (let x = 70, i = v; x < w; x += 120 + Math.floor(r() * 40), i++) if (v < 2 || x < 290 || x > 540) { if (i % 2) { grave(x, y, 18, -0.18, false); grave(x + 18, y, 22, 0.14, true); grave(x + 38, y, 15, 0.08, false); } else fence(x, y, 5, r); }
    ridge(w, h, (x) => y - 5 + Math.sin(x * 0.05 + v) * 3 + Math.sin(x * 0.13) * 1.5, MUD[1], MUD[0]);
    for (let x = 14; x < w; x += 60 + Math.floor(r() * 50)) reeds(x, y, r);
  },
  floor(w, h, v) {
    const r = makeLcg(90 + v);
    fade(0, 0, w, h, ['#0c0d15', '#13141e', '#1a1b27', '#22222e']); px(0, 0, w, 2, '#07080e');
    for (let i = 0; i < 150; i++) { const y = 6 + Math.floor(r() * (h - 8)), k = 4 + Math.floor(r() * (6 + y * 0.25)); px(Math.floor(r() * w), y, k, 1, r() < 0.5 ? '#2b2b38' : '#0e0f17'); } // ruts
    for (let x = 30; x < w; x += 90 + Math.floor(r() * 70)) { // standing water, the sky's cold light on it
      const y = 16 + Math.floor(r() * (h - 32)), a = 20 + r() * 20 + y * 0.2, b = 3 + y * 0.06; ell(x, y, a + 2, b + 1, '#0b0c13'); ell(x, y, a, b, '#14202e'); ell(x + 3, y + 1, a * 0.7, b * 0.6, '#1a2c3a'); px(Math.round(x - a * 0.5), y - 1, Math.round(a * 0.6), 1, '#33566a'); px(Math.round(x + a * 0.1), y + 1, Math.round(a * 0.3), 1, '#294656');
    }
    for (let x = 80; x < w; x += 230 + Math.floor(r() * 80)) for (let i = 0; i < 4; i++) { const y = 30 + i * 5; px(x + i * 3, y, 34, 3, i % 2 ? '#2c2624' : '#332c28'); px(x + i * 3, y, 34, 1, '#453b34'); px(x + i * 3 + 5, y + 1, 1, 1, '#14121a'); } // planks laid over the mud
  },
  live(sx, v, lit) {
    for (const [i, [x0, y0, s]] of WISPS.entries()) {
      const t = game.atime, at = (u: number): [number, number] => [sx(x0 + v * 23) + Math.sin(u * 0.6 + i * 2) * 14 + Math.sin(u * 1.7 + i) * 3, y0 + Math.sin(u * 0.9 + i) * 8], [x, y] = at(t); if (x < -30 || x > 510) continue;
      if (lit) glow(x, y, 26, WISP, 0.3 + 0.1 * Math.sin(t * 2.1 + i));
      // a ball of cold light, its tail lying where it has just drifted from, thinning out
      for (let k = 7; k > 0; k--) { const [a, b] = at(t - k * 0.2); ell(a, b - k * 0.8, (s + 1) * (1 - k / 9), (s + 1) * (1 - k / 9), k > 4 ? '#234c5a' : k > 2 ? '#2f6a78' : '#4a9aa8'); }
      ell(x, y, s + 1.5, s + 1.5, '#4a9aa8'); ell(x, y, s + 0.5, s + 0.5, '#8fdce6'); px(x - 1, y - 1, s, s, '#c4eef2');
    }
  },
  piece(i) { const r = makeLcg(8 + i); deadTree(0, 0, 100 + i * 14, 9, i ? -0.12 : 0.14, 0.9, r, BARK); grave(24, 0, 18, 0.14, !!i); },
};
