// What the 夜罚者 is made of (BACKLOG 323, docs/ART.md 夜罚者): armour of a blue nearly black closed over the whole of him, half a head taller; on his back the box stands open, and from it two wings of
// iron leaves like prison gates, a thin line of dull star gold along each; on his chest the mark, and the crack that runs from it to the shoulder, light inside; two cold eyes in the helm, a lock of white hair and the red scarf
// out of the seams. In the sprite's frame before it is drawn `NIGHT_BIG` times as big.
import { nightNow } from '../logic/night';
import { game } from '../logic/state';
import type { Hero } from '../logic/types';
import { bitmap, INK_LINE, tone, type Ramp } from './figure';
import { g, px } from './gfx';
import { HAIR, MARK, TIP, type Dress } from './heroBody';
import { knightBall } from './shieldOutfit';

export const NIGHT_BIG = 1.18;
/** How long his blade is from the hand, px. */
export const NIGHT_SWORD = 37;
export const NIGHT_IRON: Ramp = ['#46506f', '#262d47', '#161b30'];
const FAR_IRON: Ramp = ['#2f3753', '#1d2339', '#12172a'], EDGE = '#d8ab4a', EYES = '#5fd0e0', STEEL: Ramp = ['#c3cad8', '#8b93a8', '#565d74'];
export const NIGHT_DRESS: Dress = { coat: NIGHT_IRON, sleeve: NIGHT_IRON, legs: [NIGHT_IRON[1], NIGHT_IRON[2], INK_LINE], trim: EDGE };

/** The executioner's blade: broad, its end cut off square. */
export function nightBlade(): void {
  px(3, -1, 8, 3, '#3a2230'); px(2, -2, 2, 5, EDGE); px(10, -5, 3, 11, EDGE); px(10, -5, 1, 11, '#f0cf7a');
  px(13, -4, 33, 8, STEEL[1]); px(13, -4, 33, 1, STEEL[0]); px(13, 2, 33, 2, STEEL[2]); px(15, -1, 24, 2, INK_LINE); px(45, -4, 1, 8, STEEL[0]); px(41, -1, 2, 2, INK_LINE);
}

/** One leaf of iron, hinged at the origin and hanging out along +x, `n` long: a frame, bars, a line of gold along its outer edge. */
function leaf(n: number, wide: number, c: Ramp, gold: boolean): void {
  px(0, -1, n, wide + 2, INK_LINE); px(0, 0, n, 2, c[0]); px(0, wide - 1, n, 1, c[2]); px(n - 2, 0, 2, wide, c[0]); for (let u = 2; u < n - 3; u += 4) { px(u, 2, 2, wide - 3, c[1]); px(u, 2, 1, wide - 3, c[0]); }
  if (gold) { px(1, 0, n - 1, 1, EDGE); px(n - 1, 0, 1, wide, EDGE); }
}
/** How the wings are held: 0 shut round him, 1 open; `sweep`: laid back (running, 掠过), `up`: over his head. */
function spread(h: Hero): { open: number; sweep: number; up: number } {
  const since = nightNow()?.since ?? 9, open = since < 0.3 ? 0.15 + 0.85 * (since / 0.3) ** 0.6 : 1, t = h.mt, k = h.state === 'move' ? h.mkey : null, fast = h.state === 'run' || k === 'dash';
  const beat = k === 'atk3' ? (t < 0.25 ? t / 0.25 : Math.max(-0.6, 1 - (t - 0.25) * 16)) : k === 'sentence' && t > 0.3 && h.move!.dur > 1 ? (t < 1.22 ? 0.9 : t < 1.5 ? -0.8 : 0) /* 末日审判 (BACKLOG 336) */ : k === 'nightOpen' ? (t < 0.1 ? -0.8 : 0.8) : k === 'air' ? (h.slammed ? -0.5 : 1) : h.state === 'jump' || h.state === 'air' ? Math.max(-0.3, Math.min(1, h.vz / -160)) : 0.06 * Math.sin(game.atime * 2.2);
  return { open, sweep: fast ? 0.55 : 0, up: beat };
}
/** Both wings, behind the body: [angle at rest, length, how wide, how far down the back it is hinged] of each leaf; the far wing stands nearly upright past his head, clear of whoever is before him (playtest 323: an enemy a little up the room was hidden, its wind-up with it). */
const NEAR = [[-2.05, 25, 10, 0], [-2.4, 26, 10, 1], [-2.75, 21, 9, 3]] as const, FAR = [[-1.62, 24, 8, 0], [-1.3, 19, 7, 1]] as const;
export function nightWings(h: Hero, x: number, by: number): void {
  const { open, sweep, up } = spread(h), X = Math.round(x), one = (list: readonly (readonly [number, number, number, number])[], far: boolean): void => {
    list.forEach(([a, n, w, d], i) => {
      const shut = far ? 1.2 : -4.5, late = Math.max(0, Math.min(1, open * list.length - (list.length - 1 - i) * 0.6)), rest = far ? a - 0.25 * up - sweep * 2.5 : a + 0.3 * up - sweep * 0.5, q = shut + (rest - shut) * (open >= 1 ? 1 : late);
      g.save(); g.translate(X + (far ? 2 : -7), -30 + d + by); g.rotate(q); if (!far) g.scale(1, -1); leaf(Math.round(n * (far && sweep ? 0.8 : 1)), w, far ? FAR_IRON : NIGHT_IRON, true); g.restore();
    });
  };
  one(FAR, true); one([...NEAR].reverse() as unknown as typeof NEAR, false);
}
/** The box on his back, its lid gone: what the wings grow out of. Nothing cold shows in it now: that is for his eyes. */
export function nightBox(x: number, by: number): void { x = Math.round(x); px(x - 14, -33 + by, 9, 17, INK_LINE); tone(x - 13, -32 + by, 8, 15, NIGHT_IRON); px(x - 13, -32 + by, 8, 1, EDGE); px(x - 11, -29 + by, 3, 9, INK_LINE); }
/** A leaf off the wing where his shield would be (盾击, 重锤, 后跳 …). */
export function nightPanel(x: number, y: number, wide: number, tilt: number): void {
  const w = Math.max(4, Math.round(13 * Math.min(1, wide))), h = 21; g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(tilt); if (wide > 1) g.scale(wide, wide); g.translate(-Math.round(w / 2), -Math.round(h / 2));
  px(-1, -1, w + 2, h + 2, INK_LINE); px(0, 0, w, h, NIGHT_IRON[1]); for (let u = 2; u < w - 2; u += 3) { px(u, 2, 1, h - 4, INK_LINE); px(u + 1, 2, 1, h - 4, NIGHT_IRON[0]); } px(0, 0, w, 1, EDGE); px(w - 1, 0, 1, h, EDGE); px(0, 1, 1, h - 1, NIGHT_IRON[0]); px(0, h - 1, w, 1, NIGHT_IRON[2]); px(0, 9, w, 2, NIGHT_IRON[0]); g.restore();
}
/** … flat under his feet. */
export function nightFlat(x: number, y: number): void { px(x - 11, y - 1, 22, 4, INK_LINE); px(x - 10, y - 1, 20, 1, EDGE); px(x - 10, y, 20, 2, NIGHT_IRON[1]); }

/** The helm, shut: a slit with two cold eyes, a low iron crest; his white hair out at the nape. `back`: from behind. */
export function nightHelm(hx: number, hy: number, back: boolean): void {
  bitmap(hx - 5, hy + 1, ['.H.', 'HHL', 'WHL', '.HD', 'W.D', '.D.'], { W: TIP, H: HAIR[0], L: HAIR[1], D: HAIR[2] });
  bitmap(hx - 3, hy - 6, ['....gg.....', '...gaab....', '..aaaabb...', '.aaaabbbb..', '.aaabbbbbc.', 'aaabbbbbbc.', 'aabbbbbbbcc', 'aabiiiiiiic', 'aabiiiiiiic', '.abbbibibbc', '.abbbibibc.', '..bbbibic..', '...bbbcc...'], { a: NIGHT_IRON[0], b: NIGHT_IRON[1], c: NIGHT_IRON[2], g: EDGE, i: INK_LINE });
  if (back) { px(hx, hy + 1, 7, 2, NIGHT_IRON[1]); px(hx, hy - 1, 5, 7, NIGHT_IRON[1]); return; }
  px(hx + 2, hy + 1, 2, 2, EYES); px(hx + 5, hy + 1, 2, 2, EYES);
}
/** The crack: from the mark up over the chest to the shoulder, white inside, a branch of it down the ribs. `mx`, `my`: the mark. */
export function nightCrack(mx: number, my: number): void {
  for (const [u, v] of [[2, -2], [3, -3], [3, -4], [4, -5], [5, -5], [6, -6], [-2, 3], [-3, 4], [-3, 5], [-4, 6]] as const) px(mx + u, my + v, 2, 1, MARK);
  for (const [u, v] of [[2, -2], [3, -4], [5, -5], [-3, 4]] as const) px(mx + u, my + v, 1, 1, TIP);
}
/** A 前滚翻: shut up in his wings. */
export function nightBall(): void { knightBall(null, () => { for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2 + 0.4); g.translate(-8, -11); leaf(17, 5, NIGHT_IRON, true); g.restore(); } px(-2, -1, 3, 2, MARK); }, NIGHT_DRESS); }
