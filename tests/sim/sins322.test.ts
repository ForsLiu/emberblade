// BACKLOG 322: both bots of a 惩戒骑士 through two dungeons of the first chapter: what he can put against them he does, then the shield; the box fills. The rules: tests/sim/sins322rules.test.ts.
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

function ready(): void { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 20, cleared: 5, branch: 'judge' }); fixSave(); botWear(); save.bar = tidyLayout(); fixSeed(322); resetRun(); }
afterEach(() => { setBot(false); setBranch(null); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each([['walk', 3], ['walk', 4], ['fast', 4]] as const)('%s: dungeon %i to its end, his 惩戒 on people with something against them', (style, d) => {
  ready(); game.dungeon = d; nextWave(); setBot(true, style); for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) tick(STEP);
  const r = runStats(), b = r.branch; expect(game.mode).toBe('result'); for (const k of ['sunder', 'chains', 'bash']) expect(r.moves[k]?.uses ?? 0, k).toBeGreaterThan(3); expect(b.sins / b.punishes).toBeGreaterThan(1); expect(b.drawn).toBeGreaterThan(50);
});
