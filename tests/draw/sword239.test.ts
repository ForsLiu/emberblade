// BACKLOG 239 (docs/ART.md 动作卡): the 剑士's skills run on their cards: the common ones, the six basic ones, 血刃's, his
// awakening and its 解放. Three key poses or more each, blows at the moments the data gives, the box covered, no point in the
// floor, a leap on its own height whatever the speed.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec, SkillSpec } from '../../src/logic/data';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
type Mods = { C: typeof import('../../src/render/swordCards'); K: typeof import('../../src/render/swordSkills'); P: typeof import('../../src/render/swordPose'); T: typeof import('../../src/render/swordTrail'); A: typeof import('../../src/render/swordArm'); hp: typeof import('../../src/render/heroPose'); st: typeof import('../../src/logic/state'); D: typeof import('../../src/logic/data'); hs: typeof import('../../src/render/heroSprite'); gfx: typeof import('../../src/render/gfx') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { C: await import('../../src/render/swordCards'), K: await import('../../src/render/swordSkills'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), A: await import('../../src/render/swordArm'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), gfx: await import('../../src/render/gfx') };
});
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'swordsman'; M.st.save.branch = 'blood'; M.st.game.atime = 1; });

const STEP = 1 / 60, G = 980; let cast = 0;
const skill = (k: string): SkillSpec => (M.st.W.D.skills as unknown as Record<string, SkillSpec>)[k];
/** Card `k`'s own move: a skill, 拔刀术 let go, 夺血 that caught nobody, 血星坠. */
function move(k: string): { d: MoveSpec; key: string } {
  if (k === 'drainMiss') { const s = skill('drain'); return { key: 'drain', d: { ...s, dur: s.grab!.whiff.dur, cancel: s.grab!.whiff.dur } as unknown as MoveSpec }; }
  if (k === 'starFall') { const u = skill('bloodStar').unleash!; return { key: 'bloodStar', d: { ...u, cancel: u.dur } as unknown as MoveSpec }; }
  const s = skill(k) as unknown as MoveSpec & { release?: object }; return { key: k, d: { ...s, ...(s.release ?? {}) } as MoveSpec };
}
function doing(k: string, mt: number, over: Partial<Hero> = {}): Hero {
  const { d, key } = move(k), h = { kind: 'hero', state: 'move', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, move: d, mkey: key, inv: 0, hp: 100, maxHp: 100, slammed: false, cds: {}, ...over } as unknown as Hero; at(h, mt); return h;
}
/** Hero `h` `t` s into the move, off the floor as the leap has it. */
function at(h: Hero, t: number): void {
  h.mt = t; const hop = h.move?.hop; if (!hop) return; const land = 2 * hop / G; h.slammed = t >= land; h.vz = h.slammed ? 0 : hop - G * t; h.z = h.slammed ? 0 : hop * t - G * t * t / 2;
}
const ALL = (): string[] => Object.keys(M.K.SKILLS);

describe("the 剑士's skills on their 动作卡 (BACKLOG 239)", () => {
  it('every one has three key poses or more, and its blows come when the data says', () => {
    const when: Record<string, (s: SkillSpec) => number[]> = { rise: (s) => [s.hits![0].t], cleave: (s) => [s.hits![0].t], spin: (s) => [s.multi!.from], arc: (s) => [s.wave!.t], slash: (s) => [s.wave!.t], iceCircle: (s) => [s.circle!.t], fireCircle: (s) => [s.circle!.t], draw: (s) => [s.release!.cut!.t], drain: (s) => [s.grab!.t, s.grab!.inv[1]], frenzy: (s) => [s.pull!.t], bloodLink: (s) => [s.link!.t] };
    for (const k of ALL()) {
      const c = M.K.SKILLS[k], h = doing(k, 0), L = M.P.lineOf(h)!; expect(L, k).toBeTruthy(); expect(new Set(c.keys.map((q) => JSON.stringify(q.key))).size, k).toBeGreaterThanOrEqual(3);
      for (let i = 1; i < L.keys.length; i++) expect(L.keys[i].t, `${k} ${i}`).toBeGreaterThan(L.keys[i - 1].t); expect(L.keys.at(-1)!.t, k).toBeLessThanOrEqual(L.dur);
      if (when[k]) expect(L.keys.filter((q) => q.hit >= 0).map((q) => q.t), k).toEqual(when[k](skill(k)));
    }
    const f = skill('bloodStar').unleash!.fall!, L = M.P.lineOf(doing('starFall', 0))!; expect(L.keys.find((q) => q.hit >= 0)!.t).toBe(f.blast.t);
    for (let i = 1; i * f.pull.every <= f.pull.time + 1e-9; i++) expect(L.keys.some((q) => Math.abs(q.t - i * f.pull.every) < 1e-9 && q.key.far[0] === 6), `pull ${i}`).toBe(true);
    const D = M.P.lineOf(doing('drain', 0))!; for (const t of skill('drain').grab!.ticks) expect(D.keys.some((q) => q.t > t && q.t < t + 0.05 && q.key.lean === M.K.SIP.lean), `sip ${t}`).toBe(true);
  });

  it('a move timed otherwise in the data takes its card along', () => { skill('cleave').hits![0].t = 0.3; expect(M.P.lineOf(doing('cleave', 0))!.keys.find((q) => q.hit === 0)!.t).toBe(0.3); });

  it('every pose is in docs/ART.md word for word', async () => {
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'), src = fs.readFileSync('src/render/swordSkills.ts', 'utf8'), at0 = src.indexOf('export const SKILLS');
    const said = [...src.slice(at0).matchAll(/'((?:[\d.]+!? )?[^'\s]*\d[^']*)'/g)].map((m) => m[1].replace(/^[\d.]+!? /, '')).filter((l) => l !== '沉11' && l !== '沉9'); expect(said.length).toBeGreaterThan(60);
    for (const l of said) expect(doc.includes(l), l).toBe(true);
  });

  it('the sword and its light cover the box of what they strike, whatever the skill range', () => {
    const { W, H, OX, OY } = M.T;
    for (const big of [1, 1.4]) for (const k of ['rise', 'cleave', 'guillotine', 'spin']) for (const b of k === 'rise' || k === 'spin' ? [null, 'blood', 'rune'] as const : ['blood'] as const) {
      M.st.save.branch = b; const s = skill(k), grow = (x: number[]): number[] => x.map((v) => v * big); M.st.W.D = M.D.clone(M.st.W.D);
      const h = doing(k, 0), d = h.move! as MoveSpec; if (d.hits) d.hits = d.hits.map((q) => ({ ...q, box: grow(q.box) as typeof q.box })); if (d.multi) d.multi = { ...d.multi, box: grow(d.multi.box) as typeof d.multi.box }; if (d.slam) d.slam = { ...d.slam, range: d.slam.range * big, depth: d.slam.depth * big };
      const box = d.hits?.[0].box ?? d.multi?.box ?? [0, d.slam!.range, d.slam!.depth, 0, 30 * big], t = s.hits?.[0].t ?? s.multi?.from ?? 2 * s.hop! / G, cells = new Set<number>(), [from, to] = k === 'spin' ? [15, 15 + 14] : [-2, 2], L = M.P.lineOf(h)!, key = L.keys.find((q) => q.hit === 0)!.key;
      for (let f = from; f <= to; f++) { at(h, t + f * STEP); M.st.game.atime += STEP; const c = M.T.trailNow(h)!.cells; for (let i = 0; i < W * H; i++) if (c[i]) cells.add(i); const q = M.A.heldAt(M.hp.heroPose(h), 30)!; if (k !== 'spin') for (let r = 0; r <= 30 * q.k; r += 0.5) cells.add((Math.floor(q.hand[1] + Math.sin(q.angle) * r) + OY) * W + Math.floor(q.hand[0] + Math.cos(q.angle) * r) + OX); }
      let on = 0, n = 0, front = -99; for (const c of cells) front = Math.max(front, (c % W) - OX + 1); const flat = k === 'spin';
      for (let x = Math.max(-OX, box[0]); x < box[1]; x++) for (let v = flat ? -box[2] : box[3]; v < (flat ? box[2] : box[4]); v++) { n++; if (cells.has((Math.floor(flat ? v + key.cy : -v - 1) + OY) * W + Math.floor(x) + OX)) on++; }
      const says = `${b} ${k} ×${big}: ${(on / n).toFixed(2)}, ${front} of ${box[1]}`; expect(front, says).toBeGreaterThanOrEqual(box[1] - 2); expect(front, says).toBeLessThanOrEqual(box[1] + 8); expect(on / n, says).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('旋刃 goes round twice as slowly as it cuts, the body in four ways, and stops the way it was going', () => {
    const h = doing('spin', 0.08), m = skill('spin').multi!, L = M.P.lineOf(h)!, [, a, z, end] = L.keys; expect((a.key.u - z.key.u) / (Math.PI * 2)).toBeCloseTo((m.to - m.from) / (2 * m.every), 5); expect(end.key.u).toBeLessThan(z.key.u);
    const ways = new Set<string>(); for (let f = 0; f < 14; f++) { at(h, 0.3 + f * STEP); M.st.game.atime += STEP; const p = M.hp.heroPose(h); ways.add(`${!!p.flip} ${p.twist! > 0}`); expect(p.spin).toBe(false); } expect(ways.size).toBe(4);
  });

  it('坠星斩 and 断头台 follow the leap itself: the same pose at the same height however fast the clock runs, the blow with the landing', () => {
    for (const k of ['meteor', 'guillotine']) {
      const h = doing(k, 0.3), slow = M.hp.heroPose(h).arm; h.mt = 0.45; M.st.game.atime += 5; expect(M.hp.heroPose({ ...h, cast: ++cast }).arm).toBeCloseTo(slow, 6);
      const L = M.P.lineOf(h)!; at(h, 2 * h.move!.hop! / G + 0.001); expect(M.P.clockOf(h, L)).toBeCloseTo(L.lands!, 2); h.mt += 0.05; expect(M.P.clockOf(h, L)).toBeCloseTo(L.lands! + 0.05, 2);
    }
  });

  it('puts no point into the floor, leaves no light once it is over, and draws one frame twice alike', () => {
    for (const k of ALL()) {
      const h = doing(k, 0), dur = h.move!.dur; M.st.game.atime += 5;
      for (let t = 0; t < dur; t += STEP) {
        at(h, t); M.st.game.atime += STEP; const p = M.hp.heroPose(h); if (!p.off) expect(M.C.swordAt(p.cut!, p.reach!, 30, p.bob, p.off).tip[1], `${k} ${t}`).toBeLessThanOrEqual(M.C.FRONT);
        expect(JSON.stringify(M.hp.heroPose(h)), `${k} ${t}`).toBe(JSON.stringify(p)); M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); M.T.drawTrail(h, 0, 0, false); M.T.drawTrail(h, 0, 0, true);
      }
      if (k !== 'spin') { at(h, dur); expect(M.T.trailNow(h)?.cells.some((c) => c > 0) ?? false, k).toBe(false); }
    }
  });

  it('no pose that holds covers the face with the sword, or hides it all', () => {
    for (const [k, t] of [['rise', 0.25], ['meteor', 0.2], ['meteor', 0.65], ['drain', 1.08], ['cleave', 0.12], ['cleave', 0.4], ['arc', 0.25], ['slash', 0.2], ['iceCircle', 0.07], ['iceCircle', 0.29], ['fireCircle', 0.28], ['draw', 0.2], ['draw', 0.38], ['drain', 0.6], ['frenzy', 0.3], ['frenzy', 0.46], ['bloodRush', 0.15], ['bloodLink', 0.08], ['bloodLink', 0.32], ['guillotine', 0.64], ['bloodStar', 0.34], ['bloodStar', 0.5], ['starFall', 0.5], ['starFall', 1]] as const) {
      M.st.game.atime += 1; const h = doing(k, t), p = M.hp.heroPose(h), s = M.A.heldAt(p, 30)!, hx = -3 + p.lean + (p.nod ?? 0), hy = -37 + p.bob + p.crouch; expect(s.k * 30, `${k} ${t}: long enough to see`).toBeGreaterThanOrEqual(12);
      if (!s.behind) for (let q = 3; q < 30 * s.k; q++) { const x = s.hand[0] + Math.cos(s.angle) * q, y = s.hand[1] + Math.sin(s.angle) * q; expect(x > hx + 1 && x < hx + 8 && y > hy + 1 && y < hy + 8, `${k} ${t}: over the face`).toBe(false); }
      if (['rise', 'meteor', 'bloodStar', 'guillotine', 'iceCircle'].includes(k)) { const ax = 2 + p.lean * 0.6 + p.twist! * 3, ay = -26 + p.bob + p.crouch; for (let q = 0; q <= 1; q += 0.05) { const x = ax + (s.hand[0] - ax) * q, y = ay + (s.hand[1] - ay) * q; expect(x > hx + 1 && x < hx + 8 && y > hy + 1 && y < hy + 8, `${k} ${t}: the arm over the face`).toBe(false); } }
    }
  });

  it('a move a set added is on its own card (BACKLOG 240)', () => {
    const h = doing('spin', 0.1), own = M.P.lineOf(h)!; h.move = { dur: 0.3, cancel: 0.3, hits: [{ t: 0.15, box: [-40, 44, 20, 0, 48] }], setFx: { kind: 'finish' } } as unknown as MoveSpec; expect(M.P.lineOf(h)!.keys).not.toEqual(own.keys); expect(M.hp.heroPose(h).cut).toBeDefined();
  });

  it("弧光斩's light is the sword's own: no arc left by its wave or those split off it, still one by a 残光's", async () => {
    const { spawnWaveP } = await import('../../src/logic/projectiles'), h = doing('arc', 0.12), w = skill('arc').wave!, arcs = (o: object): number => { M.st.W.parts = []; spawnWaveP(h as never, w, undefined, undefined, o); return M.st.W.parts.filter((p) => p.t === 'arc').length; };
    M.st.W.hero = h; expect([arcs({}), arcs({ extra: true }), arcs({ boon: 'x' })]).toEqual([0, 0, 1]); M.st.W.hero = null; M.st.W.parts = []; M.st.W.projs = [];
  });

  it('格挡 comes up in 0.04 s and is held; 拔刀术 sinks as it fills; a 完美格挡 swings up and out', async () => {
    const { startCharge, resetDraw, chargeStep } = await import('../../src/logic/draw'), { guardPerfect, resetGuard } = await import('../../src/logic/guard'); resetGuard(); resetDraw();
    const h = doing('rise', 0, { state: 'guard', move: null, mkey: null }), G0 = M.st.game; M.hp.heroPose(h); G0.atime += 0.2; h.st = 0.2; const held = M.hp.heroPose(h); expect([held.crouch, held.far]).toEqual([3, [15, -28]]);
    M.st.W.hero = h; h.st = 0.05; expect(guardPerfect(h)).toBe(true); M.hp.heroPose(h); G0.atime += 0.05; expect(M.hp.heroPose(h).cut!.u).toBeCloseTo(-1.9, 5);
    M.st.save.branch = 'blood'; G0.atime += 1; startCharge(h, 'draw'); M.hp.heroPose(h); G0.atime += 0.1; const low = M.hp.heroPose(h).crouch; (await import('../../src/logic/input')).inp.held.draw = true; for (let i = 0; i < 90; i++) chargeStep(h, STEP); G0.atime += 0.2; expect(M.hp.heroPose(h).crouch).toBeCloseTo(7, 5); expect(low).toBeLessThan(5); resetDraw(); M.st.W.hero = null; M.hp.heroPose(h);
  });
});
