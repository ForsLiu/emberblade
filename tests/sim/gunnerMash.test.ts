// A minute of everything at once, by the 枪手's machines (BACKLOG 215), in 天降重装 (BACKLOG 217) in 总动员 (BACKLOG 219) and in 双弹舱 (BACKLOG 220): nothing breaks. Whole fights, so here and not
// in tests/unit (moved in BACKLOG 218: `npm run check` has 30 seconds).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { heatNow } from '../../src/logic/heat';
import { armsNow, suitNow } from '../../src/logic/exosuit';
import { awakeStats } from '../../src/logic/awake';
import { machinesOut } from '../../src/logic/machines';
import { colossusNow } from '../../src/logic/colossus';
import { bubblesNow, kindsUsed, rainNow } from '../../src/logic/chamber';
import { setAmmo } from '../../src/logic/ammo';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const ARMS = ['bigShot', 'flamer', 'gatling', 'mortar'], hero = () => W.hero!, heat = (): number => heatNow()!.v, dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;
function fresh(b: BranchId, lv: number): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b); setHeroLv(lv);
  W.ents.length = 0; W.projs.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1 }); overrideRandom(() => 0.5);
}
function foe(x: number, y = 224): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0 }); W.ents.push(m); return m; }
function tap(k: string): void { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); }
function suit(): void { hero().mp = 1e5; tap('exosuit'); for (let i = 0; i < 90 && (hero().state !== 'idle' || i < 40); i++) tick(STEP); expect(suitNow()).not.toBeNull(); }
const walk = (x: number, r = false): void => { inp.pad = x ? { x, y: 0, run: r } : null; };
const blow = (): void => { hitTarget({ team: 1, atk: 10, lv: 1 }, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); };

afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('发条师', () => {
  beforeEach(() => fresh('clock', 30));
  it('all of them for a minute, the enemies coming and going: nothing breaks, nobody leaves the room', () => {
    overrideRandom(null); setHeroSw({ noCd: true, infMp: true }); const ks = ['bees', 'ironGuard', 'turret', 'windup', 'rally', 'atk', 'overload', 'roll', 'kick'] as const;
    for (let i = 0; i < 3600; i++) {
      if (i % 24 === 0) press(ks[(i / 24) % ks.length] as 'atk'); if (i % 200 === 0) { const m = foe(80 + (i * 37) % 700, 200 + (i % 60)); m.hp = 300; } if (i % 300 === 0) hero().face *= -1; tick(STEP);
      for (const q of machinesOut()) expect(Number.isFinite(q.x + q.y + q.z + q.left)).toBe(true); for (const m of W.ents) if (!m.dead) expect(m.x).toBeGreaterThanOrEqual(0);
    }
    for (const k of ['bees', 'ironGuard', 'overload', 'rally']) expect(dmg(k), k).toBeGreaterThan(0);
  });
});
describe('天降重装', () => {
  beforeEach(() => fresh('cannon', 40));
  it('a minute of anything at all in it breaks nothing', () => {
    let q = 7; const r = (): number => (q = (q * 16807) % 2147483647) / 2147483647; suit(); for (const x of [340, 420, 250]) foe(x); const ks = [...ARMS, 'kick', 'scatter', 'grenade', 'fanfire', 'vent', 'starCannon', 'atk', 'jump', 'back', 'roll', 'exosuit'];
    for (let i = 0; i < 3600; i++) { if (r() < 0.2) { const k = ks[Math.floor(r() * ks.length)]; if (k in hero().cds) hero().cds[k] = 0; press(k as 'atk'); } if (r() < 0.05) walk([-1, 0, 1][Math.floor(r() * 3)], r() < 0.5); if (r() < 0.01) blow(); hero().hp = hero().maxHp; hero().mp = 1e5; tick(STEP); expect(Number.isFinite(hero().x + hero().mt + heat())).toBe(true); expect(armsNow().length).toBeLessThanOrEqual(4); }
    expect(awakeStats().opens).toBeGreaterThan(1);
  });
});
describe('总动员', () => {
  beforeEach(() => fresh('clock', 40));
  it('a minute of anything at all in it breaks nothing; no machine is left behind in the colossus', () => {
    let q = 11, built = 0; const r = (): number => (q = (q * 16807) % 2147483647) / 2147483647; for (const x of [340, 420, 250]) foe(x); const ks = ['bees', 'ironGuard', 'turret', 'windup', 'rally', 'overload', 'kick', 'scatter', 'grenade', 'fanfire', 'atk', 'atk', 'jump', 'back', 'roll', 'muster', 'muster'];
    for (let i = 0; i < 3600; i++) {
      if (r() < 0.2) { const k = ks[Math.floor(r() * ks.length)]; if (k in hero().cds) hero().cds[k] = 0; press(k as 'atk'); } if (r() < 0.05) walk([-1, 0, 1][Math.floor(r() * 3)], r() < 0.5); if (r() < 0.01) blow(); hero().hp = hero().maxHp; hero().mp = 1e5; tick(STEP);
      if (colossusNow()) built++; else expect(machinesOut().some((m) => m.joined)).toBe(false); for (const m of machinesOut()) expect(Number.isFinite(m.x + m.y + m.z + m.left)).toBe(true); expect(Number.isFinite(hero().x + hero().mt)).toBe(true);
    }
    expect(awakeStats().opens).toBeGreaterThan(1); expect(built).toBeGreaterThan(300); expect(dmg('muster')).toBeGreaterThan(0);
  });
});
describe('双弹舱', () => {
  beforeEach(() => fresh('pistol', 40));
  it('a minute of anything at all in it breaks nothing: no bullet, no glue is left hanging, he is on the floor again after each 弹雨', () => {
    let q = 7, rained = 0, glued = 0; const r = (): number => (q = (q * 16807) % 2147483647) / 2147483647; for (const x of [340, 420, 250]) foe(x); const ks = ['gunDance', 'twinRun', 'spinKick', 'hover', 'kick', 'scatter', 'grenade', 'fanfire', 'ammo', 'atk', 'atk', 'jump', 'back', 'roll', 'twinChamber', 'twinChamber'], A = ['fire', 'glue', 'burst', 'pierce', 'bounce'] as const;
    for (let i = 0; i < 3600; i++) {
      if (r() < 0.2) { const k = ks[Math.floor(r() * ks.length)]; if (k in hero().cds) hero().cds[k] = 0; press(k as 'atk'); } if (r() < 0.05) walk([-1, 0, 1][Math.floor(r() * 3)], r() < 0.5); if (r() < 0.02) setAmmo(A[Math.floor(r() * 5)]); if (r() < 0.01) blow(); hero().hp = hero().maxHp; hero().mp = 1e5; tick(STEP);
      if (rainNow()) rained++; if (bubblesNow().length) glued++; expect(bubblesNow().length).toBeLessThanOrEqual(W.ents.length); expect(W.projs.length).toBeLessThan(120); expect(Number.isFinite(hero().x + hero().z + hero().mt)).toBe(true); expect(hero().z).toBeLessThan(160);
    }
    expect(awakeStats().opens).toBeGreaterThan(1); expect(rained).toBeGreaterThan(100); expect(glued).toBeGreaterThan(0); expect(kindsUsed().size).toBeGreaterThan(2); expect(dmg('twinChamber')).toBeGreaterThan(0);
  });
});
