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

/** The gate: paler and greyer than the stair, so 赛琳娜's dark blue stands out before it. */
const GATE: Ramp = ['#b4c6de', '#6e84a6', '#475a7a'];
const NEAR: Ramp = ['#8fa8cc', '#4a608a', '#2c3b5e'], BACK: Ramp = ['#566a92', '#34456a', '#222d4a'], DEEP: Ramp = ['#3d4c70', '#28344f', '#1b2338'];
/** A colour greyer and darker: 赛琳娜's own room, or she is blue on blue (BACKLOG 273; she herself stays as she is). */
const dull = (c: string): string => { const n = parseInt(c.slice(1), 16), p = [n >> 16, (n >> 8) & 255, n & 255], l = p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11; return '#' + p.map((q) => Math.round((q * 0.72 + l * 0.28) * 0.72).toString(16).padStart(2, '0')).join(''); };
const dulled = (r: Ramp): Ramp => [dull(r[0]), dull(r[1]), dull(r[2])];

/** One landing of the stair: a slab of crystal lit along its lip, cut away underneath, a shard hanging from it. */
function slab(x: number, y: number, w: number, c: Ramp, r: () => number): void {
  px(x, y, w, 5, c[1]); px(x, y, w, 1, c[0]); px(x + 2, y + 5, w - 4, 1, c[2]); for (let i = 5; i < w; i += 11) px(x + i, y + 1, 1, 4, c[2]);
  const m = x + w * (0.3 + r() * 0.4), d = 9 + r() * 14; poly([[x + 3, y + 6], [x + w - 3, y + 6], [m + 5, y + 6 + d * 0.5], [m, y + 6 + d]], c[2]); poly([[x + 6, y + 6], [m - 2, y + 6], [m, y + 5 + d]], c[1]); limb(m - 2, y + 6, m, y + 5 + d, 1, 1, [c[0], c[0], c[0]]);
}
/** The stair winding round its own column of crystal, from y up to `top`: the steps behind it dark, those in front lit. */
function helix(x: number, y: number, top: number, R: number, c: Ramp, back = BACK, deep = DEEP): void {
  const step = (i: number): [number, number, number] => { const a = i * 0.42; return [x + Math.cos(a) * R, y - i * 3.4, Math.sin(a)]; }, n = Math.floor((y - top) / 3.4), one = (i: number, front: boolean): void => {
    const [q, j, d] = step(i); if (d >= 0 !== front) return; const w = 17 + Math.round(d * 5), k = front ? c : deep; px(q - w / 2, j, w, 3, k[1]); px(q - w / 2, j, w, 1, k[0]); px(q - w / 2 + 1, j + 3, w - 2, 2, k[2]);
  };
  for (let i = 0; i < n; i++) one(i, false); crystal(x, y + 4, y - top + 26, 13, 2, back); for (let i = 0; i < n; i++) one(i, true);
}
/** A run of steps from x, y going `dir`, `n` of them, each `up` higher. */
function flight(x: number, y: number, n: number, dir: 1 | -1, w: number, up: number, c: Ramp, r: () => number): void { for (let i = 0; i < n; i++) slab(Math.round(x + dir * i * (w - 7)), Math.round(y - i * up), w, c, r); }
/** A clump of crystals grown out of the edge. */
function clump(x: number, y: number, h: number, c: Ramp, r: () => number): void { for (const [k, q, l] of [[-13, 0.5, -9], [14, 0.6, 10], [-5, 0.8, -4], [5, 1, 3]]) crystal(x + k, y, h * q * (0.85 + r() * 0.3), 9 + q * 5, l, c); }

/** The last landing's gate, once one pointed arch cut from crystal, broken in two: the left half stands to over its crown, the right one is snapped off at the knee, and its upper half lies on the ground leaning on the stump. */
function gate(x: number, y: number, c: Ramp): void {
  const [lt, mid, dk] = c, post = (a: number, h: number): void => { px(a, y - h, 15, h, mid); px(a, y - h, 4, h, lt); px(a + 10, y - h, 5, h, dk); for (let j = 18; j < h; j += 26) { px(a, y - j, 15, 1, dk); px(a, y - j + 1, 10, 1, lt); } px(a - 4, y - 9, 23, 9, mid); px(a - 4, y - 9, 23, 1, lt); px(a + 12, y - 8, 7, 8, dk); };
  // the half that stands: its post, then the arch bending over to a jagged end just past the crown
  post(x - 62, 84); let ex = 0, ey = 0;
  for (let i = 0; i <= 44; i++) { const a = Math.PI - i / 44 * 1.32, cx = x - 2 + Math.cos(a) * 53, cy = y - 82 + Math.sin(-a) * 62; ex = cx; ey = cy; px(cx - 7, cy - 6, 14, 13, mid); px(cx - 7, cy - 6, 5, 9, lt); px(cx + 2, cy + 3, 6, 5, dk); }
  poly([[ex + 5, ey - 8], [ex + 17, ey - 4], [ex + 9, ey - 1], [ex + 14, ey + 5], [ex + 4, ey + 8]], mid); limb(ex + 5, ey - 8, ex + 17, ey - 4, 1, 1, [lt, lt, lt]); poly([[x - 60, y - 124], [x - 54, y - 146], [x - 47, y - 124]], mid); limb(x - 60, y - 124, x - 54, y - 146, 1, 1, [lt, lt, lt]);
  // the other: a stump with a splintered top, and the piece that came off it
  post(x + 50, 30); poly([[x + 50, y - 29], [x + 52, y - 43], [x + 56, y - 33], [x + 60, y - 38], [x + 65, y - 29]], mid); limb(x + 50, y - 30, x + 52, y - 43, 1, 1, [lt, lt, lt]);
  const fall: [number, number][] = [[-6, 4], [8, 11], [24, 14], [38, 22], [52, 37]]; for (let i = 1; i < fall.length; i++) { const [a, b] = fall[i - 1], [u, d] = fall[i]; limb(x + a, y - b, x + u, y - d, 13, 13, c); } poly([[x - 6, y - 11], [x - 17, y - 7], [x - 9, y - 4], [x - 15, y], [x, y]], mid);
  for (const [a, h] of [[-34, 6], [-22, 9], [30, 7], [74, 8]]) crystal(x + a, y, h, 8, 3, c); // splinters
}

export const stairs: Place = {
  open: true, door: ['#6c84ac', '#3a4c72', '#222d48'],
  far(w, h, v) {
    nightSky(w, h, 83 + v, [INK, NIGHT, INDIGO, '#2f3a5e'], [350, 330, 310][v], [30, 38, 42][v], [38, 58, 84][v]);
    landBelow(w, 134 + v * 8, h, 9 + v); dither(0, 130 + v * 8, w, 10, '#33406a', 0.35);
  },
  mid(w, h, v) {
    const r = makeLcg(66 + v * 7), y = h - 4, [near, back, deep] = v === 2 ? [NEAR, BACK, DEEP].map(dulled) : [NEAR, BACK, DEEP];
    // the turns of the stair, the farther ones paler: right, then back left over it
    for (const [x, q, n, d] of [[[60, 150, 6, 1], [560, 150, 6, 1]], [[330, 152, 6, -1], [440, 150, 7, 1]], [[20, 148, 5, 1], [700, 150, 5, -1]]][v]) flight(x, q, n, d as 1 | -1, 34, 11, deep, r);
    for (const [x, q, n, d] of [[[330, 166, 6, 1], [30, 168, 3, 1]], [[60, 166, 5, 1], [760, 166, 4, -1]], [[180, 166, 5, 1], [610, 168, 3, 1]]][v]) flight(x, q, n, d as 1 | -1, 46, 14, back, r);
    for (const [x, t, R] of [[[196, 62, 30], [640, 48, 34]], [[90, 40, 34], [560, 56, 32]], [[190, 50, 30], [700, 40, 34]]][v]) helix(x, y, t, R, near, back, deep);
    if (v === 2) {
      gate(436, y, GATE); // paler than she is, as it was: it is the stair and the ground that were her own blue
    }
    for (const x of [[12, 236, 516, 730], [150, 392, 642, 800], [84, 260, 640, 780]][v]) clump(x, y, 44 + r() * 34, near, r);
    for (let x = 0; x < w; x += 17) crystal(x + r() * 8, h, 6 + r() * 9, 8, r() * 6 - 3, back);
  },
  floor(w, h, v) {
    const r = makeLcg(230 + v), k = v === 2 ? dull : (c: string): string => c; fade(0, 0, w, h, ['#1c2741', '#222f4c', '#283756', '#2c3c5d'].map(k));
    for (let x = -60, i = 0; x < w; i++) { // broad facets, one leaning on the next
      const a = 46 + r() * 50, s = 24 + r() * 22, c = r(), m = 18 + r() * 34; poly([[x, 3], [x + a, 3], [x + a - s, h], [x - s, h]], c < 0.35 ? k('#243250') : c < 0.7 ? k('#2c3b5c') : k('#283654')); dither(Math.round(x + a * 0.55 - s * 0.3), 4, 14, h - 5, k('#1f2b46'), 0.18);
      limb(x, 3, x - s, h, 1, 1, [k('#46598a'), k('#46598a'), k('#46598a')]); limb(x + 1, 3, x - s + 1, h, 1, 1, [k('#1c2742'), k('#1c2742'), k('#1c2742')]); limb(x - s * m / h, m, x + a - s * (m + 9) / h, m + 9, 1, 1, [k('#36486f'), k('#36486f'), k('#36486f')]); x += a;
    }
    px(0, 0, w, 2, k('#6d86b0')); px(0, 2, w, 1, k('#4a608a')); px(0, 3, w, 2, k('#1a243c')); for (let i = 0; i < 60; i++) px(r() * w, 6 + r() * (h - 8), 1, 1, k('#5a719c'));
  },
  live(sx, v) { // a gleam climbing the crystal, motes going up toward the hole
    const t = game.atime; for (const x0 of [[12, 516], [150, 642], [260, 640]][v]) { const x = sx(x0); if (x > -60 && x < 540) glow(x, 160, 40, '90,130,190', (v === 2 ? 0.1 : 0.2) + 0.06 * Math.sin(t * 1.3 + x0)); }
    for (let i = 0; i < 16; i++) { const k = (t * (0.05 + (i % 4) * 0.012) + i * 0.137) % 1, x = ((sx(i * 67) + Math.sin(t + i) * 6) % 500 + 500) % 500 - 10; px(x, 182 - k * 170, 1, k < 0.6 ? 2 : 1, k < 0.5 ? '#6f8ab8' : '#46587e'); }
  },
  piece(i) { const r = makeLcg(4 + i); flight(-60, -14, 4, 1, 34, 20 + i * 3, BACK, r); crystal(38, 0, 116 - i * 20, 22, 6, BACK); if (i) crystal(18, 0, 60, 14, -5, BACK); ell(-46, -2, 14, 2, BACK[2]); },
};
