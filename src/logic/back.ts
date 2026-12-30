// 绕到背后 (BACKLOG 281b, SPEC M10 4., docs/CLASS.md 刺客·绕到背后): the 刺客's rules about which way an enemy faces. Going past one in a move made for it leaves it
// staring a moment: it does not turn, a small one or an elite starts nothing either. logic/face.ts turnTo asks here before anything turns. No other class comes in here.
import { game, save, sfx, W } from './state';
import { inert } from './consts';
import { tierOf } from './afflict';
import { loses } from './smoke';
import { inp } from './input';
import { branchTally } from './stats';
import { branchData, takesPassives } from './branch';
import { hookedBehind, leaping } from './shade';
import { boonPast } from './boonKnife'; import { stabUp } from './ravenGear'; import { stareK } from './chain'; import { lured } from './decoy';
import type { KnifeMove } from './knifeSets';
import type { GameData } from './data';
import { turnTo, type Why } from './face';
import type { Actor, Hero, Mon } from './types';

type Turn = GameData['moves']['assassin']['turn'];
const turn = (): Turn | null => (save.cls === 'assassin' ? W.D.moves.assassin.turn : null);
/** The moves that go round an enemy; each skill that does adds its own. */
const ROUND: ReadonlySet<string> = new Set(['roll', 'dash', 'air', 'slipBehind', 'hookChain']);
/** In one of them (影印: only the jump, BACKLOG 287). */
const round = (h: Hero): boolean => h.state === 'move' && !!h.mkey && (ROUND.has(h.mkey) || !!leaping(h) || !!(h.move as KnifeMove | null)?.round /* 灰烬 5 件 (BACKLOG 291) */);
/** … and not yet at the moment another press could take over. */
const going = (h: Hero): boolean => round(h) && !!h.move && h.mt < h.move.cancel;

/** The side of each enemy the hero was last clearly on (1: to its right). */
const sides = new WeakMap<Mon, number>();
/** Where the hero stood about each as the move under way began, and whom it has gone past. */
let began: { h: Hero | null; cast: number; at: Map<Mon, number>; past: Set<Mon>; /** the way held as it began, NaN once let go */ ax: number } = { h: null, cast: -1, at: new Map(), past: new Set(), ax: 0 };
/** -1 or 1, or 0: too close to say. */
const sideOf = (T: Turn, e: Mon, x: number): number => (Math.abs(x - e.x) < T.near ? 0 : Math.sign(x - e.x));

/**
 * Looks which side of every enemy the hero is on, and sets staring whoever a move of ROUND has just gone past. Asked before and after the hero's step:
 * a move may carry him in the step itself or after it, and be over in the next.
 */
export function backStep(h: Hero): void {
  const T = turn(); if (!T) return;
  const on = round(h), from = leaping(h)?.y0 ?? h.y; // (a jump from one row to another passes those in between too)
  if (on && (began.h !== h || began.cast !== h.cast)) began = { h, cast: h.cast, at: new Map(W.ents.map((e) => [e, sides.get(e) ?? sideOf(T, e, h.x)])), past: new Set(), ax: inp.ax };
  if (on ? inp.ax !== began.ax : owed && inp.ax !== owed.ax) { began.ax = NaN; owed = null; }
  for (const e of W.ents) {
    const s = sideOf(T, e, h.x); if (!s) continue;
    const was = on ? began.at.get(e) : undefined; sides.set(e, s);
    if (!was || was === s) continue;
    began.at.set(e, s);
    if (e.dead || inert(e.kind) || e.state === 'spawn' || e.state === 'seated' || e.y < Math.min(from, h.y) - T.row || e.y > Math.max(from, h.y) + T.row) continue;
    wentPast(T, h, e);
  }
}
/** He has gone past `e`: it stares, unless it has done so a moment ago. */
function wentPast(T: Turn, h: Hero, e: Mon): void { began.past.add(e); boonPast(h, e); /* 错身 (BACKLOG 303) */ if (e.stare) return; e.stare = { left: T[tierOf(e)] * stareK(e) /* 缚链 (BACKLOG 294) */, gap: T.gap, cast: h.cast }; branchTally.stared++; sfx('huh'); }
/** 影步 has just set him down at `e`'s back (BACKLOG 284), which a wall may leave no room for: it is its back all the same. */
export function atItsBack(h: Hero, e: Mon): void {
  const T = turn(); if (!T) return; const s = -e.face, was = (began.h === h && began.cast === h.cast ? began.at.get(e) : undefined) ?? sides.get(e);
  sides.set(e, s); began.at.set(e, s); if (was === -s && !e.dead && !inert(e.kind) && e.state !== 'seated') wentPast(T, h, e);
}
/** 锁链钩 has hauled `e` over turned round (鸦羽 5 件, BACKLOG 300): it looks away from him, `face`, and stares `time` s. */
export function twisted(h: Hero, e: Mon, face: number, time: number): void {
  const T = turn(); if (!T || e.dead || inert(e.kind)) return; turnTo(e, face, 'spun'); sides.set(e, -face); if (began.h === h && began.cast === h.cast) began.at.set(e, -face);
  e.stare = { left: Math.max(e.stare?.left ?? 0, time * stareK(e)), gap: T.gap, cast: h.cast }; branchTally.stared++; sfx('huh');
}
/** Come out of one with the way he set off still held, he has not turned: for a moment the first 普攻 goes at whom he went past all the same, as long as that way is not let go (playtest 282). */
let owed: { m: Mon; ax: number; at: number } | null = null;
/** The way his next 普攻 goes: back at them, else the way held (0: none). */
export function strikeWay(h: Hero): number {
  if (owed && (owed.m.dead || owed.m.remove || inp.ax !== owed.ax || game.atime < owed.at || game.atime - owed.at > W.D.moves.assassin.turn.owe || !turn())) owed = null;
  return owed && Math.abs(owed.m.x - h.x) > 1 ? Math.sign(owed.m.x - h.x) : inp.ax ? (inp.ax > 0 ? 1 : -1) : 0;
}
/** His next blow goes back at whom he went past: not a 突袭 on the way he runs (BACKLOG 284). */
export const strikesBack = (h: Hero): boolean => { strikeWay(h); return !!owed; };
/** The way held since he went past them, which is no wish to go that way (乱刺, BACKLOG 284); 0: none. */
export const heldPast = (): number => owed?.ax ?? 0;
const nearestPast = (h: Hero): Mon | undefined => [...began.past].filter((e) => !e.dead && !e.remove).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
/** Back on his 影印 (BACKLOG 287): with no way held his face is to the nearest he went past at once. */
export function facePast(h: Hero): void { const m = inp.ax ? undefined : nearestPast(h); if (m && Math.abs(m.x - h.x) > 1) h.face = Math.sign(m.x - h.x); }
/** Such a move is over, or another cuts it short: with no way held he comes out of it facing the nearest he went past (BACKLOG 282, docs/ART.md 匕首的动作). */
export function lookBack(h: Hero): void {
  if (!turn() || (h.mkey === 'hookChain' && !hookedBehind(h) /* 鸦羽 5 件 (BACKLOG 300) */)) { owed = null; return; } // (his eyes are on whom he has hooked)
  if (!h.mkey || !(ROUND.has(h.mkey) || leaping(h)) || began.h !== h || began.cast !== h.cast) { if (owed && h.mkey && stares(owed.m)) owed.at = game.atime; return; } // one blow after another: as long as it stares (BACKLOG 284)
  owed = null;
  const m = nearestPast(h); if (!m) return;
  if (inp.ax) { if (inp.ax === began.ax) owed = { m, ax: inp.ax, at: game.atime }; } else if (Math.abs(m.x - h.x) > 1) h.face = Math.sign(m.x - h.x);
}
/** One step of real time of `e`'s staring: it is counted from when the hero has his hands free after the move that went past. */
export function stareTick(e: Mon, dt: number): void {
  const s = e.stare, h = W.hero; if (!s) return;
  s.gap -= dt; if (s.cast !== null && h && h.cast === s.cast && going(h)) return;
  if (s.cast !== null) s.cast = null; else s.left = Math.max(0, s.left - dt);
  if (s.left <= 0 && s.gap <= 0) e.stare = undefined;
}
export const stares = (e: Mon): boolean => (e.stare?.left ?? 0) > 0;
/** Sand in its eyes (BACKLOG 285): it does not turn for as long as that lasts, a boss for the first of it only. */
export function blinded(e: Mon): boolean {
  const f = e.fx?.blind, C = W.D.status.blind; return !!f && (tierOf(e) !== 'boss' || f.age < ((f.first ?? f.time) /* 撕裂 (BACKLOG 295) holds no boss longer */ * C.boss) / C.time);
}
/** Staring, or with him lost in the smoke (BACKLOG 282), a small one or an elite starts nothing (a move already under way goes on); a boss does. */
export const stunned = (e: Mon): boolean => (stares(e) && tierOf(e) !== 'boss') || loses(e);

/** Whether `e` stays as it faces, asked to turn to `dir`. */
export function staysAs(e: Mon, dir: number, why: Why): boolean {
  const T = turn(), h = W.hero; if (!T || !h || why === 'spun') return false;
  const s = sideOf(T, e, h.x);
  if (why === 'move') { if (blinded(e) && tierOf(e) !== 'boss') return true; /* it strikes the way it faced */ if (!s && dir === (h.x >= e.x ? 1 : -1)) sides.set(e, dir); return false; } // whoever starts something turns, to the hero or as the move has it
  if (why === 'hit' && e.kind === 'post' && tierOf(e) === 'boss') return true; // a boss-size 木桩 is not turned by a blow, as no boss is (BACKLOG 287)
  if (why === 'other' || stares(e) || blinded(e) || (why === 'look' && loses(e)) || (!s && going(h))) return true; // (right on top of it, half-way round: it has not seen him come out yet)
  if (lured(e) && tierOf(e) !== 'boss') return why !== 'look'; // its eyes are on the 影分身 (BACKLOG 294), whoever strikes it from behind; which side of it he is on stays as it was
  if (!s && !lured(e)) sides.set(e, dir); // it has turned to him: he is no longer behind it
  return false;
}

/**
 * Whether what comes from `from` comes from behind `e`. Too close to say, it is the side it was last clearly on: the hero's is kept, anything flying
 * came from where it does not face.
 */
export function behind(e: Mon, from: Actor | { x: number; face?: number }): boolean {
  const near = W.D.moves.assassin.turn.near, d = from.x - e.x;
  const s = Math.abs(d) >= near ? Math.sign(d) : from === W.hero ? sides.get(e) ?? -from.face! : -(from.face ?? e.face);
  return s * e.face < 0;
}

/**
 * 背刺 (BACKLOG 287, docs/CLASS.md 影舞者): how much more a blow of move `key` that comes from `from` (the hero, where a 飞刀 flies in from, his shadow) deals `t`; 0: from the front, a
 * skill of another branch's, or no 影舞者.
 */
export function backstab(t: Mon, key: string, from: Actor | { x: number }): number {
  const C = branchData()?.core?.back; return C && !inert(t.kind) && takesPassives(key) && behind(t, from) ? stabUp(C.up) /* 鸦羽 3 件 (BACKLOG 300) */ : 0;
}
/** The hero stands at `e`'s back and would strike it from behind: the light at its feet (the drawing, the bots). */
export const atBackOf = (h: Hero, e: Mon): boolean => !!branchData()?.core?.back && !e.dead && !e.remove && !inert(e.kind) && e.state !== 'spawn' && behind(e, h);
