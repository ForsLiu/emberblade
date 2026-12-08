// Drops and pickups (gold, potions, equipment into the bag).
import { random } from './rng';
import { G, ROOM, TIER_COL } from './consts';
import { fmt, tierName, TXT } from './text';
import { game, W, save, sfx, writeSave } from './state';
import { rnd, irnd, clamp } from './util';
import { addNum, msg } from './fx';
import { recordDrop } from './stats';
import type { Item, Mon, Pos } from './types';

export function dropItem(k: Item['k'], v: number, e: Pos): void {
  if (k === 'eq') recordDrop(W.D.equipment[v]?.tier ?? 0);
  W.items.push({ isItem: true, k, v, x: e.x + rnd(-6, 6), y: clamp(e.y + rnd(-8, 8), ROOM.top, ROOM.bot), z: Math.max(8, e.z + 10), vx: rnd(-50, 50), vy: 0, vz: rnd(140, 210), t: 0, w: 6 });
}
export function dropLoot(e: Mon): void {
  const D = W.D, M = D.monsters[e.kind], gold = M.gold || [5, 10], gv = irnd(gold[0], gold[1]), n = e.kind === 'boss' ? 8 : Math.min(3, 1 + Math.floor(gv / 10));
  for (let i = 0; i < n; i++) dropItem('gold', Math.max(1, Math.ceil(gv / n)), e);
  if (random() < (D.drops.hpPotion || 0)) dropItem('hp', 0, e);
  if (random() < (D.drops.mpPotion || 0)) dropItem('mp', 0, e);
  // Until each dungeon has its own drop table (BACKLOG 10): bosses drop a rare-or-better piece, others common or uncommon
  if (e.kind === 'boss') dropEquip(e, (t) => t >= 2);
  else if (random() < (D.drops.equip || 0)) dropEquip(e, (t) => t <= 1);
}

/** Drops a random piece whose tier passes `ok` (any piece when none does). */
function dropEquip(e: Mon, ok: (tier: number) => boolean): void {
  const E = W.D.equipment, ids = E.map((_, i) => i), pool = ids.filter((i) => ok(E[i].tier));
  const from = pool.length ? pool : ids;
  dropItem('eq', from[irnd(0, from.length - 1)], e);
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
    save.bag.push({ id: it.v, lv: 0 }); game.loot.push(it.v);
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
