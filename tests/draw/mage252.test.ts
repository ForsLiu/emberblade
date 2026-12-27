// BACKLOG 252 (docs/ART.md M9 落地·元素师, SPEC M9 验收“动作和画面”): the 元素师 drawn: his hem in three colours, one glove burnt and one frosted, in every
// state; nobody else has them; nothing he wears is a status outline's colour; 雷击's card is a short chop from straight up; each mark a colour of its own.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ C: await import('../../src/render/staffCards'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), E: await import('../../src/render/elementOutfit'), cr: await import('../../src/logic/crystal') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'mage'; M.st.save.branch = 'element'; M.st.game.atime = 1; M.cr.resetCrystal(); });
let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[], where: (y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(Math.floor(i / p.w) - p.oy)) k++; }); return k; };
const doing = (k: string, mt: number): Hero => hero({ state: 'move', mkey: k, move: M.st.W.D.skills[k] as unknown as MoveSpec, mt });
const all = (): [string, Hero][] => [['idle', hero()], ['walk', hero({ state: 'walk', vx: 92, anim: 0.2 })], ['run', hero({ state: 'run', vx: 172, anim: 0.2 })], ['run left', hero({ state: 'run', vx: -172, face: -1, anim: 0.2 })], ['jump', hero({ state: 'jump', vz: 200, z: 20 })], ['fall', hero({ state: 'jump', vz: -220, z: 20 })], ['guard', hero({ state: 'guard', st: 0.3 })], ['hurt', hero({ state: 'hurt', st: 0.1, stun: 0.2 })], ...['strike', 'fireball', 'icicle'].flatMap((k): [string, Hero][] => [0.05, 0.12, 0.25].map((t) => [`${k} ${t}`, doing(k, t)]))];

describe('元素师', () => {
  it('the hem in three pieces low on the robe, whatever he does; the 魔法师 of no branch has none', () => {
    for (const [what, h] of all()) { const p = paint(h); for (const c of M.E.HEM) expect(n(p, [c], (y) => y > -18), `${what} ${c}`).toBeGreaterThanOrEqual(4); }
    M.st.save.branch = null; for (const [what, h] of all()) expect(n(paint(h), [M.E.HEM[2]]), what).toBe(0);
  });
  it('one glove burnt, one frosted', () => { const p = paint(hero()); expect(n(p, [M.E.GLOVES.near[1]])).toBeGreaterThan(1); expect(n(p, [M.E.GLOVES.far[1]])).toBeGreaterThan(1); });
  it('no colour of 霸体 or 无敌 on him', () => { for (const [what, h] of all()) expect(n(paint(h), [ARMOR_RED, ARMOR_YELLOW, INV_WHITE]), what).toBe(0); });
  it('雷击: up, up and still, then a short chop at the moment of its bolts', () => {
    const K = M.C.STAFF_CARDS.strike.keys; expect(K.length).toBeGreaterThanOrEqual(4); const at = K.findIndex((k) => k.hit); expect(K[at].t).toBe(M.D.DEFAULT_DATA.skills.strike.strike!.t); expect(at).toBe(2); for (const k of K.slice(0, 2)) expect(k.key.u).toBeLessThan(-1.2); expect(K[at].key.u).toBeGreaterThan(0.3); expect(K[at + 1].key.u).toBeGreaterThan(K[at].key.u);
  });
  it('fire, ice and thunder are three colours, none a status outline\'s', () => { const c = Object.values(M.E.MARK_COL); expect(new Set(c).size).toBe(3); for (const x of c) expect([ARMOR_RED, ARMOR_YELLOW, INV_WHITE]).not.toContain(x); });
});
