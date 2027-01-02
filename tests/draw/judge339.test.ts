// BACKLOG 339 (docs/ART.md 判罪, 空匣子, 套装和史诗的特效·骑士的): the two 剑盾 in hand and as pictures, the window that blows out; the split, the seal and the burst at every moment without a throw, nothing before or after, no colour of the
// night's; the locks with 铁律 and under 判罪; how many strokes at most.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';

let calls: [string, string, number, number, number, number][] = [];
const ctx = (): unknown => { const own: Record<string, unknown> = { fillStyle: '', strokeStyle: '', globalAlpha: 1 }; return new Proxy(own, { get: (t, k: string) => (k in t ? t[k] : k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : ['fillRect', 'fill', 'stroke', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse'].includes(k) ? (x: number | { all: number[][] } = 0, y = 0, w = 0, h = 0) => { if (typeof x === 'object') { for (const [u, v, a, b] of x.all) calls.push([k, String(t.fillStyle), u, v, a, b]); return; } calls.push([k, String(k === 'stroke' ? t.strokeStyle : t.fillStyle), x, y, w, h]); } : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), K: await import('../../src/render/epicShields'), R: await import('../../src/render/judgeGear'), L: await import('../../src/logic/judgeGear'), N: await import('../../src/render/sins'), F: await import('../../src/logic/afflict'), J: await import('../../src/render/judgeOutfit'), C: await import('../../src/logic/sins'), B: await import('../../src/render/batch'), G: await import('../../src/render/gfx') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('Path2D', class { all: number[][] = []; rect(...q: number[]): void { this.all.push(q); } }); vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const NIGHT = ['#17142b', '#59e0d0'];
function wield(...names: string[]): Hero {
  const { W, save, game, newSave } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, newSave('knight')); save.lv = 40; save.branch = 'judge'; game.atime = 1; W.ents = []; M.L.resetJudgeGear();
  for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; } M.st.hooks.writeSave = () => {};
  return (W.hero = { kind: 'hero', team: 0, state: 'idle', x: 300, y: 220, z: 0, vx: 0, vy: 0, vz: 0, face: 1, mt: 0, st: 0, cast: 1, hp: 100, maxHp: 100, cds: {}, move: null, mkey: null, anim: 0, w: 20, h: 40 } as unknown as Hero);
}
const drawn = (f: () => void): typeof calls => { calls = []; f(); return calls; };
const all = (): typeof calls => drawn(() => { M.R.drawJudgeFloor(0); M.R.drawJudgeGear(0); });
/** From `t0` on, every frame for `s` s. */
const play = (s: number, seen: (c: typeof calls) => void): void => { const h = M.st.W.hero!; for (let t = 0; t < s; t += 1 / 60) { M.st.game.atime += 1 / 60; M.L.judgeGearTick(h); seen(all()); } };
beforeEach(() => { wield(); });

describe('the two in hand', () => {
  const look = (wide = 1): typeof calls => drawn(() => M.K.epicShield()!(0, -14, wide, null, 0));
  it('each as wide and as high as the others of his; its own sword and its own picture, at every turn of it', () => {
    const pics = new Set<string>(); for (const n of ['判罪', '空匣子', '缺口']) { wield(n); const r = look(), s = drawn(() => M.K.epicSword()!()), xs = r.flatMap(([, , x, , w]) => [x, x + w]), ys = r.flatMap(([, , , y, , q]) => [y, y + q]); expect(Math.max(...xs) - Math.min(...xs), n).toBeLessThanOrEqual(19); expect(Math.max(...xs) - Math.min(...xs), n).toBeGreaterThanOrEqual(15); expect(Math.max(...ys) - Math.min(...ys), n).toBe(18); expect(Math.max(...s.map(([, , x, , w]) => x + w))).toBeLessThanOrEqual(32); for (const c of [...r, ...s]) expect(NIGHT).not.toContain(c[1]); pics.add(JSON.stringify([r, s])); } expect(pics.size).toBe(3);
    for (const n of ['判罪', '空匣子']) { wield(n); for (const w of [0.2, 0.5, 0.7, 1, 1.3]) { expect(look(w).length).toBeGreaterThan(8); for (const q of look(w)) expect(q[4], `${n} ${w}`).toBeGreaterThan(0); } }
  });
  it('空匣子: dark and barred; for a moment after it has burst it blows out of the window', () => { const h = wield('空匣子'), still = JSON.stringify(look()); M.L.boxBursts(h); M.st.game.atime += 0.05; expect(JSON.stringify(look())).not.toBe(still); M.st.game.atime += 0.6; M.L.judgeGearTick(h); expect(JSON.stringify(look())).toBe(still); });
  it('the box on his back hops at half with 空匣子, with 判罪 only when it is full', () => { const hops = (n: string, v: number): boolean => { wield(n); M.C.setBox(v); const pic = (at: number): string => { M.st.game.atime = at; return JSON.stringify(drawn(() => M.J.reliquary(0, 0, 0, true))); }; return pic(Math.PI / 18) !== pic(Math.PI / 9); }; expect([hops('空匣子', 50), hops('空匣子', 49), hops('判罪', 50), hops('判罪', 100)]).toEqual([true, false, false, true]); });
  it('their pictures as equipment: twelve rows of twelve, every sign of them with its colour', () => { for (const k of ['condemn', 'emptyBox']) { const L = M.K.SHIELD_LOOK[k]; expect(L.rows).toHaveLength(12); for (const r of L.rows) { expect(r, k).toHaveLength(12); for (const c of r) if (c !== '.') expect(L.col[c], `${k} ${c}`).toBeTruthy(); } } });
});

describe('at work', () => {
  const LAW = ['铁律的黑甲', '铁律的锁链护腿', '铁律的铁面盔', '铁律的铁靴', '铁律的黑手甲'];
  it('铁律\'s split, 判词\'s seal, 空匣子\'s burst: seen from the first moment to the last, nothing before or after; none of the night\'s cold', () => {
    for (const [n, go, last] of [[LAW, () => { const h = M.st.W.hero!; h.mkey = 'verdict'; M.L.cleftOpens(h, { mult: 3.4, sin: 0.5 } as never); }, 0.9], [['判词的封蜡镯', '判词的墨块坠', '判词的印章戒'], () => M.L.sealFalls(M.st.W.hero!), 0.65], [['空匣子'], () => M.L.boxBursts(M.st.W.hero!), 0.5]] as [string[], () => void, number][]) {
      wield(...n); expect(all(), n[0]).toHaveLength(0); go(); let most = 0, seen = 0; play(last, (c) => { most = Math.max(most, c.length); if (c.length) seen++; for (const q of c) expect(NIGHT).not.toContain(q[1]); }); expect(seen, n[0]).toBeGreaterThan(20); expect(most, n[0]).toBeLessThanOrEqual(200); play(0.5, () => {}); expect(all(), n[0]).toHaveLength(0);
    }
  });
  it('the split is lit cell by cell, near ones first, either way he faces', () => {
    for (const face of [1, -1] as const) { const h = wield(...LAW); Object.assign(h, { face, mkey: 'verdict', x: 500 }); M.L.cleftOpens(h, { mult: 3.4 } as never); const wide: number[] = []; play(0.24, (c) => { const xs = c.flatMap(([, , x, , w]) => [x, x + w]); wide.push(xs.length ? Math.max(...xs.map((x) => (x - 500) * face)) : 0); }); for (let i = 1; i < wide.length; i++) expect(wide[i]).toBeGreaterThanOrEqual(wide[i - 1]); expect(wide[2]).toBeLessThan(110); expect(wide.at(-1)!).toBeGreaterThan(230); expect(wide.at(-1)!).toBeLessThan(300); }
  });
  it('the locks: a rim of iron with 铁律 3 件; 判罪 runs along the shut ones, one after another, and is gone', () => {
    const m = (): Mon => ({ kind: 'golem', x: 340, y: 220, z: 0, w: 20, h: 50, hp: 9, maxHp: 9, state: 'idle', dead: false, fx: { feeble: { time: 9, age: 3 }, break: { time: 9, age: 3 } } }) as unknown as Mon, locks = (e: Mon): string => JSON.stringify(drawn(() => { M.N.drawLocks5(e, 0, 0); M.B.flush(M.G.g); }));
    wield(); const plain = locks(m()); wield(...LAW.slice(0, 3)); expect(locks(m())).not.toBe(plain); wield('判罪'); const e = m(), still = locks(e); expect(still).toBe(plain); M.L.judgeStrikes(e, 'atk1', 1); const first = locks(e); M.st.game.atime += 0.05; const second = locks(e); expect(new Set([still, first, second]).size).toBe(3); M.st.game.atime += 0.4; M.L.judgeGearTick(M.st.W.hero!); expect(locks(e)).toBe(still);
  });
});
