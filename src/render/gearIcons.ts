// Equipment slot icons (BACKLOG 66, docs/ART.md 装备图标和材料): one 12×12 icon per slot, drawn in code, outlined in
// 深夜蓝, inside a 1-pixel border of the grade colour; a small 暗金 lock in the top-left corner for a locked piece.
import { GUN_LOOK } from './epicGuns';
import { KNIFE_LOOK } from './epicKnives';
import { SHIELD_LOOK } from './epicShields';
import { STAFF_LOOK } from './epicStaffs';
import { TIER_COL } from '../logic/consts';
import type { Slot } from '../logic/data';
import { drawTo, px } from './gfx';

/** Icon canvas size: the 12×12 icon plus a 1-pixel grade border on each side. */
export const ICON = 14;
const INK = '#141a2e', GOLD = '#b08d57', STONE = '#4a4a5a', WOOD = '#6b4a2f', INDIGO = '#232a4a', BRASS = '#c9a24a', LAMP = '#ff8a2a', IVORY = '#efe3c8';
/** Ring gem colour by the ring's stat (ART: 冷却缩减 深靛, 技能范围 象牙白, 持续伤害强化 灯火橙). */
const GEM: Record<string, string> = { cdr: INDIGO, range: IVORY, dotUp: LAMP };

/** Each slot's picture, drawn in the 12×12 box at (0, 0). */
const ICONS: Record<Slot, (gem: string) => void> = {
  // a diagonal greatsword, crossguard sticking out both ways, point to the upper right
  weapon: () => {
    for (let k = 0; k < 7; k++) { px(4 + k, 6 - k, 2, 2, INK); px(4 + k, 6 - k, 1, 1, STONE); }
    px(2, 6, 1, 1, INK); px(3, 5, 1, 1, GOLD); px(4, 8, 1, 1, GOLD); px(5, 9, 1, 1, INK); px(2, 5, 1, 1, GOLD); px(5, 8, 1, 1, GOLD);
    px(1, 9, 2, 2, INK); px(2, 8, 1, 1, WOOD); px(1, 10, 1, 1, WOOD); px(3, 7, 1, 1, WOOD);
  },
  // a tunic with shoulders and one clasp down the front
  top: () => {
    px(1, 2, 10, 4, INK); px(2, 2, 8, 9, INK); px(2, 3, 8, 3, INDIGO); px(3, 6, 6, 4, INDIGO); px(1, 3, 1, 2, INDIGO); px(10, 3, 1, 2, INDIGO);
    px(4, 1, 4, 1, INK); px(6, 3, 1, 7, GOLD);
  },
  // trousers: a belt, two legs apart
  bottom: () => {
    px(2, 1, 8, 3, INK); px(3, 2, 6, 1, WOOD); px(2, 4, 4, 7, INK); px(6, 4, 4, 7, INK); px(3, 4, 2, 6, INDIGO); px(7, 4, 2, 6, INDIGO); px(5, 4, 2, 2, INDIGO);
  },
  // a round helmet with a visor slit, gold trim
  head: () => {
    px(3, 1, 6, 1, INK); px(2, 2, 8, 8, INK); px(3, 2, 6, 7, STONE); px(2, 9, 8, 1, GOLD); px(3, 6, 6, 1, INK); px(5, 2, 2, 4, GOLD);
  },
  // a tall boot in side view, toe to the right, dark sole
  shoes: () => {
    px(3, 1, 4, 9, INK); px(4, 1, 2, 8, WOOD); px(3, 6, 7, 4, INK); px(4, 7, 5, 2, WOOD); px(3, 10, 8, 1, INK); px(3, 9, 7, 1, INK);
  },
  // an open glove, five fingers spread, gold wrist clasp
  gloves: () => {
    px(3, 5, 7, 6, INK); px(4, 6, 5, 3, WOOD);
    // four fingers with a gap between each, and the thumb out to the left
    for (const [x, t] of [[3, 1], [5, 0], [7, 0], [9, 2]]) { px(x, t, 1, 6 - t, INK); px(x, t + 1, 1, 4 - t, WOOD); }
    px(0, 4, 3, 2, INK); px(1, 5, 2, 1, WOOD); px(3, 9, 7, 2, GOLD);
  },
  // a slanted bracelet ring with one stud
  bracelet: () => {
    // an ellipse tilted up to the right, drawn as stepped rows
    for (const [x, y, w] of [[5, 2, 5], [3, 3, 3], [9, 3, 2], [2, 4, 2], [9, 4, 2], [1, 5, 2], [8, 5, 2], [1, 6, 2], [7, 6, 2], [1, 7, 3], [5, 7, 3], [2, 8, 4]]) px(x, y, w, 1, GOLD);
    px(3, 9, 3, 1, BRASS); px(8, 1, 2, 2, BRASS); px(8, 0, 2, 1, INK);
  },
  // a thin chain bent into a U, a small lamp-orange pendant
  necklace: () => {
    for (const [x, y] of [[1, 1], [1, 3], [2, 5], [3, 6], [8, 6], [9, 5], [10, 3], [10, 1]]) px(x, y, 1, 2, GOLD);
    px(4, 7, 4, 1, GOLD); px(5, 8, 2, 3, INK); px(5, 9, 2, 1, LAMP);
  },
  // a small ring with a square stone on top, the stone coloured by the ring's stat
  ring: (gem) => {
    // a thick band (2 pixels) round a hole, the square stone on top
    px(2, 4, 8, 8, INK); px(3, 5, 6, 6, GOLD); px(5, 7, 2, 2, '#1a1422'); px(4, 7, 1, 2, GOLD); px(7, 7, 1, 2, GOLD);
    px(3, 0, 6, 5, INK); px(4, 1, 4, 3, gem);
  },
};

/** Draws a piece's icon on `ctx` (cleared first): grade border (`tier` < 0: an empty slot, only a thin 暗金 frame), the slot picture, a lock. */
/**
 * 史诗 weapons (docs/ART.md 神器（套装的件）, 剑士的史诗武器): its own card shrunk to 12×12, the same diagonal greatsword with
 * the blade colour, the crossguard and one feature of the card (`hi`: a few pixels along the blade, `ring`: the 回旋's rings).
 */
const STAR_W = '#fff6d8', STAR_G = '#ffd36b', WINE = '#6e1a2a', BLOOD = '#b3202a', GHOST = '#bcd7ff', NIGHT = '#1c2034';
export const EPIC_LOOK: Record<string, { blade: string; edge: string; guard: string; hi?: string; ring?: string }> = {
  meteorRain: { blade: INDIGO, edge: '#3a4470', guard: STAR_W, hi: STAR_G },
  thunder: { blade: STONE, edge: IVORY, guard: GOLD, hi: STAR_W },
  orbit: { blade: IVORY, edge: '#d8ccb0', guard: GOLD, ring: STAR_G },
  flaw: { blade: NIGHT, edge: '#2a3050', guard: WINE },
  bloodDrinker: { blade: WINE, edge: BLOOD, guard: GOLD, hi: BLOOD },
  hungryWolf: { blade: STONE, edge: IVORY, guard: IVORY, hi: '#9a9aa8' },
  requiemBlade: { blade: INDIGO, edge: '#3a4470', guard: GOLD, hi: GHOST },
  sleepless: { blade: STONE, edge: '#6a6a7a', guard: GHOST, hi: WOOD },
  thousand: { blade: IVORY, edge: '#d8ccb0', guard: GOLD, hi: GOLD },
  swordCase: { blade: IVORY, edge: GOLD, guard: GOLD, hi: STAR_W },
};
function epicIcon(fx: string): boolean {
  const L = EPIC_LOOK[fx]; if (!L) return false;
  for (let k = 0; k < 7; k++) { px(4 + k, 6 - k, 2, 2, INK); px(4 + k, 6 - k, 1, 1, L.blade); px(5 + k, 6 - k, 1, 1, L.edge); }
  if (L.hi) { px(6, 4, 1, 1, L.hi); px(8, 2, 1, 1, L.hi); px(10, 0, 1, 1, L.hi); }
  if (L.ring) { px(5, 3, 1, 1, L.ring); px(7, 5, 1, 1, L.ring); px(8, 1, 1, 1, L.ring); px(10, 3, 1, 1, L.ring); }
  px(2, 6, 1, 1, INK); px(3, 5, 1, 1, L.guard); px(4, 8, 1, 1, L.guard); px(5, 9, 1, 1, INK); px(2, 5, 1, 1, L.guard); px(5, 8, 1, 1, L.guard);
  px(1, 9, 2, 2, INK); px(2, 8, 1, 1, WOOD); px(1, 10, 1, 1, WOOD); px(3, 7, 1, 1, WOOD);
  return true;
}
/** A 枪手's weapon (docs/ART.md 装备图标·武器（枪，M8）): a revolver in side view, muzzle up right, a round 弹巢, the grip bent down left. */
function gunIcon(fx?: string): void {
  const col: Record<string, string> = { L: '#b4bac8', S: '#6a6a7a', G: GOLD, H: '#e0c070', K: INK, W: '#8a6340', D: WOOD, ...(fx ? GUN_LOOK[fx] : {}) }; // a 史诗 in its own colours (BACKLOG 212)
  paintRows(GUN, col);
}
const paintRows = (rows: readonly string[], col: Record<string, string>): void => rows.forEach((row, y) => [...row].forEach((c, x) => { if (c !== '.') px(x, y, 1, 1, col[c]); }));
const GUN = [
  '............',
  '.........LL.',
  '.......LLSS.',
  '.....LLSSS..',
  '...GGSSS....',
  '..GHHGS.....',
  '..GHKG.S....',
  '..DGGGS.....',
  '.WWD........',
  '.WWD........',
  'WWD.........',
  'WWD.........',
];
/** A 魔法师's weapon (docs/ART.md 装备图标·武器（法杖，M9）): a wooden staff leaning up right, a cloth round its middle, a gold band, a lozenge of a crystal with one face alight. */
const STAFF_COL: Record<string, string> = { W: '#94693f', D: WOOD, C: IVORY, G: GOLD, K: INK, B: '#3a4a8a', b: '#6f86d6', S: '#ffd36b' };
const STAFF = [
  '........KK..',
  '.......KSbK.',
  '......KSSbbK',
  '......KBSbbK',
  '.......KBBK.',
  '......GGKK..',
  '.....WDG....',
  '....CCD.....',
  '...CCD......',
  '..WDD.......',
  '.WDD........',
  'WDD.........',
];
/** A 史诗's in its own colours, its head another shape (BACKLOG 257). */
function staffIcon(fx?: string): void { const L = fx ? STAFF_LOOK[fx] : undefined; paintRows(L ? [...L.head, ...STAFF.slice(L.head.length)] : STAFF, L ? { ...STAFF_COL, ...L.col } : STAFF_COL); }
/** A 刺客's weapon (docs/ART.md 装备图标·武器（匕首，M10）): two short blades crossed, one point up, one down, cloth round the grips, a spot of dark gold at each guard. */
const DAGGERS_COL: Record<string, string> = { L: '#e6ebf2', S: '#b4bac8', s: '#6e7686', W: '#8a6340', D: WOOD, C: IVORY, G: GOLD };
const DAGGERS = [
  '.WD.......LL',
  'WCCD.....LSs',
  'DCWCG...LSs.',
  '.DCGD..LSs..',
  '..GDS.LSs...',
  '.....LSs....',
  '....LSsS....',
  '...LSs.LS...',
  '.GLSs...LS..',
  '.DGs.....LS.',
  'WCDG......LS',
  'CWD........L',
];
/** A 史诗's its own (BACKLOG 292). */
function daggersIcon(fx?: string): void { const L = fx ? KNIFE_LOOK[fx] : undefined; paintRows(L?.rows ?? DAGGERS, L?.col ?? DAGGERS_COL); }
/** A 骑士's weapon (docs/ART.md 装备图标·武器（剑盾，M11）): a round shield, the sword slanted behind it, hilt and point showing, a rivet in the middle. */
const SHIELD_COL: Record<string, string> = { L: '#e6ebf2', S: '#b4bac8', s: '#7c8496', d: '#4c5262', W: '#8a6340', D: WOOD, G: GOLD };
const SHIELD = [
  '..........LL',
  '.........LLs',
  '...dddd.LLs.',
  '..dLLSSdLs..',
  '.dLSSSSSds..',
  '.dLSSSSSsd..',
  '.dSSSGGSsd..',
  '.dSSSGGssd..',
  '.dSSSSSssd..',
  '..dSSsssd...',
  '.GGddddd....',
  'WDG.........',
];
export type WeaponPic = 'sword' | 'gun' | 'staff' | 'daggers' | 'shield';
/** Extras on a piece's icon (M5): `mark` the set's colour (a 3×3 square bottom left; `hollow` for an accessory set), `dot` the branch colour (2×2 top right), `fx` a 史诗's look. */
/** A 史诗's its own (BACKLOG 328). */
function shieldIcon(fx?: string): void { const L = fx ? SHIELD_LOOK[fx] : undefined; paintRows(L?.rows ?? SHIELD, L?.col ?? SHIELD_COL); }
export interface IconOpts { ring?: string; lock?: boolean; mark?: string; hollow?: boolean; /** a point in the middle of a solid mark (发条工坊, BACKLOG 222) */ pip?: string; dot?: string; fx?: string; /** whose weapon it is (BACKLOG 203, 248, 283); none: a sword */ pic?: WeaponPic }
export function drawGearIcon(ctx: CanvasRenderingContext2D, slot: Slot, tier: number, opts: IconOpts = {}): void {
  ctx.clearRect(0, 0, ICON, ICON);
  drawTo(ctx, () => {
    const edge = tier < 0 ? GOLD : TIER_COL[tier] ?? TIER_COL[0];
    px(0, 0, ICON, 1, edge); px(0, ICON - 1, ICON, 1, edge); px(0, 0, 1, ICON, edge); px(ICON - 1, 0, 1, ICON, edge);
    if (tier < 0) return;
    px(1, 1, 12, 12, '#1a1422');
    ctx.save(); ctx.translate(1, 1); if (opts.pic === 'gun') gunIcon(opts.fx); else if (opts.pic === 'staff') staffIcon(opts.fx); else if (opts.pic === 'daggers') daggersIcon(opts.fx); else if (opts.pic === 'shield') shieldIcon(opts.fx); else if (!(opts.fx && epicIcon(opts.fx))) ICONS[slot](GEM[opts.ring ?? ''] ?? IVORY); ctx.restore();
    if (opts.lock) { px(1, 3, 4, 3, GOLD); px(1, 1, 1, 2, GOLD); px(4, 1, 1, 2, GOLD); px(2, 1, 2, 1, GOLD); px(2, 4, 2, 1, INK); }
    // 灰烬's mark gets one ivory ash pixel (ART: 石墙灰加 1 像素象牙白的灰点)
    // 防具套: a solid square; 首饰套: a hollow ring (3×3 less the middle, ART 神器)
    if (opts.mark) { px(1, 10, 3, 3, opts.mark); if (opts.hollow) px(2, 11, 1, 1, '#1a1422'); else if (opts.pip) px(2, 11, 1, 1, opts.pip); else if (opts.mark.toLowerCase() === STONE) px(2, 11, 1, 1, IVORY); }
    if (opts.dot) px(11, 1, 2, 2, opts.dot);
  });
}

/** Material icon canvas size (docs/ART.md 材料: about 8×8). */
export const MAT = 8;
const STAR_GOLD = '#ffd36b', STAR_WHITE = '#fff6d8', PINK = '#ff7ab8';
/** Each grade's material in the 8×8 box: 铁屑, 精铁, 星铁, 星晶, 星砂. */
const MATS: (() => void)[] = [
  // three or four ragged iron scraps
  () => { px(0, 4, 3, 2, INK); px(1, 4, 1, 1, STONE); px(3, 1, 3, 2, INK); px(4, 1, 1, 1, STONE); px(4, 5, 4, 2, INK); px(5, 5, 2, 1, STONE); px(1, 1, 1, 2, STONE); },
  // a small trapezoid ingot with a bright edge on top
  () => { px(0, 6, 8, 2, INK); px(1, 3, 6, 3, STONE); px(2, 2, 4, 1, IVORY); px(1, 6, 6, 1, STONE); },
  // a dark ingot flecked with star-gold
  () => { px(0, 6, 8, 2, INK); px(1, 3, 6, 4, INDIGO); px(2, 2, 4, 1, INDIGO); px(2, 4, 1, 1, STAR_GOLD); px(5, 3, 1, 1, STAR_GOLD); px(4, 5, 1, 1, STAR_GOLD); },
  // an upright faceted pink crystal with a star-white highlight
  () => { px(3, 0, 2, 1, INK); px(2, 1, 4, 6, PINK); px(3, 7, 2, 1, INK); px(1, 2, 1, 4, INK); px(6, 2, 1, 4, INK); px(3, 1, 1, 3, STAR_WHITE); },
  // a small heap of glowing golden sand with a four-pointed sparkle on top
  () => { px(1, 6, 6, 2, STAR_GOLD); px(2, 5, 4, 1, STAR_GOLD); px(0, 7, 8, 1, BRASS); px(4, 0, 1, 5, STAR_WHITE); px(2, 2, 5, 1, STAR_WHITE); },
];
/** Draws the material of grade `tier` on `ctx` (cleared first). */
export function drawMatIcon(ctx: CanvasRenderingContext2D, tier: number): void {
  ctx.clearRect(0, 0, MAT, MAT);
  drawTo(ctx, () => MATS[tier]?.());
}
