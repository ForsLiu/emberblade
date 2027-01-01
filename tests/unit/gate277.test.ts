// BACKLOG 277 (SPEC M9 验收·自动 · 第二段): a 剑士, a 枪手 and a 魔法师 the older games stored, in one list: going round them leaves each
// as it was, and what the file of v1.1.0 (save version 20) holds comes in beside a 魔法师.
import { it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { CLASSES } from '../../src/logic/classes';
import { clone, DEFAULT_DATA, SLOTS } from '../../src/logic/data';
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

it('at Lv40, and every other level: as many pieces of every slot and grade to find for the five classes (those of the 刺客 since BACKLOG 310, those of the 骑士 329; what belongs to his branches: 338 to 340), with no branch and with any of theirs', () => {
  const E = DEFAULT_DATA.equipment, C = CLASSES.filter((c) => c.open === true); expect(C.map((c) => c.id)).toEqual(['swordsman', 'gunner', 'mage', 'assassin', 'knight']);
  const n = (cls: string, b: string | null, lv: number, t: number, slot: string): number => E.filter((q) => q.lv === lv && q.tier === t && q.slot === slot && (!q.cls || q.cls === cls) && (!q.branch || q.branch === b)).length;
  let own = 0;
  for (const lv of new Set(E.map((q) => q.lv))) for (const slot of SLOTS) for (const t of [0, 1, 2, 3, 4]) {
    const plain = n('swordsman', null, lv, t, slot), branch = n('swordsman', 'blood', lv, t, slot); own += branch - plain;
    for (const c of C) { expect(n(c.id, null, lv, t, slot), `${c.id} Lv${lv} ${slot} ${t}`).toBe(plain); if (c.id !== 'knight' /* his branches' own: BACKLOG 338 to 340 */) for (const b of c.branches) expect(n(c.id, b, lv, t, slot), `${b} Lv${lv} ${slot} ${t}`).toBe(branch); }
  }
  expect(own).toBeGreaterThan(0); // each branch has pieces of its own, and they were counted
});
