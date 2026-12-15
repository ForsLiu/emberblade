// BACKLOG 100 (SPEC M3.6 1., 验收 “转职”): every 转职 — 拜师 in the 训练场, the test stage's 转职 panel in 落星镇 and the
// 修炼场's branch switch — lays the skill bar out again (整理) and, when another branch's skills came off it, says
// “别派的技能放进了技能页。” once (logic/skillbar.ts tidyAfterChange): not again on the next steps, the next room or the next
// dungeon. A 转职 that takes nothing off says nothing.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { enterRoom, resetRun, startDojo, startTrain, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { endDojo } from '../../src/logic/dojo';
import { changeBranch, pickMaster } from '../../src/logic/train';
import { tidyBar, tidyLayout } from '../../src/logic/skillbar';
import { TXT } from '../../src/logic/text';

const nulls = (n: number): null[] => Array(n).fill(null);
/** The six basic skills before 转职 (the levels and the three star cores teach them). */
const BASIC: SkillKey[] = ['cleave', 'drain', 'iceCircle', 'fireCircle', 'draw', 'slash'];

let shown = new Set<object>(), done: string[] = [];
/** Counts each 别派 banner put up (each banner() call is a new object). */
const look = (): void => { if (game.banner?.text === TXT.barTidy) shown.add(game.banner); };
const run = (sec: number): void => { for (let t = 0; t < sec; t += STEP) { tick(STEP); look(); } };

function fresh(o: { lv?: number; cleared?: number; finished?: boolean } = {}): void {
  endDojo(); game.train = null;
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, lv: o.lv ?? 20, cleared: o.cleared ?? 5, finished: o.finished ?? false, branch: null });
  save.bar = tidyLayout(); // the bar a real save has before 转职 (fixSave's 整理)
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 4, dojo: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  hooks.writeSave = () => {}; hooks.showPick = () => {}; hooks.trainDone = (t) => { done.push(t); };
  shown = new Set(); done = []; fixSeed(100);
}
beforeEach(() => fresh());
afterEach(() => { endDojo(); fixSeed(null); W.D.hero.test = DEFAULT_DATA.hero.test; });

describe('整理 after every 转职, said once', () => {
  it('before 转职 the bar holds the four common skills and the six basic ones', () => {
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', ...BASIC, ...nulls(4)]);
  });

  it('拜师 in the 训练场 (黄铜大厅 at Lv 20): the bar is laid out, the line shows once — not on the next steps, the gate scene\'s door or the next dungeon', () => {
    startTrain('gate');
    keys.ArrowRight = true; for (let i = 0; i < 60 * 30 && game.mode === 'play'; i++) { tick(STEP); look(); } keys.ArrowRight = false;
    expect(game.mode).toBe('pick'); expect(shown.size).toBe(0);
    expect(pickMaster('rune')).toBe(true); look();
    expect(save.bar).toEqual(tidyLayout());
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'iceCircle', 'fireCircle', 'possess', ...nulls(7)]);
    expect(shown.size).toBe(1);
    run(3); expect(game.banner).toBeNull(); // it goes after its time
    keys.ArrowRight = true; for (let i = 0; i < 60 * 30 && game.train; i++) { tick(STEP); look(); } keys.ArrowRight = false;
    expect(done).toEqual(['gate']);
    // the next dungeon: rooms and steps go by, the bar stays, nothing is said again
    const bar = JSON.stringify(save.bar);
    game.dungeon = 3; resetRun(); run(2); enterRoom(1); run(2);
    expect(shown.size).toBe(1); expect(JSON.stringify(save.bar)).toBe(bar);
    expect(tidyBar()).toBe(false); // a second 整理 takes nothing more off
  });

  it('the test stage\'s 转职 in 落星镇: each change lays the bar out and says it once; a change that takes nothing off says nothing', () => {
    W.D.hero.test = true; resetRun();
    expect(changeBranch('blood')).toBe(true); look();
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'frenzy', ...nulls(7)]);
    expect(shown.size).toBe(1);
    run(3); game.dungeon = 0; resetRun(); run(2); enterRoom(1); run(1);
    expect(shown.size).toBe(1);
    // to 剑圣: 血刃's skills come off, said once more (a new change)
    expect(changeBranch('saint')).toBe(true); look();
    expect(save.bar).toEqual(tidyLayout()); expect(shown.size).toBe(2);
    run(3); expect(shown.size).toBe(2);
    // back to no branch: nothing learned comes off (换剑 is no longer learned), so nothing is said
    expect(changeBranch(null)).toBe(true); look(); run(1);
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', ...BASIC, ...nulls(4)]);
    expect(shown.size).toBe(2);
    // a Lv 1 character: nothing of another branch on the bar, nothing said
    fresh({ lv: 1, cleared: 0 }); W.D.hero.test = true; resetRun();
    expect(changeBranch('rune')).toBe(true); look(); run(1);
    expect(save.bar).toEqual(['rise', 'arc', 'possess', ...nulls(11)]); expect(shown.size).toBe(0);
  });

  it('the 修炼场\'s branch switch (学会全部技能): laid out and said once; leaving puts the real bar back and says nothing', () => {
    const real = JSON.stringify(save.bar);
    startDojo('town', true); run(0.5); expect(shown.size).toBe(0);
    setBranch('blood'); look();
    expect(save.bar).toEqual(tidyLayout());
    expect(save.bar.filter(Boolean)).toEqual(['rise', 'meteor', 'spin', 'arc', 'guard', 'cleave', 'drain', 'frenzy', 'bloodRush', 'bloodLink', 'guillotine', 'bloodStar']); // 格挡 (BACKLOG 112); 血星 (BACKLOG 113)
    expect(shown.size).toBe(1);
    run(3); expect(shown.size).toBe(1);
    endDojo(); run(1);
    expect(JSON.stringify(save.bar)).toBe(real); expect(shown.size).toBe(1);
  });
});
