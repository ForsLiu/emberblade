// 观星台 (BACKLOG 181, docs/ART.md 场景, 第二章的房间): the ruined gothic observatory, held up in mid-air by crystal. Far: the
// night and the hole, the clouds and the land underneath. Middle: broken arcades with their tracery, the ribs of a fallen
// dome, the iron frames of the ceremony and snapped chains, crystal gripping the footings. Ground: worn flags, the rings
// of the ceremony cut in them. Its light: cold starlight blue-grey. 奥古斯丁's room: the great frame the cage hung from, in
// the middle, right under the biggest hole of all.
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { px, ell } from './gfx';
import { FAR, MID, type Place } from './places';
import { chain, crystal, dither, INK, INDIGO, landBelow, lancet, masonry, nightSky, NIGHT, poly, rise } from './scenePix';

const STONE: Ramp = ['#7a7688', '#4e4a5c', '#312e3c'], OLD: Ramp = ['#524f60', '#383544', '#25232e'], IRON: Ramp = ['#6e7280', '#434653', '#24262f'], CRYSTAL: Ramp = ['#8fa8cc', '#4a608a', '#2c3b5e'], DEEP: Ramp = ['#5f7aa6', '#36486e', '#222e4b'];
/** The hole over each room on the far layer: middle x, foot y, half its width. */
const HOLES = [[372, 55, 46], [330, 66, 62], [310, 93, 116]] as const;

/** One arch of the old arcade, `a` px wide inside, its foot at y; `gone` 0 whole, 1 its right half fallen, 2 only the stump of its left pier. */
function arch(x: number, y: number, a: number, h: number, gone: number, c: Ramp): void {
  const up = rise(a), l = x - a / 2, R = x + a / 2;
  tone(l - 10, y - (gone > 1 ? h * 0.4 : h - up), 10, gone > 1 ? h * 0.4 : h - up, c); px(l - 13, y - 9, 16, 9, c[1]); px(l - 13, y - 9, 16, 1, c[0]); if (gone > 1) { poly([[l - 10, y - h * 0.4], [l - 7, y - h * 0.4 - 7], [l - 4, y - h * 0.4 - 1], [l, y - h * 0.4 - 4], [l, y - h * 0.4 + 2]], c[1]); return; }
  for (let j = 0; j <= up; j++) { const k = Math.sqrt(Math.max(0, a * a - j * j)) - a / 2, q = y - (h - up) - j, edge = Math.round(Math.sin(j * 1.7) * 2); px(x - k - 9, q, 9, 1, c[1]); px(x - k - 9, q, 1, 1, c[0]); px(x - k - 1, q, 1, 1, c[2]); if (!gone) { px(x + k, q, 9, 1, c[1]); px(x + k + 7, q, 2, 1, c[2]); px(x + k, q, 1, 1, c[0]); } else if (j > up - 9) px(x - k, q, Math.max(0, k + 4 + edge), 1, c[1]); }
  if (gone) { tone(R, y - h * 0.34, 10, h * 0.34, c); poly([[R, y - h * 0.34], [R + 4, y - h * 0.34 - 6], [R + 6, y - h * 0.34], [R + 10, y - h * 0.34 - 3], [R + 10, y - h * 0.34 + 2]], c[1]); return; }
  tone(R, y - (h - up), 10, h - up, c); px(R - 3, y - 9, 16, 9, c[1]); px(R - 3, y - 9, 16, 1, c[0]); poly([[x - 5, y - h - 2], [x, y - h - 15], [x + 5, y - h - 2]], c[1]); px(x - 1, y - h - 14, 1, 12, c[0]);
  // tracery in its head: a ring over two small lights
  const m = y - (h - up); for (let k = 0; k < 40; k++) { const t = k / 40 * Math.PI * 2; px(x + Math.cos(t) * a * 0.17, m - up * 0.45 + Math.sin(t) * a * 0.17, 2, 2, c[k > 20 ? 0 : 2]); } px(x - 1, m - up * 0.25, 2, h - up + up * 0.25, c[1]); px(x - 1, m - up * 0.25, 1, h - up + up * 0.25, c[0]);
}
/** An iron frame of the ceremony: two posts braced, a beam, a snapped chain. */
function frame(x: number, y: number, w: number, h: number, cut: number): void {
  for (const s of [-1, 1]) { tone(x + s * w / 2 - 2, y - h, 5, h, IRON); limb(x + s * w / 2, y - h + 18, x + s * (w / 2 - 14), y - h + 2, 2, 2, IRON); limb(x + s * w / 2, y - 16, x + s * (w / 2 + 9), y, 2, 2, IRON); for (let j = 12; j < h; j += 14) px(x + s * w / 2, y - h + j, 1, 1, IRON[0]); }
  tone(x - w / 2 - 7, y - h - 5, w + 14, 6, IRON); chain(x, y - h + 1, y - h + cut, IRON[0], IRON[1]); px(x - 2, y - h + cut, 2, 3, IRON[0]);
}
/** The ribs of the dome that stood here, curving up to nothing. */
function ribs(x: number, y: number, n: number, dir: 1 | -1): void { for (let i = 0; i < n; i++) { const b = x + dir * i * 24; let px0 = b, py0 = y; for (let k = 1; k <= 9; k++) { const a = k / 9 * (1.1 - i * 0.12), qx = b + dir * (1 - Math.cos(a)) * 82, qy = y - Math.sin(a) * 128; limb(px0, py0, qx, qy, 4, 4, OLD); px0 = qx; py0 = qy; } } }

/** The great frame's middle on the middle layer. */
const FRAME = 408;
export const deck: Place = {
  open: true, door: ['#7a7688', '#474353', '#2a2734'],
  far(w, h, v) {
    nightSky(w, h, 97 + v, [INK, NIGHT, INDIGO, '#38405e'], [372, 330, 310][v], [36, 40, 44][v], [46, 62, 116][v]);
    landBelow(w, 150, h, 30 + v); const r = makeLcg(40 + v); for (let i = 0; i < 26; i++) { const x = r() * w, y = 140 + r() * 22, a = 24 + r() * 44; ell(x, y, a, 3 + r() * 3, i % 3 ? '#2a3352' : '#343e60'); px(x - a * 0.5, y - 3, a, 1, '#4a567c'); } // cloud below the edge
  },
  mid(w, h, v) {
    const r = makeLcg(77 + v * 11), y = h - 4;
    if (v !== 1) ribs(v ? 700 : 560, y, 3, v ? 1 : -1); else ribs(140, y, 4, 1);
    for (const [x, a, q, k] of [[[70, 58, 124, 0], [166, 58, 124, 1], [330, 48, 96, 2], [640, 58, 128, 0], [742, 58, 124, 1]], [[30, 58, 118, 1], [360, 60, 130, 0], [452, 60, 130, 0], [560, 60, 124, 1], [780, 50, 100, 2]], [[60, 58, 122, 0], [170, 58, 122, 1], [610, 58, 118, 2], [700, 58, 126, 0]]][v]) arch(x, y, a, q, k, STONE);
    for (const [x, a, q, c] of [[[258, 40, 66, 30], [470, 46, 84, 22]], [[232, 46, 80, 36], [676, 44, 72, 18]], [[258, 36, 60, 24], [566, 36, 62, 30]]][v]) frame(x, y, a, q, c);
    if (v === 2) { // the frame the great cage hung from, its chains cut
      const f = FRAME; for (const s of [-1, 1]) { tone(f + s * 80 - 4, 58, 9, y - 58, IRON); limb(f + s * 80, 88, f + s * 48, 60, 4, 4, IRON); limb(f + s * 80, y - 30, f + s * 100, y, 4, 4, IRON); tone(f + s * 80 - 9, y - 8, 19, 8, STONE); for (let j = 70; j < y - 8; j += 15) px(f + s * 80 - 1, j, 2, 2, IRON[0]); poly([[f + s * 80 - 6, 50], [f + s * 80, 34], [f + s * 80 + 6, 50]], IRON[1]); }
      tone(f - 96, 50, 192, 10, IRON); for (let q = -88; q < 90; q += 16) limb(f + q, 58, f + q + 8, 51, 1, 1, [IRON[0], IRON[0], IRON[0]]); ell(f, 60, 11, 11, IRON[1]); ell(f, 60, 7, 7, IRON[2]); ell(f, 60, 3, 3, IRON[0]);
      for (const [q, l] of [[-44, 104], [-3, 122], [3, 90], [46, 82]]) { chain(f + q, 60, l, IRON[0], IRON[1]); px(f + q - 2, l, 2, 3, IRON[0]); }
    }
    // the crystal the whole place stands on, come up from under it: tall spars behind the parapet, claws bent in over its edge
    const holds = [[36, 400, 556, 806], [150, 300, 616, 742], [16, 306, 508, 790]][v]; for (const [i, x] of holds.entries()) for (const [q, k, l] of [[-20, 0.62, -10], [18, 0.74, 9], [-6, 1, -3], [8, 0.86, 5]]) crystal(x + q, y, (76 + (i * 13) % 22) * k, 15, l, DEEP);
    masonry(0, y - 12, w, 14, OLD, r, 7); for (let x = 0; x < w; x += 26 + Math.floor(r() * 40)) { const k = 6 + Math.floor(r() * 11); tone(x, y - 12 - Math.floor(k * 0.6), k, Math.ceil(k * 0.7), OLD); } // the parapet, broken
    for (const x of holds) for (const [q, h, l] of [[-24, 34, 15], [24, 36, -15], [-9, 46, 5], [10, 42, -5]]) crystal(x + q, y + 3, h, 12, l, CRYSTAL);
  },
  floor(w, h, v) {
    const r = makeLcg(260 + v), rows = [3, 10, 19, 31, 46, 64, h]; px(0, 0, w, h, '#1b1a24');
    for (let i = 0; i < rows.length - 1; i++) for (let x = -(i % 2) * 20, y0 = rows[i], hh = rows[i + 1] - rows[i] - 1; x < w;) { const tw = 32 + i * 8 + Math.floor(r() * 7), k = r(); px(x, y0, tw - 1, hh, k < 0.4 ? '#312f3c' : k < 0.8 ? '#2c2a37' : '#272531'); px(x, y0, tw - 1, 1, '#454254'); if (k > 0.86) { px(x + 3, y0 + 1, tw * 0.4, Math.min(3, hh), '#2c3b5e'); px(x + 3, y0 + 1, tw * 0.4, 1, '#4a608a'); } else if (k < 0.2) dither(x + 2, y0 + 1, tw - 5, hh - 1, '#383645', 0.35); x += tw; }
    px(0, 0, w, 3, '#12111a');
    for (const [x, m] of v === 2 ? [[520, 1.5]] : [[300 + v * 240, 1], [820 - v * 620, 0.8]]) { // the rings of the ceremony, four seats on them
      for (const a of [44, 92, 98]) for (let k = 0; k < a * m * 7; k++) { const t = k / (a * m * 7) * Math.PI * 2; if (Math.sin(k * 0.05 + a) > -0.75) px(x + Math.cos(t) * a * m, 39 + Math.sin(t) * a * m * 0.23, 1, 1, '#5a5668'); } for (let i = 0; i < 4; i++) { const t = Math.PI / 4 + i * Math.PI / 2; ell(x + Math.cos(t) * 95 * m, 39 + Math.sin(t) * 22 * m, 7, 3, '#5a5668'); ell(x + Math.cos(t) * 95 * m, 39 + Math.sin(t) * 22 * m, 5, 2, '#22202b'); limb(x + Math.cos(t) * 44 * m, 39 + Math.sin(t) * 10 * m, x + Math.cos(t) * 86 * m, 39 + Math.sin(t) * 20 * m, 1, 1, ['#4c4959', '#4c4959', '#4c4959']); }
    }
    for (let i = 0; i < 16; i++) { let x = r() * w, y = 6 + r() * (h - 12); for (let k = 0; k < 5; k++) { const nx = x + 4 + r() * 9, ny = y + r() * 6 - 3; limb(x, y, nx, ny, 1, 1, ['#15141d', '#15141d', '#15141d']); x = nx; y = ny; } }
  },
  live(sx, v, lit) { // ink off the hole falling past, wind in the dust
    const t = game.atime, n = v === 2 ? 11 : 6, [hx, hy, hr] = HOLES[v], left = hx + sx(0) * FAR / MID; // `sx(0)` is where the middle layer starts: the hole moves with the far one
    if (lit) for (let i = 0; i < n; i++) { // each gathers under the hole, lets go and falls faster and faster: no two alike, no two together
      const T = 2.1 + (i * 0.37) % 1.3, k = (t / T + (i * 0.618) % 1) % 1, x = Math.round(left - hr * 0.8 + ((i * 0.618 + 0.2) % 1) * hr * 1.6), big = i % 3, f = Math.max(0, (k - 0.25) / 0.75), y = Math.round(hy - 6 + f * f * (176 - hy)), tail = Math.round(2 + f * 7 + big);
      px(x, y - tail, 1, tail, '#0b0d18'); ell(x + 0.5, y + 1, 1 + big * 0.5, 1.5 + big * 0.5, '#0b0d18'); px(x - 1 - (big >> 1), y, 1, 2, '#3f8fa0');
    }
    for (let i = 0; i < 12; i++) { const x = ((sx(i * 90) + t * (14 + i % 3 * 6)) % 500 + 500) % 500 - 10; px(x, 150 + (i * 7) % 30 + Math.sin(t + i) * 3, 2, 1, '#5a5668'); }
  },
  piece(i) { arch(-14, 0, 58, 122, i, STONE); if (!i) frame(44, 0, 24, 78, 30); else { frame(34, 0, 36, 92, 26); lancet(-14, 0, 6, 12, STONE[1]); } },
};
