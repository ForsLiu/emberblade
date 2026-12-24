// BACKLOG 183c (docs/ART.md M6 统一重画): the wind-ups and the "interrupted" poses that looked too much like something else are
// told apart by their silhouettes alone; what is dropped stays dropped; nothing goes into the floor; ribs apart.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { MobKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

/** Rectangles and ellipses (their boxes) drawn on the world itself, outside a figure. */
let laid: { c: string; a: number; x: number; y: number; w: number; h: number }[] = [];
const ctx = (): unknown => { const st: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }; return new Proxy(st, { get: (t, k: string) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => laid.push({ c: String(t.fillStyle), a: Number(t.globalAlpha), x, y, w, h }) : k === 'ellipse' ? (x: number, y: number, rx: number, ry: number) => laid.push({ c: String(t.fillStyle), a: Number(t.globalAlpha), x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }) : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
type Mods = { fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); cb: typeof import('../../src/logic/combat'); spr: typeof import('../../src/render/monsterSprites'); buck: typeof import('../../src/render/buck'); harold: typeof import('../../src/render/harold') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), cb: await import('../../src/logic/combat'), spr: await import('../../src/render/monsterSprites'), buck: await import('../../src/render/buck'), harold: await import('../../src/render/harold') };
});
const NIGHT: Partial<Mon> = { form: true, phase: 2 };
const boss = (id: string, over: Partial<Mon> = {}): Mon => Object.assign(M.cb.makeMon('boss', 0, 0, id), { face: 1, state: 'idle', st: 0, anim: 0.2, phase: 1, hp: 100, maxHp: 100 }, over);
const mob = (k: MobKind, over: Partial<Mon> = {}): Mon => Object.assign(M.cb.makeMon(k, 0, 0), { face: 1, state: 'idle', st: 0, anim: 0.2, inv: 0 }, over);
function paint(e: Mon, t = 1): Pix { M.st.game.atime = t; M.gfx.frame.n++; laid = []; M.spr.DRAW_MON[e.kind as 'boss'](e, 0, 0); return M.fig.pictureOf(e)!; }
const solid = (e: Mon): Uint8Array => Uint8Array.from(paint(e).data, (v) => (v ? 1 : 0));
const wind = (id: string, mv: string, over: Partial<Mon> = {}): Mon => boss(id, { ...over, state: 'wind', mv, st: M.st.W.D.bosses[id].attacks[mv].wind * 0.98 });
/** How much two silhouettes differ, as a share of all either covers. */
function apart(a: Uint8Array, b: Uint8Array): number { let off = 0, all = 0; a.forEach((v, i) => { if (v || b[i]) { all++; if (v !== b[i]) off++; } }); return off / all; }
/** The lowest painted row under the floor line. */
const under = (p: Pix): number => { const [, y, , h] = p.box(); return y + h - p.oy; };

describe('poses told apart (BACKLOG 183c)', () => {
  it('雷纳德: 盾推, 盾冲, 盾墙 and standing are four silhouettes, and his face is clear of the shield in each', () => {
    const face = pixel('#e6b48c'), poses = [boss('reynard'), ...['shove', 'charge', 'wall'].map((mv) => wind('reynard', mv))], sils = poses.map(solid), faces = poses.map((e) => paint(e).data.filter((v) => v === face).length);
    for (let i = 0; i < 4; i++) { for (let j = 0; j < i; j++) expect(apart(sils[i], sils[j]), `${i} ${j}`).toBeGreaterThan(0.25); expect(faces[i], `face ${i}`).toBeGreaterThan(faces[0] * 0.6); }
  });

  it('奥古斯丁 晨光 / 晨曦 / 摘星, 赛勒斯 星环 / 倒转 and 夜罚者 罪匣开 look like themselves', () => {
    const A = ['rays', 'dawn', 'pluck'].map((mv) => solid(wind('augustine', mv))); for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) expect(apart(A[i], A[j]), `augustine ${i} ${j}`).toBeGreaterThan(0.25);
    const ring = solid(wind('cyrus', 'ring')); expect(apart(ring, solid(boss('cyrus')))).toBeGreaterThan(0.25); expect(apart(ring, solid(wind('cyrus', 'rewind')))).toBeGreaterThan(0.25);
    expect(apart(solid(wind('victor', 'burst', NIGHT)), solid(boss('victor', NIGHT)))).toBeGreaterThan(0.4);
  });

  it('every interrupted boss and elite is thrown far out of its standing pose', () => {
    for (const [id, over] of [['harold', {}], ['foreman', {}], ['baul', {}], ['reynard', {}], ['victor', { mv: 'execute' }], ['victor', { mv: 'cleave' }], ['victor', { mv: 'execute', ...NIGHT }]] as const)
      expect(apart(solid(boss(id, { ...over, state: 'interrupted', st: 0.3 })), solid(boss(id, over))), `${id} ${JSON.stringify(over)}`).toBeGreaterThan(0.3);
    for (const k of ['golem', 'wraith'] as const) expect(apart(solid(mob(k, { state: 'interrupted', st: 0.2 })), solid(mob(k))), k).toBeGreaterThan(0.35);
    expect(apart(solid(mob('construct', { state: 'wind', mv: 'punch', st: M.st.W.D.monsters.construct.attacks.punch.wind * 0.98 })), solid(mob('construct')))).toBeGreaterThan(0.3);
  });

  it('are thrown out of it on the very frame of the blow (the hit stop holds it), and 维克多 gets up over several pictures', () => {
    for (const id of ['harold', 'foreman', 'baul', 'reynard', 'victor'] as const) expect(apart(solid(boss(id, { state: 'interrupted', mv: 'execute', st: 0 })), solid(boss(id))), id).toBeGreaterThan(0.25);
    for (const k of ['golem', 'wraith'] as const) expect(apart(solid(mob(k, { state: 'interrupted', st: 0 })), solid(mob(k))), k).toBeGreaterThan(0.25);
    const T = M.st.W.D.bosses.victor.brkStun!;
    for (const F of [{}, NIGHT]) for (const mv of ['execute', 'cleave']) { const up = Array.from({ length: 14 }, (_, i) => solid(i < 13 ? boss('victor', { ...F, state: 'interrupted', mv, st: T - 0.21 + i / 60 }) : boss('victor', F))); for (let i = 1; i < up.length; i++) expect(apart(up[i - 1], up[i]), `${mv} ${i}`).toBeLessThan(0.3); }
  });

  it('they come back into their stance as the stun ends, no jump', () => {
    for (const id of ['harold', 'foreman', 'baul', 'reynard', 'victor'] as const) { const T = M.st.W.D.bosses[id].brkStun!; expect(apart(solid(boss(id, { state: 'interrupted', mv: 'execute', st: T - 0.005 })), solid(boss(id))), id).toBeLessThan(0.2); }
    for (const k of ['golem', 'wraith'] as const) expect(apart(solid(mob(k, { state: 'interrupted', st: M.st.W.D.monsters[k].brkStun! - 0.005 })), solid(mob(k))), k).toBeLessThan(0.2);
  });

  it('the light goes with a rocked-back machine, throne or shield, and so does the smoke', () => {
    // where a point of the standing figure is once it has turned by `a` round (px, py)
    const turn = (x: number, y: number, a: number, px: number, py: number): [number, number] => [px + (x - px) * Math.cos(a) - (y - py) * Math.sin(a), py + (x - px) * Math.sin(a) + (y - py) * Math.cos(a)];
    const mid = (l: { x: number; y: number; w: number; h: number }): [number, number] => [l.x + l.w / 2, l.y + l.h / 2], near = (a: [number, number], b: [number, number], d: number, at: string): void => { expect(Math.abs(a[0] - b[0]), at).toBeLessThanOrEqual(d); expect(Math.abs(a[1] - b[1]), at).toBeLessThanOrEqual(d); };
    const spot = (id: string, s: Partial<Mon>, c = '#b08d57'): [number, number] => { paint(boss(id, s)); return mid(laid.filter((l) => l.c === c).sort((p, q) => q.w * q.h - p.w * p.h)[0]); }, hit: Partial<Mon> = { state: 'interrupted', st: 0.3 };
    near(spot('foreman', hit), turn(...spot('foreman', {}), -0.2, -30, -3), 1.6, 'foreman'); near(spot('baul', hit), turn(...spot('baul', {}), -0.26, -27, 0), 1.6, 'baul');
    const smoke = (s: Partial<Mon>): [number, number] => { paint(boss('foreman', s)); return mid(laid.find((l) => l.c === '#3b3340')!); }; near(smoke(hit), turn(...smoke({}), -0.2, -30, -3), 4, 'smoke');
    // the lantern sits in its niche: iron all round the glass
    const p = paint(boss('reynard', hit)), lamp = laid.find((l) => l.c === '#efe3c8')!, iron = pixel(M.fig.INK_LINE); let n = 0; for (let x = lamp.x - 2; x < lamp.x + lamp.w + 2; x++) for (let y = lamp.y - 2; y < lamp.y + lamp.h + 2; y++) if (p.data[(y + p.oy) * p.w + x + p.ox] === iron) n++;
    expect(n / ((lamp.w + 4) * (lamp.h + 4))).toBeGreaterThan(0.6);
  });

  it('处刑斩: broken, the greatsword ends flat on the floor; given up, it stands taller than the kneeling man', () => {
    const steel = (e: Mon): [number, number, number, number] => { const p = paint(e), c = ['#c3c8d2', '#8a8e98'].map(pixel); let l = 999, r = -999, t = 999, b = -999; p.data.forEach((v, i) => { if (!c.includes(v)) return; const x = i % p.w - p.ox, y = Math.floor(i / p.w) - p.oy; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }); return [l, r, t, b]; };
    const [l, r, t, b] = steel(boss('victor', { state: 'interrupted', mv: 'execute', st: 0.4 })); expect(r - l).toBeGreaterThan(45); expect(b - t).toBeLessThan(14); expect(b).toBeGreaterThan(-8);
    const up = steel(boss('victor', { state: 'dead', dead: true, end: 'yield', st: 0.5 })); expect(up[3] - up[2]).toBeGreaterThan(40);
  });

  it('赛琳娜: in rage a red ring round the eye, whatever HP is left; none before', () => {
    const red = (s: Partial<Mon>): boolean => { paint(boss('selene', s)); return laid.some((l) => l.c === '#ff6b6b'); };
    expect(red({ phase: 2, hp: 90 })).toBe(true); expect(red({ phase: 2, hp: 20 })).toBe(true); expect(red({ hp: 20 })).toBe(false); expect(red({ phase: 2, state: 'dead', dead: true, end: 'kneel' })).toBe(false);
  });

  it('nothing is drawn into the floor: 老霍克 through all of 转灯, 炸弹小鬼 on its back', () => {
    const T = M.st.W.D.bosses.hawk.attacks.spin.active ?? 0.4; for (let i = 0; i <= 20; i++) expect(under(paint(boss('hawk', { state: 'act', mv: 'spin', st: T * i / 20 }))), `spin ${i}`).toBeLessThanOrEqual(3);
    for (const s of [{ state: 'down', st: 0.3 }, { state: 'dead', dead: true, st: 0.3, hp: 0 }] as Partial<Mon>[]) expect(under(paint(mob('imp', s))), String(s.state)).toBeLessThanOrEqual(2);
  });

  it('转灯 still sweeps as far as it hits, ahead and behind', () => {
    const T = M.st.W.D.bosses.hawk.attacks.spin.active ?? 0.4, [lo, hi] = M.st.W.D.bosses.hawk.attacks.spin.box!; let a = 0, b = 0;
    for (let i = 0; i <= 40; i++) { const p = paint(boss('hawk', { state: 'act', mv: 'spin', st: T * i / 40 })), [x, , w] = p.box(); a = Math.max(a, x + w - p.ox); b = Math.max(b, p.ox - x); } expect(a).toBeGreaterThanOrEqual(hi); expect(b).toBeGreaterThanOrEqual(-lo);
  });

  it('骷髅兵 in one flat colour: the night shows between the ribs', () => {
    // two notches in the chest's back edge, each at least 2 px deep: a rib above and below stands out past it
    const p = paint(mob('skeleton')), edge = (y: number): number => { for (let x = -20; x < 20; x++) if (p.data[(y + p.oy) * p.w + x + p.ox]) return x; return 99; }; let deep = 0;
    for (let y = -30; y < -14; y++) { const up = Math.min(edge(y - 1), edge(y - 2), edge(y - 3)), low = Math.min(edge(y + 1), edge(y + 2), edge(y + 3)); if (edge(y) >= Math.max(up, low) + 2 && edge(y - 1) < edge(y)) deep++; } expect(deep).toBeGreaterThanOrEqual(2);
  });

  it("巴克's mallet stays on the floor where he knelt while he runs, and once he is gone; not in another room, not in a new fight", () => {
    const G = M.st.game, room = G.room, ents = M.st.W.ents; let at: number[] = []; const world = M.gfx.g as unknown as Record<string, unknown>, move = world.translate, image = world.drawImage; let x = 0;
    world.translate = (u: number): void => { x = u; }; world.drawImage = (): void => { at.push(x); };
    const floor = (): number[] => { at = []; M.gfx.frame.n++; M.buck.drawMalletLeft(0); return at; };
    try {
      const e = boss('buck', { x: 300, state: 'dead', dead: true, end: 'yield', st: 1 }); M.st.W.ents = [e]; paint(e); expect(floor()).toEqual([]); // still in his own picture
      Object.assign(e, { end: 'flee', x: 380, st: 0.4 }); paint(e); expect(floor()).toEqual([300]); M.st.W.ents = []; expect(floor()).toEqual([300]);
      G.room = room + 1; expect(floor()).toEqual([]); G.room = room; expect(floor()).toEqual([]);
      Object.assign(e, { end: 'yield' }); paint(e); paint(boss('buck')); M.st.W.ents = []; expect(floor()).toEqual([]);
    } finally { G.room = room; M.st.W.ents = ents; world.translate = move; world.drawImage = image; }
  });

  it("the floor warnings draw 哈罗德's fired beam faint near his feet", async () => {
    const { drawWarnings } = await import('../../src/render/warnings'), ents = M.st.W.ents;
    try { M.st.W.ents = [boss('harold', { x: 400, y: 200, cdir: 1, state: 'act', mv: 'beam', st: 0.1 })]; laid = []; drawWarnings(0); const a = (x: number): number => Math.max(...laid.filter((l) => l.c === '#5fd0e0' && l.h > 1 && l.x <= x && l.x + l.w > x).map((l) => l.a)); expect(a(520)).toBeGreaterThan(0.5); expect(a(420)).toBeLessThan(0.3); }
    finally { M.st.W.ents = ents; }
  });

  it('调音光束: from his feet to where it comes down the strip is faint but edged, the whole of what it hits covered, both ways', () => {
    const L = { x0: 100, x1: 400, y: 200, depth: 12 };
    for (const dir of [1, -1]) {
      laid = []; M.harold.drawBeam(L, 0, 0, undefined, { x: dir > 0 ? 100 : 400, dir }); const near = dir > 0 ? 120 : 380, far = dir > 0 ? 300 : 200, hits = (x: number): typeof laid => laid.filter((l) => l.x <= x && l.x + l.w > x), light = (x: number): number => Math.max(...hits(x).filter((l) => l.h > 1).map((l) => l.a));
      expect(light(near), `${dir}`).toBeLessThan(light(far) * 0.5); expect(hits(near).filter((l) => l.h === 1).map((l) => l.y).sort()).toEqual([188, 211]);
      expect(Math.min(...laid.map((l) => l.x))).toBe(100); expect(Math.max(...laid.map((l) => l.x + l.w))).toBe(400);
    }
    laid = []; M.harold.drawBeam({ ...L, x1: 130 }, 0, 0, undefined, { x: 100, dir: 1 }); expect(Math.max(...laid.map((l) => l.x + l.w))).toBe(130); // against a wall
  });
});
