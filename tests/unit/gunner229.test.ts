// BACKLOG 229 (docs/CLASS.md 枪手的通用套装, 重炮手, 残光; SPEC M8 枪手的套装和史诗, 残光（枪手）): what changed when the 枪手's gear was weighed. A light
// (追光, 回锋) and an enemy walking past each other within a step; 灰烬 5 件 backs off without turning; 黄铜 5 件's three balls after a 换弹; 巡夜者 5 件's
// small ones set off by a bullet; the floor's fire on one already burning; 惊雷 and 迸光 with the class's own numbers; 拧紧 once each 2 s.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { rating, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { boonLines, boonNums, boons } from '../../src/logic/boons';
import { digLeave } from '../../src/logic/wellBot';
import { lightPasses } from '../../src/logic/boonHits';
import { afflict, floorBurn, tickDmg } from '../../src/logic/afflict';
import { emberFrom } from '../../src/logic/cannonGear';
import { loadAmmo } from '../../src/logic/ammo';
import { epicSpec } from '../../src/logic/sets';
import { machinesOut } from '../../src/logic/machines';
import { runStats } from '../../src/logic/stats';
import type { GrenadeProj, Mon, WaveProj } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], h = () => W.hero!, WB = DEFAULT_DATA.well.boons as unknown as Record<string, Record<string, number>>;
const steps = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s / STEP); i++) { tick(STEP); each?.(); } };
function fresh(b: BranchId | null, wear: (q: Equip) => boolean = () => false, on: string[] = [], cls = 'gunner'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave(cls), { started: true, lv: 40, cleared: 9 }); Object.assign(game, { god: false, freeSkills: false }); Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null, held: {} });
  E.forEach((q, i) => { if (wear(q)) { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; } });
  fixSeed(229); startDojo('town', true); setBranch(b); setHeroLv(40); setHeroSw({ learnAll: true }); W.ents = []; W.projs = []; boons.dojo = [...on]; boons.tally = {}; tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); boons.dojo = []; endDojo(); Object.assign(inp, { ax: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });
function foe(dx: number, dy = 0): Mon { const m = makeMon('skeleton', h().x + dx, h().y + dy); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 1e9, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0 }); W.ents.push(m); return m; }
const cast = (k: SkillKey, s = 0.7): void => { h().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k); steps(s); };
const lost = (m: Mon): number => m.maxHp - m.hp, bullets = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave');
const small = (): GrenadeProj[] => W.projs.filter((p): p is GrenadeProj => p.k === 'grenade' && !!p.small && !p.dead);

describe('追光 and 回锋: a light and an enemy that comes the other way', () => {
  const light = (face: number) => ({ x: 100, y: 200, face, went: 0, hit: new Set<Mon>(), ahead: new Set<Mon>() });
  it('they pass each other within one step: struck, either way it flies; once', () => {
    fresh('cannon');
    for (const f of [1, -1]) {
      const l = light(f), m = foe(0); Object.assign(m, { x: 100 + f * 21, y: 200 }); l.went = 10; expect(lightPasses(l, m, 10, 30)).toBe(false);
      l.went = 20; m.x = 100 + f * 9; expect(lightPasses(l, m, 10, 30), `${f}`).toBe(true); l.hit.add(m); l.went = 30; m.x = 100 + f * 25; expect(lightPasses(l, m, 10, 30)).toBe(false); // (it was 21 off, the light at 20; it is 9 off now)
    }
  });
  it('one that was behind from the start, off its row, or leapt far past it: not', () => {
    fresh('cannon'); const at = (x0: number, x1: number, y = 200): boolean => { const l = light(1), m = foe(0); Object.assign(m, { x: x0, y }); l.went = 10; lightPasses(l, m, 10, 30); l.went = 20; m.x = x1; return lightPasses(l, m, 10, 30); };
    expect([at(121, 109), at(121, 109, 240), at(121, 60), at(95, 109)]).toEqual([true, false, false, false]);
  });
});

describe('the 通用 sets', () => {
  it('灰烬 5 件: the way back held, 快枪 backs off shooting ahead, its last ring ahead too; the 剑士\'s 旋刃 turns as ever', () => {
    fresh(null, (q) => q.set === 'ash'); const x0 = h().x, m = foe(60); press('fanfire'); steps(0.1); inp.pad = { x: -1, y: 0, run: false }; const seen = new Set<object>();
    steps(0.75, () => { for (const p of bullets()) seen.add(p); expect(h().state === 'move' ? h().face : 1).toBe(1); }); expect(h().x).toBeLessThan(x0 - 10); expect([...seen].every((p) => (p as WaveProj).vx > 0)).toBe(true); expect(seen.size).toBe(5); expect(lost(m)).toBeGreaterThan(0);
    fresh(null, (q) => q.set === 'ash', [], 'swordsman'); press('spin'); steps(0.1); inp.pad = { x: -1, y: 0, run: false }; steps(0.2); expect(h().mkey).toBe('spin'); expect(h().face).toBe(-1);
  });
  it('黄铜 5 件: the first 散弹 after a 换弹 is stronger in all three balls, the next in none', () => {
    fresh('pistol', (q) => q.set === 'brass'); const shot = (): number[] => { W.projs = []; h().cds.scatter = 0; press('scatter'); steps(0.13); const l = bullets().map((p) => p.h.mult!); steps(0.6); return l; };
    loadAmmo('glue'); const one = shot(), two = shot(), k = DEFAULT_DATA.skills.ammo.panel!.first; expect(one).toHaveLength(3); expect(two).toHaveLength(3); expect(k).toBeGreaterThan(1); one.forEach((v, i) => expect(v / two[i]).toBeCloseTo(k!, 6));
  });
  it('and what the last run left behind goes into no 散弹 of the next', () => {
    const first = (load: boolean): number => { fresh('pistol', (q) => q.set === 'brass'); Object.assign(h(), { mp: 1e5, maxMp: 1e5, inv: 0 }); for (const k in h().cds) h().cds[k] = 0; if (load) loadAmmo('glue'); press('scatter'); steps(0.13); const v = bullets()[0].h.mult!; steps(0.6); return v; };
    const strong = first(true), plain = first(false); expect(strong).toBeGreaterThan(plain); expect(first(true)).toBeCloseTo(strong, 6);
  });
  it('巡夜者 5 件: shot while they still crowd together, one takes the others along: whoever stands in the middle has all three', () => {
    fresh(null, (q) => q.set === 'nightwatch'); press('grenade'); let t = 0; while (!small().length && t++ < 200) tick(STEP); expect(small()).toHaveLength(3); steps(0.15);
    const x = small().reduce((a, p) => a + p.x, 0) / 3, m = foe(0); Object.assign(m, { x, y: small()[0].y }); Object.assign(h(), { state: 'idle', move: null, mkey: null, x: x - 50, y: m.y }); W.nums = []; press('atk'); const left: number[] = [];
    steps(0.3, () => { m.x = x; left.push(small().length); }); expect(left.find((n) => n < 3)).toBe(0); expect(W.nums.filter((n) => n.ref === m && (n.kind === 'dmg' || n.kind === 'crit')).length).toBeGreaterThanOrEqual(3 + 1);
  });
  it('巡夜者 5 件: a bullet sets the small ones off at once, harder, and flies on; left alone, later and as ever', () => {
    const B = DEFAULT_DATA.sets.nightwatch.byCls!.gunner.bonus['5']!.bomblets!, go1 = (shoot: boolean): { hurt: number; at: number; on: boolean } => {
      fresh(null, (q) => q.set === 'nightwatch'); W.D.sets.nightwatch.byCls!.gunner.bonus['5']!.bomblets!.mult = B.mult! * 100; press('grenade'); let t = 0; while (!small().length && t++ < 200) tick(STEP);
      steps(0.52); expect(small()).toHaveLength(3); const l = small(), y = l[0].y, x = Math.max(...l.map((p) => p.x)), m = foe(0); Object.assign(m, { x: x + 32, y }); Object.assign(h(), { x: x - 40, y }); W.projs = W.projs.filter((p) => p.k === 'grenade');
      if (shoot) { Object.assign(h(), { state: 'idle', move: null, mkey: null }); press('atk'); } const n = small().length; let at = 0, i = 0, on = false; steps(1, () => { i++; if (!at && small().length < n) at = i * STEP; if (at && bullets().length) on = true; }); return { hurt: lost(m), at, on };
    };
    const shot = go1(true), not = go1(false); expect(not.at).toBeGreaterThan(0.2); expect(shot.at).toBeLessThan(not.at); expect(shot.on).toBe(true); expect(shot.hurt / not.hurt).toBeGreaterThan(B.shot * 0.9); expect(shot.hurt / not.hurt).toBeLessThan(B.shot * 1.1);
  });
});

describe('the floor\'s fire, 重炮手', () => {
  it('one that burns already takes a tick of its own as well: that burn and the count to 破甲 stay as they are; else it is set on fire', () => {
    fresh('cannon'); const m = foe(60); floorBurn(m, '焚城'); expect(m.fx?.burn?.src).toBe('焚城'); expect(lost(m)).toBe(0);
    const n = foe(60); afflict(n, 'burn', 'flamer'); steps(0.1); const f = { ...n.fx!.burn! }, was = lost(n); floorBurn(n, '焚城'); expect(n.fx!.burn).toEqual(f); expect(n.burns ?? 0).toBe(0); expect(lost(n) - was).toBe(tickDmg(n, 'burn', '焚城')); expect(runStats().gear['焚城'].dmg).toBe(lost(n) - was);
    boons.dojo = ['embers']; floorBurn(n, WB.embers.name as unknown as string); expect(boons.tally.embers.dmg).toBeGreaterThan(0);
  });
  it('攻城营 3 件 burns from half the heat on, and the bar has a mark for it; without it, none', () => { fresh('cannon', (q) => q.set === 'siege'); expect(emberFrom()).toBe(50); fresh('cannon'); expect(emberFrom()).toBe(0); });
});

describe('numbers of the class\'s own', () => {
  it('惊雷 strikes harder than 雷鸣, 迸光 a little weaker; the 剑士\'s as before; its words say so', () => {
    fresh('pistol'); expect(epicSpec('thunder')!.mult).toBe(4.5); expect(boonNums('burst').mult).toBe(0.85); expect(boonLines('burst').join()).toContain('85');
    fresh('blood', undefined, [], 'swordsman'); expect(epicSpec('thunder')!.mult).toBe(3); expect(boonNums('burst').mult).toBe(1); expect(boonLines('burst').join()).toContain('100');
  });
});

describe('the letter of a run home out of the 井', () => {
  it('the 枪手\'s lines are the closer ones, the 剑士\'s as before; the bots go down to 12, the 剑士\'s to 9', () => {
    const R = DEFAULT_DATA.well.rank, mine = R.byCls.gunner; mine.time.forEach((v, i) => expect(v).toBeLessThan(R.time[i])); mine.hurt.forEach((v, i) => expect(v).toBeLessThan(R.hurt[i]));
    const letter = (cls: string): string => { fresh(cls === 'gunner' ? 'pistol' : 'blood', undefined, [], cls); const was = game.well; game.well = { end: 'home', d: 5, start: 1 } as unknown as typeof game.well; game.stats.t = 55 * 5; const s = rating(); game.well = was; return s; };
    expect(letter('swordsman')).toBe('SSS'); expect(letter('gunner')).toBe('S'); expect([digLeave(9, 1, 0, DEFAULT_DATA, 'blood'), digLeave(9, 1, 0, DEFAULT_DATA, 'clock'), digLeave(12, 1, 0, DEFAULT_DATA, 'clock')]).toEqual(['floor', null, 'floor']);
  });
});

describe('拧紧', () => {
  const T = WB.tighten, n = (): number => boons.tally.tighten?.n ?? 0;
  const roll = (): void => { const q = machinesOut()[0]; Object.assign(h(), { x: q.x - 20, y: q.y, state: 'idle', move: null, mkey: null }); h().cds.roll = 0; press('roll'); steps(0.5); };
  it('a spring too full to wind: a round all the same; the same machine once each `every` s', () => {
    fresh('clock', undefined, ['tighten']); cast('turret'); foe(200); const q = machinesOut()[0]; q.left = q.life; roll(); expect(q.loose).toBe(0); expect(n()).toBe(1);
    roll(); expect(n()).toBe(1); steps(T.every); roll(); expect(n()).toBe(2);
  });
  it('in the middle of 齐射: one more once that is over; nobody near: none', () => {
    fresh('clock', undefined, ['tighten']); cast('turret'); const m = foe(200), q = machinesOut()[0]; press('rally'); while (!q.burst) tick(STEP); q.burst.left = 50; roll(); expect(n()).toBe(0); expect(q.tight).toBe(true); expect(m.dead).toBeFalsy(); q.burst!.left = 1; steps(0.6); expect(n()).toBe(1);
    fresh('clock', undefined, ['tighten']); cast('turret'); roll(); expect(n()).toBe(0);
  });
});
