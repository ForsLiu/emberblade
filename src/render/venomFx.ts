// 淬毒, 五毒 and 引爆 seen (BACKLOG 288, docs/ART.md 刺客的技能特效: 毒层, 五瓣小花, 引爆; 药瓶（M10）): the poison climbing whoever has layers on, the flower over their head, a snap of the fingers and half a beat
// later all of it out of them at once; his fog's green, a drop under each 飞刀 left in; the five vials on the HUD.
import { flyLift } from '../logic/fx';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { layersOn, snapped, SORTS, sortsOn, venomHud, type Sort } from '../logic/venom';
import type { Mon } from '../logic/types';
import { flush, rect } from './batch';
import { g, px } from './gfx';
import { AIL_COL } from './numLook';
import { cx, S } from './screen';

const INK = '#141a2e', DARK = '#6f9430', PALE = '#e2f7a4';
/** Stable 0–1 noise. */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** 流血's own red is lost on the dark: a step brighter, as its numbers are. */
const COL: Record<Sort, string> = { poison: AIL_COL.poison, blind: AIL_COL.blind, burn: AIL_COL.burn, numb: AIL_COL.numb, bleed: '#d8323e' };

/** How far up `n` layers climb, as a share of the body: quick at first, all but the head from thirty or so on. */
export const climb = (n: number): number => (n <= 0 ? 0 : 0.14 + 0.72 * (1 - Math.exp(-n / 12)));
/** The poison on the body, from the feet up: veins of it, each its own height, a drop running back down now and then. */
export function drawCoat(e: Mon, sx: number, sy: number): void {
  const n = layersOn(e); if (!n || e.dead) return; const low = e.state === 'down', h = low ? 12 : e.h, top = h * climb(n), w = e.w * 0.86, cols = Math.max(3, Math.round(w / 5)), t = game.atime;
  for (let i = 0; i < cols; i++) {
    const x = sx - w / 2 + ((i + 0.5) / cols) * w + (hash(i, 3) - 0.5) * 2, up = top * (0.6 + 0.4 * hash(i, 5)) + Math.sin(t * 2.4 + i * 1.9) * 1.2;
    for (let v = 0; v < up; v += 3) { const u = v / up, wide = u > 0.8 ? 1 : u > 0.4 ? 2 : 3, X = Math.round(x + Math.sin(v * 0.45 + i * 2) * 1.6), Y = Math.round(sy - v) - 3; rect(INK, X - 1, Y, wide + 2, 3); rect(u > 0.7 ? AIL_COL.poison : DARK, X, Y, wide, 3); if ((v / 3 + i) % 3 < 1) rect(AIL_COL.poison, X, Y + 1, 1, 2); }
    rect(PALE, Math.round(x + Math.sin(up * 0.45 + i * 2) * 1.6), Math.round(sy - up) - 2, 1, 1);
    const p = (t * 0.7 + hash(i, 9)) % 1; if (i % 2 === 0) rect(AIL_COL.poison, Math.round(x) + 2, Math.round(sy - up * (1 - p)), 1, 2);
  }
  flush(g);
}

/** The petals of the 9 × 9 flower, from the top round: where each lies. Two px in and out, a gap between any two. */
const PETALS: readonly (readonly [number, number, number, number][])[] = [[[3, 0, 3, 2], [4, 2, 1, 1]], [[7, 2, 2, 3], [6, 3, 1, 1]], [[6, 7, 2, 2], [5, 6, 2, 1]], [[1, 7, 2, 2], [2, 6, 2, 1]], [[0, 2, 2, 3], [2, 3, 1, 1]]];
/** The flower at (`x`, `y`): a petal for each sort in its own colour, dark where there is none; with all five it turns, a petal at a time. */
export function flower(on: readonly Sort[], x: number, y: number): void {
  const all = on.length >= SORTS.length, turn = all ? Math.floor(game.atime * 7) % 5 : 0; rect(INK, x, y - 1, 9, 11); rect(INK, x - 1, y, 11, 9);
  SORTS.forEach((s, i) => { const lit = on.includes(s); for (const [u, v, w, h] of PETALS[(i + turn) % 5]) rect(lit ? COL[s] : '#39405c', x + u, y + v, w, h); });
  rect(all ? '#fff6d8' : on.length ? '#efe3c8' : '#39405c', x + 4, y + 4, 1, 1); if (all) { rect('#fff6d8', x + 3, y + 4, 3, 1); rect('#fff6d8', x + 4, y + 3, 1, 3); }
}
/** Over the head of whoever has any of the five on; false: none, nothing drawn. How wide it is, for what stands beside it. */
export function drawFlower(e: Mon, x: number, y: number): boolean { const l = sortsOn(e); if (!l.length) return false; flower(l, x, y); return true; }

/** From the snap to the burst, half a beat; then how long the burst is seen, s. */
const BEAT = 0.09, BURST = 0.42;
/** Over everybody: the ripple at his fingers; out of each struck, what it had on drawn in, then thrown out in splinters of those colours. */
export function drawSnap(cam: number): void {
  const L = snapped(); if (!L) return; const t = game.atime - L.at; if (t < 0 || t > BEAT + BURST) return;
  if (t < 0.18) { const u = t / 0.18, x = L.x - cam; g.globalAlpha = 1 - u; g.strokeStyle = PALE; g.lineWidth = 1.5; for (const r of [3 + 9 * u, 1 + 4 * u]) { g.beginPath(); g.arc(x, L.y, r, 0, Math.PI * 2); g.stroke(); } px(x - 1, L.y - 1, 3, 3, '#fff6d8'); g.globalAlpha = 1; }
  for (const [i, q] of L.hits.entries()) {
    const there = !q.m.dead && !q.m.remove, x = (there ? q.m.x : q.x) - cam, foot = there ? q.m.y - q.m.z - flyLift(q.m) : q.y - q.z, y = foot - q.h * 0.55, n = 10 + q.sorts.length * 5, far = 16 + q.w * 0.45 + q.sorts.length * 5;
    if (t < BEAT) { const u = t / BEAT; for (let k = 0; k < n; k++) { const a = hash(k, i + 3) * Math.PI * 2, r = far * (1 - u * u) * (0.6 + 0.4 * hash(k, 7)); rect(COL[q.sorts[k % q.sorts.length]], Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.9), 2, 2); } flush(g); continue; }
    const u = (t - BEAT) / BURST, out = 1 - (1 - u) ** 3, a0 = clamp((1 - u) * 1.8, 0, 1); if (u < 0.22) { const k = 1 - u / 0.22, r = (6 + q.w * 0.3) * k; g.globalAlpha = k; for (const [d, c] of [[2, COL[q.sorts[0]]], [0, '#fff6d8']] as const) { px(x - r - d, y - 2 - d / 2, 2 * r + 2 * d, 4 + d, c); px(x - 2 - d / 2, y - r - d, 4 + d, 2 * r + 2 * d, c); } }
    g.globalAlpha = a0;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + hash(k, i + 11) * 0.5, r = far * (0.35 + out * (0.9 + 0.9 * hash(k, 13))), c = COL[q.sorts[k % q.sorts.length]], X = Math.round(x + Math.cos(a) * r), Y = Math.round(y + Math.sin(a) * r * 0.8 + 26 * u * u), s = u < 0.5 ? 3 : 2; rect(INK, X - 1, Y - 1, s + 2, s + 2); rect(c, X, Y, s, s); if (k % 3 === 0) rect(c, Math.round(x + Math.cos(a) * (r - 5)), Math.round(y + Math.sin(a) * (r - 5) * 0.8 + 26 * u * u), 2, 1); }
    flush(g); g.globalAlpha = 1;
  }
}

/** What tints his smoke: dark to light, as render/knives.ts drawSmoke has its greys. */
export const FOG = ['#4a5a34', '#6b8040', '#8aa352', '#b0cc6a'] as const;
/** The drop under a 飞刀 that seeps, in the 飞刀's own frame. */
export function seepDrop(i: number): void { const p = (game.atime * 0.9 + hash(i, 17)) % 1; px(-1, 1 + Math.round(p * 9), 2, p > 0.8 ? 1 : 2, AIL_COL.poison); px(-1, 0, 2, 1, DARK); }

/** The five vials on the HUD, the first's left edge at (`x`, `y`), logical px: full where the nearest one has that 异常 on; a line under them once there are enough for a 重击, all five rocking together. */
export function drawVialsHud(x: number, y: number): { lit: number; line: boolean; end: number } | null {
  const q = venomHud(); if (!q) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(u * S, v * S, w * S, h * S); }, all = q.sorts.length >= SORTS.length, line = q.sorts.length >= W.D.skills.detonate.snap!.heavyAt;
  SORTS.forEach((s, i) => {
    const u = x + i * 5.2 + (all ? Math.sin(game.atime * 14 + 0.4 * i) * 0.6 : 0), on = q.sorts.includes(s);
    r(u - 0.5, y + 1.3, 5, 7.2, INK); r(u + 0.7, y - 0.4, 2.6, 2.2, INK); r(u + 1.1, y, 1.8, 1.2, '#b08d57'); r(u, y + 1.8, 4, 6.2, '#4a5274'); r(u + 0.5, y + 2.3, 3, 5.2, on ? COL[s] : '#1c2238'); if (on) r(u + 0.8, y + 2.7, 0.7, 2.2, '#fff6d8'); else r(u + 0.5, y + 6.9, 3, 0.6, COL[s]);
  });
  if (line) r(x, y + 9.4, 5 * 5.2 - 1.2, 1, '#fff6d8'); return { lit: q.sorts.length, line, end: x + 5 * 5.2 };
}
