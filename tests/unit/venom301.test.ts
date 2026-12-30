// BACKLOG 301 (SPEC M10 刺客的套装和史诗, docs/CLASS.md 毒牙 专属装备): 蛇医, 五味, 蝎尾 and 药罐子: each count and each pair of 匕首, one piece short, another branch, what they may not do; bogs that lie over
// one another; 五味, 毒巢 and 药罐子 at once come to an end; whose count the fifth blow is.
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { epicEffect, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict, has } from '../../src/logic/afflict';
import { handOn, nestDrops, nestSpec } from '../../src/logic/nest';
import { coat, coatTicks, layer, layersOn, ownSorts, restOf, sortsOn, SORTS } from '../../src/logic/venom';
import { bogBid, bogsNow, pearlsNow, petals, tailReady } from '../../src/logic/venomGear';
import { heroStats } from '../../src/logic/heroStats';
import { faithTime } from '../../src/logic/damage';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { TXT } from '../../src/logic/text';
import type { Hero, Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, K = S.detonate.snap!, CORE = DEFAULT_DATA.branches.venom.core!.venom!, ORDER = S.nest.awaken!.nest!.order;
const BOG = DEFAULT_DATA.sets.snakeDoctor.bonus['5']!.bog!, AGAIN = DEFAULT_DATA.sets.fiveFlavors.bonus['3']!.relapse!, JAR = DEFAULT_DATA.epics.medicineJar as unknown as { reach: number; fly: number; hit: { mult: number } };
const DOC = E.filter((q) => q.set === 'snakeDoctor').map((q) => q.name), FIVE = E.filter((q) => q.set === 'fiveFlavors').map((q) => q.name);
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
const BAR = ['nest', 'detonate', 'smoke', 'fang', 'sand', 'acid', 'numbDart', 'rend', 'jabs', 'sweep'];
function hall(names: string[] = [], branch: BranchId = 'venom'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(40); setHeroSw({ learnAll: true, infMp: true, noCd: false }); setBranch(branch);
  for (const n of names) { const id = E.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[id].slot] = save.bag.length - 1; }
  for (const e of posts()) e.remove = true; run(STEP); save.bar = [...BAR, ...Array(14 - BAR.length).fill(null)] as typeof save.bar; Object.assign(h(), { x: 400, y: 236, face: 1 }); game.god = true;
}
const HP = 1e7, lost = (m: Mon): number => HP - m.hp, gear = (n: string): number => runStats().gear[n]?.n ?? 0, dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;
function foe(dx: number, dy = 0, kind: MonKind = 'skeleton', hp = HP, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp, maxHp: hp, pdef: 0, mdef: 0, km: 0, lm: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { until(free); h().cds[k] = 0; const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const use = (k: string): void => { cast(k); until(free); };
/** 引爆, and the moment it has gone off. */
function snap(): void { const n = h().cast; cast('detonate'); until(() => h().mt >= K.t + K.beat + 0.02 || (h().cast > n && free())); run(0.05); }
const all = (m: Mon, n = 3): void => { coat(m, n, 'fang'); for (const s of SORTS) if (s !== 'poison') afflict(m, s, 'rend'); }, clean = (m: Mon): void => { m.fx = {}; m.coat = undefined; };
const hit = (m: Mon, key = 'atk1', c = ++h().cast): void => { hitTarget(h(), m, { mult: 0.1, light: true, stop: 0 }, h().x, key, c); };
beforeEach(() => { overrideRandom(() => 0.999); });
afterEach(() => { overrideRandom(null); endDojo(); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('the pieces', () => {
  it('names, slots, affixes and words as CLASS.md\'s and STORY.md\'s tables have them; at the end of the list; the branch\'s own', () => {
    const mine = E.slice(508, 518); expect(mine.every((q) => q.branch === 'venom' && q.lv === 40)).toBe(true); expect([DOC.length, FIVE.length, mine.length]).toEqual([5, 3, 10]);
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 毒牙')[1].split('\n### ')[0], story = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（刺客）')[1], word: Record<string, (v: number) => string> = { str: (v) => `力量 +${v}`, fai: (v) => `信仰 +${v}`, aspd: (v) => `攻击速度 +${v * 100}%` };
    for (const q of mine) { const row = doc.split('\n').filter((l) => l.startsWith(`| ${q.set ? DEFAULT_DATA.sets[q.set].name : q.name} |`)).at(-1)!; expect(row).toContain(q.name); const fix = Object.entries(q.affix!).map(([k, v]) => word[k](v)).join('，'); expect(row, q.name).toContain(`| ${fix} |`); expect(row).toContain(`| ${q.desc} |`); }
    expect(E.find((q) => q.name === '五味的辣椒戒')!.ring).toBe('dotUp'); hall();
    const secs = Math.round(10 * (faithTime(6, heroStats().fai) - faithTime(5, heroStats().fai))) / 10; expect(secs).toBeGreaterThanOrEqual(1);
    expect([2, 3, 5].map((n) => setEffect('snakeDoctor', n))).toEqual(['烟雾弹冷却 -25%。', `每层毒多留 ${secs} 秒。`, '毒雾落地，变成一片毒沼，留 8 秒。踩着就一层层中毒。引爆时，毒沼一起炸。']);
    expect([2, 3].map((n) => setEffect('fiveFlavors', n))).toEqual(['引爆多结清 10%。', '引爆凑满五种的敌人，五种从头再挂一遍。同一个敌人，5 秒一次。']); expect([epicEffect('scorpion'), epicEffect('medicineJar')]).toEqual(['普攻每第 5 下，挂一种它还没有的异常。', '引爆时，它有几种异常，就溅出几颗毒珠。溅到谁，谁就染上那一种。']);
    const T = TXT.gear; for (const t of [...Object.values(T.sets.snakeDoctor).flat(), ...Object.values(T.sets.fiveFlavors).flat(), ...T.epics.scorpion, ...T.epics.medicineJar]) expect(story).toContain(t);
  });
  it('the skills say so, with the numbers the fight takes; without them not', () => {
    hall([...DOC, ...FIVE, '药罐子']); expect(gearSkillLines('smoke').join()).toContain('毒沼'); expect(gearSkillLines('detonate').join()).toMatch(/五种从头再挂一遍.*毒珠/); const t = skillInfo('detonate')!; expect(t.parts.filter((p) => p.part === '毒沼' || p.part === '毒珠').map((p) => p.mult)).toEqual([BOG.hit.mult, JAR.hit.mult]); expect(JSON.stringify(t.lines)).toContain('130%');
    const secs = (): string => JSON.stringify(passiveInfo('venom', '淬毒')); const long = secs(); hall(DOC.slice(0, 2)); expect(secs()).not.toBe(long); const u = skillInfo('detonate')!; expect(u.parts.map((p) => p.part)).toEqual(['几种']); expect(JSON.stringify(u.lines)).toContain('120%');
  });
  it('the numbers in the data are SPEC\'s', () => { const spec = fs.readFileSync('SPEC.md', 'utf8'); for (const t of ['烟雾弹冷却 ×0.75 ／ 毒层 5 → 6 秒', '半径 80，留 8 秒，踩着每 0.5 秒 1 层', '引爆结清 ×1.2 → ×1.3', '同一个敌人 5 秒一次', '各飞向 150 以内']) expect(spec).toContain(t); expect([BOG.r, BOG.time, BOG.every, BOG.coat, BOG.hit.mult, AGAIN.coat, AGAIN.gap, JAR.reach, JAR.hit.mult]).toEqual([80, 8, 0.5, 1, 2.4, 5, 5, 150, 0.8]); });
});

describe('蛇医', () => {
  it('2 件: 烟雾弹 comes back sooner; one piece, or another branch: not', () => { hall(DOC.slice(0, 1)); const cd = skillCd('smoke', 9); hall(DOC.slice(0, 2)); expect(skillCd('smoke', 9)).toBeCloseTo(cd * 0.75); hall(DOC, 'raven'); expect(skillCd('smoke', 9)).toBeCloseTo(cd); });
  it('3 件: a layer ticks 6 s in place of 5, each tick as hard; two pieces: 5', () => {
    const of = (l: string[]): [number, number] => { hall(l); const m = foe(200); coat(m, 1, 'fang'); const n = coatTicks(CORE), per = m.coat!.on[0].per; expect(m.coat!.on[0].n).toBe(n); expect(n).toBe(Math.floor(faithTime(l.length > 2 ? 6 : 5, heroStats().fai) / 0.5 + 1e-6)); return [n, per / heroStats().patk]; };
    const [a, p] = of(DOC.slice(0, 2)), [b, q] = of(DOC.slice(0, 3)); expect(b).toBeGreaterThanOrEqual(a + 2); expect(q / p).toBeGreaterThan(0.9); expect(q / p).toBeLessThan(1.15);
  });
  it('5 件: where the smoke goes off a bog, 80 px, 8 s; a layer each half second on whoever stands in it, a boss too; nobody outside, nobody in the air', () => {
    hall(DOC); use('smoke'); expect(bogsNow()).toHaveLength(1); expect(bogsNow()[0]).toMatchObject({ x: 400, y: 236 }); expect(bogsNow()[0].r).toBeCloseTo(80 * (1 + heroStats().range)); expect(gear('蛇医（5 件）')).toBe(1); run(3); /* (the fog is gone) */
    const m = foe(60), b = foe(-60, 0, 'boss', HP, 'hawk'), out = foe(130), row = foe(0, -40), up = foe(20), aloft = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) { up.z = 50; up.vz = 0; tick(STEP); } }; let n = layersOn(m); expect(n).toBe(0); for (let i = 0; i < 40 && !layersOn(m); i++) aloft(STEP); expect([layersOn(m), layersOn(b)]).toEqual([1, 1]); aloft(0.5); expect([layersOn(m), layersOn(b)]).toEqual([2, 2]); expect([layersOn(out), layersOn(row), layersOn(up)]).toEqual([0, 0, 0]);
    until(() => bogsNow().length === 0, 6); n = layersOn(m); run(0.6); expect(layersOn(m)).toBeLessThanOrEqual(n); expect(dmg('coat')).toBeGreaterThan(0); hall(DOC.slice(0, 4)); use('smoke'); expect(bogsNow()).toHaveLength(0);
  });
  it('5 件, 引爆: every bog goes, wherever; whoever stands in two of them is struck once; whoever it settles on, in one blow with it', () => {
    hall(DOC); use('smoke'); h().x = 440; use('smoke'); expect(bogsNow()).toHaveLength(2); for (const q of bogsNow() as unknown as { K: typeof BOG }[]) q.K = { ...q.K, every: 99 }; run(3.2);
    const both = foe(-20), one = foe(60), out = foe(-200), sick = foe(0); coat(sick, 4, 'fang'); h().x = 460; let n = 0; const numbers = (m: Mon): number => W.nums.filter((q) => q.ref === m && q.kind !== 'poison').length; cast('detonate'); until(() => bogsNow().length === 0); n = numbers(both); expect([n, numbers(one), numbers(sick)]).toEqual([1, 1, 1]);
    expect(lost(both)).toBe(lost(one)); expect(lost(both)).toBeGreaterThan(0); expect(lost(out)).toBe(0); expect(lost(sick)).toBeGreaterThan(lost(both)); expect(dmg('detonate')).toBeGreaterThan(0); until(free); const l = lost(both); run(1); expect(lost(both)).toBe(l); // (no second one)
  });
  it('5 件, nobody poisoned: it blows all the same; the bog is his 引爆\'s own, so 五毒 counts', () => {
    hall(DOC); use('smoke'); run(3.2); (bogsNow()[0] as { K: typeof BOG }).K = { ...BOG, every: 99 }; const a = foe(50); snap(); const plain = lost(a); expect(plain).toBeGreaterThan(0); expect(bogsNow()).toHaveLength(0);
    hall(DOC); const b = foe(50); use('smoke'); run(0.1); clean(b); b.hp = HP; all(b); (bogsNow()[0] as { K: typeof BOG }).K = { ...BOG, every: 99 }; const with5 = (() => { const rest = restOf(b) * K.more; snap(); return lost(b) - rest; })(); expect(with5).toBeGreaterThan(plain * ((K.mult * 5 + BOG.hit.mult) / BOG.hit.mult) * 1.5);
  });
  it('left behind in another room; he falls: no fault; a bot lays one where there is none', () => {
    hall(DOC); foe(40); expect(bogBid(h(), W.ents.filter((e): e is Mon => e.kind === 'skeleton'))).toBe(true); use('smoke'); expect(bogBid(h(), W.ents.filter((e): e is Mon => e.kind === 'skeleton'))).toBe(false); enterRoom(0); expect(bogsNow()).toHaveLength(0); hall([]); foe(40); expect(bogBid(h(), W.ents.filter((e): e is Mon => e.kind === 'skeleton'))).toBe(false);
  });
});

describe('五味', () => {
  it('2 件: 1.3 of what was to come in place of 1.2; one piece: 1.2', () => {
    const k = (l: string[]): number => { hall(l); const m = foe(60); coat(m, 200, 'fang'); cast('detonate'); let was = 0, r = 0; until(() => { const now = lost(m); if (m.coat === undefined) return true; r = restOf(m); was = now; return false; }); return (lost(m) - was) / r; }; const one = k(FIVE.slice(0, 1)), two = k(FIVE.slice(0, 2)); expect(two / one).toBeCloseTo(1.3 / 1.2, 1); expect(two).toBeGreaterThan(1.29);
  });
  it('3 件: whoever had all five has them all anew, five layers, his own; the same one not again for 5 s; four of them: nothing', () => {
    hall(FIVE); const m = foe(60), four = foe(90); all(m, 9); all(four); delete four.fx!.numb; snap(); expect(sortsOn(m)).toHaveLength(5); expect(layersOn(m)).toBe(AGAIN.coat); expect(ownSorts(m)).toHaveLength(5); expect(m.fx!.burn!.src).toBe('detonate'); expect(sortsOn(four)).toEqual([]); expect(gear('五味（3 件）')).toBe(1);
    until(free); snap(); expect(sortsOn(m)).toEqual([]); run(5); all(m); snap(); expect(sortsOn(m)).toHaveLength(5); hall(FIVE.slice(0, 2)); const q = foe(60); all(q); snap(); expect(sortsOn(q)).toEqual([]);
  });
  it('3 件: the petals come back one by one, all lit within half a second', () => { hall(FIVE); const m = foe(60); all(m); cast('detonate'); until(() => gear('五味（3 件）') > 0); const l: number[] = []; for (let i = 0; i < 40; i++) { tick(STEP); l.push(petals(m, sortsOn(m)).length); } expect(l[0]).toBeLessThan(2); expect(l.at(-1)).toBe(5); expect(l).toEqual([...l].sort((a, b) => a - b)); });
  it('3 件: it fells whoever it settles on: nothing on the fallen', () => { hall(FIVE); const m = foe(60, 0, 'skeleton', 5); all(m, 1); m.hp = 5; snap(); expect(m.dead).toBe(true); expect(gear('五味（3 件）')).toBe(0); });
});

describe('蝎尾', () => {
  it('every fifth 普攻 that lands puts on what is lacking, in 毒巢\'s order; the four before it, any other 匕首: nothing', () => {
    hall(['蝎尾']); const m = foe(30), got: string[] = []; for (let i = 1; i <= 25; i++) { const was = sortsOn(m); hit(m); const l = sortsOn(m).filter((s) => !was.includes(s)); expect(l.length, `${i}`).toBe(i % 5 ? 0 : 1); got.push(...l); expect(tailReady()).toBe(i % 5 === 4); } expect(got).toEqual(ORDER); expect(gear('蝎尾')).toBe(5); expect(m.fx!.bleed!.src).toBe('atk1');
    for (let i = 0; i < 5; i++) hit(m); expect(gear('蝎尾')).toBe(5); /* all five on: the fifth has nothing to hang */ hall(['药罐子']); const n = foe(30); for (let i = 0; i < 12; i++) hit(n); expect(sortsOn(n)).toEqual([]);
  });
  it('the count is his: it goes on with whoever the next blow lands on; one that strikes three counts once, and hangs one on each; a miss, a skill, a 飞刀 drawn out: none', () => {
    hall(['蝎尾']); const a = foe(30), b = foe(34), c = foe(38); hit(a); hit(b); hit(a); hit(c); expect(tailReady()).toBe(true); hit(a, 'jabs'); hit(a, 'pull'); hitTarget(h(), a, { mult: 0.1, stop: 0, light: true, still: true }, h().x, 'atk3', 7777); expect(tailReady()).toBe(true); coat(b, 1, 'fang');
    const n = ++h().cast; hit(a, 'atk2', n); hit(b, 'atk2', n); hit(c, 'atk2', n); expect([a, b, c].map((m) => sortsOn(m).length)).toEqual([1, 2, 1]); expect(has(b, 'bleed')).toBe(true); expect(tailReady()).toBe(false); for (let i = 0; i < 4; i++) hit(b); expect(tailReady()).toBe(true);
  });
  it('the one that fells somebody counts; two 飞刀 of one throw are two; by his own keys', () => {
    hall(['蝎尾']); const weak = foe(30, 0, 'skeleton', 1); hit(weak); expect(weak.dead).toBe(true); const m = foe(30), n = ++h().cast; hit(m, 'atk3', n); hit(m, 'atk3', n); hit(m); expect(tailReady()).toBe(true);
    hall(['蝎尾']); const k = foe(34); k.w = 30; for (let i = 0; i < 40 && gear('蝎尾') < 2; i++) { press('atk'); run(0.12); } expect(gear('蝎尾')).toBeGreaterThanOrEqual(2); expect(sortsOn(k).length).toBeGreaterThan(1);
  });
  it('another branch: none; another room: from one again', () => { hall(['蝎尾'], 'raven'); const m = foe(30); for (let i = 0; i < 10; i++) hit(m); expect(has(m, 'bleed')).toBe(false); hall(['蝎尾']); const q = foe(30); for (let i = 0; i < 4; i++) hit(q); enterRoom(0); expect(tailReady()).toBe(false); });
});

describe('药罐子', () => {
  const flown = (): void => until(() => pearlsNow().length === 0);
  it('a pearl for each 异常, spread over those near by, each strikes and puts on its own; never on the one it came off, nor beyond 150 px', () => {
    hall(['药罐子']); const m = foe(60), l = [foe(120), foe(150)], far = foe(260); all(m); snap(); expect(pearlsNow()).toHaveLength(5); expect(pearlsNow().every((p) => p.m && l.includes(p.m))).toBe(true); expect(l.map((o) => pearlsNow().filter((p) => p.m === o).length).sort()).toEqual([2, 3]); const was = lost(m); flown();
    expect(l.reduce((n, o) => n + sortsOn(o).length, 0)).toBe(5); expect(l.every((o) => lost(o) > 0 && ownSorts(o).length === 0)).toBe(true); expect(lost(m)).toBe(was); expect(lost(far)).toBe(0); expect(runStats().gear['药罐子'].n).toBeGreaterThanOrEqual(5); expect(dmg('药罐子')).toBeGreaterThan(0);
  });
  it('what came by pearl never makes another; nobody near: they fall; he falls, another room: gone', () => {
    hall(['药罐子']); const a = foe(60), b = foe(120); all(a); snap(); flown(); expect(sortsOn(b)).toHaveLength(5); until(free); snap(); expect(pearlsNow()).toHaveLength(0); expect(sortsOn(b)).toEqual([]);
    hall(['药罐子']); const c = foe(60); all(c); snap(); expect(pearlsNow()).toHaveLength(5); expect(pearlsNow().every((p) => p.m === null)).toBe(true); flown(); expect(gear('药罐子')).toBe(0); all(c); until(free); snap(); enterRoom(0); expect(pearlsNow()).toHaveLength(0);
  });
  it('the blow fells it: the pearls are off all the same; one to whom one flies is gone by then: no fault; what it has already of his own stays his own', () => {
    hall(['药罐子']); const a = foe(60, 0, 'skeleton', 5), b = foe(110), c = foe(140); all(a, 1); a.hp = 5; afflict(b, 'burn', 'rend'); all(c); clean(c); snap(); expect(a.dead).toBe(true); expect(pearlsNow().length).toBeGreaterThanOrEqual(5); c.remove = true; flown(); expect(sortsOn(b).length).toBeGreaterThan(0);
    hall(['药罐子']); const d = foe(60), e = foe(110); h().x = 200; /* e out of 引爆's way: 240 px */ e.x = 470; d.x = 430; all(d); all(e); snap(); flown(); expect(ownSorts(e)).toHaveLength(5);
  });
  it('another branch, another pair: none', () => { hall(['蝎尾']); const a = foe(60); foe(110); all(a); snap(); expect(pearlsNow()).toHaveLength(0); });
});

describe('all at once', () => {
  it('毒巢, 五味 3 件, 药罐子, 蛇医 5 件, a dozen of them: what one 引爆 brings comes to an end by itself', () => {
    hall([...DOC, ...FIVE, '药罐子']); const l = Array.from({ length: 12 }, (_, i) => foe(20 + i * 14, ((i * 7) % 21) - 10)); use('nest'); expect(nestSpec()).not.toBeNull(); use('smoke'); all(l[0], 5); all(l[1], 5); const c = runStats().branch.detonates; snap(); expect(runStats().branch.detonates).toBe(c + 1);
    const own = l.slice(0, 2).map((m) => ownSorts(m).length); expect(own).toEqual([5, 5]); let most = 0, last = 0; for (let i = 0; i < 180; i++) { tick(STEP); const n = pearlsNow().length + nestDrops().length; most = Math.max(most, n); if (n) last = i; } expect(most).toBeLessThanOrEqual(12 * 5 * 2); expect(last * STEP).toBeLessThan(0.8); expect(runStats().branch.detonates).toBe(c + 1); expect(gear('五味（3 件）')).toBeLessThanOrEqual(12);
    expect(l.every((m) => sortsOn(m).length > 0)).toBe(true); for (let i = 0; i < 8; i++) { h().cds.detonate = 0; use('detonate'); } run(1); expect(pearlsNow().length + nestDrops().length).toBe(0); expect(l.every((m) => Number.isFinite(m.hp) && m.hp > 0)).toBe(true);
  });
  it('五味 3 件 and 药罐子, two of them side by side: no more than what the first two had goes over', () => { hall([...FIVE, '药罐子']); const a = foe(50), b = foe(90); all(a); all(b); snap(); expect(gear('五味（3 件）')).toBe(2); expect(pearlsNow().length).toBe(10); run(1); expect(pearlsNow()).toHaveLength(0); expect([a, b].map((m) => sortsOn(m).length)).toEqual([5, 5]); });
  it('a layer handed on in 毒巢 is not dealt out by a pearl', () => { hall(['药罐子']); const a = foe(60); foe(110); layer(a, 2, true); expect(ownSorts(a)).toEqual([]); snap(); expect(pearlsNow()).toHaveLength(0); handOn(a); expect(nestDrops()).toHaveLength(0); });
});
