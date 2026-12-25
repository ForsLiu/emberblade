// BACKLOG 207 (docs/ART.md M8 落地·重炮手): 重炮手 drawn, looked at pixel by pixel: the ink line and few colours in every pose,
// 诺瓦's marks still there, the class's (barrel over the head, thin barrels, vents as hot as the bar), the face.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
type Mods = { hs: typeof import('../../src/render/heroSprite'); fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody'); heat: typeof import('../../src/logic/heat'); look: typeof import('../../src/render/heat') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody'), heat: await import('../../src/logic/heat'), look: await import('../../src/render/heat') };
});
beforeEach(() => { M.st.save.cls = 'gunner'; M.st.save.branch = 'cannon'; M.st.game.mode = 'play'; M.heat.resetHeat(); });
function paint(over: Partial<Hero> = {}): Pix {
  M.st.game.atime = 1; M.gfx.frame.n++;
  const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over } as unknown as Hero;
  M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!;
}
const skill = (k: string, mt: number): Partial<Hero> => ({ state: 'move', mkey: k, mt, move: M.st.W.D.skills[k] as Hero['move'] });
const poses = (): [string, Partial<Hero>][] => [
  ['idle', {}], ['walk', { state: 'walk', vx: 92, anim: 0.2 }], ['run', { state: 'run', vx: 172, anim: 0.2 }], ['run left', { state: 'run', vx: -172, face: -1, anim: 0.2 }], ['jump', { state: 'jump', vz: 200 }], ['fall', { state: 'jump', vz: -220 }],
  ['roll', { state: 'move', mkey: 'roll', mt: 0.13, vx: 200, move: { dur: 0.4 } as Hero['move'] }], ['guard', { state: 'guard' }], ['hurt', { state: 'hurt' }], ['down', { state: 'down' }], ['dead', { state: 'dead' }], ['getup', { state: 'getup' }],
  ...['kick', 'scatter', 'grenade', 'fanfire', 'spinKick', 'hover', 'bigShot', 'flamer', 'windup', 'turret', 'vent', 'gatling', 'mortar', 'starCannon'].flatMap((k): [string, Partial<Hero>][] => [[k, skill(k, 0.1)], [`${k} later`, skill(k, 0.2)]]), ['mortar fired', skill('mortar', 0.35)], ['星光炮 charging', { state: 'charge', st: 0.5 }],
];
const n = (p: Pix, cols: readonly string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % p.w - p.ox, Math.floor(i / p.w) - p.oy)) k++; }); return k; };
const GREY = ['#8a8a9c', '#565668', '#363644', '#b4b4c4'];

describe('重炮手 drawn (BACKLOG 207)', () => {
  it('an ink line all round, at most 24 colours, cold and hot; 诺瓦\'s white hair, red scarf and mark, in every pose', () => {
    for (const v of [0, 60, 99]) for (const [at, o] of poses()) {
      M.heat.setHeat(v); const p = paint(o), ink = pixel(M.fig.INK_LINE), cols = new Set(p.data); cols.delete(0);
      expect(cols.size, at).toBeGreaterThan(8); expect(cols.size, at).toBeLessThanOrEqual(24);
      let bare = 0; p.data.forEach((c, i) => { if (c && c !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; }); expect(bare, at).toBe(0);
      expect(n(p, [...M.body.HAIR, M.body.TIP]), at).toBeGreaterThan(8); expect(n(p, M.body.SCARF), at).toBeGreaterThan(12); expect(n(p, [M.body.MARK, M.body.TIP]), at).toBeGreaterThan(3);
    }
  });
  it('standing: a barrel over the head behind it, thin ones below, iron wide at the shoulder; no brown coat; the barrel comes off the back to fire and to guard, and sticks out of the ball', () => {
    const over = (p: Pix): number => n(p, GREY, (x, y) => x < -8 && y < -39), p = paint(); expect(over(p)).toBeGreaterThan(10);
    expect(n(p, GREY, (x, y) => x < -9 && y > -26 && y < -8)).toBeGreaterThan(20); expect(n(p, GREY, (_x, y) => y > -32 && y < -20)).toBeGreaterThan(60);
    expect(over(paint(skill('bigShot', 0.2)))).toBe(0); expect(over(paint({ state: 'guard' }))).toBe(0); expect(over(paint({ state: 'charge', st: 0.5 }))).toBe(0);
    const thin = (p: Pix): number => n(p, GREY, (x, y) => x < -14 && y > -24 && y < -6); expect(thin(paint())).toBeGreaterThan(15); expect(thin(paint(skill('gatling', 0.3)))).toBeLessThan(thin(paint()) / 2); // the six thin ones are 加特林 (BACKLOG 214)
    expect(n(paint({ state: 'move', mkey: 'roll', mt: 0, vx: 200, move: { dur: 0.4 } as Hero['move'] }), GREY, (x) => x < -12)).toBeGreaterThan(20);
  });
  it('the vents take the bar\'s colour: dark cold, orange hot, black while locked', () => {
    const lit = (v: number): number => { M.heat.setHeat(v); const c = M.look.ventCol(); return n(paint(), [c], (x, y) => y > -31 && y < -18 && x > -9 && x < 9); };
    const cols = [0, 30, 60, 100].map((v) => { M.heat.setHeat(v); return M.look.ventCol(); }); expect(new Set(cols).size).toBe(4); expect(cols[2]).toBe('#ff8a2a');
    M.heat.setHeat(99); M.heat.heatFire({ x: 0, y: 0, z: 0, face: 1 } as Hero, 'bigShot'); expect(M.heat.heatNow()!.lock).toBeGreaterThan(0); expect(M.look.ventCol()).toBe('#1b1b22'); expect(n(paint(), ['#1b1b22'], (x, y) => y > -31 && y < -18 && x > -9 && x < 9)).toBeGreaterThanOrEqual(6);
    expect(lit(60)).toBeGreaterThanOrEqual(6); expect(lit(95)).toBeGreaterThanOrEqual(6);
  });
});
