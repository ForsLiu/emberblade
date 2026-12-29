// BACKLOG 284 (docs/ART.md 插在敌人身上的飞刀): up to six are drawn one by one; more, six and how many by its head.
import { beforeAll, expect, it, vi } from 'vitest';
import { Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let M: { k: typeof import('../../src/render/knives'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); l: typeof import('../../src/logic/knives') };
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { k: await import('../../src/render/knives'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), l: await import('../../src/logic/knives') };
});
it('one more shows up to the sixth; from the seventh on the number', () => {
  M.st.save.cls = 'assassin'; const e = { kind: 'skeleton', state: 'idle', w: 40, h: 60 } as never, W = 90, H = 100, OX = 45, OY = 80;
  const seen = [0, 1, 2, 3, 4, 5, 6, 7, 8, 12].map((n) => { M.l.resetKnives(); if (n) M.l.stickIn(e, n); const p = new Pix(W, H, OX, OY, new Uint32Array(W * H)); M.gfx.drawTo(p as unknown as CanvasRenderingContext2D, () => M.k.drawStuck(e, 0, 0));
    const at = (f: (x: number, y: number) => boolean): string => [...p.data].map((v, i) => (v && f(i % W - OX, Math.floor(i / W) - OY) ? v : 0)).join(); return { body: at((x) => x < 21), head: at((x) => x >= 21) }; });
  expect(new Set(seen.slice(0, 7).map((s) => s.body)).size).toBe(7); for (const s of seen.slice(7)) expect(s.body).toBe(seen[6].body);
  expect(new Set(seen.slice(0, 7).map((s) => s.head)).size).toBe(1); expect(new Set(seen.slice(6).map((s) => s.head)).size).toBe(4); M.l.resetKnives();
});
