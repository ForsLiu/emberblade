// 史诗保底 (SPEC M5 4., docs/GROWTH.md 装备掉落): each difficulty keeps one count in the save (`pity`) — runs in a row that
// could drop a 史诗, got through, and dropped none. Once it has reached the difficulty's `pity`, the boss's first piece
// is a 史诗; any 史诗 in a run (pity's or not) clears it. Runs that cannot drop one, quits and falls do not move it.
import { W, game, save as liveSave, type Save } from './state';
import { DIFF_IDS, type DiffId, type GameData } from './data';
import { runDiff } from './difficulty';
import { dropTiers, dungeon } from './rooms';
import { ownPiece } from './sets';
import { epicTally } from './stats';
import { fill, TXT } from './text';

/** The save's counts, one per difficulty, and 百星井's own (`well`: its 星影 bosses, logic/wellEnd.ts; BACKLOG 149). */
export type PitySave = Record<DiffId | 'well', number>;
export const noPity = (): PitySave => ({ normal: 0, adventure: 0, king: 0, well: 0 });
const PITY_KEYS = [...DIFF_IDS, 'well'] as const;

/**
 * “掉得出史诗的一趟”: the dungeon's own item levels `tiers` (not the 高一档 one) have a 史诗 this hero can get — by level and
 * branch (a branch's own only for that branch, a class's weapon only for that class), whether or not the hero could wear it yet.
 */
export function epicRun(E: GameData['equipment'], tiers: readonly number[], branch: string | null, where?: string, cls?: string): boolean {
  return E.some((q) => q.tier === 4 && tiers.includes(q.lv) && (q.only === undefined || q.only === where) && ownPiece(q, branch, cls));
}
/** This run's dungeon can drop a 史诗 for this hero (never in the 修炼场; 百星井 keeps its own count, BACKLOG 149). */
export const epicHere = (s: Save = liveSave): boolean => !game.dojo && !game.well && epicRun(W.D.equipment, dropTiers(), s.branch, dungeon().name, s.cls);

/** The boss falling now gives a 史诗 first: the count has reached `pity` on this run's difficulty and none dropped yet. */
export const pityDue = (s: Save = liveSave): boolean => epicHere(s) && s.pity[game.diff] >= runDiff().pity && epicTally().drops === 0;

/** A run that got through (its result, or 观星台's staff): a 史诗 in it clears the count, none adds one; other dungeons leave it. */
export function endPity(s: Save = liveSave): void {
  if (!epicHere(s)) return;
  const d = game.diff;
  s.pity[d] = epicTally().drops > 0 ? 0 : s.pity[d] + 1;
}

/** Repairs a loaded save's `pity`: M4 saves (and anything broken) count 0, M5 saves have no `well` (0); each entry a whole number ≥ 0. */
export function fixPity(s: Save = liveSave): void {
  const v = (s as { pity?: unknown }).pity, raw = v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  const out = noPity();
  for (const d of PITY_KEYS) { const n = raw[d]; if (typeof n === 'number' && Number.isInteger(n) && n >= 0) out[d] = n; }
  s.pity = out;
}

/** Runs still to go before the 保底 on difficulty `d` (0: the next run that can drop a 史诗 gives one). */
export const pityLeft = (d: DiffId, s: Save = liveSave): number => Math.max(0, W.D.difficulty[d].pity - s.pity[d]);
/** The line under the 难度 tabs (docs/STORY.md 难度（选地下城））. */
export const pityLine = (d: DiffId, s: Save = liveSave): string => { const n = pityLeft(d, s); return n ? fill(TXT.select.pity, { 次数: n }) : TXT.select.pityNext; };

/** `__game.pity({ ... })` (tests): sets the counts given (`well` too), leaves the rest. */
export function setPity(p: Partial<PitySave>, s: Save = liveSave): PitySave {
  for (const d of PITY_KEYS) { const n = p[d]; if (typeof n === 'number' && Number.isInteger(n) && n >= 0) s.pity[d] = n; }
  return { ...s.pity };
}

/**
 * The result's line under the loot (SPEC M5.5 1b, docs/ART.md 结算): a run that could drop a 史诗 and dropped none shows
 * how many runs are left on its difficulty (counted after endPity); '' for a run with a 史诗, or one that cannot drop one.
 */
export const resultPityLine = (s: Save = liveSave): string => (epicHere(s) && epicTally().drops === 0 ? pityLine(game.diff, s) : '');
