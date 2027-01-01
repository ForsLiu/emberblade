// The 14-slot skill bar (SPEC M3.6 1., BACKLOG 83): which skill sits in which slot (the save's `bar`, one per character;
// the 修炼场 changes only its copy), which key presses which slot, and the two ways it is filled: a new skill goes into the
// first empty slot; a 整理 (new character, old save, every 转职) clears it and lays the learned skills out in the default order.
import { game, save, W } from './state';
import { learned } from './absorb';
import { isSkillKey, skillSpec } from './branch';
import { classSkill } from './heroClass';
import { banner } from './fx';
import { TXT } from './text';
import { actOf, slotOfCode } from './keys';
import { slotSaid } from './padKeys';
import type { Action } from './input';
import type { SkillKey } from './data';

export const BAR_N = 14;
export type Bar = (SkillKey | null)[];
export const emptyBar = (): Bar => Array<SkillKey | null>(BAR_N).fill(null);

/**
 * A skill that a 整理 puts on the bar: learned, and 通用, or any branch's before 转职 (the six basic ones), or the hero's
 * own branch's after it (other branches' stay in the skill page).
 */
function tidyFits(k: SkillKey): boolean {
  const s = skillSpec(k); return !!s && !s.teaches && learned(k) && (s.school === 'common' || !save.branch || s.school === save.branch);
}

/** The bar a 整理 makes now: the default order (`skillbar.order`), learned skills only, from the first slot. */
export function tidyLayout(): Bar {
  const b = emptyBar(); let i = 0;
  for (const k of W.D.skillbar.order) if (i < BAR_N && tidyFits(k)) b[i++] = k;
  return b;
}

/**
 * 整理 (SPEC M3.6 1.): the save's bar is laid out again. True when a learned skill that was on the bar is no longer on
 * it (then the screen says so once, docs/STORY.md M3.6 转职以后).
 */
export function tidyBar(): boolean {
  const before = save.bar ?? [], b = tidyLayout();
  save.bar = b;
  return before.some((k) => !!k && learned(k) && !b.includes(k));
}
/** 整理 after a 转职: the screen says once when another branch's skills went to the skill page. */
export function tidyAfterChange(): void { if (tidyBar()) banner(TXT.barTidy); }

/** A skill just learned goes into the first empty slot. False when the bar is full (it is only in the skill page then). */
export function placeNew(k: SkillKey): boolean {
  if (save.bar?.length !== BAR_N) save.bar = tidyLayout();
  if (save.bar.includes(k)) return true;
  const i = save.bar.indexOf(null); if (i < 0) return false;
  save.bar[i] = k; return true;
}

/**
 * Old saves and anything broken: a bar of 14 known skill ids of the hero's class or empties, no doubles; a save without one gets a 整理.
 * `fresh` (BACKLOG 85) keeps known ids, once each; a save from before it has none: what the new rules teach it that a
 * 整理 would put on the bar and is not there yet goes into the empty slots (the layout the player made stays).
 */
export function fixBar(): void {
  const known = (k: unknown): k is SkillKey => typeof k === 'string' && isSkillKey(k) && classSkill(k);
  const b = save.bar as unknown, old = !Array.isArray(save.fresh);
  save.fresh = old ? [] : save.fresh.filter((k, i, a) => known(k) && a.indexOf(k) === i);
  if (!Array.isArray(b) || b.length !== BAR_N) { save.bar = emptyBar(); tidyBar(); return; }
  const seen = new Set<string>();
  save.bar = b.map((k) => (known(k) && !W.D.skills[k].teaches /* (never on it, BACKLOG 332) */ && !seen.has(k) && seen.add(k) ? k : null));
  if (old) for (const k of tidyLayout()) if (k && !save.bar.includes(k)) placeNew(k);
}

/**
 * The skills a master lends in the 训练场 (SPEC M3.6 5.): while trying them, `save.branch` is theirs; the skills of that
 * branch a master teaches (learned with it lent).
 */
const lentSkills = (): SkillKey[] =>
  game.train?.near ? Object.keys(W.D.skills).filter((k): k is SkillKey => { const s = skillSpec(k); return !!s && s.school === save.branch && 'master' in s.from && learned(k); }) : [];
/**
 * The bar in use now: the save's. Near a master in the 训练场 the skill they teach sits for a while in the first empty
 * slot, or over Alt when there is none (the hero's own layout is untouched and comes back on walking away). A save that
 * never went through fixSave (the tests, the debug interface) uses the 整理 of what it knows.
 */
export function barNow(): Bar {
  const own = save.bar?.length !== BAR_N ? tidyLayout() : save.bar, lent = lentSkills();
  if (!lent.length) return own;
  const b = own.slice();
  for (const k of lent) { if (b.includes(k)) continue; const i = b.indexOf(null); b[i < 0 ? BAR_N - 1 : i] = k; }
  return b;
}
/** The two pages of touch keys (slot numbers): the class's own, or everyone's. */
export const barPages = (): number[][] => W.D.skillbar.pagesBy[save.cls] ?? W.D.skillbar.pages;
/** Skill `k` sits in a slot: only those can be cast, by a key or a bot (SPEC M3.6 1.). */
export const inBar = (k: SkillKey): boolean => barNow().includes(k);
/** The skill in slot `i`, or null. */
export const slotSkill = (i: number): SkillKey | null => barNow()[i] ?? null;
/** The key label of the slot skill `k` sits in ('' when it is not on the bar). */
export function keyLabel(k: SkillKey): string {
  const i = barNow().indexOf(k); return i < 0 ? '' : slotSaid(i);
}
/** The skill ids on the bar, in slot order. */
export const barSkills = (): SkillKey[] => barNow().filter((k): k is SkillKey => !!k);
/** What key code `c` does now: a fixed move, or the skill in the slot it presses (an empty slot: nothing); the keys are in logic/keys.ts. */
export function keyAction(c: string): Action | null {
  const s = slotOfCode(c); if (s >= 0) return slotSkill(s);
  const a = actOf(c); return a === 'atk' || a === 'jump' || a === 'roll' || a === 'back' ? a : null;
}

/**
 * The skill page (SPEC M3.6 2., BACKLOG 84): learned skill `k`, picked up from slot `from` (-1: from the list), dropped
 * on slot `to` (null: outside the slots). Into a slot: from another slot the two swap; from the list it goes in and the
 * skill that was there goes back to the skill page (a skill already elsewhere on the bar counts as dragged from there).
 * Outside the slots: dragged from a slot, that slot is left empty; from the list, nothing. True when the bar changed.
 */
export function dropSkill(k: SkillKey, from: number, to: number | null): boolean {
  if (!learned(k) || skillSpec(k)?.teaches) return false; // (a shape of 火花's is had through 换形, BACKLOG 332)
  if (save.bar?.length !== BAR_N) save.bar = tidyLayout();
  const b = save.bar, at = b.indexOf(k), src = at >= 0 ? at : -1;
  if (from >= 0 && b[from] !== k) return false; // the bar changed under the drag
  if (to === null) { if (src < 0 || from < 0) return false; b[src] = null; return true; }
  if (to < 0 || to >= BAR_N || to === src) return false;
  if (src >= 0) b[src] = b[to];
  b[to] = k;
  return true;
}
