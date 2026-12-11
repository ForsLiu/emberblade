// What the hero owns and wears (BACKLOG 09): the bag, the three slots, stats from gear, and weapon enhancing.
import { fixForgot } from './fall';
import { fixFlags } from './flags';
import { cleanName } from './story';
import { fixCls } from './classes';
import { fixBranch } from './branch';
import { fixLevel } from './level';
import { random } from './rng';
import { fmt, TXT } from './text';
import { W, save, sfx, writeSave, type BagEntry } from './state';
import { clamp } from './util';
import { forgeOpen } from './props';
import type { Equip, Slot } from './data';

const NONE: Equip = { name: '', slot: 'weapon', tier: 0 };

/** The bag entry worn in `slot`, or null when the slot is empty. */
export function wornEntry(slot: Slot): BagEntry | null {
  const b = save.bag[save.worn[slot]];
  return b && W.D.equipment[b.id]?.slot === slot ? b : null;
}
/** The equipment worn in `slot`, or null. */
export const wornEquip = (slot: Slot): Equip | null => { const b = wornEntry(slot); return b ? W.D.equipment[b.id] : null; };
/** The worn weapon (an unnamed placeholder if the data has none). */
export const curEquip = (): Equip => wornEquip('weapon') ?? NONE;
/** Enhance level of the worn weapon. */
export const weaponLv = (): number => wornEntry('weapon')?.lv ?? 0;

/** Hero attack after weapon and enhance bonuses. */
export const heroAtk = (): number => W.D.hero.atk * (1 + (curEquip().atk || 0)) * (1 + weaponLv() * (W.D.enhance.bonus || 0));
/** Hero max HP with the worn armor. */
export const heroMaxHp = (): number => Math.round(W.D.hero.hp + (wornEquip('armor')?.hp || 0));
/** Hero crit chance with the worn trinket. */
export const heroCrit = (): number => clamp(W.D.hero.crit + (wornEquip('trinket')?.crit || 0), 0, 1);

/** Wears bag entry `i` in its own slot. Returns false for an invalid index. */
export function wear(i: number): boolean {
  const b = save.bag[i], q = b && W.D.equipment[b.id]; if (!q) return false;
  save.worn[q.slot] = i; sfx('equip'); writeSave();
  return true;
}
/** Takes off the armor or trinket. The weapon slot is never empty. */
export function unwear(slot: Slot): boolean {
  if (slot === 'weapon' || save.worn[slot] < 0) return false;
  save.worn[slot] = -1; writeSave();
  return true;
}

type OldSave = { equip?: unknown };
const int = (v: unknown): number => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : 0);

/**
 * Repairs a loaded or old save: a bag of valid { id, lv } entries, worn slots that point at bag entries of the
 * right slot, and always a weapon. Saves from before BACKLOG 09 (`bag` of ids, `equip` weapon id, `lv`) are converted.
 */
export function fixSave(): void {
  const E = W.D.equipment, n = E.length, max = W.D.enhance.max, s = save as typeof save & OldSave;
  const raw: unknown[] = Array.isArray(s.bag) ? s.bag : [];
  const bag: BagEntry[] = [];
  /** Old bag index → new one, for entries that survive (invalid ones are dropped and the rest move up). */
  const moved = new Map<number, number>();
  raw.forEach((v, i) => {
    const id = typeof v === 'number' ? v : (v && typeof v === 'object' ? (v as BagEntry).id : NaN);
    if (Number.isInteger(id) && id >= 0 && id < n) { moved.set(i, bag.length); const o = typeof v === 'object' ? (v as BagEntry) : null; bag.push({ id, lv: clamp(o ? int(o.lv) : 0, 0, max), fails: Math.max(0, o ? int(o.fails) : 0) }); }
  });
  const worn = { weapon: -1, armor: -1, trinket: -1, ...(s.worn && typeof s.worn === 'object' ? s.worn : {}) };
  for (const k of ['weapon', 'armor', 'trinket'] as const) worn[k] = moved.get(int(worn[k])) ?? -1;
  if (s.equip !== undefined) {
    // Old save: the worn weapon id and its level
    const id = clamp(int(s.equip), 0, n - 1);
    let i = bag.findIndex((b) => b.id === id);
    if (i < 0) { bag.unshift({ id, lv: 0, fails: 0 }); i = 0; }
    bag[i].lv = clamp(int((s as { lv?: unknown }).lv), 0, max);
    Object.assign(worn, { weapon: i, armor: -1, trinket: -1 });
    delete (s as { lv?: unknown }).lv; // that `lv` was the weapon's; the hero's level comes from the first clears below (BACKLOG 61)
  }
  delete s.equip;
  for (const k of ['weapon', 'armor', 'trinket'] as const) {
    const i = int(worn[k]);
    worn[k] = i >= 0 && i < bag.length && E[bag[i].id].slot === k ? i : -1;
  }
  if (worn.weapon < 0) {
    let i = bag.findIndex((b) => E[b.id].slot === 'weapon');
    if (i < 0) { const id = E.findIndex((e) => e.slot === 'weapon'); if (id >= 0) { bag.unshift({ id, lv: 0, fails: 0 }); for (const k of ['armor', 'trinket'] as const) if (worn[k] >= 0) worn[k]++; i = 0; } }
    worn.weapon = i;
  }
  save.bag = bag; save.worn = worn;
  save.cleared = clamp(int(save.cleared), 0, W.D.dungeons.length);
  fixForgot(); fixFlags();
  save.name = cleanName(save.name);
  save.cls = fixCls(save.cls); // saves from before BACKLOG 43 have no class: 剑士
  save.branch = fixBranch(save.branch); // saves from before BACKLOG 44 have no branch: not changed class yet
  fixLevel(save); // saves from before BACKLOG 61 have no level: one from their first clears, EXP 0
  // saves from before BACKLOG 12 have no flag: any progress counts as a started game
  save.finished = save.finished === true;
  save.started = save.started === true || save.finished || save.cleared > 0 || save.gold > 0 || save.bag.length > 1;
}

export type ForgeInfo = { max: true } | { max?: false; rate: number; cost: number; fails: number };
/** Success rate: the base rate for this level plus `pity` per failure since the last success. */
export function forgeRate(lv: number, fails: number): number {
  const E = W.D.enhance;
  return Math.min(1, Math.round((E.rates[Math.min(lv, E.rates.length - 1)] + fails * E.pity) * 1e6) / 1e6);
}
/** Rate and cost of enhancing the worn weapon one level. */
export function forgeInfo(): ForgeInfo {
  const E = W.D.enhance, lv = weaponLv(), fails = wornEntry('weapon')?.fails ?? 0;
  if (lv >= E.max) return { max: true };
  return { rate: forgeRate(lv, fails), cost: Math.round(E.cost * (lv + 1)), fails };
}
/** One enhance attempt on the worn weapon. Returns the result message, or null when it is not allowed (forge not open yet, at max or not enough gold). */
export function forgeOnce(): string | null {
  const b = wornEntry('weapon'), f = forgeInfo(); if (!b || !forgeOpen() || f.max || save.gold < f.cost) return null;
  save.gold -= f.cost;
  let m: string;
  // never breaks, never loses a level (PILLARS "not learned" 5)
  if (random() < f.rate) { b.lv++; b.fails = 0; sfx('equip'); m = fmt(TXT.forgeOk, { lv: b.lv, bonus: Math.round(W.D.enhance.bonus * b.lv * 100) }); }
  else { b.fails++; sfx('fail'); m = TXT.forgeFail; }
  writeSave();
  return m;
}
