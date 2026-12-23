// BACKLOG 190 (SPEC M7 6., 验收·影子和时长): what 你的影子 learns is counted from 拜师 on; version 1 → 2; and the play time.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { emptyRoster, roster, useSlot } from '../../src/logic/roster';
import { SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import { bookTime, countTime, dropTime, foldTime, markTimeEnd, timeText } from '../../src/logic/playTime';
import { recapLines } from '../../src/logic/recap';
import { changeBranch, pickMaster } from '../../src/logic/train';
import { startDojo, startTrain } from '../../src/logic/flow';
import { endDojo } from '../../src/logic/dojo';
import { runStats } from '../../src/logic/stats';
import { BACKUP_KEY, loadSave, ROSTER_KEY, writeSaveToStorage, writeTimeAway } from '../../src/ui/persist';
import { TXT } from '../../src/logic/text';

let store: Record<string, string>;
const real = { ...hooks };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); store = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
  roster.data = emptyRoster(); roster.cur = null; Object.assign(save, newSave(), { started: true }); dropTime();
  Object.assign(game, { mode: 'title', backdrop: 'town', dojo: null, train: null, choice: null });
});
afterEach(() => { Object.assign(hooks, real); Object.assign(game, { mode: 'title', backdrop: 'demo', dojo: null, train: null }); vi.unstubAllGlobals(); });
/** `s` seconds of frames. */
const play = (s: number, own = true): void => { for (let i = 0; i < s * 64; i++) countTime(1 / 64, own); };

describe('casts are counted from 拜师 on', () => {
  it('拜师 in the 训练场, and 转职 of the test stage, start over', () => {
    Object.assign(save, { cleared: 5, finished: true, lv: 20, uses: { cleave: 90, iceCircle: 50 } });
    startTrain(); game.mode = 'pick'; expect(pickMaster('saint')).toBe(true); expect(save.uses).toEqual({});
    game.train = null; game.mode = 'title'; save.uses = { draw: 4 }; W.D.hero.test = true;
    expect(changeBranch('saint')).toBe(false); expect(save.uses).toEqual({ draw: 4 });
    expect(changeBranch('rune')).toBe(true); expect(save.uses).toEqual({});
  });
});

describe('version 1 → 2', () => {
  const uses = { cleave: 1, drain: 2, iceCircle: 3, fireCircle: 4, draw: 5, slash: 6, rise: 7, frenzy: 8 };
  const one = (branch: string | null, o = {}): Record<string, unknown> => { const r = upgrade({ v: 1, slots: [{ ...newSave(), branch, uses, ...o }, null, 5] }, 1); expect((r.slots as unknown[]).slice(1)).toEqual([null, 5]); return (r.slots as Record<string, unknown>[])[0]; };
  it('the other branches\' basic skills are forgotten, everything else stays; none picked: nothing is', () => {
    expect(one('blood').uses).toEqual({ cleave: 1, drain: 2, rise: 7, frenzy: 8 });
    expect(one('rune').uses).toEqual({ iceCircle: 3, fireCircle: 4, rise: 7, frenzy: 8 });
    expect(one('saint').uses).toEqual({ draw: 5, slash: 6, rise: 7, frenzy: 8 });
    expect(one(null).uses).toEqual(uses); expect(one('nobody').uses).toEqual(uses); expect(one('blood', { uses: undefined }).uses).toBeUndefined();
    expect(one('blood')).toMatchObject({ time: null, timeEnd: null });
  });
  it.each([['a real one of version 1', false], ['the same from version 0', true]])('%s: loads, cleaned once, its text kept, read again nothing more changes', (_n, zero) => {
    const F = JSON.parse(fs.readFileSync('tests/fixtures/saves/v1.json', 'utf8')).storage[ROSTER_KEY] as string, r = JSON.parse(F); expect(r.v).toBe(1); expect(r.slots[0].uses.cleave).toBeGreaterThan(0);
    if (zero) delete r.v;
    const text = JSON.stringify(r); store[ROSTER_KEY] = text; loadSave();
    const { cleave: _c, drain: _d, ...rest } = r.slots[0].uses; expect(save.branch).toBe('rune'); expect(save.uses).toEqual(rest); expect([save.time, save.timeEnd]).toEqual([null, null]);
    expect(store[BACKUP_KEY + (zero ? 0 : 1)]).toBe(text);
    save.uses.cleave = 9; writeSaveToStorage(); expect(JSON.parse(store[ROSTER_KEY]).v).toBe(SAVE_VERSION); const once = JSON.stringify(save);
    loadSave(); expect(JSON.stringify(save)).toBe(once); expect(save.uses.cleave).toBe(9); // cast after the upgrade: it counts
  });
});

describe('the play time', () => {
  it('runs in 落星镇 and in a run; not on the title, before the start, in the background or a stall, for the auto-fighter, in the 修炼场', () => {
    play(10); game.mode = 'play'; play(5); foldTime(); expect(save.time).toBe(15);
    play(5, false); countTime(3600, true); Object.assign(game, { mode: 'title', backdrop: 'demo' }); play(5); game.backdrop = 'town';
    save.started = false; play(5); save.started = true;
    foldTime(); expect(save.time).toBe(15);
    play(3); const s = JSON.stringify(save); startDojo('town'); play(20); expect(foldTime()).toBe(false); endDojo(); expect(JSON.stringify(save)).toBe(s);
    Object.assign(game, { mode: 'title', backdrop: 'town' }); foldTime(); expect(save.time).toBe(18);
  });
  it('is not the next character\'s', () => { play(9); useSlot(null); expect(foldTime()).toBe(false); expect(save.time).toBe(0); });
  it('the first ending keeps it, a later one does not move it', () => {
    save.time = 100; play(20); markTimeEnd(); expect([save.time, save.timeEnd]).toEqual([120, 120]); play(9); markTimeEnd(); expect([save.time, save.timeEnd]).toEqual([129, 120]);
  });
  it('the page goes away: only the time is stored, not the run going on; not over what another tab stored', () => {
    roster.cur = 0; writeSaveToStorage(); save.gold = 999; play(7); writeTimeAway();
    let S = JSON.parse(store[ROSTER_KEY]).slots[0]; expect([S.time, S.gold]).toEqual([7, 0]);
    store[ROSTER_KEY] = JSON.stringify({ ...JSON.parse(store[ROSTER_KEY]), slots: [{ ...S, gold: 5000 }] }); const theirs = store[ROSTER_KEY]; play(7); writeTimeAway(); expect(store[ROSTER_KEY]).toBe(theirs);
    S = JSON.parse(theirs).slots[0]; expect(S.gold).toBe(5000);
  });
  it('the page goes away while another tab played on: its characters and settings stay, only this one\'s time moves', () => {
    roster.cur = 0; writeSaveToStorage(); play(3);
    const R = JSON.parse(store[ROSTER_KEY]); R.slots[1] = { ...newSave(), started: true, name: '乙', gold: 5000 }; Object.assign(R, { last: 1, mute: true, settings: { vol: { music: 0.2 }, keys: {} } }); R.at[1] = 77; store[ROSTER_KEY] = JSON.stringify(R);
    writeTimeAway(); R.slots[0].time = 3; expect(JSON.parse(store[ROSTER_KEY])).toEqual(R);
  });
  it('the page goes away in the 修炼场: what was played before it is kept, once however often, and goes on from there after', () => {
    roster.cur = 0; writeSaveToStorage(); play(30); startDojo('town'); const live = JSON.stringify(save); play(9); writeTimeAway(); writeTimeAway();
    expect(JSON.parse(store[ROSTER_KEY]).slots[0].time).toBe(30); expect(JSON.stringify(save)).toBe(live);
    endDojo(); Object.assign(game, { mode: 'title', backdrop: 'town' }); play(5); foldTime(); expect(save.time).toBe(35);
  });
  it('a character from before: never counted, none of the three sentences', () => {
    save.time = null; play(50); expect(foldTime()).toBe(false); markTimeEnd(); expect([save.time, save.timeEnd]).toEqual([null, null]); expect(bookTime()).toBe('');
  });
  it('the words', () => {
    expect([0, 59, 60, 48 * 60 + 59, 3600, 3 * 3600 + 12 * 60 + 5].map(timeText)).toEqual(['1 分', '1 分', '1 分', '48 分', '1 小时 0 分', '3 小时 12 分']);
    save.time = 600; play(60); expect(bookTime()).toBe('你一共走了11 分。'); save.timeEnd = 11520; expect(bookTime()).toBe('头一回走到头，用了3 小时 12 分。');
    const at = { name: '诺瓦', dungeon: '天洞', boss: '你的影子' }, sh = { copies: ['一', '二', '三'], lamps: 2 };
    expect(recapLines(runStats(), { ...at, shadow: { ...sh, took: '48 分' } }).slice(1, 4)).toEqual(['影子用了你的一、二、三。', '从出门到走到头，用了48 分。', '两个人替你举了灯。']);
    expect(recapLines(runStats(), { ...at, shadow: sh }).join()).not.toContain('从出门');
    const M7 = fs.readFileSync('docs/STORY.md', 'utf8').split('## M7 用的文案')[1].split('\n## ')[0]; for (const k of ['book', 'bookEnd', 'result'] as const) expect(M7).toContain(TXT.time[k]);
  });
});
