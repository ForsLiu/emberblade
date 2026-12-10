// 陨落 (BACKLOG 11): each fall shows one small thing the hero forgot. No repeats until every one has been used,
// then the list starts over (docs/STORY.md 陨落时忘掉的小事). The used ones live in the save.
import { random } from './rng';
import { fmt, TXT } from './text';
import { save } from './state';
import { recordForgot } from './stats';

/** Drops invalid or duplicate entries from `save.forgot`, and starts over when every thing has been used. */
export function fixForgot(): void {
  const n = TXT.forgotten.length, raw: unknown[] = Array.isArray(save.forgot) ? save.forgot : [];
  const ok = raw.filter((v): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n);
  save.forgot = [...new Set(ok)];
  if (save.forgot.length >= n) save.forgot = [];
  // the notebook keeps repeats (a thing can be forgotten again in a later cycle); only bad entries go
  const log: unknown[] = Array.isArray(save.forgotLog) ? save.forgotLog : [];
  save.forgotLog = log.filter((v): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n);
}

/** Picks a thing not used yet in this cycle, records it, and returns its index. */
export function pickForgotten(): number {
  fixForgot();
  const used = new Set(save.forgot), left = TXT.forgotten.map((_, i) => i).filter((i) => !used.has(i));
  const i = left[Math.floor(random() * left.length)] ?? 0;
  save.forgot.push(i); save.forgotLog.push(i); recordForgot(i);
  return i;
}

/** The line under 你陨落了。 for a forgotten thing. */
export const forgotLine = (i: number): string => fmt(TXT.fallForgot, { thing: TXT.forgotten[i] ?? '' });
