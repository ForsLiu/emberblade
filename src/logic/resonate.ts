// 共鸣核心 (BACKLOG 263, SPEC M9 三个觉醒, docs/CLASS.md 召唤师的觉醒技): 召唤师's 觉醒技 on the shared frame (logic/awake.ts). While it is on:
// - his 精灵 hold none of his MP (what they held comes back as it opens, and may pay for it), so he calls as many as he likes; all but the 石魔像 come two at a time;
// - the lines of all kinds are one net: each 精灵 to him and to the `near` nearest others, `wide` × as wide. It strikes an enemy once, for as many lines as there are kinds;
// - each skill he uses: every 精灵 strikes once more, × `again`, and the net flares over whoever is on it;
// - 替身 and 共鸣爆发 come back in `cd` × their time; 替身 draws the whole net tight, 共鸣爆发 leaves no gap (both: logic/bond.ts);
// - a 完美格挡: the net draws in on whoever struck, and the 精灵 near go for them.
// The state over: they hold his MP again, `keep` of it at most, so he has some to go on with; the rest go one after another, the first come first. Pressed again: 星灵 (BACKLOG 264, logic/stag.ts). Numbers: data/skills.json `resonate`.
import { game, save, sfx, W } from './state';
import { burst, shake } from './fx';
import { awakeNow, recordReact, type Awake } from './awake';
import { skillSpec } from './branch';
import { hitTarget } from './combat';
import { foe, striking } from './machines';
import { mergedFrom } from './numMerge';
import { bonded, bondCore, heldSum, linesNow, linesOver, piecesOver } from './bond';
import { spiritsAgain, spiritsPart, type Spirit } from './spirits';
import { resetStag, stagTick } from './stag';
import type { SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type Net = NonNullable<NonNullable<SkillSpec['awaken']>['resonate']>;
type End = Hero | Spirit;
type Pt = { x: number; y: number };

/** `over`: when the state was over; `flare`: when the net flared last, `lit`: the pieces somebody was on; `pull`: whom it drew in on, when, and from where (the drawing). */
const S = { state: null as Awake | null, keep: 1, at: -Infinity, over: -Infinity, flare: -Infinity, lit: [] as { a: End; b: End; u: number }[], pull: null as { m: Mon; at: number; from: Pt[] } | null };
/** A new run, 一键复位, another branch or class. */
export function resetResonate(): void { Object.assign(S, { state: null, at: -Infinity, over: -Infinity, flare: -Infinity, lit: [], pull: null }); resetStag(); }
/** A new room: what was seen stays in the last one. */
export function resonateLeaves(): void { S.pull = null; S.flare = -Infinity; }
/** For the drawing. */
export const resonateSeen = (): Readonly<typeof S> => S;
export const litNow = (): readonly { a: End; b: End; u: number }[] => S.lit;

/** The state's data while it is on, else null. */
export const netNow = (): Net | null => { const a = awakeNow(), s = a && skillSpec(a.key); return s && s.school === save.branch && bondCore() ? s.awaken?.resonate ?? null : null; };
/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const resonateCd = (k: string): number => { const N = netNow(), s = N && skillSpec(k); return N && (s?.trade || s?.chord) ? N.cd : 1; };
/** How many of kind `kind` one call brings. */
export const comeTogether = (kind: string): number => { const N = netNow(); return N && kind !== 'golem' ? N.pair : 1; };

/** The MP his 精灵 hold, that opening skill `k` gives back: 0 for any other skill, and in the state. */
const owed = (k: string): number => { const s = skillSpec(k), h = W.hero; return s?.awaken?.resonate && h && bondCore() && !awakeNow() ? Math.round(h.maxMp * Math.min(1, heldSum())) : 0; };
/** What skill `k` of price `mp` takes of the MP he has: what comes back pays first (blood.ts mpCost). */
export const leftToPay = (k: string, mp: number): number => Math.max(0, mp - owed(k));
/** What is over once it is paid (logic/hero.ts). */
export const comesBack = (k: string, mp: number): number => Math.max(0, owed(k) - mp);

/** The pieces of the net: each to the hero, and to the `near` nearest others, no piece twice. */
export function netWays(h: Hero, all: readonly Spirit[], near: number): [End, End][] {
  const out: [End, End][] = all.map((q) => [h, q]), had = new Set<number>(), n = all.length;
  all.forEach((q, i) => {
    const l = all.map((o, j) => ({ j, d: j === i ? Infinity : (o.x - q.x) ** 2 + (o.y - q.y) ** 2 })).sort((a, b) => a.d - b.d).slice(0, Math.min(near, n - 1));
    for (const { j } of l) { const id = Math.min(i, j) * n + Math.max(i, j); if (!had.has(id)) { had.add(id); out.push([q, all[j]]); } }
  });
  return out;
}

/** The hero used skill `k` (logic/hero.ts). */
export function resonateReact(h: Hero, k: string): void {
  const N = netNow(); if (!N || skillSpec(k)?.awaken || !bonded().length) return; recordReact(k); spiritsAgain(N.again, N.wait);
  S.flare = game.atime; S.lit = []; sfx('netFlare'); const key = awakeNow()!.key, C = bondCore()!, L = linesNow(), seen = game.focus;
  striking(() => mergedFrom(key, () => { for (const m of [...W.ents]) if (foe(m) && m.z < C.top && linesOver(m, 1, L) > 0) { S.lit.push(...piecesOver(m, L).slice(0, 3)); hitTarget(h, m, N.flare, h.x, key, h.cast); burst(m.x, m.y, m.z + 16, 3, LEAF, 80, 0.25, 2); } }));
  if (seen && !seen.dead) game.focus = seen;
}
/** A 完美格挡 stopped a hit from `by` (combat.hitTarget). Nobody known (a bullet's): nothing. */
export function resonateGuard(by: Attacker): void {
  const N = netNow(), h = W.hero, m = by as Mon, all = bonded(); if (!N || !h || !all.length || !W.ents.includes(m) || !foe(m)) return;
  const near = all.filter((q) => Math.hypot(q.x - m.x, q.y - m.y) <= N.guard.near), key = awakeNow()!.key; S.pull = { m, at: game.atime, from: [h, ...all].map((q) => ({ x: q.x, y: q.y })) };
  spiritsAgain(1, N.wait, (q) => near.includes(q), m); striking(() => mergedFrom(key, () => hitTarget(h, m, N.guard.hit, h.x, key, h.cast))); burst(m.x, m.y, m.z + m.h * 0.5, 12, LEAF, 130, 0.35, 3); shake(3); sfx('netPull'); recordReact('guard');
}

/** Each step, right after the state's own clock (logic/flow.ts). */
export function resonateTick(h: Hero): void {
  stagTick(h);
  const a = netNow() ? awakeNow() : null; if (h.dead) { resetResonate(); return; }
  if (a && S.state !== a) { S.state = a; S.keep = netNow()!.keep; S.at = game.atime; sfx('resonate'); for (const q of bonded()) burst(q.x, q.y, q.z + 10, 5, LEAF, 60, 0.4, 2); }
  else if (!a && S.state) { S.state = null; S.over = game.atime; S.pull = null; for (let n = 0; heldSum() > S.keep + 1e-9 && spiritsPart(0.1 * n); n++); }
}
const LEAF = '#3fcf6e';
