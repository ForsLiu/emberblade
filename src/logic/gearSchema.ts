// Equipment data (SPEC M3.5 7., 9.): the nine slots, stat keys, one piece, and how monsters drop pieces.
import { z } from 'zod';
import { num, prob, BlastSpec, Box, MeleeHit } from './schemaBase';
import { BRANCH_IDS } from './branchSchema';
import { CLASSES } from './classes';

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
 * one dungeon (by name) it drops in, wherever else its level drops (BACKLOG 105; nobody uses it since M5, still read).
 * M5 (SPEC M5 3.): `set` the set a 神器 belongs to (data/sets.json), `fx` a 史诗's effect (data/epics.json), `branch`
 * the one branch that can wear it. `cls` (BACKLOG 201): the one class that can hold a weapon.
 */
export const Equip = z.object({ name: z.string(), slot: z.enum(SLOTS), lv: ItemLv, tier: z.number().int().min(0).max(4),
  affix: z.partialRecord(z.enum(STAT_KEYS), num).optional(), ring: z.enum(RING_STATS).optional(), only: z.string().optional(), desc: z.string().optional(),
  set: z.string().optional(), fx: z.string().optional(), branch: z.enum(BRANCH_IDS).optional(), cls: z.string().optional() })
  .refine((e) => (e.slot === 'ring') === (e.ring !== undefined), { message: '戒指要写 ring（cdr、range、dotUp 之一），别的部位不写', path: ['ring'] });
/** Set slots (docs/CLASS.md 套装和专属特效的规则): five armor pieces, or three accessories; the weapon is never in a set. */
export const SET_SLOTS = { armor: ['top', 'bottom', 'head', 'shoes', 'gloves'], acc: ['bracelet', 'necklace', 'ring'] } as const;
/** The piece counts a set of each kind works at (2, 3, 5 armor pieces; 2, 3 accessories). */
export const SET_TIERS = { armor: [2, 3, 5], acc: [2, 3] } as const;
/**
 * One set (data/sets.json, SPEC M5 数据改动): its name, kind, item level, the branch it belongs to, the skill it mostly
 * changes (skill info), the mark colour of its pieces' icons, and what each piece count gives. Only `cd` (a cooldown
 * multiplier, or with 血誓部 the cooldown in seconds) is read by the base (BACKLOG 128); each set's effect is wired up
 * in BACKLOG 131–137, which tighten their own fields.
 */
const pos = num.positive(), span = z.tuple([num.min(0), num.min(0)]).nullable();
/** 巡夜者 5 件 (BACKLOG 131): after 坠星斩 lands, up to `times` stomps within `within` s, each a ring growing to `rings[i].r` over `grow` s from `at` s in. */
export const Stomp = z.object({ within: pos, times: z.number().int().min(1), dur: pos, cancel: pos, armor: span, inv: span, at: num.min(0), bot: z.object({ presses: z.number().int().min(0) }),
  rings: z.array(z.object({ r: pos, mult: pos })).min(1), grow: pos, depth: pos, knock: num, lift: num, stun: num.min(0), /** a 骑士's (BACKLOG 327): no ring but a light along 重锤's crack, from `from` px on as far as `r` */ seam: z.object({ from: num.min(0), top: pos }).strict().optional() })
  .refine((s) => s.rings.length >= s.times, { message: '每一下要有一圈（rings 至少 times 个）' }).refine((s) => s.at + s.grow <= s.dur + 1e-9 && s.cancel <= s.dur, { message: 'at + grow、cancel 不超过 dur' });
/** 灰烬 5 件 (BACKLOG 131): when 旋刃 ends, a pull (`pull.time` s) and then one cut (`box`, at `pull.time`). */
export const Finish = z.object({ pull: z.object({ range: pos, depth: pos, to: num.min(0), time: pos, elite: num.min(0).max(1), boss: num.min(0).max(1) }),
  dur: pos, armor: span, inv: span, box: Box, mult: pos, knock: num, stun: num.min(0), /** how long it holds the game, how hard it shakes it, instead of the last blow's (BACKLOG 309) */ stop: pos.optional(), shake: pos.optional(), /** a 重击 (BACKLOG 327) */ heavy: z.literal(true).optional() }).refine((f) => f.pull.time < f.dur, { message: 'pull.time 要小于 dur' });
/** 黄铜 5 件 (BACKLOG 132): `n` waves, the outer ones drifting `drift` px off the row per px flown, each × `mult`, bursting at the first enemy. */
export const Burst = z.object({ r: pos, top: pos, mult: pos, knock: num, stun: num.min(0) });
export const Fan = z.object({ n: z.number().int().min(1).refine((n) => n % 2 === 1, { message: 'n 要是单数（中间一道直飞）' }), drift: num.min(0), mult: pos, burst: Burst, /** px/s of the balls 散弹 sends (BACKLOG 211) and how far off its row each strikes; a wave has its own */ speed: pos.optional(), depth: pos.optional() });
/** 巡夜者 5 件 on a 枪手 (BACKLOG 211): where a 手雷 went off `n` small ones hop out `hop` px (`air` s), roll `roll` px in `rollTime` s (the third `row` px off the row) and go off `fuse` s after. */
export const Bomblets = z.object({ n: z.number().int().min(1), hop: num.min(0), air: pos, roll: num.min(0), rollTime: pos, fuse: pos, row: num.min(0), /** set off by the hero's own gun: × it (BACKLOG 229) */ shot: pos, /** each one set off so takes this many s off 手雷's cooldown (BACKLOG 244) */ cdCut: num.min(0), ...BlastSpec.shape }).strict().refine((b) => b.air + b.rollTime <= b.fuse + 1e-9, { message: '滚完（air + rollTime）才炸（fuse）' });
/** 晨曦 5 件 (BACKLOG 132): a pillar `at` px ahead, `w` wide and ±`depth` deep, rising over `rise` s while it pulls, then one hit. */
export const Pillar = z.object({ at: num.min(0), w: pos, depth: pos, top: pos, rise: pos, pull: z.object({ range: pos, depth: pos, time: pos, elite: num.min(0).max(1), boss: num.min(0).max(1) }),
  mult: pos, lift: num, stun: num.min(0), heavy: z.boolean(), /** its blow reaches so much farther back than it stands, px (a 刺客's, BACKLOG 291) */ back: pos.optional() }).refine((p) => p.pull.time <= p.rise + 1e-9, { message: 'pull.time 不超过 rise（先拽后挑）' });
/**
 * `waveRange`, `box`: the skill's shock-wave reach and hit box × it (BACKLOG 131); `walk`: the skill walks at × the hero's walk.
 * `range`, `depth`: its wave's reach and depth × it; `reach`: its hits reach forward × it (BACKLOG 132).
 */
/** 血誓部 3 件 (BACKLOG 135): each extra layer of 暴走 × `per` more; each layer lasts × `life`. */
export const Stack = z.object({ per: pos, life: pos });
/** 狼牙 2 件 (BACKLOG 135): every `every` s, each tied enemy loses `pct` of the hero's max HP and the hero gets it. */
export const Sip = z.object({ every: pos, pct: z.number().positive().max(1) });
/**
 * `recast`, `stack`, `linkDef` (血誓部 2, 3, 5 件; `bot.crowd`: the bot casts 暴走 again with that many around); `sip`,
 * `links`, `solo` (狼牙 2, 3 件) (BACKLOG 135).
 */
const BloodBonus = { recast: z.boolean().optional(), stack: Stack.optional(), linkDef: z.boolean().optional(), bot: z.object({ crowd: z.number().int().min(1).optional(), circles: z.number().int().min(1).optional(), reach: pos.optional(), sword: z.array(z.string()).min(1).optional() }).optional(),
  sip: Sip.optional(), links: z.number().int().min(1).optional(), solo: z.number().positive().max(1).optional() };
/**
 * `pop`, `size`, `life`, `all` (守墓人 2, 3, 5 件); `ghost`, `cds` (another skill's cooldown × it), `noBuff`, `next`, `max` (the most stacks: the 5-digit cap, PILLARS)
 * (剑冢 2, 3 件) (BACKLOG 136).
 */
const RuneBonus = { pop: z.object({ mult: pos, knock: num, lift: num.min(0), stun: num.min(0) }).optional(), size: pos.optional(), life: pos.optional(), all: z.boolean().optional(),
  ghost: z.object({ delay: num.min(0), reach: pos, mult: pos, knock: num, stun: num.min(0), box: Box }).optional(), cds: z.record(z.string(), pos.max(1)).optional(),
  noBuff: z.boolean().optional(), next: pos.optional(), max: z.number().int().min(1).optional() };
/**
 * `charge` (拔刀术's charge time × it), `store` (slashes a press puts in the sheath), `back` (剑术院 2, 3, 5 件: a cut back
 * along the way within `window` s of the cut, a `dur` s move with its 霸体 and 无敌 windows; `bot.presses`); `first` (换剑's
 * next move: attack and cast speed + it), `keep`, `dual` (白冠 2, 3 件: the last weapon's mark stays `keep` s; 双刀's second
 * cut `delay` s later × `mult`) (BACKLOG 137).
 */
export const Back = z.object({ within: pos, dur: pos, cancel: pos, armor: span, inv: span, bot: z.object({ presses: z.number().int().min(0), at: num.min(0) }) }).refine((b) => b.cancel <= b.dur, { message: 'cancel 不超过 dur' });
const SaintBonus = { charge: pos.optional(), store: z.number().int().min(1).optional(), back: Back.optional(), first: num.min(0).optional(), keep: pos.optional(), dual: z.object({ delay: pos, mult: pos }).optional() };
/**
 * 重炮手's (BACKLOG 221, logic/cannonGear.ts, heat.ts): `turn`, `pace` (加特林 turns, walks × it), `ember` (its bullets burn from that heat on), `red` (攻城营 2, 3, 5 件:
 * full, `time` s before the lock; the bots let it out with `bot.vent` s left); `again`, `skip` (炮匠 2, 3 件: a second 加农炮 within that long; the shell's hop).
 */
const CannonBonus = { turn: z.literal(true).optional(), pace: pos.optional(), ember: z.object({ from: pos }).strict().optional(), red: z.object({ time: pos, bot: z.object({ vent: pos }).strict() }).strict().optional(),
  again: z.object({ within: pos, /** the second shell heats × it (BACKLOG 229) */ heat: pos.max(1) }).strict().optional(), skip: z.object({ dist: pos, time: pos, mult: pos }).strict().optional() };
/**
 * 发条师's (BACKLOG 222, logic/clockGear.ts): `spring` (every machine's spring × it), `crumbs` (发条工坊 3, 5 件: where a 发条兵 went off `n` little ones land `hop` px
 * off after `air` s, each with this blast); `windReach`, `legs` (钥匙串 2, 3 件: 上发条 from that far; a 炮台 walks after the hero, to within `near` px).
 */
const ClockBonus = { spring: pos.optional(), crumbs: z.object({ n: z.number().int().min(1), hop: num.min(0), air: pos, ...BlastSpec.shape }).strict().optional(),
  windReach: pos.optional(), legs: z.object({ speed: pos, near: pos }).strict().optional() };
/**
 * 双枪客's (BACKLOG 223, logic/pistolGear.ts): `volley` (荒野 3 件: at a 换弹 a bullet of the new kind at the nearest within `reach` px, one each `every` s at most),
 * `spin` (5 件: 换弹 in the middle of 枪舞, each kind `more` s longer; the bots `bot.gap` s apart); `ace`, `encore` (赌徒 2, 3 件: the first shot out of a full 弹巢 a crit; 致命一枪 aimed full that fells is ready again).
 */
const PistolBonus = { volley: z.object({ every: pos, reach: pos, mult: pos, speed: pos, depth: pos, top: pos, knock: num, stun: num.min(0) }).strict().optional(),
  spin: z.object({ more: pos, bot: z.object({ gap: pos }).strict() }).strict().optional(), ace: z.literal(true).optional(), encore: z.literal(true).optional() };
/**
 * 魔法师's (BACKLOG 256, logic/mageSets.ts). `Hoard` (巡夜者 5 件): 引星 held `at` s into it, for `full` s at most, walking at `walk` × the hero's walk, its spot moved `aim` px/s; let go it strikes
 * × `mult` and as wide × `r`, from nothing to full (`bot.full`: how full the bots let it get). `Sweep` (灰烬 5 件): 扫光 once round the hero in `time` s, as far as `r`, striking every `every` s whoever it has
 * just passed, `hits` times each at most. `Trail` (黄铜 5 件): `n` balls of fire along 闪现's way in place of its burst, one every `every` s.
 */
const pair = z.tuple([pos, pos]).refine(([a, b]) => a <= b, { message: '从小到大' });
export const Hoard = z.object({ at: num.min(0), full: pos, walk: num.min(0), aim: pos, mult: pair, r: pair, bot: z.object({ full: num.min(0).max(1) }).strict() }).strict();
export const Sweep = z.object({ time: pos, every: pos, hits: z.number().int().min(1), r: pos, yScale: pos.max(1), mult: pos, /** hit-stop of each strike, s: none, or the light would go round in jerks */ stop: num.min(0), /** that of the first on each enemy, s (BACKLOG 275) */ first: num.min(0), /** a bot uses it with an enemy within this share of `r` */ bot: z.object({ within: pos.max(1) }).strict() }).strict().refine((s) => s.every * s.hits * 2 < s.time, { message: '一圈要比一个敌人挨的几跳长得多' });
/** `first`: s till the one where he set off goes, the others `every` s after one another. */
export const Trail = z.object({ n: z.number().int().min(2), first: num.min(0), every: pos, blast: BlastSpec }).strict();
const MageBonus = { hoard: Hoard.optional(), sweep: Sweep.optional(), trail: Trail.optional(), /** 闪现 goes × it (黄铜 3 件) */ dist: pos.optional() };
/**
 * 元素师's (BACKLOG 266, logic/elementGear.ts): `react` (天气房 3 件: reactions as wide × it), `melt` (5 件: fire on his own wall: steam `wide` px from where it stood towards the enemies, 冰墙's cooldown `wallCd` s shorter (BACKLOG 279), for `time` s, a tick each `every` s),
 * `shards` (5 件: thunder on it: `n` pieces to either side, one a row); `more`, `chain` (三色 2, 3 件: so many more bolts of 雷击; the kth reaction of a cast × 1 + `chain` (k − 1)).
 */
export const Melt = z.object({ time: pos, every: pos, mult: pos, wide: pos, top: pos, wallCd: num.min(0) }).strict();
export const Shards = z.object({ n: z.number().int().min(1), speed: pos, range: pos, depth: pos, top: pos, mult: pos, knock: num, stun: num.min(0), stop: num.min(0) }).strict();
const ElementBonus = { react: pos.optional(), melt: Melt.optional(), shards: Shards.optional(), more: z.number().int().min(1).optional(), chain: pos.optional() };
/**
 * 召唤师's (BACKLOG 267, logic/summonGear.ts): `hold` (立约人 2 件: a 精灵's share of the MP × it), `one` (5 件: `n` of a kind are one that strikes × `mult`, is drawn and reaches `big` × as large, its line `half` px wider);
 * `bond` (音叉 2 件: 共鸣's own `up` instead), `drag` (3 件: a sweep takes whom it strikes along for `time` s, then not for `rest` s; an elite `elite` of the way).
 */
export const OneBig = z.object({ n: z.number().int().min(2), mult: pos, half: pos, big: pos }).strict();
export const Drag = z.object({ time: pos, rest: pos, elite: num.min(0).max(1) }).strict();
const SummonBonus = { hold: pos.max(1).optional(), one: OneBig.optional(), bond: pos.optional(), drag: Drag.optional() };
/**
 * 奇术师's (BACKLOG 268, logic/chronoGear.ts): `self` (钟楼 3 件: a 旧我's `mult` instead of the branch's, in 时空回廊 `corridor` instead of its own), `split` (5 件: what goes through a 传送门 comes
 * out as two, × `mult` each, `slant` px up or down the room for each px on; what flies starts `gap` px off its row); `book` (怀表 2 件: 时停's book `time` s longer, settled `more` higher), `undo` (3 件: 逆转 pressed again `within` s undoes it).
 */
export const Split = z.object({ mult: pos, slant: pos, gap: num.min(0) }).strict();
const ChronoBonus = { self: z.object({ mult: pos, corridor: pos }).strict().optional(), split: Split.optional(), book: z.object({ time: pos, more: pos }).strict().optional(), undo: z.object({ within: pos }).strict().optional() };
/**
 * 刺客's (BACKLOG 291, logic/knifeSets.ts). `Plant` (巡夜者 5 件): `n` knives of a 甩刀 stay in the floor `time` s; pressed again (`call`) they are off one every `gap` s, each `fly` s on its way to his hand, `hit` once
 * a call for whoever is within `depth` of one's way and lower than `top`. `Round` (灰烬 5 件): 乱刺 once round the nearest, `off` px from its side, as deep as `yScale` of that, `see` px farther off his row than it strikes at most;
 * the finisher `after` s behind the last of the many. `Rolls` (黄铜 5 件): `n` 烟雾弹 rolled out, `step` px apart, one going off every `every` s, each × `mult`; a bot uses it with somebody within `bot.near` px of one and `bot.line` of the row.
 */
export const Plant = z.object({ n: z.number().int().min(2), time: pos, gap: num.min(0), fly: pos, depth: pos, top: pos, call: z.object({ t: num.min(0), dur: pos, cancel: pos }).strict(),
  hit: z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0), coat: z.number().int().min(1).optional() }).strict() }).strict();
export const Round = z.object({ off: pos, yScale: pos.max(1), see: num.min(0), after: num.min(0) }).strict();
export const Rolls = z.object({ n: z.number().int().min(2), step: pos, every: pos, mult: pos, bot: z.object({ near: pos, line: pos }).strict() }).strict();
/**
 * 影舞者's (BACKLOG 300, logic/ravenGear.ts): `stab` (鸦羽 3 件: 背刺's own `up` instead), `row` (5 件: 锁链钩 takes a whole row; the small ones it hauls stand `gap` px behind one another before him, the
 * `most` nearest of them, any others with the last, and stare `stare` s, their backs to him); `pass` (断链 2 件: 缚链's own `share` instead), `marks` (3 件: so many 影印 at once).
 */
export const HookRow = z.object({ stare: pos, gap: num.min(0), most: z.number().int().min(1) }).strict();
const RavenBonus = { stab: pos.optional(), row: HookRow.optional(), pass: pos.max(1).optional(), marks: z.number().int().min(1).optional() };
/**
 * 毒牙's (BACKLOG 301, logic/venomGear.ts): `bog` (5 件: where a 烟雾弹 goes off a bog of `r` px lies `time` s,
 * `coat` layers each `every` s on whoever stands in it; a 引爆 blows it up, `hit` once however many of them one stands in; a bot lays one with somebody within `bot.near` px of him and none there for `bot.left` s more);
 * `settle` (五味 2 件: 引爆's own `more` instead), `relapse` (3 件: all five anew on whoever had them all, `coat` layers, the same one every `gap` s at most).
 */
export const Bog = z.object({ r: pos, yScale: pos.max(1), top: pos, time: pos, every: pos, coat: z.number().int().min(1), bot: z.object({ near: pos, left: num.min(0) }).strict(), hit: z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0) }).strict() }).strict();
export const Relapse = z.object({ coat: z.number().int().min(1), gap: num.min(0) }).strict();
const VenomBonus = { bog: Bog.optional(), settle: pos.optional(), relapse: Relapse.optional() };
/**
 * 猎人's (BACKLOG 302, logic/hunterGear.ts): `prey` (灰林猎人 3 件: how many times as hard a trap bites the 猎物 instead of the branch's `trap`), `small` (5 件: where each arrow of a 箭雨 comes down a small trap, open `set` s later,
 * there `time` s in all; whoever comes within `reach` px: `hit`, held `hold` s); `arrow` (诱饵 2 件: the branch's own `arrow` instead), `kick` (3 件: a 前滚翻 within `near` px of a trap sends it `dist` px on in `fly` s; a bot does so with
 * one at most `bot.at` px ahead of him and whom he fights no less than `bot.from` px beyond it).
 */
export const SmallTrap = z.object({ set: num.min(0), time: pos, reach: pos, hold: pos, hit: z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0), flash: num.min(0) }).strict() }).strict();
export const Kick = z.object({ near: pos, dist: pos, fly: pos, bot: z.object({ at: pos, from: num.min(0) }).strict() }).strict();
const HunterBonus = { prey: pos.optional(), small: SmallTrap.optional(), arrow: pos.optional(), kick: Kick.optional() };
/**
 * 骑士's (BACKLOG 327, logic/shieldSets.ts): `crack` (巡夜者 3 件: 重锤's crack × it); `push`, `ramWall` (黄铜 2, 3 件: how far 冲锋 goes, how hard it is into the wall, × it), `kegs` (5 件: `n` go off on the
 * shield, `at` px before him, one each `time` s and `dist` px; as he comes to a stop behind the last whoever is on the shield is thrown off it: `last`).
 */
export const Kegs = z.object({ n: z.number().int().min(2), time: pos, dist: pos, at: num.min(0), last: z.object({ knock: num.min(0), stun: pos }).strict(), blast: BlastSpec }).strict();
const ShieldBonus = { crack: pos.optional(), push: pos.optional(), ramWall: pos.optional(), kegs: Kegs.optional() };
/**
 * 圣骑士's (BACKLOG 338, logic/paladinGear.ts): `prayEvery` (晨祷 3 件: s from one stage of 祈祷 to the next instead of the skill's own), `veil` (5 件: 祈祷 up to all the stages brings a 圣光护盾, one in `every` s);
 * `stay` (烛台 2 件: s a stage of 圣能 stays instead of the branch's own), `spill` (3 件: what 复苏 gave over a full bar bursts as he lets go, × `per` for each 1 % of his life, within `r` px).
 */
export const Spill = z.object({ r: pos, yScale: pos.max(1), top: pos, per: pos, hit: z.object({ knock: num, stun: num.min(0), stop: num.min(0) }).strict() }).strict();
const PaladinBonus = { prayEvery: pos.optional(), veil: z.object({ every: pos }).strict().optional(), stay: pos.optional(), spill: Spill.optional() };
const KnifeBonus = { plant: Plant.optional(), round: Round.optional(), rolls: Rolls.optional(), ...RavenBonus, ...VenomBonus, ...HunterBonus };
/**
 * 惩戒骑士's (BACKLOG 339, logic/judgeGear.ts): `sinUp` (铁律 3 件: each 罪状 is so much more dealt instead of the branch's own), `fill` (5 件: 处刑 that fells puts so much into the 罪匣 instead of its own, once), `cleft` (the floor
 * splits `len` px on from `from` px before him, the split running at `speed`; whoever is on it, within `deep` px of its row, has `k` of the 处刑 with his own 罪状); `burnK` (判词 2 件: a tick of 灼罪 × this), `stamp` (3 件: 化身 brings a ring, `marks` written down on whom it strikes).
 */
export const Cleft = z.object({ from: num.min(0), len: pos, deep: pos, top: pos, speed: pos, k: pos, hit: z.object({ knock: num, stun: num.min(0), stop: num.min(0) }).strict() }).strict();
const RingHit = z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0), flash: num.min(0) }).strict();
export const SealStamp = z.object({ r: pos, yScale: pos.max(1), top: pos, marks: z.array(z.enum(['feeble', 'fear'])).min(1), hit: RingHit }).strict();
const JudgeBonus = { sinUp: pos.optional(), fill: pos.optional(), cleft: Cleft.optional(), burnK: pos.optional(), stamp: SealStamp.optional() };
/**
 * 龙骑士's (BACKLOG 340, logic/dragonGear.ts): `fire` (红鳞 3 件: a tick of her fire × this), `rushBack` (5 件: a 完美举盾, and the next 龙突 `within` s goes there and back, each way × `mult`: it turns at `turn` s of the move; as his 伙伴 she leaps
 * once more, `past` px out beyond and back in `fly` s; as his shield her head takes hold of them, `bite`, and he backs off with them, an elite `elite` of the way); `ride` (缰绳 2 件: with wings and on her back he goes × this), `fall` (俯冲's ring, 践踏 × this),
 * `freeArt` (3 件: the first 龙技 `within` s of a 换形 does not cool down, one in `every` s).
 */
export const RushBack = z.object({ within: pos, mult: pos, turn: z.object({ ward: pos, drill: pos, wing: pos, mount: pos }).strict(), leap: z.object({ fly: pos, past: pos }).strict(),
  bite: z.object({ dur: pos, cancel: pos, armor: z.tuple([num, num]), lunge: z.tuple([num, num, num]), elite: num.min(0).max(1), hit: MeleeHit }).strict() }).strict();
const DragonBonus = { fire: pos.optional(), rushBack: RushBack.optional(), ride: pos.optional(), fall: pos.optional(), freeArt: z.object({ within: pos, every: pos }).strict().optional() };
const Bonus = z.looseObject({ ...ShieldBonus, ...PaladinBonus, ...JudgeBonus, ...DragonBonus, ...KnifeBonus, ...MageBonus, ...ElementBonus, ...SummonBonus, ...ChronoBonus, ...BloodBonus, ...RuneBonus, ...SaintBonus, ...CannonBonus, ...ClockBonus, ...PistolBonus, cd: num.min(0).optional(), waveRange: pos.optional(), box: pos.optional(), walk: pos.optional(), stomp: Stomp.optional(), finish: Finish.optional(),
  range: pos.optional(), depth: pos.optional(), reach: pos.optional(), /** `blast`: 手雷's radius × it (BACKLOG 211) */ blast: pos.optional(), bomblets: Bomblets.optional(), fan: Fan.optional(), pillar: Pillar.optional() });
const Bonuses = z.partialRecord(z.enum(['2', '3', '5']), Bonus);
export const SetData = z.object({ name: z.string().min(1), kind: z.enum(['armor', 'acc']), lv: ItemLv, branch: z.enum(BRANCH_IDS).optional(), skill: z.string().min(1),
  mark: z.string().regex(/^#[0-9a-f]{6}$/i), /** a point of this in the middle of the mark (BACKLOG 222: 发条工坊's ivory is 晨曦's too) */ pip: z.string().regex(/^#[0-9a-f]{6}$/i).optional(), bonus: Bonuses,
  /** What a 通用 set changes when another class wears it (classes.json id, BACKLOG 201); left out: `skill` and `bonus`. */
  byCls: z.record(z.string(), z.object({ skill: z.string().min(1).optional(), /** in place of `skill`: a move of the class's own that is none (BACKLOG 327) */ move: z.enum(['dash']).optional(), bonus: Bonuses }).strict().refine((x) => (x.skill === undefined) !== (x.move === undefined), { message: 'skill 和 move 要正好写一个' })).optional() })
  .superRefine((s, ctx) => {
    const want = SET_TIERS[s.kind].map(String);
    for (const [at, b] of [[[], s.bonus], ...Object.entries(s.byCls ?? {}).map(([c, x]) => [['byCls', c], x.bonus])] as [string[], object][]) if (Object.keys(b).sort().join() !== want.join()) ctx.addIssue({ code: 'custom', path: [...at, 'bonus'], message: `要按件数写 ${want.join('、')}（${s.kind === 'armor' ? '防具套' : '首饰套'}）` });
  });
/**
 * One 史诗's effect (data/epics.json): `on` the player action it hangs on (收招, 蓄满, 打断成功, 打中带来的回血, 放阵, 降灵,
 * 换剑后第一招), `skip` the skills whose 收招 does not count, `skills` the skills it changes itself (their skill info gets
 * its line: 雷鸣's 拔刀术, 饿狼's 夺血, 千刃's 剑光). The rest are its own numbers (BACKLOG 133–137).
 */
export const EpicData = z.looseObject({ on: z.enum(['end', 'charged', 'break', 'heal', 'circle', 'possess', 'swap']).optional(), skip: z.array(z.string()).optional(), skills: z.array(z.string()).optional(), /** BACKLOG 169: the skills its effect hangs on, only for the info's 不在技能栏 line (else `skills`). */ hang: z.array(z.string()).min(1).optional(),
  /** BACKLOG 212: what it hangs on for another class (惊雷: 手雷 in place of 拔刀术), and how hard it strikes there (BACKLOG 229). */ byCls: z.record(z.string(), z.object({ skills: z.array(z.string()).min(1), mult: pos.optional() }).strict()).optional() });
/** 流星雨 (BACKLOG 133): `n` swords landing one by one over `time` s, from `from` to `to` px in front and within ±`depth` of the row; each strikes a round of radius `r`. */
export const Rain = EpicData.extend({ on: z.literal('end'), n: z.number().int().min(1), from: num.min(0), to: pos, depth: num.min(0), time: pos, r: pos, mult: pos, lift: num.min(0), stun: num.min(0) })
  .refine((e) => e.from <= e.to, { message: 'from 不大于 to（从近到远）' });
/** 回旋 (BACKLOG 133): a blade going round the hero `laps` times (several at once start `apart` degrees from each other) (an ellipse of radius `r` and depth `depth`, `lap` s a lap), each lap striking each enemy it passes once. */
export const Orbit = EpicData.extend({ on: z.literal('end'), apart: num.min(0).max(360), r: pos, depth: pos, laps: z.number().int().min(1), lap: pos, mult: pos, knock: num, stun: num.min(0) });
/** 雷鸣 (BACKLOG 134; `bot.full`: the bots charge 拔刀术 full with it in hand, BACKLOG 138): at a full charge of one of `skills`, a bolt (`mult`, `stun`) on the nearest enemy within `range` px in front and ±`depth` of the row; 雷印 for `mark.time` s, its next hit launching `mark.lift`. */
export const Thunder = EpicData.extend({ on: z.literal('charged'), skills: z.array(z.string()).min(1), range: pos, depth: pos, mult: pos, stun: num.min(0), mark: z.object({ time: pos, lift: pos }), bot: z.object({ full: z.boolean() }).optional() });
/**
 * 破绽 (BACKLOG 134): the attack chain × `atk`; an interrupt brings a `mult` hit (`stun`; its gash drawn `gash` s) and a `ring` (radius `r`, depth `depth`) on the others.
 * `num` (BACKLOG 145, docs/ART.md 伤害数字 重创): the 重创's number × `scale`, a `mark` px slanted gash on its left, held `hold` s before it floats; "打断！" `brkUp` px higher.
 */
export const Flaw = EpicData.extend({ on: z.literal('break'), atk: pos.max(1), mult: pos, stun: num.min(0), gash: pos, /** how long 冷枪's hole and 哑钟's ripples show, s (BACKLOG 212, 257) */ hole: pos, num: z.object({ scale: pos, mark: pos, hold: num.min(0), brkUp: num.min(0) }).strict(), ring: z.object({ r: pos, depth: pos, mult: pos, knock: num.min(0), stun: num.min(0) }) });
/** 饮血者 (BACKLOG 135): every `every`-th heal a hit brings, a ring of radius `r` and depth `depth` around the hero. */
export const Drinker = EpicData.extend({ on: z.literal('heal'), every: z.number().int().min(1), r: pos, depth: pos, mult: pos, knock: num, stun: num.min(0) });
/**
 * 饿狼 (BACKLOG 135): 夺血 grabs the nearest `grab` in its box, its depth × `depth`; a boss caught counts as `boss` (BACKLOG 145).
 * The bots cast it with `bot.crowd` or more in reach (so counted) under `bot.below` of max HP (1: whatever the HP, BACKLOG 145).
 */
export const Wolf = EpicData.extend({ skills: z.array(z.string()).min(1), grab: z.number().int().min(1), depth: pos, boss: z.number().int().min(1), bot: z.object({ crowd: z.number().int().min(1), below: pos.max(1) }) });
/** 镇魂 (BACKLOG 136): a small ghost a circle laid, `life` s, striking the hero's foe every `every` s with `box`. */
export const Requiem = EpicData.extend({ on: z.literal('circle'), life: pos, every: pos, box: Box, mult: pos, knock: num, stun: num.min(0), sight: pos, speed: pos, stand: pos });
/** 千刃 (BACKLOG 137): a wave of one of `skills` goes out as `split` waves, the outer ones drifting `drift` px off the row per px flown, each × `mult`. */
export const Thousand = EpicData.extend({ skills: z.array(z.string()).min(1), split: z.number().int().min(1).refine((n) => n % 2 === 1, { message: 'split 要是单数（中间一道直飞）' }), drift: num.min(0), mult: pos });
/** 剑匣 (BACKLOG 137): the first hit of the first move after 换剑 brings `n` flying swords (`awake` in 剑域). */
export const SwordCase = EpicData.extend({ on: z.literal('swap'), n: z.number().int().min(1), awake: z.number().int().min(1) });
/** 焚城 (BACKLOG 221): the floor `from` to `to` px in front of one of `skills` burns `life` s; who stands on it (±`depth` of the row, under `top` px) is set burning every `every` s. */
export const FireTrail = EpicData.extend({ skills: z.array(z.string()).min(1), from: num.min(0), to: pos, depth: pos, top: pos, life: pos, every: pos });
/** 闷雷 (BACKLOG 221): for `hold` s after a 排热冲击 of share h, the next of `skills` × (1 + `mult` h), its blast or depth × (1 + `size` h). */
export const PentThunder = EpicData.extend({ skills: z.array(z.string()).min(1), hold: pos, mult: pos, size: pos });
/** 蜂后 (BACKLOG 222): each machine set down brings `n` little 旋翼蜂, on a ring of `r` px `z` up for `life` s, one shot each `every` s at most after the hero's own hits. */
export const QueenBee = EpicData.extend({ skills: z.array(z.string()).min(1), n: z.number().int().min(1), life: pos, r: pos, z: pos, spin: num, every: pos, mult: pos, knock: num, stun: num.min(0) });
/** 发条心 (BACKLOG 222): `after` s after 齐射 every machine in it goes once more, × `mult`. */
export const ClockHeart = EpicData.extend({ skills: z.array(z.string()).min(1), after: pos, mult: pos });
/** 六响 (BACKLOG 223): each `n`th bullet of the hero's own is a big one, × `mult`, through everybody and out of the picture. */
export const SixShot = EpicData.extend({ n: z.number().int().min(2), mult: pos, speed: pos, depth: pos, top: pos, knock: num, stun: num.min(0) });
/** 回头客 (BACKLOG 223): a bullet that flew turns (`turn` s) where it ended and flies back to the hero, × `mult`; gone after `life` s at the latest. */
export const ComeBack = EpicData.extend({ mult: pos, turn: pos, speed: pos, knock: num, stun: num.min(0), life: pos });
/** 三相 (BACKLOG 266): each `every`th of an 元素师's own 元素 skills brings all three marks. */
export const ThreePhase = EpicData.extend({ every: z.number().int().min(2) });
/** 避雷针 (BACKLOG 266): a rod for `life` s in the head of whoever reacted; each skill a bolt of `hit` on each, `gap` s apart at least. */
export const Rod = EpicData.extend({ life: pos, gap: pos, hit: z.object({ mult: pos, stop: num.min(0), flash: num.min(0), light: z.literal(true) }).strict() });
/** 共鸣宝珠 (BACKLOG 267): lines `wide` × as wide; each skill a blow of `hit` within `r` px (`yScale` of it up and down the room, under `top`) of every crossing. */
export const ChorusOrb = EpicData.extend({ wide: pos, r: pos, yScale: pos, top: pos, hit: z.object({ mult: pos, stop: num.min(0), flash: num.min(0), light: z.literal(true) }).strict() });
/** 引路灯 (BACKLOG 267): every `every`th sweep (`low`th with less than `under` of the HP left), counted `gap` s apart at least, gives back `heal` of the most HP. */
export const GuideLamp = EpicData.extend({ every: z.number().int().min(1), low: z.number().int().min(1), under: pos.max(1), gap: pos, heal: pos.max(1) });
/** 倒悬沙漏 (BACKLOG 268): 逆转's cooldown × `cd`; the first skill `within` s after one goes on none. */
export const Hourglass = EpicData.extend({ skills: z.array(z.string()).min(1), cd: pos.max(1), within: pos });
/** 回音 (BACKLOG 268): a 大飞弹 leaves a 旧我 too; those of a skill a full 水晶 paid for strike × `mult`. */
export const Seashell = EpicData.extend({ mult: pos });
/** 影之牙 (BACKLOG 300): `after` s after a 背刺 his shadow stabs once more, the same enemy every `gap` s at most. */
export const ShadowFang = EpicData.extend({ after: num.min(0), gap: pos, hit: z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0), flash: num.min(0) }).strict() });
/** 无灯巷 (BACKLOG 300): one of `skills` that fells somebody is back at once and leaves an 影印 there. */
export const DarkAlley = EpicData.extend({ skills: z.array(z.string()).min(1) });
/** 蝎尾 (BACKLOG 301): every `every`th blow of the 普攻 that lands puts on one of the five 异常 it has not got. */
export const Scorpion = EpicData.extend({ every: z.number().int().min(2) });
/** 药罐子 (BACKLOG 301): off everybody a 引爆 (`skills`) strikes a pearl for each 异常 of its own, each to somebody else within `reach` px (`yScale` of it up and down the room), `fly` s on its way: `hit`, and that one is on. */
export const MedicineJar = EpicData.extend({ skills: z.array(z.string()).min(1), reach: pos, yScale: pos.max(1), fly: pos, hit: z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0), flash: num.min(0) }).strict() });
/** 追星 (BACKLOG 302): one of `skills` let go is `n` arrows, each × `mult`, at `speed` px/s for `range` px, `depth` px either side of their way and under `top` px, turning `turn` degrees a second after the 猎物; `fan` degrees between them as they set off, `plain` with no 猎物. */
export const StarChaser = EpicData.extend({ skills: z.array(z.string()).min(1), n: z.number().int().min(2), mult: pos, speed: pos, range: pos, turn: pos, fan: num.min(0), plain: num.min(0), depth: pos, top: pos });
/** 罗网 (BACKLOG 302): one of `skills` shut on somebody: `hit` on the small ones and the elites within `r` px (`yScale` of it up and down the room), held `hold` s (an elite less, data/status.json `bind`). */
export const CastNet = EpicData.extend({ skills: z.array(z.string()).min(1), r: pos, yScale: pos.max(1), hold: pos, hit: z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0) }).strict() });
/** 曙光 (BACKLOG 338): each stage of 圣能 put on brings a column of light down on the nearest within `near` px (nobody: `side` px before him), several `gap` s apart: `hit` within `r` px (`yScale` of it up and down the room) under `top`. */
export const Daybreak = EpicData.extend({ /** so many at most till he lands a blow of his own */ most: z.number().int().min(1), near: pos, gap: pos, side: num.min(0), r: pos, yScale: pos.max(1), top: pos, hit: z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0), flash: num.min(0) }).strict() });
/** 晨钟 (BACKLOG 338): a 完美举盾 is a stage of 圣能 more and a ring of its sound: `hit` within `r` px. */
export const MatinBell = EpicData.extend({ r: pos, yScale: pos.max(1), top: pos, hit: z.object({ mult: pos, knock: num, stun: num.min(0), stop: num.min(0), flash: num.min(0) }).strict() });
/** 判罪 (BACKLOG 339): each blow of the 普攻 is followed, `after` s later, by `per` for every 罪状 the one struck has against him. */
export const Condemn = EpicData.extend({ per: pos, after: num.min(0), flash: num.min(0) });
/** 空匣子 (BACKLOG 339): 化身 needs no more than `least` in the box; as he changes back `hit` within `r` px. */
export const EmptyBox = EpicData.extend({ least: pos, /** … the 夜罚者's box runs out so many times as fast */ leak: pos, r: pos, yScale: pos.max(1), top: pos, hit: RingHit });
/** 龙牙 (BACKLOG 340): each 换形, one in `every` s, sends a tooth out at whoever is nearest within `range` px and `deep` of his row: `speed`, through everybody within `wide` px of its point and `row` of its row, from `high` up; they burn. */
export const DragonTooth = EpicData.extend({ skills: z.array(z.string()).min(1), every: pos, speed: pos, range: pos, deep: pos, wide: pos, row: pos, high: pos, /** … so far over and under it, px; it goes down and up no faster than so, px/s */ tall: pos, steep: z.tuple([num, num]), hit: RingHit });
/** 火种 (BACKLOG 340): a 龙技 that strikes one on fire: `after` s later the fire on it goes off, `hit` within `r` px; each of them once in `every` s. */
export const Kindling = EpicData.extend({ skills: z.array(z.string()).min(1), every: pos, after: num.min(0), r: pos, yScale: pos.max(1), top: pos, hit: RingHit });
export type RushBack = z.infer<typeof RushBack>; export type DragonTooth = z.infer<typeof DragonTooth>; export type Kindling = z.infer<typeof Kindling>;
export type Cleft = z.infer<typeof Cleft>; export type SealStamp = z.infer<typeof SealStamp>; export type Condemn = z.infer<typeof Condemn>; export type EmptyBox = z.infer<typeof EmptyBox>;
export type Spill = z.infer<typeof Spill>; export type Daybreak = z.infer<typeof Daybreak>; export type MatinBell = z.infer<typeof MatinBell>;
export type SmallTrap = z.infer<typeof SmallTrap>; export type Kick = z.infer<typeof Kick>; export type StarChaser = z.infer<typeof StarChaser>; export type CastNet = z.infer<typeof CastNet>;
/** 不眠 (BACKLOG 136): knights stay (`keep`); at each 降灵 each knight's 镇魂斩 cut × `slash` and every circle blown again × `pop` (not broken). */
export const Sleepless = EpicData.extend({ on: z.literal('possess'), keep: z.literal(true), slash: pos, pop: pos });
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
export type SetData = z.infer<typeof SetData>;
export type Stomp = z.infer<typeof Stomp>;
export type Finish = z.infer<typeof Finish>;
export type Fan = z.infer<typeof Fan>;
export type Bomblets = z.infer<typeof Bomblets>;
export type Hoard = z.infer<typeof Hoard>;
export type Sweep = z.infer<typeof Sweep>;
export type Trail = z.infer<typeof Trail>;
export type Plant = z.infer<typeof Plant>; export type Round = z.infer<typeof Round>; export type Rolls = z.infer<typeof Rolls>;
export type Burst = z.infer<typeof Burst>;
export type Pillar = z.infer<typeof Pillar>;
export type Kegs = z.infer<typeof Kegs>;
export type EpicData = z.infer<typeof EpicData>;
export type Rain = z.infer<typeof Rain>;
export type Orbit = z.infer<typeof Orbit>;
export type Thunder = z.infer<typeof Thunder>;
export type Flaw = z.infer<typeof Flaw>;
export type Drinker = z.infer<typeof Drinker>;
export type Wolf = z.infer<typeof Wolf>;
export type Requiem = z.infer<typeof Requiem>;
export type Sleepless = z.infer<typeof Sleepless>;
export type Thousand = z.infer<typeof Thousand>;
export type SwordCase = z.infer<typeof SwordCase>;
export type FireTrail = z.infer<typeof FireTrail>;
export type PentThunder = z.infer<typeof PentThunder>;
export type QueenBee = z.infer<typeof QueenBee>;
export type ClockHeart = z.infer<typeof ClockHeart>;
export type SixShot = z.infer<typeof SixShot>;
export type ComeBack = z.infer<typeof ComeBack>;
export type Melt = z.infer<typeof Melt>;
export type Shards = z.infer<typeof Shards>;
export type ThreePhase = z.infer<typeof ThreePhase>;
export type Rod = z.infer<typeof Rod>;
export type OneBig = z.infer<typeof OneBig>;
export type Drag = z.infer<typeof Drag>;
export type ChorusOrb = z.infer<typeof ChorusOrb>;
export type GuideLamp = z.infer<typeof GuideLamp>;
export type Split = z.infer<typeof Split>;
export type Hourglass = z.infer<typeof Hourglass>;
export type Seashell = z.infer<typeof Seashell>;
export type HookRow = z.infer<typeof HookRow>;
export type Bog = z.infer<typeof Bog>; export type Relapse = z.infer<typeof Relapse>; export type Scorpion = z.infer<typeof Scorpion>; export type MedicineJar = z.infer<typeof MedicineJar>;
export type ShadowFang = z.infer<typeof ShadowFang>;
export type DarkAlley = z.infer<typeof DarkAlley>;
export type Back = z.infer<typeof Back>;
export type SetKind = SetData['kind'];

type Issue = z.RefinementCtx;
/**
 * 神器 and 史诗 checks across files (SPEC M5 数据改动): every `set` is in sets.json with the set's item level and branch,
 * a 神器 is a set piece and a set piece a 神器, each set has one piece per set slot of its kind; every `fx` is in
 * epics.json and is a weapon of grade 史诗.
 */
export function gearChecks(d: { equipment: Equip[]; sets: Record<string, SetData>; epics: Record<string, EpicData>; skills: Record<string, unknown> }, ctx: Issue): void {
  if (!d.equipment.length) return; // already reported
  const by = new Map<string, string[]>();
  d.equipment.forEach((q, i) => {
    const at = (k: string): (string | number)[] => ['equipment', i, k];
    if (q.cls !== undefined && (q.slot !== 'weapon' || !CLASSES.some((c) => c.id === q.cls))) ctx.addIssue({ code: 'custom', path: at('cls'), message: `只有武器写 cls，写一个有的职业（${CLASSES.map((c) => c.id).join('、')}）` });
    if ((q.tier === 3) !== (q.set !== undefined)) ctx.addIssue({ code: 'custom', path: at('set'), message: '神器（tier 3）就是套装的件：要写 set；别的品级不写' });
    if (q.set !== undefined) {
      const s = d.sets[q.set];
      if (!s || !Object.hasOwn(d.sets, q.set)) { ctx.addIssue({ code: 'custom', path: at('set'), message: `套装 ${JSON.stringify(q.set)} 不在 sets 里（${Object.keys(d.sets).join('、')}）` }); return; }
      if (q.lv !== s.lv) ctx.addIssue({ code: 'custom', path: at('lv'), message: `要和套装的档位一样（Lv${s.lv}）` });
      if (q.branch !== s.branch) ctx.addIssue({ code: 'custom', path: at('branch'), message: `要和套装的 branch 一样（${s.branch ?? '不写'}）` });
      by.set(q.set, [...(by.get(q.set) ?? []), q.slot]);
    }
    if (q.fx !== undefined) {
      if (!Object.hasOwn(d.epics, q.fx)) ctx.addIssue({ code: 'custom', path: at('fx'), message: `特效 ${JSON.stringify(q.fx)} 不在 epics 里（${Object.keys(d.epics).join('、')}）` });
      if (q.tier !== 4 || q.slot !== 'weapon') ctx.addIssue({ code: 'custom', path: at('fx'), message: '只有史诗武器（tier 4、weapon）写 fx' });
    }
  });
  for (const [k, e] of Object.entries(d.epics)) for (const sk of [...(e.skip ?? []), ...(e.skills ?? []), ...(e.hang ?? []), ...Object.values(e.byCls ?? {}).flatMap((c) => c.skills)])
    if (!Object.hasOwn(d.skills, sk)) ctx.addIssue({ code: 'custom', path: ['epics', k], message: `技能 ${JSON.stringify(sk)} 不在 skills 里` });
  for (const [k, s] of Object.entries(d.sets)) {
    if (!Object.hasOwn(d.skills, s.skill)) ctx.addIssue({ code: 'custom', path: ['sets', k, 'skill'], message: `技能 ${JSON.stringify(s.skill)} 不在 skills 里` });
    for (const [c, x] of Object.entries(s.byCls ?? {})) if (x.skill !== undefined && (d.skills[x.skill] as { cls?: string } | undefined)?.cls !== c) ctx.addIssue({ code: 'custom', path: ['sets', k, 'byCls', c, 'skill'], message: `技能 ${JSON.stringify(x.skill)} 不是这个职业的` });
    const want = [...SET_SLOTS[s.kind]].sort().join(), have = [...(by.get(k) ?? [])].sort().join();
    if (want !== have) ctx.addIssue({ code: 'custom', path: ['sets', k], message: `要正好一件一个部位：${SET_SLOTS[s.kind].join('、')}` });
  }
}
