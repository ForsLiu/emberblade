// BACKLOG 290 (docs/ART.md 渡鸦夫人, 多萝西, 艾薇): the 刺客's three masters drawn, looked at pixel by pixel: each card's three points, how big they are, that they move, and none of the hero's starlight white-gold.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Pix, pixel } from '../../src/render/pix';

const el = (): unknown => { const c: Record<string, unknown> = { width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; c.getContext = () => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'putImageData' ? (im: { data: Uint8ClampedArray }) => { c.im = im; } : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true }); return c; };
let M: { km: typeof import('../../src/render/knifeMasters'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody'); data: typeof import('../../src/logic/data') };
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { km: await import('../../src/render/knifeMasters'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody'), data: await import('../../src/logic/data') };
  M.st.W.D = M.data.clone(M.data.DEFAULT_DATA);
});
const W = 100, H = 90, OX = 50, OY = 80;
function paint(who: string, at = 1): Pix {
  M.st.game.atime = at; M.gfx.frame.n++; const p = new Pix(W, H, OX, OY, new Uint32Array(W * H));
  (p as unknown as { drawImage: unknown }).drawImage = (c: { im?: { data: Uint8ClampedArray } }, sx: number, sy: number, w: number, h: number, dx: number, dy: number) => { if (!c.im) return; const src = new Uint32Array(c.im.data.buffer), full = src.length === 136 * 124 ? 136 : 272; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = src[(sy + y) * full + sx + x], X = dx + x + OX, Y = dy + y + OY; if (v && X >= 0 && X < W && Y >= 0 && Y < H) p.data[Y * W + X] = v; } };
  M.gfx.drawTo(p as unknown as CanvasRenderingContext2D, () => M.km.KNIFE_MASTERS[who](0, 0)); return p;
}
const n = (p: Pix, cols: string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % W - OX, Math.floor(i / W) - OY)) k++; }); return k; };
const top = (p: Pix): number => OY - Math.floor(p.data.findIndex((v) => v !== 0) / W);
const wide = (p: Pix, y: number): number => { const r = [...p.data.slice((y + OY) * W, (y + OY + 1) * W)], a = r.findIndex((v) => v !== 0); return a < 0 ? 0 : W - [...r].reverse().findIndex((v) => v !== 0) - a; };

describe('the 刺客\'s masters', () => {
  it('as tall as their cards say, 多萝西 the shortest and the broadest below; no starlight on any', () => {
    const [c, d, i] = ['corva', 'dorothy', 'ivy'].map((w) => paint(w)); expect(top(c)).toBeGreaterThanOrEqual(42); expect(top(c)).toBeLessThanOrEqual(49); expect(top(d)).toBeGreaterThanOrEqual(34); expect(top(d)).toBeLessThanOrEqual(40); expect(top(i)).toBeGreaterThanOrEqual(48); /* the bow; */ expect(wide(d, -8)).toBeGreaterThan(wide(c, -8));
    for (const p of [c, d, i]) expect(n(p, ['#fff6d8', '#ffd36b', M.body.MARK, M.body.TIP])).toBe(0);
  });
  it('渡鸦夫人: a collar twice as wide as she is, half a mask and a dark mouth under it, a crow, the ivory slip', () => {
    const p = paint('corva'); expect(wide(p, -28)).toBeGreaterThanOrEqual(24); expect(n(p, ['#413f5c', '#6a6888'], (_x, y) => y < -34)).toBeGreaterThan(12); expect(n(p, ['#8c2238'])).toBeGreaterThanOrEqual(3); expect(n(p, ['#0e0c1a'], (x, y) => x < -3 && y < -34)).toBeGreaterThan(25); expect(n(p, ['#efe3c8'], (x) => x > 8)).toBeGreaterThanOrEqual(5);
  });
  it('多萝西: the leather beak out in front, glasses on it, the green snake round the waist and over her hand, spoons', () => {
    const p = paint('dorothy'); expect(n(p, ['#a47c54', '#76583a', '#4a3626'], (x, y) => x > 4 && y < -24)).toBeGreaterThan(8); expect(n(p, ['#d9b45c'], (_x, y) => y < -26)).toBeGreaterThan(8); expect(n(p, ['#b6e04a', '#7fa334'], (x, y) => Math.abs(x) < 11 && y > -17 && y < -8)).toBeGreaterThan(40); expect(n(p, ['#b6e04a', '#7fa334'], (x) => x > 12)).toBeGreaterThan(6); expect(n(p, ['#eef0f4'], (_x, y) => y > -11)).toBeGreaterThan(6);
  });
  it('艾薇: two bars of mud, the bow higher than her head with skins on its string, iron at her belt; down over the footprints while nobody is near', () => {
    const p = paint('ivy'); expect(n(p, ['#4a3322'], (_x, y) => y < -30)).toBeGreaterThanOrEqual(9); expect(n(p, ['#c79a64', '#9a7044'], (x, y) => x < -8 && y < -42)).toBeGreaterThan(6); expect(n(p, ['#b0a89e', '#e6e0d4'], (x) => x < -9)).toBeGreaterThan(20); expect(n(p, ['#b9c0cc'], (_x, y) => y > -16 && y < -8)).toBeGreaterThan(8);
    M.st.game.train = { near: null } as never; const low = paint('ivy', 9); M.st.game.train = { near: 'ivy' } as never; const up = paint('ivy', 9); M.st.game.train = null; const eyes = (q: Pix): number => q.data.findIndex((v) => v === pixel('#4a3322')); expect(Math.floor(eyes(low) / W)).toBeGreaterThan(Math.floor(eyes(up) / W) + 8);
  });
  it('each keeps moving; the crow cocks its head when she has done speaking', () => {
    for (const w of ['corva', 'dorothy', 'ivy']) expect(new Set([1, 1.2, 1.5, 2, 2.6].map((t) => paint(w, t).data.join())).size, w).toBeGreaterThan(1);
    const crow = (q: Pix): string => { let s = ''; for (let y = -50; y < -34; y++) for (let x = -20; x < -3; x++) s += q.data[(y + OY) * W + x + OX] + ','; return s; }, talk = M.st.game.talk; const calm = crow(paint('corva', 3)); M.st.game.talk = [{ ent: { prop: { who: 'corva' } } }] as never; paint('corva', 2.5); M.st.game.talk = []; const after = crow(paint('corva', 3)); M.st.game.talk = talk; expect(after).not.toBe(calm);
  });
});
