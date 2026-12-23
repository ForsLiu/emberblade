// Work done once a fixed step (BACKLOG 187, SPEC M7 3.): the hero's stats and set counts are asked for dozens of times in a
// step and change a few times a run. Only inside `tick` is an answer kept, and only until the step ends or `stale()` says
// what it came from changed (heroStats.ts `syncHero`); a panel, the drawing and a test always get a fresh one.
let inStep = false, epoch = 0;

/** `work`, run once a step; what it gives is frozen, since everybody gets the same object. */
export function oncePerStep<T extends object>(work: () => T): () => T {
  let at = -1, kept: T | null = null;
  return () => {
    if (inStep && kept && at === epoch) return kept;
    const v = Object.freeze(work()) as T;
    if (inStep) { kept = v; at = epoch; }
    return v;
  };
}
/** The gear, level, branch or the 修炼场's numbers changed: the next one to ask gets a new answer. */
export const stale = (): void => { epoch++; };
/** Runs one fixed step (flow.ts `tick`). */
export function inOneStep(run: () => void): void {
  epoch++; inStep = true;
  try { run(); } finally { inStep = false; }
}
