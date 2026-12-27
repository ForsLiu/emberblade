// BACKLOG 253 (docs/ART.md M9 落地·召唤师, SPEC M9 验收“动作和画面”): the 召唤师 drawn: an emerald hem at his knee, the legs seen under it, a tuning fork round the
// crystal, in every state; nobody else has them; nothing he wears is a status outline's colour; 替身's card; he stands and runs lower than the others.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ C: await import('../../src/render/staffCards'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), O: await import('../../src/render/summonOutfit'), cr: await import('../../src/logic/crystal') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'mage'; M.st.save.branch = 'summon'; M.st.game.atime = 1; M.cr.resetCrystal(); });
let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
/** Pixels of `cols`, by their height over the floor (minus: up). */
const rows = (p: Pix, cols: readonly string[]): number[] => { const c = cols.map(pixel), out: number[] = []; p.data.forEach((v, i) => { if (v && c.includes(v)) out.push(Math.floor(i / p.w) - p.oy); }); return out; };
const doing = (k: string, mt: number): Hero => hero({ state: 'move', mkey: k, move: M.st.W.D.skills[k] as unknown as MoveSpec, mt });
const all = (): [string, Hero][] => [['idle', hero()], ['walk', hero({ state: 'walk', vx: 92, anim: 0.2 })], ['run', hero({ state: 'run', vx: 172, anim: 0.2 })], ['run left', hero({ state: 'run', vx: -172, face: -1, anim: 0.2 })], ['jump', hero({ state: 'jump', vz: 200, z: 20 })], ['fall', hero({ state: 'jump', vz: -220, z: 20 })], ['guard', hero({ state: 'guard', st: 0.3 })], ['hurt', hero({ state: 'hurt', st: 0.1, stun: 0.2 })], ...['salamander', 'trade'].flatMap((k): [string, Hero][] => [0.02, 0.12, 0.2].map((t) => [`${k} ${t}`, doing(k, t)]))];

describe('召唤师', () => {
  it('an emerald hem and the tuning fork, whatever he does; the 魔法师 of no branch and the 元素师 have neither', () => {
    for (const [what, h] of all()) expect(rows(paint(h), M.O.LEAVES).length, what).toBeGreaterThan(20);
    for (const b of [null, 'element'] as const) { M.st.save.branch = b; for (const [what, h] of all()) expect(rows(paint(h), M.O.LEAVES).length, `${b} ${what}`).toBe(0); }
  });
  it('the robe ends at his knee', () => { const low = Math.max(...rows(paint(hero()), M.O.LEAF_HEM)); expect(low).toBeLessThanOrEqual(-6); expect(low).toBeGreaterThanOrEqual(-14); });
  it('no colour of 霸体 or 无敌 on him', () => { for (const [what, h] of all()) expect(rows(paint(h), [ARMOR_RED, ARMOR_YELLOW, INV_WHITE]).length, what).toBe(0); });
  it('he stands and runs lower than one of no branch', () => { const { STAFF_STILL: A, SUMMON_STILL: B } = M.C; B.idle.forEach((k, i) => expect(k.crouch).toBeGreaterThan(A.idle[i].crouch)); expect(B.run.crouch).toBeGreaterThan(A.run.crouch); expect(B.run.lean).toBeGreaterThan(A.run.lean); });
  it('替身: gathered in, flung flat along the line at the moment of the change, dug in', () => { const K = M.C.STAFF_CARDS.trade.keys, i = K.findIndex((k) => k.hit); expect(K.length).toBeGreaterThanOrEqual(4); expect(K[i].t).toBe(M.D.DEFAULT_DATA.skills.trade.trade!.t); expect(K[i - 1].key.lean).toBeLessThan(0); expect(K[i].key.lean).toBeGreaterThan(9); expect(K[i + 1].key.lean).toBeLessThan(0); });
});
