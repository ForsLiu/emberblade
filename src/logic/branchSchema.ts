// Swordsman branch data (data/branches.json, SPEC M3 3.–7.) as zod schemas; logic/schema.ts puts it into the game data.
import { z } from 'zod';
import { num, opt, prob, Box, hitFields, HitSpec, MeleeHit, WaveSpec, moveFields } from './schemaBase';

/** The branch skill keys in unlock order (SPEC M3 3.), and when each is learned: `class` 转职, `foreman` / `baul` the first clear of that dungeon, `ch2` chapter 2. */
export const BRANCH_KEYS = ['Q', 'W', 'E', 'R', 'T', 'G'] as const;
export const BRANCH_FROM = ['class', 'foreman', 'baul', 'ch2'] as const;
export const BRANCH_IDS = ['blood', 'rune', 'saint'] as const;
/** The ailments of data/status.json (SPEC M3 4.); keep in step with its keys. */
/** 剑圣's three swords (SPEC M3 7.); 大剑 is the base moves. */
export const BLADES = ['大剑', '弯刀', '短剑'] as const;
export const AIL = z.enum(['slow', 'freeze', 'bind', 'bleed', 'burn', 'poison', 'break']);
export const CircleSkill = z.object({ t: num, kind: z.enum(['ice', 'fire', 'plague']), erupt: HitSpec, status: AIL, freeze: prob.optional() });
/**
 * A branch skill (data/branches.json): `name` and `from` always; the effect fields come task by task (BACKLOG 46–58).
 * Once it has any (`dur`), it is a whole skill: `cancel`, `mp`, `cd`, `armor` and `inv` must all be written.
 */
export const BranchSkill = z.object({ ...moveFields, name: z.string().min(1), lv: z.number().int().min(1), dur: opt, cancel: opt, mp: opt, cd: opt, from: z.enum(BRANCH_FROM), desc: z.string().min(1).optional(),
  /**
   * BACKLOG 46 (血刃): `hp` costs that share of max HP instead of mana (血祭); `lowHp` multiplies the damage by
   * (1 + lowHp × the share of HP lost); `heal` heals that share of max HP per enemy hit (every enemy, BACKLOG 81).
   */
  hp: prob.optional(), lowHp: num.min(0).optional(), heal: prob.optional(),
  /**
   * BACKLOG 47 (灵阵师): `circle` lays a circle at `t` s (`kind` for its look, `erupt` the hit on enemies inside as it lands,
   * `status` put on them every tick, `freeze` the chance per tick to freeze them too); `detonate` at `t` s blows up every
   * circle (each hits the enemies inside its ellipse scaled by `scale`), then they are gone.
   */
  circle: CircleSkill.optional(), detonate: z.object({ t: num, scale: num.positive(), ...hitFields }).optional(),
  /**
   * BACKLOG 48 (剑圣): `blade` is the sword in hand once the skill is cast (兵器精通); `cut` hits, `t` s in, every enemy the
   * hero's lunge passed through, within `depth` px of the row (瞬刃).
   */
  blade: z.enum(BLADES).optional(), cut: z.object({ t: num, depth: num.positive(), ...hitFields }).optional() }).superRefine((k, ctx) => {
  if (k.dur === undefined) return;
  for (const f of ['cancel', 'mp', 'cd', 'armor', 'inv', 'desc', 'ways'] as const) if (k[f] === undefined) ctx.addIssue({ code: 'custom', path: [f], message: '没有填（有效果的技能要写全 cancel、mp、cd、armor、inv、desc、ways）' });
});
/**
 * A branch's core passives (SPEC M3 5.–7.), each branch writing its own. 血刃: `rage` tiers (below that share of max HP:
 * damage multiplier and `spd` added to attack speed and cast speed (BACKLOG 67); the lowest `below` that applies wins), `leech` (share of a skill hit's damage healed)
 * and `leechCap` (share of max HP one cast can heal that way).
 */
export const RageTier = z.object({ below: prob, dmg: num.min(1), spd: num.min(0) });
/**
 * 灵阵师 (BACKLOG 47): `ghost` is 剑灵附体, an extra hit `t` s into 重劈 (atk3); `circle` the shared circle rules — no cap on how many are
 * out at once (docs/PILLARS.md 不设上限; the HUD draws at most `hud` rings, then ×N), laid `ahead` px in front, an ellipse `rx` × `ry`, lasting `life` s and blinking the last `blink` s, a status
 * tick every `tick` s, and `inBuff` more damage while the hero stands in any circle (not stacking).
 */
export const GhostSpec = z.object({ name: z.string().min(1), t: num, box: Box, ...hitFields });
export const CircleCore = z.object({ hud: num.int().min(1), ahead: num, rx: num.positive(), ry: num.positive(), life: num.positive(), blink: num.min(0), tick: num.positive(), inBuff: num.min(0) });
/**
 * 剑圣 (BACKLOG 48): `chain` is 连斩心得 — a skill unlike the last one, within `gap` s of its end, adds a stack (no cap, BACKLOG 81: each stack goes `life` s after it came; the HUD draws at most `hud` swords, then ×N),
 * each worth `step` more damage on skill hits; `blades` what the attack chain (atk1–3, dash) and 弧光斩 (F, as `waves`) become
 * with that sword in hand; a move a sword leaves out stays the base one.
 */
export const BladeMove = z.object({ dur: num, cancel: num, lunge: z.tuple([num, num, num]).optional(), hits: z.array(MeleeHit).min(1) });
export const BladeSet = z.object({ atk1: BladeMove.optional(), atk2: BladeMove.optional(), atk3: BladeMove.optional(), dash: BladeMove.optional(), F: z.object({ waves: z.array(WaveSpec).min(1) }).optional() });
export const ChainCore = z.object({ gap: num.positive(), step: num.min(0), life: num.positive(), hud: num.int().min(1) });
export const BranchCore = z.object({ rage: z.array(RageTier).optional(), leech: prob.optional(), leechCap: prob.optional(), ghost: GhostSpec.optional(), circle: CircleCore.optional(),
  chain: ChainCore.optional(), blades: z.object({ 大剑: BladeSet, 弯刀: BladeSet, 短剑: BladeSet }).optional() });
/**
 * Auto-fight rules (SPEC M3 10.). 血刃: 裂骨斩 (Q) while HP is above `cleaveAbove`; 饮血突进 (W) below `dashBelow`, or with
 * `dashCrowd`+ enemies within `dashReach` px in front.
 */
/**
 * 灵阵师: lay a circle (Q) at a target within `reach` px in front when there are fewer than `circles` (the bot's own number, not a game cap), or the oldest has under
 * `refresh` s left; 镇魂斩 (W) when `detonateFilled`+ circles hold an enemy, or there are `detonateAny`+ circles.
 */
/**
 * 剑圣: 裂空波 (W) at a target farther than `waveFar` px, or `waveCrowd`+ enemies in its line; 瞬刃 (Q) at a target from
 * `dashFrom` to `dashTo` px; never the same branch skill twice running while another skill is ready.
 */
export const BranchBot = z.object({ waveFar: num.min(0).optional(), waveCrowd: num.int().min(1).optional(), dashFrom: num.min(0).optional(), dashTo: num.min(0).optional(), cleaveAbove: prob.optional(), dashBelow: prob.optional(), dashCrowd: num.int().min(1).optional(), dashReach: num.min(0).optional(),
  circles: num.int().min(1).optional(), refresh: num.min(0).optional(), detonateFilled: num.int().min(1).optional(), detonateAny: num.int().min(1).optional(), reach: num.min(0).optional() });
export const Branch = z.object({ name: z.string().min(1), master: z.string().min(1), line: z.string().min(1), col: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  core: BranchCore.optional(), bot: BranchBot.optional(),
  skills: z.object({ Q: BranchSkill, W: BranchSkill, E: BranchSkill, R: BranchSkill, T: BranchSkill, G: BranchSkill }) });
