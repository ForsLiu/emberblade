// BACKLOG 159: 百星井's result rating goes by the floor (time and damage per floor cleared, not the whole run's), and the
// combo count is off the screen while the cage sinks, during the 夜雾's show and once the run is over.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { rating, resetRun, skipToWave, startWell, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { comboShown } from '../../src/logic/hudDodge';
import { rated, wellEnded, wellFloorsDone } from '../../src/logic/wellEnd';

const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const DT = 1 / 60, G = DEFAULT_DATA.well.gear;

beforeEach(() => {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(CH2)); fixSave();
  hooks.writeSave = () => {}; hooks.showResult = () => {}; hooks.showGameOver = () => {}; fixSeed(13);
});
afterEach(() => { fixSeed(null); game.well = null; game.mode = 'title'; });

const clear = (): void => { game.room = rooms().length - 1; game.wave = -1; skipToWave(99); };
const standAt = (x: number, y = W.hero!.y): void => { Object.assign(W.hero!, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle' }); };
/** Clears the floor and stands in the 井口 until the cage starts down. */
function sink(): void { clear(); standAt(G.shaftX); for (let i = 0; i < 120 && !(game.well!.sink > 0); i++) tick(DT); expect(game.well!.sink).toBeGreaterThan(0); }
function down(): void { const d = game.well!.d; sink(); for (let i = 0; i < 120 && game.well!.d === d; i++) tick(DT); expect(game.well!.d).toBe(d + 1); }

describe('百星井: the rating per floor', () => {
  it('counts the floors cleared, the last one by its lamp', () => {
    startWell('rogue', 5, 1, true); expect(wellFloorsDone()).toBe(0);
    for (let d = 1; d < 5; d++) { down(); expect(wellFloorsDone()).toBe(d); }
    clear(); standAt(G.lampX, G.lampY); for (let i = 0; i < 180 && game.mode === 'play'; i++) tick(DT);
    expect(game.mode).toBe('result'); expect(wellFloorsDone()).toBe(5);
  });
  it('five floors of 60 s with half the HP lost on each rate like one such floor, not C; the same totals in a dungeon stay C', () => {
    startWell('rogue', 5, 1, true); for (let d = 1; d < 5; d++) down();
    clear(); standAt(G.lampX, G.lampY); for (let i = 0; i < 180 && game.mode === 'play'; i++) tick(DT);
    const hp = W.hero!.maxHp;
    Object.assign(game.stats, { t: 300, dmgTaken: hp * 2.5, maxCombo: 0 }); expect(rating()).toBe('S'); // 100 − 0.5 × 40
    Object.assign(game.stats, { t: 600, dmgTaken: hp * 2.5, maxCombo: 0 }); expect(rating()).toBe('B'); // 120 s a floor: 25 more off
    resetRun(); expect(game.well).toBeNull();
    Object.assign(game.stats, { t: 300, dmgTaken: W.hero!.maxHp * 2.5, maxCombo: 0 }); expect(rating()).toBe('C');
  });
  it('only a run home by the lamp is rated: not a bag lost early, not a fall deep down; a dungeon always', () => {
    expect(rated(null)).toBe(true);
    startWell('rogue', 5, 1, true); clear(); expect(rated(game.well)).toBe(false);
    for (let d = 1; d < 5; d++) down();
    wellEnded(game.well!, 'fall'); expect(rated(game.well)).toBe(false);
    startWell('dig', 5, 1, true); game.well!.fog = 0.01; for (let i = 0; i < 180 && game.mode === 'play'; i++) tick(DT);
    expect(game.well!.end).toBe('fog'); expect(rated(game.well)).toBe(false);
    startWell('dig', 5, 1, true); clear(); standAt(G.lampX, G.lampY); for (let i = 0; i < 180 && game.mode === 'play'; i++) tick(DT);
    expect(game.well!.end).toBe('home'); expect(rated(game.well)).toBe(true);
  });
});

describe('the combo count is put away', () => {
  it('while the cage sinks, back on the next floor', () => {
    startWell('rogue', 5, 1, true); game.combo = 1; expect(comboShown()).toBe(false); game.combo = 67; expect(comboShown()).toBe(true);
    sink(); game.combo = 67; expect(comboShown()).toBe(false);
    for (let i = 0; i < 120 && game.well!.d === 1; i++) tick(DT);
    game.combo = 67; expect(comboShown()).toBe(true);
  });
  it("during the 夜雾's show and under its panel", () => {
    startWell('dig', 5, 1, true); game.well!.fog = 0.01; tick(DT); tick(DT); expect(game.well!.engulf).toBeGreaterThan(0);
    game.combo = 67; expect(comboShown()).toBe(false);
    for (let i = 0; i < 180 && game.mode === 'play'; i++) tick(DT);
    expect(game.mode).toBe('over'); game.combo = 67; expect(comboShown()).toBe(false);
  });
});
