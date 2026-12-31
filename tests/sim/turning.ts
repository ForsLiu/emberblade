// Whoever a test keeps standing in one place still turns to whom he fights (BACKLOG 312b). `tick()` reads the axes anew each step, so `inp.ax` set by a test is gone before the hero sees it: a direction goes in by `inp.pad`,
// and is let go again right after the step, or it would drive the bot that plays next.
import { STEP } from '../../src/logic/consts';
import { tick } from '../../src/logic/flow';
import { inp } from '../../src/logic/input';
import type { Hero } from '../../src/logic/types';

let turns = 0;
/** How often somebody has turned round by it since this was last asked: a test that says its hero turns shows that he did. */
export function turned(): number { const n = turns; turns = 0; return n; }

/** One step of the game, the hero turning to the side `d` if he looks the other way. */
export function tickFacing(h: Hero, d: number): void {
  const away = h.face !== d;
  inp.pad = away ? { x: d, y: 0, run: false } : null; tick(STEP); inp.pad = null;
  if (away && h.face === d && h.state !== 'hurt') turns++;
}
