// BACKLOG 335 (docs/ART.md 行走圣坛（335）, 黎明降临（335）, 动作卡：剑盾): two cards, 黎明降临's with its moment as the light is down; all that is drawn thrown by nothing, within its few strokes, the more flames and the wider the
// column the more beats there have been; nothing in the sky is round; the icon.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

let calls: [string, number[]][] = [];
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : (...a: number[]) => { calls.push([String(k), a]); return { addColorStop() {} }; }), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), P: await import('../../src/render/swordPose'), aw: await import('../../src/logic/awake'), la: await import('../../src/logic/altar'), R: await import('../../src/render/altar'), hp: await import('../../src/render/heroPose') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rect(): void {} }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = 'paladin'; M.st.game.atime += 5; M.st.W.ents = []; M.aw.resetAwake(); calls = []; });
let cast = 3350;
const hero = (move: object | null, mt = 0): Hero => { const h = { kind: 'hero', state: move ? 'move' : 'idle', x: 200, y: 222, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt, stun: 0, cast: ++cast, airAtk: false, move, mkey: move ? 'altar' : null, inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {} } as unknown as Hero; M.st.W.hero = h; return h; };
const S = () => M.st.W.D.skills.altar, out = (): MoveSpec => M.aw.unleashMove(S())!;

describe('行走圣坛, 黎明降临 drawn', () => {
  it('two cards; the blow of the second as the light is down; the shield over his head before, at the floor then', () => {
    const a = M.P.lineOf(hero(S()))!, b = M.P.lineOf(hero(out()))!, t = S().unleash!.dawn!.t; expect(JSON.stringify(a.keys)).not.toBe(JSON.stringify(b.keys)); expect(b.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([t]); expect(a.strokes.length + b.strokes.length).toBe(0); expect(b.keys.at(-1)!.t).toBeLessThanOrEqual(out().dur);
    const y = (mt: number): number => M.hp.heroPose(hero(out(), mt)).shield!.y; expect(y(0.7)).toBeLessThan(-40); expect(y(t + 0.02)).toBeGreaterThan(-20);
  });
  it('the candles: at most 35 strokes, lit or not, to the last of the state and after it', () => {
    hero(null); M.aw.awakeOpen('altar'); M.aw.awakeNow()!.time = M.aw.awakeNow()!.left = 25; for (let i = 0; i < 26 * 20; i++) { M.st.game.atime += 0.05; if (i % 9 === 0) M.la.altarOwe(1); M.aw.awakeTick(0.05); M.la.altarTick(M.st.W.hero!, 0.05); calls = []; M.R.drawAltarFloor(0); if (i < 25 * 20 - 2) expect(calls.length, String(i)).toBeGreaterThan(3); expect(calls.length, String(i)).toBeLessThanOrEqual(35); }
    M.st.game.atime += 2; calls = []; M.R.drawAltarFloor(0); expect(calls).toHaveLength(0);
  });
  it('黎明降临: at most 45 strokes at any moment; nothing round of its own; over, nothing is left', () => {
    for (const n of [0, 40]) { M.aw.awakeOpen('altar'); M.aw.awakeNow()!.store = n; M.la.dawnCall(hero(out()), 'altar'); for (let t = 0; t < 2.2; t += 0.02) { M.st.game.atime += 0.02; const h = hero(out(), t); void h; calls = []; M.R.drawDawn(0); M.R.drawDawnHero(0); expect(calls.length, `${n} ${t}`).toBeLessThanOrEqual(45); expect(calls.some(([k]) => ['arc', 'ellipse', 'quadraticCurveTo', 'bezierCurveTo'].includes(k)), `${n} ${t}`).toBe(false); } hero(null); M.st.game.atime += 0.3; calls = []; M.R.drawDawn(0); expect(calls).toHaveLength(0); }
  });
  it('the more beats, the more flames and the wider, to a dozen of them', () => { expect([0, 3, 36, 99].map(M.R.flames)).toEqual([0, 1, 12, 12]); expect([0, 3, 36, 99].map(M.R.columnWide)).toEqual([32, 36, 80, 80]); });
  it('the icon', () => { expect(() => M.R.altarIcon(10, 10, 2)).not.toThrow(); });
});
