// 诺瓦's 对话头像 (BACKLOG 182, docs/ART.md): messy star-white hair, the red scarf, a point of starlight in the eyes; 血刃 red
// eyes in 血怒 and the torn cloak, 灵阵师 a soul fire by the face, 剑圣 the high ponytail. 你的影子 (`ink`) is the same outline.
import type { BranchId } from '../logic/data';
import { px } from './gfx';
import { bitmap } from './figure';
import { HAIR, MARK, SCARF, SKIN, TIP } from './heroBody';
import { DRESS, GHOST, WINE } from './heroOutfit';
import { abc, bust, INK_LINE, nose, skull } from './faceKit';

export type HeroLook = 'none' | BranchId;
const EYE_Y = 11;

export function heroFace(look: HeroLook, red: boolean, ink = false): void {
  bust(DRESS[look].coat);
  if (look === 'blood') bitmap(1, 17, ['..aab.........ab...', '.aabbb.......abbb..', 'aabbbbb.....abbbbbb', 'abbbbb.......bbbbbb', 'bb.bb.........bb.bb', 'b...b..........b..b'], { a: '#5a6080', b: '#3c4674' });
  skull(SKIN, 'round', 6);
  bitmap(4, 1, [
    '....W...H..W...',
    '..W.HH.HHH.H...',
    '..HHHHHHHHHHW..',
    '.HHHHLHHHLHHH..',
    'W.HHLHHHLHHLHW.',
    '.HHHLHHLHHHLLH.',
    'HHHLHHHLHLHHLLW',
    '.HHLHLHLSLHSLL.',
    'WHLLLSLS.LS.LD.',
    '.HLLS.......LD.',
    'HHLD........DD.',
    '.HLD........D..',
    'W.LD........DW.',
    '..LDD......DD..',
    '...D........D..',
  ], { W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2], S: SKIN[1] });
  heroFace.eyes(red ? '#e02834' : '#2a3a6a'); if (!red && !ink) for (const x of [10, 15]) { px(x - 1, EYE_Y, 2, 2, '#1c2650'); px(x, EYE_Y, 1, 1, MARK); px(x - 1, EYE_Y + 1, 1, 1, MARK); } // two glints of starlight in the dark of each eye
  nose(EYE_Y + 1, SKIN[1]); px(12, 15, 3, 1, SKIN[2]);
  bitmap(5, 17, ['.aaaaaabbbbc.', 'aaabbbbbbbbcc', '.bbccbbbbccc.', '...cccccc....'], abc(SCARF)); bitmap(3, 19, ['..aab', '.aabb', 'aabbc', 'abbc.'], abc(SCARF));
  // the high ponytail: tied with azure up behind the crown, falling past the shoulder, an ink line between it and the hair
  if (look === 'saint') bitmap(1, 1, ['..HHHi....', '.HHLHHAA..', 'HHLHLHAAi.', 'HLHHLDi...', 'HHLHDi....', 'HLHLDi....', 'HHLHDi....', 'HLHLi.....', 'HHLDi.....', 'HLHDi.....', 'HHLDi.....', 'HLHi......', 'HHLi......', 'HLDi......', 'HHDi......', 'HLi.......', 'HD........', 'L.........'], { H: HAIR[0], L: HAIR[1], D: HAIR[2], A: '#5a72c8', i: INK_LINE });
  if (look === 'blood') px(18, 19, 2, 1, WINE);
  if (look === 'rune') { bitmap(18, 6, ['..g..', '.gg..', '.gGg.', 'gGWGg', 'gWWWg', '.gWg.'], { g: '#7a9ce0', G: GHOST, W: '#f2f8ff' }); px(17, 11, 1, 3, GHOST); }
}
/** Both eyes, 2 px each: the shadow's alone, bright in the ink. */
heroFace.eyes = (col: string): void => { for (const x of [10, 15]) { px(x - 1, EYE_Y, 1, 2, col === '#5fd0e0' ? col : '#f4eee2'); px(x, EYE_Y, 1, 2, col); px(x - 1, EYE_Y - 1, 2, 1, INK_LINE); } };
