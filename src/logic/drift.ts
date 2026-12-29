// 时差 (BACKLOG 261, SPEC M9 魔法师技能总表, docs/CLASS.md 奇术师): a circle laid at the hero's feet for a while. Whoever of the enemy stands in it runs on a slower clock (a boss
// only a little), and so does what they send through it; the hero in it has his cooldowns run faster, casts faster, and leaves a 旧我 who
// comes sooner. It only ever makes a wind-up longer. The longer one of them (no boss) has stood in it, the less it holds him: from `fade.after` s on, down to `fade.to` at
// `fade.by` s; `fade.reset` s out of it and it is all as new, one circle laid after another is no way out of it (BACKLOG 280). A new room, a fall, another branch: gone. Numbers: `drift` in data/skills.json.
import { sfx, W } from './state';
import { inert, ROOM } from './consts';
import { clamp } from './util';
import { corridorOpens } from './corridor';
import { burst, dbgPush, shake } from './fx';
import { tierOf } from './afflict';
import { bigOf } from './pace';
import { stillNow } from './still';
import { inEllipse, type Ellipse } from './zones';
import type { DriftSpec, MoveSpec } from './data';
import type { Hero, Mon, Proj } from './types';

const TIME = '#9b6bff', GOLD = '#c9a24a';
/** `turned`: how far the hands have gone, s of their own time (the drawing: they fly while the hero stands in it). */
const S = { D: null as DriftSpec | null, z: { x: 0, y: 0, rx: 1, ry: 1 } as Ellipse, left: 0, turned: 0 };
/** How long each has stood in it, and been out of it since, s (BACKLOG 280). */
const worn = new Map<Mon, { in: number; out: number }>();
/** A new run or room, 一键复位, a fall, another branch or class: none. */
export function resetDrift(): void { worn.clear(); Object.assign(S, { D: null, left: 0, turned: 0 }); }
/** The circle there is now: where, s left, of how many. Null: none. */
export const driftNow = (): { z: Ellipse; left: number; of: number; turned: number } | null => (S.D && S.left > 0 ? { z: S.z, left: S.left, of: S.D.time, turned: S.turned } : null);
const inIt = (o: { x: number; y: number }): boolean => S.left > 0 && !!S.D && inEllipse(S.z, o.x, o.y);
/** The hero stands in his own circle: its numbers, or null. */
export const driftOn = (): DriftSpec | null => (W.hero && !W.hero.dead && inIt(W.hero) ? S.D : null);
/** What the circle still does to `e`, no boss: `foe`, less and less. */
function foeK(D: DriftSpec, e: Mon): number { const F = D.fade; return D.foe + (F.to - D.foe) * clamp(((worn.get(e)?.in ?? 0) - F.after) / (F.by - F.after), 0, 1); }
/** How fast enemy `e`'s own clock runs for it, 0 to 1 (logic/afflict.ts clockK). */
export const driftClock = (e: Mon): number => (S.left > 0 && !inert(e.kind) && inIt(e) ? (tierOf(e) === 'boss' ? S.D!.boss : foeK(S.D!, e)) : 1);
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
/** Who has stood in it for how long. 终焉时刻 (logic/still.ts) counts neither way. */
function wear(dt: number): void {
  if (!S.D || stillNow()) return;
  if (S.left > 0) for (const m of W.ents) if (!m.dead && !inert(m.kind) && tierOf(m) !== 'boss' && inIt(m)) { const w = worn.get(m); if (w) { w.in += dt; w.out = -dt; } else worn.set(m, { in: dt, out: -dt }); }
  for (const [m, w] of worn) { w.out += dt; if (m.dead || m.remove || w.out >= S.D.fade.reset - 1e-9) worn.delete(m); }
}
/** Each step (game time; logic/hero.ts). */
export function driftTick(h: Hero, dt: number): void {
  if (h.dead) { if (S.left > 0 || worn.size) resetDrift(); return; } wear(dt); if (S.left <= 0) return;
  S.turned += dt * (driftOn() ? 6 : 1); S.left = Math.max(0, S.left - dt); if (S.left <= 0) { sfx('driftEnd'); burst(S.z.x, S.z.y, 2, 10, TIME, 60, 0.4, 2); }
}
