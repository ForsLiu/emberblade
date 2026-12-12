// Ailments (BACKLOG 45, SPEC M3 4., data/status.json): slow, freeze, bind, bleed, burn, poison, break on monsters.
// They change how a monster's own clock runs and how much the hero's hits deal; they never touch statusOf (no outline).
import { W } from './state';
import { heroStats } from './heroStats';
import { isElite, statusOf } from './status';
import { faithTime, heroDot } from './damage';
import { fixedHit } from './ways';
import type { Ailment } from './data';
import type { Mon } from './types';

/**
 * One ailment on a monster: lasts `time` s, `age` s so far, `n` damage ticks dealt; `src` the hero move key (stats);
 * `per` the damage of one tick, worked out as it went on and fixed after (BACKLOG 68; 0 for the ones that deal none).
 */
export interface FxEntry { time: number; age: number; n: number; src: string; per: number }
export type FxTable = Partial<Record<Ailment, FxEntry>>;

export const AILMENTS: Ailment[] = ['slow', 'freeze', 'bind', 'bleed', 'burn', 'poison', 'break'];
const DOTS = ['bleed', 'burn', 'poison'] as const;
export type DotKind = (typeof DOTS)[number];
const EPS = 1e-6;

/** Which column of the table a monster takes (a 修炼场 post by its size). */
export function tierOf(e: Mon): 'mob' | 'elite' | 'boss' {
  if (e.kind === 'boss') return 'boss';
  if (e.kind === 'post') return e.post!.size;
  return isElite(e) ? 'elite' : 'mob';
}
const tierMult = (e: Mon, k: Ailment): number => { const t = tierOf(e), c = W.D.status[k]; return t === 'mob' ? 1 : (t === 'elite' ? c.elite : c.boss) ?? 1; };

/**
 * Puts ailment `k` on `e`, cast by hero move `src`; `secs` overrides the data time (slow: its `linger`). The same ailment
 * again only starts over (no stacking). Freeze and bind do nothing on a boss, or on an elite while it is armored.
 * Returns whether it took.
 */
export function afflict(e: Mon, k: Ailment, src: string, secs?: number): boolean {
  if (e.dead || e.kind === 'dummy' || e.kind === 'prop') return false;
  const c = W.D.status[k], m = tierMult(e, k);
  let time = secs ?? ('linger' in c ? c.linger : c.time);
  if (k === 'freeze' || k === 'bind') {
    if (m <= 0 || (tierOf(e) === 'elite' && statusOf(e) === 'armor')) return false;
    time *= m;
  } else if (k === 'slow' && m <= 0) return false;
  const dot = isDot(k);
  // damage over time (BACKLOG 68, SPEC M3.5 4.): faith makes it last longer; each tick is fixed now
  if (dot) time = faithTime(time, heroStats().fai) * m;
  (e.fx ??= {})[k] = { time, age: 0, n: 0, src, per: dot ? tickDmg(e, k, src) : 0 };
  if (k === 'bind' && (e.z > 0 || e.state === 'air')) delete e.fx.bind;
  return !!e.fx[k];
}

export const has = (e: Mon, k: Ailment): boolean => !!e.fx?.[k];
/** Freeze or bind: the monster does not walk or act and its clock stops. */
export const held = (e: Mon): boolean => has(e, 'freeze') || has(e, 'bind');

/** How fast a monster's own clock runs (its AI, attack timers and walking): 0 held, below 1 slowed. Slow only makes wind-ups longer. */
export function clockK(e: Mon): number {
  if (held(e)) return 0;
  return has(e, 'slow') ? 1 - W.D.status.slow.amt * tierMult(e, 'slow') : 1;
}

/** States where a monster is reacting to hits (or spawning, dying) rather than acting: its clock runs at full speed there. */
const REACT = new Set(['spawn', 'hurt', 'air', 'down', 'getup', 'interrupted', 'dead', 'fallen', 'flinch']);
export const reacting = (e: Mon): boolean => REACT.has(e.state);
/** The time scale for a monster's AI step. */
export const aiK = (e: Mon): number => (reacting(e) ? 1 : clockK(e));
/** The scale for its movement along the floor: a bound monster is not knocked back sideways either. */
export const moveK = (e: Mon): number => (has(e, 'bind') ? 0 : aiK(e));

/** Extra share of the hero's damage `e` takes (poison, break). */
export function vulnOf(e: Mon): number {
  const S = W.D.status;
  return (has(e, 'poison') ? S.poison.vuln ?? 0 : 0) + (has(e, 'break') ? S.break.vuln : 0);
}

/** A launch frees a bound monster early. */
export function onLaunch(e: Mon): void { if (e.fx?.bind) delete e.fx.bind; }

export const isDot = (k: Ailment): k is DotKind => (DOTS as readonly string[]).includes(k);
/**
 * One tick of `k` from hero move `src` on `e` (null: no target, the skill info), as the hero is now (the one damage
 * module, BACKLOG 68): poison and break already on `e` count as "deal more".
 */
export const tickDmg = (e: Mon | null, k: DotKind, src: string | null): number => heroDot(e, W.D.status[k].mult, src);
/** How many ticks `k` gets on a plain monster with the hero as they are now (the skill info). */
export const tickCount = (k: DotKind): number => { const c = W.D.status[k]; return Math.floor((faithTime(c.time, heroStats().fai) + EPS) / c.tick); };

/** One step of `e`'s ailments (real time, not its slowed clock): damage ticks, then the ones run out drop. */
export function tickAilments(e: Mon, dt: number): void {
  if (!e.fx) return;
  for (const k of AILMENTS) {
    const f = e.fx[k]; if (!f) continue;
    f.age += dt;
    if (isDot(k)) {
      const tick = W.D.status[k as DotKind].tick, due = Math.min(Math.floor((f.age + EPS) / tick), Math.floor((f.time + EPS) / tick));
      while (f.n < due && !e.dead) { f.n++; dotHit(e, k as DotKind, f); }
    }
    if (e.dead) { e.fx = {}; return; }
    if (f.age >= f.time - EPS) delete e.fx[k];
  }
}

/** A damage-over-time tick: no hit-stop, stagger or combo; a small number in the ailment's colour; counted under its move; it can kill. */
function dotHit(e: Mon, k: DotKind, f: FxEntry): void { fixedHit(e, f.per, 'dot', f.src, k); }

/** Remaining seconds per ailment (state().monsters[].fx). */
export function fxLeft(e: Mon): Partial<Record<Ailment, number>> {
  const o: Partial<Record<Ailment, number>> = {};
  for (const k of AILMENTS) { const f = e.fx?.[k]; if (f) o[k] = +Math.max(0, f.time - f.age).toFixed(2); }
  return o;
}
