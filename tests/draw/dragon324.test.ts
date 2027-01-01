// BACKLOG 324 (docs/ART.md 龙骑士落地, 火花落地, 动作卡：龙骑士): red bronze, a horned helmet and a spear behind him; 火花 as his shield; her own picture; his cards.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/shieldCards'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), faces: await import('../../src/render/faces'), sh: await import('../../src/logic/shapes'), pet: await import('../../src/render/pet'), pl: await import('../../src/logic/pet'), dc: await import('../../src/render/dragonCards'), art: await import('../../src/render/petArt'), br: await import('../../src/logic/branch') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = null; M.st.game.atime += 5; M.st.W.hero = null; });

let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };
const BRONZE = ['#d39a74', '#a4563c', '#4a3020'], SCALES = ['#e06a50', '#c8322a', '#7c1a24'];

/** A 龙骑士 with 火花 as `id`. */
const his = (id: 'free' | 'ward', o: Partial<Hero> = {}): Hero => { M.st.save.branch = 'dragon'; const h = hero({ cds: {}, ...o } as Partial<Hero>); M.st.W.hero = h; M.sh.resetShapes(); M.sh.setShape(id); return h; };
const doing = (id: 'free' | 'ward', k: string, t: number): Hero => { const h = his(id); return Object.assign(h, { state: 'move', mkey: k, mt: t, move: M.br.skillSpec(k) }); };

describe('a 龙骑士 as he looks (BACKLOG 324)', () => {
  it('red bronze in place of silver, the spear over his head, the scarf and the mark still his; with her for a shield, her red before him; at most 24 colours, nothing of a status outline', () => {
    const plain = paint(hero()), free = paint(his('free')), ward = paint(his('ward')); expect(n(plain, BRONZE.slice(0, 2))).toBeLessThan(10); expect(n(free, BRONZE)).toBeGreaterThan(150); expect(n(free, ['#e6ebf2', '#b4bac8'])).toBeLessThan(n(plain, ['#e6ebf2', '#b4bac8']));
    for (const p of [free, ward]) { expect(n(p, M.body.SCARF)).toBeGreaterThan(8); expect(n(p, [M.body.MARK, M.body.TIP])).toBeGreaterThan(3); expect(new Set(p.data).size - 1).toBeLessThanOrEqual(24); } expect(n(ward, SCALES)).toBeGreaterThan(n(free, SCALES) + 120);
    const top = (p: Pix): number => p.oy - Math.floor(p.data.findIndex((v) => v !== 0) / p.w); expect(top(free)).toBeGreaterThan(top(plain) + 8);
  });
  it('every 龙技 and 换形 in each shape has at least three poses of its own; 喷火 and 扑击 are told apart by how high he stands and where his hand is', () => {
    for (const [id, deck] of [['free', M.dc.FREE_CARDS], ['ward', M.dc.WARD_CARDS]] as const) for (const k of ['shape', 'dragonBreath', 'dragonRush']) { expect(deck[k].keys.length, `${id} ${k}`).toBeGreaterThanOrEqual(3); const a = new Set([0.06, 0.12, 0.3].map((t) => paint(doing(id, k, Math.min(t, M.br.skillSpec(k)!.dur - 0.01))).data.reduce((q, v, i) => (v ? (q * 31 + i) >>> 0 : q), 7))); expect(a.size, `${id} ${k}`).toBe(3); }
    const at = (k: string) => M.hp.heroPose(doing('free', k, 0.16)), b = at('dragonBreath'), r = at('dragonRush'); expect(r.crouch - b.crouch).toBeGreaterThan(6); expect(r.far![0]).toBeGreaterThan(15); expect(b.far![0]).toBeLessThan(10);
  });
  it('she herself: both horns, one of them short; lit throat; five outlines and an egg of 13 by 13', () => {
    for (const a of [M.art.SHUT, M.art.OPEN]) { expect(a.join('').match(/h/g)!.length).toBeGreaterThan(4); expect(a.slice(0, 1)[0].slice(0, 5)).not.toContain('h'); expect(a.join('')).toContain('E'); } for (const g of [...Object.values(M.art.GLYPHS), M.art.EGG]) { expect(g.length).toBe(13); expect(g.every((r) => r.length === 13)).toBe(true); } expect(new Set(Object.values(M.art.GLYPHS).map((g) => g.join(''))).size).toBe(5);
    M.pl.petBack(his('free')); expect(() => { M.gfx.frame.n++; M.pet.drawPet(0, false); M.pet.drawPet(0, true); his('ward', { state: 'charge' }); M.pet.drawSpout(0); }).not.toThrow();
  });
});
