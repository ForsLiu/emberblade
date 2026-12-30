// What a 毒牙's own gear looks like at work (BACKLOG 301, docs/ART.md 套装和史诗的特效·刺客的, 毒沼; the rules: logic/venomGear.ts): the bog, deep green and bubbling with a bright toxic rim, under everybody; thrown up whole
// like a sheet as it blows; 五味's ring of five colours; 蝎尾's hooked sting; 药罐子's pearls. No random number is asked for.
import { game } from '../logic/state';
import { VW } from '../logic/consts';
import { flyLift } from '../logic/fx';
import { clamp } from '../logic/util';
import { SORTS, type Sort } from '../logic/venom';
import { bogsNow, HEAVE, heaves, pearlsNow, STING_SEEN, stingsNow } from '../logic/venomGear';
import { flush, rect } from './batch';
import { hush } from './venomArts';
import { ell, g } from './gfx';
import { SORT_COL } from './venomFx';

const INK = '#141a2e', DEEP = '#1f3320', MID = '#335228', RIM = '#b6e04a', RIM_DK = '#6f9430', PALE = '#e2f7a4', STAR = '#fff6d8';
/** Stable 0–1 noise. */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** On the floor: each bog as wide as it poisons; it spreads at once, and at the last it pales but keeps its size: it poisons as wide to the end. */
export function drawBogs(cam: number): void {
  for (const q of bogsNow()) {
    const x = q.x - cam; if (x < -q.r || x > VW + q.r) continue; const left = q.K.time - q.t, k = 1 - (1 - clamp(q.t / 0.3, 0, 1)) ** 2, rx = q.r * k, ry = q.ry * k, a = (0.4 + 0.6 * clamp(left / 0.8, 0, 1)) * hush();
    g.globalAlpha = 0.75 * a; ell(x, q.y, rx, ry, RIM_DK); g.globalAlpha = 0.9 * a; ell(x, q.y, rx - 2.5, ry - 1.5, DEEP); ell(x - rx * 0.1, q.y - ry * 0.08, rx * 0.7, ry * 0.62, MID);
    for (let i = 0; i < 26; i++) { const w = (i / 26) * Math.PI * 2 + 0.05 * Math.sin(game.atime * 1.5 + i), d = 0.97 + 0.03 * Math.sin(game.atime * 2 + i * 1.9); rect(i % 3 ? RIM : PALE, Math.round(x + Math.cos(w) * rx * d) - 3, Math.round(q.y + Math.sin(w) * ry * d), 3 + Math.round(3 * hash(i, 3)), 1); }
    for (let i = 0; i < 11; i++) { // bubbles: they swell, and burst
      const c = game.atime * 0.9 + hash(i, 7), u = c % 1, n = Math.floor(c), w = hash(i + n * 11, 9) * Math.PI * 2, d = 0.82 * Math.sqrt(hash(i + n * 7, 13)), X = Math.round(x + Math.cos(w) * rx * d), Y = Math.round(q.y + Math.sin(w) * ry * d);
      if (u < 0.75) { const s = 1 + Math.round(u * 4); for (const [d, c] of [[1, INK], [0, RIM_DK]] as const) { rect(c, X - s - d, Y - Math.ceil(s / 2) - d, 2 * s + 2 * d, Math.ceil(s / 2) + 2 * d); rect(c, X - s + 1 - d, Y - s - 1 - d, Math.max(1, 2 * s - 2) + 2 * d, s + 1); } rect(PALE, X - s + 1, Y - s, 1, 1); /* (a dome) */ } else { const o = Math.round((u - 0.75) * 20); rect(RIM, X - 2 - o, Y - 4 - o, 2, 1); rect(RIM, X + 1 + o, Y - 4 - o, 2, 1); }
    }
    flush(g); g.globalAlpha = 1;
  }
}
/** A bog thrown up whole: a green sheet off the floor, its middle highest, its hem hanging, torn from the edge in as it falls apart. */
function sheet(q: { x: number; y: number; r: number; ry: number }, cam: number, u: number): void {
  const x = q.x - cam, up = 58 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.72), fade = clamp((1 - u) * 2.2, 0, 1), body = new Path2D(), lit = new Path2D(), n = 30;
  for (let i = 0; i < n; i++) {
    const v = ((i + 0.5) / n) * 2 - 1, wide = (2 * q.r) / n, dome = 1 - v * v, X = Math.round(x + v * q.r * (1 + 0.15 * u)), top = Math.round(q.y - up * (0.35 + 0.65 * dome) - 5 * Math.sin(v * 9 + u * 14)), long = Math.round((10 + 22 * dome) * (1 - 0.45 * u)); if (u > 0.5 && hash(i, 5) < (u - 0.5) * 1.7) continue;
    body.rect(X, top, Math.ceil(wide), long); lit.rect(X, top, Math.ceil(wide), 2); if (i % 3 === 0) lit.rect(X, top + long - 1, 2, 3 + Math.round(5 * hash(i, 9)));
  }
  g.globalAlpha = 0.62 * fade; g.fillStyle = MID; g.fill(body); g.globalAlpha = 0.95 * fade; g.fillStyle = RIM; g.fill(lit);
  for (let i = 0; i < 16; i++) { const a = -Math.PI * hash(i, 11), v = 30 + 70 * hash(i, 13), X = Math.round(x + Math.cos(a) * (q.r * 0.5 + v * u)), Y = Math.round(q.y + Math.sin(a) * v * u * 1.3 + 50 * u * u); rect(INK, X - 1, Y - 1, 5, 5); rect(i % 3 ? RIM : PALE, X, Y, 3, 3); } flush(g); g.globalAlpha = 1;
}
/** 五味 2 件: round what is dealt a ring of all five colours, `v` of the way through (render/venomFx.ts drawSnap, which fills it). */
export function fiveRing(x: number, y: number, v: number, r: number): void {
  if (v > 0.6) return; const R = Math.min(r, 40) * (0.7 + 0.6 * (1 - (1 - v / 0.6) ** 2)), n = Math.ceil((R * Math.PI * 2) / 2), turn = v * 0.9; // unbroken, five long arcs: the splinters are of the same colours; thin and soon gone, or it hides whom it is round
  for (const d of [1, 0]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + turn; rect(d ? INK : SORT_COL[SORTS[Math.floor((i / n) * SORTS.length)]], Math.round(x + Math.cos(a) * R) - 1 - d, Math.round(y + Math.sin(a) * R * 0.8) - 1 - d, 3 + 2 * d, 3 + 2 * d); }
}
/** Over everybody. */
export function drawVenomGear(cam: number): void {
  const now = game.atime; for (const q of heaves()) sheet(q, cam, clamp((now - q.at) / HEAVE, 0, 1));
  for (const q of stingsNow()) { // a hooked bow over the top and down into it, its point in the colour it has put on
    const u = (now - q.at) / STING_SEEN, m = q.m; if (u < 0 || u >= 1) continue; const f = q.face, x = m.x - cam - f * (m.w / 2 + 4), y = m.y - m.z - flyLift(m) - Math.min(m.h * 0.62, 40), n = 15, on = clamp(u / 0.3, 0.2, 1); g.globalAlpha = clamp((1 - u) * 2, 0, 1);
    for (let i = 0; i < n * on; i++) { const v = i / (n - 1), a = Math.PI * (1.05 - 1.35 * v), X = Math.round(x + f * (13 + Math.cos(a) * 14)), Y = Math.round(y - Math.sin(a) * 14), w = Math.max(2, Math.round(5 * (1 - v * 0.6))); rect(INK, X - 1, Y - 1, w + 2, w + 2); rect(v > 0.72 ? SORT_COL[q.s] : i % 3 ? '#a03048' : '#6e1a2a', X, Y, w, w); if (v > 0.9) rect(STAR, X, Y, 1, 1); } flush(g);
  } g.globalAlpha = 1;
  const led = new Set<Sort>(), dots: Bead[] = []; for (const p of pearlsNow()) { const lead = !led.has(p.s); led.add(p.s); // of the many in a pack one of each colour is a pearl ringed in light, the others beads: all of them full size hid whom they came out of (BACKLOG 305b)
    const u = clamp(p.t / p.fly, 0, 1), tx = p.m ? p.m.x : p.x1, ty = p.m ? p.m.y - p.m.z - p.m.h * 0.55 : p.y1, i = SORTS.indexOf(p.s), at = (v: number): [number, number] => [p.x + (tx - p.x) * v - cam, p.y - p.z + (ty - p.y + p.z) * v - (60 + 16 * i) * v * (1 - v)]; dots.push({ at, u, c: SORT_COL[p.s], lead, ring: u > 0.2 && u < 0.75 }); // the ring once they have parted, while the splinters of its colour are about it
  } beads(dots);
}
/** One in the air: where it is at `v` of its way, how far it has come, its colour; `lead`: a pearl, else a bead; `ring`ed in light. */
export interface Bead { at: (v: number) => [number, number]; u: number; c: string; lead: boolean; ring: boolean }
/** Tails, light, dark, colour, glint: a layer of all of them at a time, or the batch lays the dark of one over the colour of another (render/batch.ts: a colour first seen earlier lies under). */
export function beads(l: readonly Bead[]): void {
  const each = (f: (q: Bead, x: number, y: number) => void): void => { for (const q of l) { const [x, y] = q.at(q.u).map(Math.round); f(q, x, y); } flush(g); }, disc = (c: string, x: number, y: number, r: number): void => { rect(c, x - r, y - r + 1, 2 * r, 2 * r - 2); rect(c, x - r + 1, y - r, 2 * r - 2, 2 * r); };
  each((q) => { for (const [b, s] of q.lead ? [[0.36, 2], [0.24, 3], [0.12, 4]] : [[0.12, 2]]) if (q.u >= b) { const [x, y] = q.at(q.u - b); rect(q.c, Math.round(x - s / 2), Math.round(y - s / 2), s, s); } });
  each((q, x, y) => { if (q.lead && q.ring) disc(STAR, x, y, 5); }); each((q, x, y) => { if (q.lead) disc(INK, x, y, 4); else rect(INK, x - 2, y - 2, 5, 5); }); each((q, x, y) => { if (q.lead) disc(q.c, x, y, 3); else rect(q.c, x - 1, y - 1, 3, 3); }); each((q, x, y) => { if (q.lead) rect(STAR, x - 2, y - 2, 2, 1); });
}
