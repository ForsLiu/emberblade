// 断头台 (BACKLOG 94, SPEC M3.6 10.): a 血刃 skill (修炼场 only in M3.6). It leaps and brings the sword straight down in front
// (the `hop`, `lunge` and a `front` slam: logic/projectiles.ts doSlam); it is paid in HP (血祭, logic/blood.ts payHp). Its
// own rules live here: × `exec.mult` on a target under `exec.below` of its HP (part of the skill multiplier,
// damage.heroTerms), and felling an enemy with it heals `onKill.heal` of max HP and makes `onKill.reset` (夺血) ready.
import { W } from './state';
import { healHero } from './blood';
import { isSkillKey, skillSpec } from './branch';
import type { Hero, Mon } from './types';

const BLOOD = '#b3202a';

/** The `exec` multiplier of skill data `s` on a target with `hp` of `max` left (1 when it has none or the target is not low). */
export const execOf = (s: { exec?: { below: number; mult: number } } | undefined, hp: number, max: number): number =>
  (s?.exec && max > 0 && hp / max < s.exec.below ? s.exec.mult : 1);
/** The `exec` multiplier of hero move `key` on `t` (damage.heroTerms multiplies the skill multiplier by it). */
export const execMult = (t: Mon | null, key: string | null | undefined): number =>
  (t && key && isSkillKey(key) ? execOf(skillSpec(key), t.hp, t.maxHp) : 1);

/** HP an `onKill` skill gives back on a kill at the hero's max HP now (killBonus; the skill info). */
export const killHealOf = (s: { onKill?: { heal: number } } | undefined, h: Hero): number => h.maxHp * (s?.onKill?.heal ?? 0);

/** A hit from hero move `key` felled an enemy (combat.hitTarget): an `onKill` skill heals and makes its `reset` skill ready. */
export function killBonus(key: string): void {
  const h = W.hero, s = isSkillKey(key) ? skillSpec(key) : undefined, o = s?.onKill; if (!h || h.dead || !o) return;
  healHero(h, killHealOf(s, h));
  if (o.reset) (h.cds as Record<string, number>)[o.reset] = 0;
}

/** Where 断头台 lands (logic/hero.ts, with its slam): a blood-red seam cut into the floor in front (docs/ART.md 断头台). */
export function guillotineLand(h: Hero, k: string | null): void {
  const s = k && isSkillKey(k) ? skillSpec(k) : undefined; if (!s?.exec || !s.slam) return;
  W.parts.push({ t: 'crack', x: h.x + h.face * s.slam.range * 0.5, y: h.y, z: 0, face: h.face, life: 1.1, max: 1.1, col: BLOOD, seam: true });
}
