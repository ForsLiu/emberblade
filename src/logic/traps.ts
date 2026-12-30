// The 刺客's traps and 箭雨 (BACKLOG 285, SPEC M10 总表, docs/CLASS.md 陷阱的规矩): a trap lies on the floor till somebody treads on it, any number of them, and goes by itself after a while; nothing
// sees it, strikes it or is in its way, the hero least of all. 爆炸陷阱 (BACKLOG 296) goes up a moment after, and with it every other near by, one after another; by a 营火 (logic/hunterArts.ts) one that has gone off is laid
// again. Left behind with the room. And a handful of arrows straight up, down where most of them stand. Any other class: nothing.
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
import { fireBy } from './hunterArts'; import { boonLink } from './boonKnife';
import { chaseRain, chaseSpec } from './chase';
import { castNet, kickDone, kickOf, leaveSmall } from './hunterGear';
import { bigOf, rangeK } from './pace';
import { branchTally } from './stats';
import { inEllipse } from './zones';
import { roomX } from './physics';
import { TWIN, twinPlace } from './twinShade';
import { statusOf } from './status';
import { dropAt } from './weather';
import type { HitSpec, MoveSpec, TrapSpec } from './data';
import type { ArrowsProj, Hero, Mon } from './types';

/** One on the floor: `t` s since it was laid; `bit`: whom it has shut on and when (of `t`). */
export interface Trap { S: TrapSpec; x: number; y: number; t: number; /** which way it was pushed out (the drawing) */ dir: number; big: number; src: string; cast: number; bit: { m: Mon; at: number; /** it was the 猎物 */ prey: boolean } | null; /** s until it goes off: trodden on, or caught by another's going up (BACKLOG 296) */ lit?: number; gone?: true;
  /** 围猎 (BACKLOG 299): on its way through the air at `m` from where it lay, `t` s of `fly`; it is no fire's to lay again */ leap?: { m: Mon; x0: number; y0: number; t: number; fly: number; /** a 营火 has laid another in its place: it does not come down to lie as well */ laid: boolean }; /** 诱饵 3 件 (BACKLOG 302): kicked, on its way along the floor from `x0` to `x1`, `t` s of `fly` */ slide?: { x0: number; x1: number; t: number; fly: number }; /** 终猎's: gone afterwards, whether it caught anybody or not */ last?: true }
/** One gone up, for the drawing: where, how wide, when (game time). */
export interface Boom { x: number; y: number; r: number; ry: number; at: number }
const S = { all: [] as Trap[], /** to be laid again by a fire: in so many s */ again: [] as { q: Trap; left: number }[], booms: [] as Boom[], /** 捕兽夹 终猎 set off with nobody near (BACKLOG 299) */ pops: [] as { x: number; y: number; at: number }[], was: new Map<Mon, { x: number; y: number }>(), /** where his own feet were a step ago */ foot: null as { x: number; y: number } | null };
/** Shut on nobody it can hold (a boss, somebody it killed) it is still seen this long, s. */
export const SHUT = 0.45;
/** Farther than this in one step nobody has walked: it was somewhere else (时之残影, 夜魇), px. */
const LEAP = 40;
/** A new run, another room, 一键复位, another class: none. */
export function resetTraps(): void { S.all = []; S.again = []; S.booms = []; S.pops = []; S.was = new Map(); S.foot = null; }
export const trapsNow = (): readonly Trap[] => S.all;
/** How long one gone up is drawn, s; those of now. */
export const BOOM = 0.45;
/** … and those of 终猎 that shut on nothing, how long they are drawn, s. */
export const POP = 0.45;
export const popsNow = (): readonly { x: number; y: number; at: number }[] => S.pops;
export const boomsNow = (): readonly Boom[] => S.booms;
/** Those by a fire on their way back, and in how many s (the drawing, the tests). */
export const trapsBack = (): readonly { q: Trap; left: number }[] => S.again;
/** Open, and nobody in it yet. */
export const armed = (q: Trap): boolean => !q.bit && !q.leap && !q.slide && q.lit === undefined && q.t >= q.S.set;

/** The moment of a move with `trap`: it lies in front of him, or as near as the wall or a shut door leaves room for. */
export function trapStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.trap; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  const at = (dx: number): number => { const x = roomX(e.x + e.face * dx); return game.doorOpen ? x : Math.min(x, DOOR_STOP); }, lay = (x: number): void => { S.all.push({ S: K, x, y: clamp(e.y, ROOM.top, ROOM.bot), t: 0, dir: e.face, big: bigOf(e), src: e.mkey ?? 'other', cast: e.cast, bit: null }); }, x = at(K.ahead); lay(x);
  const two = chaseSpec()?.apart; if (two) { const far = at(K.ahead + two); lay(Math.abs(far - x) >= two / 2 ? far : roomX(x - e.face * two)); } // 围猎 (BACKLOG 299): another beyond it; no room there: on his side of it
  const T = twinPlace(); if (T) { const at = roomX(T.x + T.face * K.ahead); S.all.push({ S: { ...K, ...(K.mult ? { mult: K.mult * T.k } : {}), ...(K.blast ? { blast: { ...K.blast, mult: K.blast.mult! * T.k } } : {}) }, x: game.doorOpen ? at : Math.min(at, DOOR_STOP), y: clamp(T.y, ROOM.top, ROOM.bot), t: 0, dir: T.face, big: bigOf(e), src: TWIN, cast: e.cast, bit: null }); } // 影缚 (BACKLOG 297)
  dust(e.x + e.face * K.ahead, e.y, 3); sfx('trapSet');
}
/** One of 艾薇's (训练场, BACKLOG 290): out at (x, y) and open already, the hero's own in all else. */
export function lendTrap(h: Hero, x: number, y: number): void {
  const K = skillSpec('beartrap')?.trap; if (K) S.all.push({ S: K, x, y, t: K.set, dir: h.face, big: 1, src: 'beartrap', cast: -1, bit: null });
}
// ---- 围猎 (BACKLOG 299, logic/chase.ts)
/** A 捕兽夹 of his at (`x`, `y`), laid by no move. */
function snare(h: Hero, x: number, y: number): Trap | null { const K = skillSpec('beartrap')?.trap; return K ? { S: K, x: roomX(x), y: clamp(y, ROOM.top, ROOM.bot), t: 0, dir: h.face, big: rangeK('beartrap'), src: 'beartrap', cast: h.cast, bit: null } : null; }
export function layTrap(h: Hero, x: number, y: number): void { const q = snare(h, x, y); if (q) { S.all.push(q); sfx('trapSet'); } }
/** … up from under `m`'s feet and shut on it at once. */
export function biteAt(h: Hero, m: Mon): void { const q = snare(h, m.x, m.y); if (q) { q.t = q.S.set; S.all.push(q); shuts(q, m); } }
/** Up and at `m`, there in `fly` s; by a 营火 another lies in its place at once. */
export function leapAt(q: Trap, m: Mon, fly: number): void { const laid = !!fireBy(q.x, q.y); if (laid) laidAgain(q); q.leap = { m, x0: q.x, y0: q.y, t: 0, fly, laid }; sfx('trapLeap'); }
/** One step of its way: there, it goes off. Whom it was after fallen, gone or not to be struck by then: it comes down where it is and lies open. */
function flies(q: Trap, dt: number): void {
  const L = q.leap!, m = L.m, u = Math.min(1, (L.t += dt) / L.fly); if (m.dead || m.remove) { q.leap = undefined; if (L.laid) q.gone = true; return; }
  q.x = roomX(L.x0 + (m.x - L.x0) * u); q.y = clamp(L.y0 + (m.y - L.y0) * u, ROOM.top, ROOM.bot); if (u < 1 - 1e-9) return;
  if (statusOf(m) !== 'inv') { if (q.S.blast) goesOff(q); else shuts(q, m); } q.leap = undefined; if (L.laid && !q.bit) q.gone = true;
}
/** 终猎: every one that has not shut goes off where it is, `run` px farther from `x` a second later. */
export function allOff(x: number, run: number): void { for (const q of S.all) if (!q.bit && !q.gone) { q.leap = undefined; q.slide = undefined; q.last = true; q.lit = Math.min(q.lit ?? Infinity, Math.abs(q.x - x) / run); } }

// ---- 诱饵 3 件 (BACKLOG 302, logic/hunterGear.ts)
/** A 前滚翻 has gone from `from` to where he is: every open one on its way goes on ahead of him, no farther than the wall or a shut door. */
function kicks(h: Hero, from: { x: number; y: number } | null): void {
  const K = kickOf(); if (!K || !from || h.state !== 'move' || h.mkey !== 'roll' || h.z > 0 || Math.hypot(h.x - from.x, h.y - from.y) > LEAP) return; let any = false;
  for (const q of S.all) { if (!armed(q) || passes(from, h, q.x, q.y) > K.near) continue; const x = roomX(q.x + h.face * K.dist); q.slide = { x0: q.x, x1: game.doorOpen ? x : Math.min(x, Math.max(q.x, DOOR_STOP)), t: 0, fly: K.fly }; q.dir = h.face; any = true; }
  if (any) { kickDone(); dust(h.x + h.face * 8, h.y, 4); sfx('trapLeap'); }
}
/** One step of its way: it goes off on the first it meets, on their feet or not; none: it lies open where it stops. */
function slides(q: Trap, dt: number): void {
  const L = q.slide!, a = { x: q.x, y: q.y }, u = Math.min(1, (L.t += dt) / L.fly); q.x = L.x0 + (L.x1 - L.x0) * (1 - (1 - u) ** 2);
  const m = W.ents.filter((e) => !e.dead && !e.remove && e.z < SKID && !inert(e.kind) && !['spawn', 'seated', 'pause'].includes(e.state) && statusOf(e) !== 'inv' && passes(a, q, e.x, e.y) <= near(q, e)).sort((e, o) => Math.abs(e.x - a.x) - Math.abs(o.x - a.x))[0];
  if (m) { q.x = clamp(m.x, Math.min(a.x, q.x), Math.max(a.x, q.x)); q.slide = undefined; if (q.S.blast) goesOff(q); else shuts(q, m); } else if (u >= 1) q.slide = undefined;
}
/** Higher off the floor than this one passes over them, px. */
const SKID = 16;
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
  const h = W.hero, from = S.foot; S.foot = h ? { x: h.x, y: h.y } : null; if (h && S.all.length) kicks(h, from);
  backAgain(dt); if (S.pops.length) S.pops = S.pops.filter((b) => game.atime - b.at < POP); if (S.booms.length) S.booms = S.booms.filter((b) => game.atime - b.at < BOOM); if (!S.all.length) { if (S.was.size) S.was.clear(); return; }
  for (const q of [...S.all]) {
    q.t += dt; if (q.leap) { flies(q, dt); continue; } if (q.slide) { slides(q, dt); continue; } if (q.lit !== undefined) { if ((q.lit -= dt) <= 1e-9) goesOff(q); continue; } if (!armed(q)) continue; let on: Mon | null = null, d0 = Infinity;
    for (const m of W.ents) {
      if (!treads(m)) continue; const p = S.was.get(m), from = p && Math.hypot(m.x - p.x, m.y - p.y) <= LEAP ? p : m, d = passes(from, m, q.x, q.y); if (d <= near(q, m) && d < d0) { d0 = d; on = m; }
    }
    if (on) { if (q.S.blast) light(q, q.S.fuse!); else shuts(q, on); boonLink(q, on); /* 连环 (BACKLOG 303) */ }
  }
  S.was = new Map(W.ents.filter(treads).map((m) => [m, { x: m.x, y: m.y }]));
  S.all = S.all.filter((q) => !q.gone && (q.bit ? q.t - q.bit.at < SHUT || holds(q) : !!q.leap || !!q.slide || q.lit !== undefined || q.t < q.S.time));
}
/** Still on the foot of whom it shut on. */
export const holds = (q: Trap): boolean => !!q.bit && !q.bit.m.dead && !q.bit.m.remove && has(q.bit.m, 'bind');
/** One blow of trap `q` on `m`, not his own hand's (nobody turns to him for it), harder on the 猎物, in whom all that sticks goes in deep (BACKLOG 289). True: it landed. */
function strikes(q: Trap, m: Mon, spec: HitSpec): boolean {
  const h = W.hero, k = trapK(m, q.src); if (!h || !hitTarget(h, m, { ...spec, mult: (spec.mult ?? 1) * k, trap: true }, q.x, q.src, q.cast)) return false; if (isPrey(m) && k > 1) pinDeep(h, m, q.cast); return true;
}
/** It has gone off: counted; by a fire it is laid again in a while (BACKLOG 296). */
function spent(q: Trap): void { branchTally.traps++; const F = q.leap ? null : fireBy(q.x, q.y); if (F) S.again.push({ q, left: F.again }); }
/** Shut: one heavy blow, and a small one stays where it is. */
function shuts(q: Trap, m: Mon): void {
  const prey = isPrey(m); if (!strikes(q, m, q.S)) return; q.bit = { m, at: q.t, prey }; spent(q);
  if (!m.dead) afflict(m, 'bind', q.src, q.S.hold); dbgPush(q.x - q.S.reach * q.big, q.x + q.S.reach * q.big, q.y, q.S.reach * q.big, 0, 10, 0, 0.2);
  for (let i = 0; i < 9; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-6, 6), y: q.y, z: rnd(2, 8), vx: rnd(-110, 110), vz: rnd(60, 190), life: 0.3, max: 0.3, size: 2, col: i % 3 ? '#b9c0cc' : '#ffd36b', g: 520 });
  shake(3); sfx('trapSnap'); castNet(m, q.big, q.src, q.cast); // 罗网 (BACKLOG 302)
}

// ---- 爆炸陷阱 (BACKLOG 296)
/** `secs` more and it goes off, whoever is on it by then. */
function light(q: Trap, secs: number): void { q.lit = secs; sfx('fuse'); for (let i = 0; i < 4; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-2, 2), y: q.y, z: rnd(6, 10), vx: rnd(-40, 40), vz: rnd(50, 120), life: 0.25, max: 0.25, size: 2, col: i % 2 ? '#fff1a8' : '#ff9a3a', g: 300 }); }
/** How far a 捕兽夹 set off by another jumps for somebody's leg, px. */
const reachOf = (q: Trap): number => (q.S.leap ?? q.S.reach) * q.big;
/** Its time is up. A 爆炸陷阱: everybody round it, up in the air, and every open trap it reaches is lit in its turn (so twenty in a row go up over as many steps, none inside another). A 捕兽夹 one of those has caught: it shuts on
 * the nearest within its leap, on their feet or not; nobody there: it lies open as it was. */
function goesOff(q: Trap): void {
  q.lit = undefined; const B = q.S.blast; if (!B) { const on = W.ents.filter((m) => !m.dead && !m.remove && !inert(m.kind) && m.state !== 'spawn' && statusOf(m) !== 'inv' && Math.hypot(m.x - q.x, m.y - q.y) - m.w / 2 <= reachOf(q)).sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0]; if (on) shuts(q, on); if (q.last && !q.bit) { q.gone = true; branchTally.traps++; S.pops.push({ x: q.x, y: q.y, at: game.atime }); dust(q.x, q.y, 3); sfx('trapSnap'); } return; }
  q.gone = true; const r = B.r * q.big, ry = r * B.yScale; blast(q, B, { big: q.big, src: q.src, cast: q.cast, own: false, by: (m, s) => strikes(q, m, s) }); spent(q); S.booms.push({ x: q.x, y: q.y, r, ry, at: game.atime });
  for (const o of S.all) if (o !== q && armed(o) && inEllipse({ x: q.x, y: q.y, rx: r, ry }, o.x, o.y)) light(o, q.S.chain!);
  for (let i = 0; i < 14; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-6, 6), y: q.y, z: rnd(2, 12), vx: rnd(-190, 190), vz: rnd(90, 290), life: 0.55, max: 0.55, size: i % 3 ? 3 : 4, col: i % 3 === 0 ? '#b5663a' : i % 3 === 1 ? '#7a3f26' : '#ff9a3a', g: 520 });
  dust(q.x, q.y, 6); shake(4); sfx('trapBlast');
}
/** By a fire, a while after it went off: another in its place, as if just laid; the fire out before that: none. */
function backAgain(dt: number): void {
  if (!S.again.length) return;
  S.again = S.again.filter((a) => { if (!fireBy(a.q.x, a.q.y)) return false; if ((a.left -= dt) > 1e-9) return true; laidAgain(a.q); return false; });
}
/** Another in its place, seen and heard. */
function laidAgain(q: Trap): void {
  S.all.push({ S: q.S, x: q.x, y: q.y, t: 0, dir: q.dir, big: q.big, src: q.src, cast: q.cast, bit: null }); sfx('trapSet');
  for (let i = 0; i < 8; i++) W.parts.push({ t: 'spark', x: q.x + rnd(-7, 7), y: q.y, z: rnd(2, 6), vx: rnd(-30, 30), vz: rnd(50, 120), life: 0.4, max: 0.4, size: 2, col: i % 2 ? '#ffe9a8' : '#ff9a3a', g: 160 });
}

/** The moment of a move with `rainOf`: they are up, over where most of the enemies ahead stand. */
export function arrowsStep(e: Hero, d: MoveSpec, t: number): void {
  const R = d.rainOf; if (!R || t < R.t || e.hitDone.has(-1)) return; e.hitDone.add(-1);
  const big = bigOf(e), w = R.wide / 2, { x, y } = crowdSpot(e, { near: R.near + w, far: R.far - w, plain: R.plain, see: R.far }, w * big, (R.deep + R.hit.r * R.hit.yScale) * big);
  W.projs.push({ isProj: true, k: 'arrows', x, y, from: e.x, face: e.face, t: 0, src: e.mkey ?? 'other', cast: e.cast, big, R, n: 0, on: new Set() }); sfx('bow');
  const T = twinPlace(); if (T) { const p = crowdSpot({ ...e, ...T } as Hero, { near: R.near + w, far: R.far - w, plain: R.plain, see: R.far }, w * big, (R.deep + R.hit.r * R.hit.yScale) * big); W.projs.push({ isProj: true, k: 'arrows', x: p.x, y: p.y, from: T.x, face: T.face, t: 0, src: TWIN, cast: e.cast, big, R: { ...R, hit: { ...R.hit, mult: R.hit.mult! * T.k } }, n: 0, on: new Set(), shade: true }); } // 影缚 (BACKLOG 297)
}
/** Where the `i`th comes down, and when. */
export const arrowAt = (p: ArrowsProj, i: number): { x: number; y: number; at: number } => dropAt({ x: p.x, y: p.y, big: p.big, R: { ...p.R, r: p.R.hit.r } }, i);
/** How long one that struck nobody stands in the floor, s (the drawing). */
export const STANDS = 0.6;
/** One after another they come down; each stays in whom it strikes, who looks round for him who shot it. */
export function updateArrows(p: ArrowsProj): void {
  const R = p.R, h = W.hero; if (p.t >= R.time + STANDS || !h) p.dead = true; if (!h) return;
  let over = false; while (p.n < R.n && p.t >= arrowAt(p, p.n).at - 1e-9) {
    const i = p.n++, q = arrowAt(p, i); if (p.n === R.n && !p.shade) over = true; dust(q.x, q.y, 2); sfx('stick'); if (!p.shade) leaveSmall(q.x, q.y, p.cast); // 灰林猎人 5 件 (BACKLOG 302)
    if (blast(q, R.hit, { big: p.big, src: p.src, cast: p.cast, ...(p.shade ? { own: false } : {}), by: (m, s) => { const got = p.shade ? hitTarget({ team: 0 }, m, { ...s, shade: true, quick: true }, p.from, p.src, p.cast) : hitTarget(h, m, { ...s, arrow: true }, p.from, p.src, p.cast); if (got && !m.dead && !p.shade) stickIn(m, 1, true); return got; } })) p.on.add(i);
  } if (over) chaseRain(h); // 围猎 (BACKLOG 299)
}
