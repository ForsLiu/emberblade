// What a 龙骑士 wears (BACKLOG 324, docs/ART.md M11 落地): plates of red bronze, scale over scale; slung across his back a long spear and the horned helmet he never puts on; while 火花 is something he holds, her reins about
// his left forearm. And she as his shield: a tall kite of scales like tiles, her head on the top of it, the mouth breathing, her tail curled for its point. The rest is the 骑士's of no branch (render/shieldOutfit.ts).
// In the sprite's frame.
import { game } from '../logic/state';
import { lampOn } from '../logic/shieldYard';
import { bust } from './faceKit';
import { bitmap, INK_LINE, limb, type Ramp } from './figure';
import { g, px } from './gfx';
import { HAIR, IRON, type Dress } from './heroBody';
import { HORN, PET_COLS, RED_SCALE, shieldHeat } from './pet';
import { FRONT, HELM, HELM_BALL, OPEN } from './petArt';
import { FLAME, roundShield, type Lamp } from './shieldKit';
import { knightBall, KNIGHT_DRESS } from './shieldOutfit';

export const BRONZE: Ramp = ['#d39a74', '#a4563c', '#4a3020'];
const SHAFT: Ramp = ['#b08d57', '#6b4a2f', '#4a3020'], STEEL = ['#e6ebf2', '#b4bac8'] as const, GOLD = '#b08d57', CORD = '#6b4a2f', CORE = '#fff6d8', GLOW = '#ffd36b', EMBER = '#ff7a3a';
const DULL: Ramp = ['#b4bac8', IRON[1], '#3a4468'];
const HELM_COLS = { a: BRONZE[0], b: BRONZE[1], c: BRONZE[2], h: HORN[0], i: HORN[1], k: INK_LINE };
export const DRAGON_DRESS: Dress = { ...KNIGHT_DRESS, coat: BRONZE, sleeve: BRONZE, trim: BRONZE[2] };

/** Scale over scale on his front, clear of the mark; three bright specks on each plate of the skirt. `f`: the front moved so far as the shoulders turn. */
export function scales(x: number, by: number, f: number, kneel: boolean): void {
  x = Math.round(x + f * 0.5); for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const u = x - 5 + i * 3 + (r % 2), v = -28 + by + r * 3; if (r < 2 && Math.abs(u + 1 - (x + 1)) < 3) continue; px(u, v, 2, 1, BRONZE[0]); px(u, v + 1, 2, 1, BRONZE[2]); }
  if (!kneel) for (const u of [-6, -4, -2, 2, 4, 6]) px(x + u, -12 + by + (Math.abs(u) % 4 ? 1 : 0), 1, 1, BRONZE[0]);
}
/** The spear aslant behind him, its head over his shoulder; before it, the horned helmet hung on the shaft. */
export function spearBack(x: number, by: number): void {
  x = Math.round(x); limb(x - 13, Math.min(-4, -9 + by), x + 4, -44 + by, 2, 2, SHAFT); px(x - 14, Math.min(-6, -9 + by), 3, 3, SHAFT[2]);
  px(x + 2, -46 + by, 4, 1, GOLD); px(x + 3, -49 + by, 3, 3, STEEL[1]); px(x + 4, -52 + by, 2, 3, STEEL[0]); px(x + 5, -54 + by, 1, 2, STEEL[0]); bitmap(x - 15, -32 + by, HELM, HELM_COLS);
}
/** Her reins wound three times about the forearm that ends at (`x`, `y`), the end of them swinging after him with its buckle. */
export function reins([x, y]: readonly [number, number], sway: number): void { x = Math.round(x); y = Math.round(y); for (let i = 0; i < 3; i++) px(x - 3 - i * 2, y - 3, 1, 5, GOLD); const u = x - 1 - Math.round(Math.max(0, sway) * 0.3), v = Math.min(-8, y + 2); px(u, v, 1, 6, CORD); px(u - 1, v + 5, 2, 2, GOLD); }
/** The round shield as he has it with her out of it: a rim of red bronze, one scale of hers let into it. */
export function scaledShield(x: number, y: number, wide: number, lamp: Lamp | null, tilt: number, /** beside her as a drill: two colours the fewer (BACKLOG 325) */ drill = false): void {
  roundShield(x, y, wide, lamp, tilt, drill ? DULL : undefined); g.save(); g.translate(Math.round(x), Math.round(y)); if (tilt) g.rotate(tilt); const w = Math.min(1, wide), at = (u: number): number => Math.round(u * w);
  for (const [dy, half] of [[-5, 6], [-4, 7], [-3, 7], [-2, 8], [-1, 8], [0, 8], [1, 8], [2, 7], [3, 7], [4, 6]] as const) { px(-at(half), dy, 1, 1, BRONZE[1]); px(at(half) - 1, dy, 1, 1, BRONZE[2]); } px(-at(5), -6, at(10), 1, BRONZE[0]); px(-at(3), -7, at(6), 1, BRONZE[0]); px(-at(5), 5, at(10), 1, BRONZE[2]); px(-at(3), 6, at(6), 1, BRONZE[2]);
  if (w > 0.6) { px(-6, 1, 3, 3, RED_SCALE[1]); px(-5, 4, 1, 1, RED_SCALE[1]); } g.restore();
}

/** From one row to the next how far it is from its middle to its edge: a kite. */
const HALF = [6, 7, 8, 8, 8, 8, 8, 8, 7, 7, 6, 6, 5, 4, 3, 2] as const, TOP = -5;
/** The shield she is, where the round one would be (render/shieldKit.ts roundShield: the same words), its point never under the floor. */
export function kiteShield(x: number, y: number, wide: number, lamp: Lamp | null = null, tilt = 0): void {
  x = Math.round(x); y = Math.round(Math.abs(tilt) < 0.3 ? Math.min(y, -12) : y); g.save(); g.translate(x, y); if (tilt) g.rotate(tilt); if (wide > 1) g.scale(1 + (wide - 1) * 0.6, 1); face(Math.min(1, wide), lamp); g.restore();
}
function face(wide: number, lamp: Lamp | null): void {
  const hot = shieldHeat(), w = (h: number): number => Math.max(2, Math.round(h * wide)), fire = hot > 0.2;
  HALF.forEach((h, i) => px(-w(h) - 1, TOP + i, w(h) * 2 + 2, 1, INK_LINE)); px(-2, 11, 5, 1, INK_LINE);
  HALF.forEach((h, i) => { const a = w(h), v = TOP + i; px(-a, v, a * 2, 1, RED_SCALE[2]); if (a > 2) px(-a + 1, v, a * 2 - 2, 1, RED_SCALE[1]); });
  for (let r = 0; r < 4; r++) { const v = TOP + 2 + r * 3, a = w(HALF[2 + r * 3]) - 1, c = hot > (r + 0.5) / 4 ? GLOW : RED_SCALE[0]; for (let u = -a + (r % 2) * 2; u + 3 <= a; u += 5) { px(u, v, 3, 1, c); px(u, v + 1, 1, 1, RED_SCALE[2]); px(u + 2, v + 1, 1, 1, RED_SCALE[2]); } } // like tiles
  px(0, 10, 3, 1, RED_SCALE[1]); px(2, 8, 2, 2, RED_SCALE[0]); // her tail curled up for the point
  if (wide < 0.6) { px(-3, TOP - 7, 5, 7, INK_LINE); px(-2, TOP - 6, 4, 6, RED_SCALE[1]); px(-3, TOP - 9, 2, 4, HORN[0]); px(1, TOP - 5, 1, 1, CORE); px(0, TOP - 2, 2, 1, fire ? GLOW : EMBER); return; }
  const C = { ...PET_COLS, y: BRONZE[0], e: EMBER, E: GLOW }; if (fire) bitmap(-4, -15, OPEN, C); else { bitmap(-6, -13, FRONT, { ...C, k: CORE }); if (Math.sin(game.atime * Math.PI) > 0.3) px(-1, -7, 3, 1, EMBER); } // looking out, she breathes; she turns her head to breathe fire
  const on = lamp && !(lamp.blink && Math.floor(game.atime * 8) % 2) ? lamp.tier : 0; if (!lampOn()) return; if (on > 1) px(-3, 1, 6, 5, FLAME[1]); px(-2, 0, 4, 1, GOLD); px(-2, 1, 4, 4, FLAME[0]); px(-2, 5, 4, 1, GOLD); if (on) { px(-1, 2 - (on > 2 ? 1 : 0), 3, on > 2 ? 4 : 2 + (on > 1 ? 1 : 0), FLAME[on]); px(0, 3, 1, 1, CORE); } // his own little lantern
}
/** … flat under his feet, her head out ahead. */
export function kiteFlat(x: number, y: number): void { px(x - 13, y - 1, 26, 5, INK_LINE); px(x - 12, y, 24, 1, RED_SCALE[0]); px(x - 12, y + 1, 24, 1, RED_SCALE[1]); px(x - 10, y + 2, 20, 1, RED_SCALE[2]); px(x + 11, y - 3, 6, 5, INK_LINE); px(x + 11, y - 2, 5, 4, RED_SCALE[1]); px(x + 11, y - 2, 4, 1, RED_SCALE[0]); px(x + 14, y - 1, 1, 1, CORE); px(x + 9, y - 5, 2, 3, HORN[0]); }
/** A 前滚翻: the iron wheel, the helmet's horns out of it at his back; whichever shield he has round him. */
export function dragonBall(lamp: Lamp | null, ward: boolean, own?: () => void, /** her wings in the place of the helmet */ bare = false): void { knightBall(lamp, () => { if (!bare) bitmap(-15, -14, HELM_BALL, HELM_COLS); if (own) { own(); return; } g.save(); g.translate(5, 4); if (ward) { g.scale(0.9, 0.8); face(1, lamp); } else scaledShield(0, 0, 1, lamp, 0); g.restore(); }, DRAGON_DRESS); }

/** The 对话头像 and the HUD's: the helmet's horns and the spear behind the shoulder, bronze plates with scales on them. */
export function dragonBust(): void {
  bitmap(14, 0, ['........is..', '.......iss..', '.......iSs..', '......iww...', '..h...iw..h.', '..hh.iw..hh.', '...hhww.hh..', '...iaaaabi..', '..iaabbbbci.', '..iabbbbbci.', '..iakkkkbci.', '..iabbbbbci.', '..iabbbbcci.', '...ibbccci..'], { a: BRONZE[0], b: BRONZE[1], c: BRONZE[2], h: HORN[0], i: INK_LINE, k: INK_LINE, s: STEEL[0], S: STEEL[1], w: SHAFT[0] });
  bust(BRONZE); const C = { a: BRONZE[0], b: BRONZE[1], c: BRONZE[2] }; bitmap(2, 18, ['..aaaab.', '.acabcbb', 'aaabbbbc', 'acbcbbcc', 'cccccccc'], C); bitmap(15, 18, ['.aabbb..', 'acbbcbc.', 'abbbbbcc', 'bcbbcbcc', 'cccccccc'], C); px(11, 21, 3, 1, HAIR[2]);
}
