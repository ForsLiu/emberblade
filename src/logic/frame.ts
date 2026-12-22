// The fixed-step loop's share per drawn frame (main.ts draws, this steps). BACKLOG 161: `__game.speed(n)` runs n times the
// steps in each frame, for the long e2e runs. Every step is the same 1/60 s one, so a seed plays out identically at any
// speed; and it only counts while the auto-fighter plays: real keys, scenes after it and panels always run at 1.
import { STEP } from './consts';
import { bot } from './bot';
import { tick } from './flow';
import { game } from './state';

export const SPEED_MAX = 6;
/** Steps a frame may run at speed 1; the backlog past them is dropped (a long stall). */
const FRAME_STEPS = 5;
const clock = { speed: 1, acc: 0 };

/** Sets the speed asked for (1 to SPEED_MAX) when given; returns it. */
export function speed(n?: number): number {
  if (n !== undefined) { if (!(Number.isInteger(n) && n >= 1 && n <= SPEED_MAX)) throw new Error(`speed: a whole number 1 to ${SPEED_MAX}`); clock.speed = n; }
  return clock.speed;
}
/** The speed that counts now. */
export const speedNow = (): number => (bot.on && game.mode === 'play' ? clock.speed : 1);

/** Runs the fixed steps for a frame `dt` seconds after the last one (at most 0.1 s of it counts); returns how many ran. */
export function runFrame(dt: number): number {
  const k = speedNow(); let n = 0;
  clock.acc += Math.min(0.1, dt > 0 ? dt : 0) * k;
  while (clock.acc >= STEP && n < FRAME_STEPS * k) {
    tick(STEP); clock.acc -= STEP; n++;
    if (speedNow() < k) { clock.acc = 0; return n; } // the auto-fighter's part just ended (the result, a fall): no fast steps past it
  }
  if (n >= FRAME_STEPS * k) clock.acc = 0;
  return n;
}
