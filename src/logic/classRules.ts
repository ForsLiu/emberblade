// What differs from class to class in the rules and the picture and is no number (BACKLOG 246, SPEC M9 4.): one small table, so that
// nothing asks "a 枪手, or else a 剑士". A class that is not in it throws: whoever makes the next one is told, it never quietly plays
// as the 剑士. Each class's own rules live in their own files (rune.ts, gunner.ts, …); its numbers in data/.
import { save } from './state';

/** What the hero holds, for the picture and the sounds. (A 法杖 comes with BACKLOG 251: it then needs its own at every `.arms` in src/.) */
export type Arms = 'blade' | 'gun';
export interface ClassRules {
  /** The attack its weapons give and its blows go by; what a blow counts as that says neither (a set's, a 史诗's). */
  atk: 'patk' | 'matk';
  /** The row of growth.json `slots` its weapons are worked out from. */
  row: 'weapon' | 'staff';
  arms: Arms;
  /** Many small blows (BACKLOG 242): what follows a blow never undoes it, white flashes keep apart, 百分比掉血 on one enemy adds up in one number. */
  many: boolean;
  /** Its blows reach far: of 巡井's shards only the one whose card shows is taken (BACKLOG 213). */
  far: boolean;
  /** A skill with nothing to work on now is greyed, not red (BACKLOG 227). */
  grey: boolean;
  /** 后跳 or 前滚翻 breaks off its charge (BACKLOG 242). */
  letGo: boolean;
}
export const CLASS_RULES: Record<string, ClassRules> = {
  swordsman: { atk: 'patk', row: 'weapon', arms: 'blade', many: false, far: false, grey: false, letGo: false },
  gunner: { atk: 'patk', row: 'weapon', arms: 'gun', many: true, far: true, grey: true, letGo: true },
  // (the body and the sword of the 剑士 until BACKLOG 251 draws its own)
  mage: { atk: 'matk', row: 'staff', arms: 'blade', many: true, far: true, grey: true, letGo: true },
};

/** Class `cls`'s row of the table (the hero's); throws for one that has none. */
export function classRules(cls: string = save.cls): ClassRules {
  if (!Object.hasOwn(CLASS_RULES, cls)) throw new Error(`classRules: 职业 ${cls} 没有写`);
  return CLASS_RULES[cls];
}
/** Physical or magic: what the hero's blows are when nothing says. */
export const classType = (): 'phys' | 'mag' => (classRules().atk === 'matk' ? 'mag' : 'phys');
