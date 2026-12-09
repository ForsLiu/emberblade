// Shape of the game data (data/*.json and the in-game editor), as zod schemas, plus Chinese error messages.
import { z } from 'zod';
import { MON_KINDS } from './consts';

const num = z.number();
const opt = num.optional();
const prob = num.min(0).max(1);

/** Attack box: [near edge in front, far edge in front, depth, bottom height, top height]. */
const Box = z.tuple([num, num, num, num, num]);
/** `heavy`: a heavy hit (重击) pushes the boss farther and interrupts its wind-ups (BACKLOG 16). */
const hitFields = { mult: opt, knock: opt, lift: opt, stun: opt, stop: opt, shake: opt, heavy: z.boolean().optional() };
const HitSpec = z.object(hitFields);
const MeleeHit = z.object({ t: num, box: Box, ...hitFields });
const MultiSpec = z.object({ from: num, to: num, every: num, box: Box, ...hitFields });
const WaveSpec = z.object({ t: num, speed: num, range: num, ...hitFields });
const SlamSpec = z.object({ mult: num, range: num, depth: num, lift: num, heavy: z.boolean().optional(), wave: z.object({ mult: num, speed: num, range: num }).optional() });
/** A move or skill. Times are in seconds from the start of the move. */
const moveFields = {
  name: z.string(), dur: num, cancel: num,
  /** [start, end, speed] of the forward lunge. */
  lunge: z.tuple([num, num, num]).optional(),
  hits: z.array(MeleeHit).optional(),
  /** [start, end] of invincibility. */
  inv: z.tuple([num, num]).optional(),
  hop: opt, armor: z.boolean().optional(), move: opt,
  multi: MultiSpec.optional(), wave: WaveSpec.optional(), slam: SlamSpec.optional(),
};
const MoveSpec = z.object(moveFields);
const SkillSpec = z.object({ ...moveFields, mp: num, cd: num });
const HeroData = z.object({ name: z.string(), hp: num, mp: num, atk: num, mpRegen: num, walk: num, depthWalk: num, run: num, jump: num, crit: prob, critDmg: num });
const MonsterBase = { name: z.string(), hp: num, atk: num, speed: num, gold: z.tuple([num, num]), bars: opt,
  /**
   * Boss only (BACKLOG 16): knockback speed of a hit and of a heavy hit, its per-frame decay, the closest it pushes the boss
   * to a wall (px); interrupt stun time and cooldown in seconds.
   */
  push: opt, pushHeavy: opt, pushDecay: opt, pushWall: opt, brkStun: opt, brkCd: opt };

/**
 * Attack categories of the wind-up table in docs/PILLARS.md 怪物和首领的设计规则 (BACKLOG 19): melee 近身单体,
 * meleeWide 近身大范围, projectile 远程投射物, line 远程直线, landing 远程落点, screen 全屏或接近全屏.
 */
export const ATTACK_CATS = ['melee', 'meleeWide', 'projectile', 'line', 'landing', 'screen'] as const;
const pair = z.tuple([num, num]);
/**
 * Fields every monster attack has. `wind`: wind-up in seconds from raising the weapon to the hit (for `screen`, to the
 * shock ring; `windRage` in boss phase 2); `recover`: seconds before it can act again (`recoverRage` in phase 2);
 * `range` / `depth`: how close (px) the hero must be for it to start; `cd`: cooldown range afterwards; `hit`: the hit.
 */
const atk = { cat: z.enum(ATTACK_CATS), wind: num.min(0), windRage: opt, recover: num.min(0), recoverRage: opt, range: opt, depth: opt, cd: pair.optional(), hit: HitSpec.optional() };
/** `active` s after the wind-up the `box` hits once; the swing lasts `dur` s. */
const Swing = z.object({ ...atk, range: num, depth: num, active: num, dur: num, box: Box });
const AttackBase = z.object(atk);
/** Lunge: jumps at the hero with `speed` / `jump` velocity; `box` hits while airborne (bottom -99: any height below it). */
const SlimeData = z.object({ ...MonsterBase, attacks: z.object({ bite: z.object({ ...atk, range: num, depth: num, speed: num, jump: num, box: Box }) }) });
const SkeletonData = z.object({ ...MonsterBase, attacks: z.object({ slash: Swing }) });
/**
 * Imp (BACKLOG 18/19). `bomb`: the blast, an ellipse of `radius` × `depth` px on the ground, `height` px tall — the red
 * marker shows exactly this. `throw`: lobbed at the hero's spot (±`aim` px) from up to `range` px, landing after `flight` s.
 * `smash`: hero closer than `range` px and within `depth` in depth — slammed down `dist` px in front, goes off after `fuse` s.
 */
const ImpData = z.object({ ...MonsterBase,
  bomb: z.object({ radius: num, depth: num, height: num, hit: HitSpec }),
  attacks: z.object({ throw: z.object({ ...atk, range: num, flight: num, aim: pair }), smash: z.object({ ...atk, range: num, depth: num, fuse: num, dist: num }) }) });
/**
 * Boss. `charge`: dashes at `speed` px/s for up to `dur` s, stopping `wall` px from a wall; the aim line shows the whole path.
 * `stomp` (phase 2, `chance` per decision): jumps with `jump` px/s and lands at `wind` s, sending a shock ring from `start` to
 * `max` px at `speed` px/s; it hits a grounded hero (below `height` px) within `width` px of the ring; depth is drawn
 * squashed by `squash`. The warning shows the ring's whole reach.
 */
const BossData = z.object({ ...MonsterBase,
  attacks: z.object({
    swing: Swing,
    charge: z.object({ ...atk, range: num, depth: num, speed: num, dur: num, wall: num, box: Box }),
    stomp: z.object({ ...atk, chance: prob, jump: num, ring: z.object({ start: num, max: num, speed: num, width: num, height: num, squash: num }) }),
  }) });
/** The three equipment slots (SPEC M1 装备): weapon adds attack %, armor adds HP, trinket adds crit chance. */
export const SLOTS = ['weapon', 'armor', 'trinket'] as const;
const Equip = z.object({ name: z.string(), slot: z.enum(SLOTS), tier: num, atk: opt, hp: opt, crit: opt, desc: z.string().optional() });
const EnhanceData = z.object({ cost: num, bonus: num, rates: z.array(prob).min(1), dropFrom: num, max: num });

const KNOWN = MON_KINDS.join('、');
/** One wave entry: [monster kind, count]. The kind must be one the game can draw and simulate. */
const WaveEntry = z.tuple([z.string(), num.int().min(1)]).superRefine(([kind], ctx) => {
  if (!(MON_KINDS as string[]).includes(kind)) ctx.addIssue({ code: 'custom', message: `里的怪物 ${JSON.stringify(kind)} 不存在（可用：${KNOWN}）` });
});
/** A wave is a list of [monster kind, count]; a room is a list of waves; the last room of a dungeon has the boss. */
const Wave = z.array(WaveEntry).min(1);
const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/, '应该是 #rrggbb 格式的颜色');
/**
 * `boss`: the boss's name in this dungeon; `colors`: its palette (docs/ART.md 首领); `mult`: monster HP and attack
 * multipliers; `drops`: equipment names that monsters (`mob`) and the boss drop. All optional for the data editor;
 * a missing one falls back to monsters.boss, the default palette, ×1, and any piece.
 */
const Dungeon = z.object({
  name: z.string(),
  rooms: z.array(z.array(Wave).min(1)).min(1),
  boss: z.string().optional(),
  colors: z.object({ body: Color, light: Color, dark: Color, accent: Color }).optional(),
  mult: z.object({ hp: num.min(0.1), atk: num.min(0.1) }).optional(),
  drops: z.object({ mob: z.array(z.string()), boss: z.array(z.string()) }).optional(),
});

/** Unknown extra keys are allowed (and kept), like before. */
export const GameDataSchema = z.object({
  hero: HeroData,
  moves: z.object({ atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, dash: MoveSpec, air: MoveSpec, back: MoveSpec }),
  skills: z.object({ A: SkillSpec, S: SkillSpec, D: SkillSpec, F: SkillSpec }),
  monsters: z.object({ slime: SlimeData, skeleton: SkeletonData, imp: ImpData, boss: BossData }),
  drops: z.object({ hpPotion: prob, mpPotion: prob, equip: prob }),
  equipment: z.array(Equip).min(1).refine((a) => !a.length || a.some((e) => e.slot === 'weapon'), '里至少要有一件武器（slot 为 "weapon"）'),
  enhance: EnhanceData,
  dungeons: z.array(Dungeon).min(1),
}).superRefine((d, ctx) => {
  // Drop tables name equipment that must exist (an empty equipment list is already reported above)
  if (!d.equipment.length) return;
  const names = new Set(d.equipment.map((e) => e.name));
  d.dungeons.forEach((g, i) => {
    for (const k of ['mob', 'boss'] as const) g.drops?.[k].forEach((n, j) => {
      if (!names.has(n)) ctx.addIssue({ code: 'custom', path: ['dungeons', i, 'drops', k, j], message: `里的装备 ${JSON.stringify(n)} 不存在（看 equipment 里的 name）` });
    });
  });
});

export type Box = z.infer<typeof Box>;
export type HitSpec = z.infer<typeof HitSpec>;
/** What every monster attack has (wind-up, recover, category). */
export type Attack = z.infer<typeof AttackBase>;
export type AttackCat = (typeof ATTACK_CATS)[number];
export type MeleeHit = z.infer<typeof MeleeHit>;
export type WaveSpec = z.infer<typeof WaveSpec>;
export type SlamSpec = z.infer<typeof SlamSpec>;
export type MoveSpec = z.infer<typeof MoveSpec>;
export type SkillSpec = z.infer<typeof SkillSpec>;
export type Equip = z.infer<typeof Equip>;
export type Slot = (typeof SLOTS)[number];
export type GameData = z.infer<typeof GameDataSchema>;
export type Dungeon = z.infer<typeof Dungeon>;
export type BossColors = NonNullable<Dungeon['colors']>;
export type MoveKey = keyof GameData['moves'];
export type SkillKey = keyof GameData['skills'];

const TYPE_NAME: Record<string, string> = { number: '数字', int: '整数', string: '文字', boolean: 'true 或 false', object: '对象 { }', array: '数组 [ ]', tuple: '数组 [ ]' };

/** `dungeons[0].rooms[1][0]`, `hero.hp`; the root is called 数据. */
function pathText(path: PropertyKey[]): string {
  let s = '';
  for (const p of path) s += typeof p === 'number' ? `[${p}]` : (s ? '.' : '') + String(p);
  return s || '数据';
}
function valueAt(d: unknown, path: PropertyKey[]): unknown {
  let v = d;
  for (const p of path) { if (v === null || typeof v !== 'object') return undefined; v = (v as Record<PropertyKey, unknown>)[p]; }
  return v;
}
function shown(v: unknown): string { const s = JSON.stringify(v); return s.length > 40 ? s.slice(0, 40) + '…' : s; }

function issueText(d: unknown, i: z.core.$ZodIssue): string {
  const p = pathText(i.path);
  switch (i.code) {
    case 'invalid_type': {
      const want = TYPE_NAME[i.expected] || i.expected, v = valueAt(d, i.path);
      if (v === undefined) return `${p} 没有填，应该是${want}`;
      if (i.expected === 'int' && typeof v === 'number') return `${p} 应该是整数，现在是 ${v}`;
      return `${p} 应该是${want}，现在是 ${shown(v)}`;
    }
    case 'too_small':
      if (i.origin === 'array') return `${p} 至少要有 ${i.minimum} 项`;
      return `${p} 不能小于 ${i.minimum}`;
    case 'too_big':
      if (i.origin === 'array') return `${p} 最多只能有 ${i.maximum} 项`;
      return `${p} 不能大于 ${i.maximum}`;
    case 'custom': return `${p} ${i.message}`;
    default: return `${p} 不对（${i.message}）`;
  }
}

/** Every problem with `d` (arbitrary parsed JSON) as Chinese messages that name the path; empty when the data is usable. */
export function dataIssues(d: unknown): string[] {
  const r = GameDataSchema.safeParse(d);
  return r.success ? [] : r.error.issues.map((i) => issueText(d, i));
}

/** A single Chinese message for the editor (first few problems), or '' when the data is fine. */
export function checkData(d: unknown): string {
  const all = dataIssues(d);
  return all.slice(0, 3).join('；') + (all.length > 3 ? `；还有 ${all.length - 3} 处问题` : '');
}
