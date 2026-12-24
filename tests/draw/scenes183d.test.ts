// BACKLOG 183d (docs/ART.md 补充（183d）): what the playtests of 180 to 183c left in the scenes, looked at pixel by pixel: the
// long table, the wisps, the fallen trunks, 星阶's gate, the far candles, 观星台's crystal and ink, the lake without bushes,
// one kind of blade a rack, the hole over 落星镇 beside the menu, 墨影's edge and 流血's number.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { VH, VW } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import type { NumKind } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';
import type { Variant } from '../../src/render/places';

type Fill = { c: string; x: number; y: number; w: number; h: number };
let laid: Fill[] = [], shown = 0;
const ctx = (): unknown => {
  const st: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }; let e: number[] = [];
  return new Proxy(st, { get: (t, k: string) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) })
    : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => laid.push({ c: String(t.fillStyle), x, y, w, h })
    : k === 'drawImage' ? () => { shown++; }
    : k === 'ellipse' ? (x: number, y: number, a: number, b: number) => { e = [x, y, a, b]; }
    : k === 'fill' ? () => { if (e.length) laid.push({ c: String(t.fillStyle), x: e[0] - e[2], y: e[1] - e[3], w: e[2] * 2, h: e[3] * 2 }); }
    : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } });
};
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
let P: typeof import('../../src/render/places'), S: typeof import('../../src/render/scenePix'), L: typeof import('../../src/render/lakeScene'), T: typeof import('../../src/render/townScene'), Y: typeof import('../../src/render/yard'), B: typeof import('../../src/render/table'), N: typeof import('../../src/render/numLook'), st: typeof import('../../src/logic/state');
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  [P, S, L, T, Y, B, N, st] = await Promise.all([import('../../src/render/places'), import('../../src/render/scenePix'), import('../../src/render/lakeScene'), import('../../src/render/townScene'), import('../../src/render/yard'), import('../../src/render/table'), import('../../src/render/numLook'), import('../../src/logic/state')]);
});
const at = (p: Pix, x: number, y: number): number => p.data[(y + 1) * p.w + x + 1];
const luma = (c: number): number => (c & 255) * 0.3 + ((c >>> 8) & 255) * 0.59 + ((c >>> 16) & 255) * 0.11;
const mid = (b: string, v: Variant): Pix => { const [w, h] = P.LAYERS.mid; return S.paintPix(w, h, () => P.PLACES[b].mid(w, h, v)); };
const far = (b: string, v: Variant): Pix => { const [w, h] = P.LAYERS.far; return S.paintPix(w, h, () => P.PLACES[b].far(w, h, v)); };
const count = (p: Pix, cols: string[], x0 = 0, x1 = p.w - 3, y0 = 0, y1 = p.h - 3): number => { const q = cols.map(pixel); let n = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (q.includes(at(p, x, y))) n++; return n; };
/** What moves in room `v` of `b` at time `t`, the camera at `cam`. */
const live = (b: string, v: Variant, t: number, cam = 0): Fill[] => { st.game.atime = t; laid = []; P.PLACES[b].live((x) => x - cam * P.MID, v, true); return laid; };

describe('the scenes (BACKLOG 183d)', () => {
  it('黄铜大厅\'s table: a cloth in folds, not one flat red, with a scalloped hem; darker than the old one', () => {
    const w = DEFAULT_DATA.props.table[1] - DEFAULT_DATA.props.table[0], p = S.paintPix(w, B.OVER + 30, () => B.paintTable(w)), y = B.OVER + 9;
    let turns = 0; for (let x = 1; x < w; x++) if (at(p, x, y) !== at(p, x - 1, y)) turns++; expect(turns).toBeGreaterThan(w / 9);
    const foot = Array.from({ length: w }, (_, x) => { let b = 0; for (let q = y; q < B.OVER + 24; q++) if ([1, 2].some((i) => at(p, x, q) === pixel(['', '#a07c38', '#5e4620'][i]))) b = q; return b; }).filter(Boolean); expect(Math.max(...foot) - Math.min(...foot)).toBeGreaterThanOrEqual(4);
    let s = 0; for (let x = 0; x < w; x++) s += luma(at(p, x, y)); expect(s / w).toBeLessThan(luma(pixel('#6a1424')) * 1.35);
    expect(p.data.includes(pixel('#ffd36b'))).toBe(false);
  });

  it('黑泥洼: a wisp trails behind where it has been, no stalk standing on it; the mist is not an even mesh', () => {
    // the bright ball and its tail: over time the tail lies left of it as often as right
    let left = 0, right = 0; for (let t = 0; t < 24; t += 0.5) { const q = live('hawk', 0, t), i = q.findIndex((f) => f.c === '#8fdce6'); const ball = q[i], tail = q.slice(0, i).filter((f) => f.c === '#234c5a').at(-1)!; const d = tail.x + tail.w / 2 - ball.x - ball.w / 2; if (d < -1) left++; if (d > 1) right++; }
    expect(left).toBeGreaterThan(5); expect(right).toBeGreaterThan(5);
    // clear stretches between the banks in every row: a mesh has 1 to 3 px of them, or a whole row
    const p = far('hawk', 0), fog = ['#22384a', '#1b2f40'].map(pixel); for (let y = 153; y < 176; y++) { let run = 0, most = 0; for (let x = 0; x < p.w - 2; x++) { run = fog.includes(at(p, x, y)) ? 0 : run + 1; most = Math.max(most, run); } expect(most, `row ${y}`).toBeGreaterThan(20); expect(most, `row ${y}`).toBeLessThan(600); }
  });

  it('灰烬林: the ribs of a fallen trunk stand at uneven distances', () => {
    const p = mid('harold', 0), y = 160, lit = pixel('#8a8788'), xs: number[] = []; for (let x = 166; x < 262; x++) if (at(p, x, y) === lit && at(p, x - 1, y) !== lit) xs.push(x);
    const gaps = xs.slice(1).map((x, i) => x - xs[i]); expect(gaps.length).toBeGreaterThanOrEqual(3); expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThanOrEqual(5);
  });

  it('星阶\'s last landing: the gate\'s left half stands over twice as high as what is left of the right, both paler than 赛琳娜', () => {
    const p = mid('selene', 2), gate = ['#b4c6de', '#6e84a6', '#475a7a'], high = (x0: number, x1: number): number => { for (let y = 0; y < p.h - 2; y++) if (count(p, gate, x0, x1, y, y)) return p.h - 2 - y; return 0; };
    expect(high(374, 388)).toBeGreaterThan(80); expect(high(486, 500)).toBeLessThan(high(374, 388) / 2); expect(high(486, 500)).toBeGreaterThan(20);
    expect(luma(pixel(gate[1]))).toBeGreaterThan(luma(pixel('#34456a')) * 1.6);
  });

  it('审判庭地牢: a far candle stands in a dish on a bracket, a little stone lit round it', () => {
    const p = far('victor', 0); expect(count(p, ['#40434f', '#22242d'], 60, 80, 138, 148)).toBeGreaterThan(15); expect(count(p, ['#4a2e24'], 58, 82, 122, 146)).toBeGreaterThan(20);
  });

  it('观星台: crystal stands well over the parapet at every camera; the ink falls from the hole, faster as it goes, at no even distance', () => {
    const [, h] = P.LAYERS.mid, cry = ['#8fa8cc', '#4a608a', '#2c3b5e', '#5f7aa6', '#36486e', '#222e4b'];
    for (const v of [0, 1, 2] as const) { const p = mid('augustine', v); for (let cam = 0; cam <= 560; cam += 80) { const x = Math.round(cam * P.MID); expect(count(p, cry, x, x + VW - 1, h - 70, h - 40), `${v} at ${cam}`).toBeGreaterThan(60); } }
    for (const [v, hx, hr] of [[0, 372, 46], [1, 330, 62], [2, 310, 116]] as const) for (const cam of [0, 400]) {
      const drops = live('augustine', v, 7.3, cam).filter((f) => f.c === '#0b0d18' && f.w === 1), x = hx - cam * P.FAR; expect(drops.length).toBeGreaterThanOrEqual(6);
      for (const d of drops) { expect(Math.abs(d.x - x)).toBeLessThanOrEqual(hr); expect(d.y + d.h).toBeGreaterThan(40); expect(d.y + d.h).toBeLessThan(180); }
      const xs = [...new Set(drops.map((d) => d.x))].sort((a, b) => a - b), gaps = xs.slice(1).map((q, i) => q - xs[i]); expect(Math.max(...gaps)).toBeGreaterThan(Math.min(...gaps) * 1.5); expect(new Set(drops.map((d) => d.h)).size).toBeGreaterThan(2);
    }
    // one drop followed: the foot of drop i at a time, between two of its turns; each later stretch is longer
    const foot = (t: number): number => { const d = live('augustine', 0, t).filter((f) => f.c === '#0b0d18' && f.w === 1)[0]; return d.y + d.h; }, T0 = 2.1; const y = [0.4, 0.6, 0.8, 0.98].map((k) => foot(T0 * (4 + k))), d = y.slice(1).map((v, i) => v - y[i]); expect(d[0]).toBeGreaterThan(5); expect(d[1]).toBeGreaterThan(d[0] * 1.3); expect(d[2]).toBeGreaterThan(d[1] * 1.1);
  });

  it('the seat of honour is bright enough to find on the dark floor; its light and the table\'s candles are out in 百星井', async () => {
    const { drawProp } = await import('../../src/render/props'), was = { ...st.game }; st.W.D = clone(DEFAULT_DATA); const [w, h] = DEFAULT_DATA.props.seat, e = { w, h, state: 'idle', prop: { kind: 'seat', t: 0 } } as unknown as import('../../src/logic/types').Mon;
    const draw = (f: () => void): { area: (c: string[]) => number; cols: string[]; lights: number } => { laid = []; shown = 0; f(); const all = laid; return { area: (c) => all.filter((q) => c.includes(q.c)).reduce((a, q) => a + q.w * q.h, 0), cols: all.map((q) => q.c), lights: shown }; };
    try {
      Object.assign(st.game, { dungeon: 4, room: 2, well: null }); const a = draw(() => drawProp(e, 200, 222)); expect(a.area(['#a83a4a', '#c85a62'])).toBeGreaterThan(80); expect(a.area(['#c9a24a', '#e0c070'])).toBeGreaterThan(80); expect(a.cols).not.toContain('#ffd36b'); expect(a.lights).toBe(1);
      const t = draw(() => B.drawTable(300)); expect(t.cols).toContain('#ffd9a0'); expect(t.lights).toBe(3); // itself and two lights
      Object.assign(st.game, { well: { floor: { rooms: [{}, {}, { kind: 'boss' }] } } }); expect(draw(() => drawProp(e, 200, 222)).lights).toBe(0);
      const out = draw(() => B.drawTable(300)); expect(out.lights).toBe(1); for (const c of ['#ffd9a0', '#ff8a2a', '#ff9a3a']) expect(out.cols).not.toContain(c);
    } finally { Object.assign(st.game, was); }
  });

  it('镜湖: the ink runs from the holes in the sky, not up out of them in the water', () => {
    // the biggest hole is at (290, 50), 27 half wide; its image lies `reflected(50)` deep, the ink would stand over it
    const sky = S.paintPix(VW, 120, () => L.lakeSky()), water = L.lakeWater(), black = (c: number): boolean => luma(c) < 10 && c !== 0, hole = Math.round(L.reflected(50)) - 120, rim = Math.ceil(27 * 0.42 * (L.reflected(0) - L.reflected(120)) / 120) + 3;
    expect(count(sky, ['#05060c'], 262, 318, 66, 90)).toBeGreaterThan(20); expect(black(at(water, 290, hole))).toBe(true);
    let up = 0; for (let y = 4; y < hole - rim; y++) for (let x = 262; x <= 318; x++) if (black(at(water, x, y))) up++; expect(up).toBe(0);
  });

  it('训练场: each rack holds one kind of blade, no two next to each other alike', () => {
    const p = S.paintPix(1040, VH, Y.paintYard), pic = (x: number): string => { const o: number[] = []; for (let y = 125; y < 178; y++) for (let q = x - 20; q <= x + 20; q++) o.push(['#b4bac8', '#7c8290', '#4a4e5c', '#d4d8e2'].map(pixel).includes(at(p, q, y)) ? 1 : 0); return o.join(''); };
    const [a, b, c, d] = [160, 400, 660, 900].map(pic), same = (u: string, v: string): number => { let n = 0, all = 0; for (let i = 0; i < u.length; i++) if (u[i] === '1' || v[i] === '1') { all++; if (u[i] === v[i]) n++; } return n / all; };
    for (const [u, v] of [[a, b], [b, c], [a, c], [c, d]]) expect(same(u, v)).toBeLessThan(0.45); expect(same(a, d)).toBeGreaterThan(0.9);
  });

  it('落星镇: the hole over the town, its ink and all, lies between the tower and the menu of a landscape phone', () => {
    const sky = S.paintPix(VW, VH, T.paintSky), black = pixel('#05060c'); let x0 = VW, x1 = 0; for (let y = 0; y < 140; y++) for (let x = 0; x < VW; x++) if (at(sky, x, y) === black) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    // 844×390: the picture is 390 / 270 as large and in the middle, the menu the right half of the screen (index.html)
    expect(x0).toBeGreaterThan(150 + 20); expect(x1).toBeLessThan((844 / 2 - (844 - VW * 390 / 270) / 2) / (390 / 270));
  });

  it('流血\'s number: a step brighter than the drops, over a deep-indigo shadow, still a size smaller than a blow\'s and unlike the rest', () => {
    st.W.D = clone(DEFAULT_DATA); const b = N.numLook('bleed'); expect(luma(pixel(b.col))).toBeGreaterThan(luma(pixel('#b3202a')) * 1.5); expect(b.shade).toBe('#232a4a'); expect(b.size).toBeLessThan(N.numLook('dmg').size); expect(N.AIL_COL.bleed).toBe('#b3202a');
    for (const k of ['burn', 'poison', 'pct', 'dmg', 'crit'] as NumKind[]) expect(N.numLook(k).col).not.toBe(b.col);
  });

  it('墨影 has a lit edge 2 px wide down its back', async () => {
    const { drawInkshade } = await import('../../src/render/mobs7'), F = await import('../../src/render/figure'); st.W.D = clone(DEFAULT_DATA);
    const { makeMon } = await import('../../src/logic/combat'), e = makeMon('inkshade', 300, 222); Object.assign(e, { state: 'idle', st: 1, anim: 0.1, face: 1 }); drawInkshade(e, 240, 200);
    const p = F.pictureOf(e)!, edge = ['#5fc4d8', '#48a6bc', '#2f7c92'].map(pixel); const rows = (y0: number, y1: number): number => { let n = 0; for (let y = p.oy + y0; y <= p.oy + y1; y++) for (let x = 0; x + 1 < p.ox; x++) if (edge.includes(p.data[y * p.w + x]) && edge.includes(p.data[y * p.w + x + 1])) { n++; break; } return n; };
    expect(rows(-40, -33), 'behind the head').toBeGreaterThanOrEqual(3); expect(rows(-28, -21), 'the back').toBeGreaterThanOrEqual(6); expect(rows(-19, -11), 'the coat').toBeGreaterThanOrEqual(6);
  });
});
