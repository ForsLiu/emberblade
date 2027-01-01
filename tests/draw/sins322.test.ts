// BACKLOG 322 (docs/ART.md M11 落地·惩戒骑士, 罪状): what tells a 惩戒骑士 from the 骑士 of no branch at 38 px; the cold line in the seam of his box, as high as there is in it, and nowhere else on him; whose locks are drawn whole.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/shieldCards'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), faces: await import('../../src/render/faces'), sins: await import('../../src/logic/sins'), locks: await import('../../src/render/sins'), af: await import('../../src/logic/afflict'), cm: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = null; M.st.game.atime += 5; M.st.W.hero = null; });

let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };
const IRON = ['#747b90', '#474d61', '#2b2f40'], COLD = ['#5fd0e0', '#c8f2f6'];

describe('a 惩戒骑士 as he looks (BACKLOG 322)', () => {
  it('black iron where the 骑士 of no branch is silver, a box behind him, his hair, scarf and mark as ever', () => {
    for (const h of [(): Hero => hero(), (): Hero => hero({ state: 'walk', vx: 92, anim: 0.2 }), (): Hero => hero({ state: 'guard', st: 0.3 })]) {
      const left = (p: Pix): number => { let a = 0; p.data.forEach((v, i) => { if (v) a = Math.min(a, i % p.w - p.ox); }); return a; };
      M.st.save.branch = null; const plain = paint(h()); M.st.save.branch = 'judge'; const his = paint(h());
      expect(n(his, IRON)).toBeGreaterThan(200); expect(n(plain, IRON)).toBe(0); expect(n(his, ['#e6ebf2', '#b4bac8', '#7c8496'])).toBeLessThan(n(plain, ['#e6ebf2', '#b4bac8', '#7c8496']) / 2); expect(left(his)).toBeLessThan(-15); expect(n(his, M.body.SCARF)).toBeGreaterThan(8); expect(n(his, M.body.HAIR)).toBeGreaterThan(30);
    }
  });
  it('the line in the seam stands as high as the box is full; empty: nothing cold on him', () => {
    M.st.save.branch = 'judge'; const at = (v: number): number => { const h = hero(); M.st.W.hero = h; M.sins.setBox(v); return n(paint(h), COLD); }, [a, b, c] = [at(0), at(50), at(99)]; expect(a).toBe(0); expect(b).toBeGreaterThan(5); expect(c).toBeGreaterThan(b * 1.6); M.sins.setBox(0);
  });
  it('the nearest five have all their locks drawn, and a boss always; the others a speck', () => {
    M.st.save.branch = 'judge'; const h = hero({ x: 300, y: 200 }); M.st.W.hero = h; const all = Array.from({ length: 9 }, (_, i) => { const m = M.cm.makeMon(i === 8 ? 'boss' : 'skeleton', 320 + i * 30, 200, i === 8 ? 'hawk' : undefined); m.state = 'idle'; M.af.afflict(m, 'break', 'test'); return m; }); M.st.W.ents = all; M.gfx.frame.n++;
    expect(all.map((m) => M.locks.locksFull(m))).toEqual([true, true, true, true, true, false, false, false, true]); M.st.W.ents = [];
  });
});
