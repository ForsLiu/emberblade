// BACKLOG 268: 奇术师's own gear on the bot, on a pack and against a boss: how much more he does with each than with the plain 法杖, and what each of them did.
import { afterEach, expect, it } from 'vitest';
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
import { endDojo } from '../../src/logic/dojo';
import { pastName } from '../../src/logic/past';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });
const of = (set: string): string[] => DEFAULT_DATA.equipment.filter((q) => q.set === set).map((q) => q.name), TOWER = of('belfry'), WATCH = of('pocketWatch');
const wear = (names: string[]): void => { for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; } };
function run(seed: number, names: string[]): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 40, branch: 'chrono', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 40 && q.tier === 2); wear(names); fixSave(); fixSeed(seed); resetRun(); for (const k of ['halt', 'portal', 'turnBack', 'drift']) placeNew(k); save.bar = save.bar.map((k) => (k === 'corridor' ? null : k)); bot.guard = true; W.ents = []; game.god = true; }
interface Out { dps: number; past: number; gear: Record<string, number> }
function fight(names: string[], who: 'pack' | 'boss', seconds = 30 /* (the numbers in BACKLOG 274: three seeds, 60 s) */): Out {
  let total = 0, past = 0; const gear: Record<string, number> = {}, seeds = [1, 2];
  for (const seed of seeds) {
    run(seed, names); if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 3e5; go(m, 'idle'); W.ents.push(m); }
    setBot(true, 'fast'); for (let i = 0; i < seconds * 60; i++) { tick(STEP); for (const m of W.ents) if (who === 'pack' && !m.dead) m.hp = m.maxHp; }
    const R = runStats(); total += Object.values(R.moves).reduce((a, q) => a + q.dmg, 0); past += R.moves[pastName()]?.dmg ?? 0; for (const [n, q] of Object.entries(R.gear)) gear[n] = (gear[n] ?? 0) + q.n; setBot(false);
  }
  return { dps: total / seconds / seeds.length, past: past / total, gear };
}
it.each(['pack', 'boss'] as const)('%s: what each of them does', (who) => {
  const l: [string, string[]][] = [['none', []], ['钟楼 3', TOWER.slice(0, 3)], ['钟楼', TOWER], ['怀表', WATCH], ['倒悬沙漏', ['倒悬沙漏']], ['回音', ['回音']], ['all 沙漏', [...TOWER, ...WATCH, '倒悬沙漏']], ['all 回音', [...TOWER, ...WATCH, '回音']]];
  const r = Object.fromEntries(l.map(([n, g]) => [n, fight(g, who)])); for (const [n, o] of Object.entries(r)) console.log(`[268] ${who} ${n}: ${Math.round(o.dps)} a second (× ${(o.dps / r.none.dps).toFixed(2)}), 旧我 ${(o.past * 100).toFixed(0)} %, ${JSON.stringify(o.gear)}`);
  expect(r['倒悬沙漏'].gear['倒悬沙漏']).toBeGreaterThan(0); expect(r['回音'].gear['回音']).toBeGreaterThan(0); expect(r['钟楼'].gear['钟楼（5 件）']).toBeGreaterThan(0); for (const n of ['钟楼 3', '怀表', '回音', 'all 回音']) expect(r[n].dps, n).toBeGreaterThan(r.none.dps);
});
