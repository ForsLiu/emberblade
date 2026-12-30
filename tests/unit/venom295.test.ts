// BACKLOG 295 (SPEC M10 总表, 五毒, docs/CLASS.md 毒牙): 酸液瓶 where most of them stand and its pool; 麻痹 twitches in its own time, no 霸体 and no boss; 撕裂 as many cuts as there are 异常, each putting them all back to their full time.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict, defLeft, has, refill, tickAilments } from '../../src/logic/afflict';
import { blinded } from '../../src/logic/back';
import { knivesLeave } from '../../src/logic/knives';
import { fixedDmg } from '../../src/logic/damage';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { statusOf } from '../../src/logic/status';
import { skillInfo } from '../../src/logic/skillInfo';
import { coat, layersOn, refillCoat, SORTS, sortsOn, type Sort } from '../../src/logic/venom';
import { acidPools, flasks, rendNow } from '../../src/logic/venomArts';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, A = S.acid.acid!, R = S.rend.rend!, N = DEFAULT_DATA.status.numb, F = DEFAULT_DATA.branches.venom.core!.venom!.five;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(30); game.freeSkills = true; setHeroSw({ learnAll: true }); setBranch('venom');
  for (const e of posts()) e.remove = true; run(STEP); save.bar = ['acid', 'numbDart', 'rend', 'detonate', 'sand', 'fang', ...Array(8).fill(null)] as typeof save.bar; Object.assign(h(), { x: 400, y: 236, face: 1 }); game.god = true;
}
/** One that stands and does nothing. */
function foe(dx: number, kind: MonKind = 'skeleton', bid?: string, dy = 0): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7, face: -1, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp;
const put = (m: Mon, l: readonly Sort[]): void => { for (const s of l) if (s === 'poison') coat(m, 1, 'atk1'); else afflict(m, s, 'fang', 30); };

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('酸液瓶', () => {
  it('goes to where most of them stand; whoever is there burns at once and has less defence, which is no 异常 of the five', () => {
    const one = foe(45), l = [180, 200, 220].map((d) => foe(d)); cast('acid'); until(() => flasks().length > 0); expect(acidPools()).toHaveLength(0); until(() => acidPools().length > 0); const p = acidPools()[0]; expect(Math.abs(p.x - (h().x + 200))).toBeLessThanOrEqual(20);
    for (const m of l) { expect(lost(m)).toBeGreaterThan(0); expect([has(m, 'burn'), has(m, 'break')]).toEqual([true, true]); expect(defLeft(m)).toBeLessThan(1); expect(sortsOn(m)).toEqual(['burn']); } expect(lost(one)).toBe(0);
  });
  it('the pool: whoever steps in burns on as long as it lies there, and is broken; outside it burns out; gone in its time, or with the room', () => {
    const m = foe(120), late = foe(300); cast('acid'); until(() => acidPools().length > 0); const p = acidPools()[0]; late.x = p.x; late.y = p.y; run(A.every + 0.05); expect([has(late, 'burn'), has(late, 'break')]).toEqual([true, true]); m.x = 900;
    let on = 0; for (let i = 0; i < 60 * (A.time - 1); i++) { late.x = p.x; tick(STEP); if (has(late, 'burn')) on++; } expect(on).toBe(60 * (A.time - 1)); expect(has(m, 'burn')).toBe(false); run(0.6); expect(acidPools()).toHaveLength(0); expect(lost(late)).toBeGreaterThan(0);
    h().cds.acid = 0; cast('acid'); until(() => acidPools().length > 0); knivesLeave(); expect(acidPools()).toHaveLength(0);
  });
  it('somebody a little farther off than it goes: thrown as far as it does, and splashed; out of reach of that too: where it goes with nobody about', () => {
    for (const [d, x] of [[240, A.far], [260, A.far], [330, A.plain]] as const) { hall(); const m = foe(d); cast('acid'); until(() => acidPools().length > 0); expect(acidPools()[0].x, `${d}`).toBeCloseTo(400 + x); expect(lost(m) > 0, `${d}`).toBe(d < 300); }
  });
  it('nobody about: so far in front of him; in the air the pool does not reach', () => { cast('acid'); until(() => acidPools().length > 0); expect(acidPools()[0].x).toBeCloseTo(400 + A.plain); const m = foe(A.plain); Object.assign(m, { z: 60, state: 'air', vz: 400 }); run(0.3); expect(has(m, 'burn')).toBe(false); });
});

describe('麻痹针 and 麻痹', () => {
  it('through the whole row, nobody off it; numb is one of the five', () => {
    const l = [30, 120, 250].map((d) => foe(d)), off = foe(100, 'skeleton', undefined, 24); cast('numbDart'); until(() => lost(l[0]) > 0); for (const m of l) { expect(lost(m)).toBe(lost(l[0])); expect(sortsOn(m)).toEqual(['numb']); } expect([lost(off), has(off, 'numb')]).toEqual([0, false]);
  });
  /** When `m`, numb, twitched, s; it is put at a wind-up again before each. */
  function twitched(m: Mon, state = 'wind'): number[] { const at: number[] = []; afflict(m, 'numb', 'numbDart'); const T = m.fx!.numb!.time; for (let i = 0; i < Math.round((T + 0.5) / STEP); i++) { if (m.state !== 'hurt') Object.assign(m, { state, st: 0 }); const was = m.fx?.numb?.n ?? 0, s0 = m.state; tickAilments(m, STEP); if ((m.fx?.numb?.n ?? was) > was && m.state === 'hurt' && s0 !== 'hurt') { at.push(+((i + 1) * STEP).toFixed(2)); expect(m.stun).toBeCloseTo(N.stun); m.state = state; } } return at; }
  it('a small one drops what it is about every so often, an elite half as often and only with no 霸体; a boss never, its wind-up goes on', () => {
    const m = foe(100), first = twitched(m); expect(first.slice(0, 3)).toEqual([1, 2, 3].map((k) => k * N.mob)); 
    const e = foe(100, 'golem'); expect(twitched(e, 'walk').slice(0, 2)).toEqual([N.elite, 2 * N.elite].filter((t) => t <= 6)); Object.assign(e, { state: 'wind' }); expect(statusOf(e)).toBe('armor'); delete e.fx!.numb; expect(twitched(e, 'wind')).toEqual([]);
    const b = foe(100, 'boss', 'hawk'); expect(twitched(b)).toEqual([]); afflict(b, 'numb', 'numbDart'); expect(sortsOn(b)).toEqual(['numb']);
  });
  it('put on again it lasts anew and twitches in the time it had; down or in the air it does not', () => {
    const m = foe(100); afflict(m, 'numb', 'numbDart'); for (let i = 0; i < 60; i++) tickAilments(m, STEP); afflict(m, 'numb', 'numbDart'); expect(m.fx!.numb!.time - m.fx!.numb!.age).toBeGreaterThanOrEqual(N.time); for (let i = 0; i < 32; i++) tickAilments(m, STEP); expect(m.state).toBe('hurt'); Object.assign(m, { state: 'down', st: 0 }); for (let i = 0; i < 100; i++) tickAilments(m, STEP); expect(m.state).toBe('down');
  });
});

describe('撕裂', () => {
  /** The cuts `m` takes, with `on` put on it before. */
  function cuts(m: Mon, on: readonly Sort[]): number { put(m, on); let n = 0, was = layersOn(m); cast('rend'); expect(statusOf(h())).toBe('armor'); until(() => { if (layersOn(m) > was) { n++; was = layersOn(m); } return free(); }); return n; }
  it('four cuts, and one more for each of the five it had on; 破甲 is none of them; bleeding from the first', () => {
    for (let k = 0; k < SORTS.length; k++) { hall(); const m = foe(30); afflict(m, 'break', 'fang', 30); expect(cuts(m, SORTS.slice(0, k)), `${k} on it`).toBe(R.n + k); expect(has(m, 'bleed')).toBe(true); }
  });
  it('two before him, each as many as it is due; nobody: four in the air', () => {
    const a = foe(24), b = foe(34); put(a, ['blind', 'burn', 'numb']); cast('rend'); until(free); expect([layersOn(a), layersOn(b)]).toEqual([R.n + 3, R.n]); hall(); cast('rend'); until(() => h().mt > 0.9); expect(rendNow(h())!.cuts).toHaveLength(R.n);
  });
  it('each cut puts them all back to their full time, and only that: what they deal stays; a boss is held by the sand no longer for it', () => {
    const m = foe(30); for (const s of ['blind', 'burn', 'numb'] as const) afflict(m, s, 'fang'); coat(m, 3, 'atk1'); const full = Object.fromEntries((['blind', 'burn', 'numb'] as const).map((s) => [s, m.fx![s]!.time])), ticks = m.coat!.on[0].n, per = m.coat!.on[0].per, burn = m.fx!.burn!.per;
    for (let i = 0; i < 70; i++) tickAilments(m, STEP); expect(m.coat!.on[0].n).toBeLessThan(ticks); W.D.moves.assassin.pull.mult *= 5; refill(m, SORTS); refillCoat(m); for (const s of ['blind', 'burn', 'numb'] as const) expect(m.fx![s]!.time - m.fx![s]!.age, s).toBeCloseTo(full[s]); expect(m.coat!.on).toEqual([{ k: 3, n: ticks, per }]); expect(m.fx!.burn!.per).toBe(burn);
    const b = foe(60, 'boss', 'hawk'); afflict(b, 'blind', 'sand'); let held = 0; for (let i = 0; i < 240; i++) { tickAilments(b, STEP); if (i % 7 === 0) refill(b, SORTS); if (blinded(b)) held++; } expect(held * STEP).toBeCloseTo(DEFAULT_DATA.status.blind.boss * b.fx!.blind!.first! / DEFAULT_DATA.status.blind.time, 1);
  });
  it('the fifth comes on half-way through: the ticks after it by five and × full, those before it left as they were, one by one', () => {
    const m = foe(200); put(m, ['blind', 'numb', 'bleed']); m.fx!.bleed!.per = 0; const f = (afflict(m, 'burn', 'acid', 30), m.fx!.burn!), at: number[] = []; let was = m.hp, all: number | null = null;
    for (let i = 0; i < 300; i++) { if (i === 100) coat(m, 1, 'atk1'); if (i === 100) { m.coat!.on[0].per = 0; m.coat!.on[0].n = 99; all = at.length; } const n0 = f.n; tickAilments(m, STEP); if (f.n > n0) at.push(was - m.hp); was = m.hp; }
    expect(all).toBeGreaterThan(1); expect(at.length).toBeGreaterThan(all! + 2); at.forEach((v, i) => { const n = i < all! ? 4 : 5, want = fixedDmg(f.per * (1 + F.up * n) * (n === 5 ? F.full : 1)); expect(Math.abs(v - want), `tick ${i}: ${v}, ${want}`).toBeLessThanOrEqual(1); });
  });
  it('one that falls half-way: the others go on being cut, no error; his fall or a blow that ends the move ends it', () => {
    const a = foe(24), b = foe(34); a.hp = 1; put(b, ['burn']); cast('rend'); until(free); expect(a.dead).toBe(true); expect(layersOn(b)).toBe(R.n + 1);
    hall(); const c = foe(30); cast('rend'); until(() => layersOn(c) === 2); h().state = 'idle'; h().move = null; run(0.5); expect(layersOn(c)).toBe(2);
  });
  it('all five, 撕裂, 引爆 by his own keys: a 重击 of five kinds, and they are off', () => {
    const m = foe(34); for (const k of ['fang', 'acid', 'numbDart', 'sand', 'rend'] as const) { cast(k); until(free); if (k === 'fang') Object.assign(h(), { x: m.x - 34, face: 1 }); if (k === 'acid') run(0.3); } expect(sortsOn(m)).toEqual([...SORTS]); expect(runStats().branch.fulls).toBe(1); const was = m.hp; cast('detonate'); run(0.5); expect(was - m.hp).toBeGreaterThan(300); expect(runStats().branch.kinds).toBe(5); expect(sortsOn(m)).toEqual([]);
  });
});

it('what the skill page says, every number from the data', () => {
  const say = (k: string): string => skillInfo(k as never, 'venom')!.lines.map((l) => l.text).join('\n');
  for (const t of ['碎成一滩酸水', '灼烧：每跳', '沾到的敌人，防御降低', `酸水留 ${A.time} 秒`, '王道关']) expect(say('acid'), t).toContain(t); expect(say('acid')).not.toContain('烧到第'); for (const t of ['穿过一整排', '挂上麻痹', `每 ${N.mob} 秒抽一下`, `精英每 ${N.elite} 秒`, '首领不抽', '星塔']) expect(say('numbDart'), t).toContain(t);
  for (const t of [`撕 ${R.n} 刀`, '流血：每跳', '多撕一刀', '续满', '毒层：每跳', '审判庭地牢']) expect(say('rend'), t).toContain(t); expect(say('detonate')).not.toContain('现在凑得出'); hitTarget(h(), foe(30), { mult: 1 }, h().x);
});
