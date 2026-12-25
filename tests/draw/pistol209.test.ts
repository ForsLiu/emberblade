// BACKLOG 209 (docs/ART.md M8 落地·双枪客): 双枪客 drawn, looked at pixel by pixel: the ink line and few colours in every pose,
// 诺瓦's marks still there, the class's (scarlet cape, two guns, no hat on the head).
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
type Mods = { hs: typeof import('../../src/render/heroSprite'); fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody') };
});
beforeEach(() => { M.st.save.cls = 'gunner'; M.st.save.branch = 'pistol'; M.st.game.mode = 'play'; });
function paint(over: Partial<Hero> = {}, at = 1): Pix {
  M.st.game.atime = at; M.gfx.frame.n++;
  const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over } as unknown as Hero;
  M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!;
}
const shoot = (k: 'atk1' | 'atk3', mt: number): Partial<Hero> => ({ state: 'move', mkey: k, mt, move: { ...M.st.W.D.moves.gunner[k], shots: [0, 0.05].map((d) => ({ ...M.st.W.D.moves.gunner[k].shots![0], t: M.st.W.D.moves.gunner[k].shots![0].t + d })) } as Hero['move'] });
const skill = (k: string, mt: number): Partial<Hero> => ({ state: 'move', mkey: k, mt, move: M.st.W.D.skills[k] as Hero['move'] });
const poses = (): [string, Partial<Hero>][] => [
  ['idle', {}], ['walk', { state: 'walk', vx: 92, anim: 0.2 }], ['run', { state: 'run', vx: 172, anim: 0.2 }], ['run left', { state: 'run', vx: -172, face: -1, anim: 0.2 }], ['jump', { state: 'jump', vz: 200 }], ['fall', { state: 'jump', vz: -220 }],
  ['roll', { state: 'move', mkey: 'roll', mt: 0.13, vx: 200, move: { dur: 0.4 } as Hero['move'] }], ['guard', { state: 'guard' }], ['hurt', { state: 'hurt' }], ['down', { state: 'down' }], ['dead', { state: 'dead' }], ['getup', { state: 'getup' }],
  ['shot', shoot('atk1', 0.07)], ['second shot', shoot('atk1', 0.15)], ['重弹', shoot('atk3', 0.16)],
  ...['kick', 'scatter', 'grenade', 'fanfire', 'spinKick', 'hover', 'bigShot', 'flamer', 'windup', 'turret', 'gunDance', 'twinRun'].flatMap((k): [string, Partial<Hero>][] => [[k, skill(k, 0.1)], [`${k} later`, skill(k, 0.2)]]),
];
const n = (p: Pix, cols: readonly string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % p.w - p.ox, Math.floor(i / p.w) - p.oy)) k++; }); return k; };

const CAPE = ['#e8707e', '#c8455a', '#7c2238'], STONE = ['#8a8a9c', '#565668', '#b4b4c4'], HAT = ['#b08d57', '#6b4a2f'];

describe('双枪客 drawn (BACKLOG 209)', () => {
  it('an ink line all round, at most 24 colours; 诺瓦\'s white hair, red scarf and mark, in every pose', () => {
    for (const [at, o] of poses()) {
      const p = paint(o), ink = pixel(M.fig.INK_LINE), cols = new Set(p.data); cols.delete(0);
      expect(cols.size, at).toBeGreaterThan(8); expect(cols.size, at).toBeLessThanOrEqual(24);
      let bare = 0; p.data.forEach((c, i) => { if (c && c !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; }); expect(bare, at).toBe(0);
      expect(n(p, [...M.body.HAIR, M.body.TIP]), at).toBeGreaterThan(8); expect(n(p, M.body.SCARF), at).toBeGreaterThan(10); expect(n(p, [M.body.MARK, M.body.TIP]), at).toBeGreaterThan(3); expect(n(p, CAPE), at).toBeGreaterThan(20);
    }
  });
  it('standing: the cape behind down to the waist and no lower, the hat on the back and none on the head, a gun in either hand', () => {
    const p = paint(); expect(n(p, CAPE, (x, y) => x < 0 && y < -12)).toBeGreaterThan(30); expect(n(p, CAPE.slice(0, 2), (_x, y) => y > -10)).toBe(0);
    expect(n(p, HAT, (x, y) => x < -5 && y < -18)).toBeGreaterThan(20); expect(n(p, HAT, (_x, y) => y < -36)).toBe(0);
    M.st.save.branch = null; const one = n(paint(), STONE, (x) => x > 6); M.st.save.branch = 'pistol'; expect(n(paint(), STONE, (x) => x > 6)).toBeGreaterThan(one + 10);
  });
  it('the two guns kick by turns; running, the cape flies out behind', () => {
    const a = paint(shoot('atk1', 0.09)), b = paint(shoot('atk1', 0.15)); expect(a.data.join() === b.data.join()).toBe(false);
    const far = (o: Partial<Hero>): number => { for (let i = 0; i < 40; i++) paint(o, 1 + i / 60); const p = paint(o, 2); let x = 0; p.data.forEach((v, i) => { if (v && CAPE.map(pixel).includes(v)) x = Math.min(x, i % p.w - p.ox); }); return x; };
    expect(far({ state: 'run', vx: 172 })).toBeLessThan(-9);
  });
});
