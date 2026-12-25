// The canvas gets coarser on a phone that cannot keep up (BACKLOG 188, SPEC M7 4.): when too many frames of the last seconds
// of fighting were slow, one step down (data/view.json `res`). The next seconds tell whether that helped: frames as
// long as before are not the picture's doing (a phone saving power shows 30 a second, Q190), so the step is taken back and
// there is no other until the page is opened anew (BACKLOG 227). One that helped stays.
import { W } from './state';

/** The frames of the fight now: their lengths (s) and the sum; `cap` the step in use (canvas pixels per CSS px at most); `trial` the step just left and how long a frame was there (s), until it is known to have helped; `done`: no more steps. */
export interface Res { cap: number; frames: number[]; sum: number; trial: { cap: number; avg: number } | null; done: boolean }
/** A frame counts as this long at most (s), as in logic/frame.ts: one long hang is not two slow seconds. */
const LONG = 0.1;
export const newRes = (): Res => ({ cap: W.D.view.res.steps[0], frames: [], sum: 0, trial: null, done: false });

/**
 * A frame `dt` s after the last one, on a screen of `dpr` device pixels per CSS px. Only a fight counts (`fighting`): a menu,
 * a pause or a new step starts the seconds over. Returns true when the step has just changed.
 */
export function resFrame(r: Res, dt: number, fighting: boolean, dpr: number): boolean {
  const C = W.D.view.res;
  if (!fighting) { r.frames.length = 0; r.sum = 0; return false; }
  if (r.done) return false;
  dt = Math.min(dt, LONG); r.frames.push(dt); r.sum += dt;
  if (r.sum < C.secs) return false;
  const avg = r.sum / r.frames.length, over = (cap: number): true => { r.cap = cap; r.frames.length = 0; r.sum = 0; return true; };
  if (r.trial) { const was = r.trial; r.trial = null; if (avg > was.avg * C.gain) { r.done = true; return over(was.cap); } }
  const slow = r.frames.filter((f) => f > C.slow).length, now = Math.min(r.cap, dpr), next = C.steps.find((s) => s < now);
  if (next !== undefined && slow >= r.frames.length * C.share) { r.trial = { cap: r.cap, avg }; return over(next); }
  while (r.sum - r.frames[0] >= C.secs) r.sum -= r.frames.shift()!;
  return false;
}
