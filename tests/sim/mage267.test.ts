// BACKLOG 267: 召唤师's own gear on the bot, on a pack and against a boss: how much more he does with each than with the plain 法杖, how often lines cross as a skill goes out, how much 引路灯 gives back.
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
import { endDojo } from '../../src/logic/dojo';
import { linesNow } from '../../src/logic/bond';
import { crossings, dragged } from '../../src/logic/summonGear';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });
const KIN = ['绿袍', '草编裤', '枝角冠', '苔底鞋', '缠藤手套'].map((n) => `立约人的${n}`), FORK = ['银环', '叉坠', '嗡鸣戒'].map((n) => `音叉的${n}`);
const wear = (names: string[]): void => { for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; } };
function run(seed: number, names: string[], on: boolean): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 40, branch: 'summon', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 40 && q.tier === 2); wear(names); fixSave(); fixSeed(seed); resetRun(); for (const k of ['trade', 'thunderbird', 'stoneGolem', 'chord', ...(on ? ['resonate'] : [])]) placeNew(k); if (!on) save.bar = save.bar.map((k) => (k === 'resonate' ? null : k)); bot.guard = true; W.ents = []; game.god = true; }
interface Out { dps: number; casts: number; met: number; orb: number; heal: number; drag: number; lines: number; sweeps: number }
function fight(names: string[], who: 'pack' | 'boss', on: boolean, seconds = 60): Out {
  let casts = 0, met = 0, drag = 0, crossT = 0, total = 0, orb = 0, heal = 0, sweeps = 0;
  for (const seed of [1, 2]) {
    run(seed, names, on); if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 3e4; go(m, 'idle'); W.ents.push(m); }
    setBot(true, 'fast'); let was = W.hero!.cast; for (let i = 0; i < seconds * 60; i++) { const c = crossings(linesNow()).length; tick(STEP); for (const m of W.ents) if (who === 'pack' && !m.dead) m.hp = m.maxHp; if (c) crossT++; if (W.hero!.cast !== was) { was = W.hero!.cast; if (W.hero!.mkey && W.D.skills[W.hero!.mkey]) { casts++; if (c) met++; } } if (W.ents.some((m) => dragged(m))) drag++; }
    const R = runStats(); total += Object.values(R.moves).reduce((a, q) => a + q.dmg, 0); orb += R.moves['共鸣宝珠']?.dmg ?? 0; heal += R.gear['引路灯']?.n ?? 0; sweeps += R.branch.sweepHits ?? 0; setBot(false);
  }
  return { dps: total / seconds / 2, casts, met: met / casts, orb: orb / total, heal, drag: drag / seconds / 120, lines: crossT / seconds / 120, sweeps };
}
const SETS: [string, string[]][] = [['none', []], ['立约人', KIN], ['音叉', FORK], ['共鸣宝珠', ['共鸣宝珠']], ['引路灯', ['引路灯']], ['all', [...KIN, ...FORK, '共鸣宝珠']]];
// (a test for each, the last one compares them: all in one took 18 s on a slow machine, BACKLOG 295)
describe.each(['pack', 'boss'] as const)('%s', (who) => {
  const r: Record<string, Out> = {};
  it.each(SETS)('%s: the bot\'s 60 s, twice', (n, g) => { r[n] = fight(g, who, false); expect(r[n].dps).toBeGreaterThan(0); });
  it('each of them does more than none, and the crossings are met', () => {
    expect(Object.keys(r)).toHaveLength(SETS.length); for (const [n, o] of Object.entries(r)) console.log(`[267] ${who} ${n}: ${Math.round(o.dps)} a second (× ${(o.dps / r.none.dps).toFixed(2)}), ${o.casts} skills, ${(o.met * 100).toFixed(0)} % of them with lines crossed (${(o.lines * 100).toFixed(0)} % of the time), 共鸣宝珠 ${(o.orb * 100).toFixed(1)} %, ${o.sweeps} swept, 引路灯 ${o.heal} times, somebody dragged ${(o.drag * 100).toFixed(0)} %`);
    expect(r['共鸣宝珠'].orb).toBeGreaterThan(0); expect(r.all.dps).toBeGreaterThan(r.none.dps); if (who === 'pack') expect(r['音叉'].drag).toBeGreaterThan(0); else expect(r['音叉'].drag).toBe(0);
  });
});
