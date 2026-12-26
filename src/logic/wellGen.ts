// 百星井 (SPEC M5.5 3., 百星井每层的数, docs/WORLD.md 百星井): how a floor is put together from a seed. Pure: everything
// comes from the arguments (the data, the save's first clears, the seed), nothing from the live run, so a floor can be
// built in Node, in any order, and comes out the same every time.
// - the pool (`wellPool`): only dungeons this hero has first-cleared — their rooms with waves (not the boss room, not a
//   room without waves), the small monsters and elites in those rooms, and their bosses; a new dungeon in the data
//   joins once first-cleared, with no code change;
// - a floor (`wellFloor`): `rooms` rooms — two monster rooms (the first `waves` waves of a pool room, each group swapped by
//   `mix(d)` for another of its kind), then an elite room or a 星影 boss room (no story props, no story pauses);
// - its level and multipliers (`wellLevel`): 巡井 follows the hero's level at the start of the run, 捞星 and 探底 go 40 + d up
//   to 50 and grow past 王者; the boss's HP and attack go from its own level to the floor's on the monster growth curve;
// - its drops (`wellDrops`): the floor's grade table and item levels; a 神器 or 史诗 from every one not above the level.
// Each floor has its own random stream for the build and one for the drops (`wellRng`), apart from the game stream.
import { makeRng } from './rng';
import { pickPiece, type PickOpt } from './loot';
import { ownPiece } from './sets';
import { curveAt } from './level';
import { readyDungeons } from './chapter';
import type { GameData, DiffId } from './data';

export type WellMode = 'rogue' | 'dig' | 'abyss';
export const WELL_MODES: readonly WellMode[] = ['rogue', 'dig', 'abyss'];
type Group = [string, number];
type Wave = Group[];

/** A pool room: dungeon `dg`, room `room` (indices into `dungeons`). */
export interface PoolRoom { dg: number; room: number }
/** What the well can draw from (SPEC M5.5 3. 随机池), in data order. */
export interface WellPool { rooms: PoolRoom[]; mobs: string[]; elites: string[]; bosses: { id: string; dg: number }[] }
/** A floor's level and numbers (百星井每层的数). `tiers` the item levels its 普通, 高级 and 稀有 come from. */
export interface WellLevel {
  lv: number; diff: DiffId; hp: number; atk: number; cd: number; gold: number; exp: number;
  tiers: number[]; drops: string; tierUp: number;
}
/** A boss at a floor: its level, HP and attack there. */
export interface WellBoss { id: string; lv: number; hp: number; atk: number }
/**
 * A room of a floor: `dg` the dungeon whose look it has, `bleed` another one mixed into the middle ground (from floor
 * `bleed` on; null before, or when the pool has one dungeon), its waves, and for the boss room the boss at this floor.
 * `story` is always false: no story props, captives, thrones or pauses in the well.
 */
export interface WellRoom { kind: 'mob' | 'elite' | 'boss'; dg: number; bleed: number | null; waves: Wave[]; boss?: WellBoss; story: false }
export interface WellFloor { mode: WellMode; seed: number; d: number; level: WellLevel; rooms: WellRoom[] }
/** What a floor depends on besides the mode, seed and depth: the pool, and the hero's level when the 巡井 run started. */
export interface WellCtx { pool: WellPool; lv: number }

const isBossWave = (w: Wave): boolean => w.some(([k]) => k === 'boss');

/** SPEC M5.5 3.: the pool from the dungeons first-cleared (`save.cleared` of them, in order). */
export function wellPool(save: { cleared: number }, D: GameData): WellPool {
  const rooms: PoolRoom[] = [], mobs = new Set<string>(), elites = new Set<string>(), bosses: WellPool['bosses'] = [];
  readyDungeons(D).slice(0, Math.max(0, save.cleared)).forEach((g, dg) => {
    g.rooms.forEach((waves, room) => {
      if (!waves.length || waves.some(isBossWave)) return;
      rooms.push({ dg, room });
      for (const w of waves) for (const [k] of w) {
        const m = (D.monsters as Record<string, { elite?: boolean }>)[k];
        if (m) (m.elite ? elites : mobs).add(k);
      }
    });
    if (!bosses.some((b) => b.id === g.boss)) bosses.push({ id: g.boss, dg });
  });
  return { rooms, mobs: [...mobs], elites: [...elites], bosses };
}

/** 32-bit mix of the run's seed, the mode, the floor and what the stream is for. */
function hash(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) { h = Math.imul(h ^ (v >>> 0), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; }
  return h >>> 0;
}
/** What a stream is for: building the floor, its drops, the order of the run's bosses, the 残光 offered (BACKLOG 152). */
export const STREAM = { build: 1, drops: 2, bosses: 3, boons: 4, chest: 5 } as const;
/** A floor's own random stream (SPEC M5.5 3. 种子): untouched by crits, AI and anything else the fight draws. */
export const wellRng = (seed: number, mode: WellMode, d: number, what: keyof typeof STREAM): (() => number) =>
  makeRng(hash(seed, WELL_MODES.indexOf(mode) + 1, d, STREAM[what]));

const pick = <T>(a: readonly T[], r: () => number): T => a[Math.min(a.length - 1, Math.floor(r() * a.length))];
/** The value of a step table at floor `d` (the last step whose floor is ≤ d). */
const step = <T>(t: readonly (readonly [number, T])[], d: number): T => { let v = t[0][1]; for (const [f, x] of t) if (d >= f) v = x; return v; };
/** 混怪 chance on floor `d`: 0 before `mix.from`, then `per` × (d − 1), at most `max`. */
export const mixAt = (d: number, D: GameData): number => { const M = D.well.mix; return d < M.from ? 0 : Math.min(M.max, M.per * (d - 1)); };

/**
 * The item levels a monster of level `lv` drops (docs/GROWTH.md 装备掉落 规则): the nearest level not below it, and the next
 * one too when it is on one; none above the well's top level (`deep.lv.max`, Lv50).
 */
export function tiersFor(lv: number, D: GameData, cap = D.well.deep.lv.max): number[] {
  const lvs = [...new Set(D.equipment.map((e) => e.lv))].filter((l) => l <= cap).sort((a, b) => a - b);
  const i = lvs.findIndex((l) => l >= lv);
  if (i < 0) return [lvs[lvs.length - 1]];
  return lvs[i] === lv && i + 1 < lvs.length ? [lvs[i], lvs[i + 1]] : [lvs[i]];
}

/** Floor `d`'s level and numbers (百星井每层的数); 巡井's item levels follow the hero's starting level (`rogue.gear`), not the monsters' (BACKLOG 158). `startLv`: the hero's level when the 巡井 run started (unused by 捞星, 探底). */
export function wellLevel(mode: WellMode, d: number, startLv: number, D: GameData): WellLevel {
  const Wd = D.well, Dif = D.difficulty as Record<DiffId, GameData['difficulty']['normal']>;
  const tierUp = (t: string): number => (t in Dif ? Dif[t as DiffId].tierUp : Wd.dig.tierUp);
  if (mode === 'rogue') {
    const i = Math.min(Math.max(1, d), Wd.rogue.floors) - 1, diff = Wd.rogue.diff[i] as DiffId, X = Dif[diff], lv = Math.max(1, startLv + Wd.rogue.lv[i]);
    return { lv, diff, hp: X.hp, atk: X.atk, cd: X.cd, gold: X.gold, exp: Wd.rogue.exp, tiers: tiersFor(startLv + Wd.rogue.gear[i], D), drops: Wd.rogue.drops[i], tierUp: tierUp(Wd.rogue.drops[i]) };
  }
  const P = Wd.deep, diff = step(P.diff, d) as DiffId, X = Dif[diff], g = Math.max(0, d - P.grow.from);
  const drops = step(mode === 'dig' ? Wd.dig.drops : Wd.abyss.drops, d);
  return {
    lv: Math.min(P.lv.max, P.lv.base + P.lv.per * d), diff,
    hp: X.hp * (1 + P.grow.hp * g), atk: X.atk * (1 + P.grow.atk * g), cd: X.cd, gold: X.gold, exp: P.exp,
    tiers: [step(P.tiers, d)], drops, tierUp: tierUp(drops),
  };
}

/** Boss `id` at a floor: its HP and attack from its own level to the floor's on the growth curve, times the floor's multipliers. */
export function wellBoss(id: string, L: WellLevel, D: GameData): WellBoss {
  const B = D.bosses[id], a = curveAt(D.growth.mon, B.lv), b = curveAt(D.growth.mon, L.lv), k = B.well ?? { hp: 1, atk: 1 };
  return { id, lv: L.lv, hp: Math.round(B.hp * (b.hp / a.hp) * L.hp * k.hp), atk: Math.round(B.atk * (b.atk / a.atk) * L.atk * k.atk) };
}

/** Floor `d` has a boss room (巡井 `rogue.boss`; 捞星, 探底 every `bossEvery`), and which boss floor of the run it is (0, 1, …). */
export function bossFloor(mode: WellMode, d: number, D: GameData): number | null {
  if (mode === 'rogue') { const i = D.well.rogue.boss.indexOf(d); return i < 0 ? null : i; }
  const e = D.well.deep.bossEvery;
  return d % e === 0 ? d / e - 1 : null;
}

/** The run's order of bosses (no repeat until the pool runs out), from the seed alone so any floor can be built first. */
function bossOrder(mode: WellMode, seed: number, pool: WellPool): WellPool['bosses'] {
  const r = wellRng(seed, mode, 0, 'bosses'), a = [...pool.bosses];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** A group swapped by the floor's 混怪 chance for any pool monster of its kind (small for small, elite for elite). */
function mixGroup([k, n]: Group, chance: number, pool: WellPool, D: GameData, r: () => number): Group {
  if (!(r() < chance)) return [k, n];
  const elite = !!(D.monsters as Record<string, { elite?: boolean }>)[k]?.elite, from = elite ? pool.elites : pool.mobs;
  return from.length ? [pick(from, r), n] : [k, n];
}
/** Another first-cleared dungeon's look for the middle ground (floor ≥ `bleed`), or null. */
function bleedOf(dg: number, d: number, pool: WellPool, D: GameData, r: () => number): number | null {
  if (d < D.well.bleed) return null;
  const others = [...new Set(pool.rooms.map((p) => p.dg).concat(pool.bosses.map((b) => b.dg)))].filter((x) => x !== dg);
  return others.length ? pick(others, r) : null;
}

/**
 * Floor `d` of a run (SPEC M5.5 3.): decided only by the seed, the mode, `d`, the pool and (巡井) the starting level.
 * Throws when the pool has no monster room (nothing first-cleared).
 */
export function wellFloor(mode: WellMode, seed: number, d: number, ctx: WellCtx, D: GameData): WellFloor {
  const { pool } = ctx, Wd = D.well, r = wellRng(seed, mode, d, 'build'), level = wellLevel(mode, d, ctx.lv, D);
  if (!pool.rooms.length) throw new Error('百星井：随机池里没有小怪房（还没有首通过的地下城）');
  const chance = mixAt(d, D), rooms: WellRoom[] = [], left = [...pool.rooms];
  for (let i = 0; i < Wd.rooms - 1; i++) {
    if (!left.length) left.push(...pool.rooms); // fewer pool rooms than monster rooms: repeats allowed
    const p = left.splice(Math.floor(r() * left.length), 1)[0];
    const waves = D.dungeons[p.dg].rooms[p.room].slice(0, Wd.waves).map((w) => w.map((g) => mixGroup(g as Group, chance, pool, D, r)));
    rooms.push({ kind: 'mob', dg: p.dg, bleed: bleedOf(p.dg, d, pool, D, r), waves, story: false });
  }
  const bf = bossFloor(mode, d, D);
  if (bf !== null && pool.bosses.length) {
    const order = bossOrder(mode, seed, pool), b = order[bf % order.length];
    const home = D.dungeons[b.dg].rooms.flat().find(isBossWave) as Wave | undefined;
    const wave = (home ?? [['boss', 1]]).map((g) => [...g] as Group);
    rooms.push({ kind: 'boss', dg: b.dg, bleed: bleedOf(b.dg, d, pool, D, r), waves: [wave], boss: wellBoss(b.id, level, D), story: false });
  } else {
    const X = Wd.elite, dg = pick(pool.rooms, r).dg, more = moreElites(mode, d, D), elites = more >= 1 || (more > 0 && r() < more) ? X.more : X.n;
    const mobs = X.mobs[0] + Math.floor(r() * (X.mobs[1] - X.mobs[0] + 1));
    const wave: Group[] = [];
    const add = (k: string): void => { const g = wave.find(([x]) => x === k); if (g) g[1]++; else wave.push([k, 1]); };
    for (let i = 0; i < elites; i++) add(pool.elites.length ? pick(pool.elites, r) : pick(pool.mobs, r));
    for (let i = 0; i < mobs; i++) add(pick(pool.mobs, r));
    rooms.push({ kind: 'elite', dg, bleed: bleedOf(dg, d, pool, D, r), waves: [wave], story: false });
  }
  return { mode, seed, d, level, rooms };
}

/** The chance of the elite room's second elite on floor `d`: 捞星 always from floor `deep.eliteMore`; 探底 grows by `abyss.eliteMore.per` a floor from its `from` (BACKLOG 169). */
export function moreElites(mode: WellMode, d: number, D: GameData): number {
  if (mode === 'rogue') return 0;
  if (mode === 'dig') return d >= D.well.deep.eliteMore ? 1 : 0;
  const M = D.well.abyss.eliteMore; return d < M.from ? 0 : Math.min(1, M.per * (d - M.from + 1));
}

const EPIC_FROM = 3;
/**
 * One piece in the well (SPEC M5.5 3. 掉落): a grade by weight; a 神器 or 史诗 from every one not above the floor's highest
 * item level (not only that level), those not had first (`opt.own`), a branch's own only for that branch; 普通, 高级 and
 * 稀有 by the floor's item levels with the 高一档 chance (logic/loot.ts pickPiece). A grade with nothing falls one lower. -1: none.
 * `best` (only 探底's 旧矿灯 chest, BACKLOG 158): of those 神器 or 史诗, only the ones of the highest item level.
 */
export function wellPick(E: GameData['equipment'], tiers: readonly number[], grades: readonly number[], r: () => number, branch: string | null, opt: PickOpt & { best?: boolean } = {}): number {
  const sum = grades.reduce((a, w) => a + w, 0), top = Math.max(...tiers);
  let g = 0;
  for (let x = r() * sum; g < grades.length - 1 && (x -= grades[g]) >= 0;) g++;
  while (grades[g] === 0 && g > 0) g--;
  for (; g >= EPIC_FROM; g--) {
    let ids = E.flatMap((q, i) => (q.tier === g && q.lv <= top && q.only === undefined && ownPiece(q, branch, opt.cls) && (!opt.slot || q.slot === opt.slot) ? [i] : []));
    if (!ids.length) continue;
    if (opt.own) { const fresh = ids.filter((i) => !opt.own!(E[i].name)); if (fresh.length) ids = fresh; }
    if (opt.best) { const lv = Math.max(...ids.map((i) => E[i].lv)); ids = ids.filter((i) => E[i].lv === lv); }
    return pick(ids, r);
  }
  const one = grades.map((_, i) => (i === g ? 1 : 0));
  return pickPiece(E, tiers, one, r, undefined, branch, { up: opt.up, cls: opt.cls, slot: opt.slot });
}

/**
 * What a monster (`mob`, `elite`) or boss on floor `L` drops (equipment ids): the floor's table, by `r` (the floor's drop
 * stream). `epic` (the well's 史诗保底, BACKLOG 149): the first piece is a 史诗 (its grade not rolled; picked as usual). `weapon`
 * (首领补武器, BACKLOG 244): the first piece is a weapon, its level and grade rolled; `epic` goes before it.
 */
export function wellDrops(L: WellLevel, who: 'mob' | 'elite' | 'boss', r: () => number, D: GameData, branch: string | null, own?: PickOpt['own'], epic = false, cls?: string, weapon = false): number[] {
  const rule = (D.drops.equip as Record<string, GameData['drops']['equip']['normal']>)[L.drops][who];
  const n = rule.count ?? (r() < (rule.chance ?? 0) ? 1 : 0), out: number[] = [];
  for (let i = 0; i < n; i++) { const id = wellPick(D.equipment, L.tiers, epic && i === 0 ? EPIC_GRADES : rule.grades, r, branch, { up: L.tierUp, own, cls, slot: weapon && !epic && i === 0 ? 'weapon' : undefined }); if (id >= 0) out.push(id); }
  return out;
}
/**
 * What a 探底 旧矿灯's chest gives (BACKLOG 156, SPEC M5.5 8.): one piece from floor `L`'s boss row, rolled only over the
 * grades not below `min` (none of those weighted: `min` itself), from the chest's own stream `r`; a 神器 or 史诗 not had yet of the highest item level first.
 */
export function wellChest(L: WellLevel, min: number, r: () => number, D: GameData, branch: string | null, own?: PickOpt['own'], cls?: string): number {
  const rule = (D.drops.equip as Record<string, GameData['drops']['equip']['normal']>)[L.drops].boss;
  let grades = rule.grades.map((w, g) => (g < min ? 0 : w));
  if (!grades.some((w) => w > 0)) grades = rule.grades.map((_, g) => (g === min ? 1 : 0));
  return wellPick(D.equipment, L.tiers, grades, r, branch, { up: L.tierUp, own, best: true, cls });
}
/** The weights that give only a 史诗. */
const EPIC_GRADES = [0, 0, 0, 0, 1];
/** A 史诗 this hero can get is among floor `L`'s picks (the well's 史诗保底 counts only such bosses, SPEC M5.5 4.). */
export const wellEpicCan = (L: WellLevel, E: GameData['equipment'], branch: string | null, cls?: string): boolean => {
  const top = Math.max(...L.tiers);
  return E.some((q) => q.tier === 4 && q.lv <= top && q.only === undefined && ownPiece(q, branch, cls));
};
