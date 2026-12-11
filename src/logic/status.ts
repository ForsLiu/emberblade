// Super armor and invincibility (docs/PILLARS.md 状态提示): the one function that hit checks, outlines and the hitbox
// overlay all ask, so what is drawn is what happens.
import { game, W } from './state';
import { inert, noData } from './consts';
import type { Actor } from './types';
import { bossOf } from './rooms';

export type Status = 'inv' | 'armor' | null;

/**
 * 'inv': hits miss (spawning, or invincibility time left: back-step window, getting up); 'armor': hits land but do not
 * stagger (a hero move with `armor`, a monster AI state listed in its data `armor`); both at once count as 'inv';
 * dead: null.
 */
export function statusOf(e: Actor): Status {
  if (e.dead) return null;
  if (e.state === 'spawn' || e.inv > 0) return 'inv';
  if (e.kind === 'hero') return game.dojo?.hero.inv ? 'inv' : e.state === 'move' && moveArmor(e.move?.armor, e.mt) ? 'armor' : null;
  if (inert(e.kind)) return null;
  if (e.kind === 'post') return e.post?.armor ? 'armor' : null; // a 修炼场 post: its 霸体 switch, the whole time (BACKLOG 41)
  const armor = e.kind === 'boss' ? bossOf(e).armor : W.D.monsters[e.kind].armor;
  return (armor as string[] | undefined)?.includes(e.state) ? 'armor' : null;
}

/** A move's `armor` at `t` s into it: the whole move (true), none, or a [start, end] window (BACKLOG 44, data/branches.json). */
export const moveArmor = (a: boolean | [number, number] | undefined, t: number): boolean => a === true || (Array.isArray(a) && t >= a[0] && t <= a[1]);

/** An elite monster (data `elite`, BACKLOG 32): armored only in its `armor` states, its armored wind-up can be interrupted. */
export const isElite = (e: Actor): boolean => e.kind !== 'hero' && !noData(e.kind) && e.kind !== 'boss' && !!W.D.monsters[e.kind]?.elite;
