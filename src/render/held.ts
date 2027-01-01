// What a 骑士's 重锤, 横扫 and 审判之锤 look like (BACKLOG 318, docs/ART.md 骑士的技能特效（M11）; the rules: logic/maul.ts, logic/held.ts): the floor split open with a line of gold cooling in it; three wide
// arcs, each higher than the one before; a hammer of light growing over somebody's head, first the head of it, then the haft, a spot the colour of dawn under it (no red: that is the enemy's).
import { fallsNow, hammerAt, heldNow } from '../logic/held';
import { skillSpec } from '../logic/branch';
import { rangeK } from '../logic/pace';
import { setFxOf } from '../logic/setMoves';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { lerp } from '../logic/blade';
import type { CrackFx, Hero } from '../logic/types';
import { g, px } from './gfx';
import { sideSword } from './shieldKit';
import { epicSword } from './epicShields';

const DAWN = '#f2b48a', STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#c98a4a', DARK = '#1c1620', SLAB = '#4c4452', SLAB_LT = '#6f6675', GRASS = '#7d8a5a';
/** The way the crack goes: px off the row at each 13 px of it. */
const ZIG = [0, 3, -2, 2, -3, 1, 4, -1, 2, -3, 2, -2, 3, 0] as const;
/** s it takes to run its length; the gold in it is gone after that share of its time. */
const RUN = 0.14, COOL = 0.55;
/** 重锤's crack (on the floor). */
export function drawSplit(p: CrackFx, cam: number): void {
  const age = p.max - p.life, len = p.len! * clamp(age / RUN, 0, 1), f = p.face, x0 = p.x - cam, y = Math.round(p.y), a = clamp(p.life / (p.max * 0.35), 0, 1), heat = clamp(1 - age / (p.max * COOL), 0, 1), step = 13;
  g.globalAlpha = a;
  for (let d = 0, i = 0; d < len; d += step, i++) {
    const a0 = ZIG[i % ZIG.length], a1 = ZIG[(i + 1) % ZIG.length], n = Math.min(step, len - d), wide = Math.max(2, Math.round(7 * (1 - (d / p.len!) * 0.6)));
    for (let q = 0; q < n; q++) { const x = Math.round(x0 + f * (d + q)), v = y + Math.round(a0 + ((a1 - a0) * q) / step), up = Math.round(wide / 2); px(x, v - up, 1, wide, DARK); if (heat > 0 && q % 6 !== 5) px(x, v, 1, heat > 0.6 && wide > 4 ? 2 : 1, heat > 0.5 ? STAR : GOLD); }
    const sx = Math.round(x0 + f * (d + 5)), s = i % 2 ? 1 : -1, v = y + a0 + s * (Math.round(wide / 2) + 3), up = Math.round(5 * (1 - (d / p.len!) * 0.5)); // the slabs on either side stand up
    px(sx - 5, v - up, 9, up + 1, SLAB); px(sx - 5, v - up, 9, 1, SLAB_LT);
  }
  g.globalAlpha = 1;
}

/** 审判之锤: on the floor, where it will come down. */
function spot(x: number, y: number, r: number, k: number, full: boolean): void {
  const ry = r * 0.35; g.globalAlpha = 0.16 + 0.16 * k; g.fillStyle = DAWN; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 0.75; g.strokeStyle = full ? STAR : DAWN; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1;
}
export function drawHeldFloor(cam: number): void {
  const q = heldNow(), K = q && skillSpec(q.k)?.hammer; if (q && K) spot(Math.round(q.x - cam), Math.round(q.y), hammerAt(K, q.p).r * rangeK(q.k), q.p, q.heavy);
  for (const o of fallsNow()) { const H = skillSpec(o.k)?.hammer; if (H) spot(Math.round(o.x - cam), Math.round(o.y), hammerAt(H, o.p).r * o.big, 1, o.heavy); }
  sweepArcs(cam, false);
}
/** One of them, its head's foot at (`x`, `y`), `p` of its size. */
function hammer(x: number, y: number, p: number, full: boolean): void {
  x = Math.round(x); y = Math.round(y); const w = Math.round(9 + 11 * p), h = Math.round(9 + 9 * p), haft = Math.round(26 * clamp((p - 0.15) / 0.6, 0, 1)), flick = Math.floor(game.atime * 12) % 2;
  const a = g.globalAlpha; g.globalAlpha = a * 0.28; px(x - w - 3, y - h - 2, w * 2 + 6, h + 4, full ? GOLD : DAWN); g.globalAlpha = a;
  if (haft) { px(x - 2, y - h - haft, 4, haft, GOLD_DK); px(x - 1, y - h - haft, 2, haft, STAR); px(x - 3, y - h - haft, 6, 2, GOLD); }
  const e = Math.max(4, Math.round(w * 0.45)); px(x - w + e, y - h + 2, (w - e) * 2, h - 4, GOLD_DK); px(x - w + e, y - h + 3, (w - e) * 2, h - 6, GOLD); // a narrow waist,
  for (const s of [x - w, x + w - e]) { px(s, y - h, e, h, GOLD); px(s + 1, y - h + 1, e - 2, h - 2, STAR); px(s, y - 2, e, 1, DAWN); } // … two heavy faces
  if (w > 12) { const m = y - Math.round(h / 2); px(x - 1, m - 4, 2, 8, GOLD); px(x - 2, m - 2, 4, 4, GOLD); px(x - 1, m - 1, 2, 2, STAR); } // a flame on its side
  if (full) { px(x - w - 4 - flick, y - Math.round(h / 2), 3, 1, STAR); px(x + w + 1 + flick, y - Math.round(h / 2), 3, 1, STAR); px(x, y + 1 + flick, 1, 3, STAR); }
}
/** How far over their head it hangs, px. */
const OVER = 20;
/** Over everybody: the hammers; the near half of 横扫. */
export function drawHammers(cam: number): void {
  const q = heldNow(); if (q && skillSpec(q.k)?.hammer) { g.globalAlpha = clamp(0.35 + q.t * 4, 0, 1); hammer(q.x - cam, q.y - q.high - OVER - 2 * Math.sin(game.atime * 5), q.p, q.heavy); g.globalAlpha = 1; }
  for (const o of fallsNow()) { const u = clamp(o.t / o.T, 0, 1); hammer(o.x - cam, o.y - (o.high + OVER) * (1 - u * u), o.p, o.heavy); }
  sweepArcs(cam, true);
}

/** 横扫: each blow's light goes once round him, the head of it bright, as wide as it strikes. */
function sweepArcs(cam: number, near: boolean): void {
  const h: Hero | null = W.hero; if (!h || h.state !== 'move' || h.mkey !== 'swath' || !h.move?.hits || setFxOf(h.move)) return;
  const half = near ? 1 : -1, x = h.x - cam;
  h.move.hits.forEach((b, i) => {
    const u = (h.mt - b.t + 0.1) / 0.2; if (u <= 0 || u >= 1.7 || !b.box) return; const [back, front, deep] = b.box, rx = (front - back) / 2, cx = x + h.face * (front + back) / 2, y = h.y - 10 - 11 * i, ry = deep * 0.62, head = -Math.PI * 0.9 + Math.min(1, u) * Math.PI * 2, tail = Math.PI * (1.15 - 0.6 * Math.max(0, u - 1)), fade = u > 1 ? 1 - (u - 1) / 0.7 : 1, N = 30;
    for (let j = 0; j < N; j++) {
      const q = j / N, a = head - q * tail, s = Math.sin(a); if ((s >= 0 ? 1 : -1) !== half) continue; const a1 = a - tail / N - 0.02, k = (1 - q) * fade;
      for (const [r, w, c, al] of [[1, lerp([2, 7 + 2 * i], 1 - q), DAWN, 0.5], [0.97, lerp([1, 4 + i], 1 - q), STAR, 0.95]] as const) { g.globalAlpha = al * k; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(cx + h.face * Math.cos(a) * rx * r, y + s * ry * r); g.lineTo(cx + h.face * Math.cos(a1) * rx * r, y + Math.sin(a1) * ry * r); g.stroke(); }
    }
  });
  if (near) { swirl(h, x); } g.globalAlpha = 1;
}
/** Grit and blades of grass off the floor going round with him, farther out with each round. */
function swirl(h: Hero, x: number): void {
  const H = h.move!.hits!, t0 = H[0].t - 0.06, t1 = H[H.length - 1].t + 0.16, u = (h.mt - t0) / (t1 - t0); if (u <= 0 || u >= 1) return;
  for (let i = 0; i < 12; i++) { const a = h.mt * 15 - i * 0.55, r = (20 + 34 * u) * (0.8 + 0.06 * (i % 5)), up = 2 + 9 * u * ((i * 5) % 7) / 6; g.globalAlpha = 0.85 * Math.min(1, (1 - u) * 4) * (1 - i / 16); px(Math.round(x + Math.cos(a) * r), Math.round(h.y + Math.sin(a) * r * 0.34 - up), i % 3 ? 2 : 3, i % 3 ? 2 : 1, i % 3 ? SLAB_LT : GRASS); }
}
/** 审判之锤 let go: the open hand's way down (in his own frame). */
export function drawHeldHand(): void {
  const h = W.hero; if (!h || h.state !== 'move' || h.mkey !== 'lightHammer') return; const u = (h.mt - 0.03) / 0.14; if (u <= 0 || u >= 1) return;
  const head = Math.min(1, u * 2.6), a = g.globalAlpha; for (let i = 0; i < 26; i++) { const q = head - i * 0.026; if (q < 0) break; const w = -1.75 + 2.1 * q, r = 25; g.globalAlpha = a * (1 - u) * (1 - i / 26); px(Math.round(1 + Math.cos(w) * r), Math.round(-24 + Math.sin(w) * r), i < 8 ? 3 : 2, 2, i < 8 ? STAR : DAWN); }
  g.globalAlpha = a;
}

/** His sword standing in the floor while his hands are elsewhere (in his own frame). */
export function drawStuckSword(): void { const back = heldNow()?.k === 'revive'; g.save(); g.translate(back ? -13 : -12, -33); g.rotate(Math.PI / 2 - 0.06); (epicSword() ?? sideSword)(); g.restore(); }
