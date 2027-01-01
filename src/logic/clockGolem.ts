// M2 small monsters, part two (BACKLOG 32): 失控发条兵 (a two-hit drill, leaks steam, scatters gears when broken) and the
// elite 星骸魔像 (ground slam and a thrown rock; super armor only in its wind-up and attack, a heavy hit on the armored
// wind-up interrupts it). The armor itself is read by logic/status.ts statusOf from the data `armor`, like every monster.
import { atkOf } from './afflict';
import { random } from './rng';
import { G, ROOM } from './consts';
import { W, sfx } from './state';
import { clamp, rnd } from './util';
import { dust, shake } from './fx';
import { go, meleeHits } from './combat';
import { approach, cdOf } from './walk';
import { aimOf, throwAt, turnTo } from './face';
import type { Mon } from './types';


/** 失控发条兵: walks up, winds the drill (`wind`), drills (`drill`: a hit at `hitAt` and again every `every` s while it lasts), recovers. */
export function clock(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, M = W.D.monsters.clock, A = M.attacks.drill;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (Math.abs(dx) < (A.reach ?? 0) && Math.abs(dy) < (A.depth ?? 0) && e.cd <= 0) { go(e, 'wind'); e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else if (e.state === 'wind') { e.vx = 0; e.vy = 0; if (e.st > A.wind) { go(e, 'drill'); e.rec = 0; sfx('swing'); } }
  else if (e.state === 'drill') {
    // e.rec counts the drill hits done; each one is a separate hit on the hero
    const at = (A.hitAt ?? 0) + e.rec * (A.every ?? Infinity);
    if (at < (A.active ?? 0) && e.st >= at) { e.rec++; meleeHits(e, { box: A.box!, ...A.hit }, e.rec > 1); }
    if (e.st > (A.active ?? 0)) go(e, 'recover');
  } else if (e.state === 'recover') { if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
  else go(e, 'idle');
}

/** How many drill hits one drill makes (hits at `hitAt`, then every `every` s, before `active` ends). */
export function drillHits(): number {
  const A = W.D.monsters.clock.attacks.drill;
  return Math.floor(((A.active ?? 0) - (A.hitAt ?? 0)) / (A.every ?? Infinity) - 1e-9) + 1;
}

/**
 * 星骸魔像: walks up slowly. Close: winds up a stone fist and slams the floor in front (`mv` 'slam'); farther off it breaks
 * a rock from its body and throws it at the hero (`mv` 'rock'), the landing circle drawn from the moment it leaves the hand.
 * States: 'wind' (armored) → 'act' (armored: the slam's swing, or the throw's follow-through) → 'recover'.
 */
export function golem(e: Mon): void {
  const h = aimOf(e), dx = h.x - e.x, dy = h.y - e.y, adx = Math.abs(dx), M = W.D.monsters.golem, S = M.attacks.slam, R = M.attacks.rock;
  const A = e.mv === 'rock' ? R : S;
  if (e.state === 'idle' || e.state === 'walk') {
    turnTo(e, dx >= 0 ? 1 : -1, 'look');
    if (e.cd <= 0 && adx < (S.reach ?? 0) && Math.abs(dy) < (S.depth ?? 0)) { go(e, 'wind'); e.mv = 'slam'; e.vx = 0; e.vy = 0; }
    else if (e.cd <= 0 && adx >= (R.minReach ?? 0) && adx < (R.reach ?? 0)) { go(e, 'wind'); e.mv = 'rock'; e.vx = 0; e.vy = 0; }
    else { approach(e, M.gap ?? 0, M.speed); e.state = (e.vx || e.vy) ? 'walk' : 'idle'; }
  } else if (e.state === 'wind') {
    e.vx = 0; e.vy = 0;
    if (e.st > A.wind) { go(e, 'act'); if (e.mv === 'rock') throwRock(e); else sfx('swing'); }
  } else if (e.state === 'act') {
    if (e.mv === 'slam' && !e.hitDone && e.st > (S.hitAt ?? 0)) { e.hitDone = true; meleeHits(e, { box: S.box!, ...S.hit }, false); shake(5); sfx('slam'); dust(e.x + e.face * 40, e.y, 12); }
    if (e.st > (A.active ?? 0)) go(e, 'recover');
  } else if (e.state === 'recover') { if (e.st > A.recover) { go(e, 'idle'); e.cd = cdOf(A); } }
  else go(e, 'idle');
}

/**
 * The floor crack of the slam (docs/PILLARS.md: the hit never reaches past what is drawn): from `box[0]` to `box[1]` in
 * front of it, exactly the slam's attack box, shown from the moment the fist lands until the recovery ends.
 */
export function slamCrack(e: Mon): { x0: number; x1: number } | null {
  if (e.kind !== 'golem' || e.mv !== 'slam' || !((e.state === 'act' && e.st > (W.D.monsters.golem.attacks.slam.hitAt ?? 0)) || e.state === 'recover')) return null;
  const b = W.D.monsters.golem.attacks.slam.box!;
  return { x0: e.x + e.face * b[0], x1: e.x + e.face * b[1] };
}

/** The thrown rock: a bomb-like projectile (`rock`) landing near the hero exactly `delay` s later; its circle shows from release. */
function throwRock(e: Mon): void {
  const h = throwAt(e), A = W.D.monsters.golem.attacks.rock, j = A.jitter ?? [0, 0], T = A.delay ?? 0, z0 = e.h * 0.9;
  const tx = clamp(h.x + rnd(-j[0], j[0]), 20, ROOM.w - 20), ty = clamp(h.y + rnd(-j[1], j[1]), ROOM.top, ROOM.bot);
  W.projs.push({ isProj: true, k: 'bomb', x: e.x + e.face * 22, y: e.y, z: z0, vx: (tx - e.x - e.face * 22) / T, vy: (ty - e.y) / T, vz: (0.5 * G * T * T - z0) / T, tx, ty, t: 0, T, atk: atkOf(e), lv: e.lv, A, by: e, rock: true });
  sfx('swing');
}

/** docs/ART.md 失控发条兵: when it breaks, a floor full of brass gears and a last puff of steam (instead of embers). */
export function scatterGears(e: Mon): void {
  for (let i = 0; i < 12; i++) W.parts.push({ t: 'spark', x: e.x + rnd(-6, 6), y: e.y + rnd(-3, 3), z: rnd(8, 22), vx: rnd(-70, 70), vz: rnd(60, 150), life: rnd(0.9, 1.4), max: 1.4, size: random() < 0.4 ? 3 : 2, col: random() < 0.5 ? '#b8893a' : '#8a6a32', g: 520 });
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'smoke', x: e.x + rnd(-6, 6), y: e.y, z: rnd(10, 24), vx: rnd(-12, 12), vz: rnd(18, 34), life: rnd(0.5, 0.8), max: 0.8, size: rnd(2, 4), col: '#c8ccd0' });
}
