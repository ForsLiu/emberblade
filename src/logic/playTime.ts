// 游玩时长 (BACKLOG 190, SPEC M7 6.): `save.time`, the real seconds this character was played, and `save.timeEnd`, what it was at
// the first ending. Counted here in memory and put into the save only where a run starts or ends, on the way to the title
// and as the page goes away: going in and out of the 修炼场 changes not a byte of the save. A character from before has
// null: it was not counted from its start, so nothing is ever said of it.
import { game, save } from './state';
import { fill, TXT } from './text';

/** A longer frame than this (s) is a stall or the page coming back, not play. */
const FRAME_MAX = 0.5;
/** Seconds counted and not in the save yet. */
const clock = { t: 0 };

/** Is a character being played: past its beginning, not on the title or its panels, not in the 修炼场. */
const inGame = (): boolean => save.time !== null && save.started && !game.dojo && !(game.mode === 'title' && game.backdrop === 'demo');
/** One drawn frame, `dt` real seconds after the last; `own`: the page is in view and the player plays, not the auto-fighter. */
export function countTime(dt: number, own: boolean): void { if (own && dt > 0 && dt <= FRAME_MAX && inGame()) clock.t += dt; }

/** Puts the whole seconds counted so far into the save (not into the 修炼场's copy); true when that changed it. */
export function foldTime(): boolean {
  if (game.dojo) return false;
  const n = Math.floor(clock.t); if (save.time === null || n < 1) return false;
  clock.t -= n; save.time += n; return true;
}
/** The whole seconds played as of now, those not in the save yet too (null: not counted). */
export const timeNow = (): number | null => (save.time === null ? null : save.time + Math.floor(clock.t));
/** Another character: what is left of a second was the last one's. */
export function dropTime(): void { clock.t = 0; }
/** The first ending of all: the time it took stays. */
export function markTimeEnd(): void { foldTime(); if (save.time !== null && save.timeEnd === null) save.timeEnd = save.time; }

/** Repairs a loaded save's two: a whole number of seconds, or null. */
export function fixTime(): void {
  const ok = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);
  save.time = ok(save.time); save.timeEnd = save.time === null ? null : ok(save.timeEnd);
}

/** 3 小时 12 分; 48 分 under an hour; 1 分 under a minute. */
export function timeText(s: number): string {
  const m = Math.max(1, Math.floor(s / 60)), h = Math.floor(m / 60);
  return h ? fill(TXT.time.long, { 小时: h, 分: m % 60 }) : fill(TXT.time.short, { 分: m });
}
/** 皮普的本子, under its first line: the time so far, after the first ending the time that took; '' for a character not counted. */
export function bookTime(): string {
  if (save.timeEnd !== null) return fill(TXT.time.bookEnd, { 时长: timeText(save.timeEnd) });
  const t = timeNow(); return t === null ? '' : fill(TXT.time.book, { 时长: timeText(t) });
}
