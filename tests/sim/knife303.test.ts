// BACKLOG 303: 回味 leaves three layers more for the next 引爆: the hardest one of 毒牙's in his own gear (the orders found in tests/sim/venom301.test.ts) has five digits still; a pack with 瘟疫之潮 over it and 脏招: how
// much of what they take that comes to, and that a step of it costs no more than the game has time for.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { boons } from '../../src/logic/boons';
import { setBranch } from '../../src/logic/branch';
import { go, makeMon } from '../../src/logic/combat';
import { clearPosts, endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { inp, press, type Action } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

afterEach(() => { endDojo(); boons.dojo = []; game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });
const of = (set: string): string[] => DEFAULT_DATA.equipment.filter((q) => q.set === set).map((q) => q.name), ALL = [...of('snakeDoctor'), ...of('fiveFlavors'), '蝎尾'];
function yard(seed: number, lv: number, wear: string[], plus: number, on: string[]): void {
  endDojo(); hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true, cleared: 9, lv }); fixSeed(seed); startDojo('town', true); setClass('assassin'); setBranch('venom'); setHeroLv(lv); setHeroSw({ learnAll: true }); clearPosts(); W.ents = []; game.god = true;
  for (const n of wear) { const id = W.D.equipment.findIndex((q) => q.name === n), s = W.D.equipment[id].slot; save.bag.push({ id, lv: s === 'weapon' ? plus : 0, fails: 0, new: false, lock: false }); save.worn[s] = save.bag.length - 1; }
  save.bar.splice(0, 9, 'detonate', 'fang', 'sand', 'acid', 'numbDart', 'rend', 'nest', 'smoke', 'jabs'); save.bar[9] = 'sweep'; save.bar[10] = 'knifeFan'; boons.dojo = on; boons.tally = {}; tick(STEP);
}
const F = [{ seed: 2, order: ['fang', 'rend', 'acid', 'smoke', 'sand', 'jabs', 'sweep', 'knifeFan', 'numbDart', 'atk'], nestAt: 9, tideAt: 40.4, rendAt: 30.2, at: 45.63 }, { seed: 7, order: ['fang', 'rend', 'jabs', 'smoke', 'sand', 'atk'], nestAt: 0.2, tideAt: 21.2, rendAt: 15.2, at: 31.5 }];
/** The biggest number; `often`: 引爆 whenever it is back as well (each leaves three more, 毒巢 the rest), so that the tide's one finds the most of 回味. */
function biggest(f: (typeof F)[number], on: string[], often: boolean): number {
  yard(f.seed, 50, ALL, 12, on); const m = makeMon('boss', 430, 230, 'reynard'), h = W.hero!; go(m, 'idle'); Object.assign(m, { inv: 0, hp: 1e9, maxHp: 1e9, km: 0, lm: 0, foe: { act: false } }); W.ents.push(m); Object.assign(h, { x: 400, y: 230, face: 1 }); let big = 0, opened = 0;
  for (let i = 0; i < 60 * (f.at + 2); i++) {
    const t = i / 60; h.mp = h.maxMp; m.x = h.x + 30 * h.face; if (m.state !== 'idle') go(m, 'idle');
    if (['idle', 'walk', 'run'].includes(h.state)) { const k = (opened === 0 && t >= f.nestAt) || (opened === 1 && t >= f.tideAt) ? 'nest' : t >= f.at || (often && opened === 1 && (h.cds.detonate ?? 0) <= 0) ? 'detonate' : f.order.find((q) => q === 'atk' || ((h.cds[q] ?? 0) <= 0 && !(q === 'rend' && t < f.rendAt)))!, c = h.cast; press(k as Action); tick(STEP); if (k === 'nest' && h.cast !== c && h.mkey === 'nest') opened++; } else tick(STEP);
    for (const q of W.nums) big = Math.max(big, Number(q.v) || 0);
  } expect(opened).toBe(2); return big;
}
it.each(F.flatMap((f) => [false, true].map((often) => ({ ...f, often }))))('回味, seed $seed, 引爆 often $often: five digits', (f) => {
  const [a, b] = [[], ['aftertaste', 'dirtyTrick']].map((on) => biggest(f, on, f.often)); console.log(`[303] seed ${f.seed}, often ${f.often}: ${a} → ${b}`); expect(b).toBeGreaterThan(20000); expect(b).toBeLessThan(100000);
});
it('脏招: 瘟疫之潮 over fourteen in a heap and over sixty', () => {
  for (const n of [14, 60]) {
    yard(1, 40, [], 0, ['dirtyTrick']); const l: Mon[] = [], h = W.hero!; Object.assign(h, { x: 300, y: 230, face: 1 }); for (let i = 0; i < n; i++) { const m = makeMon('skeleton', 360 + (i * 37) % 120, 214 + (i * 13) % 34); Object.assign(m, { inv: 0, hp: 1e8, maxHp: 1e8, km: 0, lm: 0, foe: { act: false } }); go(m, 'idle'); W.ents.push(m); l.push(m); }
    press('nest'); let slow = 0; for (let i = 0; i < 60 * 8; i++) { if (i === 90) { h.cds.nest = 0; press('nest'); } const t = performance.now(); tick(STEP); slow = Math.max(slow, performance.now() - t); }
    const all = l.reduce((s, m) => s + m.maxHp - m.hp, 0), d = boons.tally.dirtyTrick; console.log(`[303] ${n}: 脏招 ${d.n} times, ${Math.round(d.dmg / n)} each of ${Math.round(all / n)} (${Math.round((100 * d.dmg) / all)}%), the slowest step ${slow.toFixed(1)} ms; ${Object.entries(runStats().moves).map(([k, q]) => `${k} ${Math.round(q.dmg / n)}`).join(', ')}`);
    expect(d.n).toBeGreaterThanOrEqual(n); expect(d.dmg / all).toBeLessThan(0.6);
  }
});
