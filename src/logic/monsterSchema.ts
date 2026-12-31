// Shape of monster and boss data (data/monsters.json, data/bosses.json), split out of logic/schema.ts.
import { z } from 'zod';
import { num, opt, prob, Box, HitSpec } from './schemaBase';
import { BRANCH_IDS } from './branchSchema';
/**
 * Attack categories from docs/PILLARS.md 怪物和首领的设计规则 (each has a minimum wind-up, checked by tests/unit/attacks.test.ts):
 * melee 近身单体, sweep 近身大范围, projectile 远程投射物, line 远程直线, area 远程落点, screen 全屏或接近全屏; `self` (BACKLOG
 * 109, SPEC M4 数据改动) is a boss move that hurts no one (赛勒斯's 倒转): no PILLARS minimum, it only has to write its `wind`.
 */
export const ATTACK_KINDS = ['melee', 'sweep', 'projectile', 'line', 'area', 'screen', 'self'] as const;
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
export const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/, '应该是 #rrggbb 格式的颜色');
export const AttackData = z.object({
  kind: z.enum(ATTACK_KINDS), wind: num, rageWind: opt, delay: opt, recover: num, rageRecover: opt, hitAt: opt, active: opt,
  reach: opt, minReach: opt, depth: opt, cd: z.tuple([num, num]).optional(), hit: HitSpec.default({}),
  box: Box.optional(), half: opt, hitDepth: opt, top: opt, radius: opt, band: opt, yScale: opt, dist: opt,
  jitter: z.tuple([num, num]).optional(), speed: opt, time: opt, vz: opt, wall: opt, every: z.number().positive().optional(),
  /** A magic attack: the hero's magic defense applies (BACKLOG 62, SPEC M3.5 3.; default physical). */
  mag: z.boolean().optional(),
  /** 时之残影's 倒放 (BACKLOG 108): the same box strikes again where the first strike was, this many s after it. */
  again: opt,
  /** Where an orb leaves the hand (BACKLOG 109, 赛勒斯's 星弹): [px in front of the body's middle, px up]; default the body's front edge, 32 up (星塔傀儡's crystal). */
  muzzle: z.tuple([num, num]).optional(),
  /** 审判官's 锁链 (BACKLOG 110): a hit drags the hero this many px toward the front of its body (hit movement, no extra lock). */
  pull: opt,
  /** 墨影's 影跃 (BACKLOG 162): the run goes past the hero, so it only starts when `reach` px carries it clear behind a hero who stands still. */
  through: z.literal(true).optional(),
  /** A run to a set end (石像鬼's horn, 晶甲虫's ram, 墨影's leap): so many s into it the crowd no longer pushes it back, or two on top of each other run on the spot (BACKLOG 313). */
  loose: opt,
  /** The body part it comes from, as on its docs/ART.md 小怪的招式 row (M4 monsters, BACKLOG 121; bosses require it). */
  part: z.string().optional(),
});
export const MonsterData = z.object({ name: z.string(), hp: num, atk: num, speed: num, gold: z.tuple([num, num]),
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
  /** Flies (夜蝠, BACKLOG 106): drawn this many px above its ground spot; every hit check treats it as a ground monster. */
  fly: opt,
  /** 晶甲虫's crystal (BACKLOG 118): the first heavy hit that lands breaks it and dazes the beetle `stun` s (it takes hits and can be launched meanwhile); once per beetle. */
  crystal: z.object({ stun: num.positive() }).strict().optional(),
  /**
   * An elite (星骸魔像, BACKLOG 32): super armor only in its `armor` states (wind-up and attack); a heavy hit during the
   * armored wind-up interrupts it (`brkStun` s of hit-stun, then `brkCd` s before it can be interrupted again).
   */
  elite: z.boolean().optional(), brkStun: opt, brkCd: opt,
  /** Drawn length (px) of each body part its moves use (M4 monsters, BACKLOG 121): a melee box reaches no farther. */
  parts: z.record(z.string(), num).optional() });
/** Each kind's own attacks (the AI looks them up by name). */
export const withAttacks = <K extends string>(...names: K[]) =>
  MonsterData.extend({ attacks: z.object(Object.fromEntries(names.map((n) => [n, AttackData])) as Record<K, typeof AttackData>) });
/**
 * How a boss move is carried out (SPEC M2 数据改动): box attack box, dash charge, ring shock ring, lob thrown, marks a row
 * of spots on the ground, beam, roller, orb (a slow ball along its row, BACKLOG 109), rewind (赛勒斯 winds his own wounds
 * back, BACKLOG 109), chain (维克多's 锁链 along its aim band, BACKLOG 111), pull (奥古斯丁's 摘星: drags the hero in, then a blast
 * in front, BACKLOG 119). logic/boss.ts has an executor for each one in use.
 */
export const BOSS_DO = ['box', 'dash', 'ring', 'lob', 'marks', 'beam', 'roller', 'orb', 'rewind', 'chain', 'pull'] as const;
/** Boss AI states (logic/boss.ts); `armor` lists the ones with super armor. */
export const BOSS_STATES = ['idle', 'walk', 'wind', 'act', 'recover', 'flinch', 'interrupted', 'form', 'chain'] as const;
/**
 * A boss move: an attack plus `do` (executor), `part` (the body part or thing it is done with, docs/ART.md card), `sig`
 * signature move, `rage` only in rage, `weight` chance of being picked among the moves in reach, `freq` the least share of
 * all its wind-ups the walking bot must see; the rest (count, spread, from, marks, step, stagger, safe, safeW, safeNear,
 * range, frees) belong to the executors added with each boss; `col` the colour of a beam or shock ring (default fire red).
 */
export const BossAttack = AttackData.extend({
  do: z.enum(BOSS_DO), part: z.string(), sig: z.boolean().optional(), rage: z.boolean().optional(), weight: num.min(0), freq: prob,
  /** 你的影子's 夜潮 (BACKLOG 164): started by its own timetable (`tide`), never picked at random; its `weight` is 0. */
  timed: z.literal(true).optional(),
  count: opt, spread: opt, from: z.enum(['self', 'hero', 'floor']).optional(), marks: z.array(z.tuple([num, num])).optional(),
  step: opt, stagger: opt, safe: opt, safeW: opt, safeNear: opt, range: opt, frees: z.boolean().optional(), col: Color.optional(),
  /** `rewind`: the HP lost in the last `back` s comes back when the wind-up ends uninterrupted. */
  back: opt,
  /**
   * 维克多 (BACKLOG 111): `safeBack` a `floor` move leaves only this many px behind the boss open (the rest of the floor is
   * hit); `faceProp` the boss turns, where it stands, to face the prop of that kind in the room (刑台) instead of the hero;
   * `pullTo` a `chain` hit drags the hero to this many px in front of the boss's body.
   */
  safeBack: opt, faceProp: z.literal('captive').optional(), pullTo: opt,
  /**
   * 赛琳娜 (BACKLOG 118): `next` once this move's (short) recovery is over the boss goes straight into that move's wind-up,
   * no cooldown and no reach check (突刺 → 翼扫); `land` a `marks` move whose first spot is under the hero: the boss flies up
   * (this many px at the top) after the wind-up and comes down on that spot as it goes off (俯冲; 你的影子's 坠星斩, 断头台).
   */
  next: z.string().optional(), land: opt,
  /** 你的影子's 流光连斩 (BACKLOG 165, `do: box`): the box stays out from `hitAt` to the end of `active`. */
  hold: z.literal(true).optional(),
  /**
   * 奥古斯丁's 摘星 (BACKLOG 119, `do: pull`): after the wind-up the hero is dragged toward the spot `stop` px in front of
   * the boss's body for `time` s, at most `max` px in all (not while in the air or invincible; the hero keeps the
   * controls), then the `box` in front goes off once. (Named `drag`, not SPEC's `pull`: 审判官's `pull` is a number.)
   * `reach` [half width, half depth] of a well opened on that spot (你的影子's 引力井, BACKLOG 270): nobody farther off is dragged.
   */
  drag: z.object({ time: num.positive(), max: num.positive(), stop: num.min(0), reach: z.tuple([num.positive(), num.positive()]).optional() }).strict().optional(),
  /** 你的影子's 雷击 (BACKLOG 270, `do: marks`, `from: hero`): its spots are laid one by one, `stagger` apart, each where the hero stands then. */
  follow: z.literal(true).optional(),
  /** 你的影子's 影步 (BACKLOG 304, `do: marks`, `from: hero`): it sinks into the floor in `down` s and stands up again out of its first spot, `up` s of it before that goes off. */
  sink: z.object({ down: num.positive(), up: num.positive() }).strict().optional(),
}).superRefine((a, ctx) => {
  if ((a.do === 'pull') !== !!a.drag || (a.do === 'pull' && !a.box)) ctx.addIssue({ code: 'custom', message: 'do pull 要写 drag 和 box，drag 只给 do pull 用' });
  if (a.land && (a.do !== 'marks' || a.from !== 'hero' || a.marks?.[0]?.some((v) => v !== 0) !== false)) ctx.addIssue({ code: 'custom', message: 'land 只给 do marks、from hero、第一个落点在主角脚下的招式用' });
  if (a.follow && (a.do !== 'marks' || a.from !== 'hero' || !a.stagger || !!a.land)) ctx.addIssue({ code: 'custom', message: 'follow 只给 do marks、from hero、写了 stagger、没有 land 的招式用' });
  if (a.sink && (a.do !== 'marks' || a.from !== 'hero' || a.marks?.[0]?.some((v) => v !== 0) !== false || !!a.land)) ctx.addIssue({ code: 'custom', message: 'sink 只给 do marks、from hero、第一个落点在主角脚下、没有 land 的招式用' });
  if (a.sink && a.sink.down + a.sink.up >= (a.delay ?? 0)) ctx.addIssue({ code: 'custom', path: ['sink'], message: 'sink 的 down 加 up 要小于 delay' });
  if (a.hold && a.do !== 'box') ctx.addIssue({ code: 'custom', message: 'hold 只给 do box 用' });
  if ((a.weight === 0) !== !!a.timed) ctx.addIssue({ code: 'custom', path: ['weight'], message: '只有 timed 的招式写 0，别的都要大于 0' });
  if ((a.kind === 'self') !== (a.do === 'rewind')) ctx.addIssue({ code: 'custom', message: 'kind self 只给 do rewind 用' });
});
/**
 * One boss (data/bosses.json). HP and attack are its own (no level curve). Hits push it back by `push` /
 * `pushHeavy` (decaying by `pushDecay` per frame, never closer than `pushWall` to a wall); interrupt stun and cooldown
 * `brkStun`/`brkCd` (s); rage multiplies speed and cooldowns. `card`: drawn from its docs/ART.md card (then every move's
 * part is on the card, tests/unit/attacks.test.ts); `body` [width, height]; `weak` [offset forward, height] of the weak
 * spot; `parts` part name → drawn length; `end` light (it is lit up) or yield (it gives up and leaves); `rescues` who the
 * first clear lights up; `skill` the skill the first clear teaches; `captives`, `seat` (later bosses); `colors` palette.
 */
/** A star core's skill by class (chapter 1, BACKLOG 201) or by branch (SPEC M4 2.: 王道关, 星塔, 审判庭地牢 teach this branch's one); the names are checked in skillSchema.ts skillChecks. A class or branch left out learns nothing from it. */
export const CoreSkill = z.record(z.string(), z.string().min(1));
const Three = z.tuple([z.string(), z.string(), z.string()]);
export const BossData = z.object({
  /** Its level (BACKLOG 61, SPEC M3.5 1.: the dungeon's entry level + 3). */
  lv: z.number().int().min(1),
  /** HP and attack at its own level (BACKLOG 64); `def` overrides the level curve's physical and magic defense. */
  name: z.string(), hp: num, atk: num, def: num.min(0).optional(), speed: num, gap: num, bars: num, gold: z.tuple([num, num]),
  push: num, pushHeavy: num, pushDecay: num, pushWall: num, brkStun: num, brkCd: num, rageSpeed: num, rageCd: num,
  armor: z.array(z.enum(BOSS_STATES)),
  card: z.boolean(), body: z.tuple([num, num]), weak: z.tuple([num, num]), parts: z.record(z.string(), num),
  end: z.enum(['light', 'yield', 'staff', 'choice']), rescues: z.string().nullable(), skill: z.union([z.string().min(1), CoreSkill]).nullable(),
  /** `freeOnFall`: whoever of its `captives` is still bound when it falls goes free then, and a save past its dungeon has them free (玛格: the story needs her, BACKLOG 231). */
  captives: z.array(z.string()).optional(), freeOnFall: z.literal(true).optional(), seat: z.boolean().optional(),
  /** The person it lights up sits in its cockpit (大工头's 格林, BACKLOG 33): once lit, they climb down and walk out; the machine stays where it fell. */
  pilot: z.boolean().optional(),
  /**
   * Bubble line(s) (data/story.json keys) said once, in order, when the boss arrives on a first clear (BACKLOG 25; 雷纳德
   * says two, BACKLOG 107); or by the invitation cut or kept at the gate (奥古斯丁, BACKLOG 119).
   */
  /** Met again with `after` said and its speaker still bound: `line`, once, first clear or not, to the classes `for` (BACKLOG 216, 255). */ again: z.object({ after: z.string(), for: z.array(z.string()).min(1), line: z.string() }).strict().optional(),
  enter: z.union([z.string(), z.array(z.string()).min(1), z.object({ cut: z.array(z.string()).min(1), kept: z.array(z.string()).min(1) }).strict()]).optional(),
  /**
   * Stops (BACKLOG 107, SPEC M4 5.): the first time its HP drops under `at` of the most it stands still `time` s (no
   * moves, no super armor, the weak spot dark) and says `line`; `pose` how it is drawn; `flag` (a boolean in the save's
   * flags) is set true when the hero never struck it in that time, false otherwise; hits in its first `grace` s (a
   * combo already under way) do not count; after it, at least `after` s before its next move. Only on a first clear.
   * Instead of `flag`, `count` (a number in the save's flags, 奥古斯丁's three questions, BACKLOG 119) goes up by one for
   * each pause the hero held back through.
   */
  pauses: z.array(z.object({ at: prob, time: num.positive(), grace: num.min(0).optional(), after: num.min(0), line: z.string(), pose: z.string().optional(),
    flag: z.literal('reynard_waited').optional(), count: z.literal('augustine_heard').optional() }).strict()
    .refine((p) => !!p.flag !== !!p.count, '要写 flag 或 count 其中一个')).optional(),
  /**
   * `end: staff` (奥古斯丁, BACKLOG 119): beaten on a first clear it holds out its staff and says the `giveLines` line picked
   * by how many of its pauses the hero held back through (keys "0" to "3"); the staff drops at its feet; the hero walking
   * onto it picks it up and says `takeLine`, then the chapter ends.
   */
  giveLines: z.record(z.string(), z.string()).optional(), takeLine: z.string().optional(),
  /** After giving up and absorbing its star core it gets up and stays where it stands, never attacking (BACKLOG 107); `passLines` said when the hero walks past it. */
  stay: z.boolean().optional(),
  /** After giving up it sits where it fell and never gets up (赛勒斯 in his spilt sand, BACKLOG 109); its `endLines` ('hero' ones over the hero), then the star core. */
  sit: z.boolean().optional(),
  /** Rage turns it into another form once (维克多 → 夜罚者, BACKLOG 111): `time` s of super armor (state 'form', no moves), then body [w, h]; `line` said then. */
  form: z.object({ time: num.positive(), body: z.tuple([num, num]), line: z.string() }).strict().optional(),
  /** Said the first time its `rewind` comes off on a first clear (BACKLOG 109: d7.rewind). */
  rewindLine: z.string().optional(),
  /** On a first clear, the hero says `line` once when it starts its `winds`-th move of the fight and has not been interrupted yet (赛琳娜, SPEC M5 1d: d9.hint). */
  hint: z.object({ line: z.string(), winds: num.int().min(1) }).strict().optional(),
  passLines: z.object({ waited: z.string(), struck: z.string() }).strict().optional(),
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
  /** A lit boss walks out of the room this way (default 1, to the right; 赛琳娜 −1, to the left with her dragon, BACKLOG 118). */
  leave: z.union([z.literal(1), z.literal(-1)]).optional(),
  /** The least cooldown a flinch (a light hit while it is free) leaves before its next move (default 0.5 s; 赛琳娜 0, BACKLOG 118: light hits must not keep her from attacking). */
  flinchCd: num.min(0).optional(),
  colors: z.object({ body: Color, light: Color, dark: Color, accent: Color }).optional(),
  /**
   * 你的影子 (SPEC M6 5.–8., BACKLOG 164; `end: choice`): `halfLine` said as it rages, `stillLine` as it kneels (166b); `copies` how it does
   * each of the hero's skills (by skill id, the shape of `attacks`), `copyDefault` the three it takes per branch (one left out: none) when the save has
   * counted too few (165); `echo` the move again `gap` s later × `mult` in rage (165); `tide` when the 夜潮 comes, how long a lamp
   * leaves it `open`, how near the hero the lamp stops it (166).
   */
  halfLine: z.string().optional(), stillLine: z.string().optional(),
  echo: z.object({ gap: num.positive(), mult: num.positive() }).strict().optional(),
  /** BACKLOG 170: its HP and attack down 百星井 × these (你的影子: a story's last fight, not every third floor's). */
  well: z.object({ hp: num.positive(), atk: num.positive() }).strict().optional(),
  tide: z.object({ first: num.positive(), every: z.tuple([num, num]), open: num.positive(), lampOpen: num.min(0), guard: num.positive() }).strict().optional(),
  copyDefault: z.partialRecord(z.enum(BRANCH_IDS), Three).optional(),
  /** BACKLOG 225: for these classes at least this many of the three are the branch's own (their short-cooldown common skills would push them out); with fewer used, `copyDefault`'s. */
  copyOwn: z.record(z.string(), z.number().int().min(1).max(3)).optional(),
  copies: z.record(z.string(), BossAttack).optional(),
  attacks: z.record(z.string(), BossAttack).refine((a) => Object.keys(a).length > 0, '至少要有一招'),
}).superRefine((b, ctx) => {
  if ((b.end === 'staff') !== (!!b.giveLines && !!b.takeLine)) ctx.addIssue({ code: 'custom', path: ['end'], message: 'end staff 要写 giveLines 和 takeLine，它们只给 end staff 用' });
  if ((b.end === 'choice') !== !!b.copies) ctx.addIssue({ code: 'custom', path: ['end'], message: 'end choice 要写 copies，它只给 end choice 用' });
  if (!!b.tide !== (Object.values(b.attacks).filter((A) => A.timed).length === 1)) ctx.addIssue({ code: 'custom', path: ['tide'], message: 'tide 和一招 timed 的招式要一起写' });
  if (!!b.copies !== !!b.copyDefault) ctx.addIssue({ code: 'custom', path: ['copyDefault'], message: 'copies 和 copyDefault 要一起写' });
  for (const k of Object.keys(b.copies ?? {})) if (b.attacks[k]) ctx.addIssue({ code: 'custom', path: ['copies', k], message: '和 attacks 里的招式重名' });
  for (const [br, ks] of Object.entries(b.copyDefault ?? {})) ks?.forEach((k, i) => { if (!b.copies?.[k]) ctx.addIssue({ code: 'custom', path: ['copyDefault', br, i], message: `里的 "${k}" 不在 copies 里` }); });
  for (const [k, A] of Object.entries(b.attacks)) {
    if (A.next === k) ctx.addIssue({ code: 'custom', path: ['attacks', k, 'next'], message: 'next 不能接自己' });
    else if (A.next && !b.attacks[A.next]) ctx.addIssue({ code: 'custom', path: ['attacks', k, 'next'], message: `next 接的招式 "${A.next}" 不在这个首领的 attacks 里` });
    if (A.next && !b.armor.includes('chain')) ctx.addIssue({ code: 'custom', path: ['armor'], message: '有 next 的首领 armor 里要有 chain（连招的收招画霸体描边）' });
  }
});
