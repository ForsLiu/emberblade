// BACKLOG 306 (docs/ART.md 首领受击的反馈, 画面让路 7): a light blow on a boss is seen (a 飞弹 jolts him, what others of the hero's deal leaves a spark); of his body six tenths stay in sight under a heap of 精灵 or the three of
// himself behind an 奇术师; a 旧我 the hero stands in is only the clock; big 精灵 in a heap let small enemies show.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BoltProj, Hero, Mon } from '../../src/logic/types';
import { readFileSync } from 'node:fs';
import type { MoveSpec } from '../../src/logic/data';
import type { Spirit } from '../../src/logic/spirits';
import type { Pix } from '../../src/render/pix';

let rects: [string, number, number, number, number][] = [], style = '', alphas: number[] = [], alpha = 1, scales: number[] = [], drawn = 0;
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? alpha : k === 'canvas' ? {} : k === 'getTransform' ? undefined : k === 'drawImage' ? () => { drawn++; alphas.push(alpha); } : k === 'scale' ? (a: number) => { scales.push(a); } : k === 'fill' ? (p?: { r?: [number, number, number, number][] }) => { for (const q of p?.r ?? []) rects.push([style, ...q]); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') style = String(v); if (k === 'globalAlpha') alpha = Number(v); return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), C: await import('../../src/logic/combat'), fx: await import('../../src/logic/fx'), N: await import('../../src/logic/numMerge'), L: { ...(await import('../../src/render/lightHits')), ...(await import('../../src/render/hitSparks')) }, T: await import('../../src/render/twitch'), V: await import('../../src/render/clearView'), sp: await import('../../src/render/spirits'), so: await import('../../src/logic/spirits'), sel: await import('../../src/render/selene'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), P: await import('../../src/render/pastFx'), past: await import('../../src/logic/past'), co: await import('../../src/render/corridor'), cl: await import('../../src/logic/corridor'), fl: await import('../../src/logic/flow'), aw: await import('../../src/logic/awake'), R: await import('../../src/logic/reaction'), EO: await import('../../src/render/elementOutfit') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('Path2D', class { r: number[][] = []; rect(...q: number[]): void { this.r.push(q); } ellipse() {} moveTo() {} lineTo() {} }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const hero = (x: number, over: Partial<Hero> = {}): Hero => { const h = { kind: 'hero', team: 0, state: 'idle', mkey: null, move: null, x, y: 236, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: 1, airAtk: false, inv: 0, hitDone: new Set(), once: new Set(), hp: 100, maxHp: 100, cds: {}, ...over } as unknown as Hero; M.st.W.hero = h; return h; };
const selene = (): Mon => { const b = M.C.makeMon('boss', 300, 226, 'selene'); Object.assign(b, { state: 'idle', st: 0, face: 1, inv: 0 }); M.st.W.ents = [b]; return b; };
beforeEach(() => { const { st, D } = M; st.W.D = D.clone(D.DEFAULT_DATA); Object.assign(st.save, st.newSave('mage'), { branch: 'summon', lv: 40 }); st.game.atime += 5; st.game.well = null; Object.assign(st.W, { ents: [], projs: [], nums: [] }); M.aw.resetAwake(); M.gfx.frame.n++; });
const pass = (s = 1 / 60): void => { M.st.game.atime += s; M.gfx.frame.n++; };
const seen = (f: () => void): typeof rects => { rects = []; f(); return rects; };

describe('a light blow on a boss', () => {
  const bolt = (over: object = {}): BoltProj => ({ isProj: true, k: 'bolt', x: 296, y: 226, z: 30, dir: 0, h: { mult: 1 }, src: 'atk1', cast: 1, ...over }) as unknown as BoltProj;
  it('a 飞弹 that strikes: his picture back 2 px, 1 px, home; he himself does not move; one gone with no number, a heavy one, a 旧我\'s: nothing', () => { // (by real presses: tests/unit/light306.test.ts)
    const b = selene(); hero(240); const go = (p: BoltProj, col: string | null | undefined): number[] => { M.st.game.atime += 1; M.st.W.projs = [p]; M.T.jolt(b); pass(); M.st.W.projs = []; if (col !== null) M.fx.addNum(b, 9, 'dmg', col); const l = [M.T.jolt(b)]; for (let i = 0; i < 3; i++) { pass(); l.push(M.T.jolt(b)); } return l; };
    expect(go(bolt(), undefined)).toEqual([2, 1, 0, 0]); expect([b.x, b.y]).toEqual([300, 226]); expect(go(bolt(), null)).toEqual([0, 0, 0, 0]); expect(go(bolt({ h: { mult: 1, heavy: true } }), undefined)).toEqual([0, 0, 0, 0]); expect(go(bolt({ past: true }), '#efe3c8')).toEqual([0, 0, 0, 0]);
  });
  it('body, outline, weak spot and ailments are all drawn from the one place the jolt moves', () => {
    const s = readFileSync('src/render/scene.ts', 'utf8'), f = s.slice(s.indexOf('sx = at[0] + shiver(e) + jolt(e)'), s.indexOf('keepBoss(e, sx, sy)') + 20); expect(f.length).toBeGreaterThan(100); expect(f.match(/feet\(e, cam\)/g) ?? []).toHaveLength(0);
  });
  it('元素师: the spark is of the colour he is dyed, as his 飞弹 are; undyed, star gold', () => {
    M.st.save.branch = 'element'; const b = selene(); hero(240); const hit = (): string => { pass(1); M.N.mergedFrom('orbs', () => M.fx.addNum(b, 9, 'dmg')); pass(); return M.L.sparksNow()[0].col; }; expect(hit()).toBe('#ffd36b');
    for (const [key, k] of [['fireball', 'fire'], ['icicle', 'ice'], ['strike', 'thunder']] as const) { M.R.dye(key); if (M.R.dyeNow()?.mark === k) expect(hit()).toBe(M.EO.MARK_COL[k]); else throw new Error(k); }
  });
  it.each([['summon', 'salamander', '#3fcf6e'], ['summon', 'iceWolf', '#3fcf6e'], ['summon', '共鸣', '#3fcf6e'], ['chrono', '旧我', '#efe3c8']] as const)('%s, %s: a spark on his body in the branch\'s colour, a tenth of a second', (br, src, col) => {
    M.st.save.branch = br; const b = selene(); hero(240); expect(seen(() => M.L.drawHitSparks(0))).toHaveLength(0); pass(); M.N.mergedFrom(src, () => M.fx.addNum(b, 9, 'dmg', src === '旧我' ? '#efe3c8' : undefined));
    const l = seen(() => M.L.drawHitSparks(0)).filter(([c]) => c === col); expect(l.length).toBeGreaterThan(0); expect(l.reduce((a, [, , , w, h]) => a + w * h, 0)).toBeGreaterThanOrEqual(9);
    for (const [, x, y, w, h] of l) { expect(Math.abs(x + w / 2 - b.x)).toBeLessThan(b.w / 2 + 2); expect(y).toBeGreaterThan(b.y - b.h); expect(y + h).toBeLessThan(b.y); } pass(0.12); expect(seen(() => M.L.drawHitSparks(0))).toHaveLength(0);
  });
  it('each blow that adds to a number is one more, three at once at most; his own move, a small enemy, a 剑士: none', () => {
    const b = selene(); hero(240); for (let i = 0; i < 6; i++) { M.N.mergedFrom('wolf', () => M.fx.addNum(b, 9, 'dmg')); pass(0.01); M.L.drawHitSparks(0); expect(M.L.sparksNow()).toHaveLength(Math.min(3, i + 1)); }
    pass(1); M.fx.addNum(b, 9, 'dmg'); M.L.drawHitSparks(0); expect(M.L.sparksNow()).toHaveLength(0); const s = M.C.makeMon('skeleton', 300, 226); M.N.mergedFrom('wolf', () => M.fx.addNum(s, 9, 'dmg')); pass(); M.L.drawHitSparks(0); expect(M.L.sparksNow()).toHaveLength(0);
    M.st.save.branch = 'blood'; M.N.mergedFrom('field', () => M.fx.addNum(b, 9, 'dmg')); pass(); M.L.drawHitSparks(0); expect(M.L.sparksNow()).toHaveLength(0);
  });
});

const spirit = (src: string, x: number, y: number, n = 1): Spirit => ({ M: M.st.W.D.skills[src].spirit!, src, n, cast: x, x, y, z: 0, face: 1, big: 1, left: Infinity, t: 1, next: 0, ran: 0, rest: true, target: null, act: null, prints: [], bound: true, swept: -Infinity, blows: 0, due: false, again: null, fall: null }) as unknown as Spirit;
/** How much of the boss's picture is hidden by more than half, its feet at (x, y), under pictures drawn `k` solid. */
function hidden(b: Mon, over: { p: Pix; x: number; y: number; k: number }[]): number {
  M.gfx.frame.n++; M.sel.drawSelene(b); const B = M.fig.pictureOf(b)!; let all = 0, gone = 0;
  for (let i = 0; i < B.data.length; i++) { if (!B.data[i]) continue; all++; const X = b.x + (i % B.w) - B.ox, Y = b.y + Math.floor(i / B.w) - B.oy; let left = 1; for (const o of over) { const u = Math.round(X - o.x + o.p.ox), v = Math.round(Y - o.y + o.p.oy); if (u >= 0 && v >= 0 && u < o.p.w && v < o.p.h && o.p.data[v * o.p.w + u]) left *= 1 - o.k; } if (left < 0.5) gone++; }
  expect(all).toBeGreaterThan(800); return gone / all;
}
describe('the boss under what is the hero\'s own', () => {
  it('of a heap of 精灵 only the one nearest the hero is as it was, a 石魔像 not even then; six tenths of 赛琳娜 are seen', () => {
    const b = selene(); hero(262); const l = [spirit('stoneGolem', 290, 232), spirit('iceWolf', 296, 230), spirit('salamander', 306, 233), spirit('thunderbird', 300, 231), spirit('iceWolf', 312, 234), spirit('stoneGolem', 308, 236)], C = M.st.W.D.view.clear.boss;
    const back = M.V.crowd(l, M.sp.spiritSize, [b], (q) => q.M.kind === 'golem'); expect(back.get(l[0])).toBe(C.golem); expect(l.slice(1).map((q) => back.get(q))).toEqual([C.own, C.own, C.own, C.own, C.own]); expect(M.V.crowd(l.slice(1), M.sp.spiritSize, [b]).has(l[1])).toBe(false);
    const share = (k: (q: Spirit) => number): number => hidden(b, l.map((q) => { M.gfx.frame.n++; M.sp.drawSpirit(q, 0); return { p: M.fig.pictureOf(q)!, x: q.x, y: q.y, k: k(q) }; })); const was = share(() => 1), is = share((q) => back.get(q) ?? 1); console.log(`[306] 精灵: ${was.toFixed(2)} hidden before, ${is.toFixed(2)} now`); expect(is).toBeLessThanOrEqual(0.4); expect(is).toBeLessThan(was);
  });
  it('a big 精灵 (立约人 5 件) before a small enemy is drawn at four tenths, beside it or small as ever; one high over a boss does not step back', () => {
    hero(100); M.fl.resetRun(); for (let i = 0; i < 600 && !M.st.W.ents.some((e) => e.kind === 'slime' && !e.dead); i++) M.fl.tick(1 / 60); /* one a room of 黑泥洼 has brought up, not one put down by hand */ const m = M.st.W.ents.find((e) => e.kind === 'slime')!; expect(m.foe).toBeUndefined(); Object.assign(m, { x: 300, y: 226, z: 0 }); M.st.W.ents = [m]; hero(100); const solid = (q: Spirit): number => { pass(); alphas = []; alpha = 1; M.sp.drawSpirit(q, 0); return Math.min(...alphas); };
    expect(solid(spirit('iceWolf', 302, 231, 3))).toBeCloseTo(0.4); expect(solid(spirit('iceWolf', 420, 231, 3))).toBe(1); expect(solid(spirit('iceWolf', 302, 231))).toBe(1);
    expect(solid({ ...spirit('thunderbird', 300, 231, 3), z: 46 } as Spirit)).toBe(1); const b = selene(); expect(solid(spirit('iceWolf', 302, 231, 3))).toBe(1); /* a boss: the other rule */ const up = { ...spirit('thunderbird', 300, 231), z: 130 } as Spirit, low = spirit('thunderbird', 312, 231); expect([...M.V.crowd([spirit('iceWolf', 290, 231), up, low], M.sp.spiritSize, [b]).keys()]).toEqual([low]);
  });
  it('awake: 星灵 under the hero, two 石魔像 and the 精灵 about her: six tenths of 赛琳娜 are seen', () => {
    const b = selene(); hero(262); const l = [spirit('stoneGolem', 290, 232), spirit('stoneGolem', 312, 236), spirit('iceWolf', 302, 231)], back = M.V.crowd(l, M.sp.spiritSize, [b], (q) => q.M.kind === 'golem'); const over = l.map((q) => { M.gfx.frame.n++; M.sp.drawSpirit(q, 0); return { p: M.fig.pictureOf(q)!, x: q.x, y: q.y, k: back.get(q) ?? 1 }; });
    const stag = { w: 84, h: 60, ox: 42, oy: 60, data: new Uint32Array(84 * 60).fill(1) } as unknown as Pix; /* its body as one block, larger than it is */ const n = hidden(b, [...over, { p: stag, x: 262, y: 236, k: 0.4 }]); console.log(`[306] awake: ${n.toFixed(2)} hidden`); expect(n).toBeLessThanOrEqual(0.4);
  });
  it('时空回廊: of the three of himself drawn before a boss the nearest is as ever, the farther two no more than three tenths; with nobody behind them as ever', () => {
    M.st.save.branch = 'chrono'; const h = hero(326), own = M.st.W.D.view.clear.boss.own, seenAs = (): number[] => { for (let i = 0; i < 40; i++) { pass(); M.co.drawSelves(h, h.x, h.y); } pass(); alphas = []; alpha = 1; M.co.drawSelves(h, h.x, h.y); return alphas.filter((k) => k < 1).slice(-3); };
    M.aw.awakeOpen('corridor'); expect(M.cl.corridorNow()).toBeTruthy(); M.st.W.ents = []; const free = seenAs(); expect(free).toEqual([0.35, 0.45, 0.6]); selene(); const before = seenAs(); expect(before).toEqual([own, own, 0.6]);
    M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); const p = M.fig.pictureOf(h)!; expect(hidden(M.st.W.ents[0] as Mon, before.map((k, i) => ({ p, x: h.x - [62, 42, 22][i], y: h.y, k })))).toBeLessThanOrEqual(0.4);
  });
});

describe('旧我', () => {
  it('the hero standing in him: no second body, his clock half as large again; a step aside and he comes up slowly', () => {
    M.st.save.branch = 'chrono'; const h = hero(300, { state: 'move', mkey: 'gust', move: M.st.W.D.skills.gust as unknown as MoveSpec }); M.past.pastHit(h, M.st.W.D.skills.gust.hits![0]); expect(M.past.pastsNow()).toHaveLength(1); const q = M.past.pastsNow()[0]; M.st.game.atime = q.born + 0.5; pass();
    const bodies = (): number => { drawn = 0; alphas = []; M.P.drawPasts(0); return drawn; }; bodies(); expect(bodies()).toBe(0); scales = []; M.P.drawPastDials(); expect(scales).toContain(1.5); for (const t of [q.fire - 0.05, q.fire + 0.1, q.fire + 0.35, q.last + 0.15]) { M.st.game.atime = t; M.gfx.frame.n++; expect(bodies(), `at ${(t - q.fire).toFixed(2)}`).toBe(0); } M.st.game.atime = q.born + 0.5; bodies(); /* nor as he strikes, nor as he goes */
    h.x += 40; pass(0.05); alpha = 1; expect(bodies()).toBeGreaterThan(0); const early = Math.min(...alphas); pass(0.4); alpha = 1; bodies(); expect(Math.min(...alphas)).toBeGreaterThan(early);
  });
});
