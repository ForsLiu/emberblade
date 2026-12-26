// 总动员 (BACKLOG 219, SPEC M8 三个觉醒的数, docs/CLASS.md 发条师的觉醒技): 发条师's 觉醒技 on the shared frame (logic/awake.ts). While it is on:
// - no spring runs down (logic/machines.ts machineTick), the 机械 skills come back sooner (BACKLOG 228), and what is set down is more: two 发条兵, three 旋翼蜂, a 炮台 that lands with a blow;
// - every skill the hero uses sends one little 发条兵 out of the pack, and every arc between a machine and the two nearest to it
//   lights up once: whoever stands on the line is struck. Without a skill the arcs are only to be seen, they strike nobody;
// - 铁卫 pulls in from both sides, 齐射 sends each at whoever is nearest to it, 超载's are whole again at once, a 完美格挡 is a 齐射 at whoever struck.
// A 发条兵, big or little, holds no arc: it runs off to go up, it stands nowhere. What all this deals is the 觉醒技's, and a machine's:
// 发条军团 counts for it, and none of it brings another little one or another arc. Pressed again: 总装巨像 (logic/colossus.ts).
// Numbers: data/skills.json `awaken.muster`.
import { game, W, sfx } from './state';
import { dust, shake } from './fx';
import { fxRandom } from './rng';
import { hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { blast } from './blast';
import { awakeNow, recordReact } from './awake';
import { skillSpec } from './branch';
import { rangeK } from './pace';
import { foe, fireFx, machinesUp, sendSmall, striking, volleyAt, type Machine } from './machines';
import type { MachineSpec, SkillKey, SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type Muster = NonNullable<NonNullable<SkillSpec['awaken']>['muster']>;
/** When the arcs last lit up, game time; the skill whose arcs and little one have gone (its cast). */
const S = { lit: -Infinity, state: null as object | null };
export function resetMuster(): void { S.lit = -Infinity; S.state = null; }

/** The state's data while it is on, else null. */
export const musterNow = (): Muster | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.muster ?? null : null; };
const key = (): SkillKey => awakeNow()!.key;

/** What a 机械 skill `k` has its cooldown multiplied by in the state (BACKLOG 228; 1: any other, or no state). */
export const musterCd = (k: string): number => { const U = musterNow(); return U && skillSpec(k)?.cat === 'machine' ? U.cd : 1; };

/** How many of machine `M` one use sets down. */
export const howMany = (M: MachineSpec): number => { const U = musterNow(); return M.kind === 'bee' ? U?.bees ?? M.n : M.kind === 'windup' ? U?.windups ?? 1 : 1; };
/** A machine has just been set down: a 炮台 comes down with a blow. */
export function musterLands(q: Machine): void {
  const U = musterNow(); if (!U || q.M.kind !== 'turret') return; const big = rangeK(key());
  shake(3); sfx('boom'); fireFx(q.x, q.y, U.land.r * big); striking(() => blast(q, U.land, { big, src: key(), cast: q.cast, own: false }));
}

/** The machines two and two that an arc joins now: each whole one to the `links` nearest to it, no farther off than `near` px. (All to all, the arcs would grow with the square of them: a swarm of 旋翼蜂 alone would be ninety.) */
export function arcs(): [Machine, Machine][] {
  const U = musterNow(); if (!U) return []; const l = machinesUp().filter((q) => q.M.kind !== 'windup'), near = U.near * rangeK(key()), out: [Machine, Machine][] = [], far = (a: Machine, b: Machine): number => Math.hypot(a.x - b.x, a.y - b.y);
  for (const a of l) for (const b of l.filter((q) => q !== a && far(a, q) <= near).sort((p, q) => far(a, p) - far(a, q)).slice(0, U.links)) if (!out.some(([p, q]) => p === b && q === a)) out.push([a, b]);
  return out;
}
/** How far enemy `m`'s body is from the line on the floor between `a` and `b`, px. */
function off(a: Machine, b: Machine, m: Mon): number {
  const dx = b.x - a.x, dy = b.y - a.y, d = dx * dx + dy * dy, u = d ? Math.max(0, Math.min(1, ((m.x - a.x) * dx + (m.y - a.y) * dy) / d)) : 0;
  return Math.hypot(Math.max(0, Math.abs(a.x + dx * u - m.x) - m.w / 2), a.y + dy * u - m.y);
}
/** Every arc lights up once: each strikes everybody on it once. */
function light(h: Hero, U: Muster): void {
  const l = arcs(); if (!l.length) return; const k = key(), big = rangeK(k), A = U.arc; S.lit = game.atime; sfx('arc');
  for (const [a, b] of l) for (const m of [...W.ents]) if (foe(m) && m.z < A.top * big && off(a, b, m) <= A.half * big) striking(() => mergedFrom('arc', () => hitTarget(h, m, A.hit, m.x - (m.x < h.x ? -1 : 1), k, h.cast)));
}
/** s since the arcs lit up, over how long they show it: 0 just now, 1 and more dark (the picture). */
export const arcAge = (): number => { const U = musterNow(); return U ? (game.atime - S.lit) / U.arc.show : Infinity; };

/** The hero used skill `k` (logic/hero.ts), any but a 觉醒技: the arcs light up, a little one hops out. */
export function musterReact(h: Hero, k: SkillKey): void {
  const U = musterNow(); if (!U || skillSpec(k)?.awaken) return;
  recordReact(k); light(h, U); sendSmall(h, U.small, key());
}
/** A 完美格挡 stopped a hit from `by` (combat.hitTarget): every machine goes for it, as in 齐射. Nobody known (a bullet's), or no machine: nothing. */
export function musterGuard(by: Attacker): void {
  const h = W.hero, m = by as Mon; if (!musterNow() || !h || !W.ents.includes(m) || !foe(m) || !machinesUp().length) return;
  sfx('rally'); volleyAt(h, m); recordReact('guard');
}

/** Each step (logic/hero.ts): as it opens the pack bursts and the parts pour out (looks only). */
export function musterTick(h: Hero): void {
  const a = awakeNow(); if (!musterNow()) { S.state = null; return; }
  if (S.state !== a) { S.state = a; sfx('muster'); dust(h.x, h.y, 10); }
  if (a!.time - a!.left > 0.5 || h.dead) return;
  for (let i = 0; i < 2; i++) { const u = fxRandom(), v = fxRandom(); W.parts.push({ t: 'spark', x: h.x - h.face * 9, y: h.y + 0.5, z: h.z + 32, vx: (u - 0.5) * 150, vz: 170 + v * 130, life: 0.9, max: 0.9, size: u < 0.4 ? 4 : 2 + Math.round(v * 2), col: PARTS[Math.floor(u * v * 97) % 4], g: 460 }); }
}
const PARTS = ['#b08d57', '#e0c088', '#565668', '#ffd36b'];
