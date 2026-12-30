// BACKLOG 296 (docs/ART.md 动作卡：猎人, 物件, 刺客的技能特效): the cards of 营火 and 蓄力射击 strike at the data's moments, a 爆炸陷阱 is laid with a 捕兽夹's hands; the bow bends as it is held; what is drawn of each, and nothing once it is over.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

const fills = new Set<string>(); let calls = 0;
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : () => { calls++; return { addColorStop() {} }; }), set: (_t, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') fills.add(String(v)); return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ A: await import('../../src/render/hunterArts'), T: await import('../../src/render/traps'), O: await import('../../src/render/hunterOutfit'), P: await import('../../src/render/swordPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), L: await import('../../src/logic/hunterArts'), Q: await import('../../src/logic/traps'), C: await import('../../src/logic/combat'), W: await import('../../src/logic/draw') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rect(): void {} }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'hunter'; M.st.game.atime += 5; M.st.W.hero = null; M.st.W.ents = []; M.L.resetHunterArts(); M.Q.resetTraps(); M.W.resetDraw(); fills.clear(); });
let cast = 1900;
const hero = (k: string, mt = 0, move = M.st.W.D.skills[k] as unknown as MoveSpec): Hero => ({ kind: 'hero', team: 0, state: 'move', mkey: k, move, x: 300, y: 230, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt, stun: 0, cast: ++cast, airAtk: false, inv: 0, hitDone: new Set(), once: new Set(), hp: 100, maxHp: 100, cds: {} }) as unknown as Hero;
const let_go = (full = true): MoveSpec => { const s = M.st.W.D.skills.fullDraw; return { ...s, hits: [{ ...s.release!.beam!, ...(full ? {} : { heavy: false }) }] } as unknown as MoveSpec; };

describe('the three of the second chapter drawn', () => {
  it('cards of their own, struck when the data says; a 爆炸陷阱 on that of the 捕兽夹', () => {
    const S = M.st.W.D.skills, at = (h: Hero): number => M.P.lineOf(h)!.keys.find((o) => o.hit >= 0)!.t; expect(at(hero('campfire'))).toBeCloseTo(S.campfire.fire!.t); expect(at(hero('blastTrap'))).toBeCloseTo(S.blastTrap.trap!.t); expect(M.P.lineOf(hero('blastTrap'))!.keys.length).toBe(M.P.lineOf(hero('beartrap'))!.keys.length);
    for (const b of ['hunter', null] as const) { M.st.save.branch = b; const L = M.P.lineOf(hero('fullDraw', 0, let_go()))!; expect(L.keys.find((o) => o.hit >= 0)!.t).toBeCloseTo(S.fullDraw.release!.beam!.t); expect(L.keys.length).toBeGreaterThanOrEqual(4); }
  });
  it('held, the hand draws the string farther back the longer', () => {
    const h = hero('fullDraw'); h.state = 'charge'; M.W.startCharge(h, 'fullDraw'); expect(M.O.drawn(h, [15, -20], [5, -20])).toBeCloseTo(10); expect(M.O.drawn(h, [15, -20], [-7, -20])).toBeCloseTo(22); fills.clear(); M.A.drawBowCharge(0, [15, -20]); expect(fills.size).toBeGreaterThan(0); M.W.resetDraw(); fills.clear(); M.A.drawBowCharge(0, [15, -20]); expect(fills.size).toBe(0);
  });
  it('the pot, lit, gone up, and nothing after; the fire till it is out; the line of the arrow, brighter from a full bow', () => {
    const h = hero('blastTrap'); M.st.W.hero = h; M.Q.trapStep(h, h.move!, 1); M.T.drawTraps(0); expect(fills).toContain('#b5663a'); const q = M.Q.trapsNow()[0]; q.t = 1; q.lit = 0.01; fills.clear(); M.T.drawTraps(0); expect(fills).toContain('#ff9a3a'); M.Q.trapTick(0.02); fills.clear(); M.T.drawTraps(0); expect(fills.size).toBe(0); M.A.drawHunterArts(0); expect(fills.size).toBeGreaterThan(2); M.st.game.atime += 0.5; fills.clear(); M.A.drawHunterArts(0); expect(fills.size).toBe(0);
    const f = hero('campfire'); M.st.W.hero = f; M.L.fireStep(f, f.move!, 1); M.A.drawFires(0); expect(fills.size).toBeGreaterThan(5); for (let i = 0; i < 90; i++) M.L.fireTick(f, 0.1); fills.clear(); M.A.drawFires(0); expect(fills.size).toBe(0);
    for (const full of [true, false]) { M.st.W.hero = hero('fullDraw', 0.07, let_go(full)); fills.clear(); M.A.drawHunterArts(0); expect(fills.has('#ffd36b'), `${full}`).toBe(full); } M.st.W.hero.mt = 0.35; fills.clear(); M.A.drawHunterArts(0); expect(fills.size).toBe(0);
  });
  it('thirty pots on the floor cost no more than a few fills', () => { const h = hero('blastTrap'); M.st.W.hero = h; for (let i = 0; i < 30; i++) { h.hitDone.clear(); h.x = 100 + i * 25; M.Q.trapStep(h, h.move!, 1); } M.T.drawTraps(0); calls = 0; M.T.drawTraps(0); expect(calls).toBeLessThan(60); });
});
