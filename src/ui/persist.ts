// localStorage: edited game data and the save (gold, weapon level, equipment and bag, best rank, mute).
import { clone, dataIssues, DEFAULT_DATA, merge, type GameData } from '../logic/data';
import { W, save } from '../logic/state';
import { fixSave } from '../logic/gear';

export const SAVE_KEY = 'ember-trial-save', DATA_KEY = 'ember-trial-data';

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
export function loadSave(): void {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    // a save without flags (M1) must not keep the fresh default ones: fixFlags then works out who was lit from `cleared`
    if (s && typeof s === 'object') { if (!('flags' in s)) delete (save as { flags?: unknown }).flags; Object.assign(save, s); }
  } catch { /* no save */ }
  fixSave();
}
export function writeSaveToStorage(): void { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage blocked */ } }
