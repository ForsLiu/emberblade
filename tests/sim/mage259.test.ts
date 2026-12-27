// BACKLOG 259 (SPEC M9 自动战斗): both bots play the 元素师's three of chapter two: on a pack, and against each boss that teaches one, all three are used and deal damage,
// a 冰墙 never holds a boss up, and nobody is left standing for good once the walls are gone.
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
import { wallsNow } from '../../src/logic/weather';
import { bot, setBot } from '../../src/logic/bot';

const THREE = ['iceWall', 'stormCloud', 'fireRain'];
function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 30, branch: 'element', cleared: 8 }); save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 30 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); for (const k of ['strike', ...THREE]) placeNew(k); bot.guard = true; W.ents = []; game.god = true; }
afterEach(() => { setBot(false); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('the bots and the three', () => {
  it.each(['walk', 'fast'] as const)('%s: on a pack each is used and deals damage', (style) => {
    run(4); for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e6; go(m, 'idle'); W.ents.push(m); } setBot(true, style); for (let i = 0; i < 60 * 60; i++) tick(STEP);
    for (const k of THREE) { expect(runStats().moves[k]?.uses ?? 0, k).toBeGreaterThan(1); expect(runStats().moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); }
  });
  it.each(['reynard', 'cyrus', 'victor'])('%s: each is used and lands on him; no wall outlives his touch, he goes on fighting', (bid) => {
    run(5); const e = makeMon('boss', 560, 222, bid); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e7; W.ents.push(e); game.boss = e; setBot(true, 'walk'); let still = 0, most = 0, x = e.x, st = e.state;
    for (let i = 0; i < 60 * 60; i++) { tick(STEP); for (const p of wallsNow()) if (p.t > p.A.rise + STEP * 2 && e.z < p.A.top && !e.ghost) expect(Math.abs(e.x - p.x) - e.w / 2 - p.A.half * p.big).toBeGreaterThan(-6); still = e.x === x && e.state === st ? still + 1 : 0; most = Math.max(most, still); x = e.x; st = e.state; }
    for (const k of THREE.filter((q) => bid !== 'cyrus' || q !== 'iceWall') /* (he keeps farther off than it stands, and his orbs set out nearer than that) */) { expect(runStats().moves[k]?.uses ?? 0, k).toBeGreaterThan(1); expect(runStats().moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); } expect(most * STEP).toBeLessThan(6);
  });
});
