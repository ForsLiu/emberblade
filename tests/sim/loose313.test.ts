// BACKLOG 313 (SPEC M11 3.): 石像鬼, 墨影 and 晶甲虫 running in a heap do not run on the spot: `loose` s into the run the crowd no longer pushes them back. Whoever does not run is pushed apart as ever.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { separate } from '../../src/logic/monsters';
import { fixSeed } from '../../src/logic/rng';
import type { Mon } from '../../src/logic/types';

afterEach(() => { fixSeed(null); game.god = false; Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
function hall(seed = 1): void { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave(), { started: true, lv: 30, cleared: 8 }); fixSave(); fixSeed(seed); resetRun(); game.god = true; W.ents = []; }
/** `n` of a kind on top of each other for 30 s, the hero stepping from one side of the hall to the other every 4 s: the longest one run took, how many each of them did, how far apart they end. */
function heap(kind: 'gargoyle' | 'inkshade' | 'beetle', mv: string, n: number, seed: number, loose = true): { most: number; runs: number[]; apart: number } {
  hall(seed); if (!loose) (W.D.monsters[kind].attacks as Record<string, { loose?: number }>)[mv].loose = undefined; const h = W.hero!; Object.assign(h, { x: 240, y: 222 });
  W.ents = Array.from({ length: n }, (_, i) => { const m = makeMon(kind, 380 + i * 2, 222 + i * 0.5); Object.assign(m, { inv: 0, hp: 1e7, maxHp: 1e7 }); go(m, 'idle'); return m; });
  const runs = W.ents.map(() => 0), was = W.ents.map(() => ''); let most = 0;
  for (let i = 0; i < 30 * 60; i++) {
    h.hp = h.maxHp; if (i % 240 === 239) { h.x = h.x < 380 ? 520 : 240; } tick(STEP);
    W.ents.forEach((m, j) => { const on = m.state === 'lunge' && m.mv === mv; if (on) most = Math.max(most, m.st); if (!on && was[j] === 'lunge') runs[j]++; was[j] = on ? 'lunge' : ''; });
  }
  const xs = W.ents.map((m) => m.x).sort((a, b) => a - b); return { most, runs, apart: xs[n - 1] - xs[0] };
}
describe('a heap that runs', () => {
  it.each([['gargoyle', 'horn', 4], ['inkshade', 'leap', 3], ['beetle', 'ram', 3]] as const)('%s, %s, %i on top of each other: no run longer than 1.5 s, each of them runs', (kind, mv, n) => {
    const Q = [1, 2, 3, 4, 5, 6], l = Q.map((s) => heap(kind, mv, n, s)), old = Q.map((s) => heap(kind, mv, n, s, false)), most = Math.max(...l.map((r) => r.most));
    console.log(`[313] ${kind}: longest ${most.toFixed(2)} s (before ${Math.max(...old.map((r) => r.most)).toFixed(2)}), runs ${l.map((r) => r.runs.join('/')).join(', ')} (before ${old.map((r) => r.runs.join('/')).join(', ')}); apart ${l.map((r) => r.apart.toFixed(0))} (before ${old.map((r) => r.apart.toFixed(0))})`);
    expect(most).toBeLessThanOrEqual(1.5); for (const r of l) for (const k of r.runs) expect(k).toBeGreaterThan(0);
  });
});
describe('one step of the crowd', () => {
  const two = (st: number, state: string, cdir: number): [number, number] => {
    hall(); const [a, b] = [400, 410].map((x) => makeMon('gargoyle', x, 222)); W.ents = [a, b]; go(b, 'idle'); go(a, state); Object.assign(a, { st, mv: 'horn', cdir, z: 0 }); b.z = 0; separate(); return [a.x - 400, b.x - 410];
  };
  it('back the way it came: not once it has run for `loose` s; onward, and whoever it meets, as ever', () => {
    const t = DEFAULT_DATA.monsters.gargoyle.attacks.horn.loose!, was = two(0, 'idle', 1); expect(was[0]).toBeLessThan(0); expect(was[1]).toBeGreaterThan(0);
    expect(two(t - 0.05, 'lunge', 1)).toEqual(was); expect(two(t, 'lunge', 1)).toEqual([0, was[1]]); expect(two(t, 'lunge', -1)).toEqual(was); expect(two(t, 'wind', 1)).toEqual(was); expect(two(t, 'recover', 1)).toEqual(was);
  });
  it('those that are not running come apart exactly as before', () => {
    const run = (loose: boolean): number[] => { hall(); if (!loose) W.D.monsters.gargoyle.attacks.horn.loose = undefined; W.ents = [400, 402, 405, 409].map((x) => { const m = makeMon('gargoyle', x, 222) as Mon; go(m, 'idle'); m.z = 0; return m; }); for (let i = 0; i < 60; i++) separate(); return W.ents.map((m) => m.x); };
    expect(run(true)).toEqual(run(false)); expect(run(true)[3] - run(true)[0]).toBeGreaterThan(40);
  });
});
