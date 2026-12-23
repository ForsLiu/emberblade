// The hero behind somebody big (BACKLOG 185, docs/PILLARS.md 状态提示, docs/ART.md 主角在大个子身后): once the last big enemy standing
// in front of them is drawn, the hero is drawn once more on top, the body see-through (data/view.json `behind.alpha`), the
// status outline in full. Where nothing covers them the same pixels fall on themselves, so nothing flickers as it comes
// and goes. Only the picture: depth, hit boxes and the camera know nothing of it.
import { VH, VW } from '../logic/consts';
import { W } from '../logic/state';
import type { Hero, Mon } from '../logic/types';
import { pictureOf } from './figure';
import { drawTo, g, setTint } from './gfx';
import { drawHero } from './heroSprite';
import { drawOutline } from './outline';

/** Half a boss's picture and half the hero's (render/figure.ts), px: further apart than this along the floor they cannot meet. */
const FAR = 136 + 68;
type Thing = object & { x: number; y: number };
const isBig = (o: Thing): o is Mon => 'kind' in o && (o.kind === 'boss' || (pictureOf(o)?.box()[3] ?? 0) >= W.D.view.behind.tall);

/** Of `list` (drawn in this order), the last enemy in front of `h` that may be big enough to cover them, or -1. Asked before any is drawn: a small monster's size is its last picture's. */
export function lastInFront(list: readonly Thing[], h: Hero | null): number {
  const from = h ? list.indexOf(h as Thing) : -1; if (from < 0) return -1;
  for (let i = list.length - 1; i > from; i--) if (Math.abs(list[i].x - h!.x) < FAR && isBig(list[i])) return i;
  return -1;
}

const c = document.createElement('canvas'); c.width = VW; c.height = VH;
const o = c.getContext('2d')!;
/** The hero again at (sx, sy), over what has been drawn: the body faint, the outline whole. */
export function drawBehind(h: Hero, sx: number, sy: number): void {
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, VW, VH);
  drawTo(o, () => { setTint(h.flash > 0.06 ? '#ffffff' : null); drawHero(h, sx, sy, undefined, undefined, true); setTint(null); });
  drawOutline(h, sx, sy, (x, y) => drawHero(h, x, y));
  const a = g.globalAlpha; g.globalAlpha = W.D.view.behind.alpha; g.drawImage(c, 0, 0); g.globalAlpha = a;
}
