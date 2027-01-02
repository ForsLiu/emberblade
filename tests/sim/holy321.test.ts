// BACKLOG 321: both bots of a 圣骑士 find the time for 祈祷: far from everybody, or when a boss has just struck; they are up before a blow comes. The rules: tests/sim/holy321rules.test.ts.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { tidyLayout } from '../../src/logic/skillbar';
import { heldNow } from '../../src/logic/held';
import { holyNow } from '../../src/logic/holy';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';

function ready(): void { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 20, cleared: 5, branch: 'paladin' }); fixSave(); botWear(); save.bar = tidyLayout(); fixSeed(321); resetRun(); }
afterEach(() => { setBot(false); bot.guard = true; game.god = false; setBranch(null); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each([['walk', 3], ['walk', 4], ['fast', 4]] as const)('%s: dungeon %i to its end, 祈祷 often, seldom struck in the middle of it', (style, d) => {
  ready(); game.dungeon = d; nextWave(); setBot(true, style); for (let i = 0; i < 60 * 900 && game.mode === 'play'; i++) tick(STEP);
  const b = runStats().branch; expect(game.mode).toBe('result'); expect(b.beats).toBeGreaterThanOrEqual(style === 'fast' ? 6 : 12); expect(b.snuffed).toBeLessThanOrEqual(b.beats / 8);
});
it('walk: with nobody near, till all three are on; somebody comes, and he is up', () => {
  const at = (dx: number, after = false): number => {
    ready(); game.wave = 0; const h = W.hero!; h.x = 300; bot.guard = false; const m = makeMon('golem', 300 + dx, h.y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, foe: { act: false } }); W.ents.push(m); setBot(true, 'walk');
    for (let i = 0, on = false; i < 150; i++) { tick(STEP); const q = heldNow(); if (q?.k === 'pray') { on = true; if (after && q.n === 2) m.x = h.x + 40; } else if (on) break; } return holyNow()!.n;
  };
  expect([at(400), at(60), at(400, true)]).toEqual([3, 0, 2]);
});
