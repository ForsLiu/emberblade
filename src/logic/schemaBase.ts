// Shared pieces of the data schemas (logic/schema.ts, logic/branchSchema.ts): numbers, attack boxes, hits and moves.
import { z } from 'zod';

export const num = z.number();
export const opt = num.optional();
export const prob = num.min(0).max(1);

/** Attack box: [near edge in front, far edge in front, depth, bottom height, top height]. */
export const Box = z.tuple([num, num, num, num, num]);
/** `heavy`: a heavy hit (重击) pushes the boss farther and interrupts its wind-ups (BACKLOG 16). */
export const hitFields = { mult: opt, knock: opt, lift: opt, stun: opt, stop: opt, shake: opt, heavy: z.boolean().optional() };
export const HitSpec = z.object(hitFields);
export const MeleeHit = z.object({ t: num, box: Box, ...hitFields });
/** `once`: each enemy is hit at most once per cast (饮血突进, BACKLOG 46). */
export const MultiSpec = z.object({ from: num, to: num, every: num, box: Box, once: z.boolean().optional(), ...hitFields });
/** `depth` / `top`: how far off its row and how high it reaches (default 18 and 18 above itself; 裂空波, BACKLOG 48). */
export const WaveSpec = z.object({ t: num, speed: num, range: num, depth: num.positive().optional(), top: num.positive().optional(), ...hitFields });
export const SlamSpec = z.object({ mult: num, range: num, depth: num, lift: num, heavy: z.boolean().optional(), wave: z.object({ mult: num, speed: num, range: num }).optional() });
/** A move or skill. Times are in seconds from the start of the move. */
/** Physical or magic (BACKLOG 62, SPEC M3.5 3.): which attack and which defense the formula uses. */
export const DMG_TYPE = z.enum(['phys', 'mag']);
export const moveFields = {
  name: z.string(), dur: num, cancel: num,
  /** Every move that deals damage writes it (tests/unit/damage.test.ts); 后跳 and the placeholders do not. */
  type: DMG_TYPE.optional(),
  /** [start, end, speed] of the forward lunge. */
  lunge: z.tuple([num, num, num]).optional(),
  hits: z.array(MeleeHit).optional(),
  /** [start, end] of invincibility (null: none). */
  inv: z.tuple([num, num]).nullable().optional(),
  /** Super armor: the whole move (true), none (false) or [start, end] (docs/PILLARS.md 状态提示). */
  /** 后跳 only: the cooldown 后跳 and 前滚翻 share (BACKLOG 75). */
  cd: opt,
  hop: opt, armor: z.union([z.boolean(), z.tuple([num, num])]).optional(), move: opt,
  multi: MultiSpec.optional(), wave: WaveSpec.optional(), slam: SlamSpec.optional(),
  /** BACKLOG 67: the whole skill runs on attack speed like the attack chain (旋刃); others only use cast speed before 出手. */
  aspd: z.boolean().optional(),
};
export const MoveSpec = z.object(moveFields);
/** `lv`: the hero level the skill needs (BACKLOG 61, SPEC M3.5 1.). */
/** `desc`: the one or two sentences of the skill info (BACKLOG 77, docs/STORY.md M3.5 用的文案·技能信息). */
export const SkillSpec = z.object({ ...moveFields, type: DMG_TYPE, mp: num, cd: num, lv: z.number().int().min(1), desc: z.string().min(1) });
