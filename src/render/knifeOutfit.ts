// What the 刺客 of no branch wears (BACKLOG 286, docs/ART.md M10 落地): close charcoal leathers that end at the belt, so that the legs look long; the red scarf
// pulled up over the nose, only the eyes left; six small knives on the belt, one gone for each thrown; the lantern wound in cloth. And the ball of a
// 前滚翻, the points of both 匕首 out of it. In the sprite's frame, as heroBody.ts.
import { beltNow } from '../logic/knives';
import { HAIR, IRON, LAMP_EDGE, LEATHER, SCARF, SKIN, TIP, type Dress } from './heroBody';
import { bitmap, INK_LINE, limb, tone, type Ramp } from './figure';
import { abc, bust, INK_LINE as LINE } from './faceKit';
import { g, px } from './gfx';
import { ball } from './heroOutfit';
import type { Held } from './swordArm';

/** The leathers: the walls' stone grey pressed darker; the trousers deep indigo in their shade. */
export const HIDE_DARK: Ramp = ['#6a6a7c', '#45455a', '#2a2b3e'];
export const KNIFE_DRESS: Dress = { coat: HIDE_DARK, sleeve: HIDE_DARK, legs: [HIDE_DARK[1], HIDE_DARK[2], '#232a4a'], trim: LEATHER[0] };
const EDGE = '#e6ebf2', STEEL = IRON[0], STEEL_DK = IRON[2];

/** One 匕首 along +x, its grip about the origin: a guard, 9 px of blade. */
export function dagger(): void { px(-2, -1, 4, 2, LEATHER[1]); px(-3, -1, 1, 2, LAMP_EDGE); px(2, -2, 1, 4, LAMP_EDGE); px(3, -1, 7, 2, STEEL); px(3, -1, 8, 1, EDGE); px(3, 0, 6, 1, STEEL_DK); px(11, -1, 1, 1, EDGE); }
/** The left one knocked out of the hand at `s`, `q` of the way up and back into it. */
export function tossed(s: Held, q: number, blade: () => void = dagger): void { g.save(); g.translate(14 + (s.hand[0] - 14) * q, -27 + (s.hand[1] + 27) * q - 18 * Math.sin(Math.PI * q)); g.rotate(s.angle - q * Math.PI * 4); blade(); g.restore(); }

/** The scarf over the nose, from 4 px left of and 4 px above the head's corner (heroBody.ts HEAD). */
const MASKED: readonly string[] = [
  '.....W..H....',
  '..W.HHWHHHW..',
  '.HHHHHHHHHHH.',
  'W.HHLHHHHLHHW',
  '.HHLLHHLHHLH.',
  'HHLDLHLSLHSH.',
  '.LLDDLsSsSS..',
  'W.LDDsSeSeS..',
  '.LDDdsSeSeS..',
  '..DbaaaaaaaR.',
  '..cbbaaaabbb.',
  '...cbbbbbbc..',
];
const BACKWARDS = MASKED.map((r) => [...r].reverse().join(''));
/** `back`: looking over the shoulder. */
export function knifeHead(hx: number, hy: number, eye: string, back = false): void {
  bitmap(hx - 4, hy - 4, back ? BACKWARDS : MASKED, { W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2], S: SKIN[0], s: SKIN[1], d: SKIN[2], e: eye, a: SCARF[0], R: SCARF[0], b: SCARF[1], c: SCARF[2] });
}

/** Over the chest: a high collar, the seam of the side, two straps; the belt with its sheaths. `left` of the six are still there. */
export function leathers(x: number, by: number, sway: number, left: number): void {
  x = Math.round(x); px(x - 5, -20 + by, 5, 1, LEATHER[1]); px(x - 5, -18 + by, 3, 1, LEATHER[1]); px(x - 3, -20 + by, 1, 1, LAMP_EDGE);
  px(x - 5, -16 + by, 11, 2, LEATHER[1]); px(x - 5, -16 + by, 9, 1, LEATHER[0]);
  for (let i = 0; i < 6; i++) { const u = x - 5 + i * 2; px(u, -14 + by, 1, 3, i % 2 ? LEATHER[1] : INK_LINE); if (i < left) { px(u, -17 + by, 1, 1, LAMP_EDGE); px(u, -15 + by, 1, 2, STEEL); } }
  const lx = x - 8 - Math.round(sway * 0.5); px(lx + 1, -14 + by, 2, 1, LEATHER[1]); px(lx, -13 + by, 3, 4, LAMP_EDGE); px(lx, -12 + by, 3, 2, HAIR[2]); px(lx + 1, -10 + by, 1, 1, SCARF[0]); // the lantern, dimmed
}
/** A hand that is empty has put its 匕首 away: the grip out of the sheath at that side of the belt, not gone and back in a frame (BACKLOG 305). */
export function sheathed(x: number, by: number, near: boolean, far: boolean): void {
  x = Math.round(x); for (const [on, u] of [[far, -8], [near, 5]] as const) if (on) { px(u + x, -23 + by, 4, 14, INK_LINE); px(u + x - 1, -18 + by, 6, 3, INK_LINE); px(u + x + 1, -22 + by, 2, 2, STEEL); px(u + x + 1, -20 + by, 2, 2, LEATHER[1]); px(u + x, -17 + by, 4, 1, STEEL); px(u + x + 1, -15 + by, 2, 4, LEATHER[1]); } /* a pommel and a guard of steel: all leather, they were two straps (BACKLOG 305d) */
}
export const beltLeft = (own: boolean): number => (own ? beltNow()?.left ?? 6 : 6);
/** A leather cap on the near shoulder. */
export function shoulderCap(x: number, by: number): void { x = Math.round(x); tone(x - 2, -27 + by, 5, 3, LEATHER); }
/** Tucked up, a point out at each end. */
export function knifeBall(blade: () => void = dagger): void {
  for (const [x, y, a] of [[8, 6, 0.5], [-8, -5, 3.5]] as const) { g.save(); g.translate(x, y); g.rotate(a); blade(); g.restore(); }
  ball(null, false, KNIFE_DRESS); limb(-2, 0, 5, 3, 4, 4, HIDE_DARK); px(5, 2, 3, 3, SKIN[0]);
}

/** The 对话头像: the leathers' collar, and over the face the scarf up to the nose, a fold in it. */
export function knifeBust(): void { bust(HIDE_DARK); px(4, 20, 3, 1, LEATHER[0]); px(18, 20, 3, 1, LEATHER[0]); }
export function knifeMask(): void {
  bitmap(5, 13, ['.b.aaaaaaab..', '.baaaaaaaabb.', '.bbaaaabbbbb.', '.cbbbbbbbbbc.', 'aaacbbbbbbccc', 'aaabbbbbbbbcc', '.bbccbbbbccc.', '...cccccc....'], abc(SCARF)); bitmap(3, 18, ['..aab', '.aabb', 'aabbc', 'abbc.'], abc(SCARF)); px(6, 13, 1, 1, LINE);
}
