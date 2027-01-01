// BACKLOG 316: how often the two bots meet an elite's blow with the 骑士's shield in time, how often they only hold it off, as `guard.byCls.knight.bot` has it. The rules: tests/sim/gift316.test.ts.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { resetRun, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { tidyLayout } from '../../src/logic/skillbar';
import { resetGuardBot } from '../../src/logic/guardBot';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import type { Hero } from '../../src/logic/types';

const D = DEFAULT_DATA, h = (): Hero => W.hero!, B = (): ReturnType<typeof runStats>['branch'] => runStats().branch;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
afterEach(() => { setBot(false); bot.guard = true; resetGuardBot(); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });
it.each(['walk', 'fast'] as const)('%s: of an elite\'s blows so many in time, so many held off, as `bot` says', (style) => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { cls: 'knight', started: true, lv: 20 }); fixSave(); save.cls = 'knight'; save.bar = tidyLayout(); fixSeed(7); resetRun(); /* (the seed is taken as the run begins: after it, every run was another, BACKLOG 325) */ game.wave = 0; // (the bots play in a dungeon, not in the 修炼场)
  const E = D.skills.guard.byCls!.knight.bot; setBot(true, style); bot.guard = false; let n = 0, hurt0 = 0; const how = { perfect: 0, block: 0, out: 0 }; let hurt = 0;
  for (; n < 300; n++) { W.ents = []; setBot(false); steps(2); setBot(true, style); /* (the shield of the last one put down: its cooldown starts) */ Object.assign(h(), { state: 'idle', move: null, mkey: null, hp: 1e6, x: 480, inv: 0, backCd: 0 }); h().cds.guard = 0; h().cds.bash = 9; h().cds.sunder = 9; /* (ready twice as often since BACKLOG 329: his hands were full) */ const m = makeMon('golem', 514, h().y); W.ents.push(m); Object.assign(m, { inv: 0, hp: 1e7, maxHp: 1e7, hit: 1e9, face: -1, km: 0 }); resetGuardBot(); inp.buf = null; inp.held = {}; go(m, 'wind'); m.mv = 'slam'; const p = B().perfects, b = B().blocks; let hop = false; hurt0 = runStats().hurt; for (let i = 0; i < 150 && m.state !== 'recover' && m.state !== 'idle'; i++) { steps(1); hop ||= h().mkey === 'back'; } if (B().perfects > p) how.perfect++; else if (B().blocks > b) how.block++; else if (hop) { how.out++; if (runStats().hurt > hurt0) hurt++; } }
  expect(how.perfect / n).toBeGreaterThan(E.perfect - 0.1); expect(how.perfect / n).toBeLessThan(E.perfect + 0.1); expect(how.block / n).toBeGreaterThan(E.block - 0.1); expect(how.block / n).toBeLessThan(E.block + 0.1);
  expect(how.out / n).toBeGreaterThan(0.1); expect(how.out / n).toBeLessThan(0.3); expect((how.perfect + how.block + how.out) / n, 'the rest just took it').toBeGreaterThan(0.95); expect(hurt).toBe(0);
});
