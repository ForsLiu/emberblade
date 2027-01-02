// BACKLOG 337 (docs/ART.md 人龙一体（337）, 真龙降临（337）, 动作卡：龙骑士，觉醒): two cards, the second with its moment as the fire sets out; all that is drawn thrown by nothing and within its few strokes; more of it for each 龙技, each
// 换形, up to where the drawing ends; nothing round; nothing left once it is broken off; the icon.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

let calls: [string, number[]][] = [], rects = 0;
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? el() : (...a: number[]) => { calls.push([String(k), a]); return { addColorStop() {} }; }), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), P: await import('../../src/render/swordPose'), aw: await import('../../src/logic/awake'), la: await import('../../src/logic/oneBody'), sh: await import('../../src/logic/shapes'), R: await import('../../src/render/oneBody'), B: await import('../../src/render/bigDragon'), hp: await import('../../src/render/heroPose') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rect(): void { rects++; } }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = 'dragon'; M.st.game.atime += 5; M.st.game.camX = 0; M.st.W.ents = []; M.aw.resetAwake(); M.sh.resetShapes(); calls = []; rects = 0; });
let cast = 3370;
const hero = (move: object | null, mt = 0, y = 222): Hero => { const h = { kind: 'hero', state: move ? 'move' : 'idle', x: 200, y, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt, stun: 0, cast: ++cast, airAtk: false, move, mkey: move ? 'oneBody' : null, inv: 0, hitDone: new Set(), once: new Set(), hp: 100, maxHp: 100, cds: {} } as unknown as Hero; M.st.W.hero = h; return h; };
const S = () => M.st.W.D.skills.oneBody, out = (): MoveSpec => M.aw.unleashMove(S())!, ROUND = ['arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo'];

describe('人龙一体, 真龙降临 drawn', () => {
  it('cards: no blow in the first; the second\'s as the fire sets out; neither longer than its move', () => {
    const a = M.P.lineOf(hero(S()))!; expect(a.keys.every((q) => q.hit < 0)).toBe(true); expect(a.keys.at(-1)!.t).toBeLessThanOrEqual(S().dur); const b = M.P.lineOf(hero(out()))!; expect(b.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([S().unleash!.wall!.from]); expect(b.strokes).toHaveLength(0); expect(b.keys.at(-1)!.t).toBeLessThanOrEqual(out().dur);
  });
  it('each of the five: at most 20 strokes at any moment, more in it with three 龙技 behind it than with none, no more with six; then nothing', () => {
    const most = (id: 'free' | 'ward' | 'drill' | 'wing' | 'mount', n: number): number => { const h = hero(null); M.aw.resetAwake(); M.aw.awakeOpen('oneBody'); M.la.setArts(n); M.la.bodySwap(h, id); let all = 0; for (let i = 0; i < 45; i++) { M.st.game.atime += 0.02; h.inv = 9; M.la.bodyTick(h); calls = []; rects = 0; M.R.drawGoings(0); expect(calls.length, `${id} ${n}`).toBeLessThanOrEqual(20); expect(calls.some(([k]) => ROUND.includes(k))).toBe(false); all += rects; } M.st.game.atime += 2; calls = []; M.R.drawGoings(0); expect(calls).toHaveLength(0); return all; };
    for (const id of ['free', 'ward', 'drill', 'wing', 'mount'] as const) { const [a, b, c] = [0, 3, 6].map((n) => most(id, n)); expect(a, id).toBeGreaterThan(50); expect(b, id).toBeGreaterThan(a * 1.1); expect(c / b, id).toBeCloseTo(1, 1); }
  });
  it('真龙降临: at most 60 strokes at any moment once she has been painted, wherever he stands, nothing round; broken off it fades, then nothing is left', () => {
    const run = (y: number, check: boolean): void => { M.aw.resetAwake(); M.aw.awakeOpen('oneBody'); const h = hero(out(), 0, y); M.la.wallCall(h, 'oneBody'); for (let t = 0; t < 2.8; t += 0.02) { M.st.game.atime += 0.02; h.mt = t; M.la.bodyTick(h); calls = []; M.B.drawBigDragon(0); M.B.drawWallFoot(0); if (!check) continue; expect(calls.length, `${t}`).toBeLessThanOrEqual(t > 2.4 ? 400 /* (the little one on his head is painted as ever) */ : 60); if (t < 2.4) expect(calls.some(([k]) => ROUND.includes(k)), `${t}`).toBe(false); if (t > 0.3 && t < 2.3) expect(calls.length).toBeGreaterThan(3); } };
    run(222, false); run(222, true); run(190, true); run(250, true); hero(null); M.st.game.atime += 0.3; calls = []; M.B.drawBigDragon(0); M.B.drawWallFoot(0); expect(calls).toHaveLength(0);
  });
  it('he sits on her while she is there and is on his feet before and after; he looks to the right', () => { const at = (t: number, y = 222): number => M.B.dragonSeat(hero(out(), t, y)); expect([at(0.1), at(0.6), at(2), at(2.5)]).toEqual([0, 84, 84, 0]); expect(at(1, 200)).toBe(68); const h = hero(out(), 1); h.face = -1; expect(M.B.dragonFlips(h)).toBe(true); h.mt = 2.6; expect(M.B.dragonFlips(h)).toBe(false); expect(M.B.dragonSeat(hero(S(), 0.3))).toBe(0); });
  it('the more 换形, the more plates lit, the higher the wall, the wider its heart; up to thirty', () => { expect([0, 2, 3, 27, 90].map(M.B.platesLit)).toEqual([1, 1, 2, 10, 10]); expect([0, 10, 30, 90].map(M.B.wallHigh)).toEqual([80, 100, 140, 140]); expect(M.B.heart(0)).toBeCloseTo(0.18); expect(M.B.heart(90)).toBeCloseTo(0.36); });
  it('on him: nothing before the state, little in it; her scales lit and, after it, as they were; the icon; 火花 going in', async () => {
    const h = hero(null), { RED_SCALE } = await import('../../src/render/pet'); calls = []; M.R.bodyGlow(h, 1, -23, -2, -37); M.R.warmScales(); expect(calls).toHaveLength(0); expect(RED_SCALE[0]).toBe('#e06a50'); M.aw.awakeOpen('oneBody'); M.la.setArts(9); for (const s of ['free', 'ward', 'drill', 'wing', 'mount'] as const) { M.sh.setShape(s); calls = []; M.R.bodyGlow(h, 1, -23, -2, -37); expect(calls.length).toBeGreaterThan(5); expect(calls.length).toBeLessThanOrEqual(60); } M.R.warmScales(); expect(RED_SCALE[0]).toBe('#ff7a3a'); M.aw.resetAwake(); M.R.warmScales(); expect(RED_SCALE[0]).toBe('#e06a50');
    M.aw.awakeOpen('oneBody'); expect(() => { M.R.bodyIcon(10, 10, 2); for (const t of [0.02, 0.06, 0.15, 0.27, 0.35, 0.52]) { const o = hero(S(), t); M.R.drawBodyIn(0); M.R.bodyGlow(o, 1, -23, -2, -37); } }).not.toThrow();
  });
});
