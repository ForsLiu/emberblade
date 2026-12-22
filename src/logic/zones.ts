// Attack areas shared by the hit checks and the ground warnings, so a warning always shows exactly where the attack
// lands (docs/PILLARS.md: 预警画出来的范围，就是实际的判定范围; BACKLOG 19).
import { ROOM, ROOM_EDGE } from './consts';
import { clamp } from './util';
import type { AttackData, BossAttack } from './data';
import type { Mon } from './types';

/** A ground ellipse: center, half width and half depth. */
export interface Ellipse { x: number; y: number; rx: number; ry: number }
/** A ground strip from x0 to x1, `depth` px either side of row y. */
export interface Lane { x0: number; x1: number; y: number; depth: number }

export const inEllipse = (z: Ellipse, x: number, y: number): boolean => ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 < 1;

/** Bomb blast around its landing point: `radius` wide, `hitDepth` deep. */
export const blastZone = (x: number, y: number, A: AttackData): Ellipse => ({ x, y, rx: A.radius ?? 0, ry: A.hitDepth ?? 0 });

/**
 * Boss shock ring: it hits where |d − r| < band, d = hypot(dx, dy × yScale), while r grows to `radius`, so the whole area it
 * can reach is the ellipse of radius + band.
 */
export function ringZone(x: number, y: number, A: AttackData): Ellipse {
  const r = (A.radius ?? 0) + (A.band ?? 0);
  return { x, y, rx: r, ry: r / (A.yScale ?? 1) };
}

/** Where an imp's slammed bomb lands: `dist` px in front of it (kept off the walls). */
export const smashX = (e: Mon, A: AttackData): number => clamp(e.x + e.face * (A.dist ?? 0), 20, ROOM.w - 20);

/** Where a charge started now in direction `e.cdir` stops: after `time` s at `speed`, or at the wall margin. */
export const chargeEnd = (e: Mon, A: AttackData): number => clamp(e.x + e.cdir * (A.speed ?? 0) * (A.time ?? 0), A.wall ?? 0, ROOM.w - (A.wall ?? 0));

/** The strip the charge's attack box sweeps on its way from the boss to where it stops. */
export function chargeLane(e: Mon, A: AttackData): Lane {
  const box = A.box ?? [0, 0, 0, 0, 0], end = chargeEnd(e, A), back = e.x + e.cdir * box[0], front = end + e.cdir * box[1];
  return { x0: Math.min(back, front), x1: Math.max(back, front), y: e.y, depth: box[2] };
}

/** A ground point is inside a strip (x0 ≤ x ≤ x1, less than `depth` from its row). */
export const inLane = (L: Lane, x: number, y: number): boolean => x >= L.x0 && x <= L.x1 && Math.abs(y - L.y) < L.depth;

/** The strip a boss beam (`beam`, BACKLOG 30) covers: from the boss straight ahead (`cdir`) to the wall, at most `range` long, `half` px either side of its row. */
export function beamLane(e: Mon, A: BossAttack): Lane {
  const end = clamp(e.x + e.cdir * (A.range ?? 0), 0, ROOM.w);
  return { x0: Math.min(e.x, end), x1: Math.max(e.x, end), y: e.y, depth: A.half ?? 0 };
}

/**
 * The strip a 火枪劫匪 shot covers (BACKLOG 31): from the muzzle (its body edge) straight ahead (`cdir`, locked when it
 * takes aim) out to `reach`, stopping at the wall, `half` px either side of its row. The aim line drawn on the floor is this strip.
 */
export function shotLane(e: Mon, A: AttackData): Lane {
  const from = e.x + e.cdir * e.w / 2, end = clamp(e.x + e.cdir * (A.reach ?? 0), 0, ROOM.w);
  return { x0: Math.min(from, end), x1: Math.max(from, end), y: e.y, depth: A.half ?? 0 };
}

/**
 * Where a boss `roller` (大工头's 矿车, BACKLOG 33) runs: the cart starts behind the boss (its back edge) and rolls straight
 * ahead (`cdir`, locked when the wind-up starts) until it touches the wall. `from`/`to` are the cart's centre at the start
 * and the end; the strip is everything its box ([lo, hi] along, `box[2]` deep) sweeps on the way.
 */
export function rollerPath(e: Mon, A: BossAttack): { from: number; to: number; lane: Lane } {
  const box = A.box ?? [0, 0, 0, 0, 0], half = Math.max(-box[0], box[1]);
  const from = clamp(e.x - e.cdir * e.w / 2, half, ROOM.w - half), to = e.cdir > 0 ? ROOM.w - half : half;
  return { from, to, lane: { x0: Math.min(from, to) - half, x1: Math.max(from, to) + half, y: e.y, depth: box[2] } };
}

/**
 * 石像鬼's 角冲 (BACKLOG 106): it lowers its head and charges `reach` px straight ahead (`cdir`, locked with its start `cx`
 * when the wind-up begins), stopping short of the wall. The horn leads its centre by `half` px; the strip on the floor runs
 * from where it stood to where the horn tip ends up, `depth` px either side of its row. The aim band drawn from the start of
 * the wind-up is this strip, and the charge hits a hero inside it once the horn tip has passed them.
 */
export function hornPath(e: Mon, A: AttackData): { end: number; lane: Lane } {
  const end = clamp(e.cx + e.cdir * (A.reach ?? 0), ROOM_EDGE, ROOM.w - ROOM_EDGE), tip = end + e.cdir * (A.half ?? 0);
  return { end, lane: { x0: Math.min(e.cx, tip), x1: Math.max(e.cx, tip), y: e.y, depth: A.depth ?? 0 } };
}

/**
 * 墨影's 影跃 (BACKLOG 162): flat on the floor, it runs `reach` px straight ahead (`cdir`, locked with its start `cx` when the
 * wind-up begins), stopping short of the wall; its whole body leads by half its width, and the strip is `half` px either
 * side of its row. The aim band is this strip, and the run hits a hero inside it once its front has reached them. While it
 * runs (`lunge`) the strip shortens from behind to the back of its body: where it has already passed is safe again.
 */
export function leapPath(e: Mon, A: AttackData): { end: number; lane: Lane } {
  const end = clamp(e.cx + e.cdir * (A.reach ?? 0), ROOM_EDGE, ROOM.w - ROOM_EDGE), tip = end + e.cdir * e.w / 2;
  const back = e.state === 'lunge' && e.cdir * (e.x - e.cx) > e.w / 2 ? e.x - e.cdir * e.w / 2 : e.cx;
  return { end, lane: { x0: Math.min(back, tip), x1: Math.max(back, tip), y: e.y, depth: A.half ?? 0 } };
}

/**
 * 时之残影's 倒放 (BACKLOG 108): the floor strip under a melee box ([lo, hi] ahead of `a`, `box[2]` px either side of its
 * row), left where the first strike landed. The warning drawn from the first strike to the second is this strip, and the
 * second strike hits a hero standing inside it.
 */
export function boxLane(a: { x: number; y: number; face: number }, box: readonly number[]): Lane {
  const lo = a.face > 0 ? a.x + box[0] : a.x - box[1], hi = a.face > 0 ? a.x + box[1] : a.x - box[0];
  return { x0: lo, x1: hi, y: a.y, depth: box[2] };
}

/** Where a 星塔傀儡 orb (BACKLOG 108) leaves the crystal (its body edge ahead, `cdir`) and where it is gone: `reach` px out, or the wall. */
export function orbPath(e: Mon, A: AttackData): { from: number; to: number } {
  return { from: e.x + e.cdir * (A.muzzle?.[0] ?? e.w / 2), to: clamp(e.x + e.cdir * (A.reach ?? 0), 0, ROOM.w) };
}
