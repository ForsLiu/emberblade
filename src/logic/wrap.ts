// How a speech bubble's words break into lines (render/bubble.ts): pure, so it can be tested without a canvas.

/** Marks that never start a line: they hang on the end of the one before (playtest 163). */
const HANG = '，。！？、；：…';
/** Marks a line would rather end on. */
const REST = '，、；：…';
/** The fewest characters (marks not counted) the last line of a sentence may have (BACKLOG 183b). */
export const LAST_MIN = 3;
const count = (l: string): number => [...l].filter((c) => !HANG.includes(c)).length;

/**
 * Splits `text` into one line per sentence, then breaks lines wider than `max` (as `width` measures) between characters.
 * When only one or two characters would be left for a sentence's last line, more come down with them: from the last mark
 * inside the line before, else as many as make the last line `LAST_MIN` long.
 */
export function wrapWords(text: string, width: (s: string) => number, max: number): string[] {
  const out: string[] = [];
  for (const sent of text.match(/[^。！？]+[。！？]*/g) ?? [text]) {
    const ls: string[] = []; let line = '';
    for (const ch of sent) { if (line && !HANG.includes(ch) && width(line + ch) > max) { ls.push(line); line = ''; } line += ch; }
    if (line) ls.push(line);
    const last = ls.at(-1) ?? '';
    if (ls.length > 1 && count(last) < LAST_MIN) {
      const both = [...ls[ls.length - 2] + last], fits = (i: number): boolean => i > 0 && i < both.length && !HANG.includes(both[i]) && count(both.slice(i).join('')) >= LAST_MIN && width(both.slice(i).join('')) <= max;
      let at = 0;
      for (let i = both.length - 1; i > 0 && !at; i--) if (REST.includes(both[i - 1]) && fits(i)) at = i;
      for (let i = both.length - 1; i > 0 && !at; i--) if (fits(i)) at = i;
      if (at) ls.splice(-2, 2, both.slice(0, at).join(''), both.slice(at).join(''));
    }
    out.push(...ls);
  }
  return out;
}
