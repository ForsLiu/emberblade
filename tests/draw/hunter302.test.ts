// BACKLOG 302 (docs/ART.md 刺客的史诗武器, 套装和史诗的特效·刺客的): 追星's and 罗网's bows, their own wood, three points of light only while the string is drawn; the small traps, one more ring of teeth, a kicked trap,
// the bell, the arrows with their tails, the net and whom it holds: drawn while they last and not after.
import fs from 'node:fs';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';

let rects: [string, number, number, number, number][] = [], style = '';
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => { rects.push([style, x, y, w, h]); } : k === 'fill' ? (p?: { r?: number[][] }) => { for (const q of p?.r ?? []) rects.push([style, q[0], q[1], q[2], q[3]]); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') style = v as string; return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/epicKnives'), O: await import('../../src/render/hunterOutfit'), R: await import('../../src/render/hunterGear'), T: await import('../../src/render/traps'), L: await import('../../src/logic/hunterGear'), Q: await import('../../src/logic/traps'), A: await import('../../src/logic/afflict'), N: await import('../../src/logic/knives'), B: await import('../../src/render/batch'), G: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), C: await import('../../src/logic/combat'), hs: await import('../../src/render/heroSprite') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('Path2D', class { r: number[][] = []; rect(...q: number[]): void { this.r.push(q); } moveTo(): void {} ellipse(): void {} }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const drawn = (f: () => void): typeof rects => { rects = []; f(); return rects; }, has = (r: typeof rects, c: string): boolean => r.some(([q]) => q === c);
const WOODS = ['灰林猎人的皮斗篷', '灰林猎人的鹿皮裤', '灰林猎人的毡帽', '灰林猎人的软皮靴', '灰林猎人的护指'], BAIT = ['诱饵的铃铛镯', '诱饵的肉干坠', '诱饵的骨哨戒'];
function wear(names: string[]): Hero {
  const { save, game, W } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave('assassin'), { lv: 40, branch: 'hunter' }); for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; }
  game.atime += 5; W.ents = []; M.N.knivesLeave(); return (W.hero = Object.assign(M.C.makeHero(), { x: 400, y: 230 }) as Hero);
}
const foe = (x: number, kind: 'skeleton' | 'golem' = 'skeleton'): Mon => { const m = M.C.makeMon(kind, x, 230); Object.assign(m, { state: 'idle', inv: 0, hp: 1e6, maxHp: 1e6, face: 1 }); M.st.W.ents.push(m); return m; };
beforeEach(() => { wear([]); });

describe('the bows', () => {
  it('each its own wood, the plain one\'s none of it; three points of light on 追星\'s string while it is drawn', () => {
    const at = (n: string, pull: number): typeof rects => { wear([n]); return drawn(() => M.O.longBow(pull, false, M.K.epicEnds(), M.K.epicBow())); }; expect(M.K.epicBow()).toBeUndefined(); const glow = (r: typeof rects): number => r.filter(([c, , , w, h]) => c === '#ffd36b' && w === 3 && h === 3).length; expect(glow(at('追星', 12)) - glow(at('追星', 0))).toBe(3); expect(has(at('罗网', 0), '#cfd3d6')).toBe(true); expect(has(at('罗网', 0), '#8a90a0')).toBe(true); const plain = drawn(() => M.O.longBow(0)); expect(at('追星', 0)).not.toEqual(plain); expect(at('罗网', 0)).not.toEqual(plain);
  });
  it('on him, in every state: no throw', () => { for (const n of ['追星', '罗网']) for (const [s, k] of [['idle', null], ['run', null], ['charge', null], ['move', 'bow'], ['move', 'roll'], ['down', null]] as const) { const h = wear([n]), A = M.st.W.D.moves; Object.assign(h, { state: s, mkey: k === 'bow' ? 'atk1' : k, mt: 0.12, move: k ? (k === 'roll' ? A.roll : A.assassin.bow1) : null }); expect(() => M.hs.drawHero(h, 100, 200), `${n} ${s} ${k}`).not.toThrow(); } });
});

describe('at work', () => {
  it('灰林猎人: a small trap where it lies, under every warning, gone with its time; one more ring of teeth from 3 件 on', () => {
    wear(WOODS); expect(drawn(() => M.R.drawSmall(0))).toHaveLength(0); M.L.leaveSmall(300, 230, 1); M.L.hunterGearTick(M.st.W.hero!, 0.3); const r = drawn(() => M.R.drawSmall(0)); expect(Math.max(...r.map(([, x, , w]) => x + w)) - Math.min(...r.map(([, x]) => x))).toBe(10); for (let i = 0; i < 40; i++) M.L.hunterGearTick(M.st.W.hero!, 0.1); expect(drawn(() => M.R.drawSmall(0))).toHaveLength(0);
    const jaw = (l: string[]): number => { wear(l); return drawn(() => { M.T.jaws(100, 100, 1); M.B.flush(M.G.g); }).length; }; expect(jaw(WOODS.slice(0, 3))).toBeGreaterThan(jaw(WOODS.slice(0, 2)) + 10); const s = fs.readFileSync('src/render/scene.ts', 'utf8'); expect(s.indexOf('drawSmall(cam)')).toBeLessThan(s.indexOf('drawWarnings(cam)'));
  });
  it.each(['skeleton', 'golem'] as const)('灰林猎人 5 件: a small one shut on a %s (the golem an elite) is drawn at its foot, not where it lay, till it lets go, then nowhere (BACKLOG 309)', (kind) => {
    wear(WOODS); const m = foe(430, kind), at = (): number[] => drawn(() => M.R.drawHunterGear(0)).filter(([, x, y]) => Math.abs(y - m.y) < 10 && x > 380).map(([, x, , w]) => Math.abs(x + w / 2 - m.x)); M.L.leaveSmall(m.x - 20, m.y, 1); M.L.hunterGearTick(M.st.W.hero!, 0.25); expect(M.L.smallNow()[0].bit!.m).toBe(m);
    let n = 0; while (M.A.has(m, 'bind') && n++ < 120) { expect(drawn(() => M.R.drawSmall(0))).toHaveLength(0); const r = at(); expect(r.length).toBeGreaterThan(3); expect(Math.max(...r)).toBeLessThan(9); M.A.tickAilments(m, 1 / 60); M.L.hunterGearTick(M.st.W.hero!, 1 / 60); }
    expect(n).toBeGreaterThan(8); expect(n).toBeLessThan(60); expect(drawn(() => M.R.drawSmall(0))).toHaveLength(0); expect(at()).toHaveLength(0); expect(M.L.smallNow()).toHaveLength(0);
  });
  it('诱饵: the bell as he walks, not as he stands; a trap on its way, a pot too', () => {
    const h = wear(BAIT); expect(drawn(() => M.R.drawHunterGear(0))).toHaveLength(0); h.state = 'walk'; expect(has(drawn(() => M.R.drawHunterGear(0)), '#ffd36b')).toBe(true); h.state = 'idle';
    for (const k of ['beartrap', 'blastTrap'] as const) { M.Q.resetTraps(); M.Q.lendTrap(h, 420, 230); const q = M.Q.trapsNow()[0]; q.S = M.st.W.D.skills[k].trap!; q.slide = { x0: 420, x1: 550, t: 0.1, fly: 0.34 }; expect(drawn(() => M.R.drawHunterGear(0)).length).toBeGreaterThan(8); expect(() => M.T.drawTraps(0)).not.toThrow(); }
  });
  it('追星: arrows with a tail of gold on their way, none after', () => {
    const h = wear(['追星']), H = M.st.W.D.skills.fullDraw.release!.beam!; Object.assign(h, { state: 'move', mkey: 'fullDraw', face: 1 }); M.L.starsStep(h, { stars: { E: M.L.starsOf('fullDraw')!, H: { ...H, mult: 3 } } } as never, 0.1); expect(M.L.starsNow()).toHaveLength(3); for (let i = 0; i < 12; i++) M.L.hunterGearTick(h, 1 / 60); expect(has(drawn(() => M.R.drawHunterGear(0)), '#ffd36b')).toBe(true); for (let i = 0; i < 90; i++) M.L.hunterGearTick(h, 1 / 60); expect(drawn(() => M.R.drawHunterGear(0))).toHaveLength(0);
  });
  it('罗网: over them, then a sack about each it holds, till they are let go', () => {
    const h = wear(['罗网']), m = foe(430), o = foe(470); M.L.castNet(m, 1, 'beartrap', 1); M.st.game.atime += 0.08; const up = drawn(() => M.R.drawHunterGear(0)); expect(up.length).toBeGreaterThan(100); M.st.game.atime += 0.6; expect(M.A.has(o, 'bind')).toBe(true); const sack = drawn(() => M.R.drawHunterGear(0)); expect(has(sack, '#a6abb0')).toBe(true); expect(Math.min(...sack.map(([, x]) => x))).toBeGreaterThan(440); o.fx = {}; M.L.hunterGearTick(h, 0.01); expect(drawn(() => M.R.drawHunterGear(0))).toHaveLength(0);
  });
});
