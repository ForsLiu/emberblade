// BACKLOG 332 (docs/ART.md 火花落地（332：翼形）, 动作卡：龙骑士，翼形): both wings behind him, her head over his shoulder, the scarf and the mark still his; each move told apart by its outline; nothing of hers under the floor.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/shieldCards'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), faces: await import('../../src/render/faces'), sh: await import('../../src/logic/shapes'), pet: await import('../../src/render/pet'), pl: await import('../../src/logic/pet'), dc: await import('../../src/render/dragonCards'), art: await import('../../src/render/petArt'), br: await import('../../src/logic/branch'), hc: await import('../../src/logic/heroClass'), bu: await import('../../src/logic/burrow'), wk: await import('../../src/render/wingKit'), wr: await import('../../src/render/wings'), wl: await import('../../src/logic/wings') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = null; M.st.game.atime += 5; M.st.W.hero = null; });

let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };
const SCALES = ['#e06a50', '#c8322a', '#7c1a24'];

const his = (id: 'free' | 'wing', o: Partial<Hero> = {}): Hero => { M.st.save.branch = 'dragon'; const h = hero({ cds: {}, ...o } as Partial<Hero>); M.st.W.hero = h; M.sh.resetShapes(); M.sh.setShape(id); return h; };
const SKIN = ['#ffd36b', '#ff7a3a'], AIR = ['air', 'air2', 'air3'] as const;
const at = (k: string, t: number, z = 40): Hero => { const h = his('wing'), W = M.st.W.D.moves.knight.wing, cut = AIR.includes(k as 'air'); return Object.assign(h, { z: k === 'atk3' && t < 0.14 ? 0 : z, state: 'move', mkey: cut ? 'air' : k, mt: t, move: cut ? W[k as 'air'] : k === 'atk3' ? W.atk3 : M.br.skillSpec(k) }); };
const outline = (p: Pix): Set<number> => { const s = new Set<number>(); p.data.forEach((v, i) => { if (v) s.add(i); }); return s; };

describe('火花 his wings (BACKLOG 332)', () => {
  it('every pose has the same nine points each side; every beat is in the order of its clock, and every blow of the cards on the data\'s', () => {
    for (const [k, w] of Object.entries(M.wk.WING)) expect([w.near.length, w.far.length], k).toEqual([9, 9]); for (const [k, b] of Object.entries(M.wk.WING_BEATS)) expect(b.map((q) => q[0]), k).toEqual([...b.map((q) => q[0])].sort((a, c) => a - c));
    const W = M.st.W.D.moves.knight.wing; for (const k of ['atk3', ...AIR] as const) expect(M.dc.WING_CARDS[k].keys.filter((q) => q.hit).map((q) => q.t), k).toEqual(W[k].hits!.map((q) => q.t)); expect(M.dc.WING_CARDS.dragonBreath.keys.filter((q) => q.hit).map((q) => q.t)).toEqual([M.st.W.D.skills.dragonBreath.forms!.wing!.swoop!.to]);
  });
  it('standing: wings either side of him, the scarf and the mark seen, no spear on his back; at most 24 colours; nothing under the floor', () => {
    const p = paint(his('wing')), free = paint(his('free')); expect(n(p, SKIN)).toBeGreaterThan(n(free, SKIN) + 40); expect(n(p, SCALES)).toBeGreaterThan(150); expect(n(p, M.body.SCARF)).toBeGreaterThan(8); expect(n(p, [M.body.MARK, M.body.TIP])).toBeGreaterThan(3); expect(new Set(p.data).size - 1).toBeLessThanOrEqual(24);
    const c = SKIN.map(pixel); p.data.forEach((v, i) => { if (v && c.includes(v)) expect(Math.floor(i / p.w) - p.oy).toBeLessThanOrEqual(1); });
  });
  it('the six told apart in one colour; the scarf and the mark never gone', () => {
    const all = ([['atk3', 0.14], ['air', 0.1], ['air2', 0.11], ['air3', 0.16], ['dragonBreath', 0.25], ['dragonRush', 0.15]] as const).map(([k, t]) => { const p = paint(at(k, t)); expect(n(p, SCALES), k).toBeGreaterThan(100); expect(n(p, M.body.SCARF), k).toBeGreaterThan(3); return [k, outline(p)] as const; });
    for (const [a, s] of all) for (const [b, q] of all) if (a < b) { const both = [...s].filter((v) => q.has(v)).length; expect(both / (s.size + q.size - both), `${a} ${b}`).toBeLessThan(0.72); }
  });
  it('whatever he is at, and all that is drawn about them: nothing thrown', () => {
    for (const o of [{ state: 'jump', z: 30, vz: 100 }, { state: 'jump', z: 30, vz: -100 }, { state: 'guard', z: 40 }, { state: 'hurt' }, { state: 'air', z: 20 }, { state: 'down' }, { state: 'getup' }, { state: 'run' }] as unknown as Partial<Hero>[]) { const h = his('wing', o); expect(n(paint(h), SCALES), o.state).toBeGreaterThan(60); expect(() => { M.wr.drawWingFire(0); M.wr.drawWingLight(0); }).not.toThrow(); }
    for (const k of ['dragonBreath', 'dragonRush']) { const h = at(k, 0.2); for (const t of [0.05, 0.17, 0.25, 0.34]) { h.mt = t; M.wl.wingStep(h, h.move!, t); M.gfx.frame.n++; expect(() => { M.wr.drawWingFire(0); M.wr.drawWingLight(0); paint(h); }, k).not.toThrow(); } expect(M.wl.wingMarks().length, k).toBeGreaterThan(0); }
  });
});
