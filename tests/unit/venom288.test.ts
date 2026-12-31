// BACKLOG 288 (SPEC M10 9., 总表, docs/CLASS.md 毒牙): 淬毒 layer by layer, each its own time; the 飞刀 left in and the fog; 五毒 on blows and, tick by tick, on what goes on hurting; 引爆 takes what was still to come.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, plainPost, posts, setAttrs, setClass, setHeroLv, setHeroSw, standUp } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { directDmg, heroTerms } from '../../src/logic/damage';
import { afflict, has } from '../../src/logic/afflict';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { knivesLeave, pullOut, stickIn, stuckIn } from '../../src/logic/knives';
import { coat, coatPer, coatTicks, cure, fiveDot, layersOn, restOf, snapped, snapReach, SORTS, sortsOn, venomHud, type Sort } from '../../src/logic/venom';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const C = DEFAULT_DATA.branches.venom.core!.venom!, K = DEFAULT_DATA.skills.detonate.snap!, HP = 1e7;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
function hall(branch: 'venom' | 'raven' | null = 'venom'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(20); game.freeSkills = true; setHeroSw({ learnAll: true }); setBranch(branch);
  for (const e of posts()) e.remove = true; run(STEP); for (const [k, i] of [['detonate', 13], ['fang', 12]] as const) if (!save.bar.includes(k)) save.bar[i] = k; Object.assign(h(), { x: 400, y: 222, face: 1 });
}
function foe(dx: number, kind: MonKind = 'skeleton', bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, face: -1, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
/** The last 引爆 has gone off. */ const wentOff = (): boolean => snapped()?.done != null;
/** Those of the five on `m`, however long. */
const put = (m: Mon, ...l: Sort[]): void => { for (const s of l) if (s === 'poison') coat(m, 1, 'atk1'); else afflict(m, s, 'fang', 60); };

beforeEach(() => { hall(); overrideRandom(() => 0.999); }); // no crit of its own
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('淬毒', () => {
  it.each([['far1', 1], ['atk3', 2], ['knifeFan', 3], ['jabs', 4], ['fang', 7]] as const)('%s leaves %d as it lands; 蛇吻 no plain 中毒 with it; 快刺, 反撩, 扫腿 none', (k, n) => {
    const M = (W.D.skills[k] ?? (W.D.moves.assassin as unknown as Record<string, object>)[k]) as { hits?: { coat?: number }[]; knives?: { coat?: number }[] }, hit = (M.hits ?? M.knives)!.at(-1)!, m = foe(30);
    hitTarget(h(), m, hit, h().x, k, h().cast); expect(layersOn(m)).toBe(n); expect(has(m, 'poison')).toBe(false); expect(sortsOn(m)).toEqual(['poison']);
    for (const [key, H] of [['atk1', W.D.moves.assassin.atk1.hits![0]], ['atk2', W.D.moves.assassin.atk2.hits![0]], ['sweep', W.D.skills.sweep.hits![0]]] as const) hitTarget(h(), m, H, h().x, key, h().cast); expect(layersOn(m)).toBe(n);
  });
  it('by real keys: a 飞刀 thrown leaves one, 蛇吻 seven', () => { const m = foe(120); press('atk'); until(() => stuckIn(m) === 1); expect(layersOn(m)).toBe(1); until(free); cure(m); knivesLeave(); Object.assign(m, { x: h().x + 40 }); cast('fang'); until(() => layersOn(m) > 0); expect(layersOn(m)).toBe(7); });
  it('each layer has its own time: put on 2 s apart they go 2 s apart, every one with all its ticks; one number for all', () => {
    const m = foe(200), n = coatTicks(C); expect(n).toBeGreaterThanOrEqual(C.coat.time / C.coat.tick); coat(m, 3, 'atk1'); run(2); coat(m, 2, 'atk1'); expect(layersOn(m)).toBe(5); W.nums = []; run(0.6); expect(W.nums.filter((q) => q.ref === m && q.kind === 'poison').length).toBeLessThanOrEqual(2);
    run(n * C.coat.tick - 2.6 + 0.02); expect(layersOn(m)).toBe(2); run(2); expect(layersOn(m)).toBe(0); expect(m.coat).toBeUndefined();
    const all = 5 * n * coatPer(C, m) * (1 + C.five.up); expect(Math.abs(lost(m) - all)).toBeLessThanOrEqual(2 * n); expect(runStats().branch.dotDmg).toBe(lost(m)); expect(runStats().moves.coat).toMatchObject({ name: '淬毒', dmg: lost(m) });
  });
  it('no limit to how many', () => { const m = foe(200); for (let i = 0; i < 300; i++) coat(m, 1, 'atk3'); expect(layersOn(m)).toBe(300); });
  it('a 飞刀 left in seeps one layer every two seconds and a half (BACKLOG 293, 307: one a second paid whoever only threw), one drawn out no more; an arrow of 箭雨 never', () => {
    const m = foe(200), o = foe(260); stickIn(m, 2); stickIn(o, 2, true); run(2.4); expect(layersOn(m)).toBe(0); run(0.15); expect([layersOn(m), layersOn(o)]).toEqual([2, 0]); run(2.5); expect(layersOn(m)).toBe(4);
    hitTarget(h(), m, { mult: 1, pull: true }, h().x, 'atk3', h().cast); pullOut(h()); expect(stuckIn(m)).toBe(0); run(2.6); expect(layersOn(m)).toBe(2 + 2 * C.pull.coat); // (the first two have run out: 3 s each; those of the two drawn out are on yet, BACKLOG 313)
  });
  it('his smoke is a fog: a layer every half second on whoever is in it, a boss too; nobody outside', () => { const m = foe(30), b = foe(-50, 'boss', 'hawk'), off = foe(170); for (const e of [m, b, off]) e.stun = 0; cast('smoke'); until(() => runStats().moves.smoke?.dmg > 0); const hold = (): void => { m.x = h().x + 30; b.x = h().x - 50; off.x = h().x + 170; tick(STEP); }; for (let i = 0; i < 130; i++) hold(); expect(layersOn(m)).toBe(4); expect(layersOn(b)).toBe(4); expect(layersOn(off)).toBe(0); });
  it('none for a 刺客 of no branch, an 影舞者, another branch\'s move, a trap; their 蛇吻 poisons as it did', () => {
    const m = foe(30); hitTarget(h(), m, { mult: 1, coat: 1 }, h().x, 'beartrap', h().cast); hitTarget(h(), m, { mult: 1, coat: 1, trap: true }, h().x, 'atk3', h().cast); expect(layersOn(m)).toBe(0);
    for (const b of [null, 'raven'] as const) { hall(b); const q = foe(40); cast('fang'); until(() => lost(q) > 0); tick(STEP); expect([layersOn(q), has(q, 'poison')]).toEqual([0, true]); stickIn(q, 3); run(1.7); expect(layersOn(q)).toBe(0); expect(fiveDot(q, 'fang')).toBe(1); expect(venomHud()).toBeNull(); }
  });
  it('it falls: nothing of it is left on; a post stood up again neither', () => { const m = foe(40); m.hp = 5; coat(m, 20, 'atk1'); run(0.6); expect(m.dead).toBe(true); expect(m.coat).toBeUndefined(); const p = plainPost(makeMon('post', 500, 222), 9, 500, 222); coat(p, 4, 'atk1'); expect(layersOn(p)).toBe(4); standUp(p); expect(layersOn(p)).toBe(0); });
});

describe('五毒', () => {
  it('each sort on them makes a blow so much stronger, whoever put it on; 破甲, 减速, 感电, 束缚 count for nothing', () => {
    const m = foe(30), up = (k = 'atk1'): number => heroTerms(m, 1, k).up; expect(up()).toBe(0); for (const k of ['break', 'slow', 'shock', 'bind'] as const) afflict(m, k, 'x', 60); expect(up()).toBe(0);
    SORTS.forEach((s, i) => { put(m, s); expect(up()).toBeCloseTo(C.five.up * (i + 1)); }); expect(up('beartrap')).toBe(0); expect(up('detonate')).toBeCloseTo(C.five.up * 5);
  });
  it('what goes on hurting: its base stays as it went on, the sorts of each moment on top; the fifth makes the ticks after it half as much again, not those before', () => {
    const m = foe(200); coat(m, 40, 'atk1'); const per = 40 * coatPer(C, m), at: number[] = [], one = (): void => { const was = m.hp; until(() => m.hp < was, 1); at.push(was - m.hp); };
    one(); afflict(m, 'blind', 'sand', 60); one(); afflict(m, 'numb', 'fang', 60); one(); expect(at).toEqual([1, 2, 3].map((n) => Math.round(per * (1 + C.five.up * n)))); expect(m.coat!.on[0].per * 40).toBeCloseTo(per);
    afflict(m, 'bleed', 'fang', 60); afflict(m, 'burn', 'fang', 60); const bleed = m.fx!.bleed!.per; expect(fiveDot(m, 'fang')).toBeCloseTo((1 + C.five.up * 5) * C.five.full); W.nums = []; until(() => W.nums.some((q) => q.kind === 'bleed'), 1); expect(Number(W.nums.find((q) => q.kind === 'bleed')!.v)).toBe(Math.round(bleed * fiveDot(m, 'fang'))); expect(m.fx!.bleed!.per).toBe(bleed);
    expect(runStats().branch.fulls).toBe(1); cure(m); run(0.1); put(m, ...SORTS); run(0.1); expect(runStats().branch.fulls).toBe(2);
  });
});

describe('引爆', () => {
  it('takes at once what each tick would still have taken, × 1.15, at the 五毒 of that moment (counted tick by tick); 0.8 for each sort with it', () => {
    const set = (m: Mon): void => { coat(m, 7, 'atk1'); afflict(m, 'bleed', 'fang'); afflict(m, 'blind', 'sand'); }, a = foe(60), b = foe(600); set(a); set(b); run(1.2); coat(a, 5, 'atk3'); coat(b, 5, 'atk3'); expect(a.hp).toBe(b.hp);
    // the other one: what each tick takes from here on, every one at the sorts of now
    const k = fiveDot(b, 'atk1'), left = restOf(a); let ticks = 0; for (const g of b.coat!.on) ticks += g.k * g.n * g.per; const S = W.D.status.bleed, f = b.fx!.bleed!; ticks += (Math.floor(f.time / S.tick + 1e-6) - f.n) * f.per; expect(left).toBeCloseTo(ticks * k, 6);
    const T = heroTerms(a, K.mult * 3, 'detonate'), blow = directDmg({ ...T, crit: 1 }), was = a.hp; h().cds.detonate = 0; cast('detonate'); until(wentOff); const atOnce = was - a.hp; W.ents = [b]; h().x = b.x - 300;
    // (up to the snap both went on ticking)
    const before = b.hp; expect(was - before).toBeGreaterThanOrEqual(0); expect(runStats().branch.settleDmg).toBeGreaterThan(0); expect(Math.abs(atOnce - (was - before) - blow - runStats().branch.settleDmg)).toBeLessThanOrEqual(1);
    b.fx!.blind!.time = 60; const rest = restOf(b); let gone = 0; b.fx!.bleed!.time += 0; const mults: number[] = []; while (b.coat || b.fx?.bleed) { const hp = b.hp, q = fiveDot(b, 'atk1'); tick(STEP); if (b.hp < hp) { mults.push(q); gone += (hp - b.hp) * (k / q); } } // (as the bleed runs out the ticks after it are weaker: put back to the sorts of the snap)
    expect(Math.abs(gone - rest)).toBeLessThanOrEqual(mults.length * 2); expect(Math.abs(runStats().branch.settleDmg - rest * K.more)).toBeLessThanOrEqual(2);
  });
  it('all five are used up, the 飞刀 stay in; from three sorts on it is a 重击', () => {
    for (const n of [1, 2, 3, 5]) { hall(); const b = foe(100, 'boss', 'hawk'), m = foe(60); put(b, ...SORTS.slice(0, n)); put(m, ...SORTS.slice(0, n)); stickIn(m, 2); afflict(m, 'break', 'x', 60); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.brkCd = 0; b.face = -1; cast('detonate'); until(wentOff); expect(b.state === 'interrupted', `${n}`).toBe(n >= K.heavyAt); expect([sortsOn(m), stuckIn(m), has(m, 'break')]).toEqual([[], 2, true]); expect(runStats().branch).toMatchObject({ detonates: 1, snapped: 2, kinds: 2 * n }); }
  });
  it('one number for all of it, larger; it can kill; only those with something on, within reach; nobody: a snap of the fingers', () => {
    const m = foe(100), clean = foe(60), far = foe(K.r + 40), weak = foe(-80); coat(m, 10, 'atk1'); put(m, 'blind'); put(far, 'poison'); weak.hp = 40; coat(weak, 30, 'atk1'); W.nums = []; cast('detonate'); until(wentOff); const mine = W.nums.filter((q) => q.ref === m && q.kind !== 'poison'); expect(mine).toHaveLength(1); expect(Number(mine[0].v)).toBeGreaterThan(runStats().branch.settleDmg * 0.4);
    expect(lost(clean)).toBe(0); expect(layersOn(far)).toBe(1); expect(weak.dead).toBe(true); expect(snapped()!.hits.map((q) => q.m)).toEqual(expect.arrayContaining([m, weak])); hall(); cast('detonate'); until(wentOff); expect(snapped()!.hits).toEqual([]); expect(runStats().branch.detonates).toBe(0);
  });
  it('the counts: the settled blood under 引爆, by the way of 持续伤害', () => { const m = foe(80); coat(m, 30, 'atk1'); cast('detonate'); until(wentOff); const s = runStats(); expect(s.moves.detonate.dmg).toBeGreaterThan(s.branch.settleDmg); expect(s.ways.dot).toBe(s.branch.settleDmg + s.branch.dotDmg); });
  it('half a beat after the fingers, though he has moved on by then; another room before that: nothing', () => { const m = foe(80); coat(m, 10, 'atk1'); cast('detonate'); until(() => !!snapped()); expect(runStats().branch.settleDmg).toBe(0); expect(layersOn(m)).toBe(10); run(K.beat - 0.02); press('roll'); until(wentOff); expect(h().mkey).toBe('roll'); expect(layersOn(m)).toBe(0); hall(); coat(foe(80), 5, 'atk1'); cast('detonate'); until(() => !!snapped()); knivesLeave(); run(0.5); expect(runStats().branch.detonates).toBe(0); });
  it('he falls before it goes off: nothing, and nothing left to draw', () => { const m = foe(80); coat(m, 10, 'atk1'); cast('detonate'); until(() => !!snapped()); h().dead = true; run(0.3); expect(snapped()).toBeNull(); expect(runStats().branch.detonates).toBe(0); });
  it('another room: the last one is forgotten', () => { cast('detonate'); until(wentOff); knivesLeave(); expect(snapped()).toBeNull(); });
});

describe('what the HUD and the info say', () => {
  it('the nearest one within reach of a 引爆 with something on', () => { const a = foe(90), b = foe(40); expect(venomHud()).toEqual({ layers: 0, sorts: [] }); coat(a, 4, 'atk1'); expect(venomHud()).toEqual({ layers: 4, sorts: ['poison'] }); put(b, 'blind'); expect(venomHud()).toEqual({ layers: 0, sorts: ['blind'] }); });
  it('with 技能范围 it sees as far as the 引爆 goes', () => { setAttrs({ range: 0.5 }); const m = foe(300), o = foe(400); coat(m, 10, 'atk1'); coat(o, 3, 'atk1'); expect(venomHud()!.layers).toBe(10); expect(snapReach(h())).toEqual([m]); cast('detonate'); until(wentOff); expect(snapped()!.hits.map((q) => q.m)).toEqual([m]); });
  it('蛇吻, 烟雾弹, 撒沙, 引爆 as a 毒牙 has them; 五毒 last of what hurts', () => {
    const say = (k: string, b: 'venom' | 'raven' | null = 'venom'): string => skillInfo(k as never, b)!.lines.map((l) => l.text).join('\n'), line = '身上每多一种异常，伤害 +5%，凑到五种。';
    expect(say('fang')).toContain('一下叠 7 层毒。'); expect(say('fang')).toContain(`毒层：每跳`); expect(say('fang')).not.toContain('中毒：每跳'); expect(say('fang', 'raven')).toContain('中毒：每跳'); expect(say('fang', 'raven')).not.toContain('层毒');
    expect(say('smoke')).toContain('毒雾'); expect(say('smoke', null)).not.toContain('毒雾'); expect(say('sand')).toMatch(/挂上致盲，[\d.]+ 秒。/); for (const t of ['当场结清 115%', '满 3 种算重击', '多萝西', '每种异常：60%', '五种凑齐，没跳完的伤害再 ×1.4', '6 秒']) expect(say('detonate'), t).toContain(t);
    for (const k of ['fang', 'sand', 'detonate', 'sweep', 'jabs', 'knifeFan']) expect(say(k), k).toContain(line); for (const k of ['arrowRain', 'hookChain', 'guard']) expect(say(k), k).not.toContain(line);
    const told = (n: string): string => passiveInfo('venom', n)!.lines.map((l) => l.text).join(''); expect(told('淬毒')).toMatch(/每层 [\d.]+ 秒/); expect(told('五毒')).toContain('伤害 +5%'); expect(told('五毒')).toContain('每一跳 ×1.4');
  });
});
