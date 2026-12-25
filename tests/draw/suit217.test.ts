// BACKLOG 217 (docs/ART.md 重火器外骨骼): 重炮手 in 天降重装, looked at pixel by pixel: still one figure with an ink line and few colours, 诺瓦's
// hair, scarf and mark free of the iron, a weapon at the end of each arm, off the floor; without it nothing of it is there.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
type Mods = { hs: typeof import('../../src/render/heroSprite'); fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody'); heat: typeof import('../../src/logic/heat'); look: typeof import('../../src/render/heat') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody'), heat: await import('../../src/logic/heat'), look: await import('../../src/render/heat') };
});
beforeEach(() => { M.st.save.cls = 'gunner'; M.st.save.branch = 'cannon'; M.st.game.mode = 'play'; M.heat.resetHeat(); });
function paint(over: Partial<Hero> = {}): Pix {
  M.st.game.atime = 1; M.gfx.frame.n++;
  const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over } as unknown as Hero;
  M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!;
}
const skill = (k: string, mt: number): Partial<Hero> => ({ state: 'move', mkey: k, mt, move: M.st.W.D.skills[k] as Hero['move'] });
const n = (p: Pix, cols: readonly string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % p.w - p.ox, Math.floor(i / p.w) - p.oy)) k++; }); return k; };
const GREY = ['#8a8a9c', '#565668', '#363644', '#b4b4c4'];

describe('天降重装 drawn (BACKLOG 217)', () => {
  let suit: typeof import('../../src/logic/exosuit'), awake: typeof import('../../src/logic/awake');
  beforeAll(async () => { suit = await import('../../src/logic/exosuit'); awake = await import('../../src/logic/awake'); });
  /** The hero himself, the frame on him: `W.hero` is who wears it. */
  function worn(over: Partial<Hero> = {}, arms: string[] = [], t = 0.3): Pix {
    M.st.game.atime = 1; M.gfx.frame.n++;
    const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, cast: 1, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, cds: {}, mp: 100, h: 40, ...over } as unknown as Hero;
    M.st.W.hero = h; M.st.W.ents = []; suit.resetSuit(); awake.resetAwake(); awake.awakeOpen('exosuit'); const a = awake.awakeNow()!; a.left = a.time - 1; suit.suitTick(h, 0); expect(suit.suitNow()).not.toBeNull();
    for (const k of arms) suit.armFire(h, k); for (const r of suit.armsNow()) (r as { t: number }).t = t;
    M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!;
  }
  it('an ink line all round, at most 24 colours; white hair, red scarf and mark in sight; standing, gliding, shooting, all four firing, cold and hot', () => {
    for (const v of [0, 60, 99]) for (const [at, o, arms] of [['idle', {}, []], ['glide', { state: 'walk', vx: 138 }, []], ['left', { state: 'run', vx: -258, face: -1 }, []], ['jump', { state: 'jump', vz: 200, z: 20 }, []], ['guard', { state: 'guard' }, []], ['hurt', { state: 'hurt' }, []],
      ['guns', { state: 'move', mkey: 'atk1', mt: 0.07, move: suit.suitAttack(M.st.W.D.moves.gunner.atk1, M.st.W.D.moves.gunner) }, []], ['kick', skill('kick', 0.1), []], ['four', {}, ['bigShot', 'flamer', 'gatling', 'mortar']]] as [string, Partial<Hero>, string[]][]) {
      M.heat.setHeat(v); const p = worn(o, arms), ink = pixel(M.fig.INK_LINE), cols = new Set(p.data); cols.delete(0);
      expect(cols.size, at).toBeLessThanOrEqual(24); let bare = 0; p.data.forEach((c, i) => { if (c && c !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; }); expect(bare, at).toBe(0);
      expect(n(p, [...M.body.HAIR, M.body.TIP]), at).toBeGreaterThan(20); expect(n(p, M.body.SCARF), at).toBeGreaterThan(12); expect(n(p, [M.body.MARK, M.body.TIP]), at).toBeGreaterThan(3);
    }
  });
  it('iron over the head, behind the back, before the chest and low in front; about 58 high; the old rack is gone, and so is all of it without the state', () => {
    const p = worn(), spots: [string, (x: number, y: number) => boolean][] = [['mortar', (x, y) => x < -8 && y < -45], ['cannon', (x, y) => x > 14 && y < -36], ['gatling', (x, y) => x > 26 && y > -24 && y < -10], ['flamer', (x, y) => x > 20 && y > -12]];
    for (const [at, w] of spots) expect(n(p, GREY, w), at).toBeGreaterThan(12); const [, y, , h] = p.box(); expect(p.oy - y).toBeGreaterThan(54); expect(p.oy - y).toBeLessThan(68); expect(h).toBeGreaterThan(54);
    awake.resetAwake(); suit.resetSuit(); const q = paint(); for (const [at, w] of spots) expect(n(q, GREY, w), at).toBeLessThan(at === 'mortar' ? 6 : 1);
  });
});
