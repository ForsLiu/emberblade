// The walking bot's 格挡 (BACKLOG 112, SPEC M4 8.): when a close attack (a boss's, an elite's or a small monster's 近身单体
// or 近身大范围) is about to land on the hero and the hero is inside its reach, it presses 格挡 `bot.lead` s before the hit
// with chance `bot.chance` (drawn once per wind-up, from the seeded stream), and holds it until that attack is over (at
// most `bot.hold` s). A boss's wind-up while 后跳 is at hand takes `bot.bossChance` instead (SPEC M5 1a): guarded, the
// bot stands and waits for the moment (an interrupt it tries comes first); not, the walking bot back-steps it as before. The
// fast bot never guards. Nothing is drawn from the stream unless 格挡 is learned and on the bar.
import { inert } from './consts';
import { W } from './state';
import { inp, press } from './input';
import { random } from './rng';
import { boxHit } from './combat';
import { bossMove, windLeft } from './boss';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { skillSpec } from './branch';
import type { Hero, Mon } from './types';

const FREE = ['idle', 'walk', 'run'];
const CLOSE = ['melee', 'sweep'];
/** States in which a monster is not attacking. */
const REST = ['idle', 'walk', 'run', 'hop', 'recover', 'hurt', 'air', 'down', 'getup', 'dead', 'spawn', 'flinch', 'interrupted', 'bent', 'yield'];
/** The wind-up decided on (its monster and how far in it was), the decision, and how long the guard has been held. */
const mem = { foe: null as Mon | null, st: 0, yes: false, held: 0 };
export function resetGuardBot(): void { Object.assign(mem, { foe: null, st: 0, yes: false, held: 0 }); }

interface Near { box?: readonly number[]; reach?: number; depth?: number; half?: number; hitDepth?: number; kind: string; wind: number }
/** The close attack monster `e` is winding up and the seconds left before it lands, or null. */
export function closeWind(e: Mon): { A: Near; left: number } | null {
  if (e.state !== 'wind') return null;
  if (e.kind === 'boss') { const A = bossMove(e); return A && CLOSE.includes(A.kind) ? { A, left: windLeft(e) } : null; }
  const atk = (W.D.monsters as Record<string, { attacks: Record<string, Near> } | undefined>)[e.kind]?.attacks; if (!atk) return null;
  const A = atk[e.mv] ?? Object.values(atk).find((a) => CLOSE.includes(a.kind));
  return A && CLOSE.includes(A.kind) ? { A, left: A.wind - e.st } : null;
}
/** The hero stands inside that attack's reach: its box, else the reach and depth it starts within (a lunge or pounce lands there). */
export function inReach(e: Mon, A: Near, h: Hero): boolean {
  if (A.box) return boxHit(e, A.box as [number, number, number, number, number], h);
  return Math.abs(h.x - e.x) <= (A.reach ?? A.half ?? 40) + h.w / 2 && Math.abs(h.y - e.y) <= (A.depth ?? A.hitDepth ?? 14);
}

/** The bot has decided to guard boss `b`'s wind-up under way: logic/walkBot.ts does not back-step it, it stands. */
export const guardWaits = (b: Mon): boolean => mem.foe === b && mem.yes && !!closeWind(b) && b.st >= mem.st; // that same close wind-up, not a later one

/** One step of the walking bot's guard: true while it guards (the rest of the bot waits). */
export function guardBot(h: Hero): boolean {
  const sk = skillSpec('guard'), B = sk?.bot;
  if (mem.foe && (mem.foe.dead || mem.foe.state !== 'wind')) mem.yes = false; // the wind-up decided on is over: no stale decision
  if (!sk?.guard || !B || !knows('guard') || !inBar('guard')) return false;
  if (h.state === 'guard') {
    // hold on while the attack decided on is still winding up or striking
    mem.held += 1 / 60;
    // each kind names its attack states its own way (slash, club, bite…): anything but resting or being hit counts (playtest 112)
    const f = mem.foe, busy = !!f && !f.dead && !REST.includes(f.state);
    inp.held.guard = busy && mem.held < (B.hold ?? 0); if (f) inp.ax = f.x >= h.x ? 1 : -1;
    return true;
  }
  inp.held.guard = false;
  if (!FREE.includes(h.state) || (h.cds.guard ?? 0) > 0) return false;
  for (const e of W.ents) {
    if (e.dead || inert(e.kind)) continue;
    const w = closeWind(e); if (!w || !inReach(e, w.A, h)) continue;
    // a boss's wind-up with 后跳 at hand: guarded with chance `bossChance`, else back-stepped as before (SPEC M5 1a)
    const back = e.kind === 'boss' && h.backCd <= 0;
    if (mem.foe !== e || e.st < mem.st) { mem.foe = e; mem.yes = random() < ((back ? B.bossChance : B.chance) ?? 0); }
    mem.st = e.st;
    if (!mem.yes) continue;
    if (w.left > (B.lead ?? 0)) continue; // a boss's: the walking bot stands and waits for it rather than back-step (guardWaits)
    inp.ax = e.x >= h.x ? 1 : -1; press('guard'); inp.held.guard = true; mem.held = 0;
    return true;
  }
  return false;
}
