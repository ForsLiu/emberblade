// 酸液瓶, 麻痹针 and 撕裂 seen (BACKLOG 295, docs/ART.md 刺客的技能特效): the flask turning over in the air, the pool of 灯火橙 gone greenish, bubbles in it; a violet thread as thin as a hair right through the row;
// the wound torn left and right by turns, each cut longer than the last, the drops off it in the colours of all it has on. The rules: logic/venomArts.ts.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { acidPools, flasks, JERK, rendNow, twitches } from '../logic/venomArts';
import type { Mon } from '../logic/types';
import { flush, rect } from './batch';
import { ell, g, px } from './gfx';
import { AIL_COL } from './numLook';
import { SORT_COL } from './venomFx';

const INK = '#141a2e', STAR = '#fff6d8';
/** 灯火橙 gone greenish, dark to light. */
const ACID = ['#3a3d16', '#8a7a1e', '#b98f28', '#e6de62'] as const;
/** Stable 0–1 noise. */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** What of his lies on the floor pales while a boss winds up: the edge of its warning runs over it (playtest 305b). */
export const hush = (): number => (W.ents.some((e) => e.kind === 'boss' && !e.dead && e.state === 'wind') ? 0.55 : 1);
/** On the floor: each pool as wide as it burns, out at once, drying from the edge in at the last; bubbles that rise, swell and burst. */
export function drawAcid(cam: number): void {
  for (const p of acidPools()) {
    const x = p.x - cam; if (x < -p.r || x > 480 + p.r) continue; const grow = 1 - (1 - clamp(p.t / 0.16, 0, 1)) ** 2, left = p.K.time - p.t, k = grow * (0.55 + 0.45 * clamp(left / 0.7, 0, 1)), rx = p.r * k, ry = p.ry * k;
    g.globalAlpha = 0.6 * hush() * clamp(left / 0.4, 0, 1); ell(x, p.y, rx, ry, ACID[0]); ell(x, p.y, rx - 2, ry - 1.5, ACID[1]); ell(x - rx * 0.12, p.y - ry * 0.1, rx * 0.72, ry * 0.66, ACID[2]);
    for (let i = 0; i < 6; i++) { const a = hash(i, 3) * Math.PI * 2, d = 0.86 + 0.1 * hash(i, 5); rect(ACID[1], Math.round(x + Math.cos(a) * rx * d) - 3, Math.round(p.y + Math.sin(a) * ry * d) - 1, 7, 2); } // (its edge is not an ellipse's)
    for (let i = 0; i < 9; i++) { const u = (game.atime * 1.5 + hash(i, 7)) % 1, turn = Math.floor(game.atime * 1.5 + hash(i, 7)), a = hash(i + turn * 11, 9) * Math.PI * 2, d = 0.8 * Math.sqrt(hash(i + turn * 7, 13)), X = Math.round(x + Math.cos(a) * rx * d), Y = Math.round(p.y + Math.sin(a) * ry * d);
      if (u < 0.7) { const s = 1 + Math.round(u * 4); rect(ACID[0], X - s - 1, Y - s, 2 * s + 1, s + 1); rect(ACID[3], X - s, Y - s, 2 * s - 1, s); } else { const o = Math.round((u - 0.7) * 16); rect(ACID[3], X - 2 - o, Y - 3 - o, 2, 1); rect(ACID[3], X + 1 + o, Y - 3 - o, 2, 1); } }
    flush(g); g.globalAlpha = 1;
  }
}
/** A flask, `a` turned, at (`x`, `y`): green glass, the cork gone, what is in it the pool's colour. */
function flask(x: number, y: number, a: number): void {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); px(-4, -4, 8, 9, INK); px(-2, -8, 4, 5, INK); px(-3, -3, 6, 7, '#7fa05a'); px(-3, -1, 6, 5, ACID[2]); px(-2, 0, 2, 3, ACID[3]); px(-1, -7, 2, 4, '#a9c98a'); px(2, -2, 1, 3, STAR); g.restore();
}
/** How long the thread of a 麻痹针 is seen, s; how soon it is all the way out. */
const THREAD = 0.2, OUT = 0.05;
/** How long a cut is seen, s. */
const CUT = 0.2;
/** So many of those one cut of 撕裂 strikes have the whole wound drawn (BACKLOG 305b). */
const WOUNDS = 3;
/** Over everybody. */
export function drawVenomArts(cam: number): void {
  for (const f of flasks()) { const u = clamp(f.t / f.K.fly, 0, 1), at = (v: number): [number, number] => [f.x0 + (f.x - f.x0) * v - cam, f.y0 + (f.y - f.y0) * v - 24 * (1 - v) - 72 * v * (1 - v)]; for (const [d, w] of [[0.16, 2], [0.09, 3]] as const) if (u > d) { const [x, y] = at(u - d); px(x - 1, y - 1, w, w, ACID[3]); } const [x, y] = at(u); flask(x, y, f.face * u * 9); }
  const h = W.hero; if (!h || h.state !== 'move' || !h.move) return;
  if (h.mkey === 'numbDart' && h.move.hits) {
    const H = h.move.hits[0], t = h.mt - H.t, x0 = h.x + h.face * 9, y = Math.round(h.y - h.z - 30), pipe = clamp((h.mt - 0.03) / 0.05, 0, 1) * clamp((0.24 - h.mt) / 0.05, 0, 1), bar = (from: number, to: number, dy: number, w: number, c: string): void => { if (to > from) px((h.face > 0 ? h.x + from : h.x - to) - cam, y + dy, to - from, w, c); };
    if (pipe > 0) { bar(7, 8 + 15 * pipe, -1, 4, INK); bar(8, 7 + 15 * pipe, 0, 2, '#b08d57'); bar(8, 7 + 15 * pipe, 0, 1, '#e0c48a'); }
    if (t >= 0 && t < THREAD) { const head = 14 + (H.box[1] - 14) * clamp(t / OUT, 0, 1), tail = 14 + (H.box[1] - 14) * clamp((t - OUT) / (THREAD - OUT), 0, 1); bar(tail, head, 0, 3, INK); bar(tail, head, 1, 1, AIL_COL.numb); bar(Math.max(tail, head - 10), head, 1, 1, STAR); if (t < 0.08) for (let i = 0; i < 4; i++) px(x0 + h.face * (14 + i * 4 + t * 120) - cam, y + (i % 2 ? 3 : -2) + (i % 2 ? 1 : -1) * t * 40, 2, 1, STAR); }
  }
  const R = rendNow(h); if (!R) return;
  for (const c of R.cuts) {
    const u = (game.atime - c.at) / CUT; if (u < 0 || u >= 1) continue; const way = (c.n % 2 ? -1 : 1) * h.face, n = 11 + Math.min(8, c.n) * 2, z = [0.52, 0.42, 0.6, 0.36][c.n % 4], a = 1 - u * u;
    const full = new Set([...c.on].sort((a, b) => Math.abs(a.m.x - h.x) - Math.abs(b.m.x - h.x)).slice(0, WOUNDS).map((q) => q.m)); // the nearest; the others only bleed
    for (const [m, sorts] of c.on.length ? c.on.map((q) => [q.m, q.sorts] as const) : [[null, []] as const]) {
      const x = (m ? m.x - h.face * m.w * 0.15 : h.x + h.face * 26) - cam, y = m ? m.y - m.z - Math.min(m.h * z, 48) : h.y - h.z - 44 * z; g.globalAlpha = a;
      if (!m || full.has(m)) for (let i = -n; i < n; i += 2) { const v = i / n, thick = Math.max(1, Math.round((m ? 5 : 3) * (1 - v * v) * (1 - u * 0.6))), X = Math.round(x + way * (i + 8 * u)), up = c.n % 2 ? -1 : 1, Y = Math.round(y - (5 * (1 - v * v) + v * 4) * up); rect(INK, X - 1, Y - (thick >> 1) - 1, 3, thick + 2); rect(m ? '#d8323e' : '#8a93a6', X, Y - (thick >> 1), 2, thick); if (thick > 2) rect(STAR, X, Y, 2, 1); } // a flat bow, thick in the middle, by turns up and down
      for (let k = 0; k < Math.max(m && !full.has(m) ? 4 : 0, sorts.length * 3); k++) { const q = hash(k, c.n + 3), X = Math.round(x + way * (n * (0.3 + q * 0.8) + 34 * u * (0.5 + q))), Y = Math.round(y + (hash(k, 7) - 0.6) * 18 + 24 * u * u - 6 * u); rect(INK, X - 1, Y - 1, 4, 4); rect(k % 2 || !sorts.length ? '#d8323e' : SORT_COL[sorts[k % sorts.length]], X, Y, 2, 2); }
      flush(g); g.globalAlpha = 1;
    }
  }
}
/** 麻痹: as it twitches two grains of 药紫 jump off it, a crooked line like a small bolt across its chest, wider than it is, white at the core: plain in a pack too (BACKLOG 305b). */
export function drawTwitch(e: Mon, sx: number, sy: number): void {
  if (!twitches(e)) return; const u = (game.atime - e.fx!.numb!.last!) / JERK; for (const s of [-1, 1]) { const x = Math.round(sx + s * (e.w * 0.4 + 12 * u)), y = Math.round(sy - e.h * 0.75 - 52 * u * (1 - u)); rect(INK, x - 3, y - 3, 6, 6); rect(AIL_COL.numb, x - 2, y - 2, 4, 4); rect(STAR, x - 2, y - 2, 2, 1); }
  const n = Math.round(e.w * 0.5 + 2); for (const [c, w] of [[INK, 5], [AIL_COL.numb, 3], [STAR, 1]] as const) for (let i = -n; i <= n; i++) { const v = (i + 60) % 10; rect(c, Math.round(sx + i) - (w >> 1), Math.round(sy - e.h * 0.55 + (v < 5 ? v : 10 - v) - 2) - (w >> 1), 1 + (w >> 1), w); } flush(g); // (a fill a colour: a room of them twitch at once) // (dots before: a violet rash, BACKLOG 305d)
}
