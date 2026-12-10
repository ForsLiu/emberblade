// 皮普的本子 (BACKLOG 35): the people lit, in the order they were lit, and the things forgotten, in the order of the falls.
import type { Save } from './state';
import { PEOPLE } from './story';
import { TXT } from './text';

export interface BookView { lit: string[]; forgot: string[] }

/** Names of the people lit (flags.rescued keeps the order they were set in) and the forgotten things from forgotLog. */
export function bookView(s: Save): BookView {
  const lit = Object.keys(s.flags.rescued).filter((id) => s.flags.rescued[id] && PEOPLE[id]).map((id) => PEOPLE[id].name);
  const forgot = s.forgotLog.map((i) => TXT.forgotten[i]).filter((t): t is string => typeof t === 'string');
  return { lit, forgot };
}
