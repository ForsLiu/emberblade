// 奇术师's own gear (BACKLOG 268, SPEC M9 魔法师的套装和史诗, docs/CLASS.md 奇术师 专属装备):
// - 钟楼 (引力井): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 a 旧我 strikes harder; 5 件 what goes into a 传送门 comes out of the other as two, one slanting up the room and one
//   down it: 飞弹, 火球 and 冰锥 on their way (logic/portal.ts splitOut), 扫光 and 空间切割, which pass a door with this only, with what is left of them (doorLine).
// - 怀表 (时停): 2 件 a book open longer, settled higher; 3 件 逆转 pressed again soon after takes him back to where he was, for nothing (logic/turnBack.ts).
// - 倒悬沙漏: 逆转 comes back sooner; the first skill after one goes on no cooldown: no 觉醒技, no 格挡, not 逆转 itself (or it would never end).
// - 回音: a 大飞弹 leaves a 旧我 too; those of a skill a full 水晶 paid for strike harder. A 旧我 lights no 水晶 and leaves none, so it does not go on by itself.
// All of it is the skill itself (改技能本身的). Numbers: data/sets.json, data/epics.json.
import { game, W } from './state';
import { dbgPush } from './fx';
import { boxHit } from './combat';
import { strikeSpots, type Spot } from './choice';
import { quickened } from './crystal';
import { skillSpec } from './branch';
import { doorsBulge, lineIn, type Out } from './portal';
import { epicName, setBonus } from './sets';
import { recordEpicFx, recordSetFx } from './stats';
import { clamp } from './util';
import type { Box, HaltSpec, Hourglass, MeleeHit, Seashell, Split } from './data';
import type { Mon } from './types';

interface Belfry { self?: { mult: number; corridor: number }; split?: Split }
interface Watch { book?: { time: number; more: number }; undo?: { within: number } }
const belfry = (): Belfry => setBonus('belfry'), watch = (): Watch => setBonus('pocketWatch');
const glass = (): Hourglass | null => (epicName('hourglass') ? (W.D.epics.hourglass as Hourglass) : null);
const shell = (): Seashell | null => (epicName('seashell') ? (W.D.epics.seashell as Seashell) : null);

/** `until`: game time the first skill still goes on no cooldown; `spent`: when one last did (the drawing). */
const S = { until: -Infinity, spent: -Infinity };
/** A new run, 一键复位, another branch or class. (Not a new room.) */
export function resetChronoGear(): void { S.until = S.spent = -Infinity; }

// ---- 钟楼
/** How hard a 旧我 strikes, `k` without the set; in 时空回廊 or not. */
export const selfK = (k: number, corridor: boolean): number => { const B = belfry().self; return B ? (corridor ? B.corridor : B.mult) : k; };
/** 5 件: what goes through a door is two. */
export const splitNow = (): Split | null => belfry().split ?? null;
/** 5 件 has just made two of something. */
export const splitDone = (): void => recordSetFx('belfry', 5);
/** `t` is on the way of `o`, one of the two out of the far door, as deep and as high as `box` is. */
export function inOut(o: Out, box: Box, t: Parameters<typeof boxHit>[2]): boolean {
  return boxHit({ x: o.x, y: o.y + o.slant * clamp((t.x - o.x) * o.face, 0, o.l), z: o.z, face: o.face }, [0, o.l, box[2], box[3], box[4]], t);
}
/** A line from `q` strikes along `box`: with a door in its way `deal` gets whoever stands in what comes out of the other; the box it still has this side of it, and whoever that takes is not struck again by what comes out (he may stand in the near door himself). `own`: the hero's, what stands in a story takes it too. */
export function doorLine<T extends Partial<MeleeHit>>(q: { x: number; y: number; z: number; face: number }, box: Box, hit: T, deal: (m: Mon, s: T, from: number) => void, own?: { cast: number; key: string }): Box {
  const V = lineIn(q, box[1]), K = splitNow(); if (!V || !K) return box; const near: Box = [Math.min(box[0], V.l), V.l, box[2], box[3], box[4]]; doorsBulge(V.doors); splitDone(); const s = { ...hit, mult: (hit.mult ?? 1) * K.mult, stop: 0 };
  for (const o of V.outs) { dbgPush(Math.min(o.x, o.x + o.face * o.l), Math.max(o.x, o.x + o.face * o.l), o.y + o.slant * o.l * 0.5, box[2], box[3], box[4], 0, 0.1); for (const m of [...W.ents]) if (!m.dead && !m.remove && inOut(o, box, m) && !boxHit(q, near, m)) deal(m, s, o.x); }
  if (own) strikeSpots((p: Spot) => V.outs.some((o) => inOut(o, box, p)) && !boxHit(q, near, p), { heavy: hit.heavy, ...own });
  return near;
}

// ---- 怀表
/** 时停 as it is with 2 件. */
export const haltAs = (K: HaltSpec): HaltSpec => { const B = watch().book; return B ? { ...K, book: K.book + B.time, more: K.more + B.more } : K; };
/** 2 件 (the drawing). */
export const watchBook = (): boolean => !!watch().book;
/** 3 件: how long after 逆转 it can be pressed again, s; 0: not at all. */
export const undoFor = (): number => watch().undo?.within ?? 0;
/** He has gone back once more. */
export const undoDone = (): void => recordSetFx('pocketWatch', 3);

// ---- 倒悬沙漏
/** Skill `k`'s cooldown is multiplied by this (sets.ts skillCd). */
export const glassCd = (k: string): number => (skillSpec(k)?.turn ? glass()?.cd ?? 1 : 1);
/** He is back from a 逆转 (not from undoing one). */
export function turned(): void { const G = glass(); if (G) S.until = game.atime + G.within; }
/** Skill `k` would go on no cooldown now. */
export const glassFor = (k: string): boolean => { const s = skillSpec(k); return game.atime <= S.until && !!glass() && !!s?.cd && !s.awaken && !s.guard && !s.turn; };
/** Skill `k` goes out: true, on no cooldown; that was the one. */
export function glassFrees(k: string): boolean { if (!glassFor(k)) return false; S.until = -Infinity; S.spent = game.atime; recordEpicFx(epicName('hourglass')!); return true; }
/** For the drawing: s left of the time, of how many; s since one went on none. */
export const glassNow = (): { left: number; of: number; spent: number } | null => { const G = glass(); return G ? { left: Math.max(0, S.until - game.atime), of: G.within, spent: game.atime - S.spent } : null; };

// ---- 回音
/** 普攻's third (its 大飞弹) leaves a 旧我. */
export const shellLeaves = (k: string): boolean => k === 'atk3' && !!shell();
/** The 旧我 of cast `cast` strike harder: a full 水晶 paid for it. */
export const shellCast = (cast: number): boolean => !!shell() && quickened(cast);
export const shellK = (cast: number): number => (shellCast(cast) ? shell()!.mult : 1);
/** One such has been left. */
export const shellDone = (): void => recordEpicFx(epicName('seashell')!);
