// BACKLOG 294 (docs/ART.md 主角的影子, 动作卡：影舞者): the shadow got up is his own outline in three colours and the scarf's red, a piece torn out; the three cards strike at the data's moments; the far shadows are left out.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel } from '../../src/render/pix';

let laid = 0;
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : k === 'drawImage' ? () => { laid++; } : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ A: await import('../../src/render/shadeArts'), P: await import('../../src/render/swordPose'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), S: await import('../../src/logic/decoy'), C: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'raven'; M.st.game.atime += 5; M.st.W.hero = null; M.st.W.ents = []; });
let cast = 900;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;

describe('the three of the second chapter drawn', () => {
  it('his shadow: no colour but the edge, the dimmed gold, the indigo and the scarf; smaller than him by what is torn out', () => {
    const h = hero(); M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); const p = M.fig.pictureOf(h)!, out = new Uint32Array(p.data.length); M.A.shadowOf(p.data, out); const n = (a: Uint32Array, c?: string): number => a.reduce((s, v) => s + (c ? +(v === pixel(c)) : +!!v), 0);
    const cols = ['#141a34', '#d8ab4a', '#2c3660', M.body.SCARF[0]]; expect([...new Set(out)].filter((v) => v).sort()).toEqual(cols.map(pixel).sort()); for (const c of cols) expect(n(out, c), c).toBeGreaterThan(8); expect(n(out)).toBeLessThan(n(p.data) - 15); expect(n(out)).toBeGreaterThan(n(p.data) * 0.8);
  });
  it.each(['linkChain', 'decoy', 'shadowKill'] as const)('%s: a card of its own, its moment that of the data, over by the end of the move', (k) => {
    const s = M.st.W.D.skills[k], move = { ...s } as unknown as MoveSpec, at = s.hits?.[0].t ?? s.decoy?.t ?? s.kill!.t, L = M.P.lineOf(hero({ state: 'move', mkey: k, move }))!; expect(L.keys.find((o) => o.hit >= 0)!.t).toBeCloseTo(at); expect(L.keys.length).toBeGreaterThanOrEqual(4); expect(L.keys.at(-1)!.t).toBeLessThanOrEqual(s.dur);
  });
  it('twenty of them with their backs to him: six shadows drawn, all of them struck', () => {
    const h = hero({ x: 400, y: 230, state: 'move', mkey: 'shadowKill', move: M.st.W.D.skills.shadowKill as unknown as MoveSpec }); M.st.W.hero = h; for (let i = 0; i < 20; i++) { const m = M.C.makeMon('skeleton', 420 + i * 8, 230); Object.assign(m, { state: 'idle', inv: 0, face: 1, hp: 1e6, maxHp: 1e6 }); M.st.W.ents.push(m); }
    M.S.killStep(h, h.move!, 1); expect(M.S.killed()!.on).toHaveLength(20); expect(M.st.W.ents.every((m) => m.hp < 1e6)).toBe(true); M.st.game.atime += 0.05; h.mt = 0.3; M.A.drawKills(0); laid = 0; M.A.drawKills(0); expect(laid).toBe(6);
  });
});
