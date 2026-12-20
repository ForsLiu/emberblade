// BACKLOG 146 (SPEC M5.5 2.): stats().hurt is the HP enemies took off (the same number as dmgTaken): the hero's own costs
// and what 鲜血链接 moved onto the tied enemy are not in it. stats().lowHp is the lowest HP / max HP this run, costs included.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { payCost } from '../../src/logic/ways';
import { runStats } from '../../src/logic/stats';
import { linked } from '../../src/logic/bloodLink';
import type { Mon } from '../../src/logic/types';

const MAX = 1e6;
const hero = () => W.hero!;
beforeEach(() => {
  overrideRandom(() => 0.5); // no crit, no dodge
  endDojo();
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(146); startDojo('town', true); setBranch('blood');
  W.ents = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  const h = hero(); h.x = 300; h.y = 222; h.face = 1; h.inv = 0; h.hp = h.maxHp = MAX; h.mp = h.maxMp;
  for (const k in h.cds) h.cds[k] = 0;
});
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });

function mon(dx: number): Mon {
  const h = hero(), m = makeMon('skeleton', h.x + dx, h.y);
  m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m);
  return m;
}
function cast(k: SkillKey): void {
  const h = hero(); h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; h.cds[k] = 0;
  press(k); for (let i = 0; i < 30 && h.mkey !== k; i++) tick(STEP);
  expect(h.mkey, k).toBe(k);
  for (let i = 0; i < 300 && h.mkey === k; i++) tick(STEP);
}

describe('stats().hurt and stats().lowHp (BACKLOG 146)', () => {
  it('a monster hit counts; the hero\'s own cost does not, but it lowers the low line', () => {
    const h = hero(), s0 = runStats();
    expect(s0.lowHp).toBe(1);
    const a = mon(-30); hitTarget(a, h, { mult: 1, knock: 10, stun: 0.1 }, a.x);
    const hit = MAX - h.hp;
    expect(hit).toBeGreaterThan(0);
    expect(runStats().hurt - s0.hurt).toBe(hit);
    const paid = payCost(h, MAX * 0.3);
    expect(paid).toBeGreaterThan(0);
    for (let i = 0; i < 12; i++) tick(STEP); // past the hit-stop
    const s = runStats();
    expect(s.hurt - s0.hurt).toBe(hit);
    expect(s.hurt).toBe(s.dmgTaken);
    expect(s.lowHp).toBeCloseTo(h.hp / MAX, 6);
    expect(s.lowHp).toBeLessThan(0.71);
  });
  it('what 鲜血链接 moves onto the tied enemy is not counted', () => {
    const h = hero(), m = mon(60); game.focus = m;
    cast('bloodLink'); expect(linked()).toBe(m);
    const hp0 = h.hp, s0 = runStats();
    const a = mon(-30); hitTarget(a, h, { mult: 1, knock: 10, stun: 0.1 }, a.x);
    const lost = hp0 - h.hp, moved = runStats().ways.transfer - s0.ways.transfer;
    expect(moved).toBeGreaterThan(0);
    expect(runStats().hurt - s0.hurt).toBe(lost);
  });
  it('the low line only goes down: healing back does not raise it', () => {
    const h = hero();
    h.hp = MAX * 0.2; tick(STEP);
    h.hp = MAX; tick(STEP);
    expect(runStats().lowHp).toBeCloseTo(0.2, 6);
  });
});
