// BACKLOG 251 (docs/ART.md 法杖的动作, M9 落地): the 魔法师 of no branch drawn, and on his 动作卡: three key poses or more for each action, neighbours of the
// 普攻 on different paths, every blow at the moment of the data, the staff's light over 杖扫's box, one state running into the next.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ S: await import('../../src/render/staffCards'), C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), A: await import('../../src/render/swordArm'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), body: await import('../../src/render/heroBody'), fit: await import('../../src/render/mageOutfit'), faces: await import('../../src/render/faces'), cr: await import('../../src/logic/crystal'), hc: await import('../../src/logic/heroClass'), gh: await import('../../src/logic/gunHits'), mg: await import('../../src/logic/mage') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'mage'; M.st.save.branch = null; M.st.game.atime = 1; M.cr.resetCrystal(); });

const STEP = 1 / 60; let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const spec = (k: string): MoveSpec => (M.hc.heroMoves() as unknown as Record<string, MoveSpec>)[k] ?? (M.st.W.D.skills[k] as unknown as MoveSpec);
const doing = (k: string, mt: number, over: Partial<Hero> = {}): Hero => hero({ state: 'move', mkey: k, move: spec(k), mt, z: k === 'air' ? 30 : 0, ...over });
const SKILLS = ['gust', 'blink', 'starcall', 'ray', 'gravity', 'slit', 'fireball', 'icicle', 'strike', 'iceWall', 'stormCloud', 'fireRain', 'salamander', 'iceWolf', 'trade', 'thunderbird', 'stoneGolem', 'chord', 'resonate', 'halt', 'portal', 'turnBack', 'drift', 'cycle', 'corridor'], ATTACKS = ['atk1', 'atk2', 'atk3', 'dash', 'air'], ALL = [...ATTACKS, 'back', 'roll', ...SKILLS];
const paint = (h: Hero): Pix => { M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!; };
const n = (p: Pix, cols: readonly string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % p.w - p.ox, Math.floor(i / p.w) - p.oy)) k++; }); return k; };
const poses = (): [string, Hero][] => [
  ['idle', hero()], ['walk', hero({ state: 'walk', vx: 92, anim: 0.2 })], ['run', hero({ state: 'run', vx: 172, anim: 0.2 })], ['run left', hero({ state: 'run', vx: -172, face: -1, anim: 0.2 })], ['jump', hero({ state: 'jump', vz: 200, z: 20 })], ['fall', hero({ state: 'jump', vz: -220, z: 20 })],
  ['guard', hero({ state: 'guard', st: 0.3 })], ['hurt', hero({ state: 'hurt', st: 0.1, stun: 0.2 })], ['air', hero({ state: 'air', vz: 50, z: 20 })], ['down', hero({ state: 'down', st: 0.3 })], ['getup', hero({ state: 'getup', st: 0.15 })],
  ...ALL.flatMap((k): [string, Hero][] => [0.04, 0.12, 0.25].map((t) => [`${k} ${t}`, doing(k, t)])),
];

describe('the 魔法师 on his 动作卡 (BACKLOG 251)', () => {
  it('every action has a card of three key poses or more, no two alike', () => {
    for (const k of ALL) { const c = M.S.STAFF_CARDS[k]; expect(c, k).toBeTruthy(); expect(new Set(c.keys.map((q) => JSON.stringify(q.key))).size, k).toBeGreaterThanOrEqual(3); expect(M.P.lineOf(doing(k, 0)), k).not.toBeNull(); }
    const S = M.S.STAFF_STILL; for (const l of [S.idle.slice(0, 3), [S.jump.up, S.jump.top, S.jump.fall, S.jump.land], S.hurt, S.air, [S.down, ...S.getup]]) expect(new Set(l.map((q) => JSON.stringify(q))).size).toBeGreaterThanOrEqual(3);
  });
  it('every card is in docs/ART.md word for word', async () => {
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'), src = fs.readFileSync('src/render/staffCards.ts', 'utf8'); let c = 0;
    for (const [, line] of src.matchAll(/'((?:\d|握|竖)[^']+)'/g)) { c++; expect(doc.includes(line.replace('!', '')), line).toBe(true); } expect(c).toBeGreaterThan(70);
  });
  it('two 普攻 in a row never go the same way: a jab, a level circle, a chop from over the head', () => {
    const way = (k: string): string => { const K = M.S.STAFF_CARDS[k].keys, i = K.findIndex((q) => q.hit), a = K[i - 1].key, b = K[i].key; return `${b.stab ? 'stab' : b.k} ${Math.round((b.u - a.u) / 1.5)}`; };
    expect(new Set(['atk1', 'atk2', 'atk3'].map(way)).size).toBe(3);
  });
  it('strikes at the moments of the data, and is at rest again by the end of the move', () => {
    const at = (k: string): number[] => { const d = spec(k) as unknown as Record<string, { t: number } & { t: number }[]>, h = d.hits ?? d.bolts; if (h) return h.map((q) => q.t); for (const f of ['star', 'pit', 'slit', 'ball', 'darts', 'strike', 'trade', 'chord', 'resonate', 'halt', 'wall', 'cloud', 'rain', 'portal', 'turn', 'drift', 'spirit', 'blink']) if (d[f]) return [d[f].t]; return [(d as unknown as { multi: { from: number } }).multi.from]; };
    for (const k of ALL.filter((q) => !['air', 'back', 'roll', 'cycle', 'resonate', 'corridor' /* they strike nobody, BACKLOG 262, 263, 265 */].includes(q))) { const L = M.P.lineOf(doing(k, 0))!; expect(L.keys.filter((q) => q.hit >= 0).map((q) => q.t), k).toEqual(at(k)); for (let i = 1; i < L.keys.length; i++) expect(L.keys[i].t, k).toBeGreaterThan(L.keys[i - 1].t); expect(L.keys.at(-1)!.t, k).toBeLessThanOrEqual(L.dur); }
  });
  it('坠地 stays head down until the floor is there, then is on one knee and up by the end', () => {
    const h = doing('air', 0.3), L = M.P.lineOf(h)!; expect(M.P.clockOf(h, L)).toBeLessThan(L.lands!); expect(M.hp.heroPose(h).kneel).toBeFalsy(); h.slammed = true; h.z = 0; expect(M.P.clockOf(h, L)).toBe(L.lands); expect(M.hp.heroPose(h).kneel).toBe(true); h.mt = L.dur; expect(M.P.clockOf(h, L)).toBeCloseTo(L.dur, 6);
  });
  it("杖扫's staff and light go over half of the floor its box strikes, to its front edge", () => {
    const { W, H, OX, OY } = M.T, d = spec('dash'), { t, box } = d.hits![0], [, hi, deep] = box, on = new Set<number>(), h = doing('dash', 0); let front = 0;
    for (let f = -2; f <= 2; f++) { h.mt = t + f * STEP; M.st.game.atime += STEP; const c = M.T.trailNow(h)!.cells; for (let i = 0; i < W * H; i++) if (c[i]) { on.add(i); front = Math.max(front, i % W - OX + 1); } }
    let k = 0, all = 0; const cy = M.S.STAFF_CARDS.dash.keys[1].key.cy; for (let x = 0; x < hi; x++) for (let v = -deep; v < deep; v++) { all++; if (on.has((Math.floor(v + cy) + OY) * W + x + OX)) k++; } expect(k / all).toBeGreaterThanOrEqual(0.5); expect(front).toBeGreaterThanOrEqual(hi - 2); expect(front).toBeLessThanOrEqual(hi + 8);
  });
  it('the crystal is where the light of 扫光 begins', () => {
    const p = M.hp.heroPose(doing('ray', 0.6)), s = M.A.heldAt(p, M.S.STAFF.head)!; expect([s.hand[0] + Math.cos(s.angle) * 18, s.hand[1]]).toEqual([26, -20]);
  });
  it('goes from one state into the next without a jump, and a frame drawn twice is the same twice', () => {
    const G = M.st.game, h = hero(), pt = (): number[] => { const s = M.A.heldAt(M.hp.heroPose(h), 18)!; return [s.hand[0] + Math.cos(s.angle) * 18 * s.k, s.hand[1] + Math.sin(s.angle) * 18 * s.k]; };
    const change = (over: Partial<Hero>, tick: (f: number) => Partial<Hero> = () => ({})): number => { let was = pt(), most = 0; Object.assign(h, over); for (let f = 0; f < 6; f++) { G.atime += STEP; Object.assign(h, tick(f)); const now = pt(); expect(pt()).toEqual(now); most = Math.max(most, Math.hypot(now[0] - was[0], now[1] - was[1])); was = now; } return most; };
    pt(); expect(change({ state: 'walk', vx: 92 }, (f) => ({ anim: f * STEP }))).toBeLessThan(26); expect(change({ state: 'run', vx: 172 }, (f) => ({ anim: f * STEP }))).toBeLessThan(26); expect(change({ state: 'idle', vx: 0 })).toBeLessThan(26);
    expect(change({ state: 'hurt', st: 0, stun: 0.4 }, (f) => ({ st: (f + 1) * STEP, stun: 0.4 - (f + 1) * STEP }))).toBeLessThan(30);
  });
  it('steps as it walks: 普攻, 引星 and 扫光 carried along move the feet', () => {
    for (const k of ['atk1', 'starcall', 'ray']) { const feet = (anim: number): string => { const p = M.hp.heroPose(doing(k, 0.13, { vy: 55, anim, ...(k === 'atk1' ? { move: M.mg.mageAttack('atk1') } : {}) })); return `${p.legA} ${p.legB}`; }; expect(feet(0.1), k).not.toBe(feet(0.35)); }
  });
});

describe('the 魔法师 drawn (BACKLOG 251)', () => {
  it("an ink line all round, at most 24 colours, none of a status outline, no cold cyan, 诺瓦's three marks, in every pose", () => {
    for (const lit of [0, 3]) for (const [at, h] of poses()) {
      M.cr.setCrystal(lit); M.st.W.hero = h; const p = paint(h), ink = pixel(M.fig.INK_LINE), cols = new Set(p.data); cols.delete(0); expect(cols.size, at).toBeLessThanOrEqual(24);
      for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#000000', '#5fd0e0', '#a8eef6']) expect(cols.has(pixel(c)), `${at} ${c}`).toBe(false);
      let bare = 0; p.data.forEach((v, i) => { if (v && v !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; }); expect(bare, at).toBe(0);
      expect(n(p, [...M.body.HAIR, M.body.TIP]), at).toBeGreaterThan(8); expect(n(p, M.body.SCARF), at).toBeGreaterThan(12); expect(n(p, [M.body.MARK, M.body.TIP]), at).toBeGreaterThan(3);
    } M.st.W.hero = null;
  });
  it('standing, his own three: the robe down to the ankles with silver stars, the hood behind the neck, the staff with its crystal', () => {
    const p = paint(hero()), R = M.fit.ROBE; expect(n(p, R, (_x, y) => y >= -9 && y < -3)).toBeGreaterThan(50); expect(n(p, ['#c9ced8'], (_x, y) => y > -15 && y < -3)).toBeGreaterThanOrEqual(4);
    expect(n(p, R, (x, y) => x < -4 && y > -34 && y < -23)).toBeGreaterThan(20); expect(n(p, ['#8fb4ff', '#4a78c8'], (x, y) => x > 8 && y < -28)).toBeGreaterThanOrEqual(10); expect(n(p, ['#94693f'], (x) => x > 8)).toBeGreaterThan(10);
  });
  it('the crystal turns gold a face at a time; full, his edge is lit', () => {
    const gold = [0, 1, 2, 3].map((l) => { M.cr.setCrystal(l); return n(paint(hero()), ['#b08d57', '#ffd36b', '#fff6d8'], (x, y) => x > 8 && y < -28); }); for (let i = 1; i < 4; i++) expect(gold[i]).toBeGreaterThan(gold[i - 1]);
    const edge = (l: number): number => { M.cr.setCrystal(l); const h = M.st.W.hero = hero(); return n(paint(h), ['#b08d57'], (_x, y) => y > -26); }; expect(edge(3)).toBeGreaterThan(edge(2) + 5); M.st.W.hero = null;
  });
  it('running, the robe streams behind; rolling, a corner of the hood and the staff are still seen', () => {
    const tail = (h: Hero): number => n(paint(h), M.fit.ROBE, (x, y) => x < -11 && y > -14); expect(tail(hero({ state: 'run', vx: 172, anim: 0.1 }))).toBeGreaterThan(tail(hero()) + 8);
    const b = paint(doing('roll', 0.15, { vx: 200 })); expect(n(b, M.fit.ROBE)).toBeGreaterThan(80); expect(n(b, ['#94693f', '#4a78c8'])).toBeGreaterThan(15);
  });
  it("the face has the hood's edge, its own and not the 剑士's; the shadow's too", () => {
    const p = M.faces.paintFace('hero', 'mage'); expect(n(p, M.fit.ROBE, (_x, y) => y > 11)).toBeGreaterThan(60); expect(n(p, ['#ffd36b'], (x, y) => x >= 9 && x <= 16 && y >= 10 && y <= 13)).toBe(4); expect(p.data).not.toEqual(M.faces.paintFace('hero', 'none').data); expect(M.faces.paintFace('shadow', 'mage').data).not.toEqual(M.faces.paintFace('shadow', 'none').data);
  });
  it('held down, 普攻 whitens one enemy at most every flashGap s, the 大飞弹 always; 扫光 never', () => {
    const m = {} as never, B = spec('atk1').bolts![0], big = spec('atk3').bolts![0], ray = spec('ray').multi!, F = (h: unknown, k: string): number => M.gh.hitFlash(h as never, Object.assign(m, { flash: 0 }), true, k); expect(F(B, 'atk1')).toBe(0.1); M.st.game.atime += 0.1; expect(F(B, 'atk2')).toBe(0.05); expect(F(big, 'atk3')).toBe(0.1); M.st.game.atime += 0.3; expect(F(B, 'atk1')).toBe(0.1); M.st.game.atime += 1; expect(F(ray, 'ray')).toBe(0.03);
  });
});
