// 合并的数字 (BACKLOG 126, SPEC M5 1e, docs/ART.md 合并的数字): a source that lands many hits (剑域's swords, the 统领,
// 亡灵骑士; later the sets' and epics' follow-up hits) does not pop a number per hit on an enemy. A hit from the same
// source on the same enemy within data/view.json `mergeGap` s of the last one adds to that number instead, which pops
// again and shows "×{次数}"; one crit among them draws the whole number as a crit. Drawing only: stats() and the 修炼场
// stats still count hit by hit (combat.ts recordDmg runs before the number is made). The hero's own moves never merge.
import type { Num, NumKind } from './types';

/** The source whose hits merge their numbers while it runs, or null (the hero's own moves: one number a hit). */
let cur: string | null = null;
/** Of that source's own, over data/view.json `mergeGap`: how long after one hit the next still adds, s; how many hits at most make one number (BACKLOG 275: 星灵's treads). */
export interface Run { gap: number; most: number }
let run: Run | null = null;

/** The reactions of 元素反应 going off about one enemy (BACKLOG 271): one number, without its "×{次数}", which would read as 连锁's. */
export const REACT_NUM = 'react';
/** A 引爆 (BACKLOG 288): the blow and all that was still to come, one number, larger and held (render/numLook.ts). */
export const SNAP_NUM = 'snap';
/** While 瘟疫之潮 rolls (BACKLOG 305b): the small numbers of what goes on hurting add up, one a sort on each, for as long as that number is up (each blow keeps it up). */
export const TIDE = { on: false };
const DOTS: readonly NumKind[] = ['poison', 'bleed', 'burn'];
/** The source under which a number of `kind` adds up in the 潮; null: it stands alone, as ever. */
export const tideSrc = (kind: NumKind): string | null => (TIDE.on && DOTS.includes(kind) ? `tide.${kind}` : null);
/** The "×{次数}" beside a merged number: how many hits, 0 for none shown. */
export const timesOf = (n: Pick<Num, 'n' | 'src'>): number => ((n.n ?? 1) > 1 && n.src !== REACT_NUM && n.src !== SNAP_NUM && !n.src?.startsWith('tide.') ? n.n! : 0);

/** Runs `f` with direct-damage numbers merged under source `src` (nested calls: the inner source wins while it runs). */
export function mergedFrom<T>(src: string, f: () => T, own: Run | null = null): T {
  const o = cur, r = run; cur = src; run = own;
  try { return f(); } finally { cur = o; run = r; }
}
/** The merging source now (fx.addNum reads it). */
export const mergeSrc = (): string | null => cur;
export const mergeRun = (): Run | null => run;

let gash = false;
/** 破绽's 重创 (BACKLOG 145, docs/ART.md 伤害数字 重创): the number `f` pops is a 重创's (its own look, never merged). */
export function gashFrom<T>(f: () => T): T {
  const o = gash; gash = true;
  try { return f(); } finally { gash = o; }
}
/** A 重创 is being dealt now (fx.addNum reads it). */
export const gashNow = (): boolean => gash;

/** Only direct damage merges (and a 枪手's 百分比掉血 with itself, fx.ts); damage over time, 百分比掉血, 代价 and 转嫁 keep their own numbers (docs/ART.md); in 瘟疫之潮 `tideSrc`. */
export const merges = (kind: NumKind): boolean => kind === 'dmg' || kind === 'crit' || kind === 'link';

/**
 * Adds a direct hit of `v` from source `src` on `ref` to the number it merges into among `nums`, at game time `now`:
 * the last number from that source on that enemy, if it took a hit no more than `gap` s ago. Returns false (nothing
 * changed) when there is none, or it holds `most` hits already: the caller pops a new one.
 */
export function mergeInto(nums: Num[], ref: object, v: number, kind: NumKind, src: string, now: number, gap: number, most = Infinity): boolean {
  let n: Num | undefined;
  for (let i = nums.length - 1; i >= 0 && !n; i--) { const x = nums[i]; if (x.ref === ref && x.src === src) n = x; }
  if (!n || n.at === undefined || now - n.at > gap + 1e-9 || (n.n ?? 1) >= most) return false;
  n.v = String(Number(n.v) + v); n.n = (n.n ?? 1) + 1; n.at = now;
  if (kind === 'crit') n.kind = 'crit';
  // it pops again and stays up while the hits keep coming (drawNums: the pop is the first 0.08 s after `pop`)
  n.t = Math.min(n.t, 0.3); n.pop = n.t;
  return true;
}
