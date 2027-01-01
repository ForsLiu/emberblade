// BACKLOG 240 (docs/ART.md 动作卡：灵阵师, 剑圣, 四把兵器, 套装多出来的一下): every move the 剑士 has is on a card; each weapon has
// its own way of striking; blows come when the data says; the sword and its light cover what they strike; nothing in the floor.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Hero } from '../../src/logic/types';
import type { Box, MoveSpec, SkillSpec, WeaponId } from '../../src/logic/data';
import type { Line, Stroke } from '../../src/render/swordPose';

const ctx = (): unknown => new Proxy({}, { get: (_t, k) => (k === 'createImageData' ? (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true });
const el = (): unknown => ({ getContext: ctx, width: 0, height: 0, style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {} });
const load = async () => ({ C: await import('../../src/render/swordCards'), W: await import('../../src/render/swordWeapons'), R: await import('../../src/render/swordArts'), P: await import('../../src/render/swordPose'), T: await import('../../src/render/swordTrail'), A: await import('../../src/render/swordArm'), hp: await import('../../src/render/heroPose'), st: await import('../../src/logic/state'), D: await import('../../src/logic/data'), S: await import('../../src/logic/saint'), hs: await import('../../src/render/heroSprite'), gfx: await import('../../src/render/gfx'), wh: await import('../../src/logic/wheel'), bl: await import('../../src/logic/blade') });
let M: Awaited<ReturnType<typeof load>>, MK: typeof import('../../src/render/swordMarks');
beforeAll(async () => { vi.stubGlobal('document', { createElement: el, getElementById: el, querySelector: el, documentElement: el(), body: el() }); vi.stubGlobal('matchMedia', () => ({ matches: false })); M = await load(); MK = await import('../../src/render/swordMarks'); });
beforeEach(() => { M.st.W.D = M.D.clone(M.D.DEFAULT_DATA); M.st.save.cls = 'swordsman'; M.st.save.branch = 'saint'; M.S.resetSaint(); M.st.game.atime += 5; M.st.W.hero = null; });

const STEP = 1 / 60, WEAPONS: WeaponId[] = ['great', 'tachi', 'dual', 'light'], BLOWS = ['atk1', 'atk2', 'atk3', 'dash']; let cast = 0;
const skill = (k: string): SkillSpec => (M.st.W.D.skills as unknown as Record<string, SkillSpec>)[k];
/** Move `k` as the fight makes it with the weapon in hand. */
function made(k: string, w: WeaponId): MoveSpec {
  if (BLOWS.includes(k)) return M.S.weaponMove(k, (M.st.W.D.moves as unknown as Record<string, MoveSpec>)[k]); const s = skill(k);
  if (k === 'draw') { const beam = M.bl.beamOf('draw', 1, 1); return { ...s, ...s.release, cut: M.bl.cutOf('draw', s.release!.cut!, 1, w), ...(beam ? { beam, lunge: undefined } : {}) } as unknown as MoveSpec; }
  return M.wh.turnsMove(s as unknown as MoveSpec);
}
const doing = (key: string, d: MoveSpec, mt = 0): Hero => ({ kind: 'hero', state: 'move', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, face: 1, anim: 0, st: 0, mt, stun: 0, cast: ++cast, airAtk: false, move: d, mkey: key, inv: 0, hp: 100, maxHp: 100, slammed: false, cds: {} }) as unknown as Hero;
const free = (k: string): MoveSpec => ({ ...skill(k), ...skill(k).unleash, cancel: skill(k).unleash!.dur }) as unknown as MoveSpec;
const FINISH = { dur: 0.3, cancel: 0.3, hits: [{ t: 0.15, box: [-40, 44, 20, 0, 48] }], setFx: { kind: 'finish' } } as unknown as MoveSpec, STOMP = (i: number): MoveSpec => ({ dur: 0.3, cancel: 0.24, setFx: { kind: 'stomp', i } }) as unknown as MoveSpec;
/** Everything new: [what it is, its key, the move, the branch, the weapon]. */
function all(): [string, string, MoveSpec, 'rune' | 'saint', WeaponId][] {
  const out: [string, string, MoveSpec, 'rune' | 'saint', WeaponId][] = [];
  for (const k of ['possess', 'requiem', 'deathKnight', 'plagueCircle', 'commander']) out.push([k, k, skill(k) as unknown as MoveSpec, 'rune', 'great']); out.push(['全军冲锋', 'commander', free('commander'), 'rune', 'great'], ['finish', 'spin', FINISH, 'rune', 'great'], ['stomp', 'meteor', STOMP(0), 'rune', 'great'], ['stomp 2', 'meteor', STOMP(1), 'rune', 'great']);
  for (const w of WEAPONS) { M.st.save.branch = 'saint'; M.S.setWeapon(w); for (const k of [...BLOWS, 'draw', 'slash', 'rift', 'flurry', 'wheel', 'swordField']) out.push([`${w} ${k}`, k, made(k, w), 'saint', w]); out.push([`${w} 万剑齐发`, 'swordField', free('swordField'), 'saint', w]); }
  return out;
}
const as = (b: 'rune' | 'saint', w: WeaponId): void => { M.st.save.branch = b; M.S.setWeapon(w); M.st.game.atime += 5; };

describe("灵阵师, 剑圣 and the four weapons on their 动作卡 (BACKLOG 240)", () => {
  it('no move of a 剑士 is without a card', () => {
    for (const [k, s] of Object.entries(M.st.W.D.skills as unknown as Record<string, SkillSpec & { cls?: string }>)) {
      if (s.cls === 'gunner' || s.cls === 'mage' || s.cls === 'assassin' || s.cls === 'knight' || !s.dur || k === 'guard' || (s.school as string) === 'common' && k === 'guard') continue; const b = s.school === 'common' ? 'saint' : (s.school as 'rune'); if (!['saint', 'rune', 'blood'].includes(b)) continue;
      M.st.save.branch = b; expect(M.P.lineOf(doing(k, M.wh.turnsMove(s as unknown as MoveSpec))), k).toBeTruthy(); if (s.unleash) expect(M.P.lineOf(doing(k, free(k))), `${k} 解放`).toBeTruthy();
    }
  });

  it('three key poses or more each, one after the other, within the move', () => {
    for (const [name, k, d, b, w] of all()) { as(b, w); const L = M.P.lineOf(doing(k, d))!; expect(L, name).toBeTruthy(); expect(new Set(L.keys.map((q) => JSON.stringify(q.key))).size, name).toBeGreaterThanOrEqual(3); for (let i = 1; i < L.keys.length; i++) expect(L.keys[i].t, `${name} ${i}`).toBeGreaterThan(L.keys[i - 1].t); expect(L.keys.at(-1)!.t, name).toBeLessThanOrEqual(d.dur); }
  });

  it('every blow comes at the moment the data gives', () => {
    const at: Record<string, (s: SkillSpec) => number> = { possess: (s) => s.absorb!.t, requiem: (s) => s.hits![0].t, deathKnight: (s) => s.summon!.t, plagueCircle: (s) => s.circle!.t, rift: (s) => s.wave!.t, slash: (s) => s.wave!.t };
    for (const [name, k, d, b, w] of all()) {
      as(b, w); const L = M.P.lineOf(doing(k, d))!, on = L.keys.filter((q) => q.hit >= 0).map((q) => q.t);
      if (BLOWS.includes(k) || name === 'finish') expect(on, name).toEqual(d.hits!.map((h) => h.t)); else if (at[k]) expect(on, name).toEqual([at[k](skill(k))]);
      else if (k === 'draw') expect(on, name).toEqual([w === 'light' ? skill('draw').release!.lunge![0] : skill('draw').release!.cut!.t]);
      if (k === 'flurry' || k === 'wheel') { const T = L.strokes.map((s) => s.at); for (const h of d.hits!) expect(T, name).toContain(h.t); expect(T.length, name).toBe(d.hits!.length + (k === 'flurry' ? 9 : 5)) /* as many as the fight strikes: tests/draw/sword241.test.ts */; for (const s of L.strokes) { expect(s.t0, name).toBeLessThan(s.at); expect(s.t1, name).toBeGreaterThan(s.at); } }
    }
  });

  it('the cards are in docs/ART.md word for word', async () => {
    const fs = await import('node:fs'), doc = fs.readFileSync('docs/ART.md', 'utf8'); let n = 0;
    for (const [f, from, to] of [['swordWeapons', 'export const WEAPON_CARDS', '/** 换剑'], ['swordArts', 'export const ARTS', '/** One blow'], ['swordArts', 'const TURN', '/** 双刀']] as const) { const src = fs.readFileSync(`src/render/${f}.ts`, 'utf8'), part = src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from))); for (const m of part.matchAll(/'((?:[\d.]+!? )?(?:平|竖|斜落|斜挑|刺|插|握)[^']*)'/g)) { const l = m[1].replace(/^[\d.]+!? /, ''); expect(doc.includes(l), l).toBe(true); n++; } }
    expect(n).toBeGreaterThan(130);
  });

  it('no two 普攻 in a row go the same way with a weapon, and no weapon strikes as another does', () => {
    const way = (s: Stroke, L: Line): string => { const at = (t: number) => { const k = M.P.keyAt(L, t, null); return s.left ? M.C.leftOf(k) : k; }, a = at(s.at - 0.012), b = at(s.at + 0.012), h = at(s.at); return `${s.kind} ${h.k?.toFixed(1) ?? 'flat'} ${h.th.toFixed(1)} ${Math.sign(Math.round((b.u - a.u) * 100))}`; };
    const seen = new Set<string>(); for (const w of WEAPONS) { as('saint', w); const ways = ['atk1', 'atk2', 'atk3'].map((k) => { const L = M.P.lineOf(doing(k, made(k, w)))!; return L.strokes.map((s) => way(s, L)).join(', '); }); expect(ways[0], w).not.toBe(ways[1]); expect(ways[1], w).not.toBe(ways[2]); seen.add(ways.join(' | ')); } expect(seen.size).toBe(4);
    as('saint', 'tachi'); const F = M.P.lineOf(doing('flurry', made('flurry', 'tachi')))!; F.strokes.forEach((s, i) => { if (i) expect(way(s, F), `cut ${i}`).not.toBe(way(F.strokes[i - 1], F)); });
  });

  it('the sword and its light cover the box of every blow, reach its front edge and go no further', () => {
    const { W, H, OX, OY } = M.T;
    for (const [name, k, d, b, w] of all()) {
      if (!BLOWS.includes(k) && !['finish', 'requiem'].includes(name) && k !== 'flurry' && k !== 'wheel') continue; as(b, w);
      const h = doing(k, d), L = M.P.lineOf(h)!; let both = -1;
      L.strokes.forEach((s, i) => {
        if (s.at === both) return; if (L.strokes.some((q, j) => j > i && q.at === s.at)) both = s.at; // 双刀's last blow is struck with the two of them
        const box = (s.box ?? d.hits![s.hit].box) as Box, cells = new Set<number>(), key = L.keys.find((q) => q.t === s.at)!.key, own = s.left ? M.C.leftOf(key) : key, level = own.th === 0 && (own.k ?? 0) < 0.5, next = Math.min(9, ...L.strokes.filter((q) => q.at > s.at + 1e-6).map((q) => q.t0)); // up to where the next blow's light begins
        for (let f = -2; f <= 2; f++) { const t = Math.min(s.at + f * STEP, next); if (t < s.t0) continue; h.mt = t; M.st.game.atime += STEP; const c = M.T.trailNow(h)!.cells; for (let j = 0; j < W * H; j++) if (c[j]) cells.add(j); }
        h.mt = s.at; M.st.game.atime += STEP; const c = M.T.trailNow(h)!.cells; for (let j = 0; j < W * H; j++) if (c[j]) cells.add(j);
        let on = 0, n = 0, front = -99; for (const c of cells) front = Math.max(front, (c % W) - OX + 1);
        for (let x = Math.max(-OX, box[0]); x < box[1]; x++) for (let v = level ? -box[2] : box[3]; v < (level ? box[2] : box[4]); v++) { n++; if (cells.has((Math.floor(level ? v + own.cy : -v - 1) + OY) * W + Math.floor(x) + OX)) on++; }
        const says = `${name} ${i}: ${(on / n).toFixed(2)}, ${front} of ${box[1]}`; expect(front, says).toBeGreaterThanOrEqual(box[1] - 2);
        if (k !== 'wheel' && k !== 'flurry') expect(front, says).toBeLessThanOrEqual(Math.max(...d.hits!.map((q) => q.box![1])) + 8); if (s.kind !== 'stab') expect(on / n, says).toBeGreaterThanOrEqual(0.5);
      });
    }
  });

  it('puts no point into the floor, leaves no light once it is over, and draws one frame twice alike', () => {
    for (const [name, k, d, b, w] of all()) {
      as(b, w); const h = doing(k, d), len = M.A.swordLen(b === 'saint' ? w : null);
      for (let t = 0; t < d.dur; t += STEP * 2) {
        h.mt = t; M.st.game.atime += STEP * 2; const p = M.hp.heroPose(h); expect(M.C.swordAt(p.cut!, p.reach!, len, p.bob, p.off).tip[1], `${name} ${t}`).toBeLessThanOrEqual(M.C.FRONT); expect(JSON.stringify(M.hp.heroPose(h)), `${name} ${t}`).toBe(JSON.stringify(p));
        if (w === 'dual' && b === 'saint' && k !== 'wheel') expect(p.cut!.left, `${name} ${t}`).toBeDefined(); M.gfx.frame.n++; M.hs.drawHero(h, 0, 0); M.T.drawTrail(h, 0, 0, false); M.T.drawTrail(h, 0, 0, true);
      }
      h.mt = d.dur + 0.1; expect(M.T.trailNow(h)?.cells.some((c) => c > 0) ?? false, name).toBe(false);
    }
  });

  it('where a pose holds, the sword is long enough to see and not over the face', () => {
    const held: [string, 'rune' | 'saint', WeaponId, string, number][] = [['requiem', 'rune', 'great', 'requiem', 0.4], ['deathKnight', 'rune', 'great', 'deathKnight', 0.45], ['commander', 'rune', 'great', 'commander', 0.2], ['rift', 'saint', 'tachi', 'rift', 0.5], ['剑域', 'saint', 'tachi', 'swordField', 0.32],
      ...WEAPONS.flatMap((w): [string, 'saint', WeaponId, string, number][] => ['atk1', 'atk2', 'atk3', 'dash', 'slash'].map((k) => [`${w} ${k}`, 'saint', w, k, -1]))];
    for (const [name, b, w, k, t0] of held) {
      as(b, w); const d = made(k, w), h = doing(k, d), L = M.P.lineOf(h)!, t = t0 < 0 ? (L.keys.at(-1)!.t + L.cancel) / 2 : t0; h.mt = t; const p = M.hp.heroPose(h); if (p.home) continue;
      const len = M.A.swordLen(b === 'saint' ? w : null), s = M.A.heldAt({ ...p, ext: 0 }, len)!, hx = -3 + p.lean, hy = -37 + p.bob + p.crouch; expect(s.k * len, name).toBeGreaterThanOrEqual(12);
      if (!s.behind) for (let q = 3; q < len * s.k; q++) { const x = s.hand[0] + Math.cos(s.angle) * q, y = s.hand[1] + Math.sin(s.angle) * q; expect(x > hx + 1 && x < hx + 8 && y > hy + 1 && y < hy + 8, `${name}: over the face`).toBe(false); }
    }
  });

  it('太刀 is home once it has struck and out again half a second later; 光剑 runs out to the front edge and back', () => {
    as('saint', 'tachi'); const h = doing('atk3', made('atk3', 'tachi')), G = M.st.game, now = (over: Partial<Hero>): boolean => { G.atime += STEP; Object.assign(h, over); return !!M.hp.heroPose(h).home; };
    expect([now({ mt: 0.2 }), now({ mt: 0.27 }), now({ mt: 0.43 })]).toEqual([false, true, true]); expect(now({ state: 'idle', move: null, mkey: null, st: 0 })).toBe(true); for (let i = 0; i < 26; i++) now({}); expect(now({})).toBe(true); for (let i = 0; i < 6; i++) now({}); expect(now({})).toBe(false);
    as('saint', 'light'); for (const k of BLOWS) { const d = made(k, 'light'), q = doing(k, d), box = d.hits![0].box!; q.mt = d.hits![0].t; M.st.game.atime += 1; const p = M.hp.heroPose(q), s = M.A.heldAt(p, 20)!; expect(s.hand[0] + Math.cos(s.angle) * (20 + p.ext!) * s.k, k).toBeCloseTo(box[1], 0); q.mt = d.cancel; M.st.game.atime += 1; expect(M.hp.heroPose(q).ext ?? 0, k).toBeLessThan(1); }
  });

  it("剑术院 5 件's cut back goes the same way backwards", () => {
    for (const w of WEAPONS) { as('saint', w); const d = made('draw', w), a = M.P.lineOf(doing('draw', d))!, b = M.P.lineOf(doing('draw', { ...d, back: true } as MoveSpec))!; a.keys.forEach((k, i) => { expect(b.keys[i].key.u, w).toBeCloseTo(-k.key.u, 9); expect(b.keys[i].key.twist, w).toBeCloseTo(-k.key.twist, 9); }); }
  });

  it('夺血 catches and lets go when the data says', () => {
    as('rune', 'great'); const g = skill('drain').grab!; g.t = 0.2; g.inv = [g.inv[0], 1]; expect(M.P.lineOf(doing('drain', skill('drain') as unknown as MoveSpec))!.keys.filter((q) => q.hit >= 0).map((q) => q.t)).toEqual([0.2, 1]);
  });

  it('only 巨剑 drags sparks along the floor', () => {
    const sparks = (h: Hero): number => { let n = 0; const c = new Proxy({}, { get: (_t, k) => (k === 'fillRect' ? () => { n++; } : k === 'globalAlpha' ? 1 : () => ({ addColorStop() {} })), set: () => true }); for (let t = 0; t < 0.1; t += STEP) { h.mt = t; M.gfx.drawTo(c as CanvasRenderingContext2D, () => MK.drawMarks(h, false)); } return n; };
    for (const w of WEAPONS) { as('saint', w); const n = sparks(doing('atk2', made('atk2', w))); if (w === 'great') expect(n).toBeGreaterThan(0); else expect(n, w).toBe(0); expect(sparks(doing('draw', made('draw', w))), `${w} draw`).toBe(0); }
    as('rune', 'great'); expect(sparks(doing('atk2', (M.st.W.D.moves as unknown as Record<string, MoveSpec>).atk2))).toBe(0);
  });

  it('换剑: from the hand on the panel to the new one drawn without a jump', async () => {
    const S = await import('../../src/logic/swap'), h = { ...doing('atk1', made('atk1', 'great')), state: 'run', move: null, mkey: null, vx: 172, mp: 100, maxMp: 100, cds: {} } as unknown as Hero, G = M.st.game; M.st.W.hero = h; S.resetSwap();
    const hand = (): number[] => { G.atime += STEP; h.st += STEP; return M.A.heldAt(M.hp.heroPose(h), 30)!.hand; }; hand(); Object.assign(h, { state: 'idle', vx: 0, st: 0 }); S.openSwap(h); for (let i = 0; i < 20; i++) hand();
    const was = hand(); expect(S.pickWeapon('light')).toBe(true); const now = M.A.heldAt(M.hp.heroPose(h), 30)!.hand; expect(Math.hypot(now[0] - was[0], now[1] - was[1])).toBeLessThan(1); S.resetSwap(); M.st.W.hero = null;
  });

  it('裂空波, 流光连斩 and 轮斩 leave the light of the sword itself, no arc besides', async () => {
    const { spawnWaveP } = await import('../../src/logic/projectiles'), { multiFx } = await import('../../src/logic/wheel'), arcs = (h: Hero, f: () => void): number => { M.st.W.hero = h; M.st.W.parts = []; f(); return M.st.W.parts.filter((p) => p.t === 'arc').length; };
    as('saint', 'tachi'); const rift = doing('rift', made('rift', 'tachi'), 0.32), w = skill('rift').wave!; expect([arcs(rift, () => spawnWaveP(rift as never, w)), arcs(rift, () => spawnWaveP(rift as never, w, undefined, undefined, { boon: 'x' }))]).toEqual([0, 1]);
    for (const k of ['flurry', 'wheel']) { const h = doing(k, made(k, 'tachi'), 0.55); expect(arcs(h, () => { multiFx(h, 30); M.wh.wheelStep(h, 0.55); }), k).toBe(0); }
    M.st.W.hero = null; M.st.W.parts = []; M.st.W.projs = [];
  });
});
