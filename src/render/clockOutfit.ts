// What 发条师 wears (BACKLOG 208, docs/ART.md M8 落地·发条师): an ivory canvas apron with a row of pockets, round goggles down over
// the eyes with the two glints of starlight in them, a bulging pack with little brass heads looking out of it and a big
// wind-up key turning on its back. And the ball of a 前滚翻. The hair, the scarf, the mark, the lantern are 诺瓦's.
import { HAIR, head, LAMP_EDGE, LEATHER, MARK, SCARF, SKIN, TIP, type Dress } from './heroBody';
import { bitmap, INK_LINE, limb, tone, type Ramp } from './figure';
import { px } from './gfx';
import { GUN_DRESS, HIDE } from './gunnerOutfit';

/** Ivory canvas, its light the hair's own (24 colours a sprite). */
export const CANVAS: Ramp = [HAIR[0], '#c4baa4', '#847a70'];
export const CLOCK_DRESS: Dress = { coat: HIDE, sleeve: HIDE, legs: GUN_DRESS.legs, trim: LEATHER[1] };
const PAL = { a: HIDE[0], b: HIDE[1], c: HIDE[2], C: CANVAS[0], D: CANVAS[1], E: CANVAS[2], B: LAMP_EDGE, G: MARK, W: TIP, i: INK_LINE };

/** 诺瓦's own head with the goggles down: brass rims, dark glass, the starlight still in it, a strap round behind. */
export function clockHead(hx: number, hy: number, eye: string): void {
  head(hx, hy, eye);
  px(hx - 3, hy + 3, 5, 1, LEATHER[1]);
  bitmap(hx + 1, hy + 1, ['.BBB.BBB', 'BGiBBGiB', 'BiWiBiWB', 'BiiiBiiB', '.BBB.BBB'], PAL);
}

/** The big key standing out behind the pack, turning slowly: its bow wide, then edge on. */
export function packKey(x: number, y: number, t: number): void {
  const h = 1 + Math.round(Math.abs(Math.cos(t * 1.1)) * 4);
  px(x - 3, y - 1, 4, 2, LAMP_EDGE); px(x - 6, y - h, 3, h * 2, LAMP_EDGE); px(x - 6, y - h, 1, h * 2, MARK);
  if (h > 2) { px(x - 5, y - h + 1, 1, h - 2, INK_LINE); px(x - 5, y + 1, 1, h - 2, INK_LINE); }
}
/** One little brass head over the edge of the pack: a dome with a knob on it and one bright slit for its eyes (a round eye read as a second pair of goggles, BACKLOG 227). */
function peek(x: number, y: number, look: number): void { px(x + 1, y, 3, 1, MARK); px(x, y + 1, 5, 4, LAMP_EDGE); px(x + 4, y + 1, 1, 4, LEATHER[0]); px(x + 2, y - 1, 1, 1, LAMP_EDGE); px(x + look, y + 2, 4, 1, MARK); px(x, y + 3, 5, 1, LEATHER[1]); }
/** The pack on the back, full to bursting, with its key and whoever is looking out. */
/** `open` (总动员, BACKLOG 219): the lid thrown back, twice as many heads jostling out of it. */
export function pack(x: number, by: number, sway: number, t: number, open = false): void {
  x = Math.round(x); const s = Math.round(Math.max(-1, Math.min(1, sway * 0.4)));
  packKey(x - 14, -22 + by + s, t);
  const up = (k: number): number => (Math.sin(t * 1.7 + k * 2.1) > 0.3 ? 1 : 0), look = Math.sin(t * 0.9) > 0 ? 1 : 0;
  if (open) {
    const hop = (k: number): number => Math.round(Math.abs(Math.sin(t * 9 + k * 1.9)) * 4); limb(x - 15, -32 + by + s, x - 22, -41 + by + s, 4, 3, CANVAS); // the lid
    peek(x - 16, -39 + by - hop(0) + s, look); peek(x - 8, -40 + by - hop(1), 1 - look); peek(x - 12, -36 + by - hop(2), look);
  } else { peek(x - 14, -36 + by - up(0) + s, look); peek(x - 9, -37 + by - up(1), 1 - look); }
  bitmap(x - 15, -32 + by + s, ['.CCCCCCCCDD.', 'CCDDDDDDDDDE', 'aabbbbbbbbbc', 'aabbbbbbbbbc', 'abbBBbbbbbcc', 'abbBBbbbbbcc', 'aabbbbbbbbbc', 'abbbbbbbbbbc', 'abDDDDDDbbcc', 'abDEEEEDbbcc', 'abDEEEEDbbcc', 'abDDDDDDbbcc', 'abbbbbbbbbcc', '.abbbbbbbcc.', '..ccccccccc.'], PAL);
}
/** The apron over the shirt: a bib with its strap, a row of three pockets with tools in them; below the belt it hangs to the knee. */
export function apron(x: number, by: number, sway: number, kneel: boolean): void {
  x = Math.round(x); const s = Math.round(sway * 0.4);
  limb(x - 3, -29 + by, x - 1, -26 + by, 2, 2, CANVAS); tone(x - 4, -27 + by, 8, 11, CANVAS);
  for (let i = 0; i < 3; i++) { px(x - 4 + i * 3, -19 + by, 2, 3, CANVAS[2]); px(x - 4 + i * 3, -21 + by, 1, 2, i === 1 ? MARK : LAMP_EDGE); }
  px(x - 4, -16 + by, 9, 1, LEATHER[1]); px(x + 2, -16 + by, 2, 1, LAMP_EDGE);
  tone(x - 4 - Math.max(0, s), -15 + by, 8, kneel ? 6 : 9, CANVAS); px(x - 4 - Math.max(0, s), (kneel ? -10 : -7) + by, 8, 1, CANVAS[2]);
}

/** 前滚翻, about the middle of the ball: the pack round its back, the key standing out of it. */
export function clockBall(eye: string): void {
  px(-14, -6, 5, 2, LAMP_EDGE); px(-19, -11, 5, 12, LAMP_EDGE); px(-19, -11, 1, 12, MARK); px(-17, -9, 2, 3, INK_LINE); px(-17, -4, 2, 3, INK_LINE);
  bitmap(-9, -10, [
    '....CCCDD..........',
    '..CCDDDDDHHWH......',
    '.CabbbHHWHHLHHW....',
    '.aabbbHLHHLHHLH....',
    '.abbHHLLHBBBBB.....',
    '.abbHHLrsBiWiB.....',
    'aabBBrrrrBiiiB.....',
    'aabBBbbrrrCCC......',
    'aabbbbbbmmCDDD.....',
    'abDDDDbmMMmDDDE....',
    'abDEEDbbmmCDDDE....',
    'abDDDDbCCDDDEEE....',
    'cabbbbbcCDDDEEqk...',
    '.cbbbbccqDDEEkkk...',
    '.ccbbccPqqqkkkkk...',
    '..cccPPPPkkkkk.....',
    '....PPPPkkkk.......',
    '......PPkk.........',
  ], { ...PAL, H: HAIR[0], L: HAIR[1], s: SKIN[1], r: SCARF[1], q: CLOCK_DRESS.legs[1], P: CLOCK_DRESS.legs[2], k: LEATHER[1], m: MARK, M: TIP, i: eye });
}
