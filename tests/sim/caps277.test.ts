// BACKLOG 277 (SPEC M9 验收·装备): caps230.test.ts's check for the 魔法师: each branch on its `seqAwake` in its own two sets and each
// of its own two 史诗, and each of the four 通用 sets with one of the four 通用 史诗 on one of the branches, speeds and 技能范围 +1000 % (one kit a branch +300 % too) for 60 s: nothing breaks and the numbers add up.
import { it, expect } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type Equip } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { setAttrs, setGear, setHeroLv, setHeroSw, setLv } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { setsNow, epicNow } from '../../src/logic/sets';
import { startRun } from '../../src/logic/dojoRun';
import type { DojoStats } from '../../src/logic/dojoStats';

const D = DEFAULT_DATA, EQ = D.equipment as Equip[], G = D.dojo.gear, BRANCHES = ['element', 'summon', 'chrono'] as const;
const ids = (f: (q: Equip) => boolean): number[] => EQ.flatMap((q, i) => (f(q) ? [i] : []));
const setOf = (kind: string, b?: string): string[] => Object.keys(D.sets).filter((k) => D.sets[k].kind === kind && D.sets[k].branch === b);
const GEN_SETS = setOf('armor'), GEN_EPICS = ids((q) => q.tier === 4 && !q.branch && q.cls === 'mage');

function fight(b: (typeof BRANCHES)[number], gear: number[], all: number): DojoStats {
  W.D = clone(D); Object.assign(save, newSave('mage'), { started: true, branch: b, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null; hooks.writeSave = () => {};
  fixSeed(67); startDojo('town', true); setBranch(b); setHeroLv(G.lv);
  for (const s of SLOTS) setGear(s, ids((q) => q.slot === s && q.tier === 2 && q.lv === G.lv && (!q.cls || q.cls === 'mage'))[0]);
  for (const i of gear) setGear(EQ[i].slot, i);
  setLv(G.plus); setAttrs({ aspd: all, cspd: all, ms: all, range: all, crit: -10 }); setHeroSw({ noCd: true, infMp: true });
  let out: DojoStats | null = null; startRun({ seq: D.dojo.seqAwake[b]!.split(',').map((x) => x.trim()), seconds: 60, post: 'boss' }, (s) => { out = s; });
  for (let i = 0; i < 60 * 6 * 60 && !out; i++) tick(STEP);
  expect(out).not.toBeNull(); return out!;
}

for (const b of BRANCHES) {
  const own = ids((q) => q.tier === 4 && q.branch === b), pieces = (s: string): number[] => ids((q) => q.set === s), acc = setOf('acc', b)[0];
  const kits: [string, string, number][] = [...own.map((e) => [setOf('armor', b)[0], acc, e] as [string, string, number]), ...GEN_SETS.flatMap((s, i) => (i % 3 === BRANCHES.indexOf(b) ? [[s, acc, GEN_EPICS[i]] as [string, string, number]] : []))];
  it(`${b}: speeds and range +300 % and +1000 % for 60 s, in ${kits.length} kits`, () => {
    expect([own.length, GEN_SETS.length, GEN_EPICS.length]).toEqual([2, 4, 4]);
    for (const [armor, ring, epic] of kits) for (const all of epic === own[0] ? [3, 10] : [10]) { // (+300 % with one kit a branch, the 通用 ones on one branch each: `check:sim` keeps to a minute)
      const s = fight(b, [...pieces(armor), ...pieces(ring), epic], all), name = `${D.sets[armor].name}, ${EQ[epic].name} at +${all * 100}%`;
      expect([setsNow()[armor]?.on, setsNow()[ring]?.on, epicNow()], name).toEqual([5, 3, EQ[epic].fx]);
      expect(s.total, name).toBeGreaterThan(0); expect(Number.isSafeInteger(s.total), name).toBe(true); expect(s.total, name).toBe(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0));
      // what a 结账 adds on top of the hits it kept has no formula of its own (logic/ledger.ts), so it is a hit but not one of `direct`
      const bare = Object.values(s.moves).reduce((a, m) => a + m.hits, 0) - s.direct.hits; expect(bare, name).toBeGreaterThanOrEqual(0); expect(bare, name).toBeLessThanOrEqual(s.moves['结账']?.hits ?? 0);
      expect(Object.values(W.hero!).filter((v) => typeof v === 'number' && !Number.isFinite(v) && Math.abs(v) !== Infinity), name).toEqual([]);
    }
  }, 60_000);
}
