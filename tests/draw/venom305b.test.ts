// BACKLOG 305b: a 毒牙 among many: the flower is a flower and only the nearest wear it, the splinters of a 引爆 leave those it struck in sight, three wounds a cut, the small numbers of the 潮 add up, what is his lies under what warns.
import { readFileSync } from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon, Num } from '../../src/logic/types';
import type { MoveSpec } from '../../src/logic/data';

let rects: [string, number, number, number, number][] = [], style = '';
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'canvas' ? {} : k === 'fillRect' ? (...q: [number, number, number, number]) => { rects.push([style, ...q]); } : k === 'fill' ? (p?: { r?: [number, number, number, number][] }) => { for (const q of p?.r ?? []) rects.push([style, ...q]); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') style = String(v); return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ X: await import('../../src/render/venomFx'), G: await import('../../src/render/venomGear'), VG: await import('../../src/logic/venomGear'), A: await import('../../src/render/venomArts'), K: await import('../../src/render/epicKnives'), S: await import('../../src/render/numSpread'), gfx: await import('../../src/render/gfx'), batch: await import('../../src/render/batch'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), L: await import('../../src/logic/venomArts'), V: await import('../../src/logic/venom'), F: await import('../../src/logic/afflict'), N: await import('../../src/logic/numMerge'), fx: await import('../../src/logic/fx'), nest: await import('../../src/logic/nest'), C: await import('../../src/logic/combat') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); vi.stubGlobal('Path2D', class { r: number[][] = []; rect(...q: number[]): void { this.r.push(q); } moveTo() {} ellipse() {} }); M = await load(); });
const hero = (over: Partial<Hero> = {}): Hero => ({ kind: 'hero', team: 0, state: 'idle', mkey: null, move: null, x: 300, y: 230, z: 0, vx: 0, vy: 0, vz: 0, w: 16, h: 40, face: 1, anim: 0, st: 0, mt: 0, stun: 0, cast: 7, airAtk: false, inv: 0, hitDone: new Set(), once: new Set(), hp: 100, maxHp: 100, cds: {}, ...over }) as unknown as Hero;
const foe = (x: number, y = 230): Mon => { const m = M.C.makeMon('skeleton', x, y); Object.assign(m, { state: 'idle', inv: 0, face: -1, hp: 1e6, maxHp: 1e6 }); M.st.W.ents.push(m); return m; };
const INK = '#141a2e', seen = (f: () => void): typeof rects => { rects = []; f(); M.batch.flush(M.gfx.g); return rects; };
beforeEach(() => { const { W, save, game } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave('assassin'), { lv: 40, branch: 'venom' }); game.atime += 5; W.ents = []; W.nums = []; W.hero = hero(); M.L.resetVenomArts(); M.nest.resetNest(); M.gfx.frame.n++; });

describe('a 毒牙 among many (BACKLOG 305b)', () => {
  it('the flower: a petal in its colour for each sort, its outline about the petals, no box', () => {
    const cells = (l: typeof rects, c: string): Set<string> => { const s = new Set<string>(); for (const [q, x, y, w, h] of l) if (q === c) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) s.add(`${x + i},${y + j}`); return s; };
    const one = seen(() => M.X.flower(['poison'], 0, 0)); expect(cells(one, M.X.SORT_COL.poison).size).toBeGreaterThanOrEqual(9); expect(cells(one, M.X.SORT_COL.burn).size).toBe(0); expect(cells(one, INK).size).toBeLessThan(100); // (the box was 169)
    const all = seen(() => M.X.flower([...M.V.SORTS], 0, 0)); for (const s of M.V.SORTS) expect(cells(all, M.X.SORT_COL[s]).size, s).toBeGreaterThanOrEqual(9);
  });
  it('of a dozen ill the nearest five wear it, the others a row of specks; five or fewer all do, a boss always', () => {
    const l = Array.from({ length: 12 }, (_, i) => foe(330 + i * 12)); for (const m of l) M.F.afflict(m, 'burn', 'acid'); expect(l.filter((m) => M.X.blooms(m))).toEqual(l.slice(0, 5));
    M.gfx.frame.n++; M.st.W.ents = l.slice(7); expect(l.slice(7).every((m) => M.X.blooms(m))).toBe(true); expect(M.X.blooms({ ...l[0], kind: 'boss' } as Mon)).toBe(true);
    const s = seen(() => M.X.specks(['poison', 'numb'], 0, 0)); expect(s.filter(([c]) => c !== INK)).toHaveLength(2);
  });
  it('a 引爆 on twelve throws no more than two piles of splinters (three till BACKLOG 308: it was confetti over everybody), in the 潮 too; of 药罐子\'s pearls one of each colour is large', () => {
    const count = (n: number, tide = false): number => { M.st.W.ents = []; M.st.game.atime += 5; const h = hero({ state: 'move', mkey: 'detonate', move: M.st.W.D.skills.detonate as unknown as MoveSpec }); M.st.W.hero = h; for (let i = 0; i < n; i++) for (const s of ['burn', 'blind', 'numb'] as const) M.F.afflict(M.st.W.ents[i] ?? foe(330 + i * 4), s, 'acid'); const t = M.st.W.D.skills.detonate.snap!.t; M.V.snapStep(h, h.move!, t); if (tide) (M.V.snapped() as { more: number }).more = 2; for (let i = 0; i < 40 && !M.V.snapped()?.hits.length; i++) { M.st.game.atime += 1 / 60; M.V.venomTick(h, 1 / 60); } expect(M.V.snapped()!.hits).toHaveLength(n); M.st.game.atime += 0.2; return seen(() => M.X.drawSnap(0)).filter(([c, , , w]) => c === INK && w >= 5).length; };
    const one = count(1); expect(one).toBeGreaterThan(20); expect(count(3)).toBeGreaterThan(one); expect(count(3)).toBeLessThanOrEqual(2 * one); expect(count(12)).toBeLessThanOrEqual(2 * one); expect(count(12, true)).toBeLessThanOrEqual(3.6 * count(1, true));
    const { save, W } = M.st, id = W.D.equipment.findIndex((q) => q.name === '药罐子'); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; count(12); const all = M.VG.pearlsNow().length, big = seen(() => M.G.drawVenomGear(0)).filter(([c, , , w, hh]) => c === INK && w === 8 && hh === 6).length; expect(all).toBeGreaterThan(12); expect(big).toBeLessThanOrEqual(5); expect(big).toBeGreaterThan(0);
  });
  it('a pearl or a bead is of its own colour at its middle, whichever are about it', () => {
    const l = M.V.SORTS.map((q, i) => ({ at: (v: number): [number, number] => [100 + i * 3 + v * 40, 100], u: 0.5, c: M.X.SORT_COL[q], lead: i < 3, ring: true })), top = (x: number, y: number): string => rects.filter(([, a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h).at(-1)![0]; for (const q of l) { seen(() => M.G.beads([q])); expect(top(...q.at(q.u))).toBe(q.c); }
    seen(() => M.G.beads(l)); const [x, y] = l[4].at(0.5); expect(top(x + 1, y)).toBe(l[4].c); expect(l.map((q) => q.c)).toContain(top(...l[0].at(0.5)));
  });
  it('one cut of 撕裂 through six: three whole wounds, the others only bleed', () => {
    const K = M.st.W.D.skills.rend.rend!, wounds = (n: number): number => { M.st.W.ents = []; M.L.resetVenomArts(); M.st.game.atime += 5; const h = hero({ state: 'move', mkey: 'rend', move: M.st.W.D.skills.rend as unknown as MoveSpec, mt: K.from, cast: 900 + n }); M.st.W.hero = h; for (let i = 0; i < n; i++) foe(322 + i * 3); M.L.rendStep(h, h.move!, K.from); expect(M.L.rendNow(h)!.cuts[0].on).toHaveLength(n); return seen(() => M.A.drawVenomArts(0)).filter(([c, , , , hh]) => c === '#fff6d8' && hh === 1).length; };
    const one = wounds(1); expect(one).toBeGreaterThan(3); expect(wounds(3)).toBe(3 * one); expect(wounds(6)).toBe(3 * one);
  });
  it('while the 潮 rolls the small numbers add up, one a sort on each, no "×"; out of it each is its own; they do not lie on one another', () => {
    const a = foe(330), b = foe(360), n = (): Num[] => M.st.W.nums; for (let i = 0; i < 3; i++) M.fx.addNum(a, 7, 'poison'); expect(n()).toHaveLength(3); M.st.W.nums = []; M.N.TIDE.on = true;
    for (let i = 0; i < 4; i++) { M.st.game.atime += 0.5; M.fx.addNum(a, 7, 'poison'); M.fx.addNum(a, 30, 'bleed'); M.fx.addNum(b, 7, 'poison'); } expect(n().map((q) => q.v).sort()).toEqual(['120', '28', '28']); expect(n().every((q) => M.N.timesOf(q) === 0)).toBe(true);
    M.fx.addNum(a, 1569, 'dmg'); Object.assign(n().at(-1)!, { x: n()[0].x, z: n()[0].z, t: n()[0].t }); M.S.numShifts(); M.fx.addNum(a, 7, 'poison'); const at = M.S.numShifts(), of = (q: Num): [number, number, number] => { const s = M.S.standOf(q), d = at.get(q)!; return [s.x + d.side, s.y - d.up, s.half]; }, l = n().filter((q) => q.ref === a).map(of);
    for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) expect(Math.abs(l[i][1] - l[j][1]) > 5 || Math.abs(l[i][0] - l[j][0]) >= l[i][2] + l[j][2], `${i} ${j}`).toBe(true); M.N.TIDE.on = false;
  });
  it('his fog, bogs, acid and tide lie under every warning; what is handed on flies over the splinters', () => {
    const s = readFileSync('src/render/scene.ts', 'utf8'), at = (q: string): number => { const i = s.indexOf(q); expect(i, q).toBeGreaterThan(0); return i; }; for (const q of ['drawSmoke(cam, true)', 'drawNestFloor(cam)']) expect(at(q), q).toBeLessThan(at('drawWarnings(cam)')); const floor = s.indexOf('drawFloorFx(cam);'); for (const q of ['drawBogs(cam)', 'drawAcid(cam)']) expect(at(q), q).toBeLessThan(floor); expect(at('drawSnap(cam)')).toBeLessThan(at('drawNest(cam)'));
  });
  it('the icon of 药罐子 keeps its lower right corner free for the level', () => { for (const r of M.K.KNIFE_LOOK.medicineJar.rows.slice(8)) expect(r.slice(-2)).toMatch(/^[.D]\.$|^\.\.$/); });
});
