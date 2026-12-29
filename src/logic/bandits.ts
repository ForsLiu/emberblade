// M2 small monsters (BACKLOG 31): 劫匪喽啰 (club), 火枪劫匪 (shot and gun butt), 灰狼 (pounce in packs), plus how a
// living person (`living`) gives up at 0 HP instead of crumbling, and the box-swing and pounce steps shared with the old kinds.
import { W, sfx } from './state';
import { rnd } from './util';
import { dbgPush } from './fx';
import { go, hitTarget, meleeHits } from './combat';
import { fireShot } from './projectiles';
import { approach, cdOf } from './walk';
import { aimOf, turnTo } from './face';
import type { AttackData } from './data';
import type { Mon } from './types';

/** Wind-up → swing (the attack box fires at `hitAt`) → recovery → idle with a fresh cooldown; `swing` names the attack state. */
export function swingStates(e: Mon, A: AttackData, swing: string): void {
  if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, swing); sfx('swing'); } }
  else if (e.state === swing) { if (!e.hitDone && e.st > (A.hitAt ?? 0)) { e.hitDone = true; meleeHits(e, { box: A.box!, ...A.hit }, false); } if (e.st > (A.active ?? 0)) go(e, 'recover'); }
  else if (e.state === 'recover') { if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
  else go(e, 'idle');
}

/** A body pounce in flight: the whole body (`half` wide, `hitDepth` deep, `top` high) hits the hero once. */
export function lungeHit(e: Mon, A: AttackData): void {
  const h = W.hero!, half = A.half ?? 0, depth = A.hitDepth ?? 0, top = A.top ?? 0;
  if (!e.hitDone) dbgPush(e.x - half, e.x + half, e.y, depth, e.z, e.z + top, 1, 0.04);
  if (!e.hitDone && Math.abs(h.x - e.x) < half + h.w / 2 && Math.abs(h.y - e.y) < depth && h.z < e.z + top) { e.hitDone = true; hitTarget(e, h, A.hit, e.x); }
}

/** 劫匪喽啰: walks up and swings the club when the hero is in reach. */
export function bandit(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.bandit, A = M.attacks.club;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0) && e.cd <= 0) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else swingStates(e, A, 'club');
}

/**
 * 火枪劫匪: from afar it lines up in depth and fires along an aim line drawn on the floor from the start of the aim
 * (`aim`; the direction is locked then); within `minReach` it never backs off: it steps in and drives the gun butt
 * forward (`wind` → `butt`).
 */
export function gunner(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.gunner, sp = M.speed;
  const S = M.attacks.shot, B = M.attacks.butt, close = adx < (S.minReach ?? 0);
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx < (B.reach ?? 0) && Math.abs(dy) < (B.depth ?? 0)) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
    else if (e.cd <= 0 && !close && adx < (S.reach ?? 0) && Math.abs(dy) < (S.depth ?? 0)) { go(e, 'aim'); e.cdir = e.face; e.vx = 0; e.vy = 0; }
    else if (adx > (M.walkFrom ?? 0)) { approach(e, M.gap ?? 0, sp); e.state = 'walk'; }
    // too close to shoot: step in until the butt's box reaches
    else if (close) { approach(e, B.box![1], sp); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
    else { e.vx = 0; e.vy = Math.abs(dy) > (S.depth ?? 0) - 2 ? Math.sign(dy) * sp * 0.5 : 0; e.state = e.vy ? 'walk' : 'idle'; }
  } else if (e.state === 'aim') {
    e.vx = 0; e.vy = 0;
    if (!e.hitDone && e.st >= S.wind) { e.hitDone = true; fireShot(e, S); }
    if (e.st > S.wind + S.recover) { go(e, 'idle'); e.cd = cdOf(S); }
  } else swingStates(e, B, 'butt');
}

/** 灰狼: runs up, crouches (`wind`), then throws its whole body at the hero (`lunge`) and lands (`recover`). */
export function wolf(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.wolf, A = M.attacks.pounce;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0) && e.cd <= 0) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed * rnd(0.9, 1.1)); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  }
  else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'lunge'); e.vz = A.vz ?? 0; e.vx = e.face * (A.speed ?? 0); sfx('swing'); } }
  else if (e.state === 'lunge') { lungeHit(e, A); if (e.z <= 0 && e.st > 0.1) { go(e, 'recover'); e.vx = 0; } }
  else if (e.state === 'recover') { e.vx = 0; if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
  else go(e, 'idle');
}

/** A living monster (data `living`) gives up at 0 HP: it lands, kneels with its hands up (`end` 'yield') and goes in a gray-brown puff. */
export const isLiving = (e: Mon): boolean => e.kind !== 'boss' && !!W.D.monsters[e.kind as 'bandit']?.living;

export function updateYield(e: Mon): void {
  e.vy = 0;
  if (e.end !== 'yield') { e.vx *= 0.9; if (e.z <= 0 && e.vz <= 0) { e.end = 'yield'; e.st = 0; e.vx = 0; } return; }
  if (e.st >= W.D.props.yieldKneel) { e.remove = true; yieldDust(e); }
}

/** docs/ART.md 认输: a puff of gray-brown dust, not starlight and not shards. */
function yieldDust(e: Mon): void {
  for (let i = 0; i < 16; i++) W.parts.push({ t: 'dust', x: e.x + rnd(-e.w / 2, e.w / 2), y: e.y, z: rnd(0, e.h * 0.7), vx: rnd(-25, 25), vz: rnd(8, 30), life: rnd(0.5, 0.9), max: 0.9, size: rnd(3, 5), col: i % 2 ? '#7a6a58' : '#9a8a72' });
}
