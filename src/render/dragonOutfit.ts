// What a 龙骑士 wears (BACKLOG 324, docs/ART.md M11 落地): plates of red bronze, scale over scale; slung across his back a long spear and the horned helmet he never puts on; while 火花 is something he holds, her reins about
// his left forearm. And she as his shield: a tall kite of scales like tiles, her head on the top of it, the mouth breathing, her tail curled for its point. The rest is the 骑士's of no branch (render/shieldOutfit.ts).
// In the sprite's frame.
import { game } from '../logic/state';
import { lampOn } from '../logic/shieldYard';
import { bust } from './faceKit';
import { bitmap, INK_LINE, limb, type Ramp } from './figure';
import { g, px } from './gfx';
import { HAIR, LEATHER, type Dress } from './heroBody';
import { HORN, RED_SCALE, shieldHeat } from './pet';
import { FLAME, roundShield, type Lamp } from './shieldKit';
import { knightBall, KNIGHT_DRESS } from './shieldOutfit';
import { pose } from './swordCards';

export const BRONZE: Ramp = ['#e0a070', '#b0623c', '#6e3424'];
const SHAFT: Ramp = ['#8a6a48', '#5e4430', '#3a2a20'], STEEL = ['#e6ebf2', '#9aa2b4'] as const, REIN = '#8a2436', REIN_LT = '#c8455a', LAMP = '#ffb347', CORE = '#fff6d8', FIRE = '#ff8a2a';
export const DRAGON_DRESS: Dress = { ...KNIGHT_DRESS, coat: BRONZE, sleeve: [BRONZE[1], BRONZE[2], KNIGHT_DRESS.sleeve[2]], trim: BRONZE[2] };

/** Scale over scale on his front. `f`: the front moved so far as the shoulders turn. */
export function scales(x: number, by: number, f: number): void {
  x = Math.round(x + f * 0.5); for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const u = x - 5 + i * 3 + (r % 2), v = -27 + by + r * 3; if (r < 2 && i === 2) continue; /* (the mark is there) */ px(u, v + 1, 2, 1, BRONZE[2]); px(u, v, 1, 1, BRONZE[0]); }
}
/** The spear aslant behind him and the helmet hung on it. */
export function spearBack(x: number, by: number, sway: number): void {
  x = Math.round(x); const y = -24 + by; g.save(); g.translate(x - 4, y); g.rotate(-0.95); limb(-22, 0, 20, 0, 2, 2, SHAFT); px(-25, -1, 4, 3, BRONZE[2]); px(20, -2, 3, 4, BRONZE[0]); px(23, -2, 5, 4, STEEL[0]); px(23, 1, 5, 1, STEEL[1]); px(28, -1, 3, 2, STEEL[0]); px(17, 1, 3, 3, REIN_LT); g.restore();
  const u = x - 15 - Math.round(Math.max(0, sway) * 0.2), v = -27 + by; bitmap(u, v, ['h......h', 'hh....hh', '.hi..ih.', '.iaaaab.', '.aabbbbc', '.abkkkbc', '.abbbbbc', '..bcccc.'], { a: BRONZE[0], b: BRONZE[1], c: BRONZE[2], h: HORN[0], i: HORN[1], k: INK_LINE });
}
/** Her reins wound about the forearm that ends at (`x`, `y`). */
export function reins([x, y]: readonly [number, number]): void { x = Math.round(x); y = Math.round(y); px(x - 3, y - 4, 5, 1, REIN_LT); px(x - 4, y - 2, 5, 1, REIN); px(x - 1, y + 2, 1, 4, REIN); px(x, y + 5, 1, 2, REIN_LT); }

/** From one row to the next how far it is from its middle to its edge: a kite. */
const HALF = [5, 7, 8, 8, 8, 8, 8, 8, 7, 7, 6, 6, 5, 4, 3, 2] as const, TOP = -6;
/** The shield she is, where the round one would be (render/shieldKit.ts roundShield: the same words), its point never under the floor. */
export function kiteShield(x: number, y: number, wide: number, lamp: Lamp | null = null, tilt = 0): void {
  const big = Math.max(1, wide); x = Math.round(x); y = Math.round(Math.abs(tilt) < 0.3 ? Math.min(y, -12 * big) : y); g.save(); g.translate(x, y); if (tilt) g.rotate(tilt); if (wide > 1) g.scale(1 + (wide - 1) * 0.6, 1); face(Math.min(1, wide), lamp); g.restore();
}
function face(wide: number, lamp: Lamp | null): void {
  const hot = shieldHeat(), w = (h: number): number => Math.max(2, Math.round(h * wide)), breath = hot > 0.2 ? 3 : Math.sin(game.atime * 3) > 0.2 ? 1 : 0;
  HALF.forEach((h, i) => px(-w(h) - 1, TOP + i, w(h) * 2 + 2, 1, INK_LINE)); px(-2, 10, 4, 3, INK_LINE);
  HALF.forEach((h, i) => { const a = w(h), v = TOP + i, lit = hot > 0 && i / HALF.length < hot; px(-a, v, a * 2, 1, RED_SCALE[2]); if (a > 2) { px(-a + 1, v, a * 2 - 2, 1, lit ? FIRE : RED_SCALE[1]); if (i % 3 === 2) for (let u = -a + 1 + (i % 2) * 2; u < a - 1; u += 4) { px(u, v, 2, 1, RED_SCALE[2]); px(u, v - 1, 1, 1, lit ? CORE : RED_SCALE[0]); } } px(-a, v, 1, 1, RED_SCALE[0]); });
  px(-1, 10, 2, 2, RED_SCALE[1]); px(0, 11, 3, 1, RED_SCALE[0]); px(2, 9, 1, 2, FIRE); // her tail curled up for the point
  if (wide < 0.6) { px(-2, TOP - 6, 5, 6, RED_SCALE[1]); px(-3, TOP - 9, 2, 4, HORN[0]); px(2, TOP - 7, 2, 2, HORN[1]); px(1, TOP - 3, 3, 2, LAMP); return; }
  bitmap(-9, TOP - 9, ['hh..............', '.hh.........j...', '..hh.aaaaa.jj...', '...haabbbaajj...', '....abkbbkba....', '....abbbbbba....', '....cbnbbnbc....'], { a: RED_SCALE[0], b: RED_SCALE[1], c: RED_SCALE[2], h: HORN[0], j: HORN[1], k: CORE, n: INK_LINE }); // horns out to both sides, the left one whole from here: it is the other that is short
  px(-5, TOP - 2, 8, 2 + breath, INK_LINE); px(-4, TOP - 2, 6, 1 + breath, hot > 0.2 ? CORE : LAMP); px(-4, TOP - 2, 1, 1, CORE); px(1, TOP - 2, 1, 1, CORE); if (breath > 1) px(-3, TOP - 1, 4, breath, hot > 0.6 ? CORE : FIRE); px(-5, TOP + breath, 8, 1, RED_SCALE[2]);
  const on = lamp && !(lamp.blink && Math.floor(game.atime * 8) % 2) ? lamp.tier : 0; if (!lampOn()) return; if (on > 1) px(-3, 1, 6, 5, FLAME[1]); px(0, 0, 2, 1, '#b08d57'); px(-1, 1, 4, 4, FLAME[0]); px(-2, 5, 5, 1, '#b08d57'); if (on) { px(-1, 2 - (on > 2 ? 1 : 0), 4, on > 2 ? 4 : 2 + (on > 1 ? 1 : 0), FLAME[on]); px(0, 3, 2, 1, CORE); } // his own little lantern
}
/** … flat under his feet. */
export function kiteFlat(x: number, y: number): void { px(x - 13, y - 2, 26, 5, INK_LINE); px(x - 12, y - 1, 24, 1, RED_SCALE[0]); px(x - 12, y, 24, 1, RED_SCALE[1]); px(x - 8, y + 1, 16, 1, RED_SCALE[2]); px(x + 10, y - 4, 5, 4, RED_SCALE[1]); px(x + 9, y - 6, 2, 3, HORN[0]); px(x + 14, y - 2, 2, 1, LAMP); }
/** A 前滚翻: the helmet's two horns out at his back; whichever shield he has round him. */
export function dragonBall(lamp: Lamp | null, ward: boolean): void { knightBall(lamp, () => { px(-10, -9, 2, 4, HORN[0]); px(-12, -11, 2, 3, HORN[0]); px(-11, -1, 3, 2, HORN[1]); px(-13, -3, 2, 3, HORN[1]); g.save(); g.translate(5, 3); if (ward) { g.scale(0.9, 0.8); face(1, lamp); } else roundShield(0, 0, 1, lamp); g.restore(); }); }

/** The 对话头像 and the HUD's: the helmet's horns and the spear behind the shoulder, bronze plates with scales on them. */
export function dragonBust(): void {
  bitmap(14, 0, ['........is..', '.......iss..', '.......iSs..', '......iww...', '..h...iw..h.', '..hh.iw..hh.', '...hhww.hh..', '...iaaaabi..', '..iaabbbbci.', '..iabbbbbci.', '..iakkkkbci.', '..iabbbbbci.', '..iabbbbcci.', '...ibbccci..'], { a: BRONZE[0], b: BRONZE[1], c: BRONZE[2], h: HORN[0], i: INK_LINE, k: INK_LINE, s: STEEL[0], S: STEEL[1], w: SHAFT[0] });
  bust(BRONZE); const C = { a: BRONZE[0], b: BRONZE[1], c: BRONZE[2] }; bitmap(2, 18, ['..aaaab.', '.acabcbb', 'aaabbbbc', 'acbcbbcc', 'cccccccc'], C); bitmap(15, 18, ['.aabbb..', 'acbbcbc.', 'abbbbbcc', 'bcbbcbcc', 'cccccccc'], C); px(11, 21, 3, 1, HAIR[2]); void LEATHER;
}

/** At rest he puts a hand out behind him, to scratch 火花 under the chin. */
export const DRAGON_IDLE = ['握-6,-21 竖2.05 倾0 沉0 扭-0.5 腿5/-5 盾10,-14 面1', '握-6,-20 竖2.05 倾0 沉1 扭-0.5 腿5/-5 盾10,-14 面1', '握-6,-20 竖2.05 倾1 沉1 扭-0.6 腿5/-5 盾10,-13 面1', '握-6,-20 竖2.05 倾0 沉1 扭-0.5 腿5/-5 盾10,-14 面1'].map((l) => pose(l));
