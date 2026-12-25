// What 重炮手 wears (BACKLOG 207, docs/ART.md M8 落地·重炮手): half plate a size wider at the shoulder, an iron rack on the back
// with a thick cannon barrel (over the head by 6 px) and a bundle of six thin ones, two vents in the breastplate that glow
// with the heat, an iron face guard pushed up on the brow. And the ball of a 前滚翻. The scarf, the mark, the lantern, the hair are 诺瓦's.
import { HAIR, LAMP_EDGE, LEATHER, MARK, SCARF, SKIN, TIP, type Dress } from './heroBody';
import { bitmap, INK_LINE, limb, tone, type Ramp } from './figure';
import { px } from './gfx';
import { ventCol } from './heat';
import { heatLook } from '../logic/heat';
import { game } from '../logic/state';

/** Stone grey and deep indigo iron, the gun's own greys (24 colours a sprite). */
export const PLATE: [string, string, string] = ['#8a8a9c', '#565668', '#363644'];
let LIT = '#b4b4c4';
const MOUTH = '#10142a';
const ARM: [string, string, string] = [PLATE[1], '#232a4a', INK_LINE], LEG: [string, string, string] = [PLATE[1], PLATE[2], INK_LINE];
export const CANNON_DRESS: Dress = { coat: PLATE, sleeve: ARM, legs: LEG, trim: LAMP_EDGE };

const PAL = { a: PLATE[0], b: PLATE[1], c: PLATE[2], G: LIT, B: LAMP_EDGE, W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2], S: SKIN[0], s: SKIN[1], d: SKIN[2], i: INK_LINE };
/** 诺瓦's messy head with the guard pushed up over the brow: two slits, rivets, a strap behind. From 6 px left of the head's corner and 6 px up. */
const HEAD: readonly string[] = [
  '......W...H.......',
  '....HHWHHHaaaa....',
  '..HHHHHHHaGGGaab..',
  '.WHHLHHHaGaaaaabb.',
  '..HHLLHHaaiibiibb.',
  'WHHLLHHLBaaaabBbb.',
  '.HHLDLHLbbbbbbbcc.',
  'WHHLLDDcccccccc...',
  '..HLHDdsSSeSeS....',
  '.WLLDDdsSSeSeS....',
  '..HLD..dsSSSSS....',
  '..W.LD..dsSSS.....',
  '...L.....dss......',
];
export function cannonHead(hx: number, hy: number, eye: string): void { bitmap(hx - 6, hy - 6, HEAD, { ...PAL, e: eye }); }

/** The iron as it is, as it glows (烧红, BACKLOG 221: bright at first, duller and duller, in four steps), and under the ash after it. */
const COLD = [PLATE[0], PLATE[1], PLATE[2], LIT], ASH = ['#7d7a78', '#5c5957', '#3e3b3c', '#a29e98'];
const GLOW = [['#94492e', '#64301f', '#3c1f1a', '#c46a2a'], ['#bd5c2a', '#823a1c', '#4a2318', '#ff8a2a'], ['#e07430', '#a04a1e', '#5c2a18', '#ffb347'], ['#ff8a2a', '#c05a20', '#74341a', '#ffc858']];
/** Puts the iron of 重炮手's in the colours it has now; `own` false (anybody else's picture): cold. */
export function heatPlate(own: boolean): void {
  const L = own ? heatLook() : null, c = L && L.red > 0 ? GLOW[Math.min(3, Math.floor(L.red * 4))] : L?.ash ? ASH : COLD; if (PLATE[0] === c[0]) return;
  for (const i of [0, 1, 2]) PLATE[i] = c[i]; LIT = c[3]; ARM[0] = LEG[0] = c[1]; LEG[1] = c[2]; Object.assign(PAL, { a: c[0], b: c[1], c: c[2], G: c[3] });
}

/** A barrel's mouth: dark; while 过热 locks them, still red hot (playtest 218). */
export const mouthCol = (): string => { const L = PLATE[0] === COLD[0] ? heatLook() : null; return L?.locked ? (Math.floor(game.atime * 6) % 2 ? '#ff6a2a' : '#d8441c') : MOUTH; };
/** The rack on the back with what hangs on it. `out`: the cannon is on the shoulder, only the thin barrels are left; `spun` (加特林, BACKLOG 214): the thin ones are at the hip. */
export function rack(x: number, by: number, sway: number, out: boolean, spun = false): void {
  x = Math.round(x); const s = Math.round(Math.max(-1, Math.min(1, sway * 0.4)));
  px(x - 10, -31 + by, 2, 16, PLATE[2]); px(x - 12, -30 + by, 8, 2, PLATE[1]); px(x - 12, -18 + by, 8, 2, PLATE[1]); // the frame
  // six thin barrels in a bundle, low across the back and out behind: three rows of them, light, ink between, two brass bands, bright mouths
  if (!spun) for (let i = 0; i < 16; i++) { const u = x - 6 - i, v = Math.round(-20 + i * 0.45) + by + (i > 9 ? s : 0); px(u, v, 1, 8, INK_LINE); for (const [k, c] of [[0, LIT], [3, PLATE[0]], [6, PLATE[0]]] as const) px(u, v + k, 1, 2, i === 6 || i === 12 ? LAMP_EDGE : c); if (i > (mouthCol() === MOUTH ? 14 : 12)) for (const k of [0, 3, 6]) px(u, v + k, 1, 2, mouthCol()); }
  if (out) return;
  // the thick barrel aslant across the back, its mouth over the head
  limb(x - 7, -17 + by, x - 13, -40 + by, 6, 7, PLATE); px(x - 13, -28 + by, 7, 2, LAMP_EDGE);
  px(x - 17, -45 + by, 8, 4, PLATE[1]); px(x - 17, -45 + by, 8, 1, LIT); px(x - 15, -45 + by, 5, 1, mouthCol()); if (mouthCol() !== MOUTH) px(x - 16, -44 + by, 6, 2, '#a83a1a');
}
/** The breastplate over the torso: ribs of iron with a vent either side of the mark, its slats as hot as the bar. */
export function breastplate(x: number, by: number): void {
  x = Math.round(x);
  tone(x - 6, -30 + by, 12, 12, PLATE); px(x - 6, -30 + by, 12, 1, LIT); px(x - 6, -19 + by, 12, 1, LAMP_EDGE);
  vents(x, by, ventCol());
}
/** The two vents alone, `col` in their slats. */
export function vents(x: number, by: number, col: string): void {
  x = Math.round(x); for (const u of [-5, 3]) { px(x + u, -28 + by, 3, 8, MOUTH); for (const y of [-27, -25, -23]) px(x + u, y + by, 3, 1, col); px(x + u, -21 + by, 3, 1, col); }
}
/** Iron flaps over the hips and thighs, in place of a coat. */
export function tassets(x: number, by: number, sway: number, kneel: boolean): void {
  x = Math.round(x); const s = Math.round(sway * 0.4);
  tone(x - 6 - Math.max(0, s), -15 + by, 6, kneel ? 5 : 8, PLATE); px(x - 6 - Math.max(0, s), (kneel ? -10 : -7) + by, 6, 1, LAMP_EDGE);
  tone(x + 1, -15 + by, 5, kneel ? 4 : 6, PLATE); px(x + 1, (kneel ? -11 : -9) + by, 5, 1, PLATE[2]);
}
/** The shoulder plate, a size over anyone else's: three lames, rivets. */
export function shoulderPlate(x: number, by: number): void {
  bitmap(x - 3, -31 + by, ['...aGGa...', '.aGGaaabb.', 'aGaaaabbbc', 'cccccccccc', 'aGaaabbbbc', 'BcccccccBc', '.aaabbbbc.', '..ccccc...'], PAL);
}
/** Up to the gun, the grip, the brow: an iron sleeve. */
export const SLEEVE: Ramp = CANNON_DRESS.sleeve;

/** 前滚翻, about the middle of the ball: the back round in iron, a length of the barrel sticking out behind, the guard over the brow. */
export function cannonBall(eye: string): void {
  limb(-5, -3, -19, -9, 7, 7, PLATE); px(-15, -11, 2, 8, LAMP_EDGE); px(-23, -14, 5, 10, PLATE[1]); px(-23, -14, 5, 1, LIT); px(-23, -12, 1, 6, MOUTH);
  bitmap(-9, -10, [
    '.....aaaaab........',
    '...aaGGGGabb..a....',
    '..aaGHHHaiibibb....',
    '..aaHHHLbaabbbb....',
    '.abbHHLHLscccc.....',
    '.aBbHHLrsseS.......',
    'aabbbrrrrsSS.......',
    'aabbbbbbrrrppp.....',
    'aGbbbbbbmmpppp.....',
    'aGbbbVbmMMmpppq....',
    'aGbbbVbbmmppppq....',
    'aabbbVbbbppppqq....',
    'cabbbbbcBqqppqqk...',
    '.cbbbbccqqqqqkkk...',
    '.ccbbccPqqqkkkkk...',
    '..cccPPPPkkkkk.....',
    '....PPPPkkkk.......',
    '......PPkk.........',
  ], { ...PAL, r: SCARF[1], p: CANNON_DRESS.legs[0], q: CANNON_DRESS.legs[1], P: CANNON_DRESS.legs[2], k: LEATHER[1], m: MARK, M: TIP, V: ventCol(), e: eye });
}
