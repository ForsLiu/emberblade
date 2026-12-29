// BACKLOG 279 (SPEC M10 2.): the 精灵 holding exactly all of a 召唤师's MP, a hair less, and more than there is (a set piece put away, 共鸣核心 over): the MP
// left is 0 and never less, the full crystal still pays, 替身 still goes, the first come gives its place up, and a save read back holds nothing.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { bonded, crowded, heads, heldShare, heldSum, mpCap } from '../../src/logic/bond';
import { spiritsOut } from '../../src/logic/spirits';
import { netNow } from '../../src/logic/resonate';
import { setCrystal } from '../../src/logic/crystal';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';

const E = DEFAULT_DATA.equipment as Equip[], KIN = E.filter((q) => q.set === 'covenant').map((q) => q.name), S = DEFAULT_DATA.skills, h = () => W.hero!;
const steps = (n: number): void => { for (let i = 0; i < n; i++) { tick(STEP); expect(h().mp).toBeGreaterThanOrEqual(0); expect(h().mp).toBeLessThanOrEqual(h().maxMp); expect(heldShare()).toBeLessThanOrEqual(1); } };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) steps(1); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
/** Skill `k` pressed, the crystal full: it goes out, whatever MP he has. */
const cast = (k: string): void => { until(free); setCrystal(3); if (!save.bar.includes(k)) save.bar[13] = k; h().cds[k] = 0; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); expect(h().mkey, k).toBe(k); };
const call = (k: string, n = 1): void => { for (let i = 0; i < n; i++) { cast(k); until(free); steps(30); } };
const wear = (name: string): void => { const id = E.findIndex((q) => q.name === name); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[id].slot] = save.bag.length - 1; };
/** A 火蜥蜴 holds `hold` from now on. */
const share = (hold: number): void => { W.D.skills.salamander.spirit!.hold = hold; };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true, cleared: 8 }); fixSave(); hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(40); setBranch('summon'); setHeroSw({ learnAll: true }); setAttrs({ matk: 100, mp: 400, mpRegen: 50 }); clearPosts(); overrideRandom(() => 0.99); game.god = true; steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 });
});
afterEach(() => { endDojo(); game.god = false; overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('占着的魔力', () => {
  it('exactly all of it: 0 left, not less; the full crystal pays for a skill and for 替身, without it neither goes; the next one takes the place of the first come', () => {
    share(0.25); call('salamander', 4); expect(heldSum()).toBe(1); expect(spiritsOut()).toHaveLength(4); expect(mpCap(h())).toBe(0); steps(120); expect(h().mp).toBe(0);
    for (const k of ['starcall', 'trade']) { until(free); setCrystal(0); h().cds[k] = 0; if (!save.bar.includes(k)) save.bar[12] = k; press(k); steps(3); expect(h().mkey, k).not.toBe(k); steps(30); cast(k); expect(h().mp).toBe(0); }
    until(free); const l = [...spiritsOut()]; expect(crowded(0.25)).toBe(true); call('salamander'); expect(spiritsOut()).toHaveLength(4); expect(spiritsOut()).not.toContain(l[0]); expect(spiritsOut().slice(0, 3)).toEqual(l.slice(1)); expect(mpCap(h())).toBe(0);
  });
  it('99.9% of it: what is left is left, and there is no room for another', () => {
    share(0.333); call('salamander', 3); expect(heldShare()).toBeCloseTo(0.999, 9); expect(mpCap(h())).toBe(Math.round(h().maxMp * 0.001)); steps(60); expect(h().mp).toBe(mpCap(h())); const first = spiritsOut()[0]; cast('trade'); until(free); call('salamander'); expect(spiritsOut()).toHaveLength(3); expect(spiritsOut()).not.toContain(first);
  });
  it('立约人 put away with all of it held: the big ones come apart and the first come go, till what is left fits', () => {
    KIN.forEach(wear); steps(2); share(0.125 / 0.8); call('salamander', 8); expect(heldSum()).toBeCloseTo(1, 9); expect(mpCap(h())).toBe(0); expect(heads(bonded())).toBe(8); expect(bonded().some((q) => q.n === 3)).toBe(true);
    for (const n of KIN) delete (save.worn as Record<string, number | undefined>)[E.find((q) => q.name === n)!.slot]; steps(3); expect(bonded().every((q) => q.n === 1)).toBe(true); expect(heldSum()).toBeLessThanOrEqual(1 + 1e-9); expect(bonded()).toHaveLength(6); expect(mpCap(h())).toBe(Math.round(h().maxMp * (1 - 6 * 0.125 / 0.8))); steps(60); cast('trade'); until(free);
  });
  it('共鸣核心 over with more out than he has MP for: no more than its `keep` stays held, the MP never under 0 on the way', () => {
    share(0.25); const keep = S.resonate.awaken!.resonate!.keep; cast('resonate'); until(free); expect(netNow()).not.toBeNull(); call('salamander', 4); expect(heldSum()).toBeGreaterThan(1); expect(heldShare()).toBe(0); expect(mpCap(h())).toBe(h().maxMp);
    until(() => netNow() === null, 60); steps(1); expect(heldSum()).toBeLessThanOrEqual(keep + 1e-9); expect(mpCap(h())).toBe(Math.round(h().maxMp * (1 - heldSum()))); expect(h().mp).toBeLessThanOrEqual(mpCap(h())); steps(180); cast('trade'); until(free);
  });
  it('saved with all of it held and read back: nobody is out, all his MP is his', () => {
    share(0.25); call('salamander', 4); expect(mpCap(h())).toBe(0); const kept = JSON.stringify(save); endDojo(); Object.assign(save, newSave(), JSON.parse(kept)); fixSave(); expect(JSON.stringify(save)).toBe(kept);
    startDojo('town', true); steps(2); expect(spiritsOut()).toHaveLength(0); expect(heldShare()).toBe(0); expect(mpCap(h())).toBe(h().maxMp); expect(h().mp).toBeGreaterThan(0);
  });
});
