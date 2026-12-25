// The bag in the equipment panel (BACKLOG 66, SPEC M3.5 10.): sorting, filtering, the 新 and 能穿 marks, locks, and
// how a piece compares with the one worn in its slot. Pure save logic; the panel is ui/equip.ts.
import { W, save, writeSave, type BagEntry } from './state';
import { heroStats, fromSave, gearLv, lvFits, type Stats } from './heroStats';
import { ownPiece } from './sets';
import { SLOTS, STAT_KEYS, type Slot, type StatKey } from './data';

export const SORTS = ['slot', 'tier', 'lv'] as const;
export type BagSort = (typeof SORTS)[number];
/** 全部, 能穿, or one of the nine slots. */
export type BagFilter = 'all' | 'fits' | Slot;
export const FILTERS: readonly BagFilter[] = ['all', 'fits', ...SLOTS];

/** Whether bag entry `i` is worn in its slot. */
export const isWorn = (i: number): boolean => SLOTS.some((s) => save.worn[s] === i);

/**
 * 能穿: the hero's level is high enough, it is not worn, and its slot does not already hold a piece of a higher 档位
 * (the level a piece counts as: a 神器 or 史诗 grows from Lv40, BACKLOG 169).
 */
export const canWear = (i: number, lv?: number): boolean => !isWorn(i) && fitsNow(save.bag[i], lv);
/** The same of a piece that is not worn, wherever it lies (公会仓库, BACKLOG 226). */
export function fitsNow(b: BagEntry | undefined, lv?: number): boolean {
  const q = b && W.D.equipment[b.id]; if (!q || !lvFits(q, lv) || !ownPiece(q)) return false; // another branch's own: 穿不上 (SPEC M5 3.)
  const w = save.bag[save.worn[q.slot]], wq = w && W.D.equipment[w.id];
  return !wq || wq.slot !== q.slot || gearLv(wq, lv) <= gearLv(q, lv);
}

/** Whether entry `i` of `list` (the bag, or 公会仓库) passes `f`. */
export function passes(i: number, f: BagFilter, list: readonly BagEntry[] = save.bag): boolean {
  const b = list[i], q = b && W.D.equipment[b.id]; if (!q) return false;
  return f === 'all' ? true : f === 'fits' ? (list === save.bag ? canWear(i) : fitsNow(b)) : q.slot === f;
}

/**
 * Indices of the bag (or of `list`) in display order. 部位: the nine slots in panel order, then grade, then level; 品级: grade, then level, then
 * slot; 等级: level, then grade, then slot. Higher grade and level first; ties keep bag order.
 */
export function bagOrder(sort: BagSort, filter: BagFilter = 'all', list: readonly BagEntry[] = save.bag): number[] {
  const E = W.D.equipment, slotIx = (s: Slot): number => SLOTS.indexOf(s);
  const key = (i: number): number[] => {
    const q = E[list[i].id];
    return sort === 'slot' ? [slotIx(q.slot), -q.tier, -q.lv] : sort === 'tier' ? [-q.tier, -q.lv, slotIx(q.slot)] : [-q.lv, -q.tier, slotIx(q.slot)];
  };
  const ix = list.map((_, i) => i).filter((i) => passes(i, filter, list));
  return ix.sort((a, b) => { const ka = key(a), kb = key(b); for (let j = 0; j < ka.length; j++) if (ka[j] !== kb[j]) return ka[j] - kb[j]; return a - b; });
}

/** Locks or unlocks bag entry `i` (a locked piece cannot be sold or broken down, BACKLOG 70). */
export function setLock(i: number, on: boolean): boolean {
  const b = save.bag[i]; if (!b) return false;
  b.lock = on; writeSave();
  return true;
}

/** Opening the equipment panel: every piece counts as seen. Returns the bag indices that were 新 (marked this time). */
export function seeBag(): Set<number> {
  const out = new Set<number>();
  save.bag.forEach((b, i) => { if (b.new) { out.add(i); b.new = false; } });
  if (out.size) writeSave();
  return out;
}

/**
 * What wearing bag entry `i` would change: every stat that moves, as (after − before) from heroStats() with this piece in
 * its slot instead of the worn one (the weapon's enhance level included).
 */
export function compareWear(i: number): Partial<Stats> {
  const b = save.bag[i], q = b && W.D.equipment[b.id]; if (!q) return {};
  const from = fromSave(), now = heroStats(from);
  const gear = from.gear.filter((g) => W.D.equipment[g.id]?.slot !== q.slot).concat([{ id: b.id, lv: b.lv }]);
  const then = heroStats({ ...from, gear }), out: Partial<Stats> = {};
  for (const k of STAT_KEYS) { const d = then[k] - now[k]; if (Math.abs(d) > 1e-9) out[k as StatKey] = d; }
  return out;
}
