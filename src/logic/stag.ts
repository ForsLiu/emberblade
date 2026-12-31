// 星灵 (BACKLOG 264, SPEC M9 三个觉醒, docs/CLASS.md 召唤师的觉醒技): 共鸣核心's 解放. A stag of starlight stands up under him; for `time` s he rides it. The one thing there is to ride: it is a move of the hero's
// like any other (its 霸体 is the move's, status.statusOf), so whatever ends a move sets him down safely, and there is no riding anything else.
// - it goes the way held, up and down the room too, the faster the faster he is; every `tread.every` s whoever is under it takes a blow;
// - 普攻, held or pressed: down with the antlers, a 重击, `horn.every` s apart; 后跳: off, early;
// - the 精灵 are drawn along behind (logic/spirits.ts) and strike nobody of themselves meanwhile; a 石魔像 stays where it is. The lines are lit, and while he goes whoever they touch is swept, × `net` (logic/bond.ts).
// It never ends 共鸣核心 sooner; that running out does not throw him off. Numbers: data/skills.json `unleash.stag`.
import { walked } from './eyed';
import { game, sfx, W } from './state';
import { ROOM } from './consts';
import { clamp } from './util';
import { burst, dust, shake } from './fx';
import { BUF_T, inp } from './input';
import { skillSpec } from './branch';
import { endMove } from './hero';
import { heroLocked } from './absorb';
import { hitTarget, meleeHits } from './combat';
import { mergedFrom } from './numMerge';
import { blast } from './blast';
import { bigBox, bigOf, heroSpeeds } from './pace';
import type { SkillSpec } from './data';
import type { Hero } from './types';

export type StagSpec = NonNullable<NonNullable<SkillSpec['unleash']>['stag']>;
const STAR = '#fff6d8', GOLD = '#ffd36b';

/** `vx`: how fast it goes; `ran`: px it has gone (its legs); `tread`, `next`: s to the next step on them, to when the antlers may go down again; `horn`: they are, `t` s in; `own`: that blow is landing now;
 * `was`: he was on it a step ago, `x` … where, `at` s into it; `off`: when he came off (the drawing). */
const S = { cast: -1, vx: 0, vy: 0, ran: 0, tread: 0, next: 0, horn: null as { t: number; done: boolean } | null, own: false, was: false, at: 0, x: 0, y: 0, face: 1, off: -Infinity };
/** A new run, 一键复位, another branch or class. */
export function resetStag(): void { const h = W.hero; if (S.was && h && riding(h)) endMove(h); Object.assign(S, { cast: -1, horn: null, own: false, was: false, off: -Infinity }); }
/** For the drawing. */
export const stagSeen = (): Readonly<typeof S> => S;

/** The numbers while the hero is at it, from the first moment to the last; else null. */
export function riding(h: Hero | null = W.hero): StagSpec | null {
  if (!h || h.dead || h.state !== 'move' || !h.mkey) return null; const U = skillSpec(h.mkey)?.unleash; return U?.stag && h.move?.name === U.name ? U.stag : null;
}
/** The same, only while it runs: not as he gets on or off. */
export function stagRuns(h: Hero | null = W.hero): StagSpec | null { const K = riding(h); return K && h!.mt >= K.mount && h!.mt < K.mount + K.time ? K : null; }
/** The blow of the antlers is landing: his own, not a 精灵's (logic/combat.ts). */
export const hornNow = (): boolean => S.own;
/** That blow, on a boss that stopped to talk `st` s ago: Infinity — it was begun since, a move of its own (bossPause.struckWhilePausing goes by the numbers of moves, and the ride has only one); null: before, or it is no such blow. */
export const hornSince = (st: number): number | null => (S.own && S.horn && S.horn.t < st ? Infinity : null);
/** Where the `i`th 精灵 is drawn along to: three abreast in a widening fan behind it. */
export function trailAt(h: Hero, K: StagSpec, i: number): { x: number; y: number } {
  const row = ((i + 1) % 3) - 1, back = Math.floor(i / 3); return { x: clamp(h.x - h.face * (K.trail.from + back * K.trail.gap + Math.abs(row) * K.trail.slant), 20, ROOM.w - 20), y: clamp(h.y + row * (K.trail.row + back * K.trail.widen), ROOM.top, ROOM.bot) };
}

/** Each step of the 解放 (logic/hero.ts moveStep). True: 后跳 was pressed, he comes off. */
export function stagMove(h: Hero, t: number, dt: number): boolean {
  const K = riding(h); if (!K) return false;
  if (S.cast !== h.cast) { Object.assign(S, { cast: h.cast, vx: 0, vy: 0, ran: 0, tread: 0, next: 0, horn: null, off: -Infinity }); sfx('stag'); shake(3); burst(h.x, h.y, 8, 16, STAR, 90, 0.6, 2); }
  Object.assign(S, { was: true, at: t, x: h.x, y: h.y, face: h.face });
  const fresh = !!inp.buf && game.atime - inp.bufT < BUF_T; if (fresh && inp.buf === 'back' && t < K.mount + K.time) return true;
  if (t < K.mount) { h.vx = h.vy = 0; if (inp.ax) h.face = inp.ax > 0 ? 1 : -1; return false; }
  const key = h.mkey!, on = t < K.mount + K.time, k = 1 + heroSpeeds(key).ms, s = Math.min(1, K.turn * dt), hold = inp.held.atk;
  S.vx += ((on ? inp.ax * K.speed * k : 0) - S.vx) * s; S.vy += ((on ? inp.ay * K.depth * k : 0) - S.vy) * s; h.vx = S.vx; h.vy = S.vy; if (on) walked(h, inp.ax * S.vx > 0 ? S.vx : 0, inp.ay * S.vy > 0 ? S.vy : 0); S.ran += Math.hypot(S.vx, S.vy) * dt;
  if (!on) return false; if (inp.ax && (!S.horn || S.horn.done)) h.face = inp.ax > 0 ? 1 : -1;
  S.tread -= dt; S.next -= dt;
  if (S.tread <= 1e-9) { S.tread += K.tread.every; const { every: _e, sum, ...L } = K.tread; mergedFrom(key, () => blast(h, L, { big: bigOf(h), src: key, cast: h.cast, own: false, by: (m, hit, x) => m.kind !== 'prop' && hitTarget(h, m, hit, x, key, h.cast) }), { gap: K.tread.every + W.D.view.mergeGap, most: sum }) /* it treads by itself: nothing the player has to choose with a blow of his own (an ending, a 残光, a chest) is chosen by it */; dust(h.x, h.y, 2); sfx('hoof'); const r = L.r * bigOf(h); W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: r * 0.5, vr: (r * 0.5) / 0.2, life: 0.2, max: 0.2, col: '#ffe9b0' }); burst(h.x, h.y, 2, 4, STAR, 80, 0.25, 1); }
  if (!S.horn && S.next <= 1e-9 && (hold || (fresh && inp.buf === 'atk'))) { if (inp.buf === 'atk') inp.buf = null; S.horn = { t: 0, done: false }; S.next = K.horn.every; sfx('antler'); }
  const A = S.horn; if (!A) return false; A.t += dt;
  if (!A.done && A.t >= K.horn.wind - 1e-9) { A.done = true; S.own = true; try { if (meleeHits(h, { ...K.horn.hit, box: bigBox(K.horn.hit.box, bigOf(h)) }, false)) burst(h.x + h.face * 50, h.y, 40, 10, GOLD, 150, 0.35, 3); } finally { S.own = false; } }
  if (A.t >= K.horn.wind + K.horn.up) S.horn = null; return false;
}

/** Each step, whatever the hero is at (logic/resonate.ts): he is off it, however that came. */
export function stagTick(h: Hero): void { if (S.was && !riding(h)) { S.was = false; S.horn = null; S.off = h.dead || heroLocked() ? -Infinity : game.atime; burst(S.x, S.y, 30, 18, STAR, 110, 0.6, 2); dust(S.x, S.y, 5); } }
/** A new room (logic/flow.ts): he is on his own feet there. True: he was riding. */
export function stagLeaves(h: Hero | null): boolean { const on = !!riding(h); if (S.was) { S.was = false; S.horn = null; } S.off = -Infinity; return on; }
