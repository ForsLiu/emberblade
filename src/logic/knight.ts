// 亡骑召唤 (BACKLOG 95, SPEC M3.6 10. and M3 6.): a 灵阵师 skill (修炼场 only in M3.6). At `summon.t` s a 亡灵骑士 comes
// beside the hero for `summon.life` s; casting again starts the time over (still one knight). It strikes only the enemy
// the hero is fighting (the one the hero last struck, combat.heroFoe — what the HP bar shows, `game.focus`, minus damage over time) and only while that one is within `sight` px of the hero; with none it follows the
// hero and never goes looking for another. It stays within `leash` px of the hero. It is not an actor: it takes no hits,
// blocks nobody and has no outline (docs/PILLARS.md: it never meets statusOf). Its strikes are the hero's (damage
// module, stats) under 亡骑召唤. Every number comes from data/skills.json `summon`.
import { fxRandom } from './rng';
import { inert, ROOM } from './consts';
import { game, W } from './state';
import { skillSpec } from './branch';
import { boxHit, heroFoe, hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { branchTally } from './stats';
import { clamp } from './util';
import { lordKnights } from './commander';
import { sleeplessKeep } from './runeEpics';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

type Summon = NonNullable<SkillSpec['summon']>;
/** The knight's colour (docs/ART.md 亡灵骑士: 幽蓝白). */
export const KNIGHT_COL = '#bcd7ff';
/** The knights' numbers merge under this source (BACKLOG 126, docs/ART.md 合并的数字). */
export const SRC = 'knight';
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** One knight: place, facing, seconds left, seconds to its next strike, strikes so far, game time of the last one; `slot` 0 is
 * the hero's own, 1 and up 统领降临's extra ones (BACKLOG 115), each floating a little farther behind. */
interface Knight { x: number; y: number; face: number; left: number; life: number; next: number; n: number; swungAt: number; target: Mon | null; slot: number }
/** The knights out (the hero's own first when there is one), the skill they came from, the last hero move that summoned. */
const K = { all: [] as Knight[], k: '' as SkillKey, cast: -1 };

/** A new run, the 修炼场's 一键复位, a branch change: no knight. */
export function resetKnight(): void { heroFoe.m = null; Object.assign(K, { all: [], k: '', cast: -1 }); }

const snap = (q: Knight): { x: number; y: number; face: number; left: number; target: Mon | null; swing: number; life: number } =>
  ({ x: q.x, y: q.y, face: q.face, left: q.left, target: q.target, swing: game.atime - q.swungAt, life: q.life });
/** The hero's own knight for state(), the render and tests (null when none): place, facing, seconds left, its target, seconds since its last strike. */
export const knightNow = (): ReturnType<typeof snap> | null => { const q = K.all.find((o) => o.slot === 0); return q ? snap(q) : null; };
/** Every knight out, the hero's own and 统领降临's (BACKLOG 115). */
export const knightsAll = (): ReturnType<typeof snap>[] => K.all.map(snap);

/** 不眠 (BACKLOG 136): every knight out lifts its broken sword and cuts down now; their places and facings. */
export function knightsCut(): { x: number; y: number; face: number }[] {
  return K.all.map((q) => { q.swungAt = game.atime; return { x: q.x, y: q.y, face: q.face }; });
}
/** The enemy it may strike: the one the hero is fighting (last struck by the hero's own hits, `heroFoe`), living, fighting, within `sight` px of the hero; else null. */
function targetOf(h: Hero, p: Summon): Mon | null {
  const f = heroFoe.m;
  return f && !f.dead && !f.remove && f.hp > 0 && !inert(f.kind) && f.state !== 'spawn' && Math.abs(f.x - h.x) <= p.sight ? f : null;
}

/**
 * Per step of the hero's move `t` s in (logic/hero.ts moveStep): at `summon.t` the knight comes (or its time starts over);
 * in 统领降临 (BACKLOG 115) he keeps `more` knights of his own out: the ones out start their time over, the rest come
 * (slots 1 to `more`; never more than that, as the hero's own: review 115).
 */
export function knightMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, p = k ? skillSpec(k)?.summon : undefined; if (!p || !k || K.cast === h.cast || t < p.t) return;
  K.cast = h.cast; K.k = k; branchTally.summons++;
  const own = K.all.find((o) => o.slot === 0);
  if (own) own.left = p.life; else K.all.unshift(come(h, p, 0));
  const more = lordKnights(k);
  for (let i = 1; i <= more; i++) { const q = K.all.find((o) => o.slot === i); if (q) q.left = p.life; else K.all.push(come(h, p, i)); }
}
/** A knight comes behind the hero (an extra one `slot` × `rank` px farther back). */
function come(h: Hero, p: Summon, slot: number): Knight {
  const q: Knight = { x: clamp(h.x - h.face * (p.trail + slot * p.rank), 20, ROOM.w - 20), y: h.y, face: h.face, left: p.life, life: p.life, next: 0, n: 0, swungAt: -Infinity, target: null, slot };
  wisps(q.x, q.y, 8); return q;
}

/** Spirit flames rising where the knight comes or goes. */
function wisps(x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) W.parts.push({ t: 'ember', x: x + rnd(-8, 8), y, z: rnd(8, 40), vx: rnd(-12, 12), vz: rnd(20, 50), life: rnd(0.5, 0.9), max: 0.9, size: 2, col: KNIGHT_COL });
}

/** Each step (game time): they run down, move toward the target or behind the hero, keep within the leash and strike. */
export function knightTick(h: Hero, dt: number): void {
  if (!K.all.length) return;
  const p = skillSpec(K.k)?.summon; if (!p) { resetKnight(); return; }
  for (const q of K.all.slice()) {
    if (!sleeplessKeep()) q.left -= dt; // 不眠 (BACKLOG 136): it stays until the run ends or the hero falls
    q.next -= dt;
    if (q.left <= 0 || h.dead) { wisps(q.x, q.y, 10); K.all.splice(K.all.indexOf(q), 1); continue; }
    step(h, q, p, dt);
  }
}
function step(h: Hero, q: Knight, p: Summon, dt: number): void {
  const tg = targetOf(h, p); q.target = tg;
  // where it wants to stand: beside its target on the side it is on (统领降临's odd ones on the far side), or behind the hero
  const side = tg ? (Math.sign(q.x - tg.x) || -h.face) * (q.slot % 2 ? -1 : 1) : 0;
  const gx = tg ? tg.x + side * p.stand : h.x - h.face * (p.trail + q.slot * p.rank), gy = (tg ? tg.y : h.y) - p.lift;
  const dx = gx - q.x, dy = gy - q.y, d = Math.hypot(dx, dy), sp = p.speed * dt;
  if (d > 1) { const s = Math.min(1, sp / d); q.x += dx * s; q.y += dy * s; }
  // a room change or a long dash: it is never farther than the leash (it drifts after the hero, not through walls)
  q.x = clamp(q.x, h.x - p.leash, h.x + p.leash); q.x = clamp(q.x, 20, ROOM.w - 20); q.y = clamp(q.y, ROOM.top, ROOM.bot);
  q.face = tg ? (tg.x >= q.x ? 1 : -1) : h.face;
  if (!tg || q.next > 0 || !boxHit({ x: q.x, y: q.y, z: 0, face: q.face }, p.box, tg)) return;
  // a strike: every third one sweeps and lifts
  q.n++; q.next = p.every; q.swungAt = game.atime;
  const third = q.n % 3 === 0;
  // 合并的数字 (BACKLOG 126): the knights' strikes on one enemy show as one number
  mergedFrom(SRC, () => hitTarget(h, tg, third ? { ...p, mult: p.third.mult, lift: p.third.lift } : p, q.x, K.k, K.cast)); // the summoning move (a question counts only moves started in it, BACKLOG 119)
}
