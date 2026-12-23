// How long drawing a frame takes (BACKLOG 176, SPEC M6 16.: a redraw may cost at most 1.5 times what was there). Off unless
// asked for: `__game.perf(seconds)`. While it measures, one pixel is read back after each frame, so the canvas has really
// been painted and not only told to.
import { cx } from './screen';

export interface Perf { frames: number; /** ms a frame. */ avg: number; max: number }
let run: { until: number; sum: number; n: number; max: number; done: (p: Perf) => void } | null = null;
/** Measures the frames of the next `seconds` of real time. */
export const measureDraw = (seconds: number): Promise<Perf> => new Promise((done) => { run = { until: performance.now() + seconds * 1000, sum: 0, n: 0, max: 0, done }; });
/** Draws one frame, timed while a measurement is on. */
export function timed(draw: () => void): void {
  if (!run) { draw(); return; }
  const t0 = performance.now(); draw(); cx.getImageData(0, 0, 1, 1); const t1 = performance.now(), ms = t1 - t0;
  run.sum += ms; run.n++; run.max = Math.max(run.max, ms);
  if (t1 >= run.until) { const r = run; run = null; r.done({ frames: r.n, avg: r.sum / r.n, max: r.max }); }
}
