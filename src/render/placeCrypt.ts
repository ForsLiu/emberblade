// 审判庭地牢 (BACKLOG 181, docs/ART.md 场景, 第二章的房间): the crypts under the great cathedral. Far: vault behind vault going
// off into the dark, a candle here and there. Middle: an arcade of pointed arches on clustered piers, burial niches with
// their bones, stone knights on their tombs, chains and empty shackles. Ground: black slabs, names cut in them. Its light:
// candles, few and low. 维克多's room: the row of reliquaries on the wall behind the 刑台 (render/crypt.ts), leaking cold
// cyan. The sealed chapel (`3`): cobwebs, half-burnt candles, a rose window with a corner broken out, a step darker, and
// no light of any kind leading to the king.
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { px, ell, setShades } from './gfx';
import type { Place, Variant } from './places';
import { chain, dither, fade, flicker, glow, INK, lancet, masonry, moulding, poly, rise } from './scenePix';

const STONE: Ramp = ['#4c4658', '#322e3c', '#1f1c27'], TRIM: Ramp = ['#645d72', '#433d50', '#292532'], BONE: Ramp = ['#9a9282', '#6e685c', '#474239'], IRON: Ramp = ['#6a6e7c', '#40434f', '#22242d'], WAX: Ramp = ['#b8ae98', '#8a8270', '#5c564c'];
const CYAN = '#5fd0e0', CYAN_D = '#2f7482', FIRE = '236,150,70';

/** A clustered pier, its shafts parting into the ribs of the vault. */
function pier(x: number, y: number): void {
  for (const [k, w] of [[-9, 5], [4, 5], [-4, 8]] as const) tone(x + k, 62, w, y - 62, TRIM);
  tone(x - 12, 56, 24, 7, TRIM); tone(x - 13, y - 12, 26, 12, TRIM); px(x - 15, y - 14, 30, 3, TRIM[1]); px(x - 15, y - 14, 30, 1, TRIM[0]);
  for (const s of [-1, 1]) for (let j = 0; j < 58; j++) { const d = 6 + Math.round((1 - Math.sqrt(1 - (j / 60) ** 2)) * 60); px(x + s * d - (s < 0 ? 3 : 0), 56 - j, 3, 1, TRIM[s < 0 ? 0 : 2]); px(x + s * d - (s < 0 ? 2 : 0), 56 - j, 2, 1, TRIM[1]); }
}
function skull(x: number, y: number): void { ell(x, y - 3, 3, 3, BONE[1]); px(x - 2, y - 6, 3, 1, BONE[0]); px(x - 2, y - 3, 1, 1, INK); px(x + 1, y - 3, 1, 1, INK); px(x - 1, y, 3, 1, BONE[2]); }
/** A burial niche of three shelves: long bones stacked, skulls, one shroud. */
function niche(x: number, y: number, r: () => number): void {
  moulding(x, y, 34, 92, 3, STONE); lancet(x, y, 34, 92, '#0c0a11');
  for (const j of [14, 38, 62]) { px(x - 17, y - j, 34, 3, STONE[1]); px(x - 17, y - j, 34, 1, STONE[0]); if (r() < 0.3) { limb(x - 12, y - j - 3, x + 12, y - j - 3, 6, 5, ['#77705f', '#575145', '#393530']); continue; } for (let k = 0; k < 7; k++) px(x - 14 + (k % 4) * 7, y - j - 2 - (k >> 2) * 2, 6, 1, BONE[k % 3 ? 1 : 2]); skull(x - 8 + Math.floor(r() * 16), y - j - 4); }
}
/** A stone knight lying on a tomb, hands folded on a sword. */
function tomb(x: number, y: number): void {
  tone(x - 34, y - 22, 68, 22, STONE); px(x - 37, y - 25, 74, 4, TRIM[1]); px(x - 37, y - 25, 74, 1, TRIM[0]); for (let i = 0; i < 4; i++) lancet(x - 25 + i * 17, y - 2, 10, 17, STONE[2]);
  limb(x - 24, y - 29, x + 26, y - 28, 8, 5, TRIM); ell(x - 28, y - 30, 4, 4, TRIM[1]); px(x - 30, y - 34, 4, 1, TRIM[0]); limb(x - 16, y - 34, x + 14, y - 32, 2, 1, IRON); px(x - 14, y - 37, 2, 6, IRON[0]); poly([[x + 24, y - 26], [x + 30, y - 38], [x + 32, y - 26]], TRIM[2]);
}
/** A reliquary: an iron shrine with a gable, cold cyan in its seams. */
function relic(x: number, y: number, s: number): void {
  const w = 14 + s * 3, h = 16 + s * 4; tone(x - w / 2, y - h, w, h, IRON); poly([[x - w / 2 - 2, y - h], [x, y - h - 9], [x + w / 2 + 2, y - h]], IRON[1]); limb(x - w / 2 - 2, y - h, x, y - h - 9, 1, 1, [IRON[0], IRON[0], IRON[0]]);
  px(x - 1, y - h + 3, 1, h - 5, CYAN); px(x, y - h + 3, 1, h - 5, CYAN_D); px(x - w / 2 + 2, y - h + 5, w - 4, 1, CYAN_D); for (const q of [-w / 2 + 1, w / 2 - 2]) for (const j of [2, h - 3]) px(x + q, y - h + j, 1, 1, IRON[0]); chain(x, 0, y - h - 9, IRON[1], IRON[2]);
}
/** The chapel is painted in the crypt's colours, a step darker. */
const darker = (c: string): string => '#' + [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * 0.66).toString(16).padStart(2, '0')).join('');
/** A clump of candles burnt to different heights (their flames are live), x from the clump's middle. */
const CLUMP: readonly (readonly [number, number, boolean])[] = [[-6, 9, true], [-1, 5, false], [3, 13, true], [8, 7, true]];
function candles(x: number, y: number): void { ell(x + 1, y - 1, 12, 2, WAX[2]); for (const [q, h] of CLUMP) { tone(x + q - 1, y - h, 3, h, WAX); px(x + q - 2, y - 2, 5, 2, WAX[1]); px(x + q, y - h - 1, 1, 1, INK); } }
/** Clumps of each room (middle layer x, less 22); the chapel's keep well away from the throne. */
export const CANDLES = [[62, 356, 498, 776], [205, 350, 640, 780], [62, 200, 350, 430], [60, 205, 625, 770]] as const;

/** A stub of candle on an iron bracket, far off down the vaults: its dish, its arm to the wall, the little stone it lights. */
function sconce(x: number, y: number): void {
  for (const [a, b, k] of [[11, 10, 0.18], [7, 7, 0.3]] as const) for (let j = -b; j <= b; j++) { const q = Math.round(a * Math.sqrt(1 - (j / (b + 1)) ** 2)); dither(x - q, y - 7 + j, q * 2 + 1, 1, '#4a2e24', k); }
  px(x - 4, y, 9, 1, IRON[1]); px(x - 3, y + 1, 7, 1, IRON[2]); px(x, y + 2, 1, 5, IRON[1]); px(x - 3, y + 6, 7, 1, IRON[2]); px(x - 1, y - 5, 3, 5, WAX[1]); px(x - 1, y - 5, 1, 5, WAX[0]); px(x + 2, y - 2, 1, 2, WAX[2]); px(x, y - 9, 1, 4, '#c8742e'); px(x, y - 7, 1, 2, '#ff9a3a');
}
/** The rose window high on the chapel's wall: dark glass, stone petals, a corner broken out. */
function rose(x: number, y: number): void {
  ell(x, y, 35, 35, TRIM[2]); ell(x - 1, y - 1, 34, 34, TRIM[1]); ell(x, y, 31, 31, TRIM[0]); ell(x, y, 30, 30, STONE[2]); const glass = ['#3a2136', '#232a4a', '#33283e', '#1f3040'];
  for (let i = 0; i < 12; i++) { const a = (i + 0.5) * Math.PI / 6; ell(x + Math.cos(a) * 22, y + Math.sin(a) * 22, 5, 5, glass[i % 4]); } for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ell(x + Math.cos(a) * 11, y + Math.sin(a) * 11, 4, 4, glass[(i + 1) % 4]); } ell(x, y, 5, 5, TRIM[1]); ell(x, y, 3, 3, glass[0]);
  poly([[x + 9, y - 31], [x + 14, y - 20], [x + 11, y - 13], [x + 20, y - 15], [x + 23, y - 6], [x + 34, y - 9], [x + 30, y - 24], [x + 20, y - 33]], '#07060b'); px(x + 24, y - 22, 1, 1, '#6a7399'); px(x + 18, y - 25, 1, 1, '#454d74');
}
function web(x: number, y: number, s: number): void {
  const c = '#5d5a69', th: Ramp = [c, c, c]; for (const [a, b] of [[26, 3], [21, 14], [11, 24], [2, 29]]) limb(x, y, x + s * a, y + b, 1, 1, th);
  for (const k of [0.35, 0.65, 0.95]) for (const [[a, b], [p, q]] of [[[26, 3], [21, 14]], [[21, 14], [11, 24]], [[11, 24], [2, 29]]]) limb(x + s * a * k, y + b * k, x + s * p * k, y + q * k, 1, 1, th);
}

const STEP = 145, FIRST = 62;
/** `3`: the chapel. */
type Room = Variant | 3;
const rooms = {
  open: true, door: TRIM,
  far(w: number, h: number, v: Room): void {
    fade(0, 0, w, h, v === 3 ? ['#09080d', '#0d0b13', '#110f18'] : ['#0b0910', '#120f1a', '#191522']);
    for (const [i, c, l, d] of [[0, '#1a1723', '#221e2d', '#100d17'], [1, '#231f2e', '#2f2a3c', '#0e0c14']] as const) for (let x = 20 + i * 30 + v * 13; x < w + 60; x += 58 + i * 24) { // vault behind vault
      const a = 40 + i * 18, y = 150 + i * 14; for (let j = 0; j < y; j++) { const t = Math.max(0, y - 46 - i * 26 - j), k = t <= 0 ? a / 2 : Math.max(0, Math.sqrt(Math.max(0, a * a - t * t)) - a / 2); px(x + k, j, (58 + i * 24) - k * 2, 1, c); if (k > 0) px(x + k, j, 1, 1, l); } dither(x + a / 2, 20, 8, y - 20, d, 0.4);
    }
    dither(0, 0, w, 40, '#07060b', 0.6); if (v !== 3) for (const x of [70, 210, 330, 470, 590]) if (x < w) sconce(x, 140);
    px(0, 158, w, h - 158, '#15121c'); dither(0, 158, w, h - 158, '#0b0910', 0.4);
  },
  mid(w: number, h: number, v: Room): void {
    const r = makeLcg(47 + v * 5), y = h - 4; if (v === 3) setShades(darker);
    // the wall over the arches, and each bay: open to the vaults behind, or walled up with a niche in it
    for (let x = FIRST - STEP / 2, i = v; x < w + STEP; x += STEP, i++) {
      const bay = Math.round(x), shut = v === 3 || v === 2 && bay > 480 && bay < 720 || i % 2 === 1;
      if (shut) { masonry(bay - 64, 0, 128, y, STONE, r); dither(bay - 64, 0, 128, 60, '#15121b', 0.55); }
      else { const a = 118, up = rise(a); for (let j = 0; j < 118; j++) { const t = 118 - j, k = Math.round(t <= 0 ? a / 2 : t > up ? 0 : Math.sqrt(a * a - t * t) - a / 2); px(bay - 66, j, 66 - k, 1, STONE[2]); px(bay + k, j, 66 - k, 1, STONE[2]); if (k) { px(bay - k - 2, j, 2, 1, STONE[1]); px(bay + k, j, 2, 1, STONE[0]); } } }
      if (shut && v < 2) { niche(bay - 24, y, r); niche(bay + 24, y, r); } else if (!shut && v < 3) { if (i % 4 === 0 || v === 1) tomb(bay, y); else for (const q of [-20, 22]) { chain(bay + q, 0, 84 + q % 3 * 9, IRON[0], IRON[1]); ell(bay + q, 88 + q % 3 * 9, 4, 4, IRON[1]); ell(bay + q, 88 + q % 3 * 9, 2, 2, INK); } }
      if (v === 3) { moulding(bay, y - 26, 58, 100, 3, TRIM); lancet(bay, y - 26, 58, 100, '#15121b'); lancet(bay, y - 26, 50, 92, '#1b1722'); px(bay - 1, y - 118, 2, 92, TRIM[2]); }
    }
    if (v === 3) { rose(280, 60); for (const q of [410, 640]) { px(q - 44, 34, 88, 3, '#3a2a24'); for (let i = 0; i < 22; i++) { const len = 52 + Math.round(Math.sin(i * 1.9) * 10 + r() * 14); px(q - 44 + i * 4, 37, 4, len, i % 3 ? '#2c1822' : '#3a1f2b'); px(q - 44 + i * 4, 37 + len, 2 + (i % 2), 3, '#2c1822'); } } } // rotted hangings
    if (v === 2) { px(500, 118, 220, 4, IRON[1]); px(500, 118, 220, 1, IRON[0]); for (let i = 0; i < 8; i++) relic(514 + i * 27, 118, i % 3); for (let i = 0; i < 4; i++) { chain(527 + i * 54, 122, 144 + (i & 1) * 8, IRON[0], IRON[1]); } }
    for (let x = FIRST - STEP; x < w + STEP; x += STEP) pier(x + STEP / 2 + STEP / 2, y);
    if (v === 3) for (let x = FIRST; x < w; x += STEP) { web(x + 12, 60, 1); web(x - 13, 60, -1); }
    if (v === 3) setShades(null);
    for (const x of CANDLES[v]) candles(x + 22, y);
  },
  floor(w: number, h: number, v: Room): void {
    const r = makeLcg(200 + v), rows = [3, 11, 21, 34, 50, 70, h], [a, b, c, l] = v === 3 ? ['#100e15', '#14121a', '#0d0b11', '#201d28'] : ['#17141e', '#1c1924', '#131019', '#2c2836']; px(0, 0, w, h, '#0a080e');
    for (let i = 0; i < rows.length - 1; i++) for (let x = -(i % 2) * 24, y0 = rows[i], hh = rows[i + 1] - rows[i] - 1, k = i; x < w; k++) {
      const tw = 38 + i * 10; px(x, y0, tw - 1, hh, [a, b, c][Math.floor(r() * 3)]); px(x, y0, tw - 1, 1, l); if (r() < 0.3 && hh > 8) dither(x + 3, y0 + 2, tw - 8, hh - 4, l, 0.13);
      if (k % 5 === 2 && hh > 9) { const m = x + tw / 2; for (let q = 0; q < 3; q++) px(m - 9 + q, y0 + 3 + q * 3, 17 - q * 3, 1, l); px(m + 12, y0 + 2, 1, hh - 4, l); px(m + 10, y0 + 4, 5, 1, l); } // a name nobody reads
      x += tw;
    }
    for (let i = 0; i < 18; i++) { let x = r() * w, y = 6 + r() * (h - 12); for (let k = 0; k < 4; k++) { const nx = x + 3 + r() * 8, ny = y + r() * 6 - 3; limb(x, y, nx, ny, 1, 1, ['#08070b', '#08070b', '#08070b']); x = nx; y = ny; } } if (v < 2) for (let i = 0; i < 7; i++) px(r() * w, 8 + r() * (h - 14), 5, 1, BONE[2]);
  },
  live(sx: (x: number) => number, v: Room, lit: boolean): void {
    if (lit) for (const [i, x0] of CANDLES[v].entries()) { const x = Math.round(sx(x0 + 22)); if (x < -50 || x > 530) continue; glow(x + 1, 170, v === 3 ? 26 : 46, FIRE, (v === 3 ? 0.2 : 0.32) + 0.06 * flicker(i)); for (const [k, [q, h, on]] of CLUMP.entries()) if (on && (v !== 3 || k !== 3)) { const f = Math.round(flicker(i * 4 + k)); px(x + q, 184 - h - 3 - f, 1, 3 + f, '#ff8a2a'); px(x + q, 184 - h - 2, 1, 1, '#ffc07a'); } }
  },
  piece(i: number): void { pier(-34, 0); pier(34, 0); px(-64, -150, 128, 24 - i * 6, STONE[1]); if (i) tomb(0, 0); else chain(0, -124, -70, IRON[0], IRON[1]); },
};
export const crypt: Place = rooms;
/** Its sealed chapel, a room of its own. */
export const chapel: Place = { ...rooms, far: (w, h) => rooms.far(w, h, 3), mid: (w, h) => rooms.mid(w, h, 3), floor: (w, h) => rooms.floor(w, h, 3), live: (sx, _v, lit) => rooms.live(sx, 3, lit) };
