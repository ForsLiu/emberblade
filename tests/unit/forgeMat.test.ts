// BACKLOG 71 (SPEC M3.5 12.): an enhance can be paid with materials. Shares = ⌈gold price ÷ (matWorth × sell[grade])⌉;
// grades below matMin[lv] cannot pay, higher ones stand in; the roll, the pity count and "never goes down" are as with gold.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { forgeOnce, forgeRate, goldCost, matCost, matDefault, matEnough, matMin, weaponLv, wornEntry } from '../../src/logic/gear';
import { overrideRandom, makeRng } from '../../src/logic/rng';
import { GameDataSchema } from '../../src/logic/schema';

const [铁屑, 精铁, 星铁, 星晶, 星砂] = [0, 1, 2, 3, 4];
const setLv = (lv: number): void => { wornEntry('weapon')!.lv = lv; };

// the M3.5 examples are prices before the weapon's level counted (SPEC M5 2. lvCost; tests/unit/difficulty.test.ts checks
// it): with lvCost 0 they hold as written, and the rule "shares cover the gold price" is checked against goldCost either way
beforeEach(() => { W.D = clone(DEFAULT_DATA); W.D.enhance.lvCost = 0; W.D.enhance.cost = 150; /* the SPEC examples' price (data tuned in BACKLOG 139) */ Object.assign(save, newSave()); save.flags.rescued.bruno = true; overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); });

describe('how many materials an enhance takes', () => {
  it('+0→+1: 150 金币, or 铁屑 ×4, 精铁 ×3, 星铁 ×2 (SPEC example)', () => {
    expect(goldCost(0)).toBe(150);
    expect([铁屑, 精铁, 星铁].map((t) => matCost(0, t))).toEqual([4, 3, 2]);
  });
  it('+4→+5: 750 金币, or 精铁 ×13, 星铁 ×8, 星砂 ×3; 铁屑 cannot pay (SPEC example)', () => {
    expect(goldCost(4)).toBe(750);
    expect([精铁, 星铁, 星砂].map((t) => matCost(4, t))).toEqual([13, 8, 3]);
    expect(matCost(4, 铁屑)).toBe(0);
    save.mats = [999, 0, 0, 0, 0]; setLv(4);
    expect(matEnough(4, 铁屑)).toBe(false);
    expect(forgeOnce(铁屑)).toBeNull();
    expect(save.mats[铁屑]).toBe(999); expect(weaponLv()).toBe(4);
  });
  it('matMin: +1..+4 普通, +5..+7 高级, +8..+10 稀有, +11/+12 神器; one per level, never going down', () => {
    expect(Array.from({ length: 12 }, (_, lv) => matMin(lv))).toEqual([0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3]);
    const bad = clone(DEFAULT_DATA); bad.enhance.matMin = [0, 1];
    expect(GameDataSchema.safeParse(bad).success).toBe(false);
    bad.enhance.matMin = [0, 0, 0, 0, 1, 1, 0, 2, 2, 2, 3, 3];
    expect(GameDataSchema.safeParse(bad).success).toBe(false);
  });
  it('every level, every allowed grade: shares × worth covers the gold price, one share fewer does not; higher grades take no more', () => {
    for (let lv = 0; lv < 12; lv++) {
      let last = Infinity;
      for (let t = matMin(lv); t < 5; t++) {
        const n = matCost(lv, t), worth = 2 * DEFAULT_DATA.growth.sell[t];
        expect(n * worth).toBeGreaterThanOrEqual(goldCost(lv));
        expect((n - 1) * worth).toBeLessThan(goldCost(lv));
        expect(n).toBeLessThanOrEqual(last); last = n;
      }
      for (let t = 0; t < matMin(lv); t++) expect(matCost(lv, t)).toBe(0);
    }
  });
  it('at +12 nothing can pay', () => {
    save.mats = [999, 999, 999, 999, 999]; setLv(12);
    for (let t = 0; t < 5; t++) expect(forgeOnce(t)).toBeNull();
  });
});

describe('paying', () => {
  it('takes the shares of that grade and no gold', () => {
    save.gold = 1000; save.mats = [10, 10, 10, 0, 0];
    expect(forgeOnce(精铁)).not.toBeNull();
    expect(save.mats).toEqual([10, 7, 10, 0, 0]); expect(save.gold).toBe(1000);
    expect(weaponLv()).toBe(1);
  });
  it('not enough: nothing happens', () => {
    save.mats = [3, 0, 0, 0, 0];
    expect(matEnough(0, 铁屑)).toBe(false);
    expect(forgeOnce(铁屑)).toBeNull();
    expect(save.mats[铁屑]).toBe(3); expect(weaponLv()).toBe(0);
  });
  it('the forge must be open', () => {
    delete save.flags.rescued.bruno; save.mats = [10, 0, 0, 0, 0];
    expect(forgeOnce(铁屑)).toBeNull(); expect(save.mats[铁屑]).toBe(10);
  });
  it('default grade: the lowest allowed one there is enough of, else the lowest allowed', () => {
    save.mats = [0, 0, 0, 0, 0];
    expect(matDefault(0)).toBe(铁屑); expect(matDefault(4)).toBe(精铁);
    save.mats = [3, 5, 0, 0, 0];
    expect(matDefault(0)).toBe(精铁);
    save.mats = [99, 0, 0, 0, 3];
    expect(matDefault(4)).toBe(星砂); // 铁屑 cannot pay +4→+5
    save.mats = [0, 0, 0, 5, 0];
    expect(matDefault(10)).toBe(星晶);
  });
});

describe('the roll does not care how it was paid', () => {
  /** Enhances from +0 a fixed number of times under `seed`, paid one way; returns the level and fails after each try. */
  function run(seed: number, payMat: boolean, tries: number): [number, number][] {
    Object.assign(save, newSave()); save.flags.rescued.bruno = true;
    save.gold = 1e9; save.mats = [1e6, 1e6, 1e6, 1e6, 1e6];
    const r = makeRng(seed); overrideRandom(r);
    const out: [number, number][] = [];
    for (let k = 0; k < tries; k++) {
      const lv = weaponLv(); forgeOnce(payMat ? matDefault(lv) : undefined);
      const b = wornEntry('weapon')!; out.push([b.lv, b.fails]);
    }
    return out;
  }
  it('same seed: success or not, and the fail count, match try by try', () => {
    for (const seed of [1, 7, 42, 2026]) expect(run(seed, true, 60)).toEqual(run(seed, false, 60));
  });
  it('the rate shown is the same pity rate for both', () => {
    save.mats = [0, 1e6, 0, 0, 0]; setLv(6); wornEntry('weapon')!.fails = 2;
    overrideRandom(() => 0.999); // fail
    expect(forgeOnce(精铁)).not.toBeNull();
    expect(wornEntry('weapon')!.fails).toBe(3);
    expect(forgeRate(6, 3)).toBeCloseTo(0.6 + 0.3, 9);
  });
  it('200 presses paid in materials: the level never goes down and stops at the top', () => {
    save.mats = [1e6, 1e6, 1e6, 1e6, 1e6];
    overrideRandom(makeRng(9));
    let prev = 0;
    for (let k = 0; k < 200; k++) {
      forgeOnce(matDefault(weaponLv()));
      expect(weaponLv()).toBeGreaterThanOrEqual(prev); prev = weaponLv();
    }
    expect(prev).toBe(12);
    expect(save.mats[星砂]).toBe(1e6); // the default never reaches past what is needed
  });
});
