// localStorage: edited game data and the save (gold, weapon level, equipment, best rank, mute).
import { checkData, clone, DEFAULT_DATA, merge, type GameData } from '../logic/data';
import { W, save } from '../logic/state';

export const SAVE_KEY = 'ember-trial-save', DATA_KEY = 'ember-trial-data';

/** Uses stored edited data when it is still valid. */
export function loadStoredData(): void {
  try { const c = localStorage.getItem(DATA_KEY); if (c) { const nd = merge(clone(DEFAULT_DATA), JSON.parse(c)) as GameData; if (!checkData(nd)) W.D = nd; } } catch { /* unreadable: keep defaults */ }
}
export function loadSave(): void {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); if (s && typeof s === 'object') Object.assign(save, s); } catch { /* no save */ }
}
export function writeSaveToStorage(): void { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* storage blocked */ } }
