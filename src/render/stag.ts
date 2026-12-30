// 星灵 (BACKLOG 264, docs/ART.md 星灵骑起来; the rules: logic/stag.ts): a big stag made of starlight. It stands up out of the net, antlers first; the hero gets astride; it gallops, throws up its antlers, and in the
// end lowers its head and goes to stardust from the tail on. Its body half see-through behind the hero, only neck, head and antlers before him; no outline (he has his own), and no random number is asked for.
import { riding, stagSeen, type StagSpec } from '../logic/stag';
import type { Hero } from '../logic/types';
import { game, W } from '../logic/state';
import { VW } from '../logic/consts';
import { clamp } from '../logic/util';
import { frameCtx, g } from './gfx';

const STAR = '#fff6d8', GOLD = '#ffd36b', PALE = '#ffe9b0', DEEP = '#3a4478', DUSK = '#8f97c4';
/** How high he sits, px; how deep in the floor it begins; how long he falls when he is off it early, s; how long it takes to be stardust. */
const SEAT = 29, SUNK = 92, DOWN = 0.14, GONE = 0.35;
/** The sheet it is painted on; its feet there. */
const SW = 170, SH = 130, FX = 76, FY = 118;
const sheet = frameCtx(Object.assign(document.createElement('canvas'), { width: SW, height: SH }), false);
const smooth = (q: number): number => q * q * (3 - 2 * q), mix = (a: number, b: number, q: number): number => a + (b - a) * q;

/** How it stands now: `rise` 0 to 1 out of the floor, `gone` 0 to 1 to dust, `leg` round its stride, `go` how hard it runs, `bob`; the head, `nod`: 1 right down, -1 thrown up. */
interface Look { x: number; y: number; face: number; rise: number; gone: number; leg: number; go: number; bob: number; nod: number; fling: number; /** how far it draws its head in, px: at a wall it would be out of the picture (BACKLOG 272) */ tuck: number }
function look(cam: number): (Look & { back: number }) | null {
  const l = stand(); if (!l) return null; const x = l.x - cam + l.face * l.back, room = l.face > 0 ? VW - x : x; l.tuck = l.gone ? 0 : clamp(REACH - room, 0, TUCK) * (1 - clamp(l.nod * 1.5, 0, 1)); /* (its head right down it would lie on him) */ return l;
}
/** px of its neck and head beyond its feet; the most of it that it draws in. */
const REACH = 58, TUCK = 46;
/** How far it has stepped back from under him as he slides down its neck, px. */
const BACK = 20, backAt = (t: number, K: StagSpec): number => -BACK * smooth(clamp((t - K.mount - K.time) / 0.2, 0, 1));
function stand(): (Look & { back: number }) | null {
  const h = W.hero, s = stagSeen(), K = riding(h), since = game.atime - s.off; if (!h) return null;
  const leg = Math.floor(((s.ran / 78) % 1) * 10) / 10 * Math.PI * 2, go = clamp(Math.hypot(s.vx, s.vy) / 200, 0, 1);
  if (!K) return since >= 0 && since < GONE ? { x: s.x, y: s.y, face: s.face, rise: 1, gone: since / GONE, leg, go: 0, bob: 0, nod: 0.7, fling: 0, tuck: 0, back: Math.min(offBack(s.at), -BACK * smooth(clamp(since / DOWN, 0, 1))) } : null;
  const t = h.mt, end = t - K.mount - K.time, idle = Math.sin(game.atime * 3); let nod = go < 0.2 ? idle * 0.04 : Math.sin(leg) * 0.07, fling = 0;
  const A = s.horn; if (A) { const w = K.horn.wind; if (A.t < w) nod = smooth(A.t / w); else { const u = (A.t - w) / K.horn.up; nod = u < 0.35 ? mix(1, -0.55, u / 0.35) : mix(-0.55, 0, smooth((u - 0.35) / 0.65)); fling = 1 - u; } }
  if (t < K.mount) nod = mix(0.35, 0, clamp(t / K.mount, 0, 1)); if (end > 0) nod = 0.8 * smooth(clamp(end / 0.2, 0, 1));
  return { x: h.x, y: h.y, face: h.face, rise: risen(t, K.mount), gone: 0, leg, go, bob: Math.round(go > 0.2 ? Math.sin(leg + 0.6) * 2.5 : 0) - (fling > 0.3 ? 3 : 0), nod, fling, tuck: 0, back: backAt(t, K) };
}
const offBack = (at: number): number => { const K = W.D.skills.resonate?.unleash?.stag; return K ? backAt(at, K) : 0; };
/** How far out of the floor it is `t` s in: its back comes up under him, he swings a leg over and is lifted with it. */
const risen = (t: number, mount: number): number => smooth(clamp(t / (mount - 0.1), 0, 1));
/** How high its back carries him `t` s into the ride. */
function seatAt(t: number, K: StagSpec, dur: number): number { return Math.max(0, SEAT - (1 - risen(t, K.mount)) * SUNK) * (1 - clamp((t - K.mount - K.time) / Math.max(0.05, dur - K.mount - K.time), 0, 1)); }
/** How far off the floor the hero is drawn. */
export function seatOf(h: Hero): number {
  if (h !== W.hero) return 0; const K = riding(h), s = stagSeen(), U = W.D.skills.resonate?.unleash; if (K) { const l = stand(), up = seatAt(h.mt, K, h.move!.dur); return Math.round(up - (l && up === SEAT ? l.bob : 0)); }
  const u = (game.atime - s.off) / DOWN; return u >= 0 && u < 1 && U?.stag ? Math.round(seatAt(s.at, U.stag, U.dur) * (1 - u)) : 0; // off early: down from where he was
}
/** Where the threads leave the antlers, on the screen. */
export function rootOf(cam: number): [number, number] { const l = look(cam); if (!l) return [0, 0]; const [x, y] = headAt(l); return [l.x - cam + l.face * (x + l.back - 6), l.y + (1 - l.rise) * SUNK + y - 6]; }
function headAt(l: Look): [number, number, number] { const [x, y, a] = headOut(l), k = l.tuck / TUCK; return [x - l.tuck, y - 8 * k * (1 - Math.max(0, l.nod)), a + 0.25 * k]; }
function headOut(l: Look): [number, number, number] { const n = l.nod; return n >= 0 ? [mix(41, 50, n), mix(-60, -17, n) + l.bob, n * 1.05] : [mix(41, 34, -n), mix(-60, -68, -n) + l.bob, n * 0.7]; }

/** One leg: from the hip, round its stride `q`, ends in a hoof 2 px off the floor. */
function leg(c: CanvasRenderingContext2D, x: number, y: number, q: number, l: Look, back: boolean, col: string): void {
  const go = l.go, foot = x + (back ? -3 : 2) + Math.sin(q) * 19 * go, up = -2 - Math.max(0, Math.cos(q)) * 11 * go - (l.fling > 0.3 && !back ? 9 : 0) - (go < 0.2 ? Math.max(0, Math.sin(game.atime * 6 + q)) * 2 : 0), kx = (x + foot) / 2 + (back ? -4 : 4), ky = (y + up) / 2 + 1;
  c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = back ? 9 : 8; c.beginPath(); c.moveTo(x, y); c.lineTo(kx, ky); c.stroke(); c.lineWidth = 4; c.beginPath(); c.moveTo(kx, ky); c.lineTo(foot, up - 2); c.stroke();
  c.fillStyle = GOLD; c.fillRect(Math.round(foot) - 2, Math.round(up) - 3, 5, 3);
}
function body(c: CanvasRenderingContext2D, l: Look): void {
  const b = l.bob; leg(c, 18, -36 + b, l.leg + 0.9, l, false, DUSK); leg(c, -23, -37 + b, l.leg + Math.PI + 0.9, l, true, DUSK);
  leg(c, 22, -35 + b, l.leg, l, false, STAR); leg(c, -27, -37 + b, l.leg + Math.PI, l, true, STAR);
  const q = new Path2D(); q.moveTo(-35, -46 + b); q.quadraticCurveTo(-28, -56 + b, -12, -52 + b); q.quadraticCurveTo(6, -49 + b, 22, -55 + b); q.quadraticCurveTo(34, -48 + b, 29, -35 + b); q.quadraticCurveTo(18, -27 + b, 2, -30 + b); q.quadraticCurveTo(-14, -34 + b, -24, -30 + b); q.quadraticCurveTo(-38, -34 + b, -35, -46 + b); q.closePath();
  c.fillStyle = STAR; c.fill(q); c.save(); c.clip(q); c.fillStyle = DEEP; c.globalAlpha = 0.45; c.beginPath(); c.ellipse(0, -27 + b, 40, 8, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; // the light runs slowly from the chest to the tail
  for (let i = 0; i < 9; i++) { const u = (game.atime * 0.35 + i * 0.111) % 1, x = Math.round(30 - 64 * u), y = Math.round(-42 + b + Math.sin(u * 9 + i * 2) * 7); c.fillStyle = i % 3 ? GOLD : '#ffffff'; c.fillRect(x, y, i % 3 ? 3 : 2, 2); } c.restore();
  c.strokeStyle = GOLD; c.lineWidth = 1; c.stroke(q);
  c.fillStyle = STAR; c.beginPath(); c.moveTo(-33, -49 + b); c.lineTo(-43 - 4 * l.go, -51 + b); c.lineTo(-37, -43 + b); c.closePath(); c.fill(); // the tail
}
/** A little four-pointed star. */
function star(c: CanvasRenderingContext2D, x: number, y: number, r: number): void { c.fillRect(x - r, y, r * 2 + 1, 1); c.fillRect(x, y - r, 1, r * 2 + 1); c.fillRect(x - 1, y - 1, 3, 3); }
/** One antler in the head's own frame: a small tree. */
const TREE: readonly (readonly [number, number][])[] = [[[0, 0], [-5, -9], [-3, -19], [0, -35]], [[-4, -7], [8, -12], [18, -14]], [[-4, -14], [-12, -20], [-15, -25]], [[-3, -19], [6, -24], [13, -29]]];
export const TIPS: readonly (readonly [number, number])[] = [[0, -37], [20, -15], [-16, -26], [15, -30]];
function antler(c: CanvasRenderingContext2D, dx: number, col: string, wide: number): void {
  c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); for (const w of TREE) w.forEach(([x, y], i) => (i ? c.lineTo(x + dx, y) : c.moveTo(x + dx, y))); c.lineWidth = wide; c.stroke();
}
function front(c: CanvasRenderingContext2D, l: Look): void {
  const [hx, hy, turn] = headAt(l), b = l.bob;
  const bx = 21, by = -44 + b, d = Math.hypot(hx - bx, hy - by) || 1, nx = (hy - by) / d, ny = -(hx - bx) / d, mx = (bx + hx) / 2, my = (by + hy) / 2, slim = clamp(l.nod, 0, 1), W0 = 11 - 4.5 * slim, W1 = 7 - 3.5 * slim; // as thick whichever way it goes
  c.beginPath(); c.moveTo(bx + nx * W0, by + ny * W0); c.quadraticCurveTo(mx + nx * W1, my + ny * W1, hx + nx * 5, hy + ny * 5); c.lineTo(hx - nx * 6, hy - ny * 6); c.quadraticCurveTo(mx - nx * (W1 + 1), my - ny * (W1 + 1), bx - nx * W0, by - ny * W0); c.closePath(); c.fillStyle = STAR; c.fill(); c.strokeStyle = GOLD; c.lineWidth = 1; c.stroke();
  c.save(); c.translate(hx, hy); c.rotate(turn); antler(c, -6, DUSK, 2);
  c.fillStyle = STAR; c.beginPath(); c.moveTo(-6, -5); c.quadraticCurveTo(2, -9, 7, -4); c.lineTo(17, 2); c.lineTo(16, 6); c.lineTo(5, 7); c.quadraticCurveTo(-5, 7, -6, -5); c.closePath(); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(-5, -4); c.lineTo(-13, -7); c.lineTo(-6, 0); c.closePath(); c.fill(); c.fillStyle = DEEP; c.fillRect(4, -2, 2, 2); c.fillRect(15, 3, 2, 1);
  antler(c, 0, GOLD, 4); antler(c, 0, STAR, 2); const lit = l.fling > 0.2; TIPS.forEach(([x, y], i) => { c.fillStyle = lit || Math.floor(game.atime * 3 + i * 1.3) % 4 ? '#ffffff' : PALE; const X = x + Math.round(Math.sin(game.atime * 2.5 + i * 2)), r = lit ? 7 : 6, white = c.fillStyle; c.fillStyle = GOLD; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) star(c, X + u, y + v, r); c.fillStyle = white; star(c, X, y, r); /* white on white antlers nobody saw them (BACKLOG 275) */ });
  c.restore();
  if (l.fling > 0.25) { c.lineCap = 'butt'; for (const [i, [x0, y0, x1, y1]] of ([[82, -26, 80, -42], [77, -53, 70, -67], [74, -20, 73, -32]] as const).entries()) { c.strokeStyle = i ? PALE : '#ffffff'; c.lineWidth = 3 - i * 0.7; c.globalAlpha = l.fling; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } c.globalAlpha = 1; } // three short pieces, never one bow
}
/** 0 to 1: its neck and head lie over a boss (it stands behind them): they are seen through, eased (BACKLOG 272). */
let hide = { k: 0, at: 0 };
function hid(l: Look): number { const to = W.ents.some((m) => m.kind === 'boss' && !m.dead && m.y <= l.y + 2 && Math.abs(l.x + l.face * 34 - m.x) < 30 + m.w / 2) ? 1 : 0, d = Math.max(0, game.atime - hide.at) / 0.15; hide = { k: hide.k + clamp(to - hide.k, -d, d), at: game.atime }; return hide.k; }
/** How solid its body is with a boss behind it (BACKLOG 306). */
const BEFORE_BOSS = 0.4;
/** `over` false: the body, before the hero is drawn; true: neck, head and antlers, after. */
export function drawStag(cam: number, over: boolean): void {
  const l = look(cam); if (!l) return; const x = Math.round(l.x - cam + l.face * l.back), y = Math.round(l.y), c = sheet;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, SW, SH); c.save(); c.beginPath(); c.rect(0, 0, SW, FY + 1); c.clip(); c.translate(FX, FY + Math.round((1 - l.rise) * SUNK)); if (over) front(c, l); else body(c, l); c.restore();
  if (l.gone) { const from = SW * l.gone; c.clearRect(0, 0, from, SH); for (let i = 0; i < 60; i++) c.clearRect(from + (i * 37) % 34, (i * 53) % SH, 3, 5); } // from the tail on, ragged
  const a = g.globalAlpha; g.save(); g.translate(x, y); if (!over) { g.globalAlpha = a * 0.3 * l.rise * (1 - l.gone); g.fillStyle = '#0b0d18'; g.beginPath(); g.ellipse(0, 0, 34, 6, 0, 0, Math.PI * 2); g.fill(); }
  g.scale(l.face, 1); g.globalAlpha = a * (over ? mix(0.88, 0.6, clamp(l.nod, 0, 1) * (l.back ? 1 : 0)) /* he is sliding down it: as solid as the body, or it came off it like a funnel (BACKLOG 273) */ - 0.4 * hid(l) * (l.back ? 0.5 : 1) : W.ents.some((m) => m.kind === 'boss' && !m.dead && m.y <= l.y + 2 && Math.abs(l.x - m.x) < 40 + m.w / 2) ? BEFORE_BOSS : 0.55); g.drawImage(c.canvas, -FX, -FY); g.restore(); g.globalAlpha = a;
}
