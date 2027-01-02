// BACKLOG 320 (docs/ART.md 动作卡：剑盾, M11 落地): the 骑士 of no branch drawn, and on his 动作卡: three key poses or more for each action, neighbours of the 普攻 on different paths, every blow at
// the moment of the data, the shield where it ought to be, one state running into the next.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/shieldCards'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), faces: await import('../../src/render/faces') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'knight'; M.st.save.branch = null; M.st.game.atime += 5; M.st.W.hero = null; });

const STEP = 1 / 60; let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const spec = (k: string): MoveSpec => (M.st.W.D.moves.knight as unknown as Record<string, MoveSpec>)[k] ?? (M.st.W.D.moves as unknown as Record<string, MoveSpec>)[k] ?? (M.st.W.D.skills[k] as unknown as MoveSpec);
const doing = (k: string, mt: number, over: Partial<Hero> = {}): Hero => hero({ state: 'move', mkey: k, move: spec(k), mt, z: k === 'air' ? 30 : 0, ...over });
const SKILLS = ['bash', 'maul', 'swath', 'lightHammer', 'revive', 'pray', 'sunder', 'chains', 'dragonBreath', 'dragonRush'], ALL = ['atk1', 'atk2', 'atk3', 'dash', 'air', 'back', 'roll', ...SKILLS];
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % p.w - p.ox, Math.floor(i / p.w) - p.oy)) k++; }); return k; };
const poses = (): [string, Hero][] => [
  ['idle', hero()], ['walk', hero({ state: 'walk', vx: 92, anim: 0.2 })], ['run', hero({ state: 'run', vx: 172, anim: 0.2 })], ['run left', hero({ state: 'run', vx: -172, face: -1, anim: 0.2 })], ['jump', hero({ state: 'jump', vz: 200, z: 20 })], ['fall', hero({ state: 'jump', vz: -220, z: 20 })],
  ['guard', hero({ state: 'guard', st: 0.3 })], ['hurt', hero({ state: 'hurt', st: 0.1, stun: 0.2 })], ['air', hero({ state: 'air', vz: 50, z: 20 })], ['down', hero({ state: 'down', st: 0.3 })], ['getup', hero({ state: 'getup', st: 0.15 })],
  ...ALL.flatMap((k): [string, Hero][] => [0.04, 0.12, 0.25, 0.48].filter((t) => t <= spec(k).dur).map((t) => [`${k} ${t}`, doing(k, t)])),
];

describe('the 骑士 on his 动作卡 (BACKLOG 320)', () => {
  it('every action he has, every skill of the data too, is on a card of three key poses or more, the shield in each', () => {
    const own = Object.entries(M.st.W.D.skills as unknown as Record<string, { cls?: string; dur?: number; teaches?: string }>).filter(([, s]) => s.cls === 'knight' && s.dur && !s.teaches /* no move of its own (BACKLOG 332) */).map(([k]) => k).filter((k) => k !== 'dragonMight' /* a 龙骑士's alone, as 火花 is: might334 (BACKLOG 334) */);
    for (const k of new Set([...ALL, ...own])) { const L = M.P.lineOf(doing(k, 0)); expect(L, k).not.toBeNull(); expect(new Set(L!.keys.map((q) => JSON.stringify(q.key))).size, k).toBeGreaterThanOrEqual(3); for (let i = 1; i < L!.keys.length; i++) expect(L!.keys[i].t, `${k} ${i}`).toBeGreaterThan(L!.keys[i - 1].t); expect(L!.keys.at(-1)!.t, k).toBeLessThanOrEqual(spec(k).dur); for (const q of L!.keys) expect(q.key.shield, k).toBeDefined(); }
    const S = M.K.SHIELD_STILL; for (const l of [[S.jump.up, S.jump.top, S.jump.fall, S.jump.land], S.hurt, S.air, [S.down, ...S.getup], Object.values(M.K.SHIELD_GUARD)]) { expect(new Set(l.map((q) => JSON.stringify(q))).size).toBeGreaterThanOrEqual(3); for (const q of l) expect(q.shield).toBeDefined(); }
  });
  it('every card is in docs/ART.md word for word', async () => {
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'), src = fs.readFileSync('src/render/shieldCards.ts', 'utf8'); let c = 0;
    for (const [, line] of src.matchAll(/'((?:\d|握|竖)[^']+)'/g)) { c++; expect(doc.includes(`\`${line.replace('!', '')}\``), line).toBe(true); } expect(c).toBeGreaterThan(85);
  });
  it('strikes at the moments of the data, a faster one too', () => {
    for (const k of ['atk1', 'atk2', 'atk3', 'dash', 'bash', 'swath', 'sunder', 'chains', 'dragonRush']) for (const by of [0, 0.02]) { const d = structuredClone(spec(k)); for (const q of d.hits!) q.t += by; expect(M.P.lineOf(doing(k, 0, { move: d }))!.keys.filter((q) => q.hit >= 0).map((q) => q.t), k).toEqual(d.hits!.map((q) => q.t)); }
  });
  it('no two 普攻 in a row alike: the sword down, the sword out flat, the shield itself', () => {
    const A = (k: string, t: number) => M.hp.heroPose(doing(k, t)), tip = (k: string, t: number): number[] => { const p = A(k, t); return M.C.swordAt(p.cut!, p.reach!, 24, 0).tip; };
    const down = tip('atk1', 0.16)[1] - tip('atk1', 0.09)[1], flat = M.C.middle(A('atk2', 0.12).cut!)[1]; expect(down).toBeGreaterThan(20); expect(A('atk1', 0.11).cut!.k).toBe(1); expect(A('atk2', 0.12).cut!.k).toBeNull(); expect(flat).toBeCloseTo(-22, 0);
    expect(A('atk3', 0.2).shield!.x - A('atk3', 0.12).shield!.x).toBeGreaterThan(15); expect(Math.cos(A('atk3', 0.2).cut!.u)).toBeLessThan(-0.8); // the sword is away behind him
  });
  it('the light of 直劈 is short, over his head by no more than a hand; 盾砸, 冲锋 and 坠盾 have none of a blade; each reaches as far as it strikes', () => {
    const { W, H, OX, OY } = M.T;
    for (const k of ['atk1', 'atk2', 'sunder']) { const h = doing(k, 0), d = spec(k); let front = 0, top = 0; for (let t = 0; t < d.cancel; t += STEP) { h.mt = t; M.st.game.atime += STEP; const c = M.T.trailNow(h)?.cells; if (c) for (let i = 0; i < W * H; i++) if (c[i]) { front = Math.max(front, i % W - OX + 1); top = Math.min(top, Math.floor(i / W) - OY); } } expect(front, k).toBeGreaterThanOrEqual(d.hits![0].box[1] - 2); expect(front, k).toBeLessThanOrEqual(d.hits![0].box[1] + 8); if (k === 'atk1') expect(top).toBeGreaterThan(-54); }
    for (const k of ['atk3', 'dash', 'air', 'bash']) expect(M.P.lineOf(doing(k, 0))!.strokes, k).toEqual([]);
  });
  it('the shield: under his feet in a 坠盾 until he is down, then back on his arm; over his head in a 重锤; on his back where both hands are wanted; before him, he low behind it, in 举盾', () => {
    const at = (h: Hero) => M.hp.heroPose(h).shield!;
    expect(at(doing('air', 0.3)).flat).toBe(true); const h = doing('air', 0.1); M.hp.heroPose(h); Object.assign(h, { slammed: true, z: 0 }); M.hp.heroPose(h); h.mt = 0.4; expect(at(h).flat).toBeFalsy(); expect(at(h).x).toBeGreaterThan(8);
    expect(at(doing('maul', 0.3, { z: 40, vz: -60 })).y).toBeLessThan(-40); for (const [k, t] of [['swath', 0.5], ['sunder', 0.2], ['chains', 0.2]] as const) expect(at(doing(k, t)).back, k).toBe(true); for (const k of ALL) expect(at(doing(k, spec(k).dur, k === 'air' || k === 'maul' ? { slammed: true, z: 0 } as never : {})).back, k).toBeFalsy();
    const g = hero({ state: 'guard', st: 0.3 }); M.hp.heroPose(g); for (let f = 0; f < 12; f++) { M.st.game.atime += STEP; M.hp.heroPose(g); } const p = M.hp.heroPose(g); expect(p.shield!.wide).toBeGreaterThan(1); expect(p.crouch).toBeGreaterThan(9);
  });
  it('横扫: he goes twice round, his back to us on the far side, and each round is higher', () => {
    const d = spec('swath'), ys: number[] = []; let back = 0, flips = 0, was = false; const h = doing('swath', 0);
    for (let t = d.hits![0].t; t <= d.hits![2].t; t += STEP / 2) { h.mt = t; M.st.game.atime += STEP / 2; const p = M.hp.heroPose(h); if (p.back) back++; if (!!p.flip !== was) { flips++; was = !!p.flip; } } expect(back).toBeGreaterThan(5); expect(flips).toBeGreaterThanOrEqual(4);
    for (const q of d.hits!) { h.mt = q.t; ys.push(-M.C.middle(M.hp.heroPose(h).cut!)[1]); } expect(ys[1] - ys[0]).toBeGreaterThan(5); expect(ys[2] - ys[1]).toBeGreaterThan(5);
  });
  it('a frame drawn twice is the same twice; the plates jump once after he has stopped', () => {
    for (const k of ALL) { const h = doing(k, 0); for (let t = 0; t < spec(k).dur; t += STEP) { h.mt = t; M.st.game.atime += STEP; const p = M.hp.heroPose(h); expect(JSON.stringify(M.hp.heroPose(h)), `${k} ${t}`).toBe(JSON.stringify(p)); } }
    const h = doing('atk2', 0), on: number[] = []; for (let t = 0; t < spec('atk2').dur; t += STEP) { h.mt = t; M.st.game.atime += STEP; if (M.hp.heroPose(h).rattle) on.push(t); } expect(on.length).toBeGreaterThan(3); expect(on[0]).toBeGreaterThan(0.17); expect(on.at(-1)! - on[0]).toBeLessThan(0.11);
  });
  it('冲锋: his legs go all the way; stopped short by a boss, what comes after the blow begins there, and is over with the move', async () => {
    const S = await import('../../src/logic/shieldman'), { makeMon } = await import('../../src/logic/combat'), d = spec('dash'), at = d.hits![0].t;
    const go = (far: number | null): { t: number; stop: boolean; clock: number; leg: number }[] => {
      const h = doing('dash', 0, { x: 200, y: 220, hitDone: new Set() as never, atk: 10 } as never); M.st.W.hero = h; M.st.W.ents = []; if (far) { const m = makeMon('boss', 200 + far, 220, 'hawk'); Object.assign(m, { hp: 1e6, maxHp: 1e6, state: 'idle', inv: 0 }); M.st.W.ents = [m]; }
      const out: { t: number; stop: boolean; clock: number; leg: number }[] = []; S.ramStep(h); while (h.mt < d.dur - STEP) { h.mt += STEP; M.st.game.atime += STEP; if (h.mt <= d.lunge![1] && !S.ramNow()?.stop) h.x += d.lunge![2] * STEP; S.ramStep(h); out.push({ t: h.mt, stop: !!S.ramNow()?.stop, clock: M.P.clockOf(h, M.P.lineOf(h)!), leg: M.hp.heroPose(h).legA }); } M.st.W.hero = null; M.st.W.ents = []; return out;
    };
    const free = go(null); for (const q of free) expect(q.clock).toBe(q.t); const legs = free.filter((q) => q.t > 0.06 && q.t < at).map((q) => q.leg); expect(Math.min(...legs)).toBeLessThan(-3); expect(Math.max(...legs)).toBeGreaterThan(3);
    const met = go(70), i = met.findIndex((q) => q.stop); expect(i).toBeGreaterThan(0); expect(met[i].t).toBeLessThan(at - 0.05); expect(met[i].clock).toBeCloseTo(at, 6); for (let k = i + 1; k < met.length; k++) expect(met[k].clock).toBeGreaterThan(met[k - 1].clock); expect(met.at(-1)!.clock).toBeGreaterThan(d.dur - 0.04);
  });
  it('goes from one state into the next without the shield jumping', () => {
    const G = M.st.game, h = hero(), pt = (): number[] => { const s = M.hp.heroPose(h).shield!; return [s.x, s.y]; };
    const change = (over: Partial<Hero>, tick: (f: number) => Partial<Hero> = () => ({})): number => { let was = pt(), most = 0; Object.assign(h, over); for (let f = 0; f < 10; f++) { G.atime += STEP; Object.assign(h, tick(f)); const now = pt(); most = Math.max(most, Math.hypot(now[0] - was[0], now[1] - was[1])); was = now; } return most; };
    pt(); for (const [o, t] of [[{ state: 'walk', vx: 92 }, (f: number) => ({ anim: f * STEP })], [{ state: 'run', vx: 172 }, (f: number) => ({ anim: f * STEP })], [{ state: 'idle', vx: 0 }], [{ state: 'guard', st: 0 }], [{ state: 'idle' }], [{ state: 'hurt', st: 0, stun: 0.4 }, (f: number) => ({ st: (f + 1) * STEP, stun: 0.4 - (f + 1) * STEP })]] as [Partial<Hero>, ((f: number) => Partial<Hero>)?][]) expect(change(o, t), JSON.stringify(o)).toBeLessThan(10);
  });
});

describe('the 骑士 drawn (BACKLOG 320)', () => {
  it("an ink line all round, at most 24 colours, none of a status outline, no cold cyan, 诺瓦's hair and scarf, in every pose", () => {
    for (const [at, h] of poses()) {
      const p = paint(h), ink = pixel(M.fig.INK_LINE), cols = new Set(p.data); cols.delete(0); expect(cols.size, at).toBeLessThanOrEqual(24);
      for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#000000', '#5fd0e0', '#a8eef6']) expect(cols.has(pixel(c)), `${at} ${c}`).toBe(false);
      let bare = 0; p.data.forEach((v, i) => { if (v && v !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; }); expect(bare, at).toBe(0);
      expect(n(p, [...M.body.HAIR, M.body.TIP]), at).toBeGreaterThan(8); expect(n(p, M.body.SCARF), at).toBeGreaterThan(8);
    }
  });
  it('standing, his own three: a round shield some 16 px wide before him, silver plate wider than the 剑士, the scarf round his neck with a short end; the mark is seen standing, walking and running', () => {
    const wide = (p: Pix, y0: number, y1: number): number => { const xs: number[] = []; p.data.forEach((v, i) => { const y = Math.floor(i / p.w) - p.oy; if (v && y >= y0 && y <= y1) xs.push(i % p.w); }); return Math.max(...xs) - Math.min(...xs); };
    const p = paint(hero()); expect(n(p, M.body.IRON, (x, y) => x > 1 && y > -23 && y < -5)).toBeGreaterThan(120); expect(n(p, ['#e6ebf2', '#b4bac8', '#7c8496'], (x) => x < 6)).toBeGreaterThan(120); expect(n(p, M.body.SCARF, (_x, y) => y < -24)).toBeGreaterThan(20);
    M.st.save.cls = 'swordsman'; const s = paint(hero()); expect(wide(p, -30, -26)).toBeGreaterThan(wide(s, -30, -26) + 2); M.st.save.cls = 'knight';
    for (const [k, h] of poses().slice(0, 4)) expect(n(paint(h), [M.body.MARK, M.body.TIP], (_x, y) => y > -30), k).toBeGreaterThan(8);
  });
  it('a likeness of him, kneeling too, is drawn with the shield', () => { for (const pose of [M.hs.kneelPose(0), M.hs.kneelPose(1)]) { const of = {}; M.gfx.frame.n++; M.hs.drawHero(hero(), 0, 0, undefined, { pose, hand: 'great', of }); expect(n(M.fig.pictureOf(of)!, M.body.IRON)).toBeGreaterThan(80); } });
});
