// BACKLOG 300: 影舞者's own gear on the bot, on a pack and against a boss: how much more he does with each than with the plain 匕首, and what each of them did. (The numbers are weighed in BACKLOG 309.)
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

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });
const of = (set: string): string[] => DEFAULT_DATA.equipment.filter((q) => q.set === set).map((q) => q.name), COAT = of('ravenCoat'), CHAIN = of('brokenChain');
const wear = (names: string[]): void => { for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; } };
function run(seed: number, names: string[]): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, finished: true, lv: 40, branch: 'raven', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'assassin' && q.lv === 40 && q.tier === 2); wear(names); fixSave(); fixSeed(seed); resetRun(); for (const k of ['slipBehind', 'hookChain', 'imprint', 'linkChain', 'decoy', 'shadowKill']) placeNew(k); save.bar = save.bar.map((k) => (k === 'twinShade' ? null : k)); bot.guard = true; W.ents = []; game.god = true; }
interface Out { dps: number; back: number; gear: Record<string, number> }
function fight(names: string[], who: 'pack' | 'mobs' | 'boss', seconds = 30): Out {
  let total = 0, back = 0; const gear: Record<string, number> = {}, seeds = [1, 2];
  for (const seed of seeds) {
    run(seed, names); const more = (): void => { for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = who === 'mobs' ? 3000 : 3e5; go(m, 'idle'); W.ents.push(m); } };
    if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else more();
    setBot(true, 'fast'); for (let i = 0; i < seconds * 60; i++) { tick(STEP); if (who === 'pack') for (const m of W.ents) if (!m.dead) m.hp = m.maxHp; if (who === 'mobs' && W.ents.every((m) => m.dead)) more(); }
    const R = runStats(); total += Object.values(R.moves).reduce((a, q) => a + q.dmg, 0); back += R.branch.backHits; for (const [n, q] of Object.entries(R.gear)) gear[n] = (gear[n] ?? 0) + q.n; setBot(false);
  }
  return { dps: total / seconds / seeds.length, back, gear };
}
it.each(['pack', 'mobs', 'boss'] as const)('%s: what each of them does', (who) => {
  const l: [string, string[]][] = [['none', []], ['鸦羽 3', COAT.slice(0, 3)], ['鸦羽', COAT], ['断链', CHAIN], ['影之牙', ['影之牙']], ['无灯巷', ['无灯巷']], ['all 影之牙', [...COAT, ...CHAIN, '影之牙']], ['all 无灯巷', [...COAT, ...CHAIN, '无灯巷']]];
  const r = Object.fromEntries(l.map(([n, g]) => [n, fight(g, who)])); for (const [n, o] of Object.entries(r)) console.log(`[300] ${who} ${n}: ${Math.round(o.dps)} a second (× ${(o.dps / r.none.dps).toFixed(2)}), 背刺 ${o.back}, ${JSON.stringify(o.gear)}`);
  expect(r['影之牙'].gear['影之牙']).toBeGreaterThan(0); expect(r['鸦羽'].gear['鸦羽（5 件）']).toBeGreaterThan(0); expect(r['断链'].gear['断链（3 件）']).toBeGreaterThan(0); if (who === 'mobs') expect(r['all 无灯巷'].gear['无灯巷']).toBeGreaterThan(0); for (const n of ['鸦羽', '影之牙', 'all 影之牙']) expect(r[n].dps, n).toBeGreaterThan(r.none.dps);
});
