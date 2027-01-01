// BACKLOG 325 (docs/ART.md 火花落地（325：剑形）, 动作卡：龙骑士，剑形): 火花 a drill in his hand, longer than his sword, his own shield still there; the three blows told apart by their height; under the floor only the mound.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/shieldCards'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), faces: await import('../../src/render/faces'), sh: await import('../../src/logic/shapes'), pet: await import('../../src/render/pet'), pl: await import('../../src/logic/pet'), dc: await import('../../src/render/dragonCards'), art: await import('../../src/render/petArt'), br: await import('../../src/logic/branch'), hc: await import('../../src/logic/heroClass'), bu: await import('../../src/logic/burrow'), dd: await import('../../src/render/dragonDrill') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = null; M.st.game.atime += 5; M.st.W.hero = null; });

let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };
const BRONZE = ['#d39a74', '#a4563c', '#4a3020'], SCALES = ['#e06a50', '#c8322a', '#7c1a24'];

/** A 龙骑士 with 火花 as `id`. */
const his = (id: 'free' | 'ward' | 'drill', o: Partial<Hero> = {}): Hero => { M.st.save.branch = 'dragon'; const h = hero({ cds: {}, ...o } as Partial<Hero>); M.st.W.hero = h; M.sh.resetShapes(); M.sh.setShape(id); return h; };

const doDrill = (k: string, t: number): Hero => { const h = his('drill'); return Object.assign(h, { state: 'move', mkey: k, mt: t, move: k.startsWith('atk') ? M.hc.heroMoves()[k as 'atk1'] : M.br.skillSpec(k) }); };
/** The box of what has one of `cols`, from his feet. */
const box = (p: Pix, cols: readonly string[]): { x1: number; y0: number; y1: number } => { const c = cols.map(pixel); let x1 = -99, y0 = 99, y1 = -99; p.data.forEach((v, i) => { if (v && c.includes(v)) { const x = (i % p.w) - p.ox, y = Math.floor(i / p.w) - p.oy; x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }); return { x1, y0, y1 }; };

describe('火花 a drill (BACKLOG 325)', () => {
  it('standing: her red before him, the scarf and the mark still his; at most 24 colours; no stroke of a status outline', () => {
    const free = paint(his('free')), p = paint(his('drill')); expect(n(p, SCALES)).toBeGreaterThan(n(free, SCALES) + 90); expect(n(p, M.body.SCARF)).toBeGreaterThan(8); expect(n(p, [M.body.MARK, M.body.TIP])).toBeGreaterThan(3); expect(new Set(p.data).size - 1).toBeLessThanOrEqual(24); expect(n(p, BRONZE)).toBeGreaterThan(150);
  });
  it('the three blows: low and level; aslant to over his head; level and farthest, his shield on his back; each hop farther than the one before', () => {
    const at = (k: string, t: number) => box(paint(doDrill(k, t)), [SCALES[1]]), a = at('atk1', 0.16), b = at('atk2', 0.17), c = at('atk3', 0.385); expect(a.y0).toBeGreaterThan(-26); expect(b.y0).toBeLessThan(-40); expect(c.y0).toBeGreaterThan(b.y0 + 6); expect(c.y0).toBeLessThan(a.y0 - 4); expect(c.x1).toBeGreaterThan(a.x1); expect(at('atk3', 0.385).x1).toBeGreaterThan(at('atk3', 0.14).x1 + 5);
    for (const k of Object.keys(M.dc.DRILL_CARDS)) expect(M.dc.DRILL_CARDS[k].keys.length, k).toBeGreaterThanOrEqual(3); for (const k of ['atk1', 'atk2', 'atk3'] as const) expect(M.dc.DRILL_CARDS[k].keys.filter((q) => q.hit).map((q) => q.t)).toEqual(M.st.W.D.moves.knight.drill[k].hits!.map((q) => q.t));
  });
  it('钻地: between going down and coming up nothing of him is seen, only the floor heaved up; then the point first', () => {
    const h = doDrill('dragonBreath', 0.1); M.bu.burrowStep(h, h.move!, 0.1); h.mt = 0.26; expect(M.bu.under(h)).not.toBe(null); const p = paint(h); expect(n(p, [...SCALES, ...BRONZE.slice(0, 2), ...M.body.SCARF])).toBe(0); expect(n(p, ['#8a6a4a', '#6b4a2f'])).toBeGreaterThan(100); M.bu.burrowStep(h, h.move!, 0.42); h.mt = 0.46; expect(M.bu.under(h)).toBe(null); expect(box(paint(h), SCALES).y0).toBeLessThan(-60);
  });
  it('the lights round her, the furrow, the hoops: nothing thrown, whatever he is at', () => { for (const [k, t] of [['atk1', 0.1], ['atk3', 0.39], ['dragonBreath', 0.3], ['dragonBreath', 0.5], ['dragonRush', 0.3], ['maul', 0.3]] as const) { const h = doDrill(k, t); if (k === 'dragonBreath') M.bu.burrowStep(h, h.move!, 0.1); expect(() => { M.gfx.frame.n++; M.dd.drillLight(h); M.dd.drawFurrow(0); M.dd.drawHoops(0); paint(h); }, k).not.toThrow(); } });
});
