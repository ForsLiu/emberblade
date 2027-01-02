// BACKLOG 328 (docs/ART.md 骑士的史诗剑盾, 套装和史诗的特效·骑士的): each 史诗 剑盾 has a look of its own in hand, as tall as his own shield on a 圣骑士, and as an icon; what each does is drawn at
// every moment without a throw, nothing before or after, in no colour that belongs to the night.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';

/** Every rectangle filled, as [colour, x, y, w, h]. */
let rects: [string, number, number, number, number][] = [];
/** The colours of the last figure painted, and how many pixels of each. */
let inks = new Map<string, number>();
const ctx = (): unknown => { const own: Record<string, unknown> = { fillStyle: '', globalAlpha: 1 }; return new Proxy(own, { get: (t, k: string) => (k in t ? t[k] : k === 'fall' ? undefined : k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getTransform' ? () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }) : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => { rects.push([String(t.fillStyle), x, y, w, h]); } : k === 'putImageData' ? (im: { data: Uint8ClampedArray }) => { let n = 0; inks = new Map(); for (let i = 0; i < im.data.length; i += 4) { const c = '#' + [0, 1, 2].map((q) => im.data[i + q].toString(16).padStart(2, '0')).join(''); if (im.data[i + 3]) inks.set(c, (inks.get(c) ?? 0) + 1); } for (let i = 0; i < im.data.length; i += 4) n = (n * 31 + im.data[i] * 3 + im.data[i + 1] * 5 + im.data[i + 2] * 7 + im.data[i + 3]) % 1e9; rects.push(['picture', n, im.data.length, 0, 0]); } : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), G: await import('../../src/render/gearIcons'), K: await import('../../src/render/epicShields'), H: await import('../../src/render/held'), N: await import('../../src/logic/night'), Sh: await import('../../src/logic/shapes'), Si: await import('../../src/logic/sins'), O: { ...(await import('../../src/render/holyOutfit')), ...(await import('../../src/render/judgeOutfit')), ...(await import('../../src/render/dragonOutfit')) }, I: await import('../../src/logic/input'), hs: await import('../../src/render/heroSprite'), fx: await import('../../src/render/epicFx'), e: await import('../../src/logic/epics'), sa: await import('../../src/render/saint'), T: await import('../../src/logic/thunderFlaw') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const NAMES = ['星雹', '滚雷', '回力盾', '缺口'], NIGHT = ['#17142b', '#59e0d0'];
/** `name` in the hands of a 骑士 (null: the first 剑盾). */
function wield(name: string | null, branch: string | null = null, cls = 'knight'): void {
  const { W, save, game, newSave } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, newSave(cls)); save.lv = 40; save.branch = branch as never; game.atime = 1; M.T.resetThunderFlaw(); M.e.resetEpics();
  if (name) { save.bag.push({ id: W.D.equipment.findIndex((q) => q.name === name), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; }
  W.hero = { kind: 'hero', state: 'idle', x: 300, y: 220, z: 0, vx: 0, vy: 0, vz: 0, face: 1, mt: 0, st: 0, cast: 1, hp: 100, maxHp: 100, cds: {}, move: null, mkey: null, anim: 0, w: 20, h: 40 } as unknown as Hero;
}
const drawn = (f: () => void): typeof rects => { rects = []; f(); return rects; };
beforeEach(() => wield(null));

describe('the four 史诗 剑盾', () => {
  it('each its own, the shield as wide as the plain one and as tall as his own on a 圣骑士, the sword as long; none for the plain one, none for another class', () => {
    expect([M.K.epicSword(), M.K.epicShield()]).toEqual([null, null]); const looks = new Set<string>(), swords = new Set<string>();
    for (const n of NAMES) for (const b of [null, 'paladin']) {
      wield(n, b); const r = drawn(() => M.K.epicShield()!(0, b ? -14 : -18, 1, null, 0)), xs = r.flatMap(([, x, , w]) => [x, x + w]), ys = r.flatMap(([, , y, , h]) => [y, y + h]), s = drawn(() => M.K.epicSword()!()); expect(Math.max(...xs) - Math.min(...xs), n).toBeLessThanOrEqual(19); expect(Math.max(...xs) - Math.min(...xs), n).toBeGreaterThanOrEqual(15);
      expect(Math.max(...ys) - Math.min(...ys), n).toBe(b ? 30 : 18); expect(Math.max(...s.map(([, x, , w]) => x + w))).toBeLessThanOrEqual(32); for (const [c] of [...r, ...s]) expect(NIGHT).not.toContain(c); looks.add(JSON.stringify(r)); swords.add(JSON.stringify(s));
    }
    expect([looks.size, swords.size]).toEqual([8, 4]); wield('流星雨', null, 'swordsman'); expect(M.K.epicShield()).toBeNull();
  });
  it('缺口 lacks its upper right corner, lit for a moment after an interrupt; 滚雷 shakes after a bolt; the small one of 回力盾 is gone while it flies', () => {
    const look = (): typeof rects => drawn(() => M.K.epicShield()!(0, 0, 1, null, 0)), right = (r: typeof rects, up: boolean): number => Math.max(...r.filter(([, , y]) => (up ? y < -3 : y > 3)).map(([, x, , w]) => x + w));
    wield('缺口'); const dark = look(); expect(right(dark, true)).toBeLessThan(right(dark, false) - 3); M.T.flawBreak({ x: 340, y: 220, z: 0, h: 40, w: 20, kind: 'boss', dead: true, kb: 0 } as never); const lit = look(); expect(lit.some(([c]) => c === '#ffffff')).toBe(true); M.st.game.atime += 0.4; expect(JSON.stringify(look())).toBe(JSON.stringify(dark));
    wield('滚雷'); const still = JSON.stringify(look()); M.T.thunderBox('maul', M.st.W.hero!, [-62, 62, 25, 0, 40]); expect(JSON.stringify(look())).not.toBe(still); M.st.game.atime += 0.5; expect(JSON.stringify(look())).toBe(still);
    wield('回力盾'); const whole = JSON.stringify(look()); M.e.epicDone('bash'); expect(JSON.stringify(look())).not.toBe(whole);
  });
  it('on him, in every state, on every branch and as the 夜罚者: no throw, and not the picture of the plain one; the 夜罚者 has neither', () => {
    for (const b of [null, 'paladin', 'judge', 'dragon']) for (const n of NAMES) for (const [s, k] of [['idle', null], ['run', null], ['move', 'atk3'], ['move', 'roll'], ['down', null], ['charge', null], ['guard', null]] as const) {
      const pic = (w: string | null): string => { wield(w, b); const h = M.st.W.hero!; Object.assign(h, { state: s, mkey: k, mt: 0.12, move: k ? (k === 'roll' ? M.st.W.D.moves.roll : M.st.W.D.moves.knight.atk3) : null }); return JSON.stringify(drawn(() => M.hs.drawHero(h, 100, 200))); }; expect(pic(n), `${b} ${n} ${s} ${k}`).not.toBe(pic(null)); }
  });
  it('rolled up he still shows whose he is: the white cloth, the chain, the horns with it, as with the plain one', () => {
    const HORNS = ['#f0c09a']; const marks: [string, readonly string[]][] = [['paladin', ['#fffaf0', '#e9dfca']], ['judge', ['#7d92c4']], ['dragon', HORNS]];
    for (const [b, cols] of marks) { const rolled = (n: string | null): number => { wield(n, b); Object.assign(M.st.W.hero!, { state: 'move', mkey: 'roll', mt: 0.15, move: M.st.W.D.moves.roll }); M.hs.drawHero(M.st.W.hero!, 100, 200); return cols.reduce((v, c) => v + (inks.get(c) ?? 0), 0); }, plain = rolled(null); expect(plain, b).toBeGreaterThan(3); expect(rolled('缺口'), b).toBeGreaterThanOrEqual(plain * 0.8); }
  });
  it('the 夜罚者 has neither; a 龙骑士 has both on his back while his dragon is his shield or his drill', () => {
    const pics = (n: string | null, b: string, f: () => void): string => { wield(n, b); f(); M.st.game.atime += 1; return JSON.stringify(drawn(() => M.hs.drawHero(M.st.W.hero!, 100, 200))); };
    const turn = (): void => { const h = M.st.W.hero!; M.Si.setBox(100); h.mkey = 'avatar'; M.N.burstStep(h, M.st.W.D.skills.avatar as never, 1); h.mkey = null; expect(M.N.nightOn()).toBe(true); };
    expect(pics('缺口', 'judge', turn)).toBe(pics(null, 'judge', turn)); M.N.resetNight(); expect(pics('缺口', 'judge', () => {})).not.toBe(pics(null, 'judge', () => {})); for (const id of ['ward', 'drill'] as const) expect(pics('缺口', 'dragon', () => M.Sh.setShape(id)), id).not.toBe(pics(null, 'dragon', () => M.Sh.setShape(id)));
    wield('缺口', 'dragon'); expect(drawn(() => M.K.epicBack(0, 0)).length).toBeGreaterThan(20); wield(null, 'dragon'); expect(drawn(() => M.K.epicBack(0, 0))).toHaveLength(0);
  });
  it('as icons: twelve by twelve, each its own; a plain 剑盾 as before', () => {
    for (const L of Object.values(M.K.SHIELD_LOOK)) { expect(L.rows).toHaveLength(12); for (const r of L.rows) { expect(r).toHaveLength(12); for (const c of r) if (c !== '.') expect(Object.keys(L.col)).toContain(c); } }
    const pic = (fx?: string): string => { const c = (el() as { getContext: () => CanvasRenderingContext2D }).getContext(); return JSON.stringify(drawn(() => M.G.drawGearIcon(c, 'weapon', 4, { pic: 'shield', fx }))); };
    expect(new Set([undefined, ...Object.keys(M.K.SHIELD_LOOK)].map(pic)).size).toBe(11); expect(Object.keys(M.K.SHIELD_LOOK)).toEqual(['meteorRain', 'thunder', 'orbit', 'flaw', 'daybreak', 'matinBell', 'condemn', 'emptyBox', 'dragonTooth', 'kindling']); // (圣骑士's own: BACKLOG 338, 惩戒骑士's 339, 龙骑士's 340)
  });
});
describe('what they do', () => {
  it('星雹 and 回力盾 are drawn from the first moment to the last, nothing before or after, none of it the night\'s', () => {
    for (const [n, last] of [['星雹', 0.9], ['回力盾', 1.45]] as const) { wield(n); const all = (): typeof rects => drawn(() => { M.fx.drawEpicFloor(0); M.fx.drawEpicFx(0); }); expect(all()).toHaveLength(0); M.e.epicDone('bash'); let most = 0; for (let t = 0; t < last; t += 1 / 60) { M.e.epicTick(1 / 60); const r = all(); most = Math.max(most, r.length); for (const [c] of r) expect(NIGHT).not.toContain(c); } expect(most, n).toBeGreaterThan(5); for (let t = 0; t < 0.6; t += 1 / 60) M.e.epicTick(1 / 60); expect(all(), n).toHaveLength(0); }
  });
  it('缺口\'s print of a rim at every moment', () => { for (let k = 0; k <= 1; k += 0.1) expect(drawn(() => M.sa.drawGash({ t: 'gash', x: 100, y: 200, z: 30, face: 1, life: k * 0.35, max: 0.35, rim: true } as never, 0)).length).toBeGreaterThan(20); });
});
