// BACKLOG 336 (SPEC M11 三个觉醒, docs/CLASS.md 惩戒骑士的觉醒技): 宣判 by real presses, a line of its reaction table each: what is handed on, to whom and never twice, what it does for the 夜罚者; 末日审判: what it counts and when,
// whom it strikes, 灼罪 on them; 霸体 and 无敌 as statusOf has them; the words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, resetDojo, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict, has } from '../../src/logic/afflict';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { setBranch } from '../../src/logic/branch';
import { allSins, doomedNow, doomMult, handedNow, sentenceSpec } from '../../src/logic/sentence';
import { boxNow, countSins, setBox, sinOn, SINS, sinsOn, type Sin } from '../../src/logic/sins';
import { nightNow, nightOn } from '../../src/logic/night';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { statusOf } from '../../src/logic/status';
import { dojoStats } from '../../src/logic/dojoStats';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, A = S.sentence.awaken!.sentence!, U = S.sentence.unleash!, R = U.doom!, N = DEFAULT_DATA.branches.judge.core!.sins!.night, HP = 1e7;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch('judge'); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true, infMp: true });
  save.bar = ['sentence', 'sunder', 'chains', 'burnSin', 'dread', 'verdict', 'avatar', 'bash', 'maul', 'swath', 'guard', 'lightHammer', 'dragonBreath', 'dragonRush'] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 400, y: 222, face: 1, inv: 0, maxHp: 1e6, hp: 1e6 }); setBox(0);
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9, pdef: 0, km: 0, lm: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const begin = (k: string): void => { until(free, 5); h().cds[k] = 0; const c = h().cast; press(k as never); until(() => h().cast > c && h().mkey === k); };
const cast = (k: string): void => { begin(k); until(free, 5); };
const open = (): void => { cast('sentence'); expect(sentenceSpec()).not.toBeNull(); };
/** A blow of 惩戒 that brings nothing of its own, by hand. */
const punish = (m: Mon): boolean => { const ok = hitTarget(h(), m, { mult: 1, punish: 'draws', stop: 0 }, h().x, 'verdict', ++h().cast); secs(A.fly + 0.03); return ok; };
const put = (m: Mon, ...l: Sin[]): void => { for (const s of l) afflict(m, s, 'test', 60); };
beforeEach(() => { overrideRandom(() => 0.999); hall(); });
afterEach(() => { overrideRandom(null); endDojo(); resetDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, held: {} }); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });

describe('the state', () => {
  it('open: untouchable as the white outline says; 25 s; the same price as every 觉醒技', () => {
    begin('sentence'); steps(1); expect(statusOf(h())).toBe('inv'); until(free); expect(awakeNow()).toMatchObject({ key: 'sentence', released: false }); expect([S.sentence.mp, S.sentence.cd, S.sentence.awaken!.time]).toEqual([100, 60, 25]);
  });
  it('nothing of it before, nor after', () => { const a = foe(40), b = foe(90); put(a, 'break', 'burn'); punish(a); expect(sinsOn(b)).toEqual([]); open(); awakeNow()!.left = 0.001; steps(2); punish(a); expect(sinsOn(b)).toEqual([]); });
  it('another room: nothing on its way, a blade not down yet never comes', () => { open(); begin('sentence'); enterRoom(0); secs(2); expect(doomedNow()).toBeNull(); });
});

describe('惩戒 hands on', () => {
  it('all five, to all within reach and nobody farther; what they have already is left as it was', () => {
    open(); const a = foe(40), b = foe(40 + A.r - 10), c = foe(40 + A.r + 40), d = foe(-30); put(a, ...SINS); put(d, 'feeble'); const was = d.fx!.feeble; punish(a);
    for (const s of SINS) { expect(sinOn(b, s), s).toBe(true); expect(sinOn(d, s), s).toBe(true); } expect(sinsOn(c)).toEqual([]); expect(d.fx!.feeble).toBe(was);
  });
  it('on its way a fifth of a second, one of a kind to each; written down as it gets there, as long as the skill that lays it: no lock of its own is heard', () => {
    open(); const a = foe(40), a2 = foe(50), b = foe(110); put(a, 'burn', 'bind'); put(a2, 'burn'); for (const m of [a, a2]) hitTarget(h(), m, { mult: 1, punish: 'draws', stop: 0 }, h().x, 'verdict', ++h().cast); expect(handedNow().filter((q) => q.m === b)).toHaveLength(2); expect(sinsOn(b)).toEqual([]); secs(A.fly - 0.05); expect(sinsOn(b)).toEqual([]); secs(0.07); expect(sinsOn(b)).toEqual(['bind', 'burn']); expect(b.sinned).toBe(2);
    const long = (m: Mon, s: 'bind' | 'burn'): number => m.fx![s]!.time; afflict(a2, 'bind', 'x', 1.5); expect(long(b, 'bind')).toBeCloseTo(long(a2, 'bind')); afflict(a2, 'burn', 'x', 5); delete a2.fx!.burn; afflict(a2, 'burn', 'x', 5); expect(long(b, 'burn')).toBeCloseTo(long(a2, 'burn'));
  });
  it('what was handed on is not handed on again; laid down by his own hand it is his own', () => {
    open(); const a = foe(40), b = foe(150), c = foe(260); put(a, 'break'); punish(a); expect(sinsOn(b)).toEqual(['break']); expect(sinsOn(c)).toEqual([]); punish(b); expect(sinsOn(c)).toEqual([]);
    afflict(b, 'break', 'sunder'); punish(b); expect(sinsOn(c)).toEqual(['break']);
  });
  it('the same one once in half a second', () => {
    open(); const a = foe(40), b = foe(90); put(a, 'break'); punish(a); expect(sinsOn(b)).toEqual(['break']); put(a, 'burn'); punish(a); expect(sinsOn(b)).toEqual(['break']); secs(A.gap); punish(a); expect(sinsOn(b)).toEqual(['break', 'burn']);
  });
  it('the one it fells hands on too', () => { open(); const a = foe(40), b = foe(90); put(a, 'break'); a.hp = 1; punish(a); expect(a.dead).toBe(true); expect(sinsOn(b)).toEqual(['break']); });
  it.each(['bash', 'maul'])('%s: its own 虚弱 goes with the rest', (k) => { open(); const a = foe(36), b = foe(150); put(a, 'break'); cast(k); secs(0.3); expect(sinsOn(b)).toEqual(expect.arrayContaining(['feeble', 'break'])); });
  it('盾砸 too', () => { open(); const a = foe(36), b = foe(150); inp.held.atk = true; until(() => countSins(b) > 0, 5); inp.held.atk = false; expect(sinsOn(b)).toEqual(['feeble']); expect(has(a, 'feeble')).toBe(true); });
  it('a boss: 禁锢 and 恐惧 do not hold him, they count', () => { open(); const a = foe(40), b = foe(110, 'boss', 0, 'foreman'); put(a, 'bind', 'fear'); punish(a); expect([has(b, 'bind'), has(b, 'fear'), countSins(b)]).toEqual([false, false, 2]); });
  it('fifty of them in a heap, each with five: it ends, and nobody has more than five', () => { open(); const l = Array.from({ length: 50 }, (_, i) => foe(30 + (i % 10), 'golem', (i % 5) - 2)); for (const m of l) put(m, ...SINS); const t = performance.now(); cast('verdict'); cast('maul'); expect(performance.now() - t).toBeLessThan(3000); for (const m of l) expect(countSins(m)).toBeLessThanOrEqual(5); expect(allSins()).toBeGreaterThan(200); });
  it('fifty in a heap, five against one: one blow and all have them', () => { open(); const l = Array.from({ length: 50 }, (_, i) => foe(30 + (i % 10), 'golem', (i % 5) - 2)); put(l[0], ...SINS); punish(l[0]); expect(allSins()).toBe(250); });
});

describe('the 夜罚者', () => {
  it('化身 with ten in the box, not with less; before the state it must be full', () => {
    setBox(99); press('avatar'); steps(20); expect(nightOn()).toBe(false); open(); setBox(A.least - 0.5); press('avatar'); steps(20); expect(nightOn()).toBe(false); setBox(A.least); cast('avatar'); expect(nightOn()).toBe(true);
  });
  it('each one handed on: a quarter of a second more of it', () => {
    open(); setBox(60); cast('avatar'); const a = foe(40), b = foe(90), c = foe(100); put(a, 'break', 'burn'); setBox(50); hitTarget(h(), a, { mult: 1, punish: 'draws', stop: 0 }, h().x, 'verdict', ++h().cast); const v0 = boxNow()!.v; until(() => countSins(c) === 2); const drew = DEFAULT_DATA.branches.judge.core!.sins!.box.each * 2;
    expect([countSins(b), countSins(c)]).toEqual([2, 2]); expect(v0).toBeCloseTo(50 + drew, 5); expect(nightNow()!.left).toBeCloseTo((50 + drew) / N.leak + 4 * A.secs - A.fly, 1); expect(boxNow()!.v).toBeCloseTo(nightNow()!.left * N.leak, 5);
  });
  it('himself: handing on puts nothing into the box', () => { open(); const a = foe(40); foe(90); put(a, 'break'); setBox(20); punish(a); expect(boxNow()!.v).toBeCloseTo(20 + DEFAULT_DATA.branches.judge.core!.sins!.box.each); });
});

describe('the others', () => {
  it.each(['swath', 'lightHammer', 'dragonBreath'])('%s on somebody with nothing against him: 虚弱; with something: only that', (k) => {
    open(); const a = foe(50), had = k === 'dragonBreath' ? 'burn' : 'feeble'; begin(k); until(() => lost(a) > 0, 4); steps(1); expect(sinsOn(a)).toContain(had); until(free, 5); hall(); open(); const b = foe(50); put(b, 'break'); cast(k); expect(sinOn(b, 'feeble')).toBe(false);
  });
  it('直劈: 虚弱; before the state, nothing', () => { const a = foe(36); inp.held.atk = true; until(() => lost(a) > 0); inp.held.atk = false; expect(sinsOn(a)).toEqual([]); until(free); open(); a.fx = {}; inp.held.atk = true; const was = a.hp; until(() => a.hp < was); inp.held.atk = false; expect(sinsOn(a)).toEqual(['feeble']); });
  it('破甲斩: a wave out of the cut, 破甲 on all in its way', () => { const far = foe(200), back = foe(-60); cast('sunder'); secs(0.6); expect(sinsOn(far)).toEqual([]); open(); cast('sunder'); secs(0.6); expect(sinsOn(far)).toContain('break'); expect(lost(back)).toBe(0); });
  it('审讯锁链: all round him, those behind are hauled past him to where he strikes', () => {
    const b0 = foe(-120); cast('chains'); expect(lost(b0)).toBe(0); b0.remove = true; open(); const a = foe(120, 'skeleton'), b = foe(-120, 'skeleton'), c = foe(-90, 'skeleton'); a.km = b.km = c.km = 1; begin('chains'); until(() => h().mt > 0.36); for (const m of [a, b, c]) expect(sinOn(m, 'bind')).toBe(true);
    const K = S.chains.haul!; for (const m of [a, b, c]) { expect(m.x - h().x).toBeGreaterThan(K.to - 6); expect(m.x - h().x).toBeLessThan(K.to + 2 * K.gap + 10); }
  });
  it('焚罪 takes those with nothing against them', () => { const a = foe(60); cast('burnSin'); expect(lost(a)).toBe(0); open(); cast('burnSin'); expect(lost(a)).toBeGreaterThan(0); expect(sinsOn(a)).toContain('burn'); });
  it('威压 and 处刑 are ready sooner', () => { const was = [skillCd('dread', 14), skillCd('verdict', 12)]; open(); expect(skillCd('dread', 14)).toBeCloseTo(was[0] * 0.5); expect(skillCd('verdict', 12)).toBeCloseTo(was[1] * 0.4); expect(skillCd('sunder', 5)).toBeCloseTo(5); });
  it('处刑: who stands near and was not under it has a share for what is against him; with nothing, none', () => {
    open(); const a = foe(40), b = foe(-60), c = foe(-50), far = foe(300); put(b, 'feeble', 'bind'); put(far, 'feeble'); cast('verdict'); expect(h().cds.verdict).toBeGreaterThan(0); const V = S.verdict.hits![0], C = DEFAULT_DATA.branches.judge.core!.sins!;
    const unit = (m: Mon, mult: number): number => lost(m) / mult / (1 + C.up * 2); expect(lost(b)).toBeGreaterThan(0); expect(lost(c)).toBe(0); expect(lost(far)).toBe(0); expect(unit(b, (V.mult! + V.sin! * 2) * A.rest.k)).toBeCloseTo(lost(a) / V.mult!, -1);
  });
  it('处刑\'s share comes a moment later, and whom it fells gives the box nothing', () => {
    open(); const a = foe(40), b = foe(-60); put(b, 'feeble'); b.hp = 1; setBox(0); begin('verdict'); until(() => lost(a) > 0); expect(b.dead).toBeFalsy(); const v = boxNow()!.v; until(() => !!b.dead, 1); expect(boxNow()!.v).toBeCloseTo(v);
  });
  it('破甲斩: whom the sword had the wave leaves be', () => { const one = (up: boolean): number => { hall(); if (up) open(); const a = foe(40); cast('sunder'); secs(0.6); return lost(a); }; expect(one(true)).toBe(one(false)); });
  it('on the 训练场 too: whom the sword had, neither the wave nor what is left of a 处刑 strikes', () => { const one = (k: string, train: boolean): number => { hall(); open(); if (train) game.train = { near: null } as never; const a = foe(40); cast(k); secs(0.8); game.train = null; return lost(a); }; for (const k of ['sunder', 'verdict']) expect(one(k, true), k).toBe(one(k, false)); });
  it('审讯锁链 with his face to the shut door: nobody is hauled past it', () => { open(); game.doorOpen = false; h().x = 980; const a = foe(-100, 'skeleton'); a.km = 1; begin('chains'); until(() => h().mt > 0.36); expect(sinOn(a, 'bind')).toBe(true); expect(a.x).toBeLessThanOrEqual(DOOR_STOP); });
  it('what a 完美举盾 sends back: three against whom it strikes', () => { open(); const a = foe(200); hitTarget(h(), a, { mult: 1 }, h().x, 'guard', h().cast); expect(sinsOn(a)).toEqual(['feeble', 'break', 'fear']); });
  it('a 完美举盾: three against whoever struck, there and then', () => {
    open(); const a = foe(40), b = foe(90); until(free); h().cds.guard = 0; inp.held.guard = true; press('guard'); until(() => h().state === 'guard'); hitTarget(a, h(), { mult: 1 }, a.x); inp.held.guard = false; expect(sinsOn(a)).toEqual(['feeble', 'break', 'fear']); expect(sinsOn(b)).toEqual([]); expect(awakeStats().reacts.guard).toBe(1);
  });
  it('held off later than that: nothing', () => { open(); const a = foe(40); h().cds.guard = 0; inp.held.guard = true; press('guard'); until(() => h().state === 'guard'); secs(0.5); hitTarget(a, h(), { mult: 1 }, a.x); inp.held.guard = false; expect(sinsOn(a)).toEqual([]); });
});

describe('末日审判', () => {
  const doom = (): void => { begin('sentence'); };
  it('霸体 to its end, 无敌 the first moments, as the outline says; the state goes on; once a state', () => {
    open(); const left = awakeNow()!.left; doom(); expect(h().move!.name).toBe('末日审判'); steps(1); expect(statusOf(h())).toBe('inv'); until(() => h().mt > 0.3); expect(statusOf(h())).toBe('armor'); until(() => h().mt > U.dur - 0.05); expect(statusOf(h())).toBe('armor'); until(free); expect(awakeNow()!.left).toBeGreaterThan(left - U.dur - 0.3); const c = h().cast; press('sentence'); steps(20); expect(h().cast).toBe(c);
  });
  it('counts what there is in the picture as it comes down, and strikes those in it', () => {
    open(); const a = foe(60), b = foe(100), out = foe(0); out.x = game.camX - 100; put(a, 'feeble'); put(out, 'feeble', 'break'); doom(); until(() => h().mt > 1); put(b, 'burn', 'break', 'bind'); expect(doomedNow()).toBeNull(); until(() => !!doomedNow()); expect(h().mt).toBeCloseTo(R.t, 1); expect(doomedNow()!.n).toBe(4); steps(1);
    expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBeGreaterThan(0); expect(lost(out)).toBe(0); expect([sinOn(a, 'burn'), sinOn(b, 'burn'), sinOn(out, 'burn')]).toEqual([true, true, false]);
  });
  it('heavier for each of them, and more for his own: nobody\'s, five on another, five on himself, both', () => {
    const one = (own: number, others: number): number => { hall(); open(); const a = foe(60); put(a, ...SINS.slice(0, own)); for (let i = 0; i < others; i++) put(foe(100 + i), ...SINS); doom(); until(() => !!doomedNow()); return lost(a) / (1 + DEFAULT_DATA.branches.judge.core!.sins!.up * own); }, z = one(0, 0), at = (n: number, own: number): number => doomMult(R, n, own) / doomMult(R, 0, 0);
    expect(one(0, 1) / z).toBeCloseTo(at(5, 0), 2); expect(one(0, 5) / z).toBeCloseTo(at(25, 0), 2); expect(one(3, 0) / z).toBeCloseTo(at(3, 3), 1); expect(one(3, 2) / z).toBeCloseTo(at(13, 3), 1);
  });
  it('a 重击: a boss about to strike is broken off it', () => { open(); const b = foe(90, 'boss', 0, 'hawk'); doom(); until(() => h().mt > R.t - 0.05); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.brkCd = 0; until(() => !!doomedNow()); expect(b.state).toBe('interrupted'); });
  it('a row of its own in the 修炼场', () => { open(); foe(60); doom(); until(free, 4); expect(dojoStats()!.moves['sentence.unleash'].dmg).toBeGreaterThan(0); });
  it('the 夜罚者 does it too', () => { open(); setBox(100); cast('avatar'); setBox(100); const a = foe(60); doom(); until(() => !!doomedNow()); expect(nightOn()).toBe(true); expect(lost(a)).toBeGreaterThan(0); });
  it('the state over before it is down: it comes down all the same', () => { open(); foe(60); doom(); awakeNow()!.left = 0.2; until(() => !!doomedNow()); expect(awakeNow()).toBeNull(); });
});

describe('the words', () => {
  it('the skill page and the HUD: the numbers the fight has', () => {
    const q = skillInfo('sentence')!, t = q.lines.map((l) => l.text); for (const s of ['惩戒打中谁，把它的罪状抄给旁边的。', `长夜有 ${A.least} 点就能化身，不用装满。`, '每抄出一条，化身多撑 0.25 秒。', '威压冷却只剩 50%，处刑 40%。', '处刑劈完，旁边有罪状的也挨 40%。', '末日审判：全场每条罪状，伤害加 6%。', '它自己身上的，每条再加 100%。']) expect(t, s).toContain(s); expect(q.parts.map((p) => p.part)).toEqual(['剑光', '行刑剑', '余波']); expect(t.join()).not.toMatch(/[{}]|NaN|undefined/);
    expect(skillInfo('burnSin')!.lines.map((l) => l.text)).toContain('身上没有罪状的，不烧。'); open(); put(foe(60), ...SINS); expect(statusInfo({ id: 'awake' })!.lines.map((l) => l.text)).toContain('全场一共 5 条罪状，伤害加 30%。'); expect(skillInfo('burnSin')!.lines.map((l) => l.text)).toContain('宣判里，没有罪状的也烧。');
    setBox(30); expect(statusInfo({ id: 'reliquary' })!.lines.map((l) => l.text)).toContain('长夜够了，按化身。'); setBox(5); expect(statusInfo({ id: 'reliquary' })!.lines.map((l) => l.text)).not.toContain('长夜够了，按化身。');
  });
});
