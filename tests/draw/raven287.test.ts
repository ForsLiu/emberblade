// BACKLOG 287 (docs/ART.md M10 落地·影舞者, 主角的影子): the 影舞者 drawn apart from the 刺客 of no branch; his own marks; the 影印's two cards by the data's moments; its shape on the floor.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ O: await import('../../src/render/ravenOutfit'), P: await import('../../src/render/swordPose'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), S: await import('../../src/logic/shade') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'raven'; M.st.game.atime += 5; M.st.W.hero = null; });
let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };

describe('影舞者 drawn (BACKLOG 287)', () => {
  it('violet lining, indigo smoke, the chain on the arm; none of it on a 刺客 of no branch; at most 24 colours', () => {
    const p = paint(hero()), V = [M.O.RAVEN], MIST = ['#343d6c', '#1f2646']; expect(n(p, V)).toBeGreaterThan(8); expect(n(p, MIST)).toBeGreaterThan(5); expect(n(p, ['#e8551f', '#ff7a3a'])).toBeGreaterThan(12); expect(new Set(p.data.filter((v) => v)).size).toBeLessThanOrEqual(24);
    M.st.save.branch = null; const q = paint(hero()); expect(n(q, V)).toBe(0); expect(n(q, MIST)).toBeLessThan(n(p, MIST)); expect(q.data.join()).not.toBe(p.data.join());
  });
  it('leaving one and jumping are two cards, each at its own moment of the data', () => {
    const K = M.st.W.D.skills.imprint, move = K as unknown as MoveSpec, h = hero({ state: 'move', mkey: 'imprint', move }); K.imprint!.t = 0.1; const at = (q: Hero): number => M.P.lineOf(q)!.keys.find((o) => o.hit >= 0)!.t; expect(at(h)).toBeCloseTo(0.1);
    M.st.game.atime += 1; M.st.W.hero = h; h.cast = 500; h.move = { ...move, imprint: { ...K.imprint!, t: 0.1 } }; M.S.imprintStep(h, h.move, 0.2 as number); expect(M.S.imprintNow()).not.toBeNull(); const d = M.S.imprintJump(h, move)!; Object.assign(h, { cast: 501, move: d, mt: 0 }); expect(M.S.leaping(h)).not.toBeNull();
    const L = M.P.lineOf(h)!; expect(L.keys.find((o) => o.hit >= 0)!.t).toBeCloseTo(K.imprint!.jump.t); expect(L.keys.some((o) => (o.key.sink ?? 0) === 1)).toBe(true); expect(L.keys.at(-1)!.key.sink ?? 0).toBe(0); expect(L.keys.at(-1)!.t).toBeLessThanOrEqual(d.dur);
  });
  it('at rest he stands still, and docs/ART.md has the four frames', async () => {
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'), src = fs.readFileSync('src/render/ravenOutfit.ts', 'utf8'); const l = [...src.matchAll(/'(握[^']+)'/g)].map((m) => m[1]); expect(l).toHaveLength(4); for (const c of l) expect(doc, c).toContain(c); expect(new Set(M.O.RAVEN_IDLE.map((k) => `${k.lean} ${k.crouch} ${k.legA}`)).size).toBe(1);
  });
  it('the 影印 is his outline: about 30 by 6 to 9, the scarf its one colour, gold only inside, a hole at the mark, the shoulder gone', () => {
    const F = M.O.FLAT_HERO; expect(new Set(F.map((r) => r.length))).toEqual(new Set([32])); expect(F.length).toBeLessThanOrEqual(9); const all = F.join(''); expect([...new Set(all)].sort().join('')).toBe('.RSa'); expect(all.split('S').length).toBeGreaterThan(all.split('R').length * 3); expect(F[4]).toMatch(/S\.\.S/);
  });
});
