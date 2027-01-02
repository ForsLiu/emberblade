// The walking bot's 格挡 (BACKLOG 112, SPEC M4 8.): when a close attack (a boss's, an elite's or a small monster's 近身单体
// or 近身大范围) is about to land on the hero and the hero is inside its reach, it presses 格挡 `bot.lead` s before the hit
// with chance `bot.chance` (drawn once per wind-up, from the seeded stream), and holds it until that attack is over (at
// most `bot.hold` s). A boss's wind-up while 后跳 is at hand takes `bot.bossChance` instead (SPEC M5 1a): guarded, the
// bot stands and waits for the moment (an interrupt it tries comes first); not, the walking bot back-steps it as before. The
// fast bot never guards. A 骑士's (BACKLOG 316; both bots, bosses and elites, the walking one small monsters too since 329; what comes from afar: logic/shieldWait.ts) goes by `bot.perfect` and `bot.block`: so often in time, so often too soon (`early` s before), so that it
// only holds the blow off, else he is out of its way, `out` s before it lands. Nothing is drawn from the stream unless 格挡 is learned and on the bar.
import { inert } from './consts';
import { W } from './state';
import { inp, press } from './input';
import { random } from './rng';
import { boxHit } from './combat';
import { bossMove, windLeft } from './boss';
import { knows } from './absorb';
import { inBar } from './skillbar';
import { skillSpec } from './branch';
import { isElite } from './status';
import { guardKey } from './forms';
import { mustBreak } from './walkBot'; import { plantBot } from './shieldBot';
import type { Hero, Mon } from './types';

const FREE = ['idle', 'walk', 'run'];
const CLOSE = ['melee', 'sweep'];
/** States in which a monster is not attacking. */
const REST = ['idle', 'walk', 'run', 'hop', 'recover', 'hurt', 'air', 'down', 'getup', 'dead', 'spawn', 'flinch', 'interrupted', 'bent', 'yield'];
/** The wind-up decided on (its monster and how far in it was), the decision, and how long the guard has been held. */
const mem = { foe: null as Mon | null, st: 0, yes: false, /** 骑士: on purpose too soon, to hold it off */ early: false, held: 0 };
export function resetGuardBot(): void { Object.assign(mem, { foe: null, st: 0, yes: false, early: false, held: 0 }); }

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

/** How near a boss that is not open a 骑士 stands, his shield at hand: where its close blows reach him (BACKLOG 329); null: anybody else, or nothing to hold up. */
export const shieldStand = (): number | null => { const B = skillSpec('guard')?.bot; return B?.stand !== undefined && knows('guard') && inBar('guard') && !guardKey() ? B.stand : null; };

/** He turns to it. */
export const look = (hero: Hero, at: { x: number }): void => { hero.face = at.x >= hero.x ? 1 : -1; };
/** One step of the walking bot's guard: true while it guards (the rest of the bot waits). */
export function guardBot(h: Hero, /** the fast bot, which does not get out of a boss's way by itself */ fast = false): boolean {
  const sk = skillSpec('guard'), B = sk?.bot, his = B?.perfect !== undefined, bare = !!guardKey(); // (`bare`: no shield to hold up, the 夜罚者, BACKLOG 323: out of its way each time)
  if (mem.foe && (mem.foe.dead || mem.foe.state !== 'wind')) mem.yes = false; // the wind-up decided on is over: no stale decision
  if (!sk?.guard || !B || !knows('guard') || !inBar('guard')) return false;
  if (plantBot(h)) return true; // 龙盾格挡 (BACKLOG 334)
  if (h.state === 'guard') {
    // hold on while the attack decided on is still winding up or striking
    mem.held += 1 / 60;
    // each kind names its attack states its own way (slash, club, bite…): anything but resting or being hit counts (playtest 112)
    const f = mem.foe, busy = !!f && !f.dead && !REST.includes(f.state);
    inp.held.guard = busy && mem.held < (B.hold ?? 0); if (f) { inp.ax = f.x >= h.x ? 1 : -1; if (sk.guard.faces) inp.run = inp.ax !== h.face; /* (turns by a double tap) */ }
    return true;
  }
  inp.held.guard = false;
  if (!(FREE.includes(h.state) || (his && h.state === 'move' && h.z <= 0)) || (!bare && (h.cds.guard ?? 0) > 0)) return false; // (a 骑士 sees it coming in the middle of his own blow: he starts no other)
  for (const e of W.ents) {
    if (e.dead || inert(e.kind)) continue;
    const w = closeWind(e); if (!w || !inReach(e, w.A, h)) continue;
    if (his && ((!(e.kind === 'boss' || isElite(e)) && fast) || (e.kind === 'boss' && mustBreak(e)))) continue; // a 骑士 (below): what somebody small does he strikes through, or (the walking bot, BACKLOG 329) takes on the shield too; one to be broken he breaks
    // a boss's wind-up with 后跳 at hand: guarded with chance `bossChance`, else back-stepped as before (SPEC M5 1a)
    const back = e.kind === 'boss' && h.backCd <= 0;
    if (mem.foe !== e || e.st < mem.st) { mem.foe = e; const r = random(); mem.yes = r < (his ? B.perfect + B.block : (back ? B.bossChance : B.chance) ?? 0); mem.early = his && r >= B.perfect; }
    mem.st = e.st;
    if (bare) mem.yes = false; const small = his && e.kind !== 'boss' && !isElite(e), own = his && !small && (fast || e.kind !== 'boss'); // (before a boss the walking bot waits, and steps back, by its own rules)
    if (!mem.yes) { if (!own || w.left > B.calm || h.backCd > 0) continue; /* (no new blow from here on, or his hands are full when it comes) */ inp.ax = 0; inp.ay = 0; if (h.state !== 'move') look(h, e); if (w.left <= B.out) press('back'); return true; }
    if (w.left > ((mem.early ? B.early : B.lead) ?? 0)) { if (!own && !(small && w.left <= B.small)) continue; inp.ax = 0; inp.ay = 0; if (h.state !== 'move') look(h, e); return true; } // a boss's: the walking bot stands and waits for it rather than back-step (guardWaits)
    inp.ax = e.x >= h.x ? 1 : -1; press('guard'); inp.held.guard = true; mem.held = 0;
    return true;
  }
  return false;
}
