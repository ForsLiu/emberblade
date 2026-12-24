// BACKLOG 206 (docs/ART.md M8 落地·枪手（没转职）): the 枪手 drawn, looked at pixel by pixel: the ink line and few colours in every
// pose, the marks of 诺瓦 and of the class, the height and the reach, the 枪托 held butt first, the cards and the faces.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { GunFx, Hero } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
type Mods = { hs: typeof import('../../src/render/heroSprite'); fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); body: typeof import('../../src/render/heroBody'); fit: typeof import('../../src/render/gunnerOutfit'); gun: typeof import('../../src/render/gunner'); faces: typeof import('../../src/render/faces'); cards: typeof import('../../src/render/classCards') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), body: await import('../../src/render/heroBody'), fit: await import('../../src/render/gunnerOutfit'), gun: await import('../../src/render/gunner'), faces: await import('../../src/render/faces'), cards: await import('../../src/render/classCards') };
});
beforeEach(() => { M.st.save.cls = 'gunner'; M.st.save.branch = null; });

function paint(over: Partial<Hero> = {}, t = 1): Pix {
  M.st.game.atime = t; M.gfx.frame.n++;
  const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over } as unknown as Hero;
  M.hs.drawHero(h, 0, 0); return M.fig.pictureOf(h)!;
}
const own = (k: 'atk1' | 'atk3' | 'butt' | 'reload' | 'dash' | 'air', mt: number, o: Partial<Hero> = {}): Partial<Hero> => ({ state: 'move', mkey: k === 'butt' ? 'atk3' : k, mt, move: M.st.W.D.moves.gunner[k] as Hero['move'], ...o });
const skill = (k: string, mt: number, o: Partial<Hero> = {}): Partial<Hero> => ({ state: 'move', mkey: k, mt, move: M.st.W.D.skills[k] as Hero['move'], ...o });
const roll = (mt: number): Partial<Hero> => ({ state: 'move', mkey: 'roll', mt, vx: 200, move: { dur: 0.4 } as Hero['move'] });
const poses = (): [string, Partial<Hero>][] => [
  ['idle', {}], ['walk', { state: 'walk', vx: 92, anim: 0.2 }], ['run', { state: 'run', vx: 172, anim: 0.2 }], ['run left', { state: 'run', vx: -172, face: -1, anim: 0.2 }], ['jump', { state: 'jump', vz: 200 }], ['fall', { state: 'jump', vz: -220 }],
  ['roll', roll(0.13)], ['guard', { state: 'guard' }], ['hurt', { state: 'hurt' }], ['air', { state: 'air', vz: 50 }], ['down', { state: 'down' }], ['dead', { state: 'dead' }], ['getup', { state: 'getup' }],
  ['shot', own('atk1', 0.07)], ['slug', own('atk3', 0.13)], ['turning the gun', own('butt', 0.05)], ['butt', own('butt', 0.17)], ['reload', own('reload', 0.2)], ['slide', own('dash', 0.12, { vx: 250 })], ['jump shot', own('air', 0.1)],
  ...['kick', 'scatter', 'grenade', 'fanfire', 'spinKick', 'hover', 'bigShot', 'flamer', 'windup', 'turret'].map((k): [string, Partial<Hero>] => [k, skill(k, 0.15)]),
  // BACKLOG 211: the moves the 通用 sets make of them have no `hits` (散弹's balls) or no `shots` (the ring after 快枪): once the picture threw
  ['balls', skill('scatter', 0.15, { move: { ...M.st.W.D.skills.scatter, hits: undefined, shots: [{ ...M.st.W.D.moves.gunner.atk1.shots![0], t: 0.1 }] } as Hero['move'] })], ['ring', skill('fanfire', 0.15, { move: { dur: 0.3, cancel: 0.3, hits: [{ t: 0.15, box: [-40, 44, 20, 0, 48], gun: true }], setFx: { kind: 'finish' } } as unknown as Hero['move'] })],
];
const n = (p: Pix, cols: readonly string[], where: (x: number, y: number) => boolean = () => true): number => { const c = cols.map(pixel); let k = 0; p.data.forEach((v, i) => { if (v && c.includes(v) && where(i % p.w - p.ox, Math.floor(i / p.w) - p.oy)) k++; }); return k; };

describe('the 枪手 drawn (BACKLOG 206)', () => {
  it('an ink line all round, at most 24 colours, none of a status outline, none of the long night\'s cold cyan, in every pose', () => {
    for (const [at, o] of poses()) {
      const p = paint(o), ink = pixel(M.fig.INK_LINE), cols = new Set(p.data); cols.delete(0);
      expect(cols.size, at).toBeGreaterThan(8); expect(cols.size, at).toBeLessThanOrEqual(24);
      for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#000000', '#5fd0e0', '#a8eef6']) expect(cols.has(pixel(c)), `${at} ${c}`).toBe(false);
      let bare = 0; p.data.forEach((v, i) => { if (v && v !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; }); expect(bare, at).toBe(0);
    }
  });

  it('诺瓦\'s three marks in every pose; standing, the class\'s: hat and goggles, the coat to the calf, the revolver, brass rounds, the lantern', () => {
    for (const [at, o] of poses()) { const p = paint(o); expect(n(p, [...M.body.HAIR, M.body.TIP]), at).toBeGreaterThan(8); expect(n(p, M.body.SCARF), at).toBeGreaterThan(12); expect(n(p, [M.body.MARK, M.body.TIP]), at).toBeGreaterThan(3); }
    const p = paint(), hide = M.fit.HIDE, rows = [...Array(p.h).keys()].map((y) => n(p, hide, (_x, v) => v === y - p.oy));
    expect(Math.max(...rows.slice(p.oy - 42, p.oy - 34))).toBeGreaterThanOrEqual(18); // the brim, wider than the shoulders
    expect(n(p, [M.body.HAIR[0], M.body.HAIR[1], M.body.TIP], (x, y) => x < -1 && y > -38 && y < -27)).toBeGreaterThan(12); // hair out from under it behind
    expect(n(p, [M.body.HAIR[0], M.body.TIP], (x, y) => x > 1 && y > -38 && y < -32)).toBeGreaterThan(1); // and in front
    expect(n(p, ['#b4b4c4', '#fff6d8'], (_x, y) => y < -37)).toBeGreaterThanOrEqual(4); // the glasses
    expect(n(p, hide, (_x, y) => y >= -9 && y < -4)).toBeGreaterThan(15);
    expect(n(p, ['#8a8a9c', '#b4b4c4'], (x) => x > 8)).toBeGreaterThan(6);
    expect(n(p, [M.body.MARK, M.body.LAMP_EDGE], (x, y) => x < 1 && y > -22 && y < -14)).toBeGreaterThanOrEqual(5);
    expect(n(p, [M.body.SCARF[0]], (x, y) => x < 0 && y > -14 && y < -9)).toBeGreaterThan(0);
  });

  it('one lantern at the belt, the coat hanging or thrown back', () => {
    for (const [at, o] of [['idle', {}], ['walk', { state: 'walk', vx: 92, anim: 0.2 }], ['run', { state: 'run', vx: 172, anim: 0.2 }], ['fall', { state: 'jump', vz: -220 }], ['slide', own('dash', 0.12, { vx: 250 })]] as [string, Partial<Hero>][]) {
      // its flame is the scarf's light orange, 1 px wide, low at the hip
      const p = paint(o), cols = new Set<number>(); p.data.forEach((v, i) => { const x = i % p.w - p.ox, y = Math.floor(i / p.w) - p.oy; if (v === pixel(M.body.SCARF[0]) && x > -14 && x < 6 && y > -14 && y < 0) cols.add(x); }); expect(cols.size, at).toBe(1);
    }
  });

  it('as tall as the 剑士 but for the hat, the hat at most 8 px over that, the boots on the floor', () => {
    const p = paint(), [, y, , h] = p.box(), top = p.oy - y - 1; expect(top).toBeGreaterThan(38); expect(top).toBeLessThanOrEqual(46); expect(y + h - 1 - p.oy).toBeLessThanOrEqual(1);
  });

  it('running, the coat streams behind; standing it hangs', () => {
    // behind: past the heel, below the belt
    const tail = (o: Partial<Hero>): number => n(paint(o), M.fit.HIDE, (x, y) => x < -11 && y > -15); expect(tail({})).toBeLessThan(8); expect(tail({ state: 'run', vx: 172, anim: 0.1 })).toBeGreaterThan(15);
  });

  it('the 枪托 lands butt first: wood out in front where a shot has its barrel; its reach stays inside the blow\'s', () => {
    const wood = ['#94693f', '#6b4a2f'], steel = ['#8a8a9c', '#b4b4c4'], ahead = (x: number): boolean => x >= 24;
    const b = paint(own('butt', 0.17)), s = paint(own('atk1', 0.15));
    expect(n(b, wood, ahead)).toBeGreaterThan(15); expect(n(b, steel, ahead)).toBe(0); expect(n(s, wood, (x) => x >= 18)).toBe(0); expect(n(s, steel, (x) => x >= 16)).toBeGreaterThan(5);
    const [x, , w] = b.box(); expect(x + w - b.ox).toBeLessThanOrEqual(M.st.W.D.moves.gunner.butt.hits![0].box[1]);
  });

  it('the fire is where the barrel ends, whichever way it points; the leg of a 回旋踢射 is seen past the coat', async () => {
    const { BARREL } = await import('../../src/logic/gunner'), steel = ['#8a8a9c', '#b4b4c4'];
    for (const [at, o, [x, z]] of [['level', own('atk1', 0.07), BARREL.level], ['air', own('air', 0.07), BARREL.air], ['up', skill('spinKick', M.st.W.D.skills.spinKick.hits![1].t + 0.01), BARREL.up], ['hover', skill('hover', 0.3), BARREL.hover]] as [string, Partial<Hero>, readonly [number, number]][])
      expect(n(paint(o), steel, (u, v) => Math.hypot(u - x, -v - z) <= 5), at).toBeGreaterThan(1);
    expect(n(paint(skill('spinKick', 0.05)), M.fit.GUN_DRESS.legs, (x) => x > 5)).toBeGreaterThan(8);
  });

  it('a muzzle\'s fire is 5 to 13 px of lamp orange with star gold in it; a shell is brass, turning as it falls', () => {
    const draw = (p: Partial<GunFx>): { c: string; x: number; w: number; h: number }[] => { const out: { c: string; x: number; w: number; h: number }[] = [], c = { globalAlpha: 1, fillStyle: '', fillRect(x: number, _y: number, w: number, h: number) { out.push({ c: this.fillStyle, x, w, h }); } }; M.gfx.drawTo(c as unknown as CanvasRenderingContext2D, () => M.gun.drawGunFx({ t: 'muzzle', x: 0, y: 0, z: 9, face: 1, vx: 0, vz: 0, life: 0.5, max: 0.5, size: 5, col: '#ff8a2a', ...p }, 50, 50)); return out; };
    for (const size of [5, 7, 11]) for (const face of [1, -1]) { const r = draw({ size, face }), lo = Math.min(...r.map((q) => q.x)), hi = Math.max(...r.map((q) => q.x + q.w)); expect(hi - lo).toBeGreaterThanOrEqual(5); expect(hi - lo).toBeLessThanOrEqual(13); expect(face > 0 ? lo : hi).toBe(50); expect(r.map((q) => q.c)).toEqual(expect.arrayContaining(['#ff8a2a', '#ffd36b', '#fff6d8'])); }
    const shell = (life: number): string => JSON.stringify(draw({ t: 'shell', col: '#b08d57', life, max: 0.75 })); expect(new Set([0.74, 0.68, 0.62, 0.56].map(shell)).size).toBe(2); expect(shell(0.7)).toContain('#b08d57');
  });

  it('a card is drawn as its own class whoever plays, and leaves the save as it was', () => {
    const seen: string[] = [], real = M.st.save, look = (id: string): string => {
      const at: string[] = [], p = new Proxy({}, { get: (_t, k) => (k === 'clearRect' || k === 'fillRect' ? () => { at.push(real.cls + real.branch); } : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true }) as CanvasRenderingContext2D; M.gfx.frame.n++; M.cards.drawClassCard(p, id); return at.at(-1)!; };
    real.cls = 'swordsman'; real.branch = 'blood'; seen.push(look('gunner'), look('swordsman')); expect([real.cls, real.branch]).toEqual(['swordsman', 'blood']);
    real.cls = 'gunner'; real.branch = null; seen.push(look('gunner'), look('swordsman')); expect([real.cls, real.branch]).toEqual(['gunner', null]);
    expect(seen).toEqual(['gunnernull', 'swordsmanblood', 'gunnernull', 'swordsmannull']);
  });

  it('the face: hat, goggles with a glint, white hair both sides, the scarf, starlight in the eyes; the shadow\'s has the hat too', () => {
    const p = M.faces.paintFace('hero', 'gunner'), at = (cols: string[], x0: number, x1: number, y0: number, y1: number): number => n(p, cols, (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
    expect(at([...M.fit.HIDE], 1, 22, 1, 10)).toBeGreaterThan(70); expect(at(['#fff6d8'], 7, 17, 4, 7)).toBeGreaterThanOrEqual(2); const hair = ['#f4eee2', '#cfc8cc', '#fff6d8'];
    expect(at(hair, 1, 7, 11, 16)).toBeGreaterThan(5); expect(at(hair, 17, 22, 11, 16)).toBeGreaterThan(1); expect(at(['#ff7a3a', '#e8551f'], 1, 22, 16, 22)).toBeGreaterThan(25); expect(at(['#ffd36b'], 9, 16, 10, 13)).toBe(4);
    const cols = new Set<number>(); for (let y = 1; y < 23; y++) for (let x = 1; x < 23; x++) cols.add(p.data[y * 24 + x]); expect(cols.size).toBeLessThanOrEqual(27); // the ground's two and the ink line not counted
    expect(M.faces.paintFace('shadow', 'gunner').data).not.toEqual(M.faces.paintFace('shadow', 'none').data);
  });
});
