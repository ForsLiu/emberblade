// BACKLOG 289 (docs/ART.md M10 落地·猎人, 动作卡：猎人): the 猎人 drawn apart from the others, one bow and no 匕首, the string drawn and let go at the data's moment; the feathers in the quiver; docs/ART.md has his cards.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ O: await import('../../src/render/hunterOutfit'), C: await import('../../src/render/hunterCards'), P: await import('../../src/render/swordPose'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rect(): void {} }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'hunter'; M.st.game.atime += 5; M.st.W.hero = null; });
let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[]): number => { const c = cols.map(pixel); return p.data.reduce((a, v) => a + (v && c.includes(v) ? 1 : 0), 0); };

describe('猎人 drawn', () => {
  it('猎绿, grey fur, a bow of wood as tall as he is; none of the green on the other three; at most 24 colours', () => {
    const p = paint(hero()); expect(n(p, [M.O.HUNT, M.O.HUNT_LT, '#2c4228'])).toBeGreaterThan(60); expect(n(p, ['#9a7044'])).toBeGreaterThan(20); expect(n(p, ['#e8551f', '#ff7a3a'])).toBeGreaterThan(12); expect(new Set(p.data.filter((v) => v)).size).toBeLessThanOrEqual(24);
    for (const b of [null, 'raven', 'venom'] as const) { M.st.save.branch = b; const q = paint(hero()); expect(n(q, [M.O.HUNT, M.O.HUNT_LT, '#9a7044']), `${b}`).toBe(0); }
  });
  it.each([['atk1', 'bow1', 0.1], ['atk2', 'bow2', 0.1], ['atk3', 'bow3', 0.3]] as const)('%s from afar is on %s, let go when the arrow leaves; the string drawn till then', (key, id, t) => {
    const d = M.st.W.D.moves.assassin[id]; d.knives![0].t = t; const h = hero({ state: 'move', mkey: key, move: d as MoveSpec }), L = M.P.lineOf(h)!; expect(L.keys.find((o) => o.hit >= 0)!.t).toBeCloseTo(t); expect(L.keys.length).toBeGreaterThanOrEqual(4);
    h.mt = t * 0.8; expect(M.O.drawn(h, [15, -28], [1, -28])).toBeCloseTo(14); h.mt = t; expect(M.O.drawn(h, [15, -28], [1, -28])).toBe(0);
  });
  it('close by, 标记箭 and 箭雨 have cards of their own; the points of two blows in a row go different ways', () => {
    const A = M.st.W.D.moves.assassin, S = M.st.W.D.skills, of = (k: string, d: object) => M.P.lineOf(hero({ state: 'move', mkey: k, move: d as MoveSpec }))!, end = (l: ReturnType<typeof of>) => l.keys.at(-1)!.key.u;
    expect(Math.abs(end(of('atk1', A.atk1)) - end(of('atk2', A.atk2)))).toBeGreaterThan(1); expect(of('brand', S.brand).keys.find((o) => o.hit >= 0)!.t).toBeCloseTo(S.brand.brand!.t); expect(of('arrowRain', S.arrowRain).keys.find((o) => o.hit >= 0)!.t).toBeCloseTo(S.arrowRain.rainOf!.t);
    for (const c of Object.values(M.C.HUNT_CARDS)) expect(c.keys.length).toBeGreaterThanOrEqual(3); M.st.save.branch = null; expect(M.C.huntCard('atk1', A.far1 as MoveSpec)).toBe('bow1'); expect(M.P.lineOf(hero({ state: 'move', mkey: 'atk1', move: A.atk1 as MoveSpec }))!.keys).toHaveLength(3);
  });
  it('docs/ART.md has every pose', () => { const doc = fs.readFileSync('docs/ART.md', 'utf8').split('### 动作卡：猎人（289）')[1], l = [...fs.readFileSync('src/render/hunterCards.ts', 'utf8').matchAll(/'((?:\d\.\d+!? )?(?:握|竖|刺)[^']+)'/g)].map((m) => m[1].replace('!', '')); expect(l.length).toBeGreaterThan(35); for (const c of l) expect(doc, c).toContain(c); });
});
