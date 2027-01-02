// What a 惩戒骑士 wears (BACKLOG 322, docs/ART.md M11 落地): black iron, a chain from the right shoulder to the left hip with its end trailing on the floor; on his back a square box wider than he is, three
// locks on it, in its seam a line of cold light as high as there is 长夜 in it, the lid hopping once it is full; a round shield of black iron with a piece broken out of its upper rim. The rest is the
// 骑士's of no branch (render/shieldOutfit.ts). In the sprite's frame.
import { boxNow } from '../logic/sins'; import { leastBox } from '../logic/sentence';
import { waveNow } from '../logic/sinArts';
import { game } from '../logic/state';
import { lampOn } from '../logic/shieldYard';
import { bust } from './faceKit';
import { bitmap, INK_LINE, tone, type Ramp } from './figure';
import { g, px } from './gfx';
import { HAIR, type Dress } from './heroBody';
import { FLAME, type Lamp } from './shieldKit';
import { knightBall, KNIGHT_DRESS } from './shieldOutfit';
import { pose } from './swordCards';

/** The walls' grey pressed down. */
export const BLACK_IRON: Ramp = ['#747b90', '#474d61', '#2b2f40'];
const CHAIN = '#7d92c4', CHAIN_LT = '#b8c6e6', CHAIN_DK = '#3a4466', WAX = '#8a2436', WAX_LT = '#b8405a', NIGHT = '#5fd0e0';
export const JUDGE_DRESS: Dress = { ...KNIGHT_DRESS, coat: BLACK_IRON, sleeve: [BLACK_IRON[1], BLACK_IRON[2], KNIGHT_DRESS.sleeve[2]], trim: BLACK_IRON[2] };

/** A chain link by link along a broken line: one seen from its face, one from its side. */
function chain(at: readonly (readonly [number, number])[]): void {
  let n = 0; for (let i = 1; i < at.length; i++) { const [x0, y0] = at[i - 1], [x1, y1] = at[i], d = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 3)); for (let k = i > 1 ? 1 : 0; k <= d; k++, n++) { const x = Math.round(x0 + ((x1 - x0) * k) / d), y = Math.round(y0 + ((y1 - y0) * k) / d); px(x - 1, y - 1, 3, 3, CHAIN_DK); if (n % 2) px(x - 1, y, 3, 1, CHAIN_LT); else { px(x - 1, y - 1, 2, 1, CHAIN_LT); px(x - 1, y + 1, 3, 1, CHAIN); } } }
}
/** The box on his back; `mine`: the hero's own, as full as it is. `face`: seen from behind, all of it. */
export function reliquary(x: number, by: number, sway: number, mine: boolean, face = false): void {
  const q = mine ? boxNow() : null, k = q ? Math.min(1, q.v / q.max) : 0, stamp = mine ? waveNow() : null, gap = stamp ? 1 - (game.atime - stamp.at) / 0.4 : 0, hop = gap > 0 ? Math.round(4 * Math.min(1, gap * 1.5)) /* 威压: it opens a crack (BACKLOG 331) */ : q && (q.full || q.v >= (leastBox() ?? Infinity)) /* enough for 化身 (BACKLOG 339) */ ? Math.round(Math.max(0, Math.sin(game.atime * 9)) * 2) : 0, w = face ? 17 : 12, u = Math.round(x) - (face ? 8 : 17) - Math.round(Math.max(0, sway) * 0.15), v = -33 + by, h = 18;
  px(u - 1, v - 1, w + 2, h + 2, INK_LINE); tone(u, v, w, h, BLACK_IRON); px(u, v, 1, h, BLACK_IRON[0]); px(u, v + h - 2, w, 2, BLACK_IRON[2]);
  const s = u + (face ? 8 : 4); px(s - 1, v + 4, 4, h - 6, '#14172a'); const lit = Math.round((h - 6) * k), fed = !!q && q.sinceGain > 0.34 && q.sinceGain < 0.6; /* it has just come in */ if (lit) { px(s, v + 4 + (h - 6) - lit, 2, lit, fed ? '#c8f2f6' : NIGHT); if (fed) px(s - 1, v + 4 + (h - 6) - lit, 4, 2, NIGHT); px(s, v + 4 + (h - 6) - lit, 2, 1, '#c8f2f6'); } // the seam, and how high what is in it stands
  for (const y of [5, 9, 13]) { px(u, v + y, w, 1, BLACK_IRON[2]); px(s - 2, v + y - 1, 2, 3, CHAIN); px(s - 2, v + y - 1, 2, 1, CHAIN_LT); } // three bands, a lock on each
  px(u - 2, v - 3 - hop, w + 4, 6, INK_LINE); px(u - 1, v - 2 - hop, w + 2, 4, BLACK_IRON[1]); px(u - 1, v - 2 - hop, w + 2, 1, '#9aa2b8'); if (hop) px(u, v + 2 - hop, w, hop, NIGHT); px(s - 1, v - 1 - hop, 3, 3, WAX); px(s - 1, v - 1 - hop, 2, 1, WAX_LT); // the lid, sealed
}
/** The end of the chain, from his left hip down and along the floor behind him. */
export function chainTail(x: number, by: number, sway: number, low: boolean): void { x = Math.round(x); const y = -15 + by, s = Math.round(Math.max(0, sway)); chain([[x - 5, y], [x - 9 - s, Math.min(-3, y + 8)], [x - 12 - s, -1], [x - 20 - 2 * s, low ? -1 : 0]]); }
/** … and across his chest, under the mark. `f`: the front moved so far as the shoulders turn. */
export function chainAcross(x: number, by: number, f: number): void { x = Math.round(x + f * 0.5); chain([[x + 5, -28 + by], [x + 4, -23 + by], [x - 1, -19 + by], [x - 6, -16 + by]]); }

/** The rows of the shield, from its middle how far to either side; above, its rim is broken away. */
const ROWS: readonly (readonly [number, number, number])[] = [[-7, -3, -1], [-6, -5, -1], [-5, -6, 0], [-4, -7, 1], [-3, -7, 3], [-2, -8, 6], [-1, -8, 8], [0, -8, 8], [1, -8, 8], [2, -7, 7], [3, -7, 7], [4, -6, 6], [5, -5, 5], [6, -3, 3]];
/** His shield where the round one would be (render/shieldKit.ts roundShield: the same words). */
export function brokenShield(x: number, y: number, wide: number, lamp: Lamp | null = null, tilt = 0): void {
  x = Math.round(x); y = Math.round(y);
  if (tilt || wide > 1) { g.save(); g.translate(x, y); g.rotate(tilt); if (wide > 1) g.scale(wide, wide); brokenShield(0, 0, Math.min(1, wide), lamp); g.restore(); return; }
  const span = (a: number, b: number): [number, number] => [Math.min(-1, Math.round(a * wide)), Math.max(a < -3 ? 0 : -1, Math.round(b * wide))];
  for (const [dy, a, b] of ROWS) { const [l, r] = span(a, b); px(x + l - 1, y + dy - 1, r - l + 2, 3, INK_LINE); }
  for (const [dy, a, b] of ROWS) { const [l, r] = span(a, b), n = r - l; if (n < 1) continue; px(x + l, y + dy, n, 1, BLACK_IRON[0]); if (n > 2 && dy > -6 && dy < 6) { px(x + l + 1, y + dy, n - 2, 1, BLACK_IRON[1]); px(x + r - 1, y + dy, 1, 1, BLACK_IRON[2]); } }
  const on = lamp && !(lamp.blink && Math.floor(game.atime * 8) % 2) ? lamp.tier : 0; if (wide < 0.6) { px(x - 1, y - 1, 2, 4, on ? FLAME[on] : CHAIN); return; }
  for (const [u, v] of [[-5, -1], [5, 1], [-3, 4], [3, 5]] as const) px(x + u, y + v, 1, 1, CHAIN_LT); px(x - 2, y - 4, 1, 2, BLACK_IRON[2]); px(x - 1, y - 2, 1, 2, BLACK_IRON[2]); // rivets; a crack down from where it broke
  if (!lampOn()) return; if (on > 1) px(x - 3, y, 6, 5, FLAME[1]); px(x, y - 1, 2, 1, '#b08d57'); px(x - 1, y, 4, 4, FLAME[0]); px(x - 2, y + 4, 5, 1, '#b08d57'); if (on) { px(x - 1, y + 1 - (on > 2 ? 1 : 0), 4, on > 2 ? 4 : 2 + (on > 1 ? 1 : 0), FLAME[on]); px(x, y + 2, 2, 1, '#fff6d8'); } // his own little lantern, painted on by hand
}
/** … flat under his feet. */
export function brokenFlat(x: number, y: number): void { px(x - 11, y - 1, 22, 4, INK_LINE); px(x - 10, y - 1, 20, 1, BLACK_IRON[0]); px(x - 9, y, 18, 1, BLACK_IRON[1]); px(x - 6, y + 1, 12, 1, BLACK_IRON[2]); px(x - 2, y + 2, 4, 1, CHAIN); }

/** A 前滚翻: the broken shield round him, the chain flying out behind. */
export function judgeBall(lamp: Lamp | null, own?: () => void): void { knightBall(lamp, () => { chain([[-4, -8], [-10, -6], [-13, 0], [-11, 6]]); if (own) { own(); return; } g.save(); g.translate(5, 4); brokenShield(0, 0, 1, lamp); g.restore(); }); }
/** The 对话头像 and the HUD's: a corner of the box behind the shoulder, black plates, a length of chain over them. */
export function judgeBust(): void {
  bitmap(14, 4, ['iiiiiiiiii', 'iaaaaaaaaa', 'ibbbbbbbbb', 'iiiiiiiiii', '.iabbssbbc', '.iabbssbbc', '.iLLbssbbc', '.iccccsccc', '.iabbssbbc', '.iabbssbbc', '.iLLbssbbc', '.iccccnccc', '.iabbsnbbc', '.iabbsnbbc'], { a: BLACK_IRON[0], b: BLACK_IRON[1], c: BLACK_IRON[2], i: INK_LINE, L: CHAIN_LT, s: '#14172a', n: NIGHT });
  bust(BLACK_IRON); bitmap(2, 18, ['..aaaab.', '.aaabbbb', 'aaabbbbc', 'abbbbbcc', 'cccccccc'], { a: BLACK_IRON[0], b: BLACK_IRON[1], c: BLACK_IRON[2] }); bitmap(15, 18, ['.aabbb..', 'aabbbbc.', 'abbbbbcc', 'bbbbbccc', 'cccccccc'], { a: BLACK_IRON[0], b: BLACK_IRON[1], c: BLACK_IRON[2] }); px(11, 21, 3, 1, HAIR[2]);
}
/** … in front of the scarf: the chain from the shoulder down. */
export function judgeChain(): void { chain([[21, 19], [17, 21], [12, 23]]); }

/** At rest as the 骑士 of no branch; now and then his shoulders go up and the box with them. */
export const JUDGE_IDLE = ['握-6,-21 竖2.05 倾1 沉0 扭-0.5 腿5/-5 盾10,-14 面1', '握-6,-20 竖2.05 倾2 沉2 扭-0.5 腿6/-6 盾10,-13 面1', '握-6,-22 竖2.05 倾-1 沉-1 扭-0.5 腿5/-5 盾10,-15 面1', '握-6,-20 竖2.05 倾1 沉1 扭-0.5 腿5/-5 盾10,-14 面1'].map((l) => pose(l));
