// The 刺客's traps and 箭雨 (BACKLOG 285, SPEC M10 总表, docs/CLASS.md 陷阱的规矩): a trap lies on the floor till somebody treads on it, any number of them, and goes by itself after a while; nothing
// sees it, strikes it or is in its way, the hero least of all. Left behind with the room. And a handful of arrows straight up, down where most of them stand. Any other class: nothing.
import { game, sfx, W } from './state';
import { DOOR_STOP, inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { dbgPush, dust, shake } from './fx';
import { afflict, has, tierOf } from './afflict';
import { crowdSpot } from './arcane';
import { skillSpec } from './branch';
import { blast } from './blast';
import { hitTarget } from './combat';
import { pinDeep, stickIn } from './knives';
import { isPrey, trapK } from './hunt';
import { bigOf } from './pace';
import { roomX } from './physics';
import { statusOf } from './status';
import { dropAt } from './weather';
import type { MoveSpec, TrapSpec } from './data';
import type { ArrowsProj, Hero, Mon } from './types';

/** One on the floor: `t` s since it was laid; `bit`: whom it has shut on and when (of `t`). */
export interface Trap { S: TrapSpec; x: number; y: number; t: number; /** which way it was pushed out (the drawing) */ dir: number; big: number; src: string; cast: number; bit: { m: Mon; at: number; /** it was the 猎物 */ prey: boolean } | null }
const S = { all: [] as Trap[], was: new Map<Mon, { x: number; y: number }>() };
/** Shut on nobody it can hold (a boss, somebody it killed) it is still seen this long, s. */
export const SHUT = 0.45;
/** Farther than this in one step nobody has walked: it was somewhere else (时之残影, 夜魇), px. */
const LEAP = 40;
/** A new run, another room, 一键复位, another class: none. */
export function resetTraps(): void { S.all = []; S.was = new Map(); }
export const trapsNow = (): readonly Trap[] => S.all;
/** Open, and nobody in it yet. */
export const armed = (q: Trap): boolean => !q.bit && q.t >= q.S.set;

/** The moment of a move with `trap`: it lies in front of him, or as near as the wall or a shut door leaves room for. */
export function trapStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.trap; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  const x = roomX(e.x + e.face * K.ahead); S.all.push({ S: K, x: game.doorOpen ? x : Math.min(x, DOOR_STOP), y: clamp(e.y, ROOM.top, ROOM.bot), t: 0, dir: e.face, big: bigOf(e), src: e.mkey ?? 'other', cast: e.cast, bit: null });
  dust(e.x + e.face * K.ahead, e.y, 3); sfx('trapSet');
}
/** One of 艾薇's (训练场, BACKLOG 290): out at (x, y) and open already, the hero's own in all else. */
export function lendTrap(h: Hero, x: number, y: number): void {
  const K = skillSpec('beartrap')?.trap; if (K) S.all.push({ S: K, x, y, t: K.set, dir: h.face, big: 1, src: 'beartrap', cast: -1, bit: null });
}
/** On both feet on the floor, there to be struck. */
const treads = (m: Mon): boolean => !m.dead && !m.remove && m.z <= 0 && !inert(m.kind) && !['spawn', 'air', 'down', 'getup', 'seated', 'pause'].includes(m.state) && statusOf(m) !== 'inv';
/** How near its middle is to trod on for `m`, px: half as wide as whoever is broad. */
const near = (q: Trap, m: Mon): number => q.S.reach * q.big + (tierOf(m) === 'mob' ? 0 : Math.max(0, m.w / 2 - q.S.reach));
/** How far the way from `a` to `b` passes from (`x`, `y`). */
function passes(a: { x: number; y: number }, b: { x: number; y: number }, x: number, y: number): number {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, u = l > 0 ? clamp(((x - a.x) * dx + (y - a.y) * dy) / l, 0, 1) : 0; return Math.hypot(a.x + dx * u - x, a.y + dy * u - y);
}
/** One step, everybody having gone where they go: who has trodden on one, or run over it. */
export function trapTick(dt: number): void {
  if (!S.all.length) { if (S.was.size) S.was.clear(); return; }
  for (const q of S.all) {
    q.t += dt; if (!armed(q)) continue; let on: Mon | null = null, d0 = Infinity;
    for (const m of W.ents) {
      if (!treads(m)) continue; const p = S.was.get(m), from = p && Math.hypot(m.x - p.x, m.y - p.y) <= LEAP ? p : m, d = passes(from, m, q.x, q.y); if (d <= near(q, m) && d < d0) { d0 = d; on = m; }
    }
    if (on) shuts(q, on);
  }
  S.was = new Map(W.ents.filter(treads).map((m) => [m, { x: m.x, y: m.y }]));
  S.all = S.all.filter((q) => (q.bit ? q.t - q.bit.at < SHUT || holds(q) : q.t < q.S.time));
}
/** Still on the foot of whom it shut on. */
export const holds = (q: Trap): boolean => !!q.bit && !q.bit.m.dead && !q.bit.m.remove && has(q.bit.m, 'bind');
/** Shut: one heavy blow that is not his own hand's (nobody turns to him for it), and a small one stays where it is. */
function shuts(q: Trap, m: Mon): void {
  const h = W.hero, k = trapK(m, q.src), prey = isPrey(m); if (!h || !hitTarget(h, m, { ...q.S, mult: (q.S.mult ?? 1) * k, trap: true }, q.x, q.src, q.cast)) return; q.bit = { m, at: q.t, prey };
  if (isPrey(m) && k > 1) pinDeep(h, m, q.cast); // (BACKLOG 289)
  if (!m.dead) afflict(m, 'bind', q.src, q.S.hold); dbgPush(q.x - q.S.reach * q.big, q.x + q.S.reach * q.big, q.y, q.S.reach * q.big, 0, 10, 0, 0.2);
  for (let i = 0; i < 9; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-6, 6), y: q.y, z: rnd(2, 8), vx: rnd(-110, 110), vz: rnd(60, 190), life: 0.3, max: 0.3, size: 2, col: i % 3 ? '#b9c0cc' : '#ffd36b', g: 520 });
  shake(3); sfx('trapSnap');
}

/** The moment of a move with `rainOf`: they are up, over where most of the enemies ahead stand. */
export function arrowsStep(e: Hero, d: MoveSpec, t: number): void {
  const R = d.rainOf; if (!R || t < R.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  const big = bigOf(e), w = R.wide / 2, { x, y } = crowdSpot(e, { near: R.near + w, far: R.far - w, plain: R.plain, see: R.far }, w * big, (R.deep + R.hit.r * R.hit.yScale) * big);
  W.projs.push({ isProj: true, k: 'arrows', x, y, from: e.x, face: e.face, t: 0, src: e.mkey ?? 'other', cast: e.cast, big, R, n: 0, on: new Set() }); sfx('bow');
}
/** Where the `i`th comes down, and when. */
export const arrowAt = (p: ArrowsProj, i: number): { x: number; y: number; at: number } => dropAt({ x: p.x, y: p.y, big: p.big, R: { ...p.R, r: p.R.hit.r } }, i);
/** How long one that struck nobody stands in the floor, s (the drawing). */
export const STANDS = 0.6;
/** One after another they come down; each stays in whom it strikes, who looks round for him who shot it. */
export function updateArrows(p: ArrowsProj): void {
  const R = p.R, h = W.hero; if (p.t >= R.time + STANDS || !h) p.dead = true; if (!h) return;
  while (p.n < R.n && p.t >= arrowAt(p, p.n).at - 1e-9) {
    const i = p.n++, q = arrowAt(p, i); dust(q.x, q.y, 2); sfx('stick');
    if (blast(q, R.hit, { big: p.big, src: p.src, cast: p.cast, by: (m, s) => { const got = hitTarget(h, m, { ...s, arrow: true }, p.from, p.src, p.cast); if (got && !m.dead) stickIn(m, 1, true); return got; } })) p.on.add(i);
  }
}
