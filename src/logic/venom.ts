// 淬毒, 五毒 and 引爆 (BACKLOG 288, SPEC M10 9., docs/CLASS.md 毒牙): his blades leave a layer of poison each time they land, every layer with its own time and its damage fixed as it goes on;
// the 飞刀 left in somebody go on seeping, his smoke is a poison fog. The more of the five 异常 somebody has on, the more he deals them; a snap of the fingers takes all that was still to come at once.
// Any other branch: no layers and nothing more. The numbers are the branch's `core.venom` and the skill's `snap`; the damage itself is logic/damage.ts, taken off by logic/ways.ts.
import { game, save, sfx, W } from './state';
import { inert } from './consts';
import { shake } from './fx';
import { delFx, has, isDot, type DotKind } from './afflict';
import { branchData, takesPassives } from './branch';
import { hitTarget } from './combat';
import { faithTime, fixedDmg, heroDotRaw } from './damage';
import { heroStats } from './heroStats';
import { mergedFrom, SNAP_NUM } from './numMerge';
import { bigOf, rangeK } from './pace';
import { branchTally } from './stats';
import { fixedHit } from './ways';
import { boonSip, boonSorts } from './boonKnife';
import { resetVenomArts } from './venomArts';
import { handOn, nestSpec, resetNest, takeSnap } from './nest';
import { bogsOff, bogsStrike, relapses, resetVenomGear, settleMore, spills } from './venomGear';
import { inEllipse } from './zones';
import type { BranchData, MoveSpec } from './data';
import type { Hero, Mon } from './types';

/** Its row in the counts (`moves.assassin.coat`). */
export const COAT = 'coat';
/** The five 异常, in the order of the flower's petals (docs/ART.md 五瓣小花). 破甲, 减速, 感电 and 束缚 are none of them. */
export const SORTS = ['poison', 'blind', 'burn', 'numb', 'bleed'] as const;
export type Sort = (typeof SORTS)[number];
/** The poison layers on somebody: `t` s since the last tick of all of them; those put on alike together, `k` of them, `n` ticks to come, `per` each. */
export interface Coat { t: number; on: { k: number; n: number; per: number }[]; /** none of it his own: handed on in 毒巢 (BACKLOG 298) */ handed?: boolean }

type Core = NonNullable<NonNullable<BranchData['core']>['venom']>;
const core = (): Core | null => branchData()?.core?.venom ?? null;
const EPS = 1e-6;

/** So many ticks one layer put on now gets. */
export const coatTicks = (C: Core): number => Math.max(1, Math.floor((faithTime(C.coat.time, heroStats().fai) + EPS) / C.coat.tick));
/** What one layer put on `e` now deals each tick, before 五毒 (null: nobody, the skill info). */
export const coatPer = (C: Core, e: Mon | null): number => heroDotRaw(e, C.coat.mult, COAT);
/** `n` more layers on `e`, from move `key`: false for whoever is no 毒牙, or another branch's move. */
export function coat(e: Mon, n: number, key: string): boolean {
  if (!core() || !takesPassives(key) || inert(e.kind)) return false; if (!e.dead && !e.remove) layer(e, n); return true;
}
/** … whatever put them there; `handed`: by another that had it (毒巢, BACKLOG 298). */
export function layer(e: Mon, n: number, handed = false): void {
  const C = core(); if (!C || inert(e.kind)) return; const n0 = count(e), c = (e.coat ??= { t: 0, on: [], handed }); if (!handed) c.handed = false; const ticks = coatTicks(C), per = coatPer(C, e), same = c.on.find((g) => g.n === ticks && g.per === per);
  if (same) same.k += n; else c.on.push({ k: n, n: ticks, per }); boonSorts(e, n0, count(e)); // 脏招 (BACKLOG 303)
}
/** One 飞刀 a 毒牙 draws out: what it deals in place of `moves.assassin.pull`, and the layers it leaves (BACKLOG 313); null: any other. */
export const pullCoat = (b: BranchData | null = branchData()): Core['pull'] | null => b?.core?.venom?.pull ?? null;
/** Every layer on `e` lasts its full time again (撕裂, BACKLOG 295), what it deals as it was. */
export function refillCoat(e: Mon): void {
  const C = core(), c = e.coat; if (!C || !c) return; const n = coatTicks(C), by = new Map<number, number>(); for (const g of c.on) by.set(g.per, (by.get(g.per) ?? 0) + g.k); c.on = [...by].map(([per, k]) => ({ k, n, per }));
}
/** How many layers are on `e`. */
export const layersOn = (e: Mon): number => e.coat?.on.reduce((s, g) => s + g.k, 0) ?? 0;
const sick = (e: Mon, s: Sort): boolean => has(e, s) || (s === 'poison' && !!e.coat?.on.length);
/** Which of the five are on `e`, whoever put them there. */
export const sortsOn = (e: Mon): Sort[] => (e.fx || e.coat ? SORTS.filter((s) => sick(e, s)) : []);
/** … but for what was handed on to it in 毒巢 (BACKLOG 298). */
export const ownSorts = (e: Mon): Sort[] => sortsOn(e).filter((s) => (s === 'poison' ? !e.coat?.on.length || !e.coat.handed : !e.fx![s]!.handed));
/** … how many. */
export const count = (e: Mon): number => { let n = 0; if (e.fx || e.coat) for (const s of SORTS) if (sick(e, s)) n++; return n; };

/** … as 五毒 reckons them: for a while after a 引爆 has taken them off, as many as it took (BACKLOG 308); nothing else counts those, the next 引爆 least of all. */
const tainted = (e: Mon): number => Math.max(count(e), e.taint?.n ?? 0);

/** 五毒 on a direct hit of move `key`: so much more for each of the five on `t`. */
export function fiveUp(t: Mon | null, key: string | null | undefined): number { const C = t && core(); return C && takesPassives(key) ? C.five.up * (W.D.skills[key as string]?.snap ? count(t) : tainted(t)) : 0; }
/** 五毒 on what goes on hurting `t` by move `key`, as it is now: never part of what was fixed when it went on (docs/GROWTH.md 持续掉血). */
export function fiveDot(t: Mon, key: string | null | undefined, n = tainted(t)): number {
  const C = core(); if (!C || !takesPassives(key)) return 1; return (1 + C.five.up * n) * (n >= SORTS.length ? C.five.full : 1);
}

/** One step of `e`'s layers, in real time as every 异常: all of them tick together, one number. */
export function coatTick(e: Mon, dt: number): void {
  const C = core(); if (C && !e.dead) { const all = count(e) >= SORTS.length; if (all && !e.five) branchTally.fulls++; e.five = all; }
  if (e.taint && (e.taint.left -= dt) <= EPS) e.taint = undefined;
  const c = e.coat, tick = W.D.branches.venom.core!.venom!.coat.tick; if (!c) return; if (e.dead) { e.coat = undefined; return; }
  c.t += dt; if (c.t < tick - EPS) return; c.t -= tick;
  const v = c.on.reduce((s, g) => s + g.k * g.per, 0) * fiveDot(e, COAT); for (const g of c.on) g.n--;
  branchTally.dotDmg += fixedHit(e, fixedDmg(v), 'dot', COAT, 'poison'); /* (still there as it kills: handed on, BACKLOG 298) */ c.on = c.on.filter((g) => g.n > 0); if (!c.on.length && e.coat === c) e.coat = undefined; sfx('ooze');
}

/** Everything still to come of what goes on hurting `e`, at the 五毒 of what is truly on it. */
export function restOf(e: Mon): number {
  let v = (e.coat?.on.reduce((s, g) => s + g.k * g.n * g.per, 0) ?? 0) * fiveDot(e, COAT, count(e));
  for (const s of SORTS) if (isDot(s)) { const f = e.fx?.[s]; if (f) v += Math.max(0, Math.floor((f.time + EPS) / W.D.status[s as DotKind].tick) - f.n) * f.per * fiveDot(e, f.src, count(e)); }
  return v;
}
/** All five off `e`; the 飞刀 in it stay. */
export function cure(e: Mon): void { e.coat = undefined; for (const s of SORTS) delFx(e, s); }

/** One a 引爆 is for, as it stood, and what with. */
interface Hit { m: Mon; x: number; y: number; z: number; w: number; h: number; sorts: Sort[] }
/** The last 引爆 (the drawing): when he snapped his fingers (game time) and where that hand was; whom it is for; `done`: when it went off, half a beat later, in `hits`. */
export interface Snapped { at: number; beat: number; x: number; y: number; on: Hit[]; hits: Hit[]; done: number | null; /** 瘟疫之潮's: so much harder; 1: a plain one (BACKLOG 298) */ more: number }
let last: Snapped | null = null, due: { left: number; K: NonNullable<MoveSpec['snap']>; key: string; cast: number; /** 瘟疫之潮's (BACKLOG 298) */ more: number } | null = null;
/** None from the moment he falls before it went off, without waiting for venomTick to clear it. */
export const snapped = (): Readonly<Snapped> | null => (last?.done === null && W.hero?.dead ? null : last);
export function resetVenom(): void { last = null; due = null; resetVenomArts(); resetNest(); resetVenomGear(); }
const asIs = (m: Mon): Hit => ({ m, x: m.x, y: m.y, z: m.z, w: m.w, h: m.h, sorts: sortsOn(m) });
/** Whom a 引爆 from where `h` stands would reach. */
export function snapFoes(h: { x: number; y: number }, K: NonNullable<MoveSpec['snap']>, big = 1, /** those with 余毒 alone too (BACKLOG 308) */ after = false): Mon[] {
  const z = { x: h.x, y: h.y, rx: K.r * big, ry: K.r * big * K.yScale }; return W.ents.filter((m) => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && (count(m) > 0 || (after && !!m.taint)) && inEllipse(z, m.x, m.y));
}
/** Whom a 引爆 pressed now would reach (the HUD, the bots): the 技能范围 of that move, which logic/pace.ts bigOf knows only once it is under way. */
export const snapReach = (h: Hero, after = false): Mon[] => snapFoes(h, W.D.skills.detonate.snap!, rangeK('detonate'), after);
/** The moment of a move with `snap`: the fingers, and whom it is for: whoever has any of the five on. */
export function snapStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.snap; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1); sfx('fingers');
  last = { at: game.atime, beat: K.beat, x: e.x + e.face * 14, y: e.y - e.z - 30, on: snapFoes(e, K, bigOf(e)).map(asIs), hits: [], done: null, more: 1 }; last.more = last.on.length ? takeSnap() : 1; due = { left: K.beat, K, key: e.mkey ?? 'other', cast: e.cast, more: last.more };
}
/** Each step (game time): half a beat after the fingers, whatever he does by then, each of them takes the rest of it at once and so much for each sort; from `heavyAt` of them on it is a 重击. */
export function venomTick(e: Hero, dt: number): void {
  if (!due || !last || (due.left -= dt) > EPS) return; const { K, key, cast, more } = due, L = last; due = null; if (e.dead) { last = null; return; } L.done = game.atime;
  const bogs = bogsOff(), met = new Set<Mon>(); // 蛇医 5 件 (BACKLOG 301): every bog goes with it; on whom it settles, in the same blow
  for (const { m } of L.on) {
    if (m.dead || m.remove) continue; const was = asIs(m), n = was.sorts.length, own = ownSorts(m); if (!n) continue;
    if (!mergedFrom(SNAP_NUM, () => hitTarget(e, m, { mult: K.mult * n * more + (bogs?.under(m) ?? 0), knock: K.knock, stun: K.stun, stop: K.stop, heavy: n >= K.heavyAt, rest: restOf(m) * settleMore(K.more) /* (瘟疫之潮's `more` is not for this: a number of six digits, BACKLOG 301) */ }, e.x, key, cast))) continue;
    met.add(m); L.hits.push(was); branchTally.snapped++; branchTally.kinds += n; if (nestSpec()) handOn(m, own); else { cure(m); const C = core(); if (C?.five.after) m.taint = { n, left: C.five.after }; } // 毒巢 (BACKLOG 298)
    spills(m, own, cast); if (n >= SORTS.length) relapses(m, key); boonSip(m, key); // 药罐子, 五味 3 件 (BACKLOG 301), 回味 (303)
  }
  bogsStrike(bogs, met, key, cast);
  if (!L.hits.length) return; branchTally.detonates++; shake(Math.min(6, 2 + Math.max(...L.hits.map((q) => q.sorts.length)))); sfx('settleAll'); if (more > 1) { shake(9); sfx('tideWave', { step: 2 }); } /* the tide's own (BACKLOG 298) */ SORTS.forEach((s, i) => { if (L.hits.some((q) => q.sorts.includes(s))) sfx('settleOne', { step: i }); }); // (a sound for each sort, all at once)
}

/** Seconds till the first of the sorts on `e` is gone (the bots). */
export function firstOff(e: Mon): number {
  const T = W.D.branches.venom.core!.venom!.coat, c = e.coat, l = SORTS.flatMap((s) => { const f = e.fx?.[s]; return f ? [f.time - f.age] : []; });
  return Math.min(...l, ...(c ? [Math.max(...c.on.map((g) => g.n)) * T.tick - c.t] : []));
}
/** What the HUD shows (docs/ART.md 药瓶): null for whoever is no 毒牙; of the nearest one a 引爆 would reach, its layers and which of the five; none about: 0 and none. */
export function venomHud(/** its status: those with 余毒 alone too */ after = false): { layers: number; sorts: Sort[]; taint?: { n: number; left: number } } | null {
  const C = save.cls === 'assassin' ? core() : null, h = W.hero; if (!C || !h) return null;
  const m = snapReach(h, after).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; return m ? { layers: layersOn(m), sorts: sortsOn(m), ...(after && m.taint && m.taint.n > count(m) ? { taint: m.taint } : {}) } : { layers: 0, sorts: [] };
}
/** The seconds between two layers in his fog, of one 飞刀 left in somebody; null: neither poisons. */
export const fogEvery = (): number | null => core()?.coat.fog ?? null;
export const seepEvery = (): number | null => core()?.coat.seep ?? null;
