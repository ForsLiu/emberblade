// Boss-room fights with the walking bot (BACKLOG 23), shared by `npm run balance -- bosses` and the quick unit test.
import { readyDungeons } from '../../src/logic/chapter';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type GameData } from '../../src/logic/data';
import { directDmg, monTerms } from '../../src/logic/damage';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats, type BossMoveStats } from '../../src/logic/stats';
import { wearBest, type Row } from './playthrough';
import { CLS } from '../cls';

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
  W.D = clone(D); Object.assign(save, newSave(CLS));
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

/**
 * Each boss's hardest move taken standing still (one hit by the damage formula × shells whose circle covers the hero) against the
 * hero's average max HP after clearing that dungeon, per branch (BACKLOG 53; M2 report: 鲍尔 双炮齐射 25 %).
 */
const shellsOn = (n = 1, spread = 0, radius = Infinity): number => Array.from({ length: n }, (_, i) => Math.abs((i - (n - 1) / 2) * spread)).filter((x) => x < radius).length;
export function hurtTable(rs: { branch: BranchId | null; rows: Row[] }[]): void {
  console.log('\n| 首领 | 最疼的一招 | 一次伤害 | ' + rs.map((r) => (r.branch ? DEFAULT_DATA.branches[r.branch].name : '不转职') + ' 最大生命 / 占比').join(' | ') + ' |');
  console.log('|---|---|---|' + rs.map(() => '---|').join(''));
  for (let d = 0; d < readyDungeons(DEFAULT_DATA).length; d++) {
    const bid = DEFAULT_DATA.dungeons[d].boss, B = DEFAULT_DATA.bosses[bid];
    if (!B) continue;
    const [move, dmg] = Object.entries(B.attacks).map(([k, a]) => [k, directDmg(monTerms({ team: 1, atk: B.atk, lv: B.lv, mag: a.mag }, a.hit?.mult ?? 1)) * shellsOn(a.count, a.spread, a.radius)] as const).sort((a, b) => b[1] - a[1])[0];
    const cells = rs.map((r) => { const xs = r.rows.filter((x) => x.d === d), hp = xs.reduce((a, x) => a + x.maxHp, 0) / xs.length; return `${hp.toFixed(0)} / ${`${((dmg / hp) * 100).toFixed(1)}%`}${dmg / hp > 0.3 ? '（超过 30%）' : ''}`; });
    console.log(`| ${B.name} | ${move} | ${dmg.toFixed(0)} | ${cells.join(' | ')} |`);
  }
}
