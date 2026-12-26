// BACKLOG 242 (docs/CLASS.md 枪手): the three 觉醒 ask for other skills than before them (cooldowns, the bots' order); a follow-up undoes neither a
// stagger nor a launch; many-hit skills flash white now and then; 星光炮 is a 重击 from half on; 后跳, 前滚翻 break a charge off; 穿甲弹's numbers merge.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { skillCd } from '../../src/logic/sets';
import { striking } from '../../src/logic/machines';
import { suitNow } from '../../src/logic/exosuit';
import { musterNow } from '../../src/logic/muster';
import { chamberNow, chamberSwap, quickFor } from '../../src/logic/chamber';
import { addNum } from '../../src/logic/fx';
import { pctHit } from '../../src/logic/ways';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, hero = () => W.hero!, run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId, cls: 'gunner' | 'swordsman' = 'gunner'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave(cls), { started: true, lv: 40 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b); setHeroLv(40);
  W.ents.length = 0; W.projs.length = 0; W.nums.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1, mp: 1e5, maxMp: 1e5 }); overrideRandom(() => 0.5);
}
function foe(x: number): Mon { const m = makeMon('slime', x, 224); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0 }); W.ents.push(m); return m; }
function tap(k: string): void { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); }
function awake(k: string): void { tap(k); run(1); Object.assign(hero(), { state: 'idle', move: null, mkey: null }); }
beforeEach(() => fresh('cannon'));
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('in the 觉醒 the branch\'s own skills come back sooner', () => {
  it('天降重装: the arms\' four and 星光炮, nothing else', () => {
    const was = (k: string): number => skillCd(k, S[k].cd), before = Object.fromEntries(['bigShot', 'flamer', 'gatling', 'mortar', 'starCannon', 'kick', 'vent'].map((k) => [k, was(k)])); awake('exosuit'); expect(suitNow()).not.toBeNull();
    for (const k of ['bigShot', 'flamer', 'gatling', 'mortar', 'starCannon']) expect(was(k) / before[k], k).toBeCloseTo(0.6, 6); for (const k of ['kick', 'vent']) expect(was(k), k).toBe(before[k]);
  });
  it('总动员: 齐射 and 超载; what sets a machine down does not', () => {
    fresh('clock'); const at = (k: string): number => skillCd(k, S[k].cd), KS = ['rally', 'overload', 'turret', 'windup', 'bees', 'ironGuard'], before = KS.map(at); awake('muster'); expect(musterNow()).not.toBeNull();
    KS.forEach((k, i) => expect(at(k) / before[i], k).toBeCloseTo(i < 2 ? 0.35 : 1, 6));
  });
  it('双弹舱: the first 枪术 after a 换弹, its key lit till it is used', () => {
    fresh('pistol'); const plain = skillCd('gunDance', 8); chamberSwap(); expect(quickFor('gunDance'), 'out of the state').toBe(false); awake('twinChamber'); expect(chamberNow()).not.toBeNull(); expect(quickFor('gunDance')).toBe(false);
    chamberSwap(); expect([quickFor('gunDance'), quickFor('kick')]).toEqual([true, false]); expect(skillCd('gunDance', 8) / plain).toBeCloseTo(0.4, 6); tap('gunDance'); expect(quickFor('hover')).toBe(false);
  });
});

describe('a follow-up undoes nothing', () => {
  const small = { mult: 0.1, knock: 10, stun: 0.2, stop: 0 }, big = { mult: 1, knock: 200, stun: 0.9, stop: 0 };
  it('a machine\'s: the stagger goes on, the launch too; the damage is taken all the same', () => {
    const m = foe(360); hitTarget(hero(), m, big, 300, 'kick'); const vx = m.vx; striking(() => hitTarget(hero(), m, small, 300, 'turret')); expect(m.stun).toBe(0.9); expect(m.vx).toBe(vx);
    const up = foe(360); hitTarget(hero(), up, { ...big, lift: 320 }, 300, 'kick'); const { vz, juggle, hp } = up; striking(() => hitTarget(hero(), up, small, 300, 'turret')); expect([up.vz, up.juggle]).toEqual([vz, juggle]); expect(up.hp).toBeLessThan(hp);
  });
  it('standing, it is staggered as by any; falling, it is kept up; the hero\'s own hand, a 重击 and the 剑士\'s are as ever', () => {
    const m = foe(360); striking(() => hitTarget(hero(), m, small, 300, 'turret')); expect([m.state, m.stun]).toEqual(['hurt', 0.2]);
    const down = foe(360); Object.assign(down, { state: 'air', z: 30, vz: -200 }); striking(() => hitTarget(hero(), down, small, 300, 'turret')); expect(down.vz).toBeGreaterThan(0);
    for (const s of ['hop', 'lunge'] as const) { const leap = foe(360); Object.assign(leap, { state: s, z: 4, vz: 200 }); striking(() => hitTarget(hero(), leap, small, 300, 'turret')); expect(leap.state, `${s}: a leap of its own is cut short as by any hit`).toBe('air'); }
    const own = foe(360); hitTarget(hero(), own, big, 300, 'kick'); hitTarget(hero(), own, small, 300, 'atk1'); expect(own.stun).toBe(0.2);
    const heavy = foe(360); hitTarget(hero(), heavy, big, 300, 'kick'); striking(() => hitTarget(hero(), heavy, { ...small, heavy: true }, 300, 'rally')); expect(heavy.stun).toBe(0.2);
    fresh('blood', 'swordsman'); const s = foe(360); hitTarget(hero(), s, big, 300, 'rise'); hitTarget(hero(), s, small, 300, 'bloodStar'); expect(s.stun).toBe(0.2);
  });
});

describe('the white of a hit', () => {
  const quick = { mult: 0.1, stop: 0, flash: 0.03 };
  it('a 枪手\'s many-hit skill: once every 0.2 s an enemy; a plain hit always; the 剑士\'s as written', () => {
    const m = foe(360), hit = (t: number, h: object = quick): number => { game.atime = 100 + t; hitTarget(hero(), m, h, 300, 'gatling'); return m.flash; }; const gone = (t: number): number => { m.flash = 0; return hit(t); }; expect([gone(0), gone(0.07), gone(0.14), gone(0.21), gone(0.28)]).toEqual([0.1, 0.03, 0.03, 0.1, 0.03]); hit(0.5); expect(hit(0.5), 'two on one step').toBe(0.1); expect(hit(0.29, { mult: 0.1, stop: 0 })).toBe(0.1);
    fresh('saint', 'swordsman'); const s = foe(360); hitTarget(hero(), s, quick, 300, 'swordField'); expect(s.flash).toBe(0.03);
  });
});

describe('a charge', () => {
  const hold = (k: string): void => { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; inp.held[k] = true; press(k as 'atk'); tick(STEP); expect(hero().state).toBe('charge'); };
  it('星光炮 tapped does not break a wind-up, held past half it does', () => {
    for (const [s, broken] of [[0.05, false], [0.9, true]] as const) { fresh('cannon'); const b = makeMon('boss', 420, 224, 'hawk'); Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9 }); W.ents.push(b); go(b, 'idle'); b.cd = 99; hold('starCannon'); run(s); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.brkCd = 0; inp.held.starCannon = false; let seen = false; for (let i = 0; i < 12; i++) { b.st = 0; tick(STEP); seen ||= b.state === 'interrupted'; } expect(seen, `${s} s`).toBe(broken); expect(b.hp).toBeLessThan(1e9); }
  });
  it('broken off by 后跳 or 前滚翻: paid for, cooling down, no shot; not while they are cooling down themselves; 拔刀术 is not', () => {
    for (const [b, k] of [['cannon', 'starCannon'], ['pistol', 'deadeye']] as const) for (const way of ['back', 'roll'] as const) { fresh(b); const m = foe(420), mp = hero().mp; hold(k); run(0.3); press(way); tick(STEP); expect(hero().mkey).toBe(way); inp.held[k] = false; run(0.5); expect(m.hp).toBe(1e9); expect(hero().cds[k]).toBeGreaterThan(5); expect(hero().mp).toBeLessThanOrEqual(mp); }
    fresh('cannon'); hold('starCannon'); hero().backCd = 1; press('roll'); tick(STEP); expect(hero().state).toBe('charge');
    fresh('blood', 'swordsman'); hold('draw'); press('roll'); tick(STEP); expect(hero().state).toBe('charge');
  });
});

describe('the numbers over a head', () => {
  it('a 枪手\'s 百分比掉血 on one enemy adds up in one number, the 剑士\'s stay apart; "打断！" stands clear of the stack', () => {
    fresh('pistol'); const m = foe(360); pctHit(m, 0.01, 'atk1'); pctHit(m, 0.01, 'atk1'); expect(W.nums.filter((n) => n.kind === 'pct')).toHaveLength(1); addNum(m, 5, 'dmg'); addNum(m, '打断！', 'brk'); expect(W.nums.at(-1)!.z).toBe(m.z + m.h + 46);
    fresh('saint', 'swordsman'); const s = foe(360); pctHit(s, 0.01, 'slash'); pctHit(s, 0.01, 'slash'); expect(W.nums.filter((n) => n.kind === 'pct')).toHaveLength(2);
  });
});
