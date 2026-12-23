// BACKLOG 79: in the test stage (data/hero.json `test`) 落星镇's 转职 changes the branch any time, back to 没转职 too,
// through the same setBranch as the 修炼场 panel; the save keeps it. With the switch off only the 训练场 picks, once.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadStoredData } from '../../src/ui/persist';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { dbg, game, testOn, W, save, newSave, hooks } from '../../src/logic/state';
import { enterRoom, resetRun, skipToWave, startDojo, startTrain, tick } from '../../src/logic/flow';
import { press } from '../../src/logic/input';
import { endDojo } from '../../src/logic/dojo';
import { branchName } from '../../src/logic/branch';
import { learnedSkills } from '../../src/logic/absorb';
import { changeBranch, endTrain } from '../../src/logic/train';
import { fixSeed } from '../../src/logic/rng';

let written: { branch: unknown }[] = [];
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); W.D.hero.test = true; game.train = null; game.dojo = null;
  Object.assign(save, newSave(), { started: true, lv: 1, cleared: 0 });
  written = []; hooks.writeSave = () => { written.push(JSON.parse(JSON.stringify(save))); };
  fixSeed(42);
});

describe('转职 in the test stage', () => {
  it('the switch is off in what players get (BACKLOG 191); ?dev is the test stage all the same', () => {
    expect(DEFAULT_DATA.hero.test).toBe(false);
    W.D.hero.test = false; expect(testOn()).toBe(false); expect(changeBranch('blood')).toBe(false);
    dbg.dev = true; try { expect(testOn()).toBe(true); expect(changeBranch('blood')).toBe(true); } finally { dbg.dev = false; }
  });
  it('numbers stored in this browser while the switch was on do not turn it back on; the rest of them stay', () => {
    const old = clone(DEFAULT_DATA); old.hero.test = true; old.hero.aleHurt += 1;
    vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(old) });
    try { expect(loadStoredData()).toEqual([]); expect(testOn()).toBe(false); expect(W.D.hero.aleHurt).toBe(DEFAULT_DATA.hero.aleHurt + 1); } finally { vi.unstubAllGlobals(); }
  });
  it('changes to every branch and back to none, at Lv1 with nothing cleared, any number of times; each change is saved', () => {
    for (const b of ['blood', 'rune', 'saint', null, 'saint', 'blood', null] as const) {
      expect(changeBranch(b)).toBe(true);
      expect(save.branch).toBe(b);
      expect(written.at(-1)!.branch).toBe(b);
    }
    expect(written).toHaveLength(7);
  });
  it('the skills and the name follow (the same setBranch as the 修炼场)', () => {
    // Lv1: the levels have taught nothing yet (BACKLOG 85), the master's skill comes with the branch
    changeBranch('rune'); expect(learnedSkills()).toContain('possess'); expect(save.fresh).toContain('possess'); expect(save.bar.slice(0, 3)).toEqual(['rise', 'arc', 'possess']); expect(branchName()).toBe('灵阵师'); // 降灵 (BACKLOG 91) new: into `fresh` (BACKLOG 85)
    changeBranch('blood'); expect(learnedSkills()).toContain('frenzy'); expect(learnedSkills()).not.toContain('possess'); expect(save.bar.slice(0, 3)).toEqual(['rise', 'arc', 'frenzy']);
    // Lv9: 裂骨斩, 冰魂阵, 拔刀术 are known whatever the branch; the 整理 puts only the hero's own on the bar
    save.lv = 9; changeBranch('saint'); expect(learnedSkills()).toEqual(expect.arrayContaining(['cleave', 'iceCircle', 'draw', 'swap']));
    expect(save.bar.slice(0, 4)).toEqual(['rise', 'arc', 'draw', 'swap']); // 凯瑟琳 teaches 换剑 (BACKLOG 92)
    changeBranch(null); expect(branchName()).toBe('剑士');
  });
  it('after 灵阵师 then 血刃, 降灵 left in `fresh` puts up no post once 暴走 is cast (BACKLOG 85, 91)', () => {
    changeBranch('rune'); changeBranch('blood');
    expect(save.fresh).toEqual(['possess', 'frenzy']);
    save.lv = 20; resetRun(); game.dungeon = 0; skipToWave(99); // 暴走 needs Lv20 (SPEC M3.6 5.)
    expect(W.ents.filter((e) => e.kind === 'dummy')).toHaveLength(1); // 暴走 not tried yet
    const h = W.hero!; h.mp = h.maxMp; h.state = 'idle'; press('frenzy'); tick(1 / 60);
    expect(save.fresh).toEqual(['possess']);
    enterRoom(1); skipToWave(99);
    expect(W.ents.filter((e) => e.kind === 'dummy')).toHaveLength(0);
  });
  it('the same branch again changes nothing', () => {
    changeBranch('saint'); written = [];
    expect(changeBranch('saint')).toBe(false); expect(written).toHaveLength(0);
  });
  it('not inside the 修炼场 (its panel changes the copy only) or the 训练场', () => {
    startDojo('town'); expect(changeBranch('rune')).toBe(false); endDojo();
    expect(save.branch).toBe(null);
    Object.assign(save, { cleared: 3, lv: 20 }); startTrain();
    expect(changeBranch('rune')).toBe(false); endTrain();
    expect(save.branch).toBe(null);
  });
});

describe('with the switch off', () => {
  it('转职 does nothing: only the 训练场 picks', () => {
    W.D.hero.test = false;
    expect(changeBranch('blood')).toBe(false); expect(save.branch).toBe(null); expect(written).toHaveLength(0);
    save.branch = 'rune';
    expect(changeBranch(null)).toBe(false); expect(save.branch).toBe('rune');
  });
});
