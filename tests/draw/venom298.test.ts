// BACKLOG 298 (docs/ART.md 动作卡：毒牙, 毒巢, 瘟疫之潮): two cards, each with its moment; the mist and the tide lie under what warns; the tide goes over the whole picture either way; nothing drawn once it is over.
import fs from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ P: await import('../../src/render/swordPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), aw: await import('../../src/logic/awake'), N: await import('../../src/logic/nest') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rect(): void {} }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'venom'; });
const hero = (move: object): Hero => ({ kind: 'hero', state: 'move', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: 2900, airAtk: false, move, mkey: 'nest', inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {} }) as unknown as Hero;

describe('毒巢, 瘟疫之潮 drawn', () => {
  it('two cards; that of 瘟疫之潮 has its moment at the first wave', () => {
    const S = M.st.W.D.skills.nest, a = M.P.lineOf(hero(S as MoveSpec))!, b = M.P.lineOf(hero(M.aw.unleashMove(S)!))!; expect(JSON.stringify(a.keys)).not.toBe(JSON.stringify(b.keys));
    expect(b.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([S.unleash!.tide!.t]); expect(a.keys.at(-1)!.t).toBeLessThanOrEqual(S.dur); expect(b.keys.at(-1)!.t).toBeLessThanOrEqual(S.unleash!.dur);
  });
  it('a wave goes from beyond one side of the picture to beyond the other, whichever way he looks', () => {
    const R = M.st.W.D.skills.nest.unleash!.tide!, at = (dir: number, t: number): number => M.N.front(R, { t, x0: dir > 0 ? -R.edge : 480 + R.edge, dir, i: 0, on: new Set() }); expect([at(1, 0), at(1, R.cross), at(-1, 0), at(-1, R.cross)]).toEqual([-R.edge, 480 + R.edge, 480 + R.edge, -R.edge]);
  });
  it('under the first warning', () => { const s = fs.readFileSync('src/render/scene.ts', 'utf8'), f = s.slice(s.indexOf('function drawFloorFx')); expect(f.indexOf('drawNestFloor(cam)')).toBeGreaterThan(0); expect(f.indexOf('drawNestFloor(cam)')).toBeLessThan(f.indexOf('drawWarnings(cam)')); });
});
