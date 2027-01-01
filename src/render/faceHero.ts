// 诺瓦's 对话头像 (BACKLOG 182, docs/ART.md): messy star-white hair, the red scarf, a point of starlight in the eyes; 血刃 red
// eyes in 血怒 and the torn cloak, 灵阵师 a soul fire by the face, 剑圣 the high ponytail. 你的影子 (`ink`) is the same outline.
import { summonFace } from './summonOutfit';
import { chronoFace, CLOAK } from './chronoOutfit';
import type { BranchId } from '../logic/data';
import { px } from './gfx';
import { bitmap } from './figure';
import { HAIR, MARK, SCARF, SKIN, TIP } from './heroBody';
import { DRESS, GHOST, WINE } from './heroOutfit';
import { HIDE } from './gunnerOutfit';
import { PLATE } from './cannonOutfit';
import { CANVAS } from './clockOutfit';
import { CAPE } from './pistolOutfit';
import { ROBE } from './mageOutfit';
import { knifeBust, knifeMask } from './knifeOutfit';
import { ravenBust, ravenMist } from './ravenOutfit';
import { venomBust, venomRag } from './venomOutfit';
import { hunterBust, hunterFur } from './hunterOutfit';
import { knightBust, knightScarf } from './shieldOutfit';
import { paladinBust } from './holyOutfit'; import { judgeBust, judgeChain } from './judgeOutfit'; import { dragonBust } from './dragonOutfit';
import { abc, bust, INK_LINE, nose, skull } from './faceKit';

/** `gunner`: the 枪手 of no branch (BACKLOG 206). */
export type HeroLook = 'none' | 'gunner' | /** the 魔法师 of no branch (BACKLOG 251) */ 'mage' | /** the 刺客 of no branch (BACKLOG 286) */ 'assassin' | /** the 骑士 of no branch (BACKLOG 320) */ 'knight' | BranchId;
const EYE_Y = 11;

export function heroFace(look: HeroLook, red: boolean, ink = false): void {
  const wand = look === 'mage' || look === 'element' || look === 'summon' || look === 'chrono', robe = look === 'chrono' ? CLOAK : ROBE;
  if (look === 'chrono' && !ink) chronoFace(); // behind him (BACKLOG 254)
  if (look === 'assassin') knifeBust(); else if (look === 'raven') ravenBust(); else if (look === 'venom') venomBust(); else if (look === 'hunter') hunterBust(); else if (look === 'knight') knightBust(); else if (look === 'paladin') paladinBust(); else if (look === 'judge') judgeBust(); else if (look === 'dragon') dragonBust(); else bust(look === 'gunner' ? HIDE : look === 'cannon' ? PLATE : look === 'clock' ? CANVAS : look === 'pistol' ? CAPE : wand ? robe : DRESS[look].coat);
  // 魔法师: the big hood lying back round the neck, its lining dark; two silver stars on the robe
  if (wand) { bitmap(1, 12, ['....aa..........aa....', '..aabbb........abbba..', '.aabbbb........bbbbba.', 'aabbbbc........cbbbbba', 'abbbbcc........ccbbbbb', 'abbbccc........cccbbbb', 'abbccccc......ccccbbbb', 'abbccccccccccccccccbbb', '.bbbccccccccccccccbbb.', '..bbbbccccccccccbbbb..'], { a: robe[0], b: robe[1], c: robe[2] }); px(4, 21, 1, 1, '#c9ced8'); px(19, 20, 1, 1, '#c9ced8'); }
  // 双枪客 (BACKLOG 209): no hat on: it hangs behind the shoulder; the cape's collar turned up
  if (look === 'pistol') bitmap(1, 11, ['..aaa.', '.aabb.', 'aabbbb', 'abBbbb', 'abBbbb', 'abBbbb', 'aabbbc', '.abbc.', '..cc..'], { a: HIDE[0], b: HIDE[1], c: HIDE[2], B: '#b08d57' });
  if (look === 'blood') bitmap(1, 17, ['..aab.........ab...', '.aabbb.......abbb..', 'aabbbbb.....abbbbbb', 'abbbbb.......bbbbbb', 'bb.bb.........bb.bb', 'b...b..........b..b'], { a: '#5a6080', b: '#3c4674' });
  skull(SKIN, 'round', 6);
  const hair = [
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
  ], under = look === 'gunner' ? 8 : 0; // only what comes out from under the hat
  bitmap(4, 1 + under, hair.slice(under), { W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2], S: SKIN[1] });
  heroFace.eyes(red ? '#e02834' : '#2a3a6a'); if (!red && !ink) for (const x of [10, 15]) { px(x - 1, EYE_Y, 2, 2, '#1c2650'); px(x, EYE_Y, 1, 1, MARK); px(x - 1, EYE_Y + 1, 1, 1, MARK); } // two glints of starlight in the dark of each eye
  nose(EYE_Y + 1, SKIN[1]); px(12, 15, 3, 1, SKIN[2]);
  bitmap(5, 17, ['.aaaaaabbbbc.', 'aaabbbbbbbbcc', '.bbccbbbbccc.', '...cccccc....'], abc(SCARF)); bitmap(3, 19, ['..aab', '.aabb', 'aabbc', 'abbc.'], abc(SCARF)); if (look === 'knight' || look === 'paladin' || look === 'judge' || look === 'dragon') knightScarf(); if (look === 'judge') judgeChain();
  if (look === 'assassin' || look === 'raven' || look === 'venom' || look === 'hunter') knifeMask(); if (look === 'raven') ravenMist(); if (look === 'venom') venomRag(); if (look === 'hunter') hunterFur(); // (BACKLOG 287, 288)
  // the high ponytail: tied with azure up behind the crown, falling past the shoulder, an ink line between it and the hair
  if (look === 'saint') bitmap(1, 1, ['..HHHi....', '.HHLHHAA..', 'HHLHLHAAi.', 'HLHHLDi...', 'HHLHDi....', 'HLHLDi....', 'HHLHDi....', 'HLHLi.....', 'HHLDi.....', 'HLHDi.....', 'HHLDi.....', 'HLHi......', 'HHLi......', 'HLDi......', 'HHDi......', 'HLi.......', 'HD........', 'L.........'], { H: HAIR[0], L: HAIR[1], D: HAIR[2], A: '#5a72c8', i: INK_LINE });
  // the wide brim dipping ahead, brass goggles on the crown with a glint in each glass; the hair is out at both sides and over the brow under it
  if (look === 'gunner') bitmap(1, 1, [
    '.......aaaaaaa........', '......aabbbbbbbb......', '......abbbbbbbbbc.....', '......abBBBBBBBBc.....', '......iiBWgBWgBBi.....', '......iiBggBggBBi.....', '..aaaaaabBBBBBBcaaa...', 'aabbbbbbbbbbbbbbbbbbb.', '.ccbbbbbbbbbbbbbbbbbbb', '...cccccccccccccccccc.',
  ], { a: HIDE[0], b: HIDE[1], c: HIDE[2], B: '#b08d57', g: '#8a8f9c', W: TIP, i: INK_LINE });
  if (look === 'gunner') bitmap(17, 11, ['HHW', 'LH.', 'LHW', 'DL.', 'D..'], { W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2] });
  // 重炮手 (BACKLOG 207): the iron guard pushed up on the brow, its slits dark, a rivet at each end; a vent glowing at the edge of the plate
  if (look === 'cannon') {
    bitmap(5, 1, ['...aGGGGGGa...', '..aGaaaaaabb..', '.aGaaaaaaabbb.', '.aaiiiabiiibc.', '.aaiiiabiiibc.', 'BaaaaaaabbbbcB', '.bbbbbbbbbbcc.', '..iiiiiiiiii..'], { a: PLATE[0], b: PLATE[1], c: PLATE[2], G: '#b4b4c4', B: '#b08d57', i: INK_LINE });
    for (const y of [19, 21]) px(18, y, 3, 1, '#ff8a2a');
  }
  // 发条师 (BACKLOG 208): round goggles down over the eyes, the glints of starlight still in the glass; a brass head looking over the shoulder
  if (look === 'clock') {
    px(5, 11, 3, 2, '#4a3020'); bitmap(7, 9, ['.BBBB.BBBB.', 'BGiiBBGiiB.', 'BiWiBBiWiB.', 'BiiiBBiiiB.', '.BBBB.BBBB.'], { B: '#b08d57', G: '#8a8f9c', W: TIP, i: '#1c2650' });
    bitmap(1, 15, ['.GBB..', 'GBBBb.', 'BiiBb.', 'BiWBb.', 'BBBBb.'], { G: '#e0c088', B: '#b08d57', b: '#6b4a2f', i: INK_LINE, W: TIP });
  }
  if (look === 'pistol') for (const [x, r] of [[4, ['RR...', 'RrRR.', 'rrrrq', 'rrrqq', '.qqq.']], [15, ['...RR', '.RRrr', 'Rrrrq', 'rrrqq', '.qqq.']]] as const) bitmap(x, 15, r, { R: CAPE[0], r: CAPE[1], q: CAPE[2] });
  if (look === 'summon') summonFace(); // (BACKLOG 253)
  // 元素师 (BACKLOG 252): three small lights about the head, fire, ice, thunder
  if (look === 'element') { bitmap(1, 5, ['.f.', 'fF.', 'fFf', '.f.'], { f: '#ff8a2a', F: '#ffd36b' }); bitmap(20, 3, ['..i..', '.iWi.', 'iWWWi', '.iWi.', '..i..'].map((l) => l.slice(0, 4)), { i: '#bcd7ff', W: '#ffffff' }); bitmap(18, 0, ['.tt', 'tt.', 'ttt', '.t.'], { t: '#e6d98a' }); }
  if (look === 'blood') px(18, 19, 2, 1, WINE);
  if (look === 'rune') { bitmap(18, 6, ['..g..', '.gg..', '.gGg.', 'gGWGg', 'gWWWg', '.gWg.'], { g: '#7a9ce0', G: GHOST, W: '#f2f8ff' }); px(17, 11, 1, 3, GHOST); }
}
/** Both eyes, 2 px each: the shadow's alone, bright in the ink. */
heroFace.eyes = (col: string): void => { for (const x of [10, 15]) { px(x - 1, EYE_Y, 1, 2, col === '#5fd0e0' ? col : '#f4eee2'); px(x, EYE_Y, 1, 2, col); px(x - 1, EYE_Y - 1, 2, 1, INK_LINE); } };
