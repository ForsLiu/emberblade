// A one-time nudge from the hero during a boss fight (SPEC M5 1d, docs/STORY.md M5 用的文案·M4 留下的两句提示):
// 赛琳娜 has her `hint` (bosses.json): on a first clear, at the start of her `winds`-th move of the fight, if she has not
// been interrupted yet this fight, the hero says the line — once (flags.seen), never on a star shade or in the 修炼场.
// The line is a bubble only: nothing locks, nothing pauses (叙事铁律 4).
import { game, save, W } from './state';
import { bossOf } from './rooms';
import { sayOnce } from './bubbles';
import type { Mon } from './types';

/** The hint is on for this boss now: it has one, a first clear, not a star shade, not the 修炼场. */
const hintOn = (e: Mon): boolean => !!bossOf(e).hint && !e.shade && !game.dojo && game.dungeon >= save.cleared;

/** A move of this boss starts (boss.ts startMove): counts it and says the hint when it is due. */
export function hintOnStart(e: Mon): void {
  e.winds = (e.winds ?? 0) + 1;
  const h = bossOf(e).hint;
  if (!h || !hintOn(e) || e.broke || e.winds !== h.winds || !W.hero) return;
  sayOnce(h.line, W.hero);
}

/** The boss was interrupted (combat.ts interrupt): no hint this fight. */
export function hintOnBreak(e: Mon): void { e.broke = true; }
