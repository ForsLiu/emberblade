// BACKLOG 70 (SPEC M3.5 11., 验收“出售、分解、回购……”): prices and shares, buying back leaves gold, materials and the
// bag exactly as before, 回购 keeps 100, what cannot go, what the bulk buttons leave, the 史诗 confirm, the stall opening.
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, save, newSave, type BagEntry } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { bagOrder } from '../../src/logic/bag';
import { breakOne, breakYield, bulk, bulkPick, buyBack, canBuy, sellOne, sellPrice, shopOpen, ALL } from '../../src/logic/shop';

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); });

const id = (name: string): number => W.D.equipment.findIndex((e) => e.name === name);
const find = (lv: number, tier: number, slot?: string): number => W.D.equipment.findIndex((e) => e.lv === lv && e.tier === tier && (!slot || e.slot === slot));
const add = (i: number, more: Partial<BagEntry> = {}): number => { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false, ...more }); return save.bag.length - 1; };
const snap = () => JSON.parse(JSON.stringify({ gold: save.gold, mats: save.mats, bag: save.bag, worn: save.worn }));

describe('prices and shares', () => {
  it('sell = sell[grade] × (1 + ⌊档位 ÷ 5⌋): Lv1 普通 20, Lv5 高级 60, Lv10 稀有 150, Lv20 稀有 250, 流星雨 800', () => {
    expect(W.D.growth.sell).toEqual([20, 30, 50, 80, 160]);
    for (const [eq, gold] of [[find(1, 0), 20], [find(5, 1), 60], [find(10, 2), 150], [find(20, 2), 250], [id('流星雨'), 800]]) {
      expect(eq).toBeGreaterThanOrEqual(0);
      expect(sellPrice(add(eq))).toBe(gold);
    }
  });
  it('an enhanced weapon sells for the same', () => {
    expect(sellPrice(add(id('巡夜者长剑'), { lv: 7 }))).toBe(sellPrice(add(id('巡夜者长剑'))));
  });
  it('breaking gives 1 + ⌊档位 ÷ 5⌋ materials of its grade', () => {
    expect(breakYield(add(find(1, 0)))).toEqual({ mat: 0, n: 1 });
    expect(breakYield(add(find(5, 1)))).toEqual({ mat: 1, n: 2 });
    expect(breakYield(add(find(10, 2)))).toEqual({ mat: 2, n: 3 });
    expect(breakYield(add(id('流星雨')))).toEqual({ mat: 4, n: 5 });
  });
  it('chapter two (BACKLOG 105): Lv25 普通 120, Lv30 高级 210, Lv40 稀有 450; breaking a Lv40 稀有 gives 9 星铁; 等级 sort puts it first', () => {
    for (const [eq, gold] of [[find(25, 0), 120], [find(30, 1), 210], [find(40, 2), 450]]) { expect(eq).toBeGreaterThanOrEqual(0); expect(sellPrice(add(eq))).toBe(gold); }
    expect(breakYield(add(find(35, 2)))).toEqual({ mat: 2, n: 8 });
    expect(breakYield(add(find(40, 2)))).toEqual({ mat: 2, n: 9 });
    save.bag = []; add(find(20, 2)); add(find(40, 1)); add(find(35, 2)); add(id('流星雨'));
    expect(bagOrder('lv').map((i) => W.D.equipment[save.bag[i].id].lv)).toEqual([40, 35, 20, 20]);
    expect(bagOrder('tier').map((i) => W.D.equipment[save.bag[i].id].name)).toEqual(['流星雨', W.D.equipment[find(35, 2)].name, W.D.equipment[find(20, 2)].name, W.D.equipment[find(40, 1)].name]);
  });
  it('selling pays gold; breaking adds materials', () => {
    const a = add(find(5, 1)); expect(sellOne(a)).toBe(true); expect(save.gold).toBe(60);
    const b = add(find(10, 2)); expect(breakOne(b)).toBe(true); expect(save.mats).toEqual([0, 0, 3, 0, 0]);
    expect(save.bag.length).toBe(1);
  });
});

describe('回购', () => {
  it('sell then buy back: gold, materials and bag (enhance, fails, lock state) all as before', () => {
    save.gold = 33; add(find(1, 0, 'top')); const w = add(id('巡夜者长剑'), { lv: 4, fails: 2 }); add(find(5, 0, 'shoes'));
    save.worn.top = 1; const before = snap();
    expect(sellOne(w)).toBe(true);
    expect(save.gold).toBe(33 + 60);
    expect(save.buyback[0]).toMatchObject({ gold: 60, n: 0, e: { lv: 4, fails: 2 } });
    expect(buyBack(0)).toBe(w);
    expect(snap()).toEqual(before);
    expect(save.buyback).toEqual([]);
  });
  it('break then buy back: the same materials go back and the very same piece returns', () => {
    save.mats = [5, 0, 0, 0, 0]; add(find(5, 1, 'head')); const x = add(find(10, 2, 'gloves'));
    save.bag[x].new = true; save.worn.head = 1; const before = snap();
    expect(breakOne(x)).toBe(true); expect(save.mats).toEqual([5, 0, 3, 0, 0]);
    expect(buyBack(0)).toBe(x); expect(snap()).toEqual(before);
  });
  it('a bulk sale bought back from the top of the list gives back the same bag; any order gives back the same pieces', () => {
    for (let k = 0; k < 6; k++) add(find(1, 0, ['top', 'bottom', 'head', 'shoes', 'gloves', 'ring'][k]));
    save.worn.head = 3; const before = snap();
    expect(bulk(ALL, false)).toBe(5);
    expect(save.bag.length).toBe(2);
    while (save.buyback.length) expect(buyBack(0)).toBeGreaterThanOrEqual(0);
    expect(snap()).toEqual(before);
    bulk(ALL, false);
    while (save.buyback.length) expect(buyBack(save.buyback.length - 1)).toBeGreaterThanOrEqual(0);
    const ids = (b: BagEntry[]): number[] => b.map((x) => x.id).sort((a, c) => a - c);
    expect(ids(save.bag)).toEqual(ids(before.bag)); expect(save.gold).toBe(0);
    expect(W.D.equipment[save.bag[save.worn.head].id].slot).toBe('head');
  });
  it('keeps the newest 100; the 101st pushes out the oldest', () => {
    const p = find(1, 0, 'ring');
    for (let k = 0; k < 101; k++) { const i = add(p, { fails: k }); sellOne(i); }
    expect(save.buyback.length).toBe(100);
    expect(save.buyback[0].e.fails).toBe(100);
    expect(save.buyback[99].e.fails).toBe(1);
  });
  it('cannot buy back without the gold or the materials', () => {
    const a = add(find(5, 1)); sellOne(a); save.gold = 59;
    expect(canBuy(0)).toBe(false); expect(buyBack(0)).toBe(-1); expect(save.buyback.length).toBe(1);
    const b = add(find(10, 2)); breakOne(b); save.mats[2] = 2;
    expect(canBuy(0)).toBe(false); expect(buyBack(0)).toBe(-1);
    save.mats[2] = 3; expect(buyBack(0)).toBeGreaterThanOrEqual(0); expect(save.mats[2]).toBe(0);
  });
});

describe('what cannot go', () => {
  it('worn, locked and the last weapon can be neither sold nor broken', () => {
    const t = add(find(1, 0, 'top')); save.worn.top = t;
    const l = add(find(5, 1), { lock: true });
    for (const i of [0, t, l]) { expect(sellOne(i)).toBe(false); expect(breakOne(i, true)).toBe(false); }
    expect(save.bag.length).toBe(3); expect(save.gold).toBe(0); expect(save.buyback).toEqual([]);
  });
  it('the bulk buttons follow the filter and leave worn, locked, enhanced weapons and 史诗 (a bulk sale too, BACKLOG 99)', () => {
    const top = add(find(1, 0, 'top')), lock = add(find(1, 0, 'head'), { lock: true }), enh = add(find(5, 0, 'weapon'), { lv: 1 });
    const plain = add(find(5, 0, 'weapon')), epic = add(id('流星雨')), rare = add(find(10, 2, 'gloves'));
    save.worn.top = top;
    expect(bulkPick(ALL).sort()).toEqual([plain, rare].sort());
    expect(bulkPick({ tier: 2, slot: 'all' })).toEqual([rare]);
    expect(bulkPick({ tier: -1, slot: 'weapon' })).toEqual([plain]);
    expect(save.bag[epic]).toBeDefined(); expect(bulkPick({ tier: 4, slot: 'all' })).toEqual([]);
    expect(bulkPick({ tier: 0, slot: 'head' })).toEqual([]);
    expect(lock).toBeGreaterThan(0); expect(enh).toBeGreaterThan(0);
    expect(bulk({ tier: 0, slot: 'all' }, false)).toBe(1);
    expect(save.buyback.length).toBe(1);
    expect(save.buyback[0]).toMatchObject({ e: { id: find(5, 0, 'weapon'), lv: 0 }, at: plain, gold: 20 * 2 });
    expect(save.gold).toBe(40);
    expect(save.bag.length).toBe(6);
    expect(bulk(ALL, false)).toBe(1); expect(save.bag.some((b) => b.id === id('流星雨'))).toBe(true);
  });
  it('a 史诗 still sells on its own (and buys back at the same price)', () => {
    const e = add(id('流星雨')), g = sellPrice(e);
    expect(sellOne(e)).toBe(true); expect(save.gold).toBe(g);
    expect(buyBack(0)).toBeGreaterThanOrEqual(0); expect(save.gold).toBe(0);
  });
  it('breaking a 史诗 asks first; with the confirm it goes', () => {
    const e = add(id('流星雨'));
    expect(breakOne(e)).toBe('ask'); expect(save.bag.length).toBe(2); expect(save.mats[4]).toBe(0);
    expect(breakOne(e, true)).toBe(true); expect(save.mats[4]).toBe(5);
  });
});

describe('the stall and the save', () => {
  it('is closed until 蒂莉 is lit', () => {
    expect(shopOpen()).toBe(false);
    save.flags.rescued.tilly = true; expect(shopOpen()).toBe(true);
  });
  it('an old save gets no materials and an empty 回购; a bad one is repaired', () => {
    const s = save as unknown as Record<string, unknown>;
    delete s.mats; delete s.buyback; fixSave();
    expect(save.mats).toEqual([0, 0, 0, 0, 0]); expect(save.buyback).toEqual([]);
    s.mats = [1, -2, 'x', 3.7]; s.buyback = [null, { e: { id: 999 } }, { e: { id: 1, lv: 3, fails: 1, lock: true }, at: 2, gold: 0, mat: 1, n: 2 }];
    fixSave();
    expect(save.mats).toEqual([1, 0, 0, 3, 0]);
    expect(save.buyback).toEqual([{ e: { id: 1, lv: 3, fails: 1, new: false, lock: true }, at: 2, gold: 0, mat: 1, n: 2 }]);
  });
});
