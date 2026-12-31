// 被看准 (BACKLOG 312, SPEC M11 2., docs/PILLARS.md 不学的 2): whoever stands still before a boss is marked, and every blow in that room hurts more the longer he stands.
// Only his own steps shake it off: the way keys held until he is out of the ring at his feet, a jump, a 后跳, a 前滚翻, a 完美格挡. The ring stays where it is while he
// walks and goes with him when anything else carries him (a blow's lunge, a skill, being thrown), so what counts is how far he has WALKED, never where he is.
// The numbers are data/hero.json `eyed`; the damage takes it in damage.ts monTerms and nowhere else.
import { game, sfx, W } from './state';
import { STRUCK } from './consts';
import { sayOnce } from './bubbles';
import { branchTally } from './stats';
import { heroLocked } from './absorb';
import { halted } from './ledger';
import { stillNow } from './still';
import type { Hero, Mon } from './types';

const D = () => W.D.hero.eyed;
/** The boss who looks on. Not in the 修炼场 and the like: no fight. */
const looker = (): Mon | undefined => (game.dojo || game.train || game.lake || game.yard || game.gate ? undefined : W.ents.find((e) => e.kind === 'boss' && !e.dead && !e.end));
/** He is not looking: arriving, seated, speaking, changing shape, broken off or bent over. */
const AWAY: readonly string[] = ['spawn', 'seated', 'pause', 'form', 'interrupted', 'bent'];

/** `t` s stood; `ox`, `oy` how far he has walked from the ring's middle; `own` this step's walking (where he was, how fast); `broke` the ring as it broke (the drawing). */
const E: { h: Hero | null; b: Mon | null; t: number; ox: number; oy: number; own: { x: number; y: number; vx: number; vy: number } | null; broke: { x: number; y: number; at: number; up: number } | null } = { h: null, b: null, t: 0, ox: 0, oy: 0, own: null, broke: null };

/** This step's speed along the floor that the way keys gave him (logic/hero.ts, wherever they do): asked before he moves. */
export function walked(h: Hero, vx: number, vy: number): void { if (h === W.hero) E.own = vx || vy ? { x: h.x, y: h.y, vx, vy } : null; }

/** He has shaken it off: counted from nothing again, the ring at his feet. */
export function shakeOff(h: Hero): void {
  if (h !== W.hero) return;
  if (eyedUp() > 0) E.broke = { ...ringAt(h), at: game.atime, up: eyedUp() };
  E.t = 0; E.ox = 0; E.oy = 0; E.own = null;
}

/** How much more a blow does to him now: 0 none, 0.25 a quarter more. */
export const eyedUp = (): number => (E.b && E.h === W.hero && looker() === E.b ? Math.max(0, (E.t - D().after) * D().per) : 0);
/** Seconds he has stood while the boss looks at him now; 0 while he looks away (the bots). */
export const stoodFor = (): number => { const h = W.hero; return h && E.h === h && E.b && E.b === looker() && looks(h, E.b) ? E.t : 0; };
/** The middle of the ring on the floor. */
const ringAt = (h: Hero): { x: number; y: number } => ({ x: h.x - E.ox, y: h.y - E.oy });
/** The ring as it lies (null: not marked), and one that has just broken. */
export const eyedNow = (): { x: number; y: number; up: number } | null => { const up = eyedUp(), h = W.hero; return up > 0 && h && !h.dead ? { ...ringAt(h), up } : null; };
export const eyedBroke = (): typeof E.broke => E.broke;
/** Which way out of the ring is nearer up or down: the side he is on already, or the one with room. */
export const wayOut = (h: Hero, top: number, bot: number): number => { const need = D().ring * D().deep + 2, up = h.y - need - E.oy > top, down = h.y + need - E.oy < bot; return up && down ? (E.oy ? Math.sign(E.oy) : h.y > (top + bot) / 2 ? -1 : 1) : up ? -1 : 1; };

const looks = (h: Hero, b: Mon): boolean => !AWAY.includes(b.state) && !halted(b) && !stillNow() && !STRUCK.includes(h.state) && !heroLocked();

/** One step, after he has moved (logic/flow.ts). */
export function eyedStep(h: Hero, dt: number): void {
  const b = looker() ?? null, own = E.own; E.own = null;
  if (E.h !== h || E.b !== b) Object.assign(E, { h, b, t: 0, ox: 0, oy: 0, broke: null });
  if (!b || h.dead) return;
  if (own) {
    // no further than he really came: a wall does not let him out of the ring
    const part = (v: number, d: number): number => (v * d > 0 ? Math.sign(v) * Math.min(Math.abs(v * dt), Math.abs(d)) : 0), R = D();
    E.ox += part(own.vx, h.x - own.x); E.oy += part(own.vy, h.y - own.y);
    if ((E.ox / R.ring) ** 2 + (E.oy / (R.ring * R.deep)) ** 2 > 1) { shakeOff(h); return; }
  }
  if (!looks(h, b)) return;
  const n = Math.floor(E.t - D().after); E.t += dt;
  if (E.t > D().after && Math.floor(E.t - D().after) > n) sfx('eyed'); // one more ring (docs/ART.md: a bead on an abacus)
  if (eyedUp() > 0) sayOnce('boss.eyed', h);
}

/** A blow has landed on him (logic/combat.ts): stats().branch. */
export function eyedHit(): void { const up = eyedUp(); branchTally.struck++; if (up > 0) { branchTally.eyedHits++; branchTally.eyedMax = Math.max(branchTally.eyedMax, up); } }
