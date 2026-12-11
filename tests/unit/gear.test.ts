// BACKLOG 09: three slots, stats from gear, the enhance level stays with the weapon, and save repair.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { resetRun } from '../../src/logic/flow';
import { curEquip, fixSave, forgeOnce, heroAtk, heroCrit, heroMaxHp, unwear, wear, weaponLv, wornEquip } from '../../src/logic/gear';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { overrideRandom } from '../../src/logic/rng';

const id = (name: string): number => DEFAULT_DATA.equipment.findIndex((e) => e.name === name);
/** Adds a piece to the bag and returns its bag index. */
const own = (name: string, lv = 0): number => save.bag.push({ id: id(name), lv, fails: 0 }) - 1;

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); });

describe('the ten pieces', () => {
  it('match docs/CLASS.md: four weapons, three armors, three trinkets, each with its own stat', () => {
    const by = (slot: string) => DEFAULT_DATA.equipment.filter((e) => e.slot === slot).map((e) => e.name);
    expect(by('weapon')).toEqual(['守灯人的旧剑', '巡夜者长剑', '星铁大剑', '流星雨']);
    expect(by('armor')).toEqual(['补丁皮甲', '巡夜者斗篷', '晨曦卫士胸甲']);
    expect(by('trinket')).toEqual(['玛格的灯笼坠', '矿工的幸运币', '星屑戒指']);
    for (const e of DEFAULT_DATA.equipment) {
      const stat = { weapon: e.atk, armor: e.hp, trinket: e.crit }[e.slot];
      expect(stat, e.name).toBeGreaterThan(0);
    }
  });
});

describe('stats from gear', () => {
  it('starts with only 守灯人的旧剑: attack 60 × 1.05, base HP and crit', () => {
    expect(curEquip().name).toBe('守灯人的旧剑');
    expect(wornEquip('armor')).toBeNull();
    expect(heroAtk()).toBeCloseTo(63, 9);
    expect(heroMaxHp()).toBe(1500);
    expect(heroCrit()).toBeCloseTo(0.12, 9);
  });

  it('weapon adds attack %, armor adds HP, trinket adds crit chance', () => {
    wear(own('巡夜者长剑')); wear(own('巡夜者斗篷')); wear(own('星屑戒指'));
    expect(heroAtk()).toBeCloseTo(60 * 1.12, 9);
    expect(heroMaxHp()).toBe(1500 + 280);
    expect(heroCrit()).toBeCloseTo(0.22, 9);
  });

  it('a new run uses the worn armor for max HP', () => {
    wear(own('晨曦卫士胸甲')); resetRun();
    expect(W.hero!.maxHp).toBe(1980);
    expect(W.hero!.hp).toBe(1980);
  });

  it('crit chance from the trinket is used when hitting', () => {
    resetRun();
    const m = makeMon('slime', W.hero!.x + 20, W.hero!.y); m.state = 'idle'; m.inv = 0; W.ents.push(m);
    overrideRandom(() => 0.125); // above base crit 0.12, below 0.12 + 0.03
    hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x);
    expect(W.nums.at(-1)!.kind).toBe('dmg');
    wear(own('玛格的灯笼坠')); m.inv = 0;
    hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x);
    expect(W.nums.at(-1)!.kind).toBe('crit');
  });

  it('armor and trinket can be taken off; the weapon cannot', () => {
    wear(own('补丁皮甲'));
    expect(unwear('weapon')).toBe(false);
    expect(unwear('armor')).toBe(true);
    expect(save.worn.armor).toBe(-1);
    expect(heroMaxHp()).toBe(1500);
    expect(unwear('armor')).toBe(false);
  });

  it('wearing a piece only replaces its own slot', () => {
    const a = own('补丁皮甲'), w = own('星铁大剑');
    wear(a); wear(w);
    expect(save.worn).toEqual({ weapon: w, armor: a, trinket: -1 });
    expect(wear(99)).toBe(false);
  });
});

describe('the enhance level stays with the weapon', () => {
  // the forge is open once 布鲁诺 is lit (BACKLOG 26)
  beforeEach(() => { save.flags.rescued.bruno = true; });
  it('switching weapons switches the level; switching back keeps it', () => {
    save.gold = 10000;
    forgeOnce(); forgeOnce();
    expect(weaponLv()).toBe(2);
    const big = own('星铁大剑'); wear(big);
    expect(weaponLv()).toBe(0);
    expect(heroAtk()).toBeCloseTo(60 * 1.22, 9);
    forgeOnce();
    expect(save.bag[big].lv).toBe(1);
    wear(0);
    expect(weaponLv()).toBe(2);
    expect(heroAtk()).toBeCloseTo(60 * 1.05 * 1.14, 9);
  });

  it('two copies of the same weapon keep separate levels', () => {
    const a = own('巡夜者长剑', 4), b = own('巡夜者长剑');
    wear(b); expect(weaponLv()).toBe(0);
    wear(a); expect(weaponLv()).toBe(4);
  });
});

describe('fixSave', () => {
  const load = (s: object): void => { Object.assign(save, s); fixSave(); };

  it('converts a save from before 09 (bag of ids, equip, lv)', () => {
    Object.assign(save, { worn: undefined });
    load({ equip: 2, lv: 3, bag: [0, 2, 1] });
    expect(save.bag).toEqual([{ id: 0, lv: 0, fails: 0 }, { id: 2, lv: 3, fails: 0 }, { id: 1, lv: 0, fails: 0 }]);
    expect(save.worn).toEqual({ weapon: 1, armor: -1, trinket: -1 });
    expect('equip' in save).toBe(false);
    expect([save.lv, save.exp]).toEqual([1, 0]); // that `lv` was the weapon's, not the hero's level (BACKLOG 61): no first clear, Lv 1
  });

  it('old save without a bag gets one with the worn weapon', () => {
    load({ equip: 2, lv: 1, bag: undefined });
    expect(save.bag).toEqual([{ id: 2, lv: 1, fails: 0 }]);
    expect(save.worn.weapon).toBe(0);
  });

  it('drops invalid entries, clamps levels and fixes slots pointing at the wrong piece', () => {
    load({ bag: [{ id: 1, lv: 99 }, 'x', { id: -1, lv: 0 }, { id: 42 }, { id: 4, lv: -3 }], worn: { weapon: 4, armor: 0, trinket: 7 } });
    expect(save.bag).toEqual([{ id: 1, lv: 12, fails: 0 }, { id: 4, lv: 0, fails: 0 }]);
    // old index 4 (armor) moved to 1, so the weapon falls back to the first weapon in the bag; armor index 0 is a weapon
    expect(save.worn).toEqual({ weapon: 0, armor: -1, trinket: -1 });
  });

  it('worn indices follow their pieces when invalid entries before them are dropped', () => {
    load({ bag: ['x', { id: 2, lv: 1 }, { id: 99 }, { id: 5, lv: 0 }], worn: { weapon: 1, armor: 3, trinket: -1 } });
    expect(save.bag).toEqual([{ id: 2, lv: 1, fails: 0 }, { id: 5, lv: 0, fails: 0 }]);
    expect(save.worn).toEqual({ weapon: 0, armor: 1, trinket: -1 });
  });

  it('a bag from before 20 gets fails = 0; a stored count is kept, junk becomes 0', () => {
    load({ bag: [{ id: 0, lv: 2 }, { id: 3, lv: 5, fails: 3 }, { id: 4, lv: 0, fails: -2 }, { id: 5, lv: 0, fails: 'x' }], worn: { weapon: 1, armor: -1, trinket: -1 } });
    expect(save.bag.map((b) => b.fails)).toEqual([0, 3, 0, 0]);
  });

  it('a bag without any weapon gets the first weapon, worn', () => {
    load({ bag: [{ id: 4, lv: 0 }], worn: { weapon: 0, armor: 0, trinket: -1 } });
    expect(save.bag).toEqual([{ id: 0, lv: 0, fails: 0 }, { id: 4, lv: 0, fails: 0 }]);
    expect(save.worn).toEqual({ weapon: 0, armor: 1, trinket: -1 });
  });
});
