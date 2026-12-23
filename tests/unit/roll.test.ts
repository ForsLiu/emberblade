// BACKLOG 75: 前滚翻 on C — the back-step's distance and invincibility, forward, on the ground, sharing its cooldown.
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { keyAction } from '../../src/logic/skillbar';
import { resetRun } from '../../src/logic/flow';
import { updateHero } from '../../src/logic/hero';
import { phys } from '../../src/logic/physics';
import { statusOf } from '../../src/logic/status';

beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); resetRun();
  for (const k in inp.held) inp.held[k] = false; inp.ax = 0; inp.ay = 0; inp.buf = null;
});
function step(n: number, each?: () => void): void {
  const h = W.hero!; for (let i = 0; i < n; i++) { game.atime += STEP; updateHero(h, STEP); phys(h, STEP); each?.(); }
}
/** Presses `k` facing right from x 600 and returns how far the hero went (and the highest it got) once it settled. */
function run(k: 'back' | 'roll'): { dx: number; maxZ: number } {
  resetRun(); const h = W.hero!; h.x = 600; h.face = 1; press(k);
  let maxZ = 0; step(90, () => { maxZ = Math.max(maxZ, h.z); });
  return { dx: h.x - 600, maxZ };
}

describe('前滚翻 (BACKLOG 75)', () => {
  it('C rolls; Space jumps (K opens the skill panel, BACKLOG 82); Z and L back-step', () => {
    expect(['KeyC', 'Space', 'KeyK', 'KeyZ', 'KeyL'].map(keyAction)).toEqual(['roll', 'jump', null, 'back', 'back']);
  });

  it('data: roll has the back-step invincibility and cancel, and covers the same distance (tune them together)', () => {
    const { back, roll } = W.D.moves;
    expect([roll.inv, roll.dur, roll.cancel]).toEqual([back.inv, back.dur, back.cancel]);
    expect(roll.hop).toBeUndefined();
    const b = run('back'), r = run('roll');
    expect(b.dx).toBeLessThan(-40); expect(r.dx).toBeGreaterThan(40); // opposite ways
    expect(Math.abs(r.dx)).toBeCloseTo(Math.abs(b.dx), 0);
    expect(b.maxZ).toBeGreaterThan(10); expect(r.maxZ).toBe(0); // the back-step hops, the roll stays on the floor
  });

  it('is invincible over the same window as the back-step (statusOf, the 状态提示 function)', () => {
    for (const k of ['back', 'roll'] as const) {
      resetRun(); const h = W.hero!; press(k); step(6);
      expect([h.mkey, statusOf(h)]).toEqual([k, 'inv']);
      while (h.mt < 0.3 && h.state === 'move') step(1);
      expect(statusOf(h)).toBe(null);
    }
  });

  it('turns to the held direction first, then rolls that way', () => {
    const h = W.hero!; h.x = 600; h.face = 1; inp.ax = -1; press('roll'); step(1); inp.ax = 0; step(60);
    expect(h.face).toBe(-1); expect(h.x).toBeLessThan(560);
  });

  it('shares the back-step cooldown: C right after a back-step does nothing, and the other way round', () => {
    const h = W.hero!; press('back'); step(1); expect(h.mkey).toBe('back');
    while (h.state === 'move') step(1);
    press('roll'); step(1); expect(h.mkey).not.toBe('roll');
    expect(h.backCd).toBeGreaterThan(0);
    expect(W.D.moves.back.cd).toBe(0.5); expect(W.D.moves.roll.cd).toBeUndefined(); // one cooldown, written on 后跳
    step(60); press('roll'); step(1); expect(h.mkey).toBe('roll');
    while (h.state === 'move') step(1);
    press('back'); step(1); expect(h.mkey).not.toBe('back');
  });

  it('cancels what the back-step cancels, and not in the air', () => {
    const h = W.hero!; press('atk'); step(1); expect(h.mkey).toBe('atk1');
    while (h.mt < W.D.moves.atk1.cancel) step(1);
    press('roll'); step(1); expect(h.mkey).toBe('roll');
    resetRun(); press('jump'); step(3); expect(W.hero!.z).toBeGreaterThan(0);
    press('roll'); step(1); expect(W.hero!.mkey).not.toBe('roll');
  });
});
