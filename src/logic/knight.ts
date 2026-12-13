// 亡骑召唤 (BACKLOG 95, SPEC M3.6 10. and M3 6.): a 灵阵师 skill (修炼场 only in M3.6). At `summon.t` s a 亡灵骑士 comes
// beside the hero for `summon.life` s; casting again starts the time over (still one knight). It strikes only the enemy
// the hero is fighting (`game.focus`) and only while that one is within `sight` px of the hero; with none it follows the
// hero and never goes looking for another. It stays within `leash` px of the hero. It is not an actor: it takes no hits,
// blocks nobody and has no outline (docs/PILLARS.md: it never meets statusOf). Its strikes are the hero's (damage
// module, stats) under 亡骑召唤. Every number comes from data/skills.json `summon`.
import { fxRandom } from './rng';
import { inert, ROOM } from './consts';
import { game, W } from './state';
import { skillSpec } from './branch';
import { boxHit, hitTarget } from './combat';
import { branchTally } from './stats';
import { clamp } from './util';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

type Summon = NonNullable<SkillSpec['summon']>;
/** The knight's colour (docs/ART.md 亡灵骑士: 幽蓝白). */
export const KNIGHT_COL = '#bcd7ff';
/** How far behind the hero it floats with nobody to strike; how far from a target it stands to swing, and how far up the row
 * (so it does not stand inside the hero, who is often at the same spot; still within its box's depth). */
const TRAIL = 26, STAND = 30, LIFT = 12;
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** The knight now (`on` false: none): place, facing, seconds left, seconds to its next strike, strikes so far, game time of the last one. */
const K = { on: false, x: 0, y: 0, face: 1, left: 0, next: 0, n: 0, swungAt: -Infinity, k: '' as SkillKey, cast: -1, target: null as Mon | null };

/** A new run, the 修炼场's 一键复位, a branch change: no knight. */
export function resetKnight(): void { Object.assign(K, { on: false, left: 0, next: 0, n: 0, swungAt: -Infinity, k: '', cast: -1, target: null }); }

/** The knight for state(), the render and tests (null when none): place, facing, seconds left, its target, seconds since its last strike. */
export const knightNow = (): { x: number; y: number; face: number; left: number; target: Mon | null; swing: number; life: number } | null =>
  (K.on ? { x: K.x, y: K.y, face: K.face, left: K.left, target: K.target, swing: game.atime - K.swungAt, life: skillSpec(K.k)?.summon?.life ?? K.left } : null);

/** The enemy it may strike: the hero's `game.focus`, living, fighting, within `sight` px of the hero; else null. */
function targetOf(h: Hero, p: Summon): Mon | null {
  const f = game.focus;
  return f && !f.dead && f.hp > 0 && !inert(f.kind) && f.state !== 'spawn' && Math.abs(f.x - h.x) <= p.sight ? f : null;
}

/** Per step of the hero's move `t` s in (logic/hero.ts moveStep): at `summon.t` the knight comes (or its time starts over). */
export function knightMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, p = k ? skillSpec(k)?.summon : undefined; if (!p || !k || K.cast === h.cast || t < p.t) return;
  K.cast = h.cast; K.k = k; K.left = p.life; branchTally.summons++;
  if (K.on) return;
  Object.assign(K, { on: true, x: clamp(h.x - h.face * TRAIL, 20, ROOM.w - 20), y: h.y, face: h.face, next: 0, n: 0, target: null });
  wisps(K.x, K.y, 8);
}

/** Spirit flames rising where the knight comes or goes. */
function wisps(x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) W.parts.push({ t: 'ember', x: x + rnd(-8, 8), y, z: rnd(8, 40), vx: rnd(-12, 12), vz: rnd(20, 50), life: rnd(0.5, 0.9), max: 0.9, size: 2, col: KNIGHT_COL });
}

/** Each step (game time): it runs down, moves toward its target or behind the hero, keeps within the leash and strikes. */
export function knightTick(h: Hero, dt: number): void {
  if (!K.on) return;
  const p = skillSpec(K.k)?.summon; if (!p) { resetKnight(); return; }
  K.left -= dt; K.next -= dt;
  if (K.left <= 0 || h.dead) { wisps(K.x, K.y, 10); resetKnight(); return; }
  const tg = targetOf(h, p); K.target = tg;
  // where it wants to stand: beside its target on the side it is on, or behind the hero
  const side = tg ? (Math.sign(K.x - tg.x) || -h.face) : 0;
  const gx = tg ? tg.x + side * STAND : h.x - h.face * TRAIL, gy = tg ? tg.y - LIFT : h.y - LIFT;
  const dx = gx - K.x, dy = gy - K.y, d = Math.hypot(dx, dy), step = p.speed * dt;
  if (d > 1) { const s = Math.min(1, step / d); K.x += dx * s; K.y += dy * s; }
  // a room change or a long dash: it is never farther than the leash (it drifts after the hero, not through walls)
  K.x = clamp(K.x, h.x - p.leash, h.x + p.leash); K.x = clamp(K.x, 20, ROOM.w - 20); K.y = clamp(K.y, ROOM.top, ROOM.bot);
  K.face = tg ? (tg.x >= K.x ? 1 : -1) : h.face;
  if (!tg || K.next > 0 || !boxHit({ x: K.x, y: K.y, z: 0, face: K.face }, p.box, tg)) return;
  // a strike: every third one sweeps and lifts
  K.n++; K.next = p.every; K.swungAt = game.atime;
  const third = K.n % 3 === 0;
  hitTarget(h, tg, third ? { ...p, mult: p.third.mult, lift: p.third.lift } : p, K.x, K.k);
}
