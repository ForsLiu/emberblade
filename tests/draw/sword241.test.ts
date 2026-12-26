// BACKLOG 241: the 剑士's moves gone over once more. The many cuts of 流光连斩 and 轮斩 are drawn at the very moments the fight
// strikes them, however fast the hero is and whenever that changes; a light fades towards its tail and has no straight edge
// behind him; 旋刃 shows his back; a sword held up in a fall is not chopped down on landing.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec, SkillSpec } from '../../src/logic/data';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ P: await import('../../src/render/swordPose'), B: await import('../../src/render/swordBeats'), T: await import('../../src/render/swordTrail'), C: await import('../../src/render/swordCards'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), S: await import('../../src/logic/saint'), wh: await import('../../src/logic/wheel'), H: await import('../../src/logic/hero'), flow: await import('../../src/logic/flow'), dojo: await import('../../src/logic/dojo') });
let M: Awaited<ReturnType<typeof load>>; const STEP = 1 / 60;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'swordsman'; M.flow.startDojo('title'); M.st.save.branch = 'saint'; M.S.resetSaint(); M.S.setWeapon('tachi'); M.dojo.setAttrs({ aspd: 0, cspd: 0 }); M.st.game.atime += 5; });
const skill = (k: string): SkillSpec => (M.st.W.D.skills as unknown as Record<string, SkillSpec>)[k];

/** Runs skill `k` as the fight does; when its many cuts landed, and what was drawn the frame each did: how far the sword is from straight ahead. */
function fight(k: string, each: (h: Hero) => void = () => {}): { real: number[]; drawn: number[]; off: number[] } {
  const h = M.st.W.hero!, d = M.wh.turnsMove(skill(k) as unknown as MoveSpec), real: number[] = [], off: number[] = []; h.x = 600; h.face = 1; let drawn: number[] = [];
  M.H.startMove(h, d, k as 'flurry'); const mv = h.move!;
  for (let i = 0; i < 200 && h.state === 'move' && h.move === mv; i++) {
    const was = h.multiT; each(h); M.st.game.atime += STEP; M.H.updateHero(h, STEP); if (h.move !== mv) break;
    drawn = M.B.beatsOf(h).slice(); if (h.multiT <= was) continue;
    const at = h.mt - ((mv.multi!.every ?? 0.1) - h.multiT); real.push(at); // split steps: it may have landed a little before the frame's end
    const L = M.P.lineOf(h)!, s = L.strokes.find((q) => Math.abs(q.at - at) < 1e-6), key = s && M.P.keyAt(L, at, null), own = s && (s.left ? M.C.leftOf(key!) : key!); off.push(own ? Math.abs(M.C.near(own.u, 0)) : 9);
  }
  return { real, drawn, off };
}

describe('the 剑士 gone over (BACKLOG 241)', () => {
  it('流光连斩 and 轮斩 are drawn striking when they strike, at any speed', () => {
    for (const [k, n] of [['flurry', 9], ['wheel', 5]] as const) for (const v of [0, 0.15, 0.37, 1, 2.6]) {
      M.dojo.setAttrs({ aspd: v, cspd: v / 2 }); const r = fight(k), at = `${k} +${v}`; if (!v) expect(r.real.length, at).toBe(n);
      expect(r.drawn.length, at).toBe(r.real.length); r.real.forEach((t, i) => expect(r.drawn[i], `${at} ${i}`).toBeCloseTo(t, 5)); for (const o of r.off) expect(o, at).toBeLessThan(0.01);
    }
  });

  it('and still do when the speed changes half way', () => {
    let f = 0; const r = fight('flurry', () => { if (++f === 22) M.dojo.setAttrs({ aspd: 0.8 }); if (f === 32) M.dojo.setAttrs({ aspd: 0.1 }); });
    expect(r.real.length).toBeGreaterThan(5); expect(r.drawn.length).toBe(r.real.length); r.real.forEach((t, i) => expect(r.drawn[i], `${i}`).toBeCloseTo(t, 5)); for (const o of r.off) expect(o).toBeLessThan(0.01);
  });

  const doing = (k: string, d: MoveSpec, mt: number): Hero => ({ kind: 'hero', state: 'move', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt, stun: 0, cast: 900 + Math.round(mt * 1000), airAtk: false, move: d, mkey: k, inv: 0, hp: 100, maxHp: 100, cds: {} }) as unknown as Hero;
  const move = (k: string): MoveSpec => (M.st.W.D.moves as unknown as Record<string, MoveSpec>)[k];

  it("a light is strongest at its head, thins to its tail with no gap, and comes up softly at the hero's shoulder", () => {
    M.st.save.branch = null; const { W, OX, OY } = M.T, h = doing('atk3', move('atk3'), 0.25), L = M.P.lineOf(h)!, s = L.strokes[0], c = M.T.trailNow(h)!.cells, box = move('atk3').hits![0].box!;
    const strong = (t: number, v: number): number => { const k = M.P.keyAt(L, t, null), [cx, cy] = M.C.middle(k), len = (box[1] - cx) * v, [ax, ay] = M.C.aim(k, L.r); return c[(Math.floor(cy + ay * len) + OY) * W + Math.floor(cx + ax * len) + OX] & 15; };
    const line = [0.8, 0.65, 0.5, 0.4].map((q) => strong(s.t0 + (s.t1 - s.t0) * q, 0.8)); for (let i = 1; i < line.length; i++) expect(line[i], line.join()).toBeLessThanOrEqual(line[i - 1]); expect(Math.min(...line), line.join()).toBeGreaterThan(0); expect(line[0]).toBeGreaterThan(line[3]);
    for (let y = 0; y < 180; y++) for (let x = 0; x < OX + 2; x++) expect(c[y * W + x] & 15, `${x - OX}, ${y - OY}`).toBeLessThanOrEqual(5); // nothing bright where it is cut off
  });

  it('旋刃 turns his back to us once a turn, and only while the sword is on the far side', () => {
    M.st.save.branch = null; const d = skill('spin') as unknown as MoveSpec; let back = 0, n = 0;
    for (let t = 0.1; t < 1.2; t += STEP) { M.st.game.atime += 1; const p = M.hp.heroPose(doing('spin', d, t)); n++; if (p.back) { back++; expect(Math.sin(p.cut!.u)).toBeLessThan(0); } } expect(back / n).toBeGreaterThan(0.15); expect(back / n).toBeLessThan(0.45);
  });

  it('coming down from a jump the sword goes down behind him, never over his head to the front', () => {
    M.st.save.branch = null; const h = { ...doing('atk1', move('atk1'), 0), state: 'jump', move: null, mkey: null, vz: -300, z: 20 } as unknown as Hero, G = M.st.game; for (let i = 0; i < 12; i++) { G.atime += STEP; M.hp.heroPose(h); }
    Object.assign(h, { state: 'idle', vz: 0, z: 0, st: 0 }); for (let i = 0; i < 20; i++) { G.atime += STEP; h.st += STEP; const k = M.hp.heroPose(h).cut!; expect(Math.sin(k.u) < -0.3 && Math.cos(k.u) > 0, `${i} ${k.u}`).toBe(false); }
  });
});
