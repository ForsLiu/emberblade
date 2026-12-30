// 毒巢 and 瘟疫之潮 seen (BACKLOG 298, docs/ART.md 刺客的技能特效, 动作卡：毒牙): green mist going round his knees, the blades of grass he has gone by gone green; a drop in the colour of what is handed on, in a bow from one to the
// other; the tide, two men high, up from behind him and over the whole place, vials, feathers and sand turning over in its crest; then a spark between his fingers. All of the mist and of the tide lies under what warns.
// The rules: logic/nest.ts.
import { game, W } from '../logic/state';
import { ROOM, VW } from '../logic/consts';
import { clamp } from '../logic/util';
import { awakeNow } from '../logic/awake';
import { front, nestDrops, nestPuffs, nestSpec, nextSnap, tideNow } from '../logic/nest';
import { SORTS } from '../logic/venom';
import type { Hero } from '../logic/types';
import { flush, rect } from './batch';
import { ell, g, px } from './gfx';
import { FOG, SORT_COL } from './venomFx';
import { cx } from './screen';

const INK = '#141a2e', PALE = '#e2f7a4', STAR = '#fff6d8', GLASS = '#a9c98a';
/** Stable 0–1 noise. */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Out of the broken vials, s; how long before the end it thins. */
const OUT = 0.3, THIN = 1.5;
/** How much of the mist there is about him, 0 to 1. */
function mist(): number { const a = awakeNow(), h = W.hero; return a && h && !h.dead && nestSpec() ? clamp((a.time - a.left - 0.3) / OUT, 0, 1) * clamp(a.left / THIN, 0.25, 1) : 0; }
/** Seven clots going round his knees: those behind him, or before. */
function clots(h: Hero, cam: number, k: number, fore: boolean): void {
  const t = game.atime * 1.6, x = h.x - cam, y = h.y - h.z * 0.6; for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + t, s = Math.sin(a); if (s > 0 !== fore) continue; const r = 6 + 3 * hash(i, 3), up = 9 + 3 * Math.sin(t * 1.3 + i * 2);
    g.globalAlpha = (fore ? 0.42 : 0.66) * k; ell(x + Math.cos(a) * 19, y - up + s * 4, r, r * 0.6, FOG[2 + (i % 2)]);
  } g.globalAlpha = 1;
}

/** Under every warning: what he left where he got out of the way, the mist behind him, the grass, the tide. */
export function drawNestFloor(cam: number): void {
  for (const p of nestPuffs()) {
    const x = p.x - cam; if (x < -p.r || x > VW + p.r) continue; const k = clamp(p.t / 0.15, 0, 1) * clamp((p.time - p.t) / 0.5, 0, 1), r = p.r * (0.7 + 0.3 * clamp(p.t / 0.2, 0, 1));
    for (let j = 0; j < 3; j++) { g.globalAlpha = [0.42, 0.34, 0.26][j] * k; for (let i = 0; i < 6; i++) { const w = (i / 6) * Math.PI * 2 + game.atime * (j % 2 ? 0.5 : -0.4) + j, q = 0.62 - j * 0.12; ell(x + Math.cos(w) * r * q, p.y - 4 - j * 7 + Math.sin(w) * p.ry * q, r * 0.34, r * 0.2, FOG[j + 1]); } }
  } g.globalAlpha = 1;
  const h = W.hero, k = mist(); if (h && k) {
    g.globalAlpha = 0.3 * k; ell(h.x - cam, h.y, 27, 7, FOG[0]); g.globalAlpha = 1;
    if (h.z <= 0) for (let i = 0; i < 9; i++) { const X = Math.round((Math.floor(h.x / 9) + i - 4) * 9), d = Math.abs(X - h.x) / 40; if (d < 1 && hash(X, 5) > 0.3) { const y = Math.round(h.y + (hash(X, 9) - 0.5) * 12); rect(i % 2 ? '#b6e04a' : FOG[2], X - cam, y - 3, 1, 3); } } flush(g);
    clots(h, cam, k, false);
  }
  drawTide(cam);
}
function drawTide(cam: number): void {
  const q = tideNow(); if (!q) return; const h = W.hero;
  if (q.t < 0) { // it gathers behind him
    if (!h) return; const u = clamp(h.mt / q.R.t, 0, 1) ** 2, x = h.x - q.dir * 30 - cam; for (let i = 0; i < 9; i++) { g.globalAlpha = 0.5 * u; ell(x - q.dir * i * 9, h.y - (18 + hash(i, 3) * 60) * u, 15 + 8 * u, 11 + 5 * u, FOG[i % 3]); } g.globalAlpha = 1; return;
  }
  for (const w of q.waves) {
    const u = w.t / q.R.cross, k = u < 1 ? 1 : 1 - (w.t - q.R.cross) / q.R.fall; if (k <= 0) continue; const x = front(q.R, w) - cam, base = ROOM.bot + 6, tall = (84 - 8 * w.i) * (0.6 + 0.4 * Math.min(1, u * 4)) * k;
    // the body, laid in strips 3 px high from the floor up: hollow in front, its head hanging over, a long back; the far side of the room darker and first; a lighter skin along the front, foam on its edge
    for (let r = 0; r < 3; r++) {
      const y = Math.round(ROOM.top + ((base - ROOM.top) * (r + 0.6)) / 2.6), X = x - w.dir * (2 - r) * 9, body = new Path2D(), skin = new Path2D(), foam = new Path2D(), tk = tall * (0.9 + 0.05 * r), step = Math.floor(game.atime * 14);
      const strip = (p: Path2D, a: number, b: number, z: number, h = 3): void => { const l = Math.round(Math.min(a, b)); p.rect(l, y - z - h, Math.max(1, Math.round(Math.abs(a - b))), h); };
      for (let z = 0; z < tk; z += 3) {
        const v = z / tk, jag = Math.round((hash(z + r * 50, step) - 0.5) * 5), face = X + w.dir * (24 * v ** 2.2 - 13 * Math.sin(v * Math.PI) + jag), back = X - w.dir * (150 * (1 - v) ** 1.7 + 8 + 4 * hash(z, 21 + r) + 6 * Math.sin(game.atime * 6 + z * 0.2 + r));
        strip(body, face, back, z); strip(skin, face, face - w.dir * (9 + 8 * v), z); strip(foam, face, face - w.dir * (v > 0.75 ? 7 : 2 + 2 * hash(z, step + 3)), z);
      }
      for (let q = 0; q < 4; q++) { const a = 24 + 7 * Math.sin((q / 3) * Math.PI * 0.9), d = q / 3; foam.rect(Math.round(X + w.dir * a) - 2, Math.round(y - tk + 1 + d * 17), 5 - q, 4); } // the lip, falling over
      g.globalAlpha = (0.46 + 0.06 * r) * k; g.fillStyle = FOG[r === 0 ? 0 : 1]; g.fill(body); g.globalAlpha = 0.5 * k; g.fillStyle = FOG[2]; g.fill(skin); g.globalAlpha = (0.55 + 0.15 * r) * k; g.fillStyle = r === 2 ? PALE : FOG[3]; g.fill(foam);
    } g.globalAlpha = k;
    // what turns over in it: vials, feathers, sand
    for (let i = 0; i < 16; i++) { const a = game.atime * 7 + i * 2.4, X = Math.round(x - w.dir * (4 + hash(i, 5) * 60) + Math.cos(a) * 7), Y = Math.round(ROOM.top + hash(i, 7) * (base - ROOM.top) - tall * (0.35 + 0.5 * hash(i, 9)) + Math.sin(a) * 7);
      if (i % 4 === 0) { rect(INK, X - 2, Y - 3, 5, 7); rect(GLASS, X - 1, Y - 2, 3, 5); rect(STAR, X, Y - 1, 1, 1); } else if (i % 4 === 1) { const f = Math.cos(a) > 0; rect(INK, X - 3, Y - 1, 8, 3); rect('#6f7a55', X - 2, Y, 6, 1); rect(PALE, f ? X + 3 : X - 2, Y, 1, 1); } else { rect('#d9c08a', X, Y, 2, 1); rect('#d9c08a', X + 4, Y + 3, 1, 1); } }
    flush(g); g.globalAlpha = 1;
  }
}

/** Over everybody: the vials broken at his feet, the mist before his knees, the drops, the spark between his fingers. */
export function drawNest(cam: number): void {
  const h = W.hero, k = mist(); if (h && k) clots(h, cam, k, true);
  if (h && h.state === 'move' && h.mkey === 'nest' && h.move?.name !== W.D.skills.nest.unleash!.name) {
    const t = h.mt - 0.3, x = h.x - cam; if (t >= 0 && t < 0.3) { const u = t / 0.3, l = Object.values(SORT_COL); for (let i = 0; i < 20; i++) { const a = -Math.PI * hash(i, 3), v = 20 + 42 * hash(i, 5), X = Math.round(x + Math.cos(a) * v * u), Y = Math.round(h.y + Math.sin(a) * v * u + 34 * u * u); rect(INK, X - 1, Y - 1, 4, 4); rect(i % 2 ? GLASS : l[i % 5], X, Y, 2, 2); } flush(g); g.globalAlpha = 0.6 * (1 - u); ell(x, h.y - 4, 12 + 34 * u, 5 + 9 * u, FOG[2]); g.globalAlpha = 1; }
  }
  const led = new Set<string>(); for (const d of nestDrops()) { const lead = !led.has(d.s); led.add(d.s); /* one of each colour ringed in light (BACKLOG 305b) */ const i = SORTS.indexOf(d.s), u = clamp(d.t / d.fly, 0, 1), at = (v: number): [number, number] => [d.x + (d.m.x - d.x) * v - cam, d.y - d.z + (d.m.y - d.m.z - d.m.h * 0.7 - d.y + d.z) * v - (50 + 34 * i) * v * (1 - v)]; /* each sort on a bow of its own */ for (const [b, s] of [[0.3, 2], [0.2, 2], [0.1, 3], [0, 4]] as const) if (u >= b) { const [x, y] = at(u - b), c = SORT_COL[d.s]; if (s === 4) { if (lead) { rect(STAR, Math.round(x) - 4, Math.round(y) - 3, 8, 6); rect(STAR, Math.round(x) - 3, Math.round(y) - 4, 6, 8); } rect(INK, Math.round(x) - 3, Math.round(y) - 3, 6, 6); } rect(c, Math.round(x - s / 2), Math.round(y - s / 2), s, s); if (s === 4) rect(STAR, Math.round(x) - 1, Math.round(y) - 2, 1, 1); } } flush(g);
  if (h && !h.dead && nextSnap()) { const x = Math.round(h.x - cam + h.face * 13), y = Math.round(h.y - h.z - 33), r = 3 + Math.round(1.5 + 1.5 * Math.sin(game.atime * 9)); px(x - r - 1, y - 1, 2 * r + 3, 3, INK); px(x - 1, y - r - 1, 3, 2 * r + 3, INK); px(x - r, y, 2 * r + 1, 1, PALE); px(x, y - r, 1, 2 * r + 1, PALE); px(x - 1, y - 1, 3, 3, STAR); }
}

/** The icon of the 觉醒 on the HUD (docs/ART.md 毒巢的觉醒图标), 9 × 9 about (`x`, `y`): a vial broken open, green mist out of it. */
export function nestIcon(x: number, y: number, u: number): void {
  const r = (a: number, b: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(x + a * u, y + b * u, w * u, h * u); };
  r(-3.2, -0.6, 6.4, 5.4, INK); r(-2.4, 0.4, 4.8, 3.6, GLASS); r(-2, 1.4, 4, 2.2, '#b6e04a'); r(-1.4, 1.8, 0.9, 1.2, STAR); r(-2.4, -0.4, 1.1, 1, GLASS); r(0.2, -0.2, 1, 0.8, GLASS);
  for (const [a, b, q, c] of [[-2, -2.4, 2.3, INK], [1.8, -2.8, 2.5, INK], [-2, -2.4, 1.6, FOG[2]], [1.8, -2.8, 1.8, FOG[3]], [0, -1.4, 1.2, '#b6e04a']] as const) { cx.fillStyle = c; cx.beginPath(); cx.arc(x + a * u, y + b * u, q * u, 0, Math.PI * 2); cx.fill(); }
}
