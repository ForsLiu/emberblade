// Monster attack areas and their ground warnings (BACKLOG 19, docs/PILLARS.md 怪物和首领的设计规则):
// the warning drawn on the ground is exactly the area that hits, so both the attacks and the renderer use these shapes.
import { ROOM } from './consts';
import { W } from './state';
import { clamp } from './util';
import type { Actor, BombProj, Mon } from './types';

/** Ground warnings; `k` is how far along the wind-up or fuse it is (0–1). */
export type Warn =
  | { kind: 'blast'; x: number; y: number; rx: number; ry: number; k: number }
  | { kind: 'lane'; x0: number; x1: number; y: number; depth: number; k: number }
  | { kind: 'ring'; x: number; y: number; rx: number; ry: number; k: number };

/** Bomb blast: an ellipse of radius × depth around the landing spot; the hero's feet must be inside and below `height`. */
export function blastHits(cx: number, cy: number, t: Actor): boolean {
  const B = W.D.monsters.imp.bomb, dx = (t.x - cx) / B.radius, dy = (t.y - cy) / B.depth;
  return dx * dx + dy * dy < 1 && t.z < B.height;
}

/** Where the imp's slammed bomb lands: `dist` px in front of it. */
export function smashSpot(e: Mon): number { return clamp(e.x + e.face * W.D.monsters.imp.attacks.smash.dist, 20, ROOM.w - 20); }

/** Where a charge that starts now stops: `speed` × `dur` px ahead, but no closer than `wall` px to a wall. */
export function chargeEnd(e: Mon): number {
  const C = W.D.monsters.boss.attacks.charge, far = e.x + e.cdir * C.speed * C.dur;
  return e.cdir > 0 ? Math.min(far, Math.max(e.x, ROOM.w - C.wall)) : Math.max(far, Math.min(e.x, C.wall));
}

/**
 * The strip a charge from here sweeps with its hit box: x from `x0` to `x1` (the hero is hit when their body overlaps it)
 * and within `depth` px of `y` in depth.
 */
export function chargeLane(e: Mon): { x0: number; x1: number; y: number; depth: number } {
  const C = W.D.monsters.boss.attacks.charge, end = chargeEnd(e), [near, far, depth] = C.box;
  return e.cdir > 0 ? { x0: e.x + near, x1: end + far, y: e.y, depth } : { x0: end - far, x1: e.x - near, y: e.y, depth };
}

/** Distance of a ground point from the shock ring's centre, with depth stretched by `squash` (the ring is an ellipse). */
export function ringDist(cx: number, cy: number, x: number, y: number): number {
  return Math.hypot(x - cx, (y - cy) * W.D.monsters.boss.attacks.stomp.ring.squash);
}
/** Farthest the shock ring reaches: its largest radius plus the hit width. */
export function ringReach(): number { const R = W.D.monsters.boss.attacks.stomp.ring; return R.max + R.width; }

/** Every warning on the ground right now: bomb landing spots (and the imp's slam spot during its wind-up), the boss's charge lane and shock-ring reach during wind-up. */
export function warnings(): Warn[] {
  const out: Warn[] = [], B = W.D.monsters.imp.bomb, S = W.D.monsters.boss.attacks, SM = W.D.monsters.imp.attacks.smash;
  for (const p of W.projs) if (p.k === 'bomb') out.push({ kind: 'blast', x: p.tx, y: p.ty, rx: B.radius, ry: B.depth, k: Math.min(1, p.fuse ? (SM.wind + p.t) / (SM.wind + SM.fuse) : p.t / p.T) });
  for (const e of W.ents) {
    if (e.dead) continue;
    // the slam spot shows from the moment the imp raises the bomb (raise + fuse ≥ 0.9 s, docs/PILLARS.md 远程落点)
    if (e.kind === 'imp' && e.state === 'smash' && !e.hitDone) out.push({ kind: 'blast', x: smashSpot(e), y: e.y, rx: B.radius, ry: B.depth, k: Math.min(1, e.st / (SM.wind + SM.fuse)) });
    if (e.kind !== 'boss') continue;
    const wind = (a: { wind: number; windRage?: number }) => Math.min(1, e.st / (e.phase === 2 ? a.windRage ?? a.wind : a.wind));
    if (e.state === 'chargeW') out.push({ kind: 'lane', ...chargeLane(e), k: wind(S.charge) });
    else if (e.state === 'stompW') { const r = ringReach(); out.push({ kind: 'ring', x: e.x, y: e.y, rx: r, ry: r / S.stomp.ring.squash, k: wind(S.stomp) }); }
  }
  return out;
}

/** The bomb's landing spot is where it explodes, so the marker never drifts from the blast. */
export function land(p: BombProj): void { p.x = p.tx; p.y = p.ty; p.z = 0; }
