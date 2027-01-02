// Skills by id (data/skills.json, SPEC M3.6 1., BACKLOG 83), the 14-slot skill bar (data/skillbar.json) and the circle
// shape (data/circles.json) as zod schemas; logic/schema.ts puts them into the game data.
import { z } from 'zod';
import { num, prob, hitFields, BlastSpec, Box, BurrowSpec, GlideSpec, SwoopSpec, MeleeHit, MultiSpec, RamSpec, SkillSpec, WaveSpec } from './schemaBase';
import { BRANCH_IDS, CircleSkill, Circles, SHAPES, WEAPONS } from './branchSchema';
import { CLASSES } from './classes';

/** Who a skill belongs to: everyone (通用) or one branch (SPEC M3.6 数据改动). */
export const SCHOOLS = ['common', ...BRANCH_IDS] as const;
export const CATS = ['sword', 'circle', 'gun', 'heavy', 'machine', 'arcane', 'body', 'dagger', 'thrown', 'shade', 'bow', 'trap', 'shield', 'holy', 'punish', 'drake', 'element', 'spirit', 'time', 'other'] as const;
/**
 * How a skill is learned: at the start, on reaching a level (BACKLOG 85), from a boss's star core (the boss id), from a
 * master (their id; the master teaches it when the branch is picked). A chapter 2 core teaches by branch (SPEC M4 2.).
 * `lake`: the 镜湖 teaches it on entering (格挡, SPEC M4 8., BACKLOG 113); `awaken`: the 镜湖's first 完美格挡 teaches it
 * (this branch's 觉醒技, SPEC M4 9.).
 */
export const SkillFrom = z.union([
  z.object({ start: z.literal(true) }).strict(), z.object({ level: z.number().int().min(1) }).strict(), z.object({ core: z.string().min(1) }).strict(),
  z.object({ master: z.string().min(1) }).strict(), z.object({ lake: z.literal(true) }).strict(), z.object({ awaken: z.literal(true) }).strict()]);
/**
 * 血星 (BACKLOG 114, SPEC M4 11.): in its state a skill paid in mana is paid in HP instead (`mpToHp` of max HP per point,
 * never below 1); each skill paid in HP drops a 血光 `light.delay` s later on the enemy being fought (else the nearest
 * within `light.range` px in front; none: nothing): × (`base` + `perSpent` × the share of max HP paid). 夺血's mouthfuls heal
 * × `drainHeal`; 鲜血链接 moves `linkShare`; 饮血's share and cap × `leechMul`, and the star's own hits listed in `noLeech`
 * (`light`: 血光; `fall`: 血星坠's drag, burst and rings) heal nothing by 饮血 (SPEC M5 1b); a 完美格挡 stores `guardShare` of the hit it
 * stopped; 饮血突进 bleeds every enemy it passes (`rushBleed`).
 */
const Star = z.object({ mpToHp: num.positive(), light: z.object({ delay: num.min(0), base: num.positive(), perSpent: num.min(0), range: num.positive(), knock: num.min(0), stun: num.min(0) }).strict(),
  drainHeal: num.positive(), linkShare: prob, leechMul: num.positive(), noLeech: z.array(z.enum(['light', 'fall'])), guardShare: prob, rushBleed: z.boolean() }).strict();
/**
 * 血星坠 (BACKLOG 114, SPEC M4 11.): the star falls `ahead` px in front; for `pull.time` s it drags the enemies within
 * `pull.range` px (and `depth` px of the row) toward that spot (an elite × `elite`, a boss × `boss`), a mouthful every
 * `pull.every` s (× `mult`, `heal` of max HP back); at `blast.t` it bursts (radius `r`); then rings of blood go out, one
 * every `rings.every` s, each `grow` px wider: 1 + ⌊store ÷ (max HP × `rings.share`)⌋ of them. It heals `healPer` of max
 * HP for each enemy the burst struck.
 */
const StarFall = z.object({ ahead: num.min(0), depth: num.positive(),
  pull: z.object({ range: num.positive(), time: num.positive(), every: num.positive(), mult: num.positive(), heal: prob, elite: prob, boss: prob, stun: num.min(0), knock: num.min(0) }).strict(),
  blast: z.object({ t: num.min(0), r: num.positive(), mult: num.positive(), knock: num.min(0), lift: num.min(0), stun: num.min(0) }).strict(),
  rings: z.object({ share: num.positive(), every: num.positive(), grow: num.min(0), mult: num.positive(), knock: num.min(0), stun: num.min(0) }).strict(),
  healPer: prob }).strict()
  .refine((f) => f.pull.time <= f.blast.t, '先拽完再炸开：pull.time 不能晚于 blast.t');
/**
 * 统领降临 (BACKLOG 115, SPEC M4 12.): 亡骑统领沃伦 follows `behind` px behind the hero. A circle laid: a 魂爆 on every enemy
 * on screen (× `burst.mult`, with the circle's ailment; 冰 `burst.slow` layers). 镇魂斩: `redetonate.delay` s later every
 * circle it blew goes off again (× `redetonate.mult` of 镇魂斩's). 亡骑召唤: `knights` more. The skills in `echo.skills`:
 * `echo.delay` s after each of their hits, the same hit from where he is, boxes × `echo.scale`, × `echo.mult`. A 完美格挡:
 * he strikes back (`riposte`).
 */
const Lord = z.object({ behind: num.min(0), /** 拔刀术's 亡灵版本 cuts at least this long. */ cutMin: num.positive(),
  echo: z.object({ delay: num.min(0), scale: num.positive(), mult: num.positive(), skills: z.array(z.string().min(1)).min(1) }).strict(),
  burst: z.object({ slow: num.int().min(0), ...hitFields, mult: num.positive() }).strict(),
  redetonate: z.object({ delay: num.min(0), mult: num.positive() }).strict(),
  knights: num.int().min(0), riposte: z.object({ ...hitFields, mult: num.positive() }).strict() }).strict();
/**
 * 全军冲锋 (BACKLOG 115, SPEC M4 12.): one row of `riders` ghost riders `gap` px apart at each of `rows` (px off the hero's
 * row) rides from the screen edge behind the hero to the other in `time` s; each row strikes each enemy within `depth` px
 * of it once (× `mult`, thrown: `knock`, `lift`; a boss only pushed, by the boss rules).
 */
const Charge = z.object({ rows: z.array(num).min(1), riders: num.int().positive(), gap: num.min(0), /** they start this far off screen and ride this far past the other edge */ margin: num.min(0), time: num.positive(), depth: num.positive(), ...hitFields, mult: num.positive() }).strict();
/**
 * 剑域 (BACKLOG 116, SPEC M4 13.): `delay` s after each hit the hero lands (not a sword's own), a flying sword strikes that
 * enemy, as the weapon of that hit makes it (`swords`: × `mult` and its mark: 巨剑 heavy, 太刀 a crit bleeds, 光剑 百分比掉血),
 * with `hit`'s knock, stun and hit-stop. 换剑: `swapVolley` swords of the new weapon at the nearest enemies; a 完美格挡:
 * `guardVolley` at the one that struck. `ring`: how many small swords circle the hero (looks only). `swapGap`: a 换剑's
 * swords at most once every that many s (白冠 2 件 makes 换剑 free of cooldown, BACKLOG 137).
 */
const SwordHit = z.object({ ...hitFields, mult: num.positive() }).strict();
const Field = z.object({ delay: num.min(0), ring: num.int().positive(), hit: z.object(hitFields).strict(),
  swords: z.object({ great: SwordHit, tachi: SwordHit, dual: SwordHit, light: SwordHit }).strict(),
  swapVolley: num.int().min(0), guardVolley: num.int().min(0), swapGap: num.min(0) }).strict();
/** 万剑齐发 (BACKLOG 116): as many swords as the state sent (`store`) over `time` s; more than `bundle` in one frame go as bundles. */
const Volley = z.object({ time: num.positive(), bundle: num.int().positive() }).strict();
/**
 * 天降重装 (BACKLOG 217, SPEC M8 13., logic/exosuit.ts): the box is down `land.t` s in and strikes all round (`land.blast`). On him: movement speed
 * +`ms`, 后跳 and 前滚翻 × `evade` as far; the 重火器 of `arms` go to its arms: cooldown × `cd`, 加特林 `hold` s a press, each one more
 * firing at once heats × `heat` (each of them `share` of what it heats him in his own hands, or four together would fill it in half a second, BACKLOG 218), 过热 locks them for `lock` s; 普攻 is its two cannons (`guns`: a shell of `mult` from each, `gap` s apart, `range` px,
 * at `walk` × walking speed meanwhile; `stop`: each one's hit-stop, short, or with the arms firing too the game would stand still a third of the time), the 枪托 its `fist`.
 * The other reactions (BACKLOG 218): 排热冲击 `vent` × as wide and up he goes (`hop` px/s); 星光炮 `beam` × as deep; any other skill of his own: `wait` s on the gun on the shoulder
 * (`shoulder`) sends a shell at the nearest enemy within `range` px, there `fly` s later (`blast`), no heat; a 完美格挡: `guard` of them, `gap` s apart, at whoever struck.
 */
const Suit = z.object({ land: z.object({ t: num.positive(), blast: BlastSpec }).strict(), ms: num.min(0), evade: num.min(1), arms: z.array(z.string().min(1)).min(1), own: z.array(z.string().min(1)), cd: num.positive().max(1), hold: num.positive(), heat: num.min(1), share: num.positive().max(1), lock: num.positive(),
  vent: num.min(1), hop: num.min(0), beam: num.min(1), shoulder: z.object({ wait: num.min(0), fly: num.positive(), range: num.positive(), guard: num.int().min(0), gap: num.min(0), blast: BlastSpec }).strict(),
  guns: z.object({ mult: num.positive(), range: num.positive(), gap: num.positive(), walk: num.positive(), stop: num.min(0) }).strict(), fist: z.object({ name: z.string().min(1), mult: num.positive() }).strict() }).strict();
/**
 * 地毯轰炸 (BACKLOG 218, logic/exosuit.ts): the heat is burnt up at once and `base` + one for every `per` of it bombs come down on the row he stands on: the
 * first `t` s in, one each `every` s, from `near` px in front of him out to `far` and back. Each a `blast`; the last of them `last`.
 */
const Carpet = z.object({ base: num.int().min(2), per: num.positive(), t: num.positive(), every: num.positive(), near: num.min(0), far: num.positive(), blast: BlastSpec, last: BlastSpec }).strict().refine((c) => c.near < c.far, '地毯轰炸要 near < far');
/**
 * 总动员 (BACKLOG 219, logic/muster.ts): an arc joins each machine to the `links` nearest to it, no more than `near` px off; at each skill it strikes (`arc.hit`) whoever is within `half` px of it
 * on the floor and under `top` px, and is bright for `show` s; `small`: the little 发条兵's blow. One use sets down `windups` 发条兵, `row` px apart, `bees` 旋翼蜂; `land`: a 炮台's coming down;
 * `back`: 超载's are whole again after that many s.
 */
const Muster = z.object({ cd: num.positive().max(1), fast: z.array(z.string().min(1)).min(1), near: num.positive(), links: num.int().positive(), arc: z.object({ half: num.positive(), top: num.positive(), show: num.positive(), hit: z.object(hitFields).strict() }).strict(), small: BlastSpec, windups: num.int().positive(), row: num.min(0), bees: num.int().positive(), land: BlastSpec, back: num.positive() }).strict();
/**
 * 总装巨像 (BACKLOG 219, logic/colossus.ts): put together in `join` s, it stands `behind` px behind the hero for `time` s; a punch every `every` s at most, down `wind` s after it is called, on the nearest enemy up to
 * `reach` px in front and `depth` px off the row (nobody: `plain` px in front): × (`mult` + `per` × the machines in it).
 */
const Colossus = z.object({ join: num.positive(), time: num.positive(), behind: num.min(0), every: num.positive(), wind: num.positive(), reach: num.positive(), depth: num.positive(), plain: num.positive(), mult: num.positive(), per: num.min(0), blast: BlastSpec }).strict().refine((c) => c.wind < c.every, '巨像要 wind < every');
/**
 * 双弹舱 (BACKLOG 220, logic/chamber.ts): after a 换弹 the next 枪术 has `quick` × its cooldown. `shot`: how a bullet of the state's own flies. `ring`: 后跳 and 前滚翻 fire `n` all
 * round, `range` px; `extra`: any other skill of his is followed by `n`, the first `wait` s after, `gap` s apart, at the nearest enemy within `range` px; `guard`: that many at whoever
 * struck, after a 完美格挡. `glue`: on one stuck fast and burning it goes off `fuse` s later.
 */
const Chamber = z.object({ quick: num.positive().max(1), shot: z.object({ speed: num.positive(), depth: num.positive(), top: num.positive(), knock: num.min(0), stun: num.min(0), stop: num.min(0) }).strict(),
  ring: z.object({ n: num.int().positive(), mult: num.positive(), range: num.positive() }).strict(), extra: z.object({ n: num.int().positive(), mult: num.positive(), range: num.positive(), wait: num.min(0), gap: num.min(0) }).strict(),
  guard: num.int().min(0), glue: z.object({ fuse: num.min(0), blast: BlastSpec }).strict() }).strict();
/** 弹雨 (BACKLOG 220): up to `z` px by `from` s, then `rounds` + `per` for each kind of bullet used this 觉醒, one every `every` s, `hit` on everyone in the picture; down again in `fall` s. The 解放's `dur` is that of `rounds`; more take longer. */
const Rain = z.object({ from: num.positive(), every: num.positive(), rounds: num.int().positive(), per: num.int().min(0), z: num.positive(), fall: num.positive(), /** the last round's hit-stop, s (BACKLOG 242) */ last: num.min(0), hit: z.object(hitFields).strict() }).strict();
/**
 * 元素轮转 (BACKLOG 262, logic/orbs.ts): each 元素 skill leaves an orb for `life` s; one of another colour goes on `cd` × its cooldown and sends the others out, `gap` s apart, there
 * within `fly` s, one each at the enemies within `range` px: `hit`.
 */
const Cycle = z.object({ life: num.positive(), cd: num.positive().max(1), range: num.positive(), fly: num.positive(), gap: num.min(0), hit: z.object(hitFields).strict() }).strict();
/**
 * 共鸣核心 (BACKLOG 263, logic/resonate.ts): `pair` 精灵 a call; each tied to its `near` nearest, the net `wide` × as wide; 替身 and 共鸣爆发 on `cd` × their cooldown; each skill has every 精灵
 * strike × `again` within `wait` s, and the net `flare`; a 完美格挡: `guard.hit` on whoever struck, and those within `guard.near` px go for them.
 */
const Resonate = z.object({ pair: num.int().positive(), near: num.int().positive(), wide: num.min(1), cd: num.positive().max(1), again: num.positive(), wait: num.positive(), /** the share of his MP they may hold once it is over */ keep: num.positive().max(1), flare: z.object(hitFields).strict(), guard: z.object({ near: num.positive(), hit: z.object(hitFields).strict() }).strict() }).strict();
/**
 * 时空回廊 (BACKLOG 265, logic/corridor.ts): each skill that leaves a 旧我, and those in `also` (a move of his too: the 大飞弹), leaves one for each of `after` (s), × `mult`; a 精灵 called so stays `stay` s; one who only
 * throws a 大飞弹 throws × `bolt`; the skills in `quick` on `cd` × their cooldown; `burst`: at the feet of each 时停 is settled on.
 */
const Corridor = z.object({ after: z.array(num.positive()).min(1), mult: num.positive(), also: z.array(z.string().min(1)), stay: num.positive(), bolt: num.positive(), quick: z.array(z.string().min(1)), cd: num.positive().max(1), burst: BlastSpec }).strict().refine((c) => c.after.every((s, i) => !i || s > c.after[i - 1]), '时空回廊的 after 要一个比一个晚');
/** 终焉时刻 (BACKLOG 265, logic/still.ts): at `t` s all but the hero stands still, for `time` s; his cooldowns run `cd` × as fast; then all that was booked, × `more`, in `hit` (more than `cap`: in as many as it takes). */
const Still = z.object({ /** the colour begins to go (the drawing, the sound) */ from: num.min(0), t: num.positive(), time: num.positive(), cd: num.min(1), more: num.min(1), cap: num.int().positive(), hit: z.object(hitFields).strict() }).strict().refine((s) => s.from < s.t, '终焉时刻要 from < t');
/** 毒巢 (BACKLOG 298, logic/nest.ts): each of his blows puts on the first of `order` they lack, the same one once in `gap` s; handed on to those within `near` px (`yScale` of it up and down the room). `cd`, `wide`: by skill, its cooldown and reach × this. `puff`: the fog a 后跳 leaves. */
/**
 * 影缚 (BACKLOG 297, logic/twinShade.ts): the shadow stands `off` px on the other side of whom he fights (`body` px clear of the broad), there within `go` s; on the 影印 as long as that is within `stay` px along and `row` px
 * up the room of them; looks for them `see` px about. `k`: how hard it strikes, × his own; `more`: the 影分身, what is no 普攻. 影印 every `swap` s; the skills in `cd` go on so much of their cooldown. `guard`: its stab after a 完美格挡.
 */
const Twin = z.object({ /** s after the press it is torn off the floor */ up: num.min(0), k: num.positive(), more: num.positive(), off: num.positive(), body: num.min(0), go: num.positive(), stay: num.positive(), row: num.positive(), see: num.positive(), /** … and as far off it stays by one */ keep: num.positive(), swap: num.positive(), cd: z.record(z.string(), num.positive().max(1)), guard: z.object(hitFields).strict() }).strict();
/** 影葬 (BACKLOG 297): from `t` s, `waves`, and one more for each `per` 背刺, `every` s apart: `hit` in the back of everyone in the picture; the first a 重击 that holds the game `stop` s. */
const Burial = z.object({ t: num.positive(), every: num.positive(), /** s between those over `waves` */ later: num.positive(), waves: num.int().positive(), per: num.int().positive(), stop: num.min(0), /** the last still seen so long, s */ linger: num.positive(), hit: z.object(hitFields).strict() }).strict();
const Nest = z.object({ order: z.array(z.enum(['poison', 'blind', 'burn', 'numb', 'bleed'])).length(5).refine((l) => new Set(l).size === 5, 'each of the five once'), gap: num.positive(), /** moves whose blows put nothing more on */ not: z.array(z.string().min(1)),
  near: num.positive(), yScale: num.positive(), /** s a drop is on its way */ fly: num.positive(), cd: z.record(z.string(), num.positive().max(1)), wide: z.record(z.string(), num.min(1)), puff: z.object({ r: num.positive(), yScale: num.positive(), top: num.positive(), time: num.positive() }).strict() }).strict();
/** 瘟疫之潮 (BACKLOG 298): from `t` s `waves`, `every` s apart, each over the picture (`edge` px beyond either side) in `cross` s: `hit`, all five and `coat` layers on everyone; the first a 重击 that holds the game `stop` s once. The next 引爆 × `more`. */
const Tide = z.object({ t: num.positive(), every: num.positive(), waves: num.int().positive(), cross: num.positive(), /** s it takes to fall in on itself then (the drawing) */ fall: num.positive(), edge: num.min(0), stop: num.min(0), coat: num.int().positive(), more: num.min(1), hit: z.object(hitFields).strict() }).strict();
/** 围猎 (BACKLOG 299, logic/chase.ts): a trap is `fly` s on its way to the 猎物, one in `gap` s; one owed waits `keep` s for a trap or a 猎物; `arrows` into it bring one; the second of two lies `apart` px off the first; `cd` by skill, × its cooldown; a 前滚翻 leaves one every `roll` s. */
const Chase = z.object({ fly: num.positive(), gap: num.positive(), keep: num.positive(), arrows: num.int().positive(), apart: num.positive(), cd: z.record(z.string(), num.positive().max(1)), roll: num.positive() }).strict();
/** 终猎 (BACKLOG 299): at `t` s `hit` as a 重击 that holds the game `stop` s on everyone in the picture, `per` more of its multiplier for each trap on the floor; what sticks in them goes in × `pin`; the traps go off as the arrow comes by, `run` px/s. */
const LastHunt = z.object({ t: num.positive(), per: num.positive(), pin: num.min(1), stop: num.min(0), run: num.positive(), hit: z.object(hitFields).strict() }).strict();
/** 元素天灾 (BACKLOG 262): let loose at `t` s; `waves`, and one more for each `per` orbs, the first `fall` s later, `every` s apart: `hit` on everyone in the picture. */
const Storm = z.object({ t: num.positive(), fall: num.positive(), every: num.positive(), waves: num.int().positive(), per: num.int().positive(), hit: z.object(hitFields).strict() }).strict().refine((s) => s.fall < s.every, '元素天灾要 fall < every');
/**
 * 星灵 (BACKLOG 264, logic/stag.ts): up in `mount` s, ridden for `time` s, off in what is left of the move. `speed`, `depth`: px/s along and up and down the room, `turn`: how soon it goes the way held; `tread`: every
 * `every` s on whoever is under it; `horn`: the antlers, `wind` s after the press, `every` s apart; `net`: × what the lines sweep for; `trail`: where the 精灵 are drawn along, px.
 */
const Stag = z.object({ mount: num.positive(), time: num.positive(), speed: num.positive(), depth: num.positive(), turn: num.positive(), net: num.min(1), trail: z.object({ from: num.positive(), gap: num.positive(), row: num.positive(), /** the outer ones this much farther back; each row this much wider */ slant: num.min(0), widen: num.min(0), pull: num.positive() }).strict(),
  tread: BlastSpec.extend({ every: num.positive(), /** that many of them on one enemy are one number (BACKLOG 275) */ sum: num.int().positive() }).strict(), horn: z.object({ every: num.positive(), wind: num.positive(), /** s the antlers stay up after it */ up: num.positive(), hit: z.object({ box: Box, ...hitFields }).strict() }).strict() }).strict().refine((s) => s.horn.wind + s.horn.up < s.horn.every, '星灵要 wind + up < every');
/**
 * 重锤 (BACKLOG 318, logic/maul.ts): where he comes down a `blast` with what is on the shield in it; `after` s later the floor splits `from` to `to` px before him, `deep` px either side,
 * and strikes whoever is no higher than `top` (`show` s it is seen).
 */
const Maul = z.object({ blast: BlastSpec.extend({ gift: z.literal(true).optional() }).strict(), crack: z.object({ after: num.positive(), from: num.min(0), to: num.positive(), deep: num.positive(), top: num.positive(), show: num.positive(), ...hitFields }).strict() }).strict().refine((m) => m.crack.from < m.crack.to, '重锤要 from < to');
/**
 * Held down (BACKLOG 318, logic/held.ts), `full` s at the most. `hammer` (审判之锤): over the nearest `from` to `to` px before him and `deep` px off his row (nobody: `plain` px off); let go it is
 * down `fall` s later: `r` and `mult` from the first to the second with how long it was held; held `heavyAt` s, a 重击. `beat` (复苏): every `every` s, `n` at the most, `heal` of max HP.
 */
const Held = z.object({ full: num.positive(), /** (祈祷) not over then: for as long as the key is down */ stays: z.literal(true).optional() }).strict();
/** 祈祷 (BACKLOG 321, logic/holy.ts): on his knees in `wind` s, then a stage of 圣能 every `every` s, each at the skill's `mp`. */
const Pray = z.object({ wind: num.min(0), every: num.positive() }).strict();
const Hammer = z.object({ /** below 0: whoever stands right against him too */ from: num, to: num.positive(), deep: num.positive(), plain: num.positive(), /** how soon it is over another, 1/s */ follow: num.positive(), fall: num.positive(), r: z.tuple([num.positive(), num.positive()]), yScale: num.positive(), top: num.positive(), mult: z.tuple([num.positive(), num.positive()]), heavyAt: num.positive(), hit: z.object(hitFields).strict(), /** a 圣骑士's small ones (BACKLOG 321): for each stage of 圣能 one so far from it, the way he faces, `gap` s after the one before; no 重击 */ side: z.object({ at: z.array(num).min(1), gap: num.min(0), r: num.positive(), mult: num.positive() }).strict() }).strict().refine((h) => h.from < h.to, '审判之锤要 from < to');
/**
 * 圣光护盾 (BACKLOG 330, logic/aegis.ts): up at `t` s, for `time` s it takes `hp` of his max HP in blows, `holy` more for each stage of 圣能; `shielded`: held down under it, 霸体. Broken or over: `blast`,
 * its multiplier `more` for each stage.
 */
const Ward = z.object({ t: num.min(0), time: num.positive(), hp: prob, holy: prob, shielded: z.array(z.string().min(1)).min(1), more: num.min(0), blast: BlastSpec }).strict();
/** 圣域 (BACKLOG 330, logic/sanctum.ts): laid at `t` s where he stands, `r` px, `time` s; lit by a beat or a 完美举盾 of his in it: `hit` on everybody in it, `heal` of max HP back. */
const Ground = z.object({ t: num.min(0), r: num.positive(), yScale: num.positive(), time: num.positive(), heal: prob, hit: z.object(hitFields).strict() }).strict();
/** 光之冲锋's light: `half` px either side of the row he came along, `time` s; on it 祈祷 walks at `walk` of his walk. */
const Trail = z.object({ half: num.positive(), time: num.positive(), walk: prob }).strict();
/** 行走圣坛 (BACKLOG 335, logic/altar.ts): `blows` that land are a beat of 祈祷, one in `gap` s; `foot`: the 圣域 that goes with him; `shard`: what a 圣光护盾 that bursts leaves of it; 复苏 at `walk` of his walk; `cd` by skill, × its cooldown. */
const Altar = z.object({ blows: num.int().positive(), gap: num.positive(), foot: Ground, shard: z.object({ r: num.positive(), time: num.positive() }).strict(), walk: prob, cd: z.record(z.string(), num.positive()) }).strict();
/** 黎明降临 (BACKLOG 335): at `t` s `hit` as a 重击 that holds the game `stop` s on everyone in the picture, `per` more of its multiplier for each beat of the state; he gets `heal` of his life back. */
const Dawn = z.object({ t: num.positive(), per: num.positive(), stop: num.min(0), heal: prob, hit: z.object(hitFields).strict() }).strict();
/** 宣判 (BACKLOG 336, logic/sentence.ts): what whoever 惩戒 strikes has against him goes to all within `r`, once in `gap` s from the same one; 化身 with `least` in the box, `secs` s more of it for each handed on; 审讯锁链 all `round`; a 完美举盾 writes `guard` down; 破甲斩's `wave`; 处刑's `rest`: `k` of it within `r` px of the spot `at` px before him; `cd` by skill, × its cooldown. */
const Sentence = z.object({ r: num.positive(), yScale: num.positive(), gap: num.positive(), /** s one is on its way */ fly: num.positive(), /** how long what comes at second hand lasts, where that is not its own time */ time: z.partialRecord(z.enum(['feeble', 'break', 'bind', 'burn', 'fear']), num.positive()), least: num.positive(), secs: num.positive(), round: z.literal(true), guard: z.array(z.enum(['feeble', 'break', 'bind', 'burn', 'fear'])).min(1), wave: WaveSpec, rest: z.object({ /** s after the sword */ t: num.min(0), at: num.min(0), r: num.positive(), k: prob, hit: z.object(hitFields).strict() }).strict(), cd: z.record(z.string(), num.positive()) }).strict();
/** 人龙一体 (BACKLOG 337, logic/oneBody.ts): 换形 cools in `cd` of its time; `per` more of a `leave` for each 龙技 used in that shape; a 完美举盾 has the 龙技 `sooner` s sooner; out of the sky he comes down at `drop` px/s; blows of the moves in `burns` burn. A `leave`: from `t` s on, over `over` s, all in `area`, those nearest first (`back`: last). `flare`: a mouthful of fire along the floor as a 冲锋 (`dash`, px before him) or a 坠盾 (`land`, px each way) is over, by shape. */
const LeaveSpec = z.object({ t: num.min(0), over: num.min(0), back: z.literal(true).optional(), area: z.union([z.object({ box: Box }).strict(), z.object({ r: num.positive(), yScale: num.positive(), top: num.positive() }).strict()]), hit: z.object(hitFields).strict() }).strict();
const OneBody = z.object({ cd: num.positive().max(1), per: num.positive(), sooner: num.positive(), drop: num.positive(), burns: z.array(z.string().min(1)).min(1), leave: z.object({ free: LeaveSpec, ward: LeaveSpec, drill: LeaveSpec, wing: LeaveSpec, mount: LeaveSpec }).strict(), flare: z.object({ t: num.min(0), over: num.min(0), deep: num.positive(), top: num.positive(), dash: z.partialRecord(z.enum(['free', 'ward', 'drill', 'wing', 'mount']), num.positive()), land: z.partialRecord(z.enum(['free', 'ward', 'drill', 'wing', 'mount']), num.positive()), hit: z.object(hitFields).strict() }).strict() }).strict();
/** 真龙降临 (BACKLOG 337): from `from` to `to` s a wall of fire goes from the left of the picture to the right, `hit` as a 重击 on everyone it comes to, once; `per` more of its multiplier for each 换形 of the state; the first holds the game `stop` s. */
const FireWall = z.object({ from: num.positive(), to: num.positive(), per: num.positive(), stop: num.min(0), hit: z.object(hitFields).strict() }).strict().refine((w) => w.to > w.from);
/** 末日审判 (BACKLOG 336): at `t` s `hit` as a 重击 that holds the game `stop` s on everyone in the picture, `per` more of its multiplier for each 罪状 in the picture, `own` for each on himself. */
const Doom = z.object({ t: num.positive(), per: num.positive(), own: num.min(0), stop: num.min(0), hit: z.object(hitFields).strict() }).strict();
/** 焚罪 (BACKLOG 331, logic/sinArts.ts): at `t` s everybody within `r` px (`yScale` of it up and down the room) who has something against him takes `hit`, it and its burn × 1 + `more` for each 罪状 over the first. */
const SinFire = z.object({ t: num.min(0), r: num.positive(), yScale: num.positive(), top: num.positive(), more: num.min(0), hit: z.object(hitFields).strict() }).strict();
const Beat = z.object({ every: num.positive(), n: num.int().positive(), heal: prob, /** more for each stage of 圣能 (BACKLOG 321) */ holy: prob }).strict();
/**
 * 举盾 (BACKLOG 316, SPEC M11 5., docs/CLASS.md 举盾和还礼), what a 骑士's 格挡 has on top: he walks at `move` of his speed; the slow-down comes with the 镜湖 (`slowFrom`).
 * `gift` (还礼): a blow held off stays on the shield, its multiplier whole when 完美, × `keep` when held; gone `time` s after the last; the next hit marked `gift` is so much
 * harder (`k` × it). `tiers`: from how much on the lantern burns one step higher; `blink`: it flickers for the last s. `throwBack`: what flies at him goes back, × `k`, `range` px at most.
 */
const ShieldGuard = { move: prob.optional(), /** the key kept down, it goes up again by itself, never 完美 (BACKLOG 317) */ again: z.literal(true).optional(), /** he backs away behind it; a double tap turns him */ faces: z.literal(true).optional(), slowFrom: z.literal('lake').optional(),
  gift: z.object({ keep: prob, time: num.positive(), k: num.positive(), tiers: z.tuple([num.positive(), num.positive()]), blink: num.positive(), /** s of hit-stop as it is given, by how high the lantern burned */ stop: z.tuple([num.min(0), num.min(0), num.min(0)]) }).strict().optional(),
  throwBack: z.object({ k: num.positive(), range: num.positive() }).strict().optional() };
/**
 * What 火花 does by herself when told (BACKLOG 324, logic/pet.ts), `t` s into the move: to the nearest within `reach` px and `deep` px off his row, before him first; with nobody there `plain` px ahead.
 * `fire`: `wait` s later fire comes down from her, `n` times, one every `every` s, going after whom she went to at `follow` px/s. `pounce`: there in `fly` s, one blow, held down for `pin` s (an elite, a boss as `bind` has them).
 */
const near = { t: num.min(0), reach: num.positive(), deep: num.positive(), plain: num.positive() };
export const PetSpec = z.union([z.object({ kind: z.literal('fire'), ...near, wait: num.positive(), every: num.positive(), n: num.int().positive(), follow: num.min(0), blast: BlastSpec }).strict(),
  z.object({ kind: z.literal('pounce'), ...near, fly: num.positive(), pin: num.positive(), hit: z.object(hitFields).strict() }).strict()]);
/** Fire out of the shield for as long as the key is down (BACKLOG 324, logic/held.ts): every `every` s all in `box`; he walks at `move` of his speed, the shield held up before him. */
export const SpoutSpec = z.object({ every: num.positive(), move: prob, box: Box, ...hitFields }).strict();
/**
 * 龙威 (BACKLOG 334, logic/might.ts). `orbit` (守护): from `t` s, for `time` s, a ring of `r` px about him burns up what flies at him, and strikes whoever is in it with `hit`, each once every `every` s. `plant` (龙盾格挡):
 * the shield's foot is down `rise` s after the press and stands `full` s at the most; every `every` s `hit` on all in `box`. `suck` (螺旋绞杀): between `from` and `to` what is small within `r` px and `deep` of his row
 * comes to him at `speed` px/s, no nearer than `near`. `gust` (振翼): at each of `at` `hit` on all in `box`, × `back.k` on those in `back.box`.
 */
const Orbit = z.object({ t: num.min(0), time: num.positive(), r: num.positive(), yScale: num.positive(), top: num.positive(), every: num.positive(), hit: z.object(hitFields).strict() }).strict();
const Plant = z.object({ rise: num.positive(), full: num.positive(), every: num.positive(), box: Box, hit: z.object(hitFields).strict() }).strict();
const Suck = z.object({ from: num.min(0), to: num.positive(), r: num.positive(), deep: num.positive(), near: num.min(0), speed: num.positive() }).strict().refine((s) => s.from < s.to, '绞杀要 from < to');
const Gust = z.object({ at: z.array(num.positive()).min(1), box: Box, back: z.object({ box: Box, k: num.positive() }).strict(), hit: z.object(hitFields).strict() }).strict();
const MIGHT = { orbit: Orbit.optional(), plant: Plant.optional(), suck: Suck.optional(), gust: Gust.optional() };
/** A 龙技 as 火花 is now (BACKLOG 324, logic/branch.ts skillSpec): in the place of the skill's own blows, which are what anybody else does. */
const Form = z.object({ desc: z.string().min(1).optional(), dur: num.positive(), cancel: num.positive(), armor: z.union([z.boolean(), z.tuple([num, num])]), inv: z.tuple([num, num]).optional(), lunge: z.tuple([num, num, num]).optional(), ram: RamSpec.optional(), rush: z.literal(true).optional(), one: z.literal(true).optional(), multi: MultiSpec.optional(), burrow: BurrowSpec.optional(), glide: GlideSpec.optional(), swoop: SwoopSpec.optional(), aloft: z.literal(true).optional(), hits: z.array(MeleeHit).optional(), held: Held.optional(), spout: SpoutSpec.optional(), pet: PetSpec.optional(), ...MIGHT }).strict();
export const Skill = SkillSpec.extend({
  forms: z.partialRecord(z.enum(SHAPES), Form).optional(), spout: SpoutSpec.optional(), pet: PetSpec.optional(), ...MIGHT,
  /** Physical or magic; a skill that hurts nobody (降灵, 换剑: `ways` empty) writes none (SPEC M3.6 数据改动). */
  type: SkillSpec.shape.type.optional(),
  /** The class it belongs to (classes.json id, BACKLOG 201); 格挡, everyone's, writes none. */
  cls: z.string().optional(),
  school: z.enum(SCHOOLS), cat: z.enum(CATS), from: SkillFrom,
  /** 元素师 (BACKLOG 252, logic/reaction.ts): the mark this skill leaves and sets reactions off with. */ mark: z.enum(['fire', 'ice', 'thunder']).optional(),
  /** 奇术师 (BACKLOG 254, logic/past.ts): it leaves a 旧我 behind. */ past: z.literal(true).optional(),
  /** What it teaches is a shape of 火花's (BACKLOG 332): never on the bar, it is had through 换形. */ teaches: z.enum(SHAPES).optional(),
  maul: Maul.optional(), held: Held.optional(), pray: Pray.optional(), hammer: Hammer.optional(), beat: Beat.optional(), ward: Ward.optional(), ground: Ground.optional(), trail: Trail.optional(), sinFire: SinFire.optional(), /** whom it fells puts so much into the 罪匣 (处刑) */ fells: z.object({ box: num.positive() }).strict().optional(),
  /** Every skill writes its 霸体 and 无敌 windows (docs/PILLARS.md 状态提示): false / null when it has none. */
  armor: z.union([z.boolean(), z.tuple([num, num])]), inv: z.tuple([num, num]).nullable(),
  /** The bots' numbers for this skill (logic/branchBot.ts reads the ones it knows). */
  bot: z.record(z.string(), num).optional(),
  /**
   * 血刃 (BACKLOG 46): `hp` costs that share of max HP instead of mana (血祭); `lowHp` multiplies the damage by
   * (1 + lowHp × the share of HP lost); `heal` heals that share of max HP per enemy hit (every enemy, BACKLOG 81).
   */
  hp: prob.optional(), lowHp: num.min(0).optional(), heal: prob.optional(),
  /**
   * 灵阵师 (BACKLOG 47): `circle` lays a circle at `t` s (`kind` for its look, `erupt` the hit on enemies inside as it lands,
   * `status` put on them every tick; BACKLOG 86 took 冰魂阵's freeze chance out: slow layers freeze instead); `detonate` at `t` s blows up every
   * circle (each hits the enemies inside its ellipse scaled by `scale`), then they are gone.
   */
  circle: CircleSkill.optional(), detonate: z.object({ t: num, scale: num.positive(), ...hitFields }).optional(),
  /**
   * 换剑 (BACKLOG 92, SPEC M3.6 9.): the four-way panel; while it is open game time runs at `slow`; it closes by itself
   * after `open` s of real time.
   */
  panel: z.object({ slow: num.positive().max(1), open: num.positive(), /** 换弹 (BACKLOG 209): the first bullet after it is × this. */ first: num.min(1).optional(), /** 换形 (BACKLOG 324): a way held as it is pressed picks that cell at once */ way: z.literal(true).optional() }).strict().optional(),
  /**
   * 格挡 (BACKLOG 112, SPEC M4 8.): held, the hero holds the sword across. The first `perfect` s (the skill's `inv`) a hit
   * that lands is a 完美格挡: no damage, `slow.time` s of real time at `slow.scale`, the guard ends at once. After that, a
   * hit from in front takes `take` of the damage, `stun` s of guard stun and `push` × the knockback, no launch; from
   * behind, as usual. The cooldown starts when it is let go (or a 完美格挡 ends it): `cdFrom` 'release'. While held (not
   * in a guard stun), a press of one of `breakBy` (后跳, 前滚翻, 普攻, a skill on the bar) ends it and that move starts in the
   * same frame, the cooldown from then (SPEC M5 1a).
   */
  guard: z.object({ perfect: num.positive(), take: prob, push: num.min(0), stun: num.min(0), slow: z.object({ scale: num.positive().max(1), time: num.positive() }).strict(),
    cdFrom: z.literal('release'), breakBy: z.array(z.enum(['back', 'roll', 'atk', 'skill'])), ...ShieldGuard }).strict().optional(),
  /** What is another for a class (BACKLOG 316: the 骑士's 举盾 is this same skill): laid over the skill's own, `guard` field by field (logic/branch.ts skillSpec). */
  byCls: z.record(z.string(), z.object({ name: z.string().min(1), desc: z.string().min(1), from: SkillFrom, lv: z.number().int().min(1), guard: z.object(ShieldGuard).strict(), bot: z.record(z.string(), num) }).strict()).optional(),
  /**
   * 拔刀术 (BACKLOG 87, SPEC M3.6 4.): held, it charges for `full` s (shorter with cast speed), lets go by itself `over` s
   * after it is full; the cut's multiplier and the dash go from the first to the second number of `mult` / `dist` with the
   * charge. While charging, skill `store` is pressed into the sheath; they fly out `storeGap` s apart after the cut's `t`.
   * 星光炮 (BACKLOG 214): no dash, no sheath; `hot`: it fills 1 + the share of the heat times as fast. The skill's own `armor` is the charge's.
   */
  charge: z.object({ full: num.positive(), over: num, mult: z.tuple([num, num]), dist: z.tuple([num, num]).optional(), store: z.string().min(1).optional(), storeGap: num.positive().optional(), hot: z.literal(true).optional(), /** filled less than this, the blow is no 重击 (BACKLOG 242) */ heavyAt: num.positive().max(1).optional(), /** 蓄力射击 (BACKLOG 296): full, 霸体 for as long as it is held on, and over these seconds of the release */ armed: z.tuple([num, num]).optional() }).optional(),
  /**
   * What the drawn sword does when let go: its own 霸体 and 无敌 windows (seconds from the release), the lunge's [start,
   * end] (the speed follows the charge), and `cut`, which hits, `t` s in, every enemy the lunge passed through within
   * `depth` px of the row (the multiplier follows the charge). 星光炮 (BACKLOG 214): `beam` instead of both, one blow of its box; 致命一枪 (BACKLOG 216): `shot`, one bullet.
   */
  release: z.object({ armor: z.union([z.boolean(), z.tuple([num, num])]), inv: z.tuple([num, num]).nullable(), lunge: z.tuple([num, num]).optional(),
    cut: z.object({ t: num, depth: num.positive(), ...hitFields }).optional(), beam: MeleeHit.optional(), shot: WaveSpec.optional() })
    .refine((r) => (r.beam || r.shot ? !(r.beam && r.shot) && !r.lunge && !r.cut : !!r.lunge && !!r.cut), '写 lunge 和 cut（拔刀术），或者写 beam（星光炮），或者写 shot（致命一枪），三选一').optional(),
  /**
   * 夺血 (BACKLOG 88, SPEC M3.6 4.): at `t` s it grabs the nearest enemy in `box`; caught, it is lifted `lift` px (not a boss
   * or an armored elite), struck at each of `ticks` for `mult` (each heals `heal` of max HP), the hero is invincible over `inv`
   * and lets go with `throw` at its end; `sip` is each mouthful's hit. Nobody caught: the move ends at `whiff.dur` and the cooldown is `whiff.cd`.
   */
  grab: z.object({ t: num, box: z.tuple([num, num, num, num, num]), lift: num.min(0), ticks: z.array(num).min(1), mult: num.positive(), heal: prob,
    inv: z.tuple([num, num]), throw: z.object({ knock: num, stun: num }), whiff: z.object({ dur: num.positive(), cd: num.min(0) }),
    /** Each mouthful's hit (knockback, hit-stun, hit-stop); a lifted enemy's hit-stun kept at least `holdStun`; held at least `minDx` px in front. */
    sip: z.object(hitFields), holdStun: num.positive(), minDx: num.min(0) }).optional(),
  /**
   * 降灵 (BACKLOG 91, SPEC M3.6 8.): at `t` s it takes in the last circle still on the ground and gives `time` s of the
   * buff for its kind (信仰 lengthens it and makes it stronger): 冰 `taken` less damage taken and `slowOnHit` slow layers
   * per sword hit; 炎 attack speed +`aspd` and a burn per sword hit; 瘟 poison per sword hit and `mpOnHit` MP back.
   */
  absorb: z.object({ t: num, time: num.positive(),
    ice: z.object({ taken: prob, slowOnHit: num.int().min(0) }).strict(), fire: z.object({ aspd: num.min(0), burnOnHit: z.boolean() }).strict(),
    plague: z.object({ poisonOnHit: z.boolean(), mpOnHit: num.min(0) }).strict() }).strict().optional(),
  /**
   * 暴走 (BACKLOG 90, SPEC M3.6 7.): at `t` s every enemy within `range` px ahead or behind and `depth` px of the row is
   * pulled toward `stop` px in front of the hero, sliding there over `slide` s (at most `dist` px; an elite × `elite`, a boss × `boss`) and hit for `mult`
   * with hit-stun `stun` (no knockback: `stop` here is the distance, not hit-stop).
   */
  pull: z.object({ t: num, slide: num.min(0), range: num.positive(), depth: num.positive(), dist: num.min(0), stop: num.min(0), elite: num.min(0), boss: num.min(0), mult: num.positive(), stun: num.min(0) }).strict().optional(),
  /**
   * 鲜血链接 (BACKLOG 94, SPEC M3.6 10.): at `t` s it links the nearest enemy within `range` px in front and `depth` px of
   * the row (both × skill range) for `time` s; while linked, `share` of the HP the hero loses (hits, HP costs, 暴走's drain)
   * goes onto it as 转嫁 instead.
   */
  link: z.object({ t: num, range: num.positive(), depth: num.positive(), time: num.positive(), share: prob }).strict().optional(),
  /**
   * 亡骑召唤 (BACKLOG 95, SPEC M3 6.): at `t` s a 亡灵骑士 comes for `life` s (another cast starts the time over). It
   * moves at `speed` px/s, stays within `leash` px of the hero, strikes only the enemy the hero is fighting (`game.focus`,
   * when within `sight` px of the hero) every `every` s with `box` (every third strike: `third`'s multiplier and lift).
   * It takes no hits, blocks nobody and has no outline.
   */
  summon: z.object({ t: num, life: num.positive(), speed: num.positive(), leash: num.positive(), sight: num.positive(), every: num.positive(), box: Box, ...hitFields,
    /** It floats `trail` px behind the hero with nobody to strike; it swings from `stand` px beside its target and `lift` px up the row (so it is not inside the hero). */
    trail: num.min(0), stand: num.min(0), lift: num.min(0),
    /** 统领降临's extra knights (BACKLOG 115) float `rank` px farther back each. */ rank: num.min(0),
    third: z.object({ mult: num.positive(), lift: num.min(0) }).strict() }).strict()
    .refine((s) => s.stand < s.box[1] && s.lift <= s.box[2], '亡灵骑士站的位置（stand、lift）要在它的判定（box 的射程和纵深）以内').optional(),
  /**
   * 轮斩 (BACKLOG 96, SPEC M3.6 10.): one turn per weapon, in order: a single hit at `t` s, or `every` s from `from` to `to`
   * (a multi-hit); the one turn with `lunge` moves the hero. Each turn counts as a different skill for 连斩心得 and carries
   * its weapon's mark (data/branches.json: 太刀's `critStatus`, 光剑's `pct`); the weapon in hand stays as it was.
   */
  turns: z.array(z.object({ weapon: z.enum(WEAPONS), t: num.optional(), from: num.optional(), to: num.optional(), every: num.positive().optional(),
    lunge: z.tuple([num, num, num]).optional(), box: Box, ...hitFields }).strict()
    .refine((u) => (u.t !== undefined) !== (u.from !== undefined && u.to !== undefined && u.every !== undefined), '每一下写 t（一下），或者写 from、to、every（多段），二选一'))
    .min(1).refine((ts) => ts.filter((u) => u.lunge).length <= 1, '最多一下带 lunge').optional(),
  /**
   * 觉醒技 (BACKLOG 113, SPEC M4 10.): pressed outside its state it opens it (the move itself: `dur`, `inv`); the state
   * lasts `awaken.time` s (信仰 lengthens it). Pressed in the state it is the 解放 `unleash` (once a state; its own `dur`,
   * `armor`, `inv`; `abbr` is what the bar cell writes meanwhile). The key is `unleash`, not SPEC's `release`: 拔刀术's
   * `release` (BACKLOG 87) has that name already (DECISIONS 2026-12-15).
   */
  awaken: z.object({ time: num.positive(), star: Star.optional(), lord: Lord.optional(), field: Field.optional(), suit: Suit.optional(), muster: Muster.optional(), chamber: Chamber.optional(), cycle: Cycle.optional(), resonate: Resonate.optional(), corridor: Corridor.optional(), twin: Twin.optional(), nest: Nest.optional(), hunt: Chase.optional(), altar: Altar.optional(), sentence: Sentence.optional(), oneBody: OneBody.optional() }).strict().optional(),
  unleash: z.object({ name: z.string().min(1), abbr: z.string().min(1).max(2), dur: num.positive(), /** from when on another move may cut it short, s (none: its end; BACKLOG 305c) */ cancel: num.positive().optional(), armor: z.union([z.boolean(), z.tuple([num, num])]), inv: z.tuple([num, num]).nullable(),
    fall: StarFall.optional(), charge: Charge.optional(), volley: Volley.optional(), carpet: Carpet.optional(), colossus: Colossus.optional(), rain: Rain.optional(), storm: Storm.optional(), stag: Stag.optional(), still: Still.optional(), burial: Burial.optional(), tide: Tide.optional(), last: LastHunt.optional(), dawn: Dawn.optional(), doom: Doom.optional(), wall: FireWall.optional() }).strict().optional(),
  /** 断头台 (BACKLOG 94): × `mult` on a target whose HP share is under `below`. */
  exec: z.object({ below: prob, mult: num.positive() }).strict().optional(),
  /** 断头台 (BACKLOG 94): felling an enemy with this skill heals `heal` of max HP and makes skill `reset`'s cooldown ready. */
  onKill: z.object({ heal: prob, reset: z.string().min(1).optional() }).strict().optional(),
  /**
   * A buff on the hero (信仰 lengthens and strengthens it, docs/GROWTH.md). 夺血: strength +`str` for `time` s once the
   * grab is done. 暴走: from the roar, `time` s of "deal more" `dmg`, speeds `aspd` / `cspd` / `ms`, defense × (1 − `def`)
   * and `drain` of max HP lost every `tick` s (down to 1; 信仰 does not make the drain or the defense cut stronger).
   */
  buff: z.object({ time: num.positive(), str: num.positive().optional(), dmg: num.min(0).optional(), aspd: num.min(0).optional(), cspd: num.min(0).optional(),
    ms: num.min(0).optional(), def: prob.optional(), drain: prob.optional(), tick: num.positive().optional() })
    .refine((b) => b.drain === undefined || b.tick !== undefined, '有 drain 就要写 tick').optional(),
});
/**
 * data/skillbar.json: the key codes of the 14 slots (A S D F G H Q W E R T Y Ctrl Alt), their labels, the desktop rows
 * (top, bottom) and the phone pages as slot numbers, the default order a 整理 fills the slots in, and the long-press
 * seconds that pick a skill up on a phone (BACKLOG 84).
 */
const Slots = z.array(z.number().int().min(0).max(13));
export const SkillBar = z.object({ keys: z.array(z.array(z.string().min(1)).min(1)).length(14), labels: z.array(z.string().min(1)).length(14),
  rows: z.array(Slots).length(2), pages: z.array(Slots).length(2), /** A class with pages of its own (BACKLOG 213: 枪手's seventh skill is on the first). */ pagesBy: z.record(z.string(), z.array(Slots).length(2)), order: z.array(z.string().min(1)), hold: num.positive() });
export { Circles };

type Issue = { addIssue(i: { code: 'custom'; path: (string | number)[]; message: string }): void };
/** A boss's star core teaches a skill that exists; the skill bar's default order names every skill, each once (BACKLOG 83). */
export function skillChecks(d: { skills: Record<string, { cls?: string; school: string; charge?: { store?: string }; onKill?: { reset?: string } }>; bosses: Record<string, { skill: string | Record<string, string> | null; copies?: Record<string, unknown> }>; skillbar: { order: string[] } }, ctx: Issue): void {
  for (const [k, b] of Object.entries(d.bosses)) {
    const ks = typeof b.skill === 'string' ? [b.skill] : Object.values(b.skill ?? {});
    for (const s of ks) if (!Object.hasOwn(d.skills, s)) ctx.addIssue({ code: 'custom', path: ['bosses', k, 'skill'], message: `的技能 ${JSON.stringify(s)} 不存在（看 skills 里的编号）` });
    for (const s of Object.keys(b.copies ?? {})) if (!Object.hasOwn(d.skills, s)) ctx.addIssue({ code: 'custom', path: ['bosses', k, 'copies', s], message: '不是 skills 里的技能' }); // 你的影子 (BACKLOG 164)
    // by class (BACKLOG 201) or by branch (SPEC M4 2.): each entry is that one's skill, and a class with one of its branches in the table has all of them
    if (b.skill && typeof b.skill === 'object') for (const c of CLASSES) { if (c.shut?.includes('ch2')) continue; /* not all made yet (BACKLOG 294–296) */ const no = c.branches.filter((x) => !(b.skill as Record<string, string>)[x]); if (no.length && no.length < c.branches.length) ctx.addIssue({ code: 'custom', path: ['bosses', k, 'skill'], message: `少了分支 ${no.join('、')}` }); }
    if (b.skill && typeof b.skill === 'object') for (const [w, s] of Object.entries(b.skill)) {
      const cls = CLASSES.some((c) => c.id === w), at = ['bosses', k, 'skill', w];
      if (!cls && !(BRANCH_IDS as readonly string[]).includes(w)) ctx.addIssue({ code: 'custom', path: at, message: '不是职业，也不是分支' });
      else if (d.skills[s] && (cls ? d.skills[s].cls : d.skills[s].school) !== w) ctx.addIssue({ code: 'custom', path: at, message: `的技能 ${JSON.stringify(s)} 不是${cls ? '这个职业' : '这一派'}的` });
    }
  }
  // a skill's class is one there is, and a branch's skill is of the class that has that branch (BACKLOG 201)
  for (const [k, sk] of Object.entries(d.skills)) if (sk.cls !== undefined) {
    const c = CLASSES.find((x) => x.id === sk.cls);
    if (!c) ctx.addIssue({ code: 'custom', path: ['skills', k, 'cls'], message: `的职业 ${JSON.stringify(sk.cls)} 不存在` });
    else if ((BRANCH_IDS as readonly string[]).includes(sk.school) && !(c.branches as string[]).includes(sk.school)) ctx.addIssue({ code: 'custom', path: ['skills', k, 'cls'], message: `的职业 ${c.name} 没有分支 ${sk.school}` });
  }
  // 拔刀术 (BACKLOG 87): the skill pressed into the sheath exists and flies (a wave)
  for (const [k, sk] of Object.entries(d.skills)) { const st = sk.charge?.store; if (st && !(d.skills[st] as { wave?: unknown } | undefined)?.wave) ctx.addIssue({ code: 'custom', path: ['skills', k, 'charge', 'store'], message: `的技能 ${JSON.stringify(st)} 不存在或不是一道剑光` }); }
  // 断头台 (BACKLOG 94): the skill a kill makes ready exists
  for (const [k, sk] of Object.entries(d.skills)) { const r = sk.onKill?.reset; if (r && !Object.hasOwn(d.skills, r)) ctx.addIssue({ code: 'custom', path: ['skills', k, 'onKill', 'reset'], message: `的技能 ${JSON.stringify(r)} 不存在` }); }
  // 天降重装 (BACKLOG 217): its arms fire 重火器 there are
  for (const [k, sk] of Object.entries(d.skills)) for (const a of (sk as { awaken?: { suit?: { arms: string[] } } }).awaken?.suit?.arms ?? []) if ((d.skills[a] as { cat?: string } | undefined)?.cat !== 'heavy') ctx.addIssue({ code: 'custom', path: ['skills', k, 'awaken', 'suit', 'arms'], message: `的技能 ${JSON.stringify(a)} 不是重火器` });
  for (const [k, sk] of Object.entries(d.skills)) for (const a of (sk as { ward?: { shielded: string[] } }).ward?.shielded ?? []) if (!(d.skills[a] as { held?: object } | undefined)?.held) ctx.addIssue({ code: 'custom', path: ['skills', k, 'ward', 'shielded'], message: `的技能 ${JSON.stringify(a)} 不是按住的` }); // 圣光护盾 (BACKLOG 330)
  const o = d.skillbar.order;
  o.forEach((id, i) => {
    if (!Object.hasOwn(d.skills, id)) ctx.addIssue({ code: 'custom', path: ['skillbar', 'order', i], message: `里的技能 ${JSON.stringify(id)} 不存在` });
    else if (o.indexOf(id) !== i) ctx.addIssue({ code: 'custom', path: ['skillbar', 'order', i], message: `里的技能 ${JSON.stringify(id)} 写了两次` });
  });
  for (const id of Object.keys(d.skills)) if (!o.includes(id)) ctx.addIssue({ code: 'custom', path: ['skillbar', 'order'], message: `里少了技能 ${JSON.stringify(id)}` });
}
