// BACKLOG 295 (docs/ART.md 动作卡：毒牙, 刺客的技能特效): the cards of 酸液瓶 and 麻痹针 strike at the data's moments; 撕裂 swings once for each cut the wound is due, left and right by turns; what is drawn of each, and nothing once it is over.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

const fills = new Set<string>();
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') fills.add(String(v)); return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ A: await import('../../src/render/venomArts'), P: await import('../../src/render/swordPose'), num: await import('../../src/render/numLook'), T: await import('../../src/render/twitch'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), L: await import('../../src/logic/venomArts'), F: await import('../../src/logic/afflict'), C: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { rect(): void {} }); M = await load(); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'assassin'; M.st.save.branch = 'venom'; M.st.game.atime += 5; M.st.W.hero = null; M.st.W.ents = []; M.L.resetVenomArts(); fills.clear(); });
let cast = 900;
const hero = (k: string, mt = 0): Hero => ({ kind: 'hero', team: 0, state: 'move', mkey: k, move: M.st.W.D.skills[k] as unknown as MoveSpec, x: 300, y: 230, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt, stun: 0, cast: ++cast, airAtk: false, inv: 0, hitDone: new Set(), once: new Set(), hp: 100, maxHp: 100, cds: {} }) as unknown as Hero;
const foe = (x: number) => { const m = M.C.makeMon('skeleton', x, 230); Object.assign(m, { state: 'idle', inv: 0, face: -1, hp: 1e6, maxHp: 1e6 }); M.st.W.ents.push(m); return m; };

describe('the three of the second chapter drawn', () => {
  it.each(['acid', 'numbDart'] as const)('%s: a card of its own, its moment that of the data', (k) => { const s = M.st.W.D.skills[k], L = M.P.lineOf(hero(k))!; expect(L.keys.find((o) => o.hit >= 0)!.t).toBeCloseTo(s.hits?.[0].t ?? s.acid!.t); expect(L.keys.length).toBeGreaterThanOrEqual(4); expect(L.keys.at(-1)!.t).toBeLessThanOrEqual(s.dur); });
  it('撕裂: a pose at each cut, one more for each 异常 the wound had; the trunk thrown the other way each time', () => {
    const K = M.st.W.D.skills.rend.rend!, at = (h: Hero): number[] => M.P.lineOf(h)!.keys.map((o) => +o.t.toFixed(3)), when = (n: number): number[] => Array.from({ length: n }, (_, i) => +(K.from + i * K.every).toFixed(3)); expect(at(hero('rend'))).toEqual(expect.arrayContaining(when(K.n)));
    const h = hero('rend', K.from), m = foe(330); M.st.W.hero = h; for (const s of ['blind', 'burn', 'numb'] as const) M.F.afflict(m, s, 'fang'); M.L.rendStep(h, h.move!, K.from); expect(at(h)).toEqual(expect.arrayContaining(when(K.n + 3))); expect(at(h)).not.toContain(when(K.n + 4).at(-1));
    const keys = M.P.lineOf(h)!.keys, bare = when(K.n + 2).map((t) => keys.find((o) => Math.abs(o.t - t) < 1e-3)!.key); bare.forEach((k, i) => expect(k.grip![0] > 0, `cut ${i}`).toBe(i % 2 === 0)); for (let i = 1; i < keys.length; i++) expect(keys[i].t).toBeGreaterThan(keys[i - 1].t);
  });
  it('the thread, the flask, the pool: seen while they are there', () => {
    const h = hero('numbDart', 0.15); M.st.W.hero = h; M.A.drawVenomArts(0); expect(fills).toContain(M.num.AIL_COL.numb); fills.clear(); h.mt = 0.37; M.A.drawVenomArts(0); expect(fills).not.toContain(M.num.AIL_COL.numb);
    const a = hero('acid', 0.13); M.st.W.hero = a; M.L.acidStep(a, a.move!, 0.13); fills.clear(); M.A.drawVenomArts(0); expect(fills.size).toBeGreaterThan(3); fills.clear(); M.A.drawAcid(0); expect(fills.size).toBe(0); M.L.acidTick(a, 1); M.A.drawAcid(0); expect(fills.size).toBeGreaterThan(2); fills.clear(); for (let i = 0; i < 9; i++) M.L.acidTick(a, 0.5); M.A.drawAcid(0); expect(fills.size).toBe(0);
  });
  it('whoever is numb jerks as it twitches, and two grains jump off it', () => { const m = foe(330); M.st.W.hero = hero('rend'); M.F.afflict(m, 'numb', 'numbDart'); expect(M.T.jolt(m)).toBe(0); M.F.tickAilments(m, M.st.W.D.status.numb.mob); expect(Math.abs(M.T.jolt(m))).toBe(2); M.A.drawTwitch(m, 0, 0); expect(fills).toContain(M.num.AIL_COL.numb); M.st.game.atime += 0.3; expect(M.T.jolt(m)).toBe(0); });
});
