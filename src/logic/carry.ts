// 导出、导入存档 (BACKLOG 195, SPEC M7 9.): the file is the stored roster as it is; its characters only ever go into empty
// slots, after the same upgrades as when the game opens (logic/saveVersion.ts), and what is in its 公会仓库 beside what is in this one
// (BACKLOG 226). The file itself: ui/carry.ts.
import { continueSlot, filled, migrate, readStash, roster, useSlot, type Roster } from './roster';
import type { Save } from './state';
import { openRoster, upgrade } from './saveVersion';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
/** Every character since M1 has these two; without them it is some other file. */
const isSave = (v: unknown): v is Save => isObj(v) && typeof v.gold === 'number' && Array.isArray(v.bag);

export const exportText = (): string => JSON.stringify(roster.data);

/** The roster (of this version) a file holds, or why it is of no use. The single save before BACKLOG 60 counts as one too. */
function openFile(text: string): 'bad' | 'newer' | { slots: unknown[]; at: unknown; last: unknown; stash: unknown } {
  const o = openRoster(text);
  if (o.is === 'newer') return 'newer';
  let from = 0, data: object;
  if (o.is === 'ok') ({ from, data } = o);
  else {
    let one: unknown; try { one = JSON.parse(text); } catch { return 'bad'; }
    if (!isSave(one)) return 'bad';
    data = migrate(one);
  }
  const { slots, at, last, stash } = upgrade(data, from); return { slots: slots as unknown[], at, last, stash };
}

/** `r` with the file's characters in its empty slots (`n` of them), nobody moved and the settings its own; `r` is left as it is. */
export function withFile(r: Roster, text: string): { is: 'bad' | 'newer' | 'full' } | { is: 'ok'; n: number; data: Roster } {
  const f = openFile(text); if (typeof f === 'string') return { is: f };
  if (f.slots.some((s) => s !== null && !isSave(s))) return { is: 'bad' };
  const out: Roster = { ...r, slots: [...r.slots], at: [...r.at], stash: [...r.stash, ...readStash(f.stash)] }, free = r.slots.flatMap((_, i) => (filled(r, i) ? [] : [i])), at = Array.isArray(f.at) ? f.at : [];
  const came = (f.slots as (Save | null)[]).flatMap((s, i) => (s?.started ? [{ s, i }] : []));
  if (came.length > free.length) return { is: 'full' };
  came.forEach(({ s, i }, k) => { const t: unknown = at[i]; out.slots[free[k]] = s; out.at[free[k]] = typeof t === 'number' && Number.isFinite(t) ? t : 0; });
  // with nobody to 继续 with here: the one it was there, else the first
  if (came.length && (r.last === null || !filled(r, r.last))) out.last = free[Math.max(0, came.findIndex((c) => c.i === f.last))];
  return { is: 'ok', n: came.length, data: out };
}

/**
 * Puts the file's characters into the live roster. Each is put to use once first: one the game cannot open would break it at
 * every start. `store` writes the roster down; when it says no, everything is as before.
 */
export function importText(text: string, store: () => boolean): { is: 'bad' | 'newer' | 'full' | 'unstored' } | { is: 'ok'; n: number } {
  const was = roster.data, cur = roster.cur, got = withFile(was, text);
  if (got.is !== 'ok') return got;
  let fine = true;
  roster.data = got.data;
  try { got.data.slots.forEach((s, i) => { if (s !== was.slots[i]) useSlot(i); }); } catch { fine = false; }
  const stays = fine && store();
  if (!stays) roster.data = was;
  // the live save: who it was, unless that was one still being made, whose slot may be taken now
  useSlot(cur !== null && filled(was, cur) ? cur : continueSlot());
  return stays ? { is: 'ok', n: got.n } : { is: fine ? 'unstored' : 'bad' };
}
