// What an 奇术师's own gear looks like at work (BACKLOG 268, docs/ART.md 套装和史诗的特效·魔法师的; the rules: logic/chronoGear.ts): 钟楼's two lights out of the far door, bits of a clock's
// scale along them; 怀表's slow hand beside a sum and the footprints of the way back; 倒悬沙漏's sand running up round the keys; 回音's pale second 大飞弹, the double edge of
// a 旧我 who strikes twice as hard. No random number is asked for.
import { glassFor, glassNow, watchBook } from '../logic/chronoGear';
import { epicNow } from '../logic/sets';
import { undoGone, undoLeft, undoWay } from '../logic/turnBack';
import type { Out } from '../logic/portal';
import type { BoltProj } from '../logic/types';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { g, px } from './gfx';
import { cx, S } from './screen';

const TIME = '#9b6bff', TIME_LT = '#cdb5ff', DARK = '#140c22', STAR = '#fff6d8', GOLD = '#ffd36b', BRASS = '#c9a24a', IVORY = '#efe3c8', INK = '#10142a';
/** The middle of a door over the floor, px: what comes out of it begins there. */
const MID = 24;

// ---- 钟楼 5 件
/** Marks of a clock's scale along a line on the picture, on the side `s`. */
function scale(x0: number, y0: number, x1: number, y1: number, s: number): void {
  const l = Math.hypot(x1 - x0, y1 - y0), n = Math.min(9, Math.floor(l / 14)); for (let i = 1; i <= n; i++) { const u = i * 14 / l, h = i % 3 ? 2 : 4; px(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + (s < 0 ? -5 - h : 5), 1, h, i % 3 ? BRASS : IVORY); }
}
/** 扫光 out of the far door, `w` px at its widest: thinner than his own, down to the floor at its end. */
export function rayOuts(outs: readonly Out[], cam: number, w: number): void {
  const a = g.globalAlpha; g.lineCap = 'butt';
  for (const o of outs) { if (o.l < 3) continue; const x0 = o.x - cam, y0 = o.y - MID, x1 = x0 + o.face * o.l, y1 = o.y + o.slant * o.l - 5; for (const [k, c, f] of [[1, GOLD, 0.35], [0.55, GOLD, 1], [0.2, '#ffffff', 1]] as const) { g.globalAlpha = a * f; g.strokeStyle = c; g.lineWidth = Math.max(1, w * k); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.globalAlpha = a; px(x1 - 3, y1 - 2, 6, 5, STAR); scale(x0, y0, x1, y1, o.slant); }
  g.globalAlpha = a;
}
/** 空间切割 out of the far door: a hair each (`u` of it drawn so far), then, `k` wide open, a gash of night between a pale edge and a violet one. */
export function slitOuts(outs: readonly Out[], cam: number, u: number, k: number): void {
  for (const o of outs) {
    if (o.l < 3) continue; const x0 = o.x - cam, y0 = o.y - o.z - MID, L = o.l * u, x1 = x0 + o.face * L, y1 = y0 + o.slant * L; g.lineCap = 'butt';
    if (k <= 0) { g.strokeStyle = TIME; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); continue; }
    const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, h = 7 * k; for (const [e, c] of [[2, TIME], [1, STAR], [0, DARK]] as const) { g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(xm, ym - h - e, x1, y1); g.quadraticCurveTo(xm, ym + h + (e === 1 ? 0 : e), x0, y0); g.fill(); }
    for (let i = 1; i < 6; i++) { const q = i / 6; px(x0 + (x1 - x0) * q, y0 + (y1 - y0) * q - 1 + (i % 3), i % 2 ? 1 : 2, 1, i % 2 ? STAR : GOLD); } scale(x0, y0, x1, y1, o.slant);
  }
}
/** A bit of the scale over or under something that flies, one of two. */
export function halfMark(p: { half?: -1 | 1 }, x: number, y: number): void { if (!p.half) return; for (let i = -1; i <= 1; i++) px(x + i * 4, y + (p.half < 0 ? -11 - (i ? 0 : 2) : 9), 1, i ? 2 : 4, i ? BRASS : IVORY); }

// ---- 怀表
/** Under everybody: 3 件's footprints on the way he would go again, the ones he has trodden once more lit. */
export function drawUndoPrints(cam: number): void {
  const l = undoWay(); if (l.length < 2) return; const left = undoLeft(), a = g.globalAlpha, now = game.atime; let x = NaN, y = 0, n = 0, d = 0; const all: [number, number, number][] = [];
  const by = undoGone(); let at = 0, trod = 0; for (const q of l) { if (!Number.isNaN(x)) d += Math.hypot(q.x - x, q.y - y); x = q.x; y = q.y; if (d >= 13 || !all.length) { d = 0; all.push([q.x, q.y, n++]); if (at <= by) trod = n; } at++; }
  const lit = Math.floor((now * 9) % (all.length + 5)); // a light runs on along them
  for (const [X, Y, i] of all) { const on = left <= 0 ? i < trod : i === lit || i === lit - 1; g.globalAlpha = a * (left <= 0 ? 0.95 : (on ? 1 : 0.8) * clamp(left * 5, 0, 1)); const sx = Math.round(X - cam), sy = Math.round(Y) + (i % 2 ? 3 : -2); px(sx - 3, sy, 5, 2, on ? STAR : TIME_LT); px(sx + 3, sy, 2, 2, on ? GOLD : IVORY); } g.globalAlpha = a;
}
/** 2 件: a small dial left of a sum (`x`, `y`: its middle, logical px), its one hand going round slowly, once by the time the book is settled. */
export function watchDial(x: number, y: number, k: number): void {
  if (!watchBook()) return; const q = -Math.PI / 2 + Math.PI * 2 * clamp(k, 0, 1); cx.beginPath(); cx.arc(x * S, y * S, 3.4 * S, 0, Math.PI * 2); cx.fillStyle = INK; cx.fill(); cx.lineWidth = 0.8 * S; cx.strokeStyle = BRASS; cx.stroke();
  cx.beginPath(); cx.moveTo(x * S, y * S); cx.lineTo((x + Math.cos(q) * 2.6) * S, (y + Math.sin(q) * 2.6) * S); cx.strokeStyle = IVORY; cx.stroke();
}

// ---- 倒悬沙漏
/** Round key `k` at (`x`, `y`): sand running up both sides while it would go on no cooldown. */
export function sandRing(k: string, x: number, y: number, w: number, h: number): void {
  if (!glassFor(k)) return; const N = glassNow()!, a = cx.globalAlpha, fade = clamp(N.left / 0.5, 0.25, 1), way = h + w / 2, t = game.atime * 9 + x * 7 /* each key at its own pace of the way (BACKLOG 272: all in step they were too loud) */;
  for (let i = 0; i < 4; i++) { const d = (t + i * way / 4) % way, up = Math.min(d, h), over = d - up; for (const s of [0, 1]) { const X = s ? x + w - 0.6 - over : x - 0.6 + over, Y = y + h - up - 0.6; cx.globalAlpha = a * fade * 0.75; cx.fillStyle = i % 2 ? IVORY : BRASS; cx.fillRect(X * S, Y * S, 1.2 * S, 2.4 * S); } } cx.globalAlpha = a;
}

// ---- 回音
/** Behind a 大飞弹 of his: another, paler, a little way back. Before it is drawn. */
export function boltEcho(p: BoltProj, cam: number): void {
  if (!p.big || p.past || p.src !== 'atk3' || epicNow() !== 'seashell') return; if (!p.was.length) return; const a = g.globalAlpha, x = Math.round(p.x - Math.cos(p.dir) * 15 - cam), y = Math.round(p.y - p.z - Math.sin(p.dir) * 15); // the same ball once more, close behind (BACKLOG 272)
  g.globalAlpha = a * 0.75; for (const [R, c] of [[6.5, '#5b3f9e'], [5.5, TIME_LT], [3.5, IVORY]] as const) for (let v = -Math.floor(R); v <= Math.floor(R); v++) { const u = Math.round(Math.sqrt(Math.max(0, R * R - v * v))); if (u) px(x - u, y + v, u * 2, 1, c); } g.globalAlpha = a;
}
