// BACKLOG 334 (docs/ART.md 龙威（334）, 动作卡：龙骑士，龙威（334）): the five told apart by their outline; the blows of the cards on the data's; all that is drawn about them thrown by nothing, within 1500 strokes; the ring is never whole.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { ShapeId } from '../../src/logic/data';
import type { Pix } from '../../src/render/pix';

let strokes = 0; let boxes: number[][] = [];
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : (...a: number[]) => { if (k === 'fillRect' || k === 'drawImage' || k === 'fill') strokes++; if (k === 'fillRect') boxes.push(a); return { addColorStop() {} }; }), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), sh: await import('../../src/logic/shapes'), br: await import('../../src/logic/branch'), dc: await import('../../src/render/dragonCards'), mc: await import('../../src/render/mountCards'), lm: await import('../../src/logic/might'), rm: await import('../../src/render/might') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = 'dragon'; M.st.game.atime += 5; M.st.W.hero = null; M.st.W.ents = []; });

let cast = 0;
const K = 'dragonMight', AT: Record<ShapeId, number> = { free: 0.13, ward: 0.12, drill: 0.3, wing: 0.21, mount: 0.32 };
const at = (id: ShapeId, t: number): Hero => { const h = { kind: 'hero', state: 'move', x: 200, y: 0, z: 0, vx: 0, vy: 0, vz: 0, w: 20, h: 44, face: 1, anim: 0, st: 0, mt: t, stun: 0, cast: ++cast, airAtk: false, mkey: K, inv: 0, hp: 100, maxHp: 100, cds: {}, hitDone: new Set() } as unknown as Hero; M.st.W.hero = h; M.sh.resetShapes(); M.sh.setShape(id); h.move = M.br.skillSpec(K)!; return h; };
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 200, 0); return M.fig.pictureOf(h)!; };
const about = (): void => { M.rm.drawSlabs(0); for (const f of [false, true]) { M.rm.drawOrbit(0, f); M.rm.drawPlant(0, f); M.rm.drawWhirl(0, f); } M.rm.drawGust(0); };

describe('龙威 (BACKLOG 334)', () => {
  it('the blows of the cards are the data\'s', () => {
    const F = M.st.W.D.skills.dragonMight.forms!, hits = (c: { keys: readonly { t: number; hit?: boolean }[] }): number[] => c.keys.filter((q) => q.hit).map((q) => q.t);
    expect(hits(M.dc.WARD_CARDS[K])).toEqual(F.ward!.hits!.map((q) => q.t)); expect(hits(M.dc.DRILL_CARDS[K])).toEqual(F.drill!.hits!.map((q) => q.t)); expect(hits(M.mc.MOUNT_CARDS[K])).toEqual(F.mount!.hits!.map((q) => q.t)); const wing = M.dc.WING_CARDS[K].keys.map((q) => q.t); for (const t of F.wing!.gust!.at) expect(wing).toContain(t);
  });
  it('told apart in one colour', () => {
    const all = M.D.SHAPES.map((id) => { const p = paint(at(id, AT[id])), s = new Set<number>(); p.data.forEach((v, i) => { if (v) s.add((Math.floor(i / p.w) - p.oy) * 1000 + (i % p.w) - p.ox); }); return [id, s] as const; });
    for (const [a, s] of all) for (const [b, q] of all) if (a < b) { const both = [...s].filter((v) => q.has(v)).length; expect(both / (s.size + q.size - both), `${a} ${b}`).toBeLessThan(0.75); }
  });
  it('all through each of them: nothing thrown, never more than 1500 strokes about him', () => {
    for (const id of M.D.SHAPES) for (let t = 0; t < 1.4; t += 0.03) { const h = at(id, t); M.lm.mightStep(h, h.move!, t, 0.03); expect(() => paint(h), `${id} ${t}`).not.toThrow(); strokes = 0; expect(about, `${id} ${t}`).not.toThrow(); expect(strokes, `${id} ${t}`).toBeLessThan(1500); }
  });
  it('the ring: a gap in it at any time, no higher than his waist', () => {
    const h = at('free', 0.2); M.lm.mightStep(h, h.move!, 0.2, 0.02); for (let i = 0; i < 230; i++) { M.lm.mightTick(h, 0.02); if (i < 15) continue; boxes = []; for (const f of [false, true]) M.rm.drawOrbit(0, f); const cells = new Set(boxes.map(([x, y, w, q]) => Math.floor(((Math.atan2(y + q / 2 + 12, (x + w / 2 - 200) * 0.35) + Math.PI) / (Math.PI * 2)) * 18))); expect(cells.size, String(i)).toBeLessThan(18); expect(Math.min(...boxes.map((b) => b[1]))).toBeGreaterThan(-50); }
  });
});
