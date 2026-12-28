// 时空回廊 (BACKLOG 265, SPEC M9 三个觉醒, docs/CLASS.md 奇术师的觉醒技): 奇术师's 觉醒技 on the shared frame (logic/awake.ts). While it is on:
// - each skill that leaves a 旧我 leaves one for each of `after`, that many s later, × `mult` each (logic/past.ts); so do the skills in `also`, the 大飞弹 among them (a 精灵 one of them calls stays `stay` s);
// - 后跳, 前滚翻 and 闪现 leave one where they set off, who throws a 大飞弹, × `bolt`, at the nearest; 传送门 and 时差 one at each door, at each end of the circle, who throws at once;
// - the skills in `quick` come back in `cd` × their time; 时停 settled bursts once more at the feet of each it was settled on (`burst`);
// - a 完美格挡 opens a book on whoever struck (logic/ledger.ts).
// Pressed again: 终焉时刻 (logic/still.ts). The state over: those still waiting do their part all the same. Numbers: data/skills.json `corridor`.
import { game, save, sfx, W } from './state';
import { awakeNow, recordReact } from './awake';
import { skillSpec } from './branch';
import { hitTarget } from './combat';
import { blast } from './blast';
import { mergedFrom } from './numMerge';
import { striking } from './machines';
import { burst } from './fx';
import { TXT } from './text';
import { throwsBolt } from './mage';
import { pastSooner } from './past';
import { openBook } from './ledger';
import type { SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type Corridor = NonNullable<NonNullable<SkillSpec['awaken']>['corridor']>;
const TIME = '#9b6bff';
/** Where 时停 burst once more at somebody's feet, and when (the drawing). */
const rings: { x: number; y: number; r: number; at: number }[] = [];
export const ringsNow = (): readonly { x: number; y: number; r: number; at: number }[] => rings;
/** How long one is seen, s. */
export const RING = 0.2;

/** The state's data while it is on, else null. */
export const corridorNow = (): Corridor | null => { const a = awakeNow(), s = a && skillSpec(a.key); return s && s.school === save.branch ? s.awaken?.corridor ?? null : null; };
/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const corridorCd = (k: string): number => { const N = corridorNow(); return N?.quick.includes(k) ? N.cd : 1; };

/** The hero used skill `k` (logic/hero.ts; he stands where it set off). */
export function corridorReact(h: Hero, k: string): void {
  const N = corridorNow(), s = skillSpec(k); if (s?.awaken?.corridor) sfx('corridor'); if (!N || !s || s.awaken) return;
  if (s.past || N.also.includes(k) || N.quick.includes(k) || s.blink || s.portal || s.drift) recordReact(k); if (s.blink) corridorLeft(h);
}
/** 后跳, 前滚翻 or 闪现 sets off: one stays where it did. */
export function corridorLeft(h: Hero): void { const N = corridorNow(); if (N) throwsBolt(h, h, N.after[0] * pastSooner(), N.bolt); }
/** 传送门 or 时差 is open: one at each of `at`, who throws at once. */
export function corridorOpens(h: Hero, at: { x: number; y: number }[]): void { const N = corridorNow(); if (N) for (const p of at) throwsBolt(h, p, 0, N.bolt); }
/** A 完美格挡 stopped a hit from `by` (combat.hitTarget): it is in a book from now on. Nobody known (a bullet's): nothing. */
export function corridorGuard(by: Attacker): void { const m = by as Mon, h = W.hero; if (corridorNow() && h && W.ents.includes(m) && openBook(h, m)) recordReact('guard'); }
/** 时停 was settled on each of `l`: at the feet of each, once more; no crit, into no book. */
export function corridorBursts(h: Hero, l: readonly Mon[], cast: number): void {
  const N = corridorNow(), key = TXT.tip.parts.settle; if (!N) return;
  for (const { x, y } of l.map((m) => ({ x: m.x, y: m.y }))) {
    striking(() => mergedFrom(key, () => blast({ x, y }, N.burst, { big: 1, src: key, cast, own: false, by: (m, hit, from) => m.kind !== 'prop' && hitTarget(h, m, { ...hit, unbooked: true }, from, key, cast) })));
    while (rings.length && Math.abs(game.atime - rings[0].at) > RING) rings.shift(); rings.push({ x, y, r: N.burst.r, at: game.atime }); burst(x, y, 6, 6, TIME, 110, 0.3, 2);
  }
}
