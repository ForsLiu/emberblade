// BACKLOG 238 (docs/ART.md 剑士的动作): the 剑士's cards run on the moves as they really are: three key poses or more for each
// action, neighbours of the 普攻 on different paths, the sword and its light over the hit box at the moment of the blow, one
// state running into the next, the same picture however often it is drawn.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
type Mods = { C: typeof import('../../src/render/swordCards'); P: typeof import('../../src/render/swordPose'); T: typeof import('../../src/render/swordTrail'); A: typeof import('../../src/render/swordArm'); hp: typeof import('../../src/render/heroPose'); st: typeof import('../../src/logic/state'); D: typeof import('../../src/logic/data'); hs: typeof import('../../src/render/heroSprite'); fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { C: await import('../../src/render/swordCards'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), A: await import('../../src/render/swordArm'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx') };
});
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'swordsman'; M.st.save.branch = null; M.st.game.atime = 1; });

let cast = 0;
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over }) as unknown as Hero;
const spec = (k: string): MoveSpec => (M.st.W.D.moves as unknown as Record<string, MoveSpec>)[k];
const doing = (k: string, mt: number, d = spec(k), over: Partial<Hero> = {}): Hero => hero({ state: 'move', mkey: k, move: d, mt, z: k === 'air' ? 30 : 0, ...over });
const BLOWS = ['atk1', 'atk2', 'atk3', 'dash', 'air'] as const, STEP = 1 / 60;

/** Everything the sword and its light go over from two frames before a blow to two after: cells of the light's grid. */
function swept(k: string, d: MoveSpec, t: number): Set<number> {
  const { W, H, OX, OY } = M.T, all = new Set<number>(), h = doing(k, 0, d);
  for (let f = -2; f <= 2; f++) {
    h.mt = t + f * STEP; if (h.mt < 0) continue; M.st.game.atime += STEP; const cells = M.T.trailNow(h)!.cells; for (let i = 0; i < W * H; i++) if (cells[i]) all.add(i);
    const s = M.A.heldAt(M.hp.heroPose(h), 30)!; for (let q = 0; q <= 30 * s.k; q += 0.5) all.add((Math.floor(s.hand[1] + Math.sin(s.angle) * q) + OY) * W + Math.floor(s.hand[0] + Math.cos(s.angle) * q) + OX);
  }
  return all;
}
/** How much of the box the swing covers, and how far forward its light goes: a level sweep over the floor (front × depth), any other over the box's face (front × height). */
function cover(k: string, d: MoveSpec, i: number): { share: number; front: number; level: boolean } {
  const { W, OX, OY } = M.T, { t, box } = d.hits![i], cells = swept(k, d, t), [lo, hi, depth, z0, z1] = box, L = M.P.lineOf(doing(k, 0, d))!, key = L.keys.find((q) => q.hit === i)!.key, level = key.th === 0 && (key.k ?? 0) < 0.5;
  let on = 0, n = 0, front = -99; for (const c of cells) front = Math.max(front, (c % W) - OX + 1);
  for (let x = Math.max(0, lo); x < hi; x++) for (let v = level ? -depth : z0; v < (level ? depth : z1); v++) { n++; if (cells.has((Math.floor(level ? v + key.cy : -v - 1) + OY) * W + Math.floor(x) + OX)) on++; }
  return { share: on / n, front, level };
}

describe('the 剑士 on his 动作卡 (BACKLOG 238)', () => {
  it('every action has three key poses or more, no two alike', () => {
    for (const [k, c] of Object.entries(M.C.CARDS)) { expect(c.keys.length, k).toBeGreaterThanOrEqual(3); expect(new Set(c.keys.map((q) => JSON.stringify(q.key))).size, k).toBe(c.keys.length); }
    const S = M.C.STILL; for (const [k, l] of [['idle', S.idle.slice(0, 3)], ['jump', Object.values(S.jump)], ['hurt', S.hurt], ['air', S.air], ['on the floor and up', [S.down, ...S.getup]]] as const) expect(new Set(l.map((q) => JSON.stringify(q))).size, k).toBeGreaterThanOrEqual(3);
  });

  it('reads a card as docs/ART.md writes it, and every card is there word for word', async () => {
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'), src = fs.readFileSync('src/render/swordCards.ts', 'utf8');
    expect(M.C.pose('斜挑-1.6 高9 k0.5 伸12 倾5 沉2 扭1 腿9/-7 提1/2 手-11,-22')).toMatchObject({ k: 0.5, th: -0.4, cy: -9, u: -1.6, reach: 12, lean: 5, crouch: 2, twist: 1, legA: 9, legB: -7, liftA: 1, liftB: 2, far: [-11, -22], both: 0 });
    for (const [, line] of src.slice(src.indexOf('CARDS:'), src.indexOf('BALL:')).split('\n').filter((l) => !l.includes('roll:')).join('\n').matchAll(/'(\d[^']+)'/g)) expect(doc.includes(line.replace('!', '')), line).toBe(true);
    expect(() => M.C.pose('转3')).toThrow();
  });

  it('two 普攻 in a row never go the same way: a level sweep outside in, a slant up from outside low, a chop over the head', () => {
    const way = (k: string): string => { const K = M.C.CARDS[k].keys, i = K.findIndex((q) => q.hit), a = K[i - 1].key, b = K[i + 1].key; return `${K[i].key.k} ${K[i].key.th} ${Math.sign(b.u - a.u)}`; };
    expect(new Set(['atk1', 'atk2', 'atk3'].map(way)).size).toBe(3); expect([way('atk1'), way('atk2'), way('atk3')]).toEqual(['null 0 -1', '0.6 -0.4 -1', '1 0 1']);
  });

  it('at every blow the sword and its light cover the hit box, reach its front edge and go no further, whatever branch and skill range', () => {
    for (const b of [null, 'blood', 'rune'] as const) for (const big of [1, 1.4]) for (const k of BLOWS) {
      M.st.save.branch = b; const d = M.D.clone(spec(k)); for (const h of d.hits!) h.box = h.box.map((v) => v * big) as typeof h.box;
      d.hits!.forEach((h, i) => {
        const c = cover(k, d, i), at = `${b} ${big} ${k} ${i} ${c.share.toFixed(2)} ${c.front}/${h.box[1]}`, stab = k === 'dash' && i === 0;
        expect(c.front, at).toBeGreaterThanOrEqual(h.box[1] - 2); expect(c.front, at).toBeLessThanOrEqual(h.box[1] + 8); if (!stab) expect(c.share, at).toBeGreaterThanOrEqual(0.5);
      });
    }
  });

  it("剑圣's faster and longer weapons strike on their own hit times, 双刀's second and third blows too", async () => {
    const { resetSaint, setWeapon } = await import('../../src/logic/saint');
    M.st.save.branch = 'saint'; const W = M.st.W.D.branches.saint!.core!.weapons as unknown as Record<string, Record<string, MoveSpec>>;
    for (const w of ['tachi', 'dual', 'light'] as const) for (const k of ['atk1', 'atk2', 'atk3', 'dash']) {
      setWeapon(w);
      const d = W[w][k], L = M.P.lineOf(doing(k, 0, d))!; expect(L.keys.filter((q) => q.hit >= 0).map((q) => q.t), `${w} ${k}`).toEqual(d.hits!.map((h) => h.t));
      for (let i = 1; i < L.keys.length; i++) expect(L.keys[i].t, `${w} ${k} ${i}`).toBeGreaterThan(L.keys[i - 1].t);
      expect(L.keys.at(-1)!.t, `${w} ${k}`).toBeLessThan(d.dur); const h = doing(k, 0, d); d.hits!.forEach((q) => { h.mt = q.t + STEP; M.st.game.atime += STEP; expect(M.T.trailNow(h)!.cells.some((c) => c > 0), `${w} ${k}`).toBe(true); });
    }
    resetSaint();
  });

  it('no light behind the back, none before the wind-up is over, none left a while after the stop; held by a hit-stop, it holds', () => {
    const { W, OX } = M.T;
    for (const k of ['atk1', 'atk2', 'atk3', 'dash']) {
      const h = doing(k, 0), L = M.P.lineOf(h)!; const lit = (mt: number): number[] => { h.mt = mt; M.st.game.atime += STEP; const c = M.T.trailNow(h)!.cells, out: number[] = []; c.forEach((v, i) => { if (v) out.push((i % W) - OX); }); return out; };
      expect(lit(L.strokes[0].t0 - 0.001), k).toEqual([]); expect(lit(L.strokes.at(-1)!.t1 + 0.17), k).toEqual([]);
      for (const s of L.strokes) expect(Math.min(...lit(s.t1)), k).toBeGreaterThanOrEqual(-14); // from the hand, which may be back by the hip
      const now = lit(L.strokes[0].t1); expect(lit(L.strokes[0].t1)).toEqual(now); // game time on, the move's clock not
    }
  });

  it('goes from one state into the next without a jump, and a frame drawn twice is the same twice', () => {
    const G = M.st.game, h = hero(), pt = (): number[] => { const s = M.A.heldAt(M.hp.heroPose(h), 30)!; return [s.hand[0] + Math.cos(s.angle) * 30 * s.k, s.hand[1] + Math.sin(s.angle) * 30 * s.k]; };
    /** The furthest the point goes in one frame (60 px or so where it would jump). */
    const change = (over: Partial<Hero>, tick: (f: number) => Partial<Hero> = () => ({})): number => { let was = pt(), most = 0; Object.assign(h, over); for (let f = 0; f < 6; f++) { G.atime += STEP; Object.assign(h, tick(f)); const now = pt(); expect(pt()).toEqual(now); most = Math.max(most, Math.hypot(now[0] - was[0], now[1] - was[1])); was = now; } return most; };
    pt(); expect(change({ state: 'walk', vx: 92 }, (f) => ({ anim: f * STEP }))).toBeLessThan(32); expect(change({ state: 'run', vx: 172 }, (f) => ({ anim: f * STEP }))).toBeLessThan(32); expect(change({ state: 'idle', vx: 0 })).toBeLessThan(32);
    expect(change({ state: 'move', mkey: 'atk1', move: spec('atk1'), mt: 0, cast: ++cast }, (f) => ({ mt: Math.min(0.04, (f + 1) * STEP) }))).toBeLessThan(40);
    expect(change({ state: 'hurt', st: 0, stun: 0.4, move: null, mkey: null }, (f) => ({ st: (f + 1) * STEP, stun: 0.4 - (f + 1) * STEP }))).toBeLessThan(40);
  });

  it('stands in key poses that the picture shows: the shoulders turn, the empty hand moves, the sword goes behind the body', () => {
    const shot = (mt: number): string => { const h = doing('atk1', mt); M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!.data.join(); };
    expect(new Set([0.04, 0.09, 0.13].map(shot)).size).toBe(3);
    const p = (mt: number) => M.hp.heroPose(doing('atk1', mt)); expect([p(0.04).twist, p(0.09).twist, p(0.13).twist]).toEqual([-1, 0, 1]);
    expect(M.A.heldAt(p(0.04), 30)!.behind).toBe(false); expect(M.A.heldAt(p(0.13), 30)!.behind).toBe(true);
    expect([0.02, 0.15, 0.3].map((t) => !!M.hp.heroPose(doing('roll', t)).ball)).toEqual([false, true, false]);
  });

  it('never puts the point into the floor, but for the 17 px towards the camera', () => {
    for (const b of [null, 'blood', 'rune'] as const) for (const k of ['atk1', 'atk2', 'atk3', 'dash']) { M.st.save.branch = b; const h = doing(k, 0); for (let t = 0; t < spec(k).dur; t += STEP) { h.mt = t; M.st.game.atime += STEP; const p = M.hp.heroPose(h), { tip } = M.C.swordAt(p.cut!, p.reach!, 30, p.bob, p.off); expect(tip[1], `${b} ${k} ${t}`).toBeLessThanOrEqual(M.C.FRONT); if (p.cut!.k === 1) expect(tip[1], `${b} ${k} ${t}`).toBeLessThanOrEqual(0.01); } }
  });

  it('in every pose that holds for a moment the sword is seen clear of the body, and never lies over the face', () => {
    const iron = ['#c9ced8', '#8a8f9c', '#555a6a'].map(pixel), G = M.st.game;
    const look = (h: Hero, at: string): void => {
      M.gfx.frame.n++; const p = M.hp.heroPose(h), s = M.A.heldAt(p, 30)!; M.hs.drawHero(h, 0, 0); const pic = M.fig.pictureOf(h)!, hx = -3 + p.lean, hy = -37 + p.bob + p.crouch; let seen = 0;
      for (let q = 3; q < 30 * s.k; q++) { const x = s.hand[0] + Math.cos(s.angle) * q, y = s.hand[1] + Math.sin(s.angle) * q; if (iron.includes(pic.data[(Math.floor(y) + pic.oy) * pic.w + Math.floor(x) + pic.ox])) seen++; if (!s.behind) expect(x > hx + 1 && x < hx + 8 && y > hy + 1 && y < hy + 8, `${at}: over the face`).toBe(false); }
      expect(seen, `${at}: seen`).toBeGreaterThanOrEqual(12);
    };
    look(hero(), 'idle'); look(hero({ state: 'walk', vx: 92, anim: 0.2 }), 'walk'); look(hero({ state: 'run', vx: 172, anim: 0.2 }), 'run'); for (const vz of [250, 0, -250]) look(hero({ state: 'jump', vz, z: 20 }), `jump ${vz}`);
    for (const st of [0.04, 0.17]) look(hero({ state: 'hurt', st, stun: 0.35 - st }), `hurt ${st}`); for (const st of [0.1, 0.2]) look(hero({ state: 'getup', st }), `getup ${st}`);
    for (const [k, mt] of [['atk1', 0.04], ['atk1', 0.15], ['atk2', 0.05], ['atk2', 0.17], ['atk3', 0.14], ['atk3', 0.3], ['dash', 0.13], ['dash', 0.25], ['air', 0.2]] as const) { G.atime += 1; look(doing(k, mt), `${k} ${mt}`); }
  });

  it('breathes as the card says: up, then one lower for three, the second and the fourth frame alike', () => {
    const at = [0, 1, 2, 3].map((i) => { M.st.game.atime = (i + 0.5) * Math.PI / 6 + Math.PI * 2 / 3; const p = M.hp.heroPose(hero()); return [p.bob + p.crouch, p.arm]; }); expect(at.map((q) => q[0])).toEqual([0, 1, 1, 1]); expect(at[1]).toEqual(at[3]);
  });

  it("a 完美格挡's star-white flash runs along the blade, standing or already striking back", async () => {
    const { guardPerfect } = await import('../../src/logic/guard'), h = hero({ state: 'guard', st: 0.05, cds: {} as Hero['cds'] }); M.st.W.hero = h; expect(guardPerfect(h)).toBe(true);
    for (const over of [{ state: 'idle' as const }, { state: 'move' as const, mkey: 'atk1', move: spec('atk1'), mt: 0.03 }]) {
      Object.assign(h, over); let n = 0; const c = new Proxy({}, { get: (_t, k) => (k === 'fillRect' ? (x: number, y: number, w: number, q: number) => { if (x === 11 && y === -2 && w === 26 && q === 4) n++; } : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
      M.gfx.frame.n++; M.gfx.drawTo(c as CanvasRenderingContext2D, () => M.hs.drawHero(h, 0, 0)); expect(n, over.state).toBe(1);
    }
    M.st.W.hero = null;
  });

  it('a move whose times are tuned in place takes its card along', () => {
    const d = spec('atk1'), h = doing('atk1', 0); M.P.lineOf(h); d.hits![0].t = 0.12; expect(M.P.lineOf(h)!.keys[1].t).toBe(0.12);
  });

  it('lets go of the sword only for good', () => {
    const G = M.st.game, h = hero({ state: 'down', st: 0.05 }); expect(M.hp.heroPose(h).drop).toBeUndefined(); expect(M.hp.heroPose(h).hop).toBe(3);
    Object.assign(h, { state: 'dead', st: 0 }); M.hp.heroPose(h); for (let i = 0; i < 20; i++) { G.atime += STEP; h.st += STEP; M.hp.heroPose(h); } expect(M.hp.heroPose(h).drop).toBe(1);
  });
});
