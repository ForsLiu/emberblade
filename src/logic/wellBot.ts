// The walking bot down 百星井 (BACKLOG 157, SPEC M5.5 9.): what it does once a floor's last room is cleared. It plays
// with real inputs only, like the rest of the walking bot (logic/walkBot.ts), and only follows the bot parameters in
// well.json `bot` — the game's rules are untouched:
// - 残光 (巡井 floors 1–4): walks up to the shard it likes best (`bot.boons[branch]`, first in that list among the three
//   offered; none listed: the first offered), stands about `NEAR` px to its left facing it and presses attack;
// - 旧矿灯 (探底, every 5th floor): knocks the chest until it opens (one knock per move, like a grey statue);
// - then home or down: 巡井 goes down until its last floor and home there; 探底 goes down until `bot.abyss.maxFloor`;
//   捞星 leaves (`digLeave`) at `bot.dig.maxFloor`, below `leaveHp` (both by branch) of its HP, or when the floor just cleared used more of
//   the 夜雾's seconds than `leaveFog` × the next floor's — decided once, the step the floor is cleared;
// - home: walks into the lit lamp's light and stands still in it (`dig.lamp`, 1 s, logic/well.ts lastRoomStep);
//   down: walks into the 井口 once the cage is down.
import { W, save } from './state';
import { shards } from './boons';
import { chestNow } from './abyss';
import { fogFor } from './dig';
import { inLight, type WellRun } from './well';
import type { GameData } from './data';
import type { Hero, Mon } from './types';

/** How far left of a shard the bot stands to hit it (px; the e2e's spot: only that shard is in reach). */
const NEAR = 24;
/** Why 捞星's bot leaves: its last floor, its HP, the 夜雾 (null: it goes down). */
export type DigLeave = 'floor' | 'hp' | 'fog' | null;
/** The plan for the floor now: where it goes, and (捞星) why it leaves; `run` and `d` say which floor it was made on. */
const plan = { run: null as WellRun | null, d: 0, way: 'shaft' as 'lamp' | 'shaft', why: null as DigLeave };
/** The shard the bot has reached its spot for (it stays there to turn and hit, rather than stepping back and forth). */
const aim = { at: null as Mon | null };
/** The last plan (the balance sim reads why 捞星's runs left). */
export const wellBotPlan = (): { d: number; way: 'lamp' | 'shaft'; why: DigLeave } => ({ d: plan.d, way: plan.way, why: plan.why });
export function resetWellBot(): void { Object.assign(plan, { run: null, d: 0, way: 'shaft', why: null }); aim.at = null; }

/** The 残光 the bot takes from `offered`: the first of `bot.boons[branch]` among them, else the first offered (null: none). */
export function boonPick(offered: readonly string[], branch: string | null, D: GameData = W.D): string | null {
  const like = (branch && D.well.bot.boons[branch]) || [];
  return like.find((id) => offered.includes(id)) ?? offered[0] ?? null;
}
/** 捞星: leave after floor `d` with `hp` of the HP left (0–1) and `used` seconds of the floor's 夜雾 gone? Why, or null. */
export function digLeave(d: number, hp: number, used: number, D: GameData = W.D, branch: string | null = save.branch): DigLeave {
  const B = D.well.bot.dig;
  return d >= (B.maxFloor[branch ?? ''] ?? Infinity) ? 'floor' : hp < (B.leaveHp[branch ?? ''] ?? 0) ? 'hp' : used > B.leaveFog * fogFor(d + 1, D) ? 'fog' : null;
}
/** Home (the lamp) or down (the 井口) from floor `r.d`, the hero as it is now. */
export function wellWay(r: WellRun, h: Hero, D: GameData = W.D): { way: 'lamp' | 'shaft'; why: DigLeave } {
  if (!r.cage) return { way: 'lamp', why: null }; // 巡井's last floor
  if (!r.lit) return { way: 'shaft', why: null }; // 巡井 floors 1–4
  if (r.mode === 'abyss') return { way: r.d >= D.well.bot.abyss.maxFloor ? 'lamp' : 'shaft', why: null };
  const why = digLeave(r.d, h.hp / Math.max(1, h.maxHp), fogFor(r.d, D) - r.fog, D);
  return { way: why ? 'lamp' : 'shaft', why };
}

/** The walking bot's moves it lends: steer by a vector (and run), walk up to a target and attack it. */
export interface BotMoves { steer: (dx: number, dy: number, run?: boolean) => void; attack: (h: Hero, t: Mon) => void; press: (a: 'atk') => void }

/**
 * One step of the bot in the cleared last room of floor `r.d` (logic/walkBot.ts calls it there): a shard, the chest,
 * then the lamp or the 井口. Inputs only.
 */
export function wellBotStep(r: WellRun, h: Hero, m: BotMoves): void {
  if (r.sink > 0 || r.engulf > 0 || r.end) return;
  const up = shards().filter((e) => e.state === 'idle');
  if (up.length) {
    const id = boonPick(up.map((e) => e.prop!.who), save.branch), s = up.find((e) => e.prop!.who === id)!;
    // walk to a spot a little left of `NEAR` (from either side), then stay there: turning right may take a step
    const dx = s.x - NEAR - h.x, dy = s.y - h.y;
    if (aim.at !== s && Math.abs(dx - 3) <= 3 && Math.abs(dy) <= 2) aim.at = s;
    if (aim.at !== s || Math.abs(dx) > 10) { aim.at = null; m.steer(dx - 3, dy, Math.abs(dx) > 80); return; }
    if (h.face !== 1) { m.steer(4, 0); return; } // turn to it
    if (h.state === 'idle' || h.state === 'walk' || h.state === 'run') m.press('atk');
    return;
  }
  const c = chestNow();
  // a 魔法师 would knock from as far off as the 井灯 stands, in its light, and be home on the third (BACKLOG 276): out of it first
  if (c && c.state === 'idle' && save.cls === 'mage' && inLight(h.x, h.y, h.z)) { m.steer(c.x - h.x, c.y - h.y); return; }
  if (c && c.state === 'idle') { m.attack(h, c); return; }
  if (plan.run !== r || plan.d !== r.d) Object.assign(plan, { run: r, d: r.d }, wellWay(r, h));
  const G = W.D.well.gear;
  if (plan.way === 'lamp') {
    const dx = G.lampX - h.x, dy = G.lampY - h.y;
    if (inLight(h.x, h.y, h.z) && Math.abs(dx) <= 6 && Math.abs(dy) <= 3) return; // stand still in the light
    m.steer(dx, dy, Math.abs(dx) > 80);
  } else m.steer(G.shaftX - h.x, 0, true);
}
