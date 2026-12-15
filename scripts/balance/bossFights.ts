// Boss-room fights with the walking bot (BACKLOG 23), shared by `npm run balance -- bosses` and the quick unit test.
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type GameData } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats, type BossMoveStats } from '../../src/logic/stats';
import { wearBest } from './playthrough';

export interface FightResult { seed: number; won: boolean; fell: boolean; time: number; interrupts: number; backs: number; jumps: number; dmgTaken: number; moves: Record<string, BossMoveStats> }

/** Index of the dungeon whose boss is `bid`. */
export const dungeonOf = (bid: string, D: GameData = DEFAULT_DATA): number => D.dungeons.findIndex((d) => d.boss === bid);

/** Options: the bot's guard, the longest fight (game s), and other game data (a test's fixture boss) instead of the default. */
interface FightOpts { guard?: boolean; maxTime?: number; data?: GameData }

/**
 * One fight in `bid`'s boss room with seed `seed`, at most `maxTime` s of game time: a fresh save at the dungeon's entry
 * level wearing the best +0 piece per slot it can (BACKLOG 64: the boss has its own level's numbers, so not the starting sword).
 */
export function bossFight(bid: string, seed: number, opts: FightOpts = {}): FightResult {
  const D = opts.data ?? DEFAULT_DATA;
  W.D = clone(D); Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
  const guard = bot.guard; bot.guard = opts.guard ?? false;
  save.lv = W.D.dungeons[dungeonOf(bid, D)]?.lv ?? 1;
  save.bag = W.D.equipment.map((_, id) => ({ id, lv: 0, fails: 0 })); wearBest();
  fixSeed(seed); resetRun(); game.dungeon = dungeonOf(bid, D); skipToRoom(W.D.dungeons[game.dungeon].rooms.length - 1); setBot(true, 'walk');
  const max = Math.round((opts.maxTime ?? 240) / STEP);
  let i = 0;
  // 奥古斯丁 (BACKLOG 119) never clears the room by himself: beaten, he holds out his staff (end 'give')
  const gave = (): boolean => game.boss?.end === 'give';
  for (; i < max && game.mode === 'play' && !game.cleared && !gave() && !W.hero!.dead; i++) tick(STEP);
  const s = runStats(), moves: Record<string, BossMoveStats> = {};
  for (const [k, v] of Object.entries(s.bossMoves)) if (k.startsWith(bid + '.')) moves[k.slice(bid.length + 1)] = v;
  const r = { seed, won: game.cleared || gave(), fell: !!W.hero!.dead, time: i * STEP, interrupts: s.bossInterrupts, backs: s.moves.back?.uses ?? 0, jumps: s.jumps, dmgTaken: s.dmgTaken, moves };
  setBot(false, 'fast'); bot.guard = guard; fixSeed(null);
  return r;
}

export function bossFights(bid: string, n: number, opts: FightOpts & { seed0?: number } = {}): FightResult[] {
  const out: FightResult[] = [];
  for (let i = 0; i < n; i++) out.push(bossFight(bid, (opts.seed0 ?? 1) + i * 7919, opts));
  return out;
}

/** Each move's share of all wind-ups across the fights, with its `freq`, hits and interrupts. */
export function moveShares(bid: string, fights: FightResult[], D: GameData = DEFAULT_DATA): { move: string; share: number; freq: number; starts: number; hits: number; interrupts: number }[] {
  const atk = D.bosses[bid].attacks, tot = (k: string, f: keyof BossMoveStats) => fights.reduce((a, x) => a + (x.moves[k]?.[f] ?? 0), 0);
  const all = Object.keys(atk).reduce((a, k) => a + tot(k, 'starts'), 0);
  return Object.keys(atk).map((k) => ({ move: k, share: all ? tot(k, 'starts') / all : 0, freq: atk[k].freq, starts: tot(k, 'starts'), hits: tot(k, 'hits'), interrupts: tot(k, 'interrupts') }));
}
