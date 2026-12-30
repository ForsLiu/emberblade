// BACKLOG 299 (docs/ART.md 动作卡：猎人, 围猎, 终猎): two cards, 终猎's with its moment as the arrow goes; the bow grows to twice his own and is his own again; one turn over, backwards; traps stir at the whistle only.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ P: await import('../../src/render/swordPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), aw: await import('../../src/logic/awake'), C: await import('../../src/render/chase') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rect(): void {} }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'hunter'; });
const hero = (move: object): Hero => ({ kind: 'hero', state: 'move', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: 2900, airAtk: false, move, mkey: 'hunt', inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {} }) as unknown as Hero;

describe('围猎, 终猎 drawn', () => {
  it('two cards; that of 终猎 has its moment as the arrow goes', () => {
    const S = M.st.W.D.skills.hunt, a = M.P.lineOf(hero(S as MoveSpec))!, b = M.P.lineOf(hero(M.aw.unleashMove(S)!))!; expect(JSON.stringify(a.keys)).not.toBe(JSON.stringify(b.keys));
    expect(b.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([S.unleash!.last!.t]); expect(a.keys.at(-1)!.t).toBeLessThanOrEqual(S.dur); expect(b.keys.at(-1)!.t).toBeLessThanOrEqual(S.unleash!.dur);
  });
  it('the bow: his own at first, twice as long drawn, his own again; he goes over once, after it, and stands before the move ends', () => {
    const S = M.st.W.D.skills.hunt, m = M.aw.unleashMove(S)!, t = S.unleash!.last!.t, at = (mt: number): Hero => ({ ...hero(m), mt }); expect([M.C.greatLen(at(0.1)), M.C.greatLen(at(1)), M.C.greatLen(at(t + 0.3))]).toEqual([0, 34, 0]); expect(M.C.greatLen({ ...hero(S as MoveSpec), mt: 0.5 })).toBe(0);
    const turn = [...Array(220)].map((_, i) => M.C.tumbles(at(i / 100))); expect(turn.findIndex((q) => q !== null) / 100).toBeGreaterThan(t); expect(Math.min(...turn.map((q) => q ?? 0))).toBeLessThan(-6); expect(turn.at(-20)).toBeNull();
  });
});
