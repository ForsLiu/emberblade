// 影步 and 锁链钩 (BACKLOG 284, SPEC M10 总表, docs/CLASS.md 影舞者): behind the nearest in front in one step; a hook on a chain that hauls a small one over, or him to whoever will not be hauled.
// 影印 (BACKLOG 287): one left on the floor; pressed again he is back on it, and it is where he was.
// In 影舞者's own gear (BACKLOG 300, logic/ravenGear.ts): the hook through a whole row (鸦羽 5 件), two 影印 at once (断链 3 件).
// logic/hero.ts moveStep asks here in every step of a move with `slip`, `hook` or `imprint`; the numbers are the skill's own.
import { game, save, sfx, W } from './state';
import { knows } from './absorb';
import { clamp } from './util';
import { dbgPush, dust, shake } from './fx';
import { DOOR_STOP, ROOM } from './consts';
import { roomX } from './physics';
import { bigOf } from './pace';
import { hitTarget } from './combat';
import { strikable } from './props';
import { strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { tierOf } from './afflict';
import { skillSpec } from './branch';
import { atItsBack, backStep, facePast, twisted } from './back';
import { farDone, markCap, resetRavenGear, rowDone, rowOf } from './ravenGear';
import { blast } from './blast'; import { boonLeft } from './boonKnife';
import { skillCd } from './sets';
import { resetTwin, twinHook, twinNow, twinSnap, twinSwap } from './twinShade';
import { resetChain } from './chain'; import { resetDecoy } from './decoy';
import { branchTally } from './stats';
import type { HookRow, MoveSpec } from './data';
import type { Hero, Mon } from './types';

/** `hitDone` of a 影步 that has been taken. */
const TAKEN = -99;
/** How far off the ends of the room the hook stops, px; where it leaves his hand, px in front and up. */
const WALL = 4, HAND = { x: 14, z: 24 };
/** The hook out: its point now; whom it holds, since when (of the move's clock), from where they are hauled; `gone`: when it met nobody or something that is not hauled. */
interface Hook { cast: number; x0: number; x: number; m: Mon | null; at: number; /** the move's own length, and from when another may follow, s */ dur: number; cancel: number; self: boolean; from: { x: number; y: number }; /** where a small one is hauled to, if not before him (影缚, BACKLOG 297) */ mid: number | null; gone: number | null; /** 鸦羽 5 件: whom it has gone through, those it has a hold of (from where they are hauled); they are turned round already */ row: { R: HookRow; met: Set<Mon>; on: { m: Mon; x: number; y: number }[]; turned: boolean } | null }
const none = (): Hook => ({ cast: -1, x0: 0, x: 0, m: null, at: 0, dur: 0, cancel: 0, self: false, from: { x: 0, y: 0 }, mid: null, gone: null, row: null });
let H = none();
/** The last 影步, from where to where (the drawing). */
let went: { x0: number; y0: number; x1: number; y1: number; cast: number } | null = null;
/** 影印 (BACKLOG 287): the one on the floor. */
export interface Imprint { x: number; y: number; left: number; of: number; face: number; /** game time it was left */ born: number }
type Hooks = NonNullable<MoveSpec['hook']>;
/** The jump under way or just over: from where to where, whose cast; when he was there. */
export interface Leap { x0: number; y0: number; x1: number; y1: number; face: number; cast: number; at: number | null; /** the one he goes back on; null: to where his shadow stands */ to: Imprint | null }
const I = { marks: [] as Imprint[], leap: null as Leap | null };
/** A new run, a new room, another branch: nothing left on the floor. */
export function resetShade(): void { H = none(); went = null; I.marks = []; I.leap = null; resetRavenGear(); resetChain(); resetDecoy(); resetTwin(); }
export const slipped = (h: Hero): typeof went => (went && went.cast === h.cast ? went : null);
/** The hook under way, null: none. */
export const hookNow = (h: Hero): Readonly<Hook> | null => (h.state === 'move' && h.move?.hook && H.cast === h.cast ? H : null);
/** The hook has just set him down behind whoever it would not haul (鸦羽 5 件). */
export const hookedBehind = (h: Hero): boolean => !!H.row && H.self && H.gone !== null && H.cast === h.cast;
const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn';

/** Where he stands `gap` px from `m`'s back. A wall there: right up against it; in a shut doorway, where he cannot go: before it, on this side. */
const atBackX = (m: Mon, gap: number): number => Math.min(roomX(m.x - m.face * (m.w / 2 + gap)), game.doorOpen ? ROOM.w : DOOR_STOP);
/** He has just come to stand there: his face to it, and it has seen him go past. */
function atBack(e: Hero, m: Mon): void { if ((e.x - m.x) * m.face > W.D.moves.assassin.turn.near) e.face = -m.face; else { e.face = m.face; atItsBack(e, m); } }
/** 影步: at its moment he is behind the nearest in front, or a way on. Its blow follows as the move's hit, if there is anybody. */
export function slipStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.slip; if (!K || t < K.t || e.hitDone.has(TAKEN)) return; e.hitDone.add(TAKEN);
  const big = bigOf(e), x0 = e.x, y0 = e.y, near = W.D.moves.assassin.turn.near;
  const m = W.ents.filter((q) => there(q) && q.kind !== 'prop' && (q.x - e.x) * e.face > -near && Math.abs(q.x - e.x) - q.w / 2 <= K.reach * big && Math.abs(q.y - e.y) <= K.depth * big).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0];
  e.vx = 0; e.vy = 0;
  if (m) { e.x = atBackX(m, K.gap); e.y = clamp(m.y, ROOM.top, ROOM.bot); atBack(e, m); }
  else { e.x = roomX(e.x + e.face * K.plain * big); e.hitDone.add(0); }
  twinSnap(e, m ?? null); /* 影缚 (BACKLOG 297): it is before that one in the same moment */ went = { x0, y0, x1: e.x, y1: e.y, cast: e.cast }; dust(x0, y0, 5); dust(e.x, e.y, 5); sfx('slip');
}

/** It has met nobody to haul: the move is no longer than its own. */
function back(e: Hero, d: MoveSpec, t: number): void { H.gone = t; if (d.dur > H.dur) e.move = { ...d, dur: Math.max(H.dur, t), cancel: H.cancel }; }
/** A small one that can be moved comes to him; anybody else he goes to. */
const hauled = (m: Mon): boolean => tierOf(m) === 'mob' && m.kind !== 'dummy' && m.km !== 0;
/** 锁链钩: out along the row to the first it meets, then whoever is the lighter over to the other. */
export function hookStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.hook; if (!K || t < K.t) return;
  if (H.cast !== e.cast) { const x = e.x + e.face * HAND.x; H = { ...none(), cast: e.cast, x0: x, x, dur: d.dur, cancel: d.cancel, row: ((R) => R && { R, met: new Set<Mon>(), on: [], turned: false })(rowOf()) }; sfx('chain'); const over = t + (K.range * bigOf(e)) / K.speed + K.drag; if (over > d.dur) { e.move = { ...d, dur: over }; return; } } // (so far that it takes longer than the move)
  if (H.row) { if (H.m) rowHaul(e, K, t, H.row); else if (H.gone === null) rowStep(e, d, K, t, H.row); return; }
  if (H.m) { haul(e, K, t); return; } if (H.gone !== null) return;
  const x0 = H.x, end = clamp(H.x0 + e.face * K.range * bigOf(e), WALL, ROOM.w - WALL), far = H.x0 + e.face * K.speed * (t - K.t); H.x = e.face > 0 ? Math.min(far, end) : Math.max(far, end);
  const from = x0 === H.x0 ? e.x : x0, lo = Math.min(from, H.x), hi = Math.max(from, H.x); dbgPush(lo, hi, e.y, K.depth, 0, K.top, 0, 0.04); // (whoever stands right in him too)
  const m = W.ents.filter((q) => there(q) && strikable(q) && q.x + q.w / 2 >= lo && q.x - q.w / 2 <= hi && Math.abs(q.y - e.y) < K.depth && q.z < K.top).sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from))[0];
  if (m) {
    H.x = m.x; if (!hitTarget(e, m, K, e.x, e.mkey ?? 'other', e.cast) || m.dead || m.kind === 'prop' || ((H.mid = twinHook(e, m, K)), m.dead)) { back(e, d, t); return; }
    Object.assign(H, { m, at: t, self: !hauled(m), from: { x: m.x, y: m.y } }); if (H.self) { H.from = { x: e.x, y: e.y }; dust(e.x, e.y, 6); } shake(2);
    e.move = { ...d, dur: Math.max(H.dur, t + K.drag), cancel: Math.max(d.cancel, t + K.drag) }; return; // his hands are free once it is over
  }
  if (strikeSpots((q) => q.x + q.w / 2 >= lo && q.x - q.w / 2 <= hi && Math.abs(q.y - e.y) < K.depth && q.z <= K.top && Math.abs(q.x - e.x) - q.w / 2 <= ENDINGS.choice.near, { heavy: K.heavy, cast: e.cast, key: e.mkey ?? undefined }) || H.x === end) back(e, d, t);
}
/** 鸦羽 5 件: it goes through everybody in its way, to its end or till there is nobody farther on; then all it has a hold of at once. */
function rowStep(e: Hero, d: MoveSpec, K: Hooks, t: number, Q: NonNullable<Hook['row']>): void {
  const x0 = H.x, end = clamp(H.x0 + e.face * K.range * bigOf(e), WALL, ROOM.w - WALL), far = H.x0 + e.face * K.speed * (t - K.t); H.x = e.face > 0 ? Math.min(far, end) : Math.max(far, end);
  const from = x0 === H.x0 ? e.x : x0, lo = Math.min(from, H.x), hi = Math.max(from, H.x); dbgPush(lo, hi, e.y, K.depth, 0, K.top, 0, 0.04);
  const inWay = (q: Mon, a: number, b: number): boolean => !Q.met.has(q) && there(q) && strikable(q) && q.x + q.w / 2 >= a && q.x - q.w / 2 <= b && Math.abs(q.y - e.y) < K.depth && q.z < K.top;
  for (const m of W.ents.filter((q) => inWay(q, lo, hi)).sort((a, b) => Math.abs(a.x - from) - Math.abs(b.x - from))) {
    Q.met.add(m); if (!hitTarget(e, m, K, e.x, e.mkey ?? 'other', e.cast) || m.dead || m.kind === 'prop') continue;
    H.mid = twinHook(e, m, K); if (!m.dead) Q.on.push({ m, x: m.x, y: m.y }); shake(2);
  }
  const spot = strikeSpots((q) => q.x + q.w / 2 >= lo && q.x - q.w / 2 <= hi && Math.abs(q.y - e.y) < K.depth && q.z <= K.top && Math.abs(q.x - e.x) - q.w / 2 <= ENDINGS.choice.near, { heavy: K.heavy, cast: e.cast, key: e.mkey ?? undefined });
  if (Q.on.length && e.move) { const over = K.t + (K.range * bigOf(e)) / K.speed + K.drag; if (e.move.cancel < over) e.move = { ...e.move, dur: Math.max(e.move.dur, over), cancel: over }; } // it has a hold of somebody: no other key lets go of them (review 300)
  if (H.x !== end && !spot && (!Q.on.length || W.ents.some((q) => inWay(q, Math.min(H.x, end), Math.max(H.x, end))))) return;
  Q.on = Q.on.filter((q) => there(q.m)); if (!Q.on.length) { back(e, d, t); return; }
  const near = (l: typeof Q.on): typeof Q.on => l.sort((a, b) => Math.abs(a.m.x - e.x) - Math.abs(b.m.x - e.x)); near(Q.on); const big = Q.on.find((q) => !hauled(q.m)); for (const q of Q.on) { q.x = q.m.x; q.y = q.m.y; }
  Object.assign(H, { m: big?.m ?? Q.on.at(-1)!.m, at: t, self: !!big, from: { x: e.x, y: e.y } }); H.x = H.m!.x; if (big) dust(e.x, e.y, 6);
  e.move = { ...d, dur: Math.max(H.dur, t + K.drag), cancel: Math.max(H.cancel, t + K.drag) };
}
/** All of them over to him, one behind another, turned round on the way; he himself to the back of the first that will not be hauled, and they to where he comes down. */
function rowHaul(e: Hero, K: Hooks, t: number, Q: NonNullable<Hook['row']>): void {
  if (H.gone !== null) return; if (H.self && !there(H.m!)) { H.self = false; H.mid = null; Q.turned = false; } /* and they come round to where he looks */ // (it fell on his way: he stays where he has got to)
  const m = H.m!, u = clamp((t - H.at) / K.drag, 0, 1), k = 1 - (1 - u) * (1 - u), l = Q.on.filter((q) => there(q.m) && hauled(q.m)); if (!H.self && !l.length) { H.gone = t; return; }
  let to = e.x, y = e.y, way = e.face;
  if (H.self) {
    to = atBackX(m, K.stand); y = clamp(m.y, ROOM.top, ROOM.bot); const s = H.from.x - m.x; if ((to - m.x) * s > 0 && Math.abs(to - m.x) > Math.abs(s)) to = H.from.x; // (at its back already, and nearer than that)
    way = Math.sign(m.x - to) || e.face; e.vx = 0; e.vy = 0; e.x = H.from.x + (to - H.from.x) * k; e.y = clamp(H.from.y + (y - H.from.y) * k, ROOM.top, ROOM.bot);
  }
  l.forEach((q, i) => { const x = (H.self ? null : H.mid) ?? to + way * (K.to + Math.min(i, Q.R.most - 1) * Q.R.gap); q.m.vx = 0; q.m.vy = 0; q.m.x = roomX(q.x + (x - q.x) * k); q.m.y = q.y + (y - q.y) * k; });
  if (u >= 0.5 && !Q.turned) { Q.turned = true; for (const q of l) twisted(e, q.m, way, Q.R.stare); }
  H.x = H.self ? m.x : l.at(-1)!.m.x; if (u < 1) return;
  H.gone = t; if (H.self) atBack(e, m); dust(e.x, e.y, 5); for (const q of l) dust(q.m.x, q.m.y, 3); if (H.self || l.length > 1) rowDone();
}
function haul(e: Hero, K: Hooks, t: number): void {
  const m = H.m!, u = clamp((t - H.at) / K.drag, 0, 1), k = 1 - (1 - u) * (1 - u); if (H.gone !== null) return;
  if (m.dead || m.remove) { H.gone = t; return; }
  if (H.self) { // never past where he was: right up to it already, he stays
    const dir = Math.sign(m.x - H.from.x) || e.face, to = m.x - dir * (m.w / 2 + K.stand); e.vx = 0; e.vy = 0;
    if ((to - H.from.x) * dir > 0) e.x = roomX(H.from.x + (to - H.from.x) * k); e.y = clamp(H.from.y + (m.y - H.from.y) * k, ROOM.top, ROOM.bot);
  } else { m.vx = 0; m.vy = 0; m.x = roomX(H.from.x + ((H.mid ?? e.x + e.face * K.to) - H.from.x) * k); m.y = H.from.y + (e.y - H.from.y) * k; }
  H.x = m.x; if (u >= 1) { H.gone = t; dust(H.self ? e.x : m.x, e.y, 5); }
}

/** Every 影印 on the floor, the oldest first. */
export const imprintsNow = (): readonly Readonly<Imprint>[] => I.marks;
/** The one he would jump to: of two (断链 3 件) the farther from him; null: none. */
export const imprintNow = (): Readonly<Imprint> | null => { const h = W.hero, d = (q: Imprint): number => (h ? Math.hypot(q.x - h.x, q.y - h.y) : 0); return I.marks.reduce<Imprint | null>((a, q) => (a && d(a) > d(q) ? a : q), null); };
/** What the HUD shows of it: null for whoever does not know the skill as an 影舞者; `mark` null: none left. */
export const imprintHud = (): { mark: Readonly<Imprint> | null } | null => (save.branch === 'raven' && knows('imprint') ? { mark: imprintNow() } : null);
/** The jump of the move under way (`at` null: he is not there yet). */
export const leaping = (h: Hero): Readonly<Leap> | null => (h.state === 'move' && !!h.move?.imprint && I.leap?.cast === h.cast ? I.leap : null);
/** The last jump, for as long as there has been no other (the drawing). */
export const leapt = (): Readonly<Leap> | null => I.leap;
/** Each step (game time). */
export function shadeTick(h: Hero, dt: number): void { if (I.marks.length) I.marks = h.dead ? [] : I.marks.filter((q) => (q.left -= dt) > 0); }
/** Pressed: with one on the floor the move is the jump back to it, else null, the skill's own, which leaves one. Asked just before that move starts. */
export function imprintJump(h: Hero, d: MoveSpec): MoveSpec | null {
  const K = d.imprint, T = twinNow() /* 影缚 (BACKLOG 297): to where his shadow stands */, to = T ? null : imprintNow(), m = T ?? to; if (!K || !m) return null;
  I.leap = { x0: h.x, y0: h.y, x1: m.x, y1: m.y, face: h.face, cast: h.cast + 1, at: null, to }; return { ...d, dur: K.jump.dur, cancel: K.jump.cancel, inv: K.jump.inv };
}
/** One more on the floor; no room for it: in place of `old`, else of the oldest. */
function leave(x: number, y: number, face: number, of: number, old: Imprint | null = null): void {
  const cap = markCap(); if (old && I.marks.length >= cap) I.marks = I.marks.filter((q) => q !== old); while (I.marks.length >= cap) I.marks.shift(); I.marks.push({ x, y, left: of, of, face, born: game.atime });
}
/** One where somebody fell (无灯巷, BACKLOG 300). */
export function leaveMark(x: number, y: number, face: number): void { leave(x, y, face, skillSpec('imprint')!.imprint!.time); sfx('imprint'); }
/** 影印: at its moment one lies at his feet; or he is back on the one there was, whoever is about it takes the blast, and one lies where he was. */
export function imprintStep(e: Hero, d: MoveSpec, t: number): void {
  const K = d.imprint, L = leaping(e); if (!K || t < (L ? K.jump.t : K.t) || e.hitDone.has(TAKEN)) return; e.hitDone.add(TAKEN); e.vx = 0; e.vy = 0;
  if (!L) { leave(e.x, e.y, e.face, K.time); dust(e.x, e.y, 3); sfx('imprint'); return; }
  const T = twinNow(); Object.assign(L, { ...(T ? { x1: T.x, y1: T.y } : {}), x0: e.x, y0: e.y, face: e.face, at: game.atime }); if (L.to && I.marks.length > 1) farDone(); leave(e.x, e.y, e.face, K.time, L.to ?? (T && I.marks.find((q) => q.x === T.x && q.y === T.y)) ?? null); e.x = L.x1; e.y = L.y1; branchTally.jumps++;
  backStep(e); facePast(e); twinSnap(e, T?.foe); // whom he has gone past stares before the blast could turn it round; and his shadow is where he was (BACKLOG 297)
  const k = e.mkey ?? 'other'; e.cds[k] = twinSwap(k) ?? skillCd(k, skillSpec(k)?.cd ?? 0); dust(e.x, e.y, 5); sfx('leap'); blast(e, K.jump.blast, { big: bigOf(e), src: k, cast: e.cast }); if (L.to) boonLeft(L.x0, L.y0, e.cast); /* 借影 (BACKLOG 303) */
}
