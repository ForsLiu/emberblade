// localStorage: edited game data, and the characters (BACKLOG 60: one save per slot plus global settings, logic/roster.ts).
import { clone, dataIssues, DEFAULT_DATA, merge, type GameData } from '../logic/data';
import { save, W } from '../logic/state';
import { continueSlot, emptyRoster, filled, migrate, readRoster, roster, storeCurrent, useSlot, type Roster } from '../logic/roster';
import { timeNow } from '../logic/playTime';
import { keepsCopy, openRoster, SAVE_VERSION, upgrade } from '../logic/saveVersion';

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
  if (!issues.length) { W.D = nd as GameData; W.D.hero.test = DEFAULT_DATA.hero.test; } // the test stage's switch is the game's own: data stored while it was on must not turn it back on (BACKLOG 191)
  return issues;
}

/** Copies of what was stored: as it was before an upgrade (none before a light one, logic/saveVersion.ts; `BACKUP_KEY` + the old version, the first time only), and what could not be read. */
export const BACKUP_KEY = 'ember-trial-roster-v', BAD_KEY = 'ember-trial-roster-bad';
/**
 * How the storage stands (BACKLOG 189, SPEC M7 5.). `note`: what the title says (TXT.saveNote); `shut`: nothing may be
 * written over the stored characters: a newer game's, ones of which no copy could be kept, or ones another page wrote since this
 * one last looked (`other`, BACKLOG 226: TXT.saveOther, also over the game at once, `onOther`).
 */
export const stored: { note: 'bad' | 'newer' | 'blocked' | 'other' | null; shut: boolean } = { note: null, shut: false };
export const onOther = { tell: (): void => {} };

/** The text under a key, null for none; undefined when the storage would not say (which is not the same as none). */
const get = (k: string): string | null | undefined => { try { return localStorage.getItem(k); } catch { return undefined; } };
function put(k: string, text: string): boolean { try { localStorage.setItem(k, text); return true; } catch { return false; } }
/** Can this browser store anything at all? Asked with a key of its own, gone right after. */
function canStore(): boolean {
  const ok = put('ember-trial-probe', '1');
  try { localStorage.removeItem('ember-trial-probe'); } catch { /* storage blocked */ }
  return ok;
}

/** Loads the characters (migrating the old single save the first time) and makes the last one played the live save. */
export function loadSave(): void {
  Object.assign(stored, { note: canStore() ? null : 'blocked', shut: false });
  roster.data = readStored();
  useSlot(continueSlot());
}
/** Who was stored when in what this page read. A version before `rev` tells only by this that its own program, still open on another page, stored since (its play time alone moves neither). */
let read = '';
const whenOf = (d: Record<string, unknown>): string => JSON.stringify([d.at, d.last]);
function readStored(): Roster {
  read = '';
  const text = get(ROSTER_KEY), old = get(OLD_SAVE_KEY);
  if (text === undefined || old === undefined) { noCopy(); return emptyRoster(); } // there may well be characters: nothing goes over them
  const r = openRoster(text);
  if (r.is === 'newer') { Object.assign(stored, { note: 'newer', shut: true }); return emptyRoster(); }
  if (r.is === 'bad') return setAside(text!);
  if (r.is === 'ok') {
    read = whenOf(r.data);
    if (keepsCopy(r.from)) { const was = get(BACKUP_KEY + r.from); if (was === undefined || (was === null && !put(BACKUP_KEY + r.from, text!))) noCopy(); }
    return readRoster(upgrade(r.data, r.from));
  }
  // the single save before BACKLOG 60: its key is never written, so that is the copy
  let one: unknown;
  try { one = JSON.parse(old || 'null'); } catch { return setAside(old!); }
  return readRoster(upgrade(migrate(one), 0));
}
/** Before 导入 and 导出 (BACKLOG 195): what another tab stored since comes first, or an import would put this page's old copy of everyone back over it. */
export function rereadRoster(): void {
  const now = openRoster(get(ROSTER_KEY) ?? null); if (stored.shut || now.is !== 'ok' || now.from !== SAVE_VERSION) return;
  roster.data = readRoster(now.data); const i = roster.cur;
  useSlot(i !== null && filled(roster.data, i) ? i : continueSlot());
}
/** Something that cannot be read: kept as it is under BAD_KEY (the next ones BAD_KEY + 2, 3…), and a new roster in its place (so the title says it once). */
function setAside(text: string): Roster {
  const r = emptyRoster();
  let k = BAD_KEY;
  for (let n = 2, was = get(k); was !== null && was !== text; was = get(k)) { if (was === undefined) { noCopy(); return r; } k = BAD_KEY + n++; } // an earlier one stays: this goes beside it
  if (put(k, text)) { stored.note = 'bad'; put(ROSTER_KEY, JSON.stringify(r)); } else noCopy();
  return r;
}
/** No copy could be kept, or not even read (storage full or blocked): the original stays untouched, this time nothing is stored. */
function noCopy(): void { Object.assign(stored, { note: 'blocked', shut: true }); }

/**
 * Writes the roster; not over a newer game's (an old page still open beside a new one), nor over what another page wrote (BACKLOG
 * 226): each write counts `rev` up, so another number there than this page's own is another page's. One that changes nothing writes nothing.
 */
export function storeRoster(): boolean {
  if (stored.shut) return false;
  const now = get(ROSTER_KEY);
  if (now === undefined) { stored.note = 'blocked'; return false; }
  const was = openRoster(now), r = roster.data;
  if (was.is === 'newer') { Object.assign(stored, { note: 'newer', shut: true }); return false; }
  if (was.is === 'ok' && (was.from < SAVE_VERSION ? whenOf(was.data) !== read : (was.data.rev ?? 0) !== r.rev)) { Object.assign(stored, { note: 'other', shut: true }); onOther.tell(); return false; }
  const same = now === JSON.stringify(r), ok = same || put(ROSTER_KEY, JSON.stringify({ ...r, rev: r.rev + 1 }));
  if (ok && !same) r.rev++;
  if (!ok) stored.note = 'blocked'; else if (stored.note === 'blocked') stored.note = null;
  return ok;
}
/**
 * The page goes away (BACKLOG 190): the time played so far goes into this character's stored slot, and nothing else: not the run
 * going on, and not what this page remembers of the other characters and the settings, which another tab may have changed since.
 * Nothing at all when another tab changed this very character. Works from the 修炼场 too: its copy has the same `time`.
 * It does not count as a write (`rev`): a page only being left must not stop the one gone to from storing.
 */
export function writeTimeAway(): void {
  const i = roster.cur, was = i === null ? null : roster.data.slots[i], time = timeNow();
  if (stored.shut || !was || time === null || time <= (was.time ?? 0)) return;
  const now = openRoster(get(ROSTER_KEY) ?? null); if (now.is !== 'ok' || now.from !== SAVE_VERSION) return;
  const slots = [...(now.data.slots as unknown[])]; if (JSON.stringify(slots[i!]) !== JSON.stringify(was)) return;
  slots[i!] = roster.data.slots[i!] = { ...was, time };
  put(ROSTER_KEY, JSON.stringify({ ...now.data, slots }));
}
let asked = false;
/** After the first save of a visit (or an import): asks the browser not to clear this page's storage by itself. */
export function keepStorage(): void {
  if (asked) return;
  asked = true;
  void navigator.storage?.persist?.().catch(() => { /* not allowed: nothing lost */ });
}
/** Stores the live save into its slot (with the global settings); false when it could not. */
export function writeSaveToStorage(): boolean {
  storeCurrent(Date.now());
  const ok = storeRoster(); if (ok && save.started) keepStorage();
  return ok;
}
/** Stores the settings and 静音 alone: no character is touched, in the middle of a run or in the 修炼场 (BACKLOG 174). */
export function writeSettings(): void { roster.data.mute = !!save.mute; storeRoster(); }
