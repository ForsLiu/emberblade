// 圣域 and the light 光之冲锋 leaves (BACKLOG 330, SPEC M11 9., docs/CLASS.md 圣骑士). A 圣域 strikes nobody by itself: each beat of 祈祷 or 复苏 and each 完美举盾 of his while he stands in it lights it up
// once, everybody in it is struck and he gets a little life back; in several at once, all of those light up, each enemy struck and he mended only once. On the light behind a 光之冲锋 he prays on his
// feet and may walk (logic/held.ts asks). Both stay behind with the room. Numbers: `ground`, `trail` in data/skills.json.
import { game, sfx, W } from './state';
import { altarSpec, beatAt } from './altar';
import { inert } from './consts';
import { healHero } from './blood';
import { burst, dust } from './fx';
import { hitTarget } from './combat';
import { branchTally } from './stats';
import { faithPower } from './damage';
import { heroStats } from './heroStats';
import { bigOf, rangeK } from './pace';
import { statusOf } from './status';
import { clamp, rnd } from './util';
import { inEllipse, type Ellipse } from './zones';
import type { SkillSpec } from './data';
import type { Hero } from './types';

type Ground = NonNullable<SkillSpec['ground']>;
type Trail = NonNullable<SkillSpec['trail']>;
const STAR = '#fff6d8', DAWN = '#f2b48a', GOLD = '#ffd36b', GLOW = 'sanctum';
/** One on the floor: `t` s old, last lit at `litAt`. */
export interface Holy extends Ellipse { K: Ground; t: number; litAt: number; cast: number; /** what a 圣光护盾 left (BACKLOG 335) */ small?: true }
/** A strip of light from `x0` to `x1`, `half` px either side of its row; `cast`: the 光之冲锋 still drawing it; `t`: s since it was whole. */
export interface Path { K: Trail; x0: number; x1: number; y: number; half: number; t: number; cast: number }
let grounds: Holy[] = [], paths: Path[] = [];
/** A new run, another room, another branch: none. */
export function resetSanctum(): void { grounds = []; paths = []; }
export const groundsNow = (): readonly Holy[] => grounds;
export const pathsNow = (): readonly Path[] => paths;

/** Share of his life he gets back each time. */
export const glowHeal = (K: Ground): number => K.heal * faithPower(heroStats().fai);
/** The moment of the move it is laid at, under his feet; the strip drawn on behind him. */
export function groundStep(h: Hero, d: object, t: number): void {
  const { ground: G, trail: P, lunge: lu } = d as SkillSpec;
  if (G && t >= G.t && !h.hitDone.has(-1)) {
    h.hitDone.add(-1); const r = G.r * bigOf(h); grounds.push({ K: G, x: h.x, y: h.y, rx: r, ry: r * G.yScale, t: 0, litAt: -Infinity, cast: h.cast }); sfx('sanctum'); dust(h.x + h.face * 14, h.y, 4);
    W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 8, vr: r / 0.3, life: 0.3, max: 0.3, col: DAWN });
  }
  if (!P || !lu || t < lu[0]) return; let q = paths.find((o) => o.cast === h.cast);
  if (!q) { q = { K: P, x0: h.x, x1: h.x, y: h.y, half: P.half * bigOf(h), t: 0, cast: h.cast }; paths.push(q); }
  q.x0 = Math.min(q.x0, h.x); q.x1 = Math.max(q.x1, h.x); q.t = 0; // (and where he slides to a stop)
}
/** 光之冲锋 going through them: the air before the shield, sparks left lying (called as often as it strikes). */
export function rushFx(h: Hero): void {
  const n = Math.round(h.mt / 0.02); if (n % 4 === 0) { sfx('lightRush'); dust(h.x - h.face * 12, h.y, 2); }
  W.parts.push({ t: 'spark', x: h.x + h.face * rnd(-6, 20), y: h.y, z: h.z + rnd(4, 44), vx: -h.face * rnd(60, 170), vz: rnd(-10, 30), life: 0.28, max: 0.28, size: n % 3 ? 2 : 3, col: n % 2 ? STAR : GOLD, g: 0 });
}

/** The moves 祈祷 follows on by itself when its key is down. */
export const prayNext = (d: object | null): boolean => { const s = d as SkillSpec | null; return !!s && !!(s.ward || s.ground || s.trail); };
/** 行走圣坛 (BACKLOG 335): the one that goes with him, where he is now. Null: the state is off. */
export function footNow(h: Hero): Holy | null { const K = altarSpec()?.foot; if (!K) return null; const r = K.r * rangeK('altar'); return { K, x: h.x, y: h.y, rx: r, ry: r * K.yScale, t: 1, litAt: beatAt(), cast: h.cast }; }
/** A small one left where a 圣光护盾 has burst in that state. */
export function shardAt(h: Hero, K: Ground): void { const r = K.r * rangeK('altar'); grounds.push({ K, x: h.x, y: h.y, rx: r, ry: r * K.yScale, t: 0, litAt: -Infinity, cast: h.cast, small: true }); }
const inside = (h: Hero): Holy[] => grounds.filter((c) => inEllipse(c, h.x, h.y));
/** s left of what he stands in, and of which skill: the one that stays longest. Null: nothing. */
export function haloNow(h: Hero | null): { k: 'sanctum' | 'lightRush'; left: number } | null {
  if (!h) return null; const l = [...inside(h).map((c) => ({ k: 'sanctum' as const, left: c.K.time - c.t })), ...paths.filter((p) => on(p, h)).map((p) => ({ k: 'lightRush' as const, left: p.K.time - p.t }))];
  return l.sort((a, b) => b.left - a.left)[0] ?? null;
}
const on = (p: Path, h: Hero): boolean => h.z <= 0 && Math.abs(h.y - p.y) <= p.half && h.x >= p.x0 - p.half && h.x <= p.x1 + p.half;
/** On such a strip 祈祷 is done walking, at so much of his walk; 0: on his knees. */
export const prayWalk = (h: Hero): number => Math.max(0, ...paths.filter((p) => on(p, h)).map((p) => p.K.walk));

/** A beat, or a 完美举盾: what he stands in lights up; in 行走圣坛 the one that goes with him, and every other there is. Of those over each other the first counts, the one laid down before the lesser one at his feet. */
export function sanctumGlow(h: Hero): void {
  const foot = footNow(h), here = inside(h), l = (foot ? [...grounds, foot] : here).sort((a, b) => b.K.hit.mult! - a.K.hit.mult!); if (!l.length) return; branchTally.glows++; sfx('glow'); const was = h.hp, heal = Math.max(...[...here, ...(foot ? [foot] : [])].map((c) => glowHeal(c.K)));
  for (const c of l) c.litAt = game.atime;
  for (const m of [...W.ents]) {
    if (m.dead || m.remove || inert(m.kind) || m.state === 'spawn' || statusOf(m) === 'inv') continue; const c = l.find((q) => inEllipse(q, clamp(q.x, m.x - m.w / 2, m.x + m.w / 2), m.y)); if (!c) continue;
    if (hitTarget(h, m, c.K.hit, c.x, GLOW, c.cast)) burst(m.x, m.y, m.z + 4, 5, STAR, 90, 0.35, 2);
  }
  healHero(h, h.maxHp * heal, false); branchTally.glowHealed += h.hp - was;
}
/** Each step: they run out. */
export function sanctumTick(dt: number): void {
  if (!grounds.length && !paths.length) return; for (const c of grounds) c.t += dt; for (const p of paths) p.t += dt;
  grounds = grounds.filter((c) => c.t < c.K.time - 1e-9); paths = paths.filter((p) => p.t < p.K.time - 1e-9);
}
