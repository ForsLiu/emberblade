// The 枪手's and the 魔法师's pictures come in files of their own (BACKLOG 265b, scripts/build/kits.mjs), so that the title is up sooner.
// They are fetched as soon as it is. Whatever draws a hero lies behind a few buttons of the title, and those wait here (ui/overlays.ts
// `act`): past them nothing is ever missing, whoever is played, looked at in the guild or in another character's save.
import parts from './kitParts';

/** After a fetch that failed (no network just then): how long until the next, ms. */
const AGAIN = 2000;
let left = parts.length;
const waiting: (() => void)[] = [];

export const kitsIn = (): boolean => left === 0;
/** Calls `f` once everything is in: at once when it is. */
export function whenKits(f: () => void): void { if (kitsIn()) f(); else waiting.push(f); }
/** Fetches them all, each until it comes; a further try goes to another address (a browser may keep a fetch that failed and never ask again). */
export function fetchKits(): void {
  for (const part of parts) {
    let tries = 0;
    const go = (): void => { part(tries++).then(() => { if (--left === 0) for (const f of waiting.splice(0)) f(); }, () => { setTimeout(go, AGAIN); }); };
    go();
  }
}
