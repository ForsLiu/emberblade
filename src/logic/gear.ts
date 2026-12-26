// What the hero owns and wears (BACKLOG 09, 63): the bag, the nine slots, and weapon enhancing. Stats: logic/heroStats.ts.
import { fixDiff } from './difficulty';
import { fixPity } from './pity';
import { fixWell } from './well';
import { fixForgot } from './fall';
import { fixFlags } from './flags';
import { fixEnding } from './ending';
import { fixTime } from './playTime';
import { shownCount } from './chapter';
import { cleanName } from './story';
import { classOf, fixCls } from './classes';
import { fixBranch } from './branch';
import { fixLevel } from './level';
import { fixBar } from './skillbar';
import { random } from './rng';
import { fmt, TXT } from './text';
import { W, save, sfx, writeSave, noWorn, type BagEntry } from './state';
import { fromSave, heroStats, lvFits, syncHero } from './heroStats';
import { ownPiece } from './sets';
import { ofClass } from './heroClass';
import { clamp } from './util';
import { forgeOpen } from './props';
import { fixShop } from './shop';
import { SLOTS, type Equip, type Slot } from './data';
import { classRules } from './classRules';

const NONE: Equip = { name: '', slot: 'weapon', lv: 1, tier: 0 };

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

/**
 * Wears bag entry `i` in its own slot. False for an invalid index, a piece that needs a higher level, or another
 * branch's own piece (SPEC M5 3.: the panel says 穿不上) or class's weapon.
 */
export function wear(i: number): boolean {
  const b = save.bag[i], q = b && W.D.equipment[b.id]; if (!q || !lvFits(q) || !ownPiece(q)) return false;
  save.worn[q.slot] = i; sfx('equip'); syncHero(); writeSave();
  return true;
}
/** Takes off a piece. The weapon slot is never empty. */
export function unwear(slot: Slot): boolean {
  if (slot === 'weapon' || save.worn[slot] < 0) return false;
  save.worn[slot] = -1; syncHero(); writeSave();
  return true;
}
/**
 * Takes bag entry `i` out of the bag (selling and breaking down, BACKLOG 70): the worn indices after it move down one,
 * so every slot keeps its piece. A worn piece never leaves: false.
 */
export function dropBag(i: number): BagEntry | null {
  if (!(i >= 0 && i < save.bag.length) || SLOTS.some((s) => save.worn[s] === i)) return null;
  const [b] = save.bag.splice(i, 1);
  for (const s of SLOTS) if (save.worn[s] > i) save.worn[s]--;
  return b;
}

type OldSave = { equip?: unknown };
const int = (v: unknown): number => (Number.isFinite(Number(v)) ? Math.floor(Number(v)) : 0);

/**
 * Repairs a loaded or old save: a bag of valid { id, lv } entries, worn slots that point at bag entries of the
 * right slot, and always a weapon. Saves from before BACKLOG 09 (`bag` of ids, `equip` weapon id, `lv`) are converted.
 */
export function fixSave(): void {
  save.cls = fixCls(save.cls); // saves from before BACKLOG 43 have no class: 剑士
  const E = W.D.equipment, n = E.length, max = W.D.enhance.max, s = save as typeof save & OldSave;
  const raw: unknown[] = Array.isArray(s.bag) ? s.bag : [];
  const bag: BagEntry[] = [];
  /** Old bag index → new one, for entries that survive (invalid ones are dropped and the rest move up). */
  const moved = new Map<number, number>();
  raw.forEach((v, i) => {
    const id = typeof v === 'number' ? v : (v && typeof v === 'object' ? (v as BagEntry).id : NaN);
    if (Number.isInteger(id) && id >= 0 && id < n) { moved.set(i, bag.length); const o = typeof v === 'object' ? (v as BagEntry) : null; bag.push({ id, lv: clamp(o ? int(o.lv) : 0, 0, max), fails: Math.max(0, o ? int(o.fails) : 0), new: o?.new === true, lock: o?.lock === true }); }
  });
  // saves from before BACKLOG 63 have three slots: armor → 上装, a trinket → the slot that piece has now
  const old = (s.worn && typeof s.worn === 'object' ? s.worn : {}) as Record<string, unknown>, worn = noWorn();
  for (const k of SLOTS) if (old[k] !== undefined) worn[k] = moved.get(int(old[k])) ?? -1;
  if (old.armor !== undefined && old.top === undefined) worn.top = moved.get(int(old.armor)) ?? -1;
  if (old.trinket !== undefined) { const i = moved.get(int(old.trinket)) ?? -1, q = bag[i] && E[bag[i].id]; if (q && worn[q.slot] < 0) worn[q.slot] = i; }
  if (s.equip !== undefined) {
    // Old save: the worn weapon id and its level
    const id = clamp(int(s.equip), 0, n - 1);
    let i = bag.findIndex((b) => b.id === id);
    if (i < 0) { bag.unshift({ id, lv: 0, fails: 0, new: false, lock: false }); i = 0; }
    bag[i].lv = clamp(int((s as { lv?: unknown }).lv), 0, max);
    Object.assign(worn, noWorn(), { weapon: i });
    delete (s as { lv?: unknown }).lv; // that `lv` was the weapon's; the hero's level comes from the first clears below (BACKLOG 61)
  }
  delete s.equip;
  // a slot points at a piece of that slot (a worn piece above the hero's level stays on: SPEC M3.5 13.)
  for (const k of SLOTS) {
    const i = int(worn[k]);
    worn[k] = i >= 0 && i < bag.length && E[bag[i].id].slot === k ? i : -1;
  }
  if (worn.weapon < 0) {
    let i = bag.findIndex((b) => E[b.id].slot === 'weapon' && ofClass(E[b.id]));
    if (i < 0) { const id = classOf(save.cls).weapon ?? E.findIndex((e) => e.slot === 'weapon'); if (id >= 0) { bag.unshift({ id, lv: 0, fails: 0, new: false, lock: false }); for (const k of SLOTS) if (worn[k] >= 0) worn[k]++; i = 0; } }
    worn.weapon = i;
  }
  save.bag = bag; save.worn = worn;
  save.cleared = clamp(int(save.cleared), 0, shownCount());
  fixForgot(); fixFlags(); fixEnding(); fixTime(); // M5.5 saves have no 终幕 fields (SPEC M6 3.)
  save.name = cleanName(save.name);
  save.branch = fixBranch(save.branch); // saves from before BACKLOG 44 have no branch: not changed class yet
  fixWell(); // M5 saves have no 百星井 record (SPEC M5.5 4.)
  fixPity(); // M4 saves have no 史诗保底 counts: 0 each (SPEC M5 4.)
  fixDiff(); // M4 saves have no difficulty: 普通, nothing cleared on 冒险 or 王者 (SPEC M5 2.)
  fixShop(); // saves from before BACKLOG 70 have no materials and nothing to buy back
  fixLevel(save); // saves from before BACKLOG 61 have no level: one from their first clears, EXP 0
  fixBar(); // fresh saves and saves from before BACKLOG 83 have no skill bar: 整理 lays out what they know
  // saves from before BACKLOG 12 have no flag: any progress counts as a started game
  save.finished = save.finished === true;
  save.beat = save.beat === true && save.finished; // M3.6 saves have none: not 已通关 (SPEC M4 2.)
  save.started = save.started === true || save.finished || save.cleared > 0 || save.gold > 0 || save.bag.length > 1;
}

export type ForgeInfo = { max: true } | { max?: false; rate: number; cost: number; fails: number };
/** Success rate: the base rate for this level plus `pity` per failure since the last success. */
export function forgeRate(lv: number, fails: number): number {
  const E = W.D.enhance;
  return Math.min(1, Math.round((E.rates[Math.min(lv, E.rates.length - 1)] + fails * E.pity) * 1e6) / 1e6);
}
/** The level the worn weapon needs (its item level; 0 without one): the enhance price goes up with it (SPEC M5 2., Q40). */
export const weaponNeed = (): number => { const b = wornEntry('weapon'); return (b && W.D.equipment[b.id]?.lv) || 0; };
/** Gold for enhancing from +lv to +lv+1: cost × (lv + 1) × (1 + lvCost × the weapon's level). */
export const goldCost = (lv: number, need = weaponNeed()): number => { const E = W.D.enhance; return Math.round(E.cost * (lv + 1) * (1 + E.lvCost * need)); };
/** The attack the worn weapon gives (物理攻击, a 法杖: 魔法攻击) with it as it is and one enhance level up (BACKLOG 235: the forge says what a success gives), rounded as the equipment panel does. */
export function forgeGain(): [number, number, 'patk' | 'matk'] {
  const cls = curEquip().cls, k = cls ? classRules(cls).atk : 'patk';
  const F = fromSave(), up = F.gear.map((g) => (W.D.equipment[g.id]?.slot === 'weapon' ? { ...g, lv: g.lv + 1 } : g));
  return [Math.round(heroStats(F)[k]), Math.round(heroStats({ ...F, gear: up })[k]), k];
}

/** Rate and cost of enhancing the worn weapon one level. */
export function forgeInfo(): ForgeInfo {
  const E = W.D.enhance, lv = weaponLv(), fails = wornEntry('weapon')?.fails ?? 0;
  if (lv >= E.max) return { max: true };
  return { rate: forgeRate(lv, fails), cost: goldCost(lv), fails };
}

// ---- paying with materials (BACKLOG 71, SPEC M3.5 12.) ----

/** The lowest material grade an enhance from +lv takes (`enhance.json` matMin); higher grades may stand in. */
export const matMin = (lv: number): number => W.D.enhance.matMin[Math.min(lv, W.D.enhance.matMin.length - 1)] ?? 0;
/**
 * Materials of grade `t` an enhance from +lv takes: ⌈gold price ÷ (matWorth × sell[t])⌉; 0 when grade `t` is below
 * matMin[lv] or the weapon is at the top. E.g. +0→+1: 铁屑 ×4, 精铁 ×3, 星铁 ×2; +4→+5: 精铁 ×13, 星铁 ×8, 星砂 ×3.
 */
export const matCost = (lv: number, t: number): number => (t < matMin(lv) ? 0 : matWorthOf(lv, t));
/** The same count by value alone, ignoring matMin (what the greyed 材料 button shows for a grade too low). */
export function matWorthOf(lv: number, t: number): number {
  const E = W.D.enhance, worth = E.matWorth * (W.D.growth.sell[t] ?? 0);
  return lv >= E.max || worth <= 0 ? 0 : Math.ceil(goldCost(lv) / worth - 1e-9);
}
/** Whether the save has the grade-`t` materials for an enhance from +lv. */
export const matEnough = (lv: number, t: number): boolean => { const n = matCost(lv, t); return n > 0 && (save.mats[t] ?? 0) >= n; };
/** The grade the 材料 button starts on: the lowest allowed grade the save has enough of, else the lowest allowed one. */
export function matDefault(lv: number): number {
  for (let t = matMin(lv); t < W.D.growth.sell.length; t++) if (matEnough(lv, t)) return t;
  return matMin(lv);
}

/**
 * One enhance attempt on the worn weapon, paid in gold, or in materials of grade `mat` when given (the same roll
 * either way, so the rate, the pity count and the outcome under one seed do not depend on how it was paid). Returns
 * the result message, or null when it is not allowed (forge not open yet, at max, not enough gold or materials, or a
 * grade below matMin).
 */
export function forgeOnce(mat?: number): string | null {
  const b = wornEntry('weapon'), f = forgeInfo(); if (!b || !forgeOpen() || f.max) return null;
  if (mat === undefined) { if (save.gold < f.cost) return null; save.gold -= f.cost; }
  else { if (!matEnough(b.lv, mat)) return null; save.mats[mat] -= matCost(b.lv, mat); }
  let m: string;
  // never breaks, never loses a level (PILLARS "not learned" 5)
  if (random() < f.rate) { b.lv++; b.fails = 0; sfx('equip'); m = fmt(TXT.forgeOk, { lv: b.lv, bonus: Math.round(W.D.growth.derive.enhance * b.lv * 100) }); syncHero(); }
  else { b.fails++; sfx('fail'); m = TXT.forgeFail; }
  writeSave();
  return m;
}
