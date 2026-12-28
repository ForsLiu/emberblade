// BACKLOG 255 (docs/ART.md 伊莎贝拉, 卢恩, 赛勒斯在训练场): the 魔法师's three masters drawn, looked at pixel by pixel: each card's three points,
// how big they are, that they move, and none of the hero's starlight white-gold.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Pix, pixel } from '../../src/render/pix';

// a picture is painted once and laid on the canvas with drawImage: what `figure` painted is read off its own Pix (pictureOf's), so the canvas here only copies it
const el = (): unknown => { const c: Record<string, unknown> = { width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; c.getContext = () => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'putImageData' ? (im: { data: Uint8ClampedArray }) => { c.im = im; } : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true }); return c; };
let M: { mm: typeof import('../../src/render/mageMasters'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody'); data: typeof import('../../src/logic/data') };
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { mm: await import('../../src/render/mageMasters'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody'), data: await import('../../src/logic/data') };
  M.st.W.D = M.data.clone(M.data.DEFAULT_DATA);
});
const W = 100, H = 90, OX = 50, OY = 80;
function paint(who: string, at = 1): Pix {
  M.st.game.atime = at; M.gfx.frame.n++; const p = new Pix(W, H, OX, OY, new Uint32Array(W * H));
  // the figure laid on by drawImage: its own pixels, where it says
  (p as unknown as { drawImage: unknown }).drawImage = (c: { im?: { data: Uint8ClampedArray } }, sx: number, sy: number, w: number, h: number, dx: number, dy: number) => { if (!c.im) return; const src = new Uint32Array(c.im.data.buffer), full = src.length === 136 * 124 ? 136 : 272; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = src[(sy + y) * full + sx + x], X = dx + x + OX, Y = dy + y + OY; if (v && X >= 0 && X < W && Y >= 0 && Y < H) p.data[Y * W + X] = v; } };
  M.gfx.drawTo(p as unknown as CanvasRenderingContext2D, () => M.mm.MAGE_MASTERS[who](0, 0)); return p;
}
const n = (p: Pix, cols: string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % W - OX, Math.floor(i / W) - OY)) k++; }); return k; };
const top = (p: Pix): number => OY - Math.floor(p.data.findIndex((v) => v !== 0) / W);

describe('the 魔法师\'s masters', () => {
  it('as tall as their cards say, 赛勒斯 by far the tallest; no starlight on any', () => {
    const [i, l, c] = ['isabella', 'luen', 'cyrus'].map((w) => paint(w)); expect(top(i)).toBeGreaterThanOrEqual(41); expect(top(i)).toBeLessThanOrEqual(47); expect(top(l)).toBeGreaterThanOrEqual(46); expect(top(l)).toBeLessThanOrEqual(51); expect(top(l)).toBeGreaterThan(top(i)); /* 卢恩 is tall (BACKLOG 272) */ expect(top(c)).toBeGreaterThanOrEqual(60); expect(top(c)).toBeLessThanOrEqual(69);
    for (const p of [i, l, c]) expect(n(p, ['#fff6d8', '#ffd36b', M.body.MARK, M.body.TIP])).toBe(0);
  });
  it('伊莎贝拉: red hair to one side, ice blue to the other; one glove charred, one frosted; the bent badge', () => {
    const p = paint('isabella'), R = ['#d8465a', '#a02a40'], I = ['#dcebff', '#9cbcf0'], left = (x: number): boolean => x < 0, right = (x: number): boolean => x > 1;
    expect(n(p, R, left)).toBeGreaterThan(50); expect(n(p, I, right)).toBeGreaterThan(50); expect(n(p, R, right)).toBeLessThan(6); expect(n(p, I, left)).toBeLessThan(6);
    expect(n(p, ['#2a2024'], left)).toBeGreaterThan(8); expect(n(p, ['#e4f0ff'], (x) => x > 8)).toBeGreaterThan(8); expect(n(p, ['#b08d57', '#d8b878', '#6e5630'], (_x, y) => y < -24)).toBeGreaterThan(7);
  });
  it('卢恩: the ivory 精灵 on the shoulder, green trim, the plait and its tuning fork', () => {
    const p = paint('luen'); expect(n(p, ['#fffaf0', '#efe3c8'], (x, y) => x < 0 && y < -28)).toBeGreaterThan(25); expect(n(p, ['#3fcf6e'])).toBeGreaterThan(20); expect(n(p, ['#d8d2c0', '#6e6858'], (x, y) => x > 4 && y > -39 && y < -27)).toBeGreaterThan(8); expect(n(p, ['#c9a24a'])).toBeGreaterThanOrEqual(10);
  });
  it('赛勒斯: half white, half dark; the little hourglass on his palm and no engine behind him', () => {
    const p = paint('cyrus', 3); expect(n(p, ['#e4e0d4', '#b4afa6'], (_x, y) => y < -40)).toBeGreaterThan(40); expect(n(p, ['#54444a', '#32262c'], (_x, y) => y < -40)).toBeGreaterThan(25);
    expect(n(p, ['#7d8cd0'], (x) => x > 6)).toBeGreaterThan(8); expect(n(p, ['#7d8cd0', '#3a4470', '#262c50'], (x) => x < 0)).toBe(0); expect(n(p, ['#c4b080'], (x) => x > 6)).toBeGreaterThan(5);
  });
  it('each keeps moving', () => { for (const w of ['isabella', 'luen', 'cyrus']) expect(new Set([1, 1.2, 1.5, 2, 2.6].map((t) => paint(w, t).data.join())).size, w).toBeGreaterThan(1); });
});
