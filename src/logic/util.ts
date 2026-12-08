// Small math helpers shared by logic and rendering.
import { fxRandom, random } from './rng';

/** Game-stream random in [a, b). */
export const rnd = (a: number, b: number): number => a + random() * (b - a);
export const irnd = (a: number, b: number): number => Math.floor(rnd(a, b + 1));
/** Fx-stream random in [a, b): rendering only. */
export const fxRnd = (a: number, b: number): number => a + fxRandom() * (b - a);
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
/** Seconds as m:ss. */
export const fmtTime = (t: number): string => {
  t = Math.floor(t);
  return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
};
