// The page `npm run store` opens to paint what no scene of the game shows: K2, K3, the title's words and the banners
// (BACKLOG 198). It is served from the sources and is no part of the built game.
import { BANNER_ART } from './banners';
import { paintK2 } from './k2';
import { paintK3 } from './k3';
import { canvas, ctx } from './piece';

/** `c` blown up `n` times, dots kept square. */
function big(c: HTMLCanvasElement, n: number): HTMLCanvasElement { const o = canvas(c.width * n, c.height * n); ctx(o).drawImage(c, 0, 0, o.width, o.height); return o; }
const MADE: Record<string, () => HTMLCanvasElement> = { K2: () => big(paintK2(), 4), K3: () => big(paintK3(), 4), ...BANNER_ART };
(window as unknown as { __paint: (id: string) => string }).__paint = (id) => MADE[id]().toDataURL('image/png');
