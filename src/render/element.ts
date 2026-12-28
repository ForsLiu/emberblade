// 火球 and 冰锥 in the air (BACKLOG 250, docs/ART.md 魔法师的技能特效; the rules: logic/element.ts): fire in lamp orange with a heart of star
// gold, ice in pale blue white; no ink line and no cold cyan.
import { halfMark } from './chronoGear';
import { SCORCH } from '../logic/element';
import { clamp } from '../logic/util';
import type { BallProj, DartProj } from '../logic/types';
import { threeEdges } from './elementGear';
import { g, px } from './gfx';
import { stamp } from './stamp';

const FIRE = '#ff8a2a', FIRE_DK = '#c4501a', LAMP = '#ffb347', GOLD = '#ffd36b', STAR = '#fff6d8', SMOKE = '#6a5f6c', CHAR = '#1c1416', ICE = '#bcd7ff', ICE_DK = '#7fa3dc', FROST = '#eef5ff';
/** A disc of whole pixels. */
function disc(x: number, y: number, r: number, c: string): void { for (let v = -Math.floor(r); v <= Math.floor(r); v++) { const u = Math.round(Math.sqrt(Math.max(0, r * r - v * v))); if (u) px(x - u, y + v, u * 2, 1, c); } }

/** 火球: 14 px of fire rolling on, black smoke behind it. */
export function drawBall(p: BallProj, cam: number): void {
  if (p.out !== null) return;
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z), a = g.globalAlpha, f = p.face, k = Math.floor(p.t * 14), grow = Math.min(1, 0.5 + p.t * 5) * p.big;
  for (let i = 5; i > 0; i--) { const u = (p.t * 2.2 + i / 5) % 1, s = 3 + Math.round(u * 5); g.globalAlpha = a * 0.55 * (1 - u); px(x - f * (6 + u * 30) - (s >> 1), y - 2 - u * 12 - (s >> 1) + (i % 2) * 3, s, s, SMOKE); } g.globalAlpha = a;
  for (let i = 0; i < 4; i++) { const d = 7 + ((k + i * 2) % 5) * 2.4; px(x - f * d - 1, y - 4 + i * 3 - ((k + i) % 2), 4, 2, i % 2 ? FIRE : FIRE_DK); } // the tongues it trails
  disc(x, y, 7 * grow, FIRE_DK); disc(x, y - 0.5, 6.2 * grow, FIRE); disc(x + f, y, 4.4 * grow, LAMP); disc(x + f * 2, y, 2.4 * grow, GOLD); px(x + f * 2 - 1, y - 1, 2, 2, STAR);
  const q = k % 4; threeEdges(p.cast, x, y, 11 * grow, 9 * grow, p.t); px(x + [-4, 2, 3, -3][q], y + [-4, -5, 3, 4][q], 2, 2, FIRE_DK); // a darker lump going round: it rolls
}
/** Where it went off: the floor scorched in a ring, going out. */
export function drawScorch(p: BallProj, cam: number): void {
  if (p.out === null) return; const a = g.globalAlpha, u = clamp(p.out / SCORCH, 0, 1), r = p.B.blast.r * p.big * 0.62, x = p.x - cam;
  g.globalAlpha = a * 0.42 * (1 - u * u); g.strokeStyle = CHAR; g.lineWidth = 7; g.beginPath(); g.ellipse(x, p.y, r, r * p.B.blast.yScale, 0, 0, Math.PI * 2); g.stroke();
  g.globalAlpha = a * (1 - u); for (let i = 0; i < 6; i++) { const q = i * 1.05 + 0.3; if ((i + Math.floor(p.out * 9)) % 3) px(Math.round(x + Math.cos(q) * r), Math.round(p.y + Math.sin(q) * r * p.B.blast.yScale - 2), 2, 2, i % 2 ? FIRE : LAMP); } g.globalAlpha = a;
}
/** 冰锥, one of three: long, see-through, frost at its tail; a piece shorter for each it went through. */
export function drawDart(p: DartProj, cam: number): void {
  if (p.extra || p.half) { halfMark(p, Math.round(p.x - cam) - p.face * 8, Math.round(p.y - p.z)); const l = Math.max(13, 24 - p.hit.size * 3), f = p.face, lag = p.extra ? 26 * ((p.y * 0.137) % 1) * clamp(1 - p.t / 0.18, 0, 1) : 0; /* off one after another, not as a ladder */ g.save(); g.translate(Math.round(p.x - cam - f * lag), Math.round(p.y - p.z)); stamp(`shard${f}|${l}`, 'kept', [-32, -5, 64, 10], () => piece(f, l)); g.restore(); return; } // a dozen of them at once (天气房, BACKLOG 266; 钟楼 5 件, BACKLOG 268): painted once
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z), a = g.globalAlpha, f = p.face, l = Math.max(13, 24 - p.hit.size * 3), at = (d: number, w: number): number => (f > 0 ? x - d - w : x + d);
  g.globalAlpha = a * 0.5; for (let i = 0; i < 4; i++) px(at(l + 2 + i * 5, 3), y - 1 + ((i + Math.floor(p.t * 20)) % 3) - 1, 3 - (i >> 1), 1, i % 2 ? ICE : FROST);
  // a cone: broad and broken off behind, running out to a point; each `d` px back from the tip
  for (let d = 0; d < l; d++) { const w = Math.min(7, 1 + 2 * Math.floor(d / 4)), t = w >> 1; g.globalAlpha = a * 0.85; px(at(d, 1), y - t, 1, w, ICE_DK); if (w > 2) px(at(d, 1), y - t, 1, w - 2, ICE); g.globalAlpha = a; px(at(d, 1), y - (t >> 1), 1, 1, FROST); }
  g.globalAlpha = a * 0.85; px(at(l, 2), y - 3, 2, 2, ICE); px(at(l, 3), y + 1, 3, 2, ICE_DK); g.globalAlpha = a; threeEdges(p.cast, x - f * (l >> 1), y, l / 2 + 2, 5, p.t);
}
/** A piece of the wall, its tip at the origin, flying `f`: the icicle's shape, `l` px long. */
function piece(f: number, l: number): void {
  const a = g.globalAlpha, at = (d: number, w: number): number => (f > 0 ? -d - w : d);
  for (let d = 0; d < l; d++) { const w = Math.min(7, 1 + 2 * Math.floor(d / 4)), t = w >> 1; g.globalAlpha = a * 0.85; px(at(d, 1), -t, 1, w, ICE_DK); if (w > 2) px(at(d, 1), -t, 1, w - 2, ICE); g.globalAlpha = a; px(at(d, 1), -(t >> 1), 1, 1, FROST); }
  g.globalAlpha = a * 0.5; px(at(l + 2, 3), -1, 3, 1, FROST); px(at(l + 6, 2), 1, 2, 1, ICE); g.globalAlpha = a;
}
