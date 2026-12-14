// BACKLOG 85: new ways to learn a skill — levels 3, 6 and 9 teach 裂骨斩, 冰魂阵 and 拔刀术 whatever the branch (the skill
// card shows, nothing locks the hero); 灰烬林, 发条矿场 and 黄铜大厅's star cores teach 夺血, 炎魂阵 and 剑气斩 once those have an
// effect (BACKLOG 86–88; here test data gives them one, as BACKLOG 44 did); a skill learned and not cast yet (`fresh`) slows
// its first cast and puts up a training post by the door of every room cleared; learned at the result, the result lists it.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ROOM, STEP, inert } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type GameData, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { enterRoom, resetRun, skipToRoom, skipToWave, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { gainExp, need } from '../../src/logic/level';
import { hasEffect, heroLocked, knows, learned, trialScale } from '../../src/logic/absorb';
import { barNow } from '../../src/logic/skillbar';
import { fixSave } from '../../src/logic/gear';
import { skillInfo } from '../../src/logic/skillInfo';
import type { Mon } from '../../src/logic/types';

function fresh(o: { lv?: number; cleared?: number; dungeon?: number; branch?: 'blood' | 'rune' | 'saint' | null; data?: GameData } = {}): void {
  W.D = clone(o.data ?? DEFAULT_DATA);
  Object.assign(save, newSave(), { lv: o.lv ?? 1, cleared: o.cleared ?? 0, branch: o.branch ?? null }); fixSave();
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: o.dungeon ?? 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(85); resetRun();
}
const run = (sec: number): void => { for (let i = 0; i < Math.round(sec * 60); i++) tick(STEP); };
/** Levels up once from `lv` - 1 by kill EXP. */
const levelTo = (lv: number): void => { save.lv = lv - 1; save.exp = 0; gainExp(need(lv - 1), 'kill'); };
const dummies = (): Mon[] => W.ents.filter((e) => e.kind === 'dummy' && !e.dead);
/** Data where 夺血, 炎魂阵 and 剑气斩 strike (a copy of 挑天斩's hit) the way BACKLOG 44's test data gave branch skills an effect. */
function withEffects(): GameData {
  const D = clone(DEFAULT_DATA);
  for (const k of ['drain', 'fireCircle', 'slash']) D.skills[k].hits = clone(DEFAULT_DATA.skills.rise.hits);
  return D;
}
function beatBoss(): void {
  skipToRoom(rooms().length - 1);
  const b = game.boss!; W.hero!.inv = 999;
  const fin = (m: Mon): void => { for (let i = 0; i < 600 && m.state === 'spawn'; i++) tick(STEP); m.hp = 1; hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x); };
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  W.hero!.x = b.x - 40; W.hero!.y = b.y;
  fin(b); for (const m of W.ents) if (!m.dead && !inert(m.kind)) fin(m);
  for (let i = 0; i < 60 * 40 && !game.card; i++) { tick(STEP); for (const m of W.ents) if (!m.dead && !inert(m.kind) && m.kind !== 'boss') fin(m); }
}

let results = 0;
beforeEach(() => { results = 0; hooks.showResult = () => { results++; }; fresh(); });
afterEach(() => { fixSeed(null); hooks.showResult = () => {}; });

describe('learning by level', () => {
  it('Lv3 裂骨斩, Lv6 冰魂阵, Lv9 拔刀术 before 转职: the card, the first empty slot, `fresh`; nothing locks the hero', () => {
    const steps: [number, SkillKey][] = [[3, 'cleave'], [6, 'iceCircle'], [9, 'draw']];
    for (const [lv, k] of steps) {
      expect(learned(k), `${k} before Lv${lv}`).toBe(false);
      levelTo(lv);
      expect(save.lv).toBe(lv); expect(learned(k)).toBe(true); expect(knows(k)).toBe(true);
      expect(game.card?.key).toBe(k); expect(game.card?.full).toBe(false);
      expect(save.fresh).toContain(k); expect(barNow()).toContain(k);
      expect(heroLocked()).toBe(false);
      run(0.5);
    }
    expect(save.bar.slice(0, 5)).toEqual(['rise', 'arc', 'cleave', 'iceCircle', 'draw']);
    expect(runStats().maxLock).toBe(0);
    expect(runStats().learned.map((l) => [l.k, l.how, l.result])).toEqual([['cleave', 'level', false], ['iceCircle', 'level', false], ['draw', 'level', false]]);
  });

  it('whatever the branch: a 剑圣 learns 裂骨斩 at Lv3 too', () => {
    fresh({ lv: 2, branch: 'saint' });
    levelTo(3); expect(learned('cleave')).toBe(true); expect(game.card?.key).toBe('cleave');
  });

  it('the first cast plays slow and takes it out of `fresh`; the second does not', () => {
    levelTo(3); const h = W.hero!; run(0.1);
    h.mp = h.maxMp; press('cleave'); tick(STEP);
    expect(h.mkey).toBe('cleave'); expect(trialScale()).toBe(W.D.absorb.slow); expect(save.fresh).toEqual([]);
    run(2); h.cds.cleave = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.mp = h.maxMp;
    press('cleave'); tick(STEP); expect(h.mkey).toBe('cleave'); expect(trialScale()).toBe(1);
  });

  it('the skill info says where it comes from', () => {
    expect(skillInfo('iceCircle', 'rune')!.lines.map((l) => l.text)).toContain('来源：升到 Lv 6 学会');
  });

  it('a level skill with no effect teaches nothing', () => {
    const D = clone(DEFAULT_DATA); delete D.skills.cleave.hits; fresh({ lv: 2, data: D });
    levelTo(3); expect(learned('cleave')).toBe(false); expect(game.card).toBeNull(); expect(save.fresh).toEqual([]);
  });
});

describe('the training post after a room is cleared', () => {
  it('stands left of the door while `fresh` holds a skill; once cast, the next room has none', () => {
    fresh({ lv: 2 }); levelTo(3); game.card = null;
    skipToWave(99);
    expect(game.cleared).toBe(true);
    const d = dummies(); expect(d).toHaveLength(1);
    expect(d[0].x).toBe(ROOM.w - 34 - W.D.absorb.trial.gap);
    // cast it on the post
    const h = W.hero!; h.x = d[0].x - 40; h.y = d[0].y; h.face = 1; h.mp = h.maxMp; press('cleave'); run(1);
    expect(save.fresh).toEqual([]);
    enterRoom(1); skipToWave(99);
    expect(dummies()).toHaveLength(0);
  });

  it('(BACKLOG 103) one post a room: 灰烬林\'s star core takes the door\'s place; 夺血 tried on it, the next room has none', () => {
    fresh({ lv: 20, cleared: 2, dungeon: 2 }); save.fresh = ['cleave']; // a skill not tried yet: the door post goes up when the boss room is cleared
    expect(hasEffect(W.D.skills.drain)).toBe(true);
    beatBoss(); run(1);
    expect(learned('drain')).toBe(true);
    const d = dummies(); expect(d).toHaveLength(1);
    expect(d[0].x).not.toBe(ROOM.w - 34 - W.D.absorb.trial.gap); // the star core's, in front of the hero
    const h = W.hero!; game.card = null;
    for (const k of ['drain', 'cleave'] as SkillKey[]) { h.x = d[0].x - 40; h.y = d[0].y; h.face = 1; h.mp = h.maxMp; h.cds[k] = 0; press(k); run(3); }
    expect(save.fresh).toEqual([]);
    resetRun(); skipToWave(99); expect(game.cleared).toBe(true);
    expect(dummies()).toHaveLength(0);
  });

  it('nothing fresh, no post', () => {
    skipToWave(99); expect(game.cleared).toBe(true); expect(dummies()).toHaveLength(0);
  });
});

describe('star cores', () => {
  const CASES: [number, SkillKey][] = [[2, 'drain'], [3, 'fireCircle'], [4, 'slash']];
  for (const [d, k] of CASES) it(`the first clear of dungeon ${d} teaches ${k} when it has an effect, whatever the branch; not again`, () => {
    fresh({ lv: 20, cleared: d, dungeon: d, data: withEffects() });
    expect(learned(k)).toBe(false);
    beatBoss();
    expect(game.card?.key).toBe(k); expect(learned(k)).toBe(true); expect(save.fresh).toContain(k);
    expect(runStats().learned.map((l) => [l.k, l.how])).toEqual([[k, 'core']]);
    // a replay (the clear is saved) plays no star core scene
    fresh({ lv: 20, cleared: d + 1, dungeon: d, data: withEffects() });
    expect(learned(k)).toBe(true);
    skipToRoom(rooms().length - 1); const b = game.boss!; for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
    b.hp = 1; W.hero!.x = b.x - 40; W.hero!.y = b.y; hitTarget(W.hero!, b, { mult: 1 }, W.hero!.x); run(6);
    expect(game.absorb).toBeNull(); expect(game.card).toBeNull();
  });

  it('without an effect (the real data until BACKLOG 88): no scene, nothing learned', () => {
    for (const [d, k] of CASES.filter(([, k]) => !hasEffect(W.D.skills[k]))) {
      fresh({ lv: 20, cleared: d, dungeon: d, branch: 'blood' });
      skipToRoom(rooms().length - 1); const b = game.boss!; for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
      b.hp = 1; W.hero!.inv = 999; W.hero!.x = b.x - 40; W.hero!.y = b.y; hitTarget(W.hero!, b, { mult: 1 }, W.hero!.x); run(4);
      expect(game.absorb, k).toBeNull(); expect(learned(k), k).toBe(false);
    }
  });
});

describe('learned at the result', () => {
  it('the first-clear EXP that reaches Lv9 teaches 拔刀术 at the result: listed for the panel, no card; the next trip\'s first room has a post', () => {
    fresh({ lv: 8, cleared: 2, dungeon: 2 });
    const D = W.D.dungeons[2]; D.firstExp = need(8) + 5;
    const last = rooms().length - 1; skipToRoom(last);
    W.ents = []; game.boss = null; skipToWave(99);
    const h = W.hero!; for (let i = 0; i < 60 * 20 && game.mode === 'play'; i++) { h.x = ROOM.w - 40; tick(STEP); }
    expect(game.mode).toBe('result'); expect(results).toBe(1);
    expect(save.lv).toBe(9); expect(learned('draw')).toBe(true);
    expect(runStats().learned.map((l) => [l.k, l.how, l.result])).toEqual([['draw', 'level', true]]);
    expect(game.card).toBeNull(); expect(save.fresh).toEqual(['draw']);
    // next trip: the first room cleared puts up the post
    resetRun(); game.dungeon = 0; skipToWave(99); expect(dummies()).toHaveLength(1);
  });
});
