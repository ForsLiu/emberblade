// BACKLOG 301 (docs/ART.md 刺客的史诗武器, 套装和史诗的特效·刺客的, 毒沼): 蝎尾's drop lit before the fifth blow, 药罐子's jar a layer a sort; the bog under everybody, thrown up as it blows; pearls, stings, 五味's ring and
// petals: drawn while they last and not after.
import fs from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';

let rects: [string, number, number, number, number][] = [], ells = 0, fills = 0, style = '';
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'ellipse' ? () => { ells++; } : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => { rects.push([style, x, y, w, h]); } : k === 'fill' ? (p?: { r?: number[][] }) => { fills++; for (const q of p?.r ?? []) rects.push([style, q[0], q[1], q[2], q[3]]); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') style = v as string; return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/epicKnives'), R: await import('../../src/render/venomGear'), F: await import('../../src/render/venomFx'), B: await import('../../src/render/batch'), G: await import('../../src/render/gfx'), L: await import('../../src/logic/venomGear'), V: await import('../../src/logic/venom'), A: await import('../../src/logic/afflict'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), C: await import('../../src/logic/combat'), hs: await import('../../src/render/heroSprite') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('Path2D', class { r: number[][] = []; rect(...q: number[]): void { this.r.push(q); } }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const drawn = (f: () => void): typeof rects => { rects = []; ells = 0; fills = 0; f(); return rects; }, has = (r: typeof rects, c: string): boolean => r.some(([q]) => q === c);
const DOC = ['蛇医的油布长衣', '蛇医的绑带裤', '蛇医的鸟嘴面具', '蛇医的胶底靴', '蛇医的长手套'], FIVE = ['五味的盐镯', '五味的苦药坠', '五味的辣椒戒'];
function wear(names: string[]): void {
  const { save, game, W } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave('assassin'), { lv: 40, branch: 'venom' }); for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; }
  game.atime += 5; W.ents = []; W.hero = Object.assign(M.C.makeHero(), { x: 400, y: 230 }) as Hero; M.V.resetVenom();
}
const foe = (x: number): Mon => { const m = M.C.makeMon('skeleton', x, 230); Object.assign(m, { state: 'idle', inv: 0, hp: 1e6, maxHp: 1e6, face: 1 }); M.st.W.ents.push(m); return m; };
beforeEach(() => wear([]));

describe('in his hands', () => {
  it('蝎尾: the drop on its sting lights up before the fifth blow, on the near one alone', () => {
    wear(['蝎尾']); const m = foe(430), at = (far = false): typeof rects => drawn(() => M.K.epicKnife()!(far)); expect(has(at(), '#ffffff')).toBe(false); const far = at(true); for (let i = 0; i < 4; i++) M.L.tailCounts(m, 'atk1', 100 + i); expect(has(at(), '#ffffff')).toBe(true); expect(at(true)).toEqual(far); M.L.tailCounts(m, 'atk1', 104); expect(has(at(), '#ffffff')).toBe(false);
  });
  it('药罐子: a layer in the jar for each sort on the nearest one', () => {
    wear(['药罐子']); const m = foe(430), cols = (): number => { const r = drawn(() => M.K.epicKnife()!(false)); return Object.values(M.F.SORT_COL).filter((c) => r.some(([q, , , w, h]) => q === c && w === 1 && h === 5)).length; }; expect(cols()).toBe(0); M.V.coat(m, 1, 'fang'); expect(cols()).toBe(1); M.A.afflict(m, 'burn', 'acid'); M.A.afflict(m, 'numb', 'numbDart'); expect(cols()).toBe(3);
  });
  it('on him, in every state: no throw', () => { for (const n of ['蝎尾', '药罐子']) for (const [s, k] of [['idle', null], ['run', null], ['move', 'atk3'], ['move', 'roll'], ['down', null]] as const) { wear([n]); const h = M.st.W.hero!; Object.assign(h, { state: s, mkey: k, mt: 0.12, move: k ? (k === 'roll' ? M.st.W.D.moves.roll : M.st.W.D.moves.assassin.atk3) : null }); expect(() => M.hs.drawHero(h, 100, 200), `${n} ${s} ${k}`).not.toThrow(); } });
});

describe('at work', () => {
  it('the bog: on the floor, under every warning; a 引爆 throws it up; gone soon after', () => {
    wear(DOC); expect(drawn(() => M.R.drawBogs(0))).toHaveLength(0); M.L.layBog({ x: 420, y: 230 }, 1); M.L.venomGearTick(M.st.W.hero!, 0.4); const r = drawn(() => M.R.drawBogs(0)); expect(ells).toBe(3); const rim = r.filter(([c]) => c === '#b6e04a').map(([, x]) => x); expect(Math.min(...rim)).toBeLessThan(355); expect(Math.max(...rim)).toBeGreaterThan(480);
    M.L.bogsOff(); expect(drawn(() => M.R.drawBogs(0))).toHaveLength(0); M.st.game.atime += 0.12; expect(drawn(() => M.R.drawVenomGear(0)).length).toBeGreaterThan(50); expect(fills).toBeLessThan(12); M.st.game.atime += 0.5; M.L.venomGearTick(M.st.W.hero!, 0.01); expect(drawn(() => M.R.drawVenomGear(0))).toHaveLength(0);
    const s = fs.readFileSync('src/render/scene.ts', 'utf8'); expect(s.indexOf('drawBogs(cam)')).toBeLessThan(s.indexOf('drawFloorFx(cam);')); expect(s.indexOf('drawBogs(cam)')).toBeGreaterThan(0);
  });
  it('蛇医 3 件: the poison climbs a step higher', () => { const top = (n: string[]): number => { wear(n); const m = foe(430); M.V.coat(m, 5, 'fang'); return Math.min(...drawn(() => M.F.drawCoat(m, 200, 200, () => {})).map(([, , y]) => y)); }; expect(top(DOC.slice(0, 3))).toBeLessThan(top(DOC.slice(0, 2)) - 2); });
  it('pearls in their own colours on their way, a sting in the colour it hung; neither after', () => {
    wear(['药罐子']); const m = foe(430); foe(500); M.L.spills(m, ['poison', 'burn'], 1); M.L.venomGearTick(M.st.W.hero!, 0.15); const r = drawn(() => M.R.drawVenomGear(0)); expect(has(r, M.F.SORT_COL.poison) && has(r, M.F.SORT_COL.burn)).toBe(true); M.L.venomGearTick(M.st.W.hero!, 0.4); expect(drawn(() => M.R.drawVenomGear(0))).toHaveLength(0);
    wear(['蝎尾']); const q = foe(430); for (let i = 0; i < 5; i++) M.L.tailCounts(q, 'atk1', 200 + i); M.L.tailHangs(q, 'atk1'); M.st.game.atime += 0.1; expect(has(drawn(() => M.R.drawVenomGear(0)), M.F.SORT_COL.poison)).toBe(true); M.st.game.atime += 0.3; M.L.venomGearTick(M.st.W.hero!, 0.01); expect(drawn(() => M.R.drawVenomGear(0))).toHaveLength(0);
  });
  it('五味: the ring has all five colours', () => { wear(FIVE); expect(M.L.flavored()).toBe(true); const r = drawn(() => { M.R.fiveRing(200, 200, 0.3, 40); M.B.flush(M.G.g); }); for (const c of Object.values(M.F.SORT_COL)) expect(has(r, c)).toBe(true); });
});
