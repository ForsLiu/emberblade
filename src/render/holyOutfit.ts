// What a 圣骑士 wears (BACKLOG 321, docs/ART.md M11 落地): ivory plate with a rim of dark gold, a long narrow cloth down his front; a shield twice as tall as the round one, a lamp behind glass in
// the middle of it that is brighter with each stage of 圣能, under it the little lantern of his own (还礼). The rest is the 骑士's of no branch (render/shieldOutfit.ts). In the sprite's frame.
import { holyNow } from '../logic/holy';
import { game } from '../logic/state';
import { lampOn } from '../logic/shieldYard';
import { bust } from './faceKit';
import { bitmap, INK_LINE, tone, type Ramp } from './figure';
import { g, px } from './gfx';
import { HAIR } from './heroBody';
import { FLAME, type Lamp } from './shieldKit';
import { knightBall, KNIGHT_DRESS } from './shieldOutfit';
import { pose } from './swordCards';
import type { Dress } from './heroBody';

export const IVORY: Ramp = ['#fbf5e6', '#dcd2bc', '#a2967e'];
const CLOTH: Ramp = ['#fffaf0', '#e9dfca', '#b8a98c'], RIM = '#b08d57', RIM_LT = '#d8b878', DAWN = '#f2b48a';
/** The glass of its lamp: dark, and with one, two, three stages on. */
const GLASS = ['#5c4a3e', '#c07a44', '#f2b48a', '#fff6d8'] as const;
export const PALADIN_DRESS: Dress = { ...KNIGHT_DRESS, coat: IVORY, sleeve: [IVORY[1], IVORY[2], KNIGHT_DRESS.sleeve[2]], trim: RIM };

/** From one row to the next how far it is from its middle to its edge. */
const HALF = [4, 6, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 7, 6, 6, 5, 5, 4, 3, 2] as const, TOP = -14;
/** The tower shield where the round one would be (render/shieldKit.ts roundShield: the same words), its foot never under the floor. */
export function towerShield(x: number, y: number, wide: number, lamp: Lamp | null = null, tilt = 0, lit = holyNow()?.n ?? 0): void {
  const big = Math.max(1, wide); x = Math.round(x); y = Math.round(Math.abs(tilt) < 0.3 ? Math.min(y + 2, -13 * big) : y);
  if (tilt || wide > 1) { g.save(); g.translate(x, y); g.rotate(tilt); if (wide > 1) g.scale(1 + (wide - 1) * 0.6, 1); face(0, 0, Math.min(1, wide), lamp, lit); g.restore(); return; } face(x, y, wide, lamp, lit);
}
function face(x: number, y: number, wide: number, lamp: Lamp | null, lit: number): void {
  HALF.forEach((h, i) => { const w = Math.max(2, Math.round(h * wide)) + 1; px(x - w, y + TOP + i, w * 2, 1, INK_LINE); }); px(x - Math.round(4 * wide), y + TOP - 1, Math.round(8 * wide), 1, INK_LINE); px(x - 1, y - TOP, 2, 1, INK_LINE);
  HALF.forEach((h, i) => { const w = Math.max(2, Math.round(h * wide)), v = y + TOP + i; px(x - w, v, w * 2, 1, i ? RIM : RIM_LT); if (w > 2 && i && i < HALF.length - 1) { px(x - w + 1, v, w * 2 - 2, 1, IVORY[1]); px(x - w + 1, v, Math.max(1, Math.round(w * 0.5)), 1, IVORY[0]); px(x + w - 2, v, 1, 1, IVORY[2]); } });
  if (wide < 0.6) { px(x - 1, y - 7, 2, 6, GLASS[lit]); return; }
  px(x, y + TOP + 2, 1, 4, RIM); px(x, y + 9, 1, 3, RIM); // the seam over the lamp and under the lantern
  if (lit > 1) { const a = g.globalAlpha; g.globalAlpha = a * (lit > 2 ? 0.75 : 0.45); px(x - 5, y - 7, 10, 7, DAWN); px(x - 3, y - 9, 6, 11, DAWN); g.globalAlpha = a; }
  px(x - 1, y - 9, 2, 1, RIM); px(x - 3, y - 8, 6, 1, RIM); px(x - 3, y - 7, 6, 6, RIM); px(x - 2, y - 7, 4, 6, GLASS[lit]); px(x - 3, y - 1, 6, 1, RIM); if (lit) { px(x - 1, y - 5, 2, 3, lit > 1 ? '#fffdf4' : '#f2b48a'); px(x - 1, y - 6, 1, 1, '#fff6d8'); }
  const tier = lamp && !(lamp.blink && Math.floor(game.atime * 8) % 2) ? lamp.tier : 0; if (!lampOn()) return; // his own little lantern, painted on by hand
  if (tier > 1) px(x - 3, y + 3, 6, 5, FLAME[1]); px(x, y + 2, 2, 1, RIM); px(x - 1, y + 3, 3, 4, FLAME[0]); px(x - 2, y + 7, 4, 1, RIM); if (tier) { px(x - 1, y + 4 - (tier > 2 ? 1 : 0), 3, tier > 2 ? 4 : 2 + (tier > 1 ? 1 : 0), FLAME[tier]); px(x, y + 5, 1, 1, '#fff6d8'); }
}
/** … flat under his feet. */
export function towerFlat(x: number, y: number): void { px(x - 15, y - 1, 30, 4, INK_LINE); px(x - 14, y - 1, 28, 1, RIM_LT); px(x - 13, y, 26, 1, IVORY[0]); px(x - 10, y + 1, 20, 1, IVORY[2]); px(x - 3, y + 2, 5, 1, RIM); }

/** The long narrow cloth, from under the mark to his knees, gold along both sides; kneeling, it lies over the knee. */
export function tabard(x: number, by: number, f: number, sway: number, kneel: boolean): void {
  x = Math.round(x + f); const y0 = -21 + by, n = kneel ? 11 : 16; for (let i = 0; i < n; i++) { const u = Math.round(x - 2 - (sway * 0.22 * Math.max(0, i - 5)) / 5), v = Math.min(-1, y0 + i); px(u, v, 5, 1, CLOTH[i % 5 === 4 ? 1 : 0]); px(u, v, 1, 1, RIM); px(u + 4, v, 1, 1, i < 6 ? RIM : CLOTH[2]); if (i === n - 1) px(u, v, 5, 1, RIM); }
  px(x - 3, -15 + by, 7, 1, RIM); if (!kneel) { px(x, -12 + by, 1, 4, DAWN); px(x - 1, -11 + by, 3, 1, DAWN); } // tied in at the belt; a small flame sewn on
}
/** A 前滚翻: the tall shield bent over him, a strip of the white cloth out of it. */
export function paladinBall(lamp: Lamp | null, own?: () => void): void { knightBall(lamp, () => { tone(-10, -8, 4, 9, CLOTH); px(-10, 1, 4, 1, RIM); if (own) { own(); return; } g.save(); g.translate(5, 2); g.scale(0.9, 0.72); face(0, 0, 1, lamp, holyNow()?.n ?? 0); g.restore(); }); }

/** The 对话头像 and the HUD's: the top of the tall shield behind the shoulder, ivory plates, three small candles behind the head. */
export function paladinBust(): void {
  for (const [x, y] of [[2, 3], [7, 0], [19, 2]] as const) { px(x, y + 2, 2, 4, IVORY[1]); px(x, y, 2, 2, '#ffd36b'); px(x, y, 1, 1, '#fff6d8'); }
  bitmap(14, 7, ['.iiiiiii.', 'irrrrrrri', 'iraaaabri', 'iraaaabri', 'iraBBBbri', 'irabLBbri', 'irabLBbri', 'iraBBBbri', 'iraaabbri', 'iraaabbri', 'iraaabbri', 'iraabbbri', 'iraabbbri'], { a: IVORY[0], b: IVORY[1], i: INK_LINE, r: RIM, B: RIM_LT, L: '#fff6d8' });
  bust(IVORY); bitmap(2, 18, ['..aaaab.', '.aaabbbb', 'aaabbbbc', 'abbbbbcc', 'rrrrrrrr'], { a: IVORY[0], b: IVORY[1], c: IVORY[2], r: RIM }); bitmap(15, 18, ['.aabbb..', 'aabbbbc.', 'abbbbbcc', 'bbbbbccc', 'rrrrrrrr'], { a: IVORY[0], b: IVORY[1], c: IVORY[2], r: RIM }); px(10, 21, 4, 3, CLOTH[0]); px(11, 21, 3, 1, HAIR[2]);
}

/** At rest both hands on the rim of it, the sword let hang behind. */
export const PALADIN_IDLE = ['握9,-28 竖1.6 倾1 沉0 扭-0.2 腿5/-5 盾12,-15 面1', '握9,-27 竖1.6 倾1 沉1 扭-0.2 腿5/-5 盾12,-15 面1', '握9,-27 竖1.6 倾2 沉1 扭-0.2 腿5/-5 盾12,-15 面1', '握9,-27 竖1.6 倾1 沉1 扭-0.2 腿5/-5 盾12,-15 面1'].map((l) => pose(l));
