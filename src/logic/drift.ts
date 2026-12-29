// 时差 (BACKLOG 261, SPEC M9 魔法师技能总表, docs/CLASS.md 奇术师): a circle laid at the hero's feet for a while. Whoever of the enemy stands in it runs on a slower clock (a boss
// only a little), and so does what they send through it; the hero in it has his cooldowns run faster, casts faster, and leaves a 旧我 who
// comes sooner. Whoever has been in it for long is slowed less and less, one circle after another alike (`fade`, BACKLOG 280; a boss as ever). It only ever makes a wind-up longer. A new room, a fall, another branch: gone. Numbers: `drift` in data/skills.json.
import { game, sfx, W } from './state';
import { inert, ROOM } from './consts';
import { clamp } from './util';
import { corridorOpens } from './corridor';
import { burst, dbgPush, shake } from './fx';
import { tierOf } from './afflict';
import { bigOf } from './pace';
import { inEllipse, type Ellipse } from './zones';
import type { DriftSpec, MoveSpec } from './data';
import type { Hero, Mon, Proj } from './types';

const TIME = '#9b6bff', GOLD = '#c9a24a';
/** `turned`: how far the hands have gone, s of their own time (the drawing: they fly while the hero stands in it). */
const S = { D: null as DriftSpec | null, z: { x: 0, y: 0, rx: 1, ry: 1 } as Ellipse, left: 0, turned: 0, /** how long each has been in it, s, and the game time it last was */ been: new WeakMap<Mon, { t: number; at: number }>() };
/** A new run or room, 一键复位, a fall, another branch or class: none. */
export function resetDrift(): void { Object.assign(S, { D: null, left: 0, turned: 0, been: new WeakMap() }); }
/** The circle there is now: where, s left, of how many. Null: none. */
export const driftNow = (): { z: Ellipse; left: number; of: number; turned: number } | null => (S.D && S.left > 0 ? { z: S.z, left: S.left, of: S.D.time, turned: S.turned } : null);
const inIt = (o: { x: number; y: number }): boolean => S.left > 0 && !!S.D && inEllipse(S.z, o.x, o.y);
/** The hero stands in his own circle: its numbers, or null. */
export const driftOn = (): DriftSpec | null => (W.hero && !W.hero.dead && inIt(W.hero) ? S.D : null);
/** How fast enemy `e`'s own clock runs for it, 0 to 1 (logic/afflict.ts clockK). */
export const driftClock = (e: Mon): number => (S.left > 0 && !inert(e.kind) && inIt(e) ? (tierOf(e) === 'boss' ? S.D!.boss : tired(e, S.D!)) : 1);
/** `foe`, or as near `to` as its time in the circle has brought it. */
function tired(e: Mon, D: DriftSpec): number { const F = D.fade, b = F && S.been.get(e); return F && b && game.atime - b.at < F.reset ? D.foe + (F.to - D.foe) * clamp((b.t - F.after) / (F.by - F.after), 0, 1) : D.foe; }
/** What an enemy sends on its way: a ring along the floor and a blow struck twice are no such thing. */
const SENT: ReadonlySet<Proj['k']> = new Set(['orb', 'shot', 'cart', 'bomb', 'chain']);
/** How fast `p` goes for it (logic/projectiles.ts). A chain that has caught the hero pulls as ever. */
export const driftShot = (p: Proj): number => (S.left > 0 && SENT.has(p.k) && !(p.k === 'chain' && p.drag > 0) && inIt(p) ? S.D!.shot : 1);

/** Each step of the skill: at `t` it is laid. */
export function driftMove(e: Hero, d: MoveSpec, t: number): void {
  const D = d.drift; if (!D || t < D.t || e.hitDone.has(-1)) return; e.hitDone.add(-1); const r = D.r * bigOf(e);
  Object.assign(S, { D, z: { x: e.x, y: e.y, rx: r, ry: r * D.yScale }, left: D.time, turned: 0 }); dbgPush(e.x - r, e.x + r, e.y, r * D.yScale, 0, 10, 0, 0.2);
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 8, vr: (r - 8) / 0.22, life: 0.24, max: 0.24, col: TIME }); for (let i = 0; i < 12; i++) burst(e.x + Math.cos(i * Math.PI / 6) * r * 0.9, e.y + Math.sin(i * Math.PI / 6) * r * D.yScale * 0.9, 2, 1, i % 3 ? TIME : GOLD, 30, 0.4, 2);
  shake(2); sfx('drift'); corridorOpens(e, [-1, 1].map((s) => ({ x: clamp(e.x + s * r, 24, ROOM.w - 24), y: e.y }))); // 时空回廊 (BACKLOG 265)
}
/** Each step (game time; logic/hero.ts). */
export function driftTick(h: Hero, dt: number): void {
  if (S.left <= 0) return; if (h.dead) { resetDrift(); return; }
  const F = S.D!.fade; if (F) for (const m of W.ents) if (!m.dead && !m.remove && !inert(m.kind) && tierOf(m) !== 'boss' && inIt(m)) { const b = S.been.get(m), t = b && game.atime - b.at < F.reset ? b.t : 0; S.been.set(m, { t: t + dt, at: game.atime }); }
  S.turned += dt * (driftOn() ? 6 : 1); S.left = Math.max(0, S.left - dt); if (S.left <= 0) { sfx('driftEnd'); burst(S.z.x, S.z.y, 2, 10, TIME, 60, 0.4, 2); }
}
