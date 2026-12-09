// Per-run statistics for playtesting (window.__game.stats()). Counters are reset by resetRun().
import { tierName } from './text';
import { game } from './state';
import type { Mon } from './types';

/** Stats key of the move a boss is doing: `bossId.moveKey` ('' for a non-boss or no move). */
export const moveTag = (e: Mon): string => (e.bid && e.mv ? `${e.bid}.${e.mv}` : '');

/** Per boss move (key `bossId.moveKey`): wind-ups started, hits on the hero, wind-ups interrupted (BACKLOG 23). */
export interface BossMoveStats { starts: number; hits: number; interrupts: number }
interface Tally { lockT: number; maxLock: number; seed: number; deaths: number; bossInterrupts: number; jumps: number; litWho: string[]; uses: Record<string, number>; dmg: Record<string, number>; drops: Record<string, number>; boss: Record<string, BossMoveStats> }
const tally: Tally = { lockT: 0, maxLock: 0, seed: 0, deaths: 0, bossInterrupts: 0, jumps: 0, litWho: [], uses: {}, dmg: {}, drops: {}, boss: {} };

export function resetStats(seed: number): void { Object.assign(tally, { lockT: 0, maxLock: 0, seed, deaths: 0, bossInterrupts: 0, jumps: 0, litWho: [], uses: {}, dmg: {}, drops: {}, boss: {} }); }
const bossMove = (k: string): BossMoveStats => (tally.boss[k] ??= { starts: 0, hits: 0, interrupts: 0 });
/** Boss move `k` (`bossId.moveKey`) started its wind-up / hit the hero / was interrupted. */
export function recordBossStart(k: string): void { bossMove(k).starts++; }
export function recordBossHit(k: string): void { bossMove(k).hits++; }
export function recordBossInterrupt(k: string): void { bossMove(k).interrupts++; }
/** Each step: whether a scene keeps the hero from acting (BACKLOG 24); the longest unbroken stretch is `maxLock`. */
export function trackLock(locked: boolean, dt: number): void {
  if (!locked) { tally.lockT = 0; return; }
  tally.lockT += dt; tally.maxLock = Math.max(tally.maxLock, tally.lockT);
}
/** Person `who` was lit or freed (BACKLOG 26). */
export function recordLit(who: string): void { tally.litWho.push(who); }
/** The hero jumped. */
export function recordJump(): void { tally.jumps++; }
/** The hero started move `key` (atk1, A, back, …). */
export function recordUse(key: string): void { tally.uses[key] = (tally.uses[key] || 0) + 1; }
/** The hero's move `key` took `hp` off a monster. */
export function recordDmg(key: string, hp: number): void { tally.dmg[key] = (tally.dmg[key] || 0) + hp; }
export function recordDeath(): void { tally.deaths++; }
/** A heavy hit interrupted a boss wind-up (BACKLOG 16). */
export function recordInterrupt(): void { tally.bossInterrupts++; }
/** An equipment item of `tier` dropped. */
export function recordDrop(tier: number): void { const k = tierName(tier) || String(tier); tally.drops[k] = (tally.drops[k] || 0) + 1; }

export interface MoveStats { uses: number; dmg: number; share: number }
export interface RunStats {
  seed: number;
  /** Seconds of play in the room (stops when the room is cleared). */
  time: number;
  dmgTaken: number; deaths: number; maxCombo: number; bossInterrupts: number;
  /** Hero falls (陨落): the same count as deaths, under the setting's name. */
  falls: number;
  /** People lit back up (点亮) or freed in this run, and who (people.json ids, in order). */
  lit: number; litWho: string[];
  /** Hero damage dealt (HP actually removed from monsters). */
  dmgDealt: number;
  /** Per move key: times used, damage dealt and its share of all damage (0–1). */
  moves: Record<string, MoveStats>;
  /** Equipment drops counted by tier name. */
  drops: Record<string, number>;
  gold: number;
  /** Jumps taken by the hero. */
  jumps: number;
  /** Per boss move `bossId.moveKey`: wind-ups started, hits on the hero, interrupts. */
  bossMoves: Record<string, BossMoveStats>;
  /** Longest time (s) the hero could not act because of a scene (the star core); hit-stun, knock-downs and getting up do not count. */
  maxLock: number;
}

export function runStats(): RunStats {
  const total = Object.values(tally.dmg).reduce((a, b) => a + b, 0), moves: Record<string, MoveStats> = {};
  for (const k of new Set([...Object.keys(tally.uses), ...Object.keys(tally.dmg)])) {
    const dmg = tally.dmg[k] || 0;
    moves[k] = { uses: tally.uses[k] || 0, dmg, share: total ? dmg / total : 0 };
  }
  const s = game.stats;
  return { seed: tally.seed, time: s.t, dmgTaken: s.dmgTaken, deaths: tally.deaths, falls: tally.deaths, lit: tally.litWho.length, litWho: [...tally.litWho], maxCombo: s.maxCombo, bossInterrupts: tally.bossInterrupts, dmgDealt: total, moves, drops: { ...tally.drops }, gold: s.gold, jumps: tally.jumps, maxLock: tally.maxLock,
    bossMoves: Object.fromEntries(Object.entries(tally.boss).map(([k, v]) => [k, { ...v }])) };
}
