// BACKLOG 272, the 召唤师's pictures: at a wall 星灵 keeps its antlers in the picture; a 石魔像's fists down look nothing like one at rest; the 精灵 look up as the stag rises.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { VW } from '../../src/logic/consts';
import type { Hero } from '../../src/logic/types';
import type { Spirit } from '../../src/logic/spirits';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), stag: await import('../../src/render/stag'), sp: await import('../../src/render/spirits'), fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), ride: await import('../../src/logic/stag') });
let M: Awaited<ReturnType<typeof load>>;
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('Path2D', class { rect() {} ellipse() {} moveTo() {} lineTo() {} }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); });
beforeEach(() => { const { st, D } = M; st.W.D = D.clone(D.DEFAULT_DATA); Object.assign(st.save, st.newSave('mage'), { branch: 'summon', lv: 40 }); st.game.atime = 1; st.W.ents = []; st.W.hero = null; });
const rider = (x: number, face: number, mt: number): Hero => { const U = M.st.W.D.skills.resonate.unleash!; const h = { kind: 'hero', state: 'move', mkey: 'resonate', move: { name: U.name, dur: U.dur }, x, y: 220, z: 0, vx: 0, vy: 0, face, mt, cast: 1, dead: false } as unknown as Hero; M.st.W.hero = h; return h; };
const spirit = (kind: string, act: number | null): Spirit => { const S = M.st.W.D.skills, src = ({ golem: 'stoneGolem', wolf: 'iceWolf', salamander: 'salamander' } as Record<string, string>)[kind]; return { M: S[src].spirit!, src, n: 1, cast: 1, x: 200, y: 220, z: 0, face: 1, big: 1, left: Infinity, t: 1, next: 0, ran: 0, rest: true, target: null, act: act === null ? null : { m: {}, t: act, k: 1, gone: 0, done: false, off: 0, from: { x: 0, y: 0, z: 0 } }, prints: [], bound: true, swept: -Infinity, blows: 0, due: false, again: null, fall: null } as unknown as Spirit; };
const shape = (q: Spirit): Uint32Array => { M.gfx.frame.n++; M.sp.drawSpirit(q, 0); return M.fig.pictureOf(q)!.data.slice(); };
const differ = (a: Uint32Array, b: Uint32Array): number => a.reduce((n, v, i) => n + (!!v !== !!b[i] ? 1 : 0), 0);

describe('召唤师, 272', () => {
  it('星灵 at either wall: where the threads leave its antlers is in the picture; in the open the head is where it was', () => {
    for (const [x, face] of [[20, -1], [14, -1], [VW - 20, 1], [VW - 14, 1]] as const) { const h = rider(x, face, 2); expect(M.ride.riding(h)).not.toBeNull(); const [X] = M.stag.rootOf(0); expect(X).toBeGreaterThan(6); expect(X).toBeLessThan(VW - 6); }
    rider(240, 1, 2); expect(Math.abs(M.stag.rootOf(0)[0] - (240 + 41 - 6)), "but for its nod").toBeLessThan(1);
  });
  it('石魔像: fists down, fists up and at rest are three shapes', () => { const rest = shape(spirit('golem', null)), up = shape(spirit('golem', 0.29)), down = shape(spirit('golem', 0.31)); expect(differ(rest, down)).toBeGreaterThan(250); expect(differ(up, down)).toBeGreaterThan(400); });
  it('火蜥蜴 and 冰狼 look up as 星灵 rises, and only then', () => { for (const k of ['salamander', 'wolf']) { rider(100, 1, 0.3); const up = shape(spirit(k, null)); rider(100, 1, 3); const on = shape(spirit(k, null)); M.st.W.hero = null; const none = shape(spirit(k, null)); expect(differ(on, none), k).toBe(0); expect(differ(up, none), k).toBeGreaterThan(15); } });
});
