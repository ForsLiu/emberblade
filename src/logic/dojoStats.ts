// 修炼场 damage stats (BACKLOG 42, SPEC M3 修炼场·伤害统计). Fed by stats.recordDmg / recordBreak, the same calls that
// keep the dungeon's stats().moves, so both count the HP actually taken off (a post with unlimited HP: the damage number).
// The clock is the 修炼场's own game time (updateDojo advances it): slow-mo, hit-stop and frame stepping slow it like
// everything else, so a fixed seed replays the same numbers.
//
// 计时打桩: arming a timer (10 / 30 / 60 s) clears the numbers; the next hit starts the clock, and when it runs out
// nothing more is counted until the numbers are cleared. The sequence bot (logic/dojoRun.ts) starts it at once instead.
import { game } from './state';

type TimerState = 'off' | 'armed' | 'running' | 'done';
interface Tally {
  /** 修炼场 clock (s). */
  t: number;
  first: number; last: number; total: number; maxHit: number; combo: number; maxCombo: number; interrupts: number; skipped: number;
  moves: Record<string, { hits: number; dmg: number }>;
  timer: { len: number; start: number; state: TimerState };
}
const blank = (): Tally => ({ t: 0, first: -1, last: -1, total: 0, maxHit: 0, combo: 0, maxCombo: 0, interrupts: 0, skipped: 0, moves: {}, timer: { len: 0, start: 0, state: 'off' } });
let tally: Tally = blank();

/** 清零: every number back to 0, the timer off; `restart` sets the clock back to 0 too (entering the 修炼场). */
export function clearDojoStats(restart = false): void { const t = tally.t; tally = blank(); if (!restart) tally.t = t; }
/** The timer ran out (the sequence bot stops then). */
export const timerDone = (): boolean => tally.timer.state === 'done';

/** Arms 计时打桩 for `sec` s (clears the numbers): the next hit starts it; `now` starts it at once (the sequence bot). */
export function armTimer(sec: number, now = false): void {
  clearDojoStats();
  tally.timer = { len: sec, start: tally.t, state: now ? 'running' : 'armed' };
}

/** Advances the 修炼场 clock (updateDojo calls it each step); a running timer that ran out stops counting. */
export function dojoClock(dt: number): void {
  tally.t += dt;
  const T = tally.timer; if (T.state === 'running' && tally.t - T.start >= T.len) T.state = 'done';
}

/** Whether a hit now is counted (starting an armed timer). */
function counting(): boolean {
  const T = tally.timer;
  if (T.state === 'done') return false;
  if (T.state === 'armed') { T.state = 'running'; T.start = tally.t; }
  return true;
}

/** The hero's move `key` took `hp` off something in the 修炼场 (stats.recordDmg calls it). */
export function dojoHit(key: string, hp: number): void {
  if (!game.dojo || !counting()) return;
  const m = (tally.moves[key] ??= { hits: 0, dmg: 0 });
  m.hits++; m.dmg += hp; tally.total += hp; tally.maxHit = Math.max(tally.maxHit, hp);
  if (tally.first < 0) tally.first = tally.t;
  tally.last = tally.t;
  // the combo counter is 0 when the chain broke (game.combo goes up right after this call)
  tally.combo = game.combo === 0 ? 1 : tally.combo + 1; tally.maxCombo = Math.max(tally.maxCombo, tally.combo);
}
/** A heavy hit interrupted a wind-up in the 修炼场 (stats.recordBreak calls it). */
export function dojoBreak(): void { if (game.dojo && counting()) tally.interrupts++; }
/** The sequence bot skipped a step (a skill cooling down, short of MP or not learned). */
export function dojoSkip(): void { tally.skipped++; }

export interface DojoMove { hits: number; dmg: number; share: number }
export interface DojoStats {
  /** Seconds the numbers cover: from the first hit to the last one, or the timer's length (so far, while it runs). */
  time: number;
  total: number; dps: number; maxCombo: number; maxHit: number; interrupts: number; skipped: number;
  /** 计时打桩: length (0: none), 'off' / 'armed' / 'running' / 'done', seconds left. */
  timer: { len: number; state: TimerState; left: number };
  /** Per move key (atk1, A, …, as in stats().moves): hits, damage, share of the total (0–1). */
  moves: Record<string, DojoMove>;
}

export function dojoStats(): DojoStats {
  const T = tally.timer, run = T.state === 'running', time = T.state === 'done' ? T.len : run ? Math.min(T.len, tally.t - T.start) : tally.first < 0 ? 0 : tally.last - tally.first;
  const moves: Record<string, DojoMove> = {};
  for (const [k, m] of Object.entries(tally.moves)) moves[k] = { hits: m.hits, dmg: m.dmg, share: tally.total ? m.dmg / tally.total : 0 };
  return {
    time, total: tally.total, dps: time > 0 ? tally.total / time : 0, maxCombo: tally.maxCombo, maxHit: tally.maxHit, interrupts: tally.interrupts, skipped: tally.skipped,
    timer: { len: T.len, state: T.state, left: T.state === 'off' ? 0 : T.state === 'armed' ? T.len : Math.max(0, T.len - time) }, moves,
  };
}
