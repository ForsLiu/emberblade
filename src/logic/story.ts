// Story data (BACKLOG 25): who speaks (data/people.json) and the keyed bubble lines (data/story.json), copied word for
// word from docs/STORY.md M2 用的文案. Checked with zod at startup like data/text.json.
import { z } from 'zod';
import people from '../../data/people.json';
import story from '../../data/story.json';
import { save, W } from './state';

const s = z.string();
/**
 * `town.x`: where the person stands in the 落星镇 picture (BACKLOG 27); 玛格, 皮普 and the people lit in chapter one.
 * `town.sound`: the 落星镇 ambience layer (town.json `sounds` key) this person adds once lit (BACKLOG 35).
 */
export const PeopleSchema = z.record(s, z.object({ name: s, town: z.object({ x: z.number(), sound: z.number().int().min(1).optional() }).optional(),
  /** 赛琳娜 (BACKLOG 118): her red dragon sleeps curled on the street at her feet, its middle at this x (docs/ART.md 赛琳娜的龙). */
  dragon: z.number().optional() }));
/** `lines`: event key → [speaker id in people.json, line]; `bubble`: how long a bubble stays (max(min, chars × perChar) s). */
const n = z.number(), pos = z.number().positive(), xy = z.tuple([n, n]);
/**
 * 镇门「请帖」 (BACKLOG 37, docs/STORY.md 章末「请帖」): the banner pole (foot x, y; body w × h), the letter nailed on it
 * (z up the pole, box w × h, depth reach to touch it, seconds it takes to fall when cut, and how it wobbles while the hero
 * is near the pole: once `every` s for `dur` s, `px` wide, BACKLOG 54), where the hero starts, how near
 * the pole the letter speaks, how many people lit make the town speak up, 雷纳德 and the four paladins ([x, y] each: a
 * 2 × 2 block right behind him, BACKLOG 54, so the landscape touch buttons do not cover them), how close the hero can walk up to 雷纳德 (`stop`), how fast they walk off, and where the townsfolk stand
 * (people.json id → [x, y]) inside the gate.
 */
export const GateSchema = z.object({
  pole: z.object({ x: n, y: n, w: pos, h: pos }),
  letter: z.object({ z: pos, w: pos, h: pos, depth: pos, fall: pos, wobble: z.object({ every: pos, dur: pos, px: pos }) }),
  start: n, near: pos, many: z.number().int().min(1),
  reynard: z.object({ x: n, y: n }), paladins: z.array(xy).length(4), stop: pos, walk: pos,
  folk: z.record(s, xy),
});
/**
 * 训练场 (BACKLOG 49, SPEC M3 8., docs/ART.md 训练场): it comes after the first clear of the dungeon whose boss is `after`;
 * where the hero starts; each master (who and where: `masters` in data/classes.json) has a training post `post` px to
 * their right; how near (px along the room) the hero tries a master's branch; the trial cooldown factor; the HP
 * share the hero drops to while trying 乌尔夫 (血怒 shows at once).
 */
export const TrainSchema = z.object({
  after: s, start: n, post: pos, near: pos,
  /** BACKLOG 271: masters with a range of their own: tried from so near on, let go past so far (赛勒斯's 时停 has to reach the post; 卢恩's 替身 carries the hero off). */
  own: z.record(s, z.tuple([pos, pos])),
  cd: z.number().min(0).max(1), hp: z.number().gt(0).max(1),
  /** BACKLOG 49b: how far left of the door 再试试 and picking put the hero (px); the change of outfit (s, SPEC: 0.8). */
  back: pos, lock: z.number().positive().max(1),
  /** BACKLOG 210: 奥托's heat, held there until the first 排热冲击 of the visit; where 吉莉's two 炮台 stand, px from her ([along, deep]). */
  heat: pos, turrets: z.array(xy),
  /** BACKLOG 255, 290: the second post of whoever has two (伊莎贝拉, 渡鸦夫人, 多萝西), px from their first ([along, deep]); 伊莎贝拉's carry 减速 while she is tried, back on `again` s after a reaction used it up. 卢恩's `n` 精灵 of `skill`, which hold no MP. */
  two: z.object({ post: xy, again: pos }).strict(), spirits: z.object({ skill: s, n: z.number().int().positive() }).strict(),
  /** BACKLOG 290 (logic/trainKnife.ts): 渡鸦夫人's posts turn to the hero `lag` s after he has gone round, the last `swing` of it seen; what 多萝西's have on, back `two.again` s after a 引爆. */
  turn: z.object({ lag: pos, swing: pos }).strict(), sick: z.array(z.enum(['poison', 'blind', 'burn', 'numb', 'bleed'])).min(1),
  /** 艾薇's one post, px along from her: from `at` to `to`; its HP; s until one that fell is up again, s it rests at home; where the two 捕兽夹 lie. */
  prey: z.object({ at: pos, to: pos, hp: pos, up: pos, rest: pos, traps: z.array(xy).min(1) }).strict(),
  /** BACKLOG 326 (logic/trainKnight.ts): 雷纳德's posts, the second `left` px to the left of him, swing an arm in turn, the `first` s after he walks up, then `every` s; what is against 维克多's; where 火花 sits on the wall (x, px `up`), s she flies down or back, in how many shapes 罗兰 wants to see her. */
  strike: z.object({ left: pos, first: pos, every: pos }).strict(), charged: z.array(z.enum(['feeble', 'break', 'bind', 'burn', 'fear'])).min(1), pet: z.object({ wall: pos, up: pos, fly: pos, shapes: z.number().int().min(2) }).strict(),
  /** SPEC M3.6 5.: 拜师 needs the first clear of the dungeon whose boss is `pick.after` and level `pick.lv`; the board by the door stands at x `sign`. */
  pick: z.object({ after: s, lv: z.number().int().positive() }), sign: pos,
});
/**
 * 落星镇指路（第二章） (SPEC M4 2., docs/STORY.md): after 第一章结尾 with a master picked, the first step whose conditions
 * all hold is the guide line, newest first: `after` the dungeon whose boss is that id cleared, `awakened`, `missing` that
 * person not rescued yet, `below` the hero under that level. `away`: person → boss id; from that boss's dungeon's
 * clear until the person is rescued they are not in town (玛格 after 星塔).
 */
export const Guide2Schema = z.object({
  steps: z.array(z.object({ key: s, after: s.optional(), awakened: z.literal(true).optional(), below: z.number().int().positive().optional() }).strict()).min(1),
  away: z.record(s, s),
});
/**
 * 镜湖 (BACKLOG 113, SPEC M4 9.): where the hero starts; where 奥娜 stands ([x, y]); her light (`wind` s of wind-up, `speed`
 * px/s along the floor, `dmg` of max HP as a fixed number (down to 1 at most), `knock` px/s, at least `every` s between
 * two); the first awakening's scene (`show` s, no control); the first 完美格挡's slow-down kept up to `holdSlow` s of real
 * time; the training post `post` px left of her once awake; past x `exit` the hero leaves; the 落星镇 button needs Lv `lv`.
 */
export const LakeSchema = z.object({
  start: n, ona: xy,
  /** The orb leaves `from` px in front of her; it reaches the hero within `half` px past their half width, `depth` px of the row and below `top` px up; a hit that lands stuns `stun` s. */
  light: z.object({ wind: pos, speed: pos, dmg: z.number().gt(0).max(1), knock: z.number().min(0), stun: z.number().min(0), every: pos, from: z.number().min(0), half: z.number().min(0), depth: pos, top: pos }).strict(),
  /** The bots (SPEC M4 17.): 格挡 when her light is within `near` px; stand `off` px off her while she winds up; strike her from `strike` px. */
  bot: z.object({ near: pos, off: pos, strike: pos }).strict(),
  show: z.number().positive().max(8), holdSlow: pos, early: z.number().int().positive(), /** Held blocks after which the 觉醒技 is learned all the same; s without a blow on her before `lake.hit`, and between two (BACKLOG 231). */ give: z.number().int().positive(), nag: z.tuple([pos, pos]), post: pos, exit: pos, lv: z.number().int().positive(),
}).strict();
/**
 * 「玛格教开枪」 (BACKLOG 203, docs/STORY.md 开场): where the hero starts and 玛格 stands; the plank `up` px off the ground and
 * `plankW` wide, the bottles (x each, body [w, h]) on it; where the training post stands up once they are gone.
 */
export const GunYardSchema = z.object({ start: xy, mag: xy, plank: xy, plankW: pos, up: pos, bottles: z.array(n).min(1), bottle: z.tuple([pos, pos]), post: xy }).strict();
/**
 * 「温蒂的课」 (BACKLOG 248, docs/STORY.md 开场): where the hero starts and 温蒂 stands (`body` [w, h]); the bubbles ([x, y, z], body `bubble`,
 * bobbing `bob` px along and up; from a 飞弹 within `near` px they shy away at `speed` px/s, `most` px at the most). `gap`, s: between two
 * of her lines, from a full crystal nobody uses to the vials, from the last bubble to them when it never filled. `vial`: `ready` s after
 * her line the first; `wind` s in her hand, `fly` s in the air, the smoke `zone` [half width, half depth] and up to `top` px, which reaches the hero
 * `catch` s after it goes off (an evade counts from the first) and for `live` s in all, gone after `smoke` s; `again` s to the next, `max` in all; the face black for `soot` s.
 */
export const WandYardSchema = z.object({
  start: xy, wendy: xy, body: z.tuple([pos, pos]), bubbles: z.array(z.tuple([n, n, n])).min(1), bubble: z.tuple([pos, pos]), bob: z.tuple([n, n]), shy: z.object({ near: pos, speed: pos, most: pos }).strict(),
  gap: z.object({ lines: pos, idle: pos, none: pos }).strict(),
  vial: z.object({ ready: pos, wind: pos, fly: z.number().min(0.9), zone: z.tuple([pos, pos]), top: pos, catch: z.number().min(0), live: pos, smoke: pos, again: pos, max: z.number().int().positive(), soot: pos }).strict(),
}).strict();
/**
 * 「独眼凯的活儿」 (BACKLOG 283, docs/STORY.md 开场): where the hero starts and 独眼凯 stands (`body` [w, h]; nobody walks through the `wide` px about him, along and in depth); the 草人 ([x, y] each, body `dummy`, `hp`), one knocked
 * apart up again after `up` s. `stuck` 飞刀 in one of them: pull; `wait` s after the first pull the purse, his back turned to show it for `show` s. He turns to
 * the hero `lag` s after the hero (more than `side` px off) has changed sides, at the most `turns` times, or till the hero has not been within `near` px for `idle` s: then he looks at the sky. `purse`: `back` px
 * behind him, taken within `reach` px along, `row` px in depth and under `top` px; `fly` s back to the hero.
 */
export const KnifeYardSchema = z.object({
  start: xy, kai: xy, body: z.tuple([pos, pos]), wide: z.tuple([pos, pos]), dummies: z.array(xy).min(1), dummy: z.tuple([pos, pos]), hp: pos, up: pos,
  stuck: z.number().int().positive(), wait: pos, show: pos, lag: pos, side: pos, turns: z.number().int().positive(), idle: pos, near: pos,
  purse: z.object({ back: pos, reach: pos, row: pos, top: pos, fly: pos }).strict(),
}).strict();
/**
 * 「戈德温的盾」 (BACKLOG 317, docs/STORY.md 开场): where the hero starts, 戈德温 (`body` [w, h]) and the 转靶 (`size` [w, h]) stand; the 草人 ([x, y] each, body `dummy`, `hp`), down against the wall up again after
 * `up` s; the end of the `wall`: its left side, its foot (nobody passes above it), its size. `sack`: it draws back for `back` s, is at the hero `come` s after the blow, at rest again `rest` s later; it reaches `reach` px from
 * the post, `deep` px in depth, under `top` px; `hit`. Not held off `try` times it goes `slow` times slower, as often again and he lets it be. On foot nobody gets nearer the post than `wide` px. `idle` s after he has asked for the 草人 he does too.
 */
export const ShieldYardSchema = z.object({
  start: xy, godwin: xy, body: z.tuple([pos, pos]), post: xy, size: z.tuple([pos, pos]),
  sack: z.object({ come: z.number().min(0.5), back: pos, rest: pos, reach: pos, deep: pos, top: pos, hit: z.object({ mult: pos, knock: pos, stun: pos, stop: pos }).strict(), try: z.number().int().positive(), slow: z.number().min(1) }).strict(),
  dummies: z.array(xy).min(1), dummy: z.tuple([pos, pos]), hp: pos, up: pos, wall: z.object({ x: pos, y: pos, w: pos, h: pos }).strict(), wide: pos, idle: pos,
}).strict();
export const StorySchema = z.object({
  bubble: z.object({ min: z.number().positive(), perChar: z.number().positive() }),
  lines: z.record(s, z.tuple([s, s])),
  /** BACKLOG 210: class (326: or branch) → a line another class hears → the one it hears in its place. */
  byCls: z.record(s, z.record(s, s)),
  /** Lines only one class or branch (`for`) hears, right behind one of `after`, once (docs/STORY.md 首领对枪手的专属台词). */
  more: z.array(z.object({ after: z.array(s).min(1), for: s, lines: z.array(s).min(1) }).strict()),
  gate: GateSchema,
  train: TrainSchema,
  lake: LakeSchema,
  gunYard: GunYardSchema,
  wandYard: WandYardSchema,
  knifeYard: KnifeYardSchema,
  shieldYard: ShieldYardSchema,
  guide2: Guide2Schema,
  /** 落星镇的人记得的事 (BACKLOG 168, logic/town.ts): the order they are looked through, how many falls and interrupts it takes, and how long (s) one stays up past its reading time. */
  /** `again` (BACKLOG 271): the lines about someone left behind come again `every` so many visits. */
  talk: z.object({ again: z.object({ every: z.number().int().positive(), keys: z.array(s).min(1) }).strict(), order: z.array(s).min(1), falls: z.number().int().positive(), breaks: z.number().int().positive(), hold: z.number().min(0) }).strict(),
  /** docs/STORY.md 第一章结尾, one per click after the gate ({人数}: people lit). */
  chapterEnd: z.array(s).min(1),
  /** 第二章结尾 (BACKLOG 119): played one line per click after the hero picks up the 摘星杖, then the credits. */
  chapterEnd2: z.array(s).min(1),
});
export type People = z.infer<typeof PeopleSchema>;
export type Story = z.infer<typeof StorySchema>;
export type Gate = z.infer<typeof GateSchema>;
export type Train = z.infer<typeof TrainSchema>;
export type Lake = z.infer<typeof LakeSchema>;
export type GunYard = z.infer<typeof GunYardSchema>;
export type WandYard = z.infer<typeof WandYardSchema>;
export type KnifeYard = z.infer<typeof KnifeYardSchema>;
export type ShieldYard = z.infer<typeof ShieldYardSchema>;
export type Guide2 = z.infer<typeof Guide2Schema>;

/** The bundled files, unchecked: main.ts validates them with `storyIssues` before starting. */
export const PEOPLE = people as unknown as People;
export const STORY = story as unknown as Story;

/** Problems with story.json and people.json (shape, unknown speakers, a missing hero); empty when usable. */
export function storyIssues(st: unknown, pp: unknown): string[] {
  const out: string[] = [];
  const p = PeopleSchema.safeParse(pp), q = StorySchema.safeParse(st);
  if (!p.success) out.push(...p.error.issues.map((i) => 'people.' + i.path.join('.') + ' 不对'));
  if (!q.success) out.push(...q.error.issues.map((i) => 'story.' + i.path.join('.') + ' 不对'));
  if (p.success && !p.data.hero) out.push('people.hero 没有填');
  if (p.success && q.success) for (const [k, [who]] of Object.entries(q.data.lines)) if (!p.data[who]) out.push(`story.lines.${k} 的说话人 ${who} 不在 people.json 里`);
  if (p.success && q.success) for (const who of Object.keys(q.data.gate.folk)) if (!p.data[who]) out.push(`story.gate.folk.${who} 不在 people.json 里`);
  if (q.success) for (const st of q.data.guide2.steps) if (!q.data.lines[st.key]) out.push(`story.guide2 的 ${st.key} 在 lines 里没有`);
  if (q.success) for (const k of [...Object.values(q.data.byCls).flatMap((m) => Object.entries(m).flat()), ...q.data.more.flatMap((m) => [...m.after, ...m.lines])]) if (!q.data.lines[k]) out.push(`story 的 ${k} 在 lines 里没有`);
  if (q.success) for (const k of [...q.data.talk.order, ...q.data.talk.again.keys]) if (!q.data.lines[k]) out.push(`story.talk 的 ${k} 在 lines 里没有`);
  if (p.success && q.success) for (const who of Object.keys(q.data.guide2.away)) if (!p.data[who]) out.push(`story.guide2 的 ${who} 不在 people.json 里`);
  return out;
}

/**
 * A name typed on the naming panel (BACKLOG 36): spaces at either end dropped, cut to hero.nameMax characters (code
 * points, so a character outside the basic plane is not split); '' for an empty name or a non-string.
 */
export function cleanName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return Array.from(raw.trim()).slice(0, W.D.hero.nameMax).join('').trim();
}
/** The hero's name (lines' {名字}, the recap, the HUD): the name in the save, or people.json's default (诺瓦) when empty. */
export const heroName = (): string => cleanName(save.name) || PEOPLE.hero.name;
/** 火花's (lines' {龙名}, every box of words): the one he gave her, or 火花 (BACKLOG 325). */
export const petName = (): string => cleanName(save.pet) || W.D.moves.knight.pet.name;

/** What this hero hears besides, right behind line `key` (story.json `more`): their class's or branch's; [] for none. */
export const moreLines = (key: string): string[] => STORY.more.filter((m) => m.after.includes(key) && (m.for === save.cls || m.for === save.branch)).flatMap((m) => m.lines);

/** Line `key` as this hero's branch or class hears it (`byCls`), with {名字} filled in, and its speaker; null for an unknown key. */
export function storyLine(key: string): { who: string; text: string } | null {
  const l = STORY.lines[STORY.byCls[save.branch ?? '']?.[key] ?? STORY.byCls[save.cls]?.[key] ?? key]; if (!l) return null;
  return { who: l[0], text: l[1].replace(/\{名字\}/g, heroName).replace(/\{龙名\}/g, petName) };
}

/** Characters that count toward a bubble's length: letters and digits, not punctuation. */
export const countChars = (t: string): number => (t.match(/[\p{L}\p{N}]/gu) ?? []).length;

/** Seconds a bubble with this text stays up. */
export const bubbleTime = (text: string): number => Math.max(STORY.bubble.min, countChars(text) * STORY.bubble.perChar);
