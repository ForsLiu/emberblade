// What the 刺客's skills of BACKLOG 285 look like (docs/ART.md 匕首的动作, 刺客的技能特效, 捕兽夹): 蛇吻's green strike, 撒沙's fan of sand, the traps on the floor and on a foot, 箭雨 up and down. How he moves in them: knifeCards.ts.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { flyLift } from '../logic/fx';
import { arrowAt, holds, SHUT, STANDS, trapsBack, trapsNow, type Trap } from '../logic/traps';
import { lookBranch } from '../logic/branch';
import type { ArrowsProj, Hero } from '../logic/types';
import { g, px } from './gfx';
import { flush, rect } from './batch';
import { AIL_COL } from './numLook';
import { pot } from './hunterArts';
import { drawChase, stirs } from './chase';
import { chaseNext } from '../logic/chase';
import { fireBy } from '../logic/hunterArts';
import { toothed } from '../logic/hunterGear';

const RIM = '#8a7a8c', STEEL = '#b9c0cc', STEEL_LT = '#e6ebf2', STEEL_DK = '#6e7686', INK = '#0b0d18', STAR = '#fff6d8', GOLD = '#ffd36b', MOSS = '#86a35c', MOSS_DK = '#4a6b3a', WOOD_LT = '#c79a64', FLETCH = '#e0423a', FLETCH_DK = '#96222a';
/** Stable 0–1 noise. */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---- 捕兽夹
/** Its jaws `k` open (0 to 1), its middle at (`x`, `y`) on the floor. */
export function jaws(x: number, y: number, k: number): void {
  const r = 3 + Math.round(5 * k); rect(INK, x - r - 1, y - 4, 2 * r + 2, 7);
  rect(STEEL_DK, x - r, y - 1, 2 * r, 2); rect(STEEL, x - r, y - 1, 2 * r, 1);
  for (let i = -r; i < r; i += 3) { rect(STEEL_LT, x + i, y - 3, 1, 2); rect(STEEL_LT, x + i + 1, y + 1, 1, 1); }
  rect(MOSS, x - r - 1, y - 2, 2, 2); rect(MOSS, x + r - 1, y - 2, 2, 2); rect(MOSS_DK, x - r + 2, y + 1, 2, 1); rect(MOSS, x + r - 4, y + 1, 2, 1);
  rect(INK, x - 2, y - 2, 4, 3); rect('#4a4f5c', x - 2, y - 1, 4, 1); rect(GOLD, x - 1, y - 2, 2, 1);
  if (toothed()) { for (const s of [-1, 1]) { const v = s < 0 ? y - 4 : y + 2; rect(INK, x - r, v - 1, 2 * r, 3); rect(STEEL_DK, x - r + 1, v, 2 * r - 2, 1); for (let i = -r + 1; i < r; i += 4) { rect(INK, x + i - 1, v + (s < 0 ? -3 : 1), 4, 3); rect(STEEL, x + i, v + s, 2, 1); rect(STEEL_LT, x + i + (s < 0 ? 0 : 1), v + 2 * s, 1, 1); } } for (const s of [-1, 1]) { rect(INK, x + s * (r + 2) - 2, y - 2, 4, 4); rect(STEEL, x + s * (r + 2) - 1, y - 1, 2, 2); } } /* a hoop of its own close about it, the teeth on that (BACKLOG 305c: floating, they were a fence) */ // 灰林猎人 3 件 (BACKLOG 302): one more ring of teeth, outward
}
/** Shut round a leg: two jaws bowed in from the hinges, `r` px either side of it, their teeth points together; the leg shows between them. */
function shut(x: number, y: number, r: number): void {
  const bar = (o: number, c: [string, string]): void => { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const u = Math.round(r * [1, 1.08, 1, 0.85, 0.6, 0.3][i]) * s, w = i > 3 ? 3 : 2; rect(c[0], x + u - (s > 0 ? 0 : w - 1) - o, y - i * 2 - 1 - o, w + 2 * o, 2 + 2 * o); } };
  bar(1, [INK, INK]); rect(INK, x - r - 2, y, 2 * r + 5, 3); bar(0, [STEEL, STEEL]); rect(STEEL_DK, x - r - 1, y, 2 * r + 3, 1);
  for (const s of [-1, 1]) for (const i of [1, 3]) { const u = Math.round(r * (i > 1 ? 0.85 : 1.08)) * s; for (let k = 1; k <= 3; k++) rect(INK, x + u - s * (k + 1), y - i * 2 - 2, 1, 3); rect(STEEL_LT, x + (s > 0 ? u - 3 : u + 1), y - i * 2 - 1, 3, 1); }
  for (const s of [-1, 1]) { rect(MOSS, x + s * r - 1, y - 2, 3, 2); rect(MOSS_DK, x + s * r - 1, y, 3, 1); }
}
/** More of them than this are drawn with one fill a colour, and those farther off him than `FAR` px as a dark shape (docs/ART.md). */
const MANY = 12, FAR = 200;
/** Where his palms press on it, px ahead: from there it slides out as it opens (BACKLOG 289). */
const HAND = 20;
/** The next to leap cannot lie still (BACKLOG 305c): off the floor in short hops, two and a rest, px. */
const shiver = (): number => { const u = (game.atime * 1.6) % 1; return u < 0.5 ? Math.round(4 * Math.abs(Math.sin(u * Math.PI * 4))) : 0; };
/** A 营火 will lay it again: an ember on either hinge, going bright and dim (BACKLOG 305c: how far the fire reaches could not be told). */
function glows(x: number, y: number, at: number): void { const on = Math.sin(game.atime * 5 + at) > 0; for (const s of [-1, 1]) { rect(INK, x + s * 9 - 2, y - 6, 4, 4); rect(on ? '#ffb347' : '#d8571e', x + s * 9 - 1, y - 5, 2, 2); } }
/** On the floor, under every warning: each open or opening, going pale in turns in its last two seconds. */
export function drawTraps(cam: number): void {
  const all = trapsNow(), back = trapsBack(); if (!all.length && !back.length) return; const h = W.hero, many = all.length > MANY, going: Trap[] = [], next = chaseNext()?.q;
  const one = (q: Trap): void => { const u = clamp(q.t / q.S.set, 0, 1), x = Math.round(q.x - cam - q.dir * Math.max(0, q.S.ahead - HAND) * (1 - u) ** 2), y = Math.round(q.y) - stirs(q) - (q === next ? shiver() : 0); if (many && h && Math.abs(q.x - h.x) > FAR) { rect(INK, x - 9, y - 3, 18, 5); rect(STEEL_DK, x - 8, y - 1, 16, 1); } else if (q.S.blast) pot(q, x, y, u); else jaws(x + (q === next && Math.floor(game.atime * 24) % 2 ? 1 : 0), y, q === next ? 0.75 + 0.25 * Math.abs(Math.sin(game.atime * 16)) : q.t >= q.S.set ? 1 : u); if (u >= 1 && fireBy(q.x, q.y)) glows(x, y, q.x); };
  for (const q of all) if (q.leap) { if (!many) rect(INK, Math.round(q.x - cam) - 6, Math.round(q.y) - 1, 12, 3); } else if (q.slide) { if (!many) rect(INK, Math.round(q.x - cam) - 7, Math.round(q.y) + 1, 14, 2); } else if (!q.bit) { if (q.S.time - q.t < 2 && Math.floor(q.t * 6) % 2) going.push(q); else one(q); }
  flush(g); if (back.length) { g.globalAlpha = 0.55; for (const { q, left } of back) { const x = Math.round(q.x - cam), y = Math.round(q.y); if (q.S.blast) pot({ ...q, lit: undefined }, x, y, 0); else if (!q.bit || !holds(q)) jaws(x, y, 0.8 * clamp(1 - left / 2, 0, 1)); } flush(g); g.globalAlpha = 1; } /* (by a 营火: about to be there again, BACKLOG 296) */ if (going.length) { g.globalAlpha = 0.35; going.forEach(one); flush(g); g.globalAlpha = 1; }
}
/** Over everybody: those that have shut, on the foot till they let go. */
export function drawBites(cam: number): void {
  for (const q of trapsNow()) if (q.bit) { const m = q.bit.m, on = holds(q), a = on ? 1 : clamp((SHUT - (q.t - q.bit.at)) / 0.2, 0, 1); if (a <= 0) continue; g.globalAlpha = a; shut(Math.round((on ? m.x : q.x) - cam), Math.round((on ? m.y - m.z - flyLift(m) + (flyLift(m) ? 6 : 0) : q.y) + 1), on ? clamp(Math.round(m.w * 0.42), 7, 11) : 7); flush(g); g.globalAlpha = 1; }
}

// ---- 箭雨
/** One arrow, its point at the origin, coming along +x. */
export function arrow(len = 14, /** where to, if not on the picture */ to: (x: number, y: number, w: number, h: number, c: string) => void = px): void { const px = to; px(-len, 1, len - 1, 1, INK); px(-len + 1, 0, len - 3, 1, WOOD_LT); px(-3, -1, 2, 3, STEEL); px(-1, 0, 2, 1, STEEL_LT); px(-len - 1, -1, 4, 1, FLETCH); px(-len, 1, 4, 1, FLETCH_DK); px(-len - 1, 0, 1, 1, FLETCH); }
/** 箭雨's, falling: longer and twice as thick, or it is a hair (BACKLOG 305c). */
function stout(): void { px(-19, -1, 18, 4, INK); px(-18, 0, 14, 2, WOOD_LT); px(-5, -2, 4, 6, INK); px(-5, -1, 3, 4, STEEL); px(-2, 0, 2, 2, STEEL_LT); px(-20, -2, 6, 2, FLETCH); px(-20, 2, 6, 2, FLETCH_DK); }
/** How long one is seen on its way down, s: several at a time. */
const SKY = 0.4;
/** How long before one comes down its spot shows, s. */
const SPOT = 0.34;
/** Under every warning: a small dark spot where each will come down, no ring about it; those that struck nobody standing in the floor. */
export function drawArrowSpots(p: ArrowsProj, cam: number): void {
  for (let i = 0; i < p.R.n; i++) {
    const q = arrowAt(p, i), x = Math.round(q.x - cam), y = Math.round(q.y), left = q.at - p.t;
    if (left > 0) { const u = 1 - left / SPOT; if (u <= 0) continue; const w = 3 + Math.round(6 * u); g.globalAlpha = 0.6 * u; px(x - w - 1, y - 2, w * 2 + 2, 5, RIM); px(x - w + 1, y - 3, w * 2 - 2, 7, RIM); g.globalAlpha = 0.6 + 0.4 * u; px(x - w, y - 1, w * 2, 3, INK); px(x - w + 2, y - 2, Math.max(1, w * 2 - 4), 5, INK); g.globalAlpha = 1; } // a pale edge, or it is lost on the dark boards (BACKLOG 305c)
    else if (!p.on.has(i) && -left < STANDS) { g.save(); g.globalAlpha = clamp((STANDS + left) / 0.2, 0, 1); g.translate(x, y); g.rotate(Math.PI / 2 - p.face * 0.3); stout(); g.restore(); }
  }
}
/** Over everybody: those on their way down, slantwise from his side. */
export function drawArrows(cam: number): void {
  for (const p of W.projs) if (p.k === 'arrows') for (let i = p.n; i < p.R.n; i++) {
    const q = arrowAt(p, i), u = 1 - (q.at - p.t) / SKY; if (u < 0) break; g.save(); g.translate(Math.round(q.x - cam - p.face * 130 * (1 - u)), Math.round(q.y - 420 * (1 - u))); g.rotate(Math.PI / 2 - p.face * 0.3); g.globalAlpha = 0.35; px(-62, -1, 40, 3, GOLD); g.globalAlpha = 0.9; px(-52, 0, 34, 1, STAR); g.globalAlpha = 1; stout(); g.restore();
  }
}
/** The bow up at the sky, bent till they are gone, and the handful of them going up. */
function drawBow(h: Hero, cam: number): void {
  const at = h.move!.rainOf!.t, t = h.mt, end = clamp((t - at - 0.14) / 0.1, 0, 1); if (end >= 1) return; const pull = t < at ? clamp(t / at, 0, 1) : 0, x = Math.round(h.x + h.face * 9 - cam), y = Math.round(h.y - 42) /* clear of his face (BACKLOG 305c) */;
  if (lookBranch() !== 'hunter') { g.save(); g.translate(x, y); g.scale(h.face, 1); g.rotate(-1.15); g.globalAlpha = 1 - end; const b = 4 + 4 * pull; // (along +x: where it aims)
  for (const [w, c] of [[4, INK], [2, WOOD_LT]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-b, -15); g.quadraticCurveTo(b + 2, 0, -b, 15); g.stroke(); }
  g.strokeStyle = STAR; g.lineWidth = 1; g.beginPath(); g.moveTo(-b, -15); g.lineTo(-b - 10 * pull, 0); g.lineTo(-b, 15); g.stroke();
  if (t < at) for (const a of [-0.3, 0, 0.3]) { g.save(); g.translate(-b - 10 * pull, 0); g.rotate(a); g.translate(22, 0); arrow(18); g.restore(); }
  g.restore(); } // (a 猎人's own is in his hand: hunterOutfit.ts)
  if (t >= at) { const u = (t - at) / 0.16; if (u < 1) for (let i = 0; i < 5; i++) { const a = -1.15 + (i - 2) * 0.1; g.save(); g.translate(x + h.face * Math.cos(a) * 210 * u, y + Math.sin(a) * 210 * u); g.scale(h.face, 1); g.rotate(a); g.globalAlpha = 0.5; px(-30, 0, 18, 1, GOLD); g.globalAlpha = 1; arrow(); g.restore(); } }
}
// ---- 蛇吻, 撒沙
/** A bent green light out along his arm, at its end two small tooth marks side by side; drops off the blade in a line. */
function drawFang(h: Hero, cam: number): void {
  const H = h.move!.hits![0], u = (h.mt - H.t + 0.005) / 0.17, by = W.ents.filter((m) => m.kind !== 'prop' && !m.remove && Math.abs(m.y - h.y) <= H.box[2] && (m.x - h.x) * h.face > 0).map((m) => Math.abs(m.x - h.x)), r = Math.max(24, Math.min(H.box[1], ...by)); /* as far as whom it has bitten */ if (u < 0 || u > 1) return; const x0 = h.x - cam, y0 = h.y - 17, a = 1 - u * u, col = AIL_COL.poison;
  for (const [w, c, k] of [[7, '#3c5a1e', 0.7], [4, col, 1], [1.5, '#f0ffc4', 1]] as const) { g.globalAlpha = a * k; g.strokeStyle = c; g.lineWidth = w * (1 - 0.6 * u); g.beginPath(); g.moveTo(x0 + h.face * (10 + 16 * u), y0 + 3); g.quadraticCurveTo(x0 + h.face * r * 0.62, y0 + 11, x0 + h.face * r, y0 - 9); g.stroke(); }
  const fx = Math.round(x0 + h.face * (r + 1)), fy = Math.round(y0 - 13); g.globalAlpha = Math.min(1, a * 1.5); for (const d of [-4, 2]) { px(fx + d - 1, fy - 1, 4, 8, INK); px(fx + d, fy, 2, 4, '#f0ffc4'); px(fx + d, fy + 4, 1, 2, col); }
  for (let i = 0; i < 5; i++) px(x0 + h.face * (14 + i * 9 * (0.6 + u)), y0 - 4 + i * 1.5 + 14 * u * u, 2, 2, col); g.globalAlpha = 1;
}
/** The flick of the wrist after it: the poison off the blade in one line. */
function drawDrops(h: Hero, cam: number): void {
  const u = (h.mt - h.move!.hits![0].t - 0.09) / 0.2; if (u <= 0 || u >= 1) return; g.globalAlpha = 1 - u * u;
  for (let i = 0; i < 7; i++) { const d = 19 + (4 + i * 5 + hash(i, 13) * 6) * (0.4 + 1.1 * u), z = 34 - i * 2 - hash(i, 17) * 7 - (22 + 16 * hash(i, 19)) * u * u; px(h.x + h.face * d - cam - 1, h.y - Math.max(1, z) - 1, i % 3 ? 2 : 3, 3, INK); px(h.x + h.face * d - cam - 1, h.y - Math.max(1, z), 2, 2, AIL_COL.poison); } g.globalAlpha = 1;
}
/** A handful of grass let fall over the trap. */
function drawGrass(h: Hero, cam: number): void {
  const u = (h.mt - h.move!.trap!.t - 0.05) / 0.24; if (u <= 0 || u >= 1) return; const x0 = h.x + h.face * h.move!.trap!.ahead - cam;
  for (let i = 0; i < 16; i++) { const x = x0 + (hash(i, 5) - 0.5) * 24, y = h.y - 15 * Math.max(0, 1 - u * (1.2 + hash(i, 9))) - 2 + (i % 3); px(x - 1, y - 1, 5, 3, INK); px(x, y, i % 3 ? 3 : 4, 2, i % 3 ? MOSS : MOSS_DK); }
}
/** 营火: the breath he blows on it, from his mouth down to the logs, and the sparks it sends up (BACKLOG 305c). */
function drawPuff(h: Hero, cam: number): void {
  const F = h.move!.fire!, u = (h.mt - F.t + 0.09) / 0.2; if (u <= 0 || u >= 1) return; const x0 = h.x + h.face * 13 - cam, y0 = h.y - 21, x1 = h.x + h.face * (F.ahead + 2) - cam, y1 = h.y - 7;
  for (let i = 0; i < 7; i++) { const v = u * 1.7 - i * 0.1; if (v <= 0 || v >= 1) continue; const s = 1 + Math.round(3 * v), k = (i % 3 - 1) * 5 * v, x = Math.round(x0 + (x1 - x0) * v - k * h.face), y = Math.round(y0 + (y1 - y0) * v + k * 0.6); rect(i % 2 ? '#c8ccd8' : '#8f93a6', x, y, s, 1); }
  if (u > 0.45) for (let i = 0; i < 9; i++) { const v = (u - 0.45) / 0.55; rect(i % 2 ? '#ffe9a8' : '#ff9a3a', Math.round(x1 + (hash(i, 3) - 0.5) * 34 * v), Math.round(y1 - 26 * v * (0.4 + hash(i, 5))), 2, 2); } flush(g);
}
/** A fan of grains from the floor up into their faces, thinning out. */
function drawSand(h: Hero, cam: number): void {
  const H = h.move!.hits![0], u = (h.mt - H.t + 0.02) / 0.26; if (u < 0 || u > 1) return; const r = H.box[1], out = 1 - (1 - Math.min(1, u * 1.6)) ** 2, a = Math.min(1, (1 - u) * 2);
  for (const [v, k] of [[0, 0.16], [1, 0.14], [2, 0.12]] as const) { g.globalAlpha = a * k; g.fillStyle = AIL_COL.blind; g.beginPath(); g.moveTo(h.x + h.face * 12 - cam, h.y - 12); const e = r * out * (1 - 0.14 * v); g.lineTo(h.x + h.face * e * 0.82 - cam, h.y - 48 + 7 * v); g.quadraticCurveTo(h.x + h.face * e * 1.12 - cam, h.y - 27, h.x + h.face * e * 0.9 - cam, h.y - 3 - 4 * v); g.fill(); }
  g.globalAlpha = a; for (let i = 0; i < 60; i++) { const d = 14 + (r - 14) * out * (0.25 + 0.75 * hash(i, 3)), q = (d - 14) / (r - 14), z = 12 + q * (hash(i, 7) * 40 - 8) - 10 * u * u, s = 1 + (i % 3 ? 0 : 1); rect(i % 4 === 0 ? '#efe0bd' : i % 4 === 1 ? '#8f7a52' : AIL_COL.blind, Math.round(h.x + h.face * d - cam), Math.round(h.y - z + (hash(i, 11) - 0.5) * 14 * q), s, s); }
  flush(g); g.globalAlpha = 1;
}
/** Over everybody: what is on its way, and what comes out of his hands. */
export function drawTrapSkills(cam: number): void {
  drawBites(cam); drawChase(cam); /* 299 */ drawArrows(cam); const h = W.hero; if (!h || h.state !== 'move' || !h.move) return;
  if (h.mkey === 'campfire') { drawPuff(h, cam); return; } if (h.mkey === 'fang') { drawFang(h, cam); drawDrops(h, cam); } else if (h.move.trap) drawGrass(h, cam); else if (h.mkey === 'sand') drawSand(h, cam); else if (h.move.rainOf) drawBow(h, cam);
}
/** Sand in its eyes: it rocks from side to side, px. */
export const reels = (e: { anim: number }): number => Math.round(Math.sin(game.atime * 8 + e.anim * 0.01) * 1.6);
