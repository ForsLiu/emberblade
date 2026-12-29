// BACKLOG 148 (SPEC M5.5 4., docs/STORY.md 百星井（落星镇）, 井里的 HUD 和提示): the 百星井 panel's rows and 老霍克's first
// line, and the run's floor end in play — the 井灯 lit only where it should be, standing a full `dig.lamp` second in its
// light goes home (walking out starts over), the 井口 takes the hero to the next floor with the floor number right, and
// the cage's sink keeps the hero from acting no longer than 0.6 s (counted in maxLock like any lock).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { setBot } from '../../src/logic/bot';
import { skipToWave, startWell, tick } from '../../src/logic/flow';
import { runStats } from '../../src/logic/stats';
import { rooms } from '../../src/logic/rooms';
import { STORY } from '../../src/logic/story';
import { TXT } from '../../src/logic/text';
import { STEP } from '../../src/logic/consts';
import { fixWell, floorCleared, hockKey, hockLine, inLight, lastFloor, lastRoomStep, wellLock, wellOpen, wellRows, wellShown, type WellRun } from '../../src/logic/well';
import type { WellMode } from '../../src/logic/wellGen';

const CH1 = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')) as Record<string, unknown>;
const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const DT = 1 / 60;
const G = DEFAULT_DATA.well.gear;

function load(fix: Record<string, unknown>): void {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(fix));
  if (!('well' in fix)) delete (save as { well?: unknown }).well; // as roster.ts useSlot (BACKLOG 167)
  fixSave();
  for (const k in inp.held) inp.held[k] = false;
}
let shown = 0;
beforeEach(() => { hooks.writeSave = () => {}; shown = 0; hooks.showResult = () => { shown++; }; setBot(false); fixSeed(11); });
afterEach(() => { hooks.showResult = () => {}; fixSeed(null); game.well = null; game.mode = 'title'; });

/** Clears the room being played (its waves gone, as if fought). */
const clearRoom = (): void => skipToWave(99);
/** Puts the hero at (x, y) on the floor. */
const standAt = (x: number, y = W.hero!.y): void => { Object.assign(W.hero!, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle' }); };
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(DT); };
/** Starts a run and clears the floor's last room (a `short` run has only that room). */
function endOfFloor(mode: WellMode, start = 1): WellRun {
  startWell(mode, 5, start, true); clearRoom();
  return game.well!;
}

describe('the 百星井 panel (落星镇)', () => {
  it('the button and the rows: 巡井 once 拜过师, 捞星 and 探底 once `well.open`, with their lock notes', () => {
    load({ ...CH1, branch: null });
    expect(wellShown()).toBe(false);
    expect(wellLock('rogue')).toBe(TXT.select.needBranch);
    load(CH1);
    expect(wellShown()).toBe(true);
    expect(wellOpen('rogue')).toBe(true); expect(wellOpen('dig')).toBe(false); expect(wellOpen('abyss')).toBe(false);
    expect(wellRows().map((r) => [r.name, r.sub, r.lock])).toEqual([
      ['巡井', '五层，打完一层吸一团残光，出井就散。', null], ['捞星', '掉得最好。站到灯下带回来才算数，倒下全丢。', '冬至夜以后'], ['探底', '没人摸到过井底。每 5 层有一只箱子。', '冬至夜以后'],
    ]);
    load(CH2);
    expect(wellRows().every((r) => r.lock === null)).toBe(true);
  });

  it('老霍克\'s first line: well.best > well.deep > well.first', () => {
    load(CH1);
    expect(hockKey()).toBe('well.first'); expect(hockLine()).toBe(STORY.lines['well.first'][1]);
    load(CH2);
    expect(hockKey()).toBe('well.deep');
    save.well.best = DEFAULT_DATA.well.abyss.start - 1; expect(hockKey()).toBe('well.deep');
    save.well.best = DEFAULT_DATA.well.abyss.start; expect(hockKey()).toBe('well.best');
    expect(hockLine()).toBe('第 10 层？我当年只下到第三层。');
    // the order holds before 已通关 too: a record of 10 wins over well.first (it cannot happen in play, but the rule is the order)
    load({ ...CH1, well: { runs: 1, best: 12, dig: 0 } });
    expect(hockKey()).toBe('well.best');
  });

  it('the save\'s record: an M5 save reads in as 0s; bad entries are dropped', () => {
    const s = { ...newSave() } as Record<string, unknown>; delete s.well;
    fixWell(s as never); expect(s.well).toEqual({ runs: 0, best: 0, dig: 0, open: false });
    const t = { ...newSave(), well: { runs: 2, best: -1, dig: 1.5 } };
    fixWell(t as never); expect(t.well).toEqual({ runs: 2, best: 0, dig: 0, open: false });
    // before BACKLOG 167 there was no `open`: open when 观星台 was beaten; once written, what it says holds
    const u = { ...newSave(), beat: true, well: { runs: 2, best: 3, dig: 1 } };
    fixWell(u as never); expect(u.well).toEqual({ runs: 2, best: 3, dig: 1, open: true });
    const v = { ...newSave(), beat: true }; fixWell(v as never); expect(v.well.open).toBe(false);
  });
});

describe('the floor end in play', () => {
  it('the 井灯 lights only where it should: 巡井 only on its last floor, 捞星 and 探底 every floor; the cage where there is a next floor', () => {
    load(CH2);
    for (let d = 1; d <= 5; d++) {
      const r = endOfFloor('rogue', d);
      expect([d, r.lit, r.cage]).toEqual([d, d === 5, d < 5]);
      expect(lastFloor(r)).toBe(d === 5);
    }
    for (const m of ['dig', 'abyss'] as const) for (const d of [1, 4, 9]) { const r = endOfFloor(m, d); expect([m, d, r.lit, r.cage]).toEqual([m, d, true, true]); }
    // before the last room is cleared: dark, no cage
    startWell('dig', 5, 1, true);
    expect([game.well!.lit, game.well!.cage]).toEqual([false, false]);
    expect(game.doorOpen).toBe(false);
    clearRoom(); expect(game.doorOpen).toBe(false); // no door in the well's last room
  });

  it('standing in the lit light a full second goes home; walking out clears the progress; an unlit lamp does nothing', () => {
    load(CH2);
    let r = endOfFloor('dig');
    standAt(G.lampX, G.lampY);
    expect(inLight(W.hero!.x, W.hero!.y, 0)).toBe(true);
    steps(30); expect(r.stand).toBeGreaterThan(0.45); expect(shown).toBe(0);
    standAt(G.lampX + G.lampR + 10, G.lampY); steps(1); expect(r.stand).toBe(0); // out of the light: from the start again
    standAt(G.lampX, G.lampY); steps(55); expect(shown).toBe(0); expect(game.mode).toBe('play');
    steps(10); expect(shown).toBe(1); expect(game.mode).toBe('result');
    // 巡井's first floor: the lamp stays dark, standing there does nothing
    r = endOfFloor('rogue', 1);
    standAt(G.lampX, G.lampY); steps(120);
    expect(r.lit).toBe(false); expect(r.stand).toBe(0); expect(game.mode).toBe('play');
  });

  it('struck down in the light: lying, getting up and staggering do not count; on their feet again, a full second from the start (BACKLOG 279)', () => {
    load(CH2);
    for (const [mode, d] of [['rogue', 5], ['dig', 1], ['abyss', 1]] as const) for (const state of ['hurt', 'air', 'down', 'getup'] as const) {
      const r = endOfFloor(mode, d), before = shown; standAt(G.lampX, G.lampY); steps(30); expect(r.stand).toBeGreaterThan(0.45);
      const at = { x: G.lampX, y: G.lampY, z: 0 }; for (let i = 0; i < 90; i++) expect(lastRoomStep(r, { ...at, state }, STEP)).toBeNull(); expect(r.stand, state).toBe(0);
      let n = 1; while (lastRoomStep(r, { ...at, state: 'idle' }, STEP) !== 'home') n++; expect(n).toBe(60); expect(shown).toBe(before);
    }
    // for real: knocked down where the lamp is, the last enemy gone the same moment
    const r = endOfFloor('abyss'), before = shown; standAt(G.lampX, G.lampY); Object.assign(W.hero!, { state: 'down', st: 0, move: null, vx: 0 });
    let lay = 0; while (W.hero!.state !== 'idle' && lay < 200) { steps(1); lay++; if (W.hero!.state !== 'idle') expect(r.stand).toBe(0); }
    expect(lay).toBeGreaterThan(50); steps(55); expect(shown).toBe(before); steps(10); expect(shown).toBe(before + 1);
  });

  it('the 井口 takes the hero down one floor; the sink locks the hero no longer than 0.6 s and counts in maxLock', () => {
    load(CH1);
    startWell('rogue', 5, 1, false);
    expect(rooms().length).toBe(DEFAULT_DATA.well.rooms);
    // the first rooms open their door as in a dungeon
    clearRoom(); expect(game.doorOpen).toBe(true);
    const r = game.well!;
    for (let d = 1; d < 5; d++) {
      game.room = rooms().length - 1; game.wave = -1; clearRoom();
      expect(r.cage).toBe(true);
      const hp = W.hero!.hp;
      standAt(G.shaftX); steps(1);
      expect(r.sink).toBeGreaterThan(0);
      let n = 0; while (r.d === d && n < 600) { tick(DT); n++; }
      expect(r.d).toBe(d + 1);
      expect(n * DT).toBeLessThanOrEqual(0.6 + 1e-9);
      expect(game.room).toBe(0); expect(W.hero!.hp).toBe(hp); // HP carried down
      expect(game.banner?.text).toBe(`第 ${d + 1} 层`);
    }
    const lock = runStats().maxLock;
    expect(lock).toBeGreaterThan(0); expect(lock).toBeLessThanOrEqual(0.6 + 1e-9);
    // 巡井's floor 5: no cage, the lamp lit
    game.room = rooms().length - 1; game.wave = -1; clearRoom();
    expect([r.lit, r.cage]).toEqual([true, false]);
    standAt(G.shaftX); steps(5); expect(r.sink).toBe(0); expect(r.d).toBe(5);
  });

  it('the floor\'s numbers are on its monsters and its difficulty on the run; 探底 records its deepest floor', () => {
    load(CH2);
    startWell('abyss', 3, 1, true); steps(90);
    const L1 = game.well!.floor.level, m1 = W.ents.find((e) => e.kind !== 'prop' && !e.dead)!;
    expect(m1.lv).toBe(L1.lv); expect(game.diff).toBe(L1.diff);
    // BACKLOG 156 (SPEC M5.5 8.): only a floor whose last room is cleared counts (148 counted it on entering)
    expect(save.well.best).toBe(0);
    floorCleared(game.well!); expect(save.well.best).toBe(1);
    startWell('abyss', 3, 7, true); steps(90);
    const L7 = game.well!.floor.level, m7 = W.ents.find((e) => e.kind !== 'prop' && !e.dead)!;
    expect(m7.lv).toBe(L7.lv); expect(L7.lv).toBeGreaterThan(L1.lv); expect(game.diff).toBe(L7.diff); expect(m7.maxHp).toBeGreaterThan(m1.maxHp);
    expect(save.well.best).toBe(1);
    expect(save.well.runs).toBe(2);
    floorCleared(game.well!); expect(save.well.best).toBe(7);
    floorCleared(game.well!); // a floor ending twice changes nothing
    expect(game.well!.lit).toBe(true); expect(save.well.best).toBe(7);
  });
});
