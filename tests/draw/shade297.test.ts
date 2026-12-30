// BACKLOG 297 (docs/ART.md 动作卡：影舞者, 影缚, 影葬): two cards, the second's moment the first wave's; his shadow does as he does, not where he only gets out of the way; the dark lies under what warns; many struck, six shadows drawn.
import fs from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

let laid = 0;
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : k === 'drawImage' ? () => { laid++; } : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ A: await import('../../src/render/shadeArts'), P: await import('../../src/render/swordPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), aw: await import('../../src/logic/awake'), C: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'raven'; M.st.game.atime += 5; M.st.W.hero = null; M.st.W.ents = []; });
let cast = 1900;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;

describe('影缚, 影葬 drawn', () => {
  it('two cards; that of 影葬 has its moment at the first wave', () => {
    const S = M.st.W.D.skills.twinShade, on = (move: object): Hero => hero({ state: 'move', mkey: 'twinShade', move: move as MoveSpec }), a = M.P.lineOf(on(S))!, b = M.P.lineOf(on(M.aw.unleashMove(S)!))!;
    expect(JSON.stringify(a.keys)).not.toBe(JSON.stringify(b.keys)); expect(b.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([S.unleash!.burial!.t]); expect(a.keys.at(-1)!.t).toBeLessThanOrEqual(S.dur); expect(b.keys.at(-1)!.t).toBeLessThanOrEqual(2.2);
  });
  it('a wave through twenty: six shadows are drawn', () => {
    const h = hero({ x: 400, y: 230 }); M.st.W.hero = h; const l = Array.from({ length: 20 }, (_, i) => { const m = M.C.makeMon('skeleton', 300 + i * 10, 230); return { m, x: m.x, y: m.y, face: 1, back: true }; }); M.A.drawStabs(l, h, 0.05, 0); laid = 0; M.A.drawStabs(l, h, 0.05, 0); expect(laid).toBe(6); laid = 0; M.A.drawStabs(l, h, 0.6, 0); expect(laid).toBe(0);
  });
  it('the dark goes on before the first warning and before anybody', () => { const s = fs.readFileSync('src/render/scene.ts', 'utf8'), r = s.slice(s.indexOf('export function render()')), at = (t: string): number => { const i = r.indexOf(t); expect(i, t).toBeGreaterThan(0); return i; }; expect(at('drawBurialDark()')).toBeLessThan(at('drawFloorFx(cam)')); expect(at('drawBurialDark()')).toBeLessThan(at('drawEnt(o, cam)')); });
});
