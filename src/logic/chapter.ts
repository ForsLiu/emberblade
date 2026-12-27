// Chapters (SPEC M4 2.): which dungeons belong to which chapter, what entering a chapter 2 dungeon needs on top of the
// order and the level, the 落星镇 guide after 第一章结尾 (docs/STORY.md 落星镇指路（第二章）), who is away from town,
// and the skill a star core teaches by branch. Pure: everything comes from the save and the data.
import { W, save as liveSave, type Save } from './state';
import { STORY } from './story';
import { fill, TXT } from './text';
import { isShut } from './classes';
import type { BossData, BranchId, GameData } from './data';

/** The dungeons without the ones still being built (`soon`, BACKLOG 162; always last in the list): what first clears, drops and 百星井 count with. */
export const readyDungeons = (D: GameData): GameData['dungeons'] => D.dungeons.filter((d) => !d.soon);
/** How many there are: `cleared` never goes above it. */
export const shownCount = (): number => readyDungeons(W.D).length;
/** Indices into `dungeons` of chapter `c`, in order. */
export const chapterDungeons = (c: number): number[] => W.D.dungeons.flatMap((d, i) => (d.chapter === c ? [i] : []));
/** Index of the last chapter 1 dungeon (黄铜大厅): its first clear leads to the gate scene. */
export const lastCh1 = (): number => { const c = chapterDungeons(1); return c.length ? c[c.length - 1] : W.D.dungeons.length - 1; };
/** The chapter 2 group is shown: 第一章结尾 seen and the data has chapter 2 dungeons. */
export const ch2Shown = (s: Save = liveSave): boolean => s.finished && chapterDungeons(2).length > 0;
/** 黄铜大厅 is beaten and the gate scene 「请帖」 has not been played to its end (the game was shut before or in it): 出发 leads there, chapter two waits behind it (BACKLOG 231). */
export const gateWaits = (s: Save = liveSave): boolean => s.cleared > lastCh1() && !s.finished;
/** The chapter the save is in (`state().chapter`): 3 (终幕) once 观星台 is beaten, 2 once the chapter 2 group is shown, else 1. */
export const chapterNow = (s: Save = liveSave): number => (s.beat ? 3 : ch2Shown(s) ? 2 : 1);

/** The dungeon whose boss is `boss` has been cleared (the save keeps first clears in order); false when there is none. */
export const bossCleared = (boss: string, s: Save = liveSave): boolean => {
  const i = W.D.dungeons.findIndex((d) => d.boss === boss);
  return i >= 0 && i < s.cleared;
};

/** What dungeon `i` still needs on top of order and level (SPEC M4 2., M6 3.): 'later' (chapter two and on, not made for this class yet: SPEC M8 4.), 'ch1End', 'branch', 'awakened', 'beat' or null. */
export function unmetNeed(i: number, s: Save = liveSave): 'later' | 'ch1End' | 'branch' | 'awakened' | 'beat' | null {
  const n = W.D.dungeons[i]?.need;
  if ((W.D.dungeons[i]?.chapter ?? 1) > 1 && isShut(s.cls, 'ch2')) return 'later';
  if (!n) return null;
  if (n.ch1End && !s.finished) return 'ch1End';
  if (n.branch && !s.branch) return 'branch';
  if (n.awakened && !s.flags.awakened) return isShut(s.cls, 'lake') ? 'later' : 'awakened'; // (nowhere to awaken yet, BACKLOG 261)
  if (n.beat && !s.beat) return 'beat';
  return null;
}

/**
 * Why dungeon `i` is locked (docs/STORY.md 选地下城（第二章）), saying what is still to do and where (BACKLOG 231): not its
 * turn yet: the one before it (星阶, once 玛格 is away: her); a master or 觉醒 missing (that note only, even when the level
 * is short too; 觉醒: 玛格 first, then Lv 35, then the 镜湖); else the level.
 */
export function lockNote(i: number, s: Save = liveSave): string {
  const dgs = W.D.dungeons, magGone = !!dgs[i]?.need?.awakened && awayFromTown('mag', s);
  if (i > s.cleared) return magGone ? TXT.select.needMag : fill(TXT.select.needPrev, { 座: dgs[i - 1]?.name ?? '' });
  const n = unmetNeed(i, s);
  if (n === 'later') return TXT.classLocked;
  if (n === 'branch') return TXT.select.needBranch;
  if (n === 'awakened') return magGone ? TXT.select.needMag : s.lv < STORY.lake.lv ? fill(TXT.select.needLakeLv, { 等级: STORY.lake.lv }) : TXT.select.needAwake;
  if (n) return TXT.ui.locked;
  const lv = W.D.dungeons[i]?.lv ?? 1;
  return s.lv < lv ? fill(TXT.level.need, { 等级: lv }) : TXT.ui.locked;
}

/** Cleared dungeons of chapter `c` (the card's 打通 {座}). */
export const clearedIn = (c: number, s: Save = liveSave): number => chapterDungeons(c).filter((i) => i < s.cleared).length;

/** The 落星镇 guide after 第一章结尾 with a master picked (null before that, or once 终幕 is over: town.done). */
export function guide2Key(s: Save): string | null {
  if (!ch2Shown(s) || !s.branch || s.over || isShut(s.cls, 'ch2')) return null;
  for (const st of STORY.guide2.steps) {
    if (st.after && !bossCleared(st.after, s)) continue;
    if (st.awakened && !s.flags.awakened) continue;
    if (st.below !== undefined && s.lv >= st.below) continue;
    return isShut(s.cls, 'lake') && st.key.startsWith('town.d8') ? null : st.key; // the 镜湖 is not made for this class yet (SPEC M8 4.)
  }
  return null;
}

/** Person `who` is away from town (玛格 from 星塔's clear until she is rescued). */
export const awayFromTown = (who: string, s: Save): boolean => {
  const boss = STORY.guide2.away[who];
  return !!boss && bossCleared(boss, s) && !s.flags.rescued[who];
};

/** The skill boss `b`'s star core teaches a hero of class `cls` and branch `br`: the branch's own, else the class's; null when the table has neither (nothing to absorb). */
export function coreSkill(b: BossData | undefined, br: BranchId | null, cls: string = liveSave.cls): string | null {
  const k = b?.skill;
  if (!k) return null;
  if (typeof k === 'string') return k;
  return (br && k[br]) || k[cls] || null;
}
