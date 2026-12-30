// BACKLOG 292 (docs/ART.md 刺客的史诗武器, 套装和史诗的特效·刺客的): each 史诗 匕首 has a look of its own in either hand, on the ends of a bow and as an icon; what each
// does is drawn at every moment without a throw, nothing before or after, in no colour that belongs to the night.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';

/** Every rectangle filled, as [colour, x, y, w, h]. */
let rects: [string, number, number, number, number][] = [];
const ctx = (): unknown => { const own: Record<string, unknown> = { fillStyle: '', globalAlpha: 1 }; return new Proxy(own, { get: (t, k: string) => (k in t ? t[k] : k === 'fall' ? undefined : k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => { rects.push([String(t.fillStyle), x, y, w, h]); } : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), G: await import('../../src/render/gearIcons'), K: await import('../../src/render/epicKnives'), H: await import('../../src/render/hunterOutfit'), hs: await import('../../src/render/heroSprite'), fx: await import('../../src/render/epicFx'), e: await import('../../src/logic/epics'), sa: await import('../../src/render/saint'), T: await import('../../src/logic/thunderFlaw') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const NAMES = ['星钉', '旱雷', '燕子', '袖里刀'], NIGHT = ['#17142b', '#59e0d0'];
/** `name` in the hands of a 刺客 (null: the first 匕首). */
function wield(name: string | null, branch: string | null = null, cls = 'assassin'): void {
  const { W, save, game, newSave } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, newSave(cls)); save.lv = 40; save.branch = branch as never; game.atime = 1; M.T.resetThunderFlaw(); M.e.resetEpics();
  if (name) { save.bag.push({ id: W.D.equipment.findIndex((q) => q.name === name), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; }
  W.hero = { kind: 'hero', state: 'idle', x: 300, y: 220, z: 0, vx: 0, vy: 0, vz: 0, face: 1, mt: 0, st: 0, cast: 1, hp: 100, maxHp: 100, cds: {}, move: null, mkey: null, anim: 0, w: 20, h: 40 } as unknown as Hero;
}
const drawn = (f: () => void): typeof rects => { rects = []; f(); return rects; };
beforeEach(() => wield(null));

describe('the four 史诗 匕首', () => {
  it('each its own, the other hand\'s a shade of it, about as long as the plain ones; none for the plain ones, none for another class', () => {
    expect(M.K.epicKnife()).toBeNull(); expect(M.K.epicEnds()).toBeUndefined(); const looks: string[] = [], ends: string[] = [];
    for (const n of NAMES) for (const far of [false, true]) {
      wield(n); M.st.W.hero!.state = 'move'; /* 袖里刀 is out only for a blow */ const r = drawn(() => M.K.epicKnife()!(far)); expect(r.length, n).toBeGreaterThanOrEqual(4); const tip = Math.max(...r.map(([, x, , w]) => x + w)); expect(tip, n).toBeGreaterThanOrEqual(11); expect(tip, n).toBeLessThanOrEqual(14); looks.push(JSON.stringify(r));
      if (!far) { const q = drawn(() => M.K.epicEnds()!(far)); expect(Math.max(...q.map(([, x, , w]) => x + w)), n).toBeLessThanOrEqual(7); ends.push(JSON.stringify(q)); }
    }
    expect(new Set(looks).size).toBe(8); expect(new Set(ends).size).toBe(4);
    wield('流星雨', null, 'swordsman'); expect(M.K.epicKnife()).toBeNull();
  });
  it('a 猎人\'s are bound to both ends of the bow, the wood and string as they are; a bow drawn for anybody else has the plain ones', () => {
    wield('燕子', 'hunter'); const plain = drawn(() => M.H.longBow()), own = drawn(() => M.H.longBow(0, false, M.K.epicEnds())); expect(JSON.stringify(own)).not.toBe(JSON.stringify(plain)); const wood = plain.filter(([c]) => c === '#9a7044'); expect(own.filter(([c]) => c === '#9a7044')).toEqual(wood);
  });
  it('袖里刀 at rest lies along the forearm, nothing out of the fist; out for a blow only the straps are left there; no other has any of it', () => {
    wield('袖里刀'); const reach = (r: typeof rects): number => Math.max(...r.map(([, x, , w]) => x + w)), arm = (): typeof rects => drawn(() => M.K.sleeveBlade([10, -20], [4, -14], false)); expect(reach(drawn(() => M.K.epicKnife()!()))).toBeLessThanOrEqual(2); expect(reach(arm())).toBeGreaterThan(8); const rest = arm().length;
    M.st.W.hero!.state = 'move'; expect(reach(drawn(() => M.K.epicKnife()!()))).toBeGreaterThanOrEqual(11); expect(arm().length).toBeLessThan(rest); wield('燕子'); expect(arm()).toHaveLength(0);
  });
  it('a 毒牙\'s drop leaves the fork of 燕子 open', () => { wield('燕子', 'venom'); const [, y] = M.K.dropAt()!; expect(y + 3).toBeLessThanOrEqual(-2); wield('袖里刀', 'venom'); expect(M.K.dropAt()).toBeNull(); M.st.W.hero!.state = 'move'; expect(M.K.dropAt()).not.toBeNull(); });
  it('袖里刀 is all light for a moment after an interrupt', () => { wield('袖里刀'); const dark = JSON.stringify(drawn(() => M.K.epicKnife()!())); M.T.flawBreak({ x: 340, y: 220, z: 0, h: 40, w: 20, kind: 'boss', dead: true, kb: 0 } as never); const lit = drawn(() => M.K.epicKnife()!()); expect(JSON.stringify(lit)).not.toBe(dark); expect(lit.some(([c]) => c === '#ffffff')).toBe(true); M.st.game.atime += 0.3; expect(JSON.stringify(drawn(() => M.K.epicKnife()!()))).toBe(dark); });
  it('on him, in every state, on every branch: no throw, and not the picture of the plain ones', () => {
    for (const b of [null, 'raven', 'venom', 'hunter']) for (const n of NAMES) for (const [s, k] of [['idle', null], ['run', null], ['move', 'atk3'], ['move', 'roll'], ['down', null]] as const) { wield(n, b); const h = M.st.W.hero!; Object.assign(h, { state: s, mkey: k, mt: 0.12, move: k ? (k === 'roll' ? M.st.W.D.moves.roll : M.st.W.D.moves.assassin.atk3) : null }); expect(() => M.hs.drawHero(h, 100, 200), `${b} ${n} ${s} ${k}`).not.toThrow(); }
  });
  it('as icons: twelve by twelve, each its own; a plain 匕首 as before', () => {
    for (const L of Object.values(M.K.KNIFE_LOOK)) { expect(L.rows).toHaveLength(12); for (const r of L.rows) { expect(r).toHaveLength(12); for (const c of r) if (c !== '.') expect(Object.keys(L.col)).toContain(c); } }
    const pic = (fx?: string): string => { const c = (el() as { getContext: () => CanvasRenderingContext2D }).getContext(); return JSON.stringify(drawn(() => M.G.drawGearIcon(c, 'weapon', 4, { pic: 'daggers', fx }))); };
    expect(new Set([undefined, ...Object.keys(M.K.KNIFE_LOOK)].map(pic)).size).toBe(11); expect(Object.keys(M.K.KNIFE_LOOK)).toEqual(['meteorRain', 'thunder', 'orbit', 'flaw', 'shadowFang', 'darkAlley', 'scorpion', 'medicineJar', 'starChaser', 'castNet']); // (影舞者's own: BACKLOG 300)
  });
});
describe('what they do', () => {
  it('星钉 and 燕子 are drawn from the first moment to the last, nothing before or after, none of it the night\'s', () => {
    for (const [n, last] of [['星钉', 1.05], ['燕子', 1.6]] as const) { wield(n); const all = (): typeof rects => drawn(() => { M.fx.drawEpicFloor(0); M.fx.drawEpicFx(0); }); expect(all()).toHaveLength(0); M.e.epicDone('sweep'); let most = 0; for (let t = 0; t < last; t += 1 / 60) { M.e.epicTick(1 / 60); const r = all(); most = Math.max(most, r.length); for (const [c] of r) expect(NIGHT).not.toContain(c); } expect(most, n).toBeGreaterThan(5); for (let t = 0; t < 0.6; t += 1 / 60) M.e.epicTick(1 / 60); expect(all(), n).toHaveLength(0); }
  });
  it('袖里刀\'s thin cross at every moment', () => { for (let k = 0; k <= 1; k += 0.1) expect(() => M.sa.drawGash({ t: 'gash', x: 100, y: 200, z: 30, face: 1, life: k * 0.35, max: 0.35, cross: true } as never, 0)).not.toThrow(); });
});
