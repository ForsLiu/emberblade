// Difficulty (SPEC M5 2., docs/CLASS.md 难度): 普通, 冒险 and 王者, opened per dungeon (冒险 once it is first-cleared, 王者
// once it is cleared on 冒险); what a run's difficulty does to monsters and bosses (level +, HP and attack ×, 王者's
// shorter gap between moves; wind-ups, warnings, hit boxes and armor never change) and to gold; the select screen's
// tabs and lock notes; the save's `diff`. Pure apart from the save and the run it reads.
import { W, game, save as liveSave, type Save } from './state';
import { DIFF_IDS, type DiffId, type DiffSpec } from './data';
import { fill, TXT } from './text';
import { unlocked } from './rooms';
import { lockNote, readyDungeons } from './chapter';

/** A difficulty's numbers (difficulty.json). */
export const diffSpec = (id: DiffId): DiffSpec => W.D.difficulty[id];
/** The numbers of the run under way: 普通 outside a dungeon run (the 修炼场, 训练场, 镜湖 and the gate are always 普通). */
export const runDiff = (): DiffSpec => W.D.difficulty[game.diff] ?? W.D.difficulty.normal;
/** A difficulty's rank: 普通 0, 冒险 1, 王者 2. */
export const diffRank = (id: DiffId): number => DIFF_IDS.indexOf(id);

/**
 * The highest difficulty open on dungeon `i` (SPEC M5 2.): 普通 until its first clear; 冒险 once first-cleared; 王者 once
 * cleared on 冒险 (or 王者). Each dungeon counts on its own.
 */
export function diffOpenTo(i: number, s: Save = liveSave): DiffId {
  if (i >= s.cleared) return 'normal';
  return (s.diff.won[i] ?? 0) >= 1 ? 'king' : 'adventure';
}
/** Difficulty `d` is open on dungeon `i`. */
export const diffOpen = (i: number, d: DiffId, s: Save = liveSave): boolean => diffRank(d) <= diffRank(diffOpenTo(i, s));
/** `state().diffOpen`: the highest difficulty open on each dungeon, in `dungeons` order. */
export const diffOpenAll = (s: Save = liveSave): DiffId[] => readyDungeons(W.D).map((_, i) => diffOpenTo(i, s));

/**
 * The note by a dungeon not open on difficulty `d` (docs/STORY.md 难度（选地下城）): 先用普通打通 / 先用冒险打通, before
 * any other lock note (a level too low, a master or 觉醒 missing); null when it is open there.
 */
export function diffLock(i: number, d: DiffId, s: Save = liveSave): string | null {
  if (d === 'normal' || diffOpen(i, d, s)) return null;
  return TXT.select.needDiff[d];
}

/**
 * What the select screen writes by dungeon `i` on tab `d` (null: it can be entered): the difficulty note first (even when
 * the level is short too, docs/STORY.md 难度（选地下城）), then the usual ones (未解锁, a master or 觉醒 missing, 需要 Lv).
 */
export function dungeonNote(i: number, d: DiffId, s: Save = liveSave): string | null {
  return diffLock(i, d, s) ?? (unlocked(i) ? null : lockNote(i, s));
}

/**
 * What difficulty `d` changes, for the line under the tabs (BACKLOG 235, docs/STORY.md 难度（选地下城）): the monsters, their
 * pace, gold and gear, what a boss drops. A part that changes nothing is left out; 普通 says so.
 */
export function diffEffect(d: DiffId): string[] {
  const s = diffSpec(d), T = TXT.select.diffFx, r = (v: number): number => Math.round(v * 1000) / 10, out: string[] = [];
  if (s.lv || s.hp !== 1 || s.atk !== 1) out.push(fill(T.foe, { 等级: s.lv, 倍数: [s.hp, s.atk] }));
  if (s.cd !== 1) out.push(fill(T.fast, { 百分比: r(1 - s.cd) }));
  if (s.gold !== 1 || s.tierUp) out.push(fill(T.gold, { 倍数: s.gold, 百分比: r(s.tierUp) }));
  if (!out.length) out.push(T.same);
  return [...out, fill(T.drop, { 件数: W.D.drops.equip[d].boss.count ?? 0, 次数: s.pity ?? 0 })];
}

/** The tab row is shown once the first dungeon has been first-cleared (docs/ART.md 界面·难度). */
export const diffTabsShown = (s: Save = liveSave): boolean => s.cleared >= 1;

/** The difficulty a run started on dungeon `i` plays: the picked tab when it is open there (and the tabs are shown), else 普通. */
export function startDiff(i: number, s: Save = liveSave): DiffId {
  const d = s.diff.cur;
  return diffTabsShown(s) && diffOpen(i, d, s) ? d : 'normal';
}

/** The tab picked on the select screen (kept in the save for next time). */
export function pickDiff(d: DiffId, s: Save = liveSave): void { if (DIFF_IDS.includes(d)) s.diff.cur = d; }

/** A run on 冒险 or 王者 got through (its result, or 观星台's staff): that difficulty counts as cleared on this dungeon. */
export function markDiffWon(s: Save = liveSave): void {
  const r = diffRank(game.diff), i = game.dungeon;
  if (r >= 1 && r > (s.diff.won[i] ?? 0)) s.diff.won[i] = r as 1 | 2;
}

/** Repairs a loaded save's `diff`: M4 saves (and anything broken) get `{ cur: 'normal', won: {} }`; bad entries are dropped. */
export function fixDiff(s: Save = liveSave): void {
  const v = (s as { diff?: unknown }).diff as { cur?: unknown; won?: unknown } | undefined;
  const cur = v && typeof v === 'object' && DIFF_IDS.includes(v.cur as DiffId) ? (v.cur as DiffId) : 'normal';
  const won: Record<string, 1 | 2> = {}, raw = v && typeof v === 'object' && v.won && typeof v.won === 'object' ? (v.won as Record<string, unknown>) : {};
  for (const [k, n] of Object.entries(raw)) {
    const i = Number(k);
    if (Number.isInteger(i) && i >= 0 && i < W.D.dungeons.length && (n === 1 || n === 2)) won[i] = n;
  }
  s.diff = { cur, won };
}

/** A monster's or boss's level, HP and attack on the run's difficulty (HP and attack from its 普通 numbers; inert ones never change). */
export function diffMon(lv: number, hp: number, atk: number): { lv: number; hp: number; atk: number } {
  if (!lv) return { lv, hp, atk };
  const X = runDiff();
  return { lv: lv + X.lv, hp: Math.round(hp * X.hp), atk: Math.round(atk * X.atk) };
}

/** The difficulty's name for the HUD and the result (empty on 普通: docs/STORY.md 普通照旧不写). */
export const diffLabel = (id: DiffId = game.diff): string => (id === 'normal' ? '' : diffSpec(id)?.name ?? '');
