// BACKLOG 248 (docs/ART.md 温蒂, 装备图标·武器（法杖）): 温蒂 looked at pixel by pixel: her card's points, how big she is, that she moves, none of
// the hero's starlight; a 法杖's icon is no sword's and no gun's.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Pix, pixel } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let M: { wy: typeof import('../../src/render/wandYard'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); icon: typeof import('../../src/render/gearIcons') };
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { wy: await import('../../src/render/wandYard'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), icon: await import('../../src/render/gearIcons') };
});
const W = 90, H = 80, OX = 45, OY = 70;
function paint(at = 1, up = 0): Pix { M.st.game.atime = at; const p = new Pix(W, H, OX, OY, new Uint32Array(W * H)); M.gfx.drawTo(p as unknown as CanvasRenderingContext2D, () => M.wy.wendy(up)); return p; }
const n = (p: Pix, cols: string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % W - OX, Math.floor(i / W) - OY)) k++; }); return k; };

describe('温蒂', () => {
  it('about 36 and her hat; a wide brim, pockets with vials all over, one eyebrow; no starlight; a vial held up to throw', () => {
    const p = paint(), [, y, , h] = p.box(); expect(OY - y).toBeGreaterThanOrEqual(36); expect(OY - y).toBeLessThanOrEqual(44); expect(y + h).toBeLessThanOrEqual(OY + 1);
    expect(n(p, ['#5c6890', '#414c72', '#2a3250'], (_x, v) => v < -31)).toBeGreaterThan(60); expect(n(p, ['#7a5a3c', '#54402c'], (_x, v) => v > -23)).toBeGreaterThan(50); expect(n(p, ['#7c4450', '#4f7a5c', '#8a7440', '#5a5480'])).toBeGreaterThan(10);
    expect(n(p, ['#5e4630'], (x, v) => x >= -2 && v < -30)).toBeGreaterThanOrEqual(3); expect(n(p, ['#c86a50'])).toBe(1);
    for (const c of ['#fff6d8', '#ffd36b']) expect(n(p, [c]), c).toBe(0); expect(n(p, ['#5f8a4c'])).toBe(0); expect(n(paint(1, 1), ['#5f8a4c', '#b8d08a'], (_x, v) => v < -30)).toBeGreaterThan(6);
    expect(new Set([1, 1.6, 2.4, 3.2, 5].map((t) => paint(t).data.join())).size).toBeGreaterThan(1);
  });
  it('the 法杖 on its icon: wood, a gold band, a blue crystal with one face alight', () => {
    const icon = (pic?: 'sword' | 'gun' | 'staff'): Pix => { const p = new Pix(16, 16, 0, 0, new Uint32Array(256)); Object.assign(p, { clearRect() {} }); M.icon.drawGearIcon(p as unknown as CanvasRenderingContext2D, 'weapon', 0, { pic }); return p; };
    const has = (p: Pix, c: string): number => p.data.filter((v) => v === pixel(c)).length, s = icon('staff');
    expect(has(s, '#94693f')).toBeGreaterThanOrEqual(4); expect(has(s, '#3a4a8a') + has(s, '#6f86d6')).toBeGreaterThan(6); expect(has(s, '#ffd36b')).toBe(4); expect(new Set([s, icon('gun'), icon('sword')].map((p) => p.data.join())).size).toBe(3); expect(icon().data.join()).toBe(icon('sword').data.join());
  });
});
