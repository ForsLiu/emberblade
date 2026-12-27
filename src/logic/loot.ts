// Drops and pickups (gold, potions, equipment into the bag).
import { mpCap } from './bond';
import { runDiff } from './difficulty';
import { random } from './rng';
import { G, ROOM, TIER_COL, type MobKind } from './consts';
import { fill, fmt, tierName, TXT } from './text';
import { game, W, save, sfx, writeSave } from './state';
import { rnd, irnd, clamp } from './util';
import { addNum, msg } from './fx';
import { recordBossLoot, recordDrop, recordEpic, recordLoot } from './stats';
import { pityDue } from './pity';
import { weaponDue } from './weaponFloor';
import { landed, markDrop } from './dropShow';
import { bossOf, dropTiers, dungeon } from './rooms';
import { readyDungeons } from './chapter';
import { ownPiece } from './sets';
import { isElite } from './status';
import type { GameData } from './data';
import type { Item, Mon, Pos } from './types';
import { wellLoot } from './well';
import { bossCounted, wellDrop, wellMats, wellPityDue } from './wellEnd';
import { bagMats, bagPiece, digging, digMats } from './dig';

export function dropItem(k: Item['k'], v: number, e: Pos): void {
  if (k === 'eq') { const q = W.D.equipment[v]; if (q) recordDrop(q.lv, q.tier); }
  W.items.push({ isItem: true, k, v, x: e.x + rnd(-6, 6), y: clamp(e.y + rnd(-8, 8), ROOM.top, ROOM.bot), z: Math.max(8, e.z + 10), vx: rnd(-50, 50), vy: 0, vz: rnd(140, 210), t: 0, w: 6 });
  markDrop(W.items[W.items.length - 1]);
}
export function dropLoot(e: Mon): void {
  if (game.dojo) return; // nothing drops in the 修炼场 (BACKLOG 41)
  const D = W.D, gold = (e.kind === 'boss' ? bossOf(e) : D.monsters[e.kind as MobKind]).gold, gv = Math.round(irnd(gold[0], gold[1]) * runDiff().gold), n = e.kind === 'boss' ? 8 : Math.min(3, 1 + Math.floor(gv / 10));
  for (let i = 0; i < n; i++) dropItem('gold', Math.max(1, Math.ceil(gv / n)), e);
  if (random() < (D.drops.hpPotion || 0)) dropItem('hp', 0, e);
  if (random() < (D.drops.mpPotion || 0)) dropItem('mp', 0, e);
  // Equipment by item level and grade (BACKLOG 65, SPEC M3.5 9.): the boss always drops `count` pieces, an elite or a
  // normal monster one piece by chance; the table is the run's difficulty's (SPEC M5 4.), and so is the 高一档 chance
  const boss = e.kind === 'boss', who = boss ? 'boss' : isElite(e) ? 'elite' : 'mob', rule = D.drops.equip[game.diff][who];
  // 百星井 (BACKLOG 148, SPEC M5.5 3.): the floor's table and item levels, from the floor's own drop stream
  // and the well's own 史诗保底 on a counted boss (BACKLOG 149, logic/wellEnd.ts)
  if (game.well) {
    const r = game.well, forced = boss && wellPityDue(r), ids = wellLoot(r, who, forced);
    ids.forEach((id, i) => { const t = D.equipment[id].tier; if (t === EPIC) recordEpic(forced && i === 0); wellDrop(r, t); dropItem('eq', id, e); });
    if (boss) { recordBossLoot(ids.length); bossCounted(r); }
    if (digging(r)) { const m = digMats(r.d, who); wellMats(bagMats(r, m)); m.forEach((k, g) => { if (k) msg(fill(TXT.well.bagMat, { 材料名: TXT.mats[g], 数量: k }), TIER_COL[g]); }); } // 捞星's materials, straight into the bag (BACKLOG 155), each with its line (161b)
    return;
  }
  const n2 = rule.count ?? (random() < (rule.chance ?? 0) ? 1 : 0);
  const opt: PickOpt = { up: runDiff().tierUp, own: (name) => save.bag.some((b) => D.equipment[b.id]?.name === name), top: dungeonTop(D) };
  const weapon = boss && weaponDue(dropTiers()); // the first piece is a weapon of the hero's class (BACKLOG 244); the 保底's 史诗 is one anyway
  let got = 0;
  for (let i = 0; i < n2; i++) {
    // 史诗保底: the boss's first piece is a 史诗 once the count has reached `pity` (its grade not rolled; level and piece as usual)
    const forced = boss && i === 0 && pityDue();
    const id = pickPiece(D.equipment, dropTiers(), forced ? EPIC_ONLY : rule.grades, random, dungeon().name, save.branch, weapon && i === 0 && !forced ? { ...opt, weapon } : opt);
    if (id < 0) continue;
    if (D.equipment[id].tier === EPIC) recordEpic(forced);
    dropItem('eq', id, e); got++;
  }
  if (boss) recordBossLoot(got);
}

/** The grade of a 史诗, and the weights that give only that. */
const EPIC = 4, EPIC_ONLY = [0, 0, 0, 0, 1];
/**
 * SPEC M5 4.: `up` the 高一档 chance (the piece comes from the next item level up when that level has its grade);
 * `own(name)` a 神器 or 史诗 of that name is in the bag or worn (those not had are picked first).
 * `top` (BACKLOG 151): 高一档 never goes above this item level (dungeons: the highest level any dungeon drops, so the
 * well's Lv45 and Lv50 stay in the well until a dungeon lists them).
 */
export interface PickOpt { up?: number; own?: (name: string) => boolean; top?: number; /** Whose weapons (BACKLOG 201; default the hero's class). */ cls?: string; /** Only weapons (首领补武器, BACKLOG 244). */ weapon?: boolean }

/** The highest item level any dungeon drops (BACKLOG 151: a dungeon's 高一档 stops there; not one still being built, BACKLOG 162). */
export const dungeonTop = (D: GameData): number => Math.max(...readyDungeons(D).map((d) => (d.drops ? Math.max(...d.drops.tiers) : Infinity)));

/** The next item level above `lv` that any equipment has (undefined: none, e.g. Lv40 → Lv45). */
function nextLv(E: GameData['equipment'], lv: number): number | undefined {
  let n: number | undefined;
  for (const q of E) if (q.lv > lv && (n === undefined || q.lv < n)) n = q.lv;
  return n;
}

/**
 * One piece (SPEC M3.5 9.): a grade by `grades` weight, then one of `tiers` that has pieces of that grade, then one of
 * those pieces (one per slot, so every slot has the same chance); a grade no tier has falls to the one below. -1: none.
 * A piece with `only` drops only in that dungeon (`where`, by name). A branch's own piece (`branch`, SPEC M5 4.) drops
 * only for a hero of that branch (`branch`; none before 转职), a weapon only for its class; a grade left with nothing falls to the one below.
 * SPEC M5 4.: with `opt.up` the level moves one up by that chance when the level above has the grade (no draw when 0);
 * a 神器 or 史诗 comes from those not `opt.own`ed first, from all of them when every one is had.
 */
export function pickPiece(E: GameData['equipment'], tiers: readonly number[], grades: readonly number[], r: () => number, where?: string, branch: string | null = null, opt: PickOpt = {}): number {
  const here = (q: GameData['equipment'][number]): boolean => (q.only === undefined || q.only === where) && (!opt.weapon || q.slot === 'weapon') && ownPiece(q, branch, opt.cls);
  const at = (lv: number, g: number): number[] => E.flatMap((q, i) => (q.lv === lv && q.tier === g && here(q) ? [i] : []));
  const sum = grades.reduce((a, w) => a + w, 0);
  let g = 0;
  for (let x = r() * sum; g < grades.length - 1 && (x -= grades[g]) >= 0;) g++;
  while (grades[g] === 0 && g > 0) g--; // r() landed past the last weight by rounding
  for (; g >= 0; g--) {
    const has = tiers.filter((lv) => E.some((q) => q.lv === lv && q.tier === g && here(q)));
    if (!has.length) continue;
    let lv = has[Math.min(has.length - 1, Math.floor(r() * has.length))], ids = at(lv, g);
    if (opt.up && r() < opt.up) { const up = nextLv(E, lv), there = up === undefined || up > (opt.top ?? Infinity) ? [] : at(up, g); if (there.length) { lv = up!; ids = there; } }
    if (g >= 3 && opt.own) { const fresh = ids.filter((i) => !opt.own!(E[i].name)); if (fresh.length) ids = fresh; }
    return ids[Math.min(ids.length - 1, Math.floor(r() * ids.length))];
  }
  return -1;
}

export function pickup(it: Item): void {
  const hero = W.hero!;
  landed(it); // a 史诗 or 神器 caught before it touched the floor still gets its show (SPEC M5 5.)
  it.got = true;
  if (it.k === 'gold') { save.gold += it.v; game.stats.gold += it.v; sfx('coin'); if (!game.choice) addNum(hero, '+' + it.v, 'gold'); } // no numbers from 你的影子 kneeling on (BACKLOG 182): the result has the gold
  else if (it.k === 'hp') { const v = Math.round(hero.maxHp * 0.3); hero.hp = Math.min(hero.maxHp, hero.hp + v); if (!game.choice) addNum(hero, '+' + v, 'heal'); sfx('pick'); }
  else if (it.k === 'mp') { const v = Math.round(mpCap(hero) * 0.4); hero.mp = Math.min(mpCap(hero), hero.mp + v); if (!game.choice) addNum(hero, '+' + v, 'mp'); sfx('pick'); }
  else if (it.k === 'eq') {
    // Into the bag; wearing it is done in 落星镇
    const q = W.D.equipment[it.v]; if (!q) return;
    // 捞星 (BACKLOG 155): into the run's bag, not the backpack, with its own line (161b)
    if (digging(game.well)) { if (!game.well.end) { bagPiece(game.well, it.v); game.loot.push(it.v); recordLoot(it.v); msg(fill(TXT.well.bagGet, { 品级: tierName(q.tier), 名字: q.name }), TIER_COL[q.tier]); sfx('equip'); } return; }
    save.bag.push({ id: it.v, lv: 0, fails: 0, new: true, lock: false }); game.loot.push(it.v); recordLoot(it.v);
    msg(fmt(TXT.bagGet, { tier: tierName(q.tier), name: q.name }), TIER_COL[q.tier]); sfx('equip');
    writeSave();
  }
}

export function updateItems(dt: number): void {
  const hero = W.hero;
  for (const it of W.items) {
    it.t += dt;
    const ready = it.shown || it.batch === undefined; // a 史诗 or 神器: landed on an earlier step (BACKLOG 130)
    if (it.z > 0 || it.vz > 0) { it.vz -= G * dt; it.z += it.vz * dt; it.x += it.vx * dt; if (it.z <= 0) { it.z = 0; landed(it); if (it.vz < -80) { it.vz = -it.vz * 0.35; it.z = 0.01; } else it.vz = 0; it.vx *= 0.5; } }
    it.x = clamp(it.x, 14, ROOM.w - 14);
    if (!hero || hero.dead || it.t < 0.35) continue;
    const dx = hero.x - it.x, dy = hero.y - it.y, dist = Math.hypot(dx, dy * 1.5);
    if (game.cleared || (it.k === 'gold' && dist < 46)) { const sp = game.cleared ? 260 : 160; it.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt); it.y += Math.sign(dy) * Math.min(Math.abs(dy), sp * dt * 0.7); }
    // a 史诗 or 神器 is picked up only once it has landed, so its pillar always stands for a moment (BACKLOG 130)
    if (Math.abs(dx) < 12 && Math.abs(dy) < 9 && it.z < 10 && ready) pickup(it);
  }
}
