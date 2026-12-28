// BACKLOG 277 (SPEC M9 验收·自动 · 第二段): a 剑士, a 枪手 and a 魔法师 the older games stored, in one list: going round them leaves each
// as it was, and what the file of v1.1.0 (save version 20) holds comes in beside a 魔法师.
import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { newSave, save, W } from '../../src/logic/state';
import { emptyRoster, roster, useSlot } from '../../src/logic/roster';
import { exportText, importText } from '../../src/logic/carry';
import { loadSave, ROSTER_KEY, storeRoster, writeSaveToStorage } from '../../src/ui/persist';

let store: Record<string, string>;
const text = (f: string): string => (JSON.parse(fs.readFileSync(`tests/fixtures/saves/${f}.json`, 'utf8')) as { storage: Record<string, string> }).storage[ROSTER_KEY];
const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); store = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
  roster.data = emptyRoster(); roster.cur = null; Object.assign(save, newSave());
});
afterEach(() => { vi.unstubAllGlobals(); });

it('v1.1.0\'s file beside the 魔法师 of version 23: the three classes, each its own however often they are swapped', () => {
  store[ROSTER_KEY] = text('v23'); loadSave(); expect(importText(text('v20'), storeRoster)).toEqual({ is: 'ok', n: 2 });
  const at = roster.data.slots.flatMap((s, i) => (s ? [i] : [])), cls = at.map((i) => roster.data.slots[i]!.cls);
  expect([...cls].sort()).toEqual(['gunner', 'mage', 'mage', 'swordsman']);
  const seen = at.map((i) => { useSlot(i); return plain(save); }); expect(seen.map((s) => s.cls)).toEqual(cls);
  for (let n = 0; n < 3; n++) at.forEach((i, k) => { useSlot(i); expect(plain(save), `${n}: slot ${i}`).toEqual(seen[k]); writeSaveToStorage(); loadSave(); expect(plain(save)).toEqual(seen[k]); });
  // one of each class earns something: the others do not
  for (const c of ['gunner', 'mage', 'swordsman']) {
    const k = cls.indexOf(c as (typeof cls)[number]); useSlot(at[k]); save.gold += 77; writeSaveToStorage(); seen[k].gold += 77;
    at.forEach((i, j) => { useSlot(i); expect(plain(save), `${c} earned, slot ${i}`).toEqual(seen[j]); });
  }
  // out as one file and into an empty browser: the same four
  const all = exportText(), were = plain(roster.data.slots.filter(Boolean)); store = {}; roster.data = emptyRoster(); useSlot(null); loadSave();
  expect(importText(all, storeRoster)).toEqual({ is: 'ok', n: 4 }); expect(plain(roster.data.slots.filter(Boolean))).toEqual(were);
});
