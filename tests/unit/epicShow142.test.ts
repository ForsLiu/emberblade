// BACKLOG 142 (SPEC M5.5 1b, docs/ART.md 特效“史诗掉落”“神器掉落”的 M5.5 一段、界面“结算（百星井，M5.5）”): a 史诗
// landing flashes the whole screen with 完美格挡's flash, spreads a 史诗金 ring on the floor, and while the slow-down runs
// the banner, merged numbers and 升级 step back to `view.yield.alpha`, back to 1 over `yield.back` real s; the pillars'
// sizes come from data/view.json; the result writes the 史诗保底 line under the loot when the run could drop a 史诗 and
// did not.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { keys } from '../../src/logic/input';
import { enterRoom, resetRun, tick } from '../../src/logic/flow';
import { dropItem } from '../../src/logic/loot';
import { fixSeed } from '../../src/logic/rng';
import { recordEpic } from '../../src/logic/stats';
import { rooms } from '../../src/logic/rooms';
import { epicShowNow, holdEpic, pillarSize, pillarsNow, resetDropShow, slowmoNow, yieldAlpha } from '../../src/logic/dropShow';
import { guardNow, resetGuard } from '../../src/logic/guard';
import { resultPityLine } from '../../src/logic/pity';

const E = DEFAULT_DATA.equipment, DG = DEFAULT_DATA.dungeons;
const EPIC = E.findIndex((q) => q.name === '流星雨'), SET = E.findIndex((q) => q.tier === 3 && !q.branch);
const BRASS = DG.findIndex((d) => d.name === '黄铜大厅'), MUD = DG.findIndex((d) => d.name === '黑泥洼');
const prevSfx = hooks.sfx, prevResult = hooks.showResult;

beforeEach(() => {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared: 10, started: true, lv: 40 });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dojo: null, train: null });
  for (const k in keys) keys[k] = false;
  fixSeed(142); resetRun(); enterRoom(0); W.ents = []; W.items = []; Object.assign(game, { wave: 99, cleared: false, doorOpen: false, slow: 0 });
  resetDropShow(true); resetGuard();
  hooks.sfx = () => {}; hooks.showResult = () => {};
  W.hero!.x = 100; W.hero!.y = (ROOM.top + ROOM.bot) / 2;
});
afterEach(() => { hooks.sfx = prevSfx; hooks.showResult = prevResult; fixSeed(null); for (const k in keys) keys[k] = false; });

const dropFar = (id: number): void => { dropItem('eq', id, { x: 600, y: W.hero!.y, z: 0 }); };
function stepUntil(f: () => boolean, max = 300): number { for (let i = 0; i < max; i++) { if (f()) return i; tick(STEP); } throw new Error('never'); }

describe('the landing (docs/ART.md 史诗掉落 M5.5)', () => {
  it('the data: 0.2×, 0.3 s; the flash 2 frames; the ring radius 30 over 0.3 s; the yield 0.3, back over 0.2 s', () => {
    const V = W.D.view;
    expect(V.slowEpic).toEqual({ scale: 0.2, time: 0.3 });
    expect(V.epicFlash).toBeCloseTo(2 / 60, 2);
    expect(V.epicRing).toEqual({ r: 30, time: 0.3 });
    expect(V.yield).toEqual({ alpha: 0.3, back: 0.2 });
  });

  it('the whole screen flashes (完美格挡\'s flash) for 2 frames of real time as it lands', () => {
    dropFar(EPIC); stepUntil(() => pillarsNow().length > 0);
    expect(guardNow(W.hero).flash).toBeGreaterThan(0);
    let n = 0; while (guardNow(W.hero).flash > 0) { tick(STEP); n++; }
    expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(2); // counted on real time, not slowed
  });

  it('a 史诗金 ring spreads on the floor for 0.3 s of real time, then is gone', () => {
    dropFar(EPIC); stepUntil(() => pillarsNow().length > 0);
    expect(epicShowNow().rings).toBe(1);
    let real = 0; while (epicShowNow().rings > 0) { tick(STEP); real += STEP; }
    expect(real).toBeCloseTo(0.3, 1);
  });

  it('`holdRing` (tests) freezes the game once the ring is half spread', () => {
    holdEpic.ring = 0.5; dropFar(EPIC); stepUntil(() => game.frozen);
    expect(epicShowNow().rings).toBe(1); expect(holdEpic.ring).toBe(0);
    game.frozen = false;
  });

  it('a 神器 has no flash, no ring and nothing steps back', () => {
    dropFar(SET); stepUntil(() => pillarsNow().length > 0);
    expect(guardNow(W.hero).flash).toBe(0);
    expect(epicShowNow()).toEqual({ rings: 0, yieldA: 1 });
  });

  it('the banner, merged numbers and 升级 at 0.3 while it is slow, back to 1 over 0.2 s of real time after', () => {
    expect(yieldAlpha()).toBe(1);
    dropFar(EPIC); stepUntil(() => slowmoNow().left > 0);
    expect(yieldAlpha()).toBe(0.3);
    stepUntil(() => slowmoNow().left === 0);
    const a0 = yieldAlpha(); expect(a0).toBeLessThan(0.45);
    tick(STEP * 6); // 0.1 s
    const mid = yieldAlpha(); expect(mid).toBeGreaterThan(a0); expect(mid).toBeLessThan(1);
    for (let i = 0; i < 8; i++) tick(STEP);
    expect(yieldAlpha()).toBe(1);
    resetDropShow(); expect(yieldAlpha()).toBe(1);
  });

  it('the hero still walks at 0.2× and nothing is locked', () => {
    dropFar(EPIC); stepUntil(() => slowmoNow().left > 0);
    const x0 = W.hero!.x; keys.ArrowRight = true;
    for (let i = 0; i < 6; i++) tick(STEP);
    expect(slowmoNow().left).toBeGreaterThan(0); expect(W.hero!.x).toBeGreaterThan(x0);
  });
});

describe('the pillars\' sizes (docs/ART.md M5.5)', () => {
  it('史诗: 24 wide with a 4 px core, a 9 px star, the full height; 神器: 4 wide, a third of the view, no star', () => {
    expect(pillarSize(4)).toEqual({ w: 24, core: 4, star: 9, h: 1 });
    const s = pillarSize(3);
    expect(s.w).toBe(4); expect(s.star).toBe(0); expect(s.h).toBeCloseTo(1 / 3, 2);
  });
});

describe('the result\'s 史诗保底 line (SPEC M5.5 1b)', () => {
  /** The run's result, for real (the last room cleared, the hero walks out). */
  function toResult(dungeon: number, epics = 0): void {
    resetRun(); game.dungeon = dungeon; game.diff = 'normal';
    for (let i = 0; i < epics; i++) recordEpic(false);
    enterRoom(rooms().length - 1); W.ents = []; W.items = []; Object.assign(game, { wave: 99, cleared: true, doorOpen: true });
    W.hero!.x = ROOM.w - 50; tick(STEP);
    expect(game.mode).toBe('result');
  }

  it('a run that could drop one and did not: the runs left on this difficulty, counted after this run', () => {
    toResult(BRASS);
    expect(save.pity.normal).toBe(1);
    expect(resultPityLine()).toBe('史诗保底：还差 4 趟');
  });

  it('the run that brings it to the 保底: 下一趟必出', () => {
    save.pity.normal = 4; toResult(BRASS);
    expect(resultPityLine()).toBe('史诗保底：下一趟必出');
  });

  it('a run with a 史诗 in it: no line', () => {
    save.pity.normal = 3; toResult(BRASS, 1);
    expect(save.pity.normal).toBe(0);
    expect(resultPityLine()).toBe('');
  });

  it('a dungeon that cannot drop a 史诗: no line', () => {
    toResult(MUD);
    expect(resultPityLine()).toBe('');
  });
});
