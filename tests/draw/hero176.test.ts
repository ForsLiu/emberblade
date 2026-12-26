// BACKLOG 176 (docs/ART.md M6 统一重画): the redrawn hero, looked at pixel by pixel: the ink line all round, few colours, the
// marks of every branch, enough frames, the body's height. The canvas is a stand-in; render/pix.ts paints for real.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Hero } from '../../src/logic/types';
import type { Pose } from '../../src/render/heroPose';
import { Pix, pixel } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
type Mods = { hs: typeof import('../../src/render/heroSprite'); fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody'); fit: typeof import('../../src/render/heroOutfit') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody'), fit: await import('../../src/render/heroOutfit') };
});

type Branch = 'blood' | 'rune' | 'saint' | null;
const LOOKS: Branch[] = [null, 'blood', 'rune', 'saint'];
/** The pixels (0: none) of the hero in a state. */
function paint(branch: Branch, over: Partial<Hero> = {}, t = 1, pose?: Pose): Pix {
  M.st.save.branch = branch; M.st.game.atime = t; M.gfx.frame.n++;
  const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over } as unknown as Hero;
  const as = pose && { pose, hand: 'great' as const, scarf: true as const };
  M.hs.drawHero(h, 0, 0, undefined, as);
  return M.fig.pictureOf(as ?? h)!;
}
const roll = (mt: number): Partial<Hero> => ({ state: 'move', mkey: 'roll', mt, vx: 200, move: { dur: 0.4 } as Hero['move'] });
const POSES: [string, () => Partial<Hero>][] = [
  ['idle', () => ({})], ['walk', () => ({ state: 'walk', vx: 92, anim: 0.2 })], ['run', () => ({ state: 'run', vx: 172, anim: 0.2 })], ['run left', () => ({ state: 'run', vx: -172, face: -1, anim: 0.2 })],
  ['jump', () => ({ state: 'jump', vz: 200 })], ['roll', () => roll(0.13)], ['guard', () => ({ state: 'guard' })], ['hurt', () => ({ state: 'hurt' })], ['down', () => ({ state: 'down' })],
];
const has = (p: Pix, c: string): boolean => p.data.includes(pixel(c));
/** The highest and lowest painted rows, from the feet up. */
const rows = (p: Pix, only?: string[]): { top: number; low: number } => { let top = -99, low = 99; const want = only?.map(pixel); p.data.forEach((v, i) => { if (!v || (want && !want.includes(v))) return; const y = p.oy - Math.floor(i / p.w); top = Math.max(top, y); low = Math.min(low, y - 1); }); return { top, low }; };

describe('the redrawn hero (BACKLOG 176)', () => {
  it('has an ink line all round and at most 24 colours, none of them a status outline\'s, in every pose of every branch', () => {
    for (const b of LOOKS) for (const [name, s] of POSES) {
      const p = paint(b, s()), ink = pixel(M.fig.INK_LINE), at = `${b} ${name}`, cols = new Set(p.data); cols.delete(0);
      expect(cols.size, at).toBeGreaterThan(8); expect(cols.size, at).toBeLessThanOrEqual(24);
      for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#000000']) expect(cols.has(pixel(c)), `${at} ${c}`).toBe(false);
      let bare = 0; p.data.forEach((v, i) => { if (v && v !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; });
      expect(bare, at).toBe(0);
    }
  });

  it('keeps the three marks of the hero in every branch, and each branch its own', () => {
    for (const b of LOOKS) { const p = paint(b); for (const c of [M.body.TIP, M.body.HAIR[0], M.body.SCARF[1], M.body.MARK]) expect(has(p, c), `${b} ${c}`).toBe(true); }
    expect(has(paint('blood'), M.fit.BLOOD)).toBe(true); expect(has(paint('rune'), M.fit.GHOST)).toBe(true); expect(has(paint('saint'), '#5a72c8')).toBe(true);
    // tucked into a ball too: no two alike
    const balls = LOOKS.map((b) => paint(b, roll(0.13)).data.join()); expect(new Set(balls).size).toBe(4);
  });

  it('stands as tall as before (head to floor, the hair a few px over 38) with the boots on the floor; on one knee it is lower', async () => {
    for (const b of LOOKS) {
      if (b === 'saint') (await import('../../src/logic/saint')).setWeapon('tachi'); // 巨剑 stands up over the shoulder (BACKLOG 240)
      const p = rows(paint(b), [...M.body.HAIR, M.body.TIP]); expect(p.top, `${b}`).toBeGreaterThanOrEqual(38); expect(p.top, `${b}`).toBeLessThanOrEqual(43);
      expect(rows(paint(b), ['#6b4a2f']).low, `${b}`).toBeGreaterThanOrEqual(0);
      const k = rows(paint(b, {}, 1, M.hs.kneelPose()), [M.body.HAIR[0]]); expect(k.top, `${b}`).toBeLessThan(p.top - 6);
    }
    expect(M.hs.kneelPose(1)).toMatchObject({ crouch: 0, lean: 0 }); expect(M.hs.kneelPose(1).kneel).toBeUndefined(); // up again
  });

  it('moves in enough frames: 4 of breath, 6 of a walk and of a run', () => {
    const count = (n: number, f: (i: number) => Pix): number => new Set(Array.from({ length: n }, (_, i) => f(i).data.join())).size;
    expect(count(24, (i) => paint(null, {}, 1 + i * Math.PI * 2 / 3 / 24))).toBeGreaterThanOrEqual(4);
    // the clock held still: only the legs' cycle changes the picture
    expect(count(48, (i) => paint(null, { state: 'walk', vx: 92, anim: i * Math.PI * 2 / 10 / 48 }))).toBe(6);
    expect(count(48, (i) => paint(null, { state: 'run', vx: 172, anim: i * Math.PI * 2 / 15 / 48 }))).toBe(6);
  });

  it('cloth feels the speed late: half a beat behind, and lets go of it as late', () => {
    const o = {}, g = M.st.game; g.atime = 10; expect(M.fig.follow(o, 0, 0).x).toBe(0);
    g.atime += 1 / 60; const first = M.fig.follow(o, 172, 0).x; expect(first).toBeGreaterThan(0); expect(first).toBeLessThan(40);
    expect(M.fig.follow(o, 172, 0).x).toBe(first); // the same instant drawn again moves nothing (frozen, status outline)
    for (let i = 0; i < 60; i++) { g.atime += 1 / 60; M.fig.follow(o, 172, 0); } expect(M.fig.follow(o, 172, 0).x).toBeGreaterThan(160);
    g.atime += 1 / 60; expect(M.fig.follow(o, 0, 0).x).toBeGreaterThan(130);
  });

  it('a sketch of a hero (the class cards: no speeds given) still has the scarf, and 剑圣 the ponytail', () => {
    for (const b of LOOKS) expect(has(paint(b, { vz: undefined, vx: 0 }), M.body.SCARF[1]), `${b}`).toBe(true);
    expect(paint('saint', { vz: undefined }).data).toEqual(paint('saint', { vz: 0 }).data);
  });

  it('in 《斩影》 the mark goes out in every branch: a plain scar seen in its place, no star left', () => {
    for (const b of LOOKS) {
      M.st.save.branch = b; M.gfx.frame.n++;
      const h = { state: 'idle', vx: 0, vz: 0, face: 1 } as unknown as Hero, as = { pose: M.hs.kneelPose(), hand: 'great' as const, scarf: true as const, scar: true }, lit = { ...as, scar: false };
      M.hs.drawHero(h, 0, 0, undefined, as); M.hs.drawHero(h, 0, 0, undefined, lit);
      const p = M.fig.pictureOf(as)!, q = M.fig.pictureOf(lit)!, n = (v: Pix): number => v.data.filter((c) => c === pixel(M.body.MARK)).length;
      expect(p.data.filter((c) => c === pixel(M.body.SCAR)).length, `${b}`).toBeGreaterThanOrEqual(3); expect(n(p), `${b}`).toBeLessThan(n(q) - 3);
    }
  });

  it("光剑's light is see-through and flickers", async () => {
    const { lightBlade } = await import('../../src/render/saint'), seen = new Set<string>();
    for (const t of [0, 0.05, 0.1, 0.25]) { const al: number[] = []; const c = { globalAlpha: 1, fillStyle: '', fillRect() { al.push(this.globalAlpha); } }; M.gfx.drawTo(c as unknown as CanvasRenderingContext2D, () => lightBlade(t)); expect(Math.min(...al)).toBeLessThan(0.4); expect(c.globalAlpha).toBe(1); seen.add(al.join()); }
    expect(seen.size).toBe(4);
  });

  it("剑圣's 光剑 keeps the blade colour of the 史诗 worn (BACKLOG 130) on top of the light, solid", async () => {
    const { lightBlade } = await import('../../src/render/saint'), { epicTint } = await import('../../src/render/epicBlade');
    /** The last colour laid on the middle of the blade. */
    const heart = (epic: string | null): [string, number] => { let last: [string, number] = ['', 0]; const c = { globalAlpha: 1, fillStyle: '', fillRect(x: number, y: number, w: number, h: number) { if (x <= 14 && x + w > 14 && y <= 0 && y + h > 0) last = [this.fillStyle, this.globalAlpha]; } }; M.gfx.drawTo(c as unknown as CanvasRenderingContext2D, () => lightBlade(1, epic)); return last; };
    for (const e of ['bloodDrinker', 'flaw', 'requiemBlade']) expect(heart(e), e).toEqual([epicTint(e)!.blade, 1]);
    expect(heart(null)[1]).toBeLessThan(1);
  });

  it('is painted once a drawn frame however often it is drawn', () => {
    const h = { state: 'idle', vx: 0, face: 1, anim: 0 } as unknown as Hero; let n = 0; const real = Pix.prototype.finish;
    Pix.prototype.finish = function (...a) { n++; real.apply(this, a); };
    M.gfx.frame.n++; for (let i = 0; i < 9; i++) M.hs.drawHero(h, i, 0); expect(n).toBe(1);
    M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); expect(n).toBe(2); Pix.prototype.finish = real;
  });

  it('a pose of its own (an ending, the cage) is not taken for the hero already drawn in the same frame', () => {
    const h = { state: 'idle', vx: 0, face: 1, anim: 0 } as unknown as Hero; let n = 0; const real = Pix.prototype.finish;
    Pix.prototype.finish = function (...a) { n++; real.apply(this, a); };
    M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); M.hs.drawHero(h, 0, 0, undefined, { pose: M.hs.kneelPose(), hand: 'great', scarf: true }); expect(n).toBe(2); Pix.prototype.finish = real;
  });
});

describe('Pix', () => {
  it('a block not turned comes out the same as by the way that finds every pixel, mirrored, off the grid, see-through and over the edge too (BACKLOG 177)', () => {
    type Any = { scan(x: number, y: number, w: number, h: number, c: number, f: (u: number, v: number) => boolean): void };
    for (const face of [1, -1]) for (const [tx, ty] of [[0, 0], [0.5, 0.5], [0.3, -0.7]]) for (const al of [1, 0.6, 0.3]) for (const [x, y, w, h] of [[-6, -4, 12, 8], [2.4, -3.6, 5, 1], [-19, 3, 60, 40], [0, 0, 0.4, 3], [30, 0, 4, 4]]) {
      const [a, b] = [0, 1].map(() => { const p = new Pix(40, 40, 20, 20); p.fillStyle = '#506070'; p.fillRect(-4, -4, 8, 8); p.fillStyle = '#203040'; p.globalAlpha = al; p.scale(face, 1); p.translate(tx, ty); return p; });
      a.fillRect(x, y, w, h); const E = 1e-6; (b as unknown as Any).scan(x, y, w, h, pixel('#203040'), (u, v) => u >= x - E && u < x + w - E && v >= y - E && v < y + h - E);
      a.finish('#10142a', '#9a5a30'); b.finish('#10142a', '#9a5a30'); expect(a.data, `${face} ${tx} ${al} ${x}`).toEqual(b.data); expect(a.box()).toEqual(b.box());
    }
  });

  it('a polygon not turned comes out the same as by trying every pixel, mirrored and with its edge on pixel middles too (BACKLOG 178)', () => {
    type Any = { scan(x: number, y: number, w: number, h: number, c: number, f: (u: number, v: number) => boolean): void };
    const shapes = [[[-9, -7], [8, -3], [3, 9]], [[0, 0], [10, -8], [14, 2], [6, -1], [2, 11], [-12, 4]], [[-8, -8], [8, 8], [8, -8], [-8, 8]], [[-40, -5], [40, 0], [-40, 5]]];
    for (const face of [1, -1]) for (const [tx, ty] of [[0, 0], [0.5, 0.5], [0.1317, 0.2171], [0.4137, -0.7093]]) for (const al of [1, 0.6]) for (const S of shapes) {
      const [a, b] = [false, true].map((slow) => { const p = new Pix(40, 40, 20, 20); p.fillStyle = '#506070'; p.fillRect(-4, -4, 8, 8); p.fillStyle = '#203040'; p.globalAlpha = al; p.scale(face, 1); p.translate(tx, ty); p.beginPath(); S.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y)));
        if (!slow) p.fill(); else (p as unknown as Any).scan(-45, -45, 90, 90, pixel('#203040'), (u, v) => { let on = false; for (let i = 0, j = S.length - 1; i < S.length; j = i++) if (S[i][1] > v !== S[j][1] > v && u < (S[j][0] - S[i][0]) * (v - S[i][1]) / (S[j][1] - S[i][1]) + S[i][0]) on = !on; return on; });
        return p; });
      expect(a.data, `${face} ${tx} ${al} ${S}`).toEqual(b.data); expect(a.box()).toEqual(b.box());
    }
  });

  it('wiped, a picture is empty again, ink line and all (BACKLOG 178)', () => {
    const p = new Pix(40, 40, 20, 20); for (const [x, y, w, h] of [[-3, -3, 7, 7], [-40, -40, 80, 80]]) { p.fillStyle = '#203040'; p.fillRect(x, y, w, h); p.finish('#10142a', '#9a5a30'); p.clear(); expect(p.data.some((v) => v !== 0)).toBe(false); p.finish('#10142a', '#9a5a30'); expect(p.data.some((v) => v !== 0)).toBe(false); }
  });

  it('turns a block without holes or half-tones, lights the cloth away from the light, and inks round it', () => {
    const p = new Pix(40, 40, 20, 20); p.fillStyle = '#203040'; p.rotate(0.6); p.fillRect(-6, -4, 12, 8);
    const n = p.data.filter((v) => v).length; expect(n).toBeGreaterThan(90); expect(n).toBeLessThan(102); expect(new Set(p.data).size).toBe(2);
    p.finish('#10142a', '#9a5a30'); expect(new Set(p.data)).toEqual(new Set([0, pixel('#203040'), pixel('#10142a'), pixel('#9a5a30')]));
  });
});
