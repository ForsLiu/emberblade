// 修炼场 damage stats (BACKLOG 42, SPEC M3 修炼场·伤害统计). Fed by stats.recordDmg / recordBreak, the same calls that
// keep the dungeon's stats().moves, so both count the HP actually taken off (a post with unlimited HP: the damage number).
// The clock is the 修炼场's own game time (updateDojo advances it): slow-mo, hit-stop and frame stepping slow it like
// everything else, so a fixed seed replays the same numbers.
//
// 计时打桩: arming a timer (10 / 30 / 60 s) clears the numbers; the next hit starts the clock, and when it runs out
// nothing more is counted until the numbers are cleared. The sequence bot (logic/dojoRun.ts) starts it at once instead.
import { game } from './state';
import { defFactor, type DmgTerms } from './damage';
import type { Way } from './data';

/** The four ways the panel shows (SPEC M3.5 14.): 代价 and 转嫁 go in one. */
export type DojoWay = 'direct' | 'dot' | 'pct' | 'other';
/** The direct-damage terms averaged per hit (SPEC M3.5 14.): multiplier, attack, main-stat bonus, crit (1 without), 1 + deal more, defense factor. */
export const TERM_KEYS = ['mult', 'atk', 'main', 'crit', 'up', 'def'] as const;
export type TermKey = (typeof TERM_KEYS)[number];
/** One direct hit's terms as the panel averages them (`up` is 1 + deal more, `def` the defense factor). */
export const termRow = (x: DmgTerms): Record<TermKey, number> => ({ mult: x.mult, atk: x.atk, main: x.main, crit: x.crit, up: 1 + x.up, def: defFactor(x.def, x.lv) });
const zeroWays = (): Record<DojoWay, number> => ({ direct: 0, dot: 0, pct: 0, other: 0 });
const zeroTerms = (): Record<TermKey, number> => ({ mult: 0, atk: 0, main: 0, crit: 0, up: 0, def: 0 });

type TimerState = 'off' | 'armed' | 'running' | 'done';
interface Tally {
  /** 修炼场 clock (s). */
  t: number;
  first: number; last: number; total: number; maxHit: number; combo: number; maxCombo: number; interrupts: number; skipped: number;
  moves: Record<string, { hits: number; dmg: number }>;
  /** Per way (BACKLOG 72); `other` holds 转嫁 and the HP the hero paid (代价). */
  ways: Record<DojoWay, number>;
  /** Direct hits counted, the sums of their terms, the crits among them. */
  direct: number; terms: Record<TermKey, number>; crits: number;
  timer: { len: number; start: number; state: TimerState };
}
const blank = (): Tally => ({ t: 0, first: -1, last: -1, total: 0, maxHit: 0, combo: 0, maxCombo: 0, interrupts: 0, skipped: 0, moves: {}, ways: zeroWays(), direct: 0, terms: zeroTerms(), crits: 0, timer: { len: 0, start: 0, state: 'off' } });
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

/** The 修炼场 way of a damage way: 代价 and 转嫁 together. */
const wayOf = (w: Way): DojoWay => (w === 'cost' || w === 'transfer' ? 'other' : w);
/**
 * The hero's move `key` took `hp` off something in the 修炼场 by `way` (stats.recordDmg calls it); a direct hit brings its
 * formula `terms` (BACKLOG 72). Only a direct hit counts as a hit (命中次数, combo); every way adds to the damage.
 */
export function dojoHit(key: string, hp: number, way: Exclude<Way, 'cost'> = 'direct', terms?: DmgTerms): void {
  if (!game.dojo || !counting()) return;
  const m = (tally.moves[key] ??= { hits: 0, dmg: 0 });
  m.dmg += hp; tally.total += hp; tally.ways[wayOf(way)] += hp;
  if (tally.first < 0) tally.first = tally.t;
  tally.last = tally.t;
  if (way !== 'direct') return;
  m.hits++; tally.maxHit = Math.max(tally.maxHit, hp);
  if (terms) {
    tally.direct++; if (terms.crit > 1) tally.crits++;
    const r = termRow(terms); for (const k of TERM_KEYS) tally.terms[k] += r[k];
  }
  // the combo counter is 0 when the chain broke (game.combo goes up right after this call)
  tally.combo = game.combo === 0 ? 1 : tally.combo + 1; tally.maxCombo = Math.max(tally.maxCombo, tally.combo);
}
/** So much of `from`'s damage is counted under `to` (还礼, BACKLOG 316): no other blow. */
export function dojoMoved(from: string, to: string, hp: number): void { const m = tally.moves[from]; if (!game.dojo || tally.timer.state === 'done' || !m) return; m.dmg -= hp; (tally.moves[to] ??= { hits: 0, dmg: 0 }).dmg += hp; }
/** A move used in the 修炼场 that deals no damage of its own (格挡, BACKLOG 121) still gets its row (0 hits, 0 damage); the timer is not started. */
export function dojoRow(key: string): void { if (game.dojo && tally.timer.state !== 'done') tally.moves[key] ??= { hits: 0, dmg: 0 }; }
/** The hero paid `hp` of their own HP for a skill in the 修炼场 (代价; stats.recordCost calls it): not damage, only the way. */
export function dojoCost(hp: number): void { if (game.dojo && counting()) tally.ways.other += hp; }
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
  /** Per way (BACKLOG 72): the total and its share of the four together (0–1); `other` is 代价和转嫁. */
  ways: Record<DojoWay, { dmg: number; share: number }>;
  /** Direct hits: how many, each term's average (`up` 1 + deal more, `def` the defense factor; all 0 with none), crits. */
  direct: { hits: number; avg: Record<TermKey, number>; crits: number };
}

export function dojoStats(): DojoStats {
  const T = tally.timer, run = T.state === 'running', time = T.state === 'done' ? T.len : run ? Math.min(T.len, tally.t - T.start) : tally.first < 0 ? 0 : tally.last - tally.first;
  const moves: Record<string, DojoMove> = {};
  for (const [k, m] of Object.entries(tally.moves)) moves[k] = { hits: m.hits, dmg: m.dmg, share: tally.total ? m.dmg / tally.total : 0 };
  const wsum = Object.values(tally.ways).reduce((a, v) => a + v, 0), n = tally.direct;
  const ways = Object.fromEntries(Object.entries(tally.ways).map(([k, v]) => [k, { dmg: v, share: wsum ? v / wsum : 0 }])) as DojoStats['ways'];
  const avg = Object.fromEntries(TERM_KEYS.map((k) => [k, n ? tally.terms[k] / n : 0])) as Record<TermKey, number>;
  return {
    time, total: tally.total, dps: time > 0 ? tally.total / time : 0, maxCombo: tally.maxCombo, maxHit: tally.maxHit, interrupts: tally.interrupts, skipped: tally.skipped,
    timer: { len: T.len, state: T.state, left: T.state === 'off' ? 0 : T.state === 'armed' ? T.len : Math.max(0, T.len - time) }, moves,
    ways, direct: { hits: n, avg, crits: tally.crits },
  };
}
