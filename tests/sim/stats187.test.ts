// BACKLOG 187 (SPEC M7 验收·省算): inside a fixed step the hero's stats and set counts are worked out once and kept. Every
// one handed out is the same as one worked out on the spot, over whole fights of the three branches; new gear, a level, a
// branch and the 修炼场's numbers show at once, in the same step too; no step works the stats out more than twice.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';

/** What was asked for: answers given, answers that were not what they should be, and the times worked out in the step now and at most. */
const seen = vi.hoisted(() => ({ asked: 0, wrong: [] as string[], now: [] as number[], most: 0, stale: 0, over: 0 }));
vi.mock('../../src/logic/stepMemo', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/logic/stepMemo')>(); let inside = false;
  return {
    ...real,
    oncePerStep: <T extends object>(work: () => T): (() => T) => {
      const id = seen.now.push(0) - 1, get = real.oncePerStep(() => { seen.now[id]++; return work(); });
      return () => {
        const got = get() as Record<string, number>; if (!inside) return got as T;
        const fresh = work() as Record<string, number>; seen.asked++;
        for (const k of new Set([...Object.keys(fresh), ...Object.keys(got)])) if (got[k] !== fresh[k] && seen.wrong.length < 5) seen.wrong.push(`${k} ${got[k]} ≠ ${fresh[k]}`);
        return got as T;
      };
    },
    stale: (): void => { seen.stale++; real.stale(); },
    inOneStep: (run: () => void): void => { seen.now.fill(0); seen.stale = 0; inside = true; try { real.inOneStep(run); } finally { inside = false; } seen.most = Math.max(seen.most, ...seen.now); seen.over = Math.max(seen.over, Math.max(...seen.now) - 1 - seen.stale); },
  };
});

import { clone, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { fixSave, unwear, wear } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { bot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { startDojo } from '../../src/logic/flow';
import { clearAttrs, setAttrs, setGear, setHeroLv, setLv, setMain } from '../../src/logic/dojo';
import { gainExp, need } from '../../src/logic/level';
import { heroStats } from '../../src/logic/heroStats';
import { setCounts } from '../../src/logic/sets';
import { inOneStep } from '../../src/logic/stepMemo';
import { play } from '../../scripts/balance/playthrough';

const FIXTURE = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const EQ = DEFAULT_DATA.equipment as Equip[];
/** Pure computing, every stat worked out again each time it is asked for. */
const SIM_MS = 60000;

function dress(b: BranchId): void {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(FIXTURE)); fixSave(); setBranch(b);
  EQ.forEach((q, id) => { if ((q.tier === 4 && q.branch === b) || (q.set && DEFAULT_DATA.sets[q.set]?.branch === b)) save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); });
  botWear();
  for (const k in inp.held) inp.held[k] = false;
  hooks.writeSave = () => {}; bot.guard = false;
}
beforeEach(() => { Object.assign(seen, { asked: 0, wrong: [], most: 0, over: 0 }); });
afterEach(() => { bot.guard = true; fixSeed(null); setBranch(null); });

describe('over whole fights', () => {
  for (const b of ['blood', 'rune', 'saint'] as const) it(`${b}: three dungeons, three seeds each`, () => {
    for (const [d, diff] of [[0, 'adventure'], [4, 'adventure'], [8, 'king']] as const) for (const seed of [1, 2, 3]) { dress(b); play(1, d, seed, { diff, regear: false }); }
    expect(seen.asked).toBeGreaterThan(100_000);
    expect(seen.wrong).toEqual([]);
    expect(seen.most).toBeGreaterThan(0); expect(seen.most).toBeLessThanOrEqual(2);
  }, SIM_MS);

  it('from Lv1, levelling up on the way', () => {
    W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); hooks.writeSave = () => {};
    const lv = save.lv; play(1, 0, 5, {}); expect(save.lv).toBeGreaterThan(lv);
    expect(seen.wrong).toEqual([]); expect(seen.over).toBe(0); // once, and once more for each change: two levels in one step are three
  }, SIM_MS);
});

describe('what changes them shows in the same step', () => {
  /** Runs `change` in the middle of a step, the stats and counts asked for before it; returns whether each is another one after. */
  const inStep = (change: () => void): boolean[] => {
    let out: boolean[] = [];
    inOneStep(() => { const s = heroStats(), c = setCounts(); change(); out = [JSON.stringify(s) !== JSON.stringify(heroStats()), JSON.stringify(c) !== JSON.stringify(setCounts())]; });
    return out;
  };
  it('put on, taken off, a level, a branch', () => {
    dress('blood'); const set = EQ[save.bag[save.worn.head].id].set!, i = save.worn.head; expect(set).toBeTruthy();
    expect(inStep(() => { unwear('head'); })).toEqual([true, true]);
    expect(inStep(() => { wear(i); })).toEqual([true, true]);
    expect(inStep(() => { setBranch('rune'); })[0]).toBe(true);
    save.lv = 10; expect(inStep(() => { gainExp(need(10), 'first'); })[0]).toBe(true); expect(save.lv).toBe(11);
    expect(seen.wrong).toEqual([]);
  });
  it('the 修炼场: gear, enhancing, level, 改成, 另加, 清掉改动', () => {
    dress('saint'); startDojo('town', true);
    const other = EQ.findIndex((q) => q.slot === 'weapon' && q.tier === 1);
    for (const change of [() => setGear('weapon', other), () => setLv(5), () => setHeroLv(30), () => setMain({ str: 999 }), () => setAttrs({ aspd: 0.5 }), () => clearAttrs()]) expect(inStep(change)[0], String(change)).toBe(true);
    expect(seen.wrong).toEqual([]);
  });
  it('is the same object all through a step, frozen; a new one the next step and outside of one', () => {
    dress('blood'); let a: object | null = null;
    inOneStep(() => { a = heroStats(); expect(heroStats()).toBe(a); expect(setCounts()).toBe(setCounts()); expect(Object.isFrozen(a)).toBe(true); });
    inOneStep(() => { expect(heroStats()).not.toBe(a); }); expect(heroStats()).not.toBe(heroStats());
  });
});
