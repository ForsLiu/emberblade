// BACKLOG 310 (SPEC M10 验收·自动 · 第二段): gate277.test.ts's check with the 刺客 of version 40: one of each of the four classes in one list, going round
// them leaves each as it was; and the file v1.2.0 wrote (save version 37) comes in beside the 刺客.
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

it('v1.2.0\'s file beside the 刺客 of version 40: the four classes, each its own however often they are swapped', () => {
  store[ROSTER_KEY] = text('v40'); loadSave(); expect(importText(text('v37'), storeRoster)).toEqual({ is: 'ok', n: 3 });
  const at = roster.data.slots.flatMap((s, i) => (s ? [i] : [])), cls = at.map((i) => roster.data.slots[i]!.cls), stash = plain(roster.data.stash);
  expect([...cls].sort()).toEqual(['assassin', 'assassin', 'gunner', 'mage', 'swordsman']); expect(stash).toHaveLength(5);
  const seen = at.map((i) => { useSlot(i); return plain(save); }); expect(seen.map((s) => s.cls)).toEqual(cls);
  for (let n = 0; n < 3; n++) at.forEach((i, k) => { useSlot(i); expect(plain(save), `${n}: slot ${i}`).toEqual(seen[k]); writeSaveToStorage(); loadSave(); expect(plain(save)).toEqual(seen[k]); });
  // one of each class earns something: the others do not
  for (const c of ['assassin', 'gunner', 'mage', 'swordsman']) {
    const k = cls.indexOf(c as (typeof cls)[number]); useSlot(at[k]); save.gold += 77; writeSaveToStorage(); seen[k].gold += 77;
    at.forEach((i, j) => { useSlot(i); expect(plain(save), `${c} earned, slot ${i}`).toEqual(seen[j]); });
  }
  // out as one file and into an empty browser: the same five, 公会仓库 with them
  const all = exportText(), were = plain(roster.data.slots.filter(Boolean)); store = {}; roster.data = emptyRoster(); useSlot(null); loadSave();
  expect(importText(all, storeRoster)).toEqual({ is: 'ok', n: 5 }); expect(plain(roster.data.slots.filter(Boolean))).toEqual(were); expect(plain(roster.data.stash)).toEqual(stash);
});
