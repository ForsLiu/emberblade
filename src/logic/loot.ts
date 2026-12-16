// Drops and pickups (gold, potions, equipment into the bag).
import { runDiff } from './difficulty';
import { random } from './rng';
import { G, ROOM, TIER_COL, type MobKind } from './consts';
import { fmt, tierName, TXT } from './text';
import { game, W, save, sfx, writeSave } from './state';
import { rnd, irnd, clamp } from './util';
import { addNum, msg } from './fx';
import { recordDrop, recordLoot } from './stats';
import { bossOf, dropTiers, dungeon } from './rooms';
import { isElite } from './status';
import type { GameData } from './data';
import type { Item, Mon, Pos } from './types';

export function dropItem(k: Item['k'], v: number, e: Pos): void {
  if (k === 'eq') { const q = W.D.equipment[v]; if (q) recordDrop(q.lv, q.tier); }
  W.items.push({ isItem: true, k, v, x: e.x + rnd(-6, 6), y: clamp(e.y + rnd(-8, 8), ROOM.top, ROOM.bot), z: Math.max(8, e.z + 10), vx: rnd(-50, 50), vy: 0, vz: rnd(140, 210), t: 0, w: 6 });
}
export function dropLoot(e: Mon): void {
  if (game.dojo) return; // nothing drops in the 修炼场 (BACKLOG 41)
  const D = W.D, gold = (e.kind === 'boss' ? bossOf(e) : D.monsters[e.kind as MobKind]).gold, gv = Math.round(irnd(gold[0], gold[1]) * runDiff().gold), n = e.kind === 'boss' ? 8 : Math.min(3, 1 + Math.floor(gv / 10));
  for (let i = 0; i < n; i++) dropItem('gold', Math.max(1, Math.ceil(gv / n)), e);
  if (random() < (D.drops.hpPotion || 0)) dropItem('hp', 0, e);
  if (random() < (D.drops.mpPotion || 0)) dropItem('mp', 0, e);
  // Equipment by item level and grade (BACKLOG 65, SPEC M3.5 9.): the boss always drops `count` pieces, an elite or a
  // normal monster one piece by chance
  const rule = D.drops.equip[e.kind === 'boss' ? 'boss' : isElite(e) ? 'elite' : 'mob'];
  const n2 = rule.count ?? (random() < (rule.chance ?? 0) ? 1 : 0);
  for (let i = 0; i < n2; i++) { const id = pickPiece(D.equipment, dropTiers(), rule.grades, random, dungeon().name, save.branch); if (id >= 0) dropItem('eq', id, e); }
}

/**
 * One piece (SPEC M3.5 9.): a grade by `grades` weight, then one of `tiers` that has pieces of that grade, then one of
 * those pieces (one per slot, so every slot has the same chance); a grade no tier has falls to the one below. -1: none.
 * A piece with `only` drops only in that dungeon (`where`, by name). A branch's own piece (`branch`, SPEC M5 4.) drops
 * only for a hero of that branch (`branch`; none before 转职); a grade left with nothing falls to the one below.
 */
export function pickPiece(E: GameData['equipment'], tiers: readonly number[], grades: readonly number[], r: () => number, where?: string, branch: string | null = null): number {
  const here = (q: GameData['equipment'][number]): boolean => (q.only === undefined || q.only === where) && (q.branch === undefined || q.branch === branch);
  const sum = grades.reduce((a, w) => a + w, 0);
  let g = 0;
  for (let x = r() * sum; g < grades.length - 1 && (x -= grades[g]) >= 0;) g++;
  while (grades[g] === 0 && g > 0) g--; // r() landed past the last weight by rounding
  for (; g >= 0; g--) {
    const has = tiers.filter((lv) => E.some((q) => q.lv === lv && q.tier === g && here(q)));
    if (!has.length) continue;
    const lv = has[Math.min(has.length - 1, Math.floor(r() * has.length))];
    const ids = E.flatMap((q, i) => (q.lv === lv && q.tier === g && here(q) ? [i] : []));
    return ids[Math.min(ids.length - 1, Math.floor(r() * ids.length))];
  }
  return -1;
}

export function pickup(it: Item): void {
  const hero = W.hero!;
  it.got = true;
  if (it.k === 'gold') { save.gold += it.v; game.stats.gold += it.v; sfx('coin'); addNum(hero, '+' + it.v, 'gold'); }
  else if (it.k === 'hp') { const v = Math.round(hero.maxHp * 0.3); hero.hp = Math.min(hero.maxHp, hero.hp + v); addNum(hero, '+' + v, 'heal'); sfx('pick'); }
  else if (it.k === 'mp') { const v = Math.round(hero.maxMp * 0.4); hero.mp = Math.min(hero.maxMp, hero.mp + v); addNum(hero, '+' + v, 'mp'); sfx('pick'); }
  else if (it.k === 'eq') {
    // Into the bag; wearing it is done in 落星镇
    const q = W.D.equipment[it.v]; if (!q) return;
    save.bag.push({ id: it.v, lv: 0, fails: 0, new: true, lock: false }); game.loot.push(it.v); recordLoot(it.v);
    msg(fmt(TXT.bagGet, { tier: tierName(q.tier), name: q.name }), TIER_COL[q.tier]); sfx('equip');
    writeSave();
  }
}

export function updateItems(dt: number): void {
  const hero = W.hero;
  for (const it of W.items) {
    it.t += dt;
    if (it.z > 0 || it.vz > 0) { it.vz -= G * dt; it.z += it.vz * dt; it.x += it.vx * dt; if (it.z <= 0) { it.z = 0; if (it.vz < -80) { it.vz = -it.vz * 0.35; it.z = 0.01; } else it.vz = 0; it.vx *= 0.5; } }
    it.x = clamp(it.x, 14, ROOM.w - 14);
    if (!hero || hero.dead || it.t < 0.35) continue;
    const dx = hero.x - it.x, dy = hero.y - it.y, dist = Math.hypot(dx, dy * 1.5);
    if (game.cleared || (it.k === 'gold' && dist < 46)) { const sp = game.cleared ? 260 : 160; it.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt); it.y += Math.sign(dy) * Math.min(Math.abs(dy), sp * dt * 0.7); }
    if (Math.abs(dx) < 12 && Math.abs(dy) < 9 && it.z < 10) pickup(it);
  }
}
