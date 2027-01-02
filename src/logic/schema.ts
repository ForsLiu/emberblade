// Shape of the game data (data/*.json and the in-game editor), as zod schemas, plus Chinese error messages.
import { z } from 'zod';
import { MON_KINDS } from './consts';
import { num, opt, prob, Box, HitSpec, BarrageSpec, BlastSpec, BoltSpec, KnifeSpec, StarSpec, PitSpec, SlitSpec, BallSpec, DartsSpec, SpiritSpec, StrikeSpec, WallSpec, CloudSpec, RainSpec, RainOfSpec, TrapSpec, PortalSpec, TurnSpec, DriftSpec, TradeSpec, ChordSpec, HaltSpec, LobSpec, MachineSpec, OverloadSpec, RallySpec, RingSpec, MeleeHit, WaveSpec, SlamSpec, MoveSpec, GunMoves, MageMoves, KnifeMoves, ShieldMoves, WAYS } from './schemaBase';
import { SLOTS, STAT_KEYS, ItemLv, Equip, EquipDrop, SetData, EpicData, Rain, Orbit, Thunder, Flaw, Drinker, Wolf, Requiem, Sleepless, Thousand, SwordCase, FireTrail, PentThunder, QueenBee, ClockHeart, SixShot, ComeBack, ThreePhase, Rod, ChorusOrb, GuideLamp, Hourglass, Seashell, ShadowFang, DarkAlley, Scorpion, MedicineJar, StarChaser, CastNet, Daybreak, MatinBell, Condemn, EmptyBox, DragonTooth, Kindling, gearChecks } from './gearSchema';
import { BRANCH_IDS, WEAPONS, AMMO, SHAPES, ShapeCore, Branch, HeatCore, ReactCore, BondCore, PastCore, AmmoCore, TwinCore, Weapon } from './branchSchema';
import { PetSpec, Skill, SkillBar, Circles, SCHOOLS, skillChecks } from './skillSchema';
import { TownData } from './townSchema';
import { SfxData } from './sfxSchema';
import { KeysData, keyChecks } from './keysSchema';
import { PadData, padChecks } from './padSchema';
import { MusicData } from './musicSchema';
import { WellData, wellChecks } from './wellSchema';
import { ViewData } from './viewSchema';
import { ATTACK_KINDS, AttackData, BossAttack, BossData, withAttacks } from './monsterSchema';
export { ATTACK_KINDS, BOSS_DO, BOSS_STATES } from './monsterSchema';
export { TOWN_VOICES } from './townSchema';
export { CHANNELS, SFX_NAMES, type Channel, type HeldName, type SfxData, type SfxName, type SfxOpts, type Volumes } from './sfxSchema';
export { AMMO, BRANCH_IDS, SHAPES, WEAPONS } from './branchSchema';
export { SCHOOLS } from './skillSchema';

/** HP, MP, attack, crit and the rest come from the level, the class and the gear (data/growth.json, logic/heroStats.ts). */
const HeroData = z.object({ name: z.string(), walk: num, depthWalk: num, run: num, jump: num,
  /** Invincibility after getting up (s, docs/PILLARS.md 状态提示). */
  getupInv: num,
  /** Longest name the player can pick on 新游戏 (characters, BACKLOG 36). */
  nameMax: z.number().int().min(1),
  /** Character slots on 选择角色 (BACKLOG 60). */
  slots: z.number().int().min(1),
  /** 被看准 (BACKLOG 312, logic/eyed.ts): before a boss, `after` s without a step of his own every blow does `per` more for each second on; the ring to walk out of is `ring` px wide each way, × `deep` up and down. */
  eyed: z.object({ after: num.positive(), per: num.positive(), ring: num.positive(), deep: num.positive().max(1) }).strict(),
  /** Damage taken per mug of ale in the result recap's joke line (at least one mug, docs/STORY.md 结算模板). */
  aleHurt: z.number().positive(),
  /** Test stage (BACKLOG 79): the 修炼场 is open to everyone and 落星镇's 转职 changes branch any time. */
  test: z.boolean() });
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
const Seqs = z.object({ blood: z.string().min(1), rune: z.string().min(1), saint: z.string().min(1) });
const DojoData = z.object({ start: num, maxPosts: z.number().int().min(1), gap: num.min(0), timers: z.array(num.positive()).min(1), brkStun: num.min(0), brkCd: num.min(0),
  sizes: z.object({ mob: z.tuple([num, num]), elite: z.tuple([num, num]), boss: z.tuple([num, num]) }), weak: z.tuple([num, num]), walk: num.positive(), hp: num.int().min(1),
  // BACKLOG 55 放怪: put down `at` px in front of the hero, up to `max` at a time, `gap` px apart, kept `margin` px off the left and right walls
  foes: z.object({ at: num.min(0), max: z.number().int().min(1), gap: num.min(0), margin: z.tuple([num.min(0), num.min(0)]) }),
  /** 出招序列 of a 骑士 (BACKLOG 316, logic/dojoRun.ts): a blow for the raised shield every so many s, so hard, so many s after it went up, by turns. */
  feed: z.object({ every: num.positive(), mult: num.positive(), at: z.array(num.min(0)).min(1) }).strict(),
  hitBack: z.object({ every: num.positive(), near: num.positive(), atk: num.min(0), mob: AttackData, elite: AttackData, boss: AttackData }),
  // BACKLOG 42 sequence bot: walk up to within `near` px of the post (standing `stand` px off it, within `depth` px of its row), a press not taken is pressed again after `repress` s; BACKLOG 98 `seq`: each branch's fixed sequence for `npm run balance -- dojo`, at hero level `seqLv`
  bot: z.object({ near: num.positive(), stand: num.min(0), depth: num.positive(), repress: num.positive(), /** s he walks to and fro for a skill's distance before he casts it from where he is (BACKLOG 340) */ stuck: num.positive(), /** `kite` keeps that far off */ kite: num.positive(), /** … give or take, facing away from it and facing it */ kiteOff: z.tuple([num.positive(), num.positive()]) }),
  seq: z.object({ blood: z.string().min(1), rune: z.string().min(1), saint: z.string().min(1), cannon: z.string().min(1), clock: z.string().min(1), pistol: z.string().min(1), element: z.string().min(1), summon: z.string().min(1), chrono: z.string().min(1), raven: z.string().min(1), venom: z.string().min(1), hunter: z.string().min(1), paladin: z.string().min(1), judge: z.string().min(1), dragon: z.string().min(1) }), /** 占便宜的打法 of a 骑士 (BACKLOG 321, SPEC M11 验收): only 祈祷 and 复苏, never a blow */ seqPray: z.object({ paladin: z.string().min(1) }).strict(), /** 火花 alone at work, he keeps off (BACKLOG 325; held to account in 329) */ seqLeash: z.object({ dragon: z.string().min(1) }).strict(), /** 毒牙, 猎人 (BACKLOG 288, SPEC M10): all the 飞刀 thrown, then only round and round */ seqKite: z.object({ venom: z.string().min(1), hunter: z.string().min(1) }).strict(), seqLv: z.number().int().min(1),
  // BACKLOG 117 `seqAwake`: each branch's sequence after the 镜湖 (open the 觉醒技, a round in its state, the 解放), at `seqAwakeLv`
  seqAwake: z.object({ blood: z.string().min(1), rune: z.string().min(1), saint: z.string().min(1), cannon: z.string().min(1), clock: z.string().min(1), pistol: z.string().min(1), element: z.string().min(1), summon: z.string().min(1), chrono: z.string().min(1), /** BACKLOG 297 */ raven: z.string().min(1), venom: z.string().min(1), hunter: z.string().min(1), /** BACKLOG 335, 336 */ paladin: z.string().min(1), judge: z.string().min(1), /** BACKLOG 337 */ dragon: z.string().min(1) }), seqAwakeLv: z.number().int().min(1),
  // BACKLOG 138 (SPEC M5 11.): `seqDraw` (拔刀术 charged full, for 雷鸣 and 剑术院), `seqBreak` (`wind` waits for the post's wind-up,
  // then a 重击 into it, for 破绽), `seqCrowd` (on `gear.crowd` small posts, for the 5 件 sets and 饿狼); `gear`: the
  // hero level, the weapon's enhance level and the seconds of the equipment table, the base (同档稀有) and which sequence
  // each 史诗 runs (a 通用 one on every branch, a branch's own on that branch); `buffSets`: 5 件 sets whose
  // skill's own hits do not change (血誓部: 暴走 lowers the tied enemies' defense), left out of the per-cast check; `gaps`: px between the posts for one 史诗's row; `boons`: the sequence each 残光 is measured on, with `add` put in after every `every` steps so its action comes up, posts `gap` px apart with `hp` that stand up again (迸光 needs kills), 拔刀术 held `hold` s, `press` what the sim presses between the steps (a 完美格挡 now and then, 攻击 again in a 冲刺斩) (BACKLOG 158)
  seqDraw: Seqs, seqBreak: Seqs, seqCrowd: Seqs, /** `seq` with no roll: 发条师 who never winds a machine (BACKLOG 245) */ seqStill: z.object({ clock: z.string().min(1) }).strict(),
  gear: z.object({ lv: z.number().int().min(1), plus: z.number().int().min(0), seconds: num.positive(), crowd: z.number().int().min(2), buffSets: z.array(z.string()), gaps: z.record(z.string(), num.positive()), boons: z.record(z.string(), z.object({ seq: z.enum(['seq', 'seqAwake', 'seqDraw', 'seqBreak', 'seqCrowd']), add: z.string().optional(), /** a skill of the sequence left out (BACKLOG 279) */ skip: z.string().optional(), every: z.number().int().min(1).optional(), gap: num.positive().optional(), hp: num.positive().optional(), hold: num.positive().optional(), press: z.enum(['guard', 'chain']).optional() }).strict()), epics: z.record(z.string(), z.enum(['seq', 'seqAwake', 'seqDraw', 'seqBreak', 'seqCrowd'])) }),
  // BACKLOG 146 (SPEC M5.5 2.): `npm run balance -- farm` part two guards like a person (`skills.guard.bot`'s chances, not 1 / 1)
  farm: z.object({ guard: z.object({ chance: num.min(0).max(1), bossChance: num.min(0).max(1) }) }) });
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
  freeze: z.object({ time: num.positive(), ...Tier }), bind: z.object({ time: num.positive(), /** s it is written down against whoever it cannot hold (罪状, BACKLOG 322) */ count: num.positive(), ...Tier }),
  bleed: Dot, burn: Dot.extend({ breakAt: z.number().int().min(1) }), poison: Dot, break: z.object({ time: num.positive(), def: num.min(0).max(1), ...Tier }),
  /** 感电 (BACKLOG 252): each blow of the hero's own takes `pct` of what is left as well, every `gap` s at most. */ shock: z.object({ time: num.positive(), pct: prob, gap: num.min(0) }).strict(),
  /** 致盲 (BACKLOG 285, logic/back.ts): it cannot turn; an elite for that share of the time, a boss for `boss` s of it. */ blind: z.object({ time: num.positive(), elite: num.min(0), boss: num.min(0) }).strict(), /** 麻痹 (BACKLOG 295, logic/venomArts.ts): every `mob` s, `elite` s it twitches, staggered for `stun` s; a boss does not */ numb: z.object({ time: num.positive(), mob: num.positive(), elite: num.positive(), stun: num.positive() }).strict(),
  /** 虚弱 (BACKLOG 322): what its blows are × by, a boss's by `boss` */ feeble: z.object({ time: num.positive(), atk: prob, boss: prob }).strict(), /** 恐惧: it stands shaking and does nothing, as with `bind`; `count` as there */ fear: z.object({ time: num.positive(), elite: num.min(0), boss: num.min(0), count: num.positive() }).strict(),
  icons: z.number().int().min(1),
});
/** `lvCost`: the gold price × (1 + lvCost × the weapon's level) (SPEC M5 2.). `matWorth`: one material is worth this × sell[its grade] gold toward an enhance; `matMin[lv]`: the lowest material grade an enhance from +lv takes (BACKLOG 71). */
const EnhanceData = z.object({ cost: num, lvCost: num.min(0), rates: z.array(prob).min(1), pity: prob, max: num, matWorth: num.positive(), matMin: z.array(num.int().max(4)) })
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
/**
 * 审判庭地牢 (BACKLOG 111): a statue may sit on a `throne` (the king, drawn on it) and say several `lines` in order when lit;
 * a captive may be bound on the `scaffold` (玛格, standing on its deck instead of sitting in a cart).
 */
const Prop = z.object({ room: num.int().min(0), kind: z.enum(PROP_KINDS), x: num, y: num.optional(), who: z.string().optional(), flag: z.enum(PROP_FLAGS).optional(), line: z.string().optional(),
  lines: z.array(z.string()).min(1).optional(), throne: z.boolean().optional(), scaffold: z.boolean().optional() })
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
const PropsData = z.object({ hits: num.int().min(1), light: num.min(0), walk: num.min(1), bossKneel: num.min(0), kneelDrop: num.min(0), shatter: num.min(0), yieldKneel: num.min(0), flee: num.min(1),
  /** A boss that stays (BACKLOG 107): within this many px of the room's right end the hero has walked past it. */
  passNear: num.min(0), sit: num.min(0), seatDepth: num.min(0), y: num, forge: z.string(), shop: z.string(),
  people: z.record(z.string(), z.tuple([num, num])), hop: num.min(0), hopUp: num.min(0), cartUp: num.min(0), cockpit: z.tuple([num, num]), lock: z.tuple([num, num]), seat: z.tuple([num, num]),
  /** 审判庭地牢 (BACKLOG 111): the scaffold [w, h] (its deck `deck` px up, where the captive stands) and the king's throne [w, h]. */
  scaffold: z.tuple([num, num]), deck: num.min(0), throne: z.tuple([num, num]),
  /** 观星台 (BACKLOG 119): the 摘星杖 is `len` px long; the hero touches it within `depth` px of its row; it drops `hold` s after it is held out. */
  staff: z.object({ len: num.positive(), depth: num.positive(), hold: num.min(0) }).strict(),
  /** Seconds the camera looks over at someone bound on the scaffold on entering its room (BACKLOG 111 试玩). */
  scaffoldLook: num.min(0),
  table: z.tuple([num, num]), host: num, wakeCd: num.min(0), behind: z.tuple([num, num]), sayNear: num.min(0), plan: z.tuple([num, num]), planNear: num.min(0),
  /** 影子孩子 (BACKLOG 163, logic/shadeKid.ts): its corner [x, y] and body [w, h]; it copies `delay` s late and learns a skill cast within `near` px `act` s into copying it, `need` in all; it stays `life` s, at least `refill` s more after each; it rises, runs and sinks in `rise`, `run` and `sink` s. */
  shade: z.object({ at: z.tuple([num, num]), body: z.tuple([num, num]), near: num.positive(), need: num.int().min(1), life: num.positive(), refill: num.min(0), delay: num.min(0), act: num.min(0), rise: num.positive(), run: num.positive(), sink: num.positive() }).strict() });
const Dungeon = z.object({
  name: z.string(),
  /** Each room's waves; a room may have none (审判庭地牢's 礼拜堂, BACKLOG 111: its door is open on entering), the last (boss) room may not. */
  rooms: z.array(z.array(Wave)).min(1).refine((r) => !r.length || r[r.length - 1].length > 0, '的最后一间（首领房）要有波次'),
  props: z.array(Prop).optional(),
  /** x of the toppled iron cage drawn behind the boss room (灰烬林, BACKLOG 30). */
  cage: opt,
  boss: z.string(),
  /** Entry level (BACKLOG 61): locked below it; its first-room monsters have it (the second room +1, the boss room +2). `firstExp`: EXP for the first clear, given once at the result. */
  lv: z.number().int().min(1), firstExp: num.min(0),
  /** The item levels this dungeon drops (SPEC M3.5 9.); missing (the data editor): every level there is. */
  drops: z.object({ tiers: z.array(ItemLv).min(1) }).optional(),
  /** SPEC M4 2.: the chapter (1, 2, or 3: 终幕; the list keeps them in order) and what else entering needs: 第一章结尾 seen, a master picked, 觉醒, 第二章 beaten. */
  chapter: z.number().int().min(1).max(3).default(1),
  need: z.object({ ch1End: z.literal(true).optional(), branch: z.literal(true).optional(), awakened: z.literal(true).optional(), beat: z.literal(true).optional() }).strict().optional(),
  /** BACKLOG 162: still being built — hidden from players (logic/rooms.ts `shown`); only ?dev and `__game` go in, and its boss is a 星影. The last dungeons of the list only. */
  soon: z.literal(true).optional(),
  /** A story.json line the hero says once on walking into the first room (天洞's hole.in), until 终幕 is over. */
  line: z.string().optional(),
  /** BACKLOG 163: the room (index) the 影子孩子 comes out in once cleared, in the corner far from the door (the door is always on the right). */
  shade: z.object({ room: z.number().int().min(0), side: z.literal('left') }).strict().optional(),
}).refine((d) => !d.shade || (d.shade.room < d.rooms.length - 1 && d.rooms[d.shade.room].length > 0), { path: ['shade'], message: '要放在首领房以前、有波次的一间' });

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
    low: z.object({ from: z.number().int().min(1), zero: z.number().int().min(1) }).refine((l) => l.zero > l.from, 'zero 要大于 from'),
    /** BACKLOG 151 (SPEC M5.5 5.): from level `from` on, each level needs `mul` × the curve's EXP. */
    late: z.object({ from: z.number().int().min(2), mul: num.min(1), per: num.min(0) }) }),
  /** BACKLOG 169 (docs/CLASS.md 终章里的神器和史诗): pieces of grade `grade` and up count as the hero's level, down to a multiple of `step`, from level `from` to `max` (logic/heroStats.ts gearLv). */
  grow: z.object({ grade: z.number().int().min(0).max(4), from: z.number().int().min(1), step: z.number().int().min(1), max: z.number().int().min(1) }).strict().refine((g) => g.max >= g.from, 'max 不能小于 from'),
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
  slots: z.record(z.enum([...SLOTS, /** a 魔法师's weapon (BACKLOG 246) */ 'staff']), z.partialRecord(z.enum(STAT_KEYS), z.tuple([num, num]))) });

/** Unknown extra keys are allowed (and kept), like before. */
/**
 * data/difficulty.json (SPEC M5 2., docs/CLASS.md 难度): per difficulty its tab name, the monsters' and bosses' level
 * bonus and HP, attack and next-move-gap multipliers (wind-ups, warnings, hit boxes and armor never change), gold ×,
 * the 高一档 chance and the 史诗保底 count (BACKLOG 129), and which difficulty must clear a dungeon before this one opens there.
 */
const DIFF_IDS = ['normal', 'adventure', 'king'] as const;
/** One difficulty's drop table (SPEC M5 4.): a normal monster, an elite and a boss. */
const DropTable = z.object({ mob: EquipDrop, elite: EquipDrop, boss: EquipDrop });
const DiffSpec = z.object({ name: z.string().min(1), lv: num.int().min(0), hp: num.positive(), atk: num.positive(), cd: num.positive().max(1), gold: num.positive(), tierUp: prob, pity: num.int().min(1), need: z.enum(DIFF_IDS).optional() });
const DifficultyData = z.object({ normal: DiffSpec, adventure: DiffSpec, king: DiffSpec }).superRefine((d, ctx) => {
  DIFF_IDS.forEach((k, i) => {
    const want = i ? DIFF_IDS[i - 1] : undefined;
    if (d[k].need !== want) ctx.addIssue({ code: 'custom', path: [k, 'need'], message: want ? `要写 "${want}"（先用上一档打通）` : '普通不要写 need' });
  });
});

export const GameDataSchema = z.object({
  hero: HeroData,
  moves: z.object({ atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, dash: MoveSpec, air: MoveSpec, back: MoveSpec, roll: MoveSpec, gunner: GunMoves, mage: MageMoves, assassin: KnifeMoves, knight: ShieldMoves }),
  skills: z.record(z.string(), Skill),
  skillbar: SkillBar, keys: KeysData, pad: PadData,
  circles: Circles,
  monsters: z.object({ slime: withAttacks('bite'), skeleton: withAttacks('slash'), imp: withAttacks('throw', 'smash'),
    bandit: withAttacks('club'), gunner: withAttacks('shot', 'butt'), wolf: withAttacks('pounce'),
    clock: withAttacks('drill'), golem: withAttacks('slam', 'rock'),
    bat: withAttacks('bite'), gargoyle: withAttacks('claw', 'horn'), guard: withAttacks('spear', 'shove'),
    construct: withAttacks('orb', 'punch'), echo: withAttacks('rewind'),
    inquisitor: withAttacks('chain', 'mace'), wraith: withAttacks('claw', 'pool'), beetle: withAttacks('ram'),
    inkshade: withAttacks('double', 'leap') }),
  bosses: z.record(z.string(), BossData),
  drops: z.object({ hpPotion: prob, mpPotion: prob, /** 首领补武器 (BACKLOG 244, logic/weaponFloor.ts) */ weaponFloor: z.object({ below: num.int().positive(), ahead: num.int().min(0) }).strict(), equip: z.object({ normal: DropTable, adventure: DropTable, king: DropTable, dig: DropTable, digDeep: DropTable }) }), // dig, digDeep: 捞星 (SPEC M5.5 数据改动)
  equipment: z.array(Equip).min(1).refine((a) => !a.length || a.some((e) => e.slot === 'weapon'), '里至少要有一件武器（slot 为 "weapon"）'),
  enhance: EnhanceData,
  dungeons: z.array(Dungeon).min(1),
  absorb: AbsorbData,
  props: PropsData,
  town: TownData,
  sfx: SfxData, music: MusicData,
  dojo: DojoData,
  branches: z.object({ blood: Branch, rune: Branch, saint: Branch, cannon: Branch, clock: Branch, pistol: Branch, element: Branch, summon: Branch, chrono: Branch, raven: Branch, venom: Branch, hunter: Branch, paladin: Branch, judge: Branch, dragon: Branch }),
  status: StatusData,
  growth: GrowthData,
  view: ViewData,
  difficulty: DifficultyData,
  sets: z.record(z.string(), SetData),
  epics: z.object({ meteorRain: Rain, orbit: Orbit, thunder: Thunder, flaw: Flaw, bloodDrinker: Drinker, hungryWolf: Wolf, requiemBlade: Requiem, sleepless: Sleepless, thousand: Thousand, swordCase: SwordCase, fireTrail: FireTrail, pentThunder: PentThunder, queenBee: QueenBee, clockHeart: ClockHeart, sixShot: SixShot, comeBack: ComeBack, threePhase: ThreePhase, rod: Rod, chorusOrb: ChorusOrb, guideLamp: GuideLamp, hourglass: Hourglass, seashell: Seashell, shadowFang: ShadowFang, darkAlley: DarkAlley, scorpion: Scorpion, medicineJar: MedicineJar, starChaser: StarChaser, castNet: CastNet, daybreak: Daybreak, matinBell: MatinBell, condemn: Condemn, emptyBox: EmptyBox, dragonTooth: DragonTooth, kindling: Kindling }).catchall(EpicData), // each has its own fields checked (BACKLOG 133–137)
  well: WellData, // 百星井 (SPEC M5.5 3., BACKLOG 147)
}).superRefine((d, ctx) => {
  gearChecks(d, ctx); // 神器 and 史诗 name sets and effects that exist (BACKLOG 128)
  wellChecks(d, ctx); // 百星井's difficulties, drop tables, skills and branches exist (BACKLOG 147)
  skillChecks(d, ctx); // star cores and the skill bar name skills that exist (BACKLOG 83)
  keyChecks(d, ctx); padChecks(d, ctx); // no key or button does two things (BACKLOG 174, 175)
  // Each dungeon names a boss that exists
  d.dungeons.forEach((g, i) => {
    // chapter 1 first, then chapter 2 (SPEC M4 2.: the select screen groups them in this order)
    if (i > 0 && g.chapter < d.dungeons[i - 1].chapter) ctx.addIssue({ code: 'custom', path: ['dungeons', i, 'chapter'], message: '第一章的地下城要排在第二章前面' });
    if (i > 0 && d.dungeons[i - 1].soon && !g.soon) ctx.addIssue({ code: 'custom', path: ['dungeons', i], message: '不能排在还没做完（soon）的地下城后面' });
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

export { SLOTS, MAIN_STATS, STAT_KEYS, RING_STATS, SET_SLOTS, SET_TIERS } from './gearSchema';
export type Box = z.infer<typeof Box>;
export type HitSpec = z.infer<typeof HitSpec>;
export type AttackData = z.infer<typeof AttackData>;
export type AttackKind = (typeof ATTACK_KINDS)[number];
export type MeleeHit = z.infer<typeof MeleeHit>;
export type WaveSpec = z.infer<typeof WaveSpec>;
export type SlamSpec = z.infer<typeof SlamSpec>;
export type LobSpec = z.infer<typeof LobSpec>; export type BlastSpec = z.infer<typeof BlastSpec>; export type BoltSpec = z.infer<typeof BoltSpec>; export type KnifeSpec = z.infer<typeof KnifeSpec>;
export type TrapSpec = z.infer<typeof TrapSpec>; export type RainOfSpec = z.infer<typeof RainOfSpec>; export type StarSpec = z.infer<typeof StarSpec>; export type PitSpec = z.infer<typeof PitSpec>; export type SlitSpec = z.infer<typeof SlitSpec>; export type BallSpec = z.infer<typeof BallSpec>; export type DartsSpec = z.infer<typeof DartsSpec>; export type SpiritSpec = z.infer<typeof SpiritSpec>; export type StrikeSpec = z.infer<typeof StrikeSpec>; export type WallSpec = z.infer<typeof WallSpec>; export type CloudSpec = z.infer<typeof CloudSpec>; export type RainSpec = z.infer<typeof RainSpec>; export type TradeSpec = z.infer<typeof TradeSpec>; export type ChordSpec = z.infer<typeof ChordSpec>; export type HaltSpec = z.infer<typeof HaltSpec>; export type PortalSpec = z.infer<typeof PortalSpec>; export type TurnSpec = z.infer<typeof TurnSpec>; export type DriftSpec = z.infer<typeof DriftSpec>;
export type RallySpec = z.infer<typeof RallySpec>; export type OverloadSpec = z.infer<typeof OverloadSpec>; export type BarrageSpec = z.infer<typeof BarrageSpec>; export type RingSpec = z.infer<typeof RingSpec>;
export type HeatCore = z.infer<typeof HeatCore>; export type ReactCore = z.infer<typeof ReactCore>; export type BondCore = z.infer<typeof BondCore>; export type PastCore = z.infer<typeof PastCore>;
export type MachineSpec = z.infer<typeof MachineSpec>;
export type MoveSpec = z.infer<typeof MoveSpec>;
export type SkillSpec = z.infer<typeof Skill>;
export type Way = (typeof WAYS)[number];
export { WAYS };
export type { RushBack, DragonTooth, Kindling, Cleft, SealStamp, Condemn, EmptyBox, Kegs, Bomblets, Hoard, Sweep, Trail, Plant, Round, Rolls, Equip, Slot, StatKey, MainStat, SetData, EpicData, SetKind, Stomp, Finish, Fan, Burst, Pillar, Rain, Orbit, Thunder, Flaw, Drinker, Wolf, Requiem, Sleepless, Thousand, SwordCase, FireTrail, PentThunder, QueenBee, ClockHeart, SixShot, ComeBack, Melt, Shards, ThreePhase, Rod, OneBig, Drag, ChorusOrb, GuideLamp, Split, Hourglass, Seashell, HookRow, ShadowFang, DarkAlley, Bog, Relapse, Scorpion, MedicineJar, SmallTrap, Kick, StarChaser, CastNet, Spill, Daybreak, MatinBell, Back } from './gearSchema';
export type GameData = z.infer<typeof GameDataSchema>;
export type Dungeon = z.infer<typeof Dungeon>;
export type PropData = z.infer<typeof Prop>;
export type PropKind = (typeof PROP_KINDS)[number];
export type BossData = z.infer<typeof BossData>;
export type DiffId = (typeof DIFF_IDS)[number];
export type DiffSpec = z.infer<typeof DiffSpec>;
export { DIFF_IDS };
export type BossAttack = z.infer<typeof BossAttack>;
export type BossColors = NonNullable<BossData['colors']>;
export type MoveKey = keyof GameData['moves'];
/** A skill id (a key of data/skills.json, BACKLOG 83): skills are known by id, not by the key they sit on. */
export type SkillKey = string;
export type School = (typeof SCHOOLS)[number];
export type BranchId = (typeof BRANCH_IDS)[number];
export type SkillData = z.infer<typeof Skill>;
export type BranchData = z.infer<typeof Branch>;
export type WeaponId = (typeof WEAPONS)[number]; export type AmmoId = (typeof AMMO)[number]; export type ShapeId = (typeof SHAPES)[number]; export type ShapeCore = z.infer<typeof ShapeCore>; export type PetSpec = z.infer<typeof PetSpec>; export type AmmoCore = z.infer<typeof AmmoCore>; export type TwinCore = z.infer<typeof TwinCore>;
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
