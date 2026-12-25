// BACKLOG 223: a minute of 双枪客 in all of his own gear, each gun, everything pressed by turns, the enemies coming and going (what each does: tests/unit/gunner223.test.ts).
import { afterEach, beforeEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { AMMO, clone, DEFAULT_DATA, type AmmoId, type BranchId, type Equip } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { setAmmo } from '../../src/logic/ammo';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[];
const h = () => W.hero!;
/** Puts on the first `n` pieces of each set and the gun named. */
function fresh(sets: Record<string, number> = {}, gun: string | null = null, a: AmmoId = 'fire', b: BranchId | null = 'pistol'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40, cleared: 9 }); Object.assign(game, { god: false, freeSkills: false }); Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); for (const k in inp.held) inp.held[k] = false;
  fixSeed(223); startDojo('town', true); setBranch(b); setHeroLv(40); setHeroSw({ learnAll: true }); W.ents = []; W.projs = [];
  const put = (i: number): void => { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[i].slot] = save.bag.length - 1; };
  for (const [id, n] of Object.entries(sets)) E.flatMap((q, i) => (q.set === id ? [i] : [])).slice(0, n).forEach(put);
  if (gun) put(E.findIndex((q) => q.name === gun)); tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0; setAmmo(a);
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });
/** One that neither moves nor strikes. */
function foe(dx: number, dy = 0): Mon {
  const m = makeMon('skeleton', h().x + dx, h().y + dy); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 1e9, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0 }); W.ents.push(m); return m;
}
const dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;

for (const gun of ['六响', '回头客']) it(`${gun} with both sets, everything pressed, the enemies coming and going: nothing breaks, nothing piles up`, () => {
  fresh({ frontier: 5, gambler: 3 }, gun); overrideRandom(null); setHeroSw({ noCd: true, infMp: true }); const ks = ['fanfire', 'gunDance', 'ammo', 'atk', 'twinRun', 'roll', 'ammo', 'spinKick', 'hover', 'scatter', 'twinChamber', 'ammo', 'atk'] as const;
  for (let i = 0; i < 3600; i++) { if (i % 25 === 0) press(ks[(i / 25) % ks.length]); if (swapOpen() && i % 7 === 0) pickWeapon(AMMO[(i / 7) % 5 | 0]); inp.held.atk = i % 200 < 100; if (i % 150 === 0) foe(((i * 37) % 400) - 200, (i % 60) - 30).hp = 5000; tick(STEP); expect(Number.isFinite(h().x + h().y + h().z)).toBe(true); expect(W.projs.length).toBeLessThan(70); }
  expect(dmg(gun)).toBeGreaterThan(0); expect(dmg('荒野')).toBeGreaterThan(0);
});
