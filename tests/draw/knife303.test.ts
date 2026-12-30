// BACKLOG 303 (docs/ART.md 残光的特效): the six marks tell apart; the shadow at a back, the flower, the three squares, the petal's burst, the arrows with their red line: drawn while they last, in their own colours, and not after.
import fs from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';

let rects: [string, number, number, number, number][] = [], fills: string[] = [], images = 0, calls = 0, style = '';
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'drawImage' ? () => { images++; calls++; } : k === 'quadraticCurveTo' ? (_a: number, _b: number, x: number, y: number) => { rects.push(['path', x, y, 0, 0]); } : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => { calls++; rects.push([style, x, y, w, h]); } : k === 'fill' ? (p?: { r?: number[][] }) => { calls++; fills.push(style); for (const q of p?.r ?? []) rects.push([style, q[0], q[1], q[2], q[3]]); } : () => { calls++; return { addColorStop() {} }; }), set: (_t, k, v) => { if (k === 'fillStyle') style = v as string; return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ R: await import('../../src/render/boonKnife'), B: await import('../../src/render/boons'), F: await import('../../src/render/venomFx'), L: await import('../../src/logic/boonKnife'), O: await import('../../src/logic/boons'), H: await import('../../src/logic/hunt'), N: await import('../../src/logic/knives'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), C: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('Path2D', class { r: number[][] = []; rect(...q: number[]): void { this.r.push(q); } }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const drawn = (): typeof rects => { rects = []; fills = []; images = 0; calls = 0; M.R.drawBlooms(0); M.R.drawKnifeBoons(0); return rects; }, has = (c: string): boolean => rects.some(([q]) => q === c);
const step = (dt: number): void => { M.st.game.atime += dt; M.L.boonKnifeTick(dt); };
function fresh(branch: 'raven' | 'venom' | 'hunter', id: string): void {
  const { save, game, W } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave('assassin'), { lv: 40, branch }); game.atime += 9; W.ents = []; W.hero = Object.assign(M.C.makeHero(), { x: 400, y: 230 }) as Hero; M.L.resetBoonKnife(); M.N.resetKnives(); M.H.resetHunt(); Object.assign(game, { dojo: {}, well: null }); M.O.boons.dojo = [id];
}
const foe = (x: number): Mon => { const m = M.C.makeMon('skeleton', x, 230); Object.assign(m, { state: 'idle', inv: 0, hp: 1e6, maxHp: 1e6, face: -1 }); M.st.W.ents.push(m); return m; };
beforeEach(() => fresh('raven', ''));

describe('the 刺客\'s own', () => {
  it('six marks, no two alike, none like another boon\'s of the same run', () => {
    const at = (id: string): string => { rects = []; M.B.boonMark(id); return JSON.stringify(rects.slice(1).map(([, ...q]) => q)); }, B = M.D.DEFAULT_DATA.well.boons;
    for (const b of ['raven', 'venom', 'hunter']) { const l = Object.keys(B).filter((id) => !B[id].branch || B[id].branch === b); expect(l).toHaveLength(10); for (const id of l.filter((q) => B[q].branch)) { expect(at(id).length, id).toBeGreaterThan(40); for (const o of l) if (o !== id) expect(at(o), `${id} ${o}`).not.toBe(at(id)); } }
  });
  it('错身: nothing till it stabs; the shadow and its blade; gone', () => { fresh('raven', 'slipPast'); const h = M.st.W.hero!; h.mkey = 'roll'; M.L.boonPast(h, foe(450)); expect(drawn()).toHaveLength(0); step(0.13); drawn(); expect(images).toBeGreaterThan(0); expect(has('#fff6d8') && has('#d8ab4a')).toBe(true); step(0.5); expect(drawn()).toHaveLength(0); expect(images).toBe(0); });
  it('借影: the flower where he was, on the floor under everybody; gone', () => { fresh('raven', 'leftShade'); M.L.boonLeft(420, 230, 1); step(0.1); drawn(); expect(fills).toEqual(expect.arrayContaining(['#141a34', '#3a4680'])); step(0.5); drawn(); expect(fills).toHaveLength(0); const s = fs.readFileSync('src/render/scene.ts', 'utf8'); expect(s.indexOf('drawBlooms(cam)')).toBeLessThan(s.indexOf('drawFloorFx(cam);')); expect(s.indexOf('drawBlooms(cam)')).toBeGreaterThan(0); });
  it('回味: three rows of green, one after another, from the feet up; gone', () => { fresh('venom', 'aftertaste'); const m = foe(450); M.L.boonSip(m, 'detonate'); const green = (): number => { drawn(); return rects.filter(([c, , , , hh]) => c === '#6f9430' && hh === 3).length; }; step(0.05); expect(green()).toBe(2); step(0.13); expect(green()).toBe(4); step(0.1); expect(green()).toBe(6); step(0.5); expect(green()).toBe(0); });
  it('脏招: a petal in the colour of the third, of the fourth; all five colours for the fifth, farther out; fifty at once cost no more than a few', () => {
    fresh('venom', 'dirtyTrick'); const C = M.F.SORT_COL, far = (n: number): number => { M.L.resetBoonKnife(); const m = foe(450); M.L.boonSorts(m, n - 1, n); step(0.01); step(0.2); drawn(); const xs = rects.filter(([q]) => q === 'path').map(([, x]) => x); return Math.max(...xs) - Math.min(...xs); };
    const a = far(3); expect([fills.includes(C.burn), fills.includes(C.numb)]).toEqual([true, false]); const b = far(4); expect([fills.includes(C.burn), fills.includes(C.numb)]).toEqual([false, true]); const c = far(5); expect(Object.values(C).every((q) => fills.includes(q))).toBe(true); expect(c).toBeGreaterThan(Math.max(a, b)); step(0.5); expect(drawn()).toHaveLength(0);
    for (let i = 0; i < 50; i++) M.L.boonSorts(foe(400 + i), 2, 5); step(0.01); step(0.08); step(0.08); drawn(); expect(calls).toBeLessThan(500);
  });
  it('散箭: an arrow for each, its line red; a hundred of them no more than two dozen; gone', () => {
    fresh('hunter', 'looseArrows'); const m = foe(450); foe(560); M.H.mark(m); M.N.stickIn(m, 100, true); m.hp = 0; M.L.boonFell(m, 'atk1'); m.dead = true; step(0.1); drawn(); expect(has('#e0423a')).toBe(true); expect(calls).toBeLessThan(500); for (let i = 0; i < 10; i++) step(0.1); expect(drawn()).toHaveLength(0);
  });
});
