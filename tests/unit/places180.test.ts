// BACKLOG 180 (docs/ART.md 场景, M6 统一重画): the first chapter's five places, looked at pixel by pixel: three layers of their
// own, three rooms that differ, a floor dark enough for red warnings, drops and outlines, the hole in the sky wherever the
// camera is (not in the hall), star gold only as star dust, no fire but the well's own lamps in 百星井.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE, ROOM, VW, WARN_RED } from '../../src/logic/consts';
import { DEFAULT_DATA } from '../../src/logic/data';
import type { WellShape } from '../../src/logic/wellLook';
import { pixel, type Pix } from '../../src/render/pix';
import type { Layer, Variant } from '../../src/render/places';

/** Colours filled on the world itself (what moves each frame), and pictures laid there. */
let laid: string[] = [], shown = 0;
const ctx = (): unknown => { const st: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }; return new Proxy(st, { get: (t, k: string) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'fillRect' || k === 'fill' ? () => laid.push(String(t.fillStyle)) : k === 'drawImage' ? () => { shown++; } : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
let P: typeof import('../../src/render/places'), S: typeof import('../../src/render/scenePix'), st: typeof import('../../src/logic/state');
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  P = await import('../../src/render/places'); S = await import('../../src/render/scenePix'); st = await import('../../src/logic/state');
});
const BOSSES = ['hawk', 'buck', 'harold', 'foreman', 'baul'], OUT = BOSSES.slice(0, 4), ROOMS: Variant[] = [0, 1, 2];
const seen = new Map<string, Pix>();
const paint = (b: string, l: Layer, v: Variant): Pix => { const [w, h] = P.LAYERS[l]; return S.paintPix(w, h, () => P.PLACES[b][l](w, h, v)); };
const pic = (b: string, l: Layer, v: Variant): Pix => { const k = b + l + v; if (!seen.has(k)) seen.set(k, paint(b, l, v)); return seen.get(k)!; };
const at = (p: Pix, x: number, y: number): number => p.data[(y + 1) * p.w + x + 1];
const rgb = (c: number): [number, number, number] => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255];
const each = (p: Pix, f: (c: number, x: number, y: number) => void): void => { for (let y = 0; y < p.h - 2; y++) for (let x = 0; x < p.w - 2; x++) f(at(p, x, y), x, y); };
const colours = (p: Pix): Set<number> => new Set(p.data);

describe('the first chapter\'s places (BACKLOG 180)', () => {
  it('every first-chapter dungeon has its own; the second chapter\'s still wait (BACKLOG 181)', () => {
    expect(DEFAULT_DATA.dungeons.filter((d) => d.chapter === 1).map((d) => d.boss)).toEqual(BOSSES);
    expect(Object.keys(P.PLACES).sort()).toEqual([...BOSSES].sort()); expect(new Set(Object.values(P.PLACES)).size).toBe(5);
  });

  it('three layers: far and ground cover everything, the middle lets the far one through; painted the same every time', () => {
    for (const b of BOSSES) for (const v of ROOMS) {
      for (const l of ['far', 'floor'] as const) { let bare = 0; each(pic(b, l, v), (c) => { if (!c) bare++; }); expect(bare, `${b} ${l} ${v}`).toBe(0); }
      let clear = 0, n = 0; each(pic(b, 'mid', v), (c) => { n++; if (!c) clear++; }); expect(clear / n, `${b} mid ${v}`).toBeGreaterThan(P.PLACES[b].open ? 0.3 : 0.05);
    }
    for (const b of BOSSES) expect(paint(b, 'mid', 2).data).toEqual(pic(b, 'mid', 2).data);
  });

  it('the three rooms of each are not the same room', () => {
    for (const b of BOSSES) for (const [v, u] of [[0, 1], [1, 2], [0, 2]] as [Variant, Variant][]) {
      const p = pic(b, 'mid', v), q = pic(b, 'mid', u); let d = 0; for (let i = 0; i < p.data.length; i++) if (p.data[i] !== q.data[i]) d++;
      expect(d / p.data.length, `${b} ${v}/${u}`).toBeGreaterThan(0.05);
    }
  });

  it('a red warning, a drop and an outline stand out on every floor', () => {
    const red = rgb(pixel(WARN_RED));
    for (const b of BOSSES) for (const v of ROOMS) {
      let n = 0, weak = 0, bright = 0;
      each(pic(b, 'floor', v), (c, _x, y) => {
        if (y < 4) return; n++; const f = rgb(c); // the walkable ground
        if (f[0] * 0.3 + f[1] * 0.59 + f[2] * 0.11 > 110) bright++;
        // the faint fill of an aim line (alpha 0.3) already shifts the ground clearly toward red
        if (((red[0] - f[0]) - ((red[1] - f[1]) + (red[2] - f[2])) / 2) * 0.3 < 38) weak++;
      });
      expect(weak / n, `${b} ${v}: warnings`).toBeLessThan(0.02); expect(bright / n, `${b} ${v}: bright ground`).toBeLessThan(0.02);
    }
  });

  it('the hole in the sky is in sight at every camera of the four places outdoors, never in the hall', () => {
    const black = pixel('#05060c');
    const visible = (b: string, v: Variant, cam: number): number => { const far = pic(b, 'far', v), mid = pic(b, 'mid', v), fx = Math.round(cam * P.FAR), mx = Math.round(cam * P.MID); let n = 0; for (let y = 14; y < 90; y++) for (let x = 0; x < VW; x++) if (at(far, x + fx, y) === black && !at(mid, x + mx, y)) n++; return n; };
    for (const b of OUT) for (const v of ROOMS) for (let cam = 0; cam <= ROOM.w - VW; cam += 80) expect(visible(b, v, cam), `${b} ${v} at ${cam}`).toBeGreaterThan(300);
    for (const v of ROOMS) expect(colours(pic('baul', 'far', v)).has(black)).toBe(false);
  });

  it('no status-outline or warning colour in any of them; star gold only as star dust', () => {
    const bad = [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, WARN_RED, '#fff6d8'].map(pixel), dust = pixel('#ffd36b');
    for (const b of BOSSES) for (const v of ROOMS) for (const l of ['far', 'mid', 'floor'] as const) {
      const c = colours(pic(b, l, v)); for (const q of bad) expect(c.has(q), `${b} ${l} ${v}`).toBe(false);
      if (b !== 'buck' && b !== 'foreman') expect(c.has(dust), `${b} ${l}: no star gold`).toBe(false); // the two mines
    }
    for (const f of ['scenePix', 'placeHollow', 'placeMine', 'placeWoods', 'placeWorks', 'placeHall', 'places']) for (const line of readFileSync(`src/render/${f}.ts`, 'utf8').split('\n')) if (/#ffd36b|#fff6d8|\bDUST\b(?!,)/i.test(line) && !/^import|^\/\*\*/.test(line)) expect(line, f).toMatch(/\/\/.*star[ -]?dust/i);
  });

  it('fires burn in the dungeon and are out in 百星井, where only the 井灯 is lit', () => {
    const fire = ['#ff8a2a', '#e8682a', '#c25a22', '#ffc07a', '#e8b468', '#f4dcae', '#ffb060'], px0 = fire.map(pixel);
    for (const b of BOSSES) for (const v of ROOMS) {
      const c = colours(pic(b, 'mid', v)); for (const q of px0) expect(c.has(q), `${b} mid ${v}`).toBe(false); // painted in: it would burn in the well too
      const run = (lit: boolean): string[] => { const all: string[] = []; for (let cam = 0; cam <= 560; cam += 280) { laid = []; const sx = (x: number): number => x - cam * P.MID; P.PLACES[b].live(sx, v, lit); P.PLACES[b].after?.(sx, v, lit); all.push(...laid); } return all; };
      expect(run(false).filter((q) => fire.includes(q)), `${b} ${v} in the well`).toEqual([]);
      if (b === 'buck' || b === 'foreman' || b === 'baul') expect(run(true).some((q) => fire.includes(q)), `${b} ${v}`).toBe(true);
    }
  });

  it('百星井: the five silhouettes are cut out of the new middle grounds in two colours; the others keep theirs', async () => {
    const gfx = await import('../../src/render/gfx');
    for (const s of ['trees', 'timber', 'bones', 'gears', 'pillars'] as WellShape[]) for (const i of [0, 1]) { shown = 0; expect(P.drawPiece(s, 100, 182, i, '#5fd0e0'), s).toBe(true); expect(shown).toBeGreaterThan(0); }
    for (const s of ['gate', 'spire', 'arches', 'crystal', 'frames', 'ripples'] as WellShape[]) expect(P.drawPiece(s, 100, 182, 0, '#5fd0e0'), s).toBe(false);
    for (const b of BOSSES) for (const i of [0, 1]) {
      const p = S.paintPix(128, 150, () => { gfx.g.translate(64, 150); P.PLACES[b].piece(i); }); S.flatten(p, '#0b0d18', '#5fd0e0');
      const [, , , h] = p.box(); expect(h, `${b} ${i}: a whole tree, frame, wheel or column`).toBeGreaterThan(60);
      expect([...colours(p)].filter(Boolean).sort()).toEqual([pixel('#0b0d18'), pixel('#5fd0e0')].sort());
    }
  });

  it('发条矿场\'s wheels turn on without a jump back: the last picture runs into the first, spokes and all', () => {
    const src = readFileSync('src/render/placeWorks.ts', 'utf8'); expect(src).toMatch(/frames = [^;]*teeth\(r\) \/ spokes\(r\) \* TURNS/);
    for (const [r, n, teeth] of [[34, 6, 18], [48, 6, 30], [26, 4, 16], [20, 4, 12]]) { // a whole number of teeth to a spoke
      expect(teeth % n).toBe(0);
      const at0 = S.paintPix(r * 2 + 12, r * 2 + 12, () => S.gear(r + 6, r + 6, r, teeth, 0, ['#ffffff', '#888888', '#222222'], n)), round = S.paintPix(r * 2 + 12, r * 2 + 12, () => S.gear(r + 6, r + 6, r, teeth, teeth / n, ['#ffffff', '#888888', '#222222'], n));
      let d = 0; for (let i = 0; i < at0.data.length; i++) if (!!at0.data[i] !== !!round.data[i]) d++; expect(d / at0.data.length, `r ${r}`).toBeLessThan(0.02);
    }
  });

  it('the room on now picks its place and room; a dungeon of the second chapter has none', () => {
    const was = { dungeon: st.game.dungeon, room: st.game.room, well: st.game.well };
    try {
      Object.assign(st.game, { dungeon: 1, room: 0, well: null }); expect(P.placeNow()).toBe(P.PLACES.buck); expect(P.variantNow()).toBe(0);
      st.game.room = 1; expect(P.variantNow()).toBe(1); st.game.room = 2; expect(P.variantNow()).toBe(2);
      shown = 0; expect(P.drawPlace(100)).toBe(true); expect(shown).toBeGreaterThanOrEqual(3);
      st.game.dungeon = 5; expect(P.placeNow()).toBeNull(); expect(P.drawPlace(0)).toBe(false);
    } finally { Object.assign(st.game, was); }
  });
});
