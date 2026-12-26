// BACKLOG 238: the 剑士's new poses are his own; the 枪手, who shares the pose table's old half, stays as he was pixel for
// pixel. The snapshot was taken before the change; `vitest -u` it only when a change to the 枪手's looks was asked for.
import { createHash } from 'node:crypto';
import { beforeAll, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
let D: typeof import('../../src/logic/data');
let hs: typeof import('../../src/render/heroSprite'), fig: typeof import('../../src/render/figure'), gfx: typeof import('../../src/render/gfx'), st: typeof import('../../src/logic/state');
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() });
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  hs = await import('../../src/render/heroSprite'); fig = await import('../../src/render/figure'); gfx = await import('../../src/render/gfx'); st = await import('../../src/logic/state'); D = await import('../../src/logic/data'); st.W.D = D.clone(D.DEFAULT_DATA);
});
const STATES: [string, Partial<Hero>][] = [
  ...[0, 0.6, 1.2, 1.8].map((t): [string, Partial<Hero>] => [`idle ${t}`, { state: 'idle', st: t }]),
  ...[0, 0.1, 0.2, 0.3, 0.4, 0.5].flatMap((a): [string, Partial<Hero>][] => [[`walk ${a}`, { state: 'walk', vx: 92, anim: a }], [`run ${a}`, { state: 'run', vx: 172, anim: a }]]),
  ...[300, 100, -100, -300].flatMap((v): [string, Partial<Hero>][] => [[`jump ${v}`, { state: 'jump', vz: v, z: 20 }], [`air ${v}`, { state: 'air', vz: v, z: 20 }]]),
  ...['hurt', 'down', 'dead', 'getup', 'guard'].flatMap((s) => [0.02, 0.15, 0.25].map((t): [string, Partial<Hero>] => [`${s} ${t}`, { state: s as Hero['state'], st: t, stun: 0.2 }])),
];
it('the 枪手 of every branch is drawn as before, pixel for pixel', () => {
  const G = st.game, out: Record<string, string> = {}; st.save.cls = 'gunner';
  for (const b of [null, 'cannon', 'clock', 'pistol'] as const) {
    st.save.branch = b;
    const M = { ...st.W.D.moves, ...(st.W.D.moves as unknown as { gunner: object }).gunner } as unknown as Record<string, Hero['move']>;
    const all: [string, Partial<Hero>][] = [...STATES, ...Object.entries(M).filter(([, m]) => m && (m as { dur?: number }).dur).flatMap(([k, move]) => [0.02, 0.07, 0.12, 0.2, 0.28].map((mt): [string, Partial<Hero>] => [`${k} ${mt}`, { state: 'move', mkey: k, move, mt }]))];
    for (const [name, over] of all) {
      G.atime = 1 + (over.st ?? 0); gfx.frame.n++;
      const h = { kind: 'hero', state: 'idle', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt: 0, move: null, mkey: null, inv: 0, hp: 100, maxHp: 100, ...over } as unknown as Hero;
      hs.drawHero(h, 0, 0); out[`${b} ${name}`] = createHash('sha1').update(new Uint8Array(fig.pictureOf(h)!.data.buffer)).digest('hex').slice(0, 12);
    }
  }
  expect(Object.keys(out).length).toBeGreaterThan(250); expect(out).toMatchSnapshot();
});
