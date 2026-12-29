// M4 small monsters, part one (BACKLOG 106, SPEC M4 4.): 夜蝠 (flies at the hero's chest, bites by swooping its whole
// body down; every hit check treats it as a ground monster), 石像鬼 (stone claw up close, a horn charge along an aim band
// drawn on the floor from the start of the wind-up) and 晨曦卫兵 (spear thrust, a shield shove that pushes far but hurts
// little; a living person, so it kneels and gives up like the bandits: logic/bandits.ts updateYield).
import { W, sfx } from './state';
import { dust } from './fx';
import { go, hitTarget } from './combat';
import { swingStates } from './bandits';
import { approach, cdOf } from './walk';
import { hornPath, inLane } from './zones';
import { aimOf, turnTo } from './face';
import type { AttackData } from './data';
import type { Mon } from './types';

/** 夜蝠: flies up to the hero and swoops its whole body down to bite (`wind` → `bite` → `recover`). */
export function bat(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.bat, A = M.attacks.bite;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0) && e.cd <= 0) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else swingStates(e, A, 'bite');
}

/**
 * 石像鬼: close in, it winds up the stone claw and rakes forward (`mv` 'claw'); from `minReach` to `reach` away and lined
 * up in depth, it lowers its head (`mv` 'horn', direction and start locked) and charges (`lunge`) along the aim band.
 * It walks up until the claw reaches (its `gap` is the claw's reach, so it never stands just out of it).
 */
export function gargoyle(e: Mon, dt: number): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.gargoyle, C = M.attacks.claw, H = M.attacks.horn;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx < (C.reach ?? 0) && Math.abs(dy) < (C.depth ?? 0)) { go(e, 'wind'); e.mv = 'claw'; e.vx = 0; e.vy = 0; }
    else if (e.cd <= 0 && adx >= (H.minReach ?? 0) && adx < (H.reach ?? 0) && Math.abs(dy) < (H.depth ?? 0)) { go(e, 'wind'); e.mv = 'horn'; e.cdir = e.face; e.cx = e.x; e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else if (e.mv === 'horn') hornStates(e, H, dt);
  else swingStates(e, C, 'claw');
}

/** The horn charge: still through the wind-up, then a run to the end of the band (the last step lands exactly on it). */
export function hornStates(e: Mon, A: AttackData, dt: number): void {
  if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'lunge'); sfx('swing'); } }
  else if (e.state === 'lunge') {
    const { end, lane } = hornPath(e, A);
    hornHit(e, A, lane);
    if (e.cdir * (end - e.x) <= 0.01) { e.x = end; e.vx = 0; go(e, 'recover'); dust(e.x + e.cdir * 10, e.y, 6); return; }
    const step = e.cdir * (A.speed ?? 0);
    e.vx = Math.abs(end - e.x) < Math.abs(step * dt) ? (end - e.x) / dt : step; e.vy = 0;
  } else if (e.state === 'recover') { e.vx = 0; e.vy = 0; if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
  else go(e, 'idle');
}

/** One hit on a hero inside the band whom the horn tip has reached (a hero jumping higher than its body clears it). */
function hornHit(e: Mon, A: AttackData, lane: ReturnType<typeof hornPath>['lane']): void {
  const h = W.hero!, tip = e.x + e.cdir * (A.half ?? 0);
  if (!e.hitDone && !h.dead && inLane(lane, h.x, h.y) && e.cdir * (h.x - tip) <= 0 && h.z < e.h) { e.hitDone = true; hitTarget(e, h, A.hit, e.x); }
}

/** 晨曦卫兵: the shield shove when the hero is right up close, the spear thrust a little farther out. */
export function guard(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.guard, S = M.attacks.shove, P = M.attacks.spear;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx < (S.reach ?? 0) && Math.abs(dy) < (S.depth ?? 0)) { go(e, 'wind'); e.mv = 'shove'; e.vx = 0; e.vy = 0; }
    else if (e.cd <= 0 && adx < (P.reach ?? 0) && Math.abs(dy) < (P.depth ?? 0)) { go(e, 'wind'); e.mv = 'spear'; e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else swingStates(e, e.mv === 'shove' ? S : P, e.mv === 'shove' ? 'shove' : 'spear');
}
