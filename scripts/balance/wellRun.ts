// BACKLOG 157 (SPEC M5.5 9.): one headless run down 百星井 with the real game loop and the walking bot (HP guard off:
// real falls), shared by `npm run balance -- well` and `playthrough --rogue`. The run is whatever the save is now; it
// ends home through the lamp, in a fall, or (捞星) engulfed by the 夜雾. Returns the per-floor rows (`stats().well`), how it
// ended, the 残光 offered and taken (and what each did), and the save's level, EXP and gold before and after.
import { STEP } from '../../src/logic/consts';
import { game, W, save } from '../../src/logic/state';
import { rating, startWell, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { need } from '../../src/logic/level';
import { boons as boonState, shards } from '../../src/logic/boons';
import { wellStats, type WellEndHow, type WellFloorStats } from '../../src/logic/wellEnd';
import { wellBotPlan, type DigLeave } from '../../src/logic/wellBot';
import { runStats } from '../../src/logic/stats';
import { CLS } from '../cls';
import type { WellMode } from '../../src/logic/wellGen';

/** Game time a run may take at most (90 min: 探底 to its 40th floor; a 魔法师 120: 奇术师 is slow and hardly ever falls, BACKLOG 276). */
const MAX_TICKS = 60 * 60 * (CLS === 'mage' ? 120 : 90);

export interface WellOut {
  mode: WellMode; seed: number; start: number;
  /** How it ended (null: out of time), the floor it ended on, the deepest floor cleared (its last room), the record after. */
  end: WellEndHow | null; d: number; cleared: number; best: number;
  /** 捞星: why the bot went home (its last floor, HP, the 夜雾). */
  why: DigLeave;
  floors: WellFloorStats[];
  /** Game seconds of the whole run (between rooms and the cage's sinking included). */
  time: number;
  /** 残光 offered per floor (in floor order), taken, and per taken one: times it went off and its damage. */
  offered: string[][]; boons: string[]; tally: Record<string, { n: number; dmg: number }>;
  /** The level (+ share of the bar) before and after, EXP and gold gained, HP taken and the max HP, the 史诗 of the run. */
  /** The result's letter ('' when it did not come home), the game seconds it counts and the floors gone through (BACKLOG 170). */
  rank: string; secs: number; went: number;
  lv0: number; lv: number; exp: number; gold: number; hurt: number; maxHp: number; epics: number;
  /** Same-seed check (SPEC M5.5 9.): each floor as built (rooms, waves, boss, level), the monsters as they came (kind, boss, HP), the equipment dropped (ids in order). */
  trace: { floors: string[]; mons: string[]; drops: number[] };
}

const lvNow = (): number => save.lv + save.exp / need(save.lv);
/** Total EXP the save holds (levels counted from Lv1), so a level up is not lost. */
function expTotal(): number { let n = save.exp; for (let l = 1; l < save.lv; l++) n += need(l); return n; }

/** One run of `mode` with the well seed `seed` from floor `start`, on the live save (`short`: each floor its third room only, the unit tests'). */
export function wellRun(mode: WellMode, seed: number, start = 1, short = false): WellOut {
  for (const k in inp.held) inp.held[k] = false;
  bot.guard = false;
  const lv0 = lvNow(), exp0 = expTotal(), gold0 = save.gold;
  fixSeed(seed); startWell(mode, seed, start, short); setBot(true, 'walk');
  const r = game.well!, offered: string[][] = [], trace: WellOut['trace'] = { floors: [], mons: [], drops: [] }, met = new WeakSet<object>();
  let i = 0, seen = 0, built = 0;
  const look = (): void => {
    if (r.d > built) { trace.floors.push(JSON.stringify({ d: r.d, level: r.floor.level, rooms: r.floor.rooms })); built = r.d; }
    for (const e of W.ents) if (e.kind !== 'prop' && !met.has(e)) { met.add(e); trace.mons.push(`${r.d}:${e.kind}:${e.bid ?? ''}:${e.maxHp}`); }
    for (const it of W.items) if (it.k === 'eq' && !met.has(it)) { met.add(it); trace.drops.push(it.v); }
  };
  for (; i < MAX_TICKS && game.mode === 'play'; i++) {
    look(); tick(STEP);
    if (r.d > seen && game.cleared) { const up = shards(); if (up.length) { offered.push(up.map((e) => e.prop!.who)); seen = r.d; } }
  }
  look();
  const plan = wellBotPlan(); // before the bot is switched off (that clears its plan)
  setBot(false, 'fast'); bot.guard = true;
  const floors = wellStats(), cleared = r.lit || r.cage ? r.d : r.d - 1; // the floor it was on counts once its last room was cleared
  const s = runStats();
  return {
    mode, seed, start, end: r.end, d: r.d, cleared, best: save.well.best, why: r.end === 'home' && mode === 'dig' && plan.d === r.d ? plan.why : null,
    floors, time: i * STEP, offered, boons: [...r.boons], tally: JSON.parse(JSON.stringify(boonState.tally)) as WellOut['tally'],
    lv0, lv: lvNow(), exp: expTotal() - exp0, gold: save.gold - gold0, hurt: s.dmgTaken, maxHp: W.hero!.maxHp, epics: s.epics.drops, trace, rank: rating(), secs: game.stats.t, went: r.d - r.start + 1,
  };
}
