// What the small monsters are redrawn with (BACKLOG 179, docs/ART.md M6 统一重画), on top of render/figure.ts and the boss kit
// in render/bossFigure.ts: `mob` (one of them with its feet on the floor, tipped over when it is knocked about), legs that
// bend, a rod or arm at an angle, the timings they share, puffs of smoke. Looks only.
import { statusOf } from '../logic/status';
import type { Mon } from '../logic/types';
import { clamp } from '../logic/util';
import { figure, follow, INK_LINE, limb, WARM_LINE, type Frame, type Ramp } from './figure';
import { LATE, RISE, STAND, steps, type Steps } from './bossFigure';
import { g, px, tinted } from './gfx';
import type { Pix } from './pix';

export { INK_LINE, WARM_LINE };
export const CYAN = '#5fd0e0', CYAN_L = '#a8eef6';
/** Big enough for 星骸魔像's fist and 晨曦卫兵's spear, lying down too. */
export const MOB_FRAME: Frame = { w: 200, h: 140, ox: 100, oy: 104 };

/** How far it is tipped backwards: more the longer it is in the air, dropping flat on the floor, swinging up again. */
function tipped(e: Mon): number {
  const s = e.state, t = e.st, flat = -Math.PI / 2;
  if (s === 'air' || (e.dead && e.z > 0)) return -0.35 - Math.min(0.75, t * 2);
  if (s === 'down' || s === 'dead') return flat + 0.5 * (1 - Math.min(1, t / 0.12));
  return s === 'getup' ? flat * (1 - Math.min(1, t / 0.3)) ** 1.4 : 0;
}
/** Extra: `pivot` how far its back is from its middle (it lies on it), `tip` false: it never lies on its back, `over` drawn on it after (light, smoke; not on a silhouette), `of` whose picture. */
interface MobOpt { pivot?: number; tip?: boolean; over?: () => void; of?: object; ink?: string }
/** Draws `e` with its feet at (sx, sy): `paint` faces right, inside a figure. Living people have the wine-black ink line, the night's things the blue one. */
export function mob(e: Mon, sx: number, sy: number, living: boolean, paint: (p: Pix) => void, o: MobOpt = {}): void {
  const rot = o.tip === false || e.end === 'yield' ? 0 : tipped(e), pv = o.pivot ?? 7;
  g.save(); g.translate(sx, sy); g.scale(e.face, 1);
  figure(o.of ?? e, (p) => { if (rot) { g.translate(0, -pv); g.rotate(rot); g.translate(0, pv); } paint(p); }, living ? WARM_LINE : INK_LINE, MOB_FRAME);
  if (o.over && !tinted() && !rot) o.over();
  g.restore();
}
/** Nothing loose (smoke, steam) is drawn over a status outline (docs/PILLARS.md 状态提示). */
export const loose = (e: Mon): boolean => !tinted() && !e.dead && statusOf(e) === null;

/** Breath: px the chest rises, and the hands a little later; still while it acts. */
export function breathe(e: Mon): { up: number; late: number } {
  const f = Math.floor(e.anim * 2.6) % 4; return e.state === 'idle' || e.end === 'yield' ? { up: RISE[f], late: LATE[f] } : { up: 0, late: 0 };
}
/** One of six frames of its walk, or standing. */
export const gait = (e: Mon, rate: number, reach: number, lift: number): Steps => (e.state === 'walk' ? steps(e.anim * rate, reach, lift) : STAND);
/** Feet apart, `a` px ahead and `b` px behind. */
export const stance = (a: number, b: number): Steps => ({ legA: a, legB: -b, liftA: 0, liftB: 0, dip: 0 });
/** How far through `t` seconds of its state it is, 0 to 1. */
export const part = (e: Mon, t: number): number => clamp(e.st / Math.max(0.01, t), 0, 1);
/** Knocked back by a hit: thrown at once, swinging back over 0.4 s. */
export const jolt = (e: Mon, n: number): number => (e.state === 'hurt' || e.state === 'interrupted' ? -n * (1 - 0.7 * part(e, 0.4)) : 0);
/** Px its hanging cloth trails behind, with a slow swing of its own. */
export const trail = (e: Mon, max = 6): number => clamp(follow(e, e.vx * e.face, 0).x / 14, -max * 0.4, max) + Math.sin(e.anim * 2.2) * 0.9;

/** The point `d` px from (x, y), `a` radians below straight ahead. */
export const at = (x: number, y: number, a: number, d: number): [number, number] => [x + Math.cos(a) * d, y + Math.sin(a) * d];
/** A straight piece (a blade, a haft, a bone) from `d0` to `d1` px out of (x, y) at angle `a`. */
export function rod(x: number, y: number, a: number, d0: number, d1: number, w0: number, w1: number, c: Ramp): void {
  const p = at(x, y, a, d0), q = at(x, y, a, d1); limb(p[0], p[1], q[0], q[1], w0, w1, c);
}
/** Hip to knee to ankle, the knee forward, then the boot (toe forward). */
export function leg(hx: number, hy: number, fx: number, lift: number, w: number, c: Ramp, boot: Ramp): void {
  const ay = -3 - lift, kx = (hx + fx) / 2 + 1.5 + lift * 0.6, ky = (hy + ay) / 2; limb(hx, hy, kx, ky, w, w, c); limb(kx, ky, fx, ay, w, w - 1, c);
  const x = Math.round(fx), y = Math.round(-lift), h = w >> 1; px(x - h, y - 4, w, 3, boot[1]); px(x - h, y - 4, 1, 3, boot[0]); px(x - h, y - 1, w + 2, 1, boot[2]); px(x + h, y - 2, 2, 1, boot[0]);
}
/** One knee down: the shin along the floor behind, the near foot planted, its knee up. */
export function kneelLegs(hy: number, w: number, c: Ramp, far: Ramp, boot: Ramp): void {
  limb(-2, hy, -4, -2, w, w, far); limb(-4, -2, -10, -2, w - 1, w - 1, far); px(-12, -4, 3, 3, boot[1]);
  limb(1, hy, 6, -9, w, w, c); leg(6, -9, 6, 0, w, c, boot);
}

/** A puff of smoke or steam on the world: `r` px across, `a` of it there. */
export function puff(x: number, y: number, r: number, c: string, a: number): void {
  const a0 = g.globalAlpha; g.globalAlpha = a0 * a; r = Math.max(1, Math.round(r)); px(x - r / 2, y - r / 2, r, r, c); if (r > 2) { px(x - r / 2 - 1, y - r / 2 + 1, 1, r - 2, c); px(x + r / 2, y - r / 2 + 1, 1, r - 2, c); } g.globalAlpha = a0;
}
