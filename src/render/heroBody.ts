// The hero's own body, the same in every branch (BACKLOG 176, docs/ART.md 主角：诺瓦 and M6 统一重画): messy star-white hair
// with glowing tips, a face, the violet short coat with silver clasps, the four-pointed mark on the chest, the engraved
// pauldron, the lantern at the belt, legs that bend, the long red scarf. In the sprite's frame: feet at (0, 0), facing right.
import { px } from './gfx';
import { bitmap, INK_LINE, limb, tone, type Ramp } from './figure';
import type { Pose } from './heroPose';

export const HAIR: Ramp = ['#f4eee2', '#cfc8cc', '#8f8a9e'];
export const TIP = '#fff6d8', MARK = '#ffd36b';
export const SKIN: Ramp = ['#f0c09a', '#d39a74', '#935a50'];
export const COAT: Ramp = ['#5d4c80', '#3d3059', '#261c3a'];
export const IRON: Ramp = ['#c9ced8', '#8a8f9c', '#555a6a'];
export const SCARF: Ramp = ['#ff7a3a', '#e8551f', '#9c2f14'];
export const LEATHER: Ramp = ['#6b4a2f', '#4a3020', '#4a3020'], LAMP_EDGE = '#b08d57';
/** The eyes: the ink line's blue, so a face costs no extra colour (24 a sprite, docs/ART.md 总则). */
export const EYE = INK_LINE;

/** What the body is dressed in: each branch gives its own ramps (render/heroOutfit.ts). */
export interface Dress { coat: Ramp; sleeve: Ramp; legs: Ramp; trim: string }

/** 13 × 12, from 4 px left of and 4 px above the head's corner: W tips, H L D hair, S s d skin, e the eyes. */
const HEAD: readonly string[] = [
  '.....W..H....',
  '..W.HHWHHHW..',
  '.HHHHHHHHHHH.',
  'W.HHLHHHHLHHW',
  '.HHLLHHLHHLH.',
  'HHLDLHLSLHSH.',
  '.LLDDLsSsSS..',
  'W.LDDsSeSeS..',
  '.LDDdsSeSeS..',
  '..D.dsSSSSS..',
  '.....dsSSS...',
  '......dss....',
];
/** `eye`: its colour; in rage a second dot glows beside it (drawn over the figure, heroSprite). */
export function head(hx: number, hy: number, eye: string): void {
  bitmap(hx - 4, hy - 4, HEAD, { W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2], S: SKIN[0], s: SKIN[1], d: SKIN[2], e: eye });
}

/** The same head from behind (BACKLOG 241, 旋刃): hair all over, the nape under it. */
const NAPE: readonly string[] = [
  '.....W..H....',
  '..W.HHWHHHW..',
  '.HHHHHHHHHHH.',
  'W.HHLHHHHLHHW',
  '.HHLLHHLHHLH.',
  'HHLHLHHLHHLH.',
  '.LHLLHHLLHHL.',
  'W.LHLLHLLHLW.',
  '.LLDLLHLLDLL.',
  '..D.LLDLL.D..',
  '.....DsD.....',
  '......dd.....',
];
export function backHead(hx: number, hy: number): void { bitmap(hx - 4, hy - 4, NAPE, { W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2], s: SKIN[1], d: SKIN[2] }); }

/** Where the knee of such a leg is. */
export function kneeOf(hipX: number, hipY: number, footX: number, lift: number): [number, number] {
  const ay = -4 - lift, dx = footX - hipX, dy = Math.max(1, ay - hipY), d = Math.max(1, Math.hypot(dx, dy)), L = 6.6, bend = Math.sqrt(Math.max(0, L * L - (d / 2) ** 2));
  return [(hipX + footX) / 2 + (dy / d) * bend, (hipY + ay) / 2 - (dx / d) * bend];
}
/** Two bones from hip to ankle, the knee forward; the boot flat on the floor, or toe down when lifted. */
export function leg(hipX: number, hipY: number, footX: number, lift: number, c: Ramp): void {
  const ax = footX, ay = -4 - lift, [kx, ky] = kneeOf(hipX, hipY, footX, lift);
  limb(hipX, hipY, kx, ky, 5, 4, c); limb(kx, ky, ax, ay, 4, 3, c); boot(ax, ay + 4);
}
function boot(x: number, y: number): void {
  x = Math.round(x); y = Math.round(y);
  tone(x - 2, y - 5, 4, 4, LEATHER); px(x - 2, y - 5, 4, 1, IRON[1]); px(x - 2, y - 1, 6, 1, LEATHER[1]); px(x + 1, y - 2, 2, 1, LEATHER[0]);
}
/** The far leg, then (called apart, over the coat's tail) the near one. */
export function legs(p: Pose, by: number, c: Ramp, near: boolean): void {
  const hip = Math.min(-6, -15 + by);
  if (p.kneel) {
    // the near foot planted ahead, its knee up; the far knee on the floor, the toes behind it
    if (near) { limb(0, hip, 7, -10, 5, 5, [c[0], c[0], c[1]]); limb(7, -10, 7, -4, 4, 3, c); boot(7, 0); }
    else { limb(-2, hip, -3, -2, 5, 4, c); limb(-3, -2, -9, -2, 3, 3, c); px(-12, -4, 3, 4, LEATHER[1]); }
    return;
  }
  if (near) leg(1, hip, 2 + p.legA * 0.9, p.liftA ?? 0, c); else leg(-2, hip, -3 + p.legB * 0.9, p.liftB ?? 0, [c[1], c[2], c[2]]);
}

/** `turn`: the front of the coat and the mark moved this far as the shoulders turn (BACKLOG 238). Chest and waist: the coat closed with three silver clasps, the mark's light through the cloth, the belt with its lantern (`lamp` false: the caller hangs it, over a long coat). `x` the lean at the chest. */
export function torso(x: number, by: number, d: Dress, sway: number, kneel = false, scar = false, lamp = true, turn = 0): void {
  x = Math.round(x); const f = Math.round(turn);
  tone(x - 5, -29 + by, 10, 8, d.coat); tone(x - 4, -21 + by, 9, 6, d.coat);
  px(x + 3 + f, -28 + by, 1, 13, d.coat[2]); for (const y of [-27, -19, -17]) px(x + 2 + f, y + by, 2, 1, IRON[0]);
  px(x - 5, -29 + by, 9, 1, d.trim);
  const [mx, my] = markAt(kneel, x + f, by); if (scar) px(mx, my - 2, 1, 4, SCAR); else mark(mx, my);
  px(x - 4, -16 + by, 9, 2, LEATHER[1]); px(x - 4, -16 + by, 6, 1, LEATHER[0]); px(x + 1, -16 + by, 2, 2, LAMP_EDGE);
  if (lamp) lantern(x - 2, by, sway);
}
/** The lantern Marge gave them, swinging from the belt at `x`. */
export function lantern(x: number, by: number, sway: number): void {
  const lx = x - Math.round(sway * 0.5);
  px(lx, -14 + by, 1, 1, LAMP_EDGE); px(lx - 1, -13 + by, 3, 4, LAMP_EDGE); px(lx, -12 + by, 1, 2, SCARF[0]);
}
/** The middle of the mark on a chest at `x`; on one knee it is lower and further front, clear of the scarf and the sword arm. */
export const markAt = (kneel: boolean, x: number, by: number): [number, number] => { x = Math.round(x); return kneel ? [x + 2, -21 + by] : [x - 1, -24 + by]; };
/** Where 《斩影》 leaves the mark: an ordinary scar. */
export const SCAR = '#8a5a50';
/** The four-pointed star, white-gold. */
export function mark(x: number, y: number): void { px(x, y - 2, 1, 5, MARK); px(x - 2, y, 5, 1, MARK); px(x - 1, y - 1, 3, 3, MARK); px(x, y - 1, 1, 3, TIP); px(x - 1, y, 3, 1, TIP); }

/** The same over an arm or a pauldron that is before the chest (BACKLOG 313b): a dark edge of the coat's own round it, or beside steel and a hand it is no star. */
export function markOver(x: number, y: number, edge: string): void { px(x - 1, y - 3, 3, 7, edge); px(x - 3, y - 1, 7, 3, edge); px(x - 2, y - 2, 5, 5, edge); mark(x, y); }

/** The coat's short skirt: the front panel, or the tail behind that swings after the body. */
export function skirt(x: number, by: number, d: Dress, sway: number, back: boolean): void {
  x = Math.round(x); const s = Math.round(sway);
  if (back) { const y = Math.min(-3, -8 + by); limb(x - 3, -15 + by, x - 6 - s, y, 5, 4, [d.coat[1], d.coat[2], d.coat[2]]); px(x - 8 - s, y + 1, 4, 1, d.trim); return; }
  tone(x - 5, -14 + by, 6, 5, d.coat); px(x - 5, -10 + by, 6, 1, d.trim); tone(x + 3, -14 + by, 3, 4, d.coat);
}

/** The single engraved pauldron on the sword arm's shoulder. */
export function pauldron(x: number, by: number): void {
  bitmap(x - 1, -31 + by, ['..aaa..', '.aabbb.', 'aabcbbc', 'abcbcbc', '.bbbcc.'], { a: IRON[0], b: IRON[1], c: IRON[2] });
}
/** The far arm hanging behind the body; on one knee it props the body up off the floor. */
export function farArm(p: Pose, x: number, by: number, d: Dress): void {
  if (p.kneel) { limb(x + 3, -25 + by, x + 10, -9, 4, 3, d.sleeve); limb(x + 10, -9, x + 12, -3, 3, 3, d.sleeve); px(x + 11, -3, 4, 2, SKIN[0]); px(x + 11, -1, 5, 1, SKIN[1]); return; }
  const back = -p.legB * 0.35, hx = x - 7 + back; limb(x - 4, -27 + by, hx, -18 + by, 4, 3, d.sleeve); px(hx - 1, -17 + by, 3, 2, SKIN[1]);
}

/** Lying on the floor, scarf and hair run on past the head along it (this angle in the turned frame) instead of down through it. */
export const LAID = -1.45;
/**
 * The scarf: a knot round the neck and one long tail (and a short one) streaming from it. (`vx`, `vz`): the speed the cloth
 * feels, late (figure.ts follow); `over`: blown forward past the shoulder (a 后跳); standing still it hangs down the back and stirs; `long`: the long end, in steps.
 */
export function scarfTail(x: number, y: number, vx: number, vz: number, t: number, lying = false, over = false, long = 12): void {
  const dir = over ? -1 : 1, pull = Math.min(1, Math.abs(vx) / 170), up = Math.max(-0.9, Math.min(1.2, -vz / 260));
  for (const [n, len, off, wide] of [[1, 6, 2, 2], [0, long, 0, 3]] as const) {
    let sx = x, sy = y + off;
    for (let i = 0; i < len; i++) {
      // from hanging (steep) to streaming (level), a wave running down it
      const k = i / len, a = lying ? LAID + Math.sin(i * 0.9 + n) * 0.25 : 0.95 * (1 - pull) - up * 0.8 + Math.sin(t * (4 + pull * 7) - i * 0.75 + n) * (0.22 + 0.25 * k) - (1 - pull) * k * 0.45, step = 1.55 + pull * 0.55;
      const nx = sx - Math.cos(a) * step * dir, ny = sy + Math.sin(a) * step, w = i >= len - 2 ? wide - 1 : wide;
      const steep = Math.abs(Math.sin(a)) > 0.75;
      for (let s = 0; s < 2; s++) { const qx = sx + (nx - sx) * s / 2, qy = sy + (ny - sy) * s / 2; if (steep) { px(qx, qy, 1, 1, SCARF[0]); px(qx + 1, qy, w - 1, 1, n ? SCARF[2] : SCARF[1]); } else { px(qx, qy, 2, 1, SCARF[0]); px(qx, qy + 1, 2, w - 1, n ? SCARF[2] : SCARF[1]); if (w > 2 && i % 3 !== 1) px(qx, qy + w - 1, 2, 1, SCARF[2]); } }
      sx = nx; sy = ny;
    }
  }
}
/** Round the neck; `over` drapes it down over the near shoulder (on one knee). */
export function scarfKnot(hx: number, hy: number, over: boolean): void {
  bitmap(hx - 2, hy + 7, ['.aaaaaaab.', 'aabbbbbbbc', 'abbcbbbcc.', '.ccc.cc...'], { a: SCARF[0], b: SCARF[1], c: SCARF[2] });
  if (over) bitmap(hx - 4, hy + 9, ['.aaab', 'aabbb', 'aabbc', 'abbcb', 'abcb.', '.bcb.', '.b.c.'], { a: SCARF[0], b: SCARF[1], c: SCARF[2] });
}
