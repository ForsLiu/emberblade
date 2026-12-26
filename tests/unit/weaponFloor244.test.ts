// BACKLOG 244 (SPEC M9 “2.”, docs/GROWTH.md 装备掉落): 首领补武器 — the best weapon had 10 levels or more under the dungeon's
// lowest item level: the boss's first piece is a weapon of the hero's class. 巡夜者 5 件: each small one the 枪手 shoots takes
// 1 s off 手雷's cooldown. stats(): what a 解放 dealt has a row of its own.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { makeMon } from '../../src/logic/combat';
import { dropLoot } from '../../src/logic/loot';
import { epicTally, recordDmg, runStats } from '../../src/logic/stats';
import { weaponDue } from '../../src/logic/weaponFloor';
import { wellDrops, wellLevel, wellRng } from '../../src/logic/wellGen';
import { startWell } from '../../src/logic/flow';
import { wellLoot } from '../../src/logic/well';
import { press } from '../../src/logic/input';
import { dataIssues } from '../../src/logic/data';
import type { GrenadeProj } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], DG = DEFAULT_DATA.dungeons, at = (name: string): number => DG.findIndex((d) => d.name === name);
const weapon = (cls: string, lv: number, tier = 1): number => { const i = E.findIndex((q) => q.slot === 'weapon' && q.cls === cls && q.lv === lv && q.tier === tier && !q.branch); expect(i, `${cls} Lv${lv} ${tier}`).toBeGreaterThanOrEqual(0); return i; };
const entry = (id: number) => ({ id, lv: 0, fails: 0, new: false, lock: false });
/** A hero of level `lv` with these weapons in the bag, the first in hand (none: the class's first one). */
function hero(cls: string, lv: number, ids: number[] = []): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave(cls), { started: true, lv, cleared: 10 });
  if (ids.length) { save.bag = ids.map(entry); save.worn.weapon = 0; }
  Object.assign(game, { god: false, dojo: null, train: null, well: null }); fixSeed(244); resetRun(); game.diff = 'normal';
}
/** The boss of dungeon `d` falls: the pieces in the order they drop. */
function boss(d: number): Equip[] { game.dungeon = d; W.items = []; epicTally().drops = 0; dropLoot(makeMon('boss', 100, 100)); return W.items.filter((i) => i.k === 'eq').map((i) => E[i.v]); }
afterEach(() => { fixSeed(null); overrideRandom(null); endDojo(); game.well = null; Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('首领补武器', () => {
  it('10 levels under the lowest item level: due; 9 under: not', () => {
    hero('swordsman', 20, [weapon('swordsman', 10)]); expect(weaponDue([20, 25])).toBe(true); expect(weaponDue([19, 25])).toBe(false);
    hero('swordsman', 20, [weapon('swordsman', 5)]); expect(weaponDue([15])).toBe(true); expect(weaponDue([10])).toBe(false);
  });

  it('every class: the first piece of 王道关\'s boss is its own weapon, 200 bosses long; the rest as they come', () => {
    for (const cls of ['swordsman', 'gunner']) {
      hero(cls, 24); let other = 0;
      for (let i = 0; i < 200; i++) { const [a, b] = boss(at('王道关')); expect(a.slot, cls).toBe('weapon'); expect(a.cls).toBe(cls); expect(DG[at('王道关')].drops!.tiers.includes(a.lv) || a.lv <= 30).toBe(true); if (b.slot !== 'weapon') other++; }
      expect(other).toBeGreaterThan(100);
    }
  });

  it('with a weapon near enough, worn or only in the bag, pieces of every slot come first', () => {
    for (const ids of [[weapon('swordsman', 20)], [weapon('swordsman', 1, 0), weapon('swordsman', 20)]]) {
      hero('swordsman', 24, ids); let n = 0; for (let i = 0; i < 200; i++) if (boss(at('王道关'))[0].slot === 'weapon') n++;
      expect(n).toBeGreaterThan(5); expect(n).toBeLessThan(70);
    }
  });

  it('another class\'s weapon, or one more than 5 levels above the hero, does not count', () => {
    hero('swordsman', 24, [weapon('swordsman', 1, 0), weapon('gunner', 20)]); expect(weaponDue([20])).toBe(true);
    hero('swordsman', 24, [weapon('swordsman', 1, 0), weapon('swordsman', 30)]); expect(weaponDue([20])).toBe(true);
    hero('swordsman', 25, [weapon('swordsman', 1, 0), weapon('swordsman', 30)]); expect(weaponDue([20])).toBe(false);
  });

  it('a 史诗 the hero can wear is enough: Lv20 流星雨 in 星阶, 观星台, 天洞 and 百星井; one not yet wearable is not', () => {
    const star = E.findIndex((q) => q.name === '流星雨'); expect(E[star].lv).toBe(20);
    for (const [d, lv] of [['星阶', 37], ['观星台', 39], ['天洞', 41]] as const) { hero('swordsman', lv, [star]); expect(weaponDue(DG[at(d)].drops!.tiers), d).toBe(false); }
    hero('swordsman', 39, [star]); expect(weaponDue(wellLevel('dig', 3, 39, W.D).tiers)).toBe(false);
    hero('swordsman', 19, [star]); expect(weaponDue([15])).toBe(false); // (it counts as Lv20 all the same)
    hero('swordsman', 16, [star]); expect(weaponDue([30])).toBe(true);
  });

  it('from Lv40 a 神器 counts as the level it has grown to', () => {
    const id = weapon('swordsman', 30), as = (lv: number, tier: number): boolean => { hero('swordsman', lv, [id]); W.D.equipment[id] = { ...E[id], tier }; return weaponDue([40]); };
    expect([as(39, 3), as(40, 3), as(40, 2)]).toEqual([true, false, true]);
  });

  it('the 史诗保底 is given as it is', () => {
    hero('swordsman', 24); save.pity.normal = 99; const [a, b] = boss(at('王道关')); expect([a.slot, a.tier]).toEqual(['weapon', 4]); expect(b).toBeDefined();
  });

  it('百星井: a boss the same by the floor\'s lowest level, the run\'s bag counted; an elite never', () => {
    hero('gunner', 45); startWell('dig', 244, 3, true); const r = game.well!, id = weapon('gunner', Math.max(...E.filter((q) => q.cls === 'gunner' && q.tier === 1 && q.lv <= 45).map((q) => q.lv)));
    for (let i = 0; i < 60; i++) { const a = E[wellLoot(r, 'boss')[0]]; expect([a.slot, a.cls]).toEqual(['weapon', 'gunner']); }
    r.bag.push(id); let n = 0; for (let i = 0; i < 60; i++) if (E[wellLoot(r, 'boss')[0]].slot === 'weapon') n++; expect(n).toBeLessThan(45);
    const L = wellLevel('dig', 3, 45, W.D), rand = wellRng(1, 'dig', 3, 'drops'), got = Array.from({ length: 80 }, () => wellDrops(L, 'elite', rand, W.D, null, undefined, false, 'gunner')).flat(); expect(got.some((x) => E[x].slot !== 'weapon')).toBe(true);
  });

  it('the numbers are checked', () => { const d = clone(DEFAULT_DATA); (d.drops.weaponFloor as { below: number }).below = 0; expect(dataIssues(d).join()).toContain('weaponFloor'); });
});

describe('巡夜者 5 件 of a 枪手', () => {
  const small = (): GrenadeProj[] => W.projs.filter((p): p is GrenadeProj => p.k === 'grenade' && !!p.small && !p.dead);
  /** 手雷 thrown, its small ones out; `hit` of them shot; the cooldown once all are gone, against none shot. */
  function left(hit: number): number {
    endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('gunner'), { started: true, lv: 40, cleared: 9 }); game.well = null;
    E.forEach((q, i) => { if (q.set === 'nightwatch') { save.bag.push(entry(i)); save.worn[q.slot] = save.bag.length - 1; } });
    overrideRandom(() => 0.5); startDojo('town', true); setBranch(null); setHeroLv(40); setHeroSw({ learnAll: true }); W.ents = []; W.projs = []; tick(STEP);
    const h = W.hero!; Object.assign(h, { x: 300, y: 222, face: 1, mp: 1e5, maxMp: 1e5 }); for (const k in h.cds) h.cds[k as SkillKey] = 0;
    if (!save.bar.includes('grenade')) save.bar[13] = 'grenade'; press('grenade'); let t = 0; while (!small().length && t++ < 200) tick(STEP);
    expect(small()).toHaveLength(3); const l = small();
    if (hit < 3) for (let i = 0; i < 32; i++) tick(STEP); // apart, so that one does not take the others along
    const mine = hit === 3 ? [l[1]] : l.slice(0, hit); // the outermost one alone
    if (mine.length) { const g = mine[0]; Object.assign(h, { state: 'idle', move: null, mkey: null, x: g.x + (hit === 3 ? -50 : -60), y: g.y, face: 1 }); if (hit === 1) W.projs = W.projs.filter((p) => p.k !== 'grenade' || p === g); press('atk'); }
    const t0 = h.cds.grenade!; for (let i = 0; i < 70; i++) tick(STEP); return t0 - h.cds.grenade! - 70 * STEP;
  }
  it('each small one shot takes 1 s off 手雷\'s cooldown: none, one, all three', () => {
    const none = left(0); expect(none).toBeCloseTo(0, 1); expect(left(1) - none).toBeCloseTo(1, 1); expect(left(3) - none).toBeCloseTo(3, 1);
  });
});

it('stats(): a 解放\'s damage has its own row, and with the 觉醒技\'s it is what was one row before', () => {
  hero('swordsman', 40); recordDmg('swordField', 30); recordDmg('swordField', 70, 'direct', undefined, 'swordField.unleash');
  const s = runStats(); expect([s.moves.swordField.dmg, s.moves['swordField.unleash'].dmg, s.dmgDealt]).toEqual([30, 70, 100]); expect(s.moves['swordField.unleash'].share).toBeCloseTo(0.7);
});
