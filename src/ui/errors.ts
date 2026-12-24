// The errors kept in this browser (BACKLOG 186): every uncaught one, from a frame or from a button, with where the game was.
import { addError, readErrors, type ErrorEntry } from '../logic/errorLog';
import { game } from '../logic/state';
import { Sfx } from '../audio';
import { showCrash } from './dataError';
import { ui } from './uiState';

/** Written in by vite.config.ts: package.json's version + the commit built. */
declare const __VERSION__: string;
const ERRORS_KEY = 'ember-trial-errors';
let list: ErrorEntry[] = [];

/** The last errors, the newest at the end (`__game.errors()`). */
export const errorsNow = (): ErrorEntry[] => list.map((e) => ({ ...e }));

function sceneNow(): string {
  const at = (['dojo', 'train', 'yard', 'gate', 'lake', 'well', 'choice'] as const).find((k) => game[k]);
  return [game.mode, ui.curOv, at, game.choice?.phase].filter(Boolean).join(' ');
}
function log(err: unknown, msg: string): void {
  const e = err instanceof Error ? err : null, run = game.mode !== 'title' && !game.dojo && !game.train && !game.yard && !game.gate && !game.lake;
  list = addError(list, { at: new Date().toISOString(), ver: __VERSION__, scene: sceneNow(), dungeon: run && !game.well ? game.dungeon + 1 : 0, room: !run ? 0 : game.well ? game.well.d : game.room + 1, msg: e ? `${e.name}: ${e.message}` : msg, stack: e?.stack ?? '' });
  try { localStorage.setItem(ERRORS_KEY, JSON.stringify(list)); } catch { /* storage blocked or full: kept in memory */ }
}

export function installErrorLog(): void {
  try { list = readErrors(JSON.parse(localStorage.getItem(ERRORS_KEY) || 'null')); } catch { /* storage blocked, or not JSON: start over */ }
  addEventListener('error', (e) => log(e.error, e.message));
  addEventListener('unhandledrejection', (e) => log(e.reason, String(e.reason)));
}

/** Too many frames in a row threw: the game stands still under a panel that says so. */
export function crash(): void {
  ui.crashed = true; // leaving the page asks nothing now (ui/controls.ts onLeave); the mode stays, this error is only logged after it
  Sfx.hold(null);
  showCrash(() => JSON.stringify(list, null, 2));
}
