// Swordsman branch data (data/branches.json, SPEC M3 3.–7.) as zod schemas; logic/schema.ts puts it into the game data.
import { z } from 'zod';
import { num, prob, Box, hitFields, HitSpec, MeleeHit, WaveSpec } from './schemaBase';

export const BRANCH_IDS = ['blood', 'rune', 'saint'] as const;
/** The ailments of data/status.json (SPEC M3 4.); keep in step with its keys. */
/** 剑圣's three swords (SPEC M3 7.); 大剑 is the base moves. */
export const BLADES = ['大剑', '弯刀', '短剑'] as const;
export const AIL = z.enum(['slow', 'freeze', 'bind', 'bleed', 'burn', 'poison', 'break']);
export const CircleSkill = z.object({ t: num, kind: z.enum(['ice', 'fire', 'plague']), erupt: HitSpec, status: AIL, freeze: prob.optional() });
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
/** data/circles.json (BACKLOG 83): the circle shape anyone's circle skill lays (it moved out of 灵阵师's core). */
export const Circles = z.object({ hud: num.int().min(1), ahead: num, rx: num.positive(), ry: num.positive(), life: num.positive(), blink: num.min(0), tick: num.positive() });
/**
 * 剑圣 (BACKLOG 48): `chain` is 连斩心得 — a skill unlike the last one, within `gap` s of its end, adds a stack (no cap, BACKLOG 81: each stack goes `life` s after it came; the HUD draws at most `hud` swords, then ×N),
 * each worth `step` more damage on skill hits; `blades` what the attack chain (atk1–3, dash) and 弧光斩 (`arc`, as `waves`) become
 * with that sword in hand; a move a sword leaves out stays the base one.
 */
export const BladeMove = z.object({ dur: num, cancel: num, lunge: z.tuple([num, num, num]).optional(), hits: z.array(MeleeHit).min(1) });
export const BladeSet = z.object({ atk1: BladeMove.optional(), atk2: BladeMove.optional(), atk3: BladeMove.optional(), dash: BladeMove.optional(), arc: z.object({ waves: z.array(WaveSpec).min(1) }).optional() });
export const ChainCore = z.object({ gap: num.positive(), step: num.min(0), life: num.positive(), hud: num.int().min(1) });
export const BranchCore = z.object({ rage: z.array(RageTier).optional(), leech: prob.optional(), leechCap: prob.optional(), ghost: GhostSpec.optional(), inBuff: num.min(0).optional(),
  chain: ChainCore.optional(), blades: z.object({ 大剑: BladeSet, 弯刀: BladeSet, 短剑: BladeSet }).optional() });
/**
 * Auto-fight rules shared by a branch (SPEC M3 10.): 灵阵师 lays a circle while there are fewer than `circles` (the bot's own
 * number, not a game cap) or the oldest has under `refresh` s left. Each skill's own numbers are its `bot` (data/skills.json).
 */
export const BranchBot = z.object({ circles: num.int().min(1).optional(), refresh: num.min(0).optional() });
/** `sig` is the skill the master teaches (BACKLOG 83: still the second branch skill; 90–92 make it the signature one), `passives` their names. */
export const Branch = z.object({ name: z.string().min(1), master: z.string().min(1), line: z.string().min(1), col: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sig: z.string().min(1), passives: z.array(z.string().min(1)), core: BranchCore.optional(), bot: BranchBot.optional() });
