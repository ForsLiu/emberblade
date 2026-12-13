// BACKLOG 69 (SPEC M3.5 6., docs/GROWTH.md 闪避和信仰): a monster hit on the hero lands with
// 0.9 + 0.005 × (monster hit − hero evade), kept within 0.6 and 1, on the seeded random numbers. A miss takes no HP,
// gives no stagger or knockback, pops "闪避" over the hero and counts in stats().dodged; it is not a status (statusOf
// stays null, no outline). 信仰 makes every ailment the hero puts on last +0.1 % per point and slow, damage over time,
// poison and break hit +0.05 % per point harder; the boss and elite multipliers still go on after.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { heroStats } from '../../src/logic/heroStats';
import { runStats } from '../../src/logic/stats';
import { hitChance } from '../../src/logic/damage';
import { afflict, clockK, defLeft, fxLeft, has, vulnOf } from '../../src/logic/afflict';
import { TXT } from '../../src/logic/text';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

beforeEach(() => {
  fixSeed(69);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  resetRun(); game.wave = 99;
  W.hero!.x = 100; W.hero!.y = 222;
});
afterEach(() => { fixSeed(null); overrideRandom(null); });

function mon(kind: MonKind, x = 130): Mon {
  const m = makeMon(kind, x, 222, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, 'idle'); m.cd = 99; W.ents.push(m); if (kind === 'boss') game.boss = m; return m;
}
/** The hero's 信仰 set to `fai` through the class data (Lv1: base only). */
function setFai(fai: number): void { const c = W.D.growth.cls[save.cls]!; c.base.fai = fai; c.perLv.fai = 0; }
const HIT = { mult: 1, stun: 0.3, knock: 40 };

describe('the hit chance (growth.json dodge)', () => {
  it('0.9 + 0.005 × (hit − evade), kept within 0.6 and 1', () => {
    expect(hitChance(10, 10)).toBeCloseTo(0.9, 9);
    expect(hitChance(15, 5)).toBeCloseTo(0.95, 9);
    expect(hitChance(5, 25)).toBeCloseTo(0.8, 9);
    expect(hitChance(30, 10)).toBe(1); expect(hitChance(500, 0)).toBe(1);
    expect(hitChance(0, 60)).toBeCloseTo(0.6, 9); expect(hitChance(0, 5000)).toBe(0.6);
  });

  it('a Lv1 hero against a Lv1 monster: about 92 % (SPEC M3.5 6.)', () => {
    const m = mon('slime');
    expect(m.hit).toBe(7);
    expect(hitChance(m.hit, heroStats().evade)).toBeGreaterThan(0.9);
    expect(hitChance(m.hit, heroStats().evade)).toBeLessThan(0.94);
  });

  it('1000 hits on a fixed seed: the share dodged is within 3 points of the formula', () => {
    for (const evade of [0, 20, 40, 80]) {
      fixSeed(1000 + evade); resetRun(); W.D.growth.derive.evade.agi = 0; W.hero!.x = 100;
      W.hero!.hp = W.hero!.maxHp = 1e9;
      // the class data has no evade of its own: gear-free evade = agi × derive.evade.agi = 0; add it through the derive
      W.D.growth.derive.evade.agi = evade / heroStats().agi;
      const m = mon('slime'); m.hit = 10;
      const want = 1 - hitChance(10, heroStats().evade);
      const d0 = runStats().dodged;
      for (let i = 0; i < 1000; i++) { W.hero!.state = 'idle'; W.hero!.inv = 0; W.hero!.z = 0; hitTarget(m, W.hero!, HIT, m.x); }
      const got = (runStats().dodged - d0) / 1000;
      expect(Math.abs(got - want), `evade ${evade}: dodged ${got}, formula ${want}`).toBeLessThan(0.03);
    }
  });
});

describe('a dodged hit', () => {
  it('takes no HP, no stagger, no knockback; statusOf stays null; "闪避" pops over the hero; stats().dodged + 1', () => {
    const h = W.hero!, m = mon('skeleton');
    overrideRandom(() => 0.999); // above any hit chance below 1
    W.D.growth.dodge.max = 0.95;
    const hp = h.hp, x = h.x, d0 = runStats().dodged;
    expect(hitTarget(m, h, HIT, m.x)).toBe(false);
    expect(h.hp).toBe(hp); expect(h.state).toBe('idle'); expect(h.stun).toBe(0); expect(h.vx).toBe(0); expect(h.x).toBe(x);
    expect(statusOf(h)).toBe(null);
    expect(runStats().dodged).toBe(d0 + 1);
    expect(runStats().dmgTaken).toBe(0);
    const n = W.nums.filter((k) => k.kind === 'dodge');
    expect(n.map((k) => k.v)).toEqual([TXT.dodge]); expect(TXT.dodge).toBe('闪避');
    // the same roll under the chance lands as before
    overrideRandom(() => 0.01);
    expect(hitTarget(m, h, HIT, m.x)).toBe(true);
    expect(h.hp).toBeLessThan(hp); expect(h.state).toBe('hurt'); expect(statusOf(h)).toBe(null);
    expect(runStats().dodged).toBe(d0 + 1);
  });

  it('a hit chance of 1 never misses; the hero\'s own hits always land', () => {
    overrideRandom(() => 0.999999);
    W.D.growth.dodge.base = 1;
    const h = W.hero!, m = mon('skeleton'); const hp = h.hp;
    expect(hitTarget(m, h, HIT, m.x)).toBe(true); expect(h.hp).toBeLessThan(hp);
    // the hero against a monster with huge evade (monsters have none in chapter 1, but even so)
    const e = mon('slime', 120); e.hp = e.maxHp = 1e6; h.cast++;
    expect(hitTarget(h, e, HIT, h.x)).toBe(true); expect(e.hp).toBeLessThan(1e6);
    expect(runStats().dodged).toBe(0);
    // a bare attacker carrying its own hit (the e2e tests' sure kill) uses it instead of its level's
    W.D.growth.dodge.base = 0.9; W.D.growth.dodge.min = 0.6;
    const hp2 = h.hp; h.state = 'idle';
    expect(hitTarget({ team: 1, atk: 50, hit: 1e6 }, h, HIT, h.x - 10)).toBe(true); expect(h.hp).toBeLessThan(hp2);
  });
});

describe('信仰 on the ailments the hero puts on', () => {
  for (const fai of [0, 200]) it(`信仰 ${fai}: time × (1 + 0.001 × 信仰), strength × (1 + 0.0005 × 信仰)`, () => {
    setFai(fai);
    expect(heroStats().fai).toBe(fai);
    const T = 1 + 0.001 * fai, P = 1 + 0.0005 * fai, S = W.D.status;
    const slime = mon('slime', 400), boss = mon('boss', 700);
    afflict(slime, 'slow', 'Q'); afflict(boss, 'slow', 'Q');
    expect(fxLeft(slime).slow).toBeCloseTo(S.slow.life * T, 2);
    expect(clockK(slime)).toBeCloseTo(1 - S.slow.amt * P, 9);
    expect(clockK(boss)).toBeCloseTo(1 - S.slow.amt * P * (S.slow.boss ?? 1), 9); // a boss: half as much, as before
    const s2 = mon('slime', 420);
    afflict(s2, 'freeze', 'Q'); expect(fxLeft(s2).freeze).toBeCloseTo(S.freeze.time * T, 2);
    const s3 = mon('slime', 440);
    afflict(s3, 'bleed', 'Q'); expect(fxLeft(s3).bleed).toBeCloseTo(S.bleed.time * T, 2);
    afflict(s3, 'poison', 'Q'); afflict(s3, 'break', 'Q');
    expect(fxLeft(s3).break).toBeCloseTo(S.break.time * T, 2);
    expect(vulnOf(s3)).toBeCloseTo((S.poison.vuln ?? 0) * P, 9);
    expect(defLeft(s3)).toBeCloseTo(Math.max(0, 1 - S.break.def * P), 9); // break cuts the defense more with faith (BACKLOG 86)
    // the boss still cannot be frozen or bound, however much faith
    expect(afflict(boss, 'freeze', 'Q')).toBe(false); expect(afflict(boss, 'bind', 'Q')).toBe(false);
    expect(has(boss, 'freeze')).toBe(false);
    // an elite: half the freeze time, after faith
    const g = mon('golem', 460); afflict(g, 'freeze', 'Q');
    expect(fxLeft(g).freeze).toBeCloseTo(S.freeze.time * T * (S.freeze.elite ?? 1), 2);
  });

  it('fixed as it goes on: changing 信仰 later does not change an ailment already on', () => {
    setFai(200);
    const m = mon('slime', 400); afflict(m, 'slow', 'Q'); afflict(m, 'break', 'Q');
    const k = clockK(m), d = defLeft(m);
    setFai(0);
    expect(clockK(m)).toBe(k); expect(defLeft(m)).toBe(d);
  });

  it('slow never runs a monster\'s clock below slow.minClock, however much faith', () => {
    setFai(100000);
    const m = mon('slime', 400); afflict(m, 'slow', 'Q');
    expect(clockK(m)).toBe(W.D.status.slow.minClock);
    expect(clockK(m)).toBeGreaterThan(0);
  });
});
