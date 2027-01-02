// BACKLOG 318: both bots use the 骑士's four new skills where `bot` in data/skills.json says so; 复苏 only with little life left and nobody near, and let go of when somebody comes. The rules: tests/sim/shield318rules.test.ts.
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
import { tidyLayout } from '../../src/logic/skillbar';
import { heldNow } from '../../src/logic/held';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';

const uses = (k: string): number => runStats().moves[k]?.uses ?? 0;
function ready(): void { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 14, cleared: 3 }); fixSave(); botWear(); save.bar = tidyLayout(); fixSeed(318); resetRun(); }
afterEach(() => { setBot(false); bot.guard = true; game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

it.each(['walk', 'fast'] as const)('%s: 重锤, 横扫 and 审判之锤 through 灰烬林', (style) => {
  ready(); game.god = true; game.dungeon = 2; nextWave(); setBot(true, style); for (let i = 0; i < 60 * 300 && game.mode === 'play'; i++) tick(STEP);
  expect(game.mode).toBe('result'); for (const k of ['bash', 'maul', 'swath', 'lightHammer']) expect(uses(k), k).toBeGreaterThanOrEqual(3);
});
it('walk: 复苏 with nobody near, to its end; somebody comes, and he is up', () => {
  const at = (dx: number, after = false): { n: number; cut: boolean } => {
    ready(); game.wave = 0; const h = W.hero!; h.x = 300; h.hp = h.maxHp * 0.3; bot.guard = false; const m = makeMon('golem', 300 + dx, h.y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, foe: { act: false } }); W.ents.push(m); setBot(true, 'walk'); let n = 0, cut = false;
    for (let i = 0; i < 150; i++) { tick(STEP); const q = heldNow(); if (q?.k === 'revive') { n = q.n; if (after && n === 2) m.x = h.x + 40; } else if (n) { cut = n < 5; break; } } return { n, cut };
  };
  expect(at(400)).toEqual({ n: 5, cut: false }); expect(at(60).n).toBe(0); expect(at(400, true)).toEqual({ n: 2, cut: true });
});
