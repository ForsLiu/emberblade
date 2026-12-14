// BACKLOG 100 (SPEC M3.6 验收 “数据”, “转职”; 数据改动 “存档”): the M3.5 multi-character save — one 血刃 at Lv13 who cleared
// three dungeons, one with no branch who cleared all five — loads into M3.6: each gets a 14-slot bar laid out by 整理 and
// an empty `fresh`; what it has learned follows the new sources (levels, star cores, the master's skill for the branch
// picked in M3.5); 暴走 stays greyed until Lv20 while 血怒 works; and both go on playing: into a dungeon, skills cast from
// the bar by their keys, the fight running for a while with the bot and no error.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks, type Save } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { knows, learnedSkills } from '../../src/logic/absorb';
import { keyAction } from '../../src/logic/skillbar';
import { rageTier, rageUp } from '../../src/logic/blood';
import { unlocked } from '../../src/logic/rooms';
import { canPick, needsTraining } from '../../src/logic/train';
import { setBot } from '../../src/logic/bot';
import { runStats } from '../../src/logic/stats';
import { chargeNow } from '../../src/logic/draw';
import { roster, useSlot } from '../../src/logic/roster';
import { loadSave, ROSTER_KEY, writeSaveToStorage } from '../../src/ui/persist';

const nulls = (n: number): null[] => Array(n).fill(null);
/** A save as M3.5 wrote it (BACKLOG 74): no `bar` (BACKLOG 83) and no `fresh` (BACKLOG 85). */
function m35(o: Partial<Save>): Save {
  const { bar: _b, fresh: _f, ...rest } = newSave();
  return { ...rest as Save, started: true, gold: 300, ...o };
}
/** The M3.5 roster: slot 1 a 血刃 Lv13 with three first clears, slot 2 no branch, all five cleared (the chapter done). */
const ROSTER = {
  slots: [
    m35({ name: '阿星', branch: 'blood', cleared: 3, lv: 13, exp: 40, flags: { rescued: { hock: true, bruno: true, tilly: true }, cage_broken: true, sat_down: false, invitation: null, seen: ['d1.hock'] } as unknown as Save['flags'] }), // M3.6: no M4 flags
    m35({ name: '小烬', branch: null, cleared: 5, lv: 20, exp: 0, finished: true, best: 'A' }),
    null, null, null, null,
  ],
  at: [1000, 2000, 0, 0, 0, 0], last: 1, mute: false,
};

let store: Record<string, string> = {};
let errors: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  W.D = clone(DEFAULT_DATA);
  store = { [ROSTER_KEY]: JSON.stringify(ROSTER) };
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  hooks.writeSave = () => {}; hooks.showResult = () => {};
  fixSeed(100); loadSave();
  errors = vi.spyOn(console, 'error');
});
afterEach(() => { setBot(false); fixSeed(null); errors.mockRestore(); delete (globalThis as { localStorage?: unknown }).localStorage; });

/** Presses the key `code` the way ui/controls.ts does (full MP, no cooldowns); returns the move (or charge) one step later. */
function key(code: string): string | null {
  const h = W.hero!; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1;
  const a = keyAction(code); if (a) press(a); tick(STEP);
  const k = h.mkey ?? chargeNow()?.k ?? null;
  for (let i = 0; i < 90 && (h.mkey || chargeNow()); i++) tick(STEP); // play it out
  return k;
}
/** Into dungeon `d`, a slime in front to hit. */
function enter(d: number): void {
  game.dungeon = d; resetRun(); game.wave = 99; game.cleared = true;
  const h = W.hero!; h.x = 200; h.y = 222; h.face = 1;
  const m = makeMon('slime', 240, 222); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; W.ents.push(m);
}
const uses = (): number => Object.values(runStats().moves).reduce((a, m) => a + m.uses, 0);
/** The fast bot plays the current dungeon for `sec` seconds (from where the hero is): it attacks and casts. */
function playFor(sec: number): void {
  const u = uses(); setBot(true, 'fast');
  for (let i = 0; i < sec * 60 && game.mode === 'play'; i++) tick(STEP);
  setBot(false);
  expect(uses()).toBeGreaterThan(u + 5);
}

describe('the M3.5 roster loads into M3.6', () => {
  it('the last one played is the live save; both slots keep name, branch, level and clears', () => {
    expect(roster.cur).toBe(1);
    expect([save.name, save.branch, save.lv, save.cleared]).toEqual(['小烬', null, 20, 5]);
    useSlot(0);
    expect([save.name, save.branch, save.lv, save.cleared]).toEqual(['阿星', 'blood', 13, 3]);
  });

  it('血刃 Lv13, three clears: bar by 整理, nothing fresh, skills by the new sources; 暴走 greyed until Lv20, 血怒 works', () => {
    useSlot(0);
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'frenzy', ...nulls(7)]);
    expect(save.fresh).toEqual([]);
    // levels 3, 6, 9 and the star cores of 黑泥洼, 旧矿坑, 灰烬林; 乌尔夫's 暴走 (the branch picked in M3.5); nothing of chapter 2
    expect(learnedSkills().sort()).toEqual(['arc', 'cleave', 'draw', 'drain', 'frenzy', 'iceCircle', 'meteor', 'rise', 'spin'].sort());
    expect(knows('frenzy')).toBe(false); // needs Lv20 (its `lv`): greyed, cannot be cast
    for (const k of ['fireCircle', 'slash', 'possess', 'swap', 'bloodRush', 'bloodLink', 'guillotine'] as SkillKey[]) expect(learnedSkills(), k).not.toContain(k);
    expect(unlocked(3)).toBe(true); // 发条矿场 at Lv13 with a branch
    expect(needsTraining()).toBe(false); expect(canPick()).toBe(false);
    enter(3);
    const h = W.hero!; h.hp = h.maxHp * 0.2;
    expect(rageTier()).toBeGreaterThan(0); expect(rageUp()).toBeGreaterThan(0); // 血怒, the M3.5 branch's passive
    h.hp = h.maxHp;
    expect(key('KeyA')).toBe('rise'); expect(key('KeyG')).toBe('cleave'); expect(key('KeyH')).toBe('drain');
    expect(key('KeyQ')).toBeNull(); // 暴走's slot: greyed until Lv20
    expect(key('KeyE')).toBeNull(); // an empty slot
    playFor(8);
    expect(errors).not.toHaveBeenCalled();
    // written back with the bar and `fresh`
    writeSaveToStorage();
    const back = JSON.parse(store[ROSTER_KEY]).slots[0] as Save;
    expect(back.bar).toEqual(save.bar); expect(back.fresh).toEqual([]); expect(back.branch).toBe('blood');
  });

  it('no branch, all five cleared: the six basic skills on the bar, 拜师 waits in the 训练场, the dungeons go on', () => {
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'iceCircle', 'fireCircle', 'draw', 'slash', ...nulls(4)]);
    expect(save.fresh).toEqual([]);
    expect(learnedSkills().sort()).toEqual(['arc', 'cleave', 'draw', 'drain', 'fireCircle', 'iceCircle', 'meteor', 'rise', 'slash', 'spin'].sort());
    for (const k of ['frenzy', 'possess', 'swap'] as SkillKey[]) expect(learnedSkills(), k).not.toContain(k);
    expect(canPick()).toBe(true); expect(needsTraining()).toBe(true); // 落星镇's 训练场: 拜师 from there (SPEC M3.6 5.)
    enter(4);
    const want: [string, string][] = [['KeyA', 'rise'], ['KeyF', 'arc'], ['KeyG', 'cleave'], ['KeyQ', 'iceCircle'], ['KeyE', 'draw'], ['KeyR', 'slash']];
    for (const [code, k] of want) expect(key(code), code).toBe(k);
    expect(key('KeyT')).toBeNull();
    playFor(8);
    expect(errors).not.toHaveBeenCalled();
  });
});
