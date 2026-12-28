// What a 召唤师's own gear looks like at work (BACKLOG 267, docs/ART.md 套装和史诗的特效·魔法师的; the rules: logic/summonGear.ts): 音叉's hum along the line and its two turns
// round the ankles of whoever is drawn along; 共鸣宝珠's knots where lines cross, plucked as a skill goes out; 引路灯's mote of light on his shoulder; a rope collar on every 精灵 of
// 立约人, and what a big one of three has more than a small one (the rest of them: render/spirits.ts). No random number is asked for.
import { crossings, dragged, holdK, lampNow, orbBurst, orbHeld } from '../logic/summonGear';
import { linesNow, trading } from '../logic/bond';
import { netNow } from '../logic/resonate';
import { extraBig } from '../logic/extraHit';
import { game, W } from '../logic/state';
import type { Spirit } from '../logic/spirits';
import type { Hero, Mon } from '../logic/types';
import { g, px } from './gfx';

const LEAF = '#3fcf6e', LEAF_LT = '#a8f0b8', STAR = '#fff6d8', GOLD = '#ffd36b', IVORY = '#efe3c8', IVORY_DK = '#bdb4a0', STRAW = '#c9b37a', STRAW_DK = '#8f7c4a', INK = '#10142a';
const FIRE = '#ff8a2a', LAMP = '#ffb347', ICE = '#bcd7ff', ICE_DK = '#7fa3dc', FROST = '#eef5ff', CORN = '#e6d98a', INDIGO = '#2b2f63', STONE = '#a9a5b0', STONE_DK = '#504c5c', MOSS = '#5f7f4a';

/** Round its neck, in its own picture's units: a turn of straw rope; an emerald knot more on a big one. `x`, `y`: its top, `h` px long. */
export function collar(q: Spirit, x: number, y: number, h: number, flat = false): void {
  if (!q.bound || holdK() >= 1) return; const big = q.n > 1;
  if (flat) { px(x, y, h, 2, STRAW); for (let i = 1; i < h; i += 3) px(x + i, y + 1, 1, 1, STRAW_DK); } else { px(x, y, 2, h, STRAW); for (let i = 1; i < h; i += 2) px(x + 1, y + i, 1, 1, STRAW_DK); }
  if (big) { const X = flat ? x + (h >> 1) : x, Y = flat ? y : y + h - 2; px(X - 1, Y, 3, 2, LEAF); px(X, Y - 1, 1, 4, LEAF); px(X, Y, 1, 1, LEAF_LT); }
}
/** What a big one has more: the flames of its back one sail; ice hanging from its belly, blown back; five feathers; three stones' worth of shoulders. Under the body or over it (`over`). */
export function grown(q: Spirit, over: boolean): void {
  if (q.n < 2) return; const f = game.atime * 9 + q.cast;
  if (q.M.kind === 'salamander' && !over) for (const [i, x0] of [-9, -4, 1, 6].entries()) { const h = [8, 13, 11, 7][i] + Math.round(1.5 * Math.sin(f + i * 1.7)); for (let v = 0; v < h; v++) { const q = v / h, w = q < 0.25 ? 5 : q < 0.5 ? 4 : q < 0.75 ? 2 : 1, x = x0 - Math.round(q * q * 5); px(x, -7 - v, w, 1, FIRE); if (q < 0.55) px(x + 1, -7 - v, Math.max(1, w - 2), 1, q < 0.25 ? GOLD : LAMP); } } // four points raked back, their hollows between them (BACKLOG 273: one row of bars was a stack of blocks)
  if (q.M.kind === 'wolf' && over && !(q.act && q.act.t >= q.M.wind)) for (const [x, n] of [[-6, 4], [-1, 5], [4, 4]] as const) for (let k = 0; k < n; k++) { px(x - k * 1.5, -8 + k, k < 2 ? 4 : k < 4 ? 3 : 2, 1, k === n - 1 ? FROST : k ? ICE : ICE_DK); } // short, slanting back like those on it: four long ones upright were a fence before its legs (BACKLOG 272)
  if (q.M.kind === 'bird' && !over) for (const [x, h] of [[-4, 3], [6, 3]] as const) { px(x, -10 - h, 1, h + 1, CORN); px(x, -11 - h, 1, 2, INDIGO); }
  if (q.M.kind === 'golem' && over && q.t > 0.24) for (const x of [-13, 9]) { px(x, -37, 7, 6, STONE); px(x + 5, -37, 2, 6, STONE_DK); px(x, -32, 7, 1, STONE_DK); px(x, -37, 5, 1, MOSS); }
}

/** Under the actors: the two tracks of whoever is drawn along. */
export function drawDragTracks(cam: number): void {
  let q: Path2D | null = null; for (const m of W.ents) { const v = dragged(m); if (!v) continue; q ??= new Path2D(); const l = Math.min(34, Math.hypot(v.x, v.y) * 0.22), d = Math.hypot(v.x, v.y) || 1; if (l < 3) continue; const w = Math.max(5, m.w * 0.4) /* one on each side of its way: straight behind it, it hid them (BACKLOG 272) */; for (const o of [-1, 1]) { const x = m.x - cam - (v.y / d) * o * (w + 3), y = m.y + (v.x / d) * o * w * 0.5; q.moveTo(x, y); q.lineTo(x - (v.x / d) * l, y - (v.y / d) * l); } }
  if (!q) return; const a = g.globalAlpha; g.lineCap = 'butt'; g.globalAlpha = a * 0.8; g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(q); g.strokeStyle = LEAF; g.lineWidth = 1.5; g.stroke(q); g.globalAlpha = a;
}
/** Two turns of line round the ankles of `m`. */
function ankles(q: Path2D, m: Mon, cam: number): void { const x = m.x - cam, y = m.y - m.z, w = Math.max(5, m.w * 0.36); for (const [v, k] of [[-3, 1], [-7, 0.85]] as const) { q.moveTo(x + w * k, y + v); q.ellipse(x, y + v, w * k, 2.2, 0, 0, Math.PI * 2); } }
/** How long a crossing is seen going off, s; how many knots, how many going off are drawn: in 共鸣核心 there are dozens in a heap. */
const PLUCK = 0.24, KNOTS = 12, NET_KNOTS = 5, STRINGS = 6;
/** The first `n` of `l` that lie `px` apart. */
function apart(l: readonly { x: number; y: number }[], n: number, px: number): { x: number; y: number }[] { const out: { x: number; y: number }[] = []; for (const p of l) { if (out.length >= n) break; if (out.every((q) => Math.hypot(p.x - q.x, (p.y - q.y) * 2) >= px)) out.push(p); } return out; }
/** Over the actors, after the lines. */
export function drawSummonGear(cam: number): void {
  const h = W.hero; if (!h) return; const a = g.globalAlpha;
  const held = W.ents.filter((m) => dragged(m)); if (held.length) { const q = new Path2D(); for (const m of held) ankles(q, m, cam); g.strokeStyle = LEAF; g.lineWidth = 2; g.stroke(q); g.strokeStyle = LEAF_LT; g.lineWidth = 0.8; g.stroke(q); }
  if (!orbHeld()) return;
  const B = orbBurst(), u = (game.atime - B.at) / PLUCK, on = u >= 0 && u < 1;
  if (!trading(h)) { const q = new Path2D(), c = new Path2D(); for (const p of apart(crossings(linesNow()), netNow() ? NET_KNOTS : KNOTS, netNow() ? 24 : 9)) { const x = Math.round(p.x - cam), y = Math.round(p.y - 11); q.rect(x - 2, y - 1, 5, 3); q.rect(x - 1, y - 2, 3, 5); c.rect(x - 1, y - 1, 2, 2); } g.fillStyle = LEAF; g.fill(q); g.fillStyle = LEAF_LT; g.fill(c); }
  if (on) { // plucked: the string swings to and fro where it was knotted, the floor rings as far as it struck
    const ring = new Path2D(), string = new Path2D(), r = (W.D.epics.chorusOrb.r as number) * extraBig(), k = Math.min(1, u * 2.5);
    for (const p of apart(B.pts, STRINGS, 26)) { const x = p.x - cam, y = p.y; ring.moveTo(x + r * k, y); ring.ellipse(x, y, r * k, r * 0.35 * k, 0, 0, Math.PI * 2); const w = 9 * (1 - u) * Math.cos(u * 14); string.moveTo(x - 16, y - 11); string.quadraticCurveTo(x, y - 11 + w * 2, x + 16, y - 11); }
    g.globalAlpha = a * 0.7 * (1 - u); g.strokeStyle = LEAF; g.lineWidth = 2; g.stroke(ring); g.globalAlpha = a * (1 - u * u); g.lineWidth = 3; g.stroke(string); g.strokeStyle = STAR; g.lineWidth = 1; g.stroke(string);
  }
  g.globalAlpha = a;
}

/** 引路灯's light sitting on his shoulder at (`x`, `y`), in the hero's own units (render/heroSprite.ts): the fuller, the brighter; it winks at each sweep, and hops as it gives. */
export function shoulderLight(h: Hero, x: number, y: number): void {
  const L = lampNow(h); if (!L) return; const a = g.globalAlpha, hop = L.healed < 0.35 ? Math.sin((L.healed / 0.35) * Math.PI) * 9 : 0, lit = L.swept < 0.12 || L.healed < 0.35, f = Math.sin(game.atime * (hop ? 40 : 7)) > 0 ? 1 : 0, Y = Math.round(y + 3 - hop);
  const r = 4 + Math.round(L.full * 4) + (lit ? 2 : 0); for (const [k, c, o] of [[r, GOLD, 0.14], [r - 2, IVORY, 0.2]] as const) { g.globalAlpha = a * (o + 0.2 * L.full); px(x - k, Y - (k >> 1), k * 2, k, c); px(x - (k >> 1), Y - k, k, k * 2, c); }
  g.globalAlpha = a; px(x - 2, Y - 2, 5, 5, INK); for (const s of [-1, 1]) { const at = (d: number, w: number): number => (s < 0 ? x - d - w + 1 : x + d); px(at(2, 3), Y - 3 - f, 3, 2, IVORY_DK); px(at(3, 3), Y - 5 - f, 3, 3, IVORY); }
  px(x - 1, Y - 2, 3, 5, GOLD); px(x - 2, Y - 1, 5, 3, GOLD); /* gold however full: ivory was lost on his white hair (BACKLOG 272) */ px(x - 1, Y - 1, 2, 2, lit ? '#ffffff' : STAR);
}
