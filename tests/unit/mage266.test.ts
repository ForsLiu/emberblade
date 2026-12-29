// BACKLOG 266 (SPEC M9 魔法师的套装和史诗, docs/CLASS.md 元素师 专属装备): 天气房, 三色, 三相 and 避雷针: each count and each staff, one piece short, what they
// may not do (跟出来的伤害 leaves no mark and sets nothing off), another branch, a new room.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { startMove } from '../../src/logic/hero';
import { afflict } from '../../src/logic/afflict';
import { overrideRandom, fixSeed } from '../../src/logic/rng';
import { endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { skillSpec } from '../../src/logic/branch';
import { bigMove } from '../../src/logic/pace';
import { boons } from '../../src/logic/boons';
import { stormNow } from '../../src/logic/orbs';
import { placeNew } from '../../src/logic/skillbar';
import { heroDot } from '../../src/logic/damage';
import { marksOn, popsNow } from '../../src/logic/reaction';
import { boltsNow } from '../../src/logic/element';
import { fireOnWall, mistsNow, phaseCast, phaseTurn, pinOf, rodBolts, stormOnWall } from '../../src/logic/elementGear';
import { wallsNow } from '../../src/logic/weather';
import { isExtra, setCd } from '../../src/logic/sets';
import { epicEffect, setEffect } from '../../src/logic/gearInfo';
import { skillInfo } from '../../src/logic/skillInfo';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, C = DEFAULT_DATA.branches.element.core!.react!, h = () => W.hero!;
const ROOM5 = E.filter((q) => q.set === 'weatherRoom').map((q) => q.name), COL3 = E.filter((q) => q.set === 'threeColors').map((q) => q.name);
const wear = (name: string): void => { const id = E.findIndex((q) => q.name === name); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[id].slot] = save.bag.length - 1; };
function fresh(names: string[], branch: BranchId = 'element'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; boons.dojo = [];
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(266); startDojo('town', true); setClass('mage'); setBranch(branch); W.ents = []; W.nums = []; W.projs = []; setHeroLv(40); setHeroSw({ learnAll: true });
  names.forEach(wear); tick(STEP); Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 });
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); });
/** One that stands where it is put: a mob, or a boss. */
function mon(dx: number, dy = 0, kind: 'skeleton' | 'boss' = 'skeleton'): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, 'idle'); Object.assign(m, { cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0 }); W.ents.push(m); return m;
}
const steps = (s: number): void => { const at = W.ents.map((m) => [m, m.x] as const); for (let i = 0; i < s / STEP; i++) { tick(STEP); for (const [m, x] of at) if (!m.dead) { Object.assign(m, { x, vx: 0, cd: 99 }); if (m.state !== 'dead') m.state = 'idle'; } } };
/** The move of skill `k`, as the hero uses it. */
function cast(k: SkillKey, s = 0.6): void { startMove(h(), bigMove(skillSpec(k) as never, 1), k); phaseCast(h(), k); steps(s); }
/** What one plain blow × `mult` of his under `name` takes off somebody. */
const plain = (mult: number, name: string): number => { const m = mon(-250); hitTarget(h(), m, { mult, stop: 0 }, h().x, name); m.remove = true; return 1e9 - m.hp; };
const by = (name: string): number => runStats().moves[name]?.dmg ?? 0, gear = (name: string): number => runStats().gear[name]?.n ?? 0;

describe('the pieces', () => {
  it('names, slots, affixes and words as CLASS.md\'s and STORY.md\'s tables have them; at the end of the list; the branch\'s own', () => {
    const mine = E.slice(433, 443); expect(mine.every((q) => q.branch === 'element' && q.lv === 40)).toBe(true); expect([ROOM5.length, COL3.length]).toEqual([5, 3]);
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 元素师')[1].split('\n### ')[0], story = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（魔法师）')[1];
    const says: Record<string, (v: number) => string> = { int: (v) => `智力 +${v}`, crit: (v) => `暴击率 +${v * 100}%`, cspd: (v) => `施放速度 +${v * 100}%` }, affix = (q: Equip): string => Object.entries(q.affix!).map(([k, v]) => says[k](v as number)).join('，');
    const rowOf = (n: string): string => doc.split('\n').filter((l) => l.startsWith(`| ${n} |`)).at(-1)!; // (the last table with it: 「M9 定」)
    for (const q of mine) { const row = rowOf(q.set ? DEFAULT_DATA.sets[q.set].name : q.name); expect(row).toContain(q.name); expect(row, q.name).toContain(`| ${affix(q)} |`); expect(row).toContain(`| ${q.desc} |`); }
    fresh([]); expect([2, 3, 5].map((n) => setEffect('weatherRoom', n))).toEqual(['冰墙冷却 -25%。', '反应炸得更大，印带得更远。', '火打在冰墙上，炸成一片热汽。火打墙以后，冰墙冷却少 3 秒。雷打在冰墙上，冰碴往两边飞。']);
    expect([2, 3].map((n) => setEffect('threeColors', n))).toEqual(['雷击多劈 2 个敌人。', '一次连锁里，每多炸一个，后面 +20%。']);
    expect([epicEffect('threePhase'), epicEffect('rod')]).toEqual(['每放第三个元素技能，三种印一起带。', '反应过的敌人头上插一根针，留 6 秒。你每放一个技能，每根针落一道雷。']);
    for (const t of ['反应炸得更大，印带得更远。', '火打在冰墙上，炸成一片热汽。', '火打墙以后，冰墙冷却少 {秒} 秒。', '雷打在冰墙上，冰碴往两边飞。', '雷击多劈 {个数} 个敌人。', '每放第三个元素技能，三种印一起带。', '你每放一个技能，每根针落一道雷。']) expect(story).toContain(t);
    for (const n of ['天气房', '三相', '避雷针']) expect(isExtra(n)).toBe(true);
  });
});

describe('天气房', () => {
  it('2 件: 冰墙 comes back sooner; one piece: not', () => { fresh(ROOM5.slice(0, 1)); expect(setCd('iceWall', 10)).toBe(10); fresh(ROOM5.slice(0, 2)); expect(setCd('iceWall', 10)).toBe(7.5); fresh(ROOM5.slice(0, 2), 'summon'); expect(setCd('iceWall', 10)).toBe(10); });
  it('3 件: a reaction is 1.3 × as wide and its mark goes as much farther; with two pieces neither', () => {
    const far = (names: string[]): [number, boolean] => { fresh(names); W.D.skills.strike.strike!.n = 1; const a = mon(70), b = mon(70 + C.throw * 1.25); b.w = 1; afflict(a, 'slow', 'icicle'); cast('strike', 0.3); const on = popsNow()[0]?.r ?? 0; steps(0.3); return [on, marksOn(b).length > 0]; };
    const two = far(ROOM5.slice(0, 2)), three = far(ROOM5.slice(0, 3)); expect(three[0]).toBeCloseTo(two[0] * 1.3, 6); expect(two).toEqual([C.shatter.r, false]); expect(three[1]).toBe(true);
  });
  it('5 件: 火球 through the wall: the wall is gone, steam stands 4 s across the whole room, 8 ticks under the set\'s name, no 蒸汽 of it', () => {
    fresh(ROOM5); cast('iceWall'); const x = wallsNow()[0].x, a = mon(x - h().x + 30, -30), b = mon(x - h().x + 110, 30), off = mon(x - h().x + 140, 0); cast('fireball', 1.1);
    expect(wallsNow()).toHaveLength(0); expect(mistsNow()).toHaveLength(1); expect(mistsNow()[0].wall).toBe(x); steps(4.2); expect(mistsNow()).toHaveLength(0);
    expect(by('天气房')).toBeGreaterThan(0); expect(gear('天气房')).toBe(2 * 8); expect(by('天气房')).toBe(16 * heroDot(a, DEFAULT_DATA.sets.weatherRoom.bonus['5']!.melt!.mult, '天气房')); expect(a.hp).toBeLessThan(1e9); expect(b.hp).toBeLessThan(1e9); expect(by('fireball')).toBeGreaterThan(0); expect(off.hp).toBeLessThan(1e9); // the ball went on to whoever stood behind
  });
  it('5 件: the steam goes 130 px out to the side the enemies are on, whoever touches the wall is in it (BACKLOG 279)', () => {
    const { wide, top } = DEFAULT_DATA.sets.weatherRoom.bonus['5']!.melt as { wide: number; top: number }; expect([wide, top]).toEqual([130, 60]);
    const cloud = (...at: number[]): { lo: number; hi: number; wall: number; near: boolean[] } => { fresh(ROOM5); cast('iceWall'); const p = wallsNow()[0], x = p.x, l = at.map((d) => mon(x - h().x + d)); fireOnWall(x, 0); const c = mistsNow()[0]; steps(0.6); return { lo: c.x - c.r - x, hi: c.x + c.r - x, wall: c.wall - x, near: l.map((m) => m.hp < 1e9) }; };
    const half = S.iceWall.wall!.half; for (const c of [cloud(), cloud(60), cloud(60, 90, -60)]) { expect(c.lo).toBeCloseTo(-half, 6); expect(c.hi).toBeCloseTo(130 - half, 6); expect(c.wall).toBe(0); }
    const back = cloud(-60); expect(back.lo).toBeCloseTo(half - 130, 6); expect(back.hi).toBeCloseTo(half, 6); // all of them behind it: that way
    const w = (mon(0).w / 2) + half - 1; expect(cloud(w, 60).near).toEqual([true, true]); expect(cloud(-w, 60, 90).near).toEqual([true, true, true]); // against either face of it
  });
  it('5 件: fire on it takes 3 s off 冰墙, once however many walls went, never under 0; thunder, or no wall: nothing (BACKLOG 279)', () => {
    fresh(ROOM5); cast('iceWall'); h().cds.iceWall = 6; fireOnWall(wallsNow()[0].x + 300, 5); expect(h().cds.iceWall).toBe(6); fireOnWall(wallsNow()[0].x, 0); expect(h().cds.iceWall).toBe(3); fireOnWall(300, 999); expect(h().cds.iceWall).toBe(3);
    cast('iceWall'); cast('iceWall'); expect(wallsNow().length).toBe(2); h().cds.iceWall = 6; fireOnWall(wallsNow()[0].x, 999); expect(wallsNow()).toHaveLength(0); expect(h().cds.iceWall).toBe(3);
    cast('iceWall'); h().cds.iceWall = 2; fireOnWall(wallsNow()[0].x, 0); expect(h().cds.iceWall).toBe(0);
    cast('iceWall'); h().cds.iceWall = 6; stormOnWall('thunder', 1); expect(wallsNow()).toHaveLength(0); expect(h().cds.iceWall).toBe(6);
  });
  it('5 件: 火雨 on it too; four pieces: the fire goes by and the wall stands', () => {
    fresh(ROOM5); cast('iceWall'); mon(wallsNow()[0].x - h().x + 20); cast('fireRain', 1.2); expect(mistsNow()).toHaveLength(1);
    fresh(ROOM5.slice(0, 4)); cast('iceWall'); cast('fireball', 0.7); expect(mistsNow()).toHaveLength(0); expect(wallsNow()).toHaveLength(1); cast('strike'); expect(wallsNow()).toHaveLength(1);
  });
  it('5 件: 雷击 on it: six pieces to either side, through everybody within 160 px, 0.7 each, no mark, nothing set off; the wall is gone', () => {
    fresh(ROOM5); cast('iceWall'); const x = wallsNow()[0].x, near = mon(x - h().x + 100, 200 - h().y), past = mon(x - h().x + 230); afflict(near, 'burn', 'fireball'); startMove(h(), skillSpec('strike') as never, 'strike'); W.D.skills.strike.strike!.n = 0;
    for (let i = 0; i < 60 && wallsNow().length; i++) tick(STEP); expect(wallsNow()).toHaveLength(0); const flying = W.projs.filter((p) => p.k === 'dart'); expect(flying).toHaveLength(12); expect(new Set(flying.map((p) => p.y)).size).toBe(6); expect(flying.filter((p) => p.face > 0)).toHaveLength(6);
    const was = past.hp; steps(0.6); expect(gear('天气房')).toBe(2); /* he stands between two rows */ expect(by('天气房') / 2).toBeCloseTo(plain(0.7, '天气房'), -1); expect(marksOn(near)).toEqual(['fire']); expect(popsNow()).toHaveLength(0); expect(past.hp).toBe(was); expect(W.projs.filter((p) => p.k === 'dart')).toHaveLength(0);
  });
  it('another branch in all five: the wall stands, whatever strikes it', () => {
    fresh(ROOM5); setBranch('summon'); startMove(h(), bigMove(S.iceWall as never, 1), 'iceWall'); steps(0.6); expect(wallsNow()).toHaveLength(1);
    for (const k of ['fireball', 'strike'] as const) { startMove(h(), bigMove(S[k] as never, 1), k); steps(0.7); } expect(wallsNow()).toHaveLength(1); expect(mistsNow()).toHaveLength(0); expect(W.projs.some((p) => p.k === 'dart')).toBe(false);
  });
  it('the next room: the steam and the rods stay behind', () => {
    fresh([...ROOM5, '避雷针']); const m = mon(60); afflict(m, 'slow', 'icicle'); cast('strike', 0.4); cast('iceWall'); cast('fireball', 0.7); expect(mistsNow()).toHaveLength(1); expect(pinOf(m)).not.toBeNull(); enterRoom(0); expect(mistsNow()).toHaveLength(0); expect(pinOf(m)).toBeNull();
  });
  it('元素天灾 comes down on it as well: fire makes steam, thunder pieces, ice nothing', () => {
    for (const [mark, mist, darts] of [['ice', 0, 0], ['fire', 1, 0], ['thunder', 0, 12]] as const) { fresh(ROOM5); cast('iceWall'); stormOnWall(mark, 1); expect(mistsNow()).toHaveLength(mist); expect(W.projs.filter((p) => p.k === 'dart')).toHaveLength(darts); }
    fresh(ROOM5); setHeroSw({ learnAll: true, noCd: true, infMp: true }); cast('iceWall'); mon(40); placeNew('cycle'); press('cycle'); steps(1); press('cycle'); steps(1.6); expect(stormNow() !== null || gear('天气房') > 0).toBe(true); expect(wallsNow()).toHaveLength(0);
  });
});

describe('三色', () => {
  it('2 件: 雷击 strikes five, and the skill page says so; one piece: three', () => {
    const struck = (names: string[]): number => { fresh(names); for (let i = 0; i < 7; i++) mon(30 + i * 25, (i % 3) * 8 - 8); const seen = boltsNow().length; cast('strike', 0.2); return boltsNow().length - seen; };
    expect(struck(COL3.slice(0, 1))).toBe(S.strike.strike!.n); expect(struck(COL3.slice(0, 2))).toBe(5); expect(JSON.stringify(skillInfo('strike'))).toContain('最近的 5 个敌人');
  });
  it('3 件: the kth reaction of one cast × (1 + 0.2 (k − 1)); two pieces: all the same; a new cast begins again', () => {
    const row = (names: string[]): number[] => { fresh(names); W.D.skills.strike.strike!.n = 1; delete W.D.sets.threeColors.bonus['2']!.more; W.D.status.shock.pct = 1e-12; W.D.branches.element.core!.react!.shatter.near.mult = 1e-9; const l = [0, 1, 2, 3].map((i) => mon(40 + i * 85)); W.D.branches.element.core!.react!.throw = 60; l.forEach((m) => { m.w = 60; afflict(m, 'slow', 'icicle'); }); const hits: number[] = []; const was = l.map((m) => m.hp); cast('strike', 1); l.forEach((m, i) => hits.push(was[i] - m.hp)); return hits; };
    const two = row(COL3.slice(0, 2)), three = row(COL3); expect(runStats().gear['三色（3 件）']?.n).toBe(1);
    for (const k of [1, 2, 3]) { expect(two[k]).toBeCloseTo(two[1], -1); expect(three[k] / two[k]).toBeCloseTo(1 + 0.2 * k, 1); }
  });
});

it('三色 3 件: 蒸汽 and 过载 too', () => {
  for (const [first, k, name] of [['ice', 'fireball', '蒸汽'], ['fire', 'strike', '过载']] as const) {
    const all = (chain: boolean): number => { fresh(COL3); if (!chain) delete W.D.sets.threeColors.bonus['3']!.chain; delete W.D.sets.threeColors.bonus['2']!.more; W.D.skills.strike.strike!.n = 1; W.D.skills.fireball.ball!.blast.r = 8; for (let i = 0; i < 4; i++) afflict(mon(50 + i * 60), first === 'ice' ? 'slow' : 'burn', 'icicle'); cast(k, 3.4); return by(name); };
    expect(all(true) / all(false), name).toBeGreaterThan(1.15);
  }
});

it('三色 3 件: every tick of 蒸汽 takes a whole number (playtest 266: 387.20000000000005 over their heads)', () => {
  fresh([...COL3, '避雷针']); const l = [0, 1, 2, 3].map((i) => mon(50 + i * 60)), took: number[] = []; l.forEach((m) => afflict(m, 'slow', 'icicle')); startMove(h(), bigMove(skillSpec('fireball') as never, 1), 'fireball');
  for (let i = 0; i < 200; i++) { const was = l.map((m) => m.hp); steps(STEP); l.forEach((m, k) => { if (m.hp !== was[k]) took.push(was[k] - m.hp); }); }
  expect(took.length).toBeGreaterThan(10); expect(took.filter((v) => !Number.isInteger(v))).toEqual([]);
});

describe('三相', () => {
  it('struck dead by it: it goes off where it fell, and hands the mark on', () => {
    fresh(['三相']); const m = mon(60), next = mon(110, 6); W.D.skills.strike.strike!.n = 1; cast('strike'); cast('strike'); m.fx = next.fx = undefined; m.hp = 1; cast('strike', 0.4); expect(m.dead).toBe(true); expect(popsNow()[0].k).toBe('overload'); expect(marksOn(next)).toContain('thunder');
  });
  it('a 雷云 that struck nobody takes them with it; the staff put away too', () => {
    fresh(['三相']); for (const k of ['strike', 'strike', 'stormCloud'] as const) cast(k); steps(13); const m = mon(60); cast('stormCloud'); expect(phaseTurn()).toBe(1); cast('gust', 0.3); expect(gear('三相')).toBe(1); expect(popsNow()).toHaveLength(0);
    fresh(['三相']); for (const k of ['strike', 'strike', 'stormCloud'] as const) cast(k); save.worn.weapon = 0; steps(0.1); mon(60); cast('gust', 0.3); expect(popsNow()).toHaveLength(0); void m;
  });
  it('every third of his own 元素 skills: a clean enemy reacts at once, the mark left over stays on; the first two only mark', () => {
    fresh(['三相']); const m = mon(60);
    expect(phaseTurn()).toBe(0); cast('strike'); expect(phaseTurn()).toBe(1); m.fx = undefined; cast('strike'); expect(phaseTurn()).toBe(2); expect(popsNow()).toHaveLength(0); m.fx = undefined;
    cast('strike', 0.3); expect(popsNow()).toHaveLength(1); expect(popsNow()[0].k).toBe('overload'); expect(marksOn(m)).toEqual(['ice']); expect(phaseTurn()).toBe(0);
  });
  it('it goes with what was on already: ice there, so 冻裂, and the fire stays; thirty in a heap: each once a cast, and then it is over', () => {
    fresh(['三相']); const m = mon(60); cast('strike'); cast('strike'); m.fx = undefined; afflict(m, 'slow', 'icicle'); cast('strike', 0.3); expect(popsNow()[0].k).toBe('shatter'); expect(marksOn(m)).toEqual(['fire']);
    fresh(['三相']); const l = Array.from({ length: 30 }, (_, i) => mon(20 + (i % 10) * 22, Math.floor(i / 10) * 10 - 10)); cast('strike'); cast('strike'); l.forEach((q) => { q.fx = undefined; }); let most = 0; startMove(h(), bigMove(skillSpec('icicle') as never, 1), 'icicle'); phaseCast(h(), 'icicle'); for (let i = 0; i < 180; i++) { steps(STEP); most = Math.max(most, ...popsNow().map((p) => p.n)); } expect(most).toBeGreaterThan(5); expect(most).toBeLessThanOrEqual(30); expect(popsNow()).toHaveLength(0);
  });
  it('a skill of all branches does not count; without the staff there is no count', () => { fresh(['三相']); cast('gust'); cast('starcall'); expect(phaseTurn()).toBe(0); fresh([]); cast('strike'); expect(phaseTurn()).toBeNull(); });
  it('the third is 雷云: its first bolt brings them, the next one not', () => {
    fresh(['三相']); const m = mon(60); cast('strike'); cast('strike'); m.fx = undefined; cast('stormCloud'); expect(popsNow()).toHaveLength(0); cast('gust', 0.2); expect(popsNow()).toHaveLength(1); m.fx = undefined; steps(1); cast('gust', 0.2); expect(popsNow()).toHaveLength(0);
  });
});

describe('避雷针', () => {
  const pinned = (names = ['避雷针']): Mon => { fresh(names); const m = mon(60); afflict(m, 'slow', 'icicle'); cast('strike', 0.5); return m; };
  it('who has reacted has a rod for 6 s; another reaction: 6 s again; without the staff none', () => {
    const m = pinned(); expect(pinOf(m)!.left).toBeGreaterThan(5); steps(3); expect(pinOf(m)!.left).toBeLessThan(3); afflict(m, 'slow', 'icicle'); cast('strike', 0.4); expect(pinOf(m)!.left).toBeGreaterThan(5); steps(6.1); expect(pinOf(m)).toBeNull(); expect(pinOf(pinned([]))).toBeNull();
  });
  it('each skill, whichever: a bolt on every rod, once 0.4 s; it leaves no 感电 and sets nothing off, and is counted under its name', () => {
    const m = pinned(), clean = mon(-200); m.fx = undefined; afflict(m, 'burn', 'fireball'); steps(0.6);
    startMove(h(), skillSpec('ray') as never, 'ray'); expect(rodBolts()).toHaveLength(1); expect(gear('避雷针')).toBe(1); expect(by('避雷针')).toBeCloseTo(plain(1.5, '避雷针'), -1); expect(marksOn(m)).toEqual(['fire']); expect(clean.hp).toBe(1e9);
    startMove(h(), skillSpec('gust') as never, 'gust'); expect(gear('避雷针')).toBe(1); steps(0.6); startMove(h(), skillSpec('gust') as never, 'gust'); expect(gear('避雷针')).toBe(2); expect(popsNow()).toHaveLength(0);
  });
  it('普攻 brings none; it does not stagger; the staff put away: the rods are gone', () => {
    const m = pinned(); steps(0.6); startMove(h(), W.D.moves.mage.atk1 as never, 'atk1'); expect(gear('避雷针')).toBe(0); m.state = 'idle'; startMove(h(), skillSpec('ray') as never, 'ray'); expect(gear('避雷针')).toBe(1); expect(m.state).toBe('idle');
    const b = mon(90, 0, 'boss'); afflict(b, 'slow', 'icicle'); cast('strike', 0.6); expect(pinOf(b)).not.toBeNull(); steps(0.6); b.kb = 0; const n = gear('避雷针'); startMove(h(), skillSpec('ray') as never, 'ray'); expect(gear('避雷针')).toBe(n + 2); expect(b.kb).toBe(0); // nor push a boss
    save.worn.weapon = 0; steps(0.1); expect(pinOf(m)).toBeNull();
  });
});
