// BACKLOG 301: 毒牙's own gear at work: the hardest 引爆 he can get to by hand at Lv50, 瘟疫之潮's one with it, has five digits at most; on the bot, on a pack and against a boss, what each of the pieces did and how much
// more he does with it. (The numbers are weighed in BACKLOG 309.)
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { placeNew } from '../../src/logic/skillbar';
import { resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press, type Action } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { layersOn } from '../../src/logic/venom';
import { nextSnap } from '../../src/logic/nest';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import { endDojo } from '../../src/logic/dojo';
import type { Mon } from '../../src/logic/types';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });
const of = (set: string): string[] => DEFAULT_DATA.equipment.filter((q) => q.set === set).map((q) => q.name), DOC = of('snakeDoctor'), FIVE = of('fiveFlavors');
const wear = (names: string[], plus: number): void => { for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: W.D.equipment[id].slot === 'weapon' ? plus : 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; } };
function run(seed: number, names: string[], lv: number, plus = 0): void {
  hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, finished: true, lv, branch: 'venom', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'assassin' && q.lv === 40 && q.tier === 2); wear(names, plus); fixSave(); fixSeed(seed); resetRun();
  for (const k of ['detonate', 'fang', 'sand', 'acid', 'numbDart', 'rend', 'nest']) placeNew(k); if (!save.bar.includes('smoke')) save.bar[save.bar.indexOf(null)] = 'smoke'; bot.guard = true; W.ents = []; game.god = true;
}

/** The biggest number of 25 s at Lv50, +12, both sets, everything he has into one that stands in the bog; at 18 s 瘟疫之潮, then `then`, then 引爆 (`then` with 撕裂 in it: kept back for that, it puts every layer back to its full time, review 301). */
function biggest(w: string, seed: number, then: readonly string[], kind: 'boss' | 'skeleton'): { big: number; most: number } {
  run(seed, [...DOC, ...FIVE, w], 50, 12); const m = makeMon(kind, 430, 230, 'reynard'), h = W.hero!; go(m, 'idle'); Object.assign(m, { inv: 0, hp: 1e9, maxHp: 1e9, km: 0, lm: 0, foe: { act: false } }); W.ents.push(m); if (kind === 'boss') game.boss = m; Object.assign(h, { x: 400, y: 230, face: 1 });
  let big = 0, most = 0, opened = false, left: string[] | null = null, was = -1; const order = ['smoke', 'fang', 'rend', 'jabs', 'knifeFan', 'sweep', 'acid', 'sand', 'numbDart'];
  for (let i = 0; i < 60 * 25; i++) {
    const t = i / 60; h.mp = h.maxMp; m.x = h.x + 30 * h.face; if (m.state !== 'idle') go(m, 'idle'); if (nextSnap() && !left) left = [...then]; if (left?.length && h.cast !== was && h.mkey === left[0] && h.state === 'move') { was = h.cast; left.shift(); }
    if (['idle', 'walk', 'run'].includes(h.state)) { const k = t < 1 && (h.cds.nest ?? 0) <= 0 ? 'nest' : t > 18 && !opened ? 'nest' : nextSnap() ? left?.[0] ?? 'detonate' : order.find((q) => (h.cds[q] ?? 0) <= 0 && !(t > 6 && !left && then.includes(q))); if (k === 'nest' && t > 18) opened = true; press((k ?? 'atk') as Action); }
    tick(STEP); most = Math.max(most, layersOn(m)); for (const q of W.nums) big = Math.max(big, Number(q.v) || 0);
  }
  expect(left, 'the tide, and all that was to follow it').toEqual([]); return { big, most };
}
it.each(['蝎尾', '药罐子'].flatMap((w) => (['boss', 'skeleton'] as const).map((k) => [w, k] as const)))('%s on a %s, 引爆 after the tide at once, after 撕裂, after 蛇吻 and 撕裂: a number of five digits', (w, kind) => {
  const l = [[], ['rend'], ['fang', 'rend']].flatMap((then) => [1, 2, 3].map((seed) => ({ then, ...biggest(w, seed, then, kind) }))); console.log(`[301] ${w}, ${kind}: ${l.map((q) => `${q.then.join('+') || 'at once'} ${q.big} (${q.most})`).join(', ')}`);
  for (const q of l) { expect(q.most).toBeGreaterThan(30); expect(q.big).toBeGreaterThan(25000); expect(q.big, q.then.join()).toBeLessThan(100000); }
});

/** The hardest found by trying orders at random, some thousands of them (review 301): in what order he does what is ready, 撕裂 not before `rendAt`; `nestAt` the state, `tideAt` the tide, `at` 引爆; `mp`: his MP is really spent, 15 kept for 引爆. The numbers they came to before it was turned down: 107624, 104273, 102629. */
interface Found { kind: 'boss' | 'skeleton'; seed: number; order: string[]; nestAt: number; tideAt: number; rendAt: number; at: number; mp: boolean }
const FOUND: Found[] = [
  { kind: 'skeleton', seed: 1, order: ['fang', 'sweep', 'numbDart', 'smoke', 'sand', 'knifeFan', 'rend', 'atk'], nestAt: 11.5, tideAt: 39.2, rendAt: 16, at: 46.02, mp: true },
  { kind: 'boss', seed: 2, order: ['fang', 'rend', 'acid', 'smoke', 'sand', 'jabs', 'sweep', 'knifeFan', 'numbDart', 'atk'], nestAt: 9, tideAt: 40.4, rendAt: 30.2, at: 45.63, mp: false },
  { kind: 'boss', seed: 7, order: ['fang', 'rend', 'jabs', 'smoke', 'sand', 'atk'], nestAt: 0.2, tideAt: 21.2, rendAt: 15.2, at: 31.5, mp: false },
];
function found(F: Found, at: number): number {
  run(F.seed, [...DOC, ...FIVE, '蝎尾'], 50, 12); const m = makeMon(F.kind, 430, 230, 'reynard'), h = W.hero!; go(m, 'idle'); Object.assign(m, { inv: 0, hp: 1e9, maxHp: 1e9, km: 0, lm: 0, foe: { act: false } }); W.ents.push(m); if (F.kind === 'boss') game.boss = m; Object.assign(h, { x: 400, y: 230, face: 1 });
  let big = 0, opened = 0; for (let i = 0; i < 60 * (at + 2); i++) {
    const t = i / 60; if (!F.mp) h.mp = h.maxMp; m.x = h.x + 30 * h.face; if (m.state !== 'idle') go(m, 'idle');
    if (['idle', 'walk', 'run'].includes(h.state)) { const k = (opened === 0 && t >= F.nestAt) || (opened === 1 && t >= F.tideAt) ? 'nest' : t >= at ? 'detonate' : F.order.find((q) => q === 'atk' || ((h.cds[q] ?? 0) <= 0 && !(q === 'rend' && t < F.rendAt) && (!F.mp || h.mp >= (W.D.skills[q].mp ?? 0) + 15)))!; const c = h.cast; press(k as Action); tick(STEP); if (k === 'nest' && h.cast !== c && h.mkey === 'nest') opened++; } else tick(STEP);
    for (const q of W.nums) big = Math.max(big, Number(q.v) || 0);
  } expect(opened).toBe(2); return big;
}
it.each(FOUND)('the hardest orders found, on a $kind, 引爆 at $at s: well under six digits', (F) => {
  const l = [-0.4, 0, 0.4].map((d) => found(F, F.at + d)); console.log(`[301] found, ${F.kind}: ${l.join(', ')}`); expect(Math.max(...l)).toBeGreaterThan(50000); expect(Math.max(...l)).toBeLessThan(95000);
});

interface Out { dps: number; gear: Record<string, number>; kinds: number }
function fight(names: string[], who: 'pack' | 'boss', seconds = 30): Out {
  let total = 0, kinds = 0, snapped = 0; const gear: Record<string, number> = {}, seeds = [1, 2];
  for (const seed of seeds) {
    run(seed, names, 40); if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 3e6; go(m, 'idle'); W.ents.push(m); }
    save.bar = save.bar.map((k) => (k === 'nest' ? null : k)); setBot(true, 'fast'); for (let i = 0; i < seconds * 60; i++) { tick(STEP); if (who === 'pack') for (const m of W.ents as Mon[]) if (!m.dead) m.hp = m.maxHp; }
    const R = runStats(); total += Object.values(R.moves).reduce((a, q) => a + q.dmg, 0); kinds += R.branch.kinds; snapped += R.branch.snapped; for (const [n, q] of Object.entries(R.gear)) gear[n] = (gear[n] ?? 0) + q.n; setBot(false);
  }
  return { dps: total / seconds / seeds.length, gear, kinds: kinds / Math.max(1, snapped) };
}
it.each(['pack', 'boss'] as const)('%s: what each of them does', (who) => {
  const l: [string, string[]][] = [['none', []], ['蛇医 3', DOC.slice(0, 3)], ['蛇医', DOC], ['五味', FIVE], ['蝎尾', ['蝎尾']], ['药罐子', ['药罐子']], ['all 蝎尾', [...DOC, ...FIVE, '蝎尾']], ['all 药罐子', [...DOC, ...FIVE, '药罐子']]];
  const r = Object.fromEntries(l.map(([n, g]) => [n, fight(g, who)])); for (const [n, o] of Object.entries(r)) console.log(`[301] ${who} ${n}: ${Math.round(o.dps)} a second (× ${(o.dps / r.none.dps).toFixed(2)}), 引爆 at ${o.kinds.toFixed(2)} kinds, ${JSON.stringify(o.gear)}`);
  expect(r['蛇医'].gear['蛇医（5 件）']).toBeGreaterThan(0); expect(r['all 蝎尾'].gear['五味（3 件）']).toBeGreaterThan(0); expect(r['蝎尾'].gear['蝎尾']).toBeGreaterThan(5); if (who === 'pack') expect(r['药罐子'].gear['药罐子']).toBeGreaterThan(5); for (const n of ['蛇医', '五味', '蝎尾', 'all 蝎尾', 'all 药罐子']) expect(r[n].dps, n).toBeGreaterThan(r.none.dps);
});
