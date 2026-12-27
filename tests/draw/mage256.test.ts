// BACKLOG 256 (docs/ART.md 套装和史诗的特效·魔法师的): the moves the 通用防具套 make of a 魔法师's have a card of their own where they need one; everything drawn at every moment of them, no picture ever throws.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'getTransform' ? (() => ({ e: 0, f: 0 })) : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), hs: await import('../../src/render/heroSprite'), hp: await import('../../src/render/heroPose'), A: await import('../../src/render/swordArm'), S: await import('../../src/render/staffCards'), R: await import('../../src/render/mageSets'), mk: await import('../../src/render/staffMarks'), L: await import('../../src/logic/mageSets'), sm: await import('../../src/logic/setMoves'), P: await import('../../src/render/swordPose') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { const { W, save, game } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); save.cls = 'mage'; save.branch = null; game.atime = 1; });
let cast = 0;
const hero = (over: Partial<Hero>): Hero => ({ kind: 'hero', state: 'move', x: 300, y: 220, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: ++cast, airAtk: false, inv: 0, hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;
const made = (k: string, id: string): MoveSpec => { const { W } = M.st, B = W.D.sets[id].byCls!.mage.bonus; return M.L.mageForm({ ...B['3'], ...B['5'] }, W.D.skills[k] as unknown as MoveSpec); };

describe('魔法师 in the 通用防具套, drawn', () => {
  it('灰烬 5 件: the staff straight up while the light goes round, the crystal over the head, whichever way it points', () => {
    const d = made('ray', 'ash'); for (const t of [0.13, 0.4, 0.8, 1.3]) { const h = hero({ mkey: 'ray', move: d, mt: t }), s = M.A.heldAt(M.hp.heroPose(h), M.S.STAFF.head)!; expect(Math.cos(s.angle), String(t)).toBeCloseTo(0, 1); expect(s.hand[1] + Math.sin(s.angle) * M.S.STAFF.head).toBeLessThan(-42); }
    const plain = hero({ mkey: 'ray', move: M.st.W.D.skills.ray as unknown as MoveSpec, mt: 0.5 }), s = M.A.heldAt(M.hp.heroPose(plain), M.S.STAFF.head)!; expect(Math.sin(s.angle)).toBeCloseTo(0, 1);
  });
  it('its finisher is a card of its own, struck at the moment of the data', () => { const f = M.st.W.D.sets.ash.byCls!.mage.bonus['5']!.finish!, c = M.S.STAFF_CARDS.finish; expect(c.heavy).toBe(true); expect(c.keys.find((q) => q.hit)!.t).toBe(f.pull.time); const h = hero({ mkey: 'ray', move: { dur: f.dur, cancel: f.dur, hits: [{ t: f.pull.time, box: f.box }], setFx: { kind: 'finish' } } as unknown as MoveSpec, mt: 0.15 }); expect(M.P.lineOf(h)!.keys.some((q) => q.hit === 0)).toBe(true); });
  it('the star grows from a fist to a bucket, always clear of the head', () => { expect(M.R.starSize(0) * 2).toBeLessThanOrEqual(8); expect(M.R.starSize(1) * 2).toBeGreaterThanOrEqual(20); for (const p of [0, 0.5, 1]) expect(M.R.starHigh(p) - M.R.starSize(p)).toBeGreaterThan(50); });
  it('every moment of all of them is drawn', () => {
    const { W, game } = M.st; W.ents = [];
    for (const [k, id] of [['starcall', 'nightwatch'], ['ray', 'ash'], ['blink', 'brass']] as const) for (const face of [1, -1] as const) for (let t = 0; t < 1.4; t += 0.05) {
      const d = made(k, id), h = hero({ mkey: k, move: d, mt: Math.min(t, d.dur), face }); W.hero = h; game.atime = 1 + t; if (k === 'starcall') { M.st.W.D.skills.starcall.star!; M.L.hoardHolds(h, d, 0.08, 0.3); } if (k === 'blink' && t < 0.05) M.L.layTrail(h, (d as unknown as { trail: Parameters<typeof M.L.layTrail>[1] }).trail, 200, 220, 1);
      expect(() => { M.hs.drawHero(h, 100, 200); M.mk.drawStaffMarks(h); M.R.drawMageSetFloor(100); M.R.drawMageSets(100); }).not.toThrow();
    }
    M.L.resetMageSets(); W.hero = null;
  });
});
