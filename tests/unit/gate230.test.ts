// BACKLOG 230 (SPEC M8 验收·自动 · 第二段): a 剑士 and a 枪手 the older games stored, in one list: going from one to the other and
// back leaves each as it was, and what the file of v1.0.0 (save version 3) holds comes in beside a 枪手.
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

it('v1.0.0\'s file beside a 枪手 of version 19: both there, and each its own however often they are swapped', () => {
  store[ROSTER_KEY] = text('v19'); loadSave(); expect([save.cls, save.branch]).toEqual(['gunner', 'cannon']);
  expect(importText(text('v3'), storeRoster)).toEqual({ is: 'ok', n: 1 });
  const at = roster.data.slots.flatMap((s, i) => (s ? [i] : [])); expect(at).toHaveLength(2); expect(at.map((i) => roster.data.slots[i]!.cls).sort()).toEqual(['gunner', 'swordsman']);
  const seen = at.map((i) => { useSlot(i); return plain(save); });
  for (let n = 0; n < 3; n++) at.forEach((i, k) => { useSlot(i); expect(plain(save), `${n}: slot ${i}`).toEqual(seen[k]); writeSaveToStorage(); loadSave(); expect(plain(save)).toEqual(seen[k]); });
  // one of them earns something: the other does not
  useSlot(at[0]); save.gold += 77; writeSaveToStorage(); useSlot(at[1]); expect(plain(save)).toEqual(seen[1]); useSlot(at[0]); expect(save.gold).toBe(seen[0].gold + 77);
  // out as one file and into an empty browser: the same two
  const all = exportText(), were = plain(roster.data.slots.filter(Boolean)); store = {}; roster.data = emptyRoster(); useSlot(null); loadSave();
  expect(importText(all, storeRoster)).toEqual({ is: 'ok', n: 2 }); expect(plain(roster.data.slots.filter(Boolean))).toEqual(were);
});
