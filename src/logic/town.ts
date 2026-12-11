// 落星镇 picture (BACKLOG 27, docs/ART.md 落星镇（M2 画法）): who stands where, how many windows are lit, and the guide
// line over 玛格 or 皮普 (docs/STORY.md 落星镇指路). Pure: everything comes from the save and the data.
import type { Save } from './state';
import { W } from './state';
import { PEOPLE, storyLine } from './story';
import { needsTraining } from './train';

/** Always in town: 玛格 under the beacon tower, 皮普 at the guild door. */
const RESIDENTS = ['mag', 'pip'] as const;

export interface TownPerson { id: string; x: number; patrol?: [number, number] }
export interface TownView {
  /** Who to draw (residents first, then the people lit so far, in people.json order); 老霍克 walks `patrol`. */
  people: TownPerson[];
  /** People lit so far, the window tier (index into town.tiers) and the share of windows lit. */
  lit: number; tier: number; windows: number;
  /** The newest guide line and who says it. */
  guide: { key: string; who: string; text: string };
}

/** docs/STORY.md 落星镇指路: the newest step reached. */
export function guideKey(s: Save): string {
  if (needsTraining(s)) return 'town.masters'; // M3: before everything else, old saves too (BACKLOG 49)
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
  for (const id of RESIDENTS) { const t = PEOPLE[id]?.town; if (t) people.push({ id, x: t.x }); }
  let lit = 0;
  for (const [id, p] of Object.entries(PEOPLE)) {
    if (!rescued[id]) continue;
    lit++;
    if (!p.town || (RESIDENTS as readonly string[]).includes(id)) continue;
    people.push(id === 'hock' ? { id, x: p.town.x, patrol: T.patrol } : { id, x: p.town.x });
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
