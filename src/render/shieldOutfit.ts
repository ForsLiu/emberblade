// What the 骑士 of no branch wears (BACKLOG 320, docs/ART.md M11 落地): silver plate a size wider than the 剑士, a round piece of iron on each shoulder and knee, no helmet; the red scarf twice
// round the gorget, one short end left of it; the mark out through a star cut in the breastplate. The pieces fall back into place half a beat after he has stopped (`up`, px). And the iron wheel
// he is in a 前滚翻. In the sprite's frame, as heroBody.ts.
import { HAIR, IRON, kneeOf, LAMP_EDGE, LEATHER, lantern, markAt, markOver, SCAR, SCARF, type Dress } from './heroBody';
import { bitmap, INK_LINE, limb, tone, type Ramp } from './figure';
import { bust } from './faceKit';
import { g, px } from './gfx';
import { ball } from './heroOutfit';
import { roundShield, type Lamp } from './shieldKit';
import { bones } from './swordArm';
import type { Pose } from './heroPose';

/** Silver: the walls' grey made lighter; what is under it, and its shade, deep indigo. */
export const SILVER: Ramp = ['#e6ebf2', '#b4bac8', '#7c8496'];
const MAIL: Ramp = [SILVER[2], '#3a4468', INK_LINE];
export const KNIGHT_DRESS: Dress = { coat: SILVER, sleeve: [SILVER[1], SILVER[2], MAIL[1]], legs: MAIL, trim: SILVER[2] };

/** What the plates are made of: silver, or a 圣骑士's ivory (render/holyOutfit.ts, BACKLOG 321). */
let plates: Ramp = SILVER;
export function wearPlates(r: Ramp | null): void { plates = r ?? SILVER; }
/** Breastplate, belt, the plates hanging from it. `f`: the front moved so far as the shoulders turn. */
export function cuirass(x: number, by: number, f: number, sway: number, kneel: boolean, scar: boolean, up: number): void {
  x = Math.round(x); f = Math.round(f);
  tone(x - 6, -29 + by, 13, 9, plates); tone(x - 5, -20 + by, 11, 4, plates); px(x - 5, -20 + by, 11, 1, MAIL[1]); px(x + 3 + f, -28 + by, 1, 8, plates[2]); px(x + 2 + f, -28 + by, 1, 8, plates[0]);
  const [mx, my] = markAt(kneel, x + f, by); if (scar) px(mx, my - 2, 1, 4, SCAR); else markOver(mx, my, MAIL[1]);
  px(x - 5, -16 + by, 11, 2, LEATHER[1]); px(x - 5, -16 + by, 8, 1, LEATHER[0]); px(x + 2, -16 + by, 2, 2, LAMP_EDGE);
  if (!kneel) { const s = Math.round(sway * 0.3), y = -14 + by - up; tone(x - 7 - s, y, 6, 5, plates); px(x - 7 - s, y + 4, 6, 1, MAIL[1]); tone(x + 1, y, 6, 5, plates); px(x + 1, y + 4, 6, 1, MAIL[1]); px(x - 1, y, 2, 4, MAIL[2]); }
  lantern(x - 6, Math.min(by, 9), sway);
}
/** A round piece on the shoulder whose middle is at `x`; `far`: the other one, in the shade. */
export function shoulder(x: number, by: number, far: boolean): void {
  const c = far ? { a: plates[1], b: plates[2], c: MAIL[1] } : { a: plates[0], b: plates[1], c: plates[2] };
  bitmap(Math.round(x) - 4, -31 + by, ['..aaaa..', '.aaabbb.', 'aaabbbbc', 'aabbbbcc', '.bbbbcc.', '..cccc..'], c); if (!far) px(Math.round(x) - 3, -27 + by, 6, 1, MAIL[1]);
}
/** Over one leg: the knee, the shin, the foot in plate. */
export function greaves(p: Pose, by: number, near: boolean, up: number): void {
  const c: Ramp = near ? plates : [plates[1], plates[2], MAIL[1]];
  if (p.kneel) { if (near) { limb(7, -9, 7, -4, 4, 4, c); tone(5, -2, 6, 2, c); knee(7, -11 - up, c); } else knee(-3, -3, c); return; }
  const lift = (near ? p.liftA : p.liftB) ?? 0, foot = near ? 2 + p.legA * 0.9 : -3 + p.legB * 0.9, [kx, ky] = kneeOf(near ? 1 : -2, Math.min(-6, -15 + by), foot, lift);
  limb(kx, ky, foot, -4 - lift, 4, 4, c); tone(foot - 2, -3 - lift, 6, 3, c); knee(kx, ky - up, c);
}
function knee(x: number, y: number, [a, b, d]: Ramp): void { bitmap(Math.round(x) - 2, Math.round(y) - 2, ['.aab.', 'aabbd', 'abbbd', '.bdd.'], { a, b, d }); }
/** The iron back of a hand. */
export function gauntlet([x, y]: readonly [number, number]): void { x = Math.round(x); y = Math.round(y); px(x - 2, y - 2, 4, 4, plates[1]); px(x - 2, y - 2, 3, 1, plates[0]); px(x - 1, y + 1, 3, 1, plates[2]); }
/** The scarf, twice round. */
export function gorget(hx: number, hy: number): void {
  bitmap(hx - 3, hy + 6, ['..aaaaaab...', '.aabbbbbbbc.', '.cccccccccc.', 'aaaaaabbbbbc', 'abbbbbbbbbcc', '.cccc.cccc..'], { a: SCARF[0], b: SCARF[1], c: SCARF[2] });
}
/** The shield arm again, in plate: as thick as the other. */
export function shieldArm(sx: number, sy: number, [hx, hy]: readonly [number, number], c = KNIGHT_DRESS.sleeve): void { bones(sx, sy, hx, hy, 5, 5, c); }
/** How long the one end left of it is (render/heroBody.ts scarfTail). */
export const END = 8;
/** The sword put away: its hilt and sheath at the far hip. */
export function scabbard(x: number, by: number): void { x = Math.round(x); limb(x - 5, -16 + by, x - 11, Math.min(-1, -3 + by), 3, 2, LEATHER); px(x - 5, -18 + by, 3, 1, LAMP_EDGE); limb(x - 3, -19 + by, x - 1, -22 + by, 2, 2, LEATHER); }
/** A 前滚翻: tucked up round the shield, its face out. */
export function knightBall(lamp: Lamp | null, own?: () => void, dress = KNIGHT_DRESS): void {
  ball(null, false, dress); tone(-9, -3, 5, 5, plates); tone(-4, 6, 5, 4, plates); if (own) { own(); return; } g.save(); g.translate(5, 4); roundShield(0, 0, 1, lamp); g.restore();
}

/** The 对话头像 and the HUD's: half the shield out behind the shoulder, the plates; over the chin the scarf's second turn. */
export function knightBust(): void {
  bitmap(14, 6, ['...iiii..', '..iaaaai.', '.iaabbbai', 'iaabbbbba', 'iabbbBbba', 'iabbbBbba', 'iabbBBBba', 'iabbBBBbc', 'iabbBBBbc', 'iabbbbbbc', '.iabbbbcc', '.iabbbccc', '..ibbccci'], { a: IRON[0], b: IRON[1], c: IRON[2], i: INK_LINE, B: LAMP_EDGE });
  bust(SILVER); bitmap(2, 18, ['..aaaab.', '.aaabbbb', 'aaabbbbc', 'abbbbbcc', 'cccccccc'], { a: SILVER[0], b: SILVER[1], c: SILVER[2] }); bitmap(15, 18, ['.aabbb..', 'aabbbbc.', 'abbbbbcc', 'bbbbbccc', 'cccccccc'], { a: SILVER[0], b: SILVER[1], c: SILVER[2] }); px(11, 21, 3, 2, HAIR[2]);
}
export function knightScarf(): void { bitmap(4, 19, ['aaaaaaabbbbbbc', 'aabbbbbbbbbbcc', '.cccccccccccc.'], { a: SCARF[0], b: SCARF[1], c: SCARF[2] }); }
