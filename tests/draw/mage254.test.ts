// BACKLOG 254 (docs/ART.md M9 落地·奇术师, 旧我, 时停, SPEC M9 验收“动作和画面”): the 奇术师 drawn: a violet robe with the marks of a clock round its hem, the hourglass by his shoulder, in every
// state, nobody else's; no status outline's colour on him; a 旧我 keeps the red of the scarf and has no 奇术紫 on him, whoever is held is nothing else; 时停's card.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ C: await import('../../src/render/staffCards'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), O: await import('../../src/render/chronoOutfit'), P: await import('../../src/render/pastFx'), cr: await import('../../src/logic/crystal') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'mage'; M.st.save.branch = 'chrono'; M.st.game.atime = 1; M.cr.resetCrystal(); });
let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v) => { if (v && c.includes(v)) k++; }); return k; };
const doing = (k: string, mt: number): Hero => hero({ state: 'move', mkey: k, move: M.st.W.D.skills[k] as unknown as MoveSpec, mt });
const all = (): [string, Hero][] => [['idle', hero()], ['walk', hero({ state: 'walk', vx: 92, anim: 0.2 })], ['run', hero({ state: 'run', vx: 172, anim: 0.2 })], ['run left', hero({ state: 'run', vx: -172, face: -1, anim: 0.2 })], ['jump', hero({ state: 'jump', vz: 200, z: 20 })], ['fall', hero({ state: 'jump', vz: -220, z: 20 })], ['guard', hero({ state: 'guard', st: 0.3 })], ['hurt', hero({ state: 'hurt', st: 0.1, stun: 0.2 })], ...['gravity', 'slit', 'halt'].flatMap((k): [string, Hero][] => [0.02, 0.12, 0.25].map((t) => [`${k} ${t}`, doing(k, t)]))];
const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

describe('奇术师', () => {
  it('a violet robe, the marks of a clock on it and the hourglass, whatever he does; the others have none of it, and their own cloth again after him', () => {
    for (const [what, h] of all()) { const p = paint(h); expect(n(p, M.O.CLOAK), what).toBeGreaterThan(80); expect(n(p, [M.O.TICK_COL]), what).toBeGreaterThan(8); }
    for (const b of [null, 'element', 'summon'] as const) { M.st.save.branch = b; for (const [what, h] of all()) expect(n(paint(h), M.O.CLOAK), `${b} ${what}`).toBe(0); }
  });
  it('no colour of 霸体 or 无敌 on him', () => { for (const [what, h] of all()) expect(n(paint(h), [ARMOR_RED, ARMOR_YELLOW, INV_WHITE]), what).toBe(0); });
  it('upright: he leans less than one of no branch as he runs, his hourglass hand still between two ticks', () => { const { STAFF_STILL: A, CHRONO_STILL: B } = M.C; expect(B.run.lean).toBeLessThan(A.run.lean); expect(B.idle[0]).toEqual(B.idle[1]); expect(B.idle.every((k) => k.lean === 0)).toBe(true); });
  it('时停: a finger at the lips, the snap at the moment of the data, the hand left up, and there still while a book is open', () => { const K = M.C.STAFF_CARDS.halt.keys, i = K.findIndex((k) => k.hit); expect(K.length).toBeGreaterThanOrEqual(3); expect(K[i].t).toBe(M.D.DEFAULT_DATA.skills.halt.halt!.t); expect(K.at(-1)!.key.far![1]).toBeLessThan(-28); expect(M.C.BOOK_STILL.idle[0].far).toEqual(K.at(-1)!.key.far); });
  it('a 旧我 is ivory with the scarf still red, never violet; whoever is held is violet all over', () => {
    for (const c of ['#8f6ad8', '#5b3f9e', '#2f2358', '#4a78c8', '#f4eee2', '#94693f']) { const [r, q, b] = rgb(M.P.FADED(c)); expect(r, c).toBeGreaterThanOrEqual(q - 6); expect(b - r, c).toBeLessThan(12); }
    const [r, q] = rgb(M.P.FADED('#c8403a')); expect(r - q).toBeGreaterThan(40); for (const c of ['#ff8a2a', '#3fcf6e', '#5fd0e0', '#101020', '#fff6d8']) { const [u, v, w] = rgb(M.P.STILLED(c)); expect(w, c).toBeGreaterThan(u); expect(u, c).toBeGreaterThan(v); }
  });
});
