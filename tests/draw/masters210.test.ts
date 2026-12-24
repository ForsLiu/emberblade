// BACKLOG 210 (docs/ART.md M8 起的三张卡): 奥托, 吉莉 and 杰西 drawn, looked at pixel by pixel: each card's three points, how big
// they are, that they move, and none of the hero's starlight white-gold.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Pix, pixel } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let M: { gm: typeof import('../../src/render/gunMasters'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody') };
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { gm: await import('../../src/render/gunMasters'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody') };
});
const W = 90, H = 80, OX = 45, OY = 70;
function paint(who: string, at = 1): Pix {
  M.st.game.atime = at; const p = new Pix(W, H, OX, OY, new Uint32Array(W * H));
  M.gfx.drawTo(p as unknown as CanvasRenderingContext2D, () => M.gm.GUN_MASTERS[who](0, 0)); return p;
}
const n = (p: Pix, cols: string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % W - OX, Math.floor(i / W) - OY)) k++; }); return k; };
const size = (p: Pix): { w: number; h: number } => { const [, y, w] = p.box(); return { w, h: OY - y }; };

describe('the 枪手\'s masters', () => {
  it('as tall as their cards say, 奥托 the widest, 吉莉 the shortest without her box; nothing under the feet, no starlight', () => {
    const [o, g, j] = ['otto', 'gilly', 'jesse'].map((w) => paint(w));
    expect(size(o).w).toBeGreaterThan(size(j).w); expect(size(j).h).toBeGreaterThanOrEqual(41); expect(size(j).h).toBeLessThanOrEqual(45); expect(size(o).h).toBeLessThanOrEqual(52); expect(size(g).h).toBeLessThanOrEqual(48);
    for (const p of [o, g, j]) { expect(n(p, ['#fff6d8', '#ffd36b', M.body.MARK, M.body.TIP])).toBe(0); expect(p.box()[1] + p.box()[3]).toBeLessThanOrEqual(OY + 1); }
  });
  it('奥托: the barrel longer than he is tall, cotton on black soot, the pipe aglow', () => {
    const p = paint('otto'); expect(n(p, ['#6a6a7a', '#9494a4'])).toBeGreaterThan(150); expect(n(p, ['#6a6a7a', '#9494a4'], (_x, y) => y < -36)).toBeGreaterThan(20);
    expect(n(p, ['#3a2c2a'], (_x, y) => y < -25)).toBeGreaterThan(15); expect(n(p, ['#e8e0cc'], (_x, y) => y < -28)).toBeGreaterThan(6); expect(n(p, ['#ff8a2a', '#ffb347'], (x) => x > 8)).toBeGreaterThanOrEqual(4);
  });
  it('吉莉: big goggles, the flier on her curls, the little robot, a box to stand on', () => {
    const p = paint('gilly'); expect(n(p, ['#9cb4c4'])).toBeGreaterThan(10); expect(n(p, ['#c9a24a', '#e0c088'], (_x, y) => y < -36)).toBeGreaterThan(12); expect(n(p, ['#c9a24a', '#e0c088'], (x, y) => x > 7 && y > -30)).toBeGreaterThan(15);
    expect(n(p, ['#8a3a34', '#a85048'], (_x, y) => y >= -8)).toBeGreaterThan(80); expect(n(p, ['#c8c4cc', '#8e8a98'])).toBeGreaterThan(50);
  });
  it('杰西: a duster to the ankles, the straw, two guns on crossed belts', () => {
    const p = paint('jesse'); expect(n(p, ['#b49a78', '#84694c', '#cdb592'])).toBeGreaterThan(150); expect(n(p, ['#84694c'], (_x, y) => y >= -5)).toBeGreaterThan(5); expect(n(p, ['#d9c45c'], (x) => x > 4)).toBeGreaterThanOrEqual(5);
    expect(n(p, ['#9494a4'], (x, y) => x < 0 && y < -14)).toBeGreaterThan(2); expect(n(p, ['#9494a4'], (x, y) => x > 3 && y < -14)).toBeGreaterThan(2);
  });
  it('each keeps moving', () => { for (const w of ['otto', 'gilly', 'jesse']) expect(new Set([1, 1.2, 1.5, 2, 2.6].map((t) => paint(w, t).data.join())).size, w).toBeGreaterThan(1); });
});
