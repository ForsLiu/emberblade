// The blows too light to push a boss, seen on him (BACKLOG 306, docs/ART.md 首领受击的反馈): a 飞弹 jolts his picture (render/twitch.ts), what a 精灵, a 共鸣线, a 旧我 or a machine
// deals leaves a small four-pointed spark on his body. Read off what is already there, the bolts gone from the air and the numbers over him: nothing in the rules knows of it, and no random number is asked for. Drawn in render/hitSparks.ts: no canvas here.
import { game, save, W } from '../logic/state';
import type { BoltProj, Mon, Num } from '../logic/types';

const IVORY = '#efe3c8';
/** By branch, when it cannot be told who struck. */
const COL: Record<string, string> = { summon: '#3fcf6e', chrono: IVORY, element: '#ffd36b', clock: '#ffd36b' };
interface Spark { m: Mon; at: number; u: number; v: number; col: string }
const S = { at: -1, air: new Set<BoltProj>(), hits: new WeakMap<Mon, number>(), seen: new WeakMap<Num, number>(), sparks: [] as Spark[], n: 0 };

/** Once a step of the game, whoever asks first. */
function look(): void {
  if (S.at === game.atime) return; if (game.atime < S.at) { S.air.clear(); S.sparks = []; } S.at = game.atime;
  const now = new Set<BoltProj>(); for (const p of W.projs) if (p.k === 'bolt' && !p.past && !p.h.heavy && !(p as { dead?: boolean }).dead) now.add(p);
  for (const p of S.air) if (!now.has(p)) for (const m of W.ents) if (m.kind === 'boss' && Math.abs(m.x - p.x) < m.w / 2 + 24 && Math.abs(m.y - p.y) < 40) { S.hits.set(m, (S.hits.get(m) ?? 0) + 1); break; }
  S.air = now; S.sparks = S.sparks.filter((q) => game.atime - q.at < W.D.view.spark.life && !q.m.remove);
  const own = COL[save.branch ?? '']; for (const n of W.nums) {
    if (n.kind !== 'dmg' && n.kind !== 'crit') continue; const m = n.ref as Mon, many = n.n ?? 1, more = many > (S.seen.get(n) ?? 0); S.seen.set(n, many); if (!more || m.kind !== 'boss' || !own || !(n.src || n.col === IVORY)) continue;
    if (S.sparks.filter((q) => q.m === m).length >= W.D.view.spark.most) continue; const i = S.n++; S.sparks.push({ m, at: game.atime, u: ((i * 0.618) % 1) - 0.5, v: (i * 0.382) % 1, col: n.col ?? own }); // (one's own move has a number to itself, no `src`: logic/numMerge.ts)
  }
}
/** How many of the 飞弹 have struck boss `m` so far; the last one of a 普攻, which pushes him, is not counted. */
export function boltsOn(m: Mon): number { if (save.cls !== 'mage') return 0; look(); return S.hits.get(m) ?? 0; }
/** Those seen now. */
export const sparksNow = (): readonly Spark[] => { look(); return S.sparks; };
