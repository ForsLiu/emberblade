// BACKLOG 244 (SPEC M9 2., docs/GROWTH.md 装备掉落): 首领补武器 — the best weapon (in hand or in the bag, by the level it counts as) ten levels or
// more below what the place drops: the boss's first piece is a weapon of the hero's class; 巡夜者 5 件 on a 枪手 gives 手雷's
// cooldown a second back for each small one shot; stats() has the 解放's damage in a row of its own.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, startDojo, startWell, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed } from '../../src/logic/rng';
import { makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { dropLoot } from '../../src/logic/loot';
import { owesWeapon } from '../../src/logic/weaponFloor';
import { wellLoot } from '../../src/logic/well';
import { recordDmg, resetStats, runStats, withUnleash } from '../../src/logic/stats';
import { setEffect } from '../../src/logic/gearInfo';
import type { GrenadeProj } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], DG = DEFAULT_DATA.dungeons, dg = (name: string): number => DG.findIndex((d) => d.name === name);
const CLS = ['swordsman', 'gunner'] as const;
const mine = (q: Equip, cls: string): boolean => (q.cls ?? cls) === cls;
/** A weapon of `cls` at item level `lv`, not a 史诗, by index. */
const gun = (cls: string, lv: number, tier = 0): number => { const i = E.findIndex((q) => q.slot === 'weapon' && q.lv === lv && q.tier === tier && mine(q, cls) && !q.branch); expect(i, `${cls} Lv${lv} ${tier}`).toBeGreaterThanOrEqual(0); return i; };
const epic = (cls: string, lv: number): number => gun(cls, lv, 4);
const entry = (id: number) => ({ id, lv: 0, fails: 0, new: false, lock: false });
/** A hero of level `lv` with the weapons `ids` in the bag, the first in hand. */
function hero(cls: string, lv: number, ids: number[]): void {
  Object.assign(save, newSave(cls), { started: true, cleared: 11, lv, branch: null }); save.bag = ids.map(entry); save.worn.weapon = ids.length ? 0 : -1;
  resetRun();
}
const lowest = (name: string): number => Math.min(...DG[dg(name)].drops!.tiers);
const owed = (name: string): boolean => owesWeapon(lowest(name));

beforeEach(() => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; endDojo(); game.dojo = null; game.train = null; game.well = null; fixSeed(244); });
afterEach(() => { endDojo(); game.well = null; fixSeed(null); Object.assign(inp, { ax: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe.each(CLS)('首领补武器: %s', (cls) => {
  it('ten levels below: owed; nine: not; a good one in the bag, not worn yet: not', () => {
    hero(cls, 25, [gun(cls, 10)]); expect([owesWeapon(19), owesWeapon(20), owesWeapon(21)]).toEqual([false, true, true]);
    hero(cls, 25, [gun(cls, 1), gun(cls, 15)]); expect(owesWeapon(20)).toBe(false);
    hero(cls, 25, []); expect(owesWeapon(20)).toBe(true);
  });
  it('one far above the hero does not count, one up to 5 levels above does; nor does another class\'s', () => {
    hero(cls, 15, [gun(cls, 1), gun(cls, 25)]); expect(owesWeapon(20)).toBe(true);
    hero(cls, 20, [gun(cls, 1), gun(cls, 25)]); expect(owesWeapon(20)).toBe(false);
    const other = cls === 'gunner' ? 'swordsman' : 'gunner'; hero(cls, 25, [gun(cls, 1), gun(other, 20)]); expect(owesWeapon(20)).toBe(true);
  });
  it('a 史诗 weapon they can wear: never, in 星阶, 观星台, 天洞 and 百星井; one they cannot yet: as any other', () => {
    hero(cls, 39, [epic(cls, 20)]); for (const n of ['星阶', '观星台', '天洞']) expect(owed(n), n).toBe(false);
    startWell('rogue', 244, 1, true); const min = Math.min(...game.well!.floor.level.tiers); expect(min).toBeGreaterThanOrEqual(30); expect(owesWeapon(min)).toBe(false);
    save.bag = [entry(gun(cls, 20, 2))]; expect(owesWeapon(min)).toBe(true); // a rare of the same level: owed
    hero(cls, 12, [gun(cls, 5), epic(cls, 20)]); expect(owesWeapon(20)).toBe(true);
  });
  it('from Lv40 a 史诗 or 神器 counts as the level it has grown to', () => {
    W.D.growth.grow.grade = 2; hero(cls, 50, [gun(cls, 20, 2)]); expect([owesWeapon(50), owesWeapon(60)]).toEqual([false, true]); // (a rare standing in: no weapon but a 史诗 grows, and that one never triggers)
    save.lv = 39; expect(owesWeapon(35)).toBe(true);
  });
  it('the first piece is a weapon of theirs, every time and on every difficulty; its grade and level rolled; the rest as ever', () => {
    for (const d of ['normal', 'adventure', 'king'] as const) {
      const drop = (ids: number[]): Equip[][] => { hero(cls, 25, ids); game.dungeon = dg('王道关'); game.diff = d; return Array.from({ length: 300 }, () => { save.pity[d] = 0; W.items = []; dropLoot(makeMon('boss', 100, 100)); return W.items.filter((i) => i.k === 'eq').map((i) => E[i.v]); }); };
      const got = drop([gun(cls, 1)]), n = DEFAULT_DATA.drops.equip[d].boss.count!;
      for (const l of got) { expect(l).toHaveLength(n); expect(l[0].slot).toBe('weapon'); expect(mine(l[0], cls)).toBe(true); expect(l[0].lv).toBeGreaterThanOrEqual(lowest('王道关')); }
      expect(new Set(got.map((l) => l[0].tier)).size).toBeGreaterThan(1); expect(got.some((l) => l[1].slot !== 'weapon')).toBe(true);
      expect(drop([gun(cls, 20)]).some((l) => l[0].slot !== 'weapon')).toBe(true);
    }
  });
  it('monsters and elites owe nothing; 史诗保底 still gives its 史诗', () => {
    hero(cls, 25, [gun(cls, 1)]); game.dungeon = dg('王道关'); game.diff = 'normal'; W.items = []; for (let i = 0; i < 1500; i++) dropLoot(makeMon('clock', 100, 100)); const eq = W.items.filter((i) => i.k === 'eq').map((i) => E[i.v]); expect(eq.length).toBeGreaterThan(50); expect(eq.some((q) => q.slot !== 'weapon')).toBe(true);
    save.pity.normal = 99; W.items = []; dropLoot(makeMon('boss', 100, 100)); expect(E[W.items.find((i) => i.k === 'eq')!.v].tier).toBe(4);
  });
  it('百星井: by the floor\'s lowest item level; 捞星\'s own bag counts', () => {
    hero(cls, 40, [gun(cls, 1)]); startWell('dig', 244, 1, true); const r = game.well!; expect(Math.min(...r.floor.level.tiers)).toBeGreaterThanOrEqual(11);
    for (let i = 0; i < 60; i++) { const l = wellLoot(r, 'boss'); expect(E[l[0]].slot).toBe('weapon'); expect(mine(E[l[0]], cls)).toBe(true); }
    expect(Array.from({ length: 60 }, () => wellLoot(r, 'boss', true)[0]).every((id) => E[id].tier === 4)).toBe(true);
    r.bag.push(gun(cls, 40)); expect(Array.from({ length: 60 }, () => wellLoot(r, 'boss')[0]).some((id) => E[id].slot !== 'weapon')).toBe(true);
  });
});

it('every item level a dungeon or the well drops has a weapon for each class', () => {
  const lvs = new Set([...DG.flatMap((d) => d.drops?.tiers ?? []), 40, 45, 50]); for (const cls of CLS) for (const lv of lvs) for (const t of [1, 2]) if (lv > 1) gun(cls, lv, t);
});

describe('巡夜者 5 件 on a 枪手: a small one shot gives 手雷 a second back', () => {
  const h = () => W.hero!, small = (): GrenadeProj[] => W.projs.filter((p): p is GrenadeProj => p.k === 'grenade' && !!p.small && !p.dead);
  const B = DEFAULT_DATA.sets.nightwatch.byCls!.gunner.bonus['5']!.bomblets!;
  function thrown(): void {
    Object.assign(save, newSave('gunner'), { started: true, lv: 40, cleared: 9 }); E.forEach((q, i) => { if (q.set === 'nightwatch') { save.bag.push(entry(i)); save.worn[q.slot] = save.bag.length - 1; } });
    startDojo('town', true); setHeroLv(40); setHeroSw({ learnAll: true, noCd: false }); W.ents = []; W.projs = []; tick(STEP); Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k as 'grenade'] = 0;
    if (!save.bar.includes('grenade')) save.bar[13] = 'grenade'; press('grenade'); for (let i = 0; i < 200 && !small().length; i++) tick(STEP); expect(small()).toHaveLength(3);
  }
  /** The cooldown given back in the second after the small ones are out, shooting after `wait` s (null: not at all), from where `at` puts the hero. */
  function back(wait: number | null, at?: () => void): number {
    thrown(); const cd0 = h().cds.grenade; let t = 0; const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) { tick(STEP); t += STEP; } };
    run(wait ?? 0); if (wait !== null) { at?.(); Object.assign(h(), { state: 'idle', move: null, mkey: null }); press('atk'); } run(1); return cd0 - h().cds.grenade - t;
  }
  it('none shot: nothing; one: 1 s; all three in their crowd: 3 s', () => {
    expect(B.refund).toBe(1);
    expect(back(null)).toBeCloseTo(0, 1);
    expect(back(0.52, () => { const l = small(), alone = l.find((p) => l.filter((q) => q.face === p.face).length === 1)!; Object.assign(h(), { x: alone.x - alone.face * 40, y: alone.y, face: alone.face }); })).toBeCloseTo(1, 1);
    expect(back(0.15, () => { const l = small(); Object.assign(h(), { x: Math.min(...l.map((p) => p.x)) - 50, y: l[0].y }); })).toBeCloseTo(3, 1);
  });
  it('never below nothing left; the words say the seconds', () => {
    thrown(); h().cds.grenade = 0.5; const l = small(); Object.assign(h(), { x: Math.min(...l.map((p) => p.x)) - 50, y: l[0].y, state: 'idle', move: null, mkey: null }); press('atk'); for (let i = 0; i < 30; i++) { tick(STEP); expect(h().cds.grenade).toBeGreaterThanOrEqual(0); } expect(h().cds.grenade).toBe(0);
    expect(setEffect('nightwatch', 5)).toContain('打爆一颗，手雷冷却少 1 秒。');
  });
});

it('stats(): a 解放\'s damage has its own row; with the 觉醒技\'s it is what it was', () => {
  resetStats(1); recordDmg('muster', 100); recordDmg('muster', 40, 'direct', undefined, 'muster.unleash'); recordDmg('atk1', 60);
  const s = runStats(); expect([s.moves.muster.dmg, s.moves['muster.unleash'].dmg, withUnleash(s.moves, 'muster'), s.dmgDealt]).toEqual([100, 40, 140, 200]); expect(s.moves['muster.unleash'].share).toBeCloseTo(0.2, 6); expect(withUnleash(s.moves, 'atk1')).toBe(60);
});
