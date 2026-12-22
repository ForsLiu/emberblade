// The one place random numbers come from. Two streams:
// - the game stream drives everything the simulation decides (crits, drops, AI, the auto-fight bot); it is reseeded at
//   the start of every run, so a fixed seed replays a run exactly;
// - the fx stream is for rendering and audio only (screen shake jitter, torch flicker, noise), so drawing frames at a
//   different rate never changes the simulation.

/** mulberry32: small, fast, good enough for a game. Returns a generator of floats in [0, 1). */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Park–Miller generator kept for the pre-rendered backdrop so its pixels stay exactly as in the prototype. */
export function makeLcg(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

let fx = makeRng(Date.now());
let current = 1;
let gameRng = makeRng(current);
/** Seed used by every new run; null picks a fresh one each run. */
let fixed: number | null = null;

/** Restarts the game stream from `seed`. */
export function setSeed(seed: number): void { current = seed >>> 0; gameRng = makeRng(current); }
export const getSeed = (): number => current;
/** Fixes the seed for all following runs (null: a new seed every run). */
export function fixSeed(seed: number | null): void { fixed = seed === null ? null : seed >>> 0; }
export const fixedSeed = (): number | null => fixed;
/** Called when a run starts: reseeds the game stream with the fixed seed or a fresh one, and returns it. */
export function seedRun(): number { setSeed(fixed ?? Math.floor(fx() * 4294967296)); return current; }

let override: (() => number) | null = null;
/** Tests: replace the game stream with a fixed function (null restores it). */
export function overrideRandom(fn: (() => number) | null): void { override = fn; }

/** Runs `fn` with the game stream left where it is (its draws come from the fx stream): for things that must not change how a fixed seed plays out. */
export function aside<T>(fn: () => T): T { const o = override; override = () => fx(); try { return fn(); } finally { override = o; } }

/** Game stream: use for anything that changes the simulation. */
export const random = (): number => (override ? override() : gameRng());
/** Fx stream: rendering and audio only. */
export const fxRandom = (): number => fx();
/** Reseeds the fx stream (tests). */
export function setFxSeed(seed: number): void { fx = makeRng(seed); }
