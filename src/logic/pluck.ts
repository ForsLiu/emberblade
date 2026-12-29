// 奥古斯丁's 摘星 (BACKLOG 119, SPEC M4 15., `do: pull`). Through the 1.2 s wind-up the cage orb opens (the weak spot
// lit: it can be interrupted) and an aim band runs over the floor from the hero to the orb; the blast box in front of him
// is drawn from the first frame (its direction locked then, `cdir`). Then for `drag.time` s the hero is dragged toward the
// spot `drag.stop` px in front of his body, at most `drag.max` px in all; not while in the air or invincible (a jump, a
// back-step, a roll), and the hero keeps the controls throughout (it moves the hero, never sets the hero's state). Then
// the box goes off once. What is drawn (render/warnings.ts) is read from here, as are the hit checks.
import { ROOM } from './consts';
import { W, sfx } from './state';
import { clamp } from './util';
import { statusOf } from './status';
import { boxHit, go, hitTarget } from './combat';
import { boxLane, inEllipse, type Ellipse, type Lane } from './zones';
import { burst, shake } from './fx';
import { turnTo } from './face';
import type { BossAttack } from './data';
import type { Mon } from './types';

type Drag = NonNullable<BossAttack['drag']>;

/** The cage orb's spot on the floor (the staff held out in front, the orb at its top). */
export const orbFloor = (e: Mon): { x: number; y: number } => ({ x: e.x + e.cdir * e.w * 0.7, y: e.y });

/** Where the drag ends: `stop` px in front of the boss's body, in its row (inside the room). */
export const pluckSpot = (e: Mon, d: Drag): { x: number; y: number } => ({ x: clamp(e.x + e.cdir * (e.w / 2 + d.stop), 10, ROOM.w - 10), y: e.y });

/** How far a well opened on that spot drags from (`drag.reach`, 你的影子's 引力井, BACKLOG 270); null: from anywhere. */
export const wellZone = (e: Mon, d: Drag): Ellipse | null => (d.reach ? { ...pluckSpot(e, d), rx: d.reach[0], ry: d.reach[1] } : null);

/** The blast box in front of him (the direction locked at the start of the wind-up). */
export const pluckBox = (e: Mon, A: BossAttack): Lane => boxLane({ x: e.x, y: e.y, face: e.cdir }, A.box!);

/** The hero can be dragged now: on the ground and not invincible (a hit with super armor still drags: it is not a hit). */
export const draggable = (): boolean => { const h = W.hero; return !!h && !h.dead && h.z <= 0 && statusOf(h) !== 'inv'; };

/** Wind-up: stands still facing the way locked at its start. */
export function pluckWind(e: Mon, _A: BossAttack, w: number): void {
  e.vx = 0; e.vy = 0; turnTo(e, e.cdir, 'move');
  if (e.st > w) { go(e, 'act'); e.drug = 0; sfx('swing'); }
}

/** The drag, then the blast; `done` ends the move (the boss's recovery). */
export function pluckAct(e: Mon, A: BossAttack, dt: number, done: () => void): void {
  const d = A.drag!, h = W.hero!; e.vx = 0; e.vy = 0; turnTo(e, e.cdir, 'move');
  if (e.st <= d.time + 1e-6) { // (the clock's float sum: the last frame of the drag lands a hair over `time`)
    const W0 = wellZone(e, d); if (!draggable() || (W0 && !inEllipse(W0, h.x, h.y))) return;
    const to = pluckSpot(e, d), dx = to.x - h.x, dy = to.y - h.y, dist = Math.hypot(dx, dy);
    const step = Math.min(dist, (d.max / d.time) * dt, d.max - (e.drug ?? 0));
    if (step <= 0 || dist <= 0) return;
    h.x = clamp(h.x + (dx / dist) * step, 10, ROOM.w - 10); h.y = clamp(h.y + (dy / dist) * step, ROOM.top, ROOM.bot);
    e.drug = (e.drug ?? 0) + step;
    return;
  }
  // the cage shuts: one blast in front
  const L = pluckBox(e, A);
  burst((L.x0 + L.x1) / 2, e.y, 30, 14, d.reach ? '#5fd0e0' : '#f2ead0', 120, 0.4, 2); shake(5); sfx('slam');
  if (!h.dead && boxHit({ x: e.x, y: e.y, z: e.z, face: e.cdir }, A.box!, h)) hitTarget(e, h, A.hit, e.x);
  done();
}
