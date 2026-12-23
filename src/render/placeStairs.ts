// 星阶 (BACKLOG 181, docs/ART.md 场景, 第二章的房间): a stair of crystal winding up into the night. Far: the sky with the hole
// overhead, bigger in every room, and the whole land far below with its few lamps. Middle: the turns of the stair, landing
// over landing, and the crystal it grew from. Ground: a broad landing of the same crystal, cut in facets. Its light: the
// cold blue inside the crystal (never star gold). 赛琳娜's room: the last landing, a gate of crystal broken in two.
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, type Ramp } from './figure';
import { px, ell } from './gfx';
import type { Place } from './places';
import { crystal, dither, fade, glow, INK, INDIGO, landBelow, nightSky, NIGHT, poly } from './scenePix';

const NEAR: Ramp = ['#8fa8cc', '#4a608a', '#2c3b5e'], BACK: Ramp = ['#566a92', '#34456a', '#222d4a'], DEEP: Ramp = ['#3d4c70', '#28344f', '#1b2338'];

/** One landing of the stair: a slab of crystal lit along its lip, cut away underneath, a shard hanging from it. */
function slab(x: number, y: number, w: number, c: Ramp, r: () => number): void {
  px(x, y, w, 5, c[1]); px(x, y, w, 1, c[0]); px(x + 2, y + 5, w - 4, 1, c[2]); for (let i = 5; i < w; i += 11) px(x + i, y + 1, 1, 4, c[2]);
  const m = x + w * (0.3 + r() * 0.4), d = 9 + r() * 14; poly([[x + 3, y + 6], [x + w - 3, y + 6], [m + 5, y + 6 + d * 0.5], [m, y + 6 + d]], c[2]); poly([[x + 6, y + 6], [m - 2, y + 6], [m, y + 5 + d]], c[1]); limb(m - 2, y + 6, m, y + 5 + d, 1, 1, [c[0], c[0], c[0]]);
}
/** The stair winding round its own column of crystal, from y up to `top`: the steps behind it dark, those in front lit. */
function helix(x: number, y: number, top: number, R: number, c: Ramp): void {
  const step = (i: number): [number, number, number] => { const a = i * 0.42; return [x + Math.cos(a) * R, y - i * 3.4, Math.sin(a)]; }, n = Math.floor((y - top) / 3.4), one = (i: number, front: boolean): void => {
    const [q, j, d] = step(i); if (d >= 0 !== front) return; const w = 17 + Math.round(d * 5), k = front ? c : DEEP; px(q - w / 2, j, w, 3, k[1]); px(q - w / 2, j, w, 1, k[0]); px(q - w / 2 + 1, j + 3, w - 2, 2, k[2]);
  };
  for (let i = 0; i < n; i++) one(i, false); crystal(x, y + 4, y - top + 26, 13, 2, BACK); for (let i = 0; i < n; i++) one(i, true);
}
/** A run of steps from x, y going `dir`, `n` of them, each `up` higher. */
function flight(x: number, y: number, n: number, dir: 1 | -1, w: number, up: number, c: Ramp, r: () => number): void { for (let i = 0; i < n; i++) slab(Math.round(x + dir * i * (w - 7)), Math.round(y - i * up), w, c, r); }
/** A clump of crystals grown out of the edge. */
function clump(x: number, y: number, h: number, c: Ramp, r: () => number): void { for (const [k, q, l] of [[-13, 0.5, -9], [14, 0.6, 10], [-5, 0.8, -4], [5, 1, 3]]) crystal(x + k, y, h * q * (0.85 + r() * 0.3), 9 + q * 5, l, c); }

export const stairs: Place = {
  open: true, door: ['#6c84ac', '#3a4c72', '#222d48'],
  far(w, h, v) {
    nightSky(w, h, 83 + v, [INK, NIGHT, INDIGO, '#2f3a5e'], [350, 330, 310][v], [30, 38, 42][v], [38, 58, 84][v]);
    landBelow(w, 134 + v * 8, h, 9 + v); dither(0, 130 + v * 8, w, 10, '#33406a', 0.35);
  },
  mid(w, h, v) {
    const r = makeLcg(66 + v * 7), y = h - 4;
    // the turns of the stair, the farther ones paler: right, then back left over it
    for (const [x, q, n, d] of [[[60, 150, 6, 1], [560, 150, 6, 1]], [[330, 152, 6, -1], [440, 150, 7, 1]], [[20, 148, 5, 1], [700, 150, 5, -1]]][v]) flight(x, q, n, d as 1 | -1, 34, 11, DEEP, r);
    for (const [x, q, n, d] of [[[330, 166, 6, 1], [30, 168, 3, 1]], [[60, 166, 5, 1], [760, 166, 4, -1]], [[180, 166, 5, 1], [610, 168, 3, 1]]][v]) flight(x, q, n, d as 1 | -1, 46, 14, BACK, r);
    for (const [x, t, R] of [[[196, 62, 30], [640, 48, 34]], [[90, 40, 34], [560, 56, 32]], [[190, 50, 30], [700, 40, 34]]][v]) helix(x, y, t, R, NEAR);
    if (v === 2) { // the broken gate: two leaning crystals, what joined them lying between
      crystal(372, y, 150, 30, 26, BACK); crystal(498, y, 118, 30, -20, BACK); crystal(350, y, 70, 16, -8, NEAR); crystal(524, y, 60, 16, 9, NEAR); poly([[404, y], [418, y - 16], [446, y - 9], [470, y - 14], [478, y]], BACK[1]); limb(418, y - 16, 446, y - 9, 1, 1, [BACK[0], BACK[0], BACK[0]]);
    }
    for (const x of [[12, 236, 516, 730], [150, 392, 642, 800], [84, 260, 640, 780]][v]) clump(x, y, 44 + r() * 34, NEAR, r);
    for (let x = 0; x < w; x += 17) crystal(x + r() * 8, h, 6 + r() * 9, 8, r() * 6 - 3, BACK);
  },
  floor(w, h, v) {
    const r = makeLcg(230 + v); fade(0, 0, w, h, ['#1c2741', '#222f4c', '#283756', '#2c3c5d']);
    for (let x = -60, i = 0; x < w; i++) { // broad facets, one leaning on the next
      const a = 46 + r() * 50, s = 24 + r() * 22, c = r(), m = 18 + r() * 34; poly([[x, 3], [x + a, 3], [x + a - s, h], [x - s, h]], c < 0.35 ? '#243250' : c < 0.7 ? '#2c3b5c' : '#283654'); dither(Math.round(x + a * 0.55 - s * 0.3), 4, 14, h - 5, '#1f2b46', 0.18);
      limb(x, 3, x - s, h, 1, 1, ['#46598a', '#46598a', '#46598a']); limb(x + 1, 3, x - s + 1, h, 1, 1, ['#1c2742', '#1c2742', '#1c2742']); limb(x - s * m / h, m, x + a - s * (m + 9) / h, m + 9, 1, 1, ['#36486f', '#36486f', '#36486f']); x += a;
    }
    px(0, 0, w, 2, '#6d86b0'); px(0, 2, w, 1, '#4a608a'); px(0, 3, w, 2, '#1a243c'); for (let i = 0; i < 60; i++) px(r() * w, 6 + r() * (h - 8), 1, 1, '#5a719c');
  },
  live(sx, v) { // a gleam climbing the crystal, motes going up toward the hole
    const t = game.atime; for (const x0 of [[12, 516], [150, 642], [260, 640]][v]) { const x = sx(x0); if (x > -60 && x < 540) glow(x, 160, 40, '90,130,190', 0.2 + 0.06 * Math.sin(t * 1.3 + x0)); }
    for (let i = 0; i < 16; i++) { const k = (t * (0.05 + (i % 4) * 0.012) + i * 0.137) % 1, x = ((sx(i * 67) + Math.sin(t + i) * 6) % 500 + 500) % 500 - 10; px(x, 182 - k * 170, 1, k < 0.6 ? 2 : 1, k < 0.5 ? '#6f8ab8' : '#46587e'); }
  },
  piece(i) { const r = makeLcg(4 + i); flight(-60, -14, 4, 1, 34, 20 + i * 3, BACK, r); crystal(38, 0, 116 - i * 20, 22, 6, BACK); if (i) crystal(18, 0, 60, 14, -5, BACK); ell(-46, -2, 14, 2, BACK[2]); },
};
