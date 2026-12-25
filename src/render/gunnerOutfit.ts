// What the 枪手 wears (BACKLOG 206, docs/ART.md M8 落地·枪手（没转职）): the wide-brimmed hat with goggles on it, pressed down in
// front with the star-white hair out at the sides; the long brown leather coat that flies up behind; the bandolier. And the
// ball of a 前滚翻. The face, the scarf, the mark, the lantern and the legs are 诺瓦's own (render/heroBody.ts).
import { HAIR, LAMP_EDGE, LEATHER, MARK, SCARF, SKIN, TIP, type Dress } from './heroBody';
import { bitmap, INK_LINE, limb, tone, type Ramp } from './figure';
import { px } from './gfx';
import type { Pose } from './heroPose';

/** The coat's leather: the card's wood brown in the middle. Trousers and goggles share the gun's stone greys (24 colours a sprite, docs/ART.md 总则). */
export const HIDE: Ramp = ['#94693f', LEATHER[0], LEATHER[1]];
export const GUN_DRESS: Dress = { coat: HIDE, sleeve: HIDE, legs: ['#565668', '#363644', INK_LINE], trim: LEATHER[1] };

const PAL = { a: HIDE[0], b: HIDE[1], c: HIDE[2], B: LAMP_EDGE, G: '#b4b4c4', g: '#8a8a9c', W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2], S: SKIN[0], s: SKIN[1], d: SKIN[2], i: INK_LINE };
/** Under the brim, from 6 px left of the head's corner and 1 px down. */
const FACE: readonly string[] = [
  'WHHLHLHLHSLHH.',
  'HHLHLLDsSsSSHW',
  '.HHLLDDsSeSeS.',
  'WHLHDdsSSeSeS.',
  '.HHLD.dsSSSSS.',
  '.WHLLD.dsSSS..',
  '..HL.D..dss...',
  '..W...........',
];
/** From 9 px left of the head's corner and 8 px up: the brim is 22 wide and dips in front. */
const HAT: readonly string[] = [
  '........aaaaa.........',
  '.......aabbbbbb.......',
  '.......abbbbbbbc......',
  '......iabbBBBBBBB.....',
  '......iiiiBWGBWGBi....',
  '......iiiiBGgBGgBi....',
  '......abbbBBBBBBBc....',
  '.aaaaaaaaaaaaabbbbb...',
  'abbbbbbbbbbbbbbbbbbbb.',
  '..cccc......cccccccbbb',
  '..................cccc',
];
export function gunHead(hx: number, hy: number, eye: string): void {
  bitmap(hx - 6, hy + 1, FACE, { ...PAL, e: eye }); bitmap(hx - 9, hy - 8, HAT, PAL);
}

/** How far the coat streams back (0 to 1) and how far it is thrown up, from the speed the cloth feels and the pose. */
export function coatFlow(vx: number, vz: number, p: Pose): { back: number; up: number } {
  return { back: Math.max(0, Math.min(1, vx / 170)), up: Math.max(-0.2, Math.min(1, -vz / 240)) + (p.flare ?? 0) };
}
/** The long coat below the belt, down to the calf: the tail and the far flap (`far`), or the near flap over the legs, open in front. */
export function gunCoat(x: number, by: number, sway: number, f: { back: number; up: number }, far: boolean, kneel: boolean): void {
  x = Math.round(x); const foot = kneel ? -1 : -4 + Math.min(2, Math.max(0, by)), lift = Math.min(13, f.back * 6 + Math.max(0, f.up) * 9), s = Math.max(-2, sway);
  if (far) {
    const ex = x - 8 - s - f.back * 7 - Math.max(0, f.up) * 4, ey = Math.min(-2, foot - lift);
    limb(x - 2, -15 + by, ex + 5, ey + 1, 7, 6, [HIDE[2], HIDE[2], HIDE[2]]); limb(x - 4, -16 + by, ex, ey, 6, 5, [HIDE[1], HIDE[1], HIDE[2]]); return;
  }
  const ex = x - 5 - s * 0.7 - f.back * 5 - Math.max(0, f.up) * 3, ey = Math.min(-2, foot - lift * 0.7);
  limb(x - 3, -15 + by, ex, ey, 6, 6, HIDE); px(Math.round(ex) - 3, Math.round(ey), 6, 1, HIDE[2]);
  if (!kneel) limb(x + 4, -15 + by, x + 5 - s * 0.3 - f.back * 2, -8 + by, 3, 3, HIDE);
}
/** The bandolier from the gun arm's shoulder down across to the near hip, where the arm leaves it in sight: brass rounds, five or six in sight. The mark is laid over it again. */
export function bandolier(x: number, by: number): void {
  x = Math.round(x);
  for (let i = 0; i < 14; i++) { const u = Math.round(x + 4 - i * 0.7), y = -28 + by + i; px(u - 1, y, 4, 1, LEATHER[1]); }
  for (let i = 0; i < 7; i++) { const u = Math.round(x + 4 - i * 1.4), y = -28 + by + i * 2; px(u, y, 2, 1, LAMP_EDGE); px(u, y, 1, 1, MARK); }
}
/** The coat's shoulder on the gun arm: a leather flap, no iron. */
export function shoulderFlap(x: number, by: number): void { tone(x, -28 + by, 5, 3, HIDE); px(x, -25 + by, 5, 1, HIDE[2]); }

/** The far hand up at something in front of the body (`p.far`, from the chest): the gun, the hat. */
export function reachArm(p: Pose, x: number, by: number, c: Ramp = HIDE): void {
  const [u, v] = p.far!, hx = x + u, hy = v + by, mx = (x + 3 + hx) / 2, my = (-26 + by + hy) / 2 + 2;
  limb(x + 2, -26 + by, mx, my, 4, 3, [c[1], c[2], c[2]]); limb(mx, my, hx, hy, 3, 3, [c[1], c[2], c[2]]); farHand(p, x, by);
}
export function farHand(p: Pose, x: number, by: number): void { const [u, v] = p.far!; px(x + u - 1, v + by - 1, 3, 3, SKIN[0]); px(x + u - 1, v + by + 1, 3, 1, SKIN[1]); }

/** 前滚翻, about the middle of the ball: the hat held on, the back round in brown leather, one long corner of the coat flung out. */
export function gunBall(eye: string): void {
  bitmap(-21, -9, [
    '............abb.......',
    '..aa.....aabbbbb......',
    'aabbbaaabbbbbbbbb.....',
    '.cbbbbbbbbbbbbbbb.....',
    '...cccbbbbbbbbbbb.....',
    '......ccbbbbbbbbb.....',
    '...aaabbbbbbbbbbb.....',
    '.aabbbbbccbbbbbbb.....',
    '..ccbbcc...cbbbbb.....',
    '....cc.......cbbb.....',
  ], PAL);
  bitmap(-9, -10, [
    '....aaaaaa.........',
    '...abbbbBGBB..a....',
    '..aabbbbBWGBabb....',
    '..aaaaaabbbbbb.....',
    '.abWHHLHLsScc......',
    '.abbHHLrsseS.......',
    'aabbbrrrrsSS.......',
    'aabbbbbbrrrppp.....',
    'abbbBbbbbmmpppp....',
    'abbbbBbbmMMmpppq...',
    'abbbbbBbbmmppppq...',
    'abbbbbbBbbppppqq...',
    'cabbbbbcBqqppqqk...',
    '.cbbbbccqqqqqkkk...',
    '.ccbbccPqqqkkkkk...',
    '..cccPPPPkkkkk.....',
    '....PPPPkkkk.......',
    '......PPkk.........',
  ], { ...PAL, r: SCARF[1], p: GUN_DRESS.legs[0], q: GUN_DRESS.legs[1], P: GUN_DRESS.legs[2], k: LEATHER[1], m: MARK, M: TIP, e: eye });
}
