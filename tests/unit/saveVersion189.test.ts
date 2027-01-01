// BACKLOG 189 (SPEC M7 5., 验收·存档): the stored roster's version. The original text is kept before an upgrade (once per old
// version) and when it cannot be read; a newer game's is neither read nor written; storage that refuses says so.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { ch2Shown, lastCh1 } from '../../src/logic/chapter';
import { game, newSave, save } from '../../src/logic/state';
import { resultNext } from '../../src/logic/train';
import { emptyRoster, roster } from '../../src/logic/roster';
import { keepsCopy, openRoster, SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import { BACKUP_KEY, BAD_KEY, loadSave, OLD_SAVE_KEY, ROSTER_KEY, storeRoster, stored, writeSaveToStorage, writeSettings } from '../../src/ui/persist';
import { TXT } from '../../src/logic/text';

let store: Record<string, string>, full: (k: string) => boolean;
beforeEach(() => {
  store = {}; full = () => false;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store[k] ?? null, removeItem: (k: string) => { delete store[k]; },
    setItem: (k: string, v: string) => { if (full(k)) throw new Error('QuotaExceededError'); store[k] = v; },
  });
  roster.data = emptyRoster(); roster.cur = null; Object.assign(save, newSave());
});
afterEach(() => { vi.unstubAllGlobals(); });

const V0 = JSON.stringify({ slots: [{ ...newSave(), started: true, name: '阿星', gold: 77 }, null, null, null, null, null], at: [5, 0, 0, 0, 0, 0], last: 0, mute: false });
const V = SAVE_VERSION, NEWER = JSON.stringify({ v: V + 1, heroes: [{ name: '后来的人' }] });

describe('versions', () => {
  it('steps run one after the other from the stored version on, and leave what they are given alone', () => {
    const steps = [(r: object) => ({ ...r, a: 1 }), (r: object) => ({ ...r, b: (r as { a: number }).a + 1 }), (r: object) => ({ ...r, c: 3 })], old = { slots: [] };
    expect(upgrade(old, 0, steps)).toEqual({ slots: [], a: 1, b: 2, c: 3, v: 3 }); expect(old).toEqual({ slots: [] });
    expect(upgrade({ a: 5, v: 1 }, 1, steps)).toEqual({ a: 5, b: 6, c: 3, v: 3 });
    expect(upgrade({ v: 3 }, 3, steps)).toEqual({ v: 3 });
  });
  it('0 → 1 writes the number and nothing else; 1 → 2 the casts and the play time (time190.test.ts); 2 → 3 M1\'s ending (below)', () => {
    const r = JSON.parse(V0); expect(upgrade(r, 0)).toEqual({ ...r, v: V, stash: [], rev: 0, slots: [{ ...r.slots[0], time: null, timeEnd: null }, ...r.slots.slice(1)] });
  });
  it('tells apart nothing, a roster, a newer one and rubbish', () => {
    expect([null, '', 'null'].map((t) => openRoster(t).is)).toEqual(['none', 'none', 'none']);
    expect(openRoster(V0)).toMatchObject({ is: 'ok', from: 0 }); expect(openRoster(JSON.stringify({ v: V, slots: [] }))).toMatchObject({ is: 'ok', from: V });
    expect(openRoster(NEWER).is).toBe('newer');
    for (const t of ['{', '5', '[]', '"x"', '{}', '{"slots":3}', '{"v":"1","slots":[]}', '{"v":-1,"slots":[]}', '{"v":0.5,"slots":[]}', V0.slice(0, -9)]) expect(openRoster(t).is, t).toBe('bad');
  });
});

describe('opening the game', () => {
  it('an old roster: its text is kept, only the first time; what is stored next has the version', () => {
    store[ROSTER_KEY] = V0; loadSave();
    expect(store[BACKUP_KEY + '0']).toBe(V0); expect(store[ROSTER_KEY]).toBe(V0); expect(stored).toEqual({ note: null, shut: false });
    expect([save.name, save.gold]).toEqual(['阿星', 77]);
    save.gold = 78; writeSaveToStorage(); expect(JSON.parse(store[ROSTER_KEY]).v).toBe(V);
    loadSave(); expect(save.gold).toBe(78); expect(store[BACKUP_KEY + '0']).toBe(V0);
    store[ROSTER_KEY] = V0.replace('77', '99'); loadSave(); expect(save.gold).toBe(99); expect(store[BACKUP_KEY + '0']).toBe(V0);
    expect(Object.keys(store).sort()).toEqual([ROSTER_KEY, BACKUP_KEY + '0'].sort()); // no probe left behind
  });
  it('one of this version needs no copy', () => { store[ROSTER_KEY] = JSON.stringify({ ...JSON.parse(V0), v: V }); loadSave(); expect(save.gold).toBe(77); expect(Object.keys(store)).toEqual([ROSTER_KEY]); });
  it.each([['the roster', ROSTER_KEY], ['the single save before BACKLOG 60', OLD_SAVE_KEY]])('%s cannot be read: kept as it is, a new one in its place, said once', (_n, key) => {
    store[key] = V0.slice(0, 200); loadSave();
    expect(store[BAD_KEY]).toBe(V0.slice(0, 200)); expect(stored).toEqual({ note: 'bad', shut: false }); expect(roster.data).toEqual(emptyRoster());
    loadSave(); expect(stored.note).toBeNull();
    save.started = true; writeSaveToStorage(); expect(JSON.parse(store[ROSTER_KEY]).slots[0].started).toBe(true); expect(store[BAD_KEY]).toBe(V0.slice(0, 200));
  });
  it('a newer game\'s: not read, and nothing writes over it', () => {
    store[ROSTER_KEY] = NEWER; loadSave();
    expect(stored).toEqual({ note: 'newer', shut: true }); expect(roster.data).toEqual(emptyRoster());
    save.started = true; writeSaveToStorage(); writeSettings(); expect(storeRoster()).toBe(false);
    expect(store).toEqual({ [ROSTER_KEY]: NEWER });
  });
  it('a newer game\'s, stored while this page was open: not written over either', () => {
    store[ROSTER_KEY] = V0; loadSave(); store[ROSTER_KEY] = NEWER; save.gold = 1; writeSaveToStorage();
    expect(store[ROSTER_KEY]).toBe(NEWER); expect(stored).toEqual({ note: 'newer', shut: true });
  });
});

it('unreadable a second time: both texts are kept', () => {
  store[ROSTER_KEY] = 'FIRST{'; loadSave(); store[ROSTER_KEY] = 'SECOND{'; loadSave(); store[ROSTER_KEY] = 'SECOND{'; loadSave(); store[ROSTER_KEY] = 'THIRD{'; loadSave();
  expect([store[BAD_KEY], store[BAD_KEY + 2], store[BAD_KEY + 3], store[BAD_KEY + 4]]).toEqual(['FIRST{', 'SECOND{', 'THIRD{', undefined]); expect(stored).toEqual({ note: 'bad', shut: false });
});

describe('storage that refuses', () => {
  it('blocked altogether: the game goes on and says so; a save that works again takes it back', () => {
    full = () => true; loadSave(); expect(stored).toEqual({ note: 'blocked', shut: false });
    save.started = true; writeSaveToStorage(); expect(stored.note).toBe('blocked'); expect(store).toEqual({});
    full = () => false; writeSaveToStorage(); expect(stored.note).toBeNull(); expect(store[ROSTER_KEY]).toBeTruthy();
  });
  it('even reading throws', () => {
    vi.stubGlobal('localStorage', { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); }, removeItem() { throw new Error('SecurityError'); } });
    loadSave(); writeSaveToStorage(); expect(stored).toEqual({ note: 'blocked', shut: true });
  });
  it.each([ROSTER_KEY, OLD_SAVE_KEY])('only reading %s throws, and only as the game opens: what is there is not taken for nothing and written over', (key) => {
    store[key] = V0; const real = localStorage.getItem, spy = vi.spyOn(localStorage, 'getItem').mockImplementation((k) => { if (k === key) throw new Error('SecurityError'); return real(k); });
    loadSave(); expect(stored).toEqual({ note: 'blocked', shut: true }); spy.mockRestore();
    save.started = true; writeSaveToStorage(); expect(store).toEqual({ [key]: V0 });
  });
  it('full in the middle of the game', () => { store[ROSTER_KEY] = V0; loadSave(); full = (k) => k === ROSTER_KEY; save.gold = 1; writeSaveToStorage(); expect(stored.note).toBe('blocked'); expect(store[ROSTER_KEY]).toBe(V0); });
  it('cannot tell whether there is a copy already: nothing is written', () => {
    store[ROSTER_KEY] = V0; const real = localStorage.getItem; vi.spyOn(localStorage, 'getItem').mockImplementation((k) => { if (k.startsWith(BACKUP_KEY)) throw new Error('SecurityError'); return real(k); });
    loadSave(); expect(save.gold).toBe(77); expect(stored).toEqual({ note: 'blocked', shut: true }); save.gold = 5; writeSaveToStorage(); expect(store).toEqual({ [ROSTER_KEY]: V0 });
  });
  it.each([['an old one', V0, 77], ['one that cannot be read', '{', 0]])('no room for the copy of %s: the original stays, nothing is written over it', (_n, text, gold) => {
    store[ROSTER_KEY] = text; full = (k) => k.startsWith(BACKUP_KEY) || k === BAD_KEY; loadSave();
    expect(save.gold).toBe(gold); expect(stored).toEqual({ note: 'blocked', shut: true });
    save.started = true; save.gold = 5; writeSaveToStorage(); expect(store).toEqual({ [ROSTER_KEY]: text });
  });
});

it('the browser is asked to keep the storage once a visit, after the first character stored, not for settings', async () => {
  vi.resetModules(); // a visit of its own
  const P = await import('../../src/ui/persist'), S = await import('../../src/logic/state');
  const persist = vi.fn(() => Promise.resolve(true)); vi.stubGlobal('navigator', { storage: { persist } });
  P.loadSave(); P.writeSettings(); P.writeSaveToStorage(); expect(persist).not.toHaveBeenCalled(); // nobody started yet
  S.save.started = true; P.writeSettings(); expect(persist).not.toHaveBeenCalled();
  P.writeSaveToStorage(); P.writeSaveToStorage(); expect(persist).toHaveBeenCalledTimes(1);
});

it('the words are written in “M7 用的文案”', () => {
  const M7 = fs.readFileSync('docs/STORY.md', 'utf8').split('## M7 用的文案')[1].split('\n## ')[0];
  for (const w of Object.values(TXT.saveNote)) expect(M7).toContain(w);
});

describe('version 2 → 3: M1\'s own ending is not 第一章结尾 (BACKLOG 199)', () => {
  const FIX = (f: string): Record<string, string> => JSON.parse(fs.readFileSync(`tests/fixtures/saves/${f}.json`, 'utf8')).storage;
  it('`finished` goes from who has not cleared chapter 1, and nothing else changes', () => {
    const one = (o: object): unknown => (upgrade({ v: 2, slots: [{ gold: 1, ...o }, null] }, 2).slots as unknown[])[0];
    for (const cleared of [0, 3, 4]) expect(one({ cleared, finished: true })).toEqual({ gold: 1, cleared, finished: false });
    for (const o of [{ cleared: 5, finished: true }, { cleared: 11, finished: true, beat: true }, { cleared: 5, finished: false }, { cleared: 2 }]) expect(one(o)).toEqual({ gold: 1, ...o });
    expect(one({ finished: true })).toEqual({ gold: 1, finished: false });
  });
  it.each(['M1', 'v2'])('%s: 黄铜大厅 leads to 镇门 as for anyone else, chapter 2 waits for it; its text kept', (f) => {
    Object.assign(store, FIX(f)); loadSave(); expect(save.finished).toBe(false); expect(save.flags.invitation).toBeNull(); expect(ch2Shown()).toBe(false);
    const lv = save.lv; game.dungeon = lastCh1(); save.cleared = 5; save.lv = 19; expect(resultNext()).toBe('gate'); save.lv = 20; expect(resultNext()).toBe('trainGate'); save.lv = lv;
    if (f === 'v2') { writeSaveToStorage(); expect(store[BACKUP_KEY + '2']).toBe(FIX('v2')[ROSTER_KEY]); }
  });
  it('the saves of the milestones after it keep theirs', () => { for (const f of ['M2', 'M3', 'M3.5', 'M3.6', 'M4', 'M5', 'M5.5', 'M6', 'v1']) { store = {}; Object.assign(store, FIX(f)); loadSave(); expect(save.finished, f).toBe(true); } });
});

it('v1.1.0\'s own (version 20): the 枪手, the 剑士 and the four pieces in 公会仓库 are all still there (BACKLOG 247)', () => {
  const text = JSON.parse(fs.readFileSync('tests/fixtures/saves/v20.json', 'utf8')).storage[ROSTER_KEY], was = JSON.parse(text); store[ROSTER_KEY] = text; loadSave();
  expect(roster.data.slots.map((s) => s && [s.name, s.cls, s.branch, s.lv, s.bag.length])).toEqual([['小铳', 'gunner', 'cannon', 43, 26], ['阿剑', 'swordsman', 'saint', 42, 14], null, null, null, null]);
  expect(roster.data.stash).toEqual(was.stash); expect(was.stash).toHaveLength(4); expect(roster.data.slots.map((s) => s?.bar)).toEqual(was.slots.map((s: { bar: unknown } | null) => s?.bar));
});

it('BACKLOG 248\'s own (version 22): the 魔法师 who has cleared 黑泥洼 and 旧矿坑 at Lv9 has 引星, 扫光 and 引力井 taught, the new one nothing (BACKLOG 249)', () => {
  const text = JSON.parse(fs.readFileSync('tests/fixtures/saves/v22.json', 'utf8')).storage[ROSTER_KEY], was = JSON.parse(text); store[ROSTER_KEY] = text; loadSave();
  expect(roster.data.slots.map((s) => s && [s.cls, s.lv, s.cleared, s.bag.length])).toEqual([['mage', 1, 0, 1], ['mage', 9, 2, 9], null, null, null, null]); const [a, b] = roster.data.slots;
  expect([a!.bar.filter(Boolean), a!.fresh]).toEqual([['gust', 'blink'], []]); expect(b!.bar.filter(Boolean)).toEqual(['gust', 'blink', 'starcall', 'ray', 'gravity', 'fireball', 'salamander']); expect(b!.fresh).toEqual(['starcall', 'ray', 'gravity', 'fireball', 'salamander']); // (the last two: 23 → 24)
  for (const [i, s] of [a!, b!].entries()) expect({ ...s, bar: 0, fresh: 0 }).toEqual({ ...was.slots[i], bar: 0, fresh: 0 }); // the rest as it was
  const one = (o: object): unknown => { const s = { cls: 'mage', lv: 1, cleared: 0, bar: ['gust', 'blink', null, null, null], fresh: [], ...o }; return (upgrade({ slots: [s] }, 22).slots as { fresh: string[] }[])[0].fresh; };
  expect(keepsCopy(22)).toBe(false); expect(one({ cleared: 5, lv: 20 })).toEqual(['starcall', 'ray', 'gravity', 'slit', 'fireball', 'salamander', 'icicle', 'iceWolf']); expect(one({ cls: 'gunner', cleared: 5, lv: 20 })).toEqual([]);
});

it('BACKLOG 249b\'s own (version 23): the 魔法师 who has cleared four dungeons at Lv17 has 火球, 火蜥蜴, 冰锥 and 冰狼 taught, the new one nothing (BACKLOG 250)', () => {
  const text = JSON.parse(fs.readFileSync('tests/fixtures/saves/v23.json', 'utf8')).storage[ROSTER_KEY], was = JSON.parse(text); store[ROSTER_KEY] = text; loadSave();
  expect(roster.data.slots.map((s) => s && [s.cls, s.lv, s.cleared, s.bag.length])).toEqual([['mage', 1, 0, 1], ['mage', 17, 4, 27], null, null, null, null]); const [a, b] = roster.data.slots, NEW = ['fireball', 'salamander', 'icicle', 'iceWolf'];
  expect([a!.bar.filter(Boolean), a!.fresh]).toEqual([['gust', 'blink'], []]); expect(b!.bar.filter(Boolean)).toEqual(['gust', 'blink', 'starcall', 'ray', 'gravity', ...NEW]); expect(b!.fresh).toEqual(NEW);
  for (const [i, s] of [a!, b!].entries()) expect({ ...s, bar: 0, fresh: 0 }).toEqual({ ...was.slots[i], bar: 0, fresh: 0 }); // the rest as it was
  const one = (o: object): unknown => { const s = { cls: 'mage', lv: 1, cleared: 0, bar: ['gust', 'blink', null, null, null], fresh: [], ...o }; return (upgrade({ slots: [s] }, 23).slots as { fresh: string[] }[])[0].fresh; };
  expect(keepsCopy(23)).toBe(false); expect([one({ lv: 3 }), one({ lv: 6 }), one({ lv: 9, cleared: 3 }), one({ cls: 'gunner', cleared: 5, lv: 20 })]).toEqual([['fireball'], ['fireball', 'salamander'], ['fireball', 'salamander', 'icicle'], []]);
});

it('v1.2.0\'s own (version 37): the 枪手, the 剑士, the 魔法师 and the five pieces in 公会仓库 are as they were, no copy kept (BACKLOG 282)', () => {
  const text = JSON.parse(fs.readFileSync('tests/fixtures/saves/v37.json', 'utf8')).storage[ROSTER_KEY], was = JSON.parse(text); store[ROSTER_KEY] = text; loadSave(); expect([was.v, keepsCopy(37)]).toEqual([37, false]);
  expect(roster.data.slots.map((s) => s && [s.name, s.cls, s.branch, s.lv, s.bag.length])).toEqual([['小铳', 'gunner', 'cannon', 43, 26], ['阿剑', 'swordsman', 'saint', 42, 14], ['小满', 'mage', null, 9, 14], null, null, null]);
  expect(roster.data.stash).toEqual(was.stash); expect(was.stash).toHaveLength(5); for (const i of [0, 1, 2]) expect(roster.data.slots[i]).toEqual(was.slots[i]);
});

it('BACKLOG 283\'s own (version 39): the 刺客 who has cleared three dungeons at Lv11 has 影步, 甩刀, 乱刺 and 锁链钩 taught, once, the new one nothing (BACKLOG 284)', () => {
  const text = JSON.parse(fs.readFileSync('tests/fixtures/saves/v39.json', 'utf8')).storage[ROSTER_KEY], was = JSON.parse(text); store[ROSTER_KEY] = text; loadSave(); expect([was.v, keepsCopy(39)]).toEqual([39, false]);
  expect(roster.data.slots.map((s) => s && [s.cls, s.lv, s.cleared])).toEqual([['assassin', 1, 0], ['assassin', 11, 3], null, null, null, null]); const [a, b] = roster.data.slots, NEW = ['slipBehind', 'knifeFan', 'jabs', 'hookChain'];
  expect([a!.bar.filter(Boolean), a!.fresh]).toEqual([['sweep', 'smoke'], []]); const LATER = ['fang', 'beartrap']; /* BACKLOG 285 */ expect([b!.bar.filter(Boolean), b!.fresh]).toEqual([['sweep', 'smoke', ...NEW, ...LATER], [...NEW, ...LATER]]);
  for (const [i, s] of [a!, b!].entries()) expect({ ...s, bar: 0, fresh: 0 }).toEqual({ ...was.slots[i], bar: 0, fresh: 0 }); // the rest as it was
  const one = (o: object): unknown => { const s = { cls: 'assassin', lv: 1, cleared: 0, bar: ['sweep', 'smoke', null, null, null], fresh: [], ...o }; return (upgrade({ slots: [s] }, 39).slots as { fresh: string[] }[])[0].fresh; };
  expect([one({ lv: 3 }), one({ lv: 2, cleared: 1 }), one({ lv: 6, cleared: 2 }), one({ cls: 'mage', cleared: 5, lv: 20 })]).toEqual([['slipBehind'], ['knifeFan'], ['slipBehind', 'knifeFan', 'jabs', 'fang' /* BACKLOG 285 */], []]);
});
it('BACKLOG 284\'s own (version 40): the 刺客 through chapter one at Lv20 has 蛇吻, 捕兽夹, 撒沙 and 箭雨 taught, once, the new one nothing (BACKLOG 285)', () => {
  const text = JSON.parse(fs.readFileSync('tests/fixtures/saves/v40.json', 'utf8')).storage[ROSTER_KEY], was = JSON.parse(text); store[ROSTER_KEY] = text; loadSave(); expect([was.v, keepsCopy(40)]).toEqual([40, false]);
  expect(roster.data.slots.map((s) => s && [s.cls, s.lv, s.cleared])).toEqual([['assassin', 1, 0], ['assassin', 20, 5], null, null, null, null]); const [a, b] = roster.data.slots, NEW = ['fang', 'beartrap', 'sand', 'arrowRain'];
  expect([a!.bar.filter(Boolean), a!.fresh]).toEqual([['sweep', 'smoke'], []]); expect([b!.bar.filter(Boolean), b!.fresh]).toEqual([[...was.slots[1].bar.filter(Boolean), ...NEW], NEW]);
  for (const [i, s] of [a!, b!].entries()) expect({ ...s, bar: 0, fresh: 0 }).toEqual({ ...was.slots[i], bar: 0, fresh: 0 }); // the rest as it was
  const one = (o: object): unknown => { const s = { cls: 'assassin', lv: 1, cleared: 0, bar: ['sweep', 'smoke', null, null, null, null], fresh: [], ...o }; return (upgrade({ slots: [s] }, 40).slots as { fresh: string[] }[])[0].fresh; };
  expect([one({ lv: 6 }), one({ lv: 9 }), one({ lv: 5, cleared: 4 }), one({ lv: 5, cleared: 5 }), one({ cls: 'gunner', cleared: 5, lv: 20 })]).toEqual([['fang'], ['fang', 'beartrap'], ['sand'], ['sand', 'arrowRain'], []]);
});
it('v1.3.0\'s own (version 54): the four of them and the six pieces in 公会仓库 are as they were, no copy kept (BACKLOG 315)', () => {
  const text = JSON.parse(fs.readFileSync('tests/fixtures/saves/v54.json', 'utf8')).storage[ROSTER_KEY], was = JSON.parse(text); store[ROSTER_KEY] = text; loadSave(); expect([was.v, keepsCopy(54)]).toEqual([54, false]);
  expect(roster.data.slots.map((s) => s && [s.name, s.cls, s.branch, s.lv, s.bag.length])).toEqual([['小铳', 'gunner', 'cannon', 43, 26], ['阿剑', 'swordsman', 'saint', 42, 14], ['小满', 'mage', null, 9, 14], ['小羽', 'assassin', null, 9, 14], null, null]);
  expect(roster.data.stash).toEqual(was.stash); expect(was.stash).toHaveLength(6); for (const i of [0, 1, 2, 3]) expect(roster.data.slots[i]).toEqual(was.slots[i]);
});
it('BACKLOG 317\'s own (version 57): the 骑士 through 灰烬林 at Lv15 has 重锤, 审判之锤, 横扫, 复苏 (BACKLOG 318), then 破甲斩 and 龙息 (319) taught, once, the new one nothing', () => {
  const text = JSON.parse(fs.readFileSync('tests/fixtures/saves/v57.json', 'utf8')).storage[ROSTER_KEY], was = JSON.parse(text); store[ROSTER_KEY] = text; loadSave(); expect([was.v, keepsCopy(57)]).toEqual([57, false]);
  expect(roster.data.slots.map((s) => s && [s.cls, s.lv, s.cleared])).toEqual([['knight', 1, 0], ['knight', 15, 3], null, null, null, null]); const [a, b] = roster.data.slots, NEW = ['maul', 'lightHammer', 'swath', 'revive', 'sunder', 'dragonBreath'];
  expect([a!.bar.filter(Boolean), a!.fresh]).toEqual([['guard', 'bash'], []]); expect([b!.bar.filter(Boolean), b!.fresh]).toEqual([['guard', 'bash', ...NEW], NEW]);
  for (const [i, s] of [a!, b!].entries()) expect({ ...s, bar: 0, fresh: 0 }).toEqual({ ...was.slots[i], bar: 0, fresh: 0 }); // the rest as it was
  const one = (o: object): unknown => { const s = { cls: 'knight', lv: 1, cleared: 0, bar: ['guard', 'bash', null, null, null, null], fresh: [], ...o }; return (upgrade({ slots: [s] }, 57).slots as { fresh: string[] }[])[0].fresh; };
  expect([one({ lv: 3 }), one({ lv: 2, cleared: 1 }), one({ lv: 5, cleared: 2 }), one({ cls: 'assassin', cleared: 5, lv: 20 })]).toEqual([['lightHammer'], ['maul'], ['maul', 'lightHammer', 'swath'], []]);
  // of version 58 (BACKLOG 319): what he knew stays where it was, the four new ones by level and by 大工头 and 鲍尔, no copy kept
  const two = (o: object): unknown => { const s = { cls: 'knight', lv: 1, cleared: 0, bar: ['guard', 'bash', 'maul', null, null, null], fresh: [], ...o }, r = (upgrade({ slots: [s] }, 58).slots as { fresh: string[]; bar: unknown[] }[])[0]; return [r.fresh, r.bar.slice(3).filter(Boolean)]; }; expect(keepsCopy(58)).toBe(false);
  expect([two({ lv: 5, cleared: 3 }), two({ lv: 6 }), two({ lv: 20, cleared: 5 }), two({ cls: 'mage', cleared: 5, lv: 20 })]).toEqual([[[], []], [['sunder'], ['sunder']], [['sunder', 'dragonBreath', 'chains', 'dragonRush'], ['sunder', 'dragonBreath', 'chains']], [[], []]]);
});
