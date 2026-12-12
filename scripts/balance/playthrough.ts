// BACKLOG 15 / 38 / 53: one headless first playthrough with the real game loop, shared by `npm run balance -- playthrough`.
// A "player" = the walking bot (BACKLOG 23) with the HP guard OFF (real falls), who after each run wears the best piece
// per slot and forges the worn weapon whenever the smithy is open (Bruno lit) and gold allows. A fall means 再来.
// With a branch (BACKLOG 53): after 灰烬林 the player picks that master (as the 训练场 does), clears the last two
// dungeons, then plays 发条矿场 and 黄铜大厅 once more (the replays measure how differently the branches play).
// BACKLOG 61: from Lv 1; when the next dungeon's entry level is not reached yet, the player replays the highest one they
// can enter until it is (`grind`, counted per dungeon in `lvReplays`).
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type BranchId } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { forgeOnce, wear } from '../../src/logic/gear';
import { lvFits } from '../../src/logic/heroStats';
import { forgeOpen } from '../../src/logic/props';
import { setBranch } from '../../src/logic/branch';
import { trainData } from '../../src/logic/train';
import { unlocked } from '../../src/logic/rooms';
import { runStats, type BranchStats, type RunStats } from '../../src/logic/stats';
import { need } from '../../src/logic/level';

const MAX_TICKS = 60 * 900;
/** The dungeon after which the player picks a master (灰烬林: `train.after` is its boss). */
export const PICK_AFTER = DEFAULT_DATA.dungeons.findIndex((d) => d.boss === trainData().after);
/** The dungeons played again after the clear: the two after the pick (发条矿场, 黄铜大厅). */
export const REPLAY = DEFAULT_DATA.dungeons.map((_, i) => i).filter((i) => i > PICK_AFTER);

/** Every slot: the highest item level the hero can wear, then the highest grade, then the most enhanced (SPEC M3.5 15.). */
export function wearBest(): void {
  for (const slot of SLOTS) {
    let best = -1, score = -1;
    save.bag.forEach((b, i) => {
      const q = W.D.equipment[b.id]; if (q.slot !== slot || !lvFits(q)) return;
      const s = q.lv * 100 + q.tier * 20 + b.lv;
      if (s > score) { score = s; best = i; }
    });
    if (best >= 0 && save.worn[slot] !== best) wear(best);
  }
}
function bestGear(): void {
  wearBest();
  // 能强化就强化: forge while the smithy is open and gold allows; failures never lose a level
  while (forgeOpen() && forgeOnce() !== null) { /* keep forging */ }
}

export interface Row {
  seed: number; d: number; dungeon: string; attempts: number; falls: number; fallRooms: number[]; time: number; clearTime: number;
  bossTime: number; dmgTaken: number; interrupts: number; maxHp: number; gold: number; gear: string; ok: boolean;
  /** BACKLOG 61: the level (+ the share of the bar) after this run; for a first clear, the replays needed for its entry level before it. */
  lv: number; lvReplays: number;
  /** Summed over every attempt (BACKLOG 53): damage by move key and the branch counters. */
  moves: Record<string, { name: string; dmg: number; uses: number }>; dmgDealt: number; branch: BranchStats;
}

interface Attempt { ok: boolean; ticks: number; boss: number; room: number; s: RunStats }

function attempt(d: number, seed: number): Attempt {
  // every run gets its own seed: with one fixed seed a retry would replay the fall exactly
  fixSeed(seed); resetRun(); game.dungeon = d; nextWave(); setBot(true, process.env.BOT === 'fast' ? 'fast' : 'walk');
  let i = 0, boss = 0;
  for (; i < MAX_TICKS && game.mode === 'play'; i++) { tick(STEP); if (game.room === W.D.dungeons[d].rooms.length - 1) boss++; }
  setBot(false, 'fast');
  return { ok: game.mode === 'result', ticks: i, boss, room: game.room, s: runStats() };
}

function addBranch(a: BranchStats, b: BranchStats): void {
  a.rageT += b.rageT; a.healed += b.healed; a.hpSpent += b.hpSpent; a.circles += b.circles; a.detonated += b.detonated; a.ghostHits += b.ghostHits;
  a.switches += b.switches; a.maxChain = Math.max(a.maxChain, b.maxChain);
  for (const k of Object.keys(a.blades) as (keyof BranchStats['blades'])[]) a.blades[k] += b.blades[k];
}

/** Plays dungeon `d` until cleared (at most `maxAttempts` tries); `tag` keeps replay seeds apart from the first clear's. */
function play(seed: number, d: number, tag: number, maxAttempts = 8): Row {
  const gold0 = save.gold, fallRooms: number[] = [];
  const moves: Row['moves'] = {}, branch: BranchStats = { rageT: 0, healed: 0, hpSpent: 0, circles: 0, detonated: 0, ghostHits: 0, blades: { 大剑: 0, 弯刀: 0, 短剑: 0 }, switches: 0, maxChain: 0 };
  let attempts = 0, ticks = 0, dmg = 0, dealt = 0, last: Attempt | null = null;
  while (!last?.ok && attempts < maxAttempts) {
    attempts++;
    last = attempt(d, seed * 1000 + d * 100 + tag + attempts); ticks += last.ticks; dmg += last.s.dmgTaken; dealt += last.s.dmgDealt;
    for (const [k, m] of Object.entries(last.s.moves)) { const o = (moves[k] ??= { name: m.name, dmg: 0, uses: 0 }); o.dmg += m.dmg; o.uses += m.uses; }
    addBranch(branch, last.s.branch);
    if (!last.ok) { fallRooms.push(last.room); bestGear(); }
  }
  const gear = SLOTS.map((sl) => { const b = save.bag[save.worn[sl]]; return b ? W.D.equipment[b.id].name + (sl === 'weapon' ? '+' + b.lv : '') : ''; }).filter(Boolean).join(' / ');
  const ok = !!last?.ok;
  return { seed, d, dungeon: W.D.dungeons[d].name, attempts, falls: fallRooms.length, fallRooms, time: ticks * STEP, clearTime: ok ? last!.ticks * STEP : NaN,
    bossTime: ok ? last!.boss * STEP : NaN, dmgTaken: dmg, interrupts: ok ? last!.s.bossInterrupts : 0, maxHp: W.hero!.maxHp, gold: save.gold - gold0, gear, ok,
    lv: save.lv + save.exp / need(save.lv), lvReplays: 0, moves, dmgDealt: dealt, branch };
}

/** Most replays for one entry level before giving up (the sim reports it, the checks fail). */
const MAX_GRIND = 6;
/**
 * The first clears (`rows`), the replays for entry levels (`grind`, in order) and, with a branch, the replays of
 * 发条矿场 and 黄铜大厅 (`replays`).
 */
export function playthrough(seed: number, branch: BranchId | null = null): { rows: Row[]; replays: Row[]; grind: Row[] } {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
  bot.guard = false; setBranch(null);
  const rows: Row[] = [], replays: Row[] = [], grind: Row[] = [];
  for (let d = 0; d < W.D.dungeons.length; d++) {
    // below the entry level: replay the highest dungeon that can be entered until it is reached (BACKLOG 61)
    let n = 0;
    while (save.lv < W.D.dungeons[d].lv && n < MAX_GRIND) {
      const at = W.D.dungeons.map((_, i) => i).filter(unlocked).pop() ?? 0;
      n++; grind.push(play(seed, at, 20 + n)); bestGear();
    }
    const r = play(seed, d, 0); r.lvReplays = n; rows.push(r);
    if (!r.ok) break;
    bestGear();
    if (branch && d === PICK_AFTER) setBranch(branch); // 拜师 in the 训练场
  }
  if (branch && rows.every((r) => r.ok)) for (const d of REPLAY) { replays.push(play(seed, d, 50)); bestGear(); }
  bot.guard = true; fixSeed(null); setBranch(null);
  return { rows, replays, grind };
}
