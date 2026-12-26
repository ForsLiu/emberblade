// BACKLOG 242: the 解放 is worth its press. A stand-in for a player at a 修炼场 post opens the 觉醒 and goes on with whatever is ready, his
// branch's own first; the 解放 pressed at 3, 10 or 18 s of it, and never. On one boss-size post and on five small ones, the three
// moments' average is no less than going without.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type AmmoId, type BranchId, type SkillKey } from '../../src/logic/data';
import { hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { addPost, clearPosts, endDojo, posts, resetDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { runStats } from '../../src/logic/stats';
import { inp, press } from '../../src/logic/input';
import { mpCost } from '../../src/logic/blood';
import { castable } from '../../src/logic/possess';
import { heatNow } from '../../src/logic/heat';
import { machinesUp } from '../../src/logic/machines';
import { armBusy, isArm } from '../../src/logic/exosuit';
import { aimHold, botHolds } from '../../src/logic/gatling';
import { aimCharge } from '../../src/logic/draw';
import { aimSwap, pickWeapon, swapOpen } from '../../src/logic/swap';
import { heroAmmo } from '../../src/logic/ammo';
import { quickOn } from '../../src/logic/chamber';
import { awakeNow } from '../../src/logic/awake';

type Gun = 'cannon' | 'clock' | 'pistol';
const ORDER: Record<Gun, SkillKey[]> = {
  cannon: ['bigShot', 'mortar', 'flamer', 'gatling', 'starCannon', 'vent', 'scatter', 'kick', 'grenade', 'fanfire'],
  clock: ['overload', 'rally', 'turret', 'ironGuard', 'bees', 'windup', 'kick', 'scatter', 'fanfire', 'grenade'],
  pistol: ['ammo', 'deadeye', 'gunDance', 'twinRun', 'hover', 'spinKick', 'scatter', 'fanfire', 'kick', 'grenade'],
};
const AWAKE: Record<Gun, SkillKey> = { cannon: 'exosuit', clock: 'muster', pistol: 'twinChamber' }, ARMS: SkillKey[] = ['bigShot', 'mortar', 'flamer', 'gatling'];
const GUNS: SkillKey[] = ['deadeye', 'gunDance', 'twinRun', 'hover'], SECS = 26;

/** Damage dealt in SECS s from `off` px away, the 解放 pressed `rel` s in (null: never). */
function deal(b: Gun, n: number, size: 'boss' | 'mob', rel: number | null, off: number): number {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('gunner'), { started: true }); hooks.writeSave = () => {}; fixSeed(1); startDojo('title', true); setHeroLv(40); setHeroSw({ learnAll: true, noCd: false, infMp: true }); setBranch(b as BranchId);
  clearPosts(); for (let i = 0; i < n; i++) addPost({ size }); resetDojo(); const h = W.hero!, was = runStats().dmgDealt; Object.assign(h, { x: posts()[0].x - off, y: posts()[0].y, face: 1 }); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {} });
  let opened = false, to: AmmoId = 'glue';
  const ready = (k: string): boolean => (h.cds[k] ?? 0) <= 0 && !armBusy(k) && h.mp >= mpCost(k) && castable(k), cool = (k: string): boolean => { const H = heatNow(); return !H || (!H.lock && !(W.D.skills[k].heat && H.v > 70)); };
  const pays = (k: SkillKey, soon: boolean): boolean => {
    const H = heatNow(); if (!ready(k)) return false;
    if (k === 'vent') return !!H && (H.lock > 0 || (H.v >= 60 && !(soon && H.v < 95))); if (b === 'cannon' && !cool(k)) return false;
    if (k === 'overload' || k === 'rally') return machinesUp().length >= 3; if (k === 'ammo') return !awakeNow() || (!quickOn() && GUNS.some(ready)); return true;
  };
  for (let i = 0; i < SECS * 60; i++) {
    const p = posts().reduce((a, e) => (Math.abs(e.x - h.x) < Math.abs(a.x - h.x) ? e : a)), far = Math.abs(p.x - h.x), dir = Math.sign(p.x - h.x) || 1, charging = h.state === 'charge';
    const can = ['idle', 'walk', 'run'].includes(h.state) || (h.state === 'move' && h.z <= 0 && !botHolds(h) && h.mt >= h.move!.cancel); inp.ax = 0; inp.held.atk = false; if (swapOpen()) pickWeapon(to);
    if (!can) { if (charging || far > 30) inp.ax = dir; const k = b === 'cannon' && awakeNow() ? ARMS.find((q) => isArm(q) && ready(q) && cool(q)) : undefined; if (k) press(k); } else {
      const a = awakeNow(), due = rel !== null && !!a && !a.released, k = !opened || (due && i >= rel * 60) ? AWAKE[b] : ORDER[b].find((q) => pays(q, due && i > rel * 60 - 90) && !(q === 'hover' && far > 100));
      if (k === 'gatling') aimHold(2); if (k === 'starCannon' || k === 'deadeye') aimCharge(1); if (k === 'ammo') aimSwap((to = heroAmmo() === 'fire' ? 'glue' : 'fire'));
      if (k) { inp.ax = dir; press(k); } else { inp.ax = far > 40 || h.face !== dir ? dir : 0; inp.held.atk = true; } }
    inp.pad = { x: inp.ax, y: 0, run: false }; tick(STEP); opened ||= !!awakeNow();
  }
  expect(opened, 'the 觉醒 came on').toBe(true); return runStats().dmgDealt - was;
}

afterEach(() => { endDojo(); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('the 解放 is worth its press (BACKLOG 242)', () => {
  const avg = (xs: number[]): number => xs.reduce((a, x) => a + x, 0) / xs.length, OFF = [40, 60, 80, 100];
  for (const b of ['cannon', 'clock', 'pistol'] as const) for (const [n, size] of [[1, 'boss'], [5, 'mob']] as const) it(`${b}, ${n} ${size}`, () => {
    const without = avg(OFF.map((x) => deal(b, n, size, null, x))), at = [3, 10, 18].map((r) => avg(OFF.map((x) => deal(b, n, size, r, x))) / without);
    if (process.env.SAY) console.log(b, n, size, avg(at).toFixed(3), at.map((x) => x.toFixed(2)).join(' '), Math.round(without));
    expect(avg(at), at.map((x) => x.toFixed(2)).join(' ')).toBeGreaterThanOrEqual(1);
  }, 60_000); // sixteen runs of 26 s each: work, not waiting
});
