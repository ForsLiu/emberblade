// BACKLOG 09, 63: nine slots, stats from gear, the enhance level stays with the weapon, and save repair.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA, SLOTS } from '../../src/logic/data';
import { W, save, newSave, noWorn } from '../../src/logic/state';
import { resetRun } from '../../src/logic/flow';
import { curEquip, dropBag, fixSave, forgeOnce, unwear, wear, weaponLv, wornEquip } from '../../src/logic/gear';
import { heroStats } from '../../src/logic/heroStats';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { overrideRandom } from '../../src/logic/rng';

const id = (name: string): number => DEFAULT_DATA.equipment.findIndex((e) => e.name === name);
/** Adds a piece to the bag and returns its bag index. */
const own = (name: string, lv = 0): number => save.bag.push({ id: id(name), lv, fails: 0 }) - 1;

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); });

describe('stats from gear (BACKLOG 63)', () => {
  it('starts with only 守灯人的旧剑: physical attack 11, max HP 294, crit 3.6%', () => {
    expect(curEquip().name).toBe('守灯人的旧剑');
    expect(wornEquip('top')).toBeNull();
    expect(heroStats().patk).toBeCloseTo(11, 9); // 10 + 1.2, rounded (BACKLOG 78)
    expect(heroStats().hp).toBe(294); // 280 + 0.6 × 23 = 293.8
    expect(heroStats().crit).toBeCloseTo(0.036, 9);
  });

  it('a new run uses the worn gear for max HP and MP', () => {
    wear(own('补丁皮甲')); wear(own('旧毡帽')); resetRun();
    expect(W.hero!.maxHp).toBe(304); // 280 + 0.6 × (23 + 旧毡帽 strength 3) + 补丁皮甲 HP 8 = 303.6
    expect(W.hero!.hp).toBe(W.hero!.maxHp);
    expect(W.hero!.maxMp).toBe(heroStats().mp);
  });

  it('wearing or taking off a piece in a run moves max HP at once', () => {
    resetRun(); const h = W.hero!;
    wear(own('补丁皮甲')); expect(h.maxHp).toBe(302); // 293.8 + 8
    unwear('top'); expect(h.maxHp).toBe(294); expect(h.hp).toBeLessThanOrEqual(294);
  });

  it('crit chance from gear is used when hitting', () => {
    resetRun();
    const m = makeMon('slime', W.hero!.x + 20, W.hero!.y); m.state = 'idle'; m.inv = 0; W.ents.push(m);
    overrideRandom(() => 0.04); // above Lv1 crit 0.036, below 0.036 + 麻绳手环 0.011
    hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x);
    expect(W.nums.at(-1)!.kind).toBe('dmg');
    wear(own('麻绳手环')); m.inv = 0;
    hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x);
    expect(W.nums.at(-1)!.kind).toBe('crit');
  });

  it('any piece but the weapon can be taken off', () => {
    wear(own('补丁皮甲'));
    expect(unwear('weapon')).toBe(false);
    expect(unwear('top')).toBe(true);
    expect(save.worn.top).toBe(-1);
    expect(heroStats().hp).toBe(294);
    expect(unwear('top')).toBe(false);
  });

  it('wearing a piece only replaces its own slot', () => {
    save.lv = 10;
    const a = own('补丁皮甲'), w = own('星铁大剑'), r = own('星屑戒指');
    wear(a); wear(w); wear(r);
    expect(save.worn).toEqual({ ...noWorn(), weapon: w, top: a, ring: r });
    expect(wear(99)).toBe(false);
  });

  it('a piece above the hero\'s level cannot be put on (Lv4 and a Lv5 piece)', () => {
    save.lv = 4; const i = own('巡夜者长剑');
    expect(wear(i)).toBe(false); expect(save.worn.weapon).toBe(0);
    save.lv = 5; expect(wear(i)).toBe(true); expect(save.worn.weapon).toBe(i);
  });
});

describe('dropBag: worn slots follow their pieces (BACKLOG 63, for selling and breaking down in 70)', () => {
  it('taking out a piece before a worn one moves the worn index down; the worn pieces stay the same', () => {
    const a = own('补丁皮裤'), b = own('补丁皮甲'), c = own('铜指环');
    wear(b); wear(c);
    const before = SLOTS.map((s) => save.bag[save.worn[s]]?.id ?? -1);
    expect(dropBag(a)).toEqual({ id: id('补丁皮裤'), lv: 0, fails: 0 });
    expect(SLOTS.map((s) => save.bag[save.worn[s]]?.id ?? -1)).toEqual(before);
    expect(save.worn.top).toBe(b - 1); expect(save.worn.ring).toBe(c - 1); expect(save.worn.weapon).toBe(0);
  });
  it('a worn piece never leaves', () => {
    const b = own('补丁皮甲'); wear(b);
    expect(dropBag(b)).toBeNull(); expect(dropBag(0)).toBeNull(); expect(dropBag(42)).toBeNull();
    expect(save.bag.length).toBe(2);
  });
});

describe('the enhance level stays with the weapon', () => {
  // the forge is open once 布鲁诺 is lit (BACKLOG 26)
  beforeEach(() => { save.flags.rescued.bruno = true; });
  it('switching weapons switches the level; switching back keeps it', () => {
    save.gold = 10000; save.lv = 10;
    forgeOnce(); forgeOnce();
    expect(weaponLv()).toBe(2);
    const big = own('星铁大剑'); wear(big);
    expect(weaponLv()).toBe(0);
    expect(heroStats().patk).toBeCloseTo(Math.round(22 * 1.3), 9); // 星铁大剑: (10 + 1.2 × 10) × 稀有 1.3
    forgeOnce();
    expect(save.bag[big].lv).toBe(1);
    wear(0);
    expect(weaponLv()).toBe(2);
    expect(heroStats().patk).toBeCloseTo(11 * 1.14, 9);
  });

  it('two copies of the same weapon keep separate levels', () => {
    save.lv = 5; const a = own('巡夜者长剑', 4), b = own('巡夜者长剑');
    wear(b); expect(weaponLv()).toBe(0);
    wear(a); expect(weaponLv()).toBe(4);
  });
});

describe('fixSave', () => {
  const load = (s: object): void => { Object.assign(save, s); fixSave(); };

  it('converts a save from before 09 (bag of ids, equip, lv)', () => {
    Object.assign(save, { worn: undefined });
    load({ equip: 2, lv: 3, bag: [0, 2, 1] });
    expect(save.bag).toEqual([{ id: 0, lv: 0, fails: 0, new: false, lock: false }, { id: 2, lv: 3, fails: 0, new: false, lock: false }, { id: 1, lv: 0, fails: 0, new: false, lock: false }]);
    expect(save.worn).toEqual({ ...noWorn(), weapon: 1 });
    expect('equip' in save).toBe(false);
    expect([save.lv, save.exp]).toEqual([1, 0]); // that `lv` was the weapon's, not the hero's level (BACKLOG 61): no first clear, Lv 1
  });

  it('old save without a bag gets one with the worn weapon', () => {
    load({ equip: 2, lv: 1, bag: undefined });
    expect(save.bag).toEqual([{ id: 2, lv: 1, fails: 0, new: false, lock: false }]);
    expect(save.worn.weapon).toBe(0);
  });

  it('drops invalid entries, clamps levels and fixes slots pointing at the wrong piece', () => {
    load({ bag: [{ id: 1, lv: 99 }, 'x', { id: -1, lv: 0 }, { id: 420 }, { id: 4, lv: -3 }], worn: { weapon: 4, armor: 0, trinket: 7 } });
    expect(save.bag).toEqual([{ id: 1, lv: 12, fails: 0, new: false, lock: false }, { id: 4, lv: 0, fails: 0, new: false, lock: false }]);
    // old index 4 (armor) moved to 1, so the weapon falls back to the first weapon in the bag; armor index 0 is a weapon
    expect(save.worn).toEqual({ ...noWorn(), weapon: 0 });
  });

  it('worn indices follow their pieces when invalid entries before them are dropped', () => {
    load({ bag: ['x', { id: 2, lv: 1 }, { id: 990 }, { id: 5, lv: 0 }], worn: { weapon: 1, armor: 3, trinket: -1 } });
    expect(save.bag).toEqual([{ id: 2, lv: 1, fails: 0, new: false, lock: false }, { id: 5, lv: 0, fails: 0, new: false, lock: false }]);
    expect(save.worn).toEqual({ ...noWorn(), weapon: 0, top: 1 });
  });

  it('a bag from before 20 gets fails = 0; a stored count is kept, junk becomes 0', () => {
    load({ bag: [{ id: 0, lv: 2 }, { id: 3, lv: 5, fails: 3 }, { id: 4, lv: 0, fails: -2 }, { id: 5, lv: 0, fails: 'x' }], worn: { weapon: 1, armor: -1, trinket: -1 } });
    expect(save.bag.map((b) => b.fails)).toEqual([0, 3, 0, 0]);
  });

  it('a bag without any weapon gets the first weapon, worn', () => {
    load({ bag: [{ id: 4, lv: 0 }], worn: { weapon: 0, armor: 0, trinket: -1 } });
    expect(save.bag).toEqual([{ id: 0, lv: 0, fails: 0, new: false, lock: false }, { id: 4, lv: 0, fails: 0, new: false, lock: false }]);
    expect(save.worn).toEqual({ ...noWorn(), weapon: 0, top: 1 });
  });
});
