// BACKLOG 283 (docs/ART.md 独眼凯, 物件·草人, 钱袋, 装备图标·武器（匕首）): 独眼凯 looked at pixel by pixel: his card's points, how big he is, that he moves, none of the hero's
// starlight; the 草人; the icon of a 匕首 is no sword's, gun's or staff's.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Pix, pixel } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let M: { ky: typeof import('../../src/render/knifeYard'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); icon: typeof import('../../src/render/gearIcons') };
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { ky: await import('../../src/render/knifeYard'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), icon: await import('../../src/render/gearIcons') };
});
const W = 90, H = 80, OX = 45, OY = 70;
function paint(f: () => void, at = 1): Pix { M.st.game.atime = at; const p = new Pix(W, H, OX, OY, new Uint32Array(W * H)); M.gfx.drawTo(p as unknown as CanvasRenderingContext2D, f); return p; }
const n = (p: Pix, cols: string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % W - OX, Math.floor(i / W) - OY)) k++; }); return k; };

describe('独眼凯', () => {
  it('about 37; a patch with a copper coin on it, loot hanging in the coat\'s wine-red lining, the purse on a hook at his back; no starlight', () => {
    const p = paint(() => M.ky.kai()), [, y] = p.box(); expect(OY - y).toBeGreaterThanOrEqual(35); expect(OY - y).toBeLessThanOrEqual(40);
    expect(n(p, ['#33201a'], (_x, v) => v < -28)).toBeGreaterThanOrEqual(10); expect(n(p, ['#c07a48'], (_x, v) => v < -28)).toBeGreaterThanOrEqual(3); expect(n(p, ['#96384a', '#6e2234'])).toBeGreaterThan(40); expect(n(p, ['#b08d57', '#a8acb8', '#d9b45c'], (x) => x > 0)).toBeGreaterThan(20);
    const purse = (q: Pix): number => n(q, ['#e0b06a', '#f0d09a', '#8a5a30'], (x) => x < -5); expect(purse(p)).toBeGreaterThan(20); expect(purse(paint(() => M.ky.kai('stand', false)))).toBe(0);
    for (const pose of ['stand', 'show', 'sky'] as const) for (const c of ['#fff6d8', '#ffd36b']) expect(n(paint(() => M.ky.kai(pose)), [c]), `${pose} ${c}`).toBe(0);
  });
  it('his toes point to the door on the right, whichever way he faces', () => {
    for (const face of [1, -1]) { const p = paint(() => { M.gfx.g.save(); M.gfx.g.scale(face, 1); M.ky.kai('stand', true, 0, face); M.gfx.g.restore(); }), row = (y: number): number[] => [...Array(W).keys()].filter((x) => p.data[(OY + y) * W + x] === pixel('#1a1014')).map((x) => x - OX), leg = [...Array(W).keys()].filter((x) => p.data[(OY - 3) * W + x] === pixel('#2a1e1a')).map((x) => x - OX); expect(Math.max(...row(-1)) - Math.max(...leg), `${face}`).toBeGreaterThanOrEqual(2); expect(Math.min(...leg) - Math.min(...row(-1)), `${face}`).toBeLessThanOrEqual(1); }
  });
  it('he tosses his coin, laughs, looks at the sky: each its own pictures', () => {
    const all = (pose: 'stand' | 'show' | 'sky'): Set<string> => new Set([1, 1.05, 1.2, 1.9, 2.1, 2.3, 3].map((t) => paint(() => M.ky.kai(pose), t).data.join())); const a = all('stand'), b = all('show'), c = all('sky');
    for (const s of [a, b, c]) expect(s.size).toBeGreaterThan(1); expect(new Set([...a, ...b, ...c]).size).toBe(a.size + b.size + c.size);
  });
});
it('a 草人: about 34, straw, an apron, a crooked red target', () => {
  const p = paint(() => M.ky.straw()), [, y] = p.box(); expect(OY - y).toBeGreaterThanOrEqual(33); expect(OY - y).toBeLessThanOrEqual(38); expect(n(p, ['#d0b068', '#a8894a', '#6e5630'])).toBeGreaterThan(120); expect(n(p, ['#a83232'])).toBeGreaterThan(12); expect(n(p, ['#b8a890', '#8a7a68', '#5a4e46'])).toBeGreaterThan(40);
  expect(paint(() => M.ky.straw(0.1)).data.join()).not.toBe(p.data.join());
});
it('the 匕首 on their icon: two blades crossed, cloth, a spot of dark gold', () => {
  const icon = (pic?: 'sword' | 'gun' | 'staff' | 'daggers'): Pix => { const p = new Pix(16, 16, 0, 0, new Uint32Array(256)); Object.assign(p, { clearRect() {} }); M.icon.drawGearIcon(p as unknown as CanvasRenderingContext2D, 'weapon', 0, { pic }); return p; };
  const has = (p: Pix, c: string): number => p.data.filter((v) => v === pixel(c)).length, d = icon('daggers'); expect(has(d, '#e6ebf2')).toBeGreaterThan(10); expect(has(d, '#8a6340')).toBeGreaterThanOrEqual(4);
  expect(new Set([d, icon('staff'), icon('gun'), icon('sword')].map((p) => p.data.join())).size).toBe(4);
});
