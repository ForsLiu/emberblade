// What the 对话头像 (BACKLOG 182, docs/ART.md 对话头像) are made of: a face turned a little to the right with the light from
// the upper left, eyes, brows, a mouth, shoulders. 24 × 24 with the frame, so a picture uses x and y from 1 to 22.
import { px } from './gfx';
import { bitmap, INK_LINE, type Ramp } from './figure';

export const SKIN: Ramp = ['#e6b48c', '#c08c68', '#805644'], WARM: Ramp = ['#d9a27a', '#b07a58', '#74483c'], PALE: Ramp = ['#dcc4b0', '#b4988a', '#74605e'];
export const WHITE = '#efe6d8', DARK = '#1c1018', RED: Ramp = ['#ff7a3a', '#e8551f', '#9c2f14'], BRASS: Ramp = ['#d9b45c', '#a8823a', '#6a4e20'];
/** A ramp's three colours under the letters a, b, c. */
export const abc = (r: Ramp): Record<string, string> => ({ a: r[0], b: r[1], c: r[2] });

const SHAPES = {
  round: ['...aaaaaa...', '..aaaaaaaa..', '.aaaaaaaabb.', '.aaaaaaaabb.', '.aaaaaaaabb.', '.aaaaaaaabb.', 'baaaaaaaabb.', 'baaaaaaaabb.', '.aaaaaaaabb.', '.baaaaaabbb.', '..baaaabbc..', '...bbbbcc...'],
  long: ['...aaaaaa...', '..aaaaaaab..', '..aaaaaaabb.', '..aaaaaaabb.', '..aaaaaaabb.', '..aaaaaaabb.', '.baaaaaaabb.', '.baaaaaaabb.', '..aaaaaabbb.', '..baaaaabbc.', '...baaabbc..', '...baabbbc..', '....bbbcc...'],
  broad: ['...aaaaaaa..', '..aaaaaaaab.', '.aaaaaaaaabb', '.aaaaaaaaabb', '.aaaaaaaaabb', '.aaaaaaaaabb', 'baaaaaaaaabb', 'baaaaaaaaabb', '.aaaaaaaabbb', '.baaaaaabbbc', '.bbaaaabbbcc', '..bbbbbbccc.'],
};
/** The bare head, its top at `y`. */
export function skull(r: Ramp, shape: keyof typeof SHAPES = 'round', y = 5): void { px(9, y + 10, 6, 4, r[2]); bitmap(6, y, SHAPES[shape], abc(r)); }
/** Two eyes looking right, `h` px tall at row `y`. */
export function eyes(y: number, col = DARK, h = 2, white = WHITE): void { for (const x of [9, 14]) { px(x, y, 1, h, white); px(x + 1, y, 1, h, col); } }
/** Brows: `l`, `r` how many px the inner end of each sits lower (a frown) or higher (minus). */
export function brows(y: number, col: string, l = 0, r = l): void { px(8, y, 2, 1, col); px(10, y + l, 2, 1, col); px(13, y + r, 2, 1, col); px(15, y, 1, 1, col); }
export function nose(y: number, col: string): void { px(13, y, 1, 2, col); px(12, y + 1, 1, 1, col); }
/** Shoulders to the picture's foot, the top of them at row `y`. */
export function bust(r: Ramp, y = 18): void {
  const rows = ['......aaaaaabb......', '...aaaabbbbbbbbbc...', '.aaabbbbbbbbbbbbbcc.', 'aabbbbbbbbbbbbbbbccc', 'abbbbbbbbbbbbbbbbccc', 'abbbbbbbbbbbbbbbbccc'];
  bitmap(2, y, rows.slice(0, 23 - y), abc(r));
}
/** A scarf round the neck. */
export function scarf(r: Ramp, y = 17): void { bitmap(6, y, ['.aaaaabbbbc.', 'aabbbbbbbbcc', '.bbccbbbccc.'], abc(r)); }
export { INK_LINE };
