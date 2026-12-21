// 百星井's records of a run (BACKLOG 149, SPEC M5.5 4., docs/STORY.md 结算（百星井）, 陨落和被夜雾吞没): how a run ends
// (home through the lamp, a fall, leaving from the pause menu), 皮普's lines for it, the well's own 史诗保底 (`pity.well`:
// 星影 bosses in a row that could drop a 史诗 and dropped none; at `well.pity` the next such boss's first piece is a 史诗),
// and `stats().well`, one row per floor. 捞星's bag (BACKLOG 155, logic/dig.ts) is settled here as the run ends: home
// brings it out, any other end loses it.
import { game, W, save as liveSave, type Save } from './state';
import { wellEpicCan } from './wellGen';
import { epicTally } from './stats';
import { recapLines, type RecapPlace, type RecapStats } from './recap';
import { fill, TXT, tierName } from './text';
import { fmtTime } from './util';
import type { WellRun } from './well';
import { bagHome, bagLost, digging } from './dig';

/** How a floor (and the run, on its last one) ended: down the 井口, home through the lamp, a fall, 回落星镇 from the pause menu, or (捞星) engulfed by the 夜雾. */
export type WellEndHow = 'down' | 'home' | 'fall' | 'quit' | 'fog';
/** One floor of `stats().well`: game seconds fought, kills, HP enemies took, equipment dropped by grade name, 史诗, materials (155), how it ended (null: still on it). */
export interface WellFloorStats { d: number; time: number; kills: number; hurt: number; drops: Record<string, number>; epics: number; mats: number; end: WellEndHow | null }

/** The rows of the run now, or of the last run once it is over (kept until the next run starts); `at`: the clock and HP taken when the open row began. */
let rows: WellFloorStats[] = [];
let at = { t: 0, hurt: 0 };
const open = (): WellFloorStats | undefined => { const r = rows[rows.length - 1]; return r && r.end === null ? r : undefined; };
/** Closes the open row with its time and HP taken so far. */
function close(how: WellEndHow): void {
  const r = open(); if (!r) return;
  r.time = Math.round((game.stats.t - at.t) * 100) / 100; r.hurt = game.stats.dmgTaken - at.hurt; r.end = how;
}

/** A new run: the last run's rows go. */
export function newLog(): void { rows = []; }
/** Run `r` entered its floor `r.d` (logic/well.ts toFloor): the last floor's row ends 'down'. */
export function floorLog(r: WellRun): void {
  close('down');
  rows.push({ d: r.d, time: 0, kills: 0, hurt: 0, drops: {}, epics: 0, mats: 0, end: null });
  at = { t: game.stats.t, hurt: game.stats.dmgTaken };
}
/** The run ended (`how`: home, a fall, or 回落星镇 from the pause menu); a run already ended keeps its first way out. */
export function wellEnded(r: WellRun, how: Exclude<WellEndHow, 'down'>, s: Save = liveSave): void {
  if (r.end) return;
  r.end = how; close(how);
  if (digging(r)) { if (how === 'home') bagHome(r, s); else bagLost(r, s); } // 捞星's bag (BACKLOG 155)
}
/** Floors cleared on the run: left by the 井口 or the lamp (the result's rating goes by these, BACKLOG 159). */
export const wellFloorsDone = (): number => rows.filter((r) => r.end === 'down' || r.end === 'home').length;
/** The result shows a rating: any dungeon, and a well run that came home by the lamp; one that ended in a fall or the 夜雾 has none (BACKLOG 159). */
export const rated = (r: WellRun | null): boolean => !r || r.end === 'home';
/** A monster fell on this floor (EXP-giving kills: not posts or props). */
export function wellKill(): void { const r = open(); if (r) r.kills++; }
/** Equipment of `tier` dropped on this floor. */
export function wellDrop(r: WellRun, tier: number): void {
  const row = open(); if (row) { const k = tierName(tier) || String(tier); row.drops[k] = (row.drops[k] ?? 0) + 1; }
  if (tier === EPIC) { r.epicSince++; if (row) row.epics++; }
}
const EPIC = 4;
/** Materials (`n` in all) dropped on this floor (捞星, BACKLOG 155). */
export function wellMats(n: number): void { const row = open(); if (row) row.mats += n; }
/** `stats().well`: one row per floor of the run now or the last one (the open row with its numbers so far). */
export function wellStats(): WellFloorStats[] {
  return rows.map((r) => (r.end === null ? { ...r, drops: { ...r.drops }, time: Math.round((game.stats.t - at.t) * 100) / 100, hurt: game.stats.dmgTaken - at.hurt } : { ...r, drops: { ...r.drops } }));
}

// ---- the well's 史诗保底 (SPEC M5.5 4., docs/GROWTH.md M5.5) ----

/** The boss on this floor counts for the well's 保底: a 史诗 this hero can get is among the floor's picks. */
export const epicBoss = (r: WellRun, s: Save = liveSave): boolean => wellEpicCan(r.floor.level, W.D.equipment, s.branch);
/**
 * The boss falling now gives a 史诗 first: it counts, the count has reached `well.pity`, and no 史诗 has dropped in the
 * well since the last counted boss (one that already did needs no forcing).
 */
export const wellPityDue = (r: WellRun, s: Save = liveSave): boolean => epicBoss(r, s) && s.pity.well >= W.D.well.pity && r.epicSince === 0;
/** A counted boss's drops are down: any 史诗 since the last counted boss (the 保底's or not) clears the count, none adds one. */
export function bossCounted(r: WellRun, s: Save = liveSave): void {
  if (!epicBoss(r, s)) return;
  r.epicBosses++;
  s.pity.well = r.epicSince > 0 ? 0 : s.pity.well + 1;
  r.epicSince = 0;
}

// ---- the result (皮普记) ----

/** 巡井's line: all five floors (home from the last floor's lamp), else the floor it ended on. */
function rogueLine(r: WellRun): string {
  return r.end === 'home' && r.d >= W.D.well.rogue.floors ? TXT.well.rogueAll : fill(TXT.well.rogueTo, { 层数: r.d });
}
/** 探底's line: deeper than ever before (a record on top of an earlier one), else the floor reached. */
function abyssLine(r: WellRun, s: Save): string {
  return r.best0 > 0 && s.well.best > r.best0 ? fill(TXT.well.abyssBest, { 层数: s.well.best - r.best0 }) : fill(TXT.well.abyssTo, { 层数: r.d });
}
/** 捞星's line (BACKLOG 155): what came out from which floor, or the floor the bag was lost on. */
export function digLine(r: WellRun): string {
  return r.bagGone === 'lost' ? fill(TXT.well.digLost, { 层数: r.d }) : fill(TXT.well.digOut, { 层数: r.d, 件数: r.bagOut });
}
/**
 * 皮普's lines for run `r` (docs/STORY.md 结算（百星井）): the well's first sentence, the way down's own line, then the
 * usual ones (level, interrupts, falls, gear, combo, ale; 点亮 and 首通 never happen here), five at most.
 */
export function wellRecap(st: RecapStats, place: RecapPlace, r: WellRun, s: Save = liveSave): string[] {
  const first = fill(TXT.well.enter, { 名字: place.name, 模式: TXT.well.modes[r.mode], 用时: fmtTime(st.time) });
  const boon = r.boons.length ? [fill(TXT.well.boons, { 个数: r.boons.length })] : []; // 吸了{个数}团残光。 (BACKLOG 152)
  const own = r.mode === 'rogue' ? [rogueLine(r), ...boon] : r.mode === 'abyss' ? [abyssLine(r, s)] : [digLine(r)];
  const lost = r.bagGone === 'lost'; // 捞星: nothing came home, so no 带回一件…… either (BACKLOG 155), nor 一次也没陨落。 (158)
  return [first, ...own, ...recapLines(lost ? { ...st, tripLoot: [] } : st, place).slice(1).filter((l) => !lost || l !== TXT.resultLines.noFall)].slice(0, 5);
}
/**
 * The result's 史诗保底 line for a well run: only when it met a counted boss and dropped no 史诗 (the well's own count), or
 * (捞星, BACKLOG 155) when a bag with a 史诗 was lost and the count went back.
 */
export function wellResultPity(r: WellRun, line: () => string): string {
  const lostEpic = r.bagGone === 'lost' && r.bag.some((id) => W.D.equipment[id]?.tier === EPIC);
  return lostEpic || (r.epicBosses > 0 && epicTally().drops === 0) ? line() : '';
}
