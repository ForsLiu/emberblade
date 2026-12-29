// BACKLOG 288 (docs/ART.md M10 落地·毒牙, 五瓣小花, 动作卡：毒牙): the 毒牙 drawn apart from the other two; the vials empty with the skill they are for; the flower's petals; how far the poison climbs; 引爆's card.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ O: await import('../../src/render/venomOutfit'), X: await import('../../src/render/venomFx'), P: await import('../../src/render/swordPose'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), num: await import('../../src/render/numLook') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rects: number[][] = []; rect(...r: number[]): void { this.rects.push(r); } }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'venom'; M.st.game.atime += 5; M.st.W.hero = null; });
let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };

describe('毒牙 drawn', () => {
  it('green and violet vials, cloth grey, the red scarf still seen; none of the green or the violet on the other two; at most 24 colours', () => {
    const p = paint(hero()); expect(n(p, [M.O.TOXIN])).toBeGreaterThan(14); expect(n(p, [M.O.VIOLET])).toBeGreaterThan(5); expect(n(p, ['#8b8a80', '#5f6058', '#383b3a'])).toBeGreaterThan(90); expect(n(p, ['#e8551f', '#ff7a3a'])).toBeGreaterThan(12); expect(new Set(p.data.filter((v) => v)).size).toBeLessThanOrEqual(24);
    for (const b of [null, 'raven'] as const) { M.st.save.branch = b; const q = paint(hero()); expect(n(q, [M.O.TOXIN, M.O.VIOLET]), `${b}`).toBe(0); }
  });
  it('a vial empties as its skill goes and fills as it comes back; his own only', () => {
    const h = hero(); M.st.W.hero = h; expect(M.O.vials(true)).toEqual([1, 1, 1, 1, 1]); h.cds.fang = M.st.W.D.skills.fang.cd; expect(M.O.vials(true)[0]).toBe(0); expect(M.O.vials(false)[0]).toBe(1); const empty = n(paint(h), [M.O.TOXIN]); h.cds.fang /= 2; expect(M.O.vials(true)[0]).toBeCloseTo(0.5); h.cds.fang = 0; expect(n(paint(h), [M.O.TOXIN])).toBeGreaterThan(empty);
  });
  it('引爆: the hand up and struck at the data\'s moment, the head turned away; docs/ART.md has the four frames at rest', async () => {
    const K = M.st.W.D.skills.detonate; K.snap!.t = 0.1; const L = M.P.lineOf(hero({ state: 'move', mkey: 'detonate', move: K as unknown as MoveSpec }))!, at = L.keys.find((o) => o.hit >= 0)!; expect(at.t).toBeCloseTo(0.1); expect(at.key.back).toBe(true); expect(at.key.bare).toBe(true); expect(at.key.grip![1]).toBeLessThan(-30); expect(L.keys.at(-1)!.key.back).toBeFalsy(); expect(L.keys.length).toBeGreaterThanOrEqual(3);
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'), l = [...fs.readFileSync('src/render/venomOutfit.ts', 'utf8').matchAll(/'(握[^']+)'/g)].map((m) => m[1]); expect(l).toHaveLength(4); for (const c of l) expect(doc, c).toContain(c);
  });
  it('the poison climbs with the layers, never over the head; the colour of each sort is docs/ART.md\'s', () => {
    const c = [0, 1, 5, 12, 30, 300].map(M.X.climb); expect(c[0]).toBe(0); for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThan(c[i - 1]); expect(c.at(-1)).toBeLessThan(0.9); expect(M.num.AIL_COL.numb).toBe('#c08ae0'); expect(M.num.AIL_COL.poison).toBe(M.O.TOXIN);
  });
});
