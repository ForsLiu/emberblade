// BACKLOG 313b (docs/ART.md 旧职业的画面小处（M11）): the mark on all sixteen; the 猎人's 捕兽夹; the scarf of a 刺客 at rest; a boss jolted by his 匕首, a small one out from behind him; the 飞刀; who is in the smoke; the poison on a boss.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, KnifeProj, Mon } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

type R = [string, number, number, number, number, number];
let rects: R[] = [], discs: [number, number, number, number, number, number][] = [], style = '', alpha = 1, drawn: number[] = [], said: string[] = [];
class Path { d: [number, number, number, number][] = []; rect(): void {} moveTo(): void {} lineTo(): void {} ellipse(x: number, y: number, a: number, b: number): void { this.d.push([x, y, a, b]); } }
let g0: Path = new Path();
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? alpha : k === 'canvas' ? {} : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => { rects.push([style, x, y, w, h, alpha]); } : k === 'drawImage' ? () => { drawn.push(alpha); } : k === 'fillText' ? (t: string) => { said.push(t); } : k === 'measureText' ? () => ({ width: 10 }) : k === 'beginPath' ? () => { g0 = new Path(); } : k === 'ellipse' ? (x: number, y: number, a: number, b: number) => { g0.ellipse(x, y, a, b); }
  : k === 'fill' ? (p?: Path) => { const id = Math.random(); for (const q of (p ?? g0).d) discs.push([...q, alpha, id]); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'globalAlpha') alpha = v as number; if (k === 'fillStyle') style = String(v); return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), C: await import('../../src/logic/combat'), fx: await import('../../src/logic/fx'), T: await import('../../src/render/twitch'), K: await import('../../src/render/knives'), sm: await import('../../src/logic/smoke'), I: await import('../../src/logic/statusInfo'), mob: await import('../../src/render/monsterSprites'), V: await import('../../src/logic/venom'), F: await import('../../src/render/venomFx'), H: await import('../../src/render/hud') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', Path); M = await load(); });
beforeEach(() => { const { st, D } = M; st.W.D = D.clone(D.DEFAULT_DATA); st.game.atime += 5; Object.assign(st.W, { ents: [], projs: [], nums: [], hero: null }); M.sm.resetSmoke(); alpha = 1; });
const as = (cls: string, branch: string | null): void => { Object.assign(M.st.save, M.st.newSave(cls as never), { branch, lv: 40 }); };
let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => (M.st.W.hero = { kind: 'hero', team: 0, state: 'idle', x: 240, y: 224, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hitDone: new Set(), once: new Set(), hp: 100, maxHp: 100, cds: {}, ...over } as unknown as Hero);
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const pass = (s = 1 / 60): void => { M.st.game.atime += s; M.gfx.frame.n++; };
/** Pixels of the mark on the chest: its two colours in the biggest group between neck and belt. */
function star(p: Pix): number { const a = pixel('#ffd36b'), b = pixel('#fff6d8'); let n = 0; for (let y = -31; y <= -8; y++) for (let x = -9; x <= 14; x++) { const v = p.data[(y + p.oy) * p.w + x + p.ox]; if (v === a || v === b) n++; } return n; }
const WHO: [string, string | null][] = [['swordsman', null], ['swordsman', 'blood'], ['swordsman', 'rune'], ['swordsman', 'saint'], ['gunner', null], ['gunner', 'cannon'], ['gunner', 'clock'], ['gunner', 'pistol'], ['mage', null], ['mage', 'element'], ['mage', 'summon'], ['mage', 'chrono'], ['assassin', null], ['assassin', 'raven'], ['assassin', 'venom'], ['assassin', 'hunter']];
const atk1 = (cls: string, br: string | null): MoveSpec => { const m = M.st.W.D.moves as unknown as Record<string, unknown>, A = (m[cls] ?? m) as unknown as Record<string, MoveSpec>; return br === 'hunter' ? A.bow1 : A.atk1; };

describe('the mark on the chest', () => {
  it.each(WHO)('%s %s', (cls, br) => {
    as(cls, br); const out: Record<string, number[]> = { idle: [], walk: [], run: [], atk1: [] };
    for (let i = 0; i < 8; i++) { pass(0.1); out.idle.push(star(paint(hero({ anim: i * 0.1 })))); out.walk.push(star(paint(hero({ state: 'walk', vx: 90, anim: i * 0.1 })))); out.run.push(star(paint(hero({ state: 'run', vx: 170, anim: i * 0.1 })))); }
    const d = atk1(cls, br); for (let t = 0; t < (d?.dur ?? 0); t += 0.04) out.atk1.push(star(paint(hero({ state: 'move', mkey: 'atk1', move: d, mt: t }))));
    for (const n of [...out.idle, ...out.walk, ...out.run]) expect(n, JSON.stringify(out)).toBeGreaterThanOrEqual(br === 'cannon' ? 7 : 11); // (thirteen all told; a 重炮手's breastplate leaves a little less, as ever: gunnerSame238)
    expect(Math.max(...out.atk1)).toBeGreaterThanOrEqual(8); expect(out.atk1.filter((n) => n >= 5).length, JSON.stringify(out.atk1)).toBeGreaterThanOrEqual(out.atk1.length * 0.5);
  });
  it('the 猎人 at a 满弓, aiming, down on one knee at a trap: all of it', () => {
    as('assassin', 'hunter'); const A = M.st.W.D.moves.assassin, K = M.st.W.D.skills, all: number[] = [];
    for (const [key, d] of [['atk3', A.bow3], ['beartrap', K.beartrap]] as const) for (let t = 0; t < d.dur; t += 0.05) all.push(star(paint(hero({ state: 'move', mkey: key, move: d as MoveSpec, mt: t }))));
    for (let t = 0; t < 1; t += 0.1) all.push(star(paint(hero({ state: 'charge', mkey: 'fullDraw', st: t })))); expect(all.length).toBeGreaterThan(20); expect(Math.min(...all), JSON.stringify(all)).toBeGreaterThanOrEqual(11);
  });
});

describe('the 刺客 at rest', () => {
  /** Pixels of the colours `c` behind his back (left of the arm and the 匕首), and how far they reach. */
  const behind = (p: Pix, c: string[]): number[] => { const l = c.map(pixel), xs: number[] = []; for (let y = -34; y < -8; y++) for (let x = -40; x < -9; x++) if (l.includes(p.data[(y + p.oy) * p.w + x + p.ox])) xs.push(-x); return xs; };
  it.each([[null, ['#ff7a3a', '#e8551f']], ['venom', ['#ff7a3a', '#e8551f']], ['raven', ['#535f96', '#343d6c', '#9c2f14']]] as const)('%s: the scarf\'s tails hang out behind him, at least 5 px of them, and stir', (br, cols) => {
    as('assassin', br); const seen = new Set<string>(); for (let i = 0; i < 24; i++) { pass(0.15); const xs = behind(paint(hero()), [...cols]); expect(xs.length).toBeGreaterThanOrEqual(8); expect(Math.max(...xs) - 9).toBeGreaterThanOrEqual(5); seen.add(`${xs.length} ${Math.max(...xs)}`); } expect(seen.size).toBeGreaterThan(3);
  });
  it('the 猎人\'s 捕兽夹: 8 px of iron out behind the cloak', () => { as('assassin', 'hunter'); const p = paint(hero()), xs: number[] = [], l = ['#c9ced8', '#8a8f9c'].map(pixel); for (let y = -16; y < -2; y++) for (let x = -20; x < -4; x++) if (l.includes(p.data[(y + p.oy) * p.w + x + p.ox])) xs.push(x); expect(Math.max(...xs) - Math.min(...xs) + 1).toBeGreaterThanOrEqual(8); });
});

describe('what he strikes', () => {
  const mon = (kind: string, x: number, bid?: string): Mon => { const m = M.C.makeMon(kind as 'boss', x, 224, bid); Object.assign(m, { state: 'idle', st: 0, inv: 0, flash: 0, hp: 1e6, maxHp: 1e6 }); M.st.W.ents.push(m); return m; };
  const stab = (key: 'atk1' | 'atk2' | 'atk3'): Partial<Hero> => ({ state: 'move', mkey: key, move: M.st.W.D.moves.assassin[key] as MoveSpec, mt: 0.08 });
  const jolts = (b: Mon): number[] => [0, 1, 2, 3, 4].map(() => { const v = M.T.jolt(b); pass(); return v; });
  it('快刺, 反撩: the boss\'s picture 3, 2, 1 px back, he himself not at all; once in 0.12 s; 拧刀, which pushes him, none; a 魔法师\'s as ever', () => {
    as('assassin', null); const b = mon('boss', 280, 'victor'); for (const k of ['atk1', 'atk2'] as const) { hero(stab(k)); M.T.jolt(b); pass(1); M.fx.addNum(b, 9, 'dmg'); expect(jolts(b)).toEqual([3, 2, 1, 0, 0]); } expect([b.x, b.y]).toEqual([280, 224]);
    hero(stab('atk1')); pass(1); M.fx.addNum(b, 9, 'dmg'); const l = [M.T.jolt(b)]; pass(); M.fx.addNum(b, 9, 'dmg'); l.push(...jolts(b)); expect(l).toEqual([3, 2, 1, 0, 0, 0]);
    hero(stab('atk3')); pass(1); M.fx.addNum(b, 9, 'dmg'); expect(jolts(b)).toEqual([0, 0, 0, 0, 0]); expect(M.st.W.D.view.jolt.px).toEqual([2, 1]);
  });
  it('a small one: 4 px out from behind him while it is white, then back; its place the same; none for a 剑士, nor for one far off', () => {
    as('assassin', null); const m = mon('skeleton', 262), far = mon('skeleton', 330), h = hero(stab('atk1')); expect(M.T.jolt(m)).toBe(0); m.flash = far.flash = 0.1; expect([M.T.jolt(m), M.T.jolt(far), m.x]).toEqual([4, 0, 262]); h.x = 284; expect(M.T.jolt(m)).toBe(-4); m.flash = 0.03; expect(M.T.jolt(m)).toBe(0);
    h.x = 240; Object.assign(h, { mkey: 'jabs', move: M.st.W.D.skills.jabs }); pass(1); m.flash = 0.1; const l = [0, 1, 2, 3, 4, 5].map((i) => { if (i === 2) m.flash = 0.03; const v = M.T.jolt(m); pass(); return v; }); expect(l, '乱刺: out all the while').toEqual([4, 4, 4, 4, 4, 4]); pass(0.1); expect(M.T.jolt(m)).toBe(0);
    as('swordsman', null); hero({ state: 'move', mkey: 'atk1', move: M.st.W.D.moves.atk1 as MoveSpec }); pass(1); m.flash = 0.1; expect(M.T.jolt(m)).toBe(0);
  });
  it('a 飞刀 on its way: 8 px of steel whichever way up, 10 px of light behind it, less and less', () => {
    as('assassin', null); for (const face of [1, -1]) for (let q = 0; q < 4; q++) {
      rects = []; M.K.drawKnife({ x: 200, y: 224, z: 24, face, t: q / 30 + 0.001, h: {} } as unknown as KnifeProj, 0); const blade = rects.filter(([c]) => c === '#e6ebf2'); expect(Math.max(...blade.map(([, , , w, h]) => Math.max(w, h)))).toBe(8);
      const tail = rects.filter(([c]) => c === '#fff6d8'); expect(tail.reduce((a, [, , , w]) => a + w, 0)).toBe(10); for (const [, x, , w] of tail) expect((x + w / 2 - 200) * face).toBeLessThan(0); const k = tail.map((r) => r[5]); expect([...k].sort((a, b) => b - a)).toEqual(k); expect(new Set(k).size).toBe(3);
    }
  });
  it('烟雾弹: with an enemy in it thinner, and six tenths of his body seen; alone the hero is hid as before', () => {
    as('assassin', 'raven'); const h = hero(), cloud = (): void => { const R = 70; (M.sm.clouds() as unknown as object[]).push({ id: 1, x: 240, y: 224, r: R, ry: R * 0.35, top: 60, left: 2, time: 3, used: false, after: 0.6, lose: { mob: 2, elite: 1 } }); };
    /** What is left of a pixel under the smoke: the discs over it, those of one fill once. */
    const seenAt = (x: number, y: number): number => { let left = 1, was = -1; for (const [X, Y, a, b, k, id] of discs) if (((x - X) / a) ** 2 + ((y - Y) / b) ** 2 <= 1 && id !== was) { left *= 1 - k; was = id; } return left; };
    const smoke = (): void => { discs = []; M.gfx.frame.n++; M.K.drawSmoke(0); }; cloud(); smoke(); const alone = discs.map((d) => d[4]); expect(Math.max(...alone)).toBeCloseTo(0.5);
    const m = mon('skeleton', 282); M.st.game.atime += 0.075; smoke(); expect(Math.max(...discs.map((d) => d[4]))).toBeCloseTo(0.25 * (1 + M.st.W.D.view.smoke.foe)); M.st.game.atime += 0.2; smoke(); expect(Math.max(...discs.map((d) => d[4]))).toBeCloseTo(0.5 * M.st.W.D.view.smoke.foe);
    /** The share of his body seen through at least half. */
    const share = (): number => { M.gfx.frame.n++; M.mob.DRAW_MON.skeleton(m, 0, 0); const p = M.fig.pictureOf(m)!; let all = 0, clear = 0; for (let i = 0; i < p.data.length; i++) if (p.data[i]) { all++; if (seenAt(m.x + (i % p.w) - p.ox, m.y + Math.floor(i / p.w) - p.oy) >= 0.5) clear++; } expect(all).toBeGreaterThan(200); return clear / all; };
    expect(share()).toBeGreaterThanOrEqual(0.6);
    // 黄铜 3 件's is larger, 5 件's three lie over one another, 影缚's two: wherever in them he stands, whenever
    for (const [name, l] of [['one', [[0, 70, 0]]], ['large', [[0, 94.5, 0]]], ['three', [[0, 70, 1], [70, 70, 1], [140, 70, 1]]], ['three, large', [[0, 94.5, 1], [70, 94.5, 1], [140, 94.5, 1]]], ['two', [[0, 70, 0], [20, 70, 0]]]] as const) {
      const got: number[] = []; for (const dx of [0, 20, 42, 60, 80]) { M.sm.resetSmoke(); for (const [x, r, brass] of l) (M.sm.clouds() as unknown as object[]).push({ id: 1, x: 240 + x, y: 224, r, ry: r * 0.35, top: 60, left: 2, time: 3, used: false, after: 0.6, lose: { mob: 2, elite: 1 }, ...(brass ? { brass: true } : {}) }); m.x = 240 + dx; if (dx > l[0][1]) continue; smoke(); for (let t = 0; t < 4; t++) { M.st.game.atime += 0.4; smoke(); got.push(share()); } }
      console.log(`[313b] in the smoke, ${name}: ${Math.min(...got).toFixed(2)}`); expect(Math.min(...got), name).toBeGreaterThanOrEqual(0.6);
    }
    expect(h.x).toBe(240);
  });
  it('the poison: half solid on a small one, three tenths on a boss', () => {
    as('assassin', 'venom'); hero(); for (const [m, k] of [[mon('skeleton', 262), 0.5], [mon('boss', 300, 'victor'), 0.3]] as const) { M.V.coat(m, 6, 'atk1'); pass(); drawn = []; M.F.drawCoat(m, m.x, m.y, () => {}); expect(drawn).toEqual([k]); }
  });
  it('"打断！" over a boss is gone once he is felled, a number over him is not; over a living one it is there', () => {
    as('assassin', null); hero(); const b = mon('boss', 280, 'hawk'), words = (): string[] => { said = []; M.H.drawNums(); return said; }; M.fx.addNum(b, '打断！', 'brk'); M.fx.addNum(b, 15, 'dmg'); expect(words()).toEqual(expect.arrayContaining(['打断！', '15'])); b.dead = true; expect(words()).toContain('15'); expect(words()).not.toContain('打断！');
  });
  it('the status of the 飞刀: a 毒牙\'s says what each drawn out puts in; the others\' do not', () => {
    for (const [b, on] of [['venom', true], ['raven', false], ['hunter', false], [null, false]] as const) { as('assassin', b); hero(); const s = M.I.statusInfo({ id: 'knives' })!.lines.map((l) => l.text); expect(s).toContain('乱刺、普攻第三下拧刀，把插着的全拔出来。'); expect(s.includes('每把再灌进 1 层毒。'), `${b}`).toBe(on); }
  });
});
// (last: what comes before goes by the clock)
describe('the 骑士 (BACKLOG 315)', () => {
  it('on his feet the mark is seen beside the shield', () => { as('knight', null); for (let i = 0; i < 8; i++) { pass(0.1); for (const o of [{}, { state: 'walk', vx: 90 }, { state: 'run', vx: 170 }] as Partial<Hero>[]) expect(star(paint(hero({ ...o, anim: i * 0.1 }))), JSON.stringify(o)).toBeGreaterThanOrEqual(11); } });
  it('in a pose that tells no empty hand (kneeling; 你的影子): drawn all the same', () => { as('knight', null); const pose = M.hs.kneelPose(0.5), h = hero(); expect(pose.far).toBeUndefined(); pass(); expect(() => M.hs.drawHero(h, 0, 0, undefined, { pose, hand: 'great' })).not.toThrow(); });
});
