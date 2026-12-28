// BACKLOG 265 (docs/ART.md 终焉时刻): the 解放 has a card of its own, his hands apart at the moment the world stops; the colour goes under what warns and outlines.
import { beforeAll, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import type { Hero } from '../../src/logic/types';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let P: typeof import('../../src/render/swordPose'), D: typeof import('../../src/logic/data'), st: typeof import('../../src/logic/state'), aw: typeof import('../../src/logic/awake');
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); [P, D, st, aw] = await Promise.all([import('../../src/render/swordPose'), import('../../src/logic/data'), import('../../src/logic/state'), import('../../src/logic/awake')]); st.W.D = D.clone(D.DEFAULT_DATA); st.save.cls = 'mage'; st.save.branch = 'chrono'; });
it('two cards: the opening, and 终焉时刻, whose hands are apart at the moment all stops', () => {
  const S = st.W.D.skills.corridor, h = (move: object): Hero => ({ kind: 'hero', state: 'move', mkey: 'corridor', move, mt: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cast: 1, face: 1 }) as unknown as Hero, a = P.lineOf(h(S))!, b = P.lineOf(h(aw.unleashMove(S)!))!;
  expect(JSON.stringify(a.keys)).not.toBe(JSON.stringify(b.keys)); expect(b.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([S.unleash!.still!.t]); expect(b.keys.at(-1)!.t).toBeLessThan(b.dur);
});
it('the colour goes before the first warning and before anybody', () => { const s = fs.readFileSync('src/render/scene.ts', 'utf8'), r = s.slice(s.indexOf('export function render()')), at = (t: string): number => { const i = r.indexOf(t); expect(i, t).toBeGreaterThan(0); return i; }; expect(at('drawStillness(cam)')).toBeLessThan(at('drawFloorFx(cam)')); expect(at('drawStillness(cam)')).toBeLessThan(at('drawEnt(o, cam)')); });
