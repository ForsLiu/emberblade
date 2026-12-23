// 皮普的本子 (BACKLOG 35): the people lit, in the order they were lit, and the things forgotten, in the order of the falls;
// the endings seen (BACKLOG 167).
import { ENDING_IDS, type EndingId, type Save } from './state';
import { ENDINGS } from './endings';
import { PEOPLE } from './story';
import { fill, TXT } from './text';

export interface BookView { lit: string[]; forgot: string[]; /** 看过的结局: a row per ending, its name once seen, else ——; [] when none was. */ ends: string[]; /** 影子碎片：… 块, once 终幕 is over. */ shards: string | null }

/** The people lit (people.json ids), in the order they were (flags.rescued keeps it). */
export const bookWho = (s: Save): string[] => Object.keys(s.flags.rescued).filter((id) => s.flags.rescued[id] && PEOPLE[id]);
/** Their names and the forgotten things from forgotLog. */
export function bookView(s: Save): BookView {
  const lit = bookWho(s).map((id) => PEOPLE[id].name);
  const forgot = s.forgotLog.map((i) => TXT.forgotten[i]).filter((t): t is string => typeof t === 'string');
  const name = (id: EndingId): string => (id === 'sign' ? TXT.signTitle : ENDINGS[id].title);
  const ends = s.endings.length ? [...ENDING_IDS.slice(1), ENDING_IDS[0]].map((id) => (s.endings.includes(id) ? name(id) : TXT.bookNoEnd)) : [];
  return { lit, forgot, ends, shards: s.over ? fill(TXT.bookShards, { 数量: s.flags.shards.length }) : null };
}
