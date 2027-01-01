// 「戈德温的盾」 (BACKLOG 317, docs/ART.md 戈德温, 物件·转靶, 墙头): 戈德温 upright behind a wooden sword; the 转靶, its beam turning about the post with a target at one end and a sack with a cross face at the other;
// the end of a wall the 草人 are pushed against. The yard itself: render/yard.ts, the door: render/train.ts, the 草人: render/knifeYard.ts.
import { ROOM } from '../logic/consts';
import { game } from '../logic/state';
import { sackNow } from '../logic/shieldYard';
import type { Mon } from '../logic/types';
import { bitmap, figure, limb, tone, WARM_LINE, type Ramp } from './figure';
import { ell, g, px } from './gfx';

/** Plate gone dull, a beard like ivory, wood: no gold of the church, none of the hero's starlight. */
const PLATE: Ramp = ['#9a9ca6', '#6c6e7a', '#444652'], PALE = '#b4b2ac', BEARD: Ramp = ['#f0ead8', '#d4ccb6', '#a49a84'], SKIN = '#d0a07c', SKIN_D = '#9c6e54', WOOD: Ramp = ['#a07848', '#745230', '#4a321e'], INK = '#1a1420', CLOTH = '#4a4038';
const now = (): number => (game.frozen ? 0 : game.atime);

/** 戈德温 (about 40), facing right: straight as a post, both hands on the pommel of a practice sword. `bow`: how far he inclines as he speaks; `ear`: he turns his head to hear. */
export function godwin(bow = 0, ear = false): void {
  const b = Math.round(Math.sin(now() * 1.5) * 0.5), lean = Math.round(bow * 3), dip = Math.round(bow * 2);
  for (const x of [-4, 2]) { tone(x - 1, -13, 5, 11, PLATE); px(x - 1, -9, 5, 1, PLATE[2]); px(x - 2, -2, 7, 2, PLATE[2]); px(x - 2, -2, 3, 1, PLATE[0]); ell(x + 1, -12, 2.5, 2, PLATE[0]); } // greaves, knees, heels together
  tone(-6, -17 + b, 12, 6, PLATE); px(-6, -14 + b, 12, 1, PLATE[2]); px(-6, -18 + b, 12, 2, CLOTH); // tassets, the belt
  tone(-7 + (lean >> 1), -30 + b + dip, 14, 13, PLATE); px(-6 + (lean >> 1), -20 + b + dip, 12, 1, PLATE[2]); // the breastplate
  px(5 + lean, -24 + b + dip, 1, 4, PLATE[0]); px(-5 + lean, -21 + b + dip, 2, 1, PLATE[2]); // old dents
  const hx = 1 + lean, hy = -35 + b + dip;
  ell(hx - 1, hy, 4, 4.5, SKIN); px(hx - 5, hy - 2, 3, 5, BEARD[1]); px(hx - 5, hy - 5, 7, 2, BEARD[0]); px(hx - 4, hy - 6, 5, 1, BEARD[1]); // thin white hair, cropped
  if (ear) { px(hx - 1, hy - 1, 2, 3, SKIN_D); px(hx - 1, hy, 1, 1, SKIN); px(hx + 3, hy - 1, 1, 1, INK); } else { px(hx - 3, hy, 1, 2, SKIN_D); px(hx, hy - 2, 4, 1, BEARD[0]); px(hx + 1, hy - 1, 1, 1, INK); px(hx + 3, hy - 1, 1, 1, INK); px(hx + 4, hy, 1, 2, SKIN); }
  px(-6 + lean, -32 + b + dip, 12, 3, PLATE[1]); px(-6 + lean, -32 + b + dip, 12, 1, PLATE[0]); // the gorget, the beard over it
  bitmap(hx - 4, hy + 1, ['..aaaaaa', '.aaaaaab', '.aaaaabb', 'aaaabaab', 'aaabaaab', '.aabaabb', '...aabb.', '....ab..'], { a: BEARD[0], b: BEARD[1] }); px(hx + 1, hy + 2, 2, 1, '#8a5a4a');
  for (const s of [-1, 1]) { const x = s * 7 + (lean >> 1); ell(x, -28 + b + dip, 4, 3.5, PLATE[1]); ell(x - 1, -29 + b + dip, 3, 2, PLATE[0]); px(x - 3, -26 + b + dip, 7, 1, PLATE[2]); } // pauldrons
  // the wooden sword upright before him, both hands on it
  px(8, -16, 4, 15, WOOD[1]); px(8, -16, 2, 15, '#c49a64'); px(9, -1, 2, 1, WOOD[1]); px(4, -18, 12, 3, WOOD[1]); px(4, -18, 12, 1, '#c49a64'); px(9, -25, 2, 7, WOOD[2]);
  limb(-7 + (lean >> 1), -26 + b + dip, -7, -18 + b, 4, 4, PLATE); limb(-7, -18 + b, 7, -20, 4, 3, PLATE); bitmap(-4 + (lean >> 1), -25 + b + dip, ['ppppp', 'ppppp', '.ppp.', '..p..'], { p: PALE }); /* where an emblem was */ limb(7 + (lean >> 1), -26 + b + dip, 9, -23, 4, 3, PLATE); px(7, -25, 6, 3, SKIN); px(7, -23, 6, 1, SKIN_D); px(8, -22, 5, 3, SKIN); px(8, -20, 5, 1, SKIN_D); /* one hand over the other on the hilt */
}
const him = {}, post = {}, end = {};

const SACK: Ramp = ['#c8a878', '#9a7a50', '#66492e'], RED = '#a8402e', IVORY = '#e8dcc0', IRON = '#5a5c68', PATCH = '#5c6a86';
/** The target, its face turned `w` (1: full, 0: on edge). */
function target(x: number, y: number, w: number): void {
  const r = Math.max(1.5, 7 * Math.abs(w)); ell(x, y, r, 7, WOOD[2]); ell(x, y, Math.max(1, r - 1), 6, IVORY); if (r > 3) { ell(x, y, r * 0.62, 4.2, RED); ell(x, y, r * 0.3, 2, IVORY); px(x - 1, y - 7, 1, 4, WOOD[2]); px(x, y - 4, 1, 3, WOOD[2]); px(x + r - 2, y + 3, 2, 3, WOOD[2]); } // cracked, a bite out of it
}
/** The sack on its rope from (x, y) to its middle (u, v), cross as can be. */
function sack(x: number, y: number, u: number, v: number, f: number): void {
  limb(x, y, u, v - 6, 1, 1, [IVORY, IVORY, SACK[2]]); px(u - 2, v - 8, 4, 3, SACK[2]); ell(u, v, 7, 7.5, SACK[2]); ell(u, v, 6, 6.5, SACK[1]); ell(u - 1, v - 1, 4.5, 5, SACK[0]); px(u - 5 * f - 1, v + 2, 4, 3, PATCH); px(u - 5 * f - 1, v + 2, 1, 1, IVORY);
  const e = u + f; px(e - 4, v - 4, 2, 1, INK); px(e - 3, v - 3, 2, 1, INK); px(e + 3, v - 4, 2, 1, INK); px(e + 2, v - 3, 2, 1, INK); px(e - 3, v - 1, 2, 2, INK); px(e + 2, v - 1, 2, 2, INK); px(e - 5, v + 1, 2, 2, '#c8705a'); px(e + 4, v + 1, 2, 2, '#c8705a'); px(e - 2, v + 3, 5, 1, INK); px(e - 3, v + 4, 1, 1, INK); px(e + 3, v + 4, 1, 1, INK); // brows down, cheeks blown up
}
/** The 转靶 (about 44): `a` the beam's turn in half turns from the target towards the viewer's right, `out` how far the sack flies out. */
export function quintain(a: number, out: number): void {
  const th = a * Math.PI, c = Math.cos(th), s = Math.sin(th), X = 25, D = 7, top = -40, t = now();
  const tx = Math.round(X * c), ty = Math.round(D * s), sx = -tx, sy = -ty, dir = Math.sign(sx) || 1, sway = Math.sin(t * 1.9) * (1 - out);
  const drawTarget = (): void => target(tx, top + ty, c), drawSack = (): void => sack(sx, top + sy + 1, Math.round(sx + dir * 16 * out + sway), Math.round(top + sy + 17 - 9 * out), dir), stake = (): void => {
    tone(-3, -38, 6, 38, WOOD); px(-3, -24, 6, 2, IRON); px(-3, -9, 6, 2, IRON); for (const k of [-1, 1]) limb(k * 3, -9, k * 10, 0, 3, 3, WOOD); tone(-4, -43, 8, 6, [IRON, '#44464f', '#2c2e36']); px(-1, -45, 2, 2, IRON);
  };
  const beam = (): void => limb(sx, top + sy, tx, top + ty, 4, 4, WOOD);
  if (s >= 0) { drawSack(); beam(); stake(); drawTarget(); } else { drawTarget(); stake(); beam(); drawSack(); }
}
/** The end of a wall, its foot at the origin, `w` × `h`, and the top of it running `back` px to the fence behind: courses of stone, a coping, moss at the foot, pale where things have been run into it. */
export function wallEnd(w: number, h: number, back = 30): void {
  const S: Ramp = ['#777386', '#55526a', '#37344a'], x = -w / 2; px(x - 2, -h - 3 - back, w + 4, back, '#6a667c'); px(x - 2, -h - 3 - back, 2, back, '#8c889c'); px(x + w, -h - 3 - back, 2, back, S[2]); for (let r = 0; r < 3; r++) { px(x, -h - 12 - r * 10, w, 1, S[1]); px(x + (r % 2 ? 11 : 22), -h - 11 - r * 10, 1, 8, S[1]); } tone(x, -h, w, h, S);
  for (let r = 0; r * 8 < h - 6; r++) { const y = -8 * r; px(x, y - 1, w, 1, S[2]); for (let q = r % 2 ? 6 : 12; q < w; q += 13) px(x + q, y - 8, 1, 7, S[2]); for (let q = r % 2 ? 7 : 1; q < w - 3; q += 13) px(x + q, y - 8, 4, 1, S[0]); }
  px(x - 2, -h - 3, w + 4, 5, S[1]); px(x - 2, -h - 3, w + 4, 1, '#8c889c'); px(x - 2, -h + 2, w + 4, 1, S[2]); for (const [q, k] of [[1, -24], [2, -17], [0, -12], [3, -28]]) px(x + q, k, 3, 2, '#9a96a6'); for (let q = 0; q < w; q += 5) px(x + q, -2 - ((q * 7) % 3), 4, 2, '#46563c');
}

/** Draws 戈德温 or the wall with its foot at (sx, sy); false for any other prop. */
export function drawGodwinProp(e: Mon, sx: number, sy: number): boolean {
  const p = e.prop; if (p?.kind !== 'wall' && p?.who !== 'godwin') return false;
  g.save(); g.translate(sx, sy);
  if (p.kind === 'wall') figure(end, () => wallEnd(e.w, e.h, e.y - ROOM.top), WARM_LINE);
  else { const b = game.talk[0], own = b?.ent === e, bow = own ? Math.max(0, Math.sin(Math.min(1, b.t / 0.7) * Math.PI)) : 0; figure(him, () => { g.save(); g.scale(e.face, 1); godwin(bow, !own && now() % 7 > 5.6); g.restore(); }, WARM_LINE); }
  g.restore(); return true;
}
/** The 转靶 with its foot at (sx, sy). */
export function drawQuintain(e: Mon, sx: number, sy: number): void {
  const q = sackNow(), s = game.yard?.shield?.side ?? -1, jolt = e.flash > 0 ? Math.round(Math.sin(e.flash * 90)) : 0;
  g.save(); g.translate(sx + jolt, sy); figure(post, () => quintain(s > 0 ? q.a : 1 - q.a, q.out), WARM_LINE); g.restore();
}
