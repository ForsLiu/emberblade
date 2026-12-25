// The canvas gets coarser on a phone that cannot keep up (BACKLOG 188, SPEC M7 4.): when too many frames of the last seconds
// of fighting were slow, one step down (data/view.json `res`). The next seconds tell whether that helped: frames as
// long as before are not the picture's doing (a phone saving power shows 30 a second, Q190), so the step is taken back and
// there is no other until the page is opened anew (BACKLOG 227). One that helped stays.
import { W } from './state';

/** The frames of the fight now: their lengths (s) and the sum of what each counts for; `cap` the step in use (canvas pixels per CSS px at most); `trial` the step just left and how long a frame was there (s), until it is known to have helped; `done`: no more steps. */
export interface Res { cap: number; frames: number[]; sum: number; trial: { cap: number; avg: number } | null; done: boolean }
/** A frame counts as this long at most (s), as in logic/frame.ts: one long hang is not two slow seconds. */
const LONG = 0.1;
/** …and is kept as this long at most, which tells whether a step helped: 0.2 s frames become 0.12 s ones on the slowest machines. */
const HANG = 0.5;
export const newRes = (): Res => ({ cap: W.D.view.res.steps[0], frames: [], sum: 0, trial: null, done: false });

/**
 * A frame `dt` s after the last one, on a screen of `dpr` device pixels per CSS px. Only a fight counts (`fighting`): a menu,
 * a pause or a new step starts the seconds over. Returns true when the step has just changed.
 */
export function resFrame(r: Res, dt: number, fighting: boolean, dpr: number): boolean {
  const C = W.D.view.res;
  if (!fighting) { r.frames.length = 0; r.sum = 0; return false; }
  if (r.done) return false;
  r.frames.push(Math.min(dt, HANG)); r.sum += Math.min(dt, LONG);
  if (r.sum < C.secs) return false;
  const over = (cap: number): true => { r.cap = cap; r.frames.length = 0; r.sum = 0; return true; };
  const avg = (r.frames.reduce((n, f) => n + f, 0) - Math.max(...r.frames)) / Math.max(1, r.frames.length - 1), /* (but for the longest: one hang while trying says nothing) */ many = r.frames.filter((f) => f > C.slow).length >= r.frames.length * C.share;
  if (r.trial) { const was = r.trial; r.trial = null; if (many && avg > was.avg * C.gain) { r.done = true; return over(was.cap); } }
  const now = Math.min(r.cap, dpr), next = C.steps.find((s) => s < now);
  if (next !== undefined && many) { r.trial = { cap: r.cap, avg }; return over(next); }
  while (r.sum - Math.min(r.frames[0], LONG) >= C.secs) r.sum -= Math.min(r.frames.shift()!, LONG);
  return false;
}
