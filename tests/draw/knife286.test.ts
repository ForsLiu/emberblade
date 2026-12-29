// BACKLOG 286 (docs/ART.md 动作卡：匕首, M10 落地): the 刺客 of no branch drawn, and on his 动作卡: three key poses or more for each action, neighbours of the 普攻 on
// different paths, every blow at the moment of the data, the light over what it strikes, one state running into the next.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Hero } from '../../src/logic/types';
import type { Box, MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/knifeCards'), O: await import('../../src/render/knifeOutfit'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), A: await import('../../src/render/swordArm'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), faces: await import('../../src/render/faces'), sh: await import('../../src/logic/shade') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = null; M.st.game.atime += 5; M.st.W.hero = null; });

const STEP = 1 / 60; let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const spec = (k: string): MoveSpec => (M.st.W.D.moves.assassin as unknown as Record<string, MoveSpec>)[k] ?? (M.st.W.D.moves as unknown as Record<string, MoveSpec>)[k] ?? (M.st.W.D.skills[k] as unknown as MoveSpec);
const doing = (k: string, mt: number, over: Partial<Hero> = {}): Hero => hero({ state: 'move', mkey: k.replace('far', 'atk'), move: spec(k), mt, z: k === 'air' ? 30 : 0, ...over });
const NEAR = ['atk1', 'atk2', 'atk3'], FAR = ['far1', 'far2', 'far3'], SKILLS = ['sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'fang', 'beartrap', 'sand', 'arrowRain'], ALL = [...NEAR, ...FAR, 'dash', 'air', 'back', 'roll', ...SKILLS];
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % p.w - p.ox, Math.floor(i / p.w) - p.oy)) k++; }); return k; };
const poses = (): [string, Hero][] => [
  ['idle', hero()], ['walk', hero({ state: 'walk', vx: 92, anim: 0.2 })], ['run', hero({ state: 'run', vx: 172, anim: 0.2 })], ['run left', hero({ state: 'run', vx: -172, face: -1, anim: 0.2 })], ['jump', hero({ state: 'jump', vz: 200, z: 20 })], ['fall', hero({ state: 'jump', vz: -220, z: 20 })],
  ['guard', hero({ state: 'guard', st: 0.3 })], ['hurt', hero({ state: 'hurt', st: 0.1, stun: 0.2 })], ['air', hero({ state: 'air', vz: 50, z: 20 })], ['down', hero({ state: 'down', st: 0.3 })], ['getup', hero({ state: 'getup', st: 0.15 })],
  ...ALL.flatMap((k): [string, Hero][] => [0.04, 0.12, 0.25].filter((t) => k !== 'slipBehind' || t !== 0.12).map((t) => [`${k} ${t}`, doing(k, t)])),
];

describe('the 刺客 on his 动作卡 (BACKLOG 286)', () => {
  it('every action he has, every skill of the data too, is on a card of three key poses or more', () => {
    const own = Object.entries(M.st.W.D.skills as unknown as Record<string, { cls?: string; dur?: number }>).filter(([, s]) => s.cls === 'assassin' && s.dur).map(([k]) => k);
    for (const k of new Set([...ALL, ...own])) { const L = M.P.lineOf(doing(k, 0)); expect(L, k).not.toBeNull(); expect(new Set(L!.keys.map((q) => JSON.stringify(q.key))).size, k).toBeGreaterThanOrEqual(3); for (let i = 1; i < L!.keys.length; i++) expect(L!.keys[i].t, `${k} ${i}`).toBeGreaterThan(L!.keys[i - 1].t); expect(L!.keys.at(-1)!.t, k).toBeLessThanOrEqual(spec(k).dur); for (const q of L!.keys) expect(q.key.left, k).toBeDefined(); }
    for (const [k, c] of Object.entries(M.K.KNIFE_CARDS)) expect(c.keys.length, k).toBeGreaterThanOrEqual(3);
    const S = M.K.KNIFE_STILL; for (const l of [S.idle.slice(0, 3), [S.jump.up, S.jump.top, S.jump.fall, S.jump.land], S.hurt, S.air, [S.down, ...S.getup]]) expect(new Set(l.map((q) => JSON.stringify(q))).size).toBeGreaterThanOrEqual(3);
  });
  it('every card is in docs/ART.md word for word', async () => {
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'), src = fs.readFileSync('src/render/knifeCards.ts', 'utf8'); let c = 0;
    for (const [, line] of src.matchAll(/'((?:\d|握|竖)[^']+)'/g)) { if (line === '握8,-15 竖0.2') continue; /* put together in 乱刺 */ c++; expect(doc.includes(`\`${line.replace('!', '')}\``), line).toBe(true); } expect(c).toBeGreaterThan(100);
  });
  it('strikes and throws at the moments of the data, a faster one too', () => {
    const at = (d: MoveSpec): number[] => d.multi ? [] : d.hits ? d.hits.map((q) => q.t) : [(d.knives?.[0] ?? d.smoke ?? d.hook ?? d.trap ?? d.rainOf)!.t];
    for (const k of ALL.filter((q) => !['back', 'roll', 'jabs'].includes(q))) for (const by of [0, 0.02]) { const d = structuredClone(spec(k)); for (const q of [...(d.hits ?? []), ...(d.knives ?? []), d.smoke, d.hook, d.trap, d.rainOf]) if (q) q.t += by; expect(M.P.lineOf(doing(k, 0, { move: d }))!.keys.filter((q) => q.hit >= 0).map((q) => q.t), k).toEqual(at(d)); }
    const J = M.P.lineOf(doing('jabs', 0))!, d = spec('jabs'); expect(J.keys.some((q) => q.t === d.hits![0].t)).toBe(true); expect(J.keys.length).toBeGreaterThan(20);
  });
  it('no two 普攻 in a row alike, near or far: a prick, the left hand up from below, both in and torn out', () => {
    const way = (k: string): string => { const K = M.K.KNIFE_CARDS[k].keys, i = K.findIndex((q) => q.hit), a = K[i].key, l = a.left!; return `${!!a.stab} ${a.k} ${Math.abs(a.u) < 0.6} ${l.k} ${l.th} ${Math.abs(l.u) < 0.6} ${!!l.bare}`; };
    for (const l of [NEAR, FAR]) expect(new Set(l.map(way)).size).toBe(3);
  });
  it('the light reaches the front edge of what it strikes; 反撩 is only an edge, nothing by the hand or in the floor', () => {
    const { W, H, OX, OY } = M.T;
    for (const k of [...NEAR, 'dash', 'slipBehind']) {
      const h = doing(k, 0), d = spec(k), L = M.P.lineOf(h)!, box = d.hits![0].box as Box, on = new Set<number>(); let front = 0; expect(L.strokes.length, k).toBeGreaterThan(0);
      for (let t = d.hits![0].t - 0.04; t < d.cancel; t += STEP) { h.mt = t; M.st.game.atime += STEP; const c = M.T.trailNow(h)!.cells; for (let i = 0; i < W * H; i++) if (c[i]) { on.add(i); front = Math.max(front, i % W - OX + 1); } }
      expect(front, k).toBeGreaterThanOrEqual(box[1] - 2); expect(front, k).toBeLessThanOrEqual(box[1] + 8);
      if (k === 'atk2') for (const i of on) { const x = i % W - OX, y = Math.floor(i / W) - OY; expect(y, 'in the floor').toBeLessThanOrEqual(1); expect(Math.hypot(x, y + 24), 'by the hand').toBeGreaterThan(18); }
      h.mt = d.dur + 0.1; M.st.game.atime += STEP; expect(M.T.trailNow(h)!.cells.some((c) => c > 0), k).toBe(false);
    }
  });
  it('no point goes into the floor, and a frame drawn twice is the same twice', () => {
    for (const k of ALL) { const h = doing(k, 0); for (let t = 0; t < spec(k).dur; t += STEP) { h.mt = t; M.st.game.atime += STEP; const p = M.hp.heroPose(h); expect(JSON.stringify(M.hp.heroPose(h)), `${k} ${t}`).toBe(JSON.stringify(p)); if (p.off || p.ball) continue; for (const c of [p.cut!, M.C.leftOf(p.cut!)]) expect(M.C.swordAt(c, p.reach!, M.K.KNIFE, p.bob, p.off).tip[1], `${k} ${t}`).toBeLessThanOrEqual(M.C.FRONT); } }
  });
  it('a hand that throws, digs or hauls has no 匕首 in it, and has it again by the end', () => {
    const hands = (k: string, t: number, over: Partial<Hero> = {}): boolean[] => { const c = M.hp.heroPose(doing(k, t, over)).cut!; return [!c.bare, !c.left!.bare]; };
    expect(hands('far1', 0.06)).toEqual([false, true]); expect(hands('far2', 0.06)).toEqual([true, false]); for (const [k, t] of [['far3', 0.1], ['sand', 0.08], ['beartrap', 0.14], ['arrowRain', 0.14], ['knifeFan', 0.28], ['sweep', 0.12]] as const) expect(hands(k, t), k).toEqual([false, false]);
    for (const k of ALL.filter((q) => q !== 'back')) expect(hands(k, spec(k).dur), k).toEqual([true, true]);
  });
  it('the somersaults go once round and end upright; 影步 is all in the floor at its step and out as it strikes', () => {
    for (const [k, t] of [['back', 0.16], ['knifeFan', 0.25]] as const) { expect(Math.cos(M.hp.heroPose(doing(k, t)).rot), k).toBeLessThan(-0.8); expect(Math.cos(M.hp.heroPose(doing(k, spec(k).dur)).rot), k).toBeCloseTo(1, 2); }
    const d = spec('slipBehind'); expect(M.hp.heroPose(doing('slipBehind', d.slip!.t)).sink).toBeCloseTo(1, 6); expect(M.hp.heroPose(doing('slipBehind', d.hits![0].t)).sink ?? 0).toBe(0);
  });
  it('锁链钩 from near or far, or with a longer reach: hauled, his feet are off the floor all the way; hauling, his hands change at least once; at rest by the end', async () => {
    const H = M.sh, { makeMon } = await import('../../src/logic/combat');
    for (const kind of ['golem', 'skeleton'] as const) for (const [far, wide] of [[70, 1], [200, 1], [420, 2.5]] as const) {
      M.st.W.ents = []; const base = spec('hookChain'), d = structuredClone(base); d.hook!.range *= wide; H.resetShade();
      const h = doing('hookChain', 0, { x: 200, y: 220, move: d, hitDone: new Set() as never, atk: 10 } as never), m = makeMon(kind, 200 + far, 220); Object.assign(m, { hp: 1e6, maxHp: 1e6, state: 'idle', inv: 0 }); M.st.W.hero = h; M.st.W.ents = [m];
      const on: { lift: number; hand: number; left: number }[] = []; let caught = false;
      while (h.move && h.mt < h.move.dur) { h.mt += STEP; M.st.game.atime += STEP; H.hookStep(h, h.move, h.mt); const q = H.hookNow(h); if (q?.m) caught = true; const p = M.hp.heroPose(h), late = q?.m ? (h.mt - q.at) / d.hook!.drag : -1; if (late > 0.2 && late < 0.85) on.push({ lift: Math.min(p.liftA!, p.liftB!), hand: p.cut!.grip![0], left: p.cut!.left!.grip![0] }); }
      const says = `${kind} ${far}`; expect(caught, says).toBe(true); expect(on.length, says).toBeGreaterThan(3);
      if (H.hookNow(h)!.self) for (const q of on) expect(q.lift, says).toBeGreaterThan(4); else { const ahead = on.map((q) => q.hand > q.left); expect(new Set(ahead).size, says).toBe(2); }
      expect(H.hookNow(h)!.self, says).toBe(kind === 'golem'); Object.assign(h, { state: 'idle', move: null, mkey: null, st: 0 }); for (let f = 0; f < 8; f++) { M.st.game.atime += STEP; M.hp.heroPose(h); } const end = M.hp.heroPose(h).cut!; expect([!!end.bare, !!end.left!.bare], says).toEqual([false, false]);
    } M.st.W.ents = []; M.st.W.hero = null;
  });
  it('goes from one state into the next without a jump', () => {
    const G = M.st.game, h = hero(), pt = (): number[] => { const s = M.A.heldAt(M.hp.heroPose(h), 12)!; return s.hand; };
    const change = (over: Partial<Hero>, tick: (f: number) => Partial<Hero> = () => ({})): number => { let was = pt(), most = 0; Object.assign(h, over); for (let f = 0; f < 8; f++) { G.atime += STEP; Object.assign(h, tick(f)); const now = pt(); most = Math.max(most, Math.hypot(now[0] - was[0], now[1] - was[1])); was = now; } return most; };
    pt(); expect(change({ state: 'walk', vx: 92 }, (f) => ({ anim: f * STEP }))).toBeLessThan(12); expect(change({ state: 'run', vx: 172 }, (f) => ({ anim: f * STEP }))).toBeLessThan(12); expect(change({ state: 'idle', vx: 0 })).toBeLessThan(12); expect(change({ state: 'hurt', st: 0, stun: 0.4 }, (f) => ({ st: (f + 1) * STEP, stun: 0.4 - (f + 1) * STEP }))).toBeLessThan(26);
    const b = doing('back', 0); for (let t = 0; t <= 0.32; t += STEP) { b.mt = t; G.atime += STEP; M.hp.heroPose(b); } Object.assign(b, { state: 'idle', move: null, mkey: null, st: 0 }); for (let f = 0; f < 6; f++) { G.atime += STEP; expect(Math.cos(M.hp.heroPose(b).rot)).toBeGreaterThan(0.99); }
  });
});

describe('the 刺客 drawn (BACKLOG 286)', () => {
  it("an ink line all round, at most 24 colours, none of a status outline, no cold cyan, 诺瓦's hair, scarf and mark, in every pose", () => {
    for (const [at, h] of poses()) {
      const p = paint(h), ink = pixel(M.fig.INK_LINE), cols = new Set(p.data); cols.delete(0); expect(cols.size, at).toBeLessThanOrEqual(24);
      for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#000000', '#5fd0e0', '#a8eef6']) expect(cols.has(pixel(c)), `${at} ${c}`).toBe(false);
      let bare = 0; p.data.forEach((v, i) => { if (v && v !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; }); expect(bare, at).toBe(0);
      expect(n(p, [...M.body.HAIR, M.body.TIP]), at).toBeGreaterThan(8); expect(n(p, M.body.SCARF), at).toBeGreaterThan(12); if (!M.hp.heroPose(h).back) expect(n(p, [M.body.MARK, M.body.TIP]), at).toBeGreaterThan(3);
    }
  });
  it('standing, his own three: charcoal leathers no lower than the belt, the scarf over the nose, a 匕首 in each hand', () => {
    const p = paint(hero()), D = M.O.HIDE_DARK, S = ['#c9ced8', '#e6ebf2']; expect(n(p, D)).toBeGreaterThan(50); expect(n(p, [D[0]], (_x, y) => y > -9)).toBe(0);
    expect(n(p, M.body.SCARF, (x, y) => x >= 0 && x <= 8 && y > -33 && y < -26)).toBeGreaterThan(12); expect(n(p, S, (x) => x > 12)).toBeGreaterThan(5); expect(n(p, S, (x) => x < -8)).toBeGreaterThan(5);
  });
  it('a knife fewer on the belt for each thrown', async () => {
    const steel = (l: number): number => { M.gfx.frame.n++; const h = hero(); M.fig.figure(h, () => M.O.leathers(0, 0, 0, l)); return n(M.fig.pictureOf(h)!, ['#c9ced8']); }; const s = [0, 1, 2, 3, 4, 5, 6].map(steel); for (let i = 1; i < 7; i++) expect(s[i]).toBeGreaterThan(s[i - 1]);
  });
  it('the lowest of them all as he runs; the ball has both points out', () => {
    const top = (cls: string, over: Partial<Hero>): number => { M.st.save.cls = cls; const p = paint(hero(over)); return Math.floor(p.data.findIndex((v) => v !== 0) / p.w) - p.oy; }, run = { state: 'run', vx: 172, anim: 0.1 } as Partial<Hero>;
    for (const c of ['swordsman', 'gunner', 'mage']) expect(top('assassin', run), c).toBeGreaterThan(top(c, run) + 2); M.st.save.cls = 'assassin'; expect(n(paint(doing('roll', 0.15, { vx: 200 })), ['#c9ced8', '#e6ebf2'])).toBeGreaterThan(15);
  });
  it("the face is masked, its own and not the 剑士's; the shadow's too", () => {
    const p = M.faces.paintFace('hero', 'assassin'); expect(n(p, M.body.SCARF, (_x, y) => y >= 13 && y <= 17)).toBeGreaterThan(30); expect(n(p, ['#ffd36b'], (x, y) => x >= 9 && x <= 16 && y >= 10 && y <= 12)).toBe(4);
    for (const id of ['hero', 'shadow']) expect(M.faces.paintFace(id, 'assassin').data).not.toEqual(M.faces.paintFace(id, 'none').data);
  });
});
