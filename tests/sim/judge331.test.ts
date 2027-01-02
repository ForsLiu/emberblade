// BACKLOG 331: both bots of a 惩戒骑士 through the first three of chapter two (still shut for the player): what is lacking against them first, then 处刑. The rules: tests/sim/judge331rules.test.ts.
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
it.each([['walk', 5], ['fast', 5], ['walk', 7]] as const)('%s: dungeon %i to its end, all three used, two 罪状 and more at each 惩戒', (style, d) => {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 34, cleared: 8, branch: 'judge' }); fixSave(); botWear(); save.bar = tidyLayout(); fixSeed(331); resetRun(); game.dungeon = d; nextWave(); setBot(true, style);
  for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) tick(STEP); const s = runStats(), b = s.branch, uses = (k: string): number => s.moves[k]?.uses ?? 0;
  console.log(`[331] ${style} ${d}: ${game.mode} ${Math.round(game.stats.t)}`, ['dread', 'burnSin', 'verdict', 'avatar', 'sunder', 'chains', 'bash'].map((k) => `${k} ${uses(k)}`).join(' '), `sins ${(b.sins / Math.max(1, b.punishes)).toFixed(2)} night ${Math.round(b.nightT)} of ${Math.round(b.fightT)}`, Object.entries(s.moves).map(([k, m]) => [k, Math.round((m as { dmg: number }).dmg)] as const).sort((x, y) => y[1] - x[1]).slice(0, 8).map((q) => q.join(' ')).join(', '));
  expect(game.mode).toBe('result'); for (const k of ['dread', 'burnSin', 'verdict']) expect(uses(k), k).toBeGreaterThanOrEqual(3); expect(b.sins / b.punishes).toBeGreaterThanOrEqual(2);
});
