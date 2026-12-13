// Shape of the game data (data/*.json and the in-game editor), as zod schemas, plus Chinese error messages.
import { z } from 'zod';
import { MON_KINDS } from './consts';
import { num, opt, prob, Box, HitSpec, MeleeHit, WaveSpec, SlamSpec, MoveSpec, WAYS } from './schemaBase';
import { SLOTS, STAT_KEYS, ItemLv, Equip, EquipDrop } from './gearSchema';
import { BRANCH_IDS, WEAPONS, Branch, Weapon } from './branchSchema';
import { Skill, SkillBar, Circles, SCHOOLS, skillChecks } from './skillSchema';
export { BRANCH_IDS, WEAPONS } from './branchSchema';
export { SCHOOLS } from './skillSchema';

/** HP, MP, attack, crit and the rest come from the level, the class and the gear (data/growth.json, logic/heroStats.ts). */
const HeroData = z.object({ name: z.string(), walk: num, depthWalk: num, run: num, jump: num,
  /** Invincibility after getting up (s, docs/PILLARS.md 状态提示). */
  getupInv: num,
  /** Longest name the player can pick on 新游戏 (characters, BACKLOG 36). */
  nameMax: z.number().int().min(1),
  /** Character slots on 选择角色 (BACKLOG 60). */
  slots: z.number().int().min(1),
  /** Damage taken per mug of ale in the result recap's joke line (at least one mug, docs/STORY.md 结算模板). */
  aleHurt: z.number().positive(),
  /** Test stage (BACKLOG 79): the 修炼场 is open to everyone and 落星镇's 转职 changes branch any time. */
  test: z.boolean() });
/**
 * Attack categories from docs/PILLARS.md 怪物和首领的设计规则 (each has a minimum wind-up, checked by tests/unit/attacks.test.ts):
 * melee 近身单体, sweep 近身大范围, projectile 远程投射物, line 远程直线, area 远程落点, screen 全屏或接近全屏.
 */
export const ATTACK_KINDS = ['melee', 'sweep', 'projectile', 'line', 'area', 'screen'] as const;
/**
 * One monster attack (BACKLOG 19). Times in seconds, distances in px.
 * `wind`: from the start of the wind-up to the attack (release for thrown things); `rageWind`: the same in boss rage;
 * `delay`: from release until it takes effect (bomb flight, fuse); `recover`/`rageRecover`: recovery after it;
 * `hitAt`/`active`: when the hit fires and how long the attack state lasts; `reach`/`minReach`/`depth`: when the monster
 * starts it (hero's horizontal distance below reach / at least minReach, depth difference below depth); `cd`: cooldown
 * range afterwards. Shape: `box` (attack box), `half`/`hitDepth`/`top` (half width, depth and height of a body or blast
 * check), `radius` (blast or ring), `band`/`yScale` (ring thickness and depth squash), `dist` (bomb set down this far in
 * front), `jitter` (aim spread x, y), `speed`/`time`/`vz`/`wall` (dash or jump); `every`: a multi-hit attack hits again every
 * `every` s from `hitAt` while the attack state lasts (失控发条兵's drill).
 */
const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/, '应该是 #rrggbb 格式的颜色');
const AttackData = z.object({
  kind: z.enum(ATTACK_KINDS), wind: num, rageWind: opt, delay: opt, recover: num, rageRecover: opt, hitAt: opt, active: opt,
  reach: opt, minReach: opt, depth: opt, cd: z.tuple([num, num]).optional(), hit: HitSpec,
  box: Box.optional(), half: opt, hitDepth: opt, top: opt, radius: opt, band: opt, yScale: opt, dist: opt,
  jitter: z.tuple([num, num]).optional(), speed: opt, time: opt, vz: opt, wall: opt, every: z.number().positive().optional(),
  /** A magic attack: the hero's magic defense applies (BACKLOG 62, SPEC M3.5 3.; default physical). */
  mag: z.boolean().optional(),
});
const MonsterData = z.object({ name: z.string(), hp: num, atk: num, speed: num, gold: z.tuple([num, num]),
  /** How close it walks up to the hero (px); imp: it walks only when farther than `walkFrom`. */
  gap: opt, walkFrom: opt,
  /**
   * Status (docs/PILLARS.md 状态提示): spawn time, invincible throughout; invincibility after getting up; the AI states
   * with super armor.
   */
  spawnInv: opt, getupInv: opt, armor: z.array(z.string()).optional(),
  /** Body [width, height] and knockback / launch multipliers (Q3); every small monster can be launched (SPEC M2: lm > 0). */
  body: z.tuple([num, num]), km: num, lm: num.gt(0, '要大于 0（普通怪都能被浮空）'),
  /** A living person (星屑劫匪, BACKLOG 31): at 0 HP it does not crumble but kneels and gives up (props.json `yieldKneel` s), then goes in a puff of dust. */
  living: z.boolean().optional(),
  /**
   * An elite (星骸魔像, BACKLOG 32): super armor only in its `armor` states (wind-up and attack); a heavy hit during the
   * armored wind-up interrupts it (`brkStun` s of hit-stun, then `brkCd` s before it can be interrupted again).
   */
  elite: z.boolean().optional(), brkStun: opt, brkCd: opt });
/** Each kind's own attacks (the AI looks them up by name). */
const withAttacks = <K extends string>(...names: K[]) =>
  MonsterData.extend({ attacks: z.object(Object.fromEntries(names.map((n) => [n, AttackData])) as Record<K, typeof AttackData>) });
/**
 * How a boss move is carried out (SPEC M2 数据改动): box attack box, dash charge, ring shock ring, lob thrown, marks a row
 * of spots on the ground, beam, roller. logic/boss.ts has an executor for each one in use.
 */
export const BOSS_DO = ['box', 'dash', 'ring', 'lob', 'marks', 'beam', 'roller'] as const;
/** Boss AI states (logic/boss.ts); `armor` lists the ones with super armor. */
export const BOSS_STATES = ['idle', 'walk', 'wind', 'act', 'recover', 'flinch', 'interrupted'] as const;
/**
 * A boss move: an attack plus `do` (executor), `part` (the body part or thing it is done with, docs/ART.md card), `sig`
 * signature move, `rage` only in rage, `weight` chance of being picked among the moves in reach, `freq` the least share of
 * all its wind-ups the walking bot must see; the rest (count, spread, from, marks, step, stagger, safe, safeW, safeNear,
 * range, frees) belong to the executors added with each boss; `col` the colour of a beam or shock ring (default fire red).
 */
const BossAttack = AttackData.extend({
  do: z.enum(BOSS_DO), part: z.string(), sig: z.boolean().optional(), rage: z.boolean().optional(), weight: num.positive(), freq: prob,
  count: opt, spread: opt, from: z.enum(['self', 'hero', 'floor']).optional(), marks: z.array(z.tuple([num, num])).optional(),
  step: opt, stagger: opt, safe: opt, safeW: opt, safeNear: opt, range: opt, frees: z.boolean().optional(), col: Color.optional(),
});
/**
 * One boss (data/bosses.json). HP and attack are its own (no level curve). Hits push it back by `push` /
 * `pushHeavy` (decaying by `pushDecay` per frame, never closer than `pushWall` to a wall); interrupt stun and cooldown
 * `brkStun`/`brkCd` (s); rage multiplies speed and cooldowns. `card`: drawn from its docs/ART.md card (then every move's
 * part is on the card, tests/unit/attacks.test.ts); `body` [width, height]; `weak` [offset forward, height] of the weak
 * spot; `parts` part name → drawn length; `end` light (it is lit up) or yield (it gives up and leaves); `rescues` who the
 * first clear lights up; `skill` the skill the first clear teaches; `captives`, `seat` (later bosses); `colors` palette.
 */
const BossData = z.object({
  /** Its level (BACKLOG 61, SPEC M3.5 1.: the dungeon's entry level + 3). */
  lv: z.number().int().min(1),
  /** HP and attack at its own level (BACKLOG 64); `def` overrides the level curve's physical and magic defense. */
  name: z.string(), hp: num, atk: num, def: num.min(0).optional(), speed: num, gap: num, bars: num, gold: z.tuple([num, num]),
  push: num, pushHeavy: num, pushDecay: num, pushWall: num, brkStun: num, brkCd: num, rageSpeed: num, rageCd: num,
  armor: z.array(z.enum(BOSS_STATES)),
  card: z.boolean(), body: z.tuple([num, num]), weak: z.tuple([num, num]), parts: z.record(z.string(), num),
  end: z.enum(['light', 'yield']), rescues: z.string().nullable(), skill: z.string().min(1).nullable(),
  captives: z.array(z.string()).optional(), seat: z.boolean().optional(),
  /** The person it lights up sits in its cockpit (大工头's 格林, BACKLOG 33): once lit, they climb down and walk out; the machine stays where it fell. */
  pilot: z.boolean().optional(),
  /** Bubble line (data/story.json key) said once when the boss arrives on a first clear (BACKLOG 25). */
  enter: z.string().optional(),
  /** Bubble lines (data/story.json keys) said in order when it is lit up on a first clear; 'hero' lines over the hero (BACKLOG 28). */
  endLines: z.array(z.string()).optional(),
  /** Bubble lines said in order once a yielding boss gets up and runs out of the room (BACKLOG 29). */
  fleeLines: z.array(z.string()).optional(),
  /** Line said over the thing a lit boss leaves on the floor (哈罗德's 图纸) when the hero walks up to it (BACKLOG 30). */
  dropLine: z.string().optional(),
  /** A `seat` boss waits seated until the hero strikes it (BACKLOG 34, 鲍尔): the line it then says, [never sat in the seat, sat in it before]. */
  wake: z.tuple([z.string(), z.string()]).optional(),
  /** Lines said once a yielding boss is out of the room, by the person it `rescues` stepping out from behind the table (BACKLOG 34, 托比), 'hero' lines over the hero. */
  afterLines: z.array(z.string()).optional(),
  colors: z.object({ body: Color, light: Color, dark: Color, accent: Color }).optional(),
  attacks: z.record(z.string(), BossAttack).refine((a) => Object.keys(a).length > 0, '至少要有一招'),
});
/**
 * Absorbing a star core (BACKLOG 24, docs/CLASS.md M2 怎么落地): `lock` s the hero cannot move while the core flies out
 * of the weak spot (`fly` s), circles the hero once (`orbit` s, radius `orbitR`) and sinks into the chest (the rest);
 * a core knocked out of a yielding boss lies `rest` px above the floor until the scene starts; the skill card shows for `card` s; the first cast of the new skill runs at `slow` speed; the training post (`dummy`:
 * body size, distance in front of the hero) stands in the boss room. `trial` (BACKLOG 85): on clearing a room while a
 * skill is still untried (`fresh`), a training post stands `gap` px left of the door (`onClear` false turns it off).
 */
const AbsorbData = z.object({ lock: num.min(0), fly: num.min(0), orbit: num.min(0), orbitR: num, rest: num.min(0), card: num.min(0), slow: num.min(0.05).max(1),
  dummy: z.object({ w: num, h: num, gap: num }), trial: z.object({ onClear: z.boolean(), gap: num }) }).refine((a) => a.fly + a.orbit <= a.lock, 'fly + orbit 不能超过 lock');
/**
 * 修炼场 (BACKLOG 41, SPEC M3 修炼场, dev mode only): the first post stands `start` px in front of the hero, at most
 * `maxPosts` posts, `gap` px apart; timed runs `timers` s (BACKLOG 42); a boss-size post's interrupt stun and cooldown
 * `brkStun` / `brkCd` s; body [w, h] per size; the boss-size post's weak spot [offset forward, height]; a launchable post
 * walks home at `walk` px/s; `hp` the default when a post is switched to a number. `hitBack`: with the hero within `near`
 * px a post swings its arm every `every` s for `atk` attack, one attack per size (they are checked like monster attacks).
 */
export const DOJO_SIZES = ['mob', 'elite', 'boss'] as const;
const DojoData = z.object({ start: num, maxPosts: z.number().int().min(1), gap: num.min(0), timers: z.array(num.positive()).min(1), brkStun: num.min(0), brkCd: num.min(0),
  sizes: z.object({ mob: z.tuple([num, num]), elite: z.tuple([num, num]), boss: z.tuple([num, num]) }), weak: z.tuple([num, num]), walk: num.positive(), hp: num.int().min(1),
  // BACKLOG 55 放怪: put down `at` px in front of the hero, up to `max` at a time, `gap` px apart, kept `margin` px off the left and right walls
  foes: z.object({ at: num.min(0), max: z.number().int().min(1), gap: num.min(0), margin: z.tuple([num.min(0), num.min(0)]) }),
  hitBack: z.object({ every: num.positive(), near: num.positive(), atk: num.min(0), mob: AttackData, elite: AttackData, boss: AttackData }),
  // BACKLOG 42 sequence bot: walk up to within `near` px of the post (standing `stand` px off it, within `depth` px of its row), a press not taken is pressed again after `repress` s; BACKLOG 98 `seq`: each branch's fixed sequence for `npm run balance -- dojo`, at hero level `seqLv`
  bot: z.object({ near: num.positive(), stand: num.min(0), depth: num.positive(), repress: num.positive() }),
  seq: z.object({ blood: z.string().min(1), rune: z.string().min(1), saint: z.string().min(1) }), seqLv: z.number().int().min(1) });
/**
 * data/status.json (BACKLOG 45, 86): seven ailments. `elite` / `boss` multiply the time (slow: its strength), 0 = none; a
 * DoT deals `mult` × attack every `tick` s for `time` s; `vuln` adds to the hero's damage (poison). Slow: layers of `amt`
 * lasting `life` s each, `freezeAt` freezes and clears them (a boss only clears), never below `minClock` (BACKLOG 69).
 * Every `breakAt`-th burn tick puts on break: defenses ×(1 − `def`). `icons` the most icons drawn over a head.
 */
const Tier = { elite: num.min(0).optional(), boss: num.min(0).optional() };
const Dot = z.object({ time: num.positive(), tick: num.positive(), mult: num.min(0), vuln: num.min(0).optional(), ...Tier });
export const StatusData = z.object({
  slow: z.object({ amt: num.min(0).max(1), life: num.positive(), freezeAt: z.number().int().min(1), minClock: num.positive().max(1), ...Tier }),
  freeze: z.object({ time: num.positive(), ...Tier }), bind: z.object({ time: num.positive(), ...Tier }),
  bleed: Dot, burn: Dot.extend({ breakAt: z.number().int().min(1) }), poison: Dot, break: z.object({ time: num.positive(), def: num.min(0).max(1), ...Tier }),
  icons: z.number().int().min(1),
});
/** `matWorth`: one material is worth this × sell[its grade] gold toward an enhance; `matMin[lv]`: the lowest material grade an enhance from +lv takes (BACKLOG 71). */
const EnhanceData = z.object({ cost: num, rates: z.array(prob).min(1), pity: prob, max: num, matWorth: num.positive(), matMin: z.array(num.int().max(4)) })
  .refine((e) => e.matMin.length === e.max, { message: 'matMin needs one grade per enhance level (length = max)' })
  .refine((e) => e.matMin.every((t, i) => i === 0 || t >= e.matMin[i - 1]), { message: 'matMin never goes down' });

const KNOWN = MON_KINDS.join('、');
/** One wave entry: [monster kind, count]. The kind must be one the game can draw and simulate. */
const WaveEntry = z.tuple([z.string(), num.int().min(1)]).superRefine(([kind], ctx) => {
  if (!(MON_KINDS as string[]).includes(kind)) ctx.addIssue({ code: 'custom', message: `里的怪物 ${JSON.stringify(kind)} 不存在（可用：${KNOWN}）` });
});
/** A wave is a list of [monster kind, count]; a room is a list of waves; the last room of a dungeon has the boss. */
const Wave = z.array(WaveEntry).min(1);
/**
 * `boss`: the id of this dungeon's boss (data/bosses.json); monsters take their numbers from their level (growth.json `mon`);
 * `drops.tiers`: the item levels its equipment drops come from (BACKLOG 65).
 */
/**
 * A story prop (BACKLOG 26, SPEC M2 剧情事件): `room` (0-based), `kind`, `x` (and `y`, default props.json `y`).
 * `statue` lights `who` after props.json `hits` hits and plays line `line`; `lock` is smashed by `hits` hits and sets
 * flag `flag`; `seat` sets `flag` once the hero stands in it for `sit` s; `captive` holds `who` until freed (BACKLOG 33).
 */
export const PROP_KINDS = ['statue', 'lock', 'seat', 'captive'] as const;
/** Story flags a lock or a seat can set (state.ts Flags). */
export const PROP_FLAGS = ['cage_broken', 'sat_down'] as const;
const Prop = z.object({ room: num.int().min(0), kind: z.enum(PROP_KINDS), x: num, y: num.optional(), who: z.string().optional(), flag: z.enum(PROP_FLAGS).optional(), line: z.string().optional() })
  .superRefine((p, ctx) => {
    if ((p.kind === 'statue' || p.kind === 'captive') && !p.who) ctx.addIssue({ code: 'custom', message: `的 ${p.kind} 要写 who（是谁）` });
    if ((p.kind === 'lock' || p.kind === 'seat') && !p.flag) ctx.addIssue({ code: 'custom', message: `的 ${p.kind} 要写 flag（记哪个旗标）` });
  });
/**
 * Story prop settings: hits to light or smash, the lighting effect `light` s, walk-out speed, seconds to sit (within `seatDepth` px of the seat's depth), default
 * depth, who opens the forge when lit, body [w, h] per person and for the lock pillar and the seat.
 */
/**
 * Story props (BACKLOG 26) and the end of a boss drawn from its card (BACKLOG 28): `light` the lighting effect and `walk`
 * the walk-out speed are shared by statues and lit bosses; `bossKneel` s from a lit boss falling to its lighting, and
 * how far (px) it sinks when it kneels (its weak spot sinks with it, the star core starts there);
 * `shatter` s a star shade takes to break apart; a yielding boss (BACKLOG 29) kneels at least `yieldKneel` s (and until
 * its `endLines` are said), then runs out to the right at `flee` px/s. `plan` [w, h] of the blueprint a lit boss leaves
 * (BACKLOG 30), whose line plays once the hero is within `planNear` px along the room. A freed captive (BACKLOG 33) hops
 * out of its cart in `hop` s, `hopUp` px high, from sitting `cartUp` px up in it; a pilot climbs down from its
 * `cockpit` [px behind the machine's centre, share of its height up]. 黄铜大厅 (BACKLOG 34): the long table runs `table`
 * [from, to] px right of the seat, the seated boss waits `host` px right of it (struck awake, its first move comes `wakeCd` s later at the earliest), and the person it leaves behind steps out
 * from behind the table `behind` [px right of the hero (kept along the table), depth] and speaks once within `sayNear` px of the hero.
 */
const PropsData = z.object({ hits: num.int().min(1), light: num.min(0), walk: num.min(1), bossKneel: num.min(0), kneelDrop: num.min(0), shatter: num.min(0), yieldKneel: num.min(0), flee: num.min(1), sit: num.min(0), seatDepth: num.min(0), y: num, forge: z.string(), shop: z.string(),
  people: z.record(z.string(), z.tuple([num, num])), hop: num.min(0), hopUp: num.min(0), cartUp: num.min(0), cockpit: z.tuple([num, num]), lock: z.tuple([num, num]), seat: z.tuple([num, num]),
  table: z.tuple([num, num]), host: num, wakeCd: num.min(0), behind: z.tuple([num, num]), sayNear: num.min(0), plan: z.tuple([num, num]), planNear: num.min(0) });
/**
 * 落星镇 picture (BACKLOG 27): window-light tiers as [lit people at least, share of windows lit], 老霍克's patrol
 * [from, to] x, walking speed and how much nearer the viewer his lane is, and the street depth the people stand at.
 */
/** Voices the 落星镇 ambience can play (BACKLOG 35); the synthesis is in src/townAudio.ts. */
export const TOWN_VOICES = ['block', 'anvil', 'bell', 'gear', 'lute', 'hand', 'tin', 'drum'] as const;
/**
 * One ambience layer (people.json `town.sound` → this key): a voice played at `beats` (s) of every `every` s cycle,
 * the first cycle `at` s after the sound starts; `notes` are the pitches (Hz) per beat, `vol` the loudness.
 */
const TownSound = z.object({ voice: z.enum(TOWN_VOICES), every: num.positive(), at: num.min(0), beats: z.array(num.min(0)).min(1),
  notes: z.array(num.positive()).optional(), vol: num.positive().max(1) })
  .refine((p) => p.beats.every((b) => b < p.every), '每拍都要在一圈之内（小于 every）');
const TownData = z.object({ sounds: z.record(z.string(), TownSound), tiers: z.array(z.tuple([num.int().min(0), num.min(0).max(1)])).min(1)
  .refine((t) => t[0]?.[0] === 0 && t.every((r, i) => i === 0 || r[0] > t[i - 1][0]), '要从 0 人开始、人数从小到大排'), patrol: z.tuple([num, num]), walk: num.min(0), y: num, lane: num });
const Dungeon = z.object({
  name: z.string(),
  rooms: z.array(z.array(Wave).min(1)).min(1),
  props: z.array(Prop).optional(),
  /** x of the toppled iron cage drawn behind the boss room (灰烬林, BACKLOG 30). */
  cage: opt,
  boss: z.string(),
  /** Entry level (BACKLOG 61): locked below it; its first-room monsters have it (the second room +1, the boss room +2). `firstExp`: EXP for the first clear, given once at the result. */
  lv: z.number().int().min(1), firstExp: num.min(0),
  /** The item levels this dungeon drops (SPEC M3.5 9.); missing (the data editor): every level there is. */
  drops: z.object({ tiers: z.array(ItemLv).min(1) }).optional(),
});

/**
 * data/growth.json (BACKLOG 61, SPEC M3.5 1., docs/GROWTH.md): the level cap; EXP to go from level L to L+1 is
 * need[0] + need[1] × L + need[2] × L²; a monster gives round(need(its level) ÷ mobDiv), an elite × elite, a boss × boss;
 * a monster `low.from` to `low.zero` − 1 levels below the hero gives (low.zero − d) ÷ (low.zero − low.from + 1) of it, `low.zero` or more below none.
 * `dmg` (BACKLOG 62, SPEC M3.5 3.): main-stat bonus = 1 + stat ÷ mainDiv; defense factor = 1 − def ÷ (def + defK × attacker level);
 * `pctCap` (BACKLOG 68): one 百分比掉血 on an elite or boss takes at most attack × main-stat bonus × pctCap.
 */
const Stats4 = z.object({ str: num, int: num, agi: num, fai: num });
/**
 * A class's main stats (BACKLOG 63, SPEC M3.5 2.): at Lv1 (`base`), added each level (`perLv`), and added each level
 * by a branch once the hero has one (counted over the whole level, from Lv1).
 */
const ClassGrowth = z.object({ base: Stats4, perLv: Stats4, branch: z.record(z.string(), Stats4.partial()) });
/** Result stats from the level and main stats (SPEC M3.5 2.); `enhance`: weapon attack +this per enhance level. */
const Derive = z.object({
  hp: z.object({ base: num, perLv: num, str: num }), mp: z.object({ base: num, perLv: num, int: num }),
  mpRegen: z.object({ base: num, perLv: num }), crit: z.object({ base: num, agi: num }), critDmg: num,
  hit: z.object({ agi: num }), evade: z.object({ agi: num }), enhance: num });
const GrowthData = z.object({ maxLv: z.number().int().min(1),
  exp: z.object({ need: z.tuple([num, num, num]), mobDiv: num.positive(), elite: num.min(0), boss: num.min(0),
    low: z.object({ from: z.number().int().min(1), zero: z.number().int().min(1) }).refine((l) => l.zero > l.from, 'zero 要大于 from') }),
  dmg: z.object({ mainDiv: num.positive(), defK: num.positive(), pctCap: num.positive() }),
  /** BACKLOG 68 (SPEC M3.5 4. and 6.): per point of 信仰, the hero's ailments last `time` longer and hit `power` harder. */
  faith: z.object({ time: num.min(0), power: num.min(0) }),
  /** BACKLOG 69 (SPEC M3.5 6.): a monster hit lands with base + per × (monster hit − hero evade), kept within [min, max]. */
  dodge: z.object({ base: num, per: num.min(0), min: num.min(0).max(1), max: num.min(0).max(1) }).refine((d) => d.min <= d.max, 'min 不能大于 max'),
  /** Monster curves by level L (BACKLOG 64, SPEC M3.5 8.): HP × (hp[0] + hp[1](L − 1)), attack × (atk[0] + atk[1](L − 1)); defense def × L, hit hit[0] + hit[1] × L. */
  mon: z.object({ hp: z.tuple([num.positive(), num.min(0)]), atk: z.tuple([num.positive(), num.min(0)]), def: num.min(0), hit: z.tuple([num, num]) }),
  cls: z.record(z.string(), ClassGrowth),
  derive: Derive,
  grades: z.array(num.positive()).length(5),
  /** BACKLOG 70 (SPEC M3.5 11.): a piece sells for sell[grade] × (1 + ⌊item level ÷ shop.step⌋) gold and breaks into 1 + ⌊item level ÷ shop.step⌋ materials of its grade; 回购 keeps the last shop.keep pieces. */
  sell: z.array(num.positive()).length(5),
  shop: z.object({ step: z.number().int().min(1), keep: z.number().int().min(1) }),
  /** Per slot, each stat is [a, b]: a + b × item level, then × the grade (SPEC M3.5 数据改动). */
  slots: z.record(z.enum(SLOTS), z.partialRecord(z.enum(STAT_KEYS), z.tuple([num, num]))) });

/** Unknown extra keys are allowed (and kept), like before. */
export const GameDataSchema = z.object({
  hero: HeroData,
  moves: z.object({ atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, dash: MoveSpec, air: MoveSpec, back: MoveSpec, roll: MoveSpec }),
  skills: z.record(z.string(), Skill),
  skillbar: SkillBar,
  circles: Circles,
  monsters: z.object({ slime: withAttacks('bite'), skeleton: withAttacks('slash'), imp: withAttacks('throw', 'smash'),
    bandit: withAttacks('club'), gunner: withAttacks('shot', 'butt'), wolf: withAttacks('pounce'),
    clock: withAttacks('drill'), golem: withAttacks('slam', 'rock') }),
  bosses: z.record(z.string(), BossData),
  drops: z.object({ hpPotion: prob, mpPotion: prob, equip: z.object({ mob: EquipDrop, elite: EquipDrop, boss: EquipDrop }) }),
  equipment: z.array(Equip).min(1).refine((a) => !a.length || a.some((e) => e.slot === 'weapon'), '里至少要有一件武器（slot 为 "weapon"）'),
  enhance: EnhanceData,
  dungeons: z.array(Dungeon).min(1),
  absorb: AbsorbData,
  props: PropsData,
  town: TownData,
  dojo: DojoData,
  branches: z.object({ blood: Branch, rune: Branch, saint: Branch }),
  status: StatusData,
  growth: GrowthData,
}).superRefine((d, ctx) => {
  skillChecks(d, ctx); // star cores and the skill bar name skills that exist (BACKLOG 83)
  // Each dungeon names a boss that exists
  d.dungeons.forEach((g, i) => {
    if (!Object.hasOwn(d.bosses, g.boss)) ctx.addIssue({ code: 'custom', path: ['dungeons', i, 'boss'], message: `里的首领 ${JSON.stringify(g.boss)} 不存在（看 bosses 里的编号：${Object.keys(d.bosses).join('、')}）` });
  });
  // An elite has armored states with a wind-up among them, and its interrupt numbers
  for (const [k, m] of Object.entries(d.monsters)) if (m.elite) {
    if (!m.armor?.includes('wind')) ctx.addIssue({ code: 'custom', path: ['monsters', k, 'armor'], message: '精英要在前摇（"wind"）有霸体' });
    for (const f of ['brkStun', 'brkCd'] as const) if (m[f] === undefined) ctx.addIssue({ code: 'custom', path: ['monsters', k, f], message: '精英要写打断硬直和打断冷却' });
  }
  // Props sit in a room that exists; a statue or captive is someone with a body size
  d.dungeons.forEach((g, i) => g.props?.forEach((p, j) => {
    if (p.room >= g.rooms.length) ctx.addIssue({ code: 'custom', path: ['dungeons', i, 'props', j, 'room'], message: `超出了房间数（这座只有 ${g.rooms.length} 间，从 0 数）` });
    if (p.who && !Object.hasOwn(d.props.people, p.who)) ctx.addIssue({ code: 'custom', path: ['dungeons', i, 'props', j, 'who'], message: `里的 ${JSON.stringify(p.who)} 在 props.people 里没有身材` });
  }));
  // Every item level a dungeon drops has equipment (an empty equipment list is already reported above)
  if (!d.equipment.length) return;
  const lvs = new Set(d.equipment.map((e) => e.lv));
  d.dungeons.forEach((g, i) => g.drops?.tiers.forEach((lv, j) => {
    if (!lvs.has(lv)) ctx.addIssue({ code: 'custom', path: ['dungeons', i, 'drops', 'tiers', j], message: `里的档位 Lv${lv} 没有装备（看 equipment 里的 lv）` });
  }));
});

export { SLOTS, MAIN_STATS, STAT_KEYS, RING_STATS } from './gearSchema';
export type Box = z.infer<typeof Box>;
export type HitSpec = z.infer<typeof HitSpec>;
export type AttackData = z.infer<typeof AttackData>;
export type AttackKind = (typeof ATTACK_KINDS)[number];
export type MeleeHit = z.infer<typeof MeleeHit>;
export type WaveSpec = z.infer<typeof WaveSpec>;
export type SlamSpec = z.infer<typeof SlamSpec>;
export type MoveSpec = z.infer<typeof MoveSpec>;
export type SkillSpec = z.infer<typeof Skill>;
export type Way = (typeof WAYS)[number];
export { WAYS };
export type { Equip, Slot, StatKey, MainStat } from './gearSchema';
export type GameData = z.infer<typeof GameDataSchema>;
export type Dungeon = z.infer<typeof Dungeon>;
export type PropData = z.infer<typeof Prop>;
export type PropKind = (typeof PROP_KINDS)[number];
export type BossData = z.infer<typeof BossData>;
export type BossAttack = z.infer<typeof BossAttack>;
export type BossColors = NonNullable<BossData['colors']>;
export type MoveKey = keyof GameData['moves'];
/** A skill id (a key of data/skills.json, BACKLOG 83): skills are known by id, not by the key they sit on. */
export type SkillKey = string;
export type School = (typeof SCHOOLS)[number];
export type BranchId = (typeof BRANCH_IDS)[number];
export type SkillData = z.infer<typeof Skill>;
export type BranchData = z.infer<typeof Branch>;
export type WeaponId = (typeof WEAPONS)[number];
export type WeaponSpec = z.infer<typeof Weapon>;
export type DojoSize = (typeof DOJO_SIZES)[number];
export type DojoData = z.infer<typeof DojoData>;
export type StatusData = z.infer<typeof StatusData>;
export type GrowthData = z.infer<typeof GrowthData>;
export type Ailment = Exclude<keyof StatusData, 'icons'>;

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
