// 赛勒斯's 倒转 (BACKLOG 109, SPEC M4 6.): the hourglass engine behind him turns over through a 1.2 s wind-up (his weak
// spot lit, a heavy hit interrupts it as usual); if it comes off he gets back all the HP he lost in the last `back` s
// (only his HP and his look go back: he never moves, docs/PILLARS.md 怪物不逃跑). The first time it comes off on a first
// clear he says his `rewindLine`. Interrupted, nothing comes back and the sand spills on the floor. It hurts no one.
import { game, W, save, sfx } from './state';
import { say } from './bubbles';
import { burst } from './fx';
import { rnd } from './util';
import { bossOf } from './rooms';
import type { BossAttack } from './data';
import type { Mon } from './types';

/** 星塔蓝 and 奇术紫 sand (docs/ART.md 倒转: not starlight white). */
export const SAND_BLUE = '#5a6cc0', SAND_VIOLET = '#9b6bff';
/** A little more history than the longest `back`, so the HP `back` s ago is always known. */
const KEEP = 1;

/** The longest `back` among the boss's rewind moves; 0 when it has none. */
const backOf = (e: Mon): number => Math.max(0, ...Object.values(bossOf(e).attacks).map((A) => (A.do === 'rewind' ? A.back ?? 0 : 0)));

/** Records the boss's HP every step (only a boss with a rewind move): its own clock `rwT`, samples `hpLog`. */
export function trackHp(e: Mon, dt: number): void {
  const back = backOf(e); if (!back) return;
  e.rwT = (e.rwT ?? 0) + dt;
  const log = (e.hpLog ??= []);
  log.push([e.rwT, e.hp]);
  while (log.length > 1 && log[1][0] < e.rwT - back - KEEP) log.shift();
}

/** Its HP `back` s ago (the oldest known when the fight is younger than that); its HP now when nothing is recorded. */
export function hpAgo(e: Mon, back: number): number {
  const log = e.hpLog ?? [], t = (e.rwT ?? 0) - back;
  let hp = log[0]?.[1] ?? e.hp;
  for (const [at, v] of log) { if (at > t) break; hp = v; }
  return hp;
}

/** Worth turning the hourglass: he has lost HP in the last `back` s. */
export const rewindWorth = (e: Mon, A: BossAttack): boolean => hpAgo(e, A.back ?? 0) > e.hp;

/** The wind-up ran out uninterrupted: the HP lost in the last `back` s comes back, the sand flows up; the line the first time. */
export function rewindNow(e: Mon, A: BossAttack): void {
  const to = Math.min(e.maxHp, hpAgo(e, A.back ?? 0));
  if (to > e.hp) e.hp = to;
  // what was recorded since then is no longer what he has: the history starts again from here
  e.hpLog = [[e.rwT ?? 0, e.hp]];
  for (let i = 0; i < 16; i++) W.parts.push({ t: 'spark', x: e.x + rnd(-12, 12), y: e.y, z: rnd(2, 30), vx: rnd(-20, 20), vz: rnd(60, 140), life: 0.6, max: 0.6, size: rnd(1, 3), col: i % 3 ? SAND_BLUE : SAND_VIOLET, g: -40 });
  e.rewinds = (e.rewinds ?? 0) + 1; sfx('skill');
  const line = bossOf(e).rewindLine;
  if (line && !e.rwSaid && !e.shade && !game.dojo && game.dungeon >= save.cleared) { e.rwSaid = true; say(line, e); }
}

/** Interrupted while turning: the hourglass jams and its sand spills on the floor behind him. */
export function spillSand(e: Mon): void {
  const B = bossOf(e), x = e.x + e.face * B.weak[0], z = e.z + B.weak[1];
  burst(x, e.y, z, 10, SAND_BLUE, 80, 0.5, 2);
  for (let i = 0; i < 18; i++) W.parts.push({ t: 'dust', x: x + rnd(-6, 6), y: e.y, z: z - rnd(0, 10), vx: rnd(-40, 40), vz: rnd(-10, 40), life: 0.9, max: 0.9, size: rnd(1, 2), col: i % 2 ? SAND_BLUE : SAND_VIOLET, g: 300 });
}
