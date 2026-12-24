// K1 painted on past its edges (docs/ART.md 库背景: “K1 往两边接着画”): the same sky, crater and ground to either side, the
// roofs that K1 cuts off finished, more ground below for the tall banners. K1 itself is the title's picture, drawn over it.
import { VH, VW } from '../../../src/logic/consts';
import { makeLcg } from '../../../src/logic/rng';
import { drawTo, g, px } from '../../../src/render/gfx';
import type { Ramp } from '../../../src/render/figure';
import { dither, DUST, DUST_D, fade, glow, INDIGO, INK, masonry, NIGHT, paintPix, shingles, skyHole, toCanvas } from '../../../src/render/scenePix';
import { drawTitle, nearRim, rim } from '../../../src/render/titleScene';
import { canvas, ctx } from './piece';

/** How much is painted beyond K1: `side` px left and right (a multiple of 4: the dither runs through), `foot` px below. */
export const WIDE = { side: 144, foot: 36 } as const;
const X0 = -WIDE.side, W = VW + WIDE.side * 2, H = VH + WIDE.foot;
const SLATE: Ramp = ['#544d72', '#393454', '#26233c'], WALL: Ramp = ['#4a4460', '#353048', '#232031'], LINE = '#10142a', GROUND = '#151829', LIP = '#262a42';

function house(x0: number, x1: number, eave: number, peak: number, wins: number, r: () => number): void {
  masonry(x0 + 3, eave, x1 - x0 - 6, H - eave, WALL, r, 8); shingles(x0, x1, eave, peak, SLATE);
  for (let i = 0; i < wins; i++) { const x = Math.round(x0 + 8 + (x1 - x0 - 18) * (wins > 1 ? i / (wins - 1) : 0.5)), y = eave + 8 + (i % 2) * 3; px(x - 1, y - 1, 5, 6, LINE); px(x, y, 3, 4, '#ff9a3a'); px(x, y, 3, 1, '#ffc07a'); }
}
function paintSides(): void {
  const r = makeLcg(198), out = (): number => { const x = Math.floor(r() * WIDE.side * 2); return x < WIDE.side ? x + X0 : x - WIDE.side + VW; };
  fade(X0, 0, W, 172, [INK, NIGHT, INDIGO, '#2c3560']);
  for (let i = 0; i < 80; i++) { const b = r(); px(out(), Math.floor(r() * 140), 1, 1, b < 0.7 ? '#454d74' : b < 0.92 ? '#7a83ac' : '#c9d2ee'); }
  for (const [x, y, w] of [[-74, 44, 14], [-116, 92, 8], [548, 62, 18], [598, 26, 10]]) skyHole(x, y, w, x, r);
  for (let x = X0; x < X0 + W; x++) { const y = rim(x); px(x, y - 2, 1, 1, '#4a5684'); px(x, y - 1, 1, H - y, '#1d2442'); for (let j = 0; j < 40; j++) if ((((x * 7 + j * 13 + ((x >> 3) * 5)) % 17) + 17) % 17 < 5 - j / 9) px(x, y + j, 1, 1, '#2f3a62'); }
  fade(X0, 190, W, 40, ['#1a2040', '#111529', '#0c0f1e']); dither(X0, 178, W, 14, '#1a2040', 0.5); px(X0, 230, W, H - 230, '#0c0f1e');
  for (let i = 0; i < 46; i++) { const x = out(), y = rim(x) + 3 + r() * r() * 44; px(x, y, 1, 1, i % 3 ? DUST_D : DUST); }
  for (const [x, y, a] of [[-70, 212, 58], [560, 210, 64]]) for (let j = -4; j <= 4; j++) { const k = Math.sqrt(1 - (j / 5) ** 2); dither(Math.round(x - a * k), y + j, Math.round(2 * a * k), 1, '#2c6274', 0.22); }
  for (let x = X0; x < X0 + W; x++) { const y = nearRim(x); px(x, y, 1, H - y, GROUND); px(x, y, 1, 1, LIP); if ((((x * 5) % 7) + 7) % 7 < 2) px(x, y + 2, 2, 1, LIP); }
  // the roofs K1 cuts off, from the back to the front, and their neighbours
  house(502, 540, 240, 214, 2, r); house(450, 494, 236, 205, 0, r); house(530, 566, 250, 228, 2, r); house(484, 520, 254, 234, 2, r); house(-62, -24, 248, 226, 2, r); house(-96, -58, 257, 239, 1, r); house(-14, 34, 250, 229, 0, r); house(-34, -4, 259, 242, 1, r);
  // under K1: its houses' walls, down to the ground of the tall banners
  for (const [a, b] of [[28, 68], [76, 116], [390, 416], [410, 450], [444, 480]]) masonry(a + 3, VH - 2, b - a - 6, WIDE.foot + 2, WALL, r, 8);
}

let kept: HTMLCanvasElement | null = null;
/** The whole of it: dot (0, 0) of K1 lies at (WIDE.side, 0). */
export function wideK1(): HTMLCanvasElement {
  if (kept) return kept;
  const c = canvas(W, H), x = ctx(c); x.drawImage(toCanvas(paintPix(W, H, () => { g.translate(-X0, 0); paintSides(); })), 0, 0);
  x.translate(-X0, 0); drawTo(x, () => { for (const q of [520, -40]) glow(q, 268, 44, '255,130,50', 0.14); drawTitle(); });
  return (kept = c);
}
