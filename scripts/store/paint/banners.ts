// The shop page's banners (docs/ART.md 商店页的图): K1 cut to each size, the title's dots on it; all by whole pixels.
import { titleArt } from './title';
import { TITLE_H, TITLE_W } from './words';
import { canvas, ctx } from './piece';
import { wideK1, WIDE } from './wide';

/** `n` screen px a dot of the picture whose corner is at (x, y) of K1; the title (`tn` px a dot) with its corner at (tx, ty); `shade`: which side is darkened under it. */
interface Cut { w: number; h: number; n?: number; x?: number; y?: number; tn?: number; tx?: number; ty?: number; shade?: 'left' | 'foot' }
const CUTS: Record<string, Cut> = {
  small: { w: 462, h: 174, n: 3, x: 196, y: 111, tn: 4, tx: -5, ty: -10, shade: 'left' },
  header: { w: 920, h: 430, n: 3, x: 128, y: 77, tn: 6, tx: 4, ty: 70, shade: 'left' },
  main: { w: 1232, h: 706, n: 3, x: 40, y: 0, tn: 8, tx: 20, ty: 30, shade: 'left' },
  tall: { w: 748, h: 896, n: 3, x: 206, y: 2, tn: 7, tx: 104, ty: 579, shade: 'foot' },
  cover: { w: 600, h: 900, n: 3, x: 230, y: 2, tn: 7, tx: 30, ty: 583, shade: 'foot' },
  hero: { w: 3840, h: 1240, n: 5, x: -WIDE.side, y: 6 },
  logo: { w: 1280, h: 720, tn: 16, tx: (1280 - TITLE_W * 16) / 2, ty: 0 },
};

function banner(c: Cut): HTMLCanvasElement {
  const o = canvas(c.w, c.h), g = ctx(o);
  if (c.n) { const k = wideK1(); g.drawImage(k, -((c.x ?? 0) + WIDE.side) * c.n, -(c.y ?? 0) * c.n, k.width * c.n, k.height * c.n); }
  if (c.shade) { const a = c.shade === 'left' ? g.createLinearGradient(0, 0, c.w * 0.62, 0) : g.createLinearGradient(0, c.h, 0, c.h * 0.6); a.addColorStop(0, 'rgba(11,13,24,.85)'); a.addColorStop(0.55, 'rgba(11,13,24,.6)'); a.addColorStop(1, 'rgba(11,13,24,0)'); g.fillStyle = a; g.fillRect(0, 0, c.w, c.h); }
  if (c.tn) g.drawImage(titleArt(), c.tx ?? 0, c.ty ?? 0, TITLE_W * c.tn, TITLE_H * c.tn);
  return o;
}
export const BANNER_ART: Record<string, () => HTMLCanvasElement> = Object.fromEntries(Object.entries(CUTS).map(([id, c]) => [id, () => banner(c)]));
