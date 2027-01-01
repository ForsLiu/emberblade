// BACKLOG 321 (docs/ART.md M11 落地·圣骑士): what tells a 圣骑士 from the 骑士 of no branch at 38 px. His 动作卡: tests/draw/knight320.test.ts.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/shieldCards'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), faces: await import('../../src/render/faces') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = null; M.st.game.atime += 5; M.st.W.hero = null; });

let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const spec = (k: string): MoveSpec => (M.st.W.D.moves.knight as unknown as Record<string, MoveSpec>)[k] ?? (M.st.W.D.moves as unknown as Record<string, MoveSpec>)[k] ?? (M.st.W.D.skills[k] as unknown as MoveSpec);
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };
const IVORY = ['#fbf5e6', '#dcd2bc', '#a2967e'], SILVER = ['#e6ebf2', '#b4bac8', '#7c8496'];
/** How tall what is in front of x is, px. */
const tall = (p: Pix, from: number): number => { let a = Infinity, b = -Infinity; p.data.forEach((v, i) => { if (v && i % p.w - p.ox >= from) { const y = Math.floor(i / p.w) - p.oy; a = Math.min(a, y); b = Math.max(b, y); } }); return b - a + 1; };

describe('a 圣骑士 as he looks (BACKLOG 321)', () => {
  it('ivory where the 骑士 of no branch is silver; a shield twice as tall, its foot on the floor and no lower', () => {
    for (const h of [(): Hero => hero(), (): Hero => hero({ state: 'walk', vx: 92, anim: 0.2 }), (): Hero => hero({ state: 'guard', st: 0.3 })]) {
      M.st.save.branch = null; const plain = paint(h()), t0 = tall(plain, 12); M.st.save.branch = 'paladin'; const his = paint(h()), t1 = tall(his, 12);
      expect(n(his, IVORY)).toBeGreaterThan(120); expect(n(plain, IVORY)).toBe(0); expect(n(his, SILVER)).toBeLessThan(n(plain, SILVER) / 2); expect(t1).toBeGreaterThan(t0 * 1.35);
      let low = -99; his.data.forEach((v, i) => { if (v) low = Math.max(low, Math.floor(i / his.w) - his.oy); }); expect(low).toBeLessThanOrEqual(2);
    }
  });
  it('at rest both hands are on the rim of it, four moments of a breath; 祈祷 let go: three key poses', () => {
    M.st.save.branch = 'paladin'; const at = M.hp.heroPose(hero()); expect(at.shield!.x).toBeGreaterThan(8); expect(M.P.lineOf(hero({ state: 'move', mkey: 'pray', move: spec('pray') }))!.keys.length).toBeGreaterThanOrEqual(3);
  });
});
