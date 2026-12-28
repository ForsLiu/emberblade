// BACKLOG 257 (docs/ART.md 魔法师的史诗武器, 套装和史诗的特效·魔法师的): each 史诗 法杖 has a look of its own in the hand and as an icon, its crystal's three
// lights still tell how many are lit; what each does is drawn at every moment without a throw, in no colour that belongs to the night.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';

/** Every rectangle filled, as [colour, x, y, w, h]. */
let rects: [string, number, number, number, number][] = [];
const ctx = (): unknown => { const own: Record<string, unknown> = { fillStyle: '', globalAlpha: 1 }; return new Proxy(own, { get: (t, k: string) => (k in t ? t[k] : k === 'fall' ? undefined : k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => { rects.push([String(t.fillStyle), x, y, w, h]); } : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), G: await import('../../src/render/gearIcons'), S: await import('../../src/render/epicStaffs'), m: await import('../../src/render/mage'), c: await import('../../src/logic/crystal'), fx: await import('../../src/render/epicFx'), e: await import('../../src/logic/epics'), sa: await import('../../src/render/saint'), P: await import('../../src/render/pix'), g: await import('../../src/render/gfx') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const NAMES = ['星尘', '晴雷', '行星', '哑钟'];
/** `name` in the hand of a 魔法师 (null: the first 法杖). */
function wield(name: string | null): void {
  const { W, save, game, newSave } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, newSave('mage')); save.lv = 40; game.atime = 1;
  if (name) { save.bag.push({ id: W.D.equipment.findIndex((q) => q.name === name), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; }
  W.hero = { kind: 'hero', state: 'idle', x: 300, y: 220, z: 0, vx: 0, vy: 0, vz: 0, face: 1, mt: 0, st: 0, cast: 1, hp: 100, maxHp: 100, cds: {}, move: null, mkey: null } as unknown as Hero;
}
const drawn = (f: () => void): typeof rects => { rects = []; f(); return rects; };
beforeEach(() => wield(null));

describe('the four 史诗 法杖', () => {
  it('each unlike the plain one and the others, about as long', () => {
    const looks = [null, ...NAMES].map((n) => { wield(n); const r = drawn(() => M.m.drawStaff()); expect(r.length, String(n)).toBeGreaterThan(5); expect(Math.max(...r.map(([, x, , w]) => x + w)), String(n)).toBeLessThanOrEqual(38); return JSON.stringify(r); });
    expect(new Set(looks).size).toBe(5);
  });
  it('哑钟\'s bell hangs down the screen however the staff is held, all inside the sprite\'s own picture', () => {
    wield('哑钟'); for (const face of [1, -1]) for (const deg of [-90, -60, 0, 45, 90, 180]) { const p = new M.P.Pix(136, 124, 68, 62); M.g.drawTo(p as unknown as CanvasRenderingContext2D, () => { p.scale(face, 1); p.rotate((deg * Math.PI) / 180); M.m.drawStaff(); });
      const a = (deg * Math.PI) / 180, hx = 68 + face * Math.cos(a) * 27, hy = 62 + Math.sin(a) * 27, near = (dy: number): number => { let n = 0; for (let x = -14; x <= 14; x++) if (p.data[Math.round(hy + dy) * 136 + Math.round(hx) + x]) n++; return n; }; expect(near(8), `${face} ${deg}`).toBeGreaterThanOrEqual(5); }
  });
  it('three lights that come on one after another', () => {
    for (const n of NAMES) { wield(n); const dark = [0, 1, 2, 3].map((lit) => { M.c.setCrystal(lit); return drawn(() => M.m.drawStaff()).filter(([c]) => c === '#2d3f7c').length; }); expect(dark, n).toEqual([3, 2, 1, 0]); } M.c.setCrystal(0);
  });
  it('nothing drawn later hides them: in the sprite, the staff held upright as he stands, each light more changes the picture and a full one shows three', () => {
    for (const n of NAMES) for (const face of [1, -1]) for (const deg of [-95, -85, -60, 0, 150, 170, 180]) { wield(n); const pics = [0, 1, 2, 3].map((lit) => { M.c.setCrystal(lit); const p = new M.P.Pix(136, 124, 68, 62); M.g.drawTo(p as unknown as CanvasRenderingContext2D, () => { p.scale(face, 1); p.rotate((deg * Math.PI) / 180); M.m.drawStaff(); }); return p.data.slice(); });
      for (const k of [1, 2, 3]) { let d = 0; pics[k].forEach((v, i) => { if (v !== pics[k - 1][i]) d++; }); expect(d, `${n} ${face} ${deg} ${k}`).toBeGreaterThanOrEqual(3); } } M.c.setCrystal(0);
  });
  it('as icons: twelve by twelve, each its own; a plain 法杖 as before', () => {
    for (const L of Object.values(M.S.STAFF_LOOK)) { expect(L.head).toHaveLength(6); for (const r of L.head) { expect(r).toHaveLength(12); for (const c of r) if (c !== '.') expect(Object.keys(L.col)).toContain(c); } }
    const pic = (fx?: string): string => { const c = (el() as { getContext: () => CanvasRenderingContext2D }).getContext(); return JSON.stringify(drawn(() => M.G.drawGearIcon(c, 'weapon', 4, { pic: 'staff', fx }))); };
    expect(new Set([undefined, ...Object.keys(M.S.STAFF_LOOK)].map(pic)).size).toBe(11); expect(Object.keys(M.S.STAFF_LOOK)).toEqual(['meteorRain', 'thunder', 'orbit', 'flaw', 'threePhase', 'rod', 'chorusOrb', 'guideLamp', 'hourglass', 'seashell']); // (元素师's, 召唤师's, 奇术师's own: BACKLOG 266–268)
  });
});
describe('what they do', () => {
  it('星尘 and 行星 are drawn from the first moment to the last, nothing before or after', () => {
    for (const [n, last] of [['星尘', 0.9], ['行星', 1.6]] as const) { wield(n); M.e.resetEpics(); const all = (): number => drawn(() => { M.fx.drawEpicFloor(0); M.fx.drawEpicFx(0); }).length; expect(all()).toBe(0); M.e.epicDone('gust'); let most = 0; for (let t = 0; t < last; t += 1 / 60) { M.e.epicTick(1 / 60); most = Math.max(most, all()); } expect(most, n).toBeGreaterThan(5); for (let t = 0; t < 0.5; t += 1 / 60) M.e.epicTick(1 / 60); expect(all(), n).toBe(0); }
  });
  it('哑钟\'s ripples at every moment', () => { for (let k = 0; k <= 1; k += 0.1) expect(() => M.sa.drawGash({ t: 'gash', x: 100, y: 200, z: 30, face: 1, life: k * 0.35, max: 0.35, bell: true } as never, 0)).not.toThrow(); });
});
