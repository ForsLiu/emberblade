// Per-run statistics for playtesting (window.__game.stats()). Counters are reset by resetRun().
import { TIER_NAME } from './consts';
import { game } from './state';

interface Tally { seed: number; deaths: number; bossInterrupts: number; uses: Record<string, number>; dmg: Record<string, number>; drops: Record<string, number> }
const tally: Tally = { seed: 0, deaths: 0, bossInterrupts: 0, uses: {}, dmg: {}, drops: {} };

export function resetStats(seed: number): void { Object.assign(tally, { seed, deaths: 0, bossInterrupts: 0, uses: {}, dmg: {}, drops: {} }); }
/** The hero started move `key` (atk1, A, back, …). */
export function recordUse(key: string): void { tally.uses[key] = (tally.uses[key] || 0) + 1; }
/** The hero's move `key` took `hp` off a monster. */
export function recordDmg(key: string, hp: number): void { tally.dmg[key] = (tally.dmg[key] || 0) + hp; }
export function recordDeath(): void { tally.deaths++; }
/** The boss was interrupted (for now: its stagger meter broke; BACKLOG 16 redefines this). */
export function recordInterrupt(): void { tally.bossInterrupts++; }
/** An equipment item of `tier` dropped. */
export function recordDrop(tier: number): void { const k = TIER_NAME[tier] ?? String(tier); tally.drops[k] = (tally.drops[k] || 0) + 1; }

export interface MoveStats { uses: number; dmg: number; share: number }
export interface RunStats {
  seed: number;
  /** Seconds of play in the room (stops when the room is cleared). */
  time: number;
  dmgTaken: number; deaths: number; maxCombo: number; bossInterrupts: number;
  /** Hero falls (陨落): the same count as deaths, under the setting's name. */
  falls: number;
  /** People lit back up (点亮); always 0 until M2 adds it. */
  lit: number;
  /** Hero damage dealt (HP actually removed from monsters). */
  dmgDealt: number;
  /** Per move key: times used, damage dealt and its share of all damage (0–1). */
  moves: Record<string, MoveStats>;
  /** Equipment drops counted by tier name. */
  drops: Record<string, number>;
  gold: number;
}

export function runStats(): RunStats {
  const total = Object.values(tally.dmg).reduce((a, b) => a + b, 0), moves: Record<string, MoveStats> = {};
  for (const k of new Set([...Object.keys(tally.uses), ...Object.keys(tally.dmg)])) {
    const dmg = tally.dmg[k] || 0;
    moves[k] = { uses: tally.uses[k] || 0, dmg, share: total ? dmg / total : 0 };
  }
  const s = game.stats;
  return { seed: tally.seed, time: s.t, dmgTaken: s.dmgTaken, deaths: tally.deaths, falls: tally.deaths, lit: 0, maxCombo: s.maxCombo, bossInterrupts: tally.bossInterrupts, dmgDealt: total, moves, drops: { ...tally.drops }, gold: s.gold };
}
