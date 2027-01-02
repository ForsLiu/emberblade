// 圣光护盾 (BACKLOG 330, SPEC M11 9., docs/CLASS.md 圣骑士): a skin of light on him that takes blows in his place, thicker for each stage of 圣能 there was as he put it on. He is struck all the same,
// thrown and staggered as ever; only while he holds 祈祷, 审判之锤 or 复苏 down under it is he in 霸体 (`shielded`; logic/status.ts asks here, so what is drawn is what happens). Broken, or its time up,
// it bursts outward, a 重击. Numbers: `aegis` in data/skills.json.
import { game, sfx, W } from './state';
import { blast } from './blast';
import { burst, shake } from './fx';
import { branchTally } from './stats';
import { faithPower } from './damage';
import { heroStats } from './heroStats';
import { heldNow } from './held';
import { stagesFor } from './holy'; import { altarShard } from './altar';
import { bigOf, rangeK } from './pace'; import { skillSpec } from './branch';
import type { SkillSpec } from './data';
import type { Hero } from './types';

type Ward = NonNullable<SkillSpec['ward']>;
const STAR = '#fff6d8', DAWN = '#f2b48a';
/** `v` of `max` HP it still takes, `left` s; `n`: stages there were; `K` null: no skin of light, only something that takes blows (tests); `broke`: to burst in this step. */
const A = { K: null as Ward | null, v: 0, max: 0, left: 0, n: 0, big: 1, cast: 0, broke: false, at: -Infinity, hitAt: -Infinity, overAt: -Infinity };
export function resetWard(): void { Object.assign(A, { K: null, v: 0, max: 0, left: 0, n: 0, big: 1, cast: 0, broke: false, at: -Infinity, hitAt: -Infinity, overAt: -Infinity }); }

/** How much one put on with `n` stages takes: 信仰 makes it thicker. */
export const wardHp = (K: Ward, maxHp: number, n: number): number => Math.round(maxHp * (K.hp + K.holy * n) * faithPower(heroStats().fai));
/** How hard it bursts, put on with `n` stages. */
export const wardBlow = (K: Ward, n: number): number => (K.blast.mult ?? 1) + K.more * n;
/** What is on him: HP it still takes and of how many, s left, since it was put on and since it was last struck; null: none. */
export function wardNow(): { v: number; max: number; left: number; n: number; since: number; sinceHit: number } | null {
  return A.K && A.v > 0 ? { v: A.v, max: A.max, left: A.left, n: A.n, since: game.atime - A.at, sinceHit: game.atime - A.hitAt } : null;
}
/** s since the last one burst (the drawing). */
export const wardGone = (): number => game.atime - A.overAt;

/** The moment of the move it comes up at. */
export function wardStep(h: Hero, d: object, t: number): void {
  const K = (d as SkillSpec).ward; if (!K || t < K.t || h.hitDone.has(-1)) return; h.hitDone.add(-1); wardUp(h, K, bigOf(h));
}
/** It comes up, as thick as there are stages. */
function wardUp(h: Hero, K: Ward, big: number): void {
  const n = stagesFor('aegis'), v = wardHp(K, h.maxHp, n); Object.assign(A, { K, v, max: v, left: K.time, n, big, cast: h.cast, broke: false, at: game.atime, hitAt: -Infinity }); sfx('wardUp');
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; W.parts.push({ t: 'spark', x: h.x + Math.cos(a) * 20, y: h.y + Math.sin(a) * 7, z: 2, vx: -Math.cos(a) * 10, vz: 120 + 20 * (i % 3), life: 0.32, max: 0.32, size: i % 3 ? 2 : 3, col: i % 2 ? STAR : DAWN, g: 0 }); }
}
/** One by itself, no cast of the skill's, its cooldown as it was (晨祷 5 件, BACKLOG 338). */
export function wardFree(h: Hero): void { const K = skillSpec('aegis')?.ward; if (K) wardUp(h, K, rangeK('aegis')); }
/** Something takes the next `v` HP of blows in his place, and is no skin of light (tests). */
export function setWard(v: number): void { resetWard(); A.v = v; }
/** What is left of a blow for `v`. */
export function wardOff(v: number): number {
  const q = Math.min(v, A.v); if (q <= 0) return v; A.v -= q; if (!A.K) return v - q;
  A.hitAt = game.atime; branchTally.warded += q; sfx('wardHit'); if (A.v <= 0) A.broke = true; return v - q;
}
/** 霸体 while he holds one of these down under it. */
export const wardArmor = (h: { kind: string; state: string }): boolean => h === W.hero && h.state === 'charge' && !!A.K && A.v > 0 && A.K.shielded.includes(heldNow()?.k ?? '');

/** Each step: its time; broken or over, it bursts where he is. */
export function wardTick(h: Hero, dt: number): void {
  const K = A.K; if (!K) return; if (h.dead) { resetWard(); return; }
  A.left -= dt; if (!A.broke && A.left > 1e-9) return;
  const { n, big, cast } = A; A.K = null; A.v = 0; A.broke = false; A.overAt = game.atime; altarShard(h); /* 行走圣坛 (BACKLOG 335) */ sfx('wardBreak'); shake(3);
  blast(h, { ...K.blast, mult: wardBlow(K, n) }, { big, src: 'aegis', cast, own: false /* (it goes off by itself: it chooses nothing at the end of it all) */ });
  W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 14, vr: (K.blast.r * big) / 0.2, life: 0.26, max: 0.26, col: DAWN }); burst(h.x, h.y, h.z + 24, 16, STAR, 200, 0.4, 3); burst(h.x, h.y, h.z + 24, 10, DAWN, 150, 0.45, 3);
}
