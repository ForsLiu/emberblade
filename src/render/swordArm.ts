// The 剑士's two arms and where the sword is in the picture (BACKLOG 238, docs/ART.md 动作卡): the hand goes where the swing's
// plane puts it, the arm follows on two bones, and a sword pointing at the camera is drawn shorter.
import { DRILL, drillOn } from './dragonDrill';
import { SIDE_SWORD } from './shieldKit';
import type { WeaponId } from '../logic/data';
import { perClass } from '../logic/heroClass';
import { STAFF } from './staffCards';
import { KNIFE } from './knifeCards';
import { lookBranch } from '../logic/branch';
import { BOW } from './hunterOutfit';
import { nightOn } from '../logic/night';
import { NIGHT_SWORD } from './nightOutfit';
import { g, px } from './gfx';
import { limb, type Ramp } from './figure';
import { SKIN, type Dress } from './heroBody';
import { BLOOD, GHOST, WINE } from './heroOutfit';
import type { Pose } from './heroPose';
import { inside, leftOf, swordAt } from './swordCards';

/** From the hand to the point (docs/ART.md): the old greatsword, 血刃's, 灵阵师's and every 史诗 30; 剑圣's four their own. */
const LEN: Record<WeaponId, number> = { great: 33, tachi: 25, dual: 25, light: 20 };
/** 双刀's 短剑, in the other hand. */
export const SHORT = 19;
const OWN: Record<string, () => number> = { swordsman: () => 30, gunner: () => 30, mage: () => STAFF.head, assassin: () => (lookBranch() === 'hunter' ? BOW : KNIFE), knight: () => (nightOn() ? NIGHT_SWORD : drillOn() ? DRILL : SIDE_SWORD) };
export const swordLen = (w: WeaponId | null): number => (w ? LEN[w] : perClass(OWN)());
/** Never drawn shorter than this, however it points. */
const SHORTEST = 10;
/** Where the hand is along a weapon's own drawing (heroSprite.ts `weapon`: grip, hand, guard, then the blade). */
const GRIP = 9;

export interface Held { hand: [number, number]; angle: number; k: number; behind: boolean }
/** How the sword in hand lies, or null for a pose of the old kind (an ending, 你的影子). */
export function heldAt(p: Pose, len: number): Held | null {
  if (!p.cut || !p.reach) return null;
  len += Math.max(0, p.ext ?? 0); // 光剑's blade run out
  const { hand, tip } = swordAt(p.cut, p.reach, len, p.bob, p.off), dx = tip[0] - hand[0], dy = tip[1] - hand[1];
  return { hand, angle: Math.atan2(dy, dx), k: Math.max(SHORTEST, Math.hypot(dx, dy)) / len, behind: inside(p.cut, p.reach) };
}
/** 双刀's 短剑 in the other hand, or null: none there. */
export const leftHeld = (p: Pose, len = SHORT): Held | null => (p.cut?.left ? heldAt({ ...p, cut: leftOf(p.cut) }, len) : null);
/** Draws `f` in the sword's own frame, as it lies in `s`. */
export function inHand(s: Held, f: () => void): void {
  g.save(); g.translate(s.hand[0], s.hand[1]); g.rotate(s.angle); g.scale(s.k, 1); g.translate(-GRIP, 0); f(); g.restore();
}

/** Upper arm, forearm (px). */
const BONE = 7;
/** From a shoulder to a hand, the elbow out behind and below (no `c`: only where the elbow is). */
export function bones(sx: number, sy: number, hx: number, hy: number, w0: number, w1: number, c: Ramp | null): [number, number] {
  const dx = hx - sx, dy = hy - sy, d = Math.max(1, Math.hypot(dx, dy)), out = Math.sqrt(Math.max(0, BONE * BONE - d * d / 4));
  let nx = -dy / d, ny = dx / d; if (ny < 0 || (Math.abs(ny) < 0.2 && nx > 0)) { nx = -nx; ny = -ny; }
  const ex = (sx + hx) / 2 + nx * out, ey = (sy + hy) / 2 + ny * out; if (c) { limb(sx, sy, ex, ey, w0, w0, c); limb(ex, ey, hx, hy, w0, w1, c); } return [ex, ey];
}
/** The sword arm over the chest, the fist on the grip. 血刃's is bandaged, its runes in `lit`. */
export function swordArm(s: Held, x: number, y: number, d: Dress, lit: string | null, soft: (on: boolean) => void): void {
  const [hx, hy] = s.hand, [ex, ey] = bones(x, y, hx, hy, 4, 4, d.sleeve);
  if (lit) for (let i = 0; i < 6; i++) { const q = i / 6, a = q < 0.5, u = a ? x + (ex - x) * q * 2 : ex + (hx - ex) * (q * 2 - 1), v = a ? y + (ey - y) * q * 2 : ey + (hy - ey) * (q * 2 - 1); px(u - 1, v - 1, 2, 3, i % 2 ? WINE : BLOOD); if (i % 2) px(u, v, 1, 1, lit); }
  else limb(ex + (hx - ex) * 0.55, ey + (hy - ey) * 0.55, ex + (hx - ex) * 0.75, ey + (hy - ey) * 0.75, 4, 4, [d.trim, d.trim, d.trim]);
  soft(false); g.save(); g.translate(hx, hy); g.rotate(s.angle); px(-2, -2, 3, 4, SKIN[0]); px(-2, 1, 3, 1, SKIN[1]); g.restore(); soft(true);
}

/** Where the empty hand is: its own place, or on the grip below the other. */
export function emptyHand(p: Pose, x: number, by: number, s: Held | null): [number, number] {
  const [u, v] = p.far!, b = s ? p.cut!.both : 0, hx = x + u, hy = v + by; if (!b || !s) return [hx, hy];
  return [hx + (s.hand[0] - Math.cos(s.angle) * 3 - hx) * b, hy + (s.hand[1] - Math.sin(s.angle) * 3 - hy) * b];
}
/** The empty arm on the far side of the body; `runed`: 灵阵师's bare one with its column of lit runes. A 血刃 makes a fist, its runes `lit`. */
export function emptyArm(p: Pose, x: number, by: number, d: Dress, s: Held | null, runed: boolean, fist: string | null): void {
  const [hx, hy] = emptyHand(p, x, by, s), sx = x - 1 - 3 * (p.twist ?? 0), sy = -26 + by, c: Ramp = runed ? [SKIN[1], SKIN[2], SKIN[2]] : [d.sleeve[1], d.sleeve[2], d.sleeve[2]];
  const [ex, ey] = bones(sx, sy, hx, hy, 4, 3, c);
  if (runed) for (let i = 1; i < 6; i++) { const q = i / 6, a = q < 0.5; px(a ? sx + (ex - sx) * q * 2 : ex + (hx - ex) * (q * 2 - 1), a ? sy + (ey - sy) * q * 2 : ey + (hy - ey) * (q * 2 - 1), 2, 1, GHOST); }
  px(hx - 1, hy - 1, 3, 3, SKIN[0]); px(hx - 1, hy + 1, 3, 1, SKIN[1]); if (fist) { px(hx - 2, hy - 2, 4, 4, SKIN[0]); px(hx - 2, hy + 1, 4, 1, SKIN[1]); px(hx - 1, hy - 1, 1, 1, fist); }
}
