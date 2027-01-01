// BACKLOG 317 (docs/ART.md 戈德温, 物件·转靶, 墙头, 装备图标·武器（剑盾）, 还礼): 戈德温 looked at pixel by pixel; the 转靶's sack drawn where it strikes; the shield before and after it has its lantern.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Pix, pixel } from '../../src/render/pix';
import { STORY } from '../../src/logic/story';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let M: { sy: typeof import('../../src/render/shieldYard'); kit: typeof import('../../src/render/shieldKit'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); icon: typeof import('../../src/render/gearIcons') };
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { sy: await import('../../src/render/shieldYard'), kit: await import('../../src/render/shieldKit'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), icon: await import('../../src/render/gearIcons') };
});
const W = 120, H = 80, OX = 60, OY = 70;
function paint(f: () => void, at = 1): Pix { M.st.game.atime = at; const p = new Pix(W, H, OX, OY, new Uint32Array(W * H)); M.gfx.drawTo(p as unknown as CanvasRenderingContext2D, f); return p; }
const n = (p: Pix, cols: string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % W - OX, Math.floor(i / W) - OY)) k++; }); return k; };

describe('戈德温', () => {
  it('about 40; a white beard over the gorget, a pale patch on the chest, both hands on a wooden sword; no starlight, no church gold', () => {
    const p = paint(() => M.sy.godwin()), [, y] = p.box(); expect(OY - y).toBeGreaterThanOrEqual(39); expect(OY - y).toBeLessThanOrEqual(44);
    expect(n(p, ['#f0ead8', '#d4ccb6'], (_x, v) => v > -36 && v < -24)).toBeGreaterThan(30); expect(n(p, ['#b4b2ac'], (_x, v) => v > -27 && v < -18)).toBeGreaterThanOrEqual(10); expect(n(p, ['#a07848', '#745230'], (x, v) => x > 4 && v > -20)).toBeGreaterThan(30); expect(n(p, ['#d0a07c'], (x, v) => x > 5 && v > -27)).toBeGreaterThanOrEqual(8);
    for (const c of ['#fff6d8', '#ffd36b', '#b08d57']) expect(n(p, [c]), c).toBe(0);
  });
  it('bows as he speaks, turns an ear to hear', () => { expect(new Set([paint(() => M.sy.godwin()), paint(() => M.sy.godwin(1)), paint(() => M.sy.godwin(0, true))].map((p) => p.data.join())).size).toBe(3); });
});
it('the 转靶: about 44 high, its sack as far out as the blow reaches when it strikes, and no farther', () => {
  const S = STORY.shieldYard.sack, rest = paint(() => M.sy.quintain(0, 0)), [, y] = rest.box(); expect(OY - y).toBeGreaterThanOrEqual(44); expect(OY - y).toBeLessThanOrEqual(50); expect(n(rest, ['#a8402e'])).toBeGreaterThan(12);
  const x = (a: number, out: number): number[] => { const p = paint(() => M.sy.quintain(a, out)), c = ['#c8a878', '#9a7a50', '#66492e'].map(pixel); return [...p.data.keys()].filter((i) => c.includes(p.data[i])).map((i) => i % W - OX); };
  expect(Math.max(...x(1, 1))).toBeGreaterThanOrEqual(S.reach - 2); expect(Math.max(...x(1, 1))).toBeLessThanOrEqual(S.reach + 1); expect(Math.min(...x(0, 1))).toBeLessThanOrEqual(-S.reach + 2); expect(Math.min(...x(0, 1))).toBeGreaterThanOrEqual(-S.reach - 1);
});
it('the shield: no lantern before he has painted it, what it has taken glows all the same; a lantern after', () => {
  const sh = (tier: 0 | 1 | 2 | 3): Pix => paint(() => M.kit.roundShield(0, -20, 1, { tier, blink: false })), g = M.st.game, brass = (p: Pix): number => n(p, ['#b08d57']), lit = (p: Pix): number => n(p, ['#e07a2a', '#ffb347', '#ffe2a0']);
  expect(brass(sh(0))).toBeGreaterThan(8); g.yard = { post: null, shield: { lamp: false, lampAt: -Infinity } as never };
  try { expect(brass(sh(0))).toBeLessThanOrEqual(4); expect([1, 2, 3].map((t) => lit(sh(t as 1)))).toEqual([...[1, 2, 3].map((t) => lit(sh(t as 1)))].sort((a, b) => a - b)); expect(lit(sh(1))).toBeGreaterThan(8); expect(lit(sh(0))).toBe(0); } finally { g.yard = null; }
});
it('the 剑盾 on its icon: nobody else\'s', () => {
  const icon = (pic?: 'sword' | 'gun' | 'staff' | 'daggers' | 'shield'): Pix => { const p = new Pix(16, 16, 0, 0, new Uint32Array(256)); Object.assign(p, { clearRect() {} }); M.icon.drawGearIcon(p as unknown as CanvasRenderingContext2D, 'weapon', 0, { pic }); return p; };
  const all = (['sword', 'gun', 'staff', 'daggers', 'shield'] as const).map(icon); expect(new Set(all.map((p) => p.data.join())).size).toBe(5); expect(all[4].data.filter((v) => v === pixel('#b4bac8')).length).toBeGreaterThan(20);
});
