// Branches (BACKLOG 44, SPEC M3 3.): which branch the save holds, and skills by id (BACKLOG 83).
import { awakeOn, endAwake } from './awake';
import { game, W, save } from './state';
import { classOf } from './classes';
import { myClass } from './heroClass';
import { resetSaint } from './saint';
import { syncHero } from './heroStats';
import { tidyAfterChange } from './skillbar';
import { TXT } from './text'; import { nightOn } from './night'; import { heroShape, shapeSpec } from './shapes'; import { atkWords, backWords, jumpWords, rollWords } from './shapeInfo';
import type { BranchData, BranchId, School, ShapeId, SkillKey, SkillSpec } from './data';

/** Every skill id (data/skills.json, BACKLOG 83), in data order. */
export const skillIds = (): SkillKey[] => Object.keys(W.D.skills);
export const isSkillKey = (k: string): k is SkillKey => Object.hasOwn(W.D.skills, k);
/** A branch skill: a branch's own (not 通用). */
export const isBranchKey = (k: string): boolean => isSkillKey(k) && W.D.skills[k].school !== 'common';
export const isBranchId = (v: unknown): v is BranchId => typeof v === 'string' && Object.hasOwn(W.D.branches, v);

/** The branch a save of class `cls` should hold: its own when it is one of that class's, else null (not changed class yet; old saves). */
export const fixBranch = (v: unknown, cls: unknown = save.cls): BranchId | null => (isBranchId(v) && classOf(cls).branches.includes(v) ? v : null);

/**
 * The one test of "does move `k` take the hero's branch passives" (SPEC M3.6 6.): the attack chain and anything that
 * is not a skill, the four 通用 skills and the hero's own branch's skills do; another branch's skills (the basic ones a
 * hero keeps after 转职) are cast as they are before 转职: no 血怒, 饮血, 法阵, 连斩心得 or sword. 血怒's damage and
 * speeds, 饮血, the circle bonus, 连斩心得 and the swords all ask this; so does the skill info's line about it.
 */
export function takesPassives(k: string | null | undefined, b: BranchId | null = save.branch): boolean {
  if (!k || !isSkillKey(k)) return true;
  const s = W.D.skills[k].school; return s === 'common' || s === b;
}
/** Skill `k` is another branch's than branch `b`'s (default: the hero's; null before 转职: none is): it takes none of their passives. */
export const otherBranchSkill = (k: string, b: BranchId | null = save.branch): boolean => !!b && !takesPassives(k, b);

/** The current branch's data, or null before changing class. */
export const branchData = (): BranchData | null => (save.branch ? W.D.branches[save.branch] ?? null : null);

/** What a school is called: its branch's name; 通用 for everyone's; the 魔法师's are learned before their branches are made (BACKLOG 249, 250). */
export const schoolName = (s: School): string => (s === 'common' ? TXT.tip.common : Object.hasOwn(TXT.tip.schools, s) ? TXT.tip.schools[s as keyof typeof TXT.tip.schools] : W.D.branches[s as BranchId]?.name ?? '');

/** The data of skill `k`, or undefined when there is no such skill. */
export const skillSpec = (k: SkillKey): SkillSpec | undefined => { const s = isSkillKey(k) ? W.D.skills[k] : undefined, own = s?.byCls?.[save.cls]; return s && own ? { ...s, ...own, guard: { ...s.guard!, ...own.guard, ...(heroShape() === 'ward' ? shapeSpecGuard() : {}) } } : s?.forms ? shaped(s, heroShape()) : s; }; // (the 骑士's 举盾, BACKLOG 316; a 龙骑士's as 火花 is now, 324)
const shapeSpecGuard = () => { const w = shapeSpec('ward'); return 'guard' in w ? w.guard : {}; };
/** A 龙技 `s` as it is done with 火花 as `id` (BACKLOG 324): its `forms` in the place of its own blows; null, or a shape it has no form for: as anybody does it. */
export function shaped(s: SkillSpec, id: ShapeId | null): SkillSpec { const f = id && s.forms?.[id]; if (!f) return s; const { multi: _m, hits: _h, lunge: _l, rush: _r, ...rest } = s; return { ...rest, ...f }; }
/** What the skill bar, the touch keys and the skill page's slots write (docs/STORY.md 技能栏上的简称): `abbr`, else the first two characters. */
export const barName = (k: SkillKey): string => { const sk = skillSpec(k); if (!sk) return ''; if (sk.guard && nightOn()) return W.D.moves.knight.nightOpen.name; /* BACKLOG 323 */ if (sk.unleash && awakeOn(k)) return sk.unleash.abbr; return sk.abbr ?? String(sk.name).slice(0, 2); }; // in its state a 觉醒技 writes its 解放's (BACKLOG 113)

/**
 * The branch the hero looks like: the save's, except in the 训练场, where trying a master lends their skills and
 * passives but not their outfit or name (the outfit changes on picking a master, BACKLOG 49b; review 49).
 */
export const lookBranch = (): BranchId | null => (game.train ? game.train.real : save.branch);

/** What the HUD writes next to the hero's name: the branch the hero looks like, or the base class (剑士) before changing class. */
export function branchName(): string {
  const b = lookBranch();
  return (b ? W.D.branches[b]?.name : undefined) ?? myClass().name;
}

/** Sets the branch (debug, the 修炼场 panel, 转职); the hero's branch cooldowns start over and the skill bar is tidied (SPEC M3.6 1.). */
export function setBranch(b: BranchId | null): void {
  if (b !== save.branch) endAwake(); // another branch's state would stay on (review 217)
  save.branch = b; resetSaint(); syncHero(); // 剑圣 (BACKLOG 48): 巨剑 in hand, no stacks; stats follow the branch (BACKLOG 63)
  const h = W.hero; if (h) for (const k of skillIds()) if (isBranchKey(k)) h.cds[k] = 0;
  if (game.learned && isBranchKey(game.learned)) game.learned = null;
  tidyAfterChange();
}

/** What the help and the skill page say of the class's own moves (text.json `byCls`), the first in the branch's own words where it has any (猎人, BACKLOG 289); undefined: the 剑士's, written in the page. */
export function ownMoves(): string[] | undefined { const T = TXT.byCls[save.cls], own = save.branch && T?.first?.[save.branch]; return own ? [own, ...T.moves.slice(1)] : T && heroShape() ? [atkWords(T.moves[0]), jumpWords(T.moves[1]), rollWords(T.moves[2]), backWords(T.moves[3]), ...T.moves.slice(4)] /* (as 火花 is now, BACKLOG 324) */ : T?.moves; }
