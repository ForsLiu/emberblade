// BACKLOG 227, the picture's helpers among 发条师's machines and the 枪手's 残光: where an aim line stops at a 铁卫 (a look, it takes no
// bullet), whose keys flash for a cog picked up, and 超载's smaller fire asking for no more random numbers than the big one.
import { beforeEach, describe, expect, it } from 'vitest';
import { boonGn, cutFlash, resetBoonGun } from '../../src/logic/boonGun';
import { guardLine, guardStops } from '../../src/logic/ironGuard';
import { fireFx, machinesOut } from '../../src/logic/machines';
import { setSeed, random } from '../../src/logic/rng';
import { game, W } from '../../src/logic/state';

const M = (): never => W.D.skills.ironGuard.machine as never;
beforeEach(() => { (machinesOut() as unknown[]).length = 0; game.atime = 10; W.parts = []; });
describe('227', () => {
  it('an aim line stops where the bullet would, from either side; without a 铁卫 in its row it is whole', () => {
    const L = { x0: 100, x1: 400, y: 300, depth: 6 }; expect(guardLine(L, 400)).toBeNull();
    const q = { M: M(), x: 200, y: 300, off: null, big: 1, rang: 0 }; (machinesOut() as unknown[]).push(q);
    expect(guardLine(L, 400)).toBe(210); expect(guardLine(L, 100)).toBe(190); expect(q.rang).toBe(0); expect(guardStops(400, 100, 300, 6, 20)).toBe(true); expect(q.rang).toBe(10);
    q.y = 380; expect(guardLine(L, 400)).toBeNull();
  });
  it('a cog picked up lights the machine skills\' keys for a moment, no others', () => {
    resetBoonGun(); expect(cutFlash('turret')).toBe(0); boonGn.cut = 10; expect(cutFlash('turret')).toBe(1); expect(cutFlash('kick')).toBe(0); game.atime = 10.7; expect(cutFlash('turret')).toBe(0);
  });
  it('超载\'s smaller fire: as many random numbers, its ring as wide', () => {
    const run = (k: number): { next: number; ring: number; fire: number } => { W.parts = []; setSeed(5); fireFx(0, 0, 60, k); return { next: random(), ring: W.parts.filter((p) => p.t === 'ringfx').map((p) => (p as { vr: number }).vr)[0], fire: Math.max(...W.parts.filter((p) => p.t === 'spark').slice(0, 35).map((p) => p.x)) }; };
    const a = run(1), b = run(0.6); expect(b.next).toBe(a.next); expect(b.ring).toBe(a.ring); expect(b.fire).toBeLessThan(a.fire);
  });
});
