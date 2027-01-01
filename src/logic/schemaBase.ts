// Shared pieces of the data schemas (logic/schema.ts, logic/branchSchema.ts): numbers, attack boxes, hits and moves.
import { z } from 'zod';

export const num = z.number();
export const opt = num.optional();
export const prob = num.min(0).max(1);

/** Attack box: [near edge in front, far edge in front, depth, bottom height, top height]. */
export const Box = z.tuple([num, num, num, num, num]);
/** `heavy`: a heavy hit (重击) pushes the boss farther and interrupts its wind-ups (BACKLOG 16). */
/** `pct` (BACKLOG 68, SPEC M3.5 4.): besides the direct damage, take that share of the target's current HP (百分比掉血). */
/** The ailments of data/status.json (SPEC M3 4.); keep in step with its keys. */
export const AIL = z.enum(['slow', 'freeze', 'bind', 'bleed', 'burn', 'poison', 'break', 'shock', 'blind', 'numb', 'feeble', 'fear']);
/** `status` (BACKLOG 86): a hero hit that lands also puts that ailment on the target (裂骨斩's bleed). */
/** `critStatus` (BACKLOG 96): a hero crit with this hit puts that ailment on (轮斩's 太刀 turn; logic/saint.ts weaponCrit). */
export const hitFields = { mult: opt, knock: opt, lift: opt, stun: opt, stop: opt, shake: opt, /** s the one struck shows white (none written: the usual; 加特林's is short, or it would never stop, BACKLOG 214) */ flash: num.positive().optional(), heavy: z.boolean().optional(), /** no more than its number (BACKLOG 258): it staggers and pushes nobody */ light: z.literal(true).optional(), /** a boss goes on with what he is about, and gives half the ground (快刺, 反撩: BACKLOG 293) */ quick: z.literal(true).optional(), /** a crit for certain (致命一枪 aimed full, BACKLOG 216) */ crit: z.literal(true).optional(), pct: num.min(0).max(1).optional(), status: AIL.optional(), /** … for so many s, not the usual (破甲斩, BACKLOG 319) */ secs: num.positive().optional(), /** 惩戒 (BACKLOG 322, logic/sins.ts): a 惩戒骑士's draws 长夜 and is the harder for each 罪状; `draws`: no more than that, it leaves no 虚弱 (夜劈, 开匣, 化身, BACKLOG 323) */ punish: z.union([z.literal(true), z.literal('draws')]).optional(), /** … and its multiplier so much more for each (处刑, BACKLOG 331) */ sin: num.positive().optional(), critStatus: AIL.optional(), /** a 毒牙's own hand leaves so many layers of poison with it, in place of its `status` (BACKLOG 288, logic/venom.ts) */ coat: num.int().positive().optional(), /** back on its feet it stands dizzy so many s more; a boss does not (盾击, BACKLOG 316) */ daze: z.object({ mob: num.positive(), elite: num.positive() }).strict().optional(), /** whoever is off the floor is struck down to it, px/s (空斩's third, BACKLOG 332) */ slap: num.positive().optional(), /** whoever small stands on the floor goes down, for so many s (重锤's crack, BACKLOG 318) */ trip: num.positive().max(0.8).optional() };
export const HitSpec = z.object(hitFields);
/** `close` (散弹, BACKLOG 202): an enemy within that many px in front takes × `mult` of it, as a 重击 when `heavy`. */
export const Close = z.object({ within: num.positive(), mult: num.positive(), heavy: z.boolean() }).strict();
/** `gun` (BACKLOG 204): a blow of the 枪手's gun (the 枪托, 散弹, 跃射, …): it sets off a 手雷 it reaches. */
const gun = z.literal(true).optional();
export const MeleeHit = z.object({ t: num, box: Box, close: Close.optional(), gun, /** draws the 飞刀 out of whom it strikes (BACKLOG 282) */ pull: z.literal(true).optional(), /** leaves that many 飞刀 of no belt's in whom it strikes (甩刀, BACKLOG 284) */ stick: num.int().positive().optional(), /** ties whom it strikes together (缚链, BACKLOG 294) */ tie: z.literal(true).optional(), /** an arrow (蓄力射击, BACKLOG 296) */ arrow: z.literal(true).optional(), /** into the 猎物 it strikes all that sticks in it goes in deep */ drive: z.literal(true).optional(), /** what the shield has taken goes out with it (还礼, BACKLOG 316, logic/gift.ts) */ gift: z.literal(true).optional(), ...hitFields });
/** `once`: each enemy is hit at most once per cast (饮血突进, BACKLOG 46). */
export const MultiSpec = z.object({ from: num, to: num, every: num, box: Box, once: z.boolean().optional(), gun, /** 双枪连射 (BACKLOG 216): another bullet the other way, on the same box behind; nobody takes both. */ back: z.literal(true).optional(), ...hitFields });
/** Something of the hero's that goes off on the floor (logic/blast.ts): radius `r`, its depth × `yScale`, `top` px high. */
const blastFields = { r: num.positive(), yScale: num.positive(), top: num.positive(), ...hitFields };
export const BlastSpec = z.object(blastFields).strict();
/** `depth` / `top`: how far off its row and how high it reaches (default 18 and 18 above itself; 裂空波, BACKLOG 48). */
/** `pierce` false (剑气斩, BACKLOG 87): the wave is gone after the first enemy it hits. */
export const WaveSpec = z.object({ t: num, speed: num, range: num, depth: num.positive().optional(), top: num.positive().optional(), pierce: z.boolean().optional(),
  /** 加农炮 (BACKLOG 205): a shell; it goes off where it strikes or its flight ends, on the one it struck too. */ boom: BlastSpec.optional(), ...hitFields });
/**
 * 手雷 (BACKLOG 204, logic/grenade.ts): thrown at `t` s, it lands `dist` px in front (`far` with the way ahead held, `near` with
 * the way back) after `air` s, rolls `roll` px in `rollTime` s and goes off `fuse` s after it left the hand: radius `r`, its depth
 * × `yScale`, `top` px high. Set off by a bullet: at once, × `shot`.
 */
export const LobSpec = z.object({ t: num, dist: num.positive(), far: num.positive(), near: num.positive(), air: num.positive(), roll: num.min(0), rollTime: num.positive(), fuse: num.positive(), shot: num.min(1), ...blastFields }).strict()
  .refine((l) => l.near < l.dist && l.dist < l.far && l.air + l.rollTime <= l.fuse, '手雷要 near < dist < far，滚完（air + rollTime）才炸（fuse）');
/** 快枪 (BACKLOG 204, logic/gunner.ts fanMove): every shot left in the 弹巢, one each `every` s from `t`; it ends `after` s past the last one's turn and can be cancelled `cancel` s after the last shot. */
export const FanSpec = z.object({ t: num, every: num.positive(), after: num.min(0), cancel: num.min(0), shot: WaveSpec }).strict();
/** 加特林 (BACKLOG 214, logic/gatling.ts): a shot every `every` s from `from` for as long as the key is held; `dur` is the shortest it goes. `mp` is paid a second (the first one up front), `heat` is a second's, the cooldown starts once it is over. */
export const HoldSpec = z.object({ from: num.positive(), every: num.positive(), shot: WaveSpec }).strict();
/**
 * 迫击炮 (BACKLOG 214, logic/barrage.ts): fired at `t` s, a shell for each of `at` (px along the way faced) round the nearest enemy `near` to `far` px in front (none: one closer;
 * nobody: `plain` px in front); the first comes down `land` s into the move, the others `every` s apart. Each: radius `r`, its depth × `yScale`, `top` px high.
 */
export const BarrageSpec = z.object({ t: num.positive(), near: num.min(0), far: num.positive(), plain: num.positive(), at: z.array(num).min(1), land: num.positive(), every: num.min(0), ...blastFields }).strict()
  .refine((b) => b.near < b.far && b.t < b.land, '迫击炮要 near < far，先开炮（t）再落地（land）');
/** 滞空射击 (BACKLOG 204): up to `z` px within `rise` s, held there until `to` s, then falling. A move with it can start in the air. */
export const HoverSpec = z.object({ z: num.positive(), rise: num.positive(), to: num.positive() }).strict();
/**
 * A machine (BACKLOG 205, logic/machines.ts), set down at `t` s, `ahead` px in front; its spring runs `life` s, then it falls
 * apart. `windup` (发条兵): at `speed` px/s to an enemy within `sight` px, none: `run` px on; `touch` px off it hops for `hop` s and goes off.
 * `turret` (哨戒炮台): a shot every `every` s at an enemy within `range` px, while the hero is fighting.
 * `bee` (旋翼蜂, BACKLOG 215, logic/bees.ts): `n` of them, each a machine, round the hero at `r` px, `z` px up, `spin` rad/s; a shot at whomever the hero's own hits strike, `every` s apart at most.
 * `guard` (铁卫, BACKLOG 215, logic/ironGuard.ts): walks `ahead` px in front, `back` px behind the hero's row, at `speed`; its body, `half` px either side and `deep` px off its row, stops bullets and orbs. As the hero
 * attacks, `every` s apart at most, its arms close after `wind` s on those within `reach` px in front, `grab.deep` px off the row: struck, dragged up to `pull` px (an elite × `elite`, a boss not) in `time` s, bound for `bind` s.
 */
const setDown = { t: num, ahead: num.min(0), life: num.positive() };
export const MachineSpec = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('windup'), ...setDown, speed: num.positive(), sight: num.positive(), run: num.positive(), touch: num.positive(), hop: num.positive(), blast: BlastSpec }).strict(),
  z.object({ kind: z.literal('turret'), ...setDown, every: num.positive(), range: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0), stop: num.min(0) }).strict(),
  z.object({ kind: z.literal('bee'), ...setDown, n: num.int().positive(), r: num.positive(), z: num.positive(), spin: num.positive(), every: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0), stop: num.min(0) }).strict(),
  z.object({ kind: z.literal('guard'), ...setDown, speed: num.positive(), half: num.positive(), deep: num.positive(), back: num.min(0),
    grab: z.object({ every: num.positive(), wind: num.positive(), reach: num.positive(), deep: num.positive(), /** how high they reach; how far off its middle they hold whom they have, px */ top: num.positive(), chest: num.positive(), pull: num.positive(), elite: prob, time: num.positive(), bind: num.positive(), hit: z.object(hitFields).strict() }).strict() }).strict()]);
/** 超载 (BACKLOG 215, logic/overload.ts): at `t` s every machine goes off where it is; all but the 发条兵 are whole again `back` s later, their springs as they were. */
export const OverloadSpec = z.object({ t: num.positive(), back: num.positive(), blast: BlastSpec }).strict();
/**
 * 齐射 (BACKLOG 208, logic/machines.ts): at `t` s the nearest enemy within `sight` px in front is pointed out for `mark` s: every
 * machine goes for it first, and at once: a 炮台 fires `turret.n` more shots, a 发条兵 runs at it × `run` as fast, a 旋翼蜂 dives on it (there after
 * `bee.after` s), a 铁卫 rushes up at `guard.rush` px/s and, `guard.wind` s later, brings its fists down (BACKLOG 215). The first of
 * all these blows is a 重击, with `first`'s knock, stun and hit-stop.
 */
export const RallySpec = z.object({ t: num, sight: num.positive(), mark: num.positive(), run: num.min(1), first: z.object(hitFields).strict(),
  turret: z.object({ n: num.int().positive(), every: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0), stop: num.min(0) }).strict(),
  bee: z.object({ after: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0), stop: num.min(0) }).strict(),
  guard: z.object({ rush: num.positive(), wind: num.positive(), blast: BlastSpec }).strict() }).strict();
/**
 * 排热冲击 (BACKLOG 207, logic/heat.ts): at `t` s everything within `r` px (its depth × `yScale`, `top` px high) is struck; `r` and
 * `mult` go from the first to the second number, `lift` from 0, with the heat; while 过热 it counts as `locked` of the full heat.
 */
export const RingSpec = z.object({ t: num, r: z.tuple([num.positive(), num.positive()]), mult: z.tuple([num.positive(), num.positive()]), lift: num.min(0), locked: prob,
  yScale: num.positive(), top: num.positive(), knock: num.min(0), stun: num.min(0), stop: num.min(0), heavy: z.boolean() }).strict();
/**
 * 飞弹 (BACKLOG 247, logic/mage.ts): out at `t` s at `speed` px/s for `life` s after whoever was picked as it left (`aim`), its way turning at most `turn` degrees a
 * second; `side`: set off that many degrees off the way faced. It strikes within `r` px (half the body on top), `depth` px off its row, under `top` px; gone at the first.
 */
export const BoltSpec = z.object({ t: num, speed: num.positive(), life: num.positive(), turn: num.min(0), side: num.optional(), r: num.positive(), depth: num.positive(), top: num.positive(), ...hitFields }).strict();
/** 坠地 (BACKLOG 247): straight down at `speed` px/s; the `blast` goes off where it lands. */
export const PlungeSpec = z.object({ /** the 法杖 and he on the way down, against the three of 天洞 only (BACKLOG 270) */ body: Box, speed: num.positive(), blast: BlastSpec }).strict();
/** 钻地 (BACKLOG 325, logic/burrow.ts): under the floor from `down` to `up` s, to the feet of the nearest within `reach` px and `deep` px off his row, before him first (nobody: `plain` px ahead); `blast` as he comes up. */
export const BurrowSpec = z.object({ down: num.positive(), up: num.positive(), reach: num.positive(), deep: num.positive(), plain: num.positive(), blast: BlastSpec }).strict().refine((b) => b.down < b.up, '钻地要 down < up');
/** 上挑 (BACKLOG 332, logic/wings.ts): he goes up after whom he has thrown up. */
export const LeapSpec = z.object({ t: num.positive(), vz: num.positive() }).strict();
/** 空中冲刺: no lower than `high` px, there in `up` s, and no lower till `to` s; the way along is the move's `lunge`. */
export const GlideSpec = z.object({ high: num.positive(), up: num.positive(), to: num.positive() }).strict();
/** 俯冲: on the floor he first goes `high` px up, by `from` s; off it he is `quick` s short of that at once. From `from` to `to` s `dist` px ahead and down to the floor, `body` once on each he meets, then `blast`. */
export const SwoopSpec = z.object({ from: num.positive(), to: num.positive(), quick: num.positive(), high: num.positive(), dist: num.positive(), body: z.object({ box: Box, ...hitFields }).strict(), blast: BlastSpec }).strict().refine((s) => s.from < s.to && s.quick < s.from, '俯冲要 quick < from < to');
/**
 * 冲锋 (BACKLOG 315, logic/shieldman.ts), all through the move's `lunge`: whoever small is within `deep` px of his row, lower than `top`, goes along before the shield, whose face is `at` px ahead
 * of him, and can do nothing till `hold` s after; an elite goes `elite` × as fast, and he with it; a boss stops him. Driven into a wall each takes `wall` once more, after the move's own hit.
 */
export const RamSpec = z.object({ at: num.positive(), deep: num.positive(), top: num.positive(), /** [px, how many]: each small one met after the first that much farther out, no more than so many behind one another: three are not seen as one (BACKLOG 320) */ gap: z.tuple([num.min(0), num.min(0)]), elite: prob, hold: num.positive(), wall: HitSpec }).strict();
/** 飞刀 (BACKLOG 282, logic/knives.ts): off at `t` s, `up` px above or below the hand, straight on at `speed` px/s for `range` px; within `depth` px of its row, under `top` px, it sticks in the first it meets. */
export const KnifeSpec = z.object({ t: num, up: num.optional(), speed: num.positive(), range: num.positive(), depth: num.positive(), top: num.positive(), /** an arrow (BACKLOG 289): a 猎物 takes more of it */ arrow: z.literal(true).optional(), ...hitFields }).strict();
/** 坠刺 (BACKLOG 282): from its first hit's `t` on aslant down, `speed` px/s ahead and `fall` down, that hit live till it lands; it lands: over whoever it struck in `over` s, `hop` px above them at the most, down `past` px beyond them. */
export const DiveSpec = z.object({ speed: num.positive(), fall: num.positive(), over: num.positive(), hop: num.min(0), past: num.positive() }).strict();
/** 烟雾弹 (BACKLOG 282, logic/smoke.ts): at `t` s the `blast` round his feet and a cloud as wide for `time` s; in it he is lost to whoever looks for him, as long as `lose` says; the first blow from it, or up to `after` s out of it, crits. */
export const SmokeSpec = z.object({ t: num.min(0), time: num.positive(), lose: z.object({ mob: num.min(0), elite: num.min(0) }).strict(), after: num.min(0), blast: BlastSpec }).strict();
/** 影步 (BACKLOG 284, logic/shade.ts): at `t` s he is behind the nearest in front, up to `reach` px off and `depth` px across, `gap` px from its back, his face to it, and the move's hit follows; nobody there: `plain` px on, no hit. */
export const SlipSpec = z.object({ t: num.min(0), reach: num.positive(), depth: num.positive(), gap: num.min(0), plain: num.positive() }).strict();
/**
 * 影印 (BACKLOG 287, logic/shade.ts): at `t` s one is left at his feet for `time` s. With one there the press is the `jump` back to it instead, however far, a move of its own: at its `t` s he is there, the `blast` round him,
 * and where he was a new one. The cooldown is the jump's, from when he is there.
 */
export const ImprintSpec = z.object({ t: num.min(0), time: num.positive(), jump: z.object({ t: num.min(0), dur: num.positive(), cancel: num.positive(), inv: z.tuple([num, num]), blast: BlastSpec }).strict() }).strict().refine((s) => s.jump.t < s.jump.cancel && s.jump.cancel <= s.jump.dur, '影印的跳要 t < cancel ≤ dur');
/** 缚链 (BACKLOG 294, logic/chain.ts): whom the move's hit strikes are tied together for `time` s; the small ones hauled up to `pull.px` toward their middle in `pull.time` s. `share` of the heaviest blow of each move that strikes any of them goes to the rest, `beat` s after the last of it; tied, they stare `stare` times as long. */
export const ChainSpec = z.object({ time: num.positive(), share: prob, beat: num.min(0), stare: num.min(1), pull: z.object({ px: num.min(0), time: num.positive() }).strict() }).strict();
/** 影分身 (BACKLOG 294, logic/decoy.ts): at `t` s his shadow gets up where he stands, for `time` s. Whoever is within `near` px takes it for him as long as `hold` says (a boss only looks round at it); with each blow of his 普攻 it strikes the nearest, within `reach` px and `depth` off its row, × `k`. */
export const DecoySpec = z.object({ t: num.min(0), time: num.positive(), near: num.positive(), hold: z.object({ mob: num.positive(), elite: num.positive(), boss: num.min(0) }).strict(), k: num.positive(), reach: num.positive(), depth: num.positive() }).strict();
/** 影杀 (BACKLOG 294, logic/decoy.ts): at `t` s everybody within `r` px (its depth × `yScale`) with their back to him takes `mult`, a 重击; nobody so: the nearest takes `one`, no 重击. */
export const KillSpec = z.object({ t: num.min(0), r: num.positive(), yScale: num.positive(), top: num.positive(), mult: num.positive(), one: num.positive(), knock: num.min(0), stun: num.min(0), stop: num.min(0) }).strict();
/**
 * 锁链钩 (BACKLOG 284, logic/shade.ts): the hook is off at `t` s at `speed` px/s for `range` px, within `depth` px of his row and under `top` px; the first it meets is struck. In `drag` s
 * a small one is hauled to `to` px in front of him; whoever will not be hauled hauls him, to `stand` px off its edge.
 */
export const HookSpec = z.object({ t: num.min(0), speed: num.positive(), range: num.positive(), depth: num.positive(), top: num.positive(), to: num.positive(), stand: num.min(0), drag: num.positive(), ...hitFields }).strict();
/**
 * 捕兽夹 (BACKLOG 285, logic/traps.ts): laid at `t` s `ahead` px in front, open `set` s later, there for `time` s. Whoever on the floor comes within `reach` px of its middle (an elite, a boss: half its
 * own width) is struck; a small one is held `hold` s (`bind`, data/status.json: an elite less, a boss not); set off by another's blast it jumps `leap` px for somebody. 爆炸陷阱 (BACKLOG 296): `fuse` s after somebody has trodden on it the `blast`
 * goes off instead, and every open trap it reaches `chain` s later.
 */
export const TrapSpec = z.object({ t: num.min(0), ahead: num.min(0), set: num.min(0), time: num.positive(), reach: num.positive(), hold: num.positive().optional(), leap: num.positive().optional(), fuse: num.min(0).optional(), chain: num.positive().optional(), blast: BlastSpec.optional(), ...hitFields }).strict()
  .refine((s) => (s.blast ? s.hold === undefined && s.mult === undefined && s.fuse !== undefined && s.chain !== undefined : s.hold !== undefined && s.mult !== undefined), '陷阱写 hold 和 mult（捕兽夹），或者写 blast、fuse、chain（爆炸陷阱），二选一');
/** 营火 (BACKLOG 296, logic/hunterArts.ts): lit at `t` s `ahead` px in front, for `time` s. Within `r` px (depths × `yScale`) he gets back `heal` of his HP a second; whoever comes within `burn` px is set burning, every `every` s; a trap within `traps` px that has gone off is laid again `again` s later, if it still burns. */
export const FireSpec = z.object({ t: num.min(0), ahead: num.min(0), time: num.positive(), r: num.positive(), yScale: num.positive(), heal: prob, burn: num.positive(), every: num.positive(), traps: num.positive(), again: num.positive() }).strict();
/** 引爆 (BACKLOG 288, logic/venom.ts): at `t` s his fingers snap; `beat` s later everybody who then had any of the five 异常 on within `r` px (its depth × `yScale`) takes all that was still to come of them × `more`, and `mult` for each sort; a 重击 from `heavyAt` sorts on. */
export const SnapSpec = z.object({ t: num.min(0), beat: num.min(0), r: num.positive(), yScale: num.positive(), more: num.min(1), mult: num.positive(), heavyAt: num.int().min(1), knock: num.min(0), stun: num.min(0), stop: num.min(0) }).strict();
/** 闪现 (BACKLOG 247): from `t` s, within `time` s, `dist` px the way held along the room and `deep` px across it (none held: the way faced); `at` s in, the `blast` goes off where the hero stood. In the air too. */
export const BlinkSpec = z.object({ t: num.min(0), time: num.positive(), dist: num.positive(), deep: num.positive(), at: num.min(0), blast: BlastSpec }).strict();
/** Where a throw may come down (logic/arcane.ts crowdSpot): `near` to `far` px in front, where the most enemies are; nobody there: `plain`. */
const spot = { t: num.min(0), near: num.min(0), far: num.positive(), plain: num.positive() };
/** 引星 (BACKLOG 249): called at `t` s, down `land` s into the move. */
export const StarSpec = z.object({ ...spot, land: num.positive(), ...blastFields }).strict().refine((s) => s.near < s.far && s.t < s.land, '引星要 near < far，先拽（t）再落地（land）');
/** 酸液瓶 (BACKLOG 295, logic/venomArts.ts): out of his hand at `t` s, `fly` s in the air; it breaks (the blast, its `status`, and 破甲), and the pool stays `time` s: every `every` s whoever stands in it burns on. */
export const AcidSpec = z.object({ ...spot, /** looks for them this far off: thrown as far as it goes it still splashes them */ see: num.positive(), fly: num.positive(), time: num.positive(), every: num.positive(), ...blastFields }).strict().refine((s) => s.near < s.far && s.far <= s.see && s.every <= s.time, '酸液瓶要 near < far ≤ see，every ≤ time');
/** 撕裂 (BACKLOG 295): the first cut at `from` s, one more every `every` s, `n` of them and one more on whoever for each of the five 异常 it had on; the first leaves it bleeding, each puts all of those back to their full time. */
export const RendSpec = z.object({ from: num.min(0), every: num.positive(), n: num.int().positive(), box: Box, ...hitFields }).strict();
/**
 * 引力井 (BACKLOG 249): thrown at `t` s, for `time` s it draws whoever is within `r` px (its depth × `yScale`) to its middle at `speed` px/s (an elite × `elite`, a boss
 * not at all) and strikes them with `hit` every `every` s, the first at once; then it shuts: `blast`.
 */
export const PitSpec = z.object({ ...spot, time: num.positive(), r: num.positive(), yScale: num.positive(), speed: num.positive(), elite: prob, every: num.positive(), hit: z.object(hitFields).strict(), blast: BlastSpec }).strict().refine((s) => s.near < s.far && s.every < s.time, '引力井要 near < far，every < time');
/** 空间切割 (BACKLOG 249): the line is drawn at `t` s and splits `after` s later (not if the hero is struck before), on everyone in `box`. */
export const SlitSpec = z.object({ t: num.min(0), after: num.positive(), box: Box, ...hitFields }).strict();
/** 火球 (BACKLOG 250, logic/element.ts): out at `t` s along the row at `speed` px/s; the first it meets within `r` px, `depth` px off its row, under `top` px, or after `range` px, sets off the `blast`. */
export const BallSpec = z.object({ t: num.min(0), speed: num.positive(), range: num.positive(), r: num.positive(), depth: num.positive(), top: num.positive(), blast: BlastSpec }).strict();
/** 冰锥 (BACKLOG 250): `n` of them at `t` s, fanned out: each next one drifts `spread` px more across the room for every px along it. Each goes through everybody on its way, once. */
export const DartsSpec = z.object({ t: num.min(0), n: num.int().positive(), spread: num.min(0), speed: num.positive(), range: num.positive(), depth: num.positive(), top: num.positive(), ...hitFields }).strict();
/**
 * A 精灵 (BACKLOG 250, logic/spirits.ts, docs/CLASS.md 精灵的规矩), called at `t` s, `ahead` px in front, for `life` s. It goes at `speed` px/s to the far side of whom the hero is
 * fighting, `stand` px off its edge, and every `every` s, after `wind` s of getting ready, strikes from up to `reach` px away and `deep` px off the row: a 火蜥蜴 spits fire over that
 * box, `top` px high; a 冰狼 leaps that far in `leap` s, at the one alone.
 */
export const SpiritSpec = z.object({ kind: z.enum(['salamander', 'wolf', 'bird', 'golem']), t: num.min(0), ahead: num.min(0), life: num.positive(), speed: num.positive(), every: num.positive(), wind: num.min(0), stand: num.min(0), reach: num.positive(), deep: num.positive(), top: num.positive(), leap: num.positive().optional(), /** The share of a 召唤师's MP it holds while it stays (立约, BACKLOG 253). */ hold: prob, /** Beside one another at whom they fight: px off the row, and behind the row before. */ row: num.min(0), behind: num.min(0), /** 雷鸟 (BACKLOG 260): how high over the head of whom it goes for, px; a dive for every so many blows of the hero's own. */ high: num.positive().optional(), blows: num.int().positive().optional(), /** 石魔像: it stays where it was put; its blow is round it (`reach`, `deep`); having changed places with the hero it comes down for `fall` s and strikes `land`. */ fall: num.positive().optional(), /** s from then to its next blow at the soonest */ after: num.min(0).optional(), land: BlastSpec.optional(), hit: z.object(hitFields).strict() }).strict()
  .refine((s) => s.stand < s.reach && s.wind + (s.leap ?? 0) < s.every && (s.kind === 'wolf' || s.kind === 'bird') === (s.leap !== undefined) && (s.kind === 'bird') === (s.high !== undefined && s.blows !== undefined) && (s.kind === 'golem') === (s.land !== undefined && s.fall !== undefined && s.after !== undefined), '精灵要 stand < reach，出手（wind + leap）比 every 短，只有冰狼、雷鸟有 leap，只有雷鸟有 high、blows，只有石魔像有 land、fall、after');
/**
 * 雷击 (BACKLOG 252, logic/element.ts): at `t` s a bolt on each of the `n` nearest in front (a boss or an elite whose wind-up can be broken first), up to `range` px off; nobody there: one on the
 * floor `plain` px in front. Only the first is `heavy`.
 */
export const StrikeSpec = z.object({ t: num.min(0), n: num.int().positive(), range: num.positive(), plain: num.positive(), ...hitFields }).strict();
/** 替身 (BACKLOG 253, logic/bond.ts): the hero goes along the line from `from` s on and is there at `t` s, the 精灵 where he was; whoever is within `half` px of the way, under `top` px, takes the blow. */
export const TradeSpec = z.object({ /** a 石魔像 that would come down on somebody goes first, from so many px off on (BACKLOG 275) */ off: num.min(0), t: num.positive(), from: num.min(0), half: num.positive(), top: num.positive(), ...hitFields }).strict();
/**
 * 共鸣爆发 (BACKLOG 260, logic/bond.ts): at `t` s every line that is not slack goes off on all who are on it, once each, `more` harder for each further line over the same one; every 精灵
 * strikes once more at once, × `again`, one with nobody in reach within `wait` s; the lines are whole again `off` s later.
 */
export const ChordSpec = z.object({ t: num.positive(), more: num.min(0), again: num.positive(), wait: num.min(0), off: num.positive(), top: num.positive(), ...hitFields }).strict();
/**
 * 时停 (BACKLOG 254, logic/ledger.ts): at `t` s whoever is in `box` stands still for `stop` s (an elite × `elite`, a boss not at all) and what the hero does to them goes into a book for `book` s;
 * settled, `hit` takes the sum × `more` off at once, no more than `cap` in one blow.
 */
export const HaltSpec = z.object({ t: num.min(0), box: Box, stop: num.positive(), elite: prob, again: z.object({ k: prob, reset: num.positive() }).strict(), book: num.positive(), more: num.min(1), cap: num.int().positive(), hit: z.object(hitFields).strict() }).strict().refine((s) => s.stop <= s.book, '时停要 stop ≤ book');
/**
 * 冰墙 (BACKLOG 259, logic/weather.ts): at `t` s it comes up `ahead` px in front (at the feet of an elite or a boss nearer than that, no nearer than `close`), all across the room, `half` px either side of its middle, `top` px high, for `time` s: `hit` on whoever stands there. Small
 * monsters do not get past it, nor what enemies send along the floor; whoever is within `near` px of it is put `chill` on every `every` s. Up for `rise` s, an elite or a boss that touches it breaks it: `burst`.
 */
export const WallSpec = z.object({ t: num.min(0), ahead: num.positive(), close: num.positive(), half: num.positive(), top: num.positive(), time: num.positive(), rise: num.min(0), near: num.min(0), every: num.positive(), chill: AIL, hit: z.object(hitFields).strict(), burst: BlastSpec }).strict().refine((s) => s.half < s.close && s.close <= s.ahead && s.rise < s.time, '冰墙要 half < close ≤ ahead，rise < time');
/** 雷云 (BACKLOG 259): at `t` s a cloud over the hero for `time` s; each skill sent out and each 大飞弹 landed, `hit` on the nearest within `range` px, every `every` s at most. */
export const CloudSpec = z.object({ t: num.min(0), time: num.positive(), range: num.positive(), every: num.positive(), hit: z.object(hitFields).strict() }).strict();
/**
 * 火雨 (BACKLOG 259): called at `t` s on the `wide` px, from `near` to `far` px in front, where the most enemies are (nobody: its middle `plain` px off): `n` of them within `time` s, each `fall` s
 * on its way and seen, `deep` px off the row now and then; each a `hit` of radius `r`, its depth × `yScale`.
 */
export const RainSpec = z.object({ ...spot, wide: num.positive(), deep: num.min(0), n: num.int().positive(), time: num.positive(), fall: num.positive(), r: num.positive(), yScale: num.positive(), hit: BlastSpec }).strict()
  .refine((s) => s.near + s.wide <= s.far && s.fall < s.time && s.r * 2 < s.wide && s.r === s.hit.r && s.yScale === s.hit.yScale, '火雨要 near + wide ≤ far，fall < time，r、yScale 和 hit 一样');
/** 箭雨 (BACKLOG 285, logic/traps.ts): as 火雨, up at `t` s and `fall` s on their way down; each a `hit`, and stays in whom it strikes. */
export const RainOfSpec = z.object({ ...spot, wide: num.positive(), deep: num.min(0), n: num.int().positive(), time: num.positive(), fall: num.positive(), hit: BlastSpec }).strict()
  .refine((s) => s.near + s.wide <= s.far && s.fall < s.time && s.hit.r * 2 < s.wide, '箭雨要 near + wide ≤ far，fall < time');
/**
 * 传送门 (BACKLOG 261, logic/portal.ts): at `t` s one door at the hero's feet, one `ahead` px in front (the wall nearer: against it; the two nearer than `least`: behind him), for `time` s; a door is `half` px
 * either side of its middle, `deep` px either side of its row, `top` px high. The hero goes through at most every `lock` s. What an enemy shoots in comes out as `back`: `range` px on, at `speed` px/s at least.
 */
export const PortalSpec = z.object({ t: num.min(0), ahead: num.positive(), least: num.positive(), time: num.positive(), half: num.positive(), deep: num.positive(), top: num.positive(), lock: num.min(0), back: z.object({ speed: num.positive(), range: num.positive(), r: num.positive(), deep: num.positive(), top: num.positive(), hit: z.object(hitFields).strict() }).strict() }).strict().refine((s) => s.half * 2 < s.least && s.least < s.ahead && s.lock < s.time, '传送门要 half × 2 < least < ahead，lock < time');
/** 逆转 (BACKLOG 261, logic/turnBack.ts): from `t` s on, there at `to` s, the way he came back to where he was `back` s ago; whoever is within `half` px of it, `deep` px off, under `top` px, takes the blow. */
export const TurnSpec = z.object({ t: num.min(0), to: num.positive(), back: num.positive(), half: num.positive(), deep: num.positive(), top: num.positive(), ...hitFields }).strict().refine((s) => s.t < s.to, '逆转要 t < to');
/** 时差 (BACKLOG 261, logic/drift.ts): laid at `t` s, `r` px round (its depth × `yScale`), for `time` s. In it the clocks of enemies run × `foe` (a boss's × `boss`; `foe` goes up to `fade.to` for who has stood in it from `fade.after` to `fade.by` s, as new after `fade.reset` s out of it, BACKLOG 280), what they send × `shot`; the hero's cooldowns × `cd`, his cast speed + `cast`, a 旧我 comes after `past` s. */
export const DriftSpec = z.object({ t: num.min(0), r: num.positive(), yScale: num.positive(), time: num.positive(), foe: prob, fade: z.object({ after: num.min(0), by: num.positive(), to: prob, reset: num.positive() }).strict().refine((f) => f.after < f.by, '时差的 fade 要 after < by'), boss: prob, shot: prob, cd: num.min(1), cast: num.min(0), past: num.positive() }).strict().refine((s) => s.foe > 0 && s.foe <= s.boss && s.foe <= s.fade.to && s.shot > 0, '时差只放慢，不停住，首领慢得最少');
export const SlamSpec = z.object({ mult: num, range: num, depth: num, lift: num, heavy: z.boolean().optional(),
  /** 断头台 (BACKLOG 94): only enemies from 0 to `range` px in front are struck. */
  front: z.boolean().optional(), wave: z.object({ mult: num, speed: num, range: num }).optional() });
/** A move or skill. Times are in seconds from the start of the move. */
/** Physical or magic (BACKLOG 62, SPEC M3.5 3.): which attack and which defense the formula uses. */
export const DMG_TYPE = z.enum(['phys', 'mag']);
/** The four ways a hero move takes HP off (BACKLOG 68, SPEC M3.5 4., docs/GROWTH.md 不做元素): `cost` is the hero's own HP. */
export const WAYS = ['direct', 'dot', 'pct', 'cost', 'transfer'] as const;
export const WAY = z.enum(WAYS);
/**
 * 审讯锁链 (BACKLOG 319, logic/haul.ts): whoever its blow strikes is hauled in within `time` s: the nearest to `to` px before him, the next `gap` px behind, each one in turn, nobody pushed away; an elite only
 * `elite` of that way, a boss and whoever is in 霸体 not at all. What holds them is the blow's `status`. It goes through no shut door.
 */
const HaulSpec = z.object({ to: num.positive(), gap: num.min(0), /** up and down the room too: no farther than that off his row */ deep: num.positive(), time: num.positive(), elite: prob }).strict();
/** 化身, 开匣 (BACKLOG 323, logic/night.ts): at `t` s it goes off all round him, what is on the shield in it where the blast says `gift`; `night`: then he is the 夜罚者. */
export const BurstSpec = z.object({ t: num.positive(), night: z.literal(true).optional(), blast: BlastSpec.extend({ gift: z.literal(true).optional() }).strict() }).strict();
export const moveFields = {
  name: z.string(), dur: num, cancel: num,
  /** The skill bar's short name where the first two characters mislead (docs/STORY.md 技能栏上的简称); else the first two. */
  abbr: z.string().min(1).max(2).optional(),
  /** Every move that deals damage writes it (tests/unit/damage.test.ts); 后跳 and the placeholders do not. */
  type: DMG_TYPE.optional(),
  /** How it takes HP off (BACKLOG 68): checked against its fields in tests/unit/ways.test.ts. */
  ways: z.array(WAY).optional(),
  /** [start, end, speed] of the forward lunge. */
  lunge: z.tuple([num, num, num]).optional(),
  hits: z.array(MeleeHit).optional(),
  /** [start, end] of invincibility (null: none). */
  inv: z.tuple([num, num]).nullable().optional(),
  /** Super armor: the whole move (true), none (false) or [start, end] (docs/PILLARS.md 状态提示). */
  /** 后跳 only: the cooldown 后跳 and 前滚翻 share (BACKLOG 75). */
  cd: opt,
  hop: opt, armor: z.union([z.boolean(), z.tuple([num, num])]).optional(), move: opt,
  /** A move that walks (`move`, 流光连斩, BACKLOG 103): `lockFace` keeps the facing it was cast with, holding the other way walks back at
   * `backSpeed` × `move` without turning, and walking forward stops while an enemy is within `stopNear` px in front. */
  lockFace: z.boolean().optional(), backSpeed: opt, stopNear: opt, /** 双枪连射 (BACKLOG 216): it runs at `move` the way it faces, whatever is held; the other way held turns it round. */ runs: z.literal(true).optional(),
  multi: MultiSpec.optional(), wave: WaveSpec.optional(), slam: SlamSpec.optional(),
  /** 枪手 (BACKLOG 202, logic/gunner.ts): the bullets it fires, each at its own `t`; `ammo`: how many each takes out of the 弹巢 (none: none). */
  shots: z.array(WaveSpec).min(1).optional(), ammo: num.int().positive().optional(),
  /** 跃射: from–to s the hero falls no faster than the third number (px/s). */
  hang: z.tuple([num, num, num.min(0)]).optional(),
  bolts: z.array(BoltSpec).min(1).optional(), plunge: PlungeSpec.optional(), /** what its blows take off one enemy is one number (a drill's, BACKLOG 325) */ one: z.literal(true).optional(), burrow: BurrowSpec.optional(), ram: RamSpec.optional(), knives: z.array(KnifeSpec).min(1).optional(), dive: DiveSpec.optional(), smoke: SmokeSpec.optional(), trap: TrapSpec.optional(), rainOf: RainOfSpec.optional(), slip: SlipSpec.optional(), hook: HookSpec.optional(), imprint: ImprintSpec.optional(), chain: ChainSpec.optional(), haul: HaulSpec.optional(), /** 龙突 (BACKLOG 319, logic/haul.ts): its last blow reaches back over all the way he has come */ rush: z.literal(true).optional(), decoy: DecoySpec.optional(), kill: KillSpec.optional(), snap: SnapSpec.optional(), acid: AcidSpec.optional(), rend: RendSpec.optional(), fire: FireSpec.optional(), /** 标记箭 (BACKLOG 289, logic/hunt.ts): off at its `t`, as a 飞刀 flies; whom it strikes is the 猎物 */ brand: KnifeSpec.optional(), blink: BlinkSpec.optional(), star: StarSpec.optional(), pit: PitSpec.optional(), slit: SlitSpec.optional(), ball: BallSpec.optional(), darts: DartsSpec.optional(), strike: StrikeSpec.optional(), trade: TradeSpec.optional(), chord: ChordSpec.optional(), halt: HaltSpec.optional(), wall: WallSpec.optional(), cloud: CloudSpec.optional(), rain: RainSpec.optional(), portal: PortalSpec.optional(), turn: TurnSpec.optional(), drift: DriftSpec.optional(), spirit: SpiritSpec.optional(),
  lob: LobSpec.optional(), fan: FanSpec.optional(), hover: HoverSpec.optional(), machine: MachineSpec.optional(), ring: RingSpec.optional(), rally: RallySpec.optional(), hold: HoldSpec.optional(), barrage: BarrageSpec.optional(), overload: OverloadSpec.optional(),
  /** 重火器 (BACKLOG 207): how much hotter 重炮手 gets each time it fires (a shell, one tick of the fire; 加特林: a second of it). */ heat: num.positive().optional(),
  /** BACKLOG 67: the whole skill runs on attack speed like the attack chain (旋刃); others only use cast speed before 出手. */
  aspd: z.boolean().optional(),
  /** 扫光 (BACKLOG 249): cast speed runs the whole of it, and while it strikes (`multi`) the hero goes up and down the room at `moveY` px/s, never turning. */
  cspd: z.literal(true).optional(), moveY: num.positive().optional(),
  burst: BurstSpec.optional(),
  /** With 火花 his wings (BACKLOG 332, logic/wings.ts): off the floor at `vz` px/s, `t` s in; level through the air; aslant down. */ leap: LeapSpec.optional(), glide: GlideSpec.optional(), swoop: SwoopSpec.optional(), /** it may start off the floor, and its glide slows there as on it */ aloft: z.literal(true).optional(),
};
export const MoveSpec = z.object(moveFields);
/** The 骑士's own (BACKLOG 315, SPEC M11 5.): the third waits `keep` s after two, as the 枪手's; what strikes him from in front does × `front`. */
export const ShieldMoves = z.object({ keep: num.min(0), front: prob, /** what 火花 adds to 盾砸 (BACKLOG 324): her own row, its numbers are `core.shapes.*.bite` */ pet: z.object({ name: z.string().min(1), type: z.enum(['phys', 'mag']), ways: z.array(z.enum(['direct', 'dot'])) }).strict(), /** 圣能's ray (BACKLOG 321): counted under a name of its own, its numbers are the branch's `core.holy.ray` */ holy: z.object({ name: z.string().min(1), type: z.enum(['phys', 'mag']), ways: z.array(z.literal('direct')) }).strict(), atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, dash: MoveSpec, air: MoveSpec,
  /** The 夜罚者's in their place (BACKLOG 323, logic/forms.ts); `nightOpen` is 举盾's key then, `cost` 长夜 a time. */ night: z.object({ atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, dash: MoveSpec, air: MoveSpec }).strict(), /** 普攻 with 火花 a drill in his hand (BACKLOG 325) */ drill: z.object({ atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec }).strict(), /** with her his wings: the third, and the three cuts in the air (BACKLOG 332) */ wing: z.object({ atk3: MoveSpec, air: MoveSpec, air2: MoveSpec, air3: MoveSpec }).strict(), /** on her back: her claw (`dash`: on the run), her tail, her teeth, the stamp a jump ends in, off her (BACKLOG 333) */ mount: z.object({ atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, dash: MoveSpec, air: MoveSpec, back: MoveSpec.extend({ cd: num.positive() }) }).strict(), nightOpen: MoveSpec.extend({ cd: num.positive(), cost: num.positive() }) }).strict();
/**
 * The 枪手's own moves (BACKLOG 202, docs/CLASS.md 弹巢): `mag` shots in the 弹巢; `moveAtk` the share of walking speed kept
 * while shooting; an enemy inside `near` as the third press comes turns the 重弹 into the 枪托 (`butt`); `reload` walks at
 * `walk` of walking speed. `active`: machines fire for that many s after the hero's own last hit; `low`: from that many s of spring left they show it (BACKLOG 208); `follow`: where they stand
 * in a new room, px in front of the hero, apart and off the row (BACKLOG 205). `bot`: the walking bot's distances (logic/gunBot.ts).
 */
export const GunMoves = z.object({ mag: z.number().int().positive(), /** The third press still comes as the third for that many s after 连射 is over (Q198, BACKLOG 213). */ keep: num.min(0), moveAtk: prob, near: Box, active: num.positive(), low: num.positive(), follow: z.object({ ahead: num, gap: num.positive(), row: num.min(0) }).strict(),
  bot: z.object({ far: num.positive(), stand: num.positive(), off: num.min(0), /** How near a boss it stands to draw the wind-up that frees somebody, of that move's reach. */ lure: prob, boss: num.positive(), roll: prob, slide: prob, slideAt: num.positive(), row: prob, line: num.positive(), wall: num.positive(), prop: num.positive(), jump: prob }).strict(),
  atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, butt: MoveSpec, dash: MoveSpec, air: MoveSpec, reload: MoveSpec.extend({ walk: prob }) }).strict();
/**
 * The 魔法师's own moves (BACKLOG 247, SPEC M9 5., docs/CLASS.md 水晶): `moveAtk` and `keep` as the 枪手's; a 飞弹 goes after the nearest within `aim` ([px ahead, px off the row]).
 * `crystal`: `n` lights fill it, one for each blow of 普攻 that lands, with `mp` back; full, the next skill costs none and what comes before it strikes takes × `cast`; a hit then
 * does × `guard` and puts it out. `spirits` (BACKLOG 250): they fight for `active` s after the hero's own last hit; else they stay about the hero, the next `gap` px behind the one before, `row` px off the row by turns (each row `slant` px beyond the next, so nobody stands in one column); they change sides once the hero is `past` px beyond the edge of whom they fight, or beyond its middle for `stays` s (a step to and fro does not set them all running),
 * and farther than `far` px from where they belong run × `hurry`. `nudge` (BACKLOG 258): a small 飞弹 (`light`) staggers nobody, but moves a boss × `boss` of its `push`, a small enemy `mob` px; a 大飞弹 a boss × `big` of its `pushHeavy` (BACKLOG 275). `bot`: the walking bot's distances (logic/mageBot.ts).
 */
export const MageMoves = z.object({ moveAtk: prob, keep: num.min(0), aim: z.tuple([num.positive(), num.positive()]),
  crystal: z.object({ n: num.int().positive(), mp: num.min(0), cast: num.positive().max(1), guard: prob }).strict(),
  nudge: z.object({ boss: prob, mob: num.min(0), big: prob }).strict(),
  spirits: z.object({ active: num.positive(), gap: num.positive(), row: num.min(0), far: num.positive(), hurry: num.min(1), slant: num.min(0), past: num.min(0), stays: num.min(0), /** changing sides each sets off `apart` s after the one before, `turns` of them at most one after another (BACKLOG 275) */ apart: num.min(0), turns: num.int().positive() }).strict(),
  bot: z.object({ far: num.positive(), stand: num.positive(), /** a weak spot lit: that near its big one gets there in time */ big: num.positive(), /** somebody bound: it stands within that share of the reach of the move that lets them go */ lure: prob, row: num.positive(), line: num.positive(), prop: num.positive(),
    /** how often it lets a blow come and goes through it, how long before it lands it sets off, from when on it stands ready for it, s */ slip: prob, lead: num.positive(), still: num.positive(), wall: num.positive(), jump: prob }).strict(),
  atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, dash: MoveSpec, air: MoveSpec }).strict();
/**
 * The 刺客's own (BACKLOG 281b, SPEC M10 4.). `turn`: how long an enemy stares once the hero has gone past it, s, by its size, and not again within `gap` s; within `row` px
 * off his row; nearer than `near` px he is on neither side of it.
 * BACKLOG 282, SPEC M10 5.: with anybody in the box `near` 普攻 is the 匕首 (atk1–3), else the 飞刀 (far1–3), walking on at `moveAtk` of a walk; the third waits `keep` s after two; none left on the `belt`
 * (`n`, each back `back` s after it was thrown): 快刺 with the lunge `empty`. `pull`: what each 飞刀 does as it is drawn out of somebody. `bot`: logic/knifeBot.ts.
 */
export const KnifeMoves = z.object({ turn: z.object({ mob: num.positive(), elite: num.positive(), boss: num.positive(), gap: num.positive(), row: num.positive(), near: num.positive(), /** the way held all through, that long after it 普攻 still goes back at whom he went past, s */ owe: num.min(0) }).strict(),
  moveAtk: prob, keep: num.min(0), near: Box, empty: z.tuple([num, num, num.positive()]), belt: z.object({ n: num.int().positive(), back: num.positive() }).strict(), /** a 猎人's, in its place (BACKLOG 289) */ quiver: z.object({ n: num.int().positive(), back: num.positive() }).strict(),
  bot: z.object({ /** nearer than that it goes in with the 匕首; as far as it throws; that near his row */ stand: num.positive(), far: num.positive(), line: num.positive(), /** running, it goes for 突袭 from there */ dash: num.positive(),
    /** how often it rolls through a boss's blow, how long before it lands, from when on it stands ready for it, s; that much room behind him */ roll: prob, lead: num.positive(), still: num.positive(), wall: num.positive(), /** so near somebody he rolls past them (BACKLOG 293) */ past: num.positive(), /** 烟雾弹: under that share of its HP with so many small ones so near */ hurt: prob, crowd: num.positive(), near: num.positive(), /** closing in, that far inside his 匕首's reach before he strikes */ in: num.min(0) }).strict(),
  pull: z.object({ name: z.string().min(1), type: z.literal('phys'), ways: z.array(WAY), mult: num.positive() }).strict(), /** 淬毒's row in the counts (BACKLOG 288; its numbers: branches.json) */ coat: z.object({ name: z.string().min(1), type: z.literal('phys'), ways: z.array(WAY) }).strict(),
  /** what sticks in a 猎物 driven in by the trap it treads on (BACKLOG 289): each */ pin: z.object({ name: z.string().min(1), type: z.literal('phys'), ways: z.array(WAY), mult: num.positive() }).strict(),
  atk1: MoveSpec, atk2: MoveSpec, atk3: MoveSpec, far1: MoveSpec, far2: MoveSpec, far3: MoveSpec, bow1: MoveSpec, bow2: MoveSpec, bow3: MoveSpec, dash: MoveSpec, air: MoveSpec }).strict();
/** `lv`: the hero level the skill needs (BACKLOG 61, SPEC M3.5 1.). */
/** `desc`: the one or two sentences of the skill info (BACKLOG 77, docs/STORY.md M3.5 用的文案·技能信息). */
export const SkillSpec = z.object({ ...moveFields, type: DMG_TYPE, ways: z.array(WAY), mp: num, cd: num, lv: z.number().int().min(1), desc: z.string().min(1) });
