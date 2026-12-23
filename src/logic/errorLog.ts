// One frame that throws must not stop the game (BACKLOG 186, SPEC M7 2.): the pure half. `guardFrame` runs a frame of
// main.ts's loop and counts the ones in a row that threw; `addError` keeps the last few errors (ui/errors.ts stores them).

/** Errors kept, and frames in a row that must throw before the game gives up. */
export const ERRORS_KEPT = 10, FRAMES_MAX = 60;
/** The longest message and stack kept: the browser's storage is small, and the characters live in it too. */
const MSG_MAX = 300, STACK_MAX = 3000;

export interface ErrorEntry {
  /** When (ISO), and the build: package.json's version + the commit. */ at: string; ver: string;
  /** Where the game was; `dungeon` and `room` count from 1 (0: in none; down 百星井 `room` is the floor). */ scene: string; dungeon: number; room: number;
  msg: string; stack: string;
  /** Times it came up in a row: the same error frame after frame is one entry, or it would push every other one out. */ n: number;
}

/** `list` with `e` at the end; the same error again only counts up (its latest time and place). */
export function addError(list: readonly ErrorEntry[], e: Omit<ErrorEntry, 'n'>): ErrorEntry[] {
  const add = { ...e, msg: e.msg.slice(0, MSG_MAX), stack: e.stack.slice(0, STACK_MAX), n: 1 }, last = list.at(-1);
  if (last && last.msg === add.msg && last.stack === add.stack && last.ver === add.ver) return [...list.slice(0, -1), { ...add, n: last.n + 1 }];
  return [...list, add].slice(-ERRORS_KEPT);
}

/** What was stored, or nothing when it is not a list of errors. */
export function readErrors(v: unknown): ErrorEntry[] {
  return Array.isArray(v) ? v.filter((e): e is ErrorEntry => !!e && typeof e === 'object' && typeof e.msg === 'string' && typeof e.stack === 'string' && typeof e.n === 'number').slice(-ERRORS_KEPT) : [];
}

let streak = 0;
/**
 * Runs one frame; `body` returns how many fixed steps it ran. When it throws: `clean` (the canvas back to a known state), at
 * the FRAMES_MAX-th in a row `giveUp`, and the error goes on to the browser: the console shows it, `window`'s error event logs it.
 * A frame without a step proves nothing (on a 120 Hz screen every other one has none), so it does not end the row.
 */
export function guardFrame(body: () => number, clean: () => void, giveUp: () => void): void {
  try { if (body() > 0) streak = 0; } catch (err) { clean(); if (++streak === FRAMES_MAX) giveUp(); throw err; }
}
