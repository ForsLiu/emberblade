// BACKLOG 183 (docs/ART.md M6 统一重画·特效, 特效·影子学招): what 你的影子's skills look like stays inside what they hit and in
// its own colours; the circles' four bursts differ and outlive the pale shadow; the summons never hide the hero or the three
// spots; the 史诗 in hand and the 前滚翻 can be told apart. The canvas is a stand-in; render/pix.ts paints for real.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import bosses from '../../data/bosses.json';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE, ROOM } from '../../src/logic/consts';
import type { BossAttack } from '../../src/logic/data';
import type { Hero, Mon } from '../../src/logic/types';
import { Pix, pixel } from '../../src/render/pix';

/** Every colour and every point given to the stand-in canvas. */
const seen = { cols: new Set<string>(), alphas: [] as number[], calls: [] as string[] };
const ctx = (): unknown => new Proxy({ globalAlpha: 1 } as Record<string, unknown>, {
  get: (t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'getTransform' ? () => ({}) : k in t ? t[k as string] : (...a: unknown[]) => { seen.calls.push(`${String(k)} ${a.map((v) => (typeof v === 'number' ? Math.round(v) : '')).join()}`); return { addColorStop() {} }; }),
  set: (t, k, v) => { t[k as string] = v; if (k === 'fillStyle' || k === 'strokeStyle') seen.cols.add(String(v)); if (k === 'globalAlpha') seen.alphas.push(v as number); return true; },
});
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const fresh = (): void => { seen.cols.clear(); seen.alphas.length = 0; seen.calls.length = 0; };
const copies = (bosses as unknown as { shadow?: { copies: Record<string, BossAttack> } }).shadow!.copies;
let ink: typeof import('../../src/render/shadowInk'), moves: typeof import('../../src/render/shadowMoves'), gfx: typeof import('../../src/render/gfx'), st: typeof import('../../src/logic/state'), hs: typeof import('../../src/render/heroSprite'), fig: typeof import('../../src/render/figure'), sum: typeof import('../../src/render/summons'), epic: typeof import('../../src/render/epicBlade'), kn: typeof import('../../src/render/knight'), klog: typeof import('../../src/logic/knight');
let you: typeof import('../../src/render/yourShadow'), clog: typeof import('../../src/logic/commander'), com: typeof import('../../src/render/commander'), rep: typeof import('../../src/logic/runeEpics'), rg: typeof import('../../src/render/runeGear'), sf: typeof import('../../src/render/swordField'), slog: typeof import('../../src/logic/swordField');
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('Path2D', class { moveTo(): void {} ellipse(): void {} quadraticCurveTo(): void {} closePath(): void {} }); // 你的影子's smoke is one path (BACKLOG 272)
  ink = await import('../../src/render/shadowInk'); moves = await import('../../src/render/shadowMoves'); gfx = await import('../../src/render/gfx'); st = await import('../../src/logic/state'); hs = await import('../../src/render/heroSprite');
  fig = await import('../../src/render/figure'); sum = await import('../../src/render/summons'); epic = await import('../../src/render/epicBlade'); kn = await import('../../src/render/knight'); klog = await import('../../src/logic/knight');
  you = await import('../../src/render/yourShadow'); clog = await import('../../src/logic/commander'); com = await import('../../src/render/commander'); rep = await import('../../src/logic/runeEpics'); rg = await import('../../src/render/runeGear'); sf = await import('../../src/render/swordField'); slog = await import('../../src/logic/swordField');
});
/** Paints with the real pixel painter; the picture's columns from the origin and its colours. */
function paint(f: () => void): { lo: number; hi: number; cols: Set<number> } {
  const p = new Pix(400, 300, 200, 200); gfx.drawTo(p as unknown as CanvasRenderingContext2D, f);
  let lo = Infinity, hi = -Infinity; p.data.forEach((v, i) => { if (v) { const x = (i % p.w) - p.ox; lo = Math.min(lo, x); hi = Math.max(hi, x); } });
  return { lo, hi, cols: new Set(p.data) };
}
/** Starlight white-gold: only the hero's side has it. */
const STAR = ['#fff6d8', '#ffe9b0', '#ffd36b', '#fffbe8'];

describe('剑圣\'s two skills as 你的影子 does them', () => {
  it('轮斩: four weapons come up one after another, two cut ahead and two behind, none past its box; ink, no starlight', () => {
    const box = copies.wheel.box!; expect(ink.WHEEL.map((q) => q.w)).toEqual(['great', 'tachi', 'dual', 'light']); expect(ink.WHEEL.filter((q) => q.back)).toHaveLength(2);
    // the blades by their length, the sweep by its radius
    for (const q of ink.WHEEL) for (const k of [0, 0.5, 1]) {
      const a = q.from + (q.to - q.from) * k, tip = ink.OUT + { great: 42, tachi: 34, dual: 34, light: 30 }[q.w] * q.k; // hilt to tip, from saintSword
      const x = Math.cos(a) * tip; if (q.back) expect(x).toBeGreaterThanOrEqual(box[0]); else expect(x).toBeLessThanOrEqual(box[1]);
    }
    const counts = [0.1, 0.35, 0.6, 0.85].map((k) => { fresh(); ink.wheelWind(k); return seen.calls.filter((c) => c.startsWith('drawImage')).length; });
    for (let i = 1; i < 4; i++) expect(counts[i]).toBeGreaterThan(counts[i - 1]);
    fresh(); ink.wheelWind(1); ink.wheelCut(1); ink.wheelSweep(1, box); for (const c of [...STAR, '#ffffff', INV_WHITE, ARMOR_RED, ARMOR_YELLOW]) expect(seen.cols.has(c), c).toBe(false);
    expect(seen.calls.filter((c) => c.startsWith('arc')).every((c) => Number(c.split(' ')[1].split(',')[2]) <= box[1])).toBe(true);
  });

  it('轮斩\'s four weapons fit whole in the pictures kept of them, edge and all', () => {
    for (const q of ink.WHEEL) {
      const p = new Pix(400, 300, 200, 150); gfx.drawTo(p as unknown as CanvasRenderingContext2D, () => { gfx.g.save(); gfx.g.scale(q.k, q.k); ink.shape(q.w); gfx.g.restore(); });
      p.data.forEach((v, i) => { if (!v) return; const x = (i % p.w) - p.ox, y = Math.floor(i / p.w) - p.oy; if (x < 3 - ink.PAD || x > 44 * q.k + ink.PAD - 3 || Math.abs(y) > ink.SIDE - 3) throw new Error(`${q.w} at ${x},${y}`); });
      expect(p.data.some((v) => v)).toBe(true);
    }
  });

  it('轮斩\'s weapons are painted in a status outline\'s pass too, all in its colour', () => {
    gfx.setTint(ARMOR_RED); fresh(); ink.wheelWind(1); ink.wheelCut(1); const cols = [...seen.cols]; expect(gfx.tintColor()).toBe(ARMOR_RED); gfx.setTint(null);
    expect(cols).toEqual([ARMOR_RED]);
    // through the shadow's own sprite: in the wind-up and the blow the outline's pass has them, while they fade after it not
    const weapons = (state: string): number => {
      const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, move: null, inv: 0, hp: 1, maxHp: 1 } as unknown as Hero; st.W.hero = h; gfx.frame.n++;
      const e = { kind: 'boss', bid: 'shadow', copies: ['wheel'], mv: 'wheel', state, st: 0.1, anim: 0, phase: 1, x: 0, y: 0, z: 0, face: 1, vx: 0, vy: 0, fx: {}, mk: [] } as unknown as Mon;
      gfx.setTint(ARMOR_RED); fresh(); you.drawYourShadow(e); gfx.setTint(null); st.W.hero = null; return seen.calls.filter((c) => c.startsWith('drawImage')).length;
    };
    const body = weapons('recover'); expect(weapons('act')).toBe(body + 4); expect(weapons('wind')).toBeGreaterThan(body);
  });

  it('裂空波: the crescent leaves the sword as the strip fires and is at the wall when it goes out, both ways', () => {
    const A = copies.rift;
    for (const d of [1, -1]) {
      const at = (s: number): number => ink.moonX({ x: 500, cdir: d, st: s }, A);
      expect(at(0)).toBe(500 + d * 40); expect(at(A.active!)).toBe(d > 0 ? ROOM.w : 0); expect((at(A.active! / 2) - at(0)) * d).toBeGreaterThan(100);
    }
    expect(ink.MOON).toBeGreaterThanOrEqual(105); expect(ink.MOON).toBeLessThanOrEqual(120); // as tall as the shadow
  });
});

describe('你的影子\'s other skills', () => {
  it('rests after 暴走 with the sword let down and the body low, and only then', () => {
    const e = (o: object): Mon => ({ mv: 'frenzy', state: 'idle', st: 1, cd: 3, ...o }) as unknown as Mon;
    expect(moves.spent(e({}))).toBe(true); expect(moves.spent(e({ state: 'walk' }))).toBe(true); expect(moves.spent(e({ state: 'recover' }))).toBe(true);
    for (const o of [{ cd: 0 }, { mv: 'spin' }, { state: 'wind' }, { state: 'interrupted' }, { ghost: true }]) expect(moves.spent(e(o)), JSON.stringify(o)).toBe(false);
    const p = { lean: 0, bob: 0, crouch: 0, legA: 1.5, legB: -1.5, arm: 0.68, rot: 0, spin: false, speed: 0 }; moves.droop(p, 0); expect(p.crouch).toBeGreaterThanOrEqual(5); expect(p.lean).toBeGreaterThan(5); expect(Math.abs(Math.sin(p.arm) * 41 - (26 - p.crouch))).toBeLessThan(3); // the tip on the floor
  });

  it('拔刀术 leaves one straight line, 饮血突进 drops', () => {
    fresh(); ink.dashTrail('draw', 200, 1); const line = seen.calls.filter((c) => c.startsWith('arc')).length;
    fresh(); ink.dashTrail('bloodRush', 200, 1); expect([line, seen.calls.filter((c) => c.startsWith('arc')).length > 20]).toEqual([0, true]);
  });

  it('each of the four circles sends up its own shape where it went off, the pale shadow\'s last one too, for half a second', () => {
    const shapes = ['iceCircle', 'fireCircle', 'plagueCircle', 'requiem'].map((k) => {
      const m = { x: 300, y: 222, at: 1, done: false }, e = { kind: 'boss', bid: 'shadow', copies: [k], mv: k, state: 'act', mk: [] as object[], echo: { g: { bid: 'shadow', mv: k, state: 'act', mk: [m] } as object } as object | undefined };
      st.W.ents.length = 0; st.W.ents.push(e as unknown as Mon); st.game.atime = 10; ink.drawInkBursts(0); expect(ink.burstsOut()).toHaveLength(0);
      m.done = true; e.echo = undefined; // gone on the very step it goes off
      ink.drawInkBursts(0); expect(ink.burstsOut().map((b) => b.k)).toEqual([k]);
      st.game.atime = 10.2; fresh(); ink.drawInkBursts(0); const out = seen.calls.join(';'); for (const c of STAR) expect(seen.cols.has(c)).toBe(false); expect([...seen.cols].some((c) => c === '#ff9a3a' || c === '#ff8a2a')).toBe(false);
      st.game.atime = 10.6; ink.drawInkBursts(0); expect(ink.burstsOut()).toHaveLength(0); st.W.ents.length = 0; return out;
    });
    expect(new Set(shapes).size).toBe(4);
  });
});

describe('灵阵师\'s summons', () => {
  it('go down to four tenths over the hero, and all of them while the three spots wait', () => {
    const h = { x: 200, y: 222, dead: false } as unknown as Hero, was = st.W.hero; st.W.hero = h;
    expect(sum.solidity(200, 222, 9)).toBe(0.4); expect(sum.solidity(212, 215, 9)).toBe(0.4); expect(sum.solidity(240, 222, 9)).toBe(1); expect(sum.solidity(200, 250, 9)).toBe(1);
    st.game.choice = {} as typeof st.game.choice; expect(sum.solidity(900, 222, 9)).toBe(0.4);
    const all = vi.spyOn(klog, 'knightsAll').mockReturnValue([{ x: 900, y: 222, face: 1, left: 10, life: 20, target: null, swing: 9 }]);
    fresh(); try { kn.drawKnight(700); } finally { all.mockRestore(); } expect(seen.alphas.length).toBeGreaterThan(5); expect(Math.max(...seen.alphas.slice(0, -1))).toBeLessThanOrEqual(0.4); // (the last one puts it back)
    // 统领 himself, his swings and blows, a row of 全军冲锋, 镇魂's small ghosts
    st.game.atime = 5; const lord = vi.spyOn(clog, 'lordLook').mockReturnValue({ swings: [{ x: 900, y: 200, face: 1, r: 60, at: 4.95 }], blows: [{ x: 900, y: 222, r: 60, at: 4.9 }], flash: 9, raise: 9, swing: 9, charge: { lead: 900, y: 222, dir: 1, rows: [0], riders: 4, gap: 40 }, at: { x: 900, y: 222, face: 1, age: 3, kind: null, kinds: [] }, gone: { x: 0, y: 0, age: 9 } } as unknown as ReturnType<typeof clog.lordLook>);
    fresh(); try { com.drawCommander(700); } finally { lord.mockRestore(); } const at = seen.alphas.filter((a) => a < 1); expect(at.length).toBeGreaterThan(40); expect(Math.max(...at)).toBeLessThanOrEqual(0.4); // (1: put back between them)
    const small = vi.spyOn(rep, 'requiemNow').mockReturnValue({ all: [{ x: 900, y: 222, face: 1, age: 2, left: 3, swing: 0.05 }], gone: [] } as unknown as ReturnType<typeof rep.requiemNow>);
    fresh(); try { rg.drawRequiem(700); } finally { small.mockRestore(); } expect(Math.max(...seen.alphas.filter((a) => a < 1))).toBeLessThanOrEqual(0.4);
    st.game.choice = null; st.W.hero = was;
  });
});

describe('in the hero\'s hand', () => {
  it('剑匣\'s sword stays in what it struck two frames, and none is left over into a new run', () => {
    const q = { m: { x: 300, y: 222, z: 0, h: 30 }, w: 'great', n: 1, left: 0.1, time: 0.2, fx: 200, fy: 222, fz: 20, volley: false, f: {} }, look = vi.spyOn(slog, 'fieldLook');
    const draw = (t: number, list: object[]): number => { st.game.atime = t; look.mockReturnValue({ flying: list, stabs: [], volley: { on: false, sent: 0, n: 0, at: -Infinity } } as unknown as ReturnType<typeof slog.fieldLook>); sf.drawSwordField(0); return sf.sunk.size; };
    try {
      expect(draw(3, [q])).toBe(1); expect(draw(3.01, [])).toBe(1); expect(draw(3.01 + 2 / 60, [])).toBe(1); expect(draw(3.07, [])).toBe(0);
      draw(5, [q]); expect(draw(5.01, [])).toBe(1); expect(draw(0, [])).toBe(0); // the clock turned back
    } finally { look.mockRestore(); }
  });

  it('破绽 shows its wine-red cloth past the guard and an edge lighter than its black blade; 饿狼 its grey ruff; 镇魂 a pale edge', () => {
    const cols = (fx: string): Set<number> => paint(() => { gfx.g.save(); epic.drawEpicBlade(fx, 1, false); gfx.g.restore(); }).cols, has = (fx: string, c: string): boolean => cols(fx).has(pixel(c));
    expect(has('flaw', '#a03048')).toBe(true); expect(has('flaw', '#4a5068')).toBe(true); expect(has('hungryWolf', '#d8d2c6')).toBe(true); expect(has('requiemBlade', '#5a6ab0')).toBe(true);
    for (const c of STAR) expect(has('flaw', c), c).toBe(false); // no light on 破绽 until it flares
  });

  it('血刃\'s 前滚翻 has a corner of the cloak standing well off the ball', () => {
    const wide = (branch: 'blood' | null): number => Math.max(...[0.08, 0.12, 0.16, 0.2, 0.24].map((mt) => { // the ball's turn has its own clock since BACKLOG 238: the widest of the whole turn
      st.save.branch = branch; st.game.atime = 1; gfx.frame.n++;
      const h = { kind: 'hero', state: 'move', mkey: 'roll', mt, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, move: { dur: 0.4 }, inv: 0, hp: 100, maxHp: 100 } as unknown as Hero;
      hs.drawHero(h, 0, 0); const p = fig.pictureOf(h)!; let hi = 0; p.data.forEach((v, i) => { if (v) hi = Math.max(hi, (i % p.w) - p.ox); }); return hi;
    }));
    expect(wide('blood')).toBeGreaterThan(wide(null) + 7); st.save.branch = null;
  });
});
