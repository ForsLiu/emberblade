// Input state. The browser layer (ui/controls.ts) fills it from keyboard, joystick and touch buttons.
import { game } from './state';
import { armPress } from './exosuit';
import { codesOf, type KeyAct } from './keys';
import type { SkillKey } from './data';

export type Action = 'atk' | 'jump' | 'back' | 'roll' | SkillKey;
export interface Joy { active: boolean; x: number; y: number; id: number | null; ox?: number; oy?: number }

/** Keys currently held, by KeyboardEvent.code (either Shift or Ctrl as the left one, logic/keys.ts `canon`). */
export const keys: Record<string, boolean> = {};
/** Axes and run flag (from keys or joystick), held actions, and the buffered action press with its game time. */
export const inp = { ax: 0, ay: 0, run: false, held: {} as Record<string, boolean>, buf: null as Action | null, bufT: 0, /** the way that was down the moment it was pressed, in a hit-stop too, when nobody reads the axes (BACKLOG 337) */ way: null as { x: number; y: number } | null, joy: { active: false, x: 0, y: 0, id: null } as Joy,
  /** A gamepad's stick or cross now (logic/pad.ts), null at rest. */ pad: null as { x: number; y: number; run: boolean } | null };
/** Double-tap run detection: last left / right press and the current run direction. */
export const tap = { last: { dir: 0, t: 0 }, runDir: 0 };

/** Seconds of game time a buffered press stays fresh (logic/hero.ts, and 换剑's kept pick in logic/swap.ts, BACKLOG 101). */
export const BUF_T = 0.3;

/** One press is kept at a time; 天降重装's arms keep their own (BACKLOG 217), so several can be called in one frame or in a hit-stop and none takes the place of the hero's own next move. */
export function press(a: Action): void { if (armPress(a)) return; inp.buf = a; inp.bufT = game.atime; const { x, y } = axesNow(); inp.way = x || y ? { x, y } : null; }

/** A left / right key went down at `now` ms; a second tap within 280 ms starts running that way. */
export function arrowDown(d: number, now: number): void {
  if (tap.last.dir === d && now - tap.last.t < 280) tap.runDir = d;
  tap.last = { dir: d, t: now };
}

export function releaseAll(): void {
  for (const k in keys) keys[k] = false;
  for (const k in inp.held) inp.held[k] = false;
  tap.runDir = 0;
}

const down = (a: KeyAct): number => (codesOf(a).some((c) => keys[c]) ? 1 : 0);
/** What the keys, the joystick or the pad say this very moment. */
function axesNow(): { x: number; y: number; run: boolean } {
  let x = down('right') - down('left'), y = down('down') - down('up'), run = tap.runDir !== 0 && x === tap.runDir;
  const j = inp.joy; if (j.active) { const m = Math.hypot(j.x, j.y); if (m > 0.22) { x = j.x; y = j.y; run = m > 0.85 && Math.abs(j.x) > 0.55; } }
  if (inp.pad) ({ x, y, run } = inp.pad);
  return { x, y, run };
}
export function readAxes(): void { const { x, y, run } = axesNow(); inp.ax = x; inp.ay = y; inp.run = run; }
