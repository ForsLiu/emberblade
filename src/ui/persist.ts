// localStorage: edited game data, and the characters (BACKLOG 60: one save per slot plus global settings, logic/roster.ts).
import { clone, dataIssues, DEFAULT_DATA, merge, type GameData } from '../logic/data';
import { save, W } from '../logic/state';
import { continueSlot, migrate, readRoster, roster, storeCurrent, useSlot } from '../logic/roster';

/** ROSTER_KEY holds every character; OLD_SAVE_KEY is the single save before BACKLOG 60 (read once to migrate, never written). */
export const ROSTER_KEY = 'ember-trial-roster', OLD_SAVE_KEY = 'ember-trial-save', DATA_KEY = 'ember-trial-data';

/**
 * Uses stored edited data when it is still valid. Invalid stored data is ignored (the defaults stay)
 * and its problems are returned so the page can say why; unreadable storage returns [].
 */
export function loadStoredData(): string[] {
  let c: string | null = null;
  try { c = localStorage.getItem(DATA_KEY); } catch { return []; /* storage blocked: keep defaults */ }
  if (!c) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(c); } catch (err) { return ['格式错误：' + (err as Error).message]; }
  const nd = merge(clone(DEFAULT_DATA), parsed), issues = dataIssues(nd);
  if (!issues.length) W.D = nd as GameData;
  return issues;
}

const read = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };

/** Loads the characters (migrating the old single save the first time) and makes the last one played the live save. */
export function loadSave(): void {
  const stored = read(ROSTER_KEY);
  roster.data = stored ? readRoster(stored) : migrate(read(OLD_SAVE_KEY));
  useSlot(continueSlot());
}
/** Stores the live save into its slot (with the global settings). */
export function writeSaveToStorage(): void {
  storeCurrent(Date.now());
  try { localStorage.setItem(ROSTER_KEY, JSON.stringify(roster.data)); } catch { /* storage blocked */ }
}
/** Stores the settings and 静音 alone: no character is touched, in the middle of a run or in the 修炼场 (BACKLOG 174). */
export function writeSettings(): void {
  roster.data.mute = !!save.mute;
  try { localStorage.setItem(ROSTER_KEY, JSON.stringify(roster.data)); } catch { /* storage blocked */ }
}
