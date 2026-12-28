// 逆转 (BACKLOG 261, SPEC M9 魔法师技能总表, docs/CLASS.md 奇术师): the hero goes back the way he came to where he stood `back` s ago, nothing can touch him
// meanwhile, whoever he passes takes a blow, the HP lost in those seconds is his again when he gets there, and every 旧我 still waiting does his
// part at once. An 奇术师's last seconds are written down each step. Into another room nobody goes back: there he comes to where he came in (the HP
// all the same). Numbers: `turn` in data/skills.json. (赛勒斯's own 倒转: logic/rewind.ts.)
import { game, sfx, W } from './state';
import { clamp } from './util';
import { addNum, burst, dbgPush, shake } from './fx';
import { hitTarget } from './combat';
import { strikeSpots } from './choice';
import { strikable } from './props';
import { hurryPasts, pastCore } from './past';
import { skillSpec } from './branch';
import { inp } from './input';
import { turned, undoDone, undoFor } from './chronoGear';
import type { MoveSpec } from './data';
import type { Hero, Mon } from './types';

const TIME = '#9b6bff', STAR = '#fff6d8';
/** The hero as he was at `at`: where, his HP, what he was at (the drawing plays it backwards). */
export interface Was { at: number; x: number; y: number; z: number; hp: number; face: number; state: string; st: number; move: MoveSpec | null; mkey: string | null; mt: number; anim: number }
/** Farther than this in one step he did not walk (a 传送门): on the way back nobody in between is struck. */
const LEAP = 40;
const S = { log: [] as Was[], cast: -1, way: [] as Was[], i: 0, done: true, hp: 0, met: new Set<Mon>(), /** HP as the key was pressed */ hp0: 0, /** 怀表 3 件 (BACKLOG 268): the way he came back just now, the other way round, since when, and the HP before it; `fwd`: he is going it now */ undo: null as Undo | null, fwd: false };
interface Undo { way: Was[]; at: number; hp: number }
/** A new run, 一键复位, another branch or class: nothing to go back to. */
export function resetTurn(): void { Object.assign(S, { log: [], cast: -1, way: [], i: 0, done: true, hp: 0, met: new Set(), undo: null, fwd: false }); }
/** A new room: what was before it happened where he came in (`h` stands there already); on his way back he stops. */
export function turnLeaves(h: Hero): void { for (const q of S.log) Object.assign(q, { x: h.x, y: h.y, z: 0 }); S.way = []; S.done = true; S.undo = null; }
/** How many s back it goes. */
const span = (): number => skillSpec('turnBack')?.turn?.back ?? 0;
const oldest = (): Was | undefined => S.log[0];
/** Where he would come to now, and the HP he would have (the bots, the tests); null: nothing written down. */
export function turnTo(): { x: number; y: number; hp: number } | null { const q = oldest(), h = W.hero; return q && h ? { x: q.x, y: q.y, hp: Math.max(h.hp, ...S.log.map((o) => o.hp)) } : null; }

/** Each step (game time; logic/hero.ts), before he does anything. */
export function turnTick(h: Hero): void {
  if (!pastCore() || h.dead) { if (S.log.length) resetTurn(); return; }
  if (h.state === 'move' && h.move?.turn && S.cast === h.cast && !S.done) return; // (on his way back: what he does then is not lived through)
  const now = game.atime; if (S.log.at(-1)?.at === now) return;
  S.log.push({ at: now, x: h.x, y: h.y, z: h.z, hp: h.hp, face: h.face, state: h.state, st: h.st, move: h.move, mkey: h.mkey, mt: h.mt, anim: h.anim });
  const from = now - span(); let n = 0; while (n + 1 < S.log.length && S.log[n + 1].at <= from + 1e-9) n++; if (n) S.log.splice(0, n);
}

/** 怀表 3 件 (BACKLOG 268): how much is left of the time to press it again, 0 to 1 (the HUD, the footprints); 0: none. */
export const undoLeft = (k = 'turnBack'): number => { const T = S.undo && skillSpec(k)?.turn ? undoFor() : 0; return T ? Math.max(0, 1 - (game.atime - S.undo!.at) / T) : 0; };
/** The way he would go again, from where he came back to on (the drawing). */
export const undoWay = (): readonly Was[] => (undoLeft() > 0 ? S.undo!.way : S.fwd && !S.done ? S.way : []);
/** How many of those he has gone by already. */
export const undoGone = (): number => (S.fwd && !S.done ? S.i : -1);
/** Skill `k` pressed: the move that takes him to where he was before 逆转, for no MP, whatever the cooldown; null: too late, or the press came before he was back. */
export function turnAgain(h: Hero, k: string): MoveSpec | null {
  if (h.z > 0 || undoLeft(k) <= 0 || inp.bufT < S.undo!.at) return null; S.fwd = true; undoDone(); return skillSpec(k)!;
}

/** Each step of the skill. */
export function turnMove(e: Hero, d: MoveSpec, t: number): void {
  const K = d.turn; if (!K) return; e.vx = 0; e.vy = 0;
  if (S.cast !== e.cast && S.fwd && S.undo) { const now: Was = { at: game.atime, x: e.x, y: e.y, z: 0, hp: e.hp, face: e.face, state: 'idle', st: 0, move: null, mkey: null, mt: 0, anim: e.anim }; Object.assign(S, { cast: e.cast, way: [now, ...S.undo.way], i: 0, done: false, hp: Math.min(e.maxHp, Math.max(e.hp, S.undo.hp)), undo: null }); }
  if (S.cast !== e.cast) { Object.assign(S, { fwd: false, undo: null, hp0: e.hp }); Object.assign(S, { cast: e.cast, way: [...S.log].reverse().filter((q, i, l) => q.mkey !== e.mkey || i === l.length - 1), i: 0, done: false, hp: Math.min(e.maxHp, turnTo()?.hp ?? e.hp), met: new Set<Mon>() }); }
  if (S.done || t < K.t) return; const way = S.way, u = clamp((t - K.t) / (K.to - K.t), 0, 1), end = Math.round(u * (way.length - 1));
  if (!e.hitDone.has(-1)) { e.hitDone.add(-1); sfx('turnBack'); if (!S.fwd) { hurryPasts(); passes(e, d, e, e); } }
  for (; S.i < end; S.i++) { const a = way[S.i], b = way[S.i + 1]; if (!S.fwd) passes(e, d, Math.hypot(b.x - a.x, b.y - a.y) > LEAP ? b : a, b); }
  const q = way[end]; if (q) { e.x = q.x; e.y = q.y; e.face = q.face; } if (u < 1) return;
  S.done = true; S.log = []; const got = Math.round(S.hp - e.hp); if (got >= 1) { e.hp = S.hp; addNum(e, '+' + got, 'heal'); }
  if (!S.fwd) { S.undo = { way: [...way].reverse(), at: game.atime, hp: S.hp0 }; turned(); }
  if (!S.fwd) strikeSpots((s) => way.some((w) => Math.abs(w.x - s.x) <= K.half + s.w / 2 && Math.abs(w.y - s.y) < K.deep) && s.z < K.top, { heavy: K.heavy, cast: e.cast, key: e.mkey ?? undefined });
  burst(e.x, e.y, 18, 14, TIME, 110, 0.4, 2); burst(e.x, e.y, 18, 6, STAR, 80, 0.35, 2); shake(3); sfx('turned');
}
/** From `a` to `b`: whoever stands there and was not struck yet. */
function passes(e: Hero, d: MoveSpec, a: { x: number; y: number }, b: { x: number; y: number }): void {
  const K = d.turn!, lo = Math.min(a.x, b.x) - K.half, hi = Math.max(a.x, b.x) + K.half; dbgPush(lo, hi, b.y, K.deep, 0, K.top, 0, 0.1);
  for (const m of W.ents) {
    if (S.met.has(m) || m.dead || m.remove || m.state === 'spawn' || !strikable(m) || m.x + m.w / 2 < lo || m.x - m.w / 2 > hi || Math.abs(m.y - b.y) >= K.deep || m.z >= K.top) continue;
    S.met.add(m); hitTarget(e, m, S.met.size > 1 ? { ...K, stop: 0 } : K, a.x, e.mkey ?? 'other', e.cast); burst(m.x, m.y, m.z + m.h * 0.5, 6, TIME, 110, 0.3, 2);
  }
}
/** The one on his way back, for the drawing: as he was where he is now, and the way behind him (the nearest first). Null: nobody. */
export function turning(h: Hero): { was: Was; behind: Was[] } | null { return S.done || h.state !== 'move' || S.cast !== h.cast || !h.move?.turn || h.mt < h.move.turn.t || !S.way[S.i] ? null : { was: S.way[S.i], behind: S.way.slice(0, S.i).reverse() }; }
