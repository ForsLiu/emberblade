// 淬毒, 五毒 and 引爆 seen (BACKLOG 288, docs/ART.md 刺客的技能特效: 毒层, 五瓣小花, 引爆; 药瓶（M10）): the poison climbing whoever has layers on, the flower over their head, a snap of the fingers and half a beat
// later all of it out of them at once; his fog's green, a drop under each 飞刀 left in; the five vials on the HUD.
import { flyLift } from '../logic/fx';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { layersOn, snapped, snapReach, SORTS, sortsOn, venomHud, type Sort } from '../logic/venom';
import type { Mon } from '../logic/types';
import { flush, rect } from './batch';
import { bossOf } from '../logic/rooms';
import { frame, g, px, setTint } from './gfx';
import { washed } from './whiteHit';
import { AIL_COL } from './numLook';
import { knows } from '../logic/absorb';
import { flavored, lingers } from '../logic/venomGear';
import { fiveRing } from './venomGear';
import { cx, S } from './screen';

const INK = '#141a2e', DARK = '#6f9430', LEAF = '#8fbf4a', PALE = '#e2f7a4';
/** Stable 0–1 noise. */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** 流血's own red is lost on the dark: a step brighter, as its numbers are. */
export const SORT_COL: Record<Sort, string> = { poison: AIL_COL.poison, blind: AIL_COL.blind, burn: AIL_COL.burn, numb: AIL_COL.numb, bleed: '#d8323e' };

/** How far up `n` layers climb, as a share of the body: quick at first, all but the head from thirty or so on. */
export const climb = (n: number): number => (n <= 0 ? 0 : 0.14 + 0.72 * (1 - Math.exp(-n / 12)));
/** The poison on the body, from the feet up: `paint` (the body) once more in 毒黄绿, half seen through, up to a ragged line; beads along that line, a drop running back down now and then. A boss's weak spot stays clear of it. */
export function drawCoat(e: Mon, sx: number, sy: number, paint: () => void): void {
  const n = layersOn(e); if (!n || e.dead) return; const h = e.state === 'down' ? 12 : e.h, top = h * Math.min(0.92, climb(n) + (lingers() ? 0.1 : 0) /* 蛇医 3 件: a step higher (BACKLOG 301) */), t = game.atime, wide = e.w + 60, spot = e.kind === 'boss' ? bossOf(e).weak : null, line = (i: number): number => top + Math.sin(i * 1.7 + t * 2.2) * 2 + (hash(i, 5) - 0.5) * Math.min(7, top * 0.3);
  g.save(); const edge = new Path2D(); for (let i = 0; i * 3 < wide; i++) edge.rect(sx - wide / 2 + i * 3, sy - line(i), 3, line(i) + 8); g.clip(edge); // (one path: a room full of them in 毒巢, the canvas budget, BACKLOG 298)
  if (spot) { const x = sx + e.face * spot[0], y = sy - spot[1]; g.beginPath(); g.rect(sx - wide, sy - 200, 2 * wide, 240); g.rect(x - 9, y - 10, 18, 20); g.clip('evenodd'); }
  washed(0.5, () => { setTint(AIL_COL.poison); try { paint(); } finally { setTint(null); } }); g.restore();
  const beads = Math.max(2, Math.round(e.w / 9)); for (let k = 0; k < beads; k++) { const u = (k + 0.5) / beads - 0.5, x = Math.round(sx + u * e.w * 0.7), y = Math.round(sy - top + Math.sin(k * 2.1 + t * 2) * 1.5), p = (t * 0.6 + hash(k, 9)) % 1; rect(PALE, x, y, 2, 1); if (k % 2 === 0) { rect(DARK, x, Math.round(y + 2 + top * p * 0.7), 1, 3); rect(PALE, x, Math.round(y + 4 + top * p * 0.7), 1, 1); } }
  flush(g);
}

/** The petals of the 11 × 11 flower, from the top round: each a round one 3 px across ([left, top] of its box) and its stalk to the middle. */
const PETALS: readonly (readonly [number, number, number, number, number, number])[] = [[4, 0, 5, 3, 1, 1], [8, 3, 7, 4, 1, 1], [7, 8, 6, 6, 1, 2], [1, 8, 4, 6, 1, 2], [0, 3, 3, 4, 1, 1]];
/** A round petal at (`x`, `y`), `d` px larger all round. */
const petal = (c: string, x: number, y: number, d: number): void => { rect(c, x - d, y - d + 1, 3 + 2 * d, 1 + 2 * d); rect(c, x - d + 1, y - d, 1 + 2 * d, 3 + 2 * d); };
/** Its stalk and two leaves: all there is of it while 余毒 lasts (BACKLOG 308). */
export function stem(x: number, y: number): void {
  rect(INK, x + 5, y + 7, 2, 7); rect(DARK, x + 5, y + 8, 1, 6);
  rect(INK, x + 1, y + 10, 4, 4); rect(INK, x + 6, y + 9, 5, 4); rect(LEAF, x + 2, y + 11, 3, 1); rect(DARK, x + 3, y + 12, 2, 1); rect(LEAF, x + 7, y + 10, 3, 1); rect(DARK, x + 6, y + 11, 3, 1); // its stalk, down to whose it is, a leaf either side: without them it was a few coloured squares (BACKLOG 308)
}
/** The flower at (`x`, `y`): a petal for each sort in its own colour, a speck where there is none; with all five it turns, a petal at a time. Its outline goes round the petals that are there: a dark box about all of it was a dark box (BACKLOG 305b). */
export function flower(on: readonly Sort[], x: number, y: number): void {
  const all = on.length >= SORTS.length, turn = all ? Math.floor(game.atime * 7) % 5 : 0, at = SORTS.map((s, i) => ({ s, p: PETALS[(i + turn) % 5], lit: on.includes(s) }));
  stem(x, y);
  for (const { p: [u, v, a, b, w, h], lit } of at) if (lit) { petal(INK, x + u, y + v, 1); rect(INK, x + a - 1, y + b - 1, w + 2, h + 2); } rect(INK, x + 3, y + 3, 5, 4); /* (nothing dark for what is not there: with one or two of them on it was a lamp post) */
  for (const { s, p: [u, v, a, b, w, h], lit } of at) if (lit) { petal(SORT_COL[s], x + u, y + v, 0); rect(SORT_COL[s], x + u, y + v, 3, 3); rect(SORT_COL[s], x + a, y + b, w, h); } else rect('#5a6488', x + u + 1, y + v + 1, 1, 1);
  rect(all ? '#fff6d8' : on.length ? '#efe3c8' : '#5a6488', x + 4, y + 4, 3, 2);
}
/** Of the many that are ill the nearest `FLOWERS` that a 引爆 would reach have the flower; the rest a row of specks (BACKLOG 295). */
const FLOWERS = 5, near = { n: -1, on: new Set<Mon>() };
export function blooms(e: Mon): boolean {
  const h = W.hero; if (!h || e.kind === 'boss') return true;
  if (near.n !== frame.n) { near.n = frame.n; const ill = W.ents.filter((m) => !m.dead && m.kind !== 'boss' && (sortsOn(m).length || m.taint)); near.on = new Set(ill.length <= FLOWERS ? ill : (snapReach(h, true).some((m) => ill.includes(m)) ? snapReach(h, true) : ill).filter((m) => m.kind !== 'boss').sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x)).slice(0, FLOWERS)); }
  return near.on.has(e);
}
/** That row, 11 px wide, at (`x`, `y`). */
export function specks(on: readonly Sort[], x: number, y: number): void { const at = SORTS.filter((s) => on.includes(s)), u0 = x + 6 - at.length * 2; for (const o of [1, 0]) at.forEach((s, i) => rect(o ? INK : SORT_COL[s], u0 + i * 4 - o, y + 9 - o, 3 + 2 * o, 2 + 2 * o)); } // (each its own dark edge, only those it has: on a bar of ink they were a black stripe, BACKLOG 305d)

/** How long the burst is seen, s. */
const BURST = 0.45;
/** So many struck at once share the splinters of so many: a dozen piles of them hid whom they came out of (BACKLOG 305b). */
const PILES = 3;
/** Over everybody: the ripple at his fingers; half a beat of what each has on drawn in to its middle; then it is thrown out in splinters of those colours. */
export function drawSnap(cam: number): void {
  const L = snapped(); if (!L) return; const t = game.atime - L.at; if (t < 0) return;
  if (t < 0.18) { const u = t / 0.18, x = L.x - cam, big = L.more > 1 ? 2.4 : 1; g.globalAlpha = 1 - u; g.strokeStyle = PALE; g.lineWidth = 1.5; for (const r of [(3 + 9 * u) * big, (1 + 4 * u) * big]) { g.beginPath(); g.arc(x, L.y, r, 0, Math.PI * 2); g.stroke(); } px(x - 1, L.y - 1, 3, 3, '#fff6d8'); g.globalAlpha = 1; }
  const v = L.done === null ? -1 : (game.atime - L.done) / BURST; if (v > 1) return;
  const hx = L.x /* where he snapped: nothing changes places while it is seen */, all = [...(L.done === null ? L.on : L.hits)].sort((p, q) => Math.abs(p.x - hx) - Math.abs(q.x - hx)), few = Math.min(1, PILES / Math.max(1, all.length)); for (const [i, q] of all.entries()) {
    const there = !q.m.dead && !q.m.remove, x = (there ? q.m.x : q.x) - cam, foot = there ? q.m.y - q.m.z - flyLift(q.m) : q.y - q.z, y = foot - q.h * 0.55, sorts = q.sorts, col = (k: number): string => SORT_COL[sorts[k % sorts.length]], tide = L.more > 1, n = Math.max(4, Math.min(Math.round((8 + sorts.length * (tide ? 7 : 6)) * few), Math.round((tide ? 90 : 48) / all.length))) /* (all of them together no more than one and a half would throw: four piles were confetti over everybody, BACKLOG 308) */, far = (20 + q.w * 0.5 + sorts.length * 7) * (tide ? 1.45 : 1);
    if (v < 0) { const u = clamp(t / L.beat, 0, 1); for (let k = 0; k < n; k++) { const a = hash(k, i + 3) * Math.PI * 2, r = far * (1 - u * u) * (0.6 + 0.4 * hash(k, 7)); rect(INK, Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r * 0.9) - 1, 5, 5); rect(col(k), Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.9), 3, 3); } flush(g); continue; }
    const out = 1 - (1 - v) ** 3; if (v < 0.25) { const k = 1 - v / 0.25, r = (6 + sorts.length * 3 + q.w * 0.35) * k * (0.5 + 0.5 * few); g.globalAlpha = k; for (const [d, c] of [[2, col(0)], [0, '#fff6d8']] as const) { px(x - r - d, y - 2 - d / 2, 2 * r + 2 * d, 4 + d, c); px(x - 2 - d / 2, y - r - d, 4 + d, 2 * r + 2 * d, c); } }
    if (tide && i < PILES && v < 0.7) { const u = v / 0.7, r = far * (0.3 + 1.1 * (1 - (1 - u) ** 2)); for (const [w, c, d] of [[5, INK, 0], [3, PALE, 0], [1.5, '#b6e04a', -5]] as const) { g.globalAlpha = (1 - u) * 0.95; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(1, r + d), Math.max(1, (r + d) * 0.8), 0, 0, Math.PI * 2); g.stroke(); } } // 瘟疫之潮's: the green of its crest goes out round them (BACKLOG 298)
    g.globalAlpha = clamp((1 - v) * 1.8, 0, 1); if (flavored() && i < PILES) fiveRing(x, y, v, far * 0.8); // 五味 2 件 (BACKLOG 301): filled with the splinters below
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + hash(k, i + 11) * 0.5, r = far * (0.35 + out * (0.9 + 0.9 * hash(k, 13))), X = Math.round(x + Math.cos(a) * r), Y = Math.round(y + Math.sin(a) * r * 0.8 + 26 * v * v), s = (v < 0.4 && all.length < 3 ? 4 : 3) + (tide ? 1 : 0); rect(INK, X - 1, Y - 1, s + 2, s + 2); rect(col(k), X, Y, s, s); if (k % 2 === 0) rect(col(k), Math.round(x + Math.cos(a) * (r - 6)), Math.round(y + Math.sin(a) * (r - 6) * 0.8 + 26 * v * v), 3, 2); }
    flush(g); g.globalAlpha = 1;
  }
}

/** What tints his smoke: dark to light, as render/knives.ts drawSmoke has its greys. */
export const FOG = ['#4a5a34', '#6b8040', '#8aa352', '#b0cc6a'] as const;
/** The drop under a 飞刀 that seeps, in the 飞刀's own frame. */
export function seepDrop(i: number): void { const p = (game.atime * 0.9 + hash(i, 17)) % 1; px(-1, 1 + Math.round(p * 9), 2, p > 0.8 ? 1 : 2, AIL_COL.poison); px(-1, 0, 2, 1, DARK); }

/** Which skill puts each on; one he has none for yet has an empty vial, no colour at its foot. */
const BY: Partial<Record<Sort, string>> = { blind: 'sand', burn: 'acid', numb: 'numbDart', bleed: 'rend' };
const mayHave = (s: Sort): boolean => { const k = BY[s]; return !k || (!!W.D.skills[k] && knows(k)); };
/** The five vials on the HUD, the first's left edge at (`x`, `y`), logical px: full where the nearest one has that 异常 on; a line under them once there are enough for a 重击, all five rocking together. */
export function drawVialsHud(x: number, y: number): { lit: number; line: boolean; end: number } | null {
  const q = venomHud(); if (!q) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(u * S, v * S, w * S, h * S); }, all = q.sorts.length >= SORTS.length, line = q.sorts.length >= W.D.skills.detonate.snap!.heavyAt;
  SORTS.forEach((s, i) => {
    const u = x + i * 5.2 + (all ? Math.sin(game.atime * 14 + 0.4 * i) * 0.6 : 0), on = q.sorts.includes(s);
    r(u - 0.5, y + 1.3, 5, 7.2, INK); r(u + 0.7, y - 0.4, 2.6, 2.2, INK); r(u + 1.1, y, 1.8, 1.2, '#b08d57'); r(u, y + 1.8, 4, 6.2, '#4a5274'); r(u + 0.5, y + 2.3, 3, 5.2, on ? SORT_COL[s] : '#1c2238'); if (on) r(u + 0.8, y + 2.7, 0.7, 2.2, '#fff6d8'); else if (mayHave(s)) r(u + 0.5, y + 6.9, 3, 0.6, SORT_COL[s]);
  });
  if (line) r(x, y + 9.4, 5 * 5.2 - 1.2, 1, '#fff6d8'); return { lit: q.sorts.length, line, end: x + 5 * 5.2 };
}
