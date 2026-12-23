// 旧矿坑 (BACKLOG 180, docs/ART.md 场景): an abandoned star-dust mine open to the sky where the roof fell in. Far: the night
// sky and its hole over the terraces of the old pit. Middle: the rock wall held up by timber, star shards still in its
// cracks, bandits' lanterns, ore carts and stolen crates. Ground: trodden earth with the cart rails. Its light: camp-fire
// orange. 巴克's room: the bandits' camp fire and the heap of loot.
import { ROOM } from '../logic/consts';
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { px, ell } from './gfx';
import type { Place } from './places';
import { chain, dither, DUST, DUST_D, fade, flame, flicker, glow, INK, nightSky, poly, ridge } from './scenePix';

const ROCK: Ramp = ['#4a3e40', '#2e272c', '#1d191f'], WOOD: Ramp = ['#7a5838', '#523a28', '#33241c'], IRON: Ramp = ['#6a6a74', '#44444e', '#2a2a32'], SACK: Ramp = ['#7a6a50', '#574a3a', '#3a3028'];
const FIRE = '255,138,42';

/** A timber frame: two posts, a cap and struts, `w` wide inside, `h` high. */
function timber(x: number, y: number, w: number, h: number): void {
  for (const q of [x - w / 2, x + w / 2]) { tone(q - 4, y - h, 8, h, WOOD); for (let j = 8; j < h; j += 19) px(q - 2, y - h + j, 3, 1, WOOD[2]); px(q - 5, y - 4, 10, 4, IRON[1]); }
  limb(x - w / 2 + 3, y - h + 30, x - w / 2 + 28, y - h + 4, 5, 5, WOOD); limb(x + w / 2 - 3, y - h + 30, x + w / 2 - 28, y - h + 4, 5, 5, WOOD);
  tone(x - w / 2 - 12, y - h - 8, w + 24, 9, WOOD); for (const q of [x - w / 2, x + w / 2]) { px(q - 3, y - h - 6, 6, 5, IRON[1]); px(q - 1, y - h - 4, 1, 1, IRON[0]); }
}
/** An ore cart, full or tipped. */
function cart(x: number, y: number, full: boolean, r: () => number): void {
  poly([[x - 17, y - 21], [x + 17, y - 21], [x + 13, y - 5], [x - 13, y - 5]], IRON[1]); px(x - 18, y - 22, 36, 2, IRON[0]); poly([[x + 6, y - 20], [x + 16, y - 20], [x + 12, y - 5], [x + 6, y - 5]], IRON[2]); dither(x - 10, y - 18, 12, 10, '#6a4030', 0.3);
  for (const q of [x - 8, x + 8]) { ell(q, y - 3, 4, 4, IRON[2]); px(q - 1, y - 4, 2, 2, IRON[0]); }
  if (full) for (let i = 0; i < 9; i++) { const q = x - 15 + Math.floor(r() * 26), j = y - 26 + Math.floor(r() * 4); px(q, j, 5, 4, ROCK[i % 2]); if (i % 4 === 0) px(q + 1, j + 1, 1, 1, DUST); } // stardust in the ore
}
const crate = (x: number, y: number, s: number): void => { tone(x, y - s, s, s, WOOD); px(x, y - s + 3, s, 1, WOOD[2]); px(x, y - 4, s, 1, WOOD[2]); limb(x + 2, y - 5, x + s - 3, y - s + 5, 2, 2, WOOD); };
const sack = (x: number, y: number): void => { ell(x, y - 6, 8, 7, SACK[1]); ell(x - 2, y - 8, 4, 4, SACK[0]); px(x + 3, y - 8, 4, 7, SACK[2]); px(x - 2, y - 15, 5, 4, SACK[1]); px(x - 3, y - 12, 7, 1, '#7a2a26'); };

/** Star shards left in the rock: a cluster of facets with their own faint light. */
function shards(x: number, y: number, n: number, r: () => number): void {
  dither(x - 9, y - 8, 19, 17, '#4e3e34', 0.5);
  for (let i = 0; i < n; i++) { const q = x + Math.round((r() - 0.5) * 13), j = y + Math.round((r() - 0.5) * 11), s = 2 + Math.floor(r() * 3); poly([[q, j - s - 1], [q + s * 0.7, j], [q, j + s], [q - s * 0.7, j]], DUST_D); px(q, j - 1, 1, 2, DUST); } // stardust
}
/** Lanterns hung on the frames: x on the middle layer. */
const FRAMES = [96, 262, 428, 594, 760], TOP = 64;
/** Where the fallen roof lets the sky in: [from, to] on the middle layer; the widest shows the hole in the sky wherever the camera is. */
const GAPS = [[[318, 622]], [[60, 130], [350, 654]], [[300, 604], [700, 790]]] as const;

/** The camp: loot heaped on both sides, a pot over the fire (the flames are live). */
function camp(x: number, y: number): void {
  crate(x + 52, y, 20); crate(x + 74, y, 16); crate(x + 58, y - 20, 15); sack(x + 98, y); sack(x + 112, y); sack(x + 84, y - 16);
  crate(x - 76, y, 18); sack(x - 92, y); sack(x - 50, y);
  // stolen things: a church candlestick, a framed picture, a clock
  px(x + 108, y - 34, 2, 20, '#8a7048'); px(x + 102, y - 32, 14, 2, '#8a7048'); for (const q of [102, 108, 114]) px(x + q, y - 37, 2, 5, '#a89a80');
  tone(x - 72, y - 38, 17, 20, ['#8a7048', '#5e4a30', '#3a2c20']); px(x - 69, y - 35, 11, 14, '#2c3040'); px(x - 66, y - 31, 5, 8, '#5a5464');
  // stones round the fire, logs, a pot on a tripod
  for (let i = -2; i <= 2; i++) ell(x + i * 6, y - 1, 4, 3, ROCK[Math.abs(i) % 2]);
  limb(x - 11, y - 3, x + 9, y - 6, 4, 3, WOOD); limb(x + 11, y - 3, x - 8, y - 7, 4, 3, WOOD);
  limb(x - 17, y, x, y - 40, 2, 2, IRON); limb(x + 17, y, x, y - 40, 2, 2, IRON); chain(x, y - 40, y - 30, IRON[0], IRON[1]); ell(x, y - 25, 7, 5, IRON[2]); px(x - 8, y - 29, 16, 2, IRON[1]);
}
const CAMP = 470;

export const mine: Place = {
  open: false, door: ['#7a5838', '#4a3626', '#2c2019'],
  far(w, h, v) {
    nightSky(w, h, 44 + v, [INK, '#12172c', '#1c2340', '#2a2c44'], [372, 402, 354][v], 36, 26);
    for (let i = 0; i < 4; i++) ridge(w, h, (x) => 92 + i * 16 + Math.round(Math.sin(x * 0.02 + i * 2 + v) * 2) * 3 + (Math.floor((x + i * 31) / 57) % 2) * 4, ['#262436', '#211f2e', '#1b1926', '#15131e'][i], ['#3a3648', '#322e3e', '#292532', '#201c28'][i]); // the old pit's terraces
    const r = makeLcg(3 + v); for (let i = 0; i < 30; i++) px(Math.floor(r() * w), 100 + Math.floor(r() * 60), 1, 1, DUST_D); // stardust
    for (let x = 40; x < w; x += 170) { limb(x, 134, x + 4, 84, 3, 2, ['#2c2430', '#1a1620', '#14111a']); limb(x + 4, 86, x + 34, 92, 2, 2, ['#2c2430', '#1a1620', '#14111a']); px(x + 32, 92, 1, 22, '#1a1620'); } // cranes on the terraces
  },
  mid(w, h, v) {
    const r = makeLcg(20 + v * 7), y = h - 4;
    // the rock wall column by column, open where the roof fell in
    const gaps = GAPS[v], lipAt = (x: number): number => { for (const [a, b] of gaps) if (x > a && x < b) { const k = Math.min(x - a, b - x); return Math.min(118, k * 3 + 10) + Math.sin(x * 0.4) * 3 + Math.sin(x * 0.13) * 5; } return 0; };
    for (let x = 0; x < w; x++) { const t = Math.max(0, Math.round(lipAt(x))); px(x, t, 1, h - t, ROCK[1]); if (t) { px(x, t, 1, 2, ROCK[0]); } }
    const solid = (x: number, q: number): boolean => q > lipAt(x) + 3 && q > 0;
    for (let i = 0; i < 420; i++) { // facets: a lit top edge, a dark underside
      const x = Math.floor(r() * w), q = Math.floor(r() * h), k = 6 + Math.floor(r() * 16), t = 4 + Math.floor(r() * 7); if (!solid(x, q) || !solid(x + k, q)) continue;
      poly([[x, q], [x + k * 0.7, q - 2], [x + k, q + t * 0.5], [x + k * 0.6, q + t], [x + 2, q + t * 0.8]], r() < 0.5 ? '#352d32' : '#28222a'); px(x + 1, q - 1, Math.round(k * 0.6), 1, r() < 0.4 ? ROCK[0] : '#3c3338'); px(x + 3, q + t, Math.round(k * 0.5), 1, ROCK[2]);
    }
    for (let x = 0; x < w; x++) for (let q = 0; q < 60; q++) if (solid(x, q)) dither(x, q, 1, 1, '#171419', 0.9 - q / 60); // dark up high
    for (const x of FRAMES) timber(x, y, 74, y - TOP);
    for (const x of FRAMES) { chain(x, TOP + 1, TOP + 14, IRON[0], IRON[1]); px(x - 4, TOP + 14, 9, 2, IRON[1]); px(x - 3, TOP + 16, 7, 9, '#2a1c18'); px(x - 4, TOP + 25, 9, 2, IRON[1]); }
    for (let i = 0; i < 13; i++) { const x = 20 + Math.floor(r() * (w - 40)), q = 74 + Math.floor(r() * 70); if (solid(x, q - 12) && FRAMES.every((f) => Math.abs(Math.abs(x - f) - 37) > 13 && Math.abs(x - f) > 12)) shards(x, q, 3 + Math.floor(r() * 4), r); }
    if (v < 2) for (const x of [180 + v * 160, 512 + v * 166]) { cart(x, y - 1, true, r); if (r() < 0.8) { crate(x + 28, y, 15); sack(x + 50, y); } }
    else { camp(CAMP, y); cart(180, y - 1, false, r); }
    for (let x = 0; x < w; x += 9) ell(x, h - 1, 6 + r() * 3, 3 + r() * 3, ROCK[x % 2 ? 2 : 1]); // rubble along the foot
  },
  floor(w, h, v) {
    const r = makeLcg(60 + v);
    fade(0, 0, w, h, ['#17120f', '#211a17', '#2b221d', '#352a23']); px(0, 0, w, 2, '#0d0a0a');
    for (let x = 0; x < w; x += 15) { px(x, 8, 7, 12, '#2a1e18'); px(x, 8, 7, 1, '#46342a'); } // sleepers and the two rails
    for (const [y, t] of [[10, 1], [17, 2]]) { px(0, y, w, t, '#5c5c66'); px(0, y + t, w, 1, '#15110f'); for (let x = 4; x < w; x += 60) px(x, y, 14, 1, '#7c7c86'); }
    for (let i = 0; i < 190; i++) { const y = 24 + Math.floor(r() * (h - 26)), k = 1 + Math.floor(r() * (2 + y * 0.05)); px(Math.floor(r() * w), y, k + 1, 1 + (k >> 2), r() < 0.5 ? '#40332a' : '#1b1512'); }
    for (let i = 0; i < 22; i++) { const x = Math.floor(r() * w), y = 28 + Math.floor(r() * (h - 36)); ell(x, y, 5 + r() * 4, 2.5, '#1d1613'); ell(x - 1, y - 1, 4 + r() * 3, 2, '#3d3230'); px(x - 3, y - 2, 4, 1, '#554740'); }
    for (let i = 0; i < 9; i++) { const x = Math.floor(r() * w), y = 26 + Math.floor(r() * (h - 34)); px(x, y, 2, 1, DUST_D); } // stardust spilled off the carts
    if (v === 2) { const cx = CAMP + 160; for (let j = 4; j < 60; j++) { const k = Math.sqrt(Math.max(0, 1 - ((j - 4) / 56) ** 2)) * 110; dither(Math.round(cx - k), j, Math.round(k * 2), 1, '#4c3322', 0.35 * (1 - j / 70)); } } // the fire's light on the earth
  },
  live(sx, v, lit) {
    if (!lit) return;
    for (const [i, x0] of FRAMES.entries()) { const x = sx(x0); if (x < -50 || x > 530) continue; glow(x, TOP + 20, 44, FIRE, 0.26 + 0.05 * flicker(i)); flame(x, TOP + 24, 2, i); }
    if (v === 2) { const x = sx(CAMP), y = ROOM.top - 7; if (x > -90 && x < 570) { glow(x, y - 12, 88, FIRE, 0.4 + 0.1 * flicker(9)); flame(x - 5, y, 3, 3); flame(x + 6, y, 3, 5); flame(x, y, 5, 7); } }
  },
  piece(i) { timber(0, 0, 56, 74 + i * 12); chain(0, -70 - i * 12, -56 - i * 12, IRON[0], IRON[1]); px(-4, -56 - i * 12, 9, 12, INK); if (i) cart(4, 0, true, makeLcg(3)); },
};
