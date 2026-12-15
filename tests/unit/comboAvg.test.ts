// BACKLOG 117 (SPEC M4 17.): stats().comboAvg, the mean length of the chains of 2 hits or more (the combo counter running
// out ends one; the one going on counts too), for the balance report's 觉醒前后 comparison.
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { recordComboEnd, resetStats, runStats } from '../../src/logic/stats';

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.combo = 0; resetStats(1); });

describe('stats().comboAvg (BACKLOG 117)', () => {
  it('single hits are no chain; the chains and the one going on are averaged', () => {
    expect(runStats()).toMatchObject({ combos: { n: 0, len: 0 }, comboAvg: 0 });
    recordComboEnd(1); recordComboEnd(4); recordComboEnd(6);
    expect(runStats()).toMatchObject({ combos: { n: 2, len: 10 }, comboAvg: 5 });
    game.combo = 2; expect(runStats()).toMatchObject({ combos: { n: 3, len: 12 }, comboAvg: 4 });
    game.combo = 1; expect(runStats().comboAvg).toBe(5);
  });
  it('the combo counter running out in a run ends the chain; a new run starts from none', () => {
    fixSeed(1); resetRun(); nextWave();
    game.combo = 3; game.comboT = STEP / 2; tick(STEP);
    expect(game.combo).toBe(0); expect(runStats().combos).toEqual({ n: 1, len: 3 });
    resetRun(); expect(runStats().combos).toEqual({ n: 0, len: 0 });
    fixSeed(null);
  });
});
