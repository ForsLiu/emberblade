// What a 猎人 wears (BACKLOG 289, docs/ART.md M10 落地·猎人): a short cloak of 猎绿 to the waist with a ring of grey fur, the scarf's ends tucked into it until he runs; a quiver slanted on the back, as many
// arrows in it as he has; an open 捕兽夹 at the back of the belt; boots brown with mud. In his hand always the bow, as tall as he is, a blade bound to each end. How he stands and draws it: hunterCards.ts.
import { beltNow, knife } from '../logic/knives';
import { W } from '../logic/state';
import type { Hero } from '../logic/types';
import { bitmap, INK_LINE, limb, tone, type Ramp } from './figure';
import { HAIR, IRON, LAMP_EDGE, LEATHER, mark, SCARF, type Dress } from './heroBody';
import { bust } from './faceKit';
import { g, px } from './gfx';
import { ball } from './heroOutfit';
import { greatPull } from './chase';

/** 猎绿 and its bright side (docs/ART.md 颜色). */
export const HUNT = '#4a6b3a', HUNT_LT = '#86a35c';
const CLOAK: Ramp = [HUNT_LT, HUNT, '#2c4228'], WOOL: Ramp = [HUNT, '#2c4228', '#2c4228'], FUR: Ramp = [HAIR[0], HAIR[1], HAIR[2]], WOOD = '#9a7044', STRING = '#e0423a', EDGE = '#e6ebf2';
export const HUNT_DRESS: Dress = { coat: [LEATHER[0], LEATHER[1], INK_LINE], sleeve: WOOL, legs: [LEATHER[0], LEATHER[1], '#33241a'], trim: LEATHER[0] };
/** From the hand on its middle to the point of either blade, px. */
export const BOW = 18;

/** A bow of other wood: `wood` its two limbs and what hangs on them, `at` where the wood is `u` px from the grip; `string` along the arrow, from the string at `y` on. */
export interface BowLook { wood: (at: (u: number) => number, pull: number) => void; string?: (y: number) => void }
/** The bow along +x, its middle at the origin, its back towards +y (upright, the way he faces). `pull`: the string drawn so far off it, px, an arrow on it. */
export function longBow(pull = 0, /** 标记箭: the red string tied on, its ends hanging */ tied = false, /** a 史诗's blades on them (BACKLOG 292), drawn outward from the wood */ ends?: (far: boolean) => void, /** 追星's or 罗网's wood (BACKLOG 302) */ look?: BowLook): void {
  const bend = 3 + 14 * Math.min(1, pull / 27) ** 2 /* little till the last of it: half drawn and full are told apart (BACKLOG 305d) */, stab = W.hero?.state === 'move' && W.hero.mkey === 'jabs' ? 5 : 0, at = (u: number): number => Math.round(bend * (1 - (u / 13) ** 2) - bend * 0.55);
  if (pull > 0) { const n = 13; for (let i = 0; i <= n; i++) { const y = at(13) - (at(13) + pull) * (1 - i / n); px(i, y, 1, 1, EDGE); px(-i, y, 1, 1, EDGE); } } else px(-13, at(13) - 1, 26, 1, HAIR[1]);
  if (look) look.wood(at, pull); else for (let u = -13; u <= 13; u++) { px(u, at(u), 1, 2, Math.abs(u) < 3 ? LEATHER[1] : WOOD); if (Math.abs(u) >= 3 && Math.abs(u) < 12) px(u, at(u) + 1, 1, 1, LEATHER[0]); }
  for (const s of [-1, 1]) { px(s > 0 ? 12 : -13, at(13) - 1, 2, 3, LAMP_EDGE); if (ends) { g.save(); g.translate(s * 13, at(13)); g.scale(s, 1); ends(s < 0); g.restore(); continue; } if (stab) px(s > 0 ? 13 : -BOW - stab - 1, at(13) - 1, 6 + stab, 5, INK_LINE); px(s > 0 ? 14 : -BOW - stab, at(13), 4 + stab, stab ? 3 : 2, IRON[0]); px(s > 0 ? 14 : -BOW - stab, at(13), 4 + stab, 1, EDGE); } // (stabbing with it, the blade at its end twice as long: BACKLOG 305d)
  if (pull > 0) { const y = -Math.round(pull); g.save(); g.rotate(Math.PI / 2); px(y, 0, 15 - y, 1, WOOD); px(13, -1, 2, 3, IRON[0]); px(15, 0, 2, 1, EDGE); px(y, -1, 4, 1, SCARF[0]); px(y, 1, 4, 1, SCARF[1]); look?.string?.(y); if (tied) { px(7, -2, 3, 5, INK_LINE); px(8, -2, 2, 5, STRING); for (let i = 0; i < 7; i++) { px(6 - Math.floor(i / 2), 3 + i, 2, 1, INK_LINE); px(7 - Math.floor(i / 2), 3 + i, 1, 1, STRING); } } g.restore(); }
}
/** How far the string is drawn now, from how far apart his hands are: only on the way to letting go. */
export function drawn(h: Hero, near: readonly [number, number], far: readonly [number, number]): number {
  if (h.state === 'charge') return Math.max(4, Math.min(27, Math.hypot(near[0] - far[0], near[1] - far[1]))); // 蓄力射击 (BACKLOG 296)
  const big = greatPull(h, Math.hypot(near[0] - far[0], near[1] - far[1])); if (big) return big; // 终猎 (BACKLOG 299)
  const d = h.state === 'move' ? h.move : null, t = d?.knives?.[0].t ?? d?.brand?.t ?? (d?.rainOf && h.mkey === 'arrowRain' ? d.rainOf.t : undefined); if (t === undefined || h.mt >= t || (d!.knives && !d!.knives[0].arrow) || (d!.brand && h.mt < t * 0.4)) return 0;
  return Math.max(0, Math.min(22, Math.hypot(near[0] - far[0], near[1] - far[1])));
}

/** How many of his arrows show in the quiver: all he has, two to a feather. */
export const feathers = (own: boolean): number => { const b = own && knife() ? beltNow() : null; return b ? Math.ceil(b.left / 2) : 5; };
/** The 捕兽夹 at his belt: its jaws open to the back, teeth in them, out from under the cloak's hem (BACKLOG 313b). */
const TRAP: readonly string[] = ['...kkkkkk.', '.kkIIIIIik', 'kIIkIkIkik', 'kIk.k.kkbk', '.k....kbbk', 'kIk.k.kkbk', 'kIIkIkIkik', '.kkIIIIIik', '...kkkkkk.'];
/** The cloak and the fur part there, over all of it the hero's mark (docs/ART.md 主角三点, BACKLOG 313b): its middle at (`x`, `y`). */
export function hunterMark(x: number, y: number): void { px(x - 2, y - 3, 5, 7, LEATHER[1]); mark(x, y); }
/** Behind the body: the quiver with its feathers over the far shoulder, the cloak's back, the 捕兽夹 under it. */
export function hunterBack(x: number, by: number, sway: number, own: boolean): void {
  x = Math.round(x); const n = feathers(own);
  g.save(); g.translate(x - 6, -24 + by); g.rotate(-0.45); px(-3, -6, 6, 16, INK_LINE); px(-2, -5, 4, 14, LEATHER[0]); px(-2, -5, 1, 14, LAMP_EDGE); px(-2, -2, 4, 1, LEATHER[1]); for (let i = 0; i < n; i++) { const u = -3 + (i % 3) * 2 + (i > 2 ? 1 : 0), v = -11 - (i > 2 ? 3 : 0); px(u, v, 1, 6, WOOD); px(u - 1, v, 2, 3, i % 2 ? SCARF[1] : SCARF[0]); } g.restore();
  for (let i = 0; i < 13; i++) { const s = Math.round(sway * i * 0.13 + i * 0.3); px(x - 7 - s, -27 + by + i, 7 + Math.round(i * 0.2), 1, i > 11 ? CLOAK[0] : CLOAK[2]); px(x - 7 - s, -27 + by + i, 2, 1, CLOAK[1]); }
  bitmap(x - 16 - Math.round(sway * 0.4), -15 + by, TRAP, { k: INK_LINE, I: IRON[0], i: IRON[1], b: LAMP_EDGE });
}
/** Over the chest: the cloak open down the front, the strap of the quiver, the belt and the lantern wound in cloth. */
export function hunterFront(x: number, by: number, sway: number): void {
  x = Math.round(x); tone(x - 6, -28 + by, 5, 12, CLOAK); px(x - 6, -17 + by, 5, 1, CLOAK[0]); px(x - 1, -27 + by, 1, 8, CLOAK[2]); px(x + 4, -28 + by, 2, 7, CLOAK[1]); for (let i = 0; i < 8; i++) px(x - 2 + i, -25 + by + i, 2, 1, LAMP_EDGE);
  px(x - 5, -16 + by, 11, 2, LEATHER[1]); px(x - 5, -16 + by, 9, 1, LEATHER[0]); px(x + 1, -16 + by, 2, 2, LAMP_EDGE); px(x + 3, -14 + by, 3, 3, '#33241a');
  const lx = x - 8 - Math.round(sway * 0.5); px(lx + 1, -14 + by, 2, 1, LEATHER[1]); px(lx, -13 + by, 3, 4, LAMP_EDGE); px(lx, -12 + by, 3, 2, HAIR[2]); px(lx + 1, -10 + by, 1, 1, SCARF[0]);
}
/** The ring of fur round the neck, under the scarf's knot; `up`: flung up as a 满弓 is let go. */
export function furRing(hx: number, hy: number, up: boolean): void {
  const y = hy + 10; for (let i = 0; i < 7; i++) { const u = hx - 5 + i * 2, v = y + (i === 0 || i === 6 ? 0 : 1) - (up ? 1 + (i % 2) : 0); px(u, v, 2, 3, FUR[i % 3 === 1 ? 0 : 1]); px(u, v + 3, 1, 1, FUR[2]); if (up) px(u, v - 2, 1, 2, FUR[0]); }
}
/** The fur let fly for a moment. */
export const flung = (h: Hero): boolean => h === W.hero && h.state === 'move' && h.mkey === 'atk3' && !!h.move?.knives && h.mt >= h.move.knives[0].t && h.mt < h.move.knives[0].t + 0.12;
/** Tucked up: the fur, the bow and the quiver on his back. */
export function hunterBall(ends?: (far: boolean) => void, look?: BowLook): void {
  // the bow across his back, only its two ends out from behind him, and the quiver's feathers: before him it was an iron hoop (BACKLOG 305c)
  g.save(); g.rotate(-0.6); g.translate(0, -3); longBow(0, false, ends, look); g.restore();
  g.save(); g.rotate(-2.2); px(5, -3, 7, 6, LEATHER[0]); px(5, -3, 7, 1, LAMP_EDGE); for (let i = 0; i < 3; i++) { px(12, -3 + i * 2, 4, 2, i % 2 ? SCARF[1] : SCARF[0]); } g.restore();
  ball(null, false, HUNT_DRESS); limb(-2, 0, 5, 3, 4, 4, WOOL); for (let i = 0; i < 9; i++) { const a = 2.9 + i * 0.3; px(Math.cos(a) * 8 - 1, Math.sin(a) * 8 - 1, 4, 3, FUR[i % 2]); } for (let i = 0; i < 4; i++) px(-9 + i, -2 + i * 2, 3, 3, CLOAK[1]);
}

/** The 对话头像: the cloak, a ring of fur; a smear of mud on the cheek. */
export function hunterBust(): void { bust(CLOAK); }
export function hunterFur(): void { bitmap(3, 17, ['.ab.ab.aab.ab.ab..', 'aabbabaabbabaabba.', 'abbcabbcbabcabbcab', '.bc.bbc.bbc.bbc.b.'], { a: FUR[0], b: FUR[1], c: FUR[2] }); px(8, 12, 3, 1, LEATHER[0]); px(7, 13, 2, 1, LEATHER[1]); }
