// 发条矿场 (BACKLOG 180, docs/ART.md 场景): an industrial mine inside a crater. Far: the night sky and its hole over the
// crater's rim, chimneys and cranes, the pit glinting with star dust. Middle: huge gears turning, pipes, a conveyor of ore,
// steam lit orange by the furnaces. Ground: riveted iron plates and gratings. 大工头's room: the pit's edge, the great
// furnace and the biggest train of gears.
import { VW } from '../logic/consts';
import { game } from '../logic/state';
import { makeLcg } from '../logic/rng';
import { limb, tone, type Ramp } from './figure';
import { g, px, ell } from './gfx';
import type { Place } from './places';
import { dither, DUST, DUST_D, fade, flicker, gear, glow, INK, nightSky, paintPix, poly, ridge, toCanvas } from './scenePix';

const IRON: Ramp = ['#565260', '#36333f', '#211f29'], BRASS: Ramp = ['#8a6c3c', '#5c4628', '#382b1e'], RUST: Ramp = ['#6e4a34', '#4a3228', '#2e211e'];
const HOT = '255,138,42', STEAM = '214,150,104', STEAM_COLD = '112,124,150';

/** A pipe run: straight, `w` thick, flanges every so often. */
function pipe(x0: number, y0: number, x1: number, y1: number, w: number, c: Ramp): void {
  if (x0 === x1) { tone(x0, y0, w, y1 - y0, c); for (let y = y0 + 12; y < y1; y += 34) { px(x0 - 2, y, w + 4, 4, c[1]); px(x0 - 2, y, w + 4, 1, c[0]); px(x0 - 2, y + 3, w + 4, 1, c[2]); } }
  else { px(x0, y0, x1 - x0, w, c[1]); px(x0, y0, x1 - x0, 1, c[0]); px(x0, y0 + w - 2, x1 - x0, 2, c[2]); for (let x = x0 + 16; x < x1; x += 44) { px(x, y0 - 2, 4, w + 4, c[1]); px(x, y0 - 2, 1, w + 4, c[0]); px(x + 3, y0 - 2, 1, w + 4, c[2]); } }
}
/** A steel girder with crossed braces. */
function girder(x: number, y0: number, y1: number): void { px(x, y0, 3, y1 - y0, IRON[1]); px(x, y0, 1, y1 - y0, IRON[0]); px(x + 13, y0, 3, y1 - y0, IRON[2]); for (let y = y0; y + 14 < y1; y += 14) { limb(x + 2, y, x + 13, y + 13, 1, 1, IRON); limb(x + 13, y, x + 2, y + 13, 1, 1, IRON); } }
/** A ball of smoke, thinner at its edge. */
function puff(x: number, y: number, r: number, c: string, k: number): void { for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j) * 1.4); dither(Math.round(x - w), Math.round(y + j), w * 2, 1, c, k * (1 - Math.abs(j) / (r * 2))); } }
/** The bars over a furnace's mouth. */
const bars = (x: number, y: number, s: number): void => { const q = Math.round(y - Math.round(62 * s) * 0.3 - 9 * s); for (let i = -2; i <= 2; i++) px(x + Math.round(i * 4 * s), q, 1, Math.round(18 * s), IRON[2]); };
/** The fire in it, behind the bars. */
function fire(x: number, y: number, s: number): void {
  const q = y - Math.round(62 * s) * 0.3, f = flicker(2);
  ell(x, q, 9 * s, 8 * s, '#c25a22'); ell(x, q + 2 * s, 6 * s, (4 + f) * s, '#ff8a2a'); ell(x, q + 4 * s, 3 * s, (2 + f) * s, '#ffb060'); bars(x, y, s);
}
/** A furnace: a riveted boiler with a barred mouth (its glow is live). */
function furnace(x: number, y: number, s: number): void {
  const w = Math.round(44 * s), h = Math.round(62 * s);
  tone(x - w / 2, y - h, w, h, RUST); ell(x, y - h, w / 2, 8 * s, RUST[1]); px(x - w / 2, y - h, w, 1, RUST[0]);
  for (const j of [0.3, 0.72]) { px(x - w / 2 - 1, y - h * j, w + 2, 3, IRON[1]); for (let i = 2; i < w; i += 7) px(x - w / 2 + i, y - h * j + 1, 1, 1, IRON[0]); }
  ell(x, y - h * 0.3, 12 * s, 11 * s, IRON[2]); ell(x, y - h * 0.3, 9 * s, 8 * s, INK); bars(x, y, s);
  tone(x - 5 * s, 0, Math.round(10 * s), y - h, IRON);
}

/** The turning wheels: x on the middle layer, y, radius, which way. Each kind is painted at a few turns of one tooth. */
type Wheel = readonly [number, number, number, 1 | -1];
const WHEELS: readonly (readonly Wheel[])[] = [
  [[92, 82, 34, 1], [142, 118, 20, -1], [420, 64, 26, -1], [664, 92, 34, 1], [716, 58, 20, -1]],
  [[210, 70, 26, 1], [252, 100, 20, -1], [500, 88, 34, -1], [788, 84, 26, 1]],
  [[214, 80, 34, -1], [440, 74, 48, 1], [508, 118, 26, -1], [516, 50, 20, -1], [750, 84, 34, 1]],
];
const TURNS = 4, wheels = new Map<string, HTMLCanvasElement>();
/** Spokes by radius; teeth by radius too, so that wheels that mesh have teeth of one size, a whole number of them to a spoke. */
const spokes = (r: number): number => (r > 30 ? 6 : 4), teeth = (r: number): number => spokes(r) * Math.round(r * 0.6 / spokes(r));
/** Pictures until the wheel looks the same again: a spoke has moved on to the next one's place. */
const frames = (r: number): number => teeth(r) / spokes(r) * TURNS;
function wheel(r: number, k: number): HTMLCanvasElement {
  const id = `${r}/${k}`; let w = wheels.get(id); if (!w) { w = toCanvas(paintPix(r * 2 + 12, r * 2 + 12, () => gear(r + 6, r + 6, r, teeth(r), k / TURNS, BRASS, spokes(r)))); wheels.set(id, w); }
  return w;
}
/** Three more of the pictures room `v`'s wheels will need, each drawn frame until all are there: in its first half second, not while it is fought in (BACKLOG 188). */
const ready = new Set<number>();
function readyWheels(v: number): void { if (ready.has(v)) return; let n = 3; for (const [, , r] of WHEELS[v]) for (let k = 0; k < frames(r); k++) if (!wheels.has(`${r}/${k}`)) { wheel(r, k); if (!--n) return; } ready.add(v); }
/** Steam vents on the middle layer, [x, y]. */
const VENTS: readonly (readonly [number, number])[] = [[180, 118], [366, 104], [566, 118], [772, 110]];
/** The conveyor's height on the middle layer. */
const BELT = 148;
const FURNACE = [310, 620, 610];

export const works: Place = {
  open: true, door: ['#8a6c3c', '#4a3d30', '#2a2422'],
  far(w, h, v) {
    nightSky(w, h, 61 + v, [INK, '#151627', '#251f30', '#3a2a30', '#4e3428'], [284, 369, 440][v], 55, 34);
    const r = makeLcg(12 + v);
    ridge(w, h, (x) => 86 + Math.sin(x * 0.012 + v * 2) * 16 + (Math.floor(x / 23) % 2) * 3, '#221c28', '#3c3034'); // the crater's rim
    for (let x = 30; x < w; x += 74 + Math.floor(r() * 40)) { const t = 50 + Math.floor(r() * 30); px(x, t, 9, 120, '#19151f'); px(x - 1, t, 11, 3, '#2c2329'); for (const [dx, dy, s, c, k] of [[4, -5, 5, '#4a3830', 0.55], [0, -12, 7, '#46363a', 0.45], [-8, -19, 9, '#3c3238', 0.35], [-19, -24, 11, '#352d35', 0.25]] as const) puff(x + dx, t + dy, s, c, k); px(x + 20, t + 30, 30, 60, '#19151f'); for (let i = 0; i < 4; i++) px(x + 24 + i * 6, t + 36 + (i % 2) * 9, 2, 3, i % 3 ? '#8a4a24' : '#33262a'); } // chimneys with furnace-lit smoke, sheds
    for (let i = 0; i < 3; i++) ridge(w, h, (x) => 126 + i * 14 + Math.round(Math.sin(x * 0.02 + i) * 2) * 3, ['#1d1822', '#18141d', '#131018'][i], ['#33292e', '#2a2228', '#221c22'][i]);
    for (let i = 0; i < 70; i++) px(Math.floor(r() * w), 146 + Math.floor(r() * 34), 1, 1, r() < 0.25 ? DUST : DUST_D); // stardust at the bottom of the pit
  },
  mid(w, h, v) {
    const y = h - 4, r = makeLcg(17 + v);
    for (let x = 14; x < w; x += 168) girder(x, 0, y); pipe(0, 14, w, 14, 9, IRON); pipe(0, 28, w, 28, 5, RUST);
    for (const [x, top] of [[180, 118], [366, 104], [566, 118], [772, 110]] as const) { pipe(x - 4, 30, x - 4, top - 6, 8, RUST); tone(x - 8, top - 8, 16, 8, IRON); ell(x + 13, 70, 5, 5, BRASS[1]); ell(x + 13, 70, 3, 3, '#b8ae98'); px(x + 13, 68, 1, 3, INK); } // vents, a gauge on each
    for (const [x, q, k] of WHEELS[v]) { px(x - 5, q, 10, BELT - q, IRON[2]); px(x - 5, q, 1, BELT - q, IRON[1]); ell(x, q, k * 0.4, k * 0.4, IRON[2]); }
    furnace(FURNACE[v], y, v === 2 ? 1.2 : 1);
    // the conveyor on its trestles (the ore on it is live)
    px(0, BELT, w, 5, IRON[1]); px(0, BELT, w, 1, IRON[0]); px(0, BELT + 5, w, 2, IRON[2]); for (let x = 6; x < w; x += 42) { ell(x, BELT + 5, 4, 4, IRON[2]); ell(x, BELT + 5, 2, 2, IRON[0]); limb(x + 20, BELT + 6, x + 14, y, 3, 3, IRON); limb(x + 20, BELT + 6, x + 26, y, 3, 3, IRON); }
    for (let x = 30; x < w; x += 90 + Math.floor(r() * 50)) { tone(x, y - 13, 15, 13, RUST); px(x, y - 9, 15, 1, IRON[0]); px(x, y - 4, 15, 1, IRON[0]); } // drums
    if (v === 2) { poly([[660, y], [690, y - 18], [790, y - 22], [830, y]], '#1a161d'); for (let i = 0; i < 26; i++) { const q = 684 + Math.floor(r() * 112), j = y - 3 - Math.floor(r() * 15); px(q, j, 2, 2, DUST_D); px(q, j, 1, 1, DUST); } } // a heap of star dust at the pit's edge
  },
  floor(w, h, v) {
    const r = makeLcg(99 + v), rows = [4, 14, 27, 44, 65, h];
    fade(0, 0, w, h, ['#17151b', '#201d24', '#29252c', '#312c32']); px(0, 0, w, 2, '#0c0b10');
    for (let i = 0; i < rows.length - 1; i++) { // riveted plates
      const y0 = rows[i], y1 = rows[i + 1], tw = 56 + i * 16;
      px(0, y0, w, 1, '#131117'); px(0, y0 + 1, w, 1, '#3a343a');
      for (let x = (i % 2) * (tw >> 1); x < w; x += tw) {
        const k = r(); if (k < 0.2) { px(x + 2, y0 + 3, tw - 4, y1 - y0 - 5, '#141218'); for (let q = x + 4; q < x + tw - 3; q += 5) px(q, y0 + 3, 2, y1 - y0 - 5, '#38333a'); } // a grating over the dark
        else if (k < 0.45) dither(x + 6, y0 + 3, tw - 12, Math.max(1, y1 - y0 - 6), '#3c2c26', 0.35); // rust
        px(x, y0 + 1, 1, y1 - y0, '#131117'); px(x + 1, y0 + 1, 1, y1 - y0, '#3a343a'); for (const q of [x + 4, x + tw - 4]) for (const j of [y0 + 3, y1 - 3]) px(q, j, 1, 1, '#5a5058');
      }
    }
    for (let i = 0; i < 9; i++) { const x = r() * w, y = 14 + r() * (h - 26); ell(x, y, 12 + r() * 12, 3 + r() * 2, '#121016'); px(Math.round(x - 6), Math.round(y - 1), 7, 1, '#3c3440'); } // oil
  },
  live(sx, v, lit) {
    const t = game.atime;
    readyWheels(v);
    for (const [x0, y, r, dir] of WHEELS[v]) { const x = sx(x0); if (x < -r - 10 || x > VW + r + 10) continue; const n = frames(r), turn = Math.floor(t * 3.4 * 26 / r) % n; g.drawImage(wheel(r, dir > 0 ? turn : n - 1 - turn), Math.round(x - r - 6), y - r - 6); }
    for (let i = 0; i < 24; i++) { const x = sx(((i * 37 + t * 14) % 860) - 14); if (x < -10 || x > VW + 10) continue; px(x, BELT - 4 - (i % 2), 7, 4 + (i % 2), i % 3 ? '#6a5c60' : '#584c52'); px(x + 1, BELT - 4 - (i % 2), 4, 1, '#94848a'); if (i % 4 === 0) px(x + 3, BELT - 3, 1, 1, DUST); } // ore, stardust in it
    for (let i = 0; i < 48; i++) { const x = sx((i * 18 + t * 14) % 860 - 14); if (x > -8 && x < VW) px(x, BELT + 1, 6, 1, '#6a6472'); } // the belt's ribs run along with it
    const f = sx(FURNACE[v]), big = v === 2 ? 1.2 : 1; if (lit && f > -90 && f < VW + 90) { fire(Math.round(f), 184, big); glow(f, 184 - 19 * big, Math.round(52 * big), HOT, 0.3 + 0.08 * flicker(2)); }
    for (const [i, [x0, y]] of VENTS.entries()) { // steam, lit orange from below, in puffs
      const x = sx(x0), c = (t * 0.42 + i * 0.31) % 1; if (x < -40 || x > VW + 40 || c > 0.8) continue;
      for (let k = 0; k < 5; k++) { const u = c * 1.25 - k * 0.09; if (u <= 0) continue; const a = (1 - u) * (lit ? 0.3 : 0.16); if (a > 0) glow(x + Math.sin(k * 2.4 + i) * 9 * u + u * 16, y + 2 - u * 58 + (k % 2) * 5, k % 2 ? 9 : 13, lit ? STEAM : STEAM_COLD, a); }
    }
  },
  piece(i) { px(-3, -40, 6, 40, INK); gear(0, -52, 34 - i * 8, teeth(34 - i * 8), 0, BRASS); gear(i ? 36 : 46, -22, 14, 8, 0.5, BRASS, 4); pipe(-44, -78, -44, 0, 8, RUST); },
};
