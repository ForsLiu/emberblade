// BACKLOG 338 (docs/ART.md 曙光, 晨钟, 套装和史诗的特效·骑士的): the two 剑盾 in hand, the lamp by the stages, the clapper that swings when it has rung; the columns, the bell's waves and the wax at every moment without a throw, nothing
// before or after, no colour of the night's, no bent light; how many strokes at most.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';

let calls: [string, string, number, number, number, number][] = [];
const ctx = (): unknown => { const own: Record<string, unknown> = { fillStyle: '', strokeStyle: '', globalAlpha: 1 }; return new Proxy(own, { get: (t, k: string) => (k in t ? t[k] : k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : ['fillRect', 'fill', 'stroke', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse'].includes(k) ? (x = 0, y = 0, w = 0, h = 0) => { calls.push([k, String(k === 'stroke' ? t.strokeStyle : t.fillStyle), x, y, w, h]); } : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), K: await import('../../src/render/epicShields'), R: await import('../../src/render/paladinGear'), L: await import('../../src/logic/paladinGear'), H: await import('../../src/logic/holy') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('Path2D', class { rect(): void {} }); vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const NIGHT = ['#17142b', '#59e0d0'];
function wield(...names: string[]): Hero {
  const { W, save, game, newSave } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, newSave('knight')); save.lv = 40; save.branch = 'paladin'; game.atime = 1; W.ents = []; M.H.resetHoly();
  for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; } M.st.hooks.writeSave = () => {};
  return (W.hero = { kind: 'hero', team: 0, state: 'idle', x: 300, y: 220, z: 0, vx: 0, vy: 0, vz: 0, face: 1, mt: 0, st: 0, cast: 1, hp: 100, maxHp: 100, cds: {}, move: null, mkey: null, anim: 0, w: 20, h: 40 } as unknown as Hero);
}
const drawn = (f: () => void): typeof calls => { calls = []; f(); return calls; };
const all = (): typeof calls => drawn(() => { M.R.drawPaladinFloor(0); M.R.drawPaladinGear(0); });
/** From `t0` on, every frame for `s` s. */
const play = (s: number, seen: (c: typeof calls) => void): void => { const h = M.st.W.hero!; for (let t = 0; t < s; t += 1 / 60) { M.st.game.atime += 1 / 60; M.L.paladinGearTick(h); seen(all()); } };
beforeEach(() => { wield(); });

describe('the two in hand', () => {
  const look = (wide = 1): typeof calls => drawn(() => M.K.epicShield()!(0, -14, wide, null, 0));
  it('each as wide as the others, as tall as his own; its own sword and its own picture', () => {
    const pics = new Set<string>(); for (const n of ['曙光', '晨钟', '缺口']) { wield(n); const r = look(), s = drawn(() => M.K.epicSword()!()), xs = r.flatMap(([, , x, , w]) => [x, x + w]), ys = r.flatMap(([, , , y, , q]) => [y, y + q]); expect(Math.max(...xs) - Math.min(...xs), n).toBeLessThanOrEqual(19); expect(Math.max(...xs) - Math.min(...xs), n).toBeGreaterThanOrEqual(15); expect(Math.max(...ys) - Math.min(...ys), n).toBe(30); expect(Math.max(...s.map(([, , x, , w]) => x + w))).toBeLessThanOrEqual(32); for (const c of [...r, ...s]) expect(NIGHT).not.toContain(c[1]); pics.add(JSON.stringify([r, s])); } expect(pics.size).toBe(3);
    for (const n of ['曙光', '晨钟']) { wield(n); for (const w of [0.2, 0.5, 0.7, 1, 1.3]) expect(look(w).length).toBeGreaterThan(10); }
  });
  it('曙光: another picture with each stage; seven rays', () => { wield('曙光'); const l = [0, 1, 2, 3].map((n) => { M.H.setStages(n); return JSON.stringify(look()); }); expect(new Set(l).size).toBe(4); expect(calls.every(([k]) => k === 'fillRect')).toBe(true); });
  it('晨钟: still, then the clapper swings for a while after it has rung', () => { const h = wield('晨钟'), still = JSON.stringify(look()); M.L.bellRings(h); M.st.game.atime += 0.05; expect(JSON.stringify(look())).not.toBe(still); M.st.game.atime += 0.6; M.L.paladinGearTick(h); expect(JSON.stringify(look())).toBe(still); });
});

describe('at work', () => {
  it('曙光, 晨钟, 烛台: seen from the first moment to the last, nothing before or after; straight, or flat on the floor', () => {
    for (const [n, go, last] of [[['曙光'], () => M.L.stagesRise(3), 0.9], [['晨钟'], () => M.L.bellRings(M.st.W.hero!), 0.55], [['烛台的蜡泪镯', '烛台的灯芯坠', '烛台的铜托戒'], () => { M.L.spillMore(20); M.L.spillOut(M.st.W.hero!); }, 0.55]] as [string[], () => void, number][]) {
      wield(...n); expect(all(), n[0]).toHaveLength(0); go(); let most = 0, seen = 0; play(last, (c) => { most = Math.max(most, c.length); if (c.length) seen++; for (const q of c) { expect(NIGHT).not.toContain(q[1]); expect(['quadraticCurveTo', 'bezierCurveTo', 'arc']).not.toContain(q[0]); } }); expect(seen, n[0]).toBeGreaterThan(20); expect(most, n[0]).toBeLessThanOrEqual(150); play(0.3, () => {}); expect(all(), n[0]).toHaveLength(0);
    }
  });
});
