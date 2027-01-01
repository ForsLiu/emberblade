// BACKLOG 323 (docs/ART.md 夜罚者, 动作卡：夜罚者): what makes him the hero still, and what makes him another: pixels of each colour, how tall and wide; his cards.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/shieldCards'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), faces: await import('../../src/render/faces'), sins: await import('../../src/logic/sins'), night: await import('../../src/logic/night'), N: await import('../../src/render/nightCards') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = null; M.st.game.atime += 5; M.st.W.hero = null; });

let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };
const COLD = ['#5fd0e0', '#c8f2f6'];

const DARK = ['#46506f', '#262d47', '#161b30'], GOLD = ['#d8ab4a'];
/** Himself turned into the 夜罚者, as a skill's burst does it. */
const turned = (h: Hero): Hero => { M.st.W.hero = h; M.sins.setBox(100); Object.assign(h, { cds: {}, mkey: 'avatar', move: M.D.DEFAULT_DATA.skills.avatar, state: 'move', waved: false }); M.night.burstStep(h, h.move!, 0.3); Object.assign(h, { mkey: null, move: null, state: 'idle' }); M.st.game.atime += 5; return h; };
const top = (p: Pix): number => { let a = 0; p.data.forEach((v, i) => { if (v) a = Math.min(a, Math.floor(i / p.w) - p.oy); }); return -a; }, span = (p: Pix): number => { let a = 0, b = 0; p.data.forEach((v, i) => { if (v) { a = Math.min(a, i % p.w - p.ox); b = Math.max(b, i % p.w - p.ox); } }); return b - a; };

describe('the 夜罚者 as he looks (BACKLOG 323)', () => {
  it('nearly black from head to foot, a thin gold on his wings, taller and wider; the red scarf, the light on his chest, a lock of his hair; cold only in two eyes', () => {
    M.st.save.branch = 'judge'; const plain = hero(); M.st.W.hero = plain; M.sins.setBox(0); const a = paint(plain), b = paint(turned(hero())); M.sins.resetSins();
    expect(n(b, DARK)).toBeGreaterThan(700); expect(n(b, GOLD)).toBeGreaterThan(60); expect(n(b, M.body.SCARF)).toBeGreaterThan(8); expect(n(b, [M.body.MARK, M.body.TIP])).toBeGreaterThan(n(a, [M.body.MARK])); expect(n(b, [M.body.HAIR[0], M.body.HAIR[1]])).toBeGreaterThan(4); const eyes = n(b, COLD); expect(eyes).toBeGreaterThan(5); expect(eyes).toBeLessThan(20); expect(n(b, ['#747b90'])).toBe(0);
    expect(top(b) - top(a)).toBeGreaterThan(5); expect(span(b)).toBeGreaterThan(55);
  });
  it('every blow has at least three poses, and no two after one another go the same way; the wings lie otherwise running and striking', () => {
    for (const [k, c] of Object.entries(M.N.NIGHT_CARDS)) expect(c.keys.length, k).toBeGreaterThanOrEqual(3); const way = (k: string): number => { const q = M.N.NIGHT_CARDS[k].keys, i = q.findIndex((o) => o.hit); return q[i + 1].key.u - q[i - 1].key.u; }; expect(Math.sign(way('atk1'))).toBe(-Math.sign(way('atk2'))); expect(M.N.NIGHT_CARDS.atk3.keys[0].key.k).toBe(1); expect(M.N.NIGHT_CARDS.atk1.keys[0].key.k).toBe(null);
    M.st.save.branch = 'judge'; const at = (o: Partial<Hero>): number => { const h = turned(hero()); Object.assign(h, o); const p = paint(h); M.sins.resetSins(); return p.data.reduce((q, v, i) => (v ? (q * 31 + i) >>> 0 : q), 7); }; expect(new Set([at({}), at({ state: 'run', vx: 190 }), at({ state: 'jump', z: 20, vz: -120 })]).size).toBe(3);
  });
});
