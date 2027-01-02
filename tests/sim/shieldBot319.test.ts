// BACKLOG 319: both bots use the 骑士's 破甲斩, 审讯锁链, 龙息 and 龙突 where `bot` in data/skills.json says so. The rules: tests/sim/knight319rules.test.ts.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { tidyLayout } from '../../src/logic/skillbar';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';

const uses = (k: string): number => runStats().moves[k]?.uses ?? 0;
afterEach(() => { setBot(false); bot.guard = true; game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each(['walk', 'fast'] as const)('%s: all four of them through 黄铜大厅', (style) => {
  W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 20, cleared: 5 }); fixSave(); botWear(); save.bar = tidyLayout(); fixSeed(319); resetRun();
  game.god = true; game.dungeon = 4; nextWave(); setBot(true, style); for (let i = 0; i < 60 * 600 && game.mode === 'play'; i++) tick(STEP);
  expect(game.mode).toBe('result'); for (const k of ['sunder', 'chains', 'dragonBreath', 'dragonRush']) expect(uses(k), k).toBeGreaterThanOrEqual(k === 'chains' && style === 'fast' ? 1 : 3); // (two of them, one far off: seldom, for a bot that clears fast)
});
