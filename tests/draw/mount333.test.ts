// BACKLOG 333 (docs/ART.md 火花落地（333：骑乘）, 动作卡：龙骑士，骑乘（333）): all of her under him in one picture, the scarf and the mark still his; each blow told apart by its outline; nothing of hers under the floor; seen through before a boss.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), hp: await import('../../src/render/heroPose'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), sh: await import('../../src/logic/shapes'), br: await import('../../src/logic/branch'), mk: await import('../../src/render/mountKit'), mc: await import('../../src/render/mountCards'), mr: await import('../../src/render/mount'), ml: await import('../../src/render/mountLight') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = 'dragon'; M.st.game.atime += 5; M.st.W.hero = null; M.st.W.ents = []; });

let cast = 0;
const his = (o: Partial<Hero> = {}): Hero => { const h = { kind: 'hero', state: 'idle', x: 200, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 20, h: 44, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, cds: {}, ...o } as unknown as Hero; M.st.W.hero = h; M.sh.resetShapes(); M.sh.setShape('mount'); return h; };
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 200, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };
const SCALES = ['#e06a50', '#c8322a', '#7c1a24'], BLOWS = [['atk1', 0.16], ['atk2', 0.16], ['atk3', 0.3], ['dragonBreath', 0.4], ['dragonRush', 0.131]] as const;
const at = (k: string, t: number): Hero => { const W = M.st.W.D.moves.knight.mount as unknown as Record<string, Hero['move']>; return his({ state: 'move', mkey: k as Hero['mkey'], mt: t, move: W[k] ?? M.br.skillSpec(k)! }); };
const outline = (p: Pix): Set<number> => { const s = new Set<number>(); p.data.forEach((v, i) => { if (v) s.add(i); }); return s; };

describe('火花 his mount (BACKLOG 333)', () => {
  it('twenty-one poses (two of 龙威, BACKLOG 334), every foot on the floor or over it; the beats in order; the blows of the cards on the data\'s', () => {
    const all = Object.entries(M.mk.BEASTS); expect(all).toHaveLength(21); for (const [k, b] of all) { expect(b.feet.every(([, y]) => y <= 0) && b.tail.every(([, y]) => y <= 0), k).toBe(true); expect(b.seat, k).toBeGreaterThan(8); } for (const [k, b] of Object.entries(M.mk.RIDE_BEATS)) { const t = b.map((q) => q[0]); expect(t, k).toEqual([...t].sort((x, y) => x - y)); for (const q of b) expect(M.mk.BEASTS[q[1]], q[1]).toBeTruthy(); }
    const W = M.st.W.D.moves.knight.mount; for (const k of ['atk1', 'atk2', 'atk3', 'dash', 'air'] as const) expect(M.mc.MOUNT_CARDS[k].keys.filter((q) => q.hit).map((q) => q.t), k).toEqual(W[k].hits!.map((q) => q.t)); expect(M.mc.MOUNT_CARDS.dragonBreath.keys.filter((q) => q.hit).map((q) => q.t)).toEqual([M.st.W.D.skills.dragonBreath.forms!.mount!.hits![0].t]);
  });
  it('standing: as large as a horse under him, the scarf and the mark seen; 24 colours at the most; nothing under the floor', () => {
    const h = his(), p = paint(h), seat = M.mr.rideSeat(h), xs: number[] = [], ys: number[] = [], c = SCALES.map(pixel); p.data.forEach((v, i) => { if (v && c.includes(v)) { xs.push(i % p.w - p.ox); ys.push(Math.floor(i / p.w) - p.oy - seat); } });
    expect(seat).toBeGreaterThan(14); expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(75); expect(Math.max(...ys)).toBeLessThanOrEqual(1); expect(n(p, SCALES)).toBeGreaterThan(900); expect(n(p, M.body.SCARF)).toBeGreaterThan(8); expect(n(p, [M.body.MARK, M.body.TIP])).toBeGreaterThan(3); expect(new Set(p.data).size - 1).toBeLessThanOrEqual(25);
  });
  it('the five told apart in one colour; the scarf and the mark never gone; none of it cut off at the edge of its picture', () => {
    const all = BLOWS.map(([k, t]) => { const p = paint(at(k, t)); expect(n(p, SCALES), k).toBeGreaterThan(700); expect(n(p, M.body.SCARF), k).toBeGreaterThan(3); expect(n(p, [M.body.MARK, M.body.TIP]), k).toBeGreaterThan(2); p.data.forEach((v, i) => { if (v) { const x = i % p.w, y = Math.floor(i / p.w); expect(x > 0 && x < p.w - 1 && y > 0 && y < p.h - 1, k).toBe(true); } }); return [k, outline(p)] as const; });
    for (const [a, s] of all) for (const [b, q] of all) if (a < b) { const both = [...s].filter((v) => q.has(v)).length; expect(both / (s.size + q.size - both), `${a} ${b}`).toBeLessThan(0.75); }
  });
  it('whatever he is at, and all that is drawn about them: nothing thrown', () => {
    for (const o of [{ state: 'jump', z: 30, vz: 200 }, { state: 'jump', z: 30, vz: -200 }, { state: 'walk', vx: 90 }, { state: 'run', vx: 200 }] as unknown as Partial<Hero>[]) { const h = his(o); expect(n(paint(h), SCALES), String(o.state)).toBeGreaterThan(700); }
    for (const [k] of BLOWS) for (const t of [0.05, 0.15, 0.24, 0.3, 0.45, 0.6]) { const h = at(k, t); expect(() => { paint(h); M.mr.drawLeft(0); M.ml.drawMountFloor(0); M.ml.drawMountLight(0); }, `${k} ${t}`).not.toThrow(); }
    const h = his(); paint(h); M.sh.setFree(h); expect(M.mr.rideOn(h)).toBe(false); expect(() => { M.mr.drawLeft(0); paint(h); }).not.toThrow(); M.st.game.atime += 1; expect(M.mr.rideSeat(h)).toBe(0);
  });
  it('she stops, she comes down: no sword in his hand, no shield on his arm, not for a moment', () => {
    for (const was of ['run', 'air'] as const) { const h = was === 'run' ? his({ state: 'run', vx: 200 }) : at('air', 0.19); M.hp.heroPose(h); Object.assign(h, { state: 'idle', move: null, mkey: null, vx: 0 }); for (let i = 0; i < 20; i++) { M.st.game.atime += 1 / 60; const p = M.hp.heroPose(h); expect([p.cut?.bare, p.shield?.back], `${was} ${i}`).toEqual([true, true]); } }
  });
  it('a boss behind her: half seen through, in a moment and back; one before her, or nobody: solid', () => {
    const h = his(), boss = (y: number): Mon => ({ kind: 'boss', bid: 'buck', x: 210, y, z: 0, w: 40, h: 80 }) as unknown as Mon; expect(M.mr.rideSolid(h)).toBe(1); M.st.W.ents = [boss(-6)]; M.st.game.atime += 1; M.mr.rideSolid(h); M.st.game.atime += 0.3; expect(M.mr.rideSolid(h)).toBeCloseTo(0.5, 5); M.st.W.ents = [boss(20)]; M.st.game.atime += 1; expect(M.mr.rideSolid(h)).toBe(1);
  });
});
