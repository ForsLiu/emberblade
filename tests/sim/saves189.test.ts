// BACKLOG 189 (SPEC M7 验收·存档): the saves the game itself stored at the end of each milestone (tests/fixtures/saves/, each says
// which commit wrote it and how) load as what they were; loading twice gives the same; and each one fights on.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { SLOTS } from '../../src/logic/schema';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, nextWave, tick } from '../../src/logic/flow';
import { setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { emptyRoster, roster } from '../../src/logic/roster';
import { SAVE_VERSION } from '../../src/logic/saveVersion';
import { BACKUP_KEY, loadSave, OLD_SAVE_KEY, ROSTER_KEY, stored, writeSaveToStorage } from '../../src/ui/persist';
import { WANT } from './saves189.want';

const names = Object.keys(WANT) as (keyof typeof WANT)[];
let store: Record<string, string>;
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); store = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
  Object.assign(game, { god: false, frozen: false, stepN: 0, showBoxes: false, dungeon: 0, dojo: null, train: null });
  hooks.writeSave = () => {}; hooks.showResult = () => {}; hooks.showGameOver = () => {};
  roster.data = emptyRoster(); roster.cur = null; Object.assign(save, newSave()); fixSeed(189);
});
afterEach(() => { setBot(false); fixSeed(null); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const load = (n: string): Record<string, string> => { const { storage } = JSON.parse(fs.readFileSync(`tests/fixtures/saves/${n}.json`, 'utf8')); Object.assign(store, storage); loadSave(); return storage; };
/** Every number in `v` that is not one (JSON writes those as null, so the live save is looked at). */
function notNumbers(v: unknown, at = ''): string[] {
  if (typeof v === 'number') return Number.isFinite(v) ? [] : [at];
  return v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => notNumbers(x, `${at}.${k}`)) : [];
}
/** The live save in the terms of the table. */
const seen = () => ({
  name: save.name, cls: save.cls, branch: save.branch, lv: save.lv, exp: save.exp, gold: save.gold, mats: save.mats, bag: save.bag.length,
  lvs: save.bag.flatMap((b) => (b.lv ? [[b.id, b.lv]] : [])), worn: SLOTS.map((k) => save.bag[save.worn[k]]?.id ?? -1), cleared: save.cleared,
  lit: Object.keys(save.flags.rescued).sort(), diff: save.diff, pity: save.pity, done: [save.finished, save.beat, save.over], endings: save.endings, well: save.well,
});

it('all nine milestones are there', () => {
  expect(names).toEqual(['M1', 'M2', 'M3', 'M3.5', 'M3.6', 'M4', 'M5', 'M5.5', 'M6']);
  expect(fs.readdirSync('tests/fixtures/saves').filter((f) => /^M.*\.json$/.test(f)).sort()).toEqual(names.map((n) => `${n}.json`).sort());
});

describe.each(names)('%s', (n) => {
  it('loads as what it was, the same twice, the original text kept', () => {
    const was = load(n); expect(stored).toEqual({ note: null, shut: false });
    expect(seen()).toEqual(WANT[n]); expect(notNumbers(save)).toEqual([]);
    expect([save.time, save.timeEnd]).toEqual([null, null]); // not counted from their start (BACKLOG 190)
    const once = JSON.stringify(save), key = was[ROSTER_KEY] ? BACKUP_KEY + '0' : OLD_SAVE_KEY;
    writeSaveToStorage(); expect(JSON.parse(store[ROSTER_KEY]).v).toBe(SAVE_VERSION); expect(store[key]).toBe(was[ROSTER_KEY] ?? was[OLD_SAVE_KEY]);
    loadSave(); expect(JSON.stringify(save)).toBe(once); expect(store[key]).toBe(was[ROSTER_KEY] ?? was[OLD_SAVE_KEY]);
  });
  it('fights on for ten seconds', () => {
    const err = vi.spyOn(console, 'error'); load(n);
    game.dungeon = Math.min(save.cleared, 9); resetRun(); nextWave(); setBot(true, 'fast');
    for (let i = 0; i < 600; i++) tick(STEP);
    expect(Object.values(runStats().moves).reduce((a, m) => a + m.uses, 0)).toBeGreaterThan(5); expect(notNumbers(save)).toEqual([]); expect(notNumbers({ ...W.hero, cds: W.hero!.cds })).toEqual([]);
    expect(err).not.toHaveBeenCalled();
  });
});
