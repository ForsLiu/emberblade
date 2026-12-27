// BACKLOG 260 (SPEC M9 自动战斗): both bots play the 召唤师's three of chapter two, on a pack and against bosses.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { placeNew } from '../../src/logic/skillbar';
import { resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';

const THREE = ['thunderbird', 'stoneGolem', 'chord'];
function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 30, branch: 'summon', cleared: 8 }); save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 30 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); for (const k of ['trade', ...THREE]) placeNew(k); bot.guard = true; W.ents = []; game.god = true; }
afterEach(() => { setBot(false); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('the bots and the three', () => {
  it.each(['walk', 'fast'] as const)('%s: on a pack each is used and deals damage', (style) => {
    run(4); for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e6; go(m, 'idle'); W.ents.push(m); } setBot(true, style); for (let i = 0; i < 60 * 60; i++) tick(STEP);
    for (const k of THREE) { expect(runStats().moves[k]?.uses ?? 0, k).toBeGreaterThan(0); expect(runStats().moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); }
  });
  it.each(['reynard', 'cyrus', 'victor'])('%s: each is used and lands on him, and he goes on fighting', (bid) => {
    run(5); const e = makeMon('boss', 560, 222, bid); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e7; W.ents.push(e); game.boss = e; setBot(true, 'walk'); let winds = 0, st = e.state;
    for (let i = 0; i < 60 * 60; i++) { tick(STEP); if (e.state === 'wind' && st !== 'wind') winds++; st = e.state; }
    for (const k of THREE) { expect(runStats().moves[k]?.uses ?? 0, k).toBeGreaterThan(0); expect(runStats().moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); } expect(winds).toBeGreaterThan(5); // nothing of theirs holds him down
    console.log(`[260] ${bid}: ${THREE.map((k) => `${k} ${((runStats().moves[k]?.share ?? 0) * 100).toFixed(0)}%`).join('，')}，共鸣 ${((runStats().moves['共鸣']?.share ?? 0) * 100).toFixed(0)}%，每秒 ${(runStats().dmgDealt / 60).toFixed(0)}，起手 ${winds}，打断 ${runStats().bossInterrupts}`);
  });
});
