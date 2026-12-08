// Equipment, drops, pickups and weapon enhancing.
import { random } from './rng';
import { G, ROOM, TIER_COL } from './consts';
import { fmt, tierName, TXT } from './text';
import { game, W, save, sfx, writeSave } from './state';
import { rnd, irnd, clamp } from './util';
import { addNum, msg } from './fx';
import { recordDrop } from './stats';
import type { Equip } from './data';
import type { Item, Mon, Pos } from './types';

/** Repairs a loaded or old save: a valid worn weapon, and a bag of valid indices that contains it. */
export function fixSave(): void {
  const n = W.D.equipment.length, ok = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
  save.equip = clamp(save.equip | 0, 0, n - 1);
  save.bag = Array.isArray(save.bag) ? save.bag.filter(ok) : [];
  if (!save.bag.includes(save.equip)) save.bag.unshift(save.equip);
}
export const curEquip = (): Equip => W.D.equipment[clamp(save.equip | 0, 0, W.D.equipment.length - 1)] || { name: '', tier: 0, atk: 0 };
/** Hero attack after weapon and enhance bonuses. */
export const heroAtk = (): number => W.D.hero.atk * (1 + (curEquip().atk || 0)) * (1 + save.lv * (W.D.enhance.bonus || 0));

export function dropItem(k: Item['k'], v: number, e: Pos): void {
  if (k === 'eq') recordDrop(W.D.equipment[v]?.tier ?? 0);
  W.items.push({ isItem: true, k, v, x: e.x + rnd(-6, 6), y: clamp(e.y + rnd(-8, 8), ROOM.top, ROOM.bot), z: Math.max(8, e.z + 10), vx: rnd(-50, 50), vy: 0, vz: rnd(140, 210), t: 0, w: 6 });
}
export function dropLoot(e: Mon): void {
  const D = W.D, M = D.monsters[e.kind], gold = M.gold || [5, 10], gv = irnd(gold[0], gold[1]), n = e.kind === 'boss' ? 8 : Math.min(3, 1 + Math.floor(gv / 10));
  for (let i = 0; i < n; i++) dropItem('gold', Math.max(1, Math.ceil(gv / n)), e);
  if (random() < (D.drops.hpPotion || 0)) dropItem('hp', 0, e);
  if (random() < (D.drops.mpPotion || 0)) dropItem('mp', 0, e);
  const top = D.equipment.length - 1;
  if (e.kind === 'boss') dropItem('eq', irnd(Math.min(2, top), top), e);
  else if (random() < (D.drops.equip || 0)) dropItem('eq', irnd(0, Math.min(1, top)), e);
}

export function pickup(it: Item): void {
  const hero = W.hero!;
  it.got = true;
  if (it.k === 'gold') { save.gold += it.v; game.stats.gold += it.v; sfx('coin'); addNum(hero, '+' + it.v, 'gold'); }
  else if (it.k === 'hp') { const v = Math.round(hero.maxHp * 0.3); hero.hp = Math.min(hero.maxHp, hero.hp + v); addNum(hero, '+' + v, 'heal'); sfx('pick'); }
  else if (it.k === 'mp') { const v = Math.round(hero.maxMp * 0.4); hero.mp = Math.min(hero.maxMp, hero.mp + v); addNum(hero, '+' + v, 'mp'); sfx('pick'); }
  else if (it.k === 'eq') {
    // Into the bag; wearing it is done in 落星镇 (BACKLOG 09)
    const q = W.D.equipment[it.v]; if (!q) return;
    save.bag.push(it.v); game.loot.push(it.v);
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

export type ForgeInfo = { max: true } | { max?: false; rate: number; cost: number };
export function forgeInfo(): ForgeInfo {
  const E = W.D.enhance, lv = save.lv;
  if (lv >= E.max) return { max: true };
  return { rate: E.rates[Math.min(lv, E.rates.length - 1)], cost: Math.round(E.cost * (lv + 1)) };
}
/** One enhance attempt. Returns the result message, or null when it is not allowed (at max or not enough gold). */
export function forgeOnce(): string | null {
  const f = forgeInfo(); if (f.max || save.gold < f.cost) return null;
  save.gold -= f.cost;
  let m: string;
  if (random() < f.rate) { save.lv++; sfx('equip'); m = fmt(TXT.forgeOk, { lv: save.lv, bonus: Math.round(W.D.enhance.bonus * save.lv * 100) }); }
  else { const drop = save.lv >= W.D.enhance.dropFrom; if (drop) save.lv--; sfx('fail'); m = drop ? fmt(TXT.forgeFailDrop, { lv: save.lv }) : TXT.forgeFailKeep; }
  writeSave();
  return m;
}
