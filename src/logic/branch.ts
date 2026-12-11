// Swordsman branches (BACKLOG 44, SPEC M3 3.): which branch the save holds, the branch skills on Q W E R T G, and the
// skill data a key stands for now (a base skill, or the current branch's skill once it has its effect fields).
import { game, W, save } from './state';
import { CLASSES } from './classes';
import { resetSaint } from './saint';
import { syncHero } from './heroStats';
import { BRANCH_IDS, BRANCH_KEYS, type BranchData, type BranchId, type BranchKey, type BranchSkill, type SkillKey, type SkillSpec } from './data';

/** Every skill key: the four base skills, then the branch keys in unlock order. */
export const SKILL_KEYS: SkillKey[] = ['A', 'S', 'D', 'F', ...BRANCH_KEYS];

export const isBranchKey = (k: string): k is BranchKey => (BRANCH_KEYS as readonly string[]).includes(k);
export const isSkillKey = (k: string): k is SkillKey => (SKILL_KEYS as string[]).includes(k);
export const isBranchId = (v: unknown): v is BranchId => typeof v === 'string' && (BRANCH_IDS as readonly string[]).includes(v);

/** The branch a save should hold: its own when it is a known one, else null (not changed class yet; old saves). */
export const fixBranch = (v: unknown): BranchId | null => (isBranchId(v) ? v : null);

/** The current branch's data, or null before changing class. */
export const branchData = (): BranchData | null => (save.branch ? W.D.branches[save.branch] ?? null : null);

/** The current branch's entry for branch key `k` (name and `from`, maybe no effect yet), or undefined. */
export const branchSkill = (k: BranchKey): BranchSkill | undefined => branchData()?.skills[k];

/**
 * The skill data key `k` stands for now: a base skill, or the current branch's skill. A branch skill without its effect
 * fields yet (no `dur`; they come in BACKLOG 46–58) counts as missing: it is never known, shown or cast.
 */
export function skillSpec(k: SkillKey): SkillSpec | undefined {
  if (!isBranchKey(k)) return W.D.skills[k];
  const s = branchSkill(k);
  return s && s.dur !== undefined ? (s as SkillSpec) : undefined;
}

/**
 * The branch the hero looks like: the save's, except in the 训练场, where trying a master lends their skills and
 * passives but not their outfit or name (the outfit changes on picking a master, BACKLOG 49b; review 49).
 */
export const lookBranch = (): BranchId | null => (game.train ? game.train.real : save.branch);

/** What the HUD writes next to the hero's name: the branch the hero looks like, or the base class (剑士) before changing class. */
export function branchName(): string {
  const b = lookBranch();
  return (b ? W.D.branches[b]?.name : undefined) ?? (CLASSES.find((c) => c.id === save.cls) ?? CLASSES[0]).name;
}

/** Sets the branch (debug and the 修炼场 panel); the hero's branch cooldowns start over. */
export function setBranch(b: BranchId | null): void {
  save.branch = b; resetSaint(); syncHero(); // 剑圣 (BACKLOG 48): 大剑 in hand, no stacks; stats follow the branch (BACKLOG 63)
  const h = W.hero; if (h) for (const k of BRANCH_KEYS) h.cds[k] = 0;
  if (game.learned && isBranchKey(game.learned)) game.learned = null;
}
