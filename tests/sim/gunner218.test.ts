// BACKLOG 218: 重炮手's 觉醒 sequence in the 修炼场 (data/dojo.json `seqAwake`), played through by the sequence bot: a press that only an arm of
// 天降重装 answers counts as a step done, 地毯轰炸 has a row of its own.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { moveName, runStats } from '../../src/logic/stats';
import type { DojoStats } from '../../src/logic/dojoStats';

beforeEach(() => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('gunner'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('cannon'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); });
afterEach(() => { endDojo(); fixSeed(null); Object.assign(save, newSave()); });

describe('天降重装 in the 修炼场 (BACKLOG 218)', () => {
  it('seqAwake: every step of it is played, the arms\' too; the state and the 解放 have a damage row each', () => {
    setHeroSw({ learnAll: true, noCd: false, infMp: true }); const seq = DEFAULT_DATA.dojo.seqAwake.cannon.split(','); let out: DojoStats | null = null; startRun({ seq, seconds: 30, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < 30 * 600 && !out; i++) tick(STEP);
    const M = out!.moves; for (const k of new Set(seq.map((x) => x.split(':')[0]).filter((k) => k !== 'atk'))) expect(M[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(M['exosuit.unleash'].dmg).toBeGreaterThan(0); expect(moveName('exosuit.unleash')).toBe('地毯轰炸'); expect(runStats().moves.exosuit.dmg).toBe(M.exosuit.dmg + M['exosuit.unleash'].dmg);
  });
});
