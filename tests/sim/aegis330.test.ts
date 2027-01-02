// BACKLOG 330: both bots of a 圣骑士 through the first three of chapter two (still shut for the player): the light about him before he kneels, the floor under him, 光之冲锋 on whoever is ahead. The rules: tests/sim/aegis330rules.test.ts.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { tidyLayout } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';
import { setBot } from '../../src/logic/bot';

afterEach(() => { setBot(false); setBranch(null); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });
it.each([['walk', 5], ['fast', 5], ['walk', 7]] as const)('%s: dungeon %i to its end, all three used, the floor lit, seldom put out', (style, d) => {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 34, cleared: 8, branch: 'paladin' }); fixSave(); botWear(); save.bar = tidyLayout(); fixSeed(330); resetRun(); game.dungeon = d; nextWave(); setBot(true, style);
  for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) tick(STEP); const s = runStats(), b = s.branch, uses = (k: string): number => s.moves[k]?.uses ?? 0;
  console.log(`[330] ${style} ${d}: ${game.mode} ${Math.round(game.stats.t)}`, ['aegis', 'sanctum', 'lightRush', 'pray'].map((k) => `${k} ${uses(k)}`).join(' '), `glows ${b.glows} warded ${Math.round(b.warded)} beats ${b.beats} snuffed ${b.snuffed}`);
  expect(game.mode).toBe('result'); for (const k of ['aegis', 'sanctum', 'lightRush']) expect(uses(k), k).toBeGreaterThanOrEqual(3); expect(b.glows).toBeGreaterThanOrEqual(6); expect(b.warded).toBeGreaterThan(0); expect(b.snuffed).toBeLessThanOrEqual(b.beats / 6);
});
