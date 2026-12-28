// The lines of 共鸣 and 替身 (BACKLOG 253, docs/ART.md 共鸣线, 替身绷紧; the rules: logic/bond.ts): a thread of emerald light from his left hand through the 精灵 of a
// kind, sagging a little, straight as he runs; the piece that sweeps somebody a bright ear-of-wheat blade; dark while he strikes nobody, dashed
// where it is slack. 替身: he is a streak of green on the way, then the line stands tight for a moment, a leaf of light going out at each
// end. The hero's side: no ink line, no cold cyan. No random number is asked for.
import { BLADE, linesNow, NET, snapNow, tradeNow, trading, TIGHT, type Line } from '../logic/bond';
import type { Spirit } from '../logic/spirits';
import type { Hero } from '../logic/types';
import { VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { g, px } from './gfx';
import { drawNetTight } from './net';
import { humming, lineK } from '../logic/summonGear';
import { tremor, tremorWide } from '../logic/boonMage';
import { drawSummonGear } from './summonGear';

const LEAF = '#3fcf6e', LEAF_LT = '#a8f0b8', STAR = '#fff6d8', GOLD = '#ffd36b', DIM = '#1f6b3c';
/** His left hand on the canvas as last drawn (render/heroSprite.ts), and when: the lines begin there. */
const hand = { x: 0, y: 0, at: -1 };
export function noteCord(u: number, v: number): void { const m = g.getTransform?.(); if (!m || m.a === undefined) return; hand.x = m.a * u + m.c * v + m.e; hand.y = m.b * u + m.d * v + m.f; hand.at = game.atime; }

type P = [number, number];
/** The point `u` of the way from `a` to `b`, sagging `sag` px in the middle. */
const at = (a: P, b: P, sag: number, u: number): P => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 4 * sag * u * (1 - u)];
function way(pts: P[], sag: number): void { g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; g.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2 * sag, b[0], b[1]); } }
/** 余颤 (BACKLOG 269): the same way in waves, `k` of the trembling left; the ends stay where they are. */
function waves(pts: P[], sag: number, k: number): void {
  g.beginPath(); g.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(4, Math.round(l / 7)), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    for (let j = 1; j <= n; j++) { const u = j / n, [x, y] = at(a, b, sag, u), w = j === n ? 0 : 6 * k * Math.sin(u * l / 9 + game.atime * 38) * Math.min(1, 4 * u * (1 - u) + 0.3); g.lineTo(x + nx * w, y + ny * w); }
  }
}
/** px: a piece longer than this has a fainter blade. */
const LONG = 130;
/** A blade like an ear of wheat from `a` to `b`: broad in the middle, awns standing off it, an edge of light. */
function wheat(a: P, b: P, k: number): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 6) return; k *= Math.min(1, LONG / l); /* a 石魔像 far off: thinner and paler, not a blade right across the picture (BACKLOG 272) */ const ux = dx / l, uy = dy / l, w = Math.min(7, l / 6) * k, A = g.globalAlpha;
  const leaf = (r: number): void => { g.beginPath(); g.moveTo(...a); g.quadraticCurveTo(a[0] + dx * 0.55 - uy * r * 2, a[1] + dy * 0.55 + ux * r * 2, b[0], b[1]); g.quadraticCurveTo(a[0] + dx * 0.55 + uy * r * 2, a[1] + dy * 0.55 - ux * r * 2, a[0], a[1]); g.fill(); };
  g.fillStyle = LEAF; g.globalAlpha = A * 0.75 * k; leaf(w); g.strokeStyle = LEAF_LT; g.lineWidth = 1.5; g.beginPath();
  for (let i = 2; i < l / 9; i++) { const q = i * 9 / l; if (q > 0.94) break; const r = w * 4 * q * (1 - q) + 3, s = i % 2 ? 1 : -1, x = a[0] + dx * q, y = a[1] + dy * q; g.moveTo(x, y); g.lineTo(x + ux * 6 - uy * r * s, y + uy * 6 + ux * r * s); }
  g.stroke(); g.fillStyle = STAR; g.globalAlpha = A * k; leaf(w * 0.4); g.globalAlpha = A;
}
/** A 雷鸟 up in the air: the line runs along under it, where it strikes, and a thread goes up from there. */
const aloft = (q: Spirit): boolean => q.M.kind === 'bird' && q.z > 16;
function tether(L: Line, cam: number): void { const a = g.globalAlpha; for (const q of L.on.slice(1) as Spirit[]) if (aloft(q)) { const x = Math.round(q.x - cam); g.globalAlpha = a * (L.lit ? 0.7 : 0.3); for (let y = Math.round(q.y - q.z); y < q.y - 14; y += 5) px(x, y, 1, 3, L.lit ? LEAF : DIM); } g.globalAlpha = a; }
function thread(L: Line, cam: number, from: P): void {
  const h = W.hero!, pts: P[] = [from, ...(L.on.slice(1) as Spirit[]).map((q): P => [Math.round(q.x - cam), Math.round(q.y - (aloft(q) ? 14 : q.z + (q.M.kind === 'golem' ? 24 : 7)))])]; if (pts.every((p) => p[0] < -20) || pts.every((p) => p[0] > VW + 20)) return;
  if (L.cut) { mends(pts); return; } tether(L, cam); const A = g.globalAlpha, sag = 5 * (1 - clamp(Math.hypot(h.vx, h.vy) / 120, 0, 1)), orb = lineK() * tremorWide(), shake = tremor(), wide = (Math.min(5, 2 + L.n) + (L.on.some((q, i) => i > 0 && (q as Spirit).n > 1) ? 2 : 0)) * (1 + (orb - 1) * 0.5), motes = Math.max(1, Math.min(6, (L.n - 2) * orb)); // (a big one's, 共鸣宝珠's: BACKLOG 267)
  g.lineJoin = 'round'; g.lineCap = 'round'; if (shake) waves(pts, sag, shake); else way(pts, sag);
  if (!L.lit) { g.globalAlpha = A * 0.55; g.strokeStyle = DIM; g.lineWidth = 2; if (L.slack) g.setLineDash([3, 5]); g.stroke(); g.setLineDash([]); g.globalAlpha = A; return; }
  if (L.slack) { g.setLineDash([4, 5]); g.globalAlpha = A * 0.6; g.strokeStyle = LEAF; g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); g.globalAlpha = A; return; }
  g.globalAlpha = A * 0.5; g.strokeStyle = LEAF; g.lineWidth = wide; g.stroke(); g.globalAlpha = A * 0.95; g.strokeStyle = LEAF_LT; g.lineWidth = 1; g.stroke(); if (humming()) { g.globalAlpha = A * 0.8; for (const s of [-1, 1]) { way(pts, sag + s * (1.2 + 1.3 * Math.abs(Math.sin(game.atime * 45)))); g.stroke(); } g.globalAlpha = A * 0.95; } // 音叉: it hums (BACKLOG 267)
  for (let i = 1; i < pts.length; i++) { // motes running out along it: more of them, the more there are on it
    for (let k = 0; k < motes; k++) { const [x, y] = at(pts[i - 1], pts[i], sag, (game.atime * 1.3 + i * 0.37 + k / motes) % 1); px(Math.round(x) - 1, Math.round(y) - 1, 2, 2, STAR); }
    const u = (game.atime - (L.on[i] as Spirit).swept) / BLADE; if (u >= 0 && u < 1) wheat(pts[i - 1], pts[i], 1 - u * u);
  }
  g.globalAlpha = A;
}
/** How long the pieces of a broken line fly, how long before it is whole it starts to grow back, s. */
const PIECES = 0.4, MEND = 0.45;
/** Gone for a moment: at the end it grows back from his hand, a piece at a time. */
function mends(pts: P[]): void {
  const u = 1 - (snapNow().until - game.atime) / MEND; if (u <= 0) return; const n = pts.length - 1, A = g.globalAlpha; g.globalAlpha = A * 0.8;
  for (let i = 0; i < n; i++) for (let k = 0; k < 6; k++) { if ((i + (k + 1) / 6) / n > u) break; const a = at(pts[i], pts[i + 1], 3, k / 6), b = at(pts[i], pts[i + 1], 3, (k + 0.7) / 6); g.strokeStyle = k % 2 ? LEAF : LEAF_LT; g.lineWidth = 2; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } g.globalAlpha = A;
}
/** 共鸣爆发: every line jagged for an instant, then in pieces flying apart; a small star hops off each 精灵. */
function drawSnap(cam: number): void {
  const s = snapNow(), t = game.atime - s.at; if (t < 0 || t >= PIECES || !s.ways.length) return; const A = g.globalAlpha, u = t / PIECES;
  const wide = new Path2D(), core = new Path2D(), over = new Path2D() /* what lies on a boss: faint (BACKLOG 272) */, foes = W.ents.filter((m) => !m.dead && m.kind === 'boss'), cross = new Path2D(), heart = new Path2D(), on = new Set<string>(); // a path a colour: a net has dozens of pieces (BACKLOG 263)
  s.ways.forEach((l) => l.slice(1).forEach((b, i) => {
    const a = l[i], n = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 13)), jag = 7 + 5 * u; let x0 = a.x - cam, y0 = a.y - 16; 
    for (let k = 1; k <= n; k++) {
      const v = k / n, side = k % 2 ? 1 : -1, x1 = a.x + (b.x - a.x) * v - cam, y1 = a.y + (b.y - a.y) * v - 12 + (k < n ? side * jag : 0), d = u * u * 26, dx = side * d * 0.5, dy = side * d - 10 * u + 34 * u * u;
      const X0 = (x0 + x1) / 2 + dx + cam, Y0 = (y0 + y1) / 2 + dy, on = foes.some((m) => Math.abs(X0 - m.x) < m.w / 2 + 14 && Y0 > m.y - m.z - m.h - 6 && Y0 < m.y + 6); for (const q of on ? [over] : [wide, core]) { q.moveTo(x0 + dx, y0 + dy); q.lineTo(x1 + dx, y1 + dy); } x0 = x1; y0 = y1;
    }
    const id = `${b.x} ${b.y}`; if (on.has(id)) return; on.add(id);
    const h = 30 + 16 * Math.sin(Math.PI * Math.min(1, u * 1.1)), X = Math.round(b.x - cam), Y = Math.round(b.y - h); cross.rect(X - 3, Y, 7, 1); cross.rect(X, Y - 3, 1, 7); heart.rect(X - 1, Y - 1, 3, 3);
  }));
  g.lineCap = 'butt'; g.globalAlpha = A * (1 - u * u); for (const [q, w, c] of t < 0.06 ? [[wide, 6, LEAF], [core, 3, '#ffffff']] as const : [[wide, 3, LEAF], [core, 1, STAR]] as const) { g.strokeStyle = c; g.lineWidth = w; g.stroke(q); }
  g.globalAlpha = A * 0.35 * (1 - u * u); g.strokeStyle = LEAF; g.lineWidth = 2; g.stroke(over); g.globalAlpha = A * (1 - u * u); g.fillStyle = GOLD; g.fill(cross); g.fillStyle = STAR; g.fill(heart); g.globalAlpha = A;
}
/** Over the actors. */
export function drawBonds(cam: number): void {
  const h = W.hero; if (!h) return; const m = g.getTransform?.(), T = tradeNow();
  const from: P = hand.at === game.atime && m && m.a !== undefined ? [hand.x - m.e, hand.y - m.f] : [Math.round(h.x - cam) + h.face * 6, Math.round(h.y - h.z) - 17];
  if (!trading(h)) for (const L of linesNow()) if (L.kind !== NET /* on the floor: render/net.ts */) thread(L, cam, from); drawSnap(cam); drawNetTight(cam); drawSummonGear(cam); /* BACKLOG 267 */
  const t = T ? game.atime - T.at : -1; if (!T || t < 0 || t > 0.5) return; const A = g.globalAlpha, a: P = [T.x0 - cam, T.y0 - 16], b: P = [T.x1 - cam, T.y1 - 16];
  if (t < TIGHT) { const k = 1 - t / TIGHT; g.lineCap = 'butt'; for (const [w, c, f] of [[7, LEAF, 0.8], [4, LEAF_LT, 0.9], [2, '#ffffff', 1]] as const) { g.globalAlpha = A * f; g.strokeStyle = c; g.lineWidth = Math.max(1, w * (0.5 + 0.5 * k)); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } }
  const u = t / 0.5; g.globalAlpha = A * (1 - u); for (const [x, y] of [a, b]) for (let i = 0; i < 5; i++) { const q = i * 1.257 + 0.4, r = 5 + 13 * u, X = Math.round(x + Math.cos(q) * r), Y = Math.round(y + Math.sin(q) * r * 0.7 - 6 * u); px(X - 1, Y, 4, 1, LEAF); px(X, Y - 1, 2, 3, i % 2 ? LEAF_LT : GOLD); } g.globalAlpha = A;
}
/** Between the two ends he is one streak of green, thin behind; true: that is drawn, and nothing else of him. */
export function drawTraded(h: Hero, sx: number, sy: number): boolean {
  const T = tradeNow(), K = h.move?.trade; if (!T || !K || !trading(h) || h.mt < K.from) return false; const x0 = sx - (h.x - T.x0), y0 = sy - (h.y - T.y0), A = g.globalAlpha; if (Math.hypot(sx - x0, sy - y0) < 6) return false;
  g.lineCap = 'round'; for (const [q, w, c] of [[1, 2, LEAF], [0.7, 6, LEAF], [0.45, 5, LEAF_LT], [0.25, 4, STAR]] as const) { g.globalAlpha = A * 0.9; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(sx + (x0 - sx) * q, sy + (y0 - sy) * q - 18); g.lineTo(sx, sy - 18); g.stroke(); }
  g.globalAlpha = A; return true;
}
