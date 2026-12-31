// 缚链 (BACKLOG 294, SPEC M10 总表, docs/CLASS.md 影舞者): a chain swept out ahead ties everybody it strikes together. Whatever he does next to one of them, those of the others that very move has not
// struck take a share of its heaviest blow, once a move, down the chain a moment later. Alone on it, that share is its own again (BACKLOG 308). What comes down the chain goes no farther, and turns nobody round. Tied, they stare longer (logic/back.ts).
// logic/combat.ts says who is struck and by how much; the numbers are the skill's `chain`.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { has, tierOf } from './afflict';
import { fixedDmg } from './damage';
import { roomX } from './physics';
import { fixedHit } from './ways';
import { passShare } from './ravenGear';
import { dust } from './fx';
import type { Hero, Mon } from './types';

const KEY = 'linkChain';
/** One move's blows on the tied: the heaviest, on whom; who it has struck itself; s since the last of them. */
interface Book { best: number; from: Mon; struck: Set<Mon>; still: number }
/** Hauled in as it closes: from where to where, s since. */
interface Haul { m: Mon; x0: number; x1: number }
/** A blow going down the chain (the drawing): from whom, to whom, game time. */
export interface Pulse { from: Mon; to: Mon[]; at: number }
const S = { on: new Map<Mon, number>(), books: new Map<number, Book>(), paid: new Set<number>(), hauls: [] as Haul[], t: 0, born: -Infinity, pulse: null as Pulse | null, gone: null as { at: number; pts: { x: number; y: number }[] } | null };
/** A new run, another room: nobody is tied. */
export function resetChain(): void { S.on.clear(); S.books.clear(); S.paid.clear(); S.hauls = []; S.t = 0; S.born = -Infinity; S.pulse = null; S.gone = null; }

const spec = () => W.D.skills[KEY].chain!;
export const tied = (m: Mon): boolean => S.on.has(m);
/** Everybody tied, from left to right; since when; the last blow that went down it; the last one let go (the drawing, the bots). */
export const chainNow = (): { on: Mon[]; left: number; born: number; pulse: Pulse | null } | null => (S.on.size ? { on: [...S.on.keys()].sort((a, b) => a.x - b.x), left: Math.max(...S.on.values()), born: S.born, pulse: S.pulse } : null);
/** Where one that has run out lay, and when that was (the drawing). */
export const chainGone = (): Readonly<{ at: number; pts: { x: number; y: number }[] }> | null => S.gone;
/** How many times as long `m` stares. */
export const stareK = (m: Mon): number => (tied(m) ? spec().stare : 1);

/** The chain has struck `m`: on it, or on it anew. */
export function tie(m: Mon): void { if (!inert(m.kind)) S.on.set(m, spec().time); }
/** Everybody the sweep struck is on it: the small ones are hauled in toward their middle. */
export function chainStep(h: Hero): void {
  const l = [...S.on.keys()].filter((m) => !m.dead && S.on.get(m) === spec().time); if (!l.length) return; S.born = game.atime; S.t = 0; S.gone = null; sfx('chainTie');
  const mid = l.reduce((a, m) => a + m.x, 0) / l.length, far = spec().pull.px;
  S.hauls = l.filter((m) => tierOf(m) === 'mob' && m.km !== 0 && !has(m, 'bind')).map((m) => ({ m, x0: m.x, x1: roomX(m.x + Math.max(-far, Math.min(far, mid - m.x))) })); if (S.hauls.length > 1) dust(mid, h.y, 4);
}
/** A blow of move number `cast` took `dmg` off `m`, by its own number; asked for every direct one, and never for what comes down the chain. */
export function chainNote(m: Mon, dmg: number, cast: number): void {
  if (!S.on.has(m) || S.paid.has(cast)) return; const b = S.books.get(cast);
  if (!b) S.books.set(cast, { best: dmg, from: m, struck: new Set([m]), still: 0 }); else { b.struck.add(m); b.still = 0; if (dmg > b.best) { b.best = dmg; b.from = m; } }
}
/** Each step (game time). */
export function chainTick(h: Hero, dt: number): void {
  if (!S.on.size) { if (S.books.size) S.books.clear(); return; }
  if (h.dead) { resetChain(); return; }
  const K = spec(); S.t += dt;
  if (S.hauls.length) { const u = Math.min(1, S.t / K.pull.time), k = 1 - (1 - u) * (1 - u); for (const { m, x0, x1 } of S.hauls) if (!m.dead && !m.remove) { m.x = x0 + (x1 - x0) * k; m.vx = 0; } if (u >= 1) S.hauls = []; }
  for (const [cast, b] of S.books) {
    b.still += dt; if (b.still < K.beat - 1e-9 || (h.cast === cast && h.state === 'move')) continue; // (its heaviest may be still to come)
    S.books.delete(cast); S.paid.add(cast); const alone = S.on.size === 1 && S.on.has(b.from) && !b.from.dead /* (its own blow, not one another fell to); nobody to share it with: it comes back on itself (BACKLOG 308) */, to = [...S.on.keys()].filter((m) => (alone || !b.struck.has(m)) && !m.dead && !m.remove); if (!to.length) continue;
    S.pulse = { from: b.from, to, at: game.atime }; sfx('chainPass'); for (const m of to) fixedHit(m, fixedDmg(b.best * passShare(K.share) /* 断链 2 件 (BACKLOG 300) */), 'transfer', KEY, 'link');
  }
  const was = [...S.on.keys()]; for (const m of was) { const left = S.on.get(m)! - dt; if (left <= 0 || m.dead || m.remove) S.on.delete(m); else S.on.set(m, left); }
  if (!S.on.size) { S.gone = { at: game.atime, pts: was.map((m) => ({ x: m.x, y: m.y - m.h * 0.5 })).sort((a, b) => a.x - b.x) }; S.books.clear(); S.paid.clear(); }
}
