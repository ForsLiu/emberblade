// The title as a picture (BACKLOG 198, docs/ART.md 标题的字): the words' dots, a faint glow round them, and the falling star,
// its head before the words, its tail behind them.
import { g } from '../../../src/render/gfx';
import { INKED, piece } from './piece';
import { cell, TITLE_H, TITLE_W, WINE_D } from './words';

/** The star's middle and the end of its tail. */
const STAR = [43, 30] as const, END = [73, 4] as const;
let kept: HTMLCanvasElement | null = null;
/** The words, one pixel a cell, nothing behind them. */
export function titleArt(): HTMLCanvasElement {
  return (kept ??= piece(TITLE_W, TITLE_H, 0, 0, INKED.none, () => {
    const dot = (x: number, y: number, c: string, a = 1): void => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(x, y, 1, 1); g.globalAlpha = 1; };
    // a faint glow of lamp orange round them
    for (let y = 0; y < TITLE_H; y++) for (let x = 0; x < TITLE_W; x++) {
      let d = 9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (cell(x + i, y + j)) d = Math.min(d, Math.hypot(i, j)); if (d <= 3.2) dot(x, y, '#ff8a2a', 0.2 - d * 0.045);
    }
    // the tail lies behind the words
    const [sx, sy] = STAR, dx = END[0] - sx, dy = END[1] - sy, L = Math.hypot(dx, dy);
    for (let y = 0; y < TITLE_H; y++) for (let x = 0; x < TITLE_W; x++) { const u = ((x - sx) * dx + (y - sy) * dy) / L / L, off = Math.abs((x - sx) * dy - (y - sy) * dx) / L; if (u > 0 && u < 1 && off < 2.2 * (1 - u) + 0.3) dot(x, y, u < 0.3 ? '#fff6d8' : '#ffd36b', 1 - u * 0.6); }
    for (let y = 0; y < TITLE_H; y++) for (let x = 0; x < TITLE_W; x++) { const c = cell(x, y); if (c) dot(x, y, c); }
    // the star in front of them: four points, a wine line round it so that it stands off the strokes
    const star = (r: number, c: string): void => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.sqrt(Math.abs(i)) + Math.sqrt(Math.abs(j)) <= Math.sqrt(r) + 0.02) dot(sx + i, sy + j, c); };
    for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.save(); g.translate(i, j); star(6, WINE_D); g.restore(); }
    star(6, '#ffd36b'); star(5, '#fff6d8'); for (const [i, j] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) dot(sx + i, sy + j, '#ffffff');
  }));
}
