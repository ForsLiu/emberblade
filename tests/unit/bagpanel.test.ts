// BACKLOG 66: the bag in the equipment panel — 能穿, the three sorts, the filters, locks and 新 in the save.
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA, SLOTS } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { fixSave, wear } from '../../src/logic/gear';
import { setLevel } from '../../src/logic/level';
import { bagOrder, canWear, compareWear, passes, seeBag, setLock } from '../../src/logic/bag';
import { heroStats } from '../../src/logic/heroStats';

const E = DEFAULT_DATA.equipment;
const id = (name: string): number => { const i = E.findIndex((e) => e.name === name); if (i < 0) throw new Error(name); return i; };
const own = (name: string): number => save.bag.push({ id: id(name), lv: 0, fails: 0, new: true, lock: false }) - 1;

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); setLevel(12); });

describe('能穿 (BACKLOG 66)', () => {
  it('needs the level, not worn, and no higher 档位 already in that slot', () => {
    const g1 = own('粗布手套'), g15 = own('工头的油手套'), w5 = own('巡夜者长剑');
    expect(canWear(g1)).toBe(true);
    expect(canWear(g15)).toBe(false); // Lv15 > Lv12
    expect(canWear(0)).toBe(false); // worn
    expect(canWear(w5)).toBe(true); // Lv5 over the worn Lv1 sword
    wear(w5);
    expect(canWear(0)).toBe(false); // the Lv1 sword is below the worn Lv5 one
    const w5b = own('巡夜者长剑');
    expect(canWear(w5b)).toBe(true); // the same 档位 counts
    wear(g1);
    expect(canWear(g15, 15)).toBe(true);
  });
});

describe('sorting and filtering', () => {
  it('部位 follows the nine slots, 品级 and 等级 put higher first; ties keep bag order', () => {
    for (const n of ['星屑戒指', '粗布手套', '旧皮靴', '巡夜者斗篷', '晨曦卫士胸甲', '流星雨', '工头的油手套', '巡夜者长剑']) own(n);
    const q = (i: number) => E[save.bag[i].id];
    const bySlot = bagOrder('slot').map(q);
    expect(bySlot.map((x) => SLOTS.indexOf(x.slot))).toEqual([...bySlot.map((x) => SLOTS.indexOf(x.slot))].sort((a, b) => a - b));
    expect(bySlot.slice(0, 3).map((x) => x.name)).toEqual(['流星雨', '巡夜者长剑', '守灯人的旧剑']);
    const byTier = bagOrder('tier').map(q);
    for (let i = 1; i < byTier.length; i++) {
      expect(byTier[i].tier).toBeLessThanOrEqual(byTier[i - 1].tier);
      if (byTier[i].tier === byTier[i - 1].tier) expect(byTier[i].lv).toBeLessThanOrEqual(byTier[i - 1].lv);
    }
    const byLv = bagOrder('lv').map(q);
    for (let i = 1; i < byLv.length; i++) expect(byLv[i].lv).toBeLessThanOrEqual(byLv[i - 1].lv);
    expect(byLv[0].name).toBe('流星雨');
    // two copies of one piece stay in bag order
    const a = own('旧毡帽'), b = own('旧毡帽'), o = bagOrder('tier');
    expect(o.indexOf(a)).toBeLessThan(o.indexOf(b));
  });

  it('全部, 能穿 and one slot', () => {
    const g1 = own('粗布手套'), g15 = own('工头的油手套'), r = own('星屑戒指');
    expect(bagOrder('slot', 'all')).toHaveLength(save.bag.length);
    expect(bagOrder('slot', 'fits').sort()).toEqual([g1, r].sort());
    expect(bagOrder('slot', 'gloves')).toEqual([g15, g1]); // 高级 before 普通
    expect(bagOrder('slot', 'ring')).toEqual([r]);
    expect(passes(0, 'weapon')).toBe(true);
    expect(passes(0, 'fits')).toBe(false);
  });
});

describe('locks and 新 in the save', () => {
  it('a lock stays through saving and loading; old saves get new and lock false', () => {
    const r = own('星屑戒指');
    expect(setLock(r, true)).toBe(true);
    const copy = JSON.parse(JSON.stringify(save));
    Object.assign(save, copy); fixSave();
    expect(save.bag[r].lock).toBe(true);
    expect(save.bag[0].lock).toBe(false);
    setLock(r, false); expect(save.bag[r].lock).toBe(false);
    // a save from before BACKLOG 66: no new, no lock
    Object.assign(save, newSave(), { bag: [{ id: 0, lv: 0, fails: 0 }, { id: id('粗布手套'), lv: 0, fails: 0 }] }); fixSave();
    expect(save.bag.map((b) => [b.new, b.lock])).toEqual([[false, false], [false, false]]);
  });

  it('opening the panel marks everything seen and reports what was new', () => {
    const a = own('粗布手套'), b = own('旧皮靴');
    expect([...seeBag()].sort()).toEqual([a, b]);
    expect(save.bag.every((x) => x.new === false)).toBe(true);
    expect(seeBag().size).toBe(0);
  });
});

describe('comparison', () => {
  it('is heroStats with the piece in its slot minus heroStats now', () => {
    const w = own('巡夜者长剑'), before = heroStats(), d = compareWear(w);
    wear(w);
    const after = heroStats();
    for (const k of Object.keys(after) as (keyof typeof after)[]) expect(d[k] ?? 0).toBeCloseTo(after[k] - before[k], 9);
    expect(d.patk).toBeGreaterThan(0);
    // going back to the old sword: attack goes down
    expect(compareWear(0).patk).toBeLessThan(0);
  });
});
