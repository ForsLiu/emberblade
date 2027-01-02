// The 骑士's 通用 史诗 (BACKLOG 328, docs/ART.md 骑士的史诗剑盾): a sword and a shield drawn as one, in the plain ones' place (render/shieldKit.ts sideSword, roundShield: the same words), what each
// is mostly on the shield. A 圣骑士's is as tall as his own; a 龙骑士 whose dragon is his shield or his drill has both on his back; the 夜罚者 has neither. Their pictures as equipment icons
// (render/gearIcons.ts), and what 星雹 and 回力盾 leave in the air (render/epicFx.ts).
import { game, save, W } from '../logic/state';
import { epicsNow } from '../logic/epics';
import { bellAge } from '../logic/paladinGear'; import { burstAge } from '../logic/judgeGear'; import { popsNow } from '../logic/dragonGear';
import { holyNow } from '../logic/holy';
import { epicHeld } from '../logic/sets';
import { thunderFlawNow } from '../logic/thunderFlaw';
import { lampOn } from '../logic/shieldYard';
import { clamp } from '../logic/util';
import { lookBranch } from '../logic/branch';
import { INK_LINE } from './figure';
import { FLAME, type Lamp } from './shieldKit';
import { g, px } from './gfx';

const STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#b08d57', SILVER = ['#e6ebf2', '#b4bac8', '#7c8496'] as const, WOOD = ['#9a7044', '#6e4a2c', '#4a2f1c'] as const, HIDE = ['#fbf5e6', '#e9dfca', '#b8a98c'] as const, SCORCH = '#4a2414', IRON = '#8a90a0';
const INDIGO = ['#4a5a9a', '#33417a', '#232a4a'] as const, DULL = ['#3a4060', '#262c48', '#1a1f34'] as const, HILT = '#6e4a2c';
// 圣骑士's own (BACKLOG 338)
const IVORY = ['#fbf5e6', '#dcd2bc', '#a2967e'] as const, DAWN = '#f2b48a', BRONZE = ['#d8b878', '#a8844e', '#735832'] as const, PATINA = '#6f8f6a', GLASS = ['#5c4a3e', '#c07a44', '#f2b48a', '#fff6d8'] as const;
// 惩戒骑士's own (BACKLOG 339)
const IRONS = ['#6a7186', '#474d61', '#2c3040'] as const, CHAIN = '#7d92c4', CHAIN_LT = '#b8c6e6', WAX = '#8a2436', WAX_LT = '#b8405a';
// 龙骑士's own (BACKLOG 340)
const TOOTH = ['#fbf5e6', '#dcd2bc', '#a2967e'] as const, SHELL = ['#e06a50', '#c8322a', '#7c1a24'] as const, IRON_BLK = ['#474d61', '#2c3040', '#191c28'] as const, EMBER = '#ff8a2a', LAMP_LT = '#ffc266';
/** How long the furnace of 火种 flares when a fire goes off (s). */
const LEAPS = 0.3;
/** How long the window of 空匣子 blows after he has changed back (s). */
const BLOW = 0.4;
/** How long the clapper of 晨钟 swings (s). */
const SWING = 0.5;
/** How long 缺口's broken edge flares when an interrupt lands, how long the skin of 滚雷 shakes after a bolt (s). */
const FLARE = 0.18, SHAKE = 0.35;
const flares = (): boolean => { const f = thunderFlawNow().flare; return f >= 0 && f < FLARE; };
const drummed = (): number => { const b = thunderFlawNow().bolts.at(-1); return b && b.age >= 0 && b.age < SHAKE ? b.age / SHAKE : -1; };
/** The small one of 回力盾 is out of its place. */
const thrown = (): boolean => epicsNow().orbit.length > 0;

/** The sword along +x from the hand, as long as the plain one. */
function blade(edge: string, mid: string, guard: string, point: () => void): void { px(11, -2, 18, 4, INK_LINE); px(5, -1, 4, 2, HILT); px(8, -3, 3, 6, guard); px(11, -1, 16, 1, edge); px(11, 0, 16, 1, mid); point(); }
const SWORDS: Record<string, () => void> = {
  meteorRain: () => blade(SILVER[0], SILVER[1], GOLD_DK, () => { px(25, -4, 6, 7, INK_LINE); px(26, -3, 4, 5, SILVER[1]); px(26, -3, 3, 2, SILVER[0]); px(27, -1, 2, 2, GOLD); px(28, -1, 1, 1, STAR); }), // blunt: a piece of a falling star for a point
  thunder: () => blade(SILVER[1], SILVER[2], WOOD[0], () => { px(27, -1, 2, 2, SILVER[0]); for (const x of [14, 19, 24]) px(x, -1, 2, 1, SCORCH); }),
  orbit: () => blade(SILVER[0], INDIGO[0], SILVER[0], () => { px(27, -1, 3, 1, SILVER[0]); px(27, 0, 2, 1, SILVER[1]); px(12, 0, 14, 1, INDIGO[1]); }),
  flaw: () => { const on = flares(); blade(on ? STAR : DULL[0], DULL[1], DULL[0], () => { px(27, -1, 2, 1, on ? STAR : DULL[0]); px(20, -1, 2, 1, INK_LINE); }); },
  daybreak: () => blade(IVORY[0], '#f4cf9c', GOLD_DK, () => { px(27, -1, 3, 1, STAR); px(27, 0, 2, 1, GOLD); px(8, -5, 3, 2, GOLD); px(8, 3, 3, 2, GOLD); px(9, -1, 1, 2, DAWN); }), // a guard like a ray up and a ray down
  matinBell: () => blade(BRONZE[0], BRONZE[1], BRONZE[2], () => { px(27, -1, 2, 1, BRONZE[0]); px(7, -4, 2, 8, BRONZE[0]); px(14, 0, 2, 1, PATINA); px(21, 0, 3, 1, PATINA); }),
  condemn: () => { px(10, -3, 19, 6, INK_LINE); px(5, -1, 4, 2, HILT); px(8, -4, 3, 8, CHAIN); px(11, -2, 17, 2, IRONS[0]); px(11, 0, 17, 2, IRONS[1]); px(27, -2, 1, 4, CHAIN_LT); for (const [x, y, w] of [[13, -1, 3], [18, -1, 4], [24, -1, 2], [14, 1, 4], [20, 1, 3]] as const) px(x, y, w, 1, CHAIN_LT); px(12, 0, 15, 1, WAX); }, // broad, its end cut off flat; names in it, one line through them
  emptyBox: () => { blade(SILVER[1], IRONS[0], CHAIN, () => { px(27, -1, 2, 1, SILVER[0]); }); px(-3, -4, 9, 8, INK_LINE); px(-2, -3, 7, 6, CHAIN); px(-1, -2, 5, 4, '#0e0c14'); px(-3, -7, 2, 5, INK_LINE); px(-2, -7, 2, 5, CHAIN_LT); }, // the pommel a small iron box, its lid up
  dragonTooth: () => { // a tooth, broad and sawn at the root, bent a little to its point; the root still glows
    px(5, -1, 4, 2, HILT); for (const [x, y, w, n] of [[8, -4, 6, 8], [14, -4, 6, 7], [20, -4, 5, 6], [25, -4, 4, 4], [29, -4, 2, 3]] as const) px(x, y, w, n, INK_LINE); for (const [x, y, w, n] of [[9, -3, 5, 6], [14, -3, 6, 5], [20, -3, 5, 4], [25, -3, 4, 2]] as const) { px(x, y, w, n, TOOTH[1]); px(x, y, w, 1, TOOTH[0]); px(x, y + n - 1, w, 1, TOOTH[2]); } px(29, -3, 1, 1, TOOTH[0]);
    px(9, -3, 2, 6, EMBER); px(11, -2, 1, 4, LAMP_LT); for (const x of [13, 16, 19]) px(x, x < 15 ? 2 : 1, 1, 1, INK_LINE);
  },
  kindling: () => { px(10, -3, 19, 6, INK_LINE); px(5, -1, 4, 2, HILT); px(8, -4, 3, 8, IRON_BLK[0]); px(11, -2, 17, 4, IRON_BLK[1]); px(11, -2, 17, 1, IRON_BLK[0]); px(11, -1, 9, 2, SHELL[1]); px(11, -1, 6, 2, EMBER); px(11, -1, 3, 2, LAMP_LT); for (const x of [20, 22]) px(x, -1, 1, 2, SHELL[2]); px(28, -1, 2, 2, IRON_BLK[0]); }, // glowing from the root half the way up
};

/** What a shield's face is made on: half its width in row `v` (from -1 at the top to 1). */
const half = (v: number): number => 8 * Math.pow(Math.max(0, 1 - Math.abs(v) ** 2.6), 0.45);
interface Face { rim: string; /** How wide the rim is, px (1). */ thick?: number; col: readonly [string, string, string]; /** What is on it: `at` squeezes across, `up` stretches upright. */ on: (at: (u: number) => number, up: (v: number) => number, wide: number, tall: boolean) => void; /** A bite out of it: this far in from its right edge in row `v`. */ bite?: (v: number) => number; /** Its own outline: half its width in row `v`. */ half?: (v: number) => number }
const FACES: Record<string, Face> = {
  // 星雹: pit beside pit, a grain of star in each
  meteorRain: { rim: SILVER[2], col: SILVER, on: (at, up) => { for (const [u, v] of [[-4, -4], [0, -5], [4, -4], [-5, 0], [5, 0], [-3, 4], [3, 4]] as const) { px(at(u) - 1, up(v) - 1, 3, 3, SILVER[2]); px(at(u), up(v), 2, 2, GOLD); px(at(u), up(v), 1, 1, STAR); } } },
  // 滚雷: a drum: hide drawn over wood, nails all round, burnt in the middle; it shakes when the thunder has been
  thunder: { rim: WOOD[1], thick: 2, col: HIDE, on: (at, up, _w, tall) => {
    for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * Math.PI * 2; px(at(Math.cos(a) * 7.4) - (Math.cos(a) > 0 ? 1 : 0), up(Math.sin(a) * 7) - (Math.sin(a) > 0 ? 1 : 0), 1, 1, '#c9d0dc'); } for (const [u, v, w, h] of [[2, -5, 1, 2], [1, -4, 1, 2], [0, -3, 1, 2], [-2, -2, 3, 1], [-2, -1, 1, 1], [-3, 0, 1, 2]] as const) px(at(u), up(v), w, Math.max(h, up(v + h) - up(v)), SCORCH); // iron nails in the wood; where the lightning went in, one crooked line
    const q = drummed(); if (q >= 0) { const r = 2 + Math.round(q * 9) % 5; px(at(-r), up(-r * 0.8), at(r) - at(-r), 1, STAR); px(at(-r), up(r * 0.8), at(r) - at(-r), 1, STAR); px(at(-r), up(-r * 0.8), 1, up(r * 0.8) - up(-r * 0.8), STAR); px(at(r), up(-r * 0.8), 1, up(r * 0.8) - up(-r * 0.8), STAR); } else if (tall) px(at(-1), up(-5), 2, 1, WOOD[0]);
  } },
  // 回力盾: a small one let into the large, its rim worn bright; while it is out only its bed is there
  orbit: { rim: SILVER[0], col: INDIGO, on: (at, up) => {
    for (let v = -4; v <= 4; v++) { const w = [2, 3, 4, 4, 4, 4, 4, 3, 2][v + 4]; px(at(-w), up(v), Math.max(1, at(w) - at(-w)), up(v + 1) - up(v), thrown() ? INDIGO[2] : SILVER[0]); if (!thrown() && w > 2) px(at(-w + 1), up(v), Math.max(1, at(w - 1) - at(-w + 1)), up(v + 1) - up(v), INDIGO[0]); }
    if (!thrown()) { px(at(-1), up(-1), 2, 2, GOLD); px(at(-2), up(-3), 2, 1, STAR); }
  } },
  // 缺口: no shine on it anywhere, and the upper right corner gone, as if bitten; an interrupt lights the edge where it broke
  flaw: { rim: DULL[0], col: DULL, bite: (v) => (v < -0.85 ? 5 : v < -0.55 ? 8 : v < -0.35 ? 9 : v < -0.15 ? 6 : v < 0 ? 3 : 0), on: (at, up) => { px(at(-4), up(-1), 1, 3, DULL[2]); px(at(-5), up(2), 2, 1, DULL[2]); px(at(1), up(4), 3, 1, DULL[2]); } },
  // 曙光: the sun half up over a line, seven straight rays out of it; in the middle the lamp, brighter with each stage of 圣能, as on his own
  daybreak: { rim: GOLD_DK, col: IVORY, on: (at, up, _w, tall) => {
    const y = up(1), lit = holyNow()?.n ?? 0, k = tall ? 1.5 : 1; for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI; for (let r = 5; r < 8; r += 0.5) { const u = Math.cos(a) * Math.min(r, 6.4), v = Math.sin(a) * r * k; if (Math.abs(u) < 6.5) px(at(u) - (u < -0.5 ? 1 : 0), Math.round(y - 1 - v), 1, 1, lit > 2 ? '#e8963a' : '#c07a34'); } }
    [5, 5, 4, 4, 2].forEach((w, i) => px(at(-w), y - 1 - i, Math.max(1, at(w) - at(-w)), 1, i < 2 ? '#e8a03a' : GOLD)); px(at(-6), y, at(6) - at(-6), 1, GOLD_DK); for (const [v, w] of [[2, 5], [4, 4]] as const) px(at(-w), y + Math.round(v * (k > 1 ? 1.3 : 1)), at(w) - at(-w), 1, DAWN);
    px(at(-1), y - 3, 2, 3, GLASS[lit]); if (lit) px(at(-1), y - 3, 1, 1, STAR); // the lamp: a small pane in the sun, clear of his own lantern under the line
  } },
  // 晨钟: a bell beaten flat, narrow above, wide at its lip, green where the rain has been; the clapper hangs in a slot in the middle and swings when it has rung
  matinBell: { rim: BRONZE[2], col: BRONZE, half: (v) => (v < -0.85 ? 2 : v < -0.6 ? 4 : v < -0.3 ? 5 : v < 0.3 ? 5 : v < 0.55 ? 6 : 8), on: (at, up, _w, tall) => {
    const t = bellAge(), way = t < SWING ? Math.round(Math.sin(t * 34) * 2.4 * (1 - t / SWING)) : 0, top = up(-4), low = up(1);
    for (const [u, v, w, h] of [[-5, 3, 2, 1], [3, -3, 2, 1], [3, 1, 1, 2], [-4, -1, 1, 1], [-6, 5, 3, 1], [3, 5, 4, 1]] as const) px(at(u), up(v), w, h, PATINA); px(at(-6), up(5) + 1, at(6) - at(-6), 1, BRONZE[2]); px(at(-3), up(-5), at(3) - at(-3), 1, BRONZE[2]);
    px(at(-2), top, at(3) - at(-2), low - top, '#3a2a18'); for (let y = top; y < low - 2; y++) px(at(0) + Math.round((way * (y - top)) / Math.max(1, low - top)), y, 1, 1, BRONZE[0]); px(at(0) - 1 + way, low - 3, 3, 3, t < SWING ? STAR : BRONZE[0]); if (tall) px(at(-1), up(-7), at(1) - at(-1), 2, BRONZE[0]);
  } },
  // 判罪: a board of iron for notices, a nail in each corner, a sheet on it with its lines struck out, a seal of wax at its foot
  condemn: { rim: CHAIN, col: IRONS, half: () => 7.6, on: (at, up) => {
    for (const [u, v] of [[-6, -7], [5, -7], [-6, 6], [5, 6]] as const) px(at(u), up(v), 1, 1, '#ffffff'); px(at(-4), up(-5), at(4) - at(-4), up(4) - up(-5), HIDE[1]); px(at(-4), up(-5), at(4) - at(-4), 1, HIDE[0]);
    for (const [v, w] of [[-4, 6], [-2, 5], [0, 6]] as const) { px(at(-3), up(v), Math.max(1, at(-3 + w) - at(-3)), 1, IRONS[2]); } px(at(-4), up(-2), at(4) - at(-4), 1, WAX); px(at(0), up(2), 3, 3, WAX); px(at(0), up(2), 2, 1, WAX_LT);
  } },
  // 空匣子: the front of a cell: a small window with bars, and nothing behind them; as he changes back it blows out of there
  emptyBox: { rim: CHAIN, col: IRONS, half: (v) => (Math.abs(v) > 0.85 ? 6 : 7.6), on: (at, up) => {
    const t = burstAge(), out = t < BLOW, l = at(-5), w = at(5) - l, top = up(-5), h = up(3) - top; px(l - 1, top - 1, w + 2, h + 2, CHAIN); px(l, top, w, h, out ? STAR : '#0e0c14'); if (!out) for (const u of [-3, 0, 3]) px(at(u), top, 1, h, CHAIN_LT); px(at(-5), up(5), at(5) - at(-5), 1, IRONS[2]); px(at(-1), up(4), 2, 2, CHAIN_LT);
    if (out) { const k = 1 - t / BLOW; for (let i = 0; i < 6; i++) px(Math.round(at(4) + (4 + i * 4) * (1.2 - k * 0.6)), top + 1 + ((i * 5) % Math.max(1, h)), 3, i % 2 ? 1 : 2, i % 3 ? CHAIN_LT : STAR); }
  } },
  // 龙牙: half an eggshell, red, its upper edge broken in teeth, dark inside
  dragonTooth: { rim: SHELL[2], col: SHELL, half: (v) => 8 * Math.pow(Math.max(0, 1 - Math.abs(v < 0 ? v * 0.86 : v) ** 2.2), 0.5), on: (at, up) => {
    px(at(-6), up(-8), at(6) - at(-6), up(-3) - up(-8), '#2a1018'); for (const [u, w, v] of [[-7, 2, -6], [-5, 2, -4], [-3, 2, -7], [-1, 2, -3], [1, 2, -6], [3, 2, -4], [5, 2, -7]] as const) { px(at(u), up(v), Math.max(1, at(u + w) - at(u)), up(-2) - up(v), SHELL[1]); px(at(u), up(v), Math.max(1, at(u + w) - at(u)), 1, TOOTH[0]); } // the broken edge, white where it broke
    for (const [u, v, w, n] of [[-5, 0, 2, 2], [1, 1, 3, 2], [-2, 4, 2, 2], [4, -1, 2, 1]] as const) px(at(u), up(v), w, n, SHELL[0]); px(at(-4), up(5), at(2) - at(-4), 1, EMBER); // speckled; something in it is warm still
  } },
  // 火种: a small furnace behind bars in a disc of black iron; the fire in it never goes out, and leaps when one of them goes off
  kindling: { rim: IRON_BLK[0], col: IRON_BLK, on: (at, up) => {
    const hot = game.atime - (popsNow().at(-1)?.at ?? -Infinity) < LEAPS, f = Math.floor(game.atime * 8) % 2; px(at(-5), up(-5), at(5) - at(-5), up(5) - up(-5), '#120a10'); px(at(-4), up(hot ? -4 : -1 - f), at(4) - at(-4), up(4) - up(hot ? -4 : -1 - f), SHELL[1]); px(at(-3), up(hot ? -3 : f), at(3) - at(-3), up(4) - up(hot ? -3 : f), EMBER); px(at(-1), up(hot ? -2 : 1), at(2) - at(-1), up(4) - up(hot ? -2 : 1), hot ? STAR : LAMP_LT);
    for (const u of [-5, -2, 1, 4]) px(at(u), up(-5), 1, up(5) - up(-5), IRON_BLK[0]); px(at(-5), up(-5), at(5) - at(-5), 1, '#7b8196'); px(at(-5), up(5) - 1, at(5) - at(-5), 1, IRON_BLK[0]); for (const [u, v] of [[-7, 0], [6, 0], [0, -7], [0, 6]] as const) px(at(u), up(v), 1, 1, '#9aa2b4'); // (four rivets)
  } },
};
/** His own little lantern, painted on by hand, as on every shield of his (docs/ART.md 还礼), low on the face. */
function lampOnIt(x: number, y: number, lamp: Lamp | null): void {
  const on = lamp && !(lamp.blink && Math.floor(game.atime * 8) % 2) ? lamp.tier : 0; if (!lampOn()) return;
  if (on > 1) px(x - 3, y - 1, 6, 5, FLAME[1]); px(x - 1, y - 2, 2, 1, INK_LINE); px(x - 2, y - 1, 4, 4, INK_LINE); px(x - 1, y - 1, 2, 4, on ? FLAME[on] : FLAME[0]); px(x - 2, y + 3, 4, 1, GOLD_DK); px(x - 2, y - 1, 4, 1, GOLD_DK); if (on > 1) px(x - 1, y, 1, 2, STAR);
}
function face(F: Face, wide: number, tall: boolean, lamp: Lamp | null): void {
  const ry = tall ? 14 : 8, k = ry / 8, rows: [number, number, number][] = [];
  for (let y = -ry; y < ry; y++) { const v = (y + 0.5) / ry, w = Math.max(2, Math.round((F.half ?? half)(v) * wide)); const r = w - Math.round((F.bite?.(v) ?? 0) * wide); if (r > -w) rows.push([y, -w, r]); }
  for (const [y, l, r] of rows) px(l - 1, y - 1, r - l + 2, 3, INK_LINE);
  rows.forEach(([y, l, r], i) => { const n = r - l, t = Math.min(F.thick ?? 1, n > 9 ? 9 : 1), edge = i < (F.thick ?? 1) || i >= rows.length - (F.thick ?? 1); px(l, y, n, 1, F.rim); if (edge || n < 4) return; px(l + t, y, n - 2 * t, 1, F.col[1]); px(l + t, y, Math.max(1, Math.round((n - 2 * t) * 0.3)), 1, F.col[0]); if (n > 7) px(r - t - 2, y, 2, 1, F.col[2]); });
  if (F.bite) for (const [y, , r] of rows) { const v = (y + 0.5) / ry; if (F.bite(v) > 0) px(r - 1, y, flares() ? 2 : 1, 1, flares() ? '#ffffff' : IRON); }
  if (wide < 0.6) return; F.on((u) => Math.round(u * wide), (v) => Math.round(v * k), wide, tall); lampOnIt(0, tall ? 5 : 2, lamp);
}
const worn = (): string | null => { const b = save.bag[save.worn.weapon]; return b && W.D.equipment[b.id]?.cls === 'knight' ? epicHeld() : null; };
/** The sword of the 史诗 worn, null: none (the caller draws the plain one). */
export const epicSword = (): (() => void) | null => SWORDS[worn() ?? ''] ?? null;
export type ShieldLook = (x: number, y: number, wide: number, lamp: Lamp | null, tilt: number) => void;
/** … and its shield, in the place of any of his. */
export function epicShield(): ShieldLook | null {
  const F = FACES[worn() ?? '']; if (!F) return null; const tall = lookBranch() === 'paladin';
  return (x, y, wide, lamp, tilt) => { const big = Math.max(1, wide); g.save(); g.translate(Math.round(x), Math.round(tall && Math.abs(tilt) < 0.3 ? Math.min(y + 2, -14 * big) : y)); if (tilt) g.rotate(tilt); if (wide > 1) g.scale(tall ? 1 + (wide - 1) * 0.6 : wide, tall ? 1 : wide); face(F, Math.min(1, wide), tall, lamp); g.restore(); };
}
/** … flat under his feet. */
export function epicFlat(x: number, y: number): void { const F = FACES[worn() ?? '']; if (!F) return; const w = lookBranch() === 'paladin' ? 14 : 10; px(x - w - 1, y - 1, w * 2 + 2, 4, INK_LINE); px(x - w, y - 1, w * 2, 1, F.rim); px(x - w + 1, y, w * 2 - 2, 1, F.col[0]); px(x - w + 4, y + 1, w * 2 - 8, 1, F.col[2]); }
/** Both on his back, the sword aslant behind the shield (a 龙骑士 whose dragon is in their place). */
export function epicBack(x: number, by: number): void {
  const s = epicSword(), e = epicShield(); if (!s || !e) return; g.save(); g.translate(Math.round(x) - 14, -42 + by); g.rotate(1.15); s(); g.restore(); e(x - 8, -24 + by, 0.75, null, -0.2);
}

/** Their pictures, as gearIcons.ts SHIELD: the face, the sword behind it. */
export const SHIELD_LOOK: Record<string, { rows: readonly string[]; col: Record<string, string> }> = {
  meteorRain: { rows: ['.........GGL', '.........LGG', '...dddd.LLs.', '..dLLSSdLs..', '.dLGSSGSds..', '.dSSSSSSsd..', '.dGSSGSGsd..', '.dSSSSSssd..', '.dSGSSGssd..', '..dSSsssd...', '.YYddddd....', 'WDY.........'], col: { L: SILVER[0], S: SILVER[1], s: SILVER[2], d: '#4c5262', G: GOLD, Y: GOLD_DK, W: WOOD[0], D: WOOD[1] } },
  thunder: { rows: ['..........LL', '.........LLs', '...WDWD.LLs.', '..WhhhhWLs..', '.DhhhhhhDs..', '.WhhkkhhHW..', '.DhhhkkhHD..', '.WhhkkhHHW..', '.DhhhhHHHD..', '..WhhHHHW...', '.WWDWDWD....', 'WDW.........'], col: { L: SILVER[0], s: SILVER[2], h: HIDE[0], H: HIDE[2], k: SCORCH, W: WOOD[0], D: WOOD[2] } },
  orbit: { rows: ['..........LL', '.........LLs', '...LLLL.LLs.', '..LiiiiLLs..', '.LiiLLiiLs..', '.LiLbbLiIL..', '.LiLbGbLIL..', '.LiLbbbLIL..', '.LiiLLLIIL..', '..LiiIIIL...', '.LLLLLLL....', 'WDL.........'], col: { L: SILVER[0], s: SILVER[2], i: INDIGO[1], I: INDIGO[2], b: INDIGO[0], G: GOLD, W: WOOD[0], D: WOOD[1] } },
  flaw: { rows: ['..........aa', '.........aab', '...aaa..aab.', '..abbbr..b..', '.abbbr......', '.abbbbr.r...', '.abbbbbrbr..', '.abbbbbbca..', '.abbbbbcca..', '..abbccca...', '.aaaaaaa....', 'WDa.........'], col: { a: DULL[0], b: DULL[1], c: DULL[2], r: IRON, W: WOOD[1], D: WOOD[2] } },
  daybreak: { rows: ['..RRRRRR..LL', '.RiiGiiiRLLs', '.RgiGigiRLs.', '.RigiigiRs..', '.RiiGGiiR...', '.RGGSSGGR...', '.RGGSSGGR...', '.RRRRRRRR...', '.RddddddR...', '.RiiiiiIR...', '.YRiiiIR....', 'WD.RRRR.....'], col: { L: '#ffffff', s: IVORY[2], R: GOLD_DK, i: IVORY[0], I: IVORY[1], g: '#d99a52', G: GOLD, S: STAR, d: DAWN, Y: GOLD_DK, W: WOOD[0], D: WOOD[1] } },
  matinBell: { rows: ['....RR....LL', '...RggR..LLs', '..RLggGR.Ls.', '..RLgggR.s..', '..RLgggR....', '.RLgkkgGR...', '.RLgkLkGR...', '.RvgkLkGR...', '.RvgkLkGR...', 'RLggkSkgGvR.', 'RRRRRSRRRRR.', 'WD..........'], col: { L: BRONZE[0], s: BRONZE[2], R: BRONZE[2], g: BRONZE[1], G: '#8a6b3e', k: '#3a2a18', S: STAR, v: PATINA, W: WOOD[0], D: WOOD[1] } },
  condemn: { rows: ['CCCCCCCCC.SS', 'CnaaaaanCSsS', 'CaPPPPPaCsS.', 'CaPkkkPaCS..', 'CaRRRRRaC...', 'CaPkkPPaC...', 'CaPPPPPaC...', 'CaPkkrRaC...', 'CaPPPRRaC...', 'CnaaaaanC...', 'CCCCCCCCC...', 'WD..........'], col: { C: CHAIN, n: '#ffffff', a: IRONS[1], P: HIDE[1], k: IRONS[2], R: WAX, r: WAX_LT, S: IRONS[0], s: CHAIN_LT, W: WOOD[0], D: WOOD[1] } },
  emptyBox: { rows: ['.CCCCCCC..LL', 'CaaaaaaaCLLs', 'CaCCCCCaCLs.', 'CaCbkbCaCs..', 'CaCbkbCaC...', 'CaCbkbCaC...', 'CaCbkbCaC...', 'CaCCCCCaC...', 'CaaaaaaaC...', 'CaaaLaaaC...', '.CCCCCCC....', 'BkB.........'], col: { C: CHAIN, a: IRONS[1], b: CHAIN_LT, k: '#0e0c14', L: '#ffffff', s: SILVER[2], B: IRONS[0] } },
  dragonTooth: { rows: ['..........TT', '.........TtT', '.T..T...Ttd.', 'RkTRkT.TTtd.', 'RRTRRTRTtd..', 'RrRRRRRttd..', 'RRRrrRRed...', 'RrRRRRRe....', 'RRRRrRd.....', '.RRRRRd.....', '..dedd......', 'WD..........'], col: { T: TOOTH[0], t: TOOTH[1], d: TOOTH[2], R: SHELL[1], r: SHELL[0], k: '#2a1018', e: EMBER, W: WOOD[0], D: WOOD[1] } },
  kindling: { rows: ['..........II', '.........IiI', '..IIIII.IiI.', '.IiiiiiIri..', 'IiGGGGGiIr..', 'IiGkGkGiIo..', 'IiGrGrGiI...', 'IiGoGoGiI...', 'IiGLGLGiI...', '.IiGGGiI....', '..IIIII.....', 'WD..........'], col: { I: IRON_BLK[0], i: IRON_BLK[1], G: '#7b8196', k: '#120a10', r: SHELL[1], o: EMBER, L: LAMP_LT, W: WOOD[0], D: WOOD[1] } },
};

/** How long a hailstone falls, and from how high; how long it bounces and lies broken (s). */
const FALL = 0.2, HIGH = 130, BOUNCE = 0.16, BITS = 0.24;
/** One stone of light: a broken lump of ice with corners to it, silver, a grain of star in each pit, turned `q` quarters (never round and yellow: there is no such thing in this sky). */
const LUMP: readonly (readonly [number, number, number])[] = [[-5, 0, 3], [-4, -3, 4], [-3, -5, 5], [-2, -5, 5], [-1, -6, 4], [0, -4, 6], [1, -4, 5], [2, -5, 3], [3, -2, 3], [4, -1, 1]];
function hail(x: number, y: number, q: number): void {
  const at = (u: number, v: number, w: number, h: number, c: string): void => { const r = q & 3; if (r === 0) px(x + u, y + v, w, h, c); else if (r === 1) px(x - v - h, y + u, h, w, c); else if (r === 2) px(x - u - w, y - v - h, w, h, c); else px(x + v, y - u - w, h, w, c); };
  for (const [v, a, b] of LUMP) at(a - 1, v - 1, b - a + 2, 3, INK_LINE); for (const [v, a, b] of LUMP) { const m = Math.round((a + b) / 2) - 1; at(a, v, b - a, 1, v < 0 ? '#ffffff' : SILVER[0]); at(m + 1, v, Math.max(0, b - m - 1), 1, v < 1 ? SILVER[1] : SILVER[2]); } // two faces, an edge between them
  for (const [u, v] of [[-3, -1], [1, -2], [2, 2]] as const) at(u, v, 2, 2, GOLD);
}
/** 星雹: pitted stones one after another straight down, each hops once and breaks. */
export function hailstones(cam: number): void {
  epicsNow().rain.forEach((s, i) => {
    const t = s.age - s.at, x = Math.round(s.x - cam), y = Math.round(s.y); if (t < -FALL || t > BOUNCE + BITS) return;
    if (t < 0) { const v = y - 6 - HIGH * (-t / FALL); g.globalAlpha = 0.5; px(x - 3, v - 34, 2, 26, '#ffe9b0'); px(x + 1, v - 26, 2, 18, STAR); g.globalAlpha = 1; hail(x, Math.round(v), Math.floor(s.age * 16) + i); return; }
    if (t < BOUNCE) { const u = t / BOUNCE; hail(x + Math.round(s.face * 7 * u), Math.round(y - 6 - 15 * Math.sin(Math.PI * u)), Math.floor(s.age * 16) + i); return; }
    const u = (t - BOUNCE) / BITS; g.globalAlpha = 1 - u * u; for (let k = 0; k < 9; k++) { const a = k * 0.7 + i, d = 3 + 15 * u; px(Math.round(x + s.face * 7 + Math.cos(a) * d) - 1, Math.round(y - 3 - Math.abs(Math.sin(a)) * 16 * u * (1.4 - u)), k % 3 ? 2 : 3, k % 3 ? 2 : 3, k % 3 === 2 ? GOLD : k % 2 ? '#ffffff' : SILVER[1]); }
  });
  g.globalAlpha = 1;
}
/** The floor a moment where one strikes, as wide as it does. */
export function hailGlow(cam: number): void {
  for (const s of epicsNow().rain) { const k = (s.age - s.at) / 0.25; if (k < 0 || k > 1) continue; g.globalAlpha = 0.14 * (1 - k); g.fillStyle = '#ffe9b0'; g.beginPath(); g.ellipse(s.x - cam, s.y, s.r, s.r * 0.6, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 0.4 * (1 - k); g.strokeStyle = GOLD; g.lineWidth = 1; g.stroke(); }
  g.globalAlpha = 1;
}
/** 回力盾: the small one going round him, its face and its back by turns, an arc of star gold behind it, its shadow under it. */
export function bucklers(cam: number): void {
  const h = W.hero; if (!h) return;
  for (const b of epicsNow().orbit) {
    const fade = clamp((b.lap * b.laps - b.age) / 0.1, 0, 1), up = h.z + 20, at = (a: number): [number, number] => [b.x - cam + Math.cos(a) * b.r, b.y + Math.sin(a) * b.depth], [x, fy] = at(b.a), X = Math.round(x), Y = Math.round(fy - up);
    g.globalAlpha = 0.3 * fade; g.fillStyle = '#0b0d18'; g.beginPath(); g.ellipse(X, fy, 8, 3, 0, 0, Math.PI * 2); g.fill();
    for (let i = 10; i > 0; i--) { const [u, v] = at(b.a - b.dir * (0.1 + i * 0.07)); g.globalAlpha = fade * (0.8 - i * 0.07); px(Math.round(u) - 1, Math.round(v - up) - (i < 4 ? 1 : 0), 2, i < 4 ? 3 : 2, i % 2 ? GOLD : '#ffe9b0'); }
    const turn = Math.cos(b.age * 26), w = Math.max(2, Math.round(7 * Math.abs(turn))), front = turn > 0; g.globalAlpha = fade; // edge on, face, edge on, back
    for (let v = -6; v <= 6; v++) { const r = Math.max(1, Math.round(w * Math.sqrt(1 - (v / 7) ** 2))); px(X - r - 1, Y + v - 1, r * 2 + 2, 3, INK_LINE); } for (let v = -6; v <= 6; v++) { const r = Math.max(1, Math.round(w * Math.sqrt(1 - (v / 7) ** 2))); px(X - r, Y + v, r * 2, 1, SILVER[0]); if (r > 2 && Math.abs(v) < 6) px(X - r + 1, Y + v, r * 2 - 2, 1, front ? INDIGO[0] : WOOD[1]); }
    if (w > 4) { if (front) px(X - 1, Y - 1, 3, 3, GOLD); else { px(X - 1, Y - 4, 2, 8, WOOD[0]); } } else { px(X - 1, Y - 5, 2, 10, SILVER[1]); px(X - (b.dir > 0 ? 1 : 0), Y - 5, 1, 10, INDIGO[1]); px(X - 1, Y - 1, 2, 2, GOLD); } // edge on: its rim, the boss of it out at the side
  }
  g.globalAlpha = 1;
}
/** 缺口's mark on whoever it broke: the print of a shield's rim, with its gap. `k`: 1 to 0. */
export function rimPrint(x: number, y: number, k: number): void {
  const u = 1 - k, r = 17 + 12 * u, n = 40; for (const [w, c, al] of [[5, '#10142a', 0.9], [3, u < 0.35 ? '#ffffff' : STAR, 1]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; if (a > 5.0 && a < 5.95) continue; /* the gap: up to the right */ g.globalAlpha = Math.min(1, k * 2.2) * al; px(Math.round(x + Math.cos(a) * r * 0.72 - w / 2), Math.round(y + Math.sin(a) * r - w / 2), w, w, c); }
  g.globalAlpha = Math.min(1, k * 2); for (const [a, d] of [[5.1, 5], [5.5, 9], [5.85, 6]] as const) px(Math.round(x + Math.cos(a) * (r * 0.72 + d * u * 3)), Math.round(y + Math.sin(a) * (r + d * u * 3)), 3, 3, STAR); g.globalAlpha = 1;
}
