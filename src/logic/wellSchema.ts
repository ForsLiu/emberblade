// data/well.json (SPEC M5.5 3., 百星井每层的数): how 百星井's floors are put together — rooms and waves per floor, when
// another dungeon's look bleeds in, the 混怪 chance per depth — and the three ways down: 巡井 (`rogue`, five floors that
// follow the hero's level), 捞星 and 探底 (`deep` the levels and multipliers they share, `dig` and `abyss` their own),
// the bots' plans and the 残光 (`boons`, BACKLOG 152 on). Cross-checks against the rest of the data are in `wellChecks`.
import { z } from 'zod';
import { num, prob } from './schemaBase';

const int = z.number().int();
const pos = int.min(1);
/** A move's 霸体 or 无敌 window (logic/status.ts moveSpan): none, or [start, end] s into it. */
const span = z.tuple([num.min(0), num.min(0)]).nullable();
/** A step table: from floor `[0]` on, `[1]` (the first step starts at floor 1, floors rise). */
const steps = <T extends z.ZodTypeAny>(v: T) => z.array(z.tuple([pos, v])).min(1)
  .refine((a) => a[0][0] === 1 && a.every((s, i) => !i || s[0] > a[i - 1][0]), '要从第 1 层起，层数一级比一级大');
const Mats = z.array(z.object({ from: pos, grade: int.min(0).max(4), n: pos }).strict());
const Boon = z.object({ name: z.string().min(1), on: z.string().min(1), glyph: z.string().min(1), branch: z.string().optional(), need: z.string().optional() }).catchall(z.unknown());

const line = z.array(num.positive()).length(5).refine((a) => a.every((x, i) => !i || x > a[i - 1]), { message: 'rank: five numbers, each above the one before' });
export const WellData = z.object({
  rooms: pos, waves: pos, bleed: pos, pity: pos,
  /**
   * The floor's last room (BACKLOG 148, docs/ART.md 物件·井灯, 井口): the 井灯's pool of light (centre on the floor, radius), the
   * 井口's centre x and width, how long the cage sinks with the screen dark (≤ 0.6 s, SPEC M5.5 4.), and how near the hero is for the lamp's line to show. Standing in the
   * light `dig.lamp` seconds goes home.
   */
  gear: z.object({ lampX: num.min(0), lampY: num.min(0), lampR: num.positive(), shaftX: num.min(0), shaftW: num.positive(), sink: num.positive().max(0.6), near: num.min(0),
    /** BACKLOG 152: the 残光 shards' middle x, gap, height; how near the hero is for a card; how long the untaken sink. */
    boonX: num.min(0), boonGap: num.positive(), /** BACKLOG 161b: the gap in a view narrower than the buffer (portrait), so all three show. */ boonGapTall: num.positive(), boonZ: num.min(0), boonNear: num.positive(), boonSink: num.positive(),
    /** BACKLOG 156 (docs/ART.md 物件·旧矿灯): 探底's chest beside the 井灯 (its x and y on the floor, body width and height for hits). */
    chestX: num.min(0), chestY: num.min(0), chestW: num.positive(), chestH: num.positive() }).strict(),
  mix: z.object({ from: pos, per: prob, max: prob }).strict(),
  /**
   * The well's look (BACKLOG 150, docs/ART.md 场景·百星井): the floors that still see the sky (≤ `sky`), the star-dust stage
   * per floor (`dust`: 0 a few dots, 1 thin lines, 2 glowing veins), the side walls' width, the 夜雾 along the bottom from
   * floor `fog.from` (`px` thick, `per` more a floor, ≤ `max` ≤ 12), the floor where the ground is pieced from two dungeons
   * too (`floor`), the top of the middle ground (`mid`: above it the shaft's far wall), and each boss's dungeon silhouette.
   */
  look: z.object({
    sky: int.min(0), dust: steps(int.min(0).max(2)), wall: pos,
    fog: z.object({ from: pos, px: num.min(0), per: num.min(0), max: num.min(0).max(12) }).strict(),
    floor: pos, mid: int.min(0),
    shapes: z.record(z.string(), z.enum(['trees', 'timber', 'bones', 'gears', 'pillars', 'gate', 'spire', 'arches', 'crystal', 'frames', 'ripples'])),
  }).strict(),
  /** The elite room: `n` elites (`more` from 捞星's floor `deep.eliteMore`, and by 探底's chance `abyss.eliteMore`), and between `mobs[0]` and `mobs[1]` small monsters. */
  elite: z.object({ n: pos, more: pos, mobs: z.tuple([int.min(0), int.min(0)]).refine(([a, b]) => a <= b, '前一个不能比后一个大') }).strict(),
  rogue: z.object({
    need: z.literal('branch'), floors: pos,
    lv: z.array(int), gear: z.array(int.min(0)), diff: z.array(z.string()), drops: z.array(z.string()),
    boss: z.array(pos), boonAfter: z.array(pos), offer: pos, exp: num.positive(),
  }).strict().superRefine((r, ctx) => {
    for (const k of ['lv', 'gear', 'diff', 'drops'] as const) if (r[k].length !== r.floors) ctx.addIssue({ code: 'custom', path: [k], message: `要写 ${r.floors} 层（floors）` });
    r.boss.forEach((d, i) => { if (d > r.floors) ctx.addIssue({ code: 'custom', path: ['boss', i], message: `超出了 ${r.floors} 层` }); });
  }),
  deep: z.object({
    need: z.literal('open'),
    lv: z.object({ base: int.min(1), per: int.min(0), max: int.min(1) }).strict(),
    diff: steps(z.string()), grow: z.object({ from: pos, hp: num.min(0), atk: num.min(0) }).strict(),
    tiers: steps(int.min(1)), bossEvery: pos, eliteMore: pos, exp: num.positive(),
  }).strict(),
  dig: z.object({
    drops: steps(z.string()), tierUp: prob,
    // BACKLOG 155: the engulfing show (fog closing in, then the hero dropped at the lamp) ≤ 2 s (docs/STORY.md 叙事铁律 4)
    fog: z.object({ start: num.positive(), per: num.min(0), min: num.positive(), warn: num.min(0), /** BACKLOG 172: a sound each of the last `tick` s. */ tick: num.min(0), engulf: num.positive(), reform: num.min(0), /** BACKLOG 161b: the countdown waits while the hero stands in the lit lamp's light. */ lampHold: z.boolean() }).strict()
      .refine((f) => f.engulf + f.reform <= 2 + 1e-9, { message: 'dig.fog: engulf + reform ≤ 2 s' }),
    lamp: num.min(0), mats: z.object({ elite: Mats, boss: Mats }).strict(),
  }).strict(),
  abyss: z.object({
    drops: steps(z.string()), start: pos,
    /** BACKLOG 169: the second elite's chance, `per` on floor `from` and as much more each floor. */
    eliteMore: z.object({ from: pos, per: prob }).strict(),
    chest: z.object({ every: pos, hits: pos, grade: int.min(0).max(4), bigEvery: pos, bigGrade: int.min(0).max(4), mats: z.object({ grade: int.min(0).max(4), n: pos }).strict(),
      /** BACKLOG 169: every `bigEvery`-th floor's chest gives these too. */
      bigMats: z.object({ grade: int.min(0).max(4), n: pos }).strict() }).strict(),
  }).strict(),
  /**
   * BACKLOG 170: the result's letter for a run home by the lamp (flow.ts rating): the most seconds, and the most HP lost ÷ max
   * HP, a floor may take on average for SSS, SS, S, A, B; beyond the last C. The worse of the two counts.
   */
  rank: z.object({ time: line, hurt: line, /** another class's own lines (BACKLOG 229) */ byCls: z.record(z.string(), z.object({ time: line, hurt: line }).strict()) }).strict(),
  bot: z.object({
    dig: z.object({ maxFloor: z.record(z.string(), pos), leaveHp: z.record(z.string(), prob), leaveFog: prob }).strict(),
    abyss: z.object({ maxFloor: pos }).strict(), edge: num.positive(),
    boons: z.record(z.string(), z.array(z.string())),
  }).strict(),
  /** BACKLOG 152: a 残光 ring's depth is its radius × this (like the sets' 跟出来的 rings). */
  boonDepth: num.positive(),
  boons: z.object({
    // BACKLOG 152: the four done first are checked field by field (SPEC M5.5 残光总表); 153's below; 154's come with it
    starTail: Boon.extend({ delay: num.positive(), r: num.positive(), mult: num.positive(), lift: num.min(0), stun: num.min(0) }),
    chaseLight: Boon.extend({ from: num, range: num.positive(), speed: num.positive(), depth: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0) }),
    burst: Boon.extend({ r: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0), /** another class's own `mult` (BACKLOG 229) */ byCls: z.record(z.string(), z.object({ mult: num.positive() }).strict()).optional() }),
    heavyLand: Boon.extend({ fall: num.positive(), r: num.positive(), mult: num.positive(), lift: num.min(0), stun: num.min(0), air: num.positive() }),
    // 追光's `from` (161b): px ahead of the hero it sets off at (below 0: behind). 连冲's `turn`, `back` (161b): the other way held turns it; how far behind the bots turn back for.
    // BACKLOG 153: 回锋, 碎星, 连冲 (its 霸体 / 无敌 windows like a move's: null none, a [start, end] pair), 连珠
    riposte: Boon.extend({ range: num.positive(), speed: num.positive(), depth: num.positive(), from: num.min(0), mult: num.positive(), knock: num.min(0), stun: num.min(0) }),
    shatter: Boon.extend({ time: num.positive(), rate: num.positive() }),
    dashChain: Boon.extend({ within: num.positive(), times: int.min(1), mult: num.positive(), turn: z.boolean(), back: num.min(0), armor: span, inv: span, byCls: z.record(z.string(), z.object({ mult: num.positive(), coat: int.min(1).optional() /* BACKLOG 309 */ }).strict()).optional() /* BACKLOG 274 */ }),
    beads: Boon.extend({ every: int.min(1), r: num.positive(), mult: num.positive(), lift: num.min(0), stun: num.min(0) }),
    // BACKLOG 154: the branches' two each (放血's `to` a share of max HP, `per` "deal more" per 1 % cut; 血债's `mul` of what
    // the line moved, `r` round the enemy; 回阵's `delay`; 阵眼's hit; 剑鸣's `mult` of 剑气斩, `dual` each of 双刀's two, `gap`
    // s at least between two; 蓄锋's `over` s held past full, a light each `every` s, `mult` of the cut, `range` / `speed` / `depth`, `gap` s between lights)
    bleedOut: Boon.extend({ to: num.min(0).max(1), per: num.min(0) }),
    bloodDebt: Boon.extend({ mul: num.positive(), r: num.positive() }),
    circleBack: Boon.extend({ delay: num.positive() }),
    circleEye: Boon.extend({ mult: num.positive(), lift: num.min(0), stun: num.min(0) }),
    swordCall: Boon.extend({ mult: num.positive(), dual: num.positive(), gap: num.min(0) }),
    edgeHold: Boon.extend({ over: num.positive(), every: num.positive(), mult: num.positive(), range: num.positive(), speed: num.positive(), depth: num.positive(), gap: num.min(0), knock: num.min(0), stun: num.min(0) }),
    // BACKLOG 224: the 枪手's own (logic/boonGun.ts)
    embers: Boon.extend({ life: num.positive(), every: num.positive(), top: num.positive() }),
    backfire: Boon.extend({ r: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0) }),
    spareParts: Boon.extend({ life: num.positive(), near: num.positive(), time: num.positive(), hop: num.min(0), out: num.min(0) }),
    tighten: Boon.extend({ mult: num.positive(), /** s between two rounds of one machine (BACKLOG 229) */ every: num.positive() }),
    topUp: Boon.extend({ every: int.min(1), mult: num.positive(), slant: num.min(0), speed: num.positive(), range: num.positive(), depth: num.positive(), top: num.positive(), knock: num.min(0), stun: num.min(0) }),
    partingShot: Boon.extend({ n: int.min(1), at: num.min(0), gap: num.min(0), mult: num.positive(), speed: num.positive(), range: num.positive(), depth: num.positive(), top: num.positive(), knock: num.min(0), stun: num.min(0) }),
    // BACKLOG 269: the 魔法师's own (logic/boonMage.ts)
    starfire: Boon.extend({ r: num.positive(), /** layers of 减速 handed on */ slow: int.min(1) }),
    applause: Boon.extend({ r: num.positive(), mult: num.positive(), lift: num.min(0), stun: num.min(0) }),
    tremor: Boon.extend({ time: num.positive(), wide: num.min(1), up: num.min(0) }),
    homing: Boon.extend({ r: num.positive(), mult: num.positive(), lift: num.min(0), stun: num.min(0), /** px off somebody may be */ far: num.positive(), speed: num.positive(), /** s before it sets off */ wind: num.min(0) }),
    early: Boon.extend({ after: num.positive() }),
    oldDebt: Boon.extend({ r: num.positive(), /** s the slip is on its way */ fly: num.min(0), knock: num.min(0), stun: num.min(0) }),
    // BACKLOG 303: the 刺客's own (logic/boonKnife.ts)
    slipPast: Boon.extend({ mult: num.positive(), /** s till the shadow stabs */ after: num.min(0), /** s between two on the same one */ gap: num.positive(), knock: num.min(0), stun: num.min(0) }),
    leftShade: Boon.extend({ r: num.positive(), mult: num.positive(), knock: num.min(0), stun: num.min(0) }),
    aftertaste: Boon.extend({ /** layers of poison */ coat: int.min(1) }),
    dirtyTrick: Boon.extend({ /** the first that bursts: the `from`th 异常, for `mult`; the fourth and the fifth */ from: int.min(1), r: num.positive(), mult: num.positive(), four: num.positive(), five: num.positive(), gap: num.positive(), knock: num.min(0), stun: num.min(0) }),
    linkedTraps: Boon.extend({ /** s it is in the air */ fly: num.positive() }),
    looseArrows: Boon.extend({ r: num.positive(), mult: num.positive(), speed: num.positive(), knock: num.min(0), stun: num.min(0) }),
  }).catchall(Boon),
}).strict();
export type WellData = z.infer<typeof WellData>;

/** What `wellChecks` reads from the rest of the data. */
interface Others { dungeons: { boss: string }[]; bosses: Record<string, unknown>; difficulty: Record<string, unknown>; drops: { equip: Record<string, unknown> }; skills: Record<string, unknown>; branches: Record<string, unknown>; well: WellData }

/** Names in well.json that must exist elsewhere: difficulties, drop tables, skills (`need`), branches, the bots' 残光; every dungeon's silhouette (`look.shapes`, by its boss). */
export function wellChecks(d: Others, ctx: z.RefinementCtx): void {
  const W = d.well, bad = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path: ['well', ...path], message });
  const diffs = Object.keys(d.difficulty), tables = Object.keys(d.drops.equip);
  const isDiff = (v: string, path: (string | number)[]): void => { if (!diffs.includes(v)) bad(path, `里的难度 ${JSON.stringify(v)} 不存在（看 difficulty：${diffs.join('、')}）`); };
  const isTable = (v: string, path: (string | number)[]): void => { if (!tables.includes(v)) bad(path, `里的品级表 ${JSON.stringify(v)} 不存在（看 drops.equip：${tables.join('、')}）`); };
  for (const b of Object.keys(d.branches)) if (!Object.hasOwn(W.bot.dig.leaveHp, b)) bad(['bot', 'dig', 'leaveHp'], `少了分支 ${b}`);
  for (const b of Object.keys(W.bot.dig.leaveHp)) if (!Object.hasOwn(d.branches, b)) bad(['bot', 'dig', 'leaveHp', b], '不是 branches 里的分支');
  W.rogue.diff.forEach((v, i) => isDiff(v, ['rogue', 'diff', i]));
  W.rogue.drops.forEach((v, i) => isTable(v, ['rogue', 'drops', i]));
  W.deep.diff.forEach(([, v], i) => isDiff(v, ['deep', 'diff', i, 1]));
  W.dig.drops.forEach(([, v], i) => isTable(v, ['dig', 'drops', i, 1]));
  W.abyss.drops.forEach(([, v], i) => isTable(v, ['abyss', 'drops', i, 1]));
  for (const [k, b] of Object.entries(W.boons)) {
    if (b.need !== undefined && !Object.hasOwn(d.skills, b.need)) bad(['boons', k, 'need'], `里的技能 ${JSON.stringify(b.need)} 不存在（看 skills）`);
    if (b.branch !== undefined && !Object.hasOwn(d.branches, b.branch)) bad(['boons', k, 'branch'], `里的分支 ${JSON.stringify(b.branch)} 不存在（看 branches）`);
  }
  d.dungeons.forEach((g, i) => { if (Object.hasOwn(d.bosses, g.boss) && !Object.hasOwn(W.look.shapes, g.boss)) bad(['look', 'shapes'], `少了第 ${i + 1} 座地下城（首领 ${g.boss}）的剪影`); });
  for (const [br, list] of Object.entries(W.bot.boons)) {
    if (!Object.hasOwn(d.branches, br)) bad(['bot', 'boons', br], '不是 branches 里的分支');
    list.forEach((k, i) => { if (!Object.hasOwn(W.boons, k)) bad(['bot', 'boons', br, i], `里的残光 ${JSON.stringify(k)} 不在 boons 里`); });
  }
}
