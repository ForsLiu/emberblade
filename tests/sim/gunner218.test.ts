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
import { go, makeMon } from '../../src/logic/combat';
import { press } from '../../src/logic/input';
import { setHeat } from '../../src/logic/heat';
import { skillInfo } from '../../src/logic/skillInfo';
import { setBranch } from '../../src/logic/branch';
import { moveName, runStats } from '../../src/logic/stats';
import type { DojoStats } from '../../src/logic/dojoStats';

beforeEach(() => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('gunner'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('cannon'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); });
afterEach(() => { endDojo(); fixSeed(null); Object.assign(save, newSave()); });

describe('天降重装 in the 修炼场 (BACKLOG 218)', () => {
  it('seqAwake: every step of it is played, the arms\' too; the state and the 解放 have a damage row each', () => {
    setHeroSw({ learnAll: true, noCd: false, infMp: true }); const seq = DEFAULT_DATA.dojo.seqAwake.cannon.split(','); let out: DojoStats | null = null; startRun({ seq, seconds: 30, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < 30 * 600 && !out; i++) tick(STEP);
    const M = out!.moves; for (const k of new Set(seq.map((x) => x.split(':')[0]).filter((k) => k !== 'atk'))) expect(M[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(M['exosuit.unleash'].dmg).toBeGreaterThan(0); expect(moveName('exosuit.unleash')).toBe('地毯轰炸'); expect(runStats().moves.exosuit.dmg).toBe(M.exosuit.dmg); expect(runStats().moves['exosuit.unleash'].dmg).toBe(M['exosuit.unleash'].dmg);
  });
  it('地毯轰炸 is worth its press: hot at least as much as cold on small monsters too (they fall and get up under it), and on a boss more than twice what 普攻 does meanwhile', () => {
    /** What it does to one `d` px in front, over eight moments of its idling. */
    const at = (kind: 'slime' | 'skeleton' | 'boss', d: number, v: number): number => {
      let sum = 0;
      for (let ph = 0; ph < 8; ph++) {
        W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('gunner'), { started: true }); fixSeed(1 + ph); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch('cannon'); setHeroLv(40); W.ents.length = 0; Object.assign(W.hero!, { x: 300, y: 224, face: 1 });
        press('exosuit'); for (let i = 0; i < 70; i++) tick(STEP);
        const m = makeMon(kind, 300 + d, 224, kind === 'boss' ? 'hawk' : undefined); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0 }); W.ents.push(m); for (let i = 0; i < ph * 6; i++) tick(STEP);
        m.x = 300 + d; m.hp = 1e9; setHeat(v); W.hero!.state = 'idle'; press('exosuit'); for (let i = 0; i < 190; i++) tick(STEP); sum += 1e9 - m.hp;
      }
      return sum / 8;
    };
    for (const kind of ['slime', 'skeleton', 'boss'] as const) for (const d of [80, 200]) { const cold = at(kind, d, 0); expect(cold, `${kind} ${d}`).toBeGreaterThan(0); expect(at(kind, d, 90), `${kind} ${d}`).toBeGreaterThanOrEqual(cold); }
    const gun = skillInfo('exosuit')!.parts.find((p) => p.part === '机炮')!; expect(at('boss', 200, 90)).toBeGreaterThan(2 * gun.dmg * gun.n * (1.8 / DEFAULT_DATA.moves.gunner.atk1.dur));
  });
});
