// BACKLOG 305d: the last small things of the 刺客's pictures: specks with no bar under them, his pools pale while a boss winds up, drops that are no bricks, a bow that bends at the last of the draw, a name tag clear of the marks beside him.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';

let rects: [string, number, number, number, number][] = [], style = '';
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : k === 'fillRect' ? (...q: [number, number, number, number]) => { rects.push([style, ...q]); } : k === 'fill' ? (p?: { r?: [number, number, number, number][] }) => { for (const q of p?.r ?? []) rects.push([style, ...q]); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') style = String(v); return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ O: await import('../../src/render/hunterOutfit'), H: await import('../../src/render/gearHud'), E: await import('../../src/logic/extraHit'), T: await import('../../src/logic/stats'), X: await import('../../src/render/venomFx'), A: await import('../../src/render/venomArts'), gfx: await import('../../src/render/gfx'), batch: await import('../../src/render/batch'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), L: await import('../../src/logic/venomArts'), F: await import('../../src/logic/afflict'), nest: await import('../../src/logic/nest'), C: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { r: number[][] = []; rect(...q: number[]): void { this.r.push(q); } moveTo() {} ellipse() {} }); M = await load(); });
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', team: 0, state: 'idle', mkey: null, move: null, x: 300, y: 230, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: 7, airAtk: false, inv: 0, hitDone: new Set(), once: new Set(), hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;
const foe = (x: number, y = 230): Mon => { const m = M.C.makeMon('skeleton', x, y); Object.assign(m, { state: 'idle', inv: 0, face: -1, hp: 1e6, maxHp: 1e6 }); M.st.W.ents.push(m); return m; };
const INK = '#141a2e', seen = (f: () => void): typeof rects => { rects = []; f(); M.batch.flush(M.gfx.g); return rects; };
beforeEach(() => { const { W, save, game } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave('assassin'), { lv: 40, branch: 'venom' }); game.atime += 5; W.ents = []; W.nums = []; W.hero = hero(); M.L.resetVenomArts(); M.nest.resetNest(); M.gfx.frame.n++; });

describe("the last small things (BACKLOG 305d)", () => {
  it('the specks far off: each in a dark edge of its own, none for what it has not', () => {
    for (const on of [['poison'], ['poison', 'numb', 'bleed']] as const) { const l = seen(() => M.X.specks(on, 0, 0)), ink = l.filter(([c]) => c === INK); expect(ink).toHaveLength(on.length); expect(Math.max(...ink.map(([, , , w]) => w))).toBeLessThanOrEqual(5); expect(l.filter(([c]) => c !== INK)).toHaveLength(on.length); }
  });
  it('his pools pale while a boss winds up, so the line of its warning reads; back as it strikes', () => {
    const b = foe(400); b.kind = 'boss'; expect(M.A.hush()).toBe(1); b.state = 'wind'; expect(M.A.hush()).toBeLessThan(0.7); b.state = 'act'; expect(M.A.hush()).toBe(1); b.kind = 'skeleton'; b.state = 'wind'; expect(M.A.hush()).toBe(1);
  });
  it('蓄力射击: the bow bends most at the last of the draw', () => {
    const deep = (pull: number): number => { const l = seen(() => M.O.longBow(pull)).filter(([c, , , w, h]) => c === '#9a7044' && w === 1 && h === 2).map(([, , y]) => y); return Math.max(...l) - Math.min(...l); };
    expect(deep(27) - deep(21)).toBeGreaterThanOrEqual(4); expect(deep(21)).toBeGreaterThan(deep(8));
  });
  it('a hit of a 史诗 on a post of endless life is counted as the number over it, not as nothing', () => {
    const p = foe(330); p.kind = 'post'; Object.assign(p, { post: { hp: null, size: 'boss', juggle: false, armor: false, hx: 330 } }); const n = (): { n: number; dmg: number } => ({ ...(M.T.runStats().gear['袖里刀'] ?? { n: 0, dmg: 0 }) }), a = n();
    expect(M.E.extraHit(p, { mult: 3 }, 300, '袖里刀')).toBe(true); const b = n(); expect(b.n).toBe(a.n + 1); expect(b.dmg - a.dmg).toBe(Number(M.st.W.nums.at(-1)!.v)); expect(b.dmg).toBeGreaterThan(a.dmg);
  });
  it('麻痹: a line across the chest wider than the body, light at its core', () => {
    const e = foe(330); M.F.afflict(e, 'numb', 'numbDart'); Object.assign(e.fx!.numb!, { last: M.st.game.atime - 0.02 }); const l = seen(() => M.A.drawTwitch(e, 100, 100)).filter(([c, , , w, h]) => c === '#fff6d8' && w === 1 && h === 1), xs = l.map(([, x]) => x); expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(e.w);
  });
  it('乱刺 with the bow: the blade at its end is longer than at rest', () => {
    const far = (): number => Math.max(...seen(() => M.O.longBow()).map(([, x, , w]) => x + w)), rest = far(); Object.assign(M.st.W.hero!, { state: 'move', mkey: 'jabs' }); expect(far()).toBeGreaterThanOrEqual(rest + 4);
  });
  it('a name tag goes up while somebody beside him stares after him, not else', () => {
    const h = M.st.W.hero!, m = foe(h.x - 30); expect(M.H.tagLift(h)).toBe(0); m.stare = { left: 0.5 } as Mon['stare']; expect(M.H.tagLift(h)).toBe(16); m.x = h.x + 200; expect(M.H.tagLift(h)).toBe(0);
  });
});
