// BACKLOG 220: 双枪客's 觉醒 sequence in the 修炼场 (data/dojo.json `seqAwake`), played through by the sequence bot; 弹雨 has a row of its own.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { moveName } from '../../src/logic/stats';
import type { DojoStats } from '../../src/logic/dojoStats';

beforeEach(() => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('gunner'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('pistol'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); });
afterEach(() => { endDojo(); fixSeed(null); Object.assign(save, newSave()); });

describe('双弹舱 in the 修炼场 (BACKLOG 220)', () => {
  const play = (seq: string[], secs: number): DojoStats => { setHeroSw({ learnAll: true, noCd: false, infMp: true }); let out: DojoStats | null = null; startRun({ seq, seconds: secs, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < secs * 600 && !out; i++) tick(STEP); return out!; };
  it('seqAwake: every step of it is played; the state and the 解放 have a damage row each; worth its price', () => {
    const seq = DEFAULT_DATA.dojo.seqAwake.pistol.split(','), M = play(seq, 30).moves, sum = (m: DojoStats['moves']): number => Object.values(m).reduce((a, q) => a + q.dmg, 0);
    for (const k of new Set(seq.filter((x) => x !== 'atk').map((x) => x.split(':')[0]).filter((x) => x !== 'ammo'))) expect(M[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(M['twinChamber.unleash'].dmg).toBeGreaterThan(0); expect(moveName('twinChamber.unleash')).toBe('弹雨');
    endDojo(); startDojo('title', true); setBranch('pistol'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); expect(sum(M)).toBeGreaterThan(1.2 * sum(play(DEFAULT_DATA.dojo.seq.pistol.split(','), 30).moves));
  });
});
