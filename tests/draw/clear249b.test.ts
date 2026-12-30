// BACKLOG 249b (docs/ART.md 画面让路): the rules that can be told without a real canvas: numbers of one moment stand apart, a pile on a
// boss steps back but for the nearest three, a warning's second pass is lines only, the same lines, a step brighter on the dark floors.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { Mon, Num } from '../../src/logic/types';

let laid: { op: string; c: string; a: number; box: number[] }[] = [];
const ctx = (): unknown => new Proxy({ globalAlpha: 1, fillStyle: '', strokeStyle: '' } as Record<string, unknown>, {
  get: (t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k in t ? t[k as string]
    : (...a: unknown[]) => { if (['fillRect', 'strokeRect', 'fill', 'stroke'].includes(String(k))) laid.push({ op: String(k), c: String(String(k).startsWith('fill') ? t.fillStyle : t.strokeStyle), a: t.globalAlpha as number, box: a as number[] }); return { addColorStop() {} }; }),
  set: (t, k, v) => { t[k as string] = v; return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let st: typeof import('../../src/logic/state'), view: typeof import('../../src/render/clearView'), nums: typeof import('../../src/render/numSpread'), warn: typeof import('../../src/render/warnings');
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  st = await import('../../src/logic/state'); view = await import('../../src/render/clearView'); nums = await import('../../src/render/numSpread'); warn = await import('../../src/render/warnings');
});
/** Px up of each, as drawn. */
const ups = (l: Num[]): number[] => [...nums.numShifts(l).values()].map((d) => d.up);
const num = (x: number, v: string, o: Partial<Num> = {}): Num => ({ x, y: 200, z: 60, v, kind: 'dmg', t: 0, ref: {}, ...o }) as Num;

describe('numbers of one moment', () => {
  it('three of four digits side by side: no two on one line, 10 px a step, and none moves as they float up', () => {
    const l = [num(100, '8977'), num(118, '6767'), num(136, '9058')], was = nums.numShifts(l), at = l.map((n) => { const s = nums.standOf(n), d = was.get(n)!; return { ...s, x: s.x + d.side, up: d.up }; });
    expect(at.map((a) => a.up % 10)).toEqual([0, 0, 0]);
    for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) expect(nums.runsInto({ ...at[i], y: at[i].y - at[i].up }, { ...at[j], y: at[j].y - at[j].up }, 10)).toBe(false);
    for (const n of l) n.t = 0.2; expect(ups(l)).toEqual([...was.values()].map((d) => d.up));
    expect(new Set([...was.values()].map((d) => d.up)).size).toBeGreaterThan(1);
  });
  it('fifteen hits of one moment (BACKLOG 272): none on another, and never a tower', () => {
    const l = Array.from({ length: 15 }, (_, i) => num(100 + i % 3, String(120 + i))), d = nums.numShifts(l), at = l.map((n) => { const s = nums.standOf(n), q = d.get(n)!; return { ...s, x: s.x + q.side, y: s.y - q.up }; });
    for (let i = 0; i < 15; i++) for (let j = 0; j < i; j++) expect(nums.runsInto(at[i], at[j], 8.5), `${i} on ${j}`).toBe(false);
    expect(Math.max(...ups(l))).toBeLessThanOrEqual(20);
  });
  it('far enough apart, on another line, words, and beside one going out: left where they are', () => {
    expect(ups([num(100, '8977'), num(160, '6767')])).toEqual([0, 0]);
    expect(ups([num(100, '89'), num(104, '67', { z: 69 })])).toEqual([0, 0]); // the usual stack
    expect(ups([num(100, '打断！', { kind: 'brk' }), num(104, '67')])).toEqual([0]);
    expect(ups([num(100, '89', { t: 0.6 }), num(104, '67', { t: 0.6 })])).toEqual([0, 0]);
  });
  it('four digits keep 4 px free on either side, three do not', () => { const w = (v: string): number => nums.standOf(num(0, v)).half * 2; expect(w('1000') - (w('100') / 3) * 4).toBeCloseTo(8); });
});

describe('a pile on an elite, a boss', () => {
  const boss = { kind: 'boss', x: 300, y: 210, w: 40, h: 80, dead: false } as unknown as Mon, size = (): readonly [number, number] => [20, 22];
  it('an elite: the nearest three as they are, the rest step back; a boss: the nearest to the hero alone, the rest farther back (BACKLOG 306); behind it or beside it nobody does', () => {
    const on = [0, 4, 8, 12, 16].map((d) => ({ x: 300 + d, y: 215 })), off = [{ x: 300, y: 205 }, { x: 400, y: 215 }, { x: 300, y: 240 }];
    const elite = { ...boss, kind: 'post', post: { size: 'elite' } } as unknown as Mon; expect([...view.crowd([...on, ...off], size, [elite])]).toEqual([[on[3], 0.4], [on[4], 0.4]]); expect([...view.crowd([...on, ...off], size, [boss])]).toEqual([1, 2, 3, 4].map((i) => [on[i], 0.3])); expect(view.crowd(on, size, [{ ...boss, dead: true } as Mon]).size).toBe(0);
  });
  it('one steps back little by little, down to four tenths', () => {
    const q = {}; st.game.atime = 10; expect(view.stepBack(q)).toBe(1); st.game.atime = 10.05; const k = view.stepBack(q, 0.4); expect(k).toBeGreaterThan(0.4); expect(k).toBeLessThan(1);
    st.game.atime = 11; expect(view.stepBack(q, 0.4)).toBeCloseTo(0.4); st.game.atime = 12; expect(view.stepBack(q)).toBe(1);
  });
});

it('the second pass of a warning: its lines alone, where they were; brighter in 观星台 and 天洞 only', () => {
  const { W, game } = st, projs = W.projs, ents = W.ents, d = game.dungeon;
  try {
    W.ents = []; W.projs = [{ isProj: true, k: 'bomb', x: 200, y: 200, z: 0, tx: 200, ty: 200, t: 0.5, T: 1, A: { radius: 40, hitDepth: 14 } }, { isProj: true, k: 'shot', x: 100, y: 210, vx: 1, lane: { x0: 90, x1: 300, y: 210, depth: 8 } }] as unknown as typeof W.projs;
    for (let i = 0; i < W.D.dungeons.length; i++) {
      game.dungeon = i; laid = []; warn.drawWarnings(0); const all = laid; laid = []; expect(warn.drawWarningLines(0)).toBe(2); const lines = laid;
      expect(lines.map((l) => l.op)).toEqual(['stroke', 'fillRect']); expect(lines[1].box[3]).toBe(1); expect(all).toEqual(expect.arrayContaining(lines)); expect(all.length).toBeGreaterThan(lines.length);
      expect(new Set(lines.map((l) => l.c))).toEqual(new Set([['augustine', 'shadow'].includes(W.D.dungeons[i].boss) ? '#ff7070' : '#ff4040']));
    }
    W.projs = []; expect(warn.drawWarningLines(0)).toBe(0);
  } finally { W.projs = projs; W.ents = ents; game.dungeon = d; }
});
