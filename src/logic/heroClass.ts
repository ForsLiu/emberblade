// What of the data belongs to the hero's class (BACKLOG 201, SPEC M8 2.): the one thin layer everything that used to
// assume the 剑士 asks. Each class's own rules live in their own files (rune.ts, saint.ts, …), not here.
import { save, W } from './state';
import { atkType, classOf, type ClassInfo } from './classes';
import { formMoves } from './forms';
import type { BranchId, GameData } from './data';

/** The hero's class (data/classes.json). */
export const myClass = (): ClassInfo => classOf(save.cls);
/** The branches a hero of this class can take, in the order the panels show them. */
export const myBranches = (): readonly BranchId[] => myClass().branches;

/** Something with a `cls` belongs to class `cls`; without one (格挡, armor) to every class. */
export const ofClass = (x: { cls?: string } | undefined, cls: string = save.cls): boolean => !x || x.cls === undefined || x.cls === cls;
/** Skill `k` is one of the hero's class's (whatever the branch), or everyone's. */
export const classSkill = (k: string): boolean => ofClass(W.D.skills[k]);

/** The hero's attack as the panels and the forge name it: 物理攻击, a 魔法师's 魔法攻击 (BACKLOG 246). */
export const atkKey = (): 'patk' | 'matk' => (atkType(save.cls) === 'mag' ? 'matk' : 'patk');

/**
 * Class `cls`'s line of a small table (BACKLOG 246). A class the table does not name is a mistake to be seen at once: an
 * error, never quietly the 剑士's.
 */
export function perClass<T>(table: Readonly<Record<string, T>>, cls: string = save.cls): T {
  if (!Object.hasOwn(table, cls)) throw new Error(`职业 ${cls} 不在这张按职业的表里（${Object.keys(table).join('、')}）`);
  return table[cls];
}
/** The small ways in which the classes differ, asked from many places. */
export interface Traits {
  /** A press gone stale lets go; the 剑士's stays (logic/hero.ts heroAct). */ stale: boolean;
  /** Off the floor only a skill made for it starts (滞空射击, 闪现); the rest waits for the ground. */ grounded: boolean;
  /** Its swings are heard as they set out; a gun is heard as it fires. */ swish: boolean;
  /** Its blows fly on across the room, so of the 残光 on the floor they take only the one whose card shows. */ far: boolean;
  /** What fights for it (machines, 精灵) and its follow-ups undo neither a stagger nor a launch (logic/gunHits.ts). */ soft: boolean;
  /** Its many small blows do not flash an enemy white all the time (logic/gunHits.ts): 'all' it does, or only those of 普攻 (a 魔法师's 飞弹, BACKLOG 251: 扫光 and the 精灵 never whiten a boss at all). */ small: 'all' | 'attack' | null;
  /** 百分比掉血 of several of its blows at once is one number. */ pctOne: boolean;
  /** A skill it has the MP for but nothing to use on yet is greyed, not red. */ idleGrey: boolean;
}
export const TRAITS: Record<string, Traits> = {
  swordsman: { stale: false, grounded: false, swish: true, far: false, soft: false, small: null, pctOne: false, idleGrey: false },
  gunner: { stale: true, grounded: true, swish: false, far: true, soft: true, small: 'all', pctOne: true, idleGrey: true },
  mage: { stale: true, grounded: true, swish: false, far: true, soft: true, small: 'attack', pctOne: false, idleGrey: true }, // `soft`: the 精灵 (BACKLOG 250)
  assassin: { stale: true, grounded: true, swish: false, far: true, soft: false, small: 'attack', pctOne: false, idleGrey: true },
  knight: { stale: true, grounded: true, swish: false, far: false, soft: false, small: null, pctOne: false, idleGrey: true },
};
export const traits = (): Traits => perClass(TRAITS);

type Moves = GameData['moves'];
/**
 * The hero's moves that are not skills. The keys are the same for every class (atk1–atk3, dash, air, back, roll), so
 * the counts, the 残光 and the endings know them; a class with its own writes them under its id in data/moves.json, the
 * rest (后跳, 前滚翻) are everyone's. Turned into something else (logic/forms.ts), what that one has in their place.
 */
export function heroMoves(): Moves { const all = classMoves(), now = formMoves(); return now ? { ...all, ...now } : all; }
/** … as himself: what the counts call them. */
export function classMoves(): Moves {
  const own = (W.D.moves as unknown as Record<string, Partial<Moves> | undefined>)[save.cls];
  return own ? { ...W.D.moves, ...own } : W.D.moves;
}
