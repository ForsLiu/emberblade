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
const clock = { speed: 1, acc: 0, was: 1 };

/** Sets the speed asked for (1 to SPEED_MAX) when given; returns it. */
export function speed(n?: number): number {
  if (n !== undefined) { if (!(Number.isInteger(n) && n >= 1 && n <= SPEED_MAX)) throw new Error(`speed: a whole number 1 to ${SPEED_MAX}`); clock.speed = n; }
  return clock.speed;
}
/** The speed that counts now (天洞's last blow and its show run at 1, BACKLOG 166b). */
export const speedNow = (): number => (bot.on && game.mode === 'play' && !game.choice ? clock.speed : 1);

/** What a faster frame never runs past, so the moment is drawn and a check once per frame sees it: a new room, the door open, the boss fallen. */
const moment = (): string => `${game.room} ${game.doorOpen} ${!!game.boss?.dead}`;

/** Runs the fixed steps for a frame `dt` seconds after the last one (at most 0.1 s of it counts); returns how many ran. */
export function runFrame(dt: number): number {
  const k = speedNow(), at = moment(); let n = 0;
  if (k < clock.was) clock.acc = 0; // steps a faster frame left over are not run at speed 1
  clock.was = k;
  clock.acc += Math.min(0.1, dt > 0 ? dt : 0) * k;
  while (clock.acc >= STEP && n < FRAME_STEPS * k) {
    clock.acc -= STEP; tick(STEP); n++; // taken off first: a step that throws is not run again (BACKLOG 186)
    if (speedNow() < k) { clock.acc = 0; return n; } // the auto-fighter's part just ended (the result, a fall): no fast steps past it
    if (k > 1 && moment() !== at) return n; // the steps left run in the next frame
  }
  if (n >= FRAME_STEPS * k) clock.acc = 0;
  return n;
}
