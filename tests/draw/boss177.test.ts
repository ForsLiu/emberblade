// BACKLOG 177 (docs/ART.md M6 统一重画): the first chapter's five bosses redrawn, looked at pixel by pixel: the ink line all
// round, few colours, their marks, the weapon as long as bosses.json `parts` says, enough frames, how each one ends.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

/** Rectangles and ellipses (their boxes) drawn on the world itself (outside a figure): the weak spot's light and the like. */
let laid: { c: string; a: number; x: number; y: number; w: number; h: number }[] = [];
const ctx = (): unknown => { const st: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }; return new Proxy(st, { get: (t, k: string) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => laid.push({ c: String(t.fillStyle), a: Number(t.globalAlpha), x, y, w, h }) : k === 'ellipse' ? (x: number, y: number, rx: number, ry: number) => laid.push({ c: String(t.fillStyle), a: Number(t.globalAlpha), x: x - rx, y: y - ry, w: rx * 2, h: ry * 2 }) : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
type Mods = { fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); kit: typeof import('../../src/render/bossFigure'); cb: typeof import('../../src/logic/combat') };
let M: Mods;
const DRAW: Record<string, (e: Mon) => void> = {};
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), kit: await import('../../src/render/bossFigure'), cb: await import('../../src/logic/combat') };
  DRAW.hawk = (await import('../../src/render/hawk')).drawHawk; DRAW.buck = (await import('../../src/render/buck')).drawBuck; DRAW.harold = (await import('../../src/render/harold')).drawHarold;
  DRAW.foreman = (await import('../../src/render/foreman')).drawForeman; DRAW.baul = (await import('../../src/render/baul')).drawBaul;
});
const IDS = ['hawk', 'buck', 'harold', 'foreman', 'baul'] as const;
type Id = (typeof IDS)[number];

const boss = (id: Id, over: Partial<Mon> = {}): Mon => Object.assign(M.cb.makeMon('boss', 0, 0, id), { face: 1, state: 'idle', st: 0, anim: 0.2, phase: 1, hp: 100, maxHp: 100 }, over);
function paint(id: Id, over: Partial<Mon> = {}, t = 1): Pix { const e = boss(id, over); M.st.game.atime = t; M.gfx.frame.n++; laid = []; DRAW[id](e); return M.fig.pictureOf(e)!; }
/** Every state each of them is ever drawn in. */
function poses(id: Id): [string, Partial<Mon>][] {
  const D = M.st.W.D.bosses[id], out: [string, Partial<Mon>][] = [['idle', {}], ['walk', { state: 'walk', anim: 0.4, vx: 36 }], ['recover', { state: 'recover', mv: Object.keys(D.attacks)[0], st: 0.1 }], ['flinch', { state: 'flinch', st: 0.1 }], ['interrupted', { state: 'interrupted', st: 0.2 }], ['hurt', { hp: 55 }], ['rage', { hp: 20, phase: 2 }], ['left', { face: -1 }]];
  for (const [k, A] of Object.entries(D.attacks)) { for (const u of [0.1, 0.5, 0.98]) out.push([`${k} wind ${u}`, { state: 'wind', mv: k, st: A.wind * u }]); for (const st of [0.02, 0.15, 0.3]) out.push([`${k} act ${st}`, { state: 'act', mv: k, st }]); }
  for (const end of D.end === 'light' ? ['kneel', 'lit', 'leave'] : ['yield', 'flee']) out.push([end, { state: 'dead', dead: true, end, st: end === 'lit' ? 3 : 0.5, hp: 0 }]);
  return out;
}
const has = (p: Pix, c: string): boolean => p.data.includes(pixel(c));
/** The painted part from the feet: how far ahead, how high, how far below the floor; `only` these colours. */
function reach(p: Pix, only?: readonly string[]): { ahead: number; up: number; under: number } {
  let ahead = -999, up = -999, low = 999; const want = only?.map(pixel);
  p.data.forEach((v, i) => { if (!v || (want && !want.includes(v))) return; ahead = Math.max(ahead, i % p.w - p.ox + 1); const y = p.oy - Math.floor(i / p.w); up = Math.max(up, y); low = Math.min(low, y - 1); });
  return { ahead, up, under: -low };
}

describe("the first chapter's redrawn bosses (BACKLOG 177)", () => {
  it("have an ink line all round, inside the picture, and at most 24 colours, none a status outline's, in every state", () => {
    for (const id of IDS) for (const [name, s] of poses(id)) {
      const p = paint(id, s), at = `${id} ${name}`, cols = new Set(p.data), inks = [M.fig.INK_LINE, M.fig.WARM_LINE].map(pixel); cols.delete(0);
      expect(cols.size, at).toBeGreaterThan(8); expect(cols.size, at).toBeLessThanOrEqual(24);
      for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#000000', '#fff6d8', '#ffd36b']) expect(cols.has(pixel(c)), `${at} ${c}`).toBe(false);
      const [x, y, w, h] = p.box(); expect(x, at).toBeGreaterThan(0); expect(y, at).toBeGreaterThan(0); expect(x + w, at).toBeLessThan(p.w); expect(y + h, at).toBeLessThan(p.h);
      let bare = 0; p.data.forEach((v, i) => { if (v && !inks.includes(v) && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; });
      expect(bare, at).toBe(0);
    }
  });

  it('struck white, each keeps its weak spot: dark gold (red in rage) on an ink ground (BACKLOG 272)', () => {
    for (const id of IDS) for (const [phase, gold] of [[1, '#b08d57'], [2, '#c8323a']] as const) {
      const e = boss(id, { phase, flash: 0.1 }), run = (f: () => void): string => { M.gfx.frame.n++; laid = []; M.gfx.setTint('#ffffff'); f(); M.gfx.setTint(null); return JSON.stringify(laid); };
      expect(run(() => DRAW[id](e)), id).not.toContain(gold); const on = run(() => M.kit.struckWhite(e, 0, 0, () => DRAW[id](e))); expect(on, id).toContain(gold); expect(on, id).toContain(M.fig.INK_LINE);
    }
  });

  it('哈罗德 struck white with the gauntlet raised: the gold is where the lantern is, not at the place in the data (BACKLOG 272)', () => {
    const at = (over: Partial<Mon>): string => { const e = boss('harold', { flash: 0.1, ...over }); M.gfx.frame.n++; laid = []; M.gfx.setTint('#ffffff'); M.kit.struckWhite(e, 0, 0, () => DRAW.harold(e)); M.gfx.setTint(null); return JSON.stringify(laid.filter((l) => JSON.stringify(l).includes('#b08d57'))); };
    const rest = at({}), up = at({ state: 'wind', mv: 'bars', st: 0.5 }); expect(rest).not.toBe('[]'); expect(up).not.toBe('[]'); expect(up).not.toBe(rest);
  });

  it('draw the weapon at least as long as its hit box reaches, up to the length in bosses.json `parts`', () => {
    for (const [id, mv, part] of [['hawk', 'sweep', '长戟'], ['hawk', 'thrust', '长戟'], ['buck', 'maul', '木槌'], ['harold', 'punch', '铁手套'], ['foreman', 'stamp', '冲压铁臂'], ['baul', 'ram', '蒸汽王座']] as const) {
      const D = M.st.W.D.bosses[id], ahead = reach(paint(id, { state: 'act', mv, st: 0.15 })).ahead;
      expect(ahead, `${id}.${mv} covers its box`).toBeGreaterThanOrEqual(D.attacks[mv].box![1]); expect(Math.abs(ahead - D.parts![part]), `${id}.${mv} ${part}`).toBeLessThanOrEqual(6);
    }
  });

  it('stand about as tall as on their cards, on the floor', () => {
    // 老霍克 to the hat (his halberd stands higher), 巴克 to the bucket (the mallet rests higher): measured without the weapon's own colours
    for (const [id, cols, lo, hi] of [['hawk', ['#a9abb5'], 58, 70], ['buck', ['#1a0c10', '#ee4a3a'], 50, 70], ['harold', undefined, 64, 78], ['foreman', ['#e0b860'], 80, 100], ['baul', undefined, 66, 90]] as const) { const r = reach(paint(id), cols); expect(r.up, id).toBeGreaterThanOrEqual(lo); expect(r.up, id).toBeLessThanOrEqual(hi); }
    for (const id of IDS) for (const s of [{}, { state: 'walk', anim: 0.4 }]) expect(reach(paint(id, s)).under, id).toBeLessThanOrEqual(3);
  });

  it('breathe in 4 frames and walk in 6', () => {
    const count = (n: number, f: (i: number) => Pix): number => new Set(Array.from({ length: n }, (_, i) => f(i).data.join())).size;
    for (const id of IDS) {
      expect(count(16, (i) => paint(id, { anim: i / 8 })), `${id} breath`).toBeGreaterThanOrEqual(id === 'foreman' ? 2 : 4); // a machine only idles
      if (id === 'hawk' || id === 'buck' || id === 'harold') expect(count(24, (i) => paint(id, { state: 'walk', anim: i * Math.PI * 2 / 5 / 24 })), `${id} walk`).toBeGreaterThanOrEqual(6);
      else expect(count(24, (i) => paint(id, { state: 'walk', anim: i / 12 })), `${id} wheels`).toBeGreaterThanOrEqual(6);
    }
  });

  it('the weak spot: dark gold, starlight while a wind-up can be interrupted, red in rage, out once fallen; never on the silhouette', () => {
    const spot = (id: Id, s: Partial<Mon>, t = 1): string[] => { paint(id, s, t); return laid.map((l) => l.c); };
    for (const id of IDS) {
      const mv = Object.keys(M.st.W.D.bosses[id].attacks)[0], wind = { state: 'wind' as const, mv, st: 0.2, brkCd: 0 };
      expect(spot(id, {}), id).toContain('#b08d57'); expect(spot(id, { phase: 2 }), id).toContain('#c8323a');
      expect([0, 1, 2, 3].some((i) => spot(id, wind, 1 + i / 24).includes('#fff6d8')), `${id} flashes`).toBe(true); expect(spot(id, {}), id).not.toContain('#fff6d8');
      const end = M.st.W.D.bosses[id].end === 'light' ? 'kneel' : 'yield'; expect(spot(id, { state: 'dead', dead: true, end, st: 0.5 }), id).toContain('#3a3440');
      M.gfx.setTint('#ffffff'); expect(spot(id, wind).filter((c) => c !== '#ffffff'), `${id} tinted`).toEqual([]); M.gfx.setTint(null);
    }
  });

  it('its flash keeps to the painted figure, so the red and yellow outline round it is never covered (docs/PILLARS.md 状态提示)', () => {
    for (const id of IDS) for (const mv of Object.keys(M.st.W.D.bosses[id].attacks)) for (const u of [0.1, 0.5, 0.95]) for (const t of [1, 1 + 1 / 24, 1 + 2 / 24]) {
      const p = paint(id, { state: 'wind', mv, st: M.st.W.D.bosses[id].attacks[mv].wind * u, brkCd: 0 }, t); let bare = 0;
      for (const l of laid) if (l.c === '#fff6d8') for (let y = l.y; y < l.y + l.h; y++) for (let x = l.x; x < l.x + l.w; x++) if (!p.data[(y + p.oy) * p.w + x + p.ox]) bare++;
      expect(bare, `${id} ${mv} ${u}`).toBe(0);
    }
  });

  it("哈罗德's 调音光束 comes out from under the crystal: the weak spot keeps its colours on top while it fires", () => {
    for (const shade of [false, true]) for (const [phase, col, glint] of [[1, '#b08d57', '#d8b878'], [2, '#c8323a', '#ff6b6b']] as const) {
      paint('harold', { state: 'act', mv: 'beam', st: 0.15, phase, shade }); const at = `${shade} ${phase}`, i = laid.map((l) => l.c).lastIndexOf(col), spot = laid[i];
      expect(laid.findIndex((l) => l.c === '#5fd0e0'), at).toBeGreaterThanOrEqual(0); expect(spot.a, at).toBe(1);
      const over = laid.slice(i + 1).filter((l) => l.x < spot.x + spot.w && l.x + l.w > spot.x && l.y < spot.y + spot.h && l.y + l.h > spot.y).map((l) => l.c);
      expect(over, at).toContain(glint); expect(over.filter((c) => c === '#5fd0e0' || c === '#c8f2f8'), at).toEqual([]);
    }
  });

  it('a star shade is the same silhouette in deep indigos (its weak spot as usual)', () => {
    for (const id of IDS) for (const s of [{}, { state: 'wind' as const, mv: Object.keys(M.st.W.D.bosses[id].attacks)[0], st: 0.3 }]) {
      const a = paint(id, s), solid = a.data.map((v) => (v ? 1 : 0)), b = paint(id, { ...s, shade: true });
      expect(b.data.map((v) => (v ? 1 : 0)), id).toEqual(solid); expect(laid.some((l) => ['#b08d57', '#7a6440', '#fff6d8'].includes(l.c) && l.a === 1), id).toBe(true);
      for (const v of new Set(b.data)) if (v && v !== pixel(M.kit.VEIN)) expect((v >>> 16) & 255, `${id} ${v.toString(16)}`).toBeGreaterThan(v & 255); // bluer than red
    }
  });

  it('the grey: 老霍克 and 哈罗德 wear it with cyan veins while out, less as they are hurt, none once lit', () => {
    for (const [id, own] of [['hawk', '#e8551f'], ['harold', '#3a4a8a']] as const) {
      const n = (s: Partial<Mon>): number => paint(id, s).data.filter((v) => [...M.kit.STONE, ...M.kit.STONE_D].map(pixel).includes(v)).length, full = n({});
      expect(has(paint(id), M.kit.VEIN), id).toBe(true); expect(has(paint(id), own), id).toBe(false); expect(n({ hp: 10 }), id).toBeLessThan(full);
      const lit = paint(id, { state: 'dead', dead: true, end: 'lit', st: 3 }); expect(has(lit, own), id).toBe(true); expect(has(lit, M.kit.VEIN), id).toBe(false); expect(has(lit, M.kit.STONE[1]), id).toBe(false);
    }
    // 格林 in the cab is out too, and gone from it once he has climbed down
    expect(has(paint('foreman'), M.kit.VEIN)).toBe(true); expect(has(paint('foreman', { state: 'dead', dead: true, end: 'lit', st: 3 }), M.kit.VEIN)).toBe(false);
  });

  it('each end is a pose of its own: lower on the knees, arms up giving in, on the feet again leaving', () => {
    const up = (id: Id, end: string, cols?: string[]): number => reach(paint(id, { state: 'dead', dead: true, end, st: 0.95, hp: 0 }), cols).up;
    expect(up('hawk', 'lit', ['#e8551f'])).toBeLessThan(up('hawk', 'leave', ['#e8551f']) - 10);
    expect(up('harold', 'lit')).toBeLessThan(up('harold', 'leave') - 10);
    // 巴克's fists over his bucket, 鲍尔's over his head
    expect(up('buck', 'yield', ['#cf966a'])).toBeGreaterThan(up('buck', 'yield', ['#1a0c10']) + 10); expect(up('buck', 'flee', ['#cf966a'])).toBeLessThan(up('buck', 'flee', ['#1a0c10']));
    expect(up('baul', 'yield', ['#ecbc96'])).toBeGreaterThan(reach(paint('baul'), ['#ecbc96']).up + 8);
  });

  it('is painted once a drawn frame however often it is drawn (outline, rim)', () => {
    for (const id of IDS) { const e = boss(id); M.gfx.frame.n++; DRAW[id](e); const p = M.fig.pictureOf(e)!, real = p.finish; let n = 0; p.finish = function (...a) { n++; real.apply(this, a); }; for (let i = 0; i < 9; i++) DRAW[id](e); expect(n, id).toBe(0); p.finish = real; }
  });
});
