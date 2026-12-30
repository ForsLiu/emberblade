// BACKLOG 306b (docs/ART.md M9 落地 M10 改, 时之残影 M10 改): the looks of the earlier classes told apart. In one colour, at their own size, a 魔法师 of no branch, an 元素师 and a 召唤师 are three outlines, and
// 时之残影 and an 奇术师 two; the body goes with 冰锥; 连锁's "×{次数}" is part of the number it belongs to; 星灵's stars stand apart; the planet's icon has its ring behind and before it.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), C: await import('../../src/logic/combat'), fx: await import('../../src/logic/fx'), N: await import('../../src/logic/numMerge'), ch: await import('../../src/render/chainNum'), hs: await import('../../src/render/heroSprite'), m5: await import('../../src/render/mobs5'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), cr: await import('../../src/logic/crystal'), sc: await import('../../src/render/staffCards'), stag: await import('../../src/render/stag'), es: await import('../../src/render/epicStaffs') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'mage'; M.st.save.branch = null; M.st.game.atime += 5; M.cr.resetCrystal(); Object.assign(M.st.W, { ents: [], nums: [], projs: [] }); });
let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
/** Where a picture is painted, from the feet. */
const cells = (p: Pix): Set<string> => { const s = new Set<string>(); p.data.forEach((v, i) => { if (v) s.add(`${(i % p.w) - p.ox},${Math.floor(i / p.w) - p.oy}`); }); return s; };
const look = (b: 'element' | 'summon' | 'chrono' | null, o: Partial<Hero> = {}): Set<string> => { M.st.save.branch = b; const h = hero(o); M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return cells(M.fig.pictureOf(h)!); };
/** What is in one of the two and not in the other, of all that is in either. */
const apart = (a: Set<string>, b: Set<string>): number => { const all = new Set([...a, ...b]); let n = 0; for (const c of all) if (a.has(c) !== b.has(c)) n++; return n / all.size; };

describe('told apart by the outline alone', () => {
  it('no branch, 元素师, 召唤师: each two differ in 12% of their pixels or more, standing, walking and running', () => {
    for (const [what, o] of [['idle', {}], ['walk', { state: 'walk', vx: 92, anim: 0.2 }], ['run', { state: 'run', vx: 172, anim: 0.2 }]] as [string, Partial<Hero>][]) {
      const l = ([null, 'element', 'summon'] as const).map((b) => look(b, o)), d = [apart(l[0], l[1]), apart(l[0], l[2]), apart(l[1], l[2])]; console.log(`[306b] ${what}: ${d.map((v) => v.toFixed(3)).join(' ')}`); for (const v of d) expect(v, what).toBeGreaterThanOrEqual(0.12);
    }
  });
  it('时之残影 and an 奇术师 as well', () => { const e = M.C.makeMon('echo', 0, 0); Object.assign(e, { state: 'idle', st: 0, face: 1 }); M.gfx.frame.n++; M.m5.drawEcho(e, 0, 0); const d = apart(cells(M.fig.pictureOf(e)!), look('chrono')); console.log(`[306b] echo: ${d.toFixed(3)}`); expect(d).toBeGreaterThanOrEqual(0.12); });
});

it('冰锥: the body winds up the other way, then goes with the throw', () => {
  const K = M.sc.STAFF_CARDS.icicle.keys, lean = K.map((k) => k.key.lean), hit = K.findIndex((k) => k.hit); expect(K[hit].t).toBeCloseTo(0.12); expect(Math.min(...lean.slice(0, hit))).toBeLessThanOrEqual(-6); expect(Math.max(...lean.slice(hit)) - Math.min(...lean.slice(0, hit))).toBeGreaterThanOrEqual(16);
});

describe('连锁\'s count', () => {
  const foe = (x: number) => { const m = M.C.makeMon('skeleton', x, 230); M.st.W.ents.push(m); return m; };
  const react = (m: ReturnType<typeof foe>, v: number): void => M.N.mergedFrom(M.N.REACT_NUM, () => M.fx.addNum(m, v, 'dmg')), count = (m: ReturnType<typeof foe>, n: number): void => M.fx.addNum({ x: m.x + 14, y: m.y, z: 14, h: m.h }, '×' + n, 'chain');
  it('stands on the right of the number of the same moment on the same enemy, the last of several', () => {
    const a = foe(200), b = foe(280); react(a, 9); count(a, 2); react(b, 9); count(b, 3); M.ch.tieChains(M.st.W.nums); const [na, ca, nb, cb] = M.st.W.nums; expect([ca, cb].map(M.ch.isTied)).toEqual([true, true]); expect([na, nb].map(M.ch.chainTail)).toEqual(['×2', '×3']); expect(M.ch.isTied(na)).toBe(false);
    M.st.game.atime += 0.05; for (const n of M.st.W.nums) n.t += 0.05; react(a, 9); count(a, 4); M.ch.tieChains(M.st.W.nums); expect(M.ch.chainTail(na)).toBe('×4');
  });
  it('in a crowd each goes to its own: five 20 px apart, all struck at the one moment, however the numbers are strewn; one with none of its own to no neighbour', () => {
    for (let k = 0; k < 40; k++) {
      M.st.game.atime += 1; Object.assign(M.st.W, { ents: [], nums: [] }); const l = [0, 1, 2, 3, 4].map((i) => foe(200 + i * 20)); for (const m of l) if (m !== l[2]) react(m, 9); l.forEach((m, i) => count(m, i + 2)); M.ch.tieChains(M.st.W.nums);
      l.forEach((m, i) => { const own = M.st.W.nums.find((n) => n.ref === m); if (own) expect(M.ch.chainTail(own), `${k}: ${i}`).toBe(`×${i + 2}`); else expect(M.ch.isTied(M.st.W.nums.find((n) => n.v === `×${i + 2}`)!)).toBe(false); });
    }
  });
  it('with no number there, or an older one only, it is drawn as it was', () => { const a = foe(200); count(a, 2); react(foe(330), 9); M.ch.tieChains(M.st.W.nums); expect(M.st.W.nums.some(M.ch.isTied)).toBe(false); M.st.W.nums.length = 0; react(a, 9); M.st.game.atime += 1; count(a, 2); M.ch.tieChains(M.st.W.nums); expect(M.st.W.nums.some(M.ch.isTied)).toBe(false); });
});

it('星灵: no two of the stars on its antlers touch', () => { const l = M.stag.TIPS; expect(l.length).toBeGreaterThanOrEqual(4); l.forEach(([x, y], i) => l.slice(i + 1).forEach(([u, v]) => expect(Math.hypot(x - u, y - v), `${x},${y} ${u},${v}`).toBeGreaterThanOrEqual(15))); });
it('行星\'s icon: the ring aslant, passing before the stone and gone behind it', () => {
  const r = M.es.STAFF_LOOK.orbit.head, at = (cs: string): [number, number][] => r.flatMap((l, y) => [...l].flatMap((c, x): [number, number][] => (cs.includes(c) ? [[x, y]] : []))); for (const l of r) expect(l).toHaveLength(12);
  const front = at('c'), back = at('e'), stone = at('abd'); expect(front.length).toBeGreaterThan(8); expect(back.length).toBeGreaterThan(1); const right = front.filter(([x]) => x > 10), left = front.filter(([x]) => x < 2); expect(Math.max(...right.map((p) => p[1]))).toBeLessThan(Math.min(...left.map((p) => p[1])));
  expect(front.some(([x, y]) => stone.some(([u, v]) => v === y && u < x) && stone.some(([u, v]) => u === x && v < y))).toBe(true); for (const [x, y] of back) expect(stone.some(([u, v]) => v === y && Math.abs(u - x) < 4)).toBe(true);
});
