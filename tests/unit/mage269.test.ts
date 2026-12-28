// BACKLOG 269 (SPEC M9 残光（魔法师）, docs/CLASS.md 残光): the 魔法师's six: 星火, 满堂彩 (元素师), 余颤, 归巢 (召唤师), 早到, 旧账 (奇术师). Each does its own with it and nothing without; whose they are and
// when; their words; what they strike with is the 残光's, sets nothing else off, and never goes on by itself.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { afflict, has, slowLayers } from '../../src/logic/afflict';
import { bonded, linesNow, mpCap } from '../../src/logic/bond';
import { boonFits, boonLines, boonPool, boons, drawOffer } from '../../src/logic/boons';
import { cheered, homesNow, slipsNow, tremor } from '../../src/logic/boonMage';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { setCrystal } from '../../src/logic/crystal';
import { clearPosts, endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { inp, press } from '../../src/logic/input';
import { booksNow } from '../../src/logic/ledger';
import { pastsNow } from '../../src/logic/past';
import { hopsNow, resetReact } from '../../src/logic/reaction';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { isExtra } from '../../src/logic/sets';
import { branchTally, runStats } from '../../src/logic/stats';
import { stillBooks, stillNow } from '../../src/logic/still';
import { fixedHit } from '../../src/logic/ways';
import type { Mon } from '../../src/logic/types';

const WB = DEFAULT_DATA.well.boons as unknown as Record<string, Record<string, number>>, NAME = (id: string): string => DEFAULT_DATA.well.boons[id].name, HP = 1e8;
const OWN: Record<string, string[]> = { element: ['starfire', 'applause'], summon: ['tremor', 'homing'], chrono: ['early', 'oldDebt'] }, SIX = Object.values(OWN).flat();
const h = () => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => m.maxHp - m.hp;
const steps = (n: number, each?: () => void): void => { for (let i = 0; i < n; i++) { tick(STEP); each?.(); } }, until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
function fresh(branch: BranchId, on: string[] = [], noCd = true): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(269); startDojo('town', true); setClass('mage'); setBranch(branch); setHeroLv(40); setHeroSw({ learnAll: true, noCd }); clearPosts(); W.ents = []; W.projs = []; boons.dojo = [...on]; boons.tally = {}; steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 });
}
beforeEach(() => { overrideRandom(() => 0.99); });
afterEach(() => { overrideRandom(null); fixSeed(null); boons.dojo = []; endDojo(); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
function foe(dx: number, dy = 0, hp = HP, kind: MonKind = 'skeleton'): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, 'hawk'); Object.assign(m, { inv: 0, hp, maxHp: hp, pdef: 0, mdef: 0, km: 0, lm: 0, cd: 999, foe: { act: false } }); go(m, 'idle'); W.ents.push(m); return m; }
const cast = (k: string): void => { until(free); h().mp = Math.max(h().mp, mpCap(h())); if (!save.bar.includes(k as SkillKey)) save.bar[13] = k as SkillKey; h().cds[k] = 0; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); expect(h().mkey, k).toBe(k); };
const t = (id: string): { n: number; dmg: number } => boons.tally[id] ?? { n: 0, dmg: 0 }, row = (id: string): number => runStats().moves[NAME(id)]?.dmg ?? 0;

describe('whose, when, what they say', () => {
  it('two for each branch, for nobody else; the skill each needs learned first', () => {
    for (const b of ['element', 'summon', 'chrono', 'blood', 'rune', 'saint', 'cannon', 'clock', 'pistol', null] as const) expect(boonPool([], b, () => true).filter((id) => SIX.includes(id)), `${b}`).toEqual(b ? OWN[b] ?? [] : []);
    const need: Record<string, SkillKey | undefined> = { applause: 'strike', tremor: 'trade', oldDebt: 'halt', starfire: undefined, homing: undefined, early: undefined };
    for (const [b, ids] of Object.entries(OWN)) for (const id of ids) { const k = need[id]; expect(DEFAULT_DATA.well.boons[id].need, id).toBe(k); expect(boonFits(id, b, (q) => q !== k), id).toBe(!k); expect(boonFits(id, b, (q) => q === k), id).toBe(true); }
  });
  it('the 剑士 and the 枪手 are offered the same three with the same seed as before they came', () => {
    fresh('element'); for (const b of ['blood', 'rune', 'saint', 'cannon', 'clock', 'pistol'] as const) for (let s = 1; s < 30; s++) for (const d of [1, 2, 3, 4]) { const now = drawOffer(s, d, [], b, () => true), keep = W.D.well.boons; W.D.well.boons = Object.fromEntries(Object.entries(keep).filter(([id]) => !SIX.includes(id))) as typeof keep; const was = drawOffer(s, d, [], b, () => true); W.D.well.boons = keep; expect(was).toEqual(now); }
  });
  it('their words are STORY.md\'s; the bot takes its own before any other', () => {
    fresh('element'); const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('### 残光（魔法师）')[1].split('\n## ')[0], FILL: Record<string, Record<string, string>> = { applause: { '{倍率}': '500' }, tremor: { '{秒}': '1.5', '{百分比}': '60' }, homing: { '{倍率}': '240' }, early: { '{秒}': '0.4', '{平时}': '2' } };
    for (const [b, ids] of Object.entries(OWN)) { for (const id of ids) { const r = doc.split('\n').find((l) => l.startsWith(`| ${NAME(id)} |`))!.split('|').map((c) => c.trim()); expect(r[2]).toBe(DEFAULT_DATA.branches[b as BranchId].name); expect(boonLines(id).join(' / ')).toBe(r[3].replace(/\{.*?\}/g, (m) => FILL[id][m])); } expect(DEFAULT_DATA.well.bot.boons[b].slice(0, 2).sort()).toEqual([...ids].sort()); }
  });
});

describe('元素师', () => {
  it('星火: whoever falls with marks hands each on to those within 90, 减速 in two layers, from new; nobody farther; nothing goes off; without it, none', () => {
    for (const on of [true, false]) {
      fresh('element', on ? ['starfire'] : []); const m = foe(60, 0, 100), near = foe(120), old = foe(20), far = foe(60 + 90 + 40); afflict(m, 'burn', 'fireball'); afflict(m, 'slow', 'icicle'); afflict(m, 'shock', 'strike'); afflict(old, 'burn', 'fireball'); old.fx!.burn!.age = 1; const left = old.fx!.burn!.time - 1;
      hitTarget(h(), m, { mult: 9 }, h().x, 'gust'); expect(m.dead).toBe(true); steps(30); expect([has(near, 'burn'), slowLayers(near), has(near, 'shock')]).toEqual(on ? [true, 2, true] : [false, 0, false]); expect(has(far, 'burn') || has(far, 'slow') || has(far, 'shock')).toBe(false);
      expect(t('starfire').n).toBe(on ? 1 : 0); expect(Object.values(branchTally.reacts)).toEqual([0, 0, 0]); if (on) { expect(near.fx!.burn!.src).toBe('fireball'); expect(old.fx!.burn!.time - old.fx!.burn!.age).toBeGreaterThan(left - 0.5 + 0.4); }
    }
  });
  it('星火: a fall by fire on it (no blow) as well; with no mark on, or another branch: nothing; a room left behind: nothing on its way', () => {
    fresh('element', ['starfire']); const m = foe(60, 0, 50), n = foe(100); afflict(m, 'shock', 'strike'); fixedHit(m, 60, 'dot', 'fireball', 'burn'); expect(m.dead).toBe(true); expect(hopsNow()).toHaveLength(1); steps(20); expect(has(n, 'shock')).toBe(true);
    const c = foe(60, 0, 10); hitTarget(h(), c, { mult: 9 }, h().x, 'gust'); expect(c.dead).toBe(true); expect(t('starfire').n).toBe(1);
    const d = foe(60, 0, 10); afflict(d, 'burn', 'fireball'); hitTarget(h(), d, { mult: 9 }, h().x, 'gust'); expect(hopsNow().length).toBeGreaterThan(0); game.dojo = null; enterRoom(0); expect(hopsNow()).toHaveLength(0);
    fresh('summon', ['starfire']); const q = foe(60, 0, 10), o = foe(90); afflict(q, 'burn', 'salamander'); hitTarget(h(), q, { mult: 9 }, h().x, 'gust'); steps(20); expect(has(o, 'burn')).toBe(false);
  });
  it('星火: fifty in a heap fall at once: each is handed each mark once, not fifty times', () => { fresh('element', ['starfire']); const l = Array.from({ length: 50 }, (_, i) => foe(40 + i, 0, 10)); const o = foe(66); for (const m of l) afflict(m, 'burn', 'fireball'); for (const m of l) fixedHit(m, 50, 'dot', 'fireball', 'burn'); expect(hopsNow().filter((q) => q.m === o)).toHaveLength(1); });
  const react = (a: 'burn' | 'slow' | 'shock', key: SkillKey): Mon => { const m = foe(40); afflict(m, a, 'other'); hitTarget(h(), m, { mult: 0.01, stop: 0 }, h().x, key, 5000 + W.ents.length); steps(3); return m; };
  it('满堂彩: each of the three once: a blast of 90 round him at 5, then from none again; two of them, or one twice: nothing; without it, not', () => {
    for (const on of [true, false]) {
      fresh('element', on ? ['applause'] : []); react('burn', 'icicle'); react('burn', 'icicle'); expect(cheered('steam')).toBe(on); react('slow', 'strike'); expect(t('applause').n).toBe(0); W.ents = []; const by = foe(-70), out = foe(-130); react('burn', 'strike');
      expect(t('applause').n).toBe(on ? 1 : 0); expect(lost(by) > 0).toBe(on); expect(lost(out)).toBe(0); expect(cheered('steam') || cheered('shatter') || cheered('overload')).toBe(false); if (on) { expect(t('applause').dmg).toBeGreaterThan(0); expect(row('applause')).toBe(t('applause').dmg); }
    }
    expect(isExtra(NAME('applause'))).toBe(true); expect(WB.applause).toMatchObject({ r: 90, mult: 5, lift: 160 });
  });
  it('满堂彩: what it has seen comes along into the next room, not into the next run; it sets nothing off', () => {
    fresh('element', ['applause']); react('burn', 'icicle'); expect(cheered('steam')).toBe(true); const w = game.dojo; game.dojo = null; enterRoom(0); expect(cheered('steam')).toBe(true); game.dojo = w; resetReact();
    fresh('element', ['applause']); expect(cheered('steam')).toBe(false); react('burn', 'icicle'); react('slow', 'strike'); W.ents = []; const by = foe(-60); afflict(by, 'slow', 'icicle'); react('burn', 'strike'); steps(30); expect(lost(by)).toBeGreaterThan(0); expect(has(by, 'slow')).toBe(true); expect(t('applause').n).toBe(1);
  });
});

describe('召唤师', () => {
  const swap = (on: boolean): { w0: number; w1: number } => { fresh('summon', on ? ['tremor'] : []); cast('salamander'); until(free); steps(60); const w0 = linesNow()[0].half; cast('trade'); until(() => (on ? tremor() > 0 : free())); return { w0, w1: linesNow()[0].half }; };
  it('余颤: 1.5 s after a 替身 the line is twice as wide and strikes 1.6 times as hard; then as ever; without it, never', () => {
    const a = swap(true); expect(a.w1 / a.w0).toBeCloseTo(2); expect(t('tremor').n).toBe(1); steps(Math.round(1.5 * 60) + 2); expect(tremor()).toBe(0); expect(linesNow()[0].half).toBeCloseTo(a.w0); const b = swap(false); expect(b.w1).toBeCloseTo(b.w0); expect(t('tremor').n).toBe(0);
    /** One blow of a line that only lies there. */
    const lies = (on: boolean): number => { swap(on); until(free); W.D.branches.summon.core!.bond!.hit.mult! *= 100; /* the rounding not to show */ const q = bonded()[0]; W.ents = []; const m = foe(0); Object.assign(m, { x: (h().x + q.x) / 2, y: (h().y + q.y) / 2 }); hitTarget(h(), m, { mult: 0.001, stop: 0 }, h().x, 'gust'); const was = lost(m); for (let i = 0; i < 40 && lost(m) === was; i++) tick(STEP); return runStats().moves['共鸣'] ? runStats().moves['共鸣'].dmg : 0; };
    const x = lies(true), y = lies(false); expect(y).toBeGreaterThan(0); expect(x / y).toBeCloseTo(1.6, 1);
  });
  /** As many 火蜥蜴 as there is room for, then one more. */
  const crowd = (on: boolean, at: number | null): Mon | null => { fresh('summon', on ? ['homing'] : []); const n = Math.floor(1 / DEFAULT_DATA.skills.salamander.spirit!.hold + 1e-9); for (let i = 0; i < n; i++) cast('salamander'); until(free); expect(bonded()).toHaveLength(n); expect(t('homing').n).toBe(0); const m = at === null ? null : foe(at); cast('salamander'); until(() => bonded().at(-1)!.t < 0.1); expect(bonded()).toHaveLength(n); return m; };
  it('归巢: who gives its place up throws itself at the nearest enemy: 46 px, 2.4; its place is free at once; without it, or with nobody there, it just goes', () => {
    const m = crowd(true, 150)!, by = foe(170), out = foe(260); expect(homesNow()).toHaveLength(1); expect(t('homing').n).toBe(1); until(() => !homesNow().length); expect(lost(m)).toBeGreaterThan(0); expect(lost(by)).toBeGreaterThan(0); expect(lost(out)).toBe(0); expect(row('homing')).toBe(t('homing').dmg); expect(t('homing').dmg).toBe(lost(m) + lost(by));
    expect(lost(crowd(false, 150)!)).toBe(0); expect(homesNow()).toHaveLength(0); crowd(true, null); expect(homesNow()).toHaveLength(0); expect(t('homing').n).toBe(0); expect(isExtra(NAME('homing'))).toBe(true);
  });
  it('归巢: the one it was after falls: it goes off where that one was; a new room: it is gone', () => {
    const m = crowd(true, 200)!; m.dead = true; m.remove = true; W.ents = []; const o = foe(200); until(() => !homesNow().length); expect(lost(o)).toBeGreaterThan(0); crowd(true, 200); expect(homesNow()).toHaveLength(1); game.dojo = null; enterRoom(0); expect(homesNow()).toHaveLength(0);
  });
});

describe('奇术师', () => {
  it('早到: the 旧我 of a skill a full 水晶 paid for comes after 0.4 s, any other after 2; without it, always 2; in 时空回廊 the three as much sooner each', () => {
    const wait = (on: boolean, full: boolean): number => { fresh('chrono', on ? ['early'] : []); setCrystal(full ? 99 : 0); cast('gust'); until(() => pastsNow().length > 0); return pastsNow()[0].wait; }, after = DEFAULT_DATA.branches.chrono.core!.past!.after;
    expect([wait(true, true), wait(true, false), wait(false, true)]).toEqual([0.4, after, after]); wait(true, true); expect(t('early').n).toBe(1);
    fresh('chrono', ['early']); const m = foe(35); setCrystal(99); cast('gust'); until(() => lost(m) > 0); const own = lost(m); const at = game.atime /* (time stands still while the blow stops it) */; until(() => lost(m) > own); expect(game.atime - at).toBeCloseTo(0.4, 1);
    const three = DEFAULT_DATA.skills.corridor.awaken!.corridor!.after; fresh('chrono', ['early']); cast('corridor'); until(free); setCrystal(99); cast('gust'); until(() => pastsNow().some((q) => q.key === 'gust')); pastsNow().filter((q) => q.key === 'gust').forEach((q, i) => expect(q.wait).toBeCloseTo(three[i] * (0.4 / after)));
  });
  it('早到 with 回音: a 旧我 lights nothing and leaves nobody: one skill, one of them, and it is over', () => {
    fresh('chrono', ['early']); const id = W.D.equipment.findIndex((q) => q.name === '回音'); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; foe(60); setCrystal(99); cast('gust'); let most = 0; steps(300, () => { most = Math.max(most, pastsNow().length); }); expect(most).toBe(1); expect(pastsNow()).toHaveLength(0); expect(t('early').n).toBe(1);
    setCrystal(99); inp.held.atk = true; let n = 0; steps(600, () => { n = Math.max(n, pastsNow().length); }); inp.held.atk = false; expect(n).toBeLessThanOrEqual(3); steps(200); expect(pastsNow()).toHaveLength(0);
  });
  /** A book on one of `hp` HP with `sum` in it, called in. */
  const owe = (on: boolean, hp: number, sum: number, dx = 100, hp2 = HP): { m: Mon; o: Mon; total: number } => {
    fresh('chrono', on ? ['oldDebt'] : []); const m = foe(60, 0, hp); cast('halt'); until(() => booksNow().length > 0); const b = booksNow()[0]; expect(b.m).toBe(m); until(free); const o = foe(60 + dx, 0, hp2); Object.assign(b, { sum, rows: [{ key: 'slit', v: sum, way: 'direct' }], left: 0 }); const total = Math.round(sum * b.K.more); tick(STEP); return { m, o, total };
  };
  it('旧账: what is over when a settling fells somebody goes to the nearest within 160, all of it, no crit; none over, nobody near, or without it: nothing', () => {
    const { m, o, total } = owe(true, 1000, 5000); expect(m.dead).toBe(true); expect(slipsNow()).toHaveLength(1); expect(lost(o)).toBe(0); steps(30); expect(lost(o)).toBe(total - 1000); expect(t('oldDebt')).toEqual({ n: 1, dmg: total - 1000 }); expect(row('oldDebt')).toBe(total - 1000); expect(isExtra(NAME('oldDebt'))).toBe(true);
    for (const l of [owe(true, HP, 5000), owe(true, 1000, 5000, 200), owe(false, 1000, 5000)]) { expect(slipsNow()).toHaveLength(0); void l; } const f = owe(false, 1000, 5000); steps(30); expect(lost(f.o)).toBe(0);
  });
  it('旧账: whom it fells hands nothing on; its one gone before it came: the next; into no open book; more than one blow may be: several', () => {
    const a = owe(true, 1000, 5000, 100, 500), far = foe(200); steps(60); expect(a.o.dead).toBe(true); expect(lost(far)).toBe(0); expect(t('oldDebt')).toEqual({ n: 1, dmg: 500 });
    const b = owe(true, 1000, 5000), n = foe(190); b.o.dead = true; b.o.remove = true; steps(30); expect(lost(n)).toBe(b.total - 1000);
    fresh('chrono', ['oldDebt']); const m = foe(60, 0, 1000), o = foe(90); cast('halt'); until(() => booksNow().length === 2); const [p, q] = booksNow(); Object.assign(p, { sum: 5000, rows: [{ key: 'slit', v: 5000, way: 'direct' }], left: 0 }); q.left = 60; expect(p.m).toBe(m); steps(30); expect(lost(o)).toBeGreaterThan(1000); expect(booksNow()[0].sum).toBe(0);
    const big = owe(true, 1000, 300_000), cap = DEFAULT_DATA.skills.halt.halt!.cap; W.nums = []; const nums = new Map<object, number>(); steps(40, () => { for (const x of W.nums) if (x.kind === 'settle') nums.set(x, Number(x.v)); }); expect(lost(big.o)).toBe(big.total - 1000);
    expect(cap).toBeLessThan(100_000); expect(nums.size).toBe(Math.ceil((big.total - 1000) / cap)); expect(nums.size).toBeGreaterThan(1); expect(Math.max(...nums.values())).toBeLessThanOrEqual(cap);
  });
  it('旧账: another room: void', () => { const { o } = owe(true, 1000, 5000); expect(slipsNow()).toHaveLength(1); game.dojo = null; enterRoom(0); expect(slipsNow()).toHaveLength(0); expect(lost(o)).toBe(0); });
  it('旧账: 终焉时刻 settles too: what is over there goes on as well', () => {
    fresh('chrono', ['oldDebt']); cast('corridor'); until(free); const m = foe(60, 0, 100), o = foe(150); cast('corridor'); until(() => stillNow() !== null); until(free); hitTarget(h(), m, { mult: 30, stop: 0 }, h().x, 'slit'); const b = stillBooks().find((q) => q.m === m)!; expect(b.sum).toBeGreaterThan(100); expect(m.dead).toBeFalsy(); const over = Math.round(b.sum * b.K.more) - 100;
    until(() => !!m.dead, 8); const was = lost(o); until(() => t('oldDebt').dmg > 0); expect(t('oldDebt')).toEqual({ n: 1, dmg: over }); expect(lost(o) - was).toBeGreaterThanOrEqual(over);
  });
});
