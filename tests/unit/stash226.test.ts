// BACKLOG 226 (SPEC M8 16., 验收·公会仓库): the cupboard every character shares, what goes wrong on the way in or out, its part
// in a file; and two pages that must not write over each other.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { DEFAULT_DATA } from '../../src/logic/data';
import { exportText, importText } from '../../src/logic/carry';
import { emptyRoster, removeSlot, roster, useSlot, type Roster } from '../../src/logic/roster';
import { SAVE_VERSION } from '../../src/logic/saveVersion';
import { bagOrder } from '../../src/logic/bag';
import { canTake, stashPut, stashShown, stashTake } from '../../src/logic/stash';
import { newSave, save, type BagEntry, type Save } from '../../src/logic/state';
import { BACKUP_KEY, loadSave, onOther, rereadRoster, ROSTER_KEY, storeRoster, stored, writeSaveToStorage, writeSettings, writeTimeAway } from '../../src/ui/persist';
import { TXT } from '../../src/logic/text';

const E = DEFAULT_DATA.equipment, id = (f: (q: (typeof E)[number]) => boolean): number => { const i = E.findIndex(f); expect(i).toBeGreaterThanOrEqual(0); return i; };
const TOP = id((q) => q.slot === 'top' && q.lv >= 30 && !q.branch), GUN = id((q) => q.cls === 'gunner' && q.lv >= 10), SWORD = id((q) => q.slot === 'weapon' && q.cls !== 'gunner' && q.lv >= 10);
const piece = (i: number, more: Partial<BagEntry> = {}): BagEntry => ({ id: i, lv: 0, fails: 0, new: false, lock: false, ...more });
const hero = (name: string, cls = 'swordsman', ...bag: BagEntry[]): Save => { const s = newSave(cls); return { ...s, started: true, name, bag: [...s.bag, ...bag] }; };
let store: Record<string, string>, fail: 'no' | 'full' | 'throws', told: number;
const kept = (): Roster => JSON.parse(store[ROSTER_KEY]) as Roster;
/** Everything there is, wherever it lies: what may never change in number. */
const all = (r: Roster): string[] => [...r.slots.flatMap((s) => s?.bag ?? []), ...r.stash].map((b) => JSON.stringify(b)).sort();
const live = (...slots: Save[]): void => { const r = emptyRoster(); slots.forEach((s, i) => { r.slots[i] = s; r.at[i] = 100 + i; }); r.last = 0; store = { [ROSTER_KEY]: JSON.stringify(r) }; loadSave(); writeSaveToStorage(); };
beforeEach(() => {
  store = {}; fail = 'no'; told = 0; onOther.tell = () => { told++; };
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, removeItem: (k: string) => { delete store[k]; }, setItem: (k: string, v: string) => { if (fail !== 'no') throw new Error('QuotaExceededError'); store[k] = v; } });
  roster.data = emptyRoster(); useSlot(null); loadSave();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('in and out', () => {
  it('one character puts it in, another takes it out: the same piece, stored each time, nothing twice', () => {
    const it_ = piece(TOP, { lv: 3, fails: 2, new: true }); live(hero('甲', 'swordsman', piece(SWORD, { lv: 7, fails: 1 }), it_), hero('乙', 'gunner')); const was = all(kept()), worn = save.bag[save.worn.weapon];
    expect(stashPut(2, writeSaveToStorage)).toBe(true); expect(kept().stash).toEqual([it_]); expect(kept().slots[0]!.bag).toHaveLength(2); expect(all(kept())).toEqual(was);
    expect(stashPut(1, writeSaveToStorage)).toBe(true); expect(kept().stash.map((b) => [b.id, b.lv, b.fails])).toEqual([[TOP, 3, 2], [SWORD, 7, 1]]); expect(save.bag[save.worn.weapon]).toEqual(worn);
    loadSave(); expect(roster.data.stash).toHaveLength(2); useSlot(1); expect(save.name).toBe('乙');
    expect([canTake(0), canTake(1), canTake(2)]).toEqual([true, false, false]); // the level does not matter; a sword is no 枪手's
    expect(stashTake(1, writeSaveToStorage)).toBe(false); expect(stashTake(0, writeSaveToStorage)).toBe(true);
    expect(save.bag.at(-1)).toEqual(it_); expect(kept().slots[1]!.bag.at(-1)).toEqual(it_); expect(all(kept())).toEqual(was); loadSave(); expect(save.bag.at(-1)).toEqual(it_);
  });
  it('worn, locked or not there: stays', () => {
    live(hero('甲', 'swordsman', piece(TOP, { lock: true }))); const text = store[ROSTER_KEY];
    for (const i of [save.worn.weapon, 1, 2, -1]) expect(stashPut(i, writeSaveToStorage)).toBe(false);
    expect(store[ROSTER_KEY]).toBe(text); expect(roster.data.stash).toEqual([]);
  });
  it('the slots still name their pieces when one before them leaves', () => {
    const s = hero('甲', 'swordsman', piece(SWORD), piece(TOP)); s.worn = { ...s.worn, top: 2 }; live(s); expect(stashPut(1, writeSaveToStorage)).toBe(true);
    expect(save.bag[save.worn.top]!.id).toBe(TOP); expect(kept().slots[0]!.worn.top).toBe(1);
  });
  it('shown with two characters, or with something in it; deleting a character leaves it alone', () => {
    live(hero('甲', 'swordsman', piece(TOP))); expect(stashShown()).toBe(false); expect(stashPut(1, writeSaveToStorage)).toBe(true); expect(stashShown()).toBe(true);
    live(hero('甲', 'swordsman', piece(TOP)), hero('乙')); expect(stashShown()).toBe(true); stashPut(1, writeSaveToStorage); const was = kept().stash; expect(was).toHaveLength(1);
    removeSlot(0); storeRoster(); expect(kept().stash).toEqual(was); expect(kept().slots[0]).toBeNull(); removeSlot(1); storeRoster(); expect(stashShown()).toBe(true); expect(exportText()).toContain(JSON.stringify(was));
  });
  it('sorted and filtered as the bag is; a stored piece the game does not know is left out', () => {
    live(hero('甲')); roster.data.stash = [piece(TOP), piece(GUN), piece(SWORD)]; const l = roster.data.stash;
    expect(bagOrder('slot', 'all', l).slice(-1)).toEqual([0]); expect(bagOrder('slot', 'top', l)).toEqual([0]); expect(bagOrder('tier', 'weapon', l).sort()).toEqual([1, 2]);
    save.lv = 50; expect(bagOrder('slot', 'fits', l)).not.toContain(1); expect(bagOrder('slot', 'fits', l)).toContain(2);
    store[ROSTER_KEY] = JSON.stringify({ ...kept(), stash: [piece(TOP, { lv: 99 }), piece(9999), null, 5, { id: 'x' }] }); loadSave(); expect(roster.data.stash).toEqual([piece(TOP, { lv: DEFAULT_DATA.enhance.max })]);
  });
});

describe('it goes wrong halfway', () => {
  const both = (): string => JSON.stringify([save, roster.data]);
  it.each(['put', 'take'] as const)('%s: a full storage, one that throws, a crash before or after the writing: here all as before, there before or after, never one more or one less', (way) => {
    live(hero('甲', 'swordsman', piece(TOP, { lv: 2 }), piece(SWORD))); roster.data.stash = [piece(TOP, { fails: 4 })]; writeSaveToStorage(); const was = all(kept()), mem = both(), text = store[ROSTER_KEY];
    const go = (s: () => boolean): boolean => (way === 'put' ? stashPut(1, s) : stashTake(0, s));
    fail = 'full'; expect(go(writeSaveToStorage)).toBe(false); expect(store[ROSTER_KEY]).toBe(text); fail = 'no'; expect(both()).toBe(mem);
    expect(go(() => { throw new Error('crash'); })).toBe(false); expect(both()).toBe(mem); expect(store[ROSTER_KEY]).toBe(text);
    // the page is gone at that moment: what is stored is one of the two whole states
    expect(all(kept())).toEqual(was); loadSave(); expect(all(roster.data)).toEqual(was);
    let late = ''; expect(go(() => { const ok = writeSaveToStorage(); late = store[ROSTER_KEY]; return ok; })).toBe(true); store[ROSTER_KEY] = late; loadSave(); expect(all(roster.data)).toEqual(was); expect(roster.data.stash).toHaveLength(way === 'put' ? 2 : 0);
  });
});

describe('in a file', () => {
  it('goes along, and comes in beside what is here', () => {
    live(hero('甲', 'swordsman')); roster.data.stash = [piece(TOP, { lv: 1 })]; writeSaveToStorage(); const text = exportText(); expect(JSON.parse(text).stash).toHaveLength(1);
    live(hero('乙')); roster.data.stash = [piece(SWORD, { fails: 3 })]; writeSaveToStorage();
    expect(importText(text, storeRoster)).toEqual({ is: 'ok', n: 1 }); expect(roster.data.stash).toEqual([piece(SWORD, { fails: 3 }), piece(TOP, { lv: 1 })]); expect(kept().stash).toEqual(roster.data.stash); expect(kept().slots.slice(0, 2).map((s) => s!.name)).toEqual(['乙', '甲']);
  });
  it('a file from before there was one brings characters only', () => {
    live(hero('乙')); roster.data.stash = [piece(TOP)]; const { stash: _s, rev: _r, ...old } = { ...emptyRoster(), slots: [hero('甲')] };
    expect(importText(JSON.stringify({ ...old, v: 19 }), storeRoster)).toEqual({ is: 'ok', n: 1 }); expect(roster.data.stash).toEqual([piece(TOP)]);
  });
  it.each([['no save', '{"stash":[{"id":1}]}', 'bad'], ['no room', 'six', 'full'], ['a newer game\'s', JSON.stringify({ v: SAVE_VERSION + 1, slots: [], stash: [piece(TOP)] }), 'newer'], ['cannot be stored', 'one', 'unstored']])('%s: neither the cupboard nor anyone changes', (_n, text, is) => {
    live(hero('乙')); roster.data.stash = [piece(SWORD)]; writeSaveToStorage(); const was = JSON.stringify(roster.data), there = store[ROSTER_KEY], file = (n: number): string => JSON.stringify({ ...emptyRoster(), slots: Array.from({ length: n }, () => hero('丙')), stash: [piece(TOP)] });
    if (text === 'one') fail = 'full';
    expect(importText(text === 'six' ? file(6) : text === 'one' ? file(1) : text, storeRoster)).toEqual({ is }); expect(JSON.stringify(roster.data)).toBe(was); expect(store[ROSTER_KEY]).toBe(there); expect(save.name).toBe('乙');
  });
});

describe('what version 19 stored', () => {
  it('everybody as they were, an empty cupboard, its text kept', () => {
    const text = (JSON.parse(fs.readFileSync('tests/fixtures/saves/v19.json', 'utf8')) as { storage: Record<string, string> }).storage[ROSTER_KEY], was = JSON.parse(text); expect(was.v).toBe(19);
    store = { [ROSTER_KEY]: text }; loadSave(); expect(JSON.parse(JSON.stringify(save))).toEqual(was.slots[was.last]); expect([roster.data.stash, roster.data.rev]).toEqual([[], 0]); expect(store[BACKUP_KEY + '19']).toBe(text);
    writeSaveToStorage(); expect(kept()).toEqual({ ...was, v: SAVE_VERSION, stash: [], rev: 1 });
  });
});

describe('two pages', () => {
  /** What another page does meanwhile: opens what is stored, and stores something of its own. */
  const other = (gold: number): void => { const r = kept(); r.slots[0]!.gold = gold; r.rev++; store[ROSTER_KEY] = JSON.stringify(r); };
  it('this one stored, the other stored: this one never does again, and says so once', () => {
    live(hero('甲', 'swordsman', piece(TOP))); save.gold = 1; writeSaveToStorage(); expect(told).toBe(0); other(9999); const theirs = store[ROSTER_KEY];
    save.gold = 2; expect(writeSaveToStorage()).toBe(false); expect(stored).toEqual({ note: 'other', shut: true }); save.gold = 3; writeSaveToStorage(); writeSettings(); writeTimeAway(); rereadRoster();
    expect(stashPut(1, writeSaveToStorage)).toBe(false); expect(save.bag).toHaveLength(2); expect(importText(JSON.stringify({ ...emptyRoster(), slots: [hero('丙')] }), storeRoster)).toEqual({ is: 'unstored' });
    expect(store[ROSTER_KEY]).toBe(theirs); expect(told).toBe(1); loadSave(); expect([stored.shut, stored.note, save.gold]).toEqual([false, null, 9999]); save.gold++; expect(writeSaveToStorage()).toBe(true);
  });
  it('the other page still runs the program before this one (no `rev`): its writes count, its play time alone does not', () => {
    const text = (JSON.parse(fs.readFileSync('tests/fixtures/saves/v19.json', 'utf8')) as { storage: Record<string, string> }).storage[ROSTER_KEY];
    const then = (f: (r: Roster) => void): string => { store = { [ROSTER_KEY]: text }; loadSave(); const r = JSON.parse(text) as Roster; f(r); return store[ROSTER_KEY] = JSON.stringify(r); };
    const theirs = then((r) => { r.slots[0]!.gold = 424242; r.at[0] += 1000; }); save.gold++; expect(writeSaveToStorage()).toBe(false); expect(store[ROSTER_KEY]).toBe(theirs); expect([told, stored.note]).toEqual([1, 'other']);
    then((r) => { r.slots[0]!.time = (r.slots[0]!.time ?? 0) + 60; }); save.gold++; expect(writeSaveToStorage()).toBe(true); expect(told).toBe(1); expect(kept().rev).toBe(1);
  });
  it('静音 on the title of the one left open does not put the old characters back', () => { live(hero('甲')); other(500); save.mute = true; writeSettings(); expect(kept().slots[0]!.gold).toBe(500); expect(told).toBe(1); });
  it('both opened on an empty browser: the first to store wins', () => { save.started = true; store[ROSTER_KEY] = JSON.stringify({ ...emptyRoster(), slots: [hero('先来的')], rev: 1 }); expect(writeSaveToStorage()).toBe(false); expect(kept().slots[0]!.name).toBe('先来的'); });
  it('alone: every write counts up, one that changes nothing is none, never said', () => {
    live(hero('甲', 'swordsman', piece(TOP))); const n = kept().rev;
    for (let i = 1; i <= 5; i++) { save.gold++; expect(writeSaveToStorage()).toBe(true); expect(kept().rev).toBe(n + i); }
    const t = store[ROSTER_KEY]; expect(writeSaveToStorage()).toBe(true); expect(store[ROSTER_KEY]).toBe(t); writeSettings(); writeTimeAway(); rereadRoster(); save.gold++; writeSaveToStorage(); loadSave(); save.gold++; writeSaveToStorage();
    fail = 'full'; save.gold++; expect(writeSaveToStorage()).toBe(false); fail = 'no'; expect(writeSaveToStorage()).toBe(true); expect(told).toBe(0); expect(stored).toEqual({ note: null, shut: false }); expect(kept().rev).toBe(roster.data.rev);
  });
  it('a page only being left (its play time) does not stop the other', () => {
    live(hero('甲')); const r = kept(); r.slots[0] = { ...r.slots[0]!, time: 60 }; store[ROSTER_KEY] = JSON.stringify(r); save.gold = 7; expect(writeSaveToStorage()).toBe(true); expect(told).toBe(0);
  });
});

it('the words are written in “M8 用的文案”', () => {
  const M8 = fs.readFileSync('docs/STORY.md', 'utf8').split('## M8 用的文案')[1].split('\n## ')[0];
  for (const w of [...Object.values(TXT.stash), ...TXT.saveOther, `按钮：${TXT.ui.stash}`]) expect(M8).toContain(w);
});
