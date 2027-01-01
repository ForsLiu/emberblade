// BACKLOG 326 (docs/ART.md 罗兰, 古斯塔夫, 雷纳德、维克多在训练场): the 骑士's three masters and the old dragon drawn, looked at pixel by pixel: each card's three points, how big they are, that they move, and none of the hero's starlight white-gold.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Pix, pixel } from '../../src/render/pix';

const el = (): unknown => { const c: Record<string, unknown> = { width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; c.getContext = () => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'putImageData' ? (im: { data: Uint8ClampedArray }) => { c.im = im; } : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true }); return c; };
let M: { km: typeof import('../../src/render/knightMasters'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody'); data: typeof import('../../src/logic/data') };
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { km: await import('../../src/render/knightMasters'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody'), data: await import('../../src/logic/data') };
  M.st.W.D = M.data.clone(M.data.DEFAULT_DATA);
});
const W = 220, H = 130, OX = 110, OY = 100;
/** The old dragon's middle (x) in the yard, and the fence's foot. */
const AT = 684, FOOT = 186;
function paint(who: string, at = 1): Pix {
  M.st.game.atime = at; M.gfx.frame.n++; const p = new Pix(W, H, OX, OY, new Uint32Array(W * H));
  (p as unknown as { drawImage: unknown }).drawImage = (c: { im?: { data: Uint8ClampedArray } }, sx: number, sy: number, w: number, h: number, dx: number, dy: number) => { if (!c.im) return; const src = new Uint32Array(c.im.data.buffer), full = { [136 * 124]: 136, [72 * 60]: 72 }[src.length] ?? 272; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = src[(sy + y) * full + sx + x]; if (v) lay(p, dx + x, dy + y, v); } };
  M.gfx.drawTo(p as unknown as CanvasRenderingContext2D, () => { if (who === 'dragon') M.km.drawOldDragon(AT); else M.km.KNIGHT_MASTERS[who](0, 0); }); return p;
}
let shift: [number, number] = [0, 0];
const lay = (p: Pix, x: number, y: number, v: number): void => { const X = x + OX + shift[0], Y = y + OY + shift[1]; if (X >= 0 && X < W && Y >= 0 && Y < H) p.data[Y * W + X] = v; };
const n = (p: Pix, cols: string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % W - OX, Math.floor(i / W) - OY)) k++; }); return k; };
const top = (p: Pix): number => OY - Math.floor(p.data.findIndex((v) => v !== 0) / W);
const STARS = (): string[] => ['#fff6d8', '#ffd36b', M.body.MARK, M.body.TIP];

describe('the 骑士\'s masters', () => {
  it('as tall as their cards say; no starlight on any', () => {
    const [r, v, o] = ['reynard', 'victor', 'roland'].map((w) => paint(w)); for (const p of [r, v]) { expect(top(p)).toBeGreaterThanOrEqual(56); expect(top(p)).toBeLessThanOrEqual(67); } expect(top(o)).toBeGreaterThanOrEqual(42); expect(top(o)).toBeLessThanOrEqual(48); for (const p of [r, v, o]) expect(n(p, STARS())).toBe(0);
  });
  it('雷纳德: short blond hair, the tower shield by his feet behind him, its lantern dark', () => {
    const p = paint('reynard'); expect(n(p, ['#e0bc62', '#b88c3c'], (_x, y) => y < -48)).toBeGreaterThan(20); expect(n(p, ['#c9a24a', '#8a6a2a'], (x) => x < -12)).toBeGreaterThan(40); expect(n(p, ['#fff0d0'])).toBe(0);
  });
  it('维克多: a bald scarred head, no sword, three locks on the box behind him, a smaller box standing open before him', () => {
    const p = paint('victor'); expect(n(p, ['#5e2e30'], (_x, y) => y < -48)).toBeGreaterThanOrEqual(4); expect(n(p, ['#c3c8d2', '#8a8e98'])).toBe(0); expect(n(p, ['#c9a24a'], (x) => x < -8)).toBeGreaterThanOrEqual(15); expect(n(p, ['#0e0c14'], (x, y) => x > 12 && y > -14)).toBeGreaterThan(20);
  });
  it('罗兰: white hair singed brown on one side, the charred pad on his shoulder, red bronze, a pail of jerky', () => {
    const p = paint('roland'); expect(n(p, ['#f0ece2', '#c4beb4'], (_x, y) => y < -40)).toBeGreaterThan(20); expect(n(p, ['#8a5a3a'], (x, y) => x < 0 && y < -36)).toBeGreaterThanOrEqual(2); expect(n(p, ['#2c221f', '#181210'], (x, y) => x < 0 && y < -26 && y > -38)).toBeGreaterThan(20); expect(n(p, ['#94503a', '#c98a5e'])).toBeGreaterThan(80); expect(n(p, ['#a4442e'], (x) => x > 7)).toBeGreaterThanOrEqual(4);
  });
  it('each keeps moving', () => { for (const w of ['reynard', 'victor', 'roland']) expect(new Set([1, 1.3, 1.8, 2.4, 7].map((t) => paint(w, t).data.join())).size, w).toBeGreaterThan(1); });
});

describe('what they lend him', () => {
  it('shows on him in his own clothes: the 夜罚者 whole, 火花 as a shield and as a drill', async () => {
    const hs = await import('../../src/render/heroSprite'), fig = await import('../../src/render/figure'), night = await import('../../src/logic/night'), sins = await import('../../src/logic/sins'), sh = await import('../../src/logic/shapes'), S = M.st.save, G = M.st.game; S.cls = 'knight'; G.train = { near: 'victor', real: null } as never;
    const look = (set: (h: never) => void): Pix => { const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: 1, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, cds: {} }; M.st.W.hero = h as never; G.atime += 5; set(h as never); G.atime += 5; M.gfx.frame.n++; hs.drawHero(h as never, 0, 0); return fig.pictureOf(h)!; };
    const all = (p: Pix, cols: string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); }, RED = ['#e06a50', '#c8322a', '#7c1a24'];
    S.branch = null; const plain = look(() => {}); S.branch = 'judge'; const dark = look((h) => { sins.setBox(100); Object.assign(h, { mkey: 'avatar', move: M.data.DEFAULT_DATA.skills.avatar, state: 'move', waved: false }); night.burstStep(h, (h as { move: never }).move, 0.3); Object.assign(h, { mkey: null, move: null, state: 'idle' }); }); sins.resetSins();
    expect(all(dark, ['#46506f', '#262d47', '#161b30'])).toBeGreaterThan(700); S.branch = 'dragon'; const ward = look(() => { sh.setShape('ward'); }), drill = look(() => { sh.setShape('drill'); }); sh.resetShapes(); expect(all(plain, RED)).toBeLessThan(10); for (const p of [ward, drill]) { expect(all(p, RED)).toBeGreaterThan(60); expect(all(p, ['#a4563c'])).toBeLessThan(20); } expect(ward.data.join()).not.toBe(drill.data.join());
    S.branch = null; G.train = null; M.st.W.hero = null;
  });
});

describe('古斯塔夫', () => {
  const at = (t: number): Pix => { shift = [0, FOOT - 24 - FOOT]; try { M.st.game.train = null; return paint('dragon', t); } finally { shift = [0, 0]; } };
  it('about 46 by 90 and a tail: pale red scales half off the grey hide, a long ivory beard with grass in it, one eye open', () => {
    const p = at(1), red = n(p, ['#c07a6a', '#93504a']), grey = n(p, ['#8f8a92', '#6a6670']); expect(red).toBeGreaterThan(300); expect(grey).toBeGreaterThan(200); expect(n(p, ['#f0e6d0', '#cdbfa2'])).toBeGreaterThan(120); expect(n(p, ['#7f8f4a'])).toBeGreaterThanOrEqual(8); expect(n(p, ['#e8c070'])).toBeGreaterThanOrEqual(3); expect(n(p, STARS())).toBe(0);
  });
  it('a sneeze: the eye shut, then the lamp beside him is out for a while and lit again; 罗兰 steps aside before it and back after; he rolls the eye while 罗兰 speaks', () => {
    const s = (v: number): number => 7 + 11 + v; M.st.game.train = null; const lit = (v: number): number => { M.st.game.atime = s(v); return M.km.lampLit(); }, off = (v: number): number => { M.st.game.atime = s(v); return M.km.aside(1)[0]; };
    expect([lit(-0.5), lit(0.2), lit(0.4), lit(4), lit(7)]).toEqual([1, 1, 0, 0, 1]); expect([off(-0.9), off(0.1), off(2.5)]).toEqual([0, 6, 0]); expect(n(at(s(0.1)), ['#e8c070'])).toBe(0);
    const calm = at(1).data.join(), talk = M.st.game.talk; M.st.game.talk = [{ ent: { prop: { who: 'roland' } } }] as never; const rolled = at(1).data.join(); expect(M.km.aside(1)[1]).toBe(-1); M.st.game.talk = talk; expect(rolled).not.toBe(calm);
  });
});
