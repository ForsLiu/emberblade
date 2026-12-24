// BACKLOG 178 (docs/ART.md M6 统一重画): the second chapter's five bosses, 赛琳娜's dragon and 奥娜 redrawn, looked at pixel by
// pixel the way boss177.test.ts looks at the first chapter's: the ink line, few colours, their marks, how far the weapon
// reaches, enough frames, nothing laid over the status outline, how each one ends.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

/** Rectangles and ellipses (their boxes) drawn on the world itself, outside a figure. */
let laid: { c: string; a: number; x: number; y: number; w: number; h: number }[] = [];
const ctx = (): unknown => { const st: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }; return new Proxy(st, { get: (t, k: string) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => laid.push({ c: String(t.fillStyle), a: Number(t.globalAlpha), x, y, w, h }) : k === 'ellipse' ? (x: number, y: number, rx: number, ry: number) => laid.push({ c: String(t.fillStyle), a: Number(t.globalAlpha), x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }) : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
type Mods = { fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); kit: typeof import('../../src/render/bossFigure'); cb: typeof import('../../src/logic/combat'); pix: typeof import('../../src/render/pix'); drg: typeof import('../../src/render/dragon'); ona: typeof import('../../src/render/ona') };
let M: Mods;
const DRAW: Record<string, (e: Mon) => void> = {};
/** Every figure painted since the last `paint`, in order (赛勒斯's engine and 夜罚者 coming over the man are figures of their own). */
let made: Pix[] = [];
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), kit: await import('../../src/render/bossFigure'), cb: await import('../../src/logic/combat'), pix: await import('../../src/render/pix'), drg: await import('../../src/render/dragon'), ona: await import('../../src/render/ona') };
  DRAW.reynard = (await import('../../src/render/reynard')).drawReynard; DRAW.cyrus = (await import('../../src/render/cyrus')).drawCyrus; DRAW.victor = (await import('../../src/render/victor')).drawVictor;
  DRAW.selene = (await import('../../src/render/selene')).drawSelene; DRAW.augustine = (await import('../../src/render/augustine')).drawAugustine;
  const real = M.pix.Pix.prototype.finish; M.pix.Pix.prototype.finish = function (this: Pix, ...a: Parameters<typeof real>) { made.push(this); real.apply(this, a); };
});
const IDS = ['reynard', 'cyrus', 'victor', 'selene', 'augustine'] as const;
type Id = (typeof IDS)[number];
const ENDS: Record<Id, string[]> = { reynard: ['bow', 'stay', ''], cyrus: ['sit', ''], victor: ['yield', 'flee', ''], selene: ['kneel', 'lit', 'leave', ''], augustine: ['give', 'gave', ''] };

const boss = (id: Id, over: Partial<Mon> = {}): Mon => Object.assign(M.cb.makeMon('boss', 0, 0, id), { face: 1, state: 'idle', st: 0, anim: 0.2, phase: 1, hp: 100, maxHp: 100 }, over);
/** Draws it; what is returned is its own figure (`made`: all of them). */
function paint(id: Id, over: Partial<Mon> = {}, t = 1): Pix { const e = boss(id, over); M.st.game.atime = t; M.gfx.frame.n++; laid = []; made = []; DRAW[id](e); return M.fig.pictureOf(e) ?? made[0]; }
/** Every state each of them is ever drawn in. */
function poses(id: Id): [string, Partial<Mon>][] {
  const D = M.st.W.D.bosses[id], out: [string, Partial<Mon>][] = [];
  for (const form of id === 'victor' ? [false, true] : [false]) {
    const F: Partial<Mon> = form ? { form: true, phase: 2 } : {}, n = form ? 'form ' : ''; if (!form && id === 'victor') for (const st of [0.1, 0.3, 0.5, 0.75]) out.push([`change ${st}`, { state: 'form', form: true, phase: 2, st }]);
    out.push([`${n}idle`, F], [`${n}walk`, { ...F, state: 'walk', anim: 0.4, vx: 36 }], [`${n}flinch`, { ...F, state: 'flinch', st: 0.1 }], [`${n}hurt`, { ...F, hp: 55 }], [`${n}rage`, { ...F, hp: 20, phase: 2 }], [`${n}left`, { ...F, face: -1 }]);
    if (D.pauses) out.push(['pause', { state: 'pause', st: 1 }]);
    for (const [k, A] of Object.entries(D.attacks)) {
      for (const u of [0.1, 0.5, 0.98]) out.push([`${n}${k} wind ${u}`, { ...F, state: 'wind', mv: k, st: A.wind * u }]);
      for (const st of [0.02, 0.15, 0.5]) out.push([`${n}${k} act ${st}`, { ...F, state: 'act', mv: k, st }]);
      for (const state of ['recover', 'interrupted'] as const) out.push([`${n}${k} ${state}`, { ...F, state, mv: k, st: 0.2 }]);
    }
  }
  for (const end of ENDS[id]) for (const st of [0.1, 0.5, 3]) out.push([`${end} ${st}`, { state: 'dead', dead: true, end, st, hp: 0 }]);
  return out;
}
const has = (p: Pix, c: string): boolean => p.data.includes(pixel(c));
/** The painted part from the feet: how far ahead and behind, how high, how far below the floor; `only` these colours. */
function reach(p: Pix, only?: readonly string[]): { ahead: number; behind: number; up: number; under: number } {
  let ahead = -999, behind = -999, up = -999, low = 999; const want = only?.map(pixel);
  p.data.forEach((v, i) => { if (!v || (want && !want.includes(v))) return; const x = i % p.w - p.ox; ahead = Math.max(ahead, x + 1); behind = Math.max(behind, -x); const y = p.oy - Math.floor(i / p.w); up = Math.max(up, y); low = Math.min(low, y - 1); });
  return { ahead, behind, up, under: -low };
}
/** The ink line has no gap, the picture nothing cut off at its edges, few colours and none of a status outline or the hero's light. */
function clean(p: Pix, at: string): void {
  const cols = new Set<number>(), inks = [M.fig.INK_LINE, M.fig.WARM_LINE].map(pixel), D = p.data, W = p.w; let bare = 0, last = 0;
  // one plain pass, no array a pixel: it took 5 s on a slow CI machine (BACKLOG 192)
  for (let i = 0; i < D.length; i++) { const v = D[i]; if (!v) continue; if (v !== last) cols.add(last = v); if ((!D[i + 1] || !D[i - 1] || !D[i + W] || !D[i - W]) && !inks.includes(v)) bare++; }
  expect(cols.size, at).toBeGreaterThan(5); expect(cols.size, at).toBeLessThanOrEqual(24);
  for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#000000', '#ffd36b']) expect(cols.has(pixel(c)), `${at} ${c}`).toBe(false);
  const [x, y, w, h] = p.box(); expect(x, at).toBeGreaterThan(0); expect(y, at).toBeGreaterThan(0); expect(x + w, at).toBeLessThan(p.w); expect(y + h, at).toBeLessThan(p.h);
  expect(bare, at).toBe(0);
}

describe("the second chapter's redrawn bosses (BACKLOG 178)", () => {
  it("have an ink line all round, inside the picture, and at most 24 colours, none a status outline's, in every state", () => {
    for (const id of IDS) for (const [name, s] of poses(id)) { const own = paint(id, s); clean(own, `${id} ${name}`); if (id !== 'cyrus') expect(has(own, '#fff6d8'), `${id} ${name} starlight`).toBe(false); made.forEach((p) => clean(p, `${id} ${name}`)); }
  });

  it('draw what they hit with at least as far as its hit box reaches, up to the length in bosses.json `parts`', () => {
    for (const [id, mv, part, form] of [['reynard', 'shove', '塔盾', false], ['reynard', 'wall', '塔盾', false], ['victor', 'cleave', '行刑大剑', false], ['victor', 'cleave', '行刑大剑', true], ['selene', 'thrust', '长枪', false], ['selene', 'wing', '灰翼', false], ['augustine', 'strike', '摘星杖', false]] as const) {
      const D = M.st.W.D.bosses[id], r = reach(paint(id, { state: 'act', mv, st: 0.15, form, phase: form ? 2 : 1 })), box = D.attacks[mv].box!, at = `${id}.${mv} ${part}`;
      expect(r.ahead, at).toBeGreaterThanOrEqual(box[1]); expect(Math.abs(r.ahead - D.parts![part]), at).toBeLessThanOrEqual(7); if (box[0] < 0) expect(r.behind, at).toBeGreaterThanOrEqual(-box[0] - 1);
    }
    for (const [id, mv] of [['reynard', 'charge'], ['selene', 'charge']] as const) expect(reach(paint(id, { state: 'act', mv, st: 0.2 })).ahead, `${id}.${mv}`).toBeGreaterThanOrEqual(M.st.W.D.bosses[id].attacks[mv].box![1]);
  });

  it('stand about as tall as on their cards, on the floor', () => {
    // by the head's own colours, the weapon not counted: hair, a bald scalp, the horned helm, the dragon crest
    for (const [id, cols, lo, hi, s] of [['reynard', ['#e0bc62'], 58, 67, {}], ['cyrus', ['#e4e0d4'], 58, 68, {}], ['victor', ['#c8a48c'], 58, 68, {}], ['victor', undefined, 76, 102, { form: true, phase: 2 }], ['augustine', ['#ece8de'], 56, 66, {}]] as const) { const r = reach(paint(id, s), cols); expect(r.up, id).toBeGreaterThanOrEqual(lo); expect(r.up, id).toBeLessThanOrEqual(hi); }
    for (const id of IDS) for (const [name, s] of poses(id)) if (!/ act /.test(name) && s.state !== 'form') expect(reach(paint(id, s)).under, `${id} ${name}`).toBeLessThanOrEqual(9);
    for (const id of IDS) for (const s of [{}, { state: 'walk', anim: 0.4 }]) expect(reach(paint(id, s)).under, id).toBeLessThanOrEqual(id === 'victor' ? 4 : 3); // his blade rests on the floor
  });

  it('breathe in 4 frames and walk in 6', () => {
    const count = (n: number, f: (i: number) => Pix): number => new Set(Array.from({ length: n }, (_, i) => f(i).data.join())).size;
    for (const id of IDS) { expect(count(16, (i) => paint(id, { anim: i / 8 })), `${id} breath`).toBeGreaterThanOrEqual(4); expect(count(24, (i) => paint(id, { state: 'walk', anim: i * Math.PI * 2 / 5 / 24 })), `${id} walk`).toBeGreaterThanOrEqual(6); }
  });

  it('every wind-up ends in a pose of its own, unlike standing, the blow and the other wind-ups', () => {
    // how much two silhouettes differ, as a share of the first: 赛琳娜's 翼扫 and 俯冲 are told apart at a glance (playtest 178)
    const solid = (mv: string): Uint32Array => paint('selene', { state: 'wind', mv, st: M.st.W.D.bosses.selene.attacks[mv].wind * 0.98 }).data.map((v) => (v ? 1 : 0)), [w, d] = [solid('wing'), solid('dive')];
    let off = 0, all = 0; w.forEach((v, i) => { all += v; if (v !== d[i]) off++; }); expect(off / all).toBeGreaterThan(0.4);
    for (const id of IDS) for (const [mv, A] of Object.entries(M.st.W.D.bosses[id].attacks)) {
      const F: Partial<Mon> = A.rage && id === 'victor' ? { form: true, phase: 2 } : {}, sil = (s: Partial<Mon>): string => { paint(id, { ...F, ...s }); return made.map((p) => p.data.map((v) => (v ? 1 : 0)).join('')).join(); };
      const wind = sil({ state: 'wind', mv, st: A.wind * 0.98 }); expect(wind, `${id}.${mv}`).not.toBe(sil({}));
      if (A.do !== 'orb' && A.do !== 'marks' && A.do !== 'rewind') expect(sil({ state: 'act', mv, st: 0.15 }), `${id}.${mv}`).not.toBe(wind);
    }
  });

  it('the weak spot: starlight only while a wind-up can be interrupted, red in rage, out once fallen; never on the silhouette', () => {
    // 赛勒斯's is painted in his engine's own figure, the others are laid over
    const shows = (id: Id, s: Partial<Mon>, c: string, t = 1): boolean => { paint(id, s, t); return laid.some((l) => l.c === c) || made.some((p) => has(p, c)); };
    for (const id of IDS) {
      const mv = Object.keys(M.st.W.D.bosses[id].attacks)[0], wind = { state: 'wind' as const, mv, st: 0.2, brkCd: 0 };
      expect([0, 1, 2, 3].some((i) => shows(id, wind, '#fff6d8', 1 + i / 24)), `${id} flashes`).toBe(true); expect(shows(id, {}, '#fff6d8'), id).toBe(false);
      if (id === 'selene') for (const s of [{}, { phase: 2 as const }]) expect(shows(id, s, '#5fd0e0'), id).toBe(true); // the dragon's eye stays cold cyan
      else { expect(shows(id, {}, '#b08d57'), id).toBe(true); expect(shows(id, { phase: 2 }, '#c8323a'), id).toBe(true); expect(shows(id, {}, '#c8323a'), id).toBe(false); }
      const end = ENDS[id][0]; for (const c of ['#c8323a', '#fff6d8']) expect(shows(id, { state: 'dead', dead: true, end, st: 0.5, phase: 2 }, c), `${id} ${end}`).toBe(false);
      M.gfx.setTint('#ffffff'); paint(id, wind); expect(laid.filter((l) => l.c !== '#ffffff'), `${id} tinted`).toEqual([]); M.gfx.setTint(null);
    }
  });

  it("赛勒斯 never covers his hourglass while it can be struck: through every wind-up its glass stays in sight", () => {
    for (const [mv, A] of Object.entries(M.st.W.D.bosses.cyrus.attacks)) for (let u = 0.05; u < 1; u += 0.05) for (const t of [1, 1 + 1 / 24]) {
      const own = paint('cyrus', { state: 'wind', mv, st: A.wind * u, brkCd: 0 }, t), glass = made[0], [wx, wy] = M.st.W.D.bosses.cyrus.weak, y0 = -wy + Math.round(Math.sin(0.4) * 2); let n = 0, hid = 0;
      glass.data.forEach((v, i) => { if (v !== pixel('#fff6d8')) return; n++; const x = i % glass.w - glass.ox + wx, y = Math.floor(i / glass.w) - glass.oy + y0; if (own.data[(y + own.oy) * own.w + x + own.ox]) hid++; });
      if (n) expect(hid / n, `${mv} ${u.toFixed(2)}`).toBeLessThan(0.05);
    }
  });

  it('through the change into 夜罚者 the cold cyan pouring from the box is laid over the ink, not under it', () => {
    for (const st of [0.2, 0.4, 0.6]) { paint('victor', { state: 'form', form: true, phase: 2, st }); const cols = laid.map((l) => l.c); expect(cols.lastIndexOf('#5fd0e0'), `${st}`).toBeGreaterThan(cols.lastIndexOf('#0b0d18')); expect(cols.lastIndexOf('#c8323a'), `${st}`).toBeGreaterThan(cols.lastIndexOf('#0b0d18')); }
  });

  it('light laid over a figure keeps to its painted pixels, so the status outline round it is never covered (docs/PILLARS.md 状态提示)', () => {
    for (const id of IDS) for (const [name, s] of poses(id)) for (const t of [1, 1 + 1 / 24]) {
      paint(id, { ...s, brkCd: 0 }, t); if (id === 'cyrus' && /orb/.test(name)) continue; // the shot building up in his palm goes over everything
      if (/^lit/.test(name)) continue; // her dragon coming down is lit too, and stands clear of her
      let bare = 0; const on = (x: number, y: number): boolean => made.some((q) => q.data[(y + q.oy) * q.w + x + q.ox] !== 0);
      if (id === 'cyrus') continue; // the engine is a figure placed off his feet: its light has a test of its own below
      for (const l of laid) for (let y = l.y; y < l.y + l.h; y++) for (let x = l.x; x < l.x + l.w; x++) if (!on(x, y)) bare++;
      expect(bare, `${id} ${name}`).toBe(0);
    }
    // 赛勒斯: the engine's light is laid within the engine's picture (both about its middle)
    for (const u of [0.1, 0.5, 0.9]) for (const mv of ['rewind', 'ring']) for (const t of [1, 1 + 1 / 24]) {
      paint('cyrus', { state: 'wind', mv, st: M.st.W.D.bosses.cyrus.attacks[mv].wind * u, brkCd: 0 }, t); const p = made[0]; let bare = 0;
      for (const l of laid) for (let y = l.y; y < l.y + l.h; y++) for (let x = l.x; x < l.x + l.w; x++) if (!p.data[(y + p.oy) * p.w + x + p.ox]) bare++;
      expect(bare, `${mv} ${u}`).toBe(0);
    }
  });

  it('a star shade is the same silhouette in deep indigos, light enough to come off the well wall', () => {
    const luma = (v: number): number => ((v & 255) * 0.3 + ((v >>> 8) & 255) * 0.59 + ((v >>> 16) & 255) * 0.11) / 255;
    for (const id of IDS) for (const s of [{}, { state: 'wind' as const, mv: Object.keys(M.st.W.D.bosses[id].attacks)[0], st: 0.3 }]) {
      const a = paint(id, s), solid = a.data.map((v) => (v ? 1 : 0)), b = paint(id, { ...s, shade: true }); expect(b.data.map((v) => (v ? 1 : 0)), id).toEqual(solid);
      let sum = 0, n = 0; for (const v of b.data) if (v && v !== pixel(M.kit.VEIN)) { expect((v >>> 16) & 255, `${id} ${v.toString(16)}`).toBeGreaterThan(v & 255); if (v !== pixel(M.kit.starShade(M.fig.INK_LINE))) { sum += luma(v); n++; } }
      expect(sum / n, id).toBeGreaterThan(luma(pixel('#20263f'))); // the lightest stone of render/wellBG.ts
    }
  });

  it("their marks: 赛勒斯's two-coloured head, 维克多's scar, 夜罚者's cyan eyes, the grey leaving 赛琳娜 from the lance", () => {
    const c = paint('cyrus'), side = (cols: string[]): number => { let s = 0, n = 0; c.data.forEach((v, i) => { if (cols.map(pixel).includes(v)) { s += i % c.w; n++; } }); expect(n).toBeGreaterThan(20); return s / n; };
    expect(side(['#e4e0d4', '#b4afa6'])).toBeLessThan(side(['#54444a', '#32262c']) - 4); // white behind, dark in front, both down to the beard
    expect(has(paint('victor'), '#5e2e30')).toBe(true); const f = paint('victor', { form: true, phase: 2 }); expect(has(f, '#5fd0e0')).toBe(true); expect(has(f, '#c8a48c')).toBe(false);
    expect(has(paint('selene'), M.drg.SCALE[1])).toBe(false); expect(has(paint('selene', { hp: 20 }), M.drg.SCALE[1])).toBe(true); expect(has(paint('selene', { hp: 20 }), M.kit.VEIN)).toBe(true);
    const lit = paint('selene', { state: 'dead', dead: true, end: 'lit', st: 3, hp: 0 }); expect(has(lit, M.kit.VEIN)).toBe(false); expect(has(lit, M.kit.STONE[1])).toBe(false); expect(made.length).toBe(2); // her dragon by her
    // 赛勒斯's rips close as his HP comes back
    const dark = (hp: number): number => paint('cyrus', { hp }).data.filter((v) => v === pixel('#6a78b8')).length; expect(dark(20)).toBeGreaterThan(dark(100));
  });

  it("the raised sword of 处刑斩 (K8) stands high over him, the box on his back glowing toward whoever is behind", () => {
    for (const F of [{}, { form: true, phase: 2 as const }]) {
      const r = reach(paint('victor', { ...F, state: 'wind', mv: 'execute', st: 1.7, brkCd: 0 })); expect(r.up).toBeGreaterThan(125);
      const glow = laid.filter((l) => l.c === '#5fd0e0'); expect(glow.length).toBeGreaterThan(0); expect(Math.min(...glow.map((l) => l.x))).toBeLessThan(-18);
    }
  });

  it('each end is a pose of its own: lower on one knee or sitting; the shield flat, the staff level, then empty hands', () => {
    const up = (id: Id, end: string, cols: string[]): number => reach(paint(id, { state: 'dead', dead: true, end, st: 0.95, hp: 0 }), cols).up;
    expect(up('reynard', 'bow', ['#e0bc62'])).toBeLessThan(up('reynard', 'stay', ['#e0bc62']) - 10); expect(up('victor', 'yield', ['#c8a48c'])).toBeLessThan(up('victor', 'flee', ['#c8a48c']) - 6);
    expect(up('cyrus', 'sit', ['#e4e0d4'])).toBeLessThan(reach(paint('cyrus'), ['#e4e0d4']).up - 10); expect(up('selene', 'kneel', ['#b4bac6', '#a9abb5'])).toBeLessThan(up('selene', 'leave', ['#b4bac6']) - 10);
    // 奥古斯丁 does not kneel
    expect(up('augustine', 'give', ['#ece8de'])).toBeGreaterThan(56); const wood = ['#b89c70']; expect(reach(paint('augustine', { state: 'dead', dead: true, end: 'give', st: 0.5 }), wood).up).toBeLessThan(45); expect(reach(paint('augustine', { state: 'dead', dead: true, end: 'gave', st: 0.5 }), wood).up).toBeLessThan(35);
  });

  it("赛琳娜's dragon and 奥娜: an ink line, few colours, the scar, the cloth over her eyes", () => {
    M.gfx.frame.n++; made = []; M.drg.drawDragon(boss('selene', { end: 'lit' }), 0, 0, null); M.drg.drawStreetDragon(0, 0); const [d, s] = made; for (const [p, at] of [[d, 'standing'], [s, 'asleep']] as const) { clean(p, at); expect(has(p, '#e8c8a8'), at).toBe(true); }
    const r = reach(s); expect(r.ahead).toBeLessThanOrEqual(24); expect(r.behind).toBeLessThanOrEqual(25); // x 406 to 450 on the street
    const ona = (over: Partial<Mon>, t = 9): Pix => { M.gfx.frame.n++; const e = Object.assign(boss('selene'), { kind: 'prop', prop: { kind: 'ona', t } }, over) as unknown as Mon; M.ona.drawOna(e, 0, 0); return M.fig.pictureOf(e)!; };
    const idle = ona({}); clean(idle, 'ona'); expect(has(idle, '#5a5466')).toBe(true); expect(reach(idle, ['#ece8de']).up).toBeGreaterThanOrEqual(32); expect(reach(idle, ['#ece8de']).up).toBeLessThanOrEqual(38);
    expect(reach(ona({ state: 'wind', st: 0.55 })).up).toBeGreaterThan(reach(idle).up + 6); // the cane lifted
  });

  it('is painted once a drawn frame however often it is drawn (outline, rim)', () => {
    for (const id of IDS) { const e = boss(id); M.gfx.frame.n++; DRAW[id](e); made = []; for (let i = 0; i < 9; i++) DRAW[id](e); expect(made.length, id).toBe(0); }
  });
});
