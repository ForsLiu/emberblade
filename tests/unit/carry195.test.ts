// BACKLOG 195 (SPEC M7 9., 验收·导出导入): a file's characters go into the empty slots only, upgraded first; a file that is no
// save, does not fit or is a newer game's changes nothing.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { exportText, importText } from '../../src/logic/carry';
import { emptyRoster, newInSlot, roster, storeCurrent, useSlot, type Roster } from '../../src/logic/roster';
import { SAVE_VERSION } from '../../src/logic/saveVersion';
import { newSave, save, type Save } from '../../src/logic/state';
import { loadSave, rereadRoster, ROSTER_KEY, storeRoster, stored } from '../../src/ui/persist';
import { TXT } from '../../src/logic/text';

const hero = (name: string, more: Partial<Save> = {}): Save => ({ ...newSave(), started: true, name, ...more });
/** A roster with these characters, slot by slot. */
const with_ = (...slots: (Save | null)[]): Roster => { const r = emptyRoster(); slots.forEach((s, i) => { r.slots[i] = s; r.at[i] = s ? 100 + i : 0; }); r.last = slots.findIndex(Boolean); if (r.last < 0) r.last = null; return r; };
const names = () => roster.data.slots.map((s) => s?.name ?? null);
let store: Record<string, string>, full: boolean;
beforeEach(() => {
  store = {}; full = false;
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, removeItem: (k: string) => { delete store[k]; }, setItem: (k: string, v: string) => { if (full) throw new Error('QuotaExceededError'); store[k] = v; } });
  roster.data = emptyRoster(); useSlot(null); loadSave();
});
afterEach(() => { vi.unstubAllGlobals(); });
const live = (r: Roster): void => { roster.data = r; useSlot(r.last); storeRoster(); };

describe('a file that fits', () => {
  it('into an empty browser: every character the same, the same one to 继续 with', () => {
    live({ ...with_(hero('甲', { gold: 5 }), null, hero('乙', { gold: 7, branch: 'blood' })), last: 2 }); const text = exportText(), was = roster.data;
    store = {}; loadSave(); expect(names()).toEqual([null, null, null, null, null, null]);
    expect(importText(text, storeRoster)).toEqual({ is: 'ok', n: 2 });
    expect(roster.data.slots.slice(0, 3)).toEqual([was.slots[0], was.slots[2], null]); expect(roster.data.at.slice(0, 3)).toEqual([100, 102, 0]);
    expect([roster.data.last, roster.cur, save.name, save.gold]).toEqual([1, 1, '乙', 7]);
    const kept = JSON.stringify(roster.data); expect(store[ROSTER_KEY]).toBe(kept); loadSave(); expect(JSON.stringify(roster.data)).toBe(kept);
  });
  it('beside others: nobody moved or changed, the live one stays, the file\'s settings stay in the file', () => {
    const text = JSON.stringify({ ...with_(hero('丙'), hero('丁')), mute: true, settings: { vol: { music: 0 }, keys: {} } });
    live(with_(null, hero('甲', { gold: 9 }), null, hero('乙'))); const was = JSON.parse(JSON.stringify(roster.data)) as Roster;
    expect(importText(text, storeRoster)).toEqual({ is: 'ok', n: 2 }); expect(names()).toEqual(['丙', '甲', '丁', '乙', null, null]);
    expect([roster.data.slots[1], roster.data.slots[3], roster.data.last, roster.data.mute, roster.data.settings]).toEqual([was.slots[1], was.slots[3], 1, false, was.settings]);
    expect([roster.cur, save.name, save.gold, save.mute]).toEqual([1, '甲', 9, false]);
  });
  it('one still being made does not count, and does not write over the one that took its slot', () => {
    newInSlot(0); save.name = '半个'; storeCurrent(1); expect(names()[0]).toBe('半个');
    expect(importText(JSON.stringify(with_(hero('甲'))), storeRoster)).toEqual({ is: 'ok', n: 1 }); storeCurrent(2);
    expect(names()).toEqual(['甲', null, null, null, null, null]);
    expect(importText(JSON.stringify(with_({ ...newSave(), name: '半个' })), storeRoster)).toEqual({ is: 'ok', n: 0 }); expect(names()[1]).toBeNull();
  });
  it.each(['M1', 'M2', 'M3', 'M3.5', 'M3.6', 'M4', 'M5', 'M5.5', 'M6', 'v1', 'v2', 'v3', 'v4', 'v19', 'v20', 'v22', 'v23', 'v37', 'v39'])('what %s stored, as a file: the same as opening the game with it', (f) => {
    const { storage } = JSON.parse(fs.readFileSync(`tests/fixtures/saves/${f}.json`, 'utf8')) as { storage: Record<string, string> };
    Object.assign(store, storage); loadSave(); const slots = JSON.stringify(roster.data.slots.filter((s) => s?.started)), one = { ...JSON.parse(JSON.stringify(save)), mute: false }; // (静音 is the machine's: it stays behind)
    store = {}; loadSave(); const r = importText(storage[ROSTER_KEY] ?? storage['ember-trial-save'], storeRoster);
    expect(r).toEqual({ is: 'ok', n: JSON.parse(slots).length }); expect(JSON.stringify(roster.data.slots.filter(Boolean))).toBe(slots); expect(JSON.parse(JSON.stringify(save))).toEqual(one); expect(JSON.parse(store[ROSTER_KEY]).v).toBe(SAVE_VERSION);
  });
});

it('another tab stored something since: that is what the file goes beside, and what is exported', () => {
  live(with_(hero('甲', { gold: 1 }))); const other = with_(hero('甲', { gold: 999 }), hero('新来的')); store[ROSTER_KEY] = JSON.stringify(other);
  rereadRoster(); expect(exportText()).toBe(JSON.stringify(other)); expect([roster.cur, save.gold]).toEqual([0, 999]);
  expect(importText(JSON.stringify(with_(hero('乙'))), storeRoster)).toEqual({ is: 'ok', n: 1 });
  const now = JSON.parse(store[ROSTER_KEY]) as Roster; expect(now.slots.slice(0, 4).map((s) => s && [s.name, s.gold])).toEqual([['甲', 999], ['新来的', 0], ['乙', 0], null]);
  full = true; store = {}; rereadRoster(); expect(names().filter(Boolean)).toHaveLength(3); // nothing stored to read: what this page has stays
});

describe('a file that does not', () => {
  const six = [1, 2, 3, 4, 5, 6].map((n) => hero(String(n)));
  it.each([
    ['not JSON', '{"slots":[', 'bad'], ['an empty file', '', 'bad'], ['null', 'null', 'bad'], ['another JSON', '{"name":"x","version":"1.0.0"}', 'bad'], ['a list', '[1]', 'bad'],
    ['slots of something else', '{"v":2,"slots":[{"a":1}]}', 'bad'], ['one good, one not', JSON.stringify({ v: 2, slots: [hero('丙'), 5] }), 'bad'],
    ['fields that are nonsense: repaired as it is put to use', JSON.stringify({ v: 2, slots: [hero('丙'), { ...hero('丁'), buyback: [null], fresh: 5, mats: 3, bar: 7, flags: 3, pity: 4, forgot: 1, forgotLog: { length: -1 }, uses: 'x', well: { best: 0, open: 1, dug: 5 }, endings: 6 }] }), null],
    ['a newer game\'s', JSON.stringify({ v: SAVE_VERSION + 1, heroes: [] }), 'newer'], ['more than fit', JSON.stringify(with_(...six)), 'full'], ['more than any game holds', JSON.stringify({ v: 2, slots: [...six, hero('7')] }), 'full'],
  ])('%s', (_n, text, is) => {
    live(with_(hero('甲', { gold: 3 }))); const was = JSON.stringify(roster.data), kept = store[ROSTER_KEY], r = importText(text, storeRoster);
    if (is === null && r.is === 'ok') { expect(save.name).toBe('甲'); return; } // (repaired as it is put to use: just as good)
    expect(r).toEqual({ is: is ?? 'bad' }); expect(JSON.stringify(roster.data)).toBe(was); expect(store[ROSTER_KEY]).toBe(kept); expect([roster.cur, save.name, save.gold]).toEqual([0, '甲', 3]);
  });
  it('a character the game breaks on: as before, the live one too', () => {
    live(with_(hero('甲', { gold: 3 }))); const was = JSON.stringify(roster.data), kept = store[ROSTER_KEY], real = JSON.stringify;
    const spy = vi.spyOn(JSON, 'stringify').mockImplementation((v, ...r) => { if ((v as Save | null)?.name === '坏') throw new Error('broken'); return real(v, ...(r as [])); }); // (useSlot copies the slot first)
    const r = importText(real(with_(hero('乙'), hero('坏'))), storeRoster); spy.mockRestore();
    expect(r).toEqual({ is: 'bad' }); expect(JSON.stringify(roster.data)).toBe(was); expect(store[ROSTER_KEY]).toBe(kept); expect([roster.cur, save.name, save.gold]).toEqual([0, '甲', 3]);
  });
  it('fits, but cannot be stored: as before', () => {
    live(with_(hero('甲'))); const was = JSON.stringify(roster.data); full = true;
    expect(importText(JSON.stringify(with_(hero('乙'))), storeRoster)).toEqual({ is: 'unstored' }); expect(JSON.stringify(roster.data)).toBe(was); expect(stored.note).toBe('blocked'); expect(save.name).toBe('甲');
  });
});

it('the words are written in “M7 用的文案·存档”', () => {
  const said = fs.readFileSync('docs/STORY.md', 'utf8').split('## M7 用的文案')[1].split('### 存档')[1].split('\n### ')[0], R = TXT.roster;
  for (const w of [R.out, R.in, R.gave, R.took, R.notSave, R.noRoom]) expect(said).toContain(w);
});
