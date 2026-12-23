// BACKLOG 181 (docs/ART.md 第二章的房间, 镜湖, 训练场, 镇门, 落星镇): the second chapter's five places and the sealed chapel
// looked at pixel by pixel like the first's (places180.test.ts); the lake's sky upside down in its water; the gate, the
// yard and the town painted whole; nobody lit in 落星镇 taller than the menu leaves room for; 百星井's veins and its 井口.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE, ROOM, VH, VW, WARN_RED } from '../../src/logic/consts';
import { DEFAULT_DATA } from '../../src/logic/data';
import type { WellShape } from '../../src/logic/wellLook';
import { pixel, type Pix } from '../../src/render/pix';
import type { Layer, Place, Variant } from '../../src/render/places';

let laid: string[] = [], shown = 0;
const ctx = (): unknown => { const st: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }; return new Proxy(st, { get: (t, k: string) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'fillRect' || k === 'fill' ? () => laid.push(String(t.fillStyle)) : k === 'drawImage' ? () => { shown++; } : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
let P: typeof import('../../src/render/places'), S: typeof import('../../src/render/scenePix'), C: typeof import('../../src/render/placeCrypt'), L: typeof import('../../src/render/lakeScene'), T: typeof import('../../src/render/townScene'), st: typeof import('../../src/logic/state');
let gate: () => void, yard: () => void, figure: typeof import('../../src/render/figure'), people: typeof import('../../src/render/townPeople');
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  P = await import('../../src/render/places'); S = await import('../../src/render/scenePix'); C = await import('../../src/render/placeCrypt'); L = await import('../../src/render/lakeScene'); T = await import('../../src/render/townScene'); st = await import('../../src/logic/state');
  gate = (await import('../../src/render/gate')).paintGate; yard = (await import('../../src/render/yard')).paintYard; figure = await import('../../src/render/figure'); people = await import('../../src/render/townPeople');
});
const BOSSES = ['reynard', 'cyrus', 'victor', 'selene', 'augustine'], OUT = ['reynard', 'selene', 'augustine'], NAMES = [...BOSSES, 'chapel'];
const place = (b: string): Place => (b === 'chapel' ? C.chapel : P.PLACES[b]), roomsOf = (b: string): Variant[] => (b === 'chapel' ? [0] : [0, 1, 2]);
const seen = new Map<string, Pix>();
const paint = (b: string, l: Layer, v: Variant): Pix => { const [w, h] = P.LAYERS[l]; return S.paintPix(w, h, () => place(b)[l](w, h, v)); };
const pic = (b: string, l: Layer, v: Variant): Pix => { const k = b + l + v; if (!seen.has(k)) seen.set(k, paint(b, l, v)); return seen.get(k)!; };
const at = (p: Pix, x: number, y: number): number => p.data[(y + 1) * p.w + x + 1];
const rgb = (c: number): [number, number, number] => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255];
const luma = (c: number): number => { const [r, g, b] = rgb(c); return r * 0.3 + g * 0.59 + b * 0.11; };
const each = (p: Pix, f: (c: number, x: number, y: number) => void): void => { for (let y = 0; y < p.h - 2; y++) for (let x = 0; x < p.w - 2; x++) f(at(p, x, y), x, y); };
const colours = (p: Pix): Set<number> => new Set(p.data);
const mean = (p: Pix): number => { let s = 0, n = 0; each(p, (c) => { if (c) { s += luma(c); n++; } }); return s / n; };
const HOLE = '#05060c';
/** A red warning's faint fill still turns this ground clearly red; and it is dark. */
const ground = (p: Pix, from: number, name: string): void => {
  const red = rgb(pixel(WARN_RED)); let n = 0, weak = 0, bright = 0;
  each(p, (c, _x, y) => { if (y < from) return; n++; const f = rgb(c); if (luma(c) > 110) bright++; if (((red[0] - f[0]) - ((red[1] - f[1]) + (red[2] - f[2])) / 2) * 0.3 < 38) weak++; });
  expect(weak / n, `${name}: warnings`).toBeLessThan(0.02); expect(bright / n, `${name}: bright ground`).toBeLessThan(0.02);
};

describe('the second chapter\'s places (BACKLOG 181)', () => {
  it('every dungeon of the second chapter has its own, none shared with the first', () => {
    expect(DEFAULT_DATA.dungeons.filter((d) => d.chapter === 2).map((d) => d.boss)).toEqual(BOSSES);
    expect(new Set([...Object.values(P.PLACES), C.chapel]).size).toBe(11);
  });

  it('three layers: far and ground cover everything, the middle lets the far one through; painted the same every time', () => {
    for (const b of NAMES) for (const v of roomsOf(b)) {
      for (const l of ['far', 'floor'] as const) { let bare = 0; each(pic(b, l, v), (c) => { if (!c) bare++; }); expect(bare, `${b} ${l} ${v}`).toBe(0); }
      let clear = 0, n = 0; each(pic(b, 'mid', v), (c) => { n++; if (!c) clear++; }); if (b !== 'chapel') expect(clear / n, `${b} mid ${v}`).toBeGreaterThan(b === 'victor' ? 0.1 : 0.25);
    }
    for (const b of NAMES) expect(paint(b, 'mid', 0).data).toEqual(pic(b, 'mid', 0).data);
  });

  it('the three rooms of each are not the same room; the chapel is a step darker than the crypt', () => {
    for (const b of BOSSES) for (const [v, u] of [[0, 1], [1, 2], [0, 2]] as [Variant, Variant][]) {
      const p = pic(b, 'mid', v), q = pic(b, 'mid', u); let d = 0; for (let i = 0; i < p.data.length; i++) if (p.data[i] !== q.data[i]) d++;
      expect(d / p.data.length, `${b} ${v}/${u}`).toBeGreaterThan(0.05);
    }
    for (const l of ['far', 'floor', 'mid'] as const) for (const v of [0, 1, 2] as const) expect(mean(pic('chapel', l, 0)), `${l} against ${v}`).toBeLessThan(mean(pic('victor', l, v)) * 0.95);
  });

  it('a red warning, a drop and an outline stand out on every floor', () => { for (const b of NAMES) for (const v of roomsOf(b)) ground(pic(b, 'floor', v), 4, `${b} ${v}`); });

  it('outdoors the hole in the sky is in sight at every camera, bigger in every room of 星阶 and biggest over 奥古斯丁; indoors there is none', () => {
    const black = pixel(HOLE), size = (b: string, v: Variant): number => { let n = 0; each(pic(b, 'far', v), (c, _x, y) => { if (y < 100 && c === black) n++; }); return n; };
    const visible = (b: string, v: Variant, cam: number): number => { const far = pic(b, 'far', v), mid = pic(b, 'mid', v), fx = Math.round(cam * P.FAR), mx = Math.round(cam * P.MID); let n = 0; for (let y = 0; y < 90; y++) for (let x = 0; x < VW; x++) if (at(far, x + fx, y) === black && !at(mid, x + mx, y)) n++; return n; };
    for (const b of OUT) for (const v of [0, 1, 2] as const) for (let cam = 0; cam <= ROOM.w - VW; cam += 80) expect(visible(b, v, cam), `${b} ${v} at ${cam}`).toBeGreaterThan(300);
    expect(size('selene', 1)).toBeGreaterThan(size('selene', 0) * 1.5); expect(size('selene', 2)).toBeGreaterThan(size('selene', 1) * 1.5); expect(size('augustine', 2)).toBeGreaterThan(size('selene', 2) * 1.3);
    for (const b of ['cyrus', 'victor', 'chapel']) for (const v of roomsOf(b)) expect(colours(pic(b, 'far', v)).has(black), b).toBe(false);
  });

  it('no status-outline, warning or star colour in any of them', () => {
    const bad = [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, WARN_RED, '#fff6d8', '#ffd36b'].map(pixel);
    for (const b of NAMES) for (const v of roomsOf(b)) for (const l of ['far', 'mid', 'floor'] as const) { const c = colours(pic(b, l, v)); for (const q of bad) expect(c.has(q), `${b} ${l} ${v}`).toBe(false); }
    for (const f of ['placePass', 'placeTower', 'placeCrypt', 'placeStairs', 'placeDeck', 'yard', 'gate']) expect(readFileSync(`src/render/${f}.ts`, 'utf8').split('\n').find((line) => /#ffd36b|#fff6d8|\bDUST\b/.test(line)), f).toBeUndefined();
  });

  it('fires burn in the dungeon and are out in 百星井', () => {
    const fire = ['#ff8a2a', '#e8682a', '#ffc07a'];
    for (const b of NAMES) for (const v of roomsOf(b)) {
      const c = colours(pic(b, 'mid', v)); for (const q of [...fire, '#c8742e', '#ff9a3a']) expect(c.has(pixel(q)), `${b} mid ${v}`).toBe(false);
      const run = (lit: boolean): string[] => { const all: string[] = []; for (let cam = 0; cam <= 560; cam += 280) { laid = []; place(b).live((x) => x - cam * P.MID, v, lit); all.push(...laid); } return all; };
      expect(run(false).filter((q) => fire.includes(q)), `${b} ${v} in the well`).toEqual([]);
      if (b !== 'selene' && b !== 'augustine') expect(run(true).some((q) => fire.includes(q)), `${b} ${v}`).toBe(true);
    }
  });

  it('no light by the king: every clump of the chapel\'s candles stays 60 px from the throne wherever it is in view', () => {
    const x = DEFAULT_DATA.dungeons[7].props!.find((p) => p.throne)!.x;
    for (let cam = 0; cam <= ROOM.w - VW; cam += 20) if (x - cam > -20 && x - cam < VW + 20) for (const q of C.CANDLES[3]) expect(Math.abs(q + 22 - cam * P.MID - (x - cam)), `${q} at ${cam}`).toBeGreaterThan(60);
  });

  it('百星井: ten silhouettes cut out of the middle grounds in two colours, only 天洞\'s ripples drawn apart', async () => {
    const gfx = await import('../../src/render/gfx');
    for (const s of ['gate', 'spire', 'arches', 'crystal', 'frames'] as WellShape[]) for (const i of [0, 1]) { shown = 0; expect(P.drawPiece(s, 100, 182, i, '#5fd0e0'), s).toBe(true); expect(shown).toBeGreaterThan(0); }
    expect(P.drawPiece('ripples' as WellShape, 100, 182, 0, '#5fd0e0')).toBe(false);
    for (const b of BOSSES) for (const i of [0, 1]) {
      const p = S.paintPix(128, 150, () => { gfx.g.translate(64, 150); P.PLACES[b].piece(i); }); S.flatten(p, '#0b0d18', '#5fd0e0');
      expect(p.box()[3], `${b} ${i}`).toBeGreaterThan(60); expect([...colours(p)].filter(Boolean).sort()).toEqual([pixel('#0b0d18'), pixel('#5fd0e0')].sort());
    }
  });

  it('百星井: the veins are a step dimmer, and the 井口 is drawn over the pipes and chains', () => {
    const src = readFileSync('src/render/wellBG.ts', 'utf8'); expect(src.indexOf('if (L.sky) sky(cam)')).toBeGreaterThan(src.indexOf('back(); g.restore();'));
    const vein = /line\(1, GOLD, bright \* \(glow \? ([\d.]+) : /.exec(src); expect(Number(vein?.[1])).toBeLessThanOrEqual(0.5);
  });

  it('审判庭地牢\'s throne room is the chapel, its other rooms the crypt; in the well only the crypt', () => {
    const was = { dungeon: st.game.dungeon, room: st.game.room, well: st.game.well };
    try { Object.assign(st.game, { dungeon: 7, well: null }); expect([0, 1, 2, 3].map((r) => { st.game.room = r; return P.placeNow() === C.chapel ? 'chapel' : P.placeNow() === P.PLACES.victor ? 'crypt' : '?'; })).toEqual(['crypt', 'crypt', 'chapel', 'crypt']); expect(P.variantNow()).toBe(2);
      Object.assign(st.game, { room: 2, well: { floor: { rooms: [{}, {}, {}] } } }); expect(P.placeNow()).toBe(P.PLACES.victor); } finally { Object.assign(st.game, was); }
  });
});

describe('镜湖, 训练场, 镇门 and 落星镇 (BACKLOG 181)', () => {
  it('the lake: the sky lies upside down in the water, every hole of it, darker', () => {
    const sky = S.paintPix(VW, 120, () => L.lakeSky(false)) /* what the water is made from: no ink runs in it (BACKLOG 183d) */, water = L.mirrored(sky), black = pixel(HOLE); let holes = 0;
    each(sky, (c, x, y) => { if (c !== black || x % 9 || y % 5) return; holes++; const q = Math.min(water.h - 3, Math.floor(L.reflected(y)) - 120); let dark = false; for (let dy = -1; dy <= 1; dy++) for (let dx = -4; dx <= 4; dx++) { const j = q + dy, i = x + dx; if (j >= 0 && j < water.h - 2 && i >= 0 && i < VW && luma(at(water, i, j)) < 12) dark = true; } expect(dark, `${x}, ${y}`).toBe(true); });
    expect(holes).toBeGreaterThan(20); expect(mean(water)).toBeLessThan(mean(sky));
  });

  it('the yard, the road before the gate and the shallows are dark enough for warnings and outlines; everything is painted', () => {
    for (const [name, paint1] of [['yard', yard], ['gate', gate], ['lake', L.lakeShore]] as const) {
      const p = S.paintPix(ROOM.w, VH, paint1); let bare = 0; each(p, (c, _x, y) => { if (y >= ROOM.top && !c) bare++; }); expect(bare, name).toBe(0); ground(p, ROOM.top + 2, name);
      const c = colours(p); for (const q of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, WARN_RED, '#fff6d8']) expect(c.has(pixel(q)), `${name} ${q}`).toBe(false);
    }
  });

  it('the town: no moon and no star white in the sky or on the street, its windows dark until lit', () => {
    const sky = S.paintPix(VW, VH, T.paintSky), town = S.paintPix(VW, VH, T.paintTown); for (const p of [sky, town]) for (const q of ['#fff6d8', INV_WHITE]) expect(colours(p).has(pixel(q))).toBe(false);
    expect(colours(town).has(pixel('#ffb35a'))).toBe(false); expect(colours(sky).has(pixel(HOLE))).toBe(true); expect(T.windowCount(0.4).total).toBe(15);
  });

  it('in town everyone\'s rim light is the lamps\', whatever dungeon was last on', () => {
    const was = { mode: st.game.mode, backdrop: st.game.backdrop, dungeon: st.game.dungeon };
    try { Object.assign(st.game, { mode: 'title', backdrop: 'town' }); for (const d of [0, 1, 9]) { st.game.dungeon = d; expect(figure.rimNow(), String(d)).toBe(figure.RIM_WARM); } } finally { Object.assign(st.game, was); }
  });

  it('nobody standing on the street is taller than 48 px, ink line and crown and all (the menu ends above that), 赛琳娜 about as tall as the rest', () => {
    const tall: Record<string, number> = {};
    for (const [id, p] of Object.entries(JSON.parse(readFileSync('data/people.json', 'utf8')) as Record<string, { town?: unknown }>)) {
      if (!p.town) continue; people.drawTownsfolk(id, 100, 236, -1);
      const pix = figure.pictureOf(people.inkedOf(id))!; const [, y] = pix.box(); tall[id] = pix.oy - y;
    }
    expect(Object.keys(tall)).toHaveLength(13); for (const [id, h] of Object.entries(tall)) if (id !== 'hock' && id !== 'mag') expect(h, id).toBeLessThanOrEqual(48); // 老霍克 walks a lane nearer; their long poles are not their heads
    expect(tall.selene).toBeGreaterThan(36);
  });
});
