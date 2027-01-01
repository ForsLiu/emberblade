// Branch data (data/branches.json, SPEC M3 3.–7.) as zod schemas; logic/schema.ts puts it into the game data.
import { z } from 'zod';
import { num, prob, hitFields, BlastSpec, Box, HitSpec, MeleeHit, AIL } from './schemaBase';

/** Every class's branches; which class has which is `branches` in data/classes.json (BACKLOG 201). */
export const BRANCH_IDS = ['blood', 'rune', 'saint', 'cannon', 'clock', 'pistol', 'element', 'summon', 'chrono', 'raven', 'venom', 'hunter', 'paladin', 'judge', 'dragon'] as const;
/** 剑圣's four weapons (SPEC M3.6 9.): 巨剑 is the base moves changed by `atk`. */
export const WEAPONS = ['great', 'tachi', 'dual', 'light'] as const;
/** 双枪客's five kinds of bullet (BACKLOG 209), as they lie on the 换弹 panel: up, left, down, right, the middle. */
export const AMMO = ['fire', 'glue', 'burst', 'pierce', 'bounce'] as const;
/** What 火花 can be (BACKLOG 324, logic/shapes.ts), in the order of 换形's panel. */
export const SHAPES = ['free', 'ward', 'drill', 'wing', 'mount'] as const;
export { AIL };
export const CircleSkill = z.object({ t: num, kind: z.enum(['ice', 'fire', 'plague']), erupt: HitSpec, status: AIL });
/**
 * A branch's core passives (SPEC M3 5.–7.), each branch writing its own. 血刃: `rage` tiers (below that share of max HP:
 * damage multiplier and `spd` added to attack speed and cast speed (BACKLOG 67); the lowest `below` that applies wins), `leech` (share of a skill hit's damage healed)
 * and `leechCap` (share of max HP one cast can heal that way).
 */
export const RageTier = z.object({ below: prob, dmg: num.min(1), spd: num.min(0) });
/**
 * 灵阵师 (BACKLOG 47, 91): `circle` the shared circle rules — no cap on how many are
 * out at once (docs/PILLARS.md 不设上限; the HUD draws at most `hud` rings, then ×N), laid `ahead` px in front, an ellipse `rx` × `ry`, lasting `life` s and blinking the last `blink` s, a status
 * tick every `tick` s, and `inBuff` more damage while the hero stands in any circle (not stacking).
 */
/** data/circles.json (BACKLOG 83): the circle shape anyone's circle skill lays (it moved out of 灵阵师's core). */
export const Circles = z.object({ hud: num.int().min(1), ahead: num, rx: num.positive(), ry: num.positive(), life: num.positive(), blink: num.min(0), tick: num.positive() });
/**
 * 剑圣 (BACKLOG 48): `chain` is 连斩心得 — a skill unlike the last one, within `gap` s of its end, adds a stack (no cap, BACKLOG 81: each stack goes `life` s after it came; the HUD draws at most `hud` swords, then ×N),
 * each worth `step` more damage on skill hits. `weapons` (BACKLOG 92, SPEC M3.6 9.): what the attack chain (atk1–3, dash)
 * becomes with that weapon in hand (a move a weapon leaves out is the base one, changed by `atk`: × `mult`, the box's reach ×
 * `reach`, all its times × `time`, hit-stop + `stop`, every hit heavy); `dir` / `key` its cell and key on the 换剑 panel;
 * `critStatus` put on a target the hero crits; `moveAtk` the share of walking speed the hero walks at in the attack chain.
 * Each run starts with `start` in hand. `draw` / `slash` (BACKLOG 93) change 拔刀术 and 剑气斩 with that weapon in hand:
 * `draw` — the cut's `depth` and `mult` ×, `heavy`; the charge filling in `charge` × the time and dashing `dist` × as far;
 * `cuts` cuts `every` s apart, each `each` × the charged multiplier; or a `beam` shot from where the hero stands
 * (`range` growing with the charge). `slash` — the wave's own numbers (`pierce` through everyone, `push` the share an
 * elite / a boss is carried along, a small monster all the way), `twin` two waves that far apart crossing `cross` px ahead,
 * `edge` flying to the room's edge. `pct` (光剑): every wave the hero's own skills send carries 百分比掉血.
 */
export const WeaponMove = z.object({ dur: num, cancel: num, lunge: z.tuple([num, num, num]).optional(), hits: z.array(MeleeHit).min(1) }).strict();
const WeaponDraw = z.object({ depth: num.positive().optional(), mult: num.positive().optional(), heavy: z.boolean().optional(),
  charge: num.positive().optional(), dist: num.positive().optional(), cuts: num.int().min(2).optional(), every: num.positive().optional(), each: num.positive().optional(),
  beam: z.object({ range: z.tuple([num.positive(), num.positive()]), speed: num.positive(), depth: num.positive() }).strict().optional() }).strict();
const WeaponSlash = z.object({ mult: num.positive(), speed: num.positive().optional(), range: num.positive().optional(), depth: num.positive().optional(), top: num.positive().optional(),
  pierce: z.boolean().optional(), push: z.object({ elite: prob, boss: prob }).strict().optional(), heavy: z.boolean().optional(),
  twin: num.positive().optional(), cross: num.positive().optional(), edge: z.boolean().optional() }).strict();
export const Weapon = z.object({ name: z.string().min(1), dir: z.enum(['up', 'left', 'down', 'right']), key: z.string().min(1),
  atk: z.object({ mult: num.positive(), reach: num.positive(), time: num.positive(), stop: num.min(0), heavy: z.boolean() }).strict().optional(),
  atk1: WeaponMove.optional(), atk2: WeaponMove.optional(), atk3: WeaponMove.optional(), dash: WeaponMove.optional(),
  critStatus: AIL.optional(), moveAtk: prob.optional(), draw: WeaponDraw.optional(), slash: WeaponSlash.optional(), pct: prob.optional() }).strict();
export const ChainCore = z.object({ gap: num.positive(), step: num.min(0), life: num.positive(), hud: num.int().min(1) });
/**
 * 重炮手's 过热 (BACKLOG 207, logic/heat.ts): full at `max`; each point deals `per` more; `wait` s after a 重火器 last fired it cools by
 * `cool` a second; full, the 重火器 lock for `lock` s. From `warn` the whistle and the mark on the bar, from `haze` the air shimmers; stats count the time from `half`.
 */
export const HeatCore = z.object({ max: num.positive(), per: num.min(0), wait: num.min(0), cool: num.positive(), lock: num.positive(), half: num.positive(), haze: num.positive(), warn: num.positive() }).strict()
  .refine((h) => h.haze <= h.warn && h.warn < h.max, '热量要 haze ≤ warn < max');
/** 发条师's 上发条 (BACKLOG 208, logic/machines.ts): a 后跳 or 前滚翻 within `reach` px of a machine winds it full, its spring × `loose` of what it was; it works × `rate` as fast for `time` s.
 * BACKLOG 245: how fast it works by how much of its spring is left (`pace`: none, half, all of it; evenly in between), and only one with an enemy within `near` px (to its body's edge) is wound; in 总动员 one with less than `ask` of its spring shows it wants to be. */
export const WindCore = z.object({ reach: num.positive(), loose: num.positive().lt(1), rate: num.min(1), time: num.min(0), pace: z.tuple([num.positive(), num.positive(), num.positive()]), near: num.positive(), ask: prob }).strict()
  .refine((w) => w.pace[0] < w.pace[1] && w.pace[1] < w.pace[2], '越松越慢：pace 要从小到大');
/**
 * 双枪客's 双枪 (BACKLOG 209, logic/gunner.ts): `mag` shots in the two 弹巢; 点射, 连射 and 重弹 fire two bullets of `mult` each, `gap` s
 * apart, `stop` s of hit-stop each; 快枪's are × `fan` each; `moveAtk` the share of walking speed kept while shooting; a bullet deals `up` more to an enemy within `near` px.
 */
export const TwinCore = z.object({ mag: num.int().positive(), moveAtk: prob, gap: num.positive(), mult: z.object({ atk1: num.positive(), atk2: num.positive(), atk3: num.positive() }).strict(), stop: num.min(0), fan: num.positive(), near: num.positive(), up: num.min(0) }).strict();
const round = { name: z.string().min(1), col: z.string().regex(/^#[0-9a-fA-F]{6}$/) }, side = { ...round, dir: z.enum(['up', 'left', 'down', 'right']), key: z.string().min(1) };
/**
 * 五种子弹 (BACKLOG 209, logic/ammo.ts), each run from `start`; `dir` / `key` the cell and key on the 换弹 panel, `mid` the middle one.
 * `fire` burns; `glue` slows, a layer each `every` s at most, bound at `full` layers; `burst` goes off as `blast` round the one it
 * struck; `pierce` goes on through and takes `pct` of what each has left, each `every` s at most; `bounce` goes on to another within `reach` px at × `mult`.
 */
export const AmmoCore = z.object({ start: z.enum(AMMO), fire: z.object({ ...side, /** `aim` of each: what 致命一枪 aimed full makes of it (BACKLOG 216): every tick of the burn × `tick`; a blast of `r` × `mult`; `pct` instead; on to `n`, one after another. 黏胶弹 holds at once. */ aim: z.object({ tick: num.min(1) }).strict() }).strict(), glue: z.object({ ...side, every: num.positive(), full: num.int().min(2) }).strict(), burst: z.object({ ...side, blast: BlastSpec, aim: z.object({ r: num.positive(), mult: num.positive() }).strict() }).strict(),
  pierce: z.object({ ...side, pct: prob, every: num.positive(), aim: z.object({ pct: prob }).strict() }).strict(), bounce: z.object({ ...round, dir: z.literal('mid'), reach: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0), aim: z.object({ n: num.int().min(1) }).strict() }).strict() }).strict();
/**
 * 元素反应 (BACKLOG 252, logic/reaction.ts). Every radius is an ellipse on the floor, its depth × `yScale`. The mark that set one off goes to those within `throw` px, about `hop` s on its way; at most `each`
 * go off a step. `steam`: every `every` s for `time` s, `mult` of damage over time to those in it, under `top` px. `shatter`: `own` for itself (frozen: × `frozen`), `near` for those within `r` px. `overload`: a blast.
 */
export const ReactCore = z.object({ throw: num.positive(), yScale: num.positive(), hop: num.positive(), each: num.int().positive(),
  steam: z.object({ r: num.positive(), time: num.positive(), every: num.positive(), mult: num.positive(), top: num.positive() }).strict(),
  shatter: z.object({ r: num.positive(), frozen: num.min(1), own: z.object(hitFields).strict(), near: z.object(hitFields).strict() }).strict(), overload: BlastSpec }).strict();
/**
 * 共鸣 (BACKLOG 253, logic/bond.ts): the line through the 精灵 of one kind, from the hero's hand on. It is `half` px to either side, `more` for each one after the first, the depth × `yScale`, and strikes whoever is on it, under
 * `top` px, every `every` s; × `sweep` where it goes sideways faster than `fast` px/s. Each one after the first: line and spirits of the kind deal `up` more. Longer than `far` px all together, it is slack.
 */
export const BondCore = z.object({ half: num.positive(), more: num.min(0), up: num.min(0), every: num.positive(), sweep: num.min(1), fast: num.positive(), far: num.positive(), yScale: num.positive(), top: num.positive(), hit: z.object(hitFields).strict() }).strict();
/** 旧我 (BACKLOG 254, logic/past.ts): `after` s later he does it once more, × `mult`. */
export const PastCore = z.object({ after: num.positive(), mult: num.positive() }).strict();
/** 背刺 (BACKLOG 287, logic/back.ts): a blow from behind deals `up` more and always crits, the hero's crit rate added to that crit's damage. */
export const BackCore = z.object({ up: num.positive() }).strict();
/**
 * 毒牙 (BACKLOG 288, logic/venom.ts). 淬毒 `coat`: a layer lasts `time` s and deals `mult` × attack every `tick` s; one more every `fog` s in his smoke, every `seep` s for each 飞刀 left in somebody. `pull`: one drawn out deals `mult` in place of `moves.assassin.pull` and leaves `coat` layers, what poison was still on it (BACKLOG 313). 五毒 `five`: `up` more for each
 * sort of 异常 on them, what goes on hurting × `full` on top with all five; both go on `after` s at the count a 引爆 has taken off (BACKLOG 308).
 */
export const VenomCore = z.object({ coat: z.object({ time: num.positive(), tick: num.positive(), mult: num.positive(), fog: num.positive(), seep: num.positive() }).strict(), pull: z.object({ mult: num.positive(), coat: num.int().min(1) }).strict(), five: z.object({ up: num.positive(), full: num.min(1), after: num.min(0) }).strict() }).strict();
/** 狩猎标记 (BACKLOG 289, logic/hunt.ts): an arrow deals the 猎物 `arrow` more, a trap `trap` times as much; it walks `walk` faster, a boss `bossWalk`; a boss's weak spot is lit for the last `early` s before it starts something. */
export const HuntCore = z.object({ arrow: num.positive(), trap: num.min(1), walk: num.min(0), bossWalk: num.min(0), early: num.positive() }).strict();
/** 圣能 (BACKLOG 321, logic/holy.ts): up to `n` stages, each `time` s on its own: `up` more dealt, `taken` less taken; with all of them every blow of his own is followed `ray.after` s later by one of `ray.mult`. */
export const HolyCore = z.object({ n: num.int().positive(), up: num.positive(), taken: prob, time: num.positive(), /** after a beat they go out so many s one after another */ gap: num.positive(), ray: z.object({ after: num.min(0), mult: num.positive() }).strict() }).strict();
/** 罪状, 罪匣 (BACKLOG 322, logic/sins.ts): for each 罪状 `up` more dealt, `more` on top by 惩戒; each such blow draws `each` for every one of them into the box, which holds `max`; of several it strikes the one with the most counts in full, each other `rest` of it. */
export const SinCore = z.object({ up: num.positive(), more: num.positive(), box: z.object({ max: num.positive(), each: num.positive(), rest: prob }).strict(),
  /** 夜罚者 (BACKLOG 323, logic/night.ts): `leak` runs out of the box a second; `up` more dealt; his skills × `big` as wide; `back` s of nothing touching him as he changes back. */ night: z.object({ leak: num.positive(), up: num.positive(), big: num.min(1), back: num.min(0) }).strict() }).strict();
/**
 * 火花's shapes (BACKLOG 324, logic/shapes.ts, logic/pet.ts), each run from `start`; `dir`, `key` its cell on 换形's panel and the way held for it. `needs`: the skill that teaches it. `bite`: what 盾砸 brings
 * with it, `after` s later: `free` she bites the nearest it struck, `ward` all of them take a mouthful of fire. `guard`: 举盾's own two numbers while she is the shield; `spout`: fire out of her mouth after a 完美举盾.
 */
const bite = z.object({ after: num.min(0), mult: num.positive(), status: AIL.optional() }).strict(), cell = { name: z.string().min(1), dir: z.enum(['up', 'left', 'down', 'right']), key: z.string().min(1) };
export const ShapeCore = z.object({ start: z.enum(SHAPES), free: z.object({ name: z.string().min(1), dir: z.literal('mid'), bite }).strict(),
  ward: z.object({ ...cell, guard: z.object({ take: prob, move: prob }).strict(), bite, spout: z.object({ after: num.min(0), box: Box, ...hitFields }).strict() }).strict(),
  drill: z.object(cell).strict(), /** `air` (BACKLOG 332): a cut in the air that strikes holds him up `hang` s, `most` in all till he lands; the shield held up there, `guard` s. A cut takes him down till he is `low` px over the head of whoever is before him (below 0: under the top of it, where small ones reach him too); 俯冲 ends `short` px before whoever it is for. */ wing: z.object({ ...cell, needs: z.string().min(1), air: z.object({ hang: num.positive(), most: num.positive(), guard: num.positive(), low: num, short: num.min(0) }).strict() }).strict(), /** His own speed × `speed` on her back; `armor`: nothing staggers him there (BACKLOG 333). */ mount: z.object({ ...cell, needs: z.string().min(1), speed: num.min(1), armor: z.boolean() }).strict() }).strict();
export const BranchCore = z.object({ shapes: ShapeCore.optional(), sins: SinCore.optional(), holy: HolyCore.optional(), hunt: HuntCore.optional(), venom: VenomCore.optional(), back: BackCore.optional(), react: ReactCore.optional(), bond: BondCore.optional(), past: PastCore.optional(), rage: z.array(RageTier).optional(), leech: prob.optional(), leechCap: prob.optional(), inBuff: num.min(0).optional(),
  heat: HeatCore.optional(), /** 发条军团 (BACKLOG 208): "deal more" of every machine for each one out. */ legion: num.min(0).optional(), wind: WindCore.optional(), twin: TwinCore.optional(), ammo: AmmoCore.optional(), chain: ChainCore.optional(), start: z.enum(WEAPONS).optional(), weapons: z.object({ great: Weapon, tachi: Weapon, dual: Weapon, light: Weapon }).strict().optional() });
/**
 * Auto-fight rules shared by a branch (SPEC M3 10.): 灵阵师 lays a circle while there are fewer than `circles` (the bot's own
 * number, not a game cap) or the oldest has under `refresh` s left. Each skill's own numbers are its `bot` (data/skills.json).
 * 重炮手 (BACKLOG 207): it shoots from `stand` px off, and lets the heat out from `vent` on. 发条师 (BACKLOG 208): 齐射 with
 * `rally` machines out or more; a machine within `wind.far` px with less than `wind.left` of its spring left is rolled past.
 * 召唤师 (BACKLOG 253): calls until `bond.held` of the MP is held, changes sides every `side` s, `off` px beyond whom he fights; trades with a 精灵 `trade` px off or more.
 * 奇术师 (BACKLOG 254): having thrown a well he goes `out` px farther off.
 * 影舞者 (BACKLOG 287): leaves an 影印 within `imprint.near` px of whom he fights (`row` px off his row), and goes back to it once that is their back, no farther than `imprint.far` px from them.
 * 毒牙 (BACKLOG 288): 引爆 with `venom.kinds` sorts of 异常 on somebody; if his skills cannot put that many on, with all they can once one of them has under `venom.late` s left; before a blow it can break with `venom.brk`.
 * 猎人 (BACKLOG 289): stands `hunt.behind` px behind a trap of his that lies within `row` px of his row (give or take `off`); with somebody nearer than `hop` px and none between them, a 后跳.
 * 双枪客 (BACKLOG 209): changes bullets every `every` s at most, by who is within `far` px: `crowd` in a row (`row` px off it) or in a bunch, some apart, one big one.
 */
export const BranchBot = z.object({ hunt: z.object({ behind: num.positive(), off: num.positive(), row: num.positive(), hop: num.positive(), /** it steps out of the row of what flies at it from no farther than this, px (BACKLOG 307) */ orb: num.positive(), /** whoever keeps that far off himself is gone in to, not lured */ far: num.positive() }).strict().optional(), venom: z.object({ kinds: num.int().min(1), brk: num.int().min(1), late: num.positive(), /** 撕裂 no farther off than this, or later than its own cooldown: else 撒沙, 酸液瓶, 麻痹针 are kept for it (BACKLOG 295) */ soon: num.min(0), /** with so many layers on it does not wait any longer (BACKLOG 293) */ layers: num.int().min(1) }).strict().optional(), imprint: z.object({ near: num.positive(), far: num.positive(), row: num.positive() }).strict().optional(), circles: num.int().min(1).optional(), refresh: num.min(0).optional(), stand: num.positive().optional(), out: num.positive().optional(), vent: num.positive().optional(), rally: num.int().min(1).optional(), wind: z.object({ far: num.positive(), left: prob }).strict().optional(),
  bond: z.object({ held: prob, side: num.positive(), off: num.positive(), trade: num.positive() }).strict().optional(),
  ammo: z.object({ every: num.positive(), far: num.positive(), row: num.positive(), crowd: num.int().min(2), hurt: num.min(0).max(1) }).strict().optional() });
/** `sig` is the skill the master teaches (BACKLOG 83: still the second branch skill; 90–92 make it the signature one), `passives` their names. */
export const Branch = z.object({ name: z.string().min(1), master: z.string().min(1), line: z.string().min(1), col: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sig: z.string().min(1), passives: z.array(z.string().min(1)), core: BranchCore.optional(), bot: BranchBot.optional() });
