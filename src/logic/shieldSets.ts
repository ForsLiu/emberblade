// The 通用防具套 on a 骑士 (BACKLOG 327, SPEC M11 骑士的套装和史诗, docs/CLASS.md 四套通用防具套，穿在骑士身上):
// - 巡夜者 (重锤): 3 件 its crack runs × `crack` as far; 5 件 his `stomp` (logic/setMoves.ts: the window, the presses, the
//   move) with a `seam`: each press a light runs along that same crack from where it began, as far as `rings[i].r`, and
//   throws up whoever stands on it, once.
// - 灰烬 (横扫): 3 件 its boxes × `box`; 5 件 the walk and the finisher of setMoves.ts, a 重击.
// - 黄铜 (冲锋, no skill: data/sets.json `move`): 2 件 he runs × `push` as far; 3 件 into the wall × `ramWall`; 5 件 `kegs`:
//   the moment he has run up against somebody one goes off on the shield, and on he goes, `n` in all, each in the place of
//   his blow. Into the wall they are hurt once in all. What he does as the 夜罚者 (掠过) is no 冲锋.
// - 晨曦 (盾击): logic/setForms.ts, with what is on the shield in it.
// Numbers: data/sets.json `byCls.knight`. Drawn in render/shieldSets.ts.
import { game, sfx, W } from './state';
import { burst, dbgBox, dust, shake } from './fx';
import { boxHit, go, hitTarget } from './combat';
import { inert } from './consts';
import { strikable } from './props';
import { statusOf } from './status';
import { heroMoves } from './heroClass';
import { bigBox, rangeK } from './pace';
import { crackEnd } from './maul';
import { blast } from './blast';
import { ringHit, setFxOf, type SetMove } from './setMoves';
import type { Box, Kegs, MoveSpec, SkillSpec, Stomp } from './data';
import type { Actor, Hero, Mon } from './types';

const STAR = '#fff6d8', GOLD = '#ffd36b', BRASS = '#c9a24a';
/** 冲锋 as 黄铜 5 件 makes it. */
export type KegMove = SetMove & { kegs?: Kegs };
const times = (b: Box, k: number): Box => [b[0] * k, b[1] * k, b[2] * k, b[3], b[4]];

/** Move `d` of key `key` with the bonuses `b` of the sets that change it. */
export function shieldForm(key: string, b: Record<string, unknown>, d: MoveSpec): MoveSpec {
  const sp = b.crack as number | undefined, bx = b.box as number | undefined, M = (d as SkillSpec).maul, R = d.ram, lu = d.lunge;
  if (sp && M) d = { ...d, maul: { ...M, crack: { ...M.crack, to: M.crack.from + (M.crack.to - M.crack.from) * sp } } } as MoveSpec;
  if (bx && key === 'swath' && d.hits) d = { ...d, hits: d.hits.map((h) => ({ ...h, box: times(h.box, bx) })) };
  if (key === 'dash' && R && lu) { const push = (b.push as number | undefined) ?? 1, w = (b.ramWall as number | undefined) ?? 1, kegs = b.kegs as Kegs | undefined; d = { ...d, lunge: [lu[0], lu[1], lu[2] * push], ram: { ...R, wall: { ...R.wall, mult: (R.wall.mult ?? 1) * w } }, ...(kegs ? { kegs } : {}) } as MoveSpec; }
  return d;
}

/** Where 重锤 came down last, and which way its crack runs; `on`: it is in this room (the key pressed in the next one does nothing). */
const C = { x: 0, y: 0, way: 1, on: false };
export function crackOpens(h: Hero): void { Object.assign(C, { x: h.x, y: h.y, way: h.face, on: true }); }
export const crackHere = (): boolean => C.on;
/** A light running along the crack: from, to, how deep and high it strikes; `i`: which press. */
export interface SeamLight { x: number; y: number; face: number; from: number; to: number; deep: number; top: number; i: number; age: number; grow: number; hit: Set<Mon>; mult: number; st: Stomp; k: string; cast: number }
let lights: SeamLight[] = [];
/** s one burns on after it has run its length (looks). */
export const SEAM_FADE = 0.35;
export const seamsNow = (): readonly SeamLight[] => lights;
/** How far it has run, px from where he came down. */
export const seamAt = (q: SeamLight): number => q.from + (q.to - q.from) * Math.min(1, q.age / q.grow);
/** The shield is down on the crack again (press `i`). */
export function seamOut(h: Hero, st: Stomp, i: number): void {
  const K = st.seam!, rg = st.rings[Math.min(i, st.rings.length - 1)], b = bigBox([K.from, rg.r, rg.r * st.depth, 0, K.top], rangeK(h.mkey)), at = { ...h, x: C.x, face: C.way } as Hero, to = crackEnd(at, b[1]);
  shake(4 + 2 * i); sfx('maulDown'); sfx('crackRun'); dust(h.x + h.face * 17, h.y, 6);
  if (to > b[0]) lights.push({ x: C.x, y: C.y, face: C.way, from: b[0], to, deep: b[2], top: b[4], i, age: 0, grow: st.grow, hit: new Set(), mult: rg.mult, st, k: h.mkey ?? '', cast: h.cast });
}
/** Each step of them. */
export function shieldSetsTick(dt: number): void {
  const h = W.hero; if (!lights.length) return; if (!h || !crackHere()) { lights = []; return; }
  for (const q of lights) {
    const was = q.age; q.age += dt; if (was >= q.grow) continue; const a = { x: q.x, y: q.y, z: 0, face: q.face }, far = seamAt(q), box: Box = [q.from, far, q.deep, 0, q.top]; dbgBox({ ...h, ...a } as Hero, box, 0.05);
    for (const m of W.ents) if (!q.hit.has(m) && !m.dead && !m.remove && m.state !== 'spawn' && boxHit(a, box, m as Actor) && hitTarget(h, m, ringHit(q.st, q.mult), q.x, q.k, q.cast)) q.hit.add(m);
    W.parts.push({ t: 'spark', x: q.x + q.face * far, y: q.y, z: 4, vx: q.face * 30, vy: 0, vz: 150 + 60 * q.i, life: 0.35, max: 0.35, size: 3, col: STAR, g: 420 });
  }
  lights = lights.filter((q) => q.age < q.grow + SEAM_FADE);
}

/** One 冲锋's: whether whoever he pushed has been into the wall already. */
const K = { walled: false };
/** Which keg of a 冲锋 has just gone off (from 0), null: not under way. */
export const kegNow = (h: Hero): number | null => { const fx = setFxOf(h.move); return fx?.kind === 'keg' ? fx.i : null; };
/** He has more of them to go. 后跳, 前滚翻, 举盾 or a skill pressed takes him out of it between two; 普攻 does not (logic/boonMoves.ts), and the 修炼场's bot waits. */
export const midCharge = (h: Hero): boolean => { const i = kegNow(h); return i !== null && i < (h.move as KegMove).kegs!.n - 1; };
/** His run has come to somebody: by the shield (`on`), or within his blow as the run ends. */
export function kegDue(h: Hero, on: boolean): boolean {
  const d = h.move as KegMove | null, H = d?.hits?.[0]; if (!d?.kegs || kegNow(h) !== null || !H || h.hitDone.has(0)) return false;
  return on || (h.mt >= H.t - 1e-9 && W.ents.some((m) => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && strikable(m) && statusOf(m) !== 'inv' && boxHit(h, H.box, m)));
}
/** The move with which keg `i` goes off: on he goes; after the last the end of his 冲锋. */
export function kegMove(h: Hero, i: number): SetMove {
  const d = h.move as KegMove, Q = d.kegs!, base = heroMoves().dash, t = base.hits?.[0].t ?? 0, last = i === Q.n - 1, end = Q.time + (last ? base.dur - t : 0);
  return { ...d, hits: undefined, dur: end, cancel: last ? Q.time + base.cancel - t : end, lunge: [0, Q.time, Q.dist / Q.time], armor: [0, Q.time], setFx: { kind: 'keg', i }, faceTo: h.face } as SetMove;
}
/** … what follows it when it is over. */
export const nextKeg = (h: Hero): SetMove | null => (midCharge(h) ? kegMove(h, kegNow(h)! + 1) : null);
/** Keg `i` goes off, he has just set out with it. `k`: × its blow (连冲's are less). */
export function kegBlows(h: Hero, i: number, k: number): void {
  const Q = (h.move as KegMove).kegs!; if (i === 0) K.walled = false; const at = { x: h.x + h.face * Q.at, y: h.y };
  blast(at, Q.blast, { k, big: 1, src: 'dash', cast: h.cast });
  booms.push({ x: at.x, y: at.y, i, r: Q.blast.r, ry: Q.blast.r * Q.blast.yScale, at: game.atime }); if (booms.length > 6) booms.shift(); shake(3 + i); sfx('boom'); dust(at.x, at.y, 6); burst(at.x, h.y, 24, 8, BRASS, 150, 0.35, 3); burst(at.x, h.y, 24, 5, GOLD, 110, 0.25, 2);
}
/** The move's `hitDone` for what follows. */
const OFF = -7;
/** He has come to a stop behind the last one: whoever is on the shield (`on`) is thrown off it, or he would stand among them with nothing between. */
export function kegThrows(h: Hero, on: Iterable<Mon>, stopped: boolean): boolean {
  const Q = (h.move as KegMove | null)?.kegs; if (!Q || kegNow(h) !== Q.n - 1 || h.hitDone.has(OFF) || (!stopped && h.mt <= Q.time)) return false; h.hitDone.add(OFF);
  for (const m of on) { if (m.dead || m.remove || statusOf(m) === 'armor' || m.state === 'air' || m.state === 'down') continue; if (m.state !== 'hurt') go(m, 'hurt'); m.stun = Math.max(m.stun, Q.last.stun); m.vx = h.face * Q.last.knock * (m.km ?? 1); }
  return true;
}
/** Once in a whole 冲锋. */
export const wallOnce = (): boolean => { if (K.walled) return false; K.walled = true; return true; };
/** What went off, where and when (the drawing). */
const booms: { x: number; y: number; i: number; r: number; ry: number; at: number }[] = [];
export const boomsNow = (life: number): { x: number; y: number; i: number; r: number; ry: number; age: number }[] => booms.map((b) => ({ ...b, age: game.atime - b.at })).filter((b) => b.age >= 0 && b.age < life);

/** A new run, another branch, another room (logic/flow.ts enterRoom). */
export function resetShieldSets(): void { lights = []; booms.length = 0; K.walled = false; C.on = false; }
