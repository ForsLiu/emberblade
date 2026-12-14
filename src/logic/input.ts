// Input state. The browser layer (ui/controls.ts) fills it from keyboard, joystick and touch buttons.
import { game } from './state';
import type { SkillKey } from './data';

export type Action = 'atk' | 'jump' | 'back' | 'roll' | SkillKey;
export interface Joy { active: boolean; x: number; y: number; id: number | null; ox?: number; oy?: number }

/** Keys currently held, by KeyboardEvent.code. */
export const keys: Record<string, boolean> = {};
/** Axes and run flag (from keys or joystick), held actions, and the buffered action press with its game time. */
export const inp = { ax: 0, ay: 0, run: false, held: {} as Record<string, boolean>, buf: null as Action | null, bufT: 0, joy: { active: false, x: 0, y: 0, id: null } as Joy };
/**
 * The fixed keys (K is no longer a spare jump, BACKLOG 82: it opens the skill panel). The 14 skill keys press whatever
 * sits in their slot of the skill bar (data/skillbar.json, logic/skillbar.ts; BACKLOG 83).
 */
export const KEYMAP: Record<string, Action> = { KeyX: 'atk', KeyJ: 'atk', KeyC: 'roll', Space: 'jump', KeyZ: 'back', KeyL: 'back' };
/** Double-tap run detection: last arrow press and the current run direction. */
export const tap = { last: { dir: 0, t: 0 }, runDir: 0 };

/** Seconds of game time a buffered press stays fresh (logic/hero.ts, and 换剑's kept pick in logic/swap.ts, BACKLOG 101). */
export const BUF_T = 0.3;

export function press(a: Action): void { inp.buf = a; inp.bufT = game.atime; }

/** An arrow key went down at `now` ms; a second tap within 280 ms starts running that way. */
export function arrowDown(d: number, now: number): void {
  if (tap.last.dir === d && now - tap.last.t < 280) tap.runDir = d;
  tap.last = { dir: d, t: now };
}

export function releaseAll(): void {
  for (const k in keys) keys[k] = false;
  for (const k in inp.held) inp.held[k] = false;
  tap.runDir = 0;
}

export function readAxes(): void {
  let x = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), y = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0), run = tap.runDir !== 0 && x === tap.runDir;
  const j = inp.joy; if (j.active) { const m = Math.hypot(j.x, j.y); if (m > 0.22) { x = j.x; y = j.y; run = m > 0.85 && Math.abs(j.x) > 0.55; } }
  inp.ax = x; inp.ay = y; inp.run = run;
}
