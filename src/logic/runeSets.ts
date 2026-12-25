// 灵阵师's own sets (BACKLOG 136, SPEC M5 9., 套装总表, docs/CLASS.md 灵阵师 M5):
// - 守墓人 2 件: each circle 降灵 takes goes off where it lies first (跟出来的, the enemies in it); 3 件: circles are bigger
//   and last longer (rune.ts lay); 5 件: 降灵 takes every circle at once, each kind's buff on together (possess.ts).
// - 剑冢 2 件: 重劈 and the last hit of every sword skill's move bring a ghost slash `delay` s later in the same place, its
//   reach × `reach` (a wave skill's at the moment its wave leaves); 镇魂斩's cooldown × `cds.requiem` (sets.setCd).
//   3 件: 降灵 gives no buff (over 降灵's own and 守墓人 5 件's; 统领 carries none); each circle taken is a stack, and the
//   next sword skill cast deals × (1 + `next` × stacks), all of them used at once.
// Every number comes from data/sets.json.
import { recordSetFx } from './stats';
import { game, W } from './state';
import { setBonus } from './sets';
import { circles, insideOf, type Circle } from './rune';
import { extraBig, extraHit } from './extraHit';
import { boxHit } from './combat';
import { isSkillKey, skillSpec } from './branch';
import { burst } from './fx';
import type { Box, HitSpec, MoveSpec } from './data';
import type { Hero } from './types';

export const GRAVE = 'gravekeeper', TOMB = 'swordTomb';
const GHOST_COL = '#bcd7ff';
type Pop = { mult: number; knock: number; lift: number; stun: number };
type Ghost = { delay: number; reach: number; mult: number; knock: number; stun: number; box: Box };

/** 守墓人 3 件: the circle size factor and its seconds (undefined: circles.json's). */
export function graveSize(): { size: number; life?: number } {
  const b = setBonus(GRAVE);
  return { size: typeof b.size === 'number' ? b.size : 1, life: typeof b.life === 'number' ? b.life : undefined };
}
/** 守墓人 5 件: 降灵 takes every circle, and each kind's buff stays on with the others. */
export const possessAll = (): boolean => !!setBonus(GRAVE).all;
/** The circles 降灵 takes off the ground: the last one laid, or (守墓人 5 件) all of them. */
export function takeCircles(): Circle[] {
  if (possessAll()) return circles.splice(0);
  const c = circles.pop(); return c ? [c] : [];
}
/** 守墓人 2 件: circle `c` goes off before it is taken, on the enemies in it; a half-height ghost-blue pillar (docs/ART.md). */
export function graveBlast(c: Circle): void {
  const p = setBonus(GRAVE).pop as Pop | undefined; if (!p) return;
  W.parts.push({ t: 'pillar', x: c.x, y: c.y, z: 0, w: c.rx * 0.6, life: 0.4, max: 0.4, col: GHOST_COL, tall: 0.5 });
  burst(c.x, c.y, 6, 8, GHOST_COL, 90, 0.4, 2);
  for (const m of insideOf(c)) if (m.kind !== 'prop') extraHit(m, { mult: p.mult, knock: p.knock, lift: p.lift, stun: p.stun }, c.x, W.D.sets[GRAVE].name);
}

/** 剑冢: the stacks waiting, the cast they went into (its skill and × factor), the ghost slashes due and their looks. */
const T = { n: 0, use: null as { key: string; cast: number; mult: number } | null, due: [] as { left: number; x: number; y: number; face: number; box: Box; spec: HitSpec }[], looks: [] as { x: number; y: number; face: number; r: number; at: number }[] };
/** A new run, the 修炼场's 一键复位: no stacks, nothing due. */
export function resetTomb(): void { Object.assign(T, { n: 0, use: null, due: [], looks: [] }); }

/** 剑冢 3 件: `n` circles were taken; true when the set takes them as stacks (and 降灵 then gives no buff). */
export function tombStack(n: number): boolean {
  if (!setBonus(TOMB).noBuff) return false;
  T.n = Math.min(tombMax() || Infinity, T.n + n); return true; // at most `max` (damage stays 5 digits, PILLARS)
}
/** 剑冢 3 件 is on: 降灵 gives no buff (its take is drawn ghost blue, not in the circles' colours). */
export const tombOn = (): boolean => !!setBonus(TOMB).noBuff;
/** Stacks waiting for the next sword skill (the HUD's "×N", the sword's soul-fire rings, state()). */
export const tombStacks = (): number => (setBonus(TOMB).noBuff ? T.n : 0);
/** The most that wait at once (0: no such number). */
export const tombMax = (): number => { const n = setBonus(TOMB).max; return typeof n === 'number' ? n : 0; };
/** What each of them adds to the next sword skill. */
export const tombNext = (): number => { const n = setBonus(TOMB).next; return typeof n === 'number' ? n : 0; };
/** A sword skill (docs/CLASS.md 技能分两类: a skill whose `cat` is `sword`; the attack chain is not a skill). */
const swordSkill = (k: string | null | undefined): boolean => !!k && isSkillKey(k) && skillSpec(k)?.cat === 'sword';
/** The hero started skill `k` as cast `cast` (hero.startMove): a sword skill takes every stack. */
export function tombCast(k: string, cast: number): void {
  if (!setBonus(TOMB).noBuff || !T.n || !swordSkill(k)) return;
  T.use = { key: k, cast, mult: 1 + tombNext() * T.n }; T.n = 0; recordSetFx(TOMB, 3);
  const h = W.hero; if (!h) return;
  // the soul fire flies off along the cut (docs/ART.md 剑冢 3 件; playtest 136: a long ghost-blue streak, not just sparks)
  burst(h.x + h.face * 20, h.y, 22, 16, GHOST_COL, 160, 0.4, 2);
  W.parts.push({ t: 'streak', x: h.x, y: h.y, z: 22, x1: h.x + h.face * 90, life: 0.3, max: 0.3, col: GHOST_COL });
}
/** The × factor on the hero's hit of `key` in cast `cast` (damage.heroTerms): the stacks it took, else 1. */
export const tombMult = (key: string | null | undefined, cast: number | undefined): number => (T.use && T.use.key === key && T.use.cast === cast ? T.use.mult : 1);

/** Moments of a move already done, kept in `hitDone` next to the hit indexes (which are 0 and up). */
const GHOSTED = -30;
/** A move whose last hit brings 剑冢 2 件's ghost slash: 重劈 (`atk3`) or a sword skill. */
const ghostMove = (k: string | null | undefined): boolean => k === 'atk3' || swordSkill(k);
/**
 * When move `d`'s last hit comes and its box: the latest of its hits, its multi-hit window's end, its wave and its cut
 * (拔刀术); a slam's is its landing. Null when it has none.
 */
function lastOf(d: MoveSpec): { t: number; box?: Box } | null {
  let out: { t: number; box?: Box } | null = null;
  const at = (t: number, box?: Box): void => { if (!out || t >= out.t) out = { t, box }; };
  for (const x of d.hits ?? []) at(x.t, x.box);
  if (d.multi) at(d.multi.to, d.multi.box);
  if (d.wave) at(d.wave.t);
  const cut = (d as { cut?: { t: number; n: number; every: number } }).cut; if (cut) at(cut.t + (cut.n - 1) * cut.every);
  return out;
}
/** Per step of the hero's move `t` s in (hero.moveStep, after its hits, wave and slam): 剑冢 2 件's ghost slash is queued at the last hit. */
export function tombStep(h: Hero, d: MoveSpec, t: number): void {
  const g = setBonus(TOMB).ghost as Ghost | undefined; if (!g || h.hitDone.has(GHOSTED) || !ghostMove(h.mkey)) return;
  const last = lastOf(d);
  if (d.slam ? !h.slammed : !last || t < last.t) return;
  h.hitDone.add(GHOSTED);
  const own = d.slam ? undefined : last?.box, b = own ?? g.box.map((v, i) => (i < 3 ? v * extraBig() : v)) as Box;
  const box: Box = [b[0], b[1] * g.reach, b[2], b[3], b[4]];
  T.due.push({ left: g.delay, x: h.x, y: h.y, face: h.face, box, spec: { mult: g.mult, knock: g.knock, stun: g.stun } });
}
/** Each step: ghost slashes come when due (the hero may have moved on: they strike where the last hit was). */
export function tombTick(dt: number): void {
  for (const q of T.due.slice()) {
    q.left -= dt; if (q.left > 1e-9) continue;
    T.due.splice(T.due.indexOf(q), 1);
    T.looks.push({ x: q.x, y: q.y, face: q.face, r: q.box[1], at: game.atime });
    for (const m of W.ents) if (!m.dead && m.kind !== 'prop' && boxHit({ x: q.x, y: q.y, z: 0, face: q.face }, q.box, m)) extraHit(m, q.spec, q.x, W.D.sets[TOMB].name);
  }
  while (T.looks.length && game.atime - T.looks[0].at > 0.3) T.looks.shift();
}
/** For render/runeGear.ts: the ghost slashes of the last 0.3 s (place, facing, reach, seconds since). */
export const tombLooks = (): { x: number; y: number; face: number; r: number; age: number }[] => T.looks.map((l) => ({ ...l, age: game.atime - l.at }));
