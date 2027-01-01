// Super armor and invincibility (docs/PILLARS.md 状态提示): the one function that hit checks, outlines and the hitbox
// overlay all ask, so what is drawn is what happens.
import { game, W } from './state';
import { inert, noData } from './consts';
import type { Actor } from './types';
import { bossOf } from './rooms';
import { chargeArmor } from './draw'; import { wardArmor } from './aegis'; import { mountArmor } from './mount';

export type Status = 'inv' | 'armor' | null;

/**
 * 'inv': hits miss (spawning, or invincibility time left: back-step window, getting up); 'armor': hits land but do not
 * stagger (a hero move with `armor`, a monster AI state listed in its data `armor`); both at once count as 'inv';
 * dead: null.
 */
export function statusOf(e: Actor): Status {
  if (e.dead || (e.kind === 'boss' && e.ghost)) return null; // 慢半拍's pale shadow (BACKLOG 165) is not there to be hit
  if (e.state === 'spawn' || e.inv > 0) return 'inv';
  if (e.kind === 'hero') return game.dojo?.hero.inv || guardInv(e) ? 'inv' : (e.state === 'move' && moveArmor(e.move?.armor, e.mt)) || (e.state === 'charge' && (chargeArmor() || wardArmor(e))) || mountArmor(e) ? 'armor' : null;
  if (inert(e.kind)) return null;
  if (e.kind === 'post') return e.post?.armor ? 'armor' : null; // a 修炼场 post: its 霸体 switch, the whole time (BACKLOG 41)
  const armor = e.kind === 'boss' ? bossOf(e).armor : W.D.monsters[e.kind].armor;
  return (armor as string[] | undefined)?.includes(e.state) ? 'armor' : null;
}

/**
 * A move's 霸体 or 无敌 window in seconds from its start: `armor` true is the whole move (0 to `dur`), a [start, end] pair is
 * itself, anything else none. The hit checks below, the hero's invincibility (logic/hero.ts) and the skill info
 * (logic/skillInfo.ts, BACKLOG 77) all read windows through this, so what the info says is what happens.
 */
export const moveSpan = (a: boolean | readonly [number, number] | null | undefined, dur: number): [number, number] | null =>
  a === true ? [0, dur] : Array.isArray(a) ? [a[0], a[1]] : null;
/** Whether `t` s into a move falls in window `a` (see moveSpan). */
export const inSpan = (a: boolean | readonly [number, number] | null | undefined, t: number): boolean => { const s = moveSpan(a, Infinity); return !!s && t >= s[0] && t <= s[1]; };
/** A move's `armor` at `t` s into it: the whole move (true), none, or a [start, end] window (BACKLOG 44, data/branches.json). */
export const moveArmor = (a: boolean | [number, number] | undefined, t: number): boolean => inSpan(a, t);

/**
 * 格挡's 完美格挡 window (BACKLOG 112): guarding and within the skill's `inv` (seconds from the press). The hero's
 * invincibility above, the white outline and logic/guard.ts all read it here.
 */
export const guardInv = (e: { state: string; st: number }): boolean => e.state === 'guard' && inSpan(W.D.skills.guard?.inv, e.st);

/** An elite monster (data `elite`, BACKLOG 32): armored only in its `armor` states, its armored wind-up can be interrupted. */
export const isElite = (e: Actor): boolean => e.kind !== 'hero' && !noData(e.kind) && e.kind !== 'boss' && !!W.D.monsters[e.kind]?.elite;
