// 落星镇 picture (BACKLOG 27, docs/ART.md 落星镇（M2 画法）): who stands where, how many windows are lit, and the guide
// line over 玛格 or 皮普 (docs/STORY.md 落星镇指路). Pure: everything comes from the save and the data.
import type { Save } from './state';
import { W } from './state';
import { PEOPLE, storyLine } from './story';
import { needsTraining, pickWaits, trainData } from './train';
import { awayFromTown, guide2Key } from './chapter';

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
}

/** The hero has been in the 训练场 since M3.6 (its arrival line has been said). */
const trained = (s: Save): boolean => s.flags.seen.includes('m36.wait') || s.flags.seen.includes('m36.ready');

/** docs/STORY.md 落星镇指路: the newest step reached. */
export function guideKey(s: Save): string {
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

export function townView(s: Save): TownView {
  const T = W.D.town, rescued = s.flags.rescued;
  const people: TownPerson[] = [];
  // 玛格 is away from 星塔's clear until she is rescued (SPEC M4 2.: the beacon tower stands empty)
  for (const id of RESIDENTS) { const t = PEOPLE[id]?.town; if (t && !awayFromTown(id, s)) people.push({ id, x: t.x }); }
  let lit = 0;
  for (const [id, p] of Object.entries(PEOPLE)) {
    if (!rescued[id]) continue;
    lit++;
    if (!p.town || (RESIDENTS as readonly string[]).includes(id)) continue;
    people.push(id === 'hock' ? { id, x: p.town.x, patrol: T.patrol } : p.dragon !== undefined ? { id, x: p.town.x, dragon: p.dragon } : { id, x: p.town.x }); // 赛琳娜's dragon at her feet (BACKLOG 118)
  }
  let tier = 0;
  T.tiers.forEach(([min], i) => { if (lit >= min) tier = i; });
  const key = guideKey(s), line = storyLine(key) ?? { who: 'mag', text: '' };
  return { people, lit, tier, windows: T.tiers[tier][1], guide: { key, ...line } };
}

/** 老霍克's x at time `t` (s): back and forth along his patrol at town.walk px/s, starting from his spot. */
export function patrolX(p: TownPerson, t: number): { x: number; face: number } {
  if (!p.patrol) return { x: p.x, face: 1 };
  const [a, b] = p.patrol, len = Math.max(1, b - a), d = ((p.x - a) + t * W.D.town.walk) % (2 * len);
  return d < len ? { x: a + d, face: 1 } : { x: b - (d - len), face: -1 };
}
