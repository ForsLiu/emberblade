// BACKLOG 262 (docs/ART.md 元素轮转, 元素天灾): the 解放 has a card of its own, its hands down as the storm is let loose; the orbs go round him, half of them behind; the dark of 元素天灾 lies
// under what warns and outlines.
import { beforeAll, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import type { Hero } from '../../src/logic/types';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let P: typeof import('../../src/render/swordPose'), D: typeof import('../../src/logic/data'), st: typeof import('../../src/logic/state'), aw: typeof import('../../src/logic/awake'), O: typeof import('../../src/logic/orbs');
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); [P, D, st, aw, O] = await Promise.all([import('../../src/render/swordPose'), import('../../src/logic/data'), import('../../src/logic/state'), import('../../src/logic/awake'), import('../../src/logic/orbs')]); st.W.D = D.clone(D.DEFAULT_DATA); st.save.cls = 'mage'; st.save.branch = 'element'; });
it('two cards: the opening, and 元素天灾, whose hands are down at the moment it is loose', () => {
  const S = st.W.D.skills.cycle, h = (move: object): Hero => ({ kind: 'hero', state: 'move', mkey: 'cycle', move, mt: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cast: 1, face: 1 }) as unknown as Hero, a = P.lineOf(h(S))!, b = P.lineOf(h(aw.unleashMove(S)!))!;
  expect(JSON.stringify(a.keys)).not.toBe(JSON.stringify(b.keys)); expect(b.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([S.unleash!.storm!.t]); expect(b.dur).toBe(2.4); expect(b.keys.at(-1)!.t).toBeLessThan(2.4);
});
it('nine orbs to a ring, the tenth farther out; at any time some behind him and some before', () => {
  for (const n of [3, 9, 14]) { const l = Array.from({ length: n }, (_, i) => O.orbAt(i, n)); expect(l.some((p) => p.y > 0) && l.some((p) => p.y < 0)).toBe(true); l.forEach((p, i) => expect(Math.hypot(p.x / 19, p.y / 6) > 1.2, `${i} of ${n}`).toBe(i > 8)); for (let i = 1; i < n; i++) expect(Math.hypot(l[i].x - l[0].x, l[i].y - l[0].y)).toBeGreaterThan(3); }
});
it('the dark goes on before the first warning and before anybody', () => { const s = fs.readFileSync('src/render/scene.ts', 'utf8'), r = s.slice(s.indexOf('export function render()')), at = (t: string): number => { const i = r.indexOf(t); expect(i, t).toBeGreaterThan(0); return i; }; expect(at('drawGloom()')).toBeLessThan(at('drawFloorFx(cam)')); expect(at('drawGloom()')).toBeLessThan(at('drawEnt(o, cam)')); });
