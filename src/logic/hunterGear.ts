// 猎人's own gear (BACKLOG 302, SPEC M10 刺客的套装和史诗, docs/CLASS.md 猎人 专属装备):
// - 灰林猎人 (捕兽夹): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 the 猎物 on a trap of his takes more (logic/hunt.ts trapK); 5 件 each arrow of a 箭雨 leaves a small trap where it comes down. 跟出来的伤害: none of
//   his 陷阱, so nothing calls it, lights it, lays it again or counts it, the 猎物 takes no more by it.
// - 诱饵: 2 件 arrows hurt the 猎物 more (logic/hunt.ts arrowUp); 3 件 a 前滚翻 over a trap of his sends it sliding ahead (logic/traps.ts slides): it goes off on the first it meets, else lies open where it stops.
// - 追星: a 蓄力射击 let go is `n` arrows, each a share as hard, that bend after the 猎物 so many degrees a second; one that cannot turn in time goes by. Each goes through everybody, whom it strikes once. No 猎物: straight on, spread a little.
// - 罗网: a 捕兽夹 shut on somebody throws a net over the small ones (and, half as long, the elites) round it; an elite or a boss it has shut on takes the net's blow too, no more (BACKLOG 309). A net is no bite: it throws no other.
// Numbers: data/sets.json, data/epics.json.
import { game, sfx, W } from './state';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { afflict, has, tierOf } from './afflict';
import { strikeSpots } from './choice';
import { hitTarget } from './combat';
import { ENDINGS } from './endings';
import { extraBig, extraHit } from './extraHit';
import { preyNow } from './hunt';
import { driveIn } from './hunterArts';
import { bigOf } from './pace';
import { strikable } from './props';
import { epicName, setBonus } from './sets';
import { recordEpicFx, recordSetFx } from './stats';
import { statusOf } from './status';
import { inEllipse } from './zones';
import type { CastNet, Kick, MeleeHit, MoveSpec, SmallTrap, StarChaser } from './data';
import type { Hero, Mon } from './types';

const woods = (): { prey?: number; small?: SmallTrap } => setBonus('greyWoods'), bait = (): { arrow?: number; kick?: Kick } => setBonus('bait');
/** How many times as hard a trap bites the 猎物, `k` without the set. */
export const preyBite = (k: number): number => woods().prey ?? k;
/** 灰林猎人 3 件 (the drawing). */
export const toothed = (): boolean => woods().prey !== undefined;
/** How much more an arrow deals the 猎物, `up` without the set. */
export const preyArrow = (up: number): number => bait().arrow ?? up;
/** 诱饵 2 件 (the drawing). */
export const belled = (): boolean => bait().arrow !== undefined;
/** 诱饵 3 件: how a 前滚翻 sends a trap on, else null. */
export const kickOf = (): Kick | null => bait().kick ?? null;
export const kickDone = (): void => recordSetFx('bait', 3);
/** 灰林猎人 5 件's trap, else null. */
export const smallOf = (): SmallTrap | null => woods().small ?? null;
/** 追星 changes skill `k`: its data. */
export const starsOf = (k: string): StarChaser | null => { const E = epicName('starChaser') ? (W.D.epics.starChaser as StarChaser) : null; return E?.skills.includes(k) ? E : null; };
/** 罗网's data. */
export const netOf = (): CastNet | null => (epicName('castNet') ? (W.D.epics.castNet as CastNet) : null);

/** A small trap on the floor, `t` s old; `bit`: on whom it has shut, and when (of `t`). */
export interface Small { K: SmallTrap; x: number; y: number; t: number; cast: number; bit: { m: Mon; at: number; /** it held it: it goes with its foot, and is gone when that is free (BACKLOG 309) */ held?: boolean } | null }
/** One of 追星's arrows: where, which way it goes (radians on the floor), px left; `was`: where it has been, the last first (its tail). */
export interface ChaseStar { E: StarChaser; H: MeleeHit; x: number; y: number; z: number; dir: number; left: number; t: number; x0: number; src: string; cast: number; hit: Set<Mon>; was: { x: number; y: number }[] }
/** A net thrown: over what, whom it has caught, when (game time). */
export interface Net { x: number; y: number; r: number; ry: number; at: number; on: Mon[] }
const S = { small: [] as Small[], stars: [] as ChaseStar[], nets: [] as Net[], /** the 蓄力射击 that has driven in all that sticks */ deep: -1 };
/** How long a small one is seen shut on nobody it holds, a net on the floor, s. */
export const SMALL_SHUT = 0.3, NET_SEEN = 0.5;
/** How many places of its way an arrow keeps. */
const TAIL = 12;
/** A new run, another room, another class or branch: none of it. */
export function resetHunterGear(): void { S.small = []; S.stars = []; S.nets = []; S.deep = -1; }
export const smallNow = (): readonly Small[] => S.small;
export const starsNow = (): readonly ChaseStar[] => S.stars;
export const netsNow = (): readonly Net[] => S.nets;

const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && statusOf(m) !== 'inv';
/** Held `time` s (an elite less); one held longer already stays so. */
function hold(m: Mon, time: number, src: string): void { const f = m.fx?.bind, left = f ? f.time - f.age : 0; if (afflict(m, 'bind', src, time) && m.fx?.bind) m.fx.bind.time = Math.max(m.fx.bind.time, left); }

// ---- 灰林猎人 5 件
/** An arrow of a 箭雨 (`cast`) has come down at (`x`, `y`). */
export function leaveSmall(x: number, y: number, cast: number): void { const K = smallOf(); if (K) S.small.push({ K, x, y: clamp(y, ROOM.top, ROOM.bot), t: 0, cast, bit: null }); }
export const smallArmed = (q: Small): boolean => !q.bit && q.t >= q.K.set;
const HELD_NOT = ['air', 'down', 'getup', 'seated', 'pause'];
function smallTick(dt: number): void {
  if (!S.small.length) return; const name = W.D.sets.greyWoods.name, big = extraBig();
  for (const q of S.small) {
    q.t += dt; if (!smallArmed(q)) continue; let on: Mon | null = null, d0 = Infinity;
    for (const m of W.ents) if (there(m) && m.z <= 0 && !HELD_NOT.includes(m.state)) { const d = Math.hypot(m.x - q.x, m.y - q.y), r = q.K.reach * big + (tierOf(m) === 'mob' ? 0 : Math.max(0, m.w / 2 - q.K.reach)); if (d <= r && d < d0) { d0 = d; on = m; } }
    if (!on || !extraHit(on, { ...q.K.hit, quick: true, trails: true }, q.x, name, q.cast)) continue; q.bit = { m: on, at: q.t }; if (!on.dead) hold(on, q.K.hold, name); q.bit.held = has(on, 'bind'); sfx('trapSnap');
  }
  S.small = S.small.filter((q) => (q.bit ? (q.bit.held ? !q.bit.m.dead && !q.bit.m.remove && has(q.bit.m, 'bind') : q.t - q.bit.at < SMALL_SHUT) : q.t < q.K.time));
}

// ---- 追星
/** The release of a 蓄力射击 with it in hand: no blow of its own, the arrows instead (logic/draw.ts). */
export type StarMove = MoveSpec & { stars?: { E: StarChaser; H: MeleeHit } };
/** The moment they are off: fanned out if there is a 猎物 to come together on, else nearly side by side. */
export function starsStep(e: Hero, d: MoveSpec, t: number): void {
  const Q = (d as StarMove).stars; if (!Q || t < Q.H.t || e.hitDone.has(-1)) return; e.hitDone.add(-1); const { E, H } = Q, m = preyNow()?.m, rad = Math.PI / 180, round = E.speed / (E.turn * rad), fan = m ? Math.min(E.fan * rad, 0.9 * Math.asin(Math.min(1, Math.hypot(m.x - e.x, m.y - e.y) / (2 * round))) /* no wider than they can come together again by the time they are there */) : E.plain * rad, on = e.face > 0 ? 0 : Math.PI;
  for (let i = 0; i < E.n; i++) S.stars.push({ E, H, x: e.x + e.face * 14, y: e.y, z: e.z + 26, dir: on + e.face * (i - (E.n - 1) / 2) * fan, left: E.range * bigOf(e), t: 0, x0: e.x, src: e.mkey ?? 'other', cast: e.cast, hit: new Set(), was: [] });
  recordEpicFx(epicName('starChaser')!); shake(3); sfx('bowBig'); sfx('star');
}
/** The short way round from `a` to `b`, radians. */
const turn = (a: number, b: number): number => { const d = (b - a) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
function fly(p: ChaseStar, h: Hero, dt: number): void {
  const E = p.E, m = preyNow()?.m; p.t += dt; if (m && there(m) && !p.hit.has(m)) { const most = ((E.turn * Math.PI) / 180) * dt; p.dir += clamp(turn(p.dir, Math.atan2(m.y - p.y, m.x - p.x)), -most, most); }
  p.was.unshift({ x: p.x, y: p.y }); if (p.was.length > TAIL) p.was.pop();
  const go = Math.min(E.speed * dt, p.left), x0 = p.x, back = Math.cos(p.dir) < 0 ? -1 : 1; p.left -= go; p.x += Math.cos(p.dir) * go; p.y = clamp(p.y + Math.sin(p.dir) * go, ROOM.top, ROOM.bot); // (along the wall till it has turned)
  const lo = Math.min(x0, p.x), hi = Math.max(x0, p.x); dbgPush(lo, hi, p.y, E.depth, 0, E.top, 0, 0.04);
  for (const o of [...W.ents].filter((q) => !p.hit.has(q) && !q.dead && !q.remove && q.state !== 'spawn' && strikable(q) && q.x + q.w / 2 >= lo && q.x - q.w / 2 <= hi && Math.abs(q.y - p.y) < E.depth && q.z < E.top).sort((a, b) => Math.abs(a.x - x0) - Math.abs(b.x - x0))) {
    p.hit.add(o); const { t: _t, box: _b, drive, ...H } = p.H, first = !S.stars.some((q) => q !== p && q.cast === p.cast && q.hit.size); // the game stops at the first of them all
    if (!hitTarget(h, o, { ...H, arrow: true, ...(first && p.hit.size === 1 ? {} : { stop: 0, shake: 0 }) }, p.x - back * 40, p.src, p.cast)) continue;
    burst(p.x, p.y, p.z, 4, '#fff6d8', 80, 0.22, 2); sfx('stick'); if (drive && S.deep !== p.cast && driveIn(h, o, p.cast)) S.deep = p.cast;
  }
  if (game.choice && strikeSpots((q) => q.x + q.w / 2 >= lo && q.x - q.w / 2 <= hi && Math.abs(q.y - p.y) < E.depth && q.z <= E.top && Math.abs(q.x - p.x0) - q.w / 2 <= ENDINGS.choice.near, { heavy: p.H.heavy, cast: p.cast, key: p.src })) p.left = 0;
  if (p.x < 4 || p.x > ROOM.w - 4) p.left = 0;
}

// ---- 罗网
/** A 捕兽夹 of his (move `src`, `cast`), `big` × its size, has shut on `m`: round `m`. */
export function castNet(m: Mon, big: number, src: string, cast: number): void {
  const N = netOf(), h = W.hero; if (!N || !h) return; const { x, y } = m, r = N.r * big, z = { x, y, rx: r, ry: r * N.yScale }, on = W.ents.filter((o) => o !== m && there(o) && tierOf(o) !== 'boss' && o.z <= 0 && inEllipse(z, o.x, o.y));
  S.nets.push({ x, y, r, ry: z.ry, at: game.atime, on }); recordEpicFx(epicName('castNet')!); dbgPush(x - r, x + r, y, z.ry, 0, 30, 0, 0.25); sfx('netPull'); dust(x + rnd(-8, 8), y, 3);
  if (tierOf(m) !== 'mob' && there(m)) hitTarget(h, m, { ...N.hit, trap: true }, x, src, cast); // too big for it: the net comes down on it alone, a blow and no more (BACKLOG 309)
  for (const o of on) if (hitTarget(h, o, { ...N.hit, trap: true }, x, src, cast) && !o.dead) hold(o, N.hold, src);
}

/** Each step (game time), whatever he is at (logic/hero.ts). */
export function hunterGearTick(h: Hero, dt: number): void {
  if (S.nets.length) S.nets = S.nets.filter((q) => game.atime - q.at < NET_SEEN || q.on.some((m) => !m.dead && !m.remove && has(m, 'bind')));
  if (h.dead) { S.stars = []; return; }
  smallTick(dt); if (S.stars.length) { for (const p of S.stars) fly(p, h, dt); S.stars = S.stars.filter((p) => p.left > 1e-6); }
}
