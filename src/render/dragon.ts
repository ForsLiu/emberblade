// 赛琳娜的龙 (docs/ART.md 赛琳娜的龙, BACKLOG 118; redrawn for M6, BACKLOG 178): a red-scaled grown dragon with an old scar
// over one eye. Standing by her once she is lit (it rises out of her lance and wings), walking out with her, and asleep on
// the street just inside 落星镇's gate, its throat glowing with each snore. A little bigger than 火花.
import { game, W } from '../logic/state';
import { g, px, ell } from './gfx';
import { bitmap, figure, limb, WARM_LINE, type Ramp } from './figure';
import { bossLeg, breath, dome, lightOn, poly, steps } from './bossFigure';
import type { Mon } from '../logic/types';

/** Red scales (her lance has them back first), a paler belly, the scar, an ember glow at the throat. */
export const SCALE: Ramp = ['#c85048', '#a8323a', '#6e1e26'];
const SCALE_D: Ramp = ['#a8323a', '#6e1e26', '#48141e'], BELLY: Ramp = ['#e0a06c', '#b87448', '#7c4a30'], HORN: Ramp = ['#d8c4a0', '#a08864', '#6e5a44'], SCAR = '#e8c8a8', EMBER = '#ff9a3a', EYE = '#1a0a0a';

/** Its head looking right: swept horns, a long jaw, the scar down across the eye. */
const HEAD: readonly string[] = ['h...h...........', '.hi..hi.........', '..hi.shi........', '..ahiasaa.......', '.aabbbsbaaa.....', '.abbbksbbbbaaa..', 'abbbbbsbbbbbbkb.', 'bbbbbbbbbbbbbbb.', 'cbbbbccccccccc..', 'ccbbbbbbbbbb....', '.ccccbccccc.....', '...cccc.........'];

const standing = new WeakMap<object, object>();
/**
 * It stands by her, feet at (x, y), facing right: `walk` the walk cycle's angle (null: standing), `land` 0→1 as it comes
 * down (it rises out of the lance and wings, so it starts a little up), `fresh` the light still on it.
 */
export function drawDragon(e: Mon, x: number, y: number, walk: number | null, land = 1, fresh = false): void {
  let of = standing.get(e); if (!of) standing.set(e, of = {});
  const s = walk === null ? null : steps(walk, 5, 3), up = walk === null ? [0, 1, 1, 0][breath(e)] : s!.dip, t = e.anim, A = s?.legA ?? 0, B = s?.legB ?? 0, lA = s?.liftA ?? 0, lB = s?.liftB ?? 0;
  g.save(); g.translate(x, Math.round(y - (1 - land) * 18));
  figure(of, () => {
    // the tail trailing on the floor behind, its tip a leaf of scales
    let tx = -13, ty = -11 - up; for (let i = 0; i < 12; i++) { const a = 0.75 - i * 0.075 + Math.sin(t * 2 - i * 0.5) * 0.08, nx = tx - Math.cos(a) * 2.4, ny = Math.min(-2, ty + Math.sin(a) * 2.4); limb(tx, ty, nx, ny, 7 - i * 0.45, 7 - i * 0.45, SCALE); tx = nx; ty = ny; } poly([[tx + 1, ty - 1], [tx - 4, ty - 5], [tx - 7, ty], [tx - 3, ty + 1]], SCALE[2]);
    for (const [hx, f, l, c] of [[-7, -8 + B, lB, SCALE_D], [8, 9 + A, lA, SCALE_D], [-10, -11 + A, lA, SCALE], [5, 6 + B, lB, SCALE]] as const) bossLeg(hx, -11 - up, f, l, 5, c, c);
    dome(-1, -14 - up, 14, 6, SCALE); for (let i = 0; i < 6; i++) px(-9 + i * 4, -9 - up, 3, 2, BELLY[i > 3 ? 2 : 1]);
    // the neck curving up, pale underneath, spines along the back
    limb(9, -16 - up, 14, -25 - up, 9, 7, SCALE); limb(13, -14 - up, 17, -23 - up, 3, 3, BELLY); for (let i = 0; i < 6; i++) px(-12 + i * 4, -21 - up + Math.abs(i - 2), 2, 2, SCALE[2]);
    // the wings folded on its back
    poly([[-1, -18 - up], [-6, -33 - up], [-17, -25 - up], [-14, -21 - up], [-20, -16 - up], [-8, -15 - up]], SCALE_D[1]); limb(0, -17 - up, -6, -33 - up, 3, 2, SCALE); limb(-6, -33 - up, -20, -17 - up, 2, 1, SCALE); limb(-6, -32 - up, -12, -17 - up, 1, 1, SCALE_D);
    bitmap(9, -36 - up, HEAD, { a: SCALE[0], b: SCALE[1], c: SCALE[2], h: HORN[0], i: HORN[1], k: EYE, s: SCAR });
  }, WARM_LINE);
  if (fresh) lightOn(of, 0, -18, 40, 24, '#fff6d8', 0.7 * (1 - land)); // the hero's light still on it
  g.restore();
}

const asleep = {};
/**
 * It sleeps on the street at her feet (docs/ART.md 赛琳娜的龙): curled, its middle at x, the head at the left end facing into
 * town (the scar over its closed eye), the tail over the threshold on the right; the throat glows lamp orange with each
 * snore (town.json sound 12's cycle).
 */
export function drawStreetDragon(x: number, y: number): void {
  const t = game.frozen ? 0 : game.atime, k = (Math.sin(t * Math.PI * 2 / W.D.town.sounds['12'].every) + 1) / 2, b = Math.round(k * 2);
  g.globalAlpha = 0.32; ell(x, y, 22, 3, '#000'); g.globalAlpha = 1;
  g.save(); g.translate(x, y);
  figure(asleep, () => {
    limb(10, -4, 21, -2, 6, 3, SCALE); px(20, -3, 2, 1, SCALE[2]);
    dome(3, -7 - (b >> 1), 13, 6 + (b >> 1), SCALE); for (let i = 0; i < 5; i++) px(-5 + i * 4, -2, 3, 1, BELLY[i > 2 ? 2 : 1]); for (let i = 0; i < 5; i++) px(-4 + i * 4, -14 - b + Math.abs(i - 2), 2, 2, SCALE[2]);
    // a wing folded over its side, a foreleg under the chin
    poly([[-3, -12 - b], [9, -16 - b], [16, -7], [10, -8], [6, -4], [1, -7]], SCALE_D[1]); limb(-3, -12 - b, 9, -16 - b, 2, 2, SCALE); limb(9, -16 - b, 16, -7, 2, 1, SCALE); limb(8, -15 - b, 6, -5, 1, 1, SCALE);
    limb(-8, -3, -15, -2, 4, 3, SCALE_D);
    // the head resting on it, looking left: horns back, the eye shut under its scar
    g.save(); g.scale(-1, 1); bitmap(7, -12, ['h..h............', '.hi.shi.........', '..aiasaaa.......', '.abbbsbbbaaaa...', 'abbkkskbbbbbbkb.', 'bbbbbsbbbbbbbbb.', 'cbbbbccccccccc..', 'ccbbbbbbbbbcc...', '.cccccccccc.....'], { a: SCALE[0], b: SCALE[1], c: SCALE[2], h: HORN[0], i: HORN[1], k: EYE, s: SCAR }); g.restore();
  }, WARM_LINE);
  const a = g.globalAlpha; g.globalAlpha = a * (0.25 + 0.65 * k); ell(-10, -3, 3, 1.5, EMBER); g.globalAlpha = a;
  g.restore();
}
