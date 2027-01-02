// BACKLOG 340 (docs/ART.md 龙牙, 火种, 套装和史诗的特效·骑士的): the two 剑盾 in hand and as pictures, the furnace that leaps; the fire in her teeth, the bell, the tooth on its way and the fire that goes off at every moment without a throw, nothing
// before or after, no colour of the night's; how many strokes at most.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';

let calls: [string, string, number, number, number, number][] = [];
const ctx = (): unknown => { const own: Record<string, unknown> = { fillStyle: '', strokeStyle: '', globalAlpha: 1 }; return new Proxy(own, { get: (t, k: string) => (k in t ? t[k] : k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : ['fillRect', 'fill', 'stroke', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse'].includes(k) ? (x: number | { all: number[][] } = 0, y = 0, w = 0, h = 0) => { if (typeof x === 'object') { for (const [u, v, a, b] of x.all) calls.push([k, String(t.fillStyle), u, v, a, b]); return; } calls.push([k, String(k === 'stroke' ? t.strokeStyle : t.fillStyle), x, y, w, h]); } : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), K: await import('../../src/render/epicShields'), R: await import('../../src/render/dragonGear'), L: await import('../../src/logic/dragonGear'), S: await import('../../src/logic/shapes'), C: await import('../../src/logic/sets') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('Path2D', class { all: number[][] = []; rect(...q: number[]): void { this.all.push(q); } }); vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const NIGHT = ['#17142b', '#59e0d0', '#5fd0e0'];
function wield(...names: string[]): Hero {
  const { W, save, game, newSave } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, newSave('knight')); save.lv = 40; save.branch = 'dragon'; game.atime += 30; W.ents = []; M.S.resetShapes(); M.st.hooks.writeSave = () => {};
  for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; }
  return (W.hero = { kind: 'hero', team: 0, state: 'idle', x: 300, y: 220, z: 0, vx: 0, vy: 0, vz: 0, face: 1, mt: 0, st: 0, cast: 1, hp: 100, maxHp: 100, cds: {}, move: null, mkey: null, anim: 0, w: 20, h: 40 } as unknown as Hero);
}
const drawn = (f: () => void): typeof calls => { calls = []; f(); return calls; }, all = (): typeof calls => drawn(() => { M.R.drawDragonFloor(0); M.R.drawDragonGear(0); });
/** Every frame for `s` s. */
const play = (s: number, seen: (c: typeof calls) => void): void => { const h = M.st.W.hero!; for (let t = 0; t < s; t += 1 / 60) { M.st.game.atime += 1 / 60; M.L.dragonGearTick(h, 1 / 60); seen(all()); } };
const RED = ['红鳞的胸甲', '红鳞的护腿', '红鳞的角盔', '红鳞的爪靴', '红鳞的手甲'], REINS = ['缰绳的皮环', '缰绳的铃坠', '缰绳的扣戒'];
beforeEach(() => { wield(); });

describe('the two in hand', () => {
  const look = (wide = 1): typeof calls => drawn(() => M.K.epicShield()!(0, -14, wide, null, 0));
  it('each as wide and as high as the others of his; its own sword and its own picture, at every turn of it', () => {
    const pics = new Set<string>(); for (const n of ['龙牙', '火种', '缺口']) { wield(n); const r = look(), s = drawn(() => M.K.epicSword()!()), xs = r.flatMap(([, , x, , w]) => [x, x + w]), ys = r.flatMap(([, , , y, , q]) => [y, y + q]); expect(Math.max(...xs) - Math.min(...xs), n).toBeLessThanOrEqual(19); expect(Math.max(...xs) - Math.min(...xs), n).toBeGreaterThanOrEqual(15); expect(Math.max(...ys) - Math.min(...ys), n).toBe(18); expect(Math.max(...s.map(([, , x, , w]) => x + w)), n).toBeLessThanOrEqual(32); for (const c of [...r, ...s]) expect(NIGHT).not.toContain(c[1]); pics.add(JSON.stringify([r, s])); } expect(pics.size).toBe(3);
    for (const n of ['龙牙', '火种']) { wield(n); for (const w of [0.2, 0.5, 0.7, 1, 1.3]) { expect(look(w).length).toBeGreaterThan(8); for (const q of look(w)) { expect(q[4], `${n} ${w}`).toBeGreaterThan(0); expect(q[5], `${n} ${w}`).toBeGreaterThan(0); } } }
  });
  it('their pictures as equipment: twelve rows of twelve, every sign of them with its colour', () => { for (const k of ['dragonTooth', 'kindling']) { const L = M.K.SHIELD_LOOK[k]; expect(L.rows).toHaveLength(12); for (const r of L.rows) { expect(r, k).toHaveLength(12); for (const c of r) if (c !== '.') expect(L.col[c], `${k} ${c}`).toBeTruthy(); } } });
});

describe('at work', () => {
  const quiet = (c: typeof calls): void => { for (const q of c) expect(NIGHT).not.toContain(q[1]); };
  it.each(['free', 'ward', 'drill', 'wing', 'mount'] as const)('the fire in her teeth and the bell as %s: seen while they last, either way he faces, and gone', (id) => {
    for (const face of [1, -1]) { const h = wield(...RED, ...REINS); h.face = face; M.S.setShape(id); expect(all()).toHaveLength(0); M.L.scalesGuard(h); let most = 0, seen = 0; play(7.9, (c) => { most = Math.max(most, c.length); if (c.length) seen++; quiet(c); }); if (id !== 'free' /* (she is not at his shoulder in this test) */) expect(seen).toBeGreaterThan(360); expect(most).toBeLessThan(80); play(0.3, () => {}); expect(all()).toHaveLength(0); M.L.gearSwap(h); expect(all().length).toBeGreaterThan(4); play(2.1, quiet); expect(all()).toHaveLength(0); M.L.gearSwap(h); M.L.reinsFree('dragonBreath'); expect(all().length).toBeGreaterThan(8); play(0.5, quiet); expect(all()).toHaveLength(0); }
  });
  it('the tooth flies the way he looks and is gone; a fire that goes off is a ball, then bits, then nothing', () => {
    for (const face of [1, -1]) { const h = wield('龙牙'); h.face = face; M.L.gearSwap(h); const far: number[] = []; play(0.45, (c) => { quiet(c); if (c.length) far.push(Math.max(...c.map(([, , x, , w]) => (face > 0 ? x + w - 300 : 300 - x)))); }); expect(far.at(-1)!).toBeGreaterThan(200); expect(far[3]).toBeLessThan(90); play(0.3, () => {}); expect(all()).toHaveLength(0); }
    const h = wield('火种'), m = { kind: 'golem', x: 360, y: 220, z: 0, w: 20, h: 50, hp: 9, maxHp: 9, state: 'idle', dead: false, remove: false, fx: { burn: { time: 9, age: 1, n: 0, src: 'pet', per: 0, pow: 1 } } } as never; M.L.artStrikes(m, 'dragonRush', h.cast); let seen = 0, most = 0; play(0.6, (c) => { quiet(c); if (c.length) seen++; most = Math.max(most, c.length); }); expect(seen).toBeGreaterThan(18); expect(most).toBeLessThan(80); expect(all()).toHaveLength(0);
  });
  it('the wind behind him with 缰绳, as he runs with wings or on her back; not on foot, not without', () => { for (const [l, id, on] of [[REINS, 'wing', true], [REINS, 'mount', true], [REINS, 'drill', false], [[], 'mount', false]] as const) { const h = wield(...l); M.S.setShape(id); Object.assign(h, { state: 'run', vx: 200 }); expect(all().length > 0, id).toBe(on); } });
});
