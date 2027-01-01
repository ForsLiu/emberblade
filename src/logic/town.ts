// 落星镇 picture (BACKLOG 27, docs/ART.md 落星镇（M2 画法）): who stands where, how many windows are lit, and the guide
// line over 玛格 or 皮普 (docs/STORY.md 落星镇指路). Pure: everything comes from the save and the data.
import type { Save } from './state';
import { W } from './state';
import { bubbleTime, PEOPLE, STORY, storyLine } from './story';
import { ENDINGS } from './endings';
import { needsTraining, pickWaits, trainData } from './train';
import { mastersOf } from './classes';
import { awayFromTown, bossCleared, gateWaits, guide2Key } from './chapter';

/** Always in town: 玛格 under the beacon tower, 皮普 at the guild door. */
const RESIDENTS = ['mag', 'pip'] as const;

export interface TownPerson { id: string; x: number; patrol?: [number, number]; dragon?: number }
export interface TownView {
  /** Who to draw (residents first, then the people lit so far, in people.json order); 老霍克 walks `patrol`. */
  people: TownPerson[];
  /** People lit so far, the window tier (index into town.tiers) and the share of windows lit. */
  lit: number; tier: number; windows: number;
  /** The newest guide line and who says it. */
  guide: { key: string; who: string; text: string };
  /** What someone remembers, up in place of the guide line for a moment (BACKLOG 168); null the rest of the time. */
  talk: { key: string; who: string; text: string } | null;
}

/** The hero has been in the 训练场 since M3.6 (its arrival line has been said). */
const trained = (s: Save): boolean => { const M = mastersOf(s.cls); return !!M && (s.flags.seen.includes(M.wait) || s.flags.seen.includes(M.ready)); };

/** docs/STORY.md 落星镇指路: the newest step reached. */
export function guideKey(s: Save): string {
  if (gateWaits(s)) return 'town.gate'; // BACKLOG 231: 出发 leads to the gate
  // SPEC M3.6 5.: after 黄铜大厅 with no master yet, 拜师 is next (before town.done); the masters' call only until the first visit
  if (pickWaits(s)) return s.lv >= trainData().pick.lv ? 'town.pick' : 'town.lv';
  if (needsTraining(s) && !trained(s)) return 'town.masters';
  const g2 = guide2Key(s); if (g2) return g2; // SPEC M4 2.: after 第一章结尾 with a master picked
  if (s.finished) return 'town.done';
  if (s.cleared >= 4) return 'town.d4';
  if (s.cleared >= 3) return 'town.d3';
  if (s.cleared >= 2) return s.flags.rescued.bruno ? 'town.d2' : 'town.d2NoBruno';
  if (s.cleared >= 1) return 'town.d1';
  return 'town.start';
}

/**
 * This stay in 落星镇. `message`: a word 皮普 passes on once, in place of the guide line for the whole stay, counted as said
 * from its start (BACKLOG 163 `town.shadow`; 168 `master.*`). `talk`: what the town remembers (docs/STORY.md
 * 落星镇的人记得的事, BACKLOG 168), after the guide line has been read, once per stay; `t` s of the town on screen so far.
 */
const stay = { message: null as string | null, t: 0, talk: null as string | null, till: 0, talked: false, /** this visit's line has counted as said */ said: false };
/** The master's word first (after 第二章结尾, before 终幕 is over, once), then 奥娜's (a hero who woke before she said `lake.shadow`). */
function messageWaits(s: Save): string | null {
  const seen = s.flags.seen;
  if (s.beat && !s.over && s.branch && !seen.some((k) => k.startsWith('master.'))) return 'master.' + s.branch;
  if (s.over && !seen.includes('town.over')) return 'town.over';
  return s.flags.awakened && !seen.includes('lake.shadow') && !seen.includes('town.shadow') ? 'town.shadow' : null;
}
/** The hero is in 落星镇 (ui/scenes.ts toTown, also coming back from a panel): takes the message that waits, if this stay has none yet. */
export function arriveTown(s: Save): void { const k = stay.message ? null : messageWaits(s); if (k) { stay.message = k; s.flags.seen.push(k); } }
/** The hero went out (a run starts) or another character came in. */
export function leaveTown(): void { Object.assign(stay, { message: null, t: 0, talk: null, till: 0, talked: false, said: false }); }

/** When each of `talk.order` (story.json) holds. */
export const TALKS: Record<string, (s: Save) => boolean> = {
  'talk.pipCyrus': (s) => needsTraining(s) && !!mastersOf(s.cls)?.at.cyrus, // BACKLOG 255: 赛勒斯 among the three in the yard, none picked yet
  'talk.tillyDorothy': (s) => needsTraining(s) && !!mastersOf(s.cls)?.at.dorothy, // BACKLOG 290: 多萝西 among them
  'talk.hockGustav': (s) => needsTraining(s) && !!mastersOf(s.cls)?.at.roland, // BACKLOG 326: 罗兰's old dragon on the wall there
  'talk.moreEnd': (s) => s.over && s.flags.shards.length < ENDINGS.choice.hand.shards,
  // someone left behind (BACKLOG 231): who, where, and how
  'talk.brunoLeft': (s) => bossCleared('harold', s) && !s.flags.rescued.bruno,
  'talk.tillyLeft': (s) => bossCleared('harold', s) && !s.flags.rescued.tilly,
  'talk.lyraLeft': (s) => bossCleared('foreman', s) && !s.flags.rescued.lyra,
  'talk.amyLeft': (s) => bossCleared('cyrus', s) && !s.flags.rescued.amy,
  'talk.king': (s) => bossCleared('victor', s) && !s.flags.rescued.king,
  'talk.kingLit': (s) => !!s.flags.rescued.king,
  'talk.falls': (s) => s.forgotLog.length >= STORY.talk.falls,
  'talk.breaks': (s) => s.flags.breaks >= STORY.talk.breaks,
  'talk.cage': (s) => s.flags.cage_broken,
  'talk.cageLeft': (s) => !!s.flags.rescued.harold && !s.flags.cage_broken,
  'talk.invite': (s) => !!s.branch && s.flags.invitation === 'cut',
};
/** The first of `talk.order` that holds, has not been said and whose speaker is in town; then, `again.every` visits after the last of them, whoever left behind was spoken of longest ago (BACKLOG 271); null when none is left. */
export function talkKey(s: Save): string | null {
  const here = townPeople(s).map((p) => p.id);
  const { order, again: A } = STORY.talk, now = order.filter((k) => TALKS[k]?.(s) && here.includes(STORY.lines[k][0]));
  return now.find((k) => !s.flags.seen.includes(k)) ?? ((s.flags.visits ?? 0) >= A.every ? s.flags.seen.find((k) => A.keys.includes(k) && now.includes(k)) ?? null : null); // `seen` is in the order they were last said
}
/**
 * `dt` s more of the town itself on screen (main.ts): the guide line read, one `talk.*` comes up, then the guide line again.
 * It counts as said once its reading time is over (gone before that, it comes again next visit); true then (the caller saves).
 */
export function stepTown(s: Save, dt: number): boolean {
  stay.t += dt;
  if (!stay.talked && stay.t >= bubbleTime(storyLine(stay.message ?? guideKey(s))?.text ?? '')) {
    stay.talked = true; stay.said = false; if (s.flags.seen.some((k) => STORY.talk.again.keys.includes(k))) s.flags.visits = (s.flags.visits ?? 0) + 1; stay.talk = talkKey(s);
    if (stay.talk) stay.till = stay.t + bubbleTime(storyLine(stay.talk)!.text) + STORY.talk.hold;
  }
  const k = stay.talk; if (!k) return false;
  if (stay.t >= stay.till) stay.talk = null;
  if (stay.t < stay.till - STORY.talk.hold || stay.said) return false;
  stay.said = true; s.flags.seen = [...s.flags.seen.filter((q) => q !== k), k]; if (STORY.talk.again.keys.includes(k)) s.flags.visits = 0; return true;
}

/** Who stands in town: 玛格 and 皮普, then the people lit. */
function townPeople(s: Save): TownPerson[] {
  const people: TownPerson[] = [];
  // 玛格 is away from 星塔's clear until she is rescued (SPEC M4 2.: the beacon tower stands empty)
  for (const id of RESIDENTS) { const t = PEOPLE[id]?.town; if (t && !awayFromTown(id, s)) people.push({ id, x: t.x }); }
  for (const [id, p] of Object.entries(PEOPLE)) {
    if (!s.flags.rescued[id] || !p.town || (RESIDENTS as readonly string[]).includes(id)) continue;
    people.push(id === 'hock' ? { id, x: p.town.x, patrol: W.D.town.patrol } : p.dragon !== undefined ? { id, x: p.town.x, dragon: p.dragon } : { id, x: p.town.x }); // 赛琳娜's dragon at her feet (BACKLOG 118)
  }
  return people;
}

const litCount = (s: Save): number => Object.keys(PEOPLE).filter((id) => s.flags.rescued[id]).length;
/** The window tier (index into town.tiers); 落星镇's music gains its parts by it too (BACKLOG 173). */
export function townTier(s: Save): number { const lit = litCount(s); return W.D.town.tiers.reduce((k, [min], i) => (lit >= min ? i : k), 0); }

export function townView(s: Save): TownView {
  const T = W.D.town, people = townPeople(s), lit = litCount(s), tier = townTier(s);
  const key = stay.message ?? guideKey(s), line = storyLine(key) ?? { who: 'mag', text: '' }, said = stay.talk ? storyLine(stay.talk) : null;
  return { people, lit, tier, windows: T.tiers[tier][1], guide: { key, ...line }, talk: said ? { key: stay.talk!, ...said } : null };
}

/** 老霍克's x at time `t` (s): back and forth along his patrol at town.walk px/s, starting from his spot. */
export function patrolX(p: TownPerson, t: number): { x: number; face: number } {
  if (!p.patrol) return { x: p.x, face: 1 };
  const [a, b] = p.patrol, len = Math.max(1, b - a), d = ((p.x - a) + t * W.D.town.walk) % (2 * len);
  return d < len ? { x: a + d, face: 1 } : { x: b - (d - len), face: -1 };
}
