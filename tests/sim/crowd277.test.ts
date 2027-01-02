// BACKLOG 277 (SPEC M9 验收·预算): the 奇术师 in 时空回廊 among fifty small monsters, all of them in his books and his 旧我 about: a step takes 4 ms at most
// (the 元素师's: mage252.test.ts, the 召唤师's: mage263rules.test.ts).
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { placeNew } from '../../src/logic/skillbar';
import { resetRun, tick } from '../../src/logic/flow';
import { endDojo } from '../../src/logic/dojo';
import { fixSave } from '../../src/logic/gear';
import { makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { bot, setBot } from '../../src/logic/bot';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });

function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 40, branch: 'chrono', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 40 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); for (const k of ['halt', 'portal', 'turnBack', 'drift', 'corridor']) placeNew(k); bot.guard = true; W.ents = []; game.god = true; }

it('fifty small monsters about him: a step takes 4 ms at most (the best of six goes: a busy machine only adds to it)', () => {
  const go50 = (seed: number): number[] => {
    run(seed); game.god = true; for (let i = 0; i < 50; i++) { const m = makeMon('skeleton', 380 + (i % 10) * 16, 190 + Math.floor(i / 10) * 14); m.inv = 0; m.hp = m.maxHp = 1e7; W.ents.push(m); }
    setBot(true, 'walk'); const t: number[] = []; for (let i = 0; i < 60 * 20; i++) { const a = performance.now(); tick(STEP); t.push(performance.now() - a); }
    expect(W.ents.filter((e) => e.kind === 'skeleton')).toHaveLength(50); expect(save.uses.halt ?? 0).toBeGreaterThan(0); expect(save.uses.corridor ?? 0).toBeGreaterThan(0); setBot(false); return t.sort((a, b) => a - b);
  };
  const g: number[][] = []; for (let i = 0; i < 6 && !g.some((t) => t[Math.floor(t.length * 0.95)] < 4); i++) g.push(go50(1 + (i % 3))); /* (six: CI's machine was three times as slow as ever for all of three, BACKLOG 339b) */ const at = (q: number): number => Math.min(...g.map((t) => t[Math.floor(t.length * q)])); console.log(`[277] 奇术师, 50 enemies: median ${at(0.5).toFixed(2)} ms, 95 % ${at(0.95).toFixed(2)} ms`);
  expect(at(0.95)).toBeLessThan(4);
});
