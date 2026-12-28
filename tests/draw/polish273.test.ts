// BACKLOG 273: what an enemy struck again and again looks like, a pack before the hero, numbers over the icons, 你的影子's 火焰喷射器. No canvas behind it: numbers and calls only.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Actor, Hero, Mon, Num } from '../../src/logic/types';

/** Where the second clump begins to be the only one there. */
const NEXT = 66;
const el = (): unknown => ({ getContext: () => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true }), width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ w: await import('../../src/render/whiteHit'), b: await import('../../src/render/behind'), n: await import('../../src/render/numSpread'), s: await import('../../src/render/shadowGuns'), g: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.game.atime = 10; });

describe('the pictures of BACKLOG 273', () => {
  it('the first blow is all white; one within 0.2 s of the last four tenths; after a pause all white again; the same however often a frame is drawn', () => {
    const e = { flash: 0 } as unknown as Actor, at = (t: number, flash: number): number => { M.st.game.atime = 10 + t; e.flash = flash; const k = M.w.whiteOf(e); expect(M.w.whiteOf(e)).toBe(k); return k; };
    expect([at(0, 0), at(0.1, 0.1), at(0.12, 0.08), at(0.15, 0.05)]).toEqual([0, 1, 1, 0]);
    expect([at(0.2, 0.1), at(0.22, 0.08), at(0.3, 0.1), at(0.45, 0.1 + 1e-3)]).toEqual([0.4, 0.4, 0.4, 0.4]); // blow on blow: it is the last one that counts
    at(0.5, 0); expect(at(0.7, 0.1)).toBe(1); M.st.game.atime = 1; e.flash = 0; M.w.whiteOf(e); e.flash = 0.1; expect(M.w.whiteOf(e)).toBe(1); // a new run turns the clock back
  });

  it('three small ones close before the hero count as a big one, two do not, nor three behind or beside', () => {
    const h = { kind: 'hero', x: 100, y: 200 } as unknown as Hero, mob = (x: number, y: number): Mon => ({ kind: 'skeleton', x, y }) as unknown as Mon, seen = (...m: Mon[]): number => M.b.inFront([...m, h].sort((a, b) => a.y - b.y), h).length;
    expect(seen(mob(95, 203), mob(104, 206))).toBe(0); expect(seen(mob(95, 203), mob(104, 206), mob(100, 210))).toBe(3); expect(seen(mob(95, 197), mob(104, 196), mob(100, 190))).toBe(0); expect(seen(mob(60, 203), mob(140, 206), mob(100, 210))).toBe(0);
    expect(M.b.inFront([h, { kind: 'boss', x: 130, y: 205 } as unknown as Mon], h).length).toBe(1);
  });

  it('a number comes up clear of the icons over a head, and stays as high as it came up', () => {
    const num = (fx: object): Num => ({ x: 0, y: 200, z: 40, v: '25', kind: 'dmg', t: 0, ref: { fx } }) as unknown as Num, bare = num({}), hit = num({ burn: { age: 0 } }); expect(M.n.overIcons(bare)).toBe(0); expect(M.n.overIcons(hit)).toBeGreaterThanOrEqual(9);
    const was = M.n.overIcons(hit); (hit.ref as { fx: object }).fx = {}; expect(M.n.overIcons(hit)).toBe(was); expect(M.n.standOf(bare).y - M.n.standOf(hit).y).toBe(was); expect(M.n.overIcons({ ...num({ burn: {} }), kind: 'brk' } as Num)).toBe(0);
  });

  it("你的影子's fires stand on the floor as far as they hit and no farther, the farthest the tallest, none before its turn", () => {
    const A = (M.st.W.D.bosses as unknown as Record<string, { copies: Record<string, { box: number[] }> }>).shadow.copies.flamer, hi = A.box[1], seen = (k: number): { x: number; y: number }[] => {
      let foot = 0; const out: { x: number; y: number }[] = [], c = new Proxy({}, { get: (_t, p) => (p === 'bezierCurveTo' ? (...a: number[]) => { out.push({ x: a[4], y: a[5] - foot }); } : p === 'moveTo' ? (_x: number, y: number) => { foot = y; } /* each clump from its own foot */ : p === 'globalAlpha' ? 1 : () => {}), set: () => true });
      M.g.drawTo(c as CanvasRenderingContext2D, () => { M.s.gunSwing({ mv: 'flamer', st: 0.3 } as unknown as Mon, A as never, k); }); return out;
    };
    for (let t = 0; t < 1; t += 0.07) { M.st.game.atime = 10 + t; const p = seen(1); expect(Math.max(...p.map((q) => q.x))).toBeLessThanOrEqual(hi + 8); expect(Math.max(...p.map((q) => q.x))).toBeGreaterThan(hi - 14); const top = (a: number, b: number): number => -Math.min(...p.filter((q) => q.x >= a && q.x < b).map((q) => q.y)); expect(top(88, 130)).toBeGreaterThan(top(30, 56)); }
    let bell = false; /* the gun's own mouth (BACKLOG 275), drawn in a frame of its own, is a solid thing */ const solid: number[] = [], pen = { globalAlpha: 1, translate: () => { bell = true; }, restore: () => { bell = false; }, fill: () => { if (!bell) solid.push(pen.globalAlpha); } } as Record<string, unknown> & { globalAlpha: number }; M.g.drawTo(new Proxy(pen, { get: (o, p) => (p in o ? o[p as string] : () => {}) }) as unknown as CanvasRenderingContext2D, () => { M.s.gunSwing({ mv: 'flamer', st: 0.3 } as unknown as Mon, A as never, 1); });
    expect(solid.length).toBeGreaterThan(8); expect(Math.max(...solid)).toBeLessThanOrEqual(0.8); // nothing solid laid under them: the hero shows through
    expect(Math.max(...seen(0.2).map((q) => q.x))).toBeLessThan(NEXT);
  });
});
