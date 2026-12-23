// BACKLOG 179 (docs/ART.md M6 统一重画): the seventeen small monsters redrawn, looked at pixel by pixel: the ink line all
// round (wine for living people, night blue for the rest), few colours, the weapon out to the hit box, at least 4 pictures
// to every action, feet on the floor, no light or smoke over a status outline.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ARMOR_RED, ARMOR_YELLOW, INV_WHITE, type MobKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';
import { pixel, type Pix } from '../../src/render/pix';

/** Pictures put on the world. */
let shown = 0;
/** Rectangles and ellipses (their boxes) drawn on the world itself (outside a figure): light, smoke, steam. */
let laid: { c: string; x: number; y: number; w: number; h: number }[] = [];
const ctx = (): unknown => { const st: Record<string, unknown> = { globalAlpha: 1, fillStyle: '' }; return new Proxy(st, { get: (t, k: string) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'fillRect' ? (x: number, y: number, w: number, h: number) => laid.push({ c: String(t.fillStyle), x, y, w, h }) : k === 'ellipse' ? (x: number, y: number, rx: number, ry: number) => laid.push({ c: String(t.fillStyle), x: Math.round(x - rx), y: Math.round(y - ry), w: Math.round(rx * 2), h: Math.round(ry * 2) }) : k === 'drawImage' ? () => { shown++; } : k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k: string, v) => { t[k] = v; return true; } }); };
const el = (): unknown => { const c = ctx(); return { getContext: () => c, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} }; };
type Mods = { fig: typeof import('../../src/render/figure'); gfx: typeof import('../../src/render/gfx'); st: typeof import('../../src/logic/state'); cb: typeof import('../../src/logic/combat'); spr: typeof import('../../src/render/monsterSprites'); status: typeof import('../../src/logic/status') };
let M: Mods;
beforeAll(async () => {
  vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false }));
  M = { fig: await import('../../src/render/figure'), gfx: await import('../../src/render/gfx'), st: await import('../../src/logic/state'), cb: await import('../../src/logic/combat'), spr: await import('../../src/render/monsterSprites'), status: await import('../../src/logic/status') };
});
const KINDS: MobKind[] = ['slime', 'skeleton', 'imp', 'bandit', 'gunner', 'wolf', 'clock', 'golem', 'bat', 'gargoyle', 'guard', 'construct', 'echo', 'inquisitor', 'wraith', 'beetle', 'inkshade'];
const LIVING: MobKind[] = ['bandit', 'gunner', 'guard', 'inquisitor'];

const mon = (k: MobKind, over: Partial<Mon> = {}): Mon => Object.assign(M.cb.makeMon(k, 0, 0), { face: 1, state: 'idle', st: 0, anim: 0.2, inv: 0 }, over);
function paint(k: MobKind, over: Partial<Mon> = {}): Pix { const e = mon(k, over); M.st.game.atime = 1; M.gfx.frame.n++; laid = []; shown = 0; M.spr.DRAW_MON[k](e, 0, 0); return M.fig.pictureOf(e)!; }
/** The states an attack goes through: [state, from, to, extra]. */
function attack(k: MobKind, mv: string): [string, number, number, Partial<Mon>][] {
  const D = M.st.W.D.monsters[k], A = (D.attacks as Record<string, { wind: number; recover: number; active?: number; again?: number; hitAt?: number }>)[mv], one = { throw: 'throw', smash: 'smash', shot: 'aim', orb: 'aim', chain: 'aim' }[mv];
  if (one) return [[one, 0, A.wind, {}], [one, A.wind, A.wind + A.recover, { hitDone: true }]];
  const act = D.elite ? 'act' : ['pounce', 'horn', 'ram', 'leap'].includes(mv) || k === 'slime' ? 'lunge' : mv, len = act === 'lunge' ? 0.3 : (A.hitAt ?? 0) + (A.active ?? 0.1) + (k === 'echo' ? 0 : A.again ?? 0);
  return [['wind', 0, A.wind, {}], [act, 0, len, {}], ...(k === 'slime' ? [] : [['recover', 0, A.recover, {}] as [string, number, number, Partial<Mon>]])];
}
/** Every state each of them is ever drawn in. */
function poses(k: MobKind): [string, Partial<Mon>][] {
  const D = M.st.W.D.monsters[k], out: [string, Partial<Mon>][] = [['idle', {}], ['idle late', { anim: 0.9 }], ['walk', { state: k === 'slime' ? 'hop' : 'walk', anim: 0.3, vx: 40 }], ['walk late', { state: k === 'slime' ? 'hop' : 'walk', anim: 0.55, vx: 40 }], ['left', { face: -1 }], ['air', { state: 'air', st: 0.2, z: 20 }]];
  for (const s of ['hurt', 'down', 'getup', ...(D.elite ? ['interrupted'] : [])]) for (const st of [0.02, 0.15, 0.29]) out.push([`${s} ${st}`, { state: s, st }]);
  for (const mv of Object.keys(D.attacks)) for (const [s, a, b, o] of attack(k, mv)) for (const u of [0.02, 0.5, 0.98]) out.push([`${mv} ${s} ${u}`, { state: s, mv, st: a + (b - a) * u, ...o }]);
  for (const st of [0.05, 0.5]) out.push([`dead ${st}`, { state: 'dead', dead: true, st, hp: 0, ...(D.living ? { end: 'yield' } : {}) }]); if (k === 'beetle') out.push(['cracked', { cracked: true, daze: 1 }]);
  return out;
}
/** How far the painted part goes from the feet. */
function reach(p: Pix): { ahead: number; up: number; under: number; left: number } {
  const [x, y, w, h] = p.box(); return { ahead: x + w - p.ox, up: p.oy - y, under: y + h - p.oy, left: p.ox - x };
}

describe('the seventeen small monsters redrawn (BACKLOG 179)', () => {
  it('are all there', () => { expect([...KINDS].sort()).toEqual(Object.keys(M.st.W.D.monsters).sort()); expect(KINDS.filter((k) => M.st.W.D.monsters[k].living)).toEqual(LIVING); });

  it('have an ink line all round, wine for the living and night blue for the rest, and 6 to 24 colours, none a status outline’s, in every state', () => {
    for (const k of KINDS) for (const [name, s] of poses(k)) {
      const p = paint(k, s), at = `${k} ${name}`, cols = new Set(p.data), ink = pixel(LIVING.includes(k) ? M.fig.WARM_LINE : M.fig.INK_LINE); cols.delete(0);
      expect(cols.size, at).toBeGreaterThanOrEqual(6); expect(cols.size, at).toBeLessThanOrEqual(24); for (const c of [ARMOR_RED, ARMOR_YELLOW, INV_WHITE, '#000000']) expect(cols.has(pixel(c)), `${at} ${c}`).toBe(false);
      const [x, y, w, h] = p.box(); expect(x, at).toBeGreaterThan(0); expect(y, at).toBeGreaterThan(0); expect(x + w, at).toBeLessThan(p.w); expect(y + h, at).toBeLessThan(p.h);
      let bare = 0; p.data.forEach((v, i) => { if (v && v !== ink && [1, -1, p.w, -p.w].some((d) => !p.data[i + d])) bare++; }); expect(bare, at).toBe(0);
    }
  });

  it('keep their feet on the floor (their backs too, lying down), and about the height on their cards', () => {
    for (const k of KINDS) for (const [name, s] of poses(k)) if (!s.z && (k !== 'bat' || /down|dead 0.5/.test(name))) expect(reach(paint(k, s)).under, `${k} ${name}`).toBeLessThanOrEqual(5);
    for (const k of KINDS) { const up = reach(paint(k)).up, h = M.st.W.D.monsters[k].body[1]; expect(up, k).toBeGreaterThanOrEqual(h - 2); expect(up, k).toBeLessThanOrEqual(h + 18); } // horns, a raised spear, crystals
  });

  it('draw what they hit with out to the end of its hit box on the frame the blow lands', () => {
    for (const k of KINDS) for (const [mv, A] of Object.entries(M.st.W.D.monsters[k].attacks) as [string, { box?: number[]; hitAt?: number }][]) if (A.box) {
      const s = attack(k, mv)[1][0], ahead = reach(paint(k, { state: s, mv, st: (A.hitAt ?? 0.04) + 0.01 })).ahead; expect(ahead, `${k}.${mv}`).toBeGreaterThanOrEqual(A.box[1] - 2); expect(ahead, `${k}.${mv}`).toBeLessThanOrEqual(A.box[1] + 6);
    }
  });

  it('have at least 4 pictures to every action, breath, walk and reaction; 6 to a walk', () => {
    const count = (k: MobKind, s: string, a: number, b: number, o: Partial<Mon> = {}, anim = false): number => new Set(Array.from({ length: 24 }, (_, i) => { const t = a + (b - a) * (i + 0.5) / 24; return paint(k, { state: s, ...(anim ? { anim: t } : { st: t, anim: 1 + t }), ...o }).data.join(); })).size;
    for (const k of KINDS) {
      expect(count(k, 'idle', 0, 2, {}, true), `${k} breath`).toBeGreaterThanOrEqual(4); expect(k === 'slime' ? new Set([-140, -90, -40, 0, 40, 90, 140].map((vz) => paint(k, { state: 'hop', z: 8, vz }).data.join())).size : count(k, 'walk', 0, 1.6, { vx: 40 }, true), `${k} walk`).toBeGreaterThanOrEqual(6);
      for (const [s, len] of [['hurt', 0.35], ['down', 0.4], ['getup', 0.3], ['air', 0.5]] as const) expect(count(k, s, 0, len, s === 'air' ? { z: 10 } : {}), `${k} ${s}`).toBeGreaterThanOrEqual(4);
      for (const mv of Object.keys(M.st.W.D.monsters[k].attacks)) { let n = 0; for (const [s, a, b, o] of attack(k, mv)) n += count(k, s, a, b, { mv, ...o }); expect(n, `${k} ${mv}`).toBeGreaterThanOrEqual(6); }
    }
  });

  it('look unlike themselves standing by the end of every wind-up', () => {
    for (const k of KINDS) for (const mv of Object.keys(M.st.W.D.monsters[k].attacks)) {
      const [s, , b] = attack(k, mv)[0], p = paint(k).data.slice(), q = paint(k, { state: s, mv, st: b * 0.98 }).data; let diff = 0, all = 0; p.forEach((v, i) => { if (v || q[i]) { all++; if (!v !== !q[i]) diff++; } });
      expect(diff / all, `${k} ${mv}`).toBeGreaterThan(0.12);
    }
  });

  it('lay light only on themselves, and no smoke or steam at all, while they show a status outline; nothing on a silhouette', () => {
    for (const k of KINDS) for (const [name, s] of poses(k)) {
      for (const o of [s, { ...s, inv: 0.2 }]) {
        const e = mon(k, o), p = paint(k, o); if (!M.status.statusOf(e)) continue; const drawn = laid; let bare = 0; expect(shown, `${k} ${name}: one picture`).toBe(1);
        for (const l of drawn) for (let y = l.y; y < l.y + l.h; y++) for (let x = l.x; x < l.x + l.w; x++) if (!p.data[(y + p.oy) * p.w + x + p.ox]) bare++;
        expect(k === 'beetle' && s.daze ? 0 : bare, `${k} ${name}`).toBe(0);
      }
      M.gfx.setTint('#ffffff'); paint(k, s); M.gfx.setTint(null); expect(laid, `${k} ${name} tinted`).toEqual([]);
    }
  });

  it('show their marks: the core and the crystals in starlight gold, the eye cold cyan, the core white while a wind-up can be interrupted', () => {
    const has = (p: Pix, c: string): boolean => p.data.includes(pixel(c));
    expect(has(paint('golem'), '#e8c872')).toBe(true); expect(has(paint('beetle'), '#ffd36b')).toBe(true); expect(has(paint('beetle', { cracked: true }), '#ffd36b')).toBe(false);
    for (const k of ['slime', 'skeleton', 'wolf', 'clock', 'golem', 'bat', 'gargoyle', 'wraith', 'beetle', 'inkshade'] as const) expect(has(paint(k), '#5fd0e0'), k).toBe(true); for (const k of LIVING) expect(has(paint(k), '#5fd0e0'), k).toBe(false);
    paint('golem', { state: 'wind', mv: 'slam', st: 0.4, brkCd: 0 }); const lit = laid.some((l) => l.c === '#fff6d8'); M.st.game.atime = 1 + 1 / 12; const e = mon('golem', { state: 'wind', mv: 'slam', st: 0.4, brkCd: 0 }); M.gfx.frame.n++; laid = []; M.spr.DRAW_MON.golem(e, 0, 0); expect(lit).not.toBe(laid.some((l) => l.c === '#fff6d8'));
  });

  it('are painted once a drawn frame however often they are drawn (status outline)', () => {
    const e = mon('golem'); M.gfx.frame.n++; M.spr.DRAW_MON.golem(e, 0, 0); const clear = vi.spyOn(M.fig.pictureOf(e)!, 'clear'); for (let i = 0; i < 9; i++) M.spr.DRAW_MON.golem(e, i, 0); expect(clear).not.toHaveBeenCalled(); clear.mockRestore();
  });
});
