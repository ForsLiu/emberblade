// BACKLOG 300 (docs/ART.md 刺客的史诗武器, 套装和史诗的特效·刺客的): 影之牙 one of steel and one of shadow, changing hands in a swing; the lamp of 无灯巷; two 影印 on the floor, one of them lit; the feather, the
// second stab, the row on the hook: drawn while they last and not after.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero, Mon } from '../../src/logic/types';

let rects: [string, number, number, number, number][] = [], style = '';
const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => { rects.push([style, x, y, w, h]); } : k === 'fill' ? (p?: { r?: number[][] }) => { for (const q of p?.r ?? []) rects.push([style, q[0], q[1], q[2], q[3]]); } : () => ({ addColorStop() {} })), set: (_t, k, v) => { if (k === 'fillStyle') style = v as string; return true; } });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ K: await import('../../src/render/epicKnives'), R: await import('../../src/render/ravenGear'), I: await import('../../src/render/imprint'), Sh: await import('../../src/render/shade'), L: await import('../../src/logic/ravenGear'), S: await import('../../src/logic/shade'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), C: await import('../../src/logic/combat'), hs: await import('../../src/render/heroSprite') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('Path2D', class { r: number[][] = []; rect(...q: number[]): void { this.r.push(q); } }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
const drawn = (f: () => void): typeof rects => { rects = []; f(); return rects; }, has = (r: typeof rects, c: string): boolean => r.some(([q]) => q === c);
function wear(names: string[]): void {
  const { save, game, W } = M.st; W.D = M.D.clone(M.D.DEFAULT_DATA); Object.assign(save, M.st.newSave('assassin'), { lv: 40, branch: 'raven' }); for (const n of names) { const id = W.D.equipment.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; }
  game.atime += 5; W.ents = []; W.hero = Object.assign(M.C.makeHero(), { x: 400, y: 230 }) as Hero; M.S.resetShade();
}
const foe = (x: number, hp = 1e6): Mon => { const m = M.C.makeMon('skeleton', x, 230); Object.assign(m, { state: 'idle', inv: 0, hp, maxHp: hp, face: 1 }); M.st.W.ents.push(m); return m; };
beforeEach(() => wear([]));

describe('in his hands', () => {
  it('影之牙: the near one steel, the other its shadow with a gold line and no steel; in a swing they change over', () => {
    wear(['影之牙']); const at = (far: boolean): typeof rects => drawn(() => M.K.epicKnife()!(far)); const near = at(false), far = at(true); expect(has(near, '#b9c0cc')).toBe(true); expect(has(far, '#b9c0cc')).toBe(false); expect(has(far, '#ffd36b')).toBe(true);
    Object.assign(M.st.W.hero!, { state: 'move', mt: 0.15 }); expect(at(false)).toEqual(far); expect(at(true)).toEqual(near); M.st.W.hero!.mt = 0.05; expect(at(false)).toEqual(near);
  });
  it('无灯巷: no light on it at all; 影杀 fells somebody: the lamp is lit a moment', () => {
    wear(['无灯巷']); const at = (): typeof rects => drawn(() => { M.K.epicKnife()!(false); M.K.epicKnife()!(true); }), out = at(); for (const c of ['#ff8a2a', '#fff6d8', '#ffffff', '#ffd36b']) expect(has(out, c), c).toBe(false); const m = foe(450); m.hp = 0; m.dead = true;
    M.L.alleyKill(M.st.W.hero!, 'shadowKill', [{ m, x: m.x, y: m.y, face: 1, back: true }]); expect(has(at(), '#ff8a2a')).toBe(true); M.st.game.atime += 1.2; expect(at()).toEqual(out);
  });
  it('on him, in every state: no throw', () => { for (const n of ['影之牙', '无灯巷']) for (const [s, k] of [['idle', null], ['run', null], ['move', 'atk3'], ['move', 'roll'], ['down', null]] as const) { wear([n]); const h = M.st.W.hero!; Object.assign(h, { state: s, mkey: k, mt: 0.12, move: k ? (k === 'roll' ? M.st.W.D.moves.roll : M.st.W.D.moves.assassin.atk3) : null }); expect(() => M.hs.drawHero(h, 100, 200), `${n} ${s} ${k}`).not.toThrow(); } });
});

describe('at work', () => {
  it('two 影印: twice the shapes, a violet ring only about the one he would jump to; one alone as ever', () => {
    const X = ['断链的半只手铐', '断链的锁头坠', '断链的铁环戒']; wear(X); M.S.leaveMark(300, 230, 1); const one = drawn(() => M.I.drawImprint(0)); expect(has(one, '#b0679f')).toBe(false); M.S.leaveMark(480, 230, 1); const two = drawn(() => M.I.drawImprint(0)); expect(two.length).toBeGreaterThan(one.length * 1.7);
    const ring = two.filter(([c]) => c === '#b0679f').map(([, x]) => x); expect(ring.length).toBeGreaterThan(10); expect(Math.max(...ring)).toBeLessThan(340); expect(M.S.imprintNow()!.x).toBe(300);
  });
  it('a feather with 鸦羽 3 件, a stab with 影之牙: from the 背刺 on, gone soon after; neither without', () => {
    wear(['鸦羽的披肩大衣', '鸦羽的窄腿裤', '鸦羽的遮面兜帽', '影之牙']); const m = foe(430), h = M.st.W.hero!, all = (): number => drawn(() => M.R.drawRavenGear(0)).length; expect(all()).toBe(0); M.L.fangNotes(m, 1); expect(all()).toBeGreaterThan(5); const plume = all(); M.st.game.atime += 0.13; M.L.fangTick(h); expect(m.hp).toBeLessThan(1e6); expect(all()).toBeGreaterThan(plume); M.st.game.atime += 1; M.L.fangTick(h); expect(all()).toBe(0);
    wear([]); M.L.fangNotes(foe(430), 1); expect(all()).toBe(0);
  });
  it('the row on the hook: a hook in each of them, streaks about each as it is spun; over with the haul', () => {
    wear(['鸦羽的披肩大衣', '鸦羽的窄腿裤', '鸦羽的遮面兜帽', '鸦羽的软底靴', '鸦羽的铁钩手套']); const h = M.st.W.hero!, l = [470, 510, 550].map((x) => foe(x)); h.cast++; Object.assign(h, { state: 'move', mkey: 'hookChain', move: { ...M.st.W.D.skills.hookChain }, face: 1 });
    for (let t = 0; t < 0.5 && !M.S.hookNow(h)?.m; t += 1 / 60) { h.mt = t; M.S.hookStep(h, h.move!, t); } const H = M.S.hookNow(h)!; expect(H.row!.on).toHaveLength(3); h.mt = H.at + 0.07; M.S.hookStep(h, h.move!, h.mt); expect(l.every((m) => m.face === 1)).toBe(true);
    expect(drawn(() => M.R.drawRavenGear(0)).length).toBeGreaterThanOrEqual(3 * 18); expect(drawn(() => M.Sh.drawShadeSkills(0)).length).toBeGreaterThan(30); h.mt = H.at + 0.14; M.S.hookStep(h, h.move!, h.mt); h.mt += 0.2; M.st.game.atime += 1; M.L.fangTick(h); expect(drawn(() => M.R.drawRavenGear(0))).toHaveLength(0);
  });
});
