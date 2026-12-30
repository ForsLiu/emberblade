// BACKLOG 305: the small things of an 影舞者 seen in a crowd: which shadow is which, what is out of sight, what is no warning.
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';
import { pixel } from '../../src/render/pix';

let painted = 0, lifts: [number, number][] = [];
let fills: { c: string; a: number; x: number; w: number }[] = [], images: number[] = [], style = '', alpha = 1;
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? alpha : k === 'canvas' ? {} : k === 'drawImage' ? () => { images.push(alpha); } : k === 'fillRect' ? (x: number, _y: number, w: number) => { fills.push({ c: style, a: alpha, x, w }); } : k === 'translate' ? (x: number, y: number) => { lifts.push([x, y]); } : k === 'putImageData' ? () => { painted++; } : k === 'measureText' ? () => ({ width: 10 }) : k === 'fill' ? (p?: { r?: [number, number][] }) => { for (const [x, w] of p?.r ?? [[0, 0]]) fills.push({ c: style, a: alpha, x, w }); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') style = v as string; if (k === 'globalAlpha') alpha = v as number; return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ A: await import('../../src/render/shadeArts'), I: await import('../../src/render/imprint'), T: await import('../../src/render/twinShade'), O: await import('../../src/render/ravenOutfit'), N: await import('../../src/render/numLook'), B: await import('../../src/render/boons'), K: await import('../../src/render/knifeOutfit'), hs: await import('../../src/render/heroSprite'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), S: await import('../../src/logic/decoy'), L: await import('../../src/logic/twinShade'), Ch: await import('../../src/logic/chain'), aw: await import('../../src/logic/awake'), R: await import('../../src/render/rows'), C: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('Path2D', class { r: [number, number][] = []; moveTo() {} ellipse() {} rect(x: number, _y: number, w: number) { this.r.push([x, w]); } }); vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', team: 0, state: 'idle', x: 400, y: 230, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: 1, airAtk: false, move: null, mkey: null, inv: 0, hitDone: new Set(), hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;
const foe = (x: number, y = 230, face = 1): Mon => { const m = M.C.makeMon('skeleton', x, y); Object.assign(m, { state: 'idle', inv: 0, face, hp: 1e6, maxHp: 1e6 }); M.st.W.ents.push(m); return m; };
const seen = (f: () => void): typeof fills => { fills = []; images = []; f(); return fills; };
beforeEach(() => { const { W, save, game } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave('assassin'), { lv: 40, branch: 'raven' }); game.atime += 5; W.ents = []; W.nums = []; W.hero = hero(); M.S.resetDecoy(); alpha = 1; });
const callDecoy = (): void => { const h = M.st.W.hero!; Object.assign(h, { state: 'move', mkey: 'decoy', move: M.st.W.D.skills.decoy as unknown as MoveSpec }); M.S.decoyStep(h, h.move!, 1); Object.assign(h, { state: 'idle', move: null, mkey: null }); M.st.game.atime += 0.5; };

describe('影舞者 in a crowd (BACKLOG 305)', () => {
  it('his shadow keeps his own lines inside it, and the line about it may be another colour (错身: violet)', () => {
    const h = hero({ x: 0, y: 0 }); M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); const p = M.fig.pictureOf(h)!, out = new Uint32Array(p.data.length); M.A.shadowOf(p.data, out, M.O.RAVEN); expect(out.includes(pixel(M.O.RAVEN))).toBe(true); expect(out.includes(pixel(M.O.RIM))).toBe(false);
    const line = pixel(M.fig.INK_LINE), edge = pixel('#141a34'); let kept = 0; p.data.forEach((v, i) => { if (v === line && out[i]) { expect(out[i]).toBe(edge); kept++; } }); expect(kept).toBeGreaterThan(60);
  });
  it('the 影分身 out of the picture: an arrow at that edge; under the skill bar: one that points down; in sight: none', () => {
    expect(M.I.drawDecoyArrow(0, 480, 0)).toBeNull(); callDecoy(); const d = M.S.decoyNow()!, bar = { left: 300, top: 220 };
    expect(M.I.drawDecoyArrow(d.x + 20, 480, 0, bar)).toBe('left'); expect(M.I.drawDecoyArrow(d.x - 500, 480, 0, bar)).toBe('right'); expect(M.I.drawDecoyArrow(d.x - 400, 480, 0, bar)).toBeNull(); /* only its feet */ expect(M.I.drawDecoyArrow(d.x - 400, 480, 0, { left: 300, top: 205 })).toBe('under'); expect(M.I.drawDecoyArrow(d.x - 100, 480, 0, bar)).toBeNull(); expect(M.I.drawDecoyArrow(d.x - 400, 480, 0, null)).toBeNull();
  });
  it('two standing over the 影分身: it is laid over them once more, faint; one does not', () => {
    callDecoy(); const d = M.S.decoyNow()!; foe(d.x, d.y + 4); seen(() => M.A.drawDecoyOver(0)); expect(images).toHaveLength(0); foe(d.x + 6, d.y + 8); seen(() => M.A.drawDecoyOver(0)); expect(images.at(-1)).toBeCloseTo(0.45);
    const h = M.st.W.hero!, atk = M.st.W.D.moves.assassin.atk1 as unknown as MoveSpec; Object.assign(h, { state: 'move', mkey: 'atk1', move: atk, mt: 0.06, cast: 77 }); M.S.decoyFollows(h, atk, 0.06); expect(d.act).not.toBeNull(); M.A.drawDecoy(0); const drew = vi.spyOn(M.fig, 'pictureOf'); painted = 0; M.A.drawDecoyOver(0); expect(painted, 'the same sheet, not painted again').toBe(0); drew.mockRestore();
  });
  it('影缚 at the end of a room, in somebody: before that one, see-through; as high as he is, leaping or striking', () => {
    const T = M.L.twinSeen() as unknown as Record<string, unknown>, was = { ...T }, h = M.st.W.hero!; M.aw.awakeOpen('twinShade'); Object.assign(T, { state: M.aw.awakeNow(), x: 440, y: 230, face: 1, on: 'foe', foe: null, born: 0, t: 1, at: 'foe' }); const now = M.L.twinNow()!; expect(now).toMatchObject({ x: 440, y: 230 });
    const at = (): number => { seen(() => M.T.drawTwin(0)); return images.at(-1)!; }; expect(M.T.twinRow()).toBe(230); expect(at()).toBe(1); foe(440, 236); expect(M.T.twinRow()).toBeGreaterThan(236); expect(at()).toBeCloseTo(0.7);
    lifts = []; Object.assign(h, { state: 'jump', z: 31 }); M.T.drawTwin(0); Object.assign(h, { state: 'move', mkey: 'air', move: M.st.W.D.moves.assassin.air, mt: 0 }); M.T.drawTwin(0); const up = lifts.filter(([x]) => x === 440).map(([, y]) => y); expect(up.length).toBeGreaterThanOrEqual(2); expect(new Set(up)).toEqual(new Set([199])); /* up there with him before he strikes as while he does: no jump */ Object.assign(T, was); M.aw.resetAwake();
  });
  it('a small one left staring in somebody big is drawn before that one, the hero before both; one that does not stare is not', () => {
    const big = foe(440, 236); big.w = 60; const m = foe(445, 232), h = M.st.W.hero!; h.y = 236; expect(M.R.rowOf(m)).toBe(232); m.stare = { left: 1, gap: 0, cast: null }; expect(M.R.rowOf(m)).toBeGreaterThan(M.R.rowOf(big)); expect(M.R.rowOf(h)).toBeGreaterThan(M.R.rowOf(m)); M.st.save.cls = 'swordsman'; expect(M.R.rowOf(m)).toBe(232); expect(M.R.rowOf(h)).toBe(236);
  });
  it('a boss gone round has a question mark standing or walking, none at a blow', () => {
    const b = foe(440); Object.assign(b, { kind: 'boss', stare: { left: 1 } }); for (const [s, on] of [['idle', true], ['walk', true], ['wind', false], ['atk', false]] as const) { b.state = s as Mon['state']; expect(M.R.puzzled(b), s).toBe(on); }
  });
  it('the post that comes walking in the 训练场 hops; one that stands, or one of the 修炼场, does not', () => {
    const p = foe(440); Object.assign(p, { kind: 'post', state: 'walk' }); const high = (): number => Math.max(...Array.from({ length: 14 }, (_, i) => { p.x = 440 + i; return M.R.hop(p); })); expect(high()).toBe(0); M.st.game.train = true as never; try { expect(high()).toBeGreaterThan(3); p.state = 'idle'; expect(high()).toBe(0); } finally { M.st.game.train = null as never; }
  });
  it('the light where a 史诗 comes down lies under every warning', () => {
    const src = readFileSync('src/render/scene.ts', 'utf8'); expect(src.split('drawEpicFloor(cam)')).toHaveLength(2); expect(src.indexOf('drawEpicFloor(cam)')).toBeLessThan(src.indexOf('drawWarnings(cam)'));
  });
  it('影杀 from the front lights half a ring, thin, on his side; at a back a whole half, there too', () => {
    const at = (face: number): { x: number; n: number } => { M.st.W.ents = []; foe(440, 230, face); Object.assign(M.st.W.hero!, { state: 'move', mkey: 'shadowKill', move: M.st.W.D.skills.shadowKill, mt: 0.15 }); const l = seen(() => M.A.drawKillMarks(0)).filter((q) => q.c === M.O.RAVEN && q.w <= 2); expect(l.length).toBeGreaterThan(5); return { x: l.reduce((s, q) => s + q.x, 0) / l.length, n: l.length }; };
    const back = at(1), front = at(-1); for (const q of [back, front]) expect(q.x).toBeLessThan(435); // he is at 400
    M.st.W.hero!.x = 480; expect(at(1).x).toBeGreaterThan(445);
  });
  it('the half ring of one out of reach is a shade less', () => {
    const peak = (x: number, y: number): number => { M.st.W.ents = []; foe(x, y); return Math.max(0, ...seen(() => M.I.drawImprint(0)).filter((q) => q.c === M.O.RAVEN).map((q) => q.a)); };
    expect(peak(430, 230)).toBe(1); expect(peak(560, 230)).toBeCloseTo(0.4); expect(peak(430, 285)).toBeCloseTo(0.4); expect(peak(430, 310)).toBe(0);
  });
  it('what came down the chain is a number of its own look; a heap on it shows locks, not loops', () => {
    expect(M.N.numLook('link')).not.toEqual(M.N.numLook('dmg')); expect(M.N.numLook('link').mark).toBe('links'); expect(M.N.yields({ kind: 'link' })).toBe(true);
    const n = (k: number): number => { for (const m of M.st.W.ents) m.dead = true; M.Ch.chainTick(M.st.W.hero!, 99); M.st.W.ents = []; const l = Array.from({ length: k }, (_, i) => foe(430 + i * 5)); for (const m of l) M.Ch.tie(m); M.Ch.chainStep(M.st.W.hero!); M.st.game.atime += 0.5; return seen(() => M.A.drawLinks(0)).length / k; };
    expect(n(8)).toBeLessThan(n(3) * 0.5);
  });
  it('an empty hand has put its 匕首 away: a grip at that side of the belt', () => {
    expect(seen(() => M.K.sheathed(0, 0, false, false))).toHaveLength(0); const near = seen(() => M.K.sheathed(0, 0, true, false)), far = seen(() => M.K.sheathed(0, 0, false, true)); expect(near.every((q) => q.x > 0)).toBe(true); expect(far.every((q) => q.x < 0)).toBe(true);
  });
  it('no two of the 残光 all may have wear the same mark', () => {
    const B = M.st.W.D.well.boons, l = Object.keys(B).filter((id) => !B[id].branch), at = (id: string): string => JSON.stringify(seen(() => { M.B.boonMark(id); })); expect(new Set(l.map(at)).size).toBe(l.length);
  });
});
describe('a boss-size post (BACKLOG 305)', () => {
  it('the first two of the 匕首 do not undo its wind-up, as no boss\'s; the third breaks it', () => {
    const m = M.C.makeMon('post', 430, 230); Object.assign(m, { post: { id: 1, size: 'boss', hp: null, armor: false, juggle: false, hitBack: true, lv: null, hx: 430, hy: 230 }, state: 'wind', st: 0.1, inv: 0, brkCd: 0, km: 0, maxHp: 1, hp: 1, h: 100, w: 40 }); M.st.W.ents.push(m); const h = M.st.W.hero!, A = M.st.W.D.moves.assassin.atk1.hits![0];
    M.C.hitTarget(h, m, A, 1, 'atk1', 2); expect(m.state).toBe('wind'); M.C.hitTarget(h, m, { ...A, quick: undefined, heavy: true }, 1, 'atk3', 3); expect(m.state).toBe('interrupted');
  });
});
