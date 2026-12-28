// What an 奇术师's three of chapter two look like (BACKLOG 261, docs/ART.md 传送门, 逆转, 时差; the rules: logic/portal.ts, logic/turnBack.ts, logic/drift.ts): two standing rings
// of 奇术紫 marked in dark brass, in each the place where the other one stands; the hero run backwards along the way he came, a ribbon of himself behind him, the edge of the
// picture violet; a whole clock face on the floor, its hands flying while he stands on it, whoever it slows smeared. No random number is asked for.
import { game, W } from '../logic/state';
import { VW, VH } from '../logic/consts';
import { clamp } from '../logic/util';
import { driftClock, driftNow, driftOn } from '../logic/drift';
import { portalNow, type Door } from '../logic/portal';
import { turning, type Was } from '../logic/turnBack';
import type { BackProj, Hero, Mon } from '../logic/types';
import { buf, drawTo, frameCtx, g, px } from './gfx';
import { drawHero } from './heroSprite';
import { fadedHero } from './pastFx';
import { withoutGlass } from './chronoOutfit';

const TIME = '#9b6bff', TIME_LT = '#cdb5ff', TIME_DK = '#5b3f9e', DARK = '#140c22', BRASS = '#c9a24a', BRASS_DK = '#7a5c2a', SAND = '#efe3c8';
const ring = (x: number, y: number, rx: number, ry: number, col: string, w: number): void => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.stroke(); };

// ---- 传送门
/** A door, half as wide and half as high as it is, px; its middle this far over the floor. */
const RX = 13, RY = 25, MID = 26;
/** How long a door takes to open, and bulges when something comes through, s. */
const OPEN = 0.2, BULGE = 0.22;
let glass: CanvasRenderingContext2D | null = null;
/** What stands where door `o` is, into the ring at (`x`, `y`): cut out of the picture so far, or, out of sight, the dark with a few stars. */
function through(o: Door, x: number, y: number, rx: number, ry: number, cam: number): void {
  const w = RX * 2, h = RY * 2, off = Math.round(g.getTransform().f || 0), sx = Math.round(o.x - cam - RX), sy = Math.round(o.y - MID - RY + off), seen = sx >= 0 && sx + w <= buf.width && sy >= 0 && sy + h <= buf.height;
  if (seen && !glass) { const c = document.createElement('canvas'); c.width = w; c.height = h; glass = frameCtx(c, false); }
  if (seen) { glass!.clearRect(0, 0, w, h); glass!.drawImage(buf, sx, sy, w, h, 0, 0, w, h); }
  g.save(); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.clip(); const a = g.globalAlpha;
  px(x - RX - 3, y - RY - 3, w + 6, h + 6, DARK); if (seen) { g.globalAlpha = a * 0.85; g.drawImage(glass!.canvas, x - RX, y - RY); g.globalAlpha = a * 0.2; px(x - RX - 3, y - RY - 3, w + 6, h + 6, TIME); }
  else for (let i = 0; i < 7; i++) px(x - 8 + ((i * 7) % 17), y - 18 + ((i * 11) % 37), 1, i % 3 ? 1 : 2, i % 2 ? SAND : TIME_LT);
  g.restore();
}
function door(q: Door, o: Door, i: number, cam: number, left: number, age: number): void {
  const x = Math.round(q.x - cam), y = Math.round(q.y - MID), a = g.globalAlpha, on = clamp(age / OPEN, 0, 1) * clamp(left / 0.25, 0, 1), b = clamp((game.atime - q.puff) / BULGE, 0, 1), big = 1 + 0.22 * Math.sin(Math.PI * b), rx = RX * on * big, ry = RY * (0.4 + 0.6 * on) * big; if (on <= 0) return;
  g.globalAlpha = a * 0.35 * on; g.fillStyle = TIME; g.beginPath(); g.ellipse(x, q.y, rx + 3, 3.5, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = a; // its light on the floor
  through(o, x, y, rx, ry, cam);
  ring(x, y, rx + 1, ry + 1, TIME_DK, 4); ring(x, y, rx + 0.5, ry + 0.5, TIME, 2); if (left > 1.5 || Math.floor(game.atime * 8) % 2) ring(x, y, rx - 1, ry - 1, TIME_LT, 1); // near its end it flickers
  const turn = game.atime * (i ? -0.7 : 0.7) + (1 - on) * 4; for (let k = 0; k < 12; k++) { const u = turn + k * Math.PI / 6, l = k % 3 ? 2 : 3; px(x + Math.cos(u) * (rx + 1.5) - l / 2, y + Math.sin(u) * (ry + 1.5) - l / 2, l, l, k % 3 ? BRASS_DK : BRASS); } // the marks of a clock, going round
}
/** The doors whose row is after `from` up to `to`, for render/scene.ts to put between the actors. */
export function drawDoors(cam: number, from: number, to: number): void {
  const P = portalNow(); if (!P) return; P.doors.forEach((q, i) => { if (q.y > from && q.y <= to && q.x - cam > -20 && q.x - cam < VW + 20) door(q, P.doors[1 - i], i, cam, P.left, P.age); });
}
/** What an enemy shot into one, out of the other: 奇术紫 now, a tail behind it. */
export function drawBack(p: BackProj, cam: number): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z), a = g.globalAlpha, f = p.face;
  if (p.look === 'shot') { px(f > 0 ? x - 14 : x, y, 14, 2, TIME); px(f > 0 ? x - 6 : x, y, 6, 1, SAND); return; }
  for (let i = 4; i > 0; i--) { g.globalAlpha = a * (0.6 - i * 0.12); px(x - f * i * 6 - 3, y - 3 + (i % 2), 6, 6, TIME); } g.globalAlpha = a;
  px(x - 5, y - 4, 10, 8, TIME_DK); px(x - 4, y - 5, 8, 10, TIME_DK); px(x - 3, y - 3, 7, 7, TIME); px(x - 1, y - 2, 4, 4, SAND);
}

// ---- 逆转
/** How many of himself he leaves on the way back, the newest the brightest. */
const RIBBON = 7;
const as = (h: Hero, q: Was): Hero => ({ ...h, x: q.x, y: q.y, z: 0, face: q.face, state: q.state === 'dead' ? 'idle' : q.state, st: q.st, move: q.move, mkey: q.mkey, mt: q.mt, anim: q.anim, flash: 0 } as Hero);
/** Draws the hero with `f`: on his way back as he was there, so what he did runs backwards. */
export function playedBack(h: Hero, f: () => void): void {
  const T = turning(h); if (!T) { f(); return; } const { state, st, move, mkey, mt, anim } = h, q = T.was; Object.assign(h, { state: q.state, st: q.st, move: q.move, mkey: q.mkey, mt: q.mt, anim: q.anim }); try { withoutGlass(f); /* it is in front of him, turned over */ } finally { Object.assign(h, { state, st, move, mkey, mt, anim }); }
}
/** Behind him: himself along the way he has come back already. */
export function drawRibbon(h: Hero, cam: number): void {
  const T = turning(h); if (!T || !T.behind.length) return; const a = g.globalAlpha, l = T.behind, n = Math.min(RIBBON, l.length); let last: Was | null = null;
  for (let i = n - 1; i >= 0; i--) { const q = l[Math.floor(i * l.length / n)]; if (last && Math.abs(last.x - q.x) + Math.abs(last.y - q.y) < 5) continue; last = q; g.globalAlpha = a * (0.5 - 0.4 * i / RIBBON); fadedHero(as(h, q), Math.round(q.x - cam), Math.round(q.y - q.z), drawHero); } g.globalAlpha = a;
}
/** The edges of the picture while he goes back: a band of 奇术紫, thickest at the corners. Over everything of the world. */
export function drawTurnEdge(): void {
  const h = W.hero, T = h && turning(h); if (!h || !T) return; const K = h.move!.turn!, u = clamp((h.mt - K.t) / (K.to - K.t), 0, 1), k = Math.min(1, u * 5) * (1 - Math.max(0, u - 0.8) * 3), a = g.globalAlpha;
  for (let i = 0; i < 6; i++) { g.globalAlpha = a * k * (0.42 - i * 0.065); const d = i * 5; g.fillStyle = TIME; g.fillRect(0, d, VW, 5); g.fillRect(0, VH - d - 5, VW, 5); g.fillRect(d, 0, 5, VH); g.fillRect(VW - d - 5, 0, 5, VH); } g.globalAlpha = a;
}

// ---- 时差
/** The clock face on the floor, under everybody: two rings, twelve marks, two hands. */
export function drawDrift(cam: number): void {
  const D = driftNow(); if (!D) return; const { x: X, y, rx, ry } = D.z, x = Math.round(X - cam), a = g.globalAlpha, on = Math.min(1, (D.of - D.left) / 0.2, D.left / 0.35), R = rx * (0.5 + 0.5 * on), Q = ry * (0.5 + 0.5 * on), fast = !!driftOn();
  if (x < -rx - 10 || x > VW + rx + 10) return;
  g.globalAlpha = a * 0.16 * on; g.fillStyle = TIME; g.beginPath(); g.ellipse(x, y, R, Q, 0, 0, Math.PI * 2); g.fill();
  g.globalAlpha = a * 0.9 * on; ring(x, y, R, Q, TIME, 2); g.globalAlpha = a * 0.6 * on; ring(x, y, R - 5, Q - 2.5, BRASS, 1); ring(x, y, R * 0.3, Q * 0.3, TIME_LT, 1);
  for (let i = 0; i < 12; i++) { const u = i * Math.PI / 6, main = i % 3 === 0, l = main ? 0.76 : 0.85; g.globalAlpha = a * 0.9 * on; g.strokeStyle = main ? BRASS : TIME_LT; g.lineWidth = main ? 2 : 1; g.beginPath(); g.moveTo(x + Math.cos(u) * R * l, y + Math.sin(u) * Q * l); g.lineTo(x + Math.cos(u) * (R - 6), y + Math.sin(u) * (Q - 3)); g.stroke(); }
  const hand = (u: number, l: number, w: number, c: string, k = 1): void => { g.globalAlpha = a * on * k; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(u) * R * l, y + Math.sin(u) * Q * l); g.stroke(); }, q = D.turned * Math.PI / 2 - Math.PI / 2;
  if (fast) for (let i = 1; i < 4; i++) hand(q - i * 0.17, 0.72, 2, SAND, 0.4 - i * 0.1); hand(q / 6, 0.45, 3, BRASS); hand(q, 0.72, 2, SAND); g.globalAlpha = a * on; px(x - 2, y - 1, 4, 3, BRASS); g.globalAlpha = a;
}
/** Where those it slows were a moment ago. */
const seen = new WeakMap<Mon, { at: number; x: number; y: number }[]>();
/** `m` in the circle: itself twice more where it was, thinner. Before it is drawn. */
/** Whoever is smeared, painted once and laid down twice: 你的影子's smoke alone is some four hundred calls (BACKLOG 272). */
const once = frameCtx(Object.assign(document.createElement('canvas'), { width: VW, height: VH }), false);
export function drawSmear(m: Mon, sx: number, sy: number, draw: (x: number, y: number) => void): void {
  if (!driftNow() || m.dead || driftClock(m) >= 1) { if (seen.has(m)) seen.delete(m); return; }
  const l = seen.get(m) ?? []; seen.set(m, l); const now = game.atime; if (l.at(-1)?.at !== now) l.push({ at: now, x: m.x, y: m.y - m.z }); while (l.length > 1 && now - l[0].at > 0.36) l.shift(); const a = g.globalAlpha; once.clearRect(0, 0, VW, VH); drawTo(once, () => draw(sx, sy));
  for (const [lag, k, d] of [[0.32, 0.14, 6], [0.16, 0.24, 3]] as const) { const q = l.find((o) => now - o.at <= lag) ?? l[0]; let dx = q.x - m.x; if (Math.abs(dx) < 2) dx = -m.face * d; g.globalAlpha = a * k; g.drawImage(once.canvas, Math.round(dx), Math.round(q.y - m.y + m.z)); } g.globalAlpha = a;
}
