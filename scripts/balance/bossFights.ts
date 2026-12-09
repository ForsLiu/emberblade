// Boss-room fights with the walking bot (BACKLOG 23), shared by `npm run balance -- bosses` and the quick unit test.
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats, type BossMoveStats } from '../../src/logic/stats';

export interface FightResult { seed: number; won: boolean; fell: boolean; time: number; interrupts: number; backs: number; jumps: number; dmgTaken: number; moves: Record<string, BossMoveStats> }

/** Index of the dungeon whose boss is `bid`. */
export const dungeonOf = (bid: string): number => DEFAULT_DATA.dungeons.findIndex((d) => d.boss === bid);

/** One fight in `bid`'s boss room with seed `seed`, at most `maxTime` s of game time; fresh save (starting sword). */
export function bossFight(bid: string, seed: number, opts: { guard?: boolean; maxTime?: number } = {}): FightResult {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
  const guard = bot.guard; bot.guard = opts.guard ?? false;
  fixSeed(seed); resetRun(); game.dungeon = dungeonOf(bid); skipToRoom(W.D.dungeons[game.dungeon].rooms.length - 1); setBot(true, 'walk');
  const max = Math.round((opts.maxTime ?? 240) / STEP);
  let i = 0;
  for (; i < max && game.mode === 'play' && !game.cleared && !W.hero!.dead; i++) tick(STEP);
  const s = runStats(), moves: Record<string, BossMoveStats> = {};
  for (const [k, v] of Object.entries(s.bossMoves)) if (k.startsWith(bid + '.')) moves[k.slice(bid.length + 1)] = v;
  const r = { seed, won: game.cleared, fell: !!W.hero!.dead, time: i * STEP, interrupts: s.bossInterrupts, backs: s.moves.back?.uses ?? 0, jumps: s.jumps, dmgTaken: s.dmgTaken, moves };
  setBot(false, 'fast'); bot.guard = guard; fixSeed(null);
  return r;
}

export function bossFights(bid: string, n: number, opts: { guard?: boolean; maxTime?: number; seed0?: number } = {}): FightResult[] {
  const out: FightResult[] = [];
  for (let i = 0; i < n; i++) out.push(bossFight(bid, (opts.seed0 ?? 1) + i * 7919, opts));
  return out;
}

/** Each move's share of all wind-ups across the fights, with its `freq`, hits and interrupts. */
export function moveShares(bid: string, fights: FightResult[]): { move: string; share: number; freq: number; starts: number; hits: number; interrupts: number }[] {
  const atk = DEFAULT_DATA.bosses[bid].attacks, tot = (k: string, f: keyof BossMoveStats) => fights.reduce((a, x) => a + (x.moves[k]?.[f] ?? 0), 0);
  const all = Object.keys(atk).reduce((a, k) => a + tot(k, 'starts'), 0);
  return Object.keys(atk).map((k) => ({ move: k, share: all ? tot(k, 'starts') / all : 0, freq: atk[k].freq, starts: tot(k, 'starts'), hits: tot(k, 'hits'), interrupts: tot(k, 'interrupts') }));
}
