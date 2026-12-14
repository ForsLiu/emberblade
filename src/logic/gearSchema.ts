// Equipment data (SPEC M3.5 7., 9.): the nine slots, stat keys, one piece, and how monsters drop pieces.
import { z } from 'zod';
import { num, prob } from './schemaBase';

/** The nine equipment slots (SPEC M3.5 7., docs/GROWTH.md 九个装备栏位); the weapon slot is never empty. */
export const SLOTS = ['weapon', 'top', 'bottom', 'head', 'shoes', 'gloves', 'bracelet', 'necklace', 'ring'] as const;
/** Main stats (力量、智力、敏捷、信仰). */
export const MAIN_STATS = ['str', 'int', 'agi', 'fai'] as const;
/** Every stat key gear can give (SPEC M3.5 数据改动 属性键). Ratios (`ms`, `aspd`, `crit`…) are fractions: 0.05 is 5%. */
export const STAT_KEYS = [...MAIN_STATS, 'patk', 'matk', 'hp', 'mp', 'mpRegen', 'pdef', 'mdef', 'hit', 'evade', 'crit', 'critDmg', 'aspd', 'cspd', 'ms', 'range', 'cdr', 'dotUp'] as const;
/** A ring's own stat (one per ring). */
export const RING_STATS = ['cdr', 'range', 'dotUp'] as const;
/** Item levels of the gear tiers (1, 5, 10, … up to 50). */
export const ItemLv = z.number().int().min(1).max(50).refine((v) => v === 1 || v % 5 === 0, '只能是 1 或 5 的倍数');
/**
 * One piece (SPEC M3.5 7.): its slot, the level it needs (also its tier for the slot formula), grade `tier` 0–4, fixed
 * `affix` stats, and for a ring the one stat it gives (`ring`). Base stats are growth.json `slots` × the grade. `only`: the
 * one dungeon (by name) it drops in, wherever else its level drops (流星雨: 黄铜大厅, not 王道关, BACKLOG 105).
 */
export const Equip = z.object({ name: z.string(), slot: z.enum(SLOTS), lv: ItemLv, tier: z.number().int().min(0).max(4),
  affix: z.partialRecord(z.enum(STAT_KEYS), num).optional(), ring: z.enum(RING_STATS).optional(), only: z.string().optional(), desc: z.string().optional() })
  .refine((e) => (e.slot === 'ring') === (e.ring !== undefined), { message: '戒指要写 ring（cdr、range、dotUp 之一），别的部位不写', path: ['ring'] });
/** Grade weights (普通、高级、稀有、神器、史诗), at least one above 0. */
const Grades = z.array(num.min(0)).length(5).refine((g) => g.some((w) => w > 0), '至少要有一个品级的权重大于 0');
/**
 * Equipment drops for a normal monster, an elite or a boss (BACKLOG 65, SPEC M3.5 9.): `chance` of one piece, or `count`
 * pieces every time; the grade is picked by `grades` weight first.
 */
export const EquipDrop = z.object({ chance: prob.optional(), count: z.number().int().min(0).optional(), grades: Grades })
  .refine((d) => (d.chance === undefined) !== (d.count === undefined), '写 chance（几率掉一件）或 count（每次掉几件），只写一个');

export type Equip = z.infer<typeof Equip>;
export type Slot = (typeof SLOTS)[number];
export type StatKey = (typeof STAT_KEYS)[number];
export type MainStat = (typeof MAIN_STATS)[number];
