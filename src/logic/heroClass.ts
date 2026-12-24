// What of the data belongs to the hero's class (BACKLOG 201, SPEC M8 2.): the one thin layer everything that used to
// assume the 剑士 asks. Each class's own rules live in their own files (rune.ts, saint.ts, …), not here.
import { save, W } from './state';
import { classOf, type ClassInfo } from './classes';
import type { BranchId, GameData } from './data';

/** The hero's class (data/classes.json). */
export const myClass = (): ClassInfo => classOf(save.cls);
/** The branches a hero of this class can take, in the order the panels show them. */
export const myBranches = (): readonly BranchId[] => myClass().branches;

/** Something with a `cls` belongs to class `cls`; without one (格挡, armor) to every class. */
export const ofClass = (x: { cls?: string } | undefined, cls: string = save.cls): boolean => !x || x.cls === undefined || x.cls === cls;
/** Skill `k` is one of the hero's class's (whatever the branch), or everyone's. */
export const classSkill = (k: string): boolean => ofClass(W.D.skills[k]);

type Moves = GameData['moves'];
/**
 * The hero's moves that are not skills. The keys are the same for every class (atk1–atk3, dash, air, back, roll), so
 * the counts, the 残光 and the endings know them; a class with its own writes them under its id in data/moves.json, the
 * rest (后跳, 前滚翻) are everyone's.
 */
export function heroMoves(): Moves {
  const own = (W.D.moves as unknown as Record<string, Partial<Moves> | undefined>)[save.cls];
  return own ? { ...W.D.moves, ...own } : W.D.moves;
}
